import os
import types


def _load_app():
    analysis = types.ModuleType("analysis")
    analysis.analyze_image = lambda _path: {}
    physics = types.ModuleType("physics")
    physics.run_solar_timeseries = lambda *args: {}
    hardware = types.ModuleType("hardware")
    hardware.build_hardware_packet = lambda payload: payload
    import sys
    sys.modules.update({"analysis": analysis, "physics": physics, "hardware": hardware})
    sys.modules.pop("app", None)
    import app as sol_app
    return sol_app


def _env(monkeypatch):
    monkeypatch.setenv("WEBODM_URL", "http://127.0.0.1:8000")
    monkeypatch.setenv("WEBODM_TOKEN", "test-token")
    monkeypatch.setenv("WEBODM_PROJECT_ID", "3")


def test_webodm_scan_status_returns_error_when_webodm_fails(monkeypatch):
    _env(monkeypatch)
    sol_app = _load_app()
    from webodm import WebODMError

    def fail(self, task_id):
        raise WebODMError("Could not reach WebODM.")

    monkeypatch.setattr(sol_app.WebODMClient, "get_task", fail)
    client = sol_app.app.test_client()
    response = client.get("/api/webodm/scan/missing-task")
    assert response.status_code == 503
    payload = response.get_json()
    assert payload["status"] == "error"
    assert "WebODM" in payload["message"]


def test_webodm_model_endpoint_returns_404_when_no_model(monkeypatch):
    _env(monkeypatch)
    sol_app = _load_app()

    monkeypatch.setattr(sol_app.WebODMClient, "download_model", lambda self, task_id: None)
    client = sol_app.app.test_client()
    response = client.get("/api/webodm/scan/no-model-task/model")
    assert response.status_code == 404
    payload = response.get_json()
    assert payload["status"] == "error"
    assert "model" in payload["message"].lower()


def test_webodm_model_endpoint_returns_503_on_webodm_error(monkeypatch):
    _env(monkeypatch)
    sol_app = _load_app()
    from webodm import WebODMError

    def fail(self, task_id):
        raise WebODMError("WebODM authentication failed.")

    monkeypatch.setattr(sol_app.WebODMClient, "download_model", fail)
    client = sol_app.app.test_client()
    response = client.get("/api/webodm/scan/err-task/model")
    assert response.status_code == 503
    payload = response.get_json()
    assert payload["status"] == "error"
