from __future__ import annotations

from collections import Counter
from datetime import date, timedelta
import math
from typing import Any

import requests

FORECAST_URL = "https://api.open-meteo.com/v1/forecast"
ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive"
MAX_WINDOW_DAYS = 30
MAX_FORECAST_DAYS_AHEAD = 16
ARCHIVE_LAG_DAYS = 5
REQUEST_TIMEOUT = (2, 8)
HOURLY_FIELDS = (
    "temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation,"
    "cloud_cover,weather_code,shortwave_radiation,direct_normal_irradiance,diffuse_radiation"
)


class WeatherError(RuntimeError):
    """Safe, user-facing weather retrieval error without provider internals."""


def _finite_number(value: Any, name: str, minimum: float, maximum: float) -> float:
    try:
        parsed = float(value)
    except (TypeError, ValueError) as exc:
        raise WeatherError(f"{name} must be a number.") from exc
    if not math.isfinite(parsed) or not minimum <= parsed <= maximum:
        raise WeatherError(f"{name} must be between {minimum:g} and {maximum:g}.")
    return parsed


def _parse_date(value: Any, name: str = "date") -> date:
    if not isinstance(value, str):
        raise WeatherError(f"{name} must be an ISO date (YYYY-MM-DD).")
    try:
        return date.fromisoformat(value)
    except ValueError as exc:
        raise WeatherError(f"{name} must be an ISO date (YYYY-MM-DD).") from exc


def validate_request(payload: dict[str, Any]) -> tuple[float, float, date, date, bool]:
    latitude = _finite_number(payload.get("latitude"), "Latitude", -90, 90)
    longitude = _finite_number(payload.get("longitude"), "Longitude", -180, 180)
    start = _parse_date(payload.get("date"), "Simulation date")
    try:
        requested_days = int(payload.get("durationDays", 1))
    except (TypeError, ValueError) as exc:
        raise WeatherError("durationDays must be a whole number.") from exc
    if not 1 <= requested_days <= 36500:
        raise WeatherError("durationDays must be between 1 and 36500.")
    window_days = min(requested_days, MAX_WINDOW_DAYS)
    end = start + timedelta(days=window_days - 1)
    return latitude, longitude, start, end, requested_days > MAX_WINDOW_DAYS


def _source_for(start: date, today: date) -> tuple[str, str] | None:
    if start < today - timedelta(days=ARCHIVE_LAG_DAYS):
        return "historical", ARCHIVE_URL
    if start <= today + timedelta(days=MAX_FORECAST_DAYS_AHEAD):
        return "forecast", FORECAST_URL
    return None


def _values(hourly: dict[str, Any], key: str) -> list[float]:
    values = hourly.get(key) or []
    result = []
    for value in values:
        try:
            number = float(value)
        except (TypeError, ValueError):
            continue
        if math.isfinite(number):
            result.append(number)
    return result


def _average(values: list[float]) -> float | None:
    return round(sum(values) / len(values), 2) if values else None


def _sum(values: list[float]) -> float:
    return round(sum(values), 2)


def _mode(values: list[float]) -> int | None:
    if not values:
        return None
    return int(Counter(round(value) for value in values).most_common(1)[0][0])


def _summarize(hourly: dict[str, Any]) -> dict[str, Any]:
    temperature = _values(hourly, "temperature_2m")
    humidity = _values(hourly, "relative_humidity_2m")
    wind_kmh = _values(hourly, "wind_speed_10m")
    return {
        "temperatureC": _average(temperature),
        "temperatureMinC": round(min(temperature), 2) if temperature else None,
        "temperatureMaxC": round(max(temperature), 2) if temperature else None,
        "relativeHumidityPct": _average(humidity),
        "windSpeedMs": round((_average(wind_kmh) or 0) / 3.6, 2) if wind_kmh else None,
        "cloudCoverPct": _average(_values(hourly, "cloud_cover")),
        "precipitationMm": _sum(_values(hourly, "precipitation")),
        "weatherCode": _mode(_values(hourly, "weather_code")),
        "shortwaveRadiationWm2": _average(_values(hourly, "shortwave_radiation")),
        "directNormalIrradianceWm2": _average(_values(hourly, "direct_normal_irradiance")),
        "diffuseRadiationWm2": _average(_values(hourly, "diffuse_radiation")),
    }


def _fallback(latitude: float, longitude: float, start: date, end: date, capped: bool, reason: str) -> dict[str, Any]:
    return {
        "status": "fallback",
        "provider": "Open-Meteo",
        "source": "educational_weather_model",
        "sourceLabel": "SolarSim educational weather model",
        "reason": reason,
        "latitude": latitude,
        "longitude": longitude,
        "startDate": start.isoformat(),
        "endDate": end.isoformat(),
        "windowDays": (end - start).days + 1,
        "windowCapped": capped,
        "summary": None,
    }


def get_weather(payload: dict[str, Any], *, today: date | None = None, http_get=requests.get) -> dict[str, Any]:
    latitude, longitude, start, end, capped = validate_request(payload)
    today = today or date.today()
    source = _source_for(start, today)
    if source is None:
        return _fallback(latitude, longitude, start, end, capped, "No forecast is available that far ahead; choose a nearer date or use the manual weather model.")
    source_kind, url = source
    params = {
        "latitude": latitude,
        "longitude": longitude,
        "start_date": start.isoformat(),
        "end_date": end.isoformat(),
        "hourly": HOURLY_FIELDS,
        "timezone": "auto",
        "wind_speed_unit": "kmh",
    }
    try:
        response = http_get(url, params=params, timeout=REQUEST_TIMEOUT)
        response.raise_for_status()
        document = response.json()
        hourly = document.get("hourly")
        if not isinstance(hourly, dict) or not hourly.get("time"):
            raise WeatherError("The weather provider returned no hourly observations for this window.")
    except WeatherError:
        raise
    except (requests.RequestException, ValueError, TypeError) as exc:
        raise WeatherError("Trusted weather data is temporarily unavailable; the educational weather model remains active.") from exc
    return {
        "status": "fetched",
        "provider": "Open-Meteo",
        "source": source_kind,
        "sourceLabel": f"Open-Meteo {source_kind} weather",
        "endpoint": url,
        "latitude": latitude,
        "longitude": longitude,
        "startDate": start.isoformat(),
        "endDate": end.isoformat(),
        "windowDays": (end - start).days + 1,
        "windowCapped": capped,
        "timezone": document.get("timezone"),
        "summary": _summarize(hourly),
        "hourly": {"time": hourly.get("time", [])[: MAX_WINDOW_DAYS * 24]},
    }
