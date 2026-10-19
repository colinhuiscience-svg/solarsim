

## WebGL field and CSP mode revision

The center stage is now a Three.js WebGL scene with OrbitControls, camera orbit/pan/zoom, animated sun position, shadows, PBR-like materials, and detailed 3D engineering geometry. The PV field uses imported generated GLB module assets when available, with an engineering-detail procedural fallback for reliable rendering. Tandem modules use the perovskite-on-silicon research direction from the related TKS task: finished module packaging plus a cutaway-oriented layer hierarchy rather than visibly exposed rainbow layers across the whole panel.

CSP is a separate thermal-system mode. Its PV technology cards, panel count, and panel coverage controls are disabled; nominal system size remains an independent thermal plant input. CSP exposes four mirror arrangements—central receiver tower / heliostat field, parabolic trough, linear Fresnel reflector, and dish / engine—and the model applies arrangement-specific performance and capex modifiers. The scene swaps PV modules for mirrors, receivers, towers, troughs, Fresnel rows, or dishes, while storage remains 0/4/8 hours and the existing DNI-sensitive physics model dispatches after sunset.

The online visual research is stored under `references/visual/` and summarized in `references/visual-research.md`. Generated 3D assets live under `public/models/` and are loaded through `GLTFLoader`; missing optional assets are ignored without blocking the procedural fallback.
