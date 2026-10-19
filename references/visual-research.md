# SolarSim visual research and 3D direction

## Findings

The U.S. Department of Energy describes CSP as mirrors concentrating sunlight onto a receiver, with heat transferred to a high-temperature fluid. It distinguishes power-tower layouts, where mirrors surround a central receiver tower, from linear systems with parallel mirror rows and tube receivers: https://www.energy.gov/cmei/systems/concentrating-solar-thermal-power-basics

The U.S. EIA describes the principal CSP hardware as reflectors, receiver, heat-transfer fluid, steam turbine/generator, tracking system, and optional thermal storage. It identifies three main families: linear concentrators, power towers, and dish/engine systems: https://www.eia.gov/energyexplained/solar/solar-thermal-power-plants.php

SolarPACES confirms that tower CSP uses sun-tracking heliostats aimed at a receiver at the top of a tower, while parabolic trough, linear Fresnel, and dish systems use materially different mirror geometries and tracking arrangements: https://www.solarpaces.org/worldwide-csp/how-concentrated-solar-power-works/

## Proposed visual implementation

Replace the current hand-built SVG field with a WebGL scene using detailed generated GLB assets and physically plausible materials. Use one reusable PV array asset for commercial solar/tandem/perovskite scenes, a floating raft array for water, a raised agrivoltaic rack as a separate optional asset, and a CSP asset family with four explicit mirror arrangements: central receiver tower with radial heliostats, parabolic trough rows, linear Fresnel rows, and dish/engine units.

The central scene remains draggable and zoomable. It gains orbit controls, camera presets, soft shadows, HDR-like lighting, animated sun direction, panel/heliostat tracking, and a visible energy-flow layer. The side technical drawer remains the place for exact inputs and charts. When deployment is CSP, PV technology controls are disabled, panel count/coverage controls are replaced by mirror-field controls, and the model labels CSP as thermal generation rather than module generation.

## Local reference assets

The files in `references/visual/` are research references only. They should guide geometry, camera composition, scale, and material treatment. They are not embedded as product imagery and should not be presented as owned SolarSim photography.
