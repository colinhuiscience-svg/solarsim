

## Array customization and field counter

The field view no longer uses individual panels on posts or decorative plants. It renders a single coverage-based solar array whose footprint responds to the editable panel coverage percentage and available field area. Active covered area is `field area × coverage percentage`. Users choose a panel count directly; each educational model panel is treated as 400 W, so calculated nameplate capacity is `panel count × 0.4 kW`. The site surface can be set to flat land, hilly land, or water surface. Hilly terrain applies a conservative performance and cost adjustment; water receives a small cooling benefit with higher capex/O&M assumptions. Floating PV retains its pond/reservoir/coastal context while the surface selector remains available for comparison experiments.

While the model runs, the field HUD accumulates generated energy from the representative power curve. It also translates the result into a plain-language EV-travel metaphor using an educational 6 km/kWh assumption: for example, “EVs around Earth 1.2×” or “EV travel 840 km.” These are explanatory metaphors, not mobility or grid-dispatch claims.
