// SOL_3DPrint_ElectronicsMount.scad
$fn=32;
color("#6f8875") cube([180,110,5],center=true);
for (x=[-75,75]) for (y=[-40,40]) translate([x,y,10]) cylinder(3,14);
for (x=[-20,40]) translate([x,0,9]) color("#8a78a5") cube([45,80,3],center=true);
color("#b9782a") translate([70,0,9]) cube([18,80,3],center=true);
