import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

let canvas; let renderer; let scene; let camera; let controls; let root; let selectionBox; let resizeObserver; let currentView = 'assembly'; let selectedPart = 'assembly'; let currentLayers = {};
const groups = {};
const sceneScale = 0.025;
const COLORS = { ink: 0x253535, acrylic: 0x9fc5c4, acrylicEdge: 0x5e8e8c, tpu: 0x4d9ab3, silicone: 0x95b7a0, frame: 0xb9782a, valve: 0xa95c46, metal: 0x6a7776, relay: 0x38454a, electronics: 0x8470a2, power12: 0xa95c46, led5: 0x8a78a5, usb: 0x253535, white: 0xf2eadb, dark: 0x1f2c2f };
const materials = {
  base: new THREE.MeshPhysicalMaterial({ color: COLORS.acrylic, transparent: true, opacity: .42, roughness: .28, metalness: .08, transmission: .08 }),
  edge: new THREE.MeshStandardMaterial({ color: COLORS.acrylicEdge, roughness: .32, metalness: .38 }),
  tpu: new THREE.MeshPhysicalMaterial({ color: COLORS.tpu, transparent: true, opacity: .42, roughness: .32, transmission: .16 }),
  skin: new THREE.MeshPhysicalMaterial({ color: COLORS.silicone, transparent: true, opacity: .42, roughness: .54, transmission: .08 }),
  frame: new THREE.MeshStandardMaterial({ color: COLORS.frame, roughness: .34, metalness: .26, emissive: COLORS.frame, emissiveIntensity: .08 }),
  valve: new THREE.MeshStandardMaterial({ color: COLORS.valve, roughness: .42, metalness: .18 }),
  hardware: new THREE.MeshStandardMaterial({ color: COLORS.metal, roughness: .32, metalness: .62 }),
  black: new THREE.MeshStandardMaterial({ color: COLORS.dark, roughness: .48, metalness: .3 }),
  relay: new THREE.MeshStandardMaterial({ color: COLORS.relay, roughness: .45, metalness: .12 }),
  electronics: new THREE.MeshStandardMaterial({ color: COLORS.electronics, roughness: .4, metalness: .2 }),
  power12: new THREE.MeshStandardMaterial({ color: COLORS.power12, roughness: .36, metalness: .1, emissive: COLORS.power12, emissiveIntensity: .1 }),
  led5: new THREE.MeshStandardMaterial({ color: COLORS.led5, roughness: .3, metalness: .1, emissive: COLORS.led5, emissiveIntensity: .18 }),
  white: new THREE.MeshStandardMaterial({ color: COLORS.white, roughness: .8, metalness: 0 }),
  air: new THREE.MeshStandardMaterial({ color: COLORS.tpu, roughness: .28, metalness: .12, emissive: COLORS.tpu, emissiveIntensity: .14 }),
  usb: new THREE.MeshStandardMaterial({ color: COLORS.usb, roughness: .55, metalness: .05 }),
};
const mm = (value) => value * sceneScale;
const vec = (x, y, z) => new THREE.Vector3(mm(x), mm(y), mm(z));
function mesh(geometry, material, name, layer, part) { const item = new THREE.Mesh(geometry, material); item.name = name; item.userData.layer = layer; item.userData.part = part; item.castShadow = true; item.receiveShadow = true; return item; }
function box(parent, name, size, position, material, layer, part) { const item = mesh(new RoundedBoxGeometry(mm(size[0]), mm(size[1]), mm(size[2]), 3, mm(Math.min(3, Math.min(...size) * .12))), material, name, layer, part); item.position.copy(vec(...position)); parent.add(item); return item; }
function cylinder(parent, name, radius, height, position, material, layer, part, rotation = null) { const item = mesh(new THREE.CylinderGeometry(mm(radius), mm(radius), mm(height), 20), material, name, layer, part); item.position.copy(vec(...position)); if (rotation) item.rotation.set(...rotation); parent.add(item); return item; }
function tube(parent, name, points, radius, material, layer, part) { const curve = new THREE.CatmullRomCurve3(points.map((point) => vec(...point))); const item = mesh(new THREE.TubeGeometry(curve, Math.max(8, points.length * 6), mm(radius), 8, false), material, name, layer, part); parent.add(item); return item; }
function createGroup(id) { const group = new THREE.Group(); group.name = id; group.userData.layer = id; groups[id] = group; root.add(group); return group; }
function label(parent, text, position, color = 0xf2eadb, size = 8) { const dot = cylinder(parent, text, 1.6, .8, position, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .35 }), 'hardware', 'label'); dot.scale.setScalar(mm(size)); return dot; }
function addDimension(parent, position, color) { cylinder(parent, 'service marker', 3, 1, position, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: .25 }), 'hardware', 'marker'); }

function buildStructure() {
  const g = createGroup('structure');
  box(g, '400 x 400 x 5 mm acrylic chamber base', [400, 5, 400], [-50, 0, 0], materials.base, 'structure', 'base');
  box(g, 'active area perimeter lip north', [316, 8, 8], [-50, 9, 154], materials.frame, 'structure', 'base');
  box(g, 'active area perimeter lip south', [316, 8, 8], [-50, 9, -154], materials.frame, 'structure', 'base');
  box(g, 'active area perimeter lip west', [8, 8, 300], [-204, 9, 0], materials.frame, 'structure', 'base');
  box(g, 'active area perimeter lip east', [8, 8, 300], [104, 9, 0], materials.frame, 'structure', 'base');
  // Mounting-hole markers and four corner datum points.
  for (const [x, z] of [[-232, -182], [132, -182], [-232, 182], [132, 182]]) cylinder(g, 'M4 base mounting hole datum', 4, 5.4, [x, 0, z], materials.edge, 'structure', 'base');
  for (const [x, z] of [[-204, -154], [104, -154], [-204, 154], [104, 154]]) addDimension(g, [x, 11, z], COLORS.frame);
}

function buildTerrain() {
  const g = createGroup('terrain');
  const centers = [-155, -85, -15, 55];
  centers.forEach((z, row) => centers.forEach((x, col) => {
    const id = `C${row * 4 + col + 1}`;
    box(g, `${id} TPU inflatable chamber`, [50, 40, 50], [-50 + x, 28, z], materials.tpu, 'terrain', 'terrain');
    box(g, `${id} chamber top seam`, [48, 2, 48], [-50 + x, 49, z], materials.tpu, 'terrain', 'terrain');
    addDimension(g, [-50 + x, 51, z], COLORS.tpu);
  }));
  box(g, 'removable 1 mm silicone terrain skin', [300, 2, 300], [-50, 53, 0], materials.skin, 'terrain', 'terrain');
  box(g, 'silicone skin translucent support gap', [296, 1, 296], [-50, 55, 0], materials.skin, 'terrain', 'terrain');
}

function buildLedFrame() {
  const g = createGroup('led');
  const rails = [
    [[-50, 56, -155], [300, 10, 10]], [[-50, 56, 155], [300, 10, 10]],
    [[-205, 56, 0], [10, 10, 300]], [[105, 56, 0], [10, 10, 300]],
  ];
  rails.forEach(([pos, size], index) => box(g, `LED frame rail ${index + 1}`, size, pos, materials.frame, 'hardware', 'led'));
  const ledMaterial = new THREE.MeshStandardMaterial({ color: COLORS.frame, emissive: COLORS.frame, emissiveIntensity: .65, roughness: .2 });
  for (let i = 0; i < 36; i += 1) {
    const t = i / 36; const side = Math.floor(t * 4); const along = (t * 4) % 1; let x = -200; let z = -150;
    if (side === 0) { x = -200 + along * 300; z = -155; } else if (side === 1) { x = 100; z = -155 + along * 300; } else if (side === 2) { x = 100 - along * 300; z = 155; } else { x = -200; z = 155 - along * 300; }
    cylinder(g, `WS2812B LED ${i + 1}`, 3, 2, [x, 63, z], ledMaterial, 'hardware', 'led');
  }
  tube(g, 'LED controller lead', [[150, 64, -160], [160, 64, -160], [170, 55, -130]], 2.5, materials.led5, 'electrical', 'led');
}

function buildHardware() {
  const g = createGroup('hardware');
  // Valve mount and 2 x 8 valve bank at the right service edge.
  box(g, '3D printed valve mount plate', [92, 6, 236], [198, 10, 0], materials.edge, 'hardware', 'valves');
  for (let row = 0; row < 2; row += 1) for (let index = 0; index < 8; index += 1) {
    const z = -94 + index * 27; const x = 180 + row * 36; const id = `V${row * 8 + index + 1}`;
    box(g, `${id} 12V 3/2 NC solenoid valve`, [28, 40, 20], [x, 36, z], materials.valve, 'hardware', 'valves');
    cylinder(g, `${id} 4 mm port`, 4, 10, [x - 16, 40, z], materials.white, 'hardware', 'valves', [0, 0, Math.PI / 2]);
    label(g, id, [x, 60, z], COLORS.white, 1.8);
  }
  // Pump, sensor, manifold, and purchased electronics envelopes.
  box(g, '12 V mini diaphragm pump envelope', [100, 50, 60], [-208, 34, 132], materials.power12, 'hardware', 'pump');
  box(g, 'pump mount / vibration feet', [140, 6, 100], [-208, 7, 132], materials.edge, 'hardware', 'pump');
  for (const [x, z] of [[-260, 100], [-156, 100], [-260, 164], [-156, 164]]) cylinder(g, 'pump vibration-isolating foot', 6, 15, [x, 14, z], materials.tpu, 'hardware', 'pump');
  box(g, '0–30 PSI pressure transducer', [40, 25, 25], [-200, 77, 72], materials.valve, 'hardware', 'pump');
  box(g, '1-to-16 pneumatic manifold', [120, 28, 28], [32, 24, 174], materials.hardware, 'hardware', 'pump');
  box(g, 'SainSmart 16-channel USB relay', [150, 20, 90], [190, 46, -120], materials.relay, 'hardware', 'electronics');
  box(g, 'ADS1115 / USB-I2C module', [35, 15, 25], [218, 68, -42], materials.electronics, 'hardware', 'electronics');
  box(g, 'pressure transducer interface', [40, 15, 25], [218, 68, 4], materials.electronics, 'hardware', 'electronics');
  box(g, 'Mean Well LRS-50-12', [99, 30, 82], [28, 30, 154], materials.hardware, 'hardware', 'electronics');
  box(g, '5 V 2 A USB power supply', [50, 35, 35], [120, 32, 154], materials.power12, 'hardware', 'electronics');
  box(g, 'USB WS2812B LED controller', [60, 20, 40], [118, 37, -166], materials.electronics, 'hardware', 'led');
  // Mounting electronics plinth and separation rails.
  box(g, 'electronics mount plate', [180, 6, 110], [180, 10, -82], materials.edge, 'hardware', 'electronics');
  box(g, '12 V / 5 V physical separation rail', [10, 18, 96], [148, 22, -82], materials.frame, 'hardware', 'electronics');
}

function buildPneumatic() {
  const g = createGroup('pneumatic');
  const air = materials.air;
  tube(g, 'pump to pressure transducer', [[-158, 42, 132], [-150, 56, 104], [-180, 76, 72]], 2.6, air, 'pneumatic', 'pump');
  tube(g, 'pressure transducer to manifold', [[-180, 76, 72], [-90, 76, 72], [32, 50, 174]], 2.6, air, 'pneumatic', 'pump');
  for (let i = 0; i < 16; i += 1) {
    const row = Math.floor(i / 4); const col = i % 4; const chamberX = -155 + col * 70; const chamberZ = -155 + row * 70; const valveZ = -94 + (i % 8) * 27; const valveX = 180 + (i >= 8 ? 36 : 0);
    tube(g, `4 mm air run V${i + 1} to C${i + 1}`, [[32, 38, 174], [90, 30, 174], [valveX - 18, 39, valveZ], [valveX - 40, 28, valveZ], [80, 18, valveZ], [chamberX, 22, chamberZ]], 1.7, air, 'pneumatic', 'valves');
  }
  for (let i = 0; i < 16; i += 1) { const row = Math.floor(i / 4); const col = i % 4; cylinder(g, `air port C${i + 1}`, 3, 8, [-155 + col * 70, 50, -155 + row * 70], materials.air, 'pneumatic', 'terrain', [Math.PI / 2, 0, 0]); }
}

function buildElectrical() {
  const g = createGroup('electrical');
  const p12 = materials.power12; const led5 = materials.led5; const usb = materials.usb;
  // 12 V PSU → relay / pump / valves.
  tube(g, '12V PSU to relay', [[28, 52, 154], [100, 62, 154], [165, 56, -120]], 2.3, p12, 'electrical', 'electronics');
  tube(g, '12V PSU to pump', [[-20, 44, 154], [-100, 46, 154], [-158, 42, 132]], 2.3, p12, 'electrical', 'pump');
  tube(g, 'relay to valve bank', [[190, 56, -75], [190, 56, 20], [180, 56, 120]], 1.7, p12, 'electrical', 'valves');
  // 5 V LED lane and USB/data lane.
  tube(g, '5V supply to LED controller', [[120, 52, 154], [120, 57, 20], [118, 52, -166]], 2.1, led5, 'electrical', 'led');
  tube(g, 'LED controller to strip', [[118, 52, -166], [150, 62, -160], [170, 62, -130]], 1.7, led5, 'electrical', 'led');
  tube(g, 'Mac USB to relay', [[-275, 28, -190], [-235, 32, -190], [150, 52, -120]], 2.2, usb, 'electrical', 'electronics');
  tube(g, 'Mac USB to ADC', [[-275, 27, -190], [-240, 28, -210], [218, 74, -42]], 1.8, usb, 'electrical', 'electronics');
  tube(g, 'Mac USB to LED controller', [[-275, 26, -190], [-235, 25, -230], [118, 50, -166]], 1.8, usb, 'electrical', 'led');
  label(g, 'MAC USB', [-260, 28, -190], COLORS.white, 2.4);
}

function buildAssembly() { buildStructure(); buildTerrain(); buildLedFrame(); buildHardware(); buildPneumatic(); buildElectrical(); }
function setMaterialState(group, visible) { group.visible = visible; }
function applyLayers() { Object.entries(groups).forEach(([id, group]) => { if (id === 'led') group.visible = currentLayers.hardware !== false && currentLayers.electrical !== false; else group.visible = currentLayers[id] !== false; }); }
function applyViewVisibility() {
  Object.values(groups).forEach((group) => { group.traverse((node) => { if (node.userData.baseOpacity === undefined && node.material?.opacity !== undefined) node.userData.baseOpacity = node.material.opacity; }); });
  applyLayers();
  if (currentView === 'pneumatic') { groups.electrical.visible = false; groups.led.visible = false; }
  if (currentView === 'electrical') { groups.pneumatic.visible = false; }
}
function applyExploded() {
  Object.values(groups).forEach((group) => group.position.set(0, 0, 0));
  if (currentView !== 'exploded') return;
  groups.terrain.position.y = mm(42); groups.led.position.y = mm(18); groups.hardware.position.x = mm(28); groups.pneumatic.position.x = mm(12); groups.electrical.position.z = mm(28);
}
function cameraPreset(view) {
  const presets = {
    assembly: [[12, 11, 15], [0, 1.8, 0]], top: [[0, 23, .1], [0, 0, 0]], front: [[0, 6, 25], [0, 1.8, 0]], side: [[25, 7, 2], [0, 1.8, 0]], exploded: [[15, 14, 19], [0, 4, 0]], pneumatic: [[14, 10, 16], [0, 2, 0]], electrical: [[15, 9, 14], [0, 2, -1]],
  };
  const [position, target] = presets[view] || presets.assembly; camera.position.set(...position); controls.target.set(...target); controls.update();
}
function updateSelection() { if (selectionBox) { scene.remove(selectionBox); selectionBox = null; } if (!selectedPart || selectedPart === 'assembly') return; const target = root.getObjectByName(selectedPart === 'base' ? '400 x 400 x 5 mm acrylic chamber base' : selectedPart === 'terrain' ? 'removable 1 mm silicone terrain skin' : selectedPart === 'valves' ? 'V1 12V 3/2 NC solenoid valve' : selectedPart === 'pump' ? '12 V mini diaphragm pump envelope' : selectedPart === 'electronics' ? 'SainSmart 16-channel USB relay' : 'LED frame rail 1'); if (target) { selectionBox = new THREE.BoxHelper(target, COLORS.frame); selectionBox.material.linewidth = 2; scene.add(selectionBox); } }
function render() { controls?.update(); if (selectionBox) selectionBox.update(); renderer?.render(scene, camera); }
function resize() { if (!renderer || !canvas) return; const rect = canvas.parentElement.getBoundingClientRect(); renderer.setSize(rect.width, rect.height, false); camera.aspect = rect.width / Math.max(rect.height, 1); camera.updateProjectionMatrix(); render(); }

export function initScene3D(element) {
  canvas = element; scene = new THREE.Scene(); scene.background = new THREE.Color(0xf0eadf); scene.fog = new THREE.Fog(0xf0eadf, 14, 34); root = new THREE.Group(); root.name = 'Sol master assembly'; scene.add(root);
  camera = new THREE.PerspectiveCamera(34, 1, .1, 100); camera.position.set(12, 11, 15); controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = .08; controls.minDistance = 6; controls.maxDistance = 32; controls.maxPolarAngle = Math.PI * .48; controls.target.set(0, 1.8, 0); controls.screenSpacePanning = true; controls.touches.ONE = THREE.TOUCH.ROTATE; controls.touches.TWO = THREE.TOUCH.DOLLY_PAN; canvas.style.touchAction = 'none'; canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' }); renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1)); renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.add(new THREE.HemisphereLight(0xf7ead8, 0x34423f, 2.2)); const key = new THREE.DirectionalLight(0xffe0b5, 3.4); key.position.set(-8, 16, 12); key.castShadow = true; scene.add(key); const fill = new THREE.DirectionalLight(0x8bb7c5, 1.3); fill.position.set(12, 10, -12); scene.add(fill);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(40, 28), new THREE.MeshStandardMaterial({ color: 0xe5ded2, roughness: .92 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -mm(4); ground.receiveShadow = true; scene.add(ground);
  buildAssembly(); resizeObserver = new ResizeObserver(resize); resizeObserver.observe(canvas.parentElement); resize(); render();
}
export function setSceneView(view) { currentView = view; applyExploded(); applyViewVisibility(); cameraPreset(view); updateSelection(); render(); }
export function setLayerVisibility(layer, visible) { currentLayers[layer] = visible; applyLayers(); render(); }
export function setSelectedPart(part) { selectedPart = part; updateSelection(); render(); }
export function zoomScene3D(direction) { if (!camera) return; camera.position.multiplyScalar(direction > 0 ? .86 : 1.16); camera.position.clampLength(6, 32); render(); }
export function resetScene3D() { if (!camera || !controls) return; cameraPreset(currentView); render(); }
