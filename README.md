# SolarSim — local educational demo

Start with **[LOCAL_DEMO.md](LOCAL_DEMO.md)** for exact macOS setup commands. The built-in 3D simulation, scenario presets, dashboard, cost receipt and CSV export run without Docker, WebODM, an API token or physical hardware.

```bash
npm ci
npm run dev
```

Open **http://localhost:3000**. Leave the Terminal running. First-time dependency installation requires internet. Preserve your existing working Sol folder and private backend `.env` when trying this update.

## Model-first interface

The center stage is an interactive Three.js field. Drag to orbit, right-drag/two-finger gesture to pan, scroll/pinch to zoom, and use the percentage button to restore the fitted overview. The editorial light/dark interface keeps controls and the technical dashboard in side drawers. The local demo uses instanced geometry, disabled shadow maps and finite gesture damping to limit rendering work. Large optional GLB source assets are preserved in `public/models/` but are not downloaded or decoded by the active demo.

Panel/mirror counts update the actual field. PV supports flat/hilly/water surfaces, fixed tilt or single/dual-axis tracking, and elevated agrivoltaic roofing with a repeating crop cycle. CSP disables PV-only controls and offers tower, trough, Fresnel and dish arrangements; mirror count remains editable in all four. The camera and usable map scale with the field while keeping terrain margins.

The cost printer opens a scrollable educational receipt containing manufacturing/equipment, installation/BOS, annual and lifetime maintenance, lifecycle total, LCOE and simple payback. Cost allocations and yields are teaching assumptions, not vendor quotations or bankable predictions.

## Optional photo mapping

For your existing local WebODM running in Docker at `http://localhost:8000`, project `3`, run the Sol backend directly on macOS at port `5000`. Follow **[integrations/sol/README.md](integrations/sol/README.md)** and its five-photo test script. Put your token only in `integrations/sol/.env`, never in frontend code. The frontend development server proxies `/api` to the local backend.

Photo mapping requires at least five overlapping views. The backend's normalized terrain and estimates remain reviewable educational approximations. Custom coordinates and timeframe inputs, trusted-weather integration and the existing digital-only hardware boundary are retained. This visual pass did not run a real user-token WebODM scan, Docker connectivity test on your Mac or physical hardware activation.

Existing CAD sources are preserved for continuity and are not connected to active hardware by this demo. Visual research is in `references/visual-research.md`. No GitHub Pages publication is required to run this package.
