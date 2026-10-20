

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
