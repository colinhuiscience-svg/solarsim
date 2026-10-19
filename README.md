# SolarSim Lab

SolarSim Lab is a responsive, browser-only solar performance and cost simulator for engineering education and portfolio work. It compares four technology assumptions across rooftop PV, agrivoltaics, floating PV, and simplified CSP scenarios. The interface is intentionally transparent: values are rounded estimates, assumptions are editable, and the app does not claim professional design, bankable yield, or financial-investment validation.

## Run locally

```bash
npm install
npm run dev
```

Open the local Vite URL shown in the terminal. The Webdev preview is configured for port `3000`. To create a production build:

```bash
npm run build
npm run preview
```

The app is a static frontend. It does not require a database, account login, API key, or backend service. `public/manus-routes.json` declares the single `/` page route for the managed preview environment.

## Project structure

- `index.html` contains the accessible dashboard shell and content sections.
- `src/model.js` contains technology/deployment presets, location and weather assumptions, model formulas, persistence helpers, and formatting utilities.
- `src/charts.js` contains dependency-free SVG line and bar chart renderers plus the cost donut.
- `src/main.js` wires controls to the model, renders results, runs the time-accelerated display, saves browser state, loads presets, and exports CSV.
- `src/styles.css` contains the Mission Control Lab visual system and responsive breakpoints.
- `plan.md` records the approved design decisions and implementation approach.
- `TODO.md` records the product outcomes and acceptance clauses.

## Editing assumptions

The main assumption objects are near the top of `src/model.js`:

- `TECHNOLOGIES` defines initial efficiency, useful lifetime, cost per watt, annual degradation, and temperature coefficient for all four choices.
- `DEPLOYMENTS` defines base performance, capex/O&M multipliers, and thermal behavior for the four designs.
- `LOCATIONS`, `WEATHER`, and `SOILING` define educational environmental factors.
- `PRESETS` defines the four scenario shortcuts.

The UI also exposes editable system loss, energy value, grid-carbon intensity, household annual demand, temperature, wind, humidity, altitude, tilt, azimuth, and system size.

## Model formulas and assumptions

1. **Solar position:** `sun factor = max(0, sin(elevation)) × daylight / 12`. A 24-point representative day is used for the live power trace.
2. **Usable irradiance:** `irradiance = 1000 × sun factor × weather factor × location resource × altitude factor × humidity factor × tilt factor × orientation factor`.
3. **Panel temperature:** `Tpanel = Tambient + (irradiance / 1000) × 25 / (wind + 7) × mounting factor`. Floating and elevated agrivoltaic systems use a lower mounting factor; CSP uses a higher receiver-system factor.
4. **Temperature correction:** `ηtemp = ηinitial × [1 + temperature coefficient × (Tpanel − 25°C)]`.
5. **Instantaneous power:** `P = system size × ηtemp × (1 − soiling loss) × (1 − system loss) × deployment factor`. CSP additionally applies a DNI factor and a simplified receiver factor.
6. **Degradation:** `ηyear = ηinitial × (1 − annual degradation)^year`. This is compounded annually and capped at each technology’s useful lifetime.
7. **Energy horizon:** daily representative energy is annualized to 365 days, then sampled across the selected horizon. A 30-year selection is capped at each technology’s useful lifetime for the lifetime-energy estimate.
8. **Cost:** upfront cost is `system watts × cost per watt × deployment capex multiplier`. Lifetime O&M is approximated as `1.2% × upfront cost × deployment O&M multiplier × useful analysis years`.
9. **Total system cost:** `upfront cost + lifetime O&M`; this is the value shown in Key Results and the CSV summary.
10. **LCOE:** `(upfront cost + lifetime O&M) / lifetime energy`.
11. **Payback:** `upfront cost / (average annual energy × editable energy value)`. It is a simple, undiscounted estimate.
12. **Capacity factor:** `average annual energy / (system size × 8760 hours)`.
13. **Carbon avoided:** `lifetime energy × editable grid carbon intensity`.
14. **Households powered:** `average annual energy / editable 4,000 kWh/year household demand`.

### Technology notes

Commercial Tandem Cell is modeled as a 26% initial module-efficiency perovskite–silicon tandem with 25 years of useful life, $0.15/W, 0.75% annual degradation, and a -0.29%/°C temperature coefficient. LONGi 36.1 Tandem is explicitly treated as a 36.1% record-level laboratory cell efficiency multiplied by an 85% module derate, producing an approximately 30.7% effective module efficiency in the simulation; it is not presented as a commercially available module. Commercial Solar is modeled as a mature 21% monocrystalline module with 28 years, $0.12/W, and 0.5% annual degradation. Commercial Perovskite is modeled as a 19% module with a 10-year default life, $0.20/W, and 2.0% annual degradation. Perovskite lifetime, cost, and degradation remain uncertain and technology-dependent.

### Deployment notes

Agrivoltaics provides 25%, 40%, 55%, and 70% coverage choices. Coverage lowers panel output slightly through a simplified shading/spacing factor while increasing a relative land-use index and reporting crop-shading impact. Floating PV provides pond, reservoir, and coastal choices, a small hot-weather cooling bonus, and higher capex/O&M multipliers. CSP uses weather-adjusted direct normal irradiance rather than treating diffuse sunlight like PV; it has higher capex/O&M, a simplified receiver factor, and optional 4-hour or 8-hour thermal storage that dispatches a portion of daytime energy after sunset.

## Scope and limitations

This model does not use a weather history, satellite irradiation database, hourly tariff schedule, financing assumptions, taxes, incentives, replacement schedules, structural loading, optical CSP geometry, grid dispatch constraints, or site-specific environmental review. It is designed to help users understand how assumptions move the outputs, not to make procurement, investment, or engineering decisions.


## Project logo

The project metadata points to the uploaded SolarSim sun-mark SVG. The dashboard itself uses the same mark inline so it remains crisp without a runtime image dependency.
