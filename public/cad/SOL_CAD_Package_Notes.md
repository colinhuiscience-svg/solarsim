# SOL CAD Package Notes

## Design basis

- Units: mm throughout.
- Acrylic chamber base: 400 × 400 × 5 mm.
- Active chamber area: 280 × 280 mm; 4 × 4 grid; 70 mm pitch; 50 × 50 mm chamber pockets.
- Terrain skin: removable 1 mm silicone, 300 × 300 mm minimum.
- Maximum chamber inflation height: 30–40 mm.
- Preferred complete footprint: 500 × 400 mm including service extension.

## Files

- `SOL_Master_Assembly.scad`: editable parametric OpenSCAD source for the complete student prototype assembly.
- `SOL_AcrylicChamberBase.dxf`: laser-cut base outline, chamber guides, tubing channels, and mounting-hole locations.
- `SOL_AcrylicChamberBase_Lip_Profile.dxf`: separate 316 mm × 8 mm raised-lip/spacer profile with dimension references; fabricate four perimeter rails or use an equivalent printed lip.
- `SOL_3DPrint_ValveMount.scad/.stl/.step`: two-row, eight-plus-eight valve service mount. STEP is a simplified editable envelope.
- `SOL_3DPrint_PumpMount.scad/.stl/.step`: pump plate with vibration-isolating feet and cable clearance envelope.
- `SOL_3DPrint_ElectronicsMount.scad/.stl/.step`: electronics plate/standoff envelope with separated cable lanes.
- `SOL_3DPrint_LEDFrame.scad/.stl/.step`: 300 mm terrain perimeter frame with a 10 mm strip lane.
- `SOL_*_View.svg`: top, front, side, exploded, pneumatic, and electrical drawings. The pneumatic drawing includes the V1–V16 valve bank and the V1→C1 through V16→C16 mapping.

## Recommended print settings

| Part | Material | Layer | Infill | Walls | Supports | Orientation |
| --- | --- | ---: | ---: | ---: | --- | --- |
| Valve mount | PETG or ASA | 0.20 mm | 35% | 4 loops | No for plate; test labels | Flat on plate |
| Pump mount | PETG / TPU feet | 0.20 mm | 40% | 4 loops | No | Flat on plate |
| Electronics mount | PETG or ASA | 0.20 mm | 30% | 4 loops | No | Flat on plate |
| LED frame | PETG / translucent PETG diffuser | 0.20 mm | 25% | 3 loops | No | Flat rails down |

## Assembly sequence

1. Laser-cut and deburr the acrylic base; verify the 400 mm square and the 4 × 4 70 mm pitch guides.
2. Install the valve mount, pump mount, electronics mount, LED frame, PSU standoffs, and cable glands with M3/M4 hardware.
3. Heat-seal and leak-test each 50 × 50 mm TPU chamber before placing it in the active grid.
4. Route each chamber tube toward the rear/right service edge, then connect C1→V1 through C16→V16.
5. Install pump → pressure transducer → 1-to-16 manifold and confirm no sharp tube bends.
6. Mount the relay, ADS1115/USB-I²C interface, pressure-sensor interface, 12 V PSU with inline fuse, 5 V USB supply, and USB LED controller.
7. Route 12 V power separately from the 5 V LED/data lane; leave USB and terminal access reachable.
8. Place the LED strip in the frame channel, test the diffuser/skin gap, then fit the removable silicone terrain skin.
9. Run a dry electrical continuity test, a low-pressure leak test, and individual V1–V16 inflation/deflation tests.

## Maintenance/removal plan

- Remove the silicone skin by releasing the perimeter lip and lifting from two opposing corners; do not glue the skin to the lip.
- Each valve remains reachable from the service side with the chamber skin removed; label both valve and tube ends V1–V16.
- Use the tubing channels as a pull-through path; replace one tube at a time to preserve mapping.
- Keep the 12 V fuse and PSU terminals accessible without removing the valve bank.
- Disconnect USB power before servicing the LED frame or controller; disconnect 12 V before opening the relay/pump wiring.

## Assumptions and limitations

- SainSmart relay module: approximately 150 × 90 × 20 mm.
- Mini diaphragm pump: approximately 100 × 60 × 50 mm.
- Each valve: approximately 20 × 30 × 40 mm, with 10 mm service clearance.
- ADS1115/USB-I²C module: approximately 35 × 25 × 15 mm.
- Pressure transducer: approximately 40 × 25 × 25 mm.
- Mean Well LRS-50-12: approximately 99 × 82 × 30 mm.
- USB WS2812B controller: approximately 60 × 40 × 20 mm.
- Exact purchased dimensions, connector exit directions, and mounting-hole patterns must be measured before drilling or ordering final parts.
- The STEP files are simplified envelopes generated from the assumed dimensions, not exact manufacturer CAD imports. The OpenSCAD source and DXF carry the design intent.
- The preferred complete service envelope is constrained to x=-250..250 and y=-200..200 in the editable OpenSCAD layout; re-check against real connector exits before drilling.

## Bill of materials / estimated student-prototype cost

| Item | Qty | Estimate |
| --- | ---: | ---: |
| SainSmart 16-channel USB relay | 1 | $40 |
| 12 V mini diaphragm pump | 1 | $15–25 |
| 12 V 3/2 NC valves, 4 mm | 16 | $80 |
| 0.2 mm clear TPU film | 1 | $15–25 |
| 1 mm silicone sheet | 1 | $15–25 |
| 4 mm PU tubing, 5 m | 1 | $10–15 |
| 4 mm push-to-connect fittings | 1 set | $15–25 |
| ADS1115 / USB-I²C analog input | 1 | $10–20 |
| 0–30 PSI pressure transducer | 1 | $12–20 |
| Mean Well LRS-50-12 | 1 | $18–25 |
| 5 V 2 A USB supply | 1 | $10 |
| USB WS2812B controller | 1 | $10–20 |
| WS2812B strip, 1–2 m | 1 | $12–20 |
| Acrylic 400 × 400 × 5 mm | 1 | $10–20 |
| Silicone adhesive/sealant | 1 | $10 |
| Wire/connectors/heat-shrink kit | 1 | $12 |
| M3/M4 hardware kit | 1 | $10 |
| **Estimated total** |  | **$294–337** |
