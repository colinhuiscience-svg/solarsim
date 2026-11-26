from __future__ import annotations

from pathlib import Path

import cv2
import numpy as np


def _as_grid(values: np.ndarray) -> list[list[float]]:
    values = np.clip(values.astype(np.float32), 0, 1)
    return [[round(float(value), 4) for value in row] for row in values.tolist()]


def analyze_image(image_path: Path) -> dict:
    image = cv2.imread(str(image_path), cv2.IMREAD_COLOR)
    if image is None or image.size == 0:
        raise ValueError("The image could not be decoded. Upload a valid JPG, PNG, or WEBP file.")
    height, width = image.shape[:2]
    if width < 64 or height < 64:
        raise ValueError("The image is too small. Use an image at least 64×64 pixels.")

    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    edges = cv2.Canny(blurred, 50, 150)
    resized = cv2.resize(edges, (8, 8), interpolation=cv2.INTER_AREA)
    edge_grid = np.clip(resized.astype(np.float32) / 255.0, 0, 1)

    # This is an explicit low-confidence fallback, not a claim of metric 3D reconstruction.
    # A production deployment should replace it with segmentation + depth/scale estimation.
    exposure_grid = np.clip(0.82 - edge_grid * 0.42, 0.2, 1.0)
    site_model = {
        "schemaVersion": 1,
        "site": {
            "kind": "unknown",
            "widthM": None,
            "depthM": None,
            "heightM": None,
            "latitude": 22.3,
            "longitude": 114.2,
            "confidence": 0.18,
            "scaleSource": "not_available",
            "imageSizePx": {"width": width, "height": height},
        },
        "terrain": {
            "heightsM": [0.0] * 64,
            "surface": "flat",
            "obstacles": [],
            "bounds": {"widthM": None, "depthM": None},
        },
        "exposure": {
            "grid8": [value for row in _as_grid(exposure_grid) for value in row],
            "source": "image_heuristic",
            "confidence": 0.18,
        },
        "analysis": {
            "edgeGrid8": [value for row in _as_grid(edge_grid) for value in row],
            "method": "opencv_canny_fallback",
            "warning": "Photo-only estimate; provide a measured dimension or depth source before using for physical deployment.",
        },
    }
    return {"siteModel": site_model}
