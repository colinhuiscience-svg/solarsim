from __future__ import annotations

import json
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


class WebODMError(RuntimeError):
    pass


MIN_WEBODM_PHOTOS = 5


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


def site_model_from_task(client: WebODMClient, task: dict) -> dict:
    task_id = task.get("id")
    status, status_code = _status(task)
    model = {
        "schemaVersion": 1,
        "site": {"kind": "unknown", "widthM": None, "depthM": None, "heightM": None, "latitude": None, "longitude": None, "confidence": 0.0, "scaleSource": "webodm_pending"},
        "terrain": {"heightsM": [0.0] * 64, "surface": "unknown", "obstacles": [], "bounds": {"widthM": None, "depthM": None}},
        "exposure": {"grid8": [1.0] * 64, "source": "solar_model_pending", "confidence": 0.0},
        "webodm": {"taskId": task_id, "projectId": client.project_id, "status": status, "statusCode": status_code, "task": task},
        "estimate": {"usableAreaM2": None, "panelCount": None, "systemSizeKw": None, "assumption": "Awaiting a georeferenced WebODM surface result."},
    }
    if status != "completed" or rasterio is None or MemoryFile is None:
        if status == "completed" and rasterio is None:
            model["webodm"]["warning"] = "Install rasterio to parse WebODM DTM/DSM outputs into dimensions."
        return model

    raster_bytes = None
    asset_used = None
    for asset_name in ("dtm.tif", "dsm.tif"):
        raster_bytes = client.download(task_id, asset_name)
        if raster_bytes:
            asset_used = asset_name
            break
    if not raster_bytes:
        model["webodm"]["warning"] = "WebODM completed, but no DTM/DSM download was available for dimension extraction."
        return model

    with MemoryFile(BytesIO(raster_bytes)) as memory_file:
        with memory_file.open() as dataset:
            bounds = dataset.bounds
            width = abs(float(bounds.right - bounds.left))
            depth = abs(float(bounds.top - bounds.bottom))
            band = dataset.read(1, masked=True).filled(0)
            heights = _resize_grid(band)
            if dataset.crs and dataset.crs.is_geographic:
                center_lat = (bounds.top + bounds.bottom) / 2
                width *= 111320 * max(0.1, np.cos(np.deg2rad(center_lat)))
                depth *= 110540
            center_x = (bounds.left + bounds.right) / 2
            center_y = (bounds.bottom + bounds.top) / 2
            confidence = 0.78 if dataset.crs else 0.58

    usable_area = width * depth * 0.65
    panel_count = max(1, int(usable_area / 2.2))
    model["site"].update({"kind": "land", "widthM": round(width, 2), "depthM": round(depth, 2), "heightM": round(float(np.nanmax(band) - np.nanmin(band)), 2), "latitude": round(float(center_y), 6) if dataset.crs and dataset.crs.is_geographic else None, "longitude": round(float(center_x), 6) if dataset.crs and dataset.crs.is_geographic else None, "confidence": confidence, "scaleSource": f"webodm_{asset_used}"})
    model["terrain"].update({"heightsM": heights, "surface": "hilly" if max(heights) - min(heights) > 0.12 else "flat", "bounds": {"widthM": round(width, 2), "depthM": round(depth, 2)}})
    model["estimate"] = {"usableAreaM2": round(usable_area, 1), "panelCount": panel_count, "systemSizeKw": round(panel_count * 0.4, 1), "assumption": "65% of mapped footprint usable; 2.2 m² per educational model panel; review before design decisions."}
    model["exposure"] = {"grid8": [1.0] * 64, "source": "solar_model_pending", "confidence": confidence}
    return model
