// SOL_3DPrint_ValveMount.scad
$fn=32;
plate=[220,100,6];
color("#6f8875") cube(plate, center=true);
for (row=[-30,30]) for (i=[0:7]) translate([-94+i*27,row,23]) { color("#a95c46") cube([20,30,40], center=true); color("#253535") translate([0,0,21]) linear_extrude(1) text(str("V",row<0 ? i+1 : i+9),size=4,halign="center",valign="center"); }
for (x=[-100,100]) for (y=[-40,40]) translate([x,y,5]) cylinder(3,8);
