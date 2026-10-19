# SolarSim Lab — Outcome Checklist

## 1. Run the educational simulation across all technology and deployment choices
- The app exposes exactly four selectable panel technologies: Commercial Tandem Cell, LONGi 36.1 Tandem, Commercial Solar, and Commercial Perovskite.
- LONGi 36.1 Tandem is labeled as a laboratory/record-level cell efficiency and applies a default 85% module derate to its effective module efficiency.
- The app exposes Standard Rooftop / Ground-Mount PV, Agrivoltaics, Aquavoltaics / Floating PV, and Concentrated Solar Power (CSP).
- Agrivoltaics provides 25%, 40%, 55%, and 70% coverage choices and shows crop-shading impact and land-use efficiency.
- Aquavoltaics provides pond, reservoir, and coastal water-body choices and shows cooling, cost, maintenance, and environmental-risk notes.
- CSP provides none, 4-hour, and 8-hour storage choices, explains the PV/CSP difference, uses DNI-dependent behavior, and includes post-sunset storage dispatch in the simplified model.

## 2. Make environmental and system inputs affect results visibly
- Inputs include Hong Kong, Shanghai, Dubai, London, Phoenix, Singapore, plus custom latitude/longitude; season or specific date; clear, partly cloudy, overcast, light rain, heavy rain, and snowy weather; -10°C to 50°C temperature; 0–20 m/s wind; 0–100% humidity; none/low/medium/high soiling; 0–3000 m altitude; 0–90° tilt; cardinal/custom azimuth; 1 kW–10 MW system size; 1 day/1 month/1 year/10 years/25 years/30 years duration; and real-time/1 hour per second/1 day per second/1 month per second acceleration.
- The system loss input defaults to 14% and supports 5–25%; grid carbon defaults to 0.6 kg CO₂/kWh; household demand defaults to 4,000 kWh/year.
- Changes to weather, season/date, temperature, tilt, orientation, and system size visibly change live telemetry, key results, and charts.

## 3. Present live results and comparisons clearly
- The main dashboard shows live simulation state, representative power curve, energy, efficiency, degradation, cost, LCOE, CO₂ avoided, and comparison charts.
- Key Results includes lifetime energy, average annual energy, final efficiency, total cost, cost per watt, LCOE, payback period, and capacity factor with units.
- Comparison mode supports up to four technology configurations side by side and includes LCOE, lifetime energy, and degradation comparison views.
- Technical terms expose plain-language tooltip text and a clear assumptions/limitations section.

## 4. Persist, reset, preset, and export the model
- Presets include Hong Kong rooftop / 25 years, Dubai desert CSP with 8-hour storage, floating solar in Singapore, and agrivoltaics in rural China.
- Settings persist in browser localStorage and can be reset to defaults.
- An export action downloads the current summary as CSV.

## 5. Deliver a usable maintainable responsive application
- Desktop layout uses a clear control rail and large chart-first dashboard; mobile layout stacks controls, metrics, and charts without horizontal overflow.
- Units are shown beside every numerical input and result; estimates are rounded and caveated honestly.
- The app includes a How it works section, a complete formulas/assumptions list, and README instructions for running, editing assumptions, and deploying.
- The app has no fake commercial-product claims and explicitly states it is an educational model, not professional design or investment software.
