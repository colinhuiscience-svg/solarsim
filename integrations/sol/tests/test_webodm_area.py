import os
import types
import numpy as np


def _fake_dataset(bounds, crs, band):
    class _Masked:
        def filled(self, _value):
            return band

    class _DS:
        def __init__(self):
            self.bounds = types.SimpleNamespace(**bounds)
            self.crs = crs

        def read(self, *args, **kwargs):
            return _Masked()

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    return _DS()


def _patch_memory_file(monkeypatch, webodm, dataset):
    class _MF:
        def __init__(self, *args, **kwargs):
            pass

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

        def open(self):
            return dataset

    monkeypatch.setattr(webodm, "MemoryFile", _MF)


def _client(payload_bytes=b"fake"):
    class _Client:
        project_id = "3"

        def download(self, task_id, asset_name):
            if asset_name in ("dtm.tif", "dsm.tif"):
                return payload_bytes
            return None

    return _Client()


def test_webodm_degenerate_bounds_do_not_produce_zero_area(monkeypatch):
    monkeypatch.setenv("WEBODM_URL", "http://127.0.0.1:8000")
    monkeypatch.setenv("WEBODM_TOKEN", "test-token")
    monkeypatch.setenv("WEBODM_PROJECT_ID", "3")
    import webodm
    import types

    ds = _fake_dataset({"left": 5, "right": 5, "top": 10, "bottom": 0}, types.SimpleNamespace(is_geographic=False), np.array([[1, 2], [3, 4]]))
    _patch_memory_file(monkeypatch, webodm, ds)

    model = webodm.site_model_from_task(_client(), {"id": 7, "status": 40, "statusLabel": "completed"})
    estimate = model["estimate"]
    assert estimate["usableAreaM2"] is None
    assert estimate["scaleKnown"] is False
    assert "empty or invalid" in (model["webodm"].get("warning") or "").lower() or "empty" in (estimate.get("assumption") or "").lower()
    assert model["site"].get("scaleKnown") is False


def test_webodm_missing_crs_marks_size_unknown(monkeypatch):
    monkeypatch.setenv("WEBODM_URL", "http://127.0.0.1:8000")
    monkeypatch.setenv("WEBODM_TOKEN", "test-token")
    monkeypatch.setenv("WEBODM_PROJECT_ID", "3")
    import webodm
    import types

    ds = _fake_dataset({"left": 0, "right": 10, "top": 10, "bottom": 0}, None, np.array([[1, 2], [3, 4]]))
    _patch_memory_file(monkeypatch, webodm, ds)

    model = webodm.site_model_from_task(_client(), {"id": 8, "status": 40, "statusLabel": "completed"})
    estimate = model["estimate"]
    assert estimate["usableAreaM2"] is None
    assert estimate["scaleKnown"] is False
    assert model["site"]["widthM"] == 10.0
    assert model["site"]["depthM"] == 10.0
    assert "scale" in (model["webodm"].get("warning") or "").lower() or "scale" in (estimate.get("assumption") or "").lower()


def test_webodm_no_raster_returns_unknown_without_zero(monkeypatch):
    monkeypatch.setenv("WEBODM_URL", "http://127.0.0.1:8000")
    monkeypatch.setenv("WEBODM_TOKEN", "test-token")
    monkeypatch.setenv("WEBODM_PROJECT_ID", "3")
    import webodm

    class _ClientNoRaster:
        project_id = "3"

        def download(self, task_id, asset_name):
            return None

    model = webodm.site_model_from_task(_ClientNoRaster(), {"id": 9, "status": 40, "statusLabel": "completed"})
    assert model["estimate"]["usableAreaM2"] is None
    assert "no dtm" in (model["webodm"].get("warning") or "").lower() or "no dsm" in (model["webodm"].get("warning") or "").lower() or "download" in (model["webodm"].get("warning") or "").lower()


def test_webodm_normal_bounds_produce_positive_area(monkeypatch):
    monkeypatch.setenv("WEBODM_URL", "http://127.0.0.1:8000")
    monkeypatch.setenv("WEBODM_TOKEN", "test-token")
    monkeypatch.setenv("WEBODM_PROJECT_ID", "3")
    import webodm
    import types

    ds = _fake_dataset({"left": 0, "right": 10, "top": 10, "bottom": 0}, types.SimpleNamespace(is_geographic=False), np.array([[1, 2], [3, 4]]))
    _patch_memory_file(monkeypatch, webodm, ds)

    model = webodm.site_model_from_task(_client(), {"id": 10, "status": 40, "statusLabel": "completed"})
    assert model["estimate"]["usableAreaM2"] == 65.0
    assert model["estimate"]["scaleKnown"] is True
    assert model["site"]["widthM"] == 10.0
    assert model["site"]["depthM"] == 10.0


def test_webodm_no_usable_surface_sets_scan_unusable(monkeypatch):
    monkeypatch.setenv("WEBODM_URL", "http://127.0.0.1:8000")
    monkeypatch.setenv("WEBODM_TOKEN", "test-token")
    monkeypatch.setenv("WEBODM_PROJECT_ID", "3")
    import webodm

    class _ClientNoSurface:
        project_id = "3"

        def download(self, task_id, asset_name):
            return None

    model = webodm.site_model_from_task(
        _ClientNoSurface(),
        {"id": 11, "status": 40, "statusLabel": "completed", "available_assets": []},
    )
    assert model["estimate"]["usableAreaM2"] is None
    assert model["estimate"]["scanUsable"] is False
    assert model["webodm"]["modelAvailable"] is False
    assert model["webodm"]["modelAsset"] is None
    warning = (model["webodm"].get("warning") or "").lower()
    assert "photos" in warning or "reconstruct" in warning or "surface" in warning


def test_webodm_model_available_flag_false_when_absent(monkeypatch):
    monkeypatch.setenv("WEBODM_URL", "http://127.0.0.1:8000")
    monkeypatch.setenv("WEBODM_TOKEN", "test-token")
    monkeypatch.setenv("WEBODM_PROJECT_ID", "3")
    import webodm

    class _ClientNoRaster:
        project_id = "3"

        def download(self, task_id, asset_name):
            return None

    model = webodm.site_model_from_task(
        _ClientNoRaster(),
        {"id": 12, "status": 40, "statusLabel": "completed", "available_assets": ["orthophoto.tif"]},
    )
    assert model["webodm"]["modelAvailable"] is False
    assert model["webodm"]["modelAsset"] is None


def test_webodm_failed_status_is_not_usable(monkeypatch):
    monkeypatch.setenv("WEBODM_URL", "http://127.0.0.1:8000")
    monkeypatch.setenv("WEBODM_TOKEN", "test-token")
    monkeypatch.setenv("WEBODM_PROJECT_ID", "3")
    import webodm

    class _Client:
        project_id = "3"

        def download(self, task_id, asset_name):
            return None

    model = webodm.site_model_from_task(_Client(), {"id": 13, "status": 30, "statusLabel": "failed"})
    assert model["estimate"]["usableAreaM2"] is None
    assert model["estimate"]["scanUsable"] is False
    assert model["webodm"]["status"] == "failed"
