from __future__ import annotations

from datetime import datetime
from zoneinfo import ZoneInfo

import numpy as np
import pandas as pd
import pvlib
from pvlib.location import Location


def _parse_time(value: str) -> datetime:
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=ZoneInfo("UTC"))


def run_solar_timeseries(latitude: float, longitude: float, start: str, end: str, exposure_grid: list[float]) -> dict:
    if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
        raise ValueError("Latitude must be between -90 and 90 and longitude between -180 and 180.")
    start_dt, end_dt = _parse_time(start), _parse_time(end)
    if end_dt <= start_dt:
        raise ValueError("The end time must be after the start time.")
    if len(exposure_grid) != 64 or any(not 0 <= float(value) <= 1 for value in exposure_grid):
        raise ValueError("exposure.grid8 must contain exactly 64 values between 0 and 1.")

    times = pd.date_range(start_dt, end_dt, freq="15min", inclusive="left")
    if len(times) == 0:
        raise ValueError("The time window must be at least 15 minutes.")
    if len(times) > 24 * 14 * 4:
        raise ValueError("Time windows are limited to 14 days for this prototype endpoint.")
    solpos = pvlib.solarposition.get_solarposition(times, latitude, longitude)
    zenith = solpos["apparent_zenith"].clip(0, 180)
    # pvlib's Location expects an IANA timezone name, while user input may carry
    # a fixed offset such as +08:00. The aware DatetimeIndex still preserves the
    # requested instant; use UTC for the Location metadata in that case.
    location_tz = getattr(times.tz, "zone", None) or "UTC"
    location = Location(latitude, longitude, tz=location_tz, altitude=0, name="Sol site")
    clearsky = location.get_clearsky(times, model="ineichen")
    ghi = clearsky["ghi"].fillna(0).clip(lower=0)
    dni = clearsky["dni"].fillna(0).clip(lower=0)
    exposure = np.asarray(exposure_grid, dtype=float)
    cell_ghi = [[round(float(value * exp), 3) for value in ghi] for exp in exposure]
    return {
        "timezone": str(times.tz),
        "start": times[0].isoformat() if len(times) else start_dt.isoformat(),
        "end": end_dt.isoformat(),
        "stepMinutes": 15,
        "ghiWm2": [round(float(value), 3) for value in ghi],
        "dniWm2": [round(float(value), 3) for value in dni],
        "sunElevationDeg": [round(float(value), 3) for value in solpos["apparent_elevation"]],
        "cellGhiWm2": cell_ghi,
        "grid8": [round(float(value), 4) for value in exposure],
        "source": "pvlib_clear_sky",
        "confidence": 0.45,
    }
