# SolarSim Lab — Pneumatic Terrain Display CAD Lab

## Product intent

Transform the existing SolarSim Lab WebGL experience into an engineering-first CAD review surface for “Sol”, a Mac-controlled 4×4 pneumatic terrain and sunlight display. The website is a visual companion to the student prototype CAD package: it shows the complete physical assembly, lets the reviewer switch between top/front/side/exploded/pneumatic/electrical views, and keeps the build assumptions, manufacturing guidance, bill of materials, routing, and downloadable source artifacts together.

This is a documentation and visualization deliverable, not a claim of vendor-exact production CAD. Geometry uses metric millimetres and explicit, replaceable envelopes for purchased parts where supplier drawings were not available.

## Implementation approach

- Replace the previous PV/CSP simulation UI with a focused full-screen Three.js assembly viewer.
- Build the physical assembly procedurally from named component groups: 400 × 400 × 5 mm acrylic base, 4×4 TPU chambers, removable 1 mm silicone skin, 16-valve bank, pump, pressure transducer, manifold, relay, ADS1115/USB-I²C, 5 V LED controller, Mean Well 12 V supply, USB supply, LED frame/strip, tubing, and wiring.
- Keep every purchased component as a separate scene object/group; use color-coded materials and an inspector legend instead of merging the assembly into one body.
- Add view presets: Assembly, Top, Front, Side, Exploded, Pneumatic, and Electrical. Exploded view separates serviceable groups; pneumatic/electrical views mute unrelated hardware and emphasize routed lines.
- Add a compact inspector with layer toggles, selected-view notes, key dimensions, manufacturing notes, and downloadable package links.
- Generate source artifacts under `public/cad/`: parametric OpenSCAD source, ASCII STL printables, a laser-cut DXF, simplified STEP envelopes, SVG drawings/diagrams, an assumptions/BOM markdown file, and a zip package.
- Serve the existing `public/manus-routes.json` route manifest and keep the app static with Vite on the existing port 3000.

## Engineering decisions and assumptions

- All design dimensions are in mm; scene coordinates are scaled from mm for readable WebGL interaction.
- The active terrain is centred on the acrylic base: four chamber columns/rows at 70 mm pitch, 50 × 50 mm pocket envelopes, 20 mm clear spacing, 280 × 280 mm grid envelope, and 300 × 300 mm removable terrain skin.
- A raised 8 mm minimum perimeter/spacer condition is represented by a removable perimeter lip and spacer rails around the active zone.
- The assembly uses a service extension on the rear/right side within the preferred 500 × 400 mm total footprint; this avoids hiding the pump, power supplies, and valve wiring under the skin.
- Valve envelopes are 20 × 30 × 40 mm with 10 mm service clearance. Pump envelope is 100 × 60 × 50 mm with at least 20 mm service clearance. Electronics retain at least 10 mm perimeter clearance.
- 4 mm PU tubing is drawn as a routed service layer with wide bends; 12 V power wiring and 5 V LED wiring are drawn as separate channels and colors.
- STEP files are simplified editing envelopes because exact supplier solids were unavailable. OpenSCAD files and the dimensioned DXF are the editable source of truth for the student prototype.

## Project structure

- `index.html`: assembly-lab shell, view controls, inspector, BOM, build notes, and artifact links.
- `src/main.js`: UI state, view selection, layer toggles, panel rendering, downloads, and scene synchronization.
- `src/scene3d.js`: procedural physical assembly, routed tubing/wiring, view presets, camera controls, and exploded offsets.
- `src/styles.css`: warm technical-paper visual system, responsive layout, controls, diagrams, and panel states.
- `public/cad/`: generated engineering artifacts and view drawings/diagrams.
- `tools/generate_cad_assets.py`: deterministic artifact generator for the parametric source, DXF, STL, STEP envelopes, SVG drawings, and zip package.

## Visual direction

### Style options

- Swiss technical plate — probability 0.06: precise labels, restrained colour blocks, and drafting-like alignment.
- Field notebook / lab bench — probability 0.07: mineral paper, graphite ink, amber safety marks, and calm editorial hierarchy.
- Industrial control-room — probability 0.05: dark panels, status lights, and dense telemetry chrome.

**Chosen style: Field notebook / lab bench.**

### Design movement

Warm humanist engineering journal: the discipline of a fabrication drawing softened by paper-like surfaces, handoff-ready notes, and clear service annotations.

### Core principles

1. **Buildable before decorative:** dimensions, clearance, access, and routing get visual priority.
2. **One assembly, many lenses:** the 3D model remains the primary object while views explain what changes.
3. **Traceable assumptions:** every non-exact vendor envelope is labelled and downloadable with the source package.
4. **Calm density:** dense engineering information is organized into short, scannable panels rather than dashboard noise.

### Color philosophy

Mineral paper and ivory surfaces make the lab feel printable and reviewable. Graphite ink carries primary information. Solar ochre marks active lighting and safety boundaries. Sage identifies silicone/terrain and serviceable flexible parts. Atmospheric blue identifies pneumatics; copper/terracotta identifies 12 V power; violet identifies 5 V LED data/power.

### Layout paradigm

A left annotation rail frames a large open assembly field; a right inspector rail behaves like a removable drafting note rather than a dashboard. The footer carries the current coordinate and view state. Wide negative space keeps the 3D model readable.

### Signature elements

- Dimension-line badges such as `400 × 400 × 5 mm` and `70 mm pitch`.
- Small amber “service access” markers and numbered component chips.
- Split routing legend that keeps blue pneumatic lines visually distinct from terracotta 12 V and violet 5 V electrical paths.

### Interaction philosophy

Direct manipulation is quiet and reversible. Orbit/pan/zoom are always available on the model; view buttons change only the camera and visibility emphasis. Layer toggles never destroy geometry. The inspector updates its note and emphasis so every change explains itself.

### Animation

Use short, low-amplitude transitions for panels and view changes. Exploded mode interpolates component offsets rather than teleporting them. Routing lines use a restrained pulse only when their subsystem is active. Respect `prefers-reduced-motion` by disabling view interpolation and pulses.

### Typography system

- **Display:** DM Serif Display for the “SOL” wordmark and section titles.
- **Interface:** Manrope for notes, controls, and readable body copy.
- **Measurements:** IBM Plex Mono for dimensions, IDs, BOM quantities, and routing labels.

### Brand essence and voice

**Positioning:** Sol is a student-buildable physical interface for turning software commands into visible terrain and light. Personality: precise, curious, serviceable.

Voice is direct and workshop-literate. Example lines: “Route the tube before you close the skin.” and “Every envelope is replaceable; every assumption is visible.”

### Wordmark and signature color

The mark is a split sun / pneumatic cell glyph: four amber corner ticks around a graphite central port. The ownable signature colour is **solar ochre `#B9782A`**, used only for active state, safety/access notes, and the LED strip.
