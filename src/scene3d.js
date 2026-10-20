import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let canvas;
let renderer;
let scene;
let camera;
let controls;
let world;
let sun;
let sunLight;
let activeMode = '';
let currentSettings;
let currentResult;
let resizeObserver;
let isInteracting = false;
let sceneDirty = false;
const gltfLoader = new GLTFLoader();
const assetTemplates = {};
const clock = new THREE.Clock();

const COLORS = {
  graphite: 0x101923,
  steel: 0x6d7d8a,
  steelDark: 0x293642,
  mirror: 0xb9c8c5,
  mirrorBright: 0xeaf2e6,
  pv: 0x102b48,
  pvAlt: 0x163d5e,
  cyan: 0x63d6df,
  amber: 0xf6b73c,
  green: 0x71d39d,
  ground: 0x0b201c,
  water: 0x0d4050
};

const mat = (color, roughness = .45, metalness = .15, emissive = 0, emissiveIntensity = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity });
const materials = {
  frame: mat(COLORS.steelDark, .28, .78), steel: mat(COLORS.steel, .32, .82), mirror: mat(COLORS.mirror, .12, .88), mirrorBright: mat(COLORS.mirrorBright, .08, .92),
  cell: mat(COLORS.pv, .2, .36), cellAlt: mat(COLORS.pvAlt, .22, .4), cyan: mat(COLORS.cyan, .28, .35, COLORS.cyan, .12), ground: mat(COLORS.ground, .96, 0), water: mat(COLORS.water, .18, .1),
  amber: mat(COLORS.amber, .25, .2, COLORS.amber, .8), black: mat(0x070b10, .62, .15), pipe: mat(0x5e6e74, .25, .75), hot: mat(0xff7548, .3, .25, 0xff321e, .55)
};

function mesh(geometry, material, name = '') { const object = new THREE.Mesh(geometry, material); object.name = name; object.castShadow = true; object.receiveShadow = true; return object; }
function box(w, h, d, material, name) { return mesh(new THREE.BoxGeometry(w, h, d), material, name); }
function cylinder(radius, height, material, segments = 18, name) { return mesh(new THREE.CylinderGeometry(radius, radius, height, segments), material, name); }
function addBeam(parent, a, b, radius = .028, material = materials.steel) { const vector = new THREE.Vector3().subVectors(b, a); const beam = cylinder(radius, vector.length(), material, 10, 'structural beam'); beam.position.copy(a).add(b).multiplyScalar(.5); beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), vector.normalize()); parent.add(beam); return beam; }

function makePVModule(kind = 'solar') {
  const imported = assetTemplates[kind] || assetTemplates.pv;
  if (imported) {
    const group = imported.clone(true);
    group.name = `${kind} imported detailed GLB module`;
    const bounds = new THREE.Box3().setFromObject(group);
    const size = bounds.getSize(new THREE.Vector3());
    const factor = 4.4 / Math.max(size.x, size.z, .001);
    group.scale.multiplyScalar(factor);
    group.position.y -= bounds.min.y * factor;
    group.traverse((node) => { if (node.isMesh) { node.castShadow = false; node.receiveShadow = false; } });
    return group;
  }
  const group = new THREE.Group(); group.name = `${kind} detailed PV module`;
  const width = 4.4, height = 2.35, depth = .12;
  const frameW = .12;
  const topRail = box(width, frameW, depth, materials.frame, 'top aluminum rail'); topRail.position.y = height / 2; group.add(topRail);
  const bottomRail = box(width, frameW, depth, materials.frame, 'bottom aluminum rail'); bottomRail.position.y = -height / 2; group.add(bottomRail);
  const leftRail = box(frameW, height, depth, materials.frame, 'left aluminum rail'); leftRail.position.x = -width / 2; group.add(leftRail);
  const rightRail = box(frameW, height, depth, materials.frame, 'right aluminum rail'); rightRail.position.x = width / 2; group.add(rightRail);
  const glass = box(width - .22, height - .22, .035, kind === 'tandem' ? mat(0x3c315c, .16, .28, 0x24112f, .1) : materials.cell, 'front glass and cell laminate'); glass.position.z = .065; group.add(glass);
  const cols = 10, rows = 5, cellW = (width - .38) / cols, cellH = (height - .38) / rows;
  for (let y = 0; y < rows; y += 1) for (let x = 0; x < cols; x += 1) {
    const cell = box(cellW - .027, cellH - .035, .025, kind === 'tandem' && (x + y) % 3 === 0 ? materials.cellAlt : materials.cell, 'photovoltaic cell');
    cell.position.set(-width / 2 + .19 + cellW * (x + .5), -height / 2 + .19 + cellH * (y + .5), .09); group.add(cell);
  }
  for (let x = 1; x < cols; x += 1) { const bar = box(.022, height - .38, .035, mat(0x9cb8bd, .23, .7), 'silver cell finger'); bar.position.set(-width / 2 + .19 + cellW * x, 0, .115); group.add(bar); }
  for (let y = 1; y < rows; y += 1) { const bar = box(width - .38, .035, .04, mat(0xb2c4c6, .22, .7), 'busbar'); bar.position.set(0, -height / 2 + .19 + cellH * y, .118); group.add(bar); }
  const junction = box(.48, .32, .2, materials.black, 'rear junction box'); junction.position.set(0, 0, -.18); group.add(junction);
  const cable = cylinder(.035, .75, mat(0x191c21, .7, .05), 10, 'junction cable'); cable.rotation.z = Math.PI / 2; cable.position.set(.23, -.2, -.22); group.add(cable);
  return group;
}

function addModuleRow(parent, count, origin, spacing, tilt, kind = 'solar') {
  const template = makePVModule(kind);
  for (let i = 0; i < count; i += 1) {
    const module = template.clone(true);
    module.position.copy(origin).add(new THREE.Vector3(spacing.x * i, spacing.y * i, spacing.z * i));
    module.rotation.x = tilt;
    parent.add(module);
  }
}

function cloneAsset(key, targetSize, name) {
  if (!assetTemplates[key]) return null;
  const group = assetTemplates[key].clone(true); group.name = name || `${key} imported asset`;
  const bounds = new THREE.Box3().setFromObject(group); const size = bounds.getSize(new THREE.Vector3());
  group.scale.multiplyScalar(targetSize / Math.max(size.x, size.y, size.z, .001));
  group.traverse((node) => { node.userData.protectedAsset = true; if (node.isMesh) { node.castShadow = false; node.receiveShadow = false; } });
  return group;
}

function protectedAssetResources() {
  const resources = new Set();
  Object.values(assetTemplates).forEach((template) => template.traverse((node) => { if (node.geometry) resources.add(node.geometry); const mats = Array.isArray(node.material) ? node.material : [node.material]; mats.filter(Boolean).forEach((material) => resources.add(material)); }));
  return resources;
}

function replaceWorld(nextField) {
  const oldGeometries = new Set(); const oldMaterials = new Set(); const nextGeometries = new Set(); const nextMaterials = new Set();
  world.traverse((node) => { if (node.geometry) oldGeometries.add(node.geometry); const mats = Array.isArray(node.material) ? node.material : [node.material]; mats.filter(Boolean).forEach((material) => oldMaterials.add(material)); });
  nextField.traverse((node) => { if (node.geometry) nextGeometries.add(node.geometry); const mats = Array.isArray(node.material) ? node.material : [node.material]; mats.filter(Boolean).forEach((material) => nextMaterials.add(material)); });
  const protectedResources = protectedAssetResources();
  world.clear(); world.add(nextField);
  oldGeometries.forEach((geometry) => { if (!nextGeometries.has(geometry) && !protectedResources.has(geometry)) geometry.dispose(); });
  oldMaterials.forEach((material) => { if (!nextMaterials.has(material) && !protectedResources.has(material) && !Object.values(materials).includes(material)) material.dispose(); });
}

function createGround(surface) {
  const group = new THREE.Group(); group.name = 'site surface';
  if (surface === 'water') {
    const water = box(32, .18, 24, materials.water, 'water surface'); water.position.y = -.35; group.add(water);
    for (let i = -12; i <= 12; i += 2) { const ripple = box(28, .012, .012, mat(0x63d6df, .3, .1, 0x153b4a, .2), 'water ripple'); ripple.position.set(0, -.25, i); group.add(ripple); }
  } else {
    const ground = box(32, .28, 24, materials.ground, `${surface} ground`); ground.position.y = -.42; group.add(ground);
    if (surface === 'hilly') { for (let i = -12; i <= 12; i += 2) { const ridge = box(30, .18, .8, materials.ground, 'terrain contour'); ridge.position.set(0, -.16 + Math.abs(i) * .008, i); ridge.rotation.x = .08 * Math.sin(i); group.add(ridge); } }
  }
  return group;
}

function createPVField(settings, result) {
  const field = new THREE.Group(); field.name = 'detailed PV field';
  const surface = result.deployment.surface || settings.surface || 'flat';
  field.add(createGround(surface));
  const importedKey = settings.deployment === 'floating' ? 'floating' : settings.deployment === 'agri' ? 'agri' : null;
  if (importedKey && assetTemplates[importedKey]) {
    const visualScale = Math.max(.7, Math.min(2, Math.sqrt((Number(settings.panelCount) || 250) / 250)));
    const sections = Math.max(2, Math.min(7, Math.round(3 * visualScale)));
    const footprint = (importedKey === 'floating' ? 7 : 6) * (.86 + Number(settings.panelCoverage || 40) / 100 * .34);
    for (let i = 0; i < sections; i += 1) { const imported = cloneAsset(importedKey, footprint, `${importedKey} detailed section ${i + 1}`); imported.position.set((i - (sections - 1) / 2) * 6.2, importedKey === 'agri' ? .15 : .05, (i % 2 - .5) * 3 * visualScale); imported.rotation.y = i * .12; field.add(imported); }
    return field;
  }
  const kind = settings.technology === 'tandem' || settings.technology === 'longi' ? 'tandem' : settings.technology;
  const scale = Math.max(.65, Math.min(1.35, Math.sqrt((Number(settings.fieldArea) || 2500) / 2500)));
  const tilt = THREE.MathUtils.degToRad(Number(settings.tilt) || 23);
  const visualScale = Math.max(.7, Math.min(1.8, Math.sqrt((Number(settings.panelCount) || 250) / 250)));
  const rows = Math.max(2, Math.min(6, Math.round((settings.deployment === 'agri' ? 3 : settings.deployment === 'floating' ? 2 : 4) * visualScale)));
  const count = Math.max(2, Math.min(8, Math.round((settings.deployment === 'agri' ? 3 : 4) * visualScale)));
  for (let r = 0; r < rows; r += 1) {
    const row = new THREE.Group(); row.position.set(-8 * scale, .58 + (settings.deployment === 'agri' ? 1.15 : .2), (r - rows / 2) * 3.4 * scale);
    addModuleRow(row, count, new THREE.Vector3(0, 0, 0), new THREE.Vector3(4.8 * scale, 0, 0), -tilt, kind);
    if (settings.deployment === 'agri') {
      for (const x of [-7.5 * scale, 0, 7.5 * scale]) { const post = cylinder(.06, 1.4, materials.steel, 10, 'agrivoltaic support'); post.position.set(x, -.65, 0); row.add(post); }
      for (const x of [-7.5 * scale, 0, 7.5 * scale]) row.add(addBeam(row, new THREE.Vector3(x, .05, -.8), new THREE.Vector3(x, 1.35, .7), .035));
    } else {
      const rail = box(17 * scale, .06, .07, materials.steel, 'array torque rail'); rail.position.set(0, -.16, 0); row.add(rail);
    }
    field.add(row);
  }
  if (settings.deployment === 'floating') {
    for (let r = 0; r < rows; r += 1) { const raft = box(17 * scale, .22, .55, mat(0x167387, .25, .3), 'HDPE float pontoon'); raft.position.set(0, -.3, (r - rows / 2) * 3.4 * scale); field.add(raft); }
  }
  return field;
}

function makeHeliostat() {
  const g = new THREE.Group(); g.name = 'CSP heliostat';
  const mirror = box(1.8, .045, 1.25, materials.mirrorBright, 'segmented heliostat mirror'); mirror.position.y = 1.05; mirror.rotation.x = -.25; g.add(mirror);
  for (let i = -2; i <= 2; i += 1) { const seam = box(.018, .06, 1.18, materials.steelDark, 'mirror segment seam'); seam.position.set(i * .35, 1.09, 0); seam.rotation.x = -.25; g.add(seam); }
  const pedestal = cylinder(.16, .95, materials.steelDark, 16, 'two-axis pedestal'); pedestal.position.y = .45; g.add(pedestal);
  const drive = box(.38, .2, .28, materials.black, 'azimuth drive'); drive.position.set(.1, .72, 0); g.add(drive);
  const actuator = cylinder(.035, .58, materials.steel, 10, 'elevation actuator'); actuator.rotation.z = .7; actuator.position.set(.3, .88, 0); g.add(actuator);
  const foundation = cylinder(.3, .08, materials.steelDark, 16, 'foundation'); foundation.position.y = -.04; g.add(foundation);
  return g;
}

function createCSPField(settings) {
  const field = new THREE.Group(); field.name = 'detailed CSP thermal field'; field.add(createGround(settings.surface || 'flat'));
  const arrangement = settings.cspArrangement || 'tower';
  if (arrangement === 'tower') {
    const tower = new THREE.Group(); tower.name = 'central receiver tower';
    for (const x of [-.75, .75]) for (const z of [-.75, .75]) { tower.add(addBeam(tower, new THREE.Vector3(x, 0, z), new THREE.Vector3(x * .5, 7, z * .5), .09)); }
    for (let y = 1; y < 7; y += 1) { const ring = box(1.2 - y * .08, .07, 1.2 - y * .08, materials.steelDark, 'tower maintenance deck'); ring.position.y = y; tower.add(ring); }
    const receiver = cylinder(.48, 1.3, materials.hot, 24, 'molten salt receiver'); receiver.position.y = 7.35; receiver.rotation.z = Math.PI / 2; tower.add(receiver);
    const pipe = cylinder(.07, 7, materials.pipe, 14, 'thermal transfer pipe'); pipe.position.set(.7, 3.2, 0); tower.add(pipe);
    const importedTower = cloneAsset('tower', 8, 'detailed imported CSP tower');
    field.add(importedTower || tower);
    const heliostat = cloneAsset('heliostat', 2.2, 'detailed imported heliostat') || makeHeliostat();
    for (let i = 0; i < 28; i += 1) { const a = (i / 28) * Math.PI * 2; const radius = 4 + (i % 3) * 1.4; const h = heliostat.clone(true); h.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius); h.rotation.y = -a + Math.PI / 2; h.rotation.x = -.15 + Math.sin(a) * .04; field.add(h); }
  } else if (arrangement === 'trough') {
    for (let r = 0; r < 4; r += 1) { const row = new THREE.Group(); row.position.z = (r - 1.5) * 2.5; for (let i = -2; i <= 2; i += 1) { const trough = new THREE.Group(); trough.position.x = i * 3.2; for (let s = -2; s <= 2; s += 1) { const strip = box(1.4, .035, .52, materials.mirror, 'curved trough mirror segment'); strip.position.y = Math.abs(s) * .05; strip.rotation.z = s * .12; trough.add(strip); } const receiver = cylinder(.065, 1.6, materials.hot, 14, 'trough receiver tube'); receiver.rotation.z = Math.PI / 2; receiver.position.y = .42; trough.add(receiver); const support = cylinder(.045, .7, materials.steel, 10, 'trough support'); support.position.y = -.25; trough.add(support); row.add(trough); } field.add(row); }
  } else if (arrangement === 'fresnel') {
    for (let r = -4; r <= 4; r += 1) { const row = new THREE.Group(); row.position.z = r * .8; for (let i = -4; i <= 4; i += 1) { const mirror = box(1.35, .035, .42, materials.mirror, 'linear Fresnel mirror strip'); mirror.position.x = i * 1.6; mirror.rotation.z = (r % 2 ? -.08 : .08) + i * .008; row.add(mirror); } const receiver = cylinder(.06, 14, materials.hot, 14, 'elevated Fresnel receiver'); receiver.rotation.z = Math.PI / 2; receiver.position.y = 1.5; row.add(receiver); field.add(row); }
  } else {
    const dish = new THREE.Group(); dish.name = 'parabolic dish engine';
    const dishGeo = new THREE.SphereGeometry(3, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2); const dishMesh = mesh(dishGeo, materials.mirror, 'faceted dish mirror'); dishMesh.scale.y = .55; dishMesh.rotation.x = Math.PI; dish.add(dishMesh);
    const mast = cylinder(.16, 2.2, materials.steel, 16, 'dish tracking mast'); mast.position.y = 1.1; dish.add(mast); const engine = cylinder(.38, .7, materials.hot, 20, 'Stirling receiver engine'); engine.rotation.x = Math.PI / 2; engine.position.y = 2.7; dish.add(engine); dish.position.y = .1; field.add(dish);
    for (let i = 0; i < 8; i += 1) { const d = dish.clone(true); const a = i / 8 * Math.PI * 2; d.position.set(Math.cos(a) * 5.5, .1, Math.sin(a) * 5.5); d.scale.setScalar(.72); field.add(d); }
  }
  return field;
}

function buildWorld(settings, result) {
  const field = result.deploymentId === 'csp' ? createCSPField(settings) : createPVField(settings, result);
  replaceWorld(field);
  activeMode = result.deploymentId === 'csp' ? `csp-${settings.cspArrangement || 'tower'}` : settings.deployment;
}

function animateSun(hours) {
  const hour = hours === 0 ? 10 : hours % 24;
  const t = THREE.MathUtils.clamp((hour - 6) / 12, 0, 1);
  const radius = 13;
  sun.position.set(-8 + 16 * t, 7 + Math.sin(Math.PI * t) * 7, 5 - Math.cos(Math.PI * t) * 5);
  sunLight.position.copy(sun.position);
  if (currentResult?.deploymentId === 'csp') sunLight.color.setHex(COLORS.amber); else sunLight.color.setHex(0xfff1ce);
  controls.target.y = .8;
}

export function initScene3D(element) {
  canvas = element;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x0e1c2d); scene.fog = new THREE.Fog(0x0e1c2d, 18, 42);
  camera = new THREE.PerspectiveCamera(36, 1, .1, 100); camera.position.set(14, 10, 16);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' }); renderer.setPixelRatio(Math.min(1.25, window.devicePixelRatio || 1)); renderer.shadowMap.enabled = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = .11; controls.rotateSpeed = .42; controls.panSpeed = .62; controls.zoomSpeed = .72; controls.enablePan = true; controls.screenSpacePanning = true; controls.minDistance = 7; controls.maxDistance = 32; controls.maxPolarAngle = Math.PI * .48; controls.target.set(0, .8, 0);
  controls.touches.ONE = THREE.TOUCH.ROTATE; controls.touches.TWO = THREE.TOUCH.DOLLY_PAN; canvas.draggable = false; canvas.style.touchAction = 'none';
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('dragstart', (event) => event.preventDefault());
  controls.addEventListener('start', () => { isInteracting = true; canvas.classList.add('is-interacting'); });
  controls.addEventListener('end', () => { isInteracting = false; canvas.classList.remove('is-interacting'); if (sceneDirty && currentSettings && currentResult) { sceneDirty = false; buildWorld(currentSettings, currentResult); } });
  scene.add(new THREE.HemisphereLight(0x9ed1e2, 0x08120f, 1.35)); const fill = new THREE.DirectionalLight(0x6a98b4, .8); fill.position.set(-8, 12, -10); scene.add(fill);
  sun = mesh(new THREE.SphereGeometry(.5, 24, 16), materials.amber, 'animated sun'); scene.add(sun); sunLight = new THREE.DirectionalLight(0xffe0a0, 3.5); sunLight.castShadow = false; scene.add(sunLight);
  world = new THREE.Group(); world.name = 'SolarSim field world'; scene.add(world);
  resizeObserver = new ResizeObserver(() => resize()); resizeObserver.observe(canvas.parentElement); resize();
  const assetPaths = {
    pv: ['/manus-storage/pv-module_64eb6bcd.glb', '/models/pv-module.glb'],
    tandem: ['/manus-storage/tandem-module_46d5bcef.glb', '/models/tandem-module.glb'],
    heliostat: ['/models/csp-heliostat.glb'], tower: ['/models/csp-tower.glb'], trough: ['/models/csp-trough.glb'],
    fresnel: ['/models/csp-fresnel.glb'], dish: ['/models/csp-dish.glb'], floating: ['/models/floating-pv-raft.glb'], agri: ['/models/agrivoltaic-rack.glb']
  };
  const loadAsset = (key, paths, index = 0) => gltfLoader.load(paths[index], (gltf) => { assetTemplates[key] = gltf.scene; activeMode = ''; if (currentSettings && currentResult) { if (isInteracting) sceneDirty = true; else buildWorld(currentSettings, currentResult); } }, undefined, () => { if (index + 1 < paths.length) loadAsset(key, paths, index + 1); });
  Object.entries(assetPaths).forEach(([key, paths]) => loadAsset(key, paths));
  const tick = () => { controls.update(); renderer.render(scene, camera); requestAnimationFrame(tick); }; tick();
}

function resize() { if (!renderer || !canvas) return; const rect = canvas.parentElement.getBoundingClientRect(); renderer.setSize(rect.width, rect.height, false); camera.aspect = rect.width / Math.max(rect.height, 1); camera.updateProjectionMatrix(); }
export function updateScene3D(settings, result, elapsedHours) { if (!world || !result) return; currentSettings = settings; currentResult = result; const mode = result.deploymentId === 'csp' ? `csp-${settings.cspArrangement || 'tower'}` : settings.deployment; if (mode !== activeMode || !world.children.length) buildWorld(settings, result); animateSun(elapsedHours); }
export function zoomScene3D(direction) { if (!camera) return; camera.position.multiplyScalar(direction > 0 ? .86 : 1.16); camera.position.clampLength(7, 32); }
export function resetScene3D() { if (!camera || !controls) return; camera.position.set(14, 10, 16); controls.target.set(0, .8, 0); controls.update(); }
export function getSceneZoom() { if (!camera) return 100; return Math.round(1600 / camera.position.length()); }
