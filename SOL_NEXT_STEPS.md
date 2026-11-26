# Sol × SolarSim next steps

## Recommended architecture

Use three local layers:

1. **SolarSim web app** — upload UI, review/approve analysis, 3D virtual scene, consumer-facing energy/cost results.
2. **Sol analysis service** — image/depth/scale analysis, time-window solar/weather calculation, confidence and site-model output.
3. **Hardware gateway** — Raspberry Pi local service that validates packets and communicates with distributed actuator/LED nodes.

Keep the browser away from raw actuator protocols. The browser should call the analysis API and the gateway should accept only authenticated, bounded, versioned commands.

## Build sequence

### Phase 0 — establish the contract

- Use `integrations/sol/requirements.txt` and the corrected API in this folder.
- Agree on the `siteModel` schema: site kind, dimensions, 8×8 terrain heights, 8×8 exposure, time window, source, confidence, and hardware state.
- Add one measured reference in the photo flow. A normal single photo cannot provide reliable metric scale by itself.

### Phase 1 — make image analysis trustworthy

- Classify rooftop, land, water, or unknown.
- Segment walkable/usable surface, obstacles, roof edges, trees, and existing structures.
- Add depth/scale: phone AR/LiDAR, two or more photos, or one user-measured length.
- Return confidence and a review screen. Never silently convert low-confidence estimates into actuator motion.

### Phase 2 — make sunlight/weather useful

- Accept location, timezone, date range, and step interval.
- Use `pvlib` for solar position and clear-sky baseline.
- Add a weather source or uploaded weather data for cloud, rain, temperature, wind, and humidity.
- Calculate exposure per grid cell and expose source/uncertainty.
- Use SolarSim's existing cost and consumer metrics after mapping site area, panel count, system size, exposure, and scenario multipliers.

### Phase 3 — add the virtual site model

- Extend SolarSim's `updateScene3D()` with optional `siteModel` data.
- Replace the current uniform ground with an 8×8 height-field terrain mesh when site data is present.
- Use the same bounds for panel placement and physical grid mapping.
- Keep procedural SolarSim scenes as the fallback when analysis is unavailable.

### Phase 4 — prototype hardware safely

Recommended first build:

- Raspberry Pi 5 gateway.
- Eight ESP32-S3/RP2040 nodes, eight cells per node.
- RS-485 or CAN bus.
- 64 captive linear actuators with limit switches; use micro servos and mechanical linkages for the first demonstration if cost and complexity matter more than piston realism.
- 64 addressable RGB LEDs.
- 12 V fused actuator rail, regulated 5 V logic/LED rail, emergency stop, current monitoring.

Build only a 4×4 or 8×8 passive/low-force prototype first. Validate one node, then two nodes, then the complete matrix. Never start with all 64 actuators connected.

### Phase 5 — safety and acceptance

- Hardware remains simulation-only until packet tests pass.
- Clamp all heights server-side and in firmware.
- Require sequence numbers, checksum, acknowledgement, timeout, and emergency stop.
- Reject stale packets and malformed grid sizes.
- Test browser disconnect, gateway restart, bus failure, actuator stall, limit switch failure, and power loss.
- Compare virtual terrain versus physical terrain with a calibration routine.
- Show energy/cost ranges rather than a single precise value when image scale or weather confidence is low.

## Decisions needed from you

1. Which controller is preferred: Raspberry Pi gateway with ESP32 nodes, or a different stack?
2. Should the 8×8 matrix represent terrain height only, or also panel tilt/structure?
3. Can users provide a known length or phone depth/AR data?
4. Is the first weather mode forecast, historical replay, or clear-sky educational mode?
5. Are micro servos acceptable for the first prototype, or must the first build use linear pistons?
