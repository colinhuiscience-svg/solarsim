from hardware import build_hardware_packet
import sys
import types
from datetime import date


def _load_app_without_optional_analysis_dependencies():
    analysis = types.ModuleType("analysis")
    analysis.analyze_image = lambda _path: {}
    physics = types.ModuleType("physics")
    physics.run_solar_timeseries = lambda *args: {}
    hardware = types.ModuleType("hardware")
    hardware.build_hardware_packet = lambda payload: payload
    sys.modules.update({"analysis": analysis, "physics": physics, "hardware": hardware})
    sys.modules.pop("app", None)
    import app as sol_app
    return sol_app


def test_hardware_packet_has_64_bounded_cells():
    model = {"site": {"confidence": 0.7}, "exposure": {"grid8": [0.5] * 64}}
    packet = build_hardware_packet(model, sequence=9)
    assert packet["schemaVersion"] == 1
    assert packet["sequence"] == 9
    assert len(packet["cells"]) == 64
    assert all(0 <= cell["heightMm"] <= 120 for cell in packet["cells"])
    assert packet["mode"] == "simulation-only"
    assert packet["checksumSha256"]


def test_hardware_packet_rejects_wrong_grid_size():
    try:
        build_hardware_packet({"site": {}, "exposure": {"grid8": [0.5]}})
    except ValueError as exc:
        assert "64" in str(exc)
    else:
        raise AssertionError("wrong grid size should be rejected")


def test_health_reports_webodm_reachability(monkeypatch):
    monkeypatch.setenv("WEBODM_URL", "http://127.0.0.1:8000")
    monkeypatch.setenv("WEBODM_TOKEN", "test-token")
    monkeypatch.setenv("WEBODM_PROJECT_ID", "3")

    sol_app = _load_app_without_optional_analysis_dependencies()
    monkeypatch.setattr(sol_app.WebODMClient, "check_connection", lambda self: None)
    response = sol_app.app.test_client().get("/api/health")

    assert response.status_code == 200
    assert response.get_json()["webodm"] == "ready"


def test_health_reports_unavailable_webodm(monkeypatch):
    monkeypatch.setenv("WEBODM_URL", "http://127.0.0.1:8000")
    monkeypatch.setenv("WEBODM_TOKEN", "test-token")
    monkeypatch.setenv("WEBODM_PROJECT_ID", "3")

    sol_app = _load_app_without_optional_analysis_dependencies()
    from webodm import WebODMError

    def unavailable(_self):
        raise WebODMError("Could not reach WebODM.")

    monkeypatch.setattr(sol_app.WebODMClient, "check_connection", unavailable)
    response = sol_app.app.test_client().get("/api/health")

    assert response.status_code == 200
    payload = response.get_json()
    assert payload["webodm"] == "unavailable"
    assert payload["webodmConfigured"] is True


def test_webodm_connection_probe_targets_configured_project(monkeypatch):
    monkeypatch.setenv("WEBODM_URL", "http://127.0.0.1:8000")
    monkeypatch.setenv("WEBODM_TOKEN", "test-token")
    monkeypatch.setenv("WEBODM_PROJECT_ID", "3")

    import webodm

    calls = {}

    class Response:
        status_code = 200

    def fake_get(url, **kwargs):
        calls.update(url=url, kwargs=kwargs)
        return Response()

    monkeypatch.setattr(webodm.requests, "get", fake_get)
    webodm.WebODMClient().check_connection()

    assert calls["url"] == "http://127.0.0.1:8000/api/projects/3/"
    assert calls["kwargs"]["timeout"] == (2, 5)
    assert calls["kwargs"]["headers"]["Authorization"] == "JWT test-token"


def test_weather_success_uses_fixed_source_and_bounded_window(monkeypatch):
    import weather

    calls = {}

    class Response:
        def raise_for_status(self):
            return None

        def json(self):
            return {
                "timezone": "Asia/Hong_Kong",
                "hourly": {
                    "time": ["2026-06-21T00:00", "2026-06-21T01:00"],
                    "temperature_2m": [28, 30],
                    "relative_humidity_2m": [70, 60],
                    "wind_speed_10m": [14.4, 18],
                    "precipitation": [0, 0.2],
                    "cloud_cover": [20, 40],
                    "weather_code": [1, 1],
                    "shortwave_radiation": [0, 100],
                    "direct_normal_irradiance": [0, 120],
                    "diffuse_radiation": [0, 20],
                },
            }

    def fake_get(url, **kwargs):
        calls.update(url=url, kwargs=kwargs)
        return Response()

    result = weather.get_weather({"latitude": 22.3, "longitude": 114.2, "date": "2026-06-21", "durationDays": 9125}, today=date(2026, 11, 28), http_get=fake_get)
    assert result["status"] == "fetched"
    assert result["source"] == "historical"
    assert calls["url"] == weather.ARCHIVE_URL
    assert calls["kwargs"]["timeout"] == (2, 8)
    assert calls["kwargs"]["params"]["end_date"] == "2026-07-20"
    assert result["windowCapped"] is True
    assert result["summary"]["windSpeedMs"] == 4.5


def test_weather_rejects_invalid_coordinates_and_date():
    import weather

    for payload in (
        {"latitude": 91, "longitude": 0, "date": "2026-06-21"},
        {"latitude": 0, "longitude": 181, "date": "2026-06-21"},
        {"latitude": 0, "longitude": 0, "date": "21-06-2026"},
    ):
        try:
            weather.validate_request(payload)
        except weather.WeatherError:
            pass
        else:
            raise AssertionError("invalid weather request should be rejected")


def test_weather_timeout_is_sanitized(monkeypatch):
    import requests
    import weather

    def timeout(*_args, **_kwargs):
        raise requests.Timeout("Authorization: Bearer secret-token")

    monkeypatch.setattr(weather, "REQUEST_TIMEOUT", (0.01, 0.01))
    try:
        weather.get_weather({"latitude": 0, "longitude": 0, "date": "2026-06-21"}, today=date(2026, 11, 28), http_get=timeout)
    except weather.WeatherError as exc:
        assert "secret-token" not in str(exc)
        assert "temporarily unavailable" in str(exc)
    else:
        raise AssertionError("weather timeout should be converted to WeatherError")


def test_weather_future_date_returns_manual_fallback_without_network():
    import weather

    def should_not_call(*_args, **_kwargs):
        raise AssertionError("unsupported future date must not call provider")

    result = weather.get_weather({"latitude": 0, "longitude": 0, "date": "2027-12-01", "durationDays": 1}, today=date(2026, 11, 28), http_get=should_not_call)
    assert result["status"] == "fallback"
    assert result["source"] == "educational_weather_model"


def test_webodm_site_model_can_pair_weather_without_changing_geometry(monkeypatch):
    sol_app = _load_app_without_optional_analysis_dependencies()
    monkeypatch.setattr(sol_app, "get_weather", lambda payload: {"status": "fetched", "source": "forecast", "latitude": float(payload["latitude"])})
    model = {"site": {"widthM": 10}, "terrain": {"surface": "hilly"}, "webodm": {"status": "completed"}}
    paired = sol_app.pair_site_model_with_weather(model, {"latitude": "22.3", "longitude": "114.2", "date": "2026-06-21", "durationDays": "1"})
    assert paired["terrain"]["surface"] == "hilly"
    assert paired["site"]["widthM"] == 10
    assert paired["weather"]["source"] == "forecast"
