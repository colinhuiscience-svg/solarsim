import { initScene3D, updateScene3D, zoomScene3D, resetScene3D, getSceneZoom } from './scene3d.js';
import { initSiteImport, getSiteImportSettings, getSiteImportResult, loadSiteImport, clearSiteImport, webodmProfile } from './site-import.js';

const DEFAULT_SETTINGS = {
  location: 'norway', surface: 'flat', technology: 'solar', deployment: 'ground', panelCount: 250,
  panelCoverage: 40, fieldArea: 2500, tilt: 23, trackingMode: 'fixed', cspArrangement: 'tower', siteModel: null
};
let settings = { ...DEFAULT_SETTINGS };
let currentResult = null; let currentElapsedHours = 0; let sceneReady = false; let isGenerating = false;
let siteImportResult = null; let currentSiteModel = null;

const el = (id) => document.getElementById(id);
const formatNumber = (value) => new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(value);

function updateFieldAreaUI() {
  const area = Number(settings.fieldArea) || 2500;
  const width = Math.max(1, Math.round(Math.sqrt(area) * 1.42));
  const depth = Math.max(1, Math.round(Math.sqrt(area) * 1.06));
  const summary = el('fieldAreaSummary');
  if (summary) summary.textContent = `${formatNumber(area)} m² (about ${width} × ${depth} m)`;
}

function setSelectValue(id, value) { const node = el(id); if (node) node.value = value; }
function getSelectValue(id, fallback) { const node = el(id); return node?.value || fallback; }
function setRangeValue(id, value) { const node = el(id); if (node) node.value = String(value); }

function syncSettingsFromUI() {
  settings.location = getSelectValue('location', settings.location);
  settings.surface = getSelectValue('surface', settings.surface);
  settings.technology = getSelectValue('technology', settings.technology);
  settings.deployment = getSelectValue('deployment', settings.deployment);
  settings.panelCount = Number(el('panelCount')?.value) || settings.panelCount;
  settings.panelCoverage = Number(el('panelCoverage')?.value) || settings.panelCoverage;
  settings.fieldArea = Number(el('fieldArea')?.value) || settings.fieldArea;
  settings.tilt = Number(el('tilt')?.value) || settings.tilt;
  settings.trackingMode = getSelectValue('trackingMode', settings.trackingMode);
  settings.cspArrangement = getSelectValue('cspArrangement', settings.cspArrangement);
}

function syncUIFromSettings() {
  setSelectValue('location', settings.location);
  setSelectValue('surface', settings.surface);
  setSelectValue('technology', settings.technology);
  setSelectValue('deployment', settings.deployment);
  setRangeValue('panelCount', settings.panelCount);
  setRangeValue('panelCoverage', settings.panelCoverage);
  setRangeValue('fieldArea', settings.fieldArea);
  setRangeValue('tilt', settings.tilt);
  setSelectValue('trackingMode', settings.trackingMode);
  setSelectValue('cspArrangement', settings.cspArrangement);
  updateFieldAreaUI();
}

function updateControlsVisibility() {
  const tech = settings.technology;
  const csp = tech === 'csp';
  const solar = tech === 'solar' || tech === 'tandem' || tech === 'longi';
  const elSolar = el('solarControls'); const elCsp = el('cspControls');
  if (elSolar) elSolar.style.display = solar ? 'block' : 'none';
  if (elCsp) elCsp.style.display = csp ? 'block' : 'none';
  const panelCountLabel = el('panelCountLabel');
  if (panelCountLabel) panelCountLabel.textContent = csp ? 'Mirror count' : 'Panel count';
}

function generateResult() {
  const solar = settings.technology !== 'csp';
  const panelCount = Math.max(1, Number(settings.panelCount) || 250);
  const totalDcPower = solar ? panelCount * 0.4 : 0;
  const capacity = solar ? panelCount * 0.4 : panelCount * 0.006;
  const area = Number(settings.fieldArea) || 2500;
  const surfaceFactor = settings.surface === 'hilly' ? 1.08 : settings.surface === 'desert' ? 1.02 : 1;
  const trackingFactor = settings.trackingMode === 'dual' ? 1.18 : settings.trackingMode === 'single' ? 1.12 : 1;
  const power = capacity * trackingFactor * surfaceFactor;
  const annualEnergy = power * 1800;
  const co2 = annualEnergy * 0.0004;
  const cost = solar ? panelCount * 420 : panelCount * 1800;
  const water = solar ? 0 : panelCount * 0.0003;
  const result = {
    deploymentId: settings.technology === 'csp' ? 'csp' : 'pv',
    deployment: { surface: settings.surface },
    metrics: { capacity, annualEnergy, co2, cost, water, panelCount, area },
    annual: annualEnergy,
    capacity,
    co2,
    cost,
    water
  };
  return result;
}

function updateMetrics(result) {
  const m = result.metrics || {};
  const capacity = Number(m.capacity) || 0;
  const annualEnergy = Number(m.annualEnergy) || 0;
  const co2 = Number(m.co2) || 0;
  const cost = Number(m.cost) || 0;
  const water = Number(m.water) || 0;
  const panelCount = Number(m.panelCount) || 0;
  const area = Number(m.area) || 0;
  const capNode = el('capacity'); if (capNode) capNode.textContent = capacity.toFixed(1);
  const energyNode = el('annualEnergy'); if (energyNode) energyNode.textContent = formatNumber(annualEnergy);
  const co2Node = el('co2Avoided'); if (co2Node) co2Node.textContent = formatNumber(co2);
  const costNode = el('cost'); if (costNode) costNode.textContent = formatNumber(cost);
  const waterNode = el('water'); if (waterNode) waterNode.textContent = formatNumber(water);
  const panelNode = el('panelCountDisplay'); if (panelNode) panelNode.textContent = formatNumber(panelCount);
  const areaNode = el('areaDisplay'); if (areaNode) areaNode.textContent = formatNumber(area);
}

function updateSiteModelUI(model) {
  currentSiteModel = model || null;
  const status = el('webodmImportStatus');
  const deleteBtn = el('webodmDeleteBtn');
  const clearBtn = el('webodmClearBtn');
  const modelUrl = model?.webodm?.modelUrl || model?.modelUrl || null;
  if (deleteBtn) deleteBtn.disabled = !modelUrl;
  if (clearBtn) clearBtn.disabled = !modelUrl;
  if (status) {
    if (!modelUrl) {
      status.textContent = 'No site model loaded.';
      status.dataset.state = 'idle';
    } else {
      status.textContent = `Site model ready: ${modelUrl.split('/').pop()}`;
      status.dataset.state = 'ready';
    }
  }
}

function applySiteModelBounds(width, depth) {
  if (!Number.isFinite(width) || width <= 1 || !Number.isFinite(depth) || depth <= 1) return;
  const area = Math.max(100, Math.round(width * depth));
  settings.fieldArea = area;
  syncUIFromSettings();
  if (currentResult) {
    currentResult = generateResult();
    updateMetrics(currentResult);
    updateScene3D(settings, currentResult, currentElapsedHours);
  }
}

function attachModelBoundsListener() {
  document.addEventListener('solarsim:modelbounds', (event) => {
    const detail = event?.detail || {};
    applySiteModelBounds(Number(detail.width), Number(detail.depth));
  });
}

function handleGenerate() {
  if (isGenerating) return;
  syncSettingsFromUI();
  isGenerating = true;
  const genBtn = el('generateBtn'); if (genBtn) genBtn.disabled = true;
  try {
    currentResult = generateResult();
    updateMetrics(currentResult);
    if (sceneReady) updateScene3D(settings, currentResult, currentElapsedHours);
  } finally {
    isGenerating = false;
    if (genBtn) genBtn.disabled = false;
  }
}

function initControls() {
  const ids = ['location', 'surface', 'technology', 'deployment', 'panelCount', 'panelCoverage', 'fieldArea', 'tilt', 'trackingMode', 'cspArrangement'];
  ids.forEach((id) => {
    const node = el(id);
    if (!node) return;
    node.addEventListener('change', () => { syncSettingsFromUI(); updateControlsVisibility(); });
    node.addEventListener('input', () => { syncSettingsFromUI(); updateFieldAreaUI(); });
  });
  const genBtn = el('generateBtn'); if (genBtn) genBtn.addEventListener('click', handleGenerate);
  const resetBtn = el('resetSceneBtn'); if (resetBtn) resetBtn.addEventListener('click', () => { resetScene3D(); });
  const zoomInBtn = el('zoomInBtn'); if (zoomInBtn) zoomInBtn.addEventListener('click', () => { zoomScene3D(1); });
  const zoomOutBtn = el('zoomOutBtn'); if (zoomOutBtn) zoomOutBtn.addEventListener('click', () => { zoomScene3D(-1); });
  const zoomResetBtn = el('zoomResetBtn'); if (zoomResetBtn) zoomResetBtn.addEventListener('click', () => { resetScene3D(); });
  const timeSlider = el('timeSlider'); if (timeSlider) timeSlider.addEventListener('input', (e) => { currentElapsedHours = Number(e.target.value) || 0; if (currentResult) updateScene3D(settings, currentResult, currentElapsedHours); });
  updateControlsVisibility();
  updateFieldAreaUI();
}

function initScene() {
  const canvas = el('sceneCanvas');
  if (!canvas) return;
  initScene3D(canvas);
  sceneReady = true;
  if (currentResult) updateScene3D(settings, currentResult, currentElapsedHours);
}

function initSiteImportUI() {
  const container = el('siteImportContainer');
  if (!container) return;
  initSiteImport(container, {
    onStatus: (message, state) => {
      const status = el('webodmImportStatus');
      if (status) { status.textContent = message; status.dataset.state = state || 'idle'; }
    },
    onModel: (model) => { updateSiteModelUI(model); settings.siteModel = model; currentSiteModel = model; },
    onResult: (result) => { siteImportResult = result; },
    onError: (error) => {
      const status = el('webodmImportStatus');
      if (status) { status.textContent = error?.message || String(error); status.dataset.state = 'error'; }
    }
  });
  attachModelBoundsListener();
}

function bootstrap() {
  syncUIFromSettings();
  initControls();
  initSiteImportUI();
  initScene();
  handleGenerate();
}

window.addEventListener('DOMContentLoaded', bootstrap);
