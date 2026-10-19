# SolarSim Lab — Implementation Plan

## Product scope
SolarSim Lab is a single-page educational solar performance and cost simulator. It is a static frontend with no account or backend requirement: all calculations run in the browser, settings persist in `localStorage`, and summaries export to CSV. The model is explicitly physics-informed and approximate rather than a substitute for professional solar design or investment software.

## Design read
- **Artifact:** data-dense engineering dashboard / interactive simulator
- **Audience:** engineering students, educators, and technically curious portfolio reviewers
- **Visual language:** scientific-instrumentation control room with premium observability tooling
- **Mode:** greenfield
- **Visual variance:** 6/10
- **Motion intensity:** 4/10
- **Information density:** 8/10
- **Asset dependence:** 1/10 (internal tool; no decorative imagery needed)
- **Brand fidelity:** 8/10 to the approved Mission Control Lab direction

## Four positioning questions
- **Narrative role:** live operating console; the user should understand the current configuration before interpreting charts.
- **Viewing distance:** laptop-first at 1 m, with responsive stacking for a phone at 10 cm.
- **Visual temperature:** authoritative and energized, using amber for sunlight and cyan for telemetry rather than “neon sci-fi” decoration.
- **Capacity check:** controls are grouped into collapsible sections; the dashboard keeps key results and comparison visible while deeper assumptions live below the fold.

## Approved design system
- **Design movement:** scientific instrumentation / Bloomberg-style information architecture blended with modern builder SaaS detail.
- **Core principles:** (1) show the model, not magic; (2) prioritize signal over decoration; (3) use units and caveats at the point of interpretation; (4) make changes feel immediate but controlled.
- **Color philosophy:** near-black navy and graphite create a quiet lab surface; solar amber marks energy and primary action; electric cyan marks live system telemetry; muted green/red are reserved for directional status.
- **Tokens:** background `#080b12`, panel `#111722`, panel-raised `#171f2c`, line `#273243`, text `#e9eef5`, muted `#8d9aab`, amber `#f6b73c`, cyan `#63d6df`, green `#71d39d`, red `#f17d78`, violet `#b49cff`.
- **Typography:** Space Grotesk for headings and labels; IBM Plex Mono for numeric values, units, and technical metadata; system fallbacks remain usable offline.
- **Spacing:** 4px base unit, with 8/12/16/20/24/32/40px steps.
- **Border radius:** 10px for cards, 6px for controls, 3px for status chips; no floating pill-heavy UI.
- **Shadow hierarchy:** subtle 0–18px graphite shadow only on raised panels; no ambient glows beyond active chart accents.
- **Motion:** 180–260ms cubic-bezier transitions; gentle scanline/progress animation for simulation status; respect `prefers-reduced-motion`.
- **Layout paradigm:** left control rail plus asymmetric results canvas; metric strip spans the main canvas; charts use uneven 2-column/1-column rhythm instead of a uniform card grid.
- **Signature elements:** amber sunburst mark, coordinate-style section labels, and thin cyan/amber chart traces over a faint instrument grid.
- **Interaction philosophy:** controls are direct-manipulation instrument inputs; every non-obvious term has a tooltip; presets are fast entry points but never hide the underlying assumptions.
- **Brand essence:** a transparent solar systems lab for learning how engineering assumptions change energy economics — precise, candid, exploratory.
- **Brand voice:** calm, technical, and plainspoken. Example lines: “Change the weather. Watch the model respond.” / “This is an educational estimate, not a bankable yield report.”
- **Wordmark / mark:** `SolarSim` wordmark paired with a four-ray amber sun over a horizon baseline; implemented as a compact inline SVG mark so it stays crisp at small sizes.
- **Signature brand color:** Solar Amber `#f6b73c`.

## Implementation approach
- Use a Vite-powered vanilla JavaScript app to keep the simulator inspectable and dependency-light.
- Separate domain data and formulas in `src/model.js`; DOM/event orchestration in `src/main.js`; reusable SVG chart renderers in `src/charts.js`; visual system in `src/styles.css`.
- Represent technology and deployment choices as editable configuration objects. Recompute a normalized simulation result on every relevant input change.
- Use a 24-point representative power curve for day-scale views and a yearly sampling model for multi-year views. Apply weather, altitude, tilt/orientation, soiling, temperature, mounting, degradation, CSP DNI, and storage modifiers explicitly and conservatively.
- Use SVG for charts so labels remain crisp, charts are accessible, and no charting dependency is required.
- Use browser `localStorage` for settings and selection state; use a generated Blob for CSV export.
- Serve `public/manus-routes.json` with the single `/` route declaration.

## Project structure
```text
/home/ubuntu/solarsim
├── index.html
├── package.json
├── README.md
├── plan.md
├── TODO.md
├── app.config.ts
├── public/
│   └── manus-routes.json
└── src/
    ├── main.js       # UI rendering, events, persistence, export
    ├── model.js      # technologies, deployments, presets, formulas
    ├── charts.js     # SVG chart primitives and chart composition
    └── styles.css    # dashboard design system and responsive layout
```

## Build workflow
1. Create the static Vite shell and route manifest.
2. Implement the domain model and transparent assumptions.
3. Implement the control rail, live summary, comparison mode, charts, presets, reset, and CSV export.
4. Add the in-app How it works and Assumptions & Limitations sections.
5. Start the dev server on the configured port, verify `/` and `/manus-routes.json`, run the production build, inspect diagnostics, and commit the complete source to the canonical project remote.

## Deliberate limits
This version does not claim bankable irradiation data, hourly weather histories, local tariffs, financing, incentives, or professional structural/environmental review. Inputs are intentionally rounded educational assumptions. CSP is modeled as a DNI-dependent thermal system with a simplified post-sunset storage dispatch, not as a detailed optical/thermal plant model.
