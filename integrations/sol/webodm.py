from __future__ import annotations

import json
import logging
import os
from io import BytesIO
from typing import Iterable

import numpy as np
import requests

try:
    import rasterio
    from rasterio.io import MemoryFile
except ImportError:  # Optional until WebODM output parsing is enabled in deployment.
    rasterio = None
    MemoryFile = None


MODEL_ASSETS = (
    ("textured_model.glb", "model/gltf-binary"),
    ("georeferenced_model.ply", "text/plain"),
)

logger = logging.getLogger("solarsim.webodm")
if not logger.handlers:
    _handler = logging.StreamHandler()
    _handler.setFormatter(logging.Formatter("%(levelname)s [webodm] %(message)s"))
    logger.addHandler(_handler)
logger.setLevel(logging.INFO)
logger.propagate = False


class WebODMError(RuntimeError):
    pass


MIN_WEBODM_PHOTOS = 5


# WebODM/ODM option profiles. "high" is the default quality profile; "fallback"
# is a lighter profile for machines that cannot finish the high-quality run.
WEBODM_OPTION_PROFILES = {
    "high": [
        {"name": "feature-quality", "value": "high"},
        {"name": "min-num-features", "value": 16000},
        {"name": "pc-quality", "value": "high"},
        {"name": "mesh-octree-depth", "value": 11},
        {"name": "mesh-size", "value": 300000},
        {"name": "orthophoto-resolution", "value": 2},
        {"name": "dem-resolution", "value": 2},
        {"name": "dsm", "value": True},
        {"name": "dtm", "value": True},
    ],
    "fallback": [
        {"name": "feature-quality", "value": "medium"},
        {"name": "min-num-features", "value": 8000},
        {"name": "pc-quality", "value": "medium"},
        {"name": "mesh-octree-depth", "value": 9},
        {"name": "mesh-size", "value": 100000},
        {"name": "orthophoto-resolution", "value": 5},
        {"name": "dem-resolution", "value": 5},
        {"name": "dsm", "value": True},
    ],
}


def get_task_options(profile: str = "high") -> list[dict]:
    """Return a copy of the named WebODM option profile (default: high)."""
    profile = (profile or "high").strip().lower()
    if profile not in WEBODM_OPTION_PROFILES:
        profile = "high"
    return [dict(item) for item in WEBODM_OPTION_PROFILES[profile]]


class WebODMClient:
    def __init__(self) -> None:
        self.base_url = os.getenv("WEBODM_URL", "").rstrip("/")
        self.token = os.getenv("WEBODM_TOKEN", "")
        self.project_id = os.getenv("WEBODM_PROJECT_ID", "")
        if not self.base_url:
            raise WebODMError("WEBODM_URL is not configured on the server.")
        if not self.token:
            raise WebODMError("WEBODM_TOKEN is not configured on the server.")
        if not self.project_id:
            raise WebODMError("WEBODM_PROJECT_ID is not configured on the server.")

    @property
    def headers(self) -> dict[str, str]:
        return {"Authorization": f"JWT {self.token}", "Accept": "application/json"}

    def check_connection(self) -> None:
        """Confirm that the configured WebODM project can be reached."""
        try:
            response = requests.get(
                f"{self.base_url}/api/projects/{self.project_id}/",
                headers=self.headers,
                timeout=(2, 5),
            )
        except requests.RequestException as exc:
            raise WebODMError("Could not reach WebODM. Start Docker and confirm WebODM is available.") from exc
        if response.status_code in (401, 403):
            raise WebODMError("WebODM authentication failed or the token expired. Refresh WEBODM_TOKEN on the server.")
        if response.status_code >= 400:
            raise WebODMError(f"WebODM returned HTTP {response.status_code} for the configured project.")

    def _request(self, method: str, path: str, **kwargs):
        response = requests.request(method, f"{self.base_url}{path}", headers=self.headers, timeout=(15, 60), **kwargs)
        if response.status_code in (401, 403):
            raise WebODMError("WebODM authentication failed or the token expired. Refresh WEBODM_TOKEN on the server.")
        if response.status_code >= 400:
            try:
                detail = response.json()
            except ValueError:
                detail = response.text[:500]
            raise WebODMError(f"WebODM returned HTTP {response.status_code}: {detail}")
        return response

    def create_task(self, uploads: Iterable[tuple[str, bytes, str]], options: list[dict] | None = None) -> dict:
        files = [("images", (name, content, mimetype or "application/octet-stream")) for name, content, mimetype in uploads]
        if len(files) < MIN_WEBODM_PHOTOS:
            raise WebODMError(f"WebODM requires at least {MIN_WEBODM_PHOTOS} overlapping images for a task.")
        form = {"options": json.dumps(options or [])}
        response = self._request("POST", f"/api/projects/{self.project_id}/tasks/", files=files, data=form)
        return response.json()

    def get_task(self, task_id: int | str) -> dict:
        return self._request("GET", f"/api/projects/{self.project_id}/tasks/{task_id}/").json()

    def download(self, task_id: int | str, asset_name: str) -> bytes | None:
        response = requests.get(f"{self.base_url}/api/projects/{self.project_id}/tasks/{task_id}/download/{asset_name}", headers=self.headers, timeout=(15, 180))
        if response.status_code == 404:
            return None
        if response.status_code in (401, 403):
            raise WebODMError("WebODM authentication failed or the token expired while downloading the result.")
        if response.status_code >= 400:
            raise WebODMError(f"WebODM asset download failed with HTTP {response.status_code}.")
        return response.content

    def download_model(self, task_id: int | str) -> tuple[str, str, bytes] | None:
        """Download the first usable 3D model asset for a completed task."""
        for asset_name, content_type in MODEL_ASSETS:
            data = self.download(task_id, asset_name)
            if data:
                return asset_name, content_type, data
        return None


def _status(task: dict) -> tuple[str, int | str | None]:
    label = str(task.get("statusLabel") or task.get("status_name") or "").lower()
    raw = task.get("status")
    if any(word in label for word in ("complete", "success")) or raw in (40, "40"):
        return "completed", raw
    if any(word in label for word in ("fail", "error")) or raw in (30, "30"):
        return "failed", raw
    if any(word in label for word in ("cancel", "remove")) or raw in (50, 60, "50", "60"):
        return "cancelled", raw
    return "running", raw


def _resize_grid(values: np.ndarray) -> list[float]:
    values = np.asarray(values, dtype=float)
    values = np.nan_to_num(values, nan=0.0, posinf=0.0, neginf=0.0)
    if values.size == 0:
        return [0.0] * 64
    values -= values.min()
    if values.max() > 0:
        values /= values.max()
    rows = np.linspace(0, values.shape[0] - 1, 8).round().astype(int)
    cols = np.linspace(0, values.shape[1] - 1, 8).round().astype(int)
    return [round(float(values[row, col]), 4) for row in rows for col in cols]


def _extent_bbox(task: dict):
    """Return (minx, miny, maxx, maxy) from a WebODM task when available."""
    extent = task.get("extent")
    if isinstance(extent, (list, tuple)) and len(extent) == 4:
        try:
            return [float(x) for x in extent]
        except (TypeError, ValueError):
            return None
    if isinstance(extent, dict):
        for keys in (("xmin", "ymin", "xmax", "ymax"), ("minx", "miny", "maxx", "maxy"), ("west", "south", "east", "north")):
            if all(k in extent for k in keys):
                try:
                    return [float(extent[keys[0]]), float(extent[keys[1]]), float(extent[keys[2]]), float(extent[keys[3]])]
                except (TypeError, ValueError):
                    return None
    for field in ("orthophoto_extent", "dsm_extent", "dtm_extent"):
        value = task.get(field)
        if isinstance(value, (list, tuple)) and len(value) == 4:
            try:
                return [float(x) for x in value]
            except (TypeError, ValueError):
                continue
    return None


def _srs_units(task: dict) -> str:
    srs = task.get("srs")
    if isinstance(srs, dict):
        return str(srs.get("units") or "").strip()
    return ""


def site_model_from_task(client: WebODMClient, task: dict) -> dict:
    task_id = task.get("id")
    available_assets = task.get("available_assets") or task.get("assets") or []
    model_asset = None
    for name, _ in MODEL_ASSETS:
        if name in available_assets:
            model_asset = name
            break
    status, status_code = _status(task)
    extent_bbox = _extent_bbox(task)
    srs_units = _srs_units(task)
    raw_confidence = task.get("confidence")
    if raw_confidence is None:
        raw_confidence = task.get("quality")
    try:
        confidence = float(raw_confidence) if raw_confidence is not None else None
        if confidence is not None and not np.isfinite(confidence):
            confidence = None
    except (TypeError, ValueError):
        confidence = None
    units_lower = srs_units.lower()
    units_are_metres = units_lower in ("m", "meter", "meters", "metre", "metres")
    has_real_scale_source = bool(model_asset or extent_bbox is not None)

    model = {
        "schemaVersion": 1,
        "site": {"kind": "unknown", "widthM": None, "depthM": None, "heightM": None, "latitude": None, "longitude": None, "confidence": confidence, "scaleSource": "webodm_pending", "scaleKnown": False},
        "terrain": {"heightsM": [0.0] * 64, "surface": "unknown", "obstacles": [], "bounds": {"widthM": None, "depthM": None}},
        "exposure": {"grid8": [1.0] * 64, "source": "solar_model_pending", "confidence": None},
        "webodm": {"taskId": task_id, "projectId": client.project_id, "status": status, "statusCode": status_code, "task": task, "availableAssets": available_assets, "modelAsset": model_asset, "modelEndpoint": f"/api/webodm/scan/{task_id}/model", "extent": extent_bbox, "srsUnits": srs_units or None, "modelAvailable": bool(model_asset)},
        "estimate": {"usableAreaM2": None, "panelCount": None, "systemSizeKw": None, "scaleKnown": False, "scanUsable": None, "assumption": "Awaiting a georeferenced WebODM surface result."},
    }
    if status != "completed":
        model["estimate"]["scanUsable"] = False
        logger.info("WebODM scan %s: status=%s (not completed); no area computed.", task_id, status)
        return model

    raster_bytes = None
    asset_used = None
    if rasterio is not None and MemoryFile is not None:
        for asset_name in ("dtm.tif", "dsm.tif"):
            raster_bytes = client.download(task_id, asset_name)
            if raster_bytes:
                asset_used = asset_name
                break

    if raster_bytes:
        width = 0.0
        depth = 0.0
        band = None
        dataset_crs = None
        center_x = None
        center_y = None
        heights = [0.0] * 64
        raster_error = None
        try:
            with MemoryFile(BytesIO(raster_bytes)) as memory_file:
                with memory_file.open() as dataset:
                    bounds = dataset.bounds
                    width = abs(float(bounds.right - bounds.left))
                    depth = abs(float(bounds.top - bounds.bottom))
                    band = dataset.read(1, masked=True).filled(0)
                    heights = _resize_grid(band)
                    dataset_crs = dataset.crs
                    if dataset.crs and getattr(dataset.crs, "is_geographic", False):
                        center_lat = (bounds.top + bounds.bottom) / 2
                        width *= 111320 * max(0.1, np.cos(np.deg2rad(center_lat)))
                        depth *= 110540
                    center_x = (bounds.left + bounds.right) / 2
                    center_y = (bounds.bottom + bounds.top) / 2
        except Exception as exc:
            raster_error = exc
            model["webodm"]["warning"] = f"WebODM DTM/DSM could not be read: {exc}"
            model["estimate"] = {"usableAreaM2": None, "panelCount": None, "systemSizeKw": None, "scaleKnown": False, "scanUsable": has_real_scale_source, "assumption": "WebODM DTM/DSM could not be read, so the area is unknown."}
            logger.info("WebODM scan %s: raster read failed (%s); area unknown.", task_id, exc)
            # fall through to extent fallback below by clearing raster_bytes
            raster_bytes = None
            asset_used = None

        if raster_bytes:
            has_crs = dataset_crs is not None
            is_geographic = bool(has_crs and getattr(dataset_crs, "is_geographic", False))
            scale_known = has_crs and np.isfinite(width) and np.isfinite(depth) and width > 0 and depth > 0
            degenerate = not (np.isfinite(width) and np.isfinite(depth) and width > 0 and depth > 0)
            site_scale_source = f"webodm_{asset_used}" if scale_known else f"webodm_{asset_used}_unscaled"

            if degenerate:
                model["webodm"]["warning"] = "WebODM completed, but the DTM/DSM bounds were empty or invalid, so the real-world size is unknown."
                model["site"].update({"kind": "land", "widthM": None if not np.isfinite(width) else round(float(width), 2), "depthM": None if not np.isfinite(depth) else round(float(depth), 2), "heightM": None, "latitude": None, "longitude": None, "confidence": confidence, "scaleSource": site_scale_source, "scaleKnown": False})
                model["terrain"].update({"heightsM": heights, "surface": "unknown", "bounds": {"widthM": None if not np.isfinite(width) else round(float(width), 2), "depthM": None if not np.isfinite(depth) else round(float(depth), 2)}})
                model["estimate"] = {"usableAreaM2": None, "panelCount": None, "systemSizeKw": None, "scaleKnown": False, "scanUsable": has_real_scale_source, "assumption": "WebODM returned an empty or invalid footprint, so the area is unknown. Review the 3D model before deciding."}
                logger.info("WebODM scan %s: asset=%s degenerate bounds (width=%s depth=%s); area unknown.", task_id, asset_used, width, depth)
                # no return; continue to allow extent fallback? We already have raster, so return.
                model["webodm"]["availableAssets"] = available_assets
                return model

            # Detect sparse or flat reconstructions before trusting the area.
            band_array = np.asarray(band) if band is not None else None
            valid_pixels = 0
            total_pixels = 0
            nonzero_pixels = 0
            height_range = 0.0
            sparse = False
            flat = False
            if band_array is not None and band_array.size:
                total_pixels = int(band_array.size)
                finite_mask = np.isfinite(band_array)
                valid_pixels = int(finite_mask.sum())
                if valid_pixels > 0:
                    valid_values = band_array[finite_mask]
                    nonzero_pixels = int(np.count_nonzero(np.abs(valid_values) > 1e-9))
                    try:
                        height_range = float(np.nanmax(valid_values) - np.nanmin(valid_values))
                    except Exception:
                        height_range = 0.0
                sparse_threshold = max(4, int(total_pixels * 0.05))
                if valid_pixels < sparse_threshold or nonzero_pixels < max(3, int(total_pixels * 0.05)):
                    sparse = True
                if valid_pixels >= sparse_threshold and height_range < 0.01:
                    flat = True

            if sparse or flat:
                if sparse:
                    msg = f"WebODM reconstruction is too sparse ({valid_pixels} of {total_pixels} valid DSM cells). Try more overlapping photos from different angles."
                else:
                    msg = "WebODM DSM is flat or empty; the surface did not reconstruct. Try photos with more overlap and a visible reference object for scale."
                model["webodm"]["warning"] = msg
                width_out = round(float(width), 2) if np.isfinite(width) and width > 0 else None
                depth_out = round(float(depth), 2) if np.isfinite(depth) and depth > 0 else None
                height_out = None
                try:
                    height_out = round(float(np.nanmax(band) - np.nanmin(band)), 2)
                except Exception:
                    height_out = None
                model["site"].update({"kind": "land", "widthM": width_out, "depthM": depth_out, "heightM": height_out, "latitude": None, "longitude": None, "confidence": confidence, "scaleSource": site_scale_source, "scaleKnown": False})
                model["terrain"].update({"heightsM": heights, "surface": "unknown", "bounds": {"widthM": width_out, "depthM": depth_out}})
                model["estimate"] = {"usableAreaM2": None, "panelCount": None, "systemSizeKw": None, "scaleKnown": False, "scanUsable": False, "assumption": msg}
                logger.info("WebODM scan %s: asset=%s sparse=%s flat=%s valid=%d/%d; area unknown.", task_id, asset_used, sparse, flat, valid_pixels, total_pixels)
                model["webodm"]["availableAssets"] = available_assets
                return model

            if not scale_known:
                model["webodm"]["warning"] = "WebODM completed, but no coordinate system was reported (photos may lack GPS), so the real-world size is unknown."

            if scale_known:
                usable_area = width * depth * 0.65
                panel_count = max(1, int(usable_area / 2.2))
                estimate = {"usableAreaM2": round(usable_area, 1), "panelCount": panel_count, "systemSizeKw": round(panel_count * 0.4, 1), "scaleKnown": True, "scanUsable": True, "assumption": "65% of mapped footprint usable; 2.2 m² per educational model panel; review before design decisions."}
            else:
                usable_area = None
                panel_count = None
                estimate = {"usableAreaM2": None, "panelCount": None, "systemSizeKw": None, "scaleKnown": False, "scanUsable": has_real_scale_source, "assumption": "WebODM did not report a real-world scale (photos may lack GPS), so the mapped size is unknown. Review the 3D model and enter the area manually if needed."}

            height_m = None
            if band is not None:
                try:
                    height_m = round(float(np.nanmax(band) - np.nanmin(band)), 2)
                except Exception:
                    height_m = None

            model["site"].update({"kind": "land", "widthM": round(float(width), 2), "depthM": round(float(depth), 2), "heightM": height_m, "latitude": round(float(center_y), 6) if is_geographic else None, "longitude": round(float(center_x), 6) if is_geographic else None, "confidence": confidence, "scaleSource": site_scale_source, "scaleKnown": scale_known})
            model["terrain"].update({"heightsM": heights, "surface": "hilly" if (max(heights) - min(heights)) > 0.12 else "flat", "bounds": {"widthM": round(float(width), 2), "depthM": round(float(depth), 2)}})
            model["estimate"] = estimate
            model["exposure"] = {"grid8": [1.0] * 64, "source": "solar_model_pending", "confidence": None}
            logger.info("WebODM scan %s: asset=%s width=%.2f m depth=%.2f m area=%s scaleKnown=%s", task_id, asset_used, width, depth, usable_area, scale_known)
            if not model_asset and not scale_known:
                model["webodm"]["warning"] = (model["webodm"].get("warning") or "") + " No 3D model was produced by WebODM."
            return model

    # No readable raster: try extent from task (metre units only).
    if rasterio is None or MemoryFile is None:
        model["webodm"]["warning"] = "Install rasterio to parse WebODM DTM/DSM outputs into dimensions."
        logger.info("WebODM scan %s: rasterio unavailable; area unknown.", task_id)

    if extent_bbox is not None and units_are_metres:
        width = abs(extent_bbox[2] - extent_bbox[0])
        depth = abs(extent_bbox[3] - extent_bbox[1])
        if np.isfinite(width) and np.isfinite(depth) and width > 0 and depth > 0:
            usable_area = width * depth * 0.65
            panel_count = max(1, int(usable_area / 2.2))
            model["site"].update({"kind": "land", "widthM": round(float(width), 2), "depthM": round(float(depth), 2), "heightM": None, "latitude": None, "longitude": None, "confidence": confidence, "scaleSource": "webodm_extent", "scaleKnown": True})
            model["terrain"].update({"heightsM": [0.0] * 64, "surface": "unknown", "bounds": {"widthM": round(float(width), 2), "depthM": round(float(depth), 2)}})
            model["estimate"] = {"usableAreaM2": round(usable_area, 1), "panelCount": panel_count, "systemSizeKw": round(panel_count * 0.4, 1), "scaleKnown": True, "scanUsable": True, "assumption": "65% of mapped footprint usable; 2.2 m² per educational model panel; review before design decisions."}
            model["exposure"] = {"grid8": [1.0] * 64, "source": "solar_model_pending", "confidence": None}
            logger.info("WebODM scan %s: asset=extent width=%.2f m depth=%.2f m area=%s scaleKnown=True", task_id, width, depth, usable_area)
            if not model_asset:
                model["webodm"]["warning"] = "WebODM produced no 3D model, but dimensions came from the task extent."
            return model

    # No real scale available.
    if extent_bbox is not None and not units_are_metres:
        width = abs(extent_bbox[2] - extent_bbox[0])
        depth = abs(extent_bbox[3] - extent_bbox[1])
        if np.isfinite(width) and np.isfinite(depth) and width > 0 and depth > 0:
            model["site"].update({"kind": "land", "widthM": round(float(width), 2), "depthM": round(float(depth), 2), "heightM": None, "latitude": None, "longitude": None, "confidence": confidence, "scaleSource": "webodm_extent_unscaled", "scaleKnown": False})
            model["terrain"].update({"heightsM": [0.0] * 64, "surface": "unknown", "bounds": {"widthM": round(float(width), 2), "depthM": round(float(depth), 2)}})

    if not model_asset and extent_bbox is None:
        model["webodm"]["warning"] = "WebODM completed, but no DTM/DSM download was available and no 3D model was produced. The photos likely did not reconstruct a usable surface. Try more overlapping photos from different angles."
        model["estimate"]["scanUsable"] = False
    elif model_asset:
        if not model["webodm"].get("warning"):
            model["webodm"]["warning"] = "WebODM produced a 3D model, but no real-world scale, so the area is unknown."
        model["estimate"]["scanUsable"] = True
    else:
        if not model["webodm"].get("warning"):
            model["webodm"]["warning"] = "WebODM completed, but no coordinate system was reported (photos may lack GPS), so the real-world size is unknown."
        model["estimate"]["scanUsable"] = bool(extent_bbox is not None)
    model["estimate"].update({"usableAreaM2": None, "panelCount": None, "systemSizeKw": None, "scaleKnown": False, "assumption": "WebODM did not report a real-world scale (photos may lack GPS/GCPs), so the mapped size is unknown. Review the 3D model and enter the area manually if needed."})
    logger.info("WebODM scan %s: asset=%s width=%s depth=%s area=None scaleKnown=False modelAvailable=%s", task_id, (asset_used or (extent_bbox and "extent") or "none"), model["site"].get("widthM"), model["site"].get("depthM"), bool(model_asset))
    return model
