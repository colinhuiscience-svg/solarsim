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


def test_webodm_scan_uses_high_quality_profile_by_default(monkeypatch):
    import io
    _env(monkeypatch)
    sol_app = _load_app()
    captured = {}

    def fake_create_task(self, uploads, options=None):
        captured["options"] = options
        return {"id": 999}

    monkeypatch.setattr(sol_app.WebODMClient, "create_task", fake_create_task)
    client = sol_app.app.test_client()
    files = [(io.BytesIO(b"x"), f"p{i}.jpg") for i in range(5)]
    response = client.post("/api/webodm/scan", data={"images": files}, content_type="multipart/form-data")
    assert response.status_code == 202
    options = {item["name"]: item["value"] for item in captured["options"]}
    assert options["feature-quality"] == "high"
    assert options["pc-quality"] == "high"
    assert options["dsm"] is True


def test_webodm_scan_fallback_profile_on_request(monkeypatch):
    import io
    _env(monkeypatch)
    sol_app = _load_app()
    captured = {}

    def fake_create_task(self, uploads, options=None):
        captured["options"] = options
        return {"id": 1000}

    monkeypatch.setattr(sol_app.WebODMClient, "create_task", fake_create_task)
    client = sol_app.app.test_client()
    files = [(io.BytesIO(b"x"), f"p{i}.jpg") for i in range(5)]
    response = client.post("/api/webodm/scan", data={"images": files, "profile": "fallback"}, content_type="multipart/form-data")
    assert response.status_code == 202
    options = {item["name"]: item["value"] for item in captured["options"]}
    assert options["feature-quality"] == "medium"


def test_webodm_scan_converts_heic_to_jpeg(monkeypatch):
    import io
    _env(monkeypatch)
    sol_app = _load_app()
    captured = {}

    def fake_create_task(self, uploads, options=None):
        captured["uploads"] = uploads
        return {"id": 1001}

    monkeypatch.setattr(sol_app.WebODMClient, "create_task", fake_create_task)
    client = sol_app.app.test_client()

    from PIL import Image
    import pillow_heif
    pillow_heif.register_heif_opener()
    img = Image.new("RGB", (4, 4), color=(10, 20, 30))
    buf = io.BytesIO()
    img.save(buf, format="HEIF")
    buf.seek(0)
    data = buf.getvalue()

    files = [(io.BytesIO(data), "photo.heic")] + [(io.BytesIO(b"x"), f"p{i}.jpg") for i in range(4)]
    response = client.post("/api/webodm/scan", data={"images": files}, content_type="multipart/form-data")
    assert response.status_code == 202
    names = [u[0] for u in captured["uploads"]]
    assert "photo.jpg" in names
    assert all(u[2] == "image/jpeg" or u[0].endswith(".jpg") for u in captured["uploads"] if u[0] == "photo.jpg")


def test_webodm_scan_heic_conversion_failure_returns_clear_warning(monkeypatch):
    import io
    _env(monkeypatch)
    sol_app = _load_app()
    client = sol_app.app.test_client()
    files = [(io.BytesIO(b"not-a-heic"), "bad.heic")] + [(io.BytesIO(b"x"), f"p{i}.jpg") for i in range(4)]
    response = client.post("/api/webodm/scan", data={"images": files}, content_type="multipart/form-data")
    assert response.status_code == 400
    payload = response.get_json()
    assert "Could not convert HEIC" in payload["message"]
