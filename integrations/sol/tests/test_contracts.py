from hardware import build_hardware_packet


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
