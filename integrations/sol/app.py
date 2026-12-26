from __future__ import annotations

import os
import json
import tempfile
import time
from pathlib import Path

from flask import Flask, Response, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv

from analysis import analyze_image
from hardware import build_hardware_packet
from physics import run_solar_timeseries
from webodm import WebODMClient, WebODMError, site_model_from_task, get_task_options
from weather import WeatherError, get_weather

load_dotenv()

MAX_UPLOAD_BYTES = int(os.getenv("SOL_MAX_UPLOAD_BYTES", "0") or 0)
ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".heif"}
HEIC_EXTENSIONS = {".heic", ".heif"}


def _convert_heic_to_jpeg(data: bytes, filename: str) -> tuple[bytes, str]:
    """Convert a HEIC/HEIF image to JPEG bytes. Returns (jpeg_bytes, new_filename)."""
    try:
        import io
        from PIL import Image
        import pillow_heif
        pillow_heif.register_heif_opener()
        image = Image.open(io.BytesIO(data))
        converted = io.BytesIO()
        image.convert("RGB").save(converted, format="JPEG", quality=92)
        stem = Path(filename).stem or "photo"
        return converted.getvalue(), f"{stem}.jpg"
    except Exception as exc:
        raise ValueError(f"Could not convert HEIC file '{filename}' to JPEG: {exc}")
MIN_WEBODM_PHOTOS = 5
MAX_WEBODM_PHOTOS = int(os.getenv("SOL_MAX_WEBODM_PHOTOS", "200"))
SCAN_COOLDOWN_SECONDS = int(os.getenv("SOL_SCAN_COOLDOWN_SECONDS", "30"))
_last_scan_by_ip: dict[str, float] = {}

_model_cache: dict[str, tuple[str, str, bytes]] = {}

app = Flask(__name__)
if MAX_UPLOAD_BYTES > 0:
    app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_BYTES
allowed_origins = [item.strip() for item in os.getenv("SOL_ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000,http://localhost:3001,http://127.0.0.1:3001,http://localhost:5173,http://127.0.0.1:5173").split(",") if item.strip()]
CORS(app, resources={r"/api/*": {"origins": allowed_origins}})


def error_response(message: str, status: int = 400):
    return jsonify({"status": "error", "message": message}), status


@app.errorhandler(413)
def request_too_large(_error):
    if MAX_UPLOAD_BYTES > 0:
        return error_response(f"Request is larger than the {MAX_UPLOAD_BYTES // (1024 * 1024)} MB upload limit.", 413)
    return error_response("Request is too large for the server.", 413)


@app.get("/api/health")
def health():
    configured = bool(os.getenv("WEBODM_URL") and os.getenv("WEBODM_TOKEN") and os.getenv("WEBODM_PROJECT_ID"))
    webodm = "not_configured"
    webodm_message = None
    if configured:
        try:
            WebODMClient().check_connection()
            webodm = "ready"
        except WebODMError as exc:
            webodm = "unavailable"
            webodm_message = str(exc)
    return jsonify({
        "status": "ok",
        "service": "sol-analysis",
        "schemaVersion": 1,
        "webodmConfigured": configured,
        "webodm": webodm,
        "webodmMessage": webodm_message,
        "weather": "available",
        "weatherProvider": "Open-Meteo forecast/archive",
    })


@app.post("/api/weather")
def weather():
    """Return a bounded, server-selected weather window for the simulation."""
    payload = request.get_json(silent=True)
    if not isinstance(payload, dict):
        return error_response("Send a JSON object with latitude, longitude, date, and durationDays.")
    try:
        return jsonify({"status": "success", "weather": get_weather(payload)})
    except WeatherError as exc:
        return error_response(str(exc), 503 if "unavailable" in str(exc).lower() else 400)
    except Exception:
        app.logger.exception("Weather retrieval failed")
        return error_response("Trusted weather data is temporarily unavailable; the educational weather model remains active.", 503)


def pair_site_model_with_weather(site_model: dict, weather_payload: dict) -> dict:
    """Keep WebODM geometry and weather provenance as separate, reviewable fields."""
    paired = dict(site_model)
    paired["weather"] = get_weather(weather_payload)
    return paired


@app.post("/api/webodm/scan")
def start_webodm_scan():
    client_ip = request.remote_addr or "unknown"
    now = time.monotonic()
    previous_scan = _last_scan_by_ip.get(client_ip)
    if previous_scan is not None and now - previous_scan < SCAN_COOLDOWN_SECONDS:
        retry_after = max(1, int(SCAN_COOLDOWN_SECONDS - (now - previous_scan)))
        response = error_response(f"Please wait {retry_after} seconds before starting another WebODM scan.", 429)
        response[0].headers["Retry-After"] = str(retry_after)
        return response
    uploads = request.files.getlist("images")
    if len(uploads) < MIN_WEBODM_PHOTOS:
        return error_response(f"WebODM needs at least {MIN_WEBODM_PHOTOS} overlapping photos. Select five or more images.")
    if len(uploads) > MAX_WEBODM_PHOTOS:
        return error_response(f"Select no more than {MAX_WEBODM_PHOTOS} images per scan.")
    try:
        client = WebODMClient()
        payload = []
        for upload in uploads:
            if not upload.filename:
                continue
            suffix = Path(upload.filename).suffix.lower()
            if suffix not in ALLOWED_EXTENSIONS or (upload.mimetype and not upload.mimetype.startswith("image/") and suffix not in HEIC_EXTENSIONS):
                return error_response("WebODM accepts only JPG, PNG, WEBP, HEIC, and HEIF image files.")
            data = upload.read()
            filename = upload.filename
            mimetype = upload.mimetype or "application/octet-stream"
            if suffix in HEIC_EXTENSIONS:
                try:
                    data, filename = _convert_heic_to_jpeg(data, filename)
                    mimetype = "image/jpeg"
                except ValueError as exc:
                    return error_response(str(exc))
            payload.append((filename, data, mimetype))
        if len(payload) < MIN_WEBODM_PHOTOS:
            return error_response(f"WebODM needs at least {MIN_WEBODM_PHOTOS} valid image files.")
        profile = (request.form.get("profile") or "high").strip().lower()
        if request.form.get("options"):
            try:
                options = json.loads(request.form.get("options", "[]"))
            except (ValueError, TypeError):
                options = get_task_options(profile)
        else:
            options = get_task_options(profile)
        task = client.create_task(payload, options=options)
        _last_scan_by_ip[client_ip] = now
        return jsonify({"status": "queued", "taskId": task.get("id"), "projectId": client.project_id, "webodm": task}), 202
    except (ValueError, WebODMError) as exc:
        return error_response(str(exc), 503 if isinstance(exc, WebODMError) else 400)
    except Exception as exc:
        app.logger.exception("WebODM task creation failed")
        return error_response(f"WebODM task creation failed: {exc}", 502)


@app.get("/api/webodm/scan/<string:task_id>")
def get_webodm_scan(task_id: str):
    try:
        client = WebODMClient()
        task = client.get_task(task_id)
        site_model = site_model_from_task(client, task)
        weather_payload = {key: request.args.get(key) for key in ("latitude", "longitude", "date", "durationDays")}
        if all(value is not None for value in weather_payload.values()):
            try:
                site_model = pair_site_model_with_weather(site_model, weather_payload)
            except WeatherError as exc:
                site_model["weather"] = {"status": "fallback", "source": "educational_weather_model", "reason": str(exc)}
        status = site_model["webodm"]["status"]
        return jsonify({"status": status, "taskId": task_id, "siteModel": site_model})
    except WebODMError as exc:
        return error_response(str(exc), 503)
    except Exception as exc:
        app.logger.exception("WebODM task status failed")
        return error_response(f"WebODM status check failed: {exc}", 502)


@app.get("/api/webodm/scan/<string:task_id>/model")
def get_webodm_model(task_id: str):
    """Stream a reconstructed 3D model produced by WebODM for a completed task."""
    try:
        client = WebODMClient()
        cached = _model_cache.get(task_id)
        if cached is None:
            result = client.download_model(task_id)
            if not result:
                return error_response("WebODM completed, but no textured 3D model (GLB or PLY) was available for this task.", 404)
            cached = result
            _model_cache[task_id] = cached
        asset_name, content_type, data = cached
        return Response(data, mimetype=content_type, headers={"X-Sol-Model-Asset": asset_name, "Content-Disposition": f'inline; filename="{asset_name}"'})
    except WebODMError as exc:
        return error_response(str(exc), 503)
    except Exception as exc:
        app.logger.exception("WebODM model download failed")
        return error_response(f"WebODM model download failed: {exc}", 502)


@app.post("/api/analyze")
def analyze():
    upload = request.files.get("image")
    if upload is None or not upload.filename:
        return error_response("Send one image file in the multipart field named 'image'.")
    suffix = Path(upload.filename).suffix.lower()
    if suffix not in ALLOWED_EXTENSIONS:
        return error_response("Supported image formats are JPG, PNG, WEBP, HEIC, and HEIF.")
    if upload.mimetype and not upload.mimetype.startswith("image/") and suffix not in HEIC_EXTENSIONS:
        return error_response("The uploaded file must have an image MIME type.")

    try:
        data = upload.read()
        if suffix in HEIC_EXTENSIONS:
            try:
                data, filename = _convert_heic_to_jpeg(data, upload.filename)
                suffix = ".jpg"
            except ValueError as exc:
                return error_response(str(exc))
        with tempfile.NamedTemporaryFile(prefix="sol-", suffix=suffix, delete=False) as temp:
            temp.write(data)
            temp_path = Path(temp.name)
        try:
            analysis = analyze_image(temp_path)
        finally:
            temp_path.unlink(missing_ok=True)

        payload = analysis["siteModel"]
        start = request.form.get("start", "2026-06-21T00:00:00+08:00")
        end = request.form.get("end", "2026-06-22T00:00:00+08:00")
        latitude = float(request.form.get("latitude", payload["site"]["latitude"]))
        longitude = float(request.form.get("longitude", payload["site"]["longitude"]))
        solar = run_solar_timeseries(latitude, longitude, start, end, payload["exposure"]["grid8"])
        payload["exposure"].update(solar)
        payload["hardware"] = build_hardware_packet(payload)
        return jsonify({"status": "success", "siteModel": payload})
    except ValueError as exc:
        return error_response(str(exc))
    except Exception as exc:
        app.logger.exception("Sol analysis failed")
        return error_response(f"Analysis failed: {exc}", 500)


if __name__ == "__main__":
    app.run(host=os.getenv("SOL_HOST", "127.0.0.1"), port=int(os.getenv("SOL_PORT", "5000")), debug=False)
