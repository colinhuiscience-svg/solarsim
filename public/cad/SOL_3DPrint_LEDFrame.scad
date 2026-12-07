// SOL_3DPrint_LEDFrame.scad
$fn=32;
module rail(s){ color("#b9782a") cube(s,center=true); }
rail([320,10,16]); translate([0,290,0]) rail([320,10,16]); translate([-155,145,0]) rail([10,300,16]); translate([155,145,0]) rail([10,300,16]);
// 10 mm strip lane and translucent diffuser clearance are represented by the rail width and 8 mm top gap.
