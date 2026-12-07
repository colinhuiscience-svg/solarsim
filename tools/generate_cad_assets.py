from __future__ import annotations

import math
import shutil
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "cad"
OUT.mkdir(parents=True, exist_ok=True)


def write(name: str, content: str) -> Path:
    path = OUT / name
    path.write_text(content.rstrip() + "\n", encoding="utf-8")
    return path


def rect_lines(x: float, y: float, w: float, h: float, layer: str) -> str:
    points = [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]
    rows = []
    for a, b in zip(points, points[1:] + points[:1]):
        rows.extend(["0", "LINE", "8", layer, "10", f"{a[0]:.3f}", "20", f"{a[1]:.3f}", "11", f"{b[0]:.3f}", "21", f"{b[1]:.3f}"])
    return "\n".join(rows)


def dxf_base() -> str:
    rows = ["0", "SECTION", "2", "HEADER", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES"]
    rows.append(rect_lines(0, 0, 400, 400, "OUTLINE"))
    # 4x4 pocket guide rectangles, centered at 200,200, 70 mm pitch.
    for row in range(4):
        for col in range(4):
            x = 200 - 105 + col * 70 - 25
            y = 200 - 105 + row * 70 - 25
            rows.append(rect_lines(x, y, 50, 50, "CHAMBER_GUIDE"))
            rows.extend(["0", "TEXT", "8", "CHAMBER_ID", "10", f"{x + 4:.3f}", "20", f"{y + 23:.3f}", "40", "4", "1", f"C{row * 4 + col + 1}"])
    # Rear/right tubing channels and mounting-hole circles.
    for row in range(4):
        y = 95 + row * 70
        rows.extend(["0", "LINE", "8", "TUBING_CHANNEL", "10", "340", "20", f"{y}", "11", "390", "21", f"{y}"])
    holes = [(18, 18), (382, 18), (18, 382), (382, 382), (330, 28), (372, 28), (330, 372), (372, 372), (30, 200), (370, 200)]
    for x, y in holes:
        rows.extend(["0", "CIRCLE", "8", "MOUNTING_HOLE", "10", f"{x}", "20", f"{y}", "40", "2.2"])
    rows.extend(["0", "ENDSEC", "0", "EOF"])
    return "\n".join(rows)


def dxf_lip_profile() -> str:
    rows = ["0", "SECTION", "2", "HEADER", "0", "ENDSEC", "0", "SECTION", "2", "ENTITIES"]
    rows.append(rect_lines(0, 0, 316, 8, "RAISED_LIP_PROFILE"))
    rows.extend(["0", "LINE", "8", "DIMENSION", "10", "0", "20", "14", "11", "316", "21", "14"])
    rows.extend(["0", "TEXT", "8", "DIMENSION", "10", "122", "20", "18", "40", "4", "1", "316 MM LIP RAIL"])
    rows.extend(["0", "LINE", "8", "DIMENSION", "10", "326", "20", "0", "11", "326", "21", "8"])
    rows.extend(["0", "TEXT", "8", "DIMENSION", "10", "332", "20", "2", "40", "4", "1", "8 MM RAISED LIP"])
    rows.extend(["0", "ENDSEC", "0", "EOF"])
    return "\n".join(rows)


def triangles_for_box(x: float, y: float, z: float, w: float, h: float, d: float):
    v = [
        (x, y, z), (x + w, y, z), (x + w, y + h, z), (x, y + h, z),
        (x, y, z + d), (x + w, y, z + d), (x + w, y + h, z + d), (x, y + h, z + d),
    ]
    faces = [
        (0, 1, 2), (0, 2, 3), (4, 6, 5), (4, 7, 6),
        (0, 4, 5), (0, 5, 1), (1, 5, 6), (1, 6, 2),
        (2, 6, 7), (2, 7, 3), (3, 7, 4), (3, 4, 0),
    ]
    return [(v[a], v[b], v[c]) for a, b, c in faces]


def normal(a, b, c):
    ux, uy, uz = (b[i] - a[i] for i in range(3))
    vx, vy, vz = (c[i] - a[i] for i in range(3))
    nx, ny, nz = uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx
    length = math.sqrt(nx * nx + ny * ny + nz * nz) or 1
    return nx / length, ny / length, nz / length


def stl(name: str, boxes: list[tuple[float, float, float, float, float, float]]) -> Path:
    facets = [tri for box in boxes for tri in triangles_for_box(*box)]
    rows = [f"solid {name}"]
    for a, b, c in facets:
        nx, ny, nz = normal(a, b, c)
        rows.append(f"  facet normal {nx:.6f} {ny:.6f} {nz:.6f}")
        rows.append("    outer loop")
        for point in (a, b, c):
            rows.append(f"      vertex {point[0]:.3f} {point[1]:.3f} {point[2]:.3f}")
        rows.extend(["    endloop", "  endfacet"])
    rows.append(f"endsolid {name}")
    return write(name + ".stl", "\n".join(rows))


def step_box(name: str, w: float, h: float, d: float) -> str:
    # A small AP214 faceted BREP box in mm. It is intentionally an envelope, not a vendor solid.
    pts = [(0, 0, 0), (w, 0, 0), (w, h, 0), (0, h, 0), (0, 0, d), (w, 0, d), (w, h, d), (0, h, d)]
    lines = [
        "ISO-10303-21;", "HEADER;",
        f"FILE_DESCRIPTION(('SOLARSIM {name} simplified envelope'),'2;1');",
        f"FILE_NAME('{name}.step','2026-11-06T00:00:00',('SolarSim Lab'),('SolarSim Lab'),'Manus sandbox','SolarSim Lab','');",
        "FILE_SCHEMA(('AUTOMOTIVE_DESIGN_CC2'));", "ENDSEC;", "DATA;",
    ]
    eid = 1
    def add(value: str):
        nonlocal eid
        lines.append(f"#{eid} = {value};")
        out = eid
        eid += 1
        return out
    pids = [add(f"CARTESIAN_POINT('',({x:.3f},{y:.3f},{z:.3f}))") for x, y, z in pts]
    dirs = [add("DIRECTION('',(0.,0.,1.))"), add("DIRECTION('',(1.,0.,0.))")]
    vecs = []
    edge_ids = []
    for i, j in [(0, 1), (1, 2), (2, 3), (3, 0), (4, 5), (5, 6), (6, 7), (7, 4), (0, 4), (1, 5), (2, 6), (3, 7)]:
        dx, dy, dz = pts[j][0] - pts[i][0], pts[j][1] - pts[i][1], pts[j][2] - pts[i][2]
        length = max(math.sqrt(dx * dx + dy * dy + dz * dz), 0.001)
        direction = add(f"DIRECTION('',({dx / length:.6f},{dy / length:.6f},{dz / length:.6f}))")
        vector = add(f"VECTOR('',#{direction},{length:.3f})")
        line = add(f"LINE('',#{pids[i]},#{vector})")
        edge = add(f"EDGE_CURVE('',#{pids[i]},#{pids[j]},#{line},.T.)")
        edge_ids.append(edge)
    faces = [
        (0, [0, 1, 2, 3]), (1, [4, 5, 6, 7]), (2, [0, 9, 4, 8]),
        (3, [1, 10, 5, 9]), (4, [2, 11, 6, 10]), (5, [3, 8, 7, 11]),
    ]
    face_ids = []
    for face_index, edge_indices in faces:
        oriented = [add(f"ORIENTED_EDGE('',*,*,#{edge_ids[index]},{'.T.' if face_index in (0, 1, 2, 4) else '.F.'})") for index in edge_indices]
        loop = add(f"EDGE_LOOP('',({','.join('#' + str(i) for i in oriented)}))")
        bound = add(f"FACE_OUTER_BOUND('',#{loop},.T.)")
        origin = pids[0]
        placement = add(f"AXIS2_PLACEMENT_3D('',#{origin},#{dirs[0]},#{dirs[1]})")
        plane = add(f"PLANE('',#{placement})")
        face_ids.append(add(f"ADVANCED_FACE('',(#{bound}),#{plane},.T.)"))
    shell = add(f"CLOSED_SHELL('',({','.join('#' + str(i) for i in face_ids)}))")
    brep = add(f"FACETED_BREP('{name} envelope',#{shell})")
    origin = add("CARTESIAN_POINT('',(0.,0.,0.))")
    axis = add(f"AXIS2_PLACEMENT_3D('',#{origin},#{dirs[0]},#{dirs[1]})")
    context = add("APPLICATION_CONTEXT('automotive_design')")
    product_context = add(f"PRODUCT_CONTEXT('',#{context},'mechanical')")
    product = add(f"PRODUCT('{name}','{name}','Simplified editable envelope',(#${product_context}))".replace("#$", "#"))
    formation = add(f"PRODUCT_DEFINITION_FORMATION_WITH_SPECIFIED_SOURCE('A','',#{product},.MADE.)")
    definition = add(f"PRODUCT_DEFINITION('design','',#{formation},#{product_context})")
    length_unit = add("(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))")
    uncertainty = add(f"UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(0.001),#{length_unit},'distance_accuracy_value','confusion accuracy')")
    rep_context = add(f"(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((#{uncertainty})) GLOBAL_UNIT_ASSIGNED_CONTEXT((#{length_unit})) REPRESENTATION_CONTEXT('Context #1','3D Context with UNIT and UNCERTAINTY'))")
    shape = add(f"SHAPE_REPRESENTATION('{name} simplified envelope',(#{brep},#{axis}),#{rep_context})")
    lines.extend([
        f"#{add(f'SHAPE_DEFINITION_REPRESENTATION(#{definition},#{shape})')};" if False else "",
        "ENDSEC;", "END-ISO-10303-21;",
    ])
    # Replace the accidental empty placeholder and add the shape definition before ENDSEC.
    lines = [line for line in lines if line]
    end_index = lines.index("ENDSEC;", next(i for i, line in enumerate(lines) if line == "ENDSEC;")) if False else len(lines) - 2
    lines.insert(end_index, f"#{eid} = SHAPE_DEFINITION_REPRESENTATION(#{definition},#{shape});")
    return "\n".join(lines)


def step(name: str, w: float, h: float, d: float) -> Path:
    return write(name + ".step", step_box(name, w, h, d))


def scad_source() -> str:
    return r'''// SOL_Master_Assembly.scad — Sol 4x4 pneumatic terrain display
// Units: millimetres. Replace approximate envelopes with measured vendor solids before fabrication.
$fn = 32;
base = 400; acrylic = 5; pitch = 70; pocket = 50; terrain = 300;
module box(size, c=[.5,.5,.5], alpha=1) { color([c[0],c[1],c[2],alpha]) cube(size, center=true); }
module valve(id) { color("#a95c46") { box([20,40,30],[.62,.31,.24]); translate([0,0,18]) rotate([90,0,0]) cylinder(4,8); } color("#202d33") translate([0,0,-24]) linear_extrude(1) text(id, size=4, halign="center", valign="center"); }
module chamber(id) { color([.2,.68,.78],.28) translate([0,0,20]) box([50,40,50],[.2,.68,.78],.32); color([.2,.68,.78],.44) translate([0,0,41]) box([48,2,48],[.2,.68,.78],.44); }
module pipe(a,b,r=2,c="#4D9AB3") { color(c) hull() { translate(a) sphere(r); translate(b) sphere(r); } }
module electronics_mount() { color("#6f8875") box([180,110,5]); for (x=[-75,75]) for (z=[-40,40]) translate([x,0,z]) cylinder(3,14); }
module valve_mount() { color("#6f8875") box([220,100,6]); for (row=[-30,30]) for (i=[0:7]) translate([-94+i*27,row,10]) box([20,30,40]); }
module pump_mount() { color("#6f8875") box([140,100,6]); for (x=[-52,52]) for (z=[-32,32]) translate([x,0,8]) cylinder(6,16); }
module led_frame() { color("#B9782A") { translate([0,155,8]) box([320,10,16]); translate([0,-155,8]) box([320,10,16]); translate([155,0,8]) box([10,300,16]); translate([-155,0,8]) box([10,300,16]); } }
module assembly() {
  color([.72,.86,.88],.32) translate([0,0,0]) box([base,base,acrylic],[.72,.86,.88],.32);
  // Chamber array C1–C16, 50 mm pockets at 70 mm pitch.
  for (r=[0:3]) for (c=[0:3]) { id = r*4+c+1; translate([-105+c*pitch,-105+r*pitch,0]) chamber(str("C",id)); }
  color("#9DB59B",.62) translate([0,0,44]) box([terrain,terrain,2],[.62,.71,.61],.62);
  color("#B9782A",.9) { translate([0,154,7]) box([316,8,14]); translate([0,-154,7]) box([316,8,14]); translate([154,0,7]) box([8,300,14]); translate([-154,0,7]) box([8,300,14]); }
  // Service hardware remains inside the preferred 500 x 400 mm envelope: x=-250..250, y=-200..200.
  translate([200,-80,25]) rotate([0,0,90]) valve_mount();
  translate([-180,130,3]) pump_mount();
  translate([80,-135,3]) electronics_mount();
  translate([-190,130,32]) box([100,60,50],[.48,.51,.53]); // pump envelope
  translate([-120,75,20]) box([40,25,25],[.71,.39,.26]); // pressure transducer
  translate([40,185,15]) box([120,28,24],[.35,.38,.4]); // manifold
  translate([80,-60,28]) box([150,90,20],[.24,.28,.3]); // relay board
  translate([170,-150,25]) box([60,40,20],[.45,.26,.6]); // LED controller
  translate([100,150,20]) box([99,82,30],[.32,.35,.38]); // Mean Well PSU
  for (r=[0:3]) for (c=[0:3]) pipe([-220+((r+c)%2)*30,170,20],[-105+c*pitch,-105+r*pitch,24]);
}
assembly();
'''


def svg(title: str, body: str, width=1000, height=640) -> str:
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {width} {height}" role="img" aria-labelledby="title desc">
<title>{title}</title><desc>SolarSim Lab engineering drawing: {title}</desc>
<rect width="100%" height="100%" fill="#f5f0e6"/><g fill="none" stroke="#253535" stroke-width="2">{body}</g>
<g font-family="IBM Plex Mono, monospace" fill="#253535" stroke="none"><text x="32" y="42" font-size="22" font-weight="700">SOL / {title.upper()}</text><text x="32" y="68" font-size="12" fill="#6d7e78">SOLARSIM LAB · ALL DIMENSIONS IN MM · REV A · STUDENT PROTOTYPE</text></g>
</svg>'''


def drawings() -> dict[str, str]:
    top = ['<rect x="90" y="120" width="400" height="400" rx="2" stroke="#668b93" stroke-width="4"/>']
    for row in range(4):
        for col in range(4):
            x, y = 150 + col * 70, 150 + row * 70
            top.append(f'<rect x="{x}" y="{y}" width="50" height="50" fill="#95b7b0" fill-opacity=".55"/><text x="{x+10}" y="{y+30}" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="11">C{row*4+col+1}</text>')
    top += ['<rect x="530" y="150" width="210" height="92" fill="#697b80" fill-opacity=".18"/>', '<text x="545" y="180" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="13">VALVE BANK V1–V16</text>', '<rect x="530" y="270" width="150" height="80" fill="#b9782a" fill-opacity=".22"/>', '<text x="545" y="302" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="13">PUMP + SENSOR</text>', '<rect x="530" y="380" width="210" height="110" fill="#8a78a5" fill-opacity=".22"/>', '<text x="545" y="415" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="13">ELECTRONICS / PSU</text>', '<line x1="90" y1="545" x2="490" y2="545" stroke="#b9782a"/><text x="260" y="570" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="13">400 × 400 ACRYLIC BASE</text>']
    front = ['<rect x="100" y="460" width="700" height="12" fill="#668b93" fill-opacity=".55"/>', '<rect x="220" y="280" width="460" height="120" fill="#95b7b0" fill-opacity=".32"/>', '<rect x="170" y="420" width="560" height="22" fill="#b9782a" fill-opacity=".55"/>', '<path d="M220 280 L220 400 M335 280 L335 400 M450 280 L450 400 M565 280 L565 400 M680 280 L680 400" stroke="#668b93" stroke-dasharray="6 5"/>', '<text x="260" y="255" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="14">REMOVABLE SILICONE SKIN / 1 MM</text>', '<text x="300" y="505" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="14">BASE / 5 MM ACRYLIC</text>', '<line x1="760" y1="280" x2="760" y2="400" stroke="#b9782a"/><text x="770" y="350" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="13">30–40 INFLATION</text>']
    side = ['<rect x="150" y="460" width="620" height="12" fill="#668b93" fill-opacity=".55"/>', '<path d="M230 420 C230 315 300 275 355 275 C410 275 480 315 480 420" fill="#95b7b0" fill-opacity=".4"/>', '<rect x="190" y="420" width="500" height="22" fill="#b9782a" fill-opacity=".55"/>', '<rect x="530" y="345" width="130" height="65" fill="#697b80" fill-opacity=".2"/>', '<text x="545" y="378" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="13">VALVES</text>', '<line x1="620" y1="220" x2="620" y2="420" stroke="#668b93" stroke-dasharray="5 6"/><text x="635" y="310" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="13">40 MAX CHAMBER</text>']
    exploded = ['<rect x="80" y="480" width="350" height="12" fill="#668b93" fill-opacity=".5"/>', '<rect x="100" y="180" width="310" height="16" fill="#b9782a" fill-opacity=".4"/>', '<rect x="130" y="250" width="250" height="100" fill="#95b7b0" fill-opacity=".38"/>', '<rect x="525" y="145" width="230" height="70" fill="#697b80" fill-opacity=".25"/>', '<rect x="565" y="270" width="180" height="90" fill="#8a78a5" fill-opacity=".24"/>', '<rect x="545" y="420" width="210" height="45" fill="#b9782a" fill-opacity=".24"/>', '<path d="M245 200 L255 248 M255 355 L250 475 M410 185 L525 180 M380 310 L565 315 M410 480 L545 445" stroke="#b9782a" stroke-dasharray="7 6"/>', '<text x="95" y="530" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="12">BASE → FRAME → CHAMBERS → VALVES → ELECTRONICS</text>']
    pneumatic = ['<rect x="90" y="140" width="400" height="400" stroke="#668b93" stroke-width="3"/>', '<circle cx="160" cy="500" r="18" fill="#b9782a" fill-opacity=".55"/><text x="120" y="560" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="13">PUMP</text>', '<circle cx="270" cy="500" r="15" fill="#a95c46" fill-opacity=".55"/><text x="228" y="560" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="13">SENSOR</text>', '<rect x="390" y="470" width="150" height="40" fill="#668b93" fill-opacity=".24"/>', '<text x="410" y="495" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="12">1→16 MANIFOLD</text>', '<rect x="575" y="125" width="260" height="365" fill="#a95c46" fill-opacity=".12"/><text x="600" y="155" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="13">VALVE BANK / V1–V16</text>']
    for valve_row in range(2):
        for index in range(8):
            valve_id = valve_row * 8 + index + 1
            x = 610 + index * 25
            y = 220 + valve_row * 170
            pneumatic.append(f'<rect x="{x}" y="{y}" width="18" height="34" fill="#a95c46" fill-opacity=".55"/><text x="{x+2}" y="{y+54}" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="10">V{valve_id}</text><path d="M540 490 C565 490 {x+9} {y+42} {x+9} {y+34}" stroke="#4d9ab3" stroke-width="2"/>')
    pneumatic.append('<text x="580" y="535" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="11">MAPPING: V1→C1 · V2→C2 · … · V16→C16</text>')
    for row in range(4):
        for col in range(4):
            x, y = 150 + col * 70, 180 + row * 70
            pneumatic.append(f'<rect x="{x}" y="{y}" width="50" height="50" fill="#95b7b0" fill-opacity=".3"/><path d="M{270} 500 C{340} 500 {x+25} {y+65} {x+25} {y+50}" stroke="#4d9ab3" stroke-width="3"/><text x="{x+12}" y="{y+30}" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="10">C{row*4+col+1}</text>')
    electrical = ['<rect x="120" y="160" width="320" height="320" stroke="#668b93" stroke-width="3"/>', '<rect x="560" y="170" width="160" height="70" fill="#697b80" fill-opacity=".25"/><text x="580" y="208" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="12">RELAY BOARD</text>', '<rect x="560" y="285" width="160" height="70" fill="#8a78a5" fill-opacity=".25"/><text x="586" y="323" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="12">5 V LED</text>', '<rect x="560" y="400" width="160" height="70" fill="#b9782a" fill-opacity=".25"/><text x="579" y="438" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="12">12 V POWER</text>', '<path d="M560 205 C500 205 500 250 440 250" stroke="#a95c46" stroke-width="4"/><path d="M560 320 C500 320 500 365 440 365" stroke="#8a78a5" stroke-width="4"/><path d="M560 435 C500 435 500 425 440 425" stroke="#b9782a" stroke-width="4"/><text x="135" y="520" fill="#253535" stroke="none" font-family="IBM Plex Mono" font-size="12">MAC USB → RELAY / ADC / LED CTRL · 12 V AND 5 V ROUTES SEPARATE</text>']
    return {
        "SOL_Top_View.svg": svg("Top view layout", "".join(top)),
        "SOL_Front_View.svg": svg("Front view layout", "".join(front)),
        "SOL_Side_View.svg": svg("Side view layout", "".join(side)),
        "SOL_Exploded_View.svg": svg("Exploded assembly", "".join(exploded)),
        "SOL_Pneumatic_Routing.svg": svg("Pneumatic routing", "".join(pneumatic)),
        "SOL_Electrical_Routing.svg": svg("Electrical routing", "".join(electrical)),
    }


def package_notes() -> str:
    return """# SOL CAD Package Notes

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
"""


def mount_scad(kind: str) -> str:
    if kind == "ValveMount":
        body = """// SOL_3DPrint_ValveMount.scad\n$fn=32;\nplate=[220,100,6];\ncolor(\"#6f8875\") cube(plate, center=true);\nfor (row=[-30,30]) for (i=[0:7]) translate([-94+i*27,row,23]) { color(\"#a95c46\") cube([20,30,40], center=true); color(\"#253535\") translate([0,0,21]) linear_extrude(1) text(str(\"V\",row<0 ? i+1 : i+9),size=4,halign=\"center\",valign=\"center\"); }\nfor (x=[-100,100]) for (y=[-40,40]) translate([x,y,5]) cylinder(3,8);\n"""
    elif kind == "PumpMount":
        body = """// SOL_3DPrint_PumpMount.scad\n$fn=32;\ncolor(\"#6f8875\") cube([140,100,6],center=true);\nfor (x=[-52,52]) for (y=[-32,32]) translate([x,y,10]) { cylinder(6,16); translate([0,0,10]) difference(){ cylinder(3,20); cylinder(1.7,21); } }\ntranslate([0,0,32]) color(\"#a95c46\") cube([100,60,50],center=true);\n"""
    elif kind == "ElectronicsMount":
        body = """// SOL_3DPrint_ElectronicsMount.scad\n$fn=32;\ncolor(\"#6f8875\") cube([180,110,5],center=true);\nfor (x=[-75,75]) for (y=[-40,40]) translate([x,y,10]) cylinder(3,14);\nfor (x=[-20,40]) translate([x,0,9]) color(\"#8a78a5\") cube([45,80,3],center=true);\ncolor(\"#b9782a\") translate([70,0,9]) cube([18,80,3],center=true);\n"""
    else:
        body = """// SOL_3DPrint_LEDFrame.scad\n$fn=32;\nmodule rail(s){ color(\"#b9782a\") cube(s,center=true); }\nrail([320,10,16]); translate([0,290,0]) rail([320,10,16]); translate([-155,145,0]) rail([10,300,16]); translate([155,145,0]) rail([10,300,16]);\n// 10 mm strip lane and translucent diffuser clearance are represented by the rail width and 8 mm top gap.\n"""
    return body


def main():
    write("SOL_Master_Assembly.scad", scad_source())
    write("SOL_AcrylicChamberBase.dxf", dxf_base())
    write("SOL_AcrylicChamberBase_Lip_Profile.dxf", dxf_lip_profile())
    for kind in ["ValveMount", "PumpMount", "ElectronicsMount", "LEDFrame"]:
        write(f"SOL_3DPrint_{kind}.scad", mount_scad(kind))
    valve_boxes = [(0, 0, 0, 220, 100, 6)]
    for y in (10, 60):
        for index in range(8):
            valve_boxes.append((8 + index * 27, y, 6, 20, 30, 40))
    stl("SOL_3DPrint_ValveMount", valve_boxes)
    stl("SOL_3DPrint_PumpMount", [(0, 0, 0, 140, 100, 6)] + [(x, y, 6, 12, 12, 16) for x in (10, 118) for y in (10, 78)])
    stl("SOL_3DPrint_ElectronicsMount", [(0, 0, 0, 180, 110, 5)] + [(x, y, 5, 12, 12, 14) for x in (9, 159) for y in (9, 89)] + [(20, 15, 8, 45, 80, 3), (80, 15, 8, 18, 80, 3)])
    stl("SOL_3DPrint_LEDFrame", [(0, 0, 0, 320, 10, 16), (0, 290, 0, 320, 10, 16), (0, 0, 0, 10, 300, 16), (310, 0, 0, 10, 300, 16)])
    step("SOL_3DPrint_ValveMount", 220, 100, 46)
    step("SOL_3DPrint_PumpMount", 140, 100, 72)
    step("SOL_3DPrint_ElectronicsMount", 180, 110, 30)
    step("SOL_3DPrint_LEDFrame", 320, 300, 16)
    for name, content in drawings().items():
        write(name, content)
    write("SOL_CAD_Package_Notes.md", package_notes())
    manifest = "\n".join(sorted(p.name for p in OUT.iterdir() if p.is_file()))
    write("SOL_CAD_MANIFEST.txt", manifest)
    zip_path = OUT / "SOL_CAD_Package.zip"
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as archive:
        for path in sorted(OUT.iterdir()):
            if path.is_file() and path.name != zip_path.name:
                archive.write(path, path.name)
    print(f"Generated {len(list(OUT.iterdir()))} CAD artifacts in {OUT}")


if __name__ == "__main__":
    main()
