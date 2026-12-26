import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js';

let canvas;
let renderer;
let scene;
let camera;
let controls;
let world;
let sun;
let sunLight;
let activeMode = '';
let currentElapsedHours = 0;
let siteModelUrl = null;
let siteModelGroup = null;
let siteModelError = null;
let siteModelLoading = false;
const gltfLoader = new GLTFLoader();
const plyLoader = new PLYLoader();
let currentSettings;
let currentResult;
let resizeObserver;
let isInteracting = false;
let sceneDirty = false;
let renderScheduled = false;
let renderTick = null;
let lastFitSpan = 0;
let lastFitDistance = 16;
let lastFitBounds;
let settleFrames = 0;
let sceneLoopActive = false;
const assetTemplates = {};
const clock = new THREE.Clock();

const COLORS = {
  graphite: 0x101923,
  steel: 0x6d7d8a,
  steelDark: 0x293642,
  mirror: 0xb9c8c5,
  mirrorBright: 0xeaf2e6,
  pv: 0x17496d,
  pvAlt: 0x285a7d,
  cyan: 0x63d6df,
  amber: 0xf6b73c,
  green: 0x71d39d,
  ground: 0x5c7657,
  groundDark: 0x486248,
  sand: 0xb99a69,
  sandDark: 0x9b7c50,
  sandLight: 0xd2b982,
  water: 0x0d4050
};

const mat = (color, roughness = .45, metalness = .15, emissive = 0, emissiveIntensity = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity });
  const materials = {
  frame: mat(COLORS.steelDark, .28, .78), steel: mat(COLORS.steel, .32, .82), mirror: mat(COLORS.mirror, .18, .35), mirrorBright: mat(COLORS.mirrorBright, .22, .32), crop: mat(0x6d9c55, .9, 0),
  cell: mat(COLORS.pv, .2, .36), cellAlt: mat(COLORS.pvAlt, .22, .4), cyan: mat(COLORS.cyan, .28, .35, COLORS.cyan, .12), ground: mat(COLORS.ground, .96, 0), groundDark: mat(COLORS.groundDark, .98, 0), water: mat(COLORS.water, .18, .1),
  amber: mat(COLORS.amber, .25, .2, COLORS.amber, .8), black: mat(0x070b10, .62, .15), pipe: mat(0x5e6e74, .25, .75), hot: mat(0xff7548, .3, .25, 0xff321e, .55), sand: mat(COLORS.sand, .98, 0), sandDark: mat(COLORS.sandDark, 1, 0), sandLight: mat(COLORS.sandLight, .96, 0), path: mat(0x7d6b50, .98, 0)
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

function createGround(surface, width = 32, depth = 24, desert = false) {
  const group = new THREE.Group(); group.name = 'site surface';
  const terrainMaterial = desert ? materials.sand : surface === 'water' ? materials.water : materials.ground;
  const horizon = new THREE.Mesh(new THREE.PlaneGeometry(width * 8, depth * 8), terrainMaterial);
  horizon.name = 'extended landscape floor'; horizon.rotation.x = -Math.PI / 2; horizon.position.y = -.58; horizon.receiveShadow = false; horizon.castShadow = false; group.add(horizon);
  if (surface === 'water') {
    const water = box(width, .18, depth, materials.water, 'water surface'); water.position.y = -.35; group.add(water);
    for (let i = -Math.floor(depth / 2); i <= depth / 2; i += 2) { const ripple = box(width * .9, .012, .012, mat(0x63d6df, .3, .1, 0x153b4a, .2), 'water ripple'); ripple.position.set(0, -.25, i); group.add(ripple); }
  } else {
    const ground = box(width, .28, depth, desert ? materials.sand : materials.ground, `${surface} ground`); ground.position.y = -.42; group.add(ground);
    if (desert) addDesertVariation(group, width, depth);
    else if (surface === 'hilly') { for (let i = -Math.floor(depth / 2); i <= depth / 2; i += 2) { const ridge = box(width * .94, .18, .8, materials.groundDark, 'terrain contour'); ridge.position.set(0, -.16 + Math.abs(i) * .008, i); ridge.rotation.x = .08 * Math.sin(i); group.add(ridge); } }
  }
  addAtmosphere(group, surface, width, depth, desert);
  return group;
}

function addDesertVariation(group, width, depth) {
  const patchGeometry = new THREE.CircleGeometry(1, 8);
  const patches = new THREE.InstancedMesh(patchGeometry, materials.sandDark, 18);
  const dunes = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, .08, .8), materials.sandLight, 10);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 18; i += 1) { dummy.position.set((((i * 37) % 100) / 100 - .5) * width * .9, -.26, (((i * 53) % 100) / 100 - .5) * depth * .9); dummy.rotation.x = -Math.PI / 2; dummy.scale.setScalar(.7 + (i % 4) * .22); dummy.updateMatrix(); patches.setMatrixAt(i, dummy.matrix); }
  for (let i = 0; i < 10; i += 1) { dummy.position.set((((i * 47) % 100) / 100 - .5) * width * .84, -.18, (((i * 61) % 100) / 100 - .5) * depth * .84); dummy.rotation.y = i * .53; dummy.scale.set(.7 + (i % 3) * .2, 1, .7 + (i % 2) * .3); dummy.updateMatrix(); dunes.setMatrixAt(i, dummy.matrix); }
  patches.instanceMatrix.needsUpdate = true; dunes.instanceMatrix.needsUpdate = true; group.add(patches, dunes);
}

function addAtmosphere(group, surface, width, depth, desert = false) {
  if (surface === 'water' || desert) return;
  const grass = new THREE.InstancedMesh(new THREE.ConeGeometry(.08, .48, 4), mat(0x547b57, .92, 0), 120);
  const flower = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 6, 4), mat(0xd99175, .8, 0, 0xd99175, .05), 18);
  const stone = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(.16, 0), mat(0x7c8278, .95, 0), 26);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 120; i += 1) { const x = (((i * 17) % 100) / 100 - .5) * width * .92; const z = (((i * 29) % 100) / 100 - .5) * depth * .92; dummy.position.set(x, -.16, z); dummy.rotation.y = i * .71; dummy.scale.setScalar(.65 + (i % 5) * .08); dummy.updateMatrix(); grass.setMatrixAt(i, dummy.matrix); }
  for (let i = 0; i < 18; i += 1) { const x = (((i * 31) % 100) / 100 - .5) * width * .9; const z = (((i * 43) % 100) / 100 - .5) * depth * .9; dummy.position.set(x, .08, z); dummy.scale.setScalar(.8 + (i % 3) * .12); dummy.updateMatrix(); flower.setMatrixAt(i, dummy.matrix); }
  for (let i = 0; i < 26; i += 1) { const x = (((i * 23) % 100) / 100 - .5) * width * .9; const z = (((i * 37) % 100) / 100 - .5) * depth * .9; dummy.position.set(x, -.22, z); dummy.scale.setScalar(.6 + (i % 4) * .15); dummy.updateMatrix(); stone.setMatrixAt(i, dummy.matrix); }
  [grass, flower, stone].forEach((meshInstance) => { meshInstance.castShadow = false; meshInstance.receiveShadow = false; group.add(meshInstance); });
}

export function pvLayout(settings) {
  const count = Math.max(1, Number(settings.panelCount) || 250);
  const visual = Math.max(.9, Math.min(2.4, count > 100 ? 2.2 : 4.4));
  const density = Math.max(.9, Math.min(1.35, 1.35 - Number(settings.panelCoverage || 40) * .0045));
  const cols = Math.ceil(Math.sqrt(count * 1.45)); const rows = Math.ceil(count / cols);
  const tracking = settings.trackingMode && settings.trackingMode !== 'fixed';
  const spacingX = Math.max(visual * 1.16 * density, visual * (tracking ? 1.32 : 1.14));
  const spacingZ = Math.max(visual * .78 * density, visual * (tracking ? 1.1 : .66));
  const pathGap = Math.max(.7, visual * .38);
  const rowZ = Array.from({ length: rows }, (_, row) => row * spacingZ + Math.floor(row / 8) * pathGap);
  const tilt = THREE.MathUtils.degToRad(Number.isFinite(Number(settings.tilt)) ? Number(settings.tilt) : 23);
  const panelX = visual * 1.08; const panelZ = Math.abs(Math.cos(tilt) * visual * .62) + Math.abs(Math.sin(tilt) * .095);
  const arrayWidth = (cols - 1) * spacingX + panelX;
  const arrayDepth = (rowZ[rows - 1] || 0) + panelZ;
  const requestedArea = Math.max(100, Number(settings.fieldArea) || 2500);
  const areaWidth = Math.sqrt(requestedArea) * 1.42; const areaDepth = Math.sqrt(requestedArea) * 1.06;
  const margin = Math.max(3.5, visual * 1.45);
  const width = Math.max(arrayWidth + margin * 2, areaWidth);
  const depth = Math.max(arrayDepth + margin * 2, areaDepth);
  return { count, visual, density, cols, rows, spacingX, spacingZ, pathGap, rowZ, panelX, panelZ, arrayWidth, arrayDepth, width, depth, margin };
}

function addAccessPaths(group, layout, surface) {
  const roadMaterial = surface === 'water' ? mat(0x17627a, .7, .15) : materials.path;
  const perimeter = box(layout.width - .7, .035, .34, roadMaterial, 'perimeter access path'); perimeter.position.set(0, -.22, layout.depth / 2 - .6); group.add(perimeter);
  for (let row = 8; row < layout.rows; row += 8) { const z = (layout.rowZ[row - 1] + layout.rowZ[row]) / 2 - layout.arrayDepth / 2; const path = box(layout.arrayWidth + 1.2, .032, layout.pathGap * .78, roadMaterial, 'inter-row access path'); path.position.set(0, -.21, z); group.add(path); }
}

function createSiteTerrain(settings, layout) {
  const model = settings.siteModel;
  const values = model?.terrain?.heightsM;
  if (!Array.isArray(values) || values.length !== 64) return null;
  const bounds = model.terrain.bounds || {};
  const mappedWidth = Number(bounds.widthM);
  const mappedDepth = Number(bounds.depthM);
  const width = Number.isFinite(mappedWidth) && mappedWidth > 1 ? Math.min(layout.width - 2, mappedWidth) : layout.width * .86;
  const depth = Number.isFinite(mappedDepth) && mappedDepth > 1 ? Math.min(layout.depth - 2, mappedDepth) : layout.depth * .86;
  const numeric = values.map((value) => Number(value) || 0);
  const min = Math.min(...numeric);
  const max = Math.max(...numeric);
  const heightScale = Math.min(2.6, Math.max(.35, (max - min) * 1.8));
  const vertices = [];
  const colors = [];
  const indices = [];
  const terrainColor = new THREE.Color(0x8baa72);
  const terrainHighlight = new THREE.Color(0xc6cf8c);
  for (let row = 0; row < 8; row += 1) {
    for (let col = 0; col < 8; col += 1) {
      const value = numeric[row * 8 + col];
      const normalized = max > min ? (value - min) / (max - min) : .2;
      vertices.push((col / 7 - .5) * width, -.18 + normalized * heightScale, (row / 7 - .5) * depth);
      const color = terrainColor.clone().lerp(terrainHighlight, normalized * .55);
      colors.push(color.r, color.g, color.b);
    }
  }
  for (let row = 0; row < 7; row += 1) for (let col = 0; col < 7; col += 1) {
    const a = row * 8 + col; const b = a + 1; const c = a + 8; const d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const terrain = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .94, metalness: 0 }));
  terrain.name = 'WebODM reconstructed terrain surface'; terrain.receiveShadow = true;
  const siteLayer = new THREE.Group(); siteLayer.name = 'WebODM mapped site'; siteLayer.add(terrain);
  const outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(width, .02, depth)), new THREE.LineBasicMaterial({ color: 0xe6c879, transparent: true, opacity: .7 }));
  outline.position.y = -.16; outline.name = 'WebODM survey boundary'; siteLayer.add(outline);
  return siteLayer;
}

function createPVField(settings, result) {
  const field = new THREE.Group(); field.name = 'detailed PV field';
  const surface = result.deployment.surface || settings.surface || 'flat';
  const layout = pvLayout(settings);
  const siteUrl = settings?.siteModel?.webodm?.modelUrl || null;
  const useSiteModel = Boolean(siteUrl && siteUrl === siteModelUrl);
  let siteModelWrapper = null;
  if (useSiteModel && siteModelGroup) {
    const model = siteModelGroup.clone(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = Math.min(layout.width / Math.max(size.x, 1), layout.depth / Math.max(size.z, 1)) * 0.9;
    const center = box.getCenter(new THREE.Vector3());
    const wrapper = new THREE.Group();
    wrapper.name = 'WebODM reconstructed model';
    wrapper.add(model);
    wrapper.scale.setScalar(scale);
    wrapper.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    siteModelWrapper = wrapper;
    field.add(wrapper);
  } else if (useSiteModel && siteModelError) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(layout.width, layout.depth), new THREE.MeshBasicMaterial({ color: 0x333333, transparent: true, opacity: .6 }));
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = -.1;
    plane.name = 'WebODM model unavailable';
    field.add(plane);
  } else if (useSiteModel) {
    // loading: keep a neutral grid placeholder instead of the stock model.
    const grid = new THREE.GridHelper(Math.max(layout.width, layout.depth), 20, 0x444444, 0x222222);
    grid.position.y = -.1;
    field.add(grid);
  } else {
    field.add(createGround(surface, layout.width, layout.depth));
    const siteTerrain = createSiteTerrain(settings, layout);
    if (siteTerrain) field.add(siteTerrain);
  }
  field.userData.siteModelWrapper = siteModelWrapper;
  addAccessPaths(field, layout, surface);
  const kind = settings.technology === 'tandem' || settings.technology === 'longi' ? 'tandem' : settings.technology;
  const { count, visual, cols, rows, spacingX, spacingZ, rowZ } = layout;
  const panelGeometry = new THREE.BoxGeometry(visual, .075, visual * .54);
  const frameGeometry = new THREE.BoxGeometry(visual * 1.08, .095, visual * .62);
  const panelMaterial = kind === 'tandem' ? materials.cellAlt : materials.cell;
  const panels = new THREE.InstancedMesh(panelGeometry, panelMaterial, count);
  const frames = new THREE.InstancedMesh(frameGeometry, materials.frame, count);
  const dummy = new THREE.Object3D(); const tilt = THREE.MathUtils.degToRad(Number.isFinite(Number(settings.tilt)) ? Number(settings.tilt) : 23);
  const trackers = []; const offsetX = (cols - 1) * spacingX / 2; const offsetZ = ((rowZ[rows - 1] || 0) - rowZ[0]) / 2;
  for (let i = 0; i < count; i += 1) {
    const x = (i % cols) * spacingX - offsetX; const z = rowZ[Math.floor(i / cols)] - offsetZ;
    let surfaceY = 0;
    if (siteModelWrapper) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 100, z), new THREE.Vector3(0, -1, 0));
      const hits = ray.intersectObject(siteModelWrapper, true);
      if (hits.length) surfaceY = hits[0].point.y;
    }
    const y = (settings.deployment === 'agri' ? 1.35 : .45) + surfaceY;
    dummy.position.set(x, y, z); dummy.rotation.x = -tilt; dummy.updateMatrix(); frames.setMatrixAt(i, dummy.matrix);
    dummy.translateY(.06); dummy.updateMatrix(); panels.setMatrixAt(i, dummy.matrix); trackers.push({ x, y, z, tilt });
  }
  panels.instanceMatrix.needsUpdate = true; frames.instanceMatrix.needsUpdate = true; panels.castShadow = false; panels.receiveShadow = false; frames.castShadow = false; frames.receiveShadow = false;
  field.add(panels, frames); field.userData.trackers = { panels, frames, items: trackers, mode: settings.trackingMode || 'fixed', count }; field.userData.mapBounds = layout;
  if (settings.deployment === 'floating') { const raft = box(Math.max(18, cols * spacingX), .22, Math.max(12, rows * spacingZ), mat(0x167387, .25, .3), 'HDPE float pontoon'); raft.position.y = -.3; field.add(raft); }
  if (settings.deployment === 'agri') {
    const roofWidth = Math.max(18, cols * spacingX); const roofDepth = Math.max(12, rows * spacingZ);
    const canopy = box(roofWidth, .06, roofDepth, materials.steel, 'agrivoltaic elevated canopy'); canopy.position.y = .15; field.add(canopy);
    const roofOffsetZ = ((rowZ[rows - 1] || 0) - rowZ[0]) / 2;
    for (let row = 0; row < rows; row += 2) { const rail = box(roofWidth + .4, .08, .1, materials.steelDark, 'elevated roof rail'); rail.position.set(0, 1.16, rowZ[row] - roofOffsetZ); field.add(rail); }
    for (const x of [-roofWidth / 2 + .6, roofWidth / 2 - .6]) for (let row = 0; row < rows; row += 2) { const post = cylinder(.045, 1.18, materials.steelDark, 8, 'agrivoltaic roof support'); post.position.set(x, .58, rowZ[row] - roofOffsetZ); field.add(post); }
    const cropRows = Math.max(4, Math.min(16, Math.floor(rows / 2))); const cropsPerRow = Math.max(8, Math.min(80, Math.ceil(cols * .9))); const cropCount = cropRows * cropsPerRow;
    const crops = new THREE.InstancedMesh(new THREE.ConeGeometry(.12, .8, 5), materials.crop, cropCount); const cropDummy = new THREE.Object3D(); const baseMatrices = [];
    for (let row = 0; row < cropRows; row += 1) for (let col = 0; col < cropsPerRow; col += 1) { const x = -roofWidth * .42 + (col / Math.max(1, cropsPerRow - 1)) * roofWidth * .84; const z = -roofDepth * .42 + (row / Math.max(1, cropRows - 1)) * roofDepth * .84; cropDummy.position.set(x, -.02, z); cropDummy.rotation.y = (row + col) * .47; cropDummy.scale.setScalar(.65 + ((row * 3 + col) % 4) * .09); cropDummy.updateMatrix(); crops.setMatrixAt(row * cropsPerRow + col, cropDummy.matrix); baseMatrices.push(cropDummy.matrix.clone()); }
    crops.instanceMatrix.needsUpdate = true; crops.castShadow = false; crops.receiveShadow = false; crops.name = 'seasonal crop rows'; field.add(crops); field.userData.cropCycle = { crops, baseMatrices, baseCount: cropCount, lastPhase: -1, stage: 'seedling' };
  }
  return field;
}

function updateCropCycle(elapsedHours) {
  const cycle = world?.children.find((child) => child.userData?.cropCycle)?.userData.cropCycle;
  if (!cycle) return;
  const phase = (Math.max(0, elapsedHours) % (24 * 90)) / (24 * 90);
  if (Math.abs(phase - cycle.lastPhase) < .006) return;
  let growth; let stage;
  if (phase < .12) { growth = .2 + phase / .12 * .65; stage = 'seedling'; }
  else if (phase < .62) { growth = .85 + (phase - .12) / .5 * .15; stage = 'growing'; }
  else if (phase < .78) { growth = 1; stage = 'ready to harvest'; }
  else if (phase < .88) { growth = 1 - (phase - .78) / .1 * .86; stage = 'harvesting'; }
  else { growth = .14; stage = 'regrowing'; }
  const dummy = new THREE.Object3D();
  for (let i = 0; i < cycle.baseCount; i += 1) { cycle.baseMatrices[i].decompose(dummy.position, dummy.quaternion, dummy.scale); dummy.scale.y *= growth; dummy.updateMatrix(); cycle.crops.setMatrixAt(i, dummy.matrix); }
  cycle.crops.instanceMatrix.needsUpdate = true; cycle.lastPhase = phase; cycle.stage = stage;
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

function cspLayout(mirrorCount, arrangement = 'tower') {
  // Keep reflector spacing and the full outer ring inside a clear site margin.
  const radius = Math.max(6, Math.sqrt(Math.max(1, mirrorCount)) * 1.05);
  if (arrangement === 'tower') return { radius, width: Math.max(32, (radius + 7.6) * 2), depth: Math.max(24, (radius + 7.6) * 2) };
  const cols = Math.ceil(Math.sqrt(mirrorCount * 1.4));
  const rows = Math.ceil(mirrorCount / cols);
  const spacingX = arrangement === 'dish' ? 7.4 : arrangement === 'trough' ? 3.2 : 1.6;
  const spacingZ = arrangement === 'dish' ? 7.4 : arrangement === 'trough' ? 3.8 : .9;
  return { radius, cols, rows, spacingX, spacingZ, width: Math.max(32, cols * spacingX + 8), depth: Math.max(24, rows * spacingZ + 8) };
}

function cspMirrorPosition(index, count, radius) {
  const fraction = (index + .5) / Math.max(1, count);
  const ringRadius = 2.6 + Math.sqrt(fraction) * radius;
  const angle = index * 2.399963;
  return { x: Math.cos(angle) * ringRadius, z: Math.sin(angle) * ringRadius, rotation: -angle + Math.PI / 2 };
}

function addCSPMirrorField(field, count, radius, template) {
  const sampleCount = Math.min(8, count);
  for (let i = 0; i < sampleCount; i += 1) {
    const position = cspMirrorPosition(i, count, radius); const mirror = template.clone(true);
    mirror.position.set(position.x, 0, position.z); mirror.rotation.y = position.rotation; mirror.rotation.x = -.15; field.add(mirror);
  }
  const remaining = count - sampleCount;
  if (remaining <= 0) return;
  const mirrors = new THREE.InstancedMesh(new THREE.BoxGeometry(1.8, .045, 1.25), materials.mirrorBright, remaining);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < remaining; i += 1) { const position = cspMirrorPosition(i + sampleCount, count, radius); dummy.position.set(position.x, 1.02, position.z); dummy.rotation.set(-.15, position.rotation, 0); dummy.updateMatrix(); mirrors.setMatrixAt(i, dummy.matrix); }
  mirrors.instanceMatrix.needsUpdate = true; mirrors.castShadow = false; mirrors.receiveShadow = false; mirrors.name = 'CSP mirror count instances'; field.add(mirrors);
}

function addCSPGridPart(field, count, layout, geometry, material, name, pose = {}) {
  const instances = new THREE.InstancedMesh(geometry, material, count);
  instances.name = name;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i += 1) {
    dummy.position.set((i % layout.cols - (layout.cols - 1) / 2) * layout.spacingX, pose.y || 0, (Math.floor(i / layout.cols) - (layout.rows - 1) / 2) * layout.spacingZ + (pose.z || 0));
    dummy.rotation.set(pose.rx || 0, 0, pose.rz || 0);
    dummy.scale.set(1, pose.sy || 1, 1);
    dummy.updateMatrix(); instances.setMatrixAt(i, dummy.matrix);
  }
  instances.instanceMatrix.needsUpdate = true;
  instances.castShadow = false; instances.receiveShadow = false;
  field.add(instances);
}

function createCSPField(settings) {
  const desert = settings.location === 'dubai';
  const terrain = desert ? 'desert' : (settings.surface || 'flat');
  const mirrorCount = Math.max(1, Math.round(Number(settings.panelCount) || 250));
  const arrangement = settings.cspArrangement || 'tower';
  const layout = cspLayout(mirrorCount, arrangement);
  const field = new THREE.Group(); field.name = 'detailed CSP thermal field';
  const siteUrl = settings?.siteModel?.webodm?.modelUrl || null;
  const useSiteModel = Boolean(siteUrl && siteUrl === siteModelUrl);
  if (useSiteModel && siteModelGroup) {
    const model = siteModelGroup.clone(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const scale = Math.min(layout.width / Math.max(size.x, 1), layout.depth / Math.max(size.z, 1)) * 0.9;
    const center = box.getCenter(new THREE.Vector3());
    const wrapper = new THREE.Group();
    wrapper.name = 'WebODM reconstructed model';
    wrapper.add(model);
    wrapper.scale.setScalar(scale);
    wrapper.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    field.add(wrapper);
  } else {
    field.add(createGround(terrain, layout.width, layout.depth, desert));
  }
  field.userData.mapBounds = { width: layout.width, depth: layout.depth, margin: 4 }; field.userData.mirrorCount = mirrorCount;
  if (arrangement === 'tower') {
    const tower = new THREE.Group(); tower.name = 'central receiver tower';
    for (const x of [-.75, .75]) for (const z of [-.75, .75]) { tower.add(addBeam(tower, new THREE.Vector3(x, 0, z), new THREE.Vector3(x * .5, 7, z * .5), .09)); }
    for (let y = 1; y < 7; y += 1) { const ring = box(1.2 - y * .08, .07, 1.2 - y * .08, materials.steelDark, 'tower maintenance deck'); ring.position.y = y; tower.add(ring); }
    const receiver = cylinder(.48, 1.3, materials.hot, 24, 'molten salt receiver'); receiver.position.y = 7.35; receiver.rotation.z = Math.PI / 2; tower.add(receiver);
    const pipe = cylinder(.07, 7, materials.pipe, 14, 'thermal transfer pipe'); pipe.position.set(.7, 3.2, 0); tower.add(pipe);
    const importedTower = cloneAsset('tower', 8, 'detailed imported CSP tower');
    field.add(importedTower || tower);
    const heliostat = cloneAsset('heliostat', 2.2, 'detailed imported heliostat') || makeHeliostat();
    addCSPMirrorField(field, mirrorCount, layout.radius, heliostat);
  } else if (arrangement === 'trough') {
    for (let s = -2; s <= 2; s += 1) addCSPGridPart(field, mirrorCount, layout, new THREE.BoxGeometry(1.4, .035, .52), materials.mirror, `curved trough segment ${s}`, { y: .75 + s * s * .045, z: s * .52, rx: s * .12 });
    addCSPGridPart(field, mirrorCount, layout, new THREE.CylinderGeometry(.065, .065, 1.6, 12), materials.hot, 'trough receiver tube', { y: 1.1, rz: Math.PI / 2 });
    addCSPGridPart(field, mirrorCount, layout, new THREE.CylinderGeometry(.045, .045, .95, 8), materials.steel, 'trough support', { y: .2 });
  } else if (arrangement === 'fresnel') {
    addCSPGridPart(field, mirrorCount, layout, new THREE.BoxGeometry(1.35, .035, .42), materials.mirror, 'linear Fresnel mirror strip', { y: .35, rx: .08 });
    addCSPGridPart(field, mirrorCount, layout, new THREE.CylinderGeometry(.06, .06, layout.cols * layout.spacingX - .25, 12), materials.hot, 'elevated Fresnel receiver', { y: 1.5, rz: Math.PI / 2 });
    // A receiver spans each row; collapse duplicate per-reflector receiver copies.
    const receivers = field.children[field.children.length - 1];
    receivers.count = layout.rows;
    const dummy = new THREE.Object3D();
    for (let row = 0; row < layout.rows; row += 1) { dummy.position.set(0, 1.5, (row - (layout.rows - 1) / 2) * layout.spacingZ); dummy.rotation.z = Math.PI / 2; dummy.updateMatrix(); receivers.setMatrixAt(row, dummy.matrix); }
    receivers.instanceMatrix.needsUpdate = true;
  } else {
    const dishMaterial = materials.mirror.clone(); dishMaterial.side = THREE.DoubleSide;
    addCSPGridPart(field, mirrorCount, layout, new THREE.SphereGeometry(3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), dishMaterial, 'faceted dish mirror', { y: 1.9, rx: Math.PI, sy: .55 });
    addCSPGridPart(field, mirrorCount, layout, new THREE.CylinderGeometry(.16, .16, 1.7, 12), materials.steel, 'dish tracking mast', { y: .6 });
    addCSPGridPart(field, mirrorCount, layout, new THREE.CylinderGeometry(.38, .38, .7, 16), materials.hot, 'Stirling receiver engine', { y: 2.3, rx: Math.PI / 2 });
  }
  return field;
}

function fitScene(reset = false, preserveZoom = false) {
  if (!lastFitBounds || !camera || !controls) return;
  const oldDistance = camera.position.distanceTo(controls.target);
  const zoomRatio = preserveZoom ? oldDistance / lastFitDistance : 1;
  const backward = reset ? new THREE.Vector3(.82, 1.05, .92).normalize() : camera.position.clone().sub(controls.target).normalize();
  const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), backward).normalize();
  const up = new THREE.Vector3().crossVectors(backward, right).normalize();
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const usableY = canvas.clientWidth <= 760 ? .56 : .66;
  let distance = 13;
  for (const x of [-lastFitBounds.width / 2, lastFitBounds.width / 2]) {
    for (const z of [-lastFitBounds.depth / 2, lastFitBounds.depth / 2]) {
      for (const y of [-.6, lastFitBounds.height || 3]) {
        const corner = new THREE.Vector3(x, y - .8, z);
        const towardCamera = corner.dot(backward);
        distance = Math.max(distance, towardCamera + Math.abs(corner.dot(right)) / (tanV * camera.aspect * .86), towardCamera + Math.abs(corner.dot(up)) / (tanV * usableY));
      }
    }
  }
  lastFitDistance = distance * 1.04;
  controls.minDistance = 7;
  controls.maxDistance = Math.max(96, lastFitDistance * 5);
  if (reset) controls.target.set(0, .8, 0);
  camera.position.copy(controls.target).addScaledVector(backward, THREE.MathUtils.clamp(lastFitDistance * zoomRatio, controls.minDistance, controls.maxDistance));
  const span = Math.max(lastFitBounds.width, lastFitBounds.depth);
  scene.fog.near = Math.max(28, lastFitDistance * .75);
  scene.fog.far = Math.max(240, lastFitDistance * 6, span * 8);
  camera.far = Math.max(500, controls.maxDistance * 2.5);
  camera.updateProjectionMatrix(); controls.update();
}

function buildWorld(settings, result) {
  const field = result.deploymentId === 'csp' ? createCSPField(settings) : createPVField(settings, result);
  replaceWorld(field);
  const bounds = field.userData.mapBounds || { width: 32, depth: 24 };
  const span = Math.max(bounds.width, bounds.depth);
  const height = result.deploymentId === 'csp' ? 9 : 3;
  const needsFit = !lastFitBounds || Math.abs(span - lastFitSpan) / lastFitSpan > .12 || lastFitBounds.height !== height;
  lastFitBounds = { ...bounds, height };
  if (needsFit) fitScene(true);
  lastFitSpan = span;
  activeMode = result.deploymentId === 'csp' ? `csp-${settings.cspArrangement || 'tower'}-${settings.location}-${settings.surface}-${settings.panelCount}` : `${settings.deployment}-${settings.technology}-${settings.panelCount}-${settings.panelCoverage}-${settings.fieldArea}-${settings.surface}-${settings.trackingMode || 'fixed'}-${settings.tilt}`;
}

function updatePanelTracking(hours) {
  const trackers = world?.children?.[0]?.userData?.trackers;
  if (!trackers || trackers.mode === 'fixed') return;
  const t = THREE.MathUtils.clamp(((hours % 24) - 6) / 12, 0, 1);
  const azimuth = (t - .5) * .95;
  const elevation = Math.sin(Math.PI * t) * .55;
  const dummy = new THREE.Object3D();
  trackers.items.forEach((item, index) => {
    dummy.position.set(item.x, item.y, item.z);
    dummy.rotation.set(trackers.mode === 'dual' ? -elevation : -item.tilt, trackers.mode === 'single' || trackers.mode === 'dual' ? azimuth : 0, 0);
    dummy.updateMatrix(); trackers.frames.setMatrixAt(index, dummy.matrix);
    dummy.translateY(.06); dummy.updateMatrix(); trackers.panels.setMatrixAt(index, dummy.matrix);
  });
  trackers.panels.instanceMatrix.needsUpdate = true; trackers.frames.instanceMatrix.needsUpdate = true;
}

function animateSun(hours) {
  const hour = hours === 0 ? 10 : hours % 24;
  const t = THREE.MathUtils.clamp((hour - 6) / 12, 0, 1);
  const radius = 13;
  sun.position.set(-8 + 16 * t, 7 + Math.sin(Math.PI * t) * 7, 5 - Math.cos(Math.PI * t) * 5);
  sunLight.position.copy(sun.position);
  if (currentResult?.deploymentId === 'csp') sunLight.color.setHex(COLORS.amber); else sunLight.color.setHex(0xfff1ce);
  updatePanelTracking(hours);
}

function createSky() {
  // An unbounded background avoids a visible sky-sphere edge at wide zoom.
  scene.background = new THREE.Color(0x9db7c2);
}

export function initScene3D(element) {
  canvas = element;
  scene = new THREE.Scene(); scene.background = new THREE.Color(0x9db7c2); scene.fog = new THREE.Fog(0x9db7c2, 28, 240);
  camera = new THREE.PerspectiveCamera(36, 1, .1, 500); camera.position.set(14, 10, 16);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power' }); renderer.setPixelRatio(Math.min(1, window.devicePixelRatio || 1)); renderer.shadowMap.enabled = false; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  controls = new OrbitControls(camera, canvas); controls.enableDamping = true; controls.dampingFactor = .11; controls.rotateSpeed = .42; controls.panSpeed = .62; controls.zoomSpeed = .72; controls.enablePan = true; controls.screenSpacePanning = true; controls.minDistance = 7; controls.maxDistance = 32; controls.maxPolarAngle = Math.PI * .48; controls.target.set(0, .8, 0);
  controls.touches.ONE = THREE.TOUCH.ROTATE; controls.touches.TWO = THREE.TOUCH.DOLLY_PAN; canvas.draggable = false; canvas.style.touchAction = 'none';
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());
  canvas.addEventListener('dragstart', (event) => event.preventDefault());
  controls.addEventListener('start', () => { isInteracting = true; canvas.classList.add('is-interacting'); if (renderTick && !sceneLoopActive) { sceneLoopActive = true; requestAnimationFrame(renderTick); } });
  controls.addEventListener('end', () => { isInteracting = false; settleFrames = 80; canvas.classList.remove('is-interacting'); if (sceneDirty && currentSettings && currentResult) { sceneDirty = false; buildWorld(currentSettings, currentResult); } });
  controls.addEventListener('change', () => { const readout = document.querySelector('#zoomResetBtn'); if (readout) readout.textContent = `${getSceneZoom()}%`; });
  createSky(); scene.add(new THREE.HemisphereLight(0x9ed1e2, 0x08120f, 1.05)); const fill = new THREE.DirectionalLight(0x6a98b4, .65); fill.position.set(-8, 12, -10); scene.add(fill);
  sun = mesh(new THREE.SphereGeometry(.5, 24, 16), materials.amber, 'animated sun'); scene.add(sun); sunLight = new THREE.DirectionalLight(0xffe0a0, 3.5); sunLight.castShadow = false; scene.add(sunLight);
  world = new THREE.Group(); world.name = 'SolarSim field world'; scene.add(world);
  resizeObserver = new ResizeObserver(() => resize()); resizeObserver.observe(canvas.parentElement); resize();
  // The live fields use instanced engineering geometry. Keep optional GLB files
  // in the package, but do not fetch/decode unused assets or missing catalog paths.
  const tick = () => {
    if (isInteracting || settleFrames > 0) {
      const changed = controls.update(); renderer.render(scene, camera);
      if (!isInteracting) settleFrames = changed ? settleFrames - 1 : 0;
      if (isInteracting || settleFrames > 0) { requestAnimationFrame(tick); return; }
      // Flush the tiny remaining OrbitControls deltas before stopping the loop,
      // otherwise a later zoom button can apply stale pan/rotation movement.
      controls.enableDamping = false; controls.update(); controls.enableDamping = true;
      renderer.render(scene, camera);
    } else if (renderScheduled) { renderer.render(scene, camera); renderScheduled = false; }
    sceneLoopActive = false;
  };
  renderTick = tick; renderScheduled = true; tick();
}

function resize() { if (!renderer || !canvas) return; const rect = canvas.parentElement.getBoundingClientRect(); renderer.setSize(rect.width, rect.height, false); camera.aspect = rect.width / Math.max(rect.height, 1); camera.updateProjectionMatrix(); fitScene(false, true); renderer.render(scene, camera); renderScheduled = false; }
function notifyModelBounds(group) {
  if (!group) return;
  try {
    const box = new THREE.Box3().setFromObject(group);
    const size = box.getSize(new THREE.Vector3());
    const width = Number(size.x);
    const depth = Number(size.z);
    if (Number.isFinite(width) && width > 1 && Number.isFinite(depth) && depth > 1) {
      document.dispatchEvent(new CustomEvent('solarsim:modelbounds', { detail: { width, depth } }));
    }
  } catch (error) {
    // Bounds are optional; ignore failures.
  }
}

function loadSiteModel(url) {
  if (!url || siteModelLoading) return;
  if (url === siteModelUrl && (siteModelGroup || siteModelError)) return;
  siteModelUrl = url;
  siteModelGroup = null;
  siteModelError = null;
  siteModelLoading = true;
  fetch(url, { credentials: 'same-origin' })
    .then(async (response) => {
      if (!response.ok) {
        const err = new Error(response.status === 404 ? 'WebODM made no 3D model for this task. Try more overlapping photos.' : `WebODM model download failed (HTTP ${response.status}).`);
        err.status = response.status;
        throw err;
      }
      const blob = await response.blob();
      const header = response.headers.get('X-Sol-Model-Asset') || '';
      const name = header || url.split('/').pop() || '';
      const isPly = /\.ply$/i.test(name) || blob.type.includes('ply') || blob.type.includes('text/plain');
      const objectUrl = URL.createObjectURL(blob);
      if (isPly) {
        return new Promise((resolve, reject) => {
          plyLoader.load(objectUrl, (geometry) => {
            const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: geometry.hasAttribute('color'), roughness: .85, metalness: 0 }));
            const group = new THREE.Group(); group.add(mesh);
            // WebODM georeferenced PLY is typically Z-up; rotate to Y-up.
            group.rotation.x = -Math.PI / 2;
            URL.revokeObjectURL(objectUrl);
            resolve(group);
          }, undefined, (err) => { URL.revokeObjectURL(objectUrl); reject(err); });
        });
      }
      return new Promise((resolve, reject) => {
        gltfLoader.load(objectUrl, (gltf) => {
          const scene = gltf.scene || gltf.scenes?.[0] || null;
          URL.revokeObjectURL(objectUrl);
          resolve(scene);
        }, undefined, (err) => { URL.revokeObjectURL(objectUrl); reject(err); });
      });
    })
    .then((group) => {
      siteModelGroup = group;
      siteModelLoading = false;
      notifyModelBounds(siteModelGroup);
      rebuildWorld();
    })
    .catch((error) => {
      siteModelError = error?.message || 'WebODM 3D model could not be loaded. Try the scan again.';
      siteModelLoading = false;
      const status = document.querySelector('#webodmImportStatus');
      if (status) { status.textContent = siteModelError; status.dataset.state = 'error'; }
      rebuildWorld();
    });
}

function rebuildWorld() {
  if (!currentSettings || !currentResult) return;
  activeMode = '';
  buildWorld(currentSettings, currentResult);
  animateSun(currentElapsedHours);
  if (!isInteracting) renderer.render(scene, camera);
}

export function updateScene3D(settings, result, elapsedHours) { if (!world || !result) return; currentSettings = settings; currentResult = result; currentElapsedHours = elapsedHours || 0; const siteUrl = settings?.siteModel?.webodm?.modelUrl || null; if (siteUrl && siteUrl !== siteModelUrl) loadSiteModel(siteUrl); const mode = result.deploymentId === 'csp' ? `csp-${settings.cspArrangement || 'tower'}-${settings.location}-${settings.surface}-${settings.panelCount}` : `${settings.deployment}-${settings.technology}-${settings.panelCount}-${settings.panelCoverage}-${settings.fieldArea}-${settings.surface}-${settings.trackingMode || 'fixed'}-${settings.tilt}`; if (mode !== activeMode || !world.children.length) buildWorld(settings, result); animateSun(elapsedHours); if (settings.deployment === 'agri') updateCropCycle(elapsedHours); if (!isInteracting) renderer.render(scene, camera); renderScheduled = false; }
export function zoomScene3D(direction) { if (!camera || !controls) return; const offset = camera.position.clone().sub(controls.target).multiplyScalar(direction > 0 ? .86 : 1.16).clampLength(controls.minDistance, controls.maxDistance); camera.position.copy(controls.target).add(offset); controls.update(); }
export function resetScene3D() { if (!camera || !controls) return; fitScene(true); }
export function getSceneZoom() { if (!camera || !controls) return 100; return Math.round(lastFitDistance / camera.position.distanceTo(controls.target) * 100); }
