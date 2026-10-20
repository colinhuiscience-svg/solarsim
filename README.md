

## WebGL field and CSP thermal mode

The center stage is a draggable, zoomable Three.js WebGL scene rather than an SVG illustration. It includes animated solar position, orbit/pan controls, shadows, PBR-style engineering materials, repeated module detail, structural rails, junction hardware, heliostat fields, receivers, troughs, Fresnel mirror rows, and dish/engine arrangements. Generated GLB assets in `public/models/` are loaded when available; the scene has detailed procedural engineering fallbacks so a missing optional asset does not blank the model.

CSP is intentionally not treated as another PV panel technology. Selecting Concentrated Solar Power disables the PV technology cards, panel count, and panel coverage controls. The independent nominal system-size input remains active for the thermal plant. Choose one of four mirror arrangements: central receiver tower / heliostat field, parabolic trough, linear Fresnel reflector, or dish / engine. Storage remains `None`, `4 hours`, or `8 hours`, and the model uses DNI-sensitive output with simplified post-sunset thermal dispatch.

The related TKS tandem research informed the visual and educational asset direction. The tandem module is presented as a finished glass-and-frame module with a restrained educational cutaway concept, using the research stack order: front glass and encapsulant, optional front antireflection treatment, IZO transparent contact, SnO₂ and C₆₀ electron-selective layers, LiF interface, perovskite absorber, Me-4PACz interface, doped indium-oxide / recombination-contact region, silicon heterojunction contact layers, crystalline silicon absorber, rear contact, optional SiO₂ optical buffer, silver reflector, backsheet, frame, junction box and cables. Thin-film thicknesses are educationally exaggerated and are not manufacturing dimensions.

Visual references and source notes are in `references/visual-research.md`; the image files under `references/visual/` are kept as local research references, not presented as owned product photography.


## Mobile drawers and printable cost receipt

The stage controls open the technical dashboard and simulation controls as touch-safe drawers. A real backdrop blocks WebGL gestures while a drawer is open; tapping outside, pressing Escape, or using the close button returns to the model stage without leaking pointer events into the canvas.

The **Total system cost** metric includes a printer action. It opens an animated educational receipt with the manufacturing/equipment estimate, installation and balance-of-system cost, annual and lifetime maintenance, total lifecycle cost, LCOE, and simple payback. The cost model allocates 72% of PV upfront cost (62% for CSP) to manufacturing/equipment and the remainder to installation/BOS; these are rounded teaching assumptions, not vendor quotes.
