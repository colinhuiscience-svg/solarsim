# SolarSim Lab — CAD lab outcomes

## 1. Interactive master assembly viewer

- [x] The complete assembly view includes the terrain surface, 16 simplified pneumatic chambers, 400 × 400 × 5 mm acrylic mounting base, 16 valves, tubing, pump, pressure transducer, manifold, relay board, ADS1115/USB-I²C adapter, power supplies, LED controller, LED strip, and wiring routes.
- [x] Purchased components remain separate named scene components and are not merged into one body.
- [x] The viewer provides top view, front view, side view, exploded view, pneumatic routing view, and electrical wiring routing view.
- [x] The model supports orbit, pan, zoom, and a reversible layer emphasis state without losing the assembly.

## 2. Acrylic chamber mounting base package

- [x] The base is documented as 400 × 400 × 5 mm acrylic.
- [x] The chamber layout is a 4 × 4 array of 16 chambers with 280 × 280 mm active chamber area, 50 × 50 mm chamber pockets, 70 × 70 mm chamber pitch, and at least 8 mm wall/spacer condition between chambers.
- [x] The base source includes a raised perimeter lip around the active area to retain the removable silicone terrain skin.
- [x] The base drawing includes tubing channels/cutouts to the rear/right edge and mounting holes for the valve mount, pump mount, relay board, ADS1115 module, LED controller, and power supplies.
- [x] A DXF for laser cutting and an editable source representation are available in the CAD package.

## 3. Printable valve mount package

- [x] The valve mount is a separate printable part for 16 SainSmart-compatible 12 V 3/2 NC valves in two rows of eight.
- [x] V1–V16 labels are represented in the source and viewer, 4 mm tubing routing channels are documented, mounting holes are included, and at least 10 mm clearance around each valve is called out.
- [x] STL, STEP envelope, and parametric source artifacts are available.

## 4. Printable pump mount package

- [x] The pump mount is separate and sized for the approximately 100 × 60 × 50 mm 12 V diaphragm pump.
- [x] Vibration-isolating feet or rubber-band slots, inlet/outlet alignment, cable routing, and at least 20 mm service clearance are documented.
- [x] STL, STEP envelope, and parametric source artifacts are available.

## 5. Printable electronics mount package

- [x] The electronics mount accommodates the SainSmart 16-channel USB relay module, ADS1115 module, USB WS2812B LED controller, and pressure transducer interface.
- [x] Screw holes or snap-fit-style standoffs and cable-management channels are included.
- [x] 12 V pneumatic wiring is kept physically separate from 5 V LED wiring in the routing view and documentation.
- [x] STL, STEP envelope, and parametric source artifacts are available.

## 6. Printable LED frame package

- [x] The LED frame holds a 1–2 m WS2812B strip around the 300 × 300 mm terrain area.
- [x] The frame documents a 10 mm strip channel, wire route, and optional diffuser/translucent-skin support gap without blocking chamber inflation.
- [x] STL, STEP envelope, and parametric source artifacts are available.

## 7. Build documentation and handoff package

- [x] The bill of materials includes quantities and estimated prices for the listed components.
- [x] The assembly guide has numbered steps and a maintenance/removal plan.
- [x] Pneumatic and electrical routing diagrams are included and distinguish 12 V, 5 V, USB/data, and 4 mm air paths.
- [x] Recommended print settings list material, layer height, infill, wall loops, supports, and print orientation for each 3D-printed part.
- [x] The assumptions list records approximate component envelopes and the fact that exact vendor dimensions were unavailable for several purchased parts.
- [x] Downloadable CAD/source/drawing files are packaged together without claiming vendor-exact geometry.

## 8. Responsive engineering handoff UI

- [x] The interface remains usable on desktop and narrow screens, with the assembly as the primary content and inspector information available without hiding the model permanently.
- [x] The current view, active layers, dimensions, selected subsystem note, BOM, and artifact links are visible or reachable with keyboard controls.
- [x] `public/manus-routes.json` contains the complete current page route set.
