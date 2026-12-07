

## 8. Make the center stage a detailed WebGL model
- The primary center stage is a draggable, zoomable, movable Three.js WebGL scene with OrbitControls, animated sun position, camera reset/zoom buttons, shadows, and an accessible canvas label.
- PV configurations show detailed engineering geometry and imported GLB assets when present, including framed cell surfaces, busbars, structural hardware, and deployment-specific floating or elevated rack context; missing optional assets must fall back to a detailed rendered model without blanking the stage.
- Tandem visuals follow the related TKS research direction and distinguish finished module packaging from the educational perovskite-on-silicon layer stack; they must not imply that the thin active layers are exposed across the normal panel face.
- When the user selects CSP, PV technology cards, panel count, and panel coverage controls are disabled or replaced; nominal system size remains independently editable for the thermal plant.
- CSP exposes exactly four mirror arrangements: central receiver tower / heliostat field, parabolic trough, linear Fresnel reflector, and dish / engine. Each arrangement changes the 3D scene and applies its own educational performance/cost modifier.
- CSP scenes use mirror fields and thermal receivers—not solar panels—and retain DNI-sensitive weather behavior plus None / 4-hour / 8-hour thermal storage choices.

## 9. Make mobile controls reliable and add a cost receipt
- On mobile, opening Controls or Technical dashboard uses a real touch-safe backdrop, prevents WebGL canvas gestures from leaking through during drawer animation, supports close-by-backdrop and Escape, and keeps drawer state synchronized with `aria-hidden`/`aria-expanded`.
- The Total system cost metric includes a clickable printer control that animates an on-screen receipt with manufacturing/equipment cost, installation + BOS, annual and lifetime maintenance, lifecycle total, LCOE, and payback.
- Manufacturing plus installation reconciles to upfront cost, and lifetime maintenance reconciles to the displayed total lifecycle cost for PV and CSP cases.

## 10. Restart the simulation without changing configuration
- A visible `Restart simulation` action resets elapsed time to zero, stops the run loop, restores Run/Ready labels, refreshes the scene clock, energy counter, crop-cycle state, and telemetry, while preserving all current technology, deployment, panel-count, environment, duration, speed, and economics settings.

## 11. Import mapped site photos through WebODM
- The controls drawer provides a visible site-import button and accepts at least five JPG/PNG/WEBP photos; it explains that WebODM needs overlapping views.
- The browser sends files to the Sol service without exposing the WebODM token; the service creates a WebODM task, polls its asynchronous status, and returns a normalized `siteModel` after completion.
- A completed WebODM result shows estimated usable area and panel count, applies those values to SolarSim for review, preserves confidence and source labels, and does not move hardware or claim survey-grade certainty.
- The WebODM scan path remains digital-model-only and does not attach servo, valve, relay, or other hardware output packets.
- Missing WebODM configuration, expired authentication, failed tasks, invalid uploads, and timeouts produce readable status/error messages.

## 12. Guide users through local WebODM processing
- GitHub Pages builds default to the user’s local Sol connector at `http://127.0.0.1:5000`; local Vite development retains its `/api` proxy and an explicit API base can override it.
- The Site Import block shows Sol/WebODM connection state, explains that photos stay on the user’s computer, provides a retry action, and preserves the five-photo minimum.
- A first-visit welcome guide and reusable Help guide explain Docker Desktop, WebODM, Sol, server-side `.env` token placement, overlapping photos, scan processing, privacy, and troubleshooting.
- The guide and connection card remain usable on mobile and do not change the existing simulation, dashboard, WebODM polling, or hardware-disabled behavior.

## 13. Refine the local demo without rebuilding or publishing
- [ ] Keep the 3D model as the primary stage, existing editorial fonts/light-dark palette, opaque gradient-free top bar, simulation controls, dashboard, cost receipt, CSV, presets, local WebODM/weather workflow and hardware-disabled boundary.
- [ ] At 390×844, 768×1024, 1280×720 and 1440×900, header, introduction, scene status, zoom and energy readouts remain readable, reachable and free of overlap; short viewports do not hide bottom controls.
- [ ] Fit the full selected terrain/array to portrait and landscape on resize/reset, preserve panning during zoom, display reset-relative zoom and allow gesture damping to finish without constant idle rendering.
- [ ] Give drawers/guide comfortable text/fields/targets, visible focus, inert hidden layers, focus containment/restoration and topmost-only Escape. The receipt scrolls on short screens.
- [ ] The first-visit guide explains that the built-in demo can be explored without Docker/WebODM; keep the optional five-photo local-mapping path and token instructions.
- [ ] Reset/preset run labels agree with stopped state; a 0° tilt remains visually flat. No backend change, real scan, token insertion, hardware action or Pages deployment is part of this pass.
