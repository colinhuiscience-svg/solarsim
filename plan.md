

## WebGL field and CSP mode revision

The center stage is now a Three.js WebGL scene with OrbitControls, camera orbit/pan/zoom, animated sun position, shadows, PBR-like materials, and detailed 3D engineering geometry. The PV field uses imported generated GLB module assets when available, with an engineering-detail procedural fallback for reliable rendering. Tandem modules use the perovskite-on-silicon research direction from the related TKS task: finished module packaging plus a cutaway-oriented layer hierarchy rather than visibly exposed rainbow layers across the whole panel.

CSP is a separate thermal-system mode. Its PV technology cards, panel count, and panel coverage controls are disabled; nominal system size remains an independent thermal plant input. CSP exposes four mirror arrangements—central receiver tower / heliostat field, parabolic trough, linear Fresnel reflector, and dish / engine—and the model applies arrangement-specific performance/capex modifiers. The scene swaps PV modules for mirrors, receivers, towers, troughs, Fresnel rows, or dishes, while storage remains 0/4/8 hours and the existing DNI-sensitive physics model dispatches after sunset.

The online visual research is stored under `references/visual/` and summarized in `references/visual-research.md`. Generated 3D assets live under `public/models/` and are loaded through `GLTFLoader`; missing optional assets are ignored without blocking the procedural fallback.

## Solar Field Journal visual overhaul

The approved redesign preserves the full-screen center WebGL field, PV/CSP behavior, controls, drawers, charts, receipt, CSV export, route, IDs, and persisted simulation settings. The new visual language is a warm humanist scientific journal: DM Serif Display for editorial headings, Manrope for interface copy, and IBM Plex Mono for measurements. Light field mode is the default with mineral paper, ivory surfaces, deep green-black ink, solar ochre, sage, terracotta, and atmospheric blue; dark field mode uses deep olive-black surfaces and softened mineral accents. A stage-level Light/Dark field toggle persists under `solarsim-theme`. Borders, cards, drawer surfaces, stage chrome, metrics, and controls are softened and given more narrative breathing room while preserving the model as the dominant center stage.

## WebODM site import integration

The approved integration adds a site-import control to the SolarSim controls drawer. The browser accepts two or more overlapping photos and sends them to the local Sol service. The Sol service holds the WebODM URL, token, and project configuration, creates an asynchronous WebODM task, polls status, downloads DTM/DSM output after completion, and returns a versioned `siteModel` containing dimensions, bounds, terrain grid, confidence, and a consumer-facing panel estimate. SolarSim applies only the reviewable estimate to field area, panel count, surface, and custom coordinates; it keeps the educational-model disclaimer and never exposes the WebODM token in browser code or moves physical hardware.

## Local WebODM onboarding extension

The approved preserve-mode extension keeps the WebGL stage, controls drawer, dashboard, site-import API, five-photo minimum, and server-side token boundary intact. GitHub Pages frontend builds now default to the user’s local Sol connector at `http://127.0.0.1:5000`; local Vite development continues to use the `/api` proxy, and an explicit `VITE_SOL_API_BASE` can still override the target. The Site Import block adds a visible Sol/WebODM connection state and retry action. A first-visit welcome modal and reusable Help guide explain Docker Desktop, WebODM, the Sol connector, `.env` token placement, privacy, photo overlap, task polling, and troubleshooting. Styling remains an editorial scientific-journal extension with restrained states and mobile-safe guide navigation.

## Local demo visual pass — December 2026

Mode: preserve. Keep the editorial paper/ochre/sage vocabulary, DM Serif Display, Manrope and IBM Plex Mono, the single route, model-first stage, IDs, presets, physics/economics, local WebODM/weather boundary and hardware-disabled behavior. This is a technical teaching/demo interface viewed on a laptop or close-up phone, so legibility and scene framing take priority over a oversized heading. Visual variance 3/10, motion 2/10, information density 6/10, asset dependence 8/10, brand fidelity 10/10.

Use an intrinsic header/compact introduction above the flexible 3D viewport, so no title or clock is hidden under the menu. Retain opaque, gradient-free header surfaces; give HUD and zoom controls contrast-safe themed surfaces, comfortable targets and stable telemetry columns. Increase drawer and guide text and field sizes; keep close actions reachable in scrolling overlays and contain/restore keyboard focus. Fit the selected field to horizontal and vertical camera FOV on resize/reset without changing actual panel counts, geometry detail or adding costly effects. Preserve panning when zooming and allow damping to settle. Clarify that the built-in demo does not require WebODM; site mapping remains optional. Deliver locally, not via GitHub Pages publication.

Project structure is unchanged: `index.html` owns stage/drawer/dialog markup; `src/styles.css` owns responsive journal styling; `src/main.js` owns focus, controls and simulation UI; `src/scene3d.js` owns field rendering and camera; `src/model.js` and `integrations/sol` keep their existing calculation/API contracts.

Final findings: provide the missing hill-contour material; instance the requested number of trough/Fresnel/dish reflectors instead of fixed counts; widen tower-ring bounds and preserve margins; guard frame/tracker spacing at maximum coverage; flush residual damping before stopping. Raise the fitted overview angle to reveal panel faces and brighten mirrors in the low-power scene without an environment map. The active fields did not use the large PV GLBs despite decoding them at startup: retain optional source files but remove unused requests. Measured startup GLB requests fell from 11 (including 67,080,280-byte PV and 64,817,040-byte tandem files) to zero; final production JS fell from 674.96 to 584.34 kB. These are measured network/bundle improvements, not Mac battery or temperature measurements.

Repository reconciliation preserves the existing CAD artifacts without integrating hardware into the active demo. Local package instructions keep an existing private backend `.env` intact and separate immediate demo use from optional WebODM installation.
