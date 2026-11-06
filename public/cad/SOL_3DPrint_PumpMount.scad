// SOL_3DPrint_PumpMount.scad
$fn=32;
color("#6f8875") cube([140,100,6],center=true);
for (x=[-52,52]) for (y=[-32,32]) translate([x,y,10]) { cylinder(6,16); translate([0,0,10]) difference(){ cylinder(3,20); cylinder(1.7,21); } }
translate([0,0,32]) color("#a95c46") cube([100,60,50],center=true);
