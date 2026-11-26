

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
