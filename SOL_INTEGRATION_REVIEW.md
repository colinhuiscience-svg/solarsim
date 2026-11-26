# Sol × SolarSim integration review

## Executive summary

The attached Sol archive is a useful proof-of-concept outline, but it is not yet an executable end-to-end integration. The Flask route currently returns mocked data, the computer-vision step is a grayscale edge detector rather than an AI dimension/terrain estimator, the physics engine evaluates one fixed UTC timestamp, and the browser connector contains multiple runtime blockers plus no real hardware transport. SolarSim already has the strongest reusable pieces for the final experience: a Three.js interactive center stage, a physics-informed cost/energy model, deployment-specific visual scenes, and live simulation time. The right path is to make Sol a typed site-analysis service and add a narrow adapter into SolarSim rather than copying the connector directly into the app.

**Review verdict: Request changes before integration.** The concept is compatible with SolarSim, but the current archive is a scaffold and cannot safely drive the simulator or physical hardware as-is.

## What works today

| Runthrough step | Current Sol status | SolarSim readiness | Assessment |
|---|---|---|---|
| 1. User takes a photo | Flask has a placeholder `image_path` field | No upload UI or endpoint | **Skeleton only** |
| 2. AI scans dimensions | OpenCV edge thresholding returns an obstruction bitmap | No site-analysis data contract | **Does not meet requirement** |
| 3. Sunlight and weather for a timeframe | `pvlib` is used once at a fixed timestamp | SolarSim has editable educational presets, not external site weather | **Partial, needs time-series service** |
| 4. 3D site model appears | Connector calls an undefined function | Three.js scene is reusable but currently procedural/configuration-driven | **Good insertion point, adapter required** |
| 5. 8×8 pistons + LEDs | No serial implementation or hardware protocol | No hardware bridge | **Not implemented** |
| Consumer power/cost estimate | SolarSim already calculates energy, LCOE, payback, cost, CO₂ and household equivalents | Site geometry/exposure is not yet an input | **Reusable after site normalization** |

## Blocking issues in the attached archive

### Critical — the current connector cannot run

**`manus-dashboard-connector.js:2`** assigns to `asyncinitiateSolarAnalysis` without declaring it. Depending on how the file is loaded, this is either an accidental global or a `ReferenceError` in module/strict contexts. Use an explicit declaration such as `async function initiateSolarAnalysis() { ... }` or `const initiateSolarAnalysis = async () => { ... }`.

**`manus-dashboard-connector.js:8`** fetches `http://127.0.0`, which is not the Flask server. The Flask app listens on port `5000`; the connector should use a configured relative API path in production or `http://127.0.0.1:5000/api/analyze` for a local prototype.

**`manus-dashboard-connector.js:20-27`** references `writer`, `build3DSimulationModel`, and `manusGlobalSceneInstance` without defining or importing them. The USB write path and 3D update path are therefore non-functional.

**`manus-dashboard-connector.js:38`** assumes an element with `id="btnTransmit"` exists. It does not exist in the current SolarSim `index.html`; adding this listener directly would throw during startup unless guarded.

### Critical — the Flask endpoint is mocked and accepts the wrong input

**`flask.py:10-33`** accepts JSON containing an `image_path`, creates a hard-coded 8×8 placeholder, and returns `[2] * 64` with one zero. It does not call `createsolar.py` or `physicsengine.py` because both imports and calls are commented out.

A browser cannot safely send a local filesystem path from a user's computer and expect the server to read it. The endpoint should accept `multipart/form-data` bytes, validate MIME type and size, store the upload in a temporary directory, and delete it after processing.

**`flask.py:7-8`** enables unrestricted CORS. That is acceptable only for a tightly controlled local prototype. For a deployed integration, restrict allowed origins, methods, and headers; add request-size limits and authentication for any endpoint that can reach hardware.

**`flask.py:40`** runs with `debug=True`. Disable this outside local development. Debug mode can expose stack traces and an interactive debugger.

### Major — the “AI scan” is not a dimension or terrain reconstruction

**`createsolar.py:4-28`** converts an image to grayscale, runs Canny edges, takes the largest contour, resizes the edge crop to 8×8, and thresholds it. This produces an edge/obstruction bitmap, not:

- physical width/depth/height,
- camera pose or scale,
- roof/land/water classification,
- surface slope,
- obstacle polygons,
- a depth map,
- calibrated solar-panel placement area,
- a confidence score.

A single ordinary photograph cannot reliably yield physical dimensions without a scale reference, known camera metadata, multiple views, LiDAR/AR depth, or user-entered measurements. The product flow should ask for at least one known dimension or provide an AR/measurement step and clearly surface uncertainty.

The implementation also has an empty-contour failure: `max(contours, key=cv2.contourArea)` raises when no contours are found. `cv2.imread` can return `None`, after which `cv2.cvtColor` raises. Both need explicit validation and a user-facing error response.

### Major — physics is a fixed snapshot, not a chosen timeframe/weather forecast

**`physicsengine.py:17-25`** always evaluates `2026-06-21 12:00:00 UTC` and a clear-sky calculation. It ignores the requested date range, weather selection, local timezone, tilt, azimuth, terrain obstruction, and forecast uncertainty.

The per-cell output is also effectively uniform: every unshaded cell receives the same global `poa_global`, spectral mismatch and thermal derating. The matrix only changes output from the binary shaded/not-shaded flag. To support the desired experience, Sol should produce a time-indexed exposure grid, at minimum:

```text
cell[64] × timestamp → ghi, dni, dhi, sun_elevation, temperature, cloud_factor, exposure_confidence
```

For real forecast behavior, use a weather provider or user-uploaded weather data, cache results, label forecast uncertainty, and preserve the educational-model disclaimer already present in SolarSim.

### Major — the hardware payload is not a safe 8×8 physical-control protocol

The current payload is a flat array of 64 integer state codes (`0`, `1`, `2`). It cannot express piston height, LED RGB, temperature, status, or fault state. A physical grid needs an explicit versioned packet, for example:

```json
{
  "schemaVersion": 1,
  "sequence": 42,
  "cells": [
    {"heightMm": 18, "led": {"r": 44, "g": 128, "b": 255}, "temperatureC": 18.4, "quality": 0.91}
  ],
  "limits": {"minHeightMm": 0, "maxHeightMm": 120},
  "checksum": "..."
}
```

Hardware output needs bounds checking, acknowledgements, timeouts, emergency stop behavior, rate limiting, packet framing/checksum, and a safe fallback if the browser or network disconnects. Do not let a public web page send unrestricted actuator commands directly.

## Where the code should connect to SolarSim

SolarSim’s existing integration seams are suitable but currently internal:

- `src/model.js:231-287` exposes `calculateSimulation()` with daily/annual/lifetime energy, cost, LCOE, payback, CO₂, capacity factor, and comparison outputs.
- `src/scene3d.js:309-320` builds/replaces the current field and fits the camera to `mapBounds`.
- `src/scene3d.js:381` receives live settings, current result, and elapsed simulation time.
- `src/main.js:223-240` updates the center scene, live energy counter, clock, and consumer metaphor.

The integration should add a `siteModel` input rather than rewrite the scene. A good shape is:

```json
{
  "schemaVersion": 1,
  "site": {
    "kind": "rooftop|land|water",
    "widthM": 28.4,
    "depthM": 19.2,
    "heightM": 4.1,
    "confidence": 0.78,
    "scaleSource": "user_measurement|ar|estimated"
  },
  "terrain": {
    "heightsM": [64 numbers, row-major 8×8],
    "surface": "flat|hilly|water",
    "obstacles": [],
    "bounds": {"widthM": 28.4, "depthM": 19.2}
  },
  "exposure": {
    "grid8": [64 numbers from 0 to 1],
    "timezone": "Asia/Hong_Kong",
    "start": "2026-06-21T00:00:00+08:00",
    "end": "2026-06-28T00:00:00+08:00",
    "source": "forecast|historical|clear_sky",
    "confidence": 0.71
  },
  "hardware": {
    "cells": [64 cell states],
    "connection": "disconnected|connected|fault"
  }
}
```

Then use the adapter flow:

```text
photo upload → Sol analysis API → normalized siteModel
              ↘ hardware packet
SolarSim settings + siteModel → energy/cost result → Three.js scene + UI
```

For the Three.js scene, add a terrain-grid builder that maps `heightsM` to the 8×8 physical model and use the same normalized bounds for panel placement. Keep the existing procedural fallback when no siteModel is loaded. For the physical model, use the same `heightsM` values, clamped to the actuator range, so the virtual and physical scenes remain one model rather than two independent approximations.

## Recommended implementation sequence

### Phase 1 — make the Sol service real and safe

1. Add dependency declarations (`requirements.txt` or `pyproject.toml`) for Flask, CORS, OpenCV, NumPy, pvlib, and pandas.
2. Replace `image_path` JSON input with multipart upload plus a size limit.
3. Implement `POST /api/analyze` with explicit schema validation and structured errors.
4. Return `site`, `terrain`, `exposure`, `solarEstimate`, and `confidence` fields; do not return a mock vector.
5. Disable debug mode and restrict CORS for non-local deployments.
6. Add tests for empty images, invalid file types, no-contour images, extreme coordinates, missing scale, and malformed 8×8 data.

### Phase 2 — integrate analysis with SolarSim

1. Add an upload/analyze control to SolarSim or a separate Sol panel.
2. Send the image to the Sol API through a small `sol-adapter.js` module; do not paste the current connector as a global script.
3. Map site dimensions to `fieldArea`, `surface`, `panelCount`, `panelCoverage`, and custom terrain data.
4. Extend `calculateSimulation()` with an optional site exposure multiplier/grid and confidence range, while preserving current educational defaults.
5. Extend `updateScene3D()` with optional siteModel terrain and obstacle data. Use procedural terrain when absent.
6. Add a visible “estimated from photo” label and confidence/uncertainty panel. Never imply that a single image is a survey-grade measurement.

### Phase 3 — add the physical 8×8 model

1. Choose one transport: a local Python serial bridge is the more reliable first prototype; Web Serial can be a later browser-only option requiring HTTPS and a user gesture.
2. Define a versioned packet for piston heights, LED colors, sequence number, checksum, acknowledgement, and fault state.
3. Add a hardware status indicator and explicit Connect / Disconnect / Stop controls.
4. Clamp actuator values server-side and in the microcontroller firmware.
5. Add a simulation-only mode so the feature is testable without hardware.
6. Add fault injection tests: disconnected device, stale packet, checksum failure, out-of-range height, partial acknowledgement, and emergency stop.

### Phase 4 — make the model consumer-centered

Keep SolarSim’s existing result fields, but connect site-specific inputs carefully:

- estimated usable area → panel/heliostat count and system size,
- exposure grid/time series → site performance modifier,
- site type → installation and maintenance multipliers,
- confidence → low/base/high energy and cost range,
- user tariff and household demand → payback, household equivalents, and consumer scenarios.

Do not use a single optimistic number. Display a range and the assumptions that produced it.

## Test and security gaps

The archive contains no test suite, dependency manifest, schema validation, hardware simulator, or integration test. The Python files pass syntax compilation, but syntax success does not establish runtime correctness because the required packages are not declared or exercised.

Before merging into SolarSim, add:

- Flask API tests with an in-memory/upload fixture;
- OpenCV failure-path tests;
- pvlib time-series tests across locations, dates, weather modes and time zones;
- contract tests for the normalized `siteModel` JSON;
- Three.js scene tests that verify 8×8 height bounds and no out-of-map placements;
- hardware packet encode/decode and safety-limit tests;
- end-to-end test: upload → analysis → SolarSim update → virtual LED/piston preview.

## Questions that affect architecture

1. What hardware controller is used for the pistons and LEDs: Arduino, Raspberry Pi, ESP32, or another board?
2. Does the physical 8×8 grid represent terrain elevation only, or should it also represent panel tilt/structures?
3. Can the user provide one known measurement in the photo, or will the system receive AR/LiDAR depth or multiple images?
4. Should the analysis run entirely locally, or may the image be sent to a hosted vision/depth service?
5. Is weather meant to be a historical replay, a forecast, or a clear-sky educational scenario when no provider data is available?
6. Should the Sol hardware model be reachable from the browser directly, or should SolarSim talk to a local hardware bridge?

## Bottom line

The runthrough is compatible with SolarSim, but only steps 3 and 4 have meaningful reusable foundations today, and both require an adapter. The attached code should not be connected directly to the current app or hardware. First turn it into a validated analysis API and define the siteModel/hardware packet contracts; then wire those contracts into SolarSim’s existing model and Three.js scene with confidence ranges and safe hardware controls.
