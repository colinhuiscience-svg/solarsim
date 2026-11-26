from __future__ import annotations

import hashlib
import json

MIN_HEIGHT_MM = 0
MAX_HEIGHT_MM = 120


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def build_hardware_packet(site_model: dict, sequence: int = 0) -> dict:
    exposure = site_model.get("exposure", {}).get("grid8", [])
    if len(exposure) != 64:
        raise ValueError("A hardware packet requires exactly 64 exposure values.")
    cells = []
    for index, raw in enumerate(exposure):
        value = _clamp(float(raw), 0, 1)
        # Higher modeled exposure raises the physical terrain cell slightly and shifts LED blue→red.
        height = round(MIN_HEIGHT_MM + value * (MAX_HEIGHT_MM - MIN_HEIGHT_MM), 1)
        red = round(255 * value)
        blue = round(255 * (1 - value))
        green = round(120 * (1 - abs(value - 0.5) * 2))
        cells.append({"index": index, "heightMm": height, "led": {"r": red, "g": green, "b": blue}, "quality": site_model.get("site", {}).get("confidence", 0)})
    packet = {"schemaVersion": 1, "sequence": int(sequence), "cells": cells, "limits": {"minHeightMm": MIN_HEIGHT_MM, "maxHeightMm": MAX_HEIGHT_MM}, "mode": "simulation-only"}
    canonical = json.dumps(packet, sort_keys=True, separators=(",", ":")).encode("utf-8")
    packet["checksumSha256"] = hashlib.sha256(canonical).hexdigest()
    return packet
