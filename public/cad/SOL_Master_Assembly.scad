// SOL_Master_Assembly.scad — Sol 4x4 pneumatic terrain display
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
