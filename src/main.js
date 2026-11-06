import './styles.css';
import { initScene3D, setSceneView, setLayerVisibility, setSelectedPart, zoomScene3D, resetScene3D } from './scene3d.js';

const VIEW_PRESETS = [
  { id: 'assembly', label: 'Complete assembly', short: 'Assembly', code: 'ASM', note: 'Every purchased component stays separate in the scene. Use the preset views to review access, routing, and removal order before fabrication.', dims: ['400 × 400 × 5 mm base', '16 chambers / 70 mm pitch', '500 × 400 mm max footprint'] },
  { id: 'top', label: 'Top view', short: 'Top', code: 'TOP', note: 'Read the chamber grid, removable terrain skin, LED perimeter, service edge, and mounting zones from above.', dims: ['300 × 300 mm skin', '280 × 280 mm active area', '50 × 50 mm pockets'] },
  { id: 'front', label: 'Front view', short: 'Front', code: 'FR', note: 'Check the 30–40 mm inflation envelope, the raised perimeter lip, and the clear removable skin above the chambers.', dims: ['30–40 mm inflation', '8 mm min spacer condition', '1 mm silicone skin'] },
  { id: 'side', label: 'Side view', short: 'Side', code: 'SIDE', note: 'Use this view to verify total stack height, service extension, and the valve bank’s rear/right access direction.', dims: ['80–120 mm assembled height', '20 mm pump clearance', '10 mm valve clearance'] },
  { id: 'exploded', label: 'Exploded view', short: 'Exploded', code: 'EXP', note: 'Layers separate only for explanation: base → LED frame → chambers → skin → valve/electronics service hardware.', dims: ['Removal order shown', 'Skin remains unglued', 'Hardware stays reachable'] },
  { id: 'pneumatic', label: 'Pneumatic routing', short: 'Air path', code: 'AIR', note: 'Blue lines trace pump → pressure transducer → manifold → V1–V16 → C1–C16. Keep bends wide and tubes away from sharp edges.', dims: ['4 mm PU tubing', '1 → 16 manifold', 'C1 ↔ V1 mapping'] },
  { id: 'electrical', label: 'Electrical routing', short: 'Wiring', code: 'ELEC', note: 'Terracotta is 12 V power; violet is the 5 V LED/data lane; graphite is USB/control. Keep the two power domains physically separate.', dims: ['12 V: pump / valves / relay', '5 V: LED controller / strip', 'USB: Mac → control modules'] },
];

const PARTS = [
  { id: 'base', badge: '01', label: 'Acrylic chamber base', meta: '400 × 400 × 5 mm', note: 'Main structural plate. Cut from clear acrylic; deburr all rear/right tubing channels before installing the soft parts.', dims: ['400 × 400 mm', '5 mm acrylic', 'DXF + SCAD'] },
  { id: 'terrain', badge: '02', label: 'Terrain / chamber layer', meta: '16 TPU chambers + silicone', note: 'Sixteen simplified inflatable bladders sit on 70 mm pitch under a removable 300 × 300 × 1 mm silicone skin.', dims: ['4 × 4 chambers', '50 × 50 mm pocket', '30–40 mm inflation'] },
  { id: 'valves', badge: '03', label: 'Valve bank V1–V16', meta: '2 rows × 8 valves', note: 'SainSmart-compatible 12 V 3/2 NC envelopes with 10 mm service clearance and labelled tube exits.', dims: ['16 × 20 × 30 × 40 mm', '10 mm clearance', '4 mm ports'] },
  { id: 'pump', badge: '04', label: 'Pump + pressure chain', meta: 'Pump / sensor / manifold', note: 'Keep the positive-pressure path short: pump → transducer → 1-to-16 manifold. The pump has 20 mm minimum clearance.', dims: ['Pump 100 × 60 × 50', 'Sensor 40 × 25 × 25', 'Manifold service edge'] },
  { id: 'electronics', badge: '05', label: 'Control + power', meta: 'Relay / ADC / PSU', note: '12 V pneumatic power and 5 V LED power use separate physical lanes. USB access remains reachable after the skin is fitted.', dims: ['Relay 150 × 90 × 20', 'Mean Well 99 × 82 × 30', '10 mm electronics clearance'] },
  { id: 'led', badge: '06', label: 'LED frame', meta: 'WS2812B perimeter', note: 'A 10 mm strip channel wraps the 300 mm terrain area. The diffuser gap sits above the frame and never blocks chamber inflation.', dims: ['1–2 m strip', '30 LEDs / m', '10 mm strip width'] },
];

const LAYERS = [
  { id: 'structure', label: 'Structure', tone: 'structure' },
  { id: 'terrain', label: 'Terrain + skin', tone: 'terrain' },
  { id: 'hardware', label: 'Purchased hardware', tone: 'hardware' },
  { id: 'pneumatic', label: 'Pneumatic routing', tone: 'air' },
  { id: 'electrical', label: 'Electrical routing', tone: 'power' },
];

const state = { view: 'assembly', selected: 'assembly', theme: localStorage.getItem('solarsim-cad-theme') || 'light', layers: Object.fromEntries(LAYERS.map((layer) => [layer.id, true])) };
const $ = (selector) => document.querySelector(selector);
const currentView = () => VIEW_PRESETS.find((view) => view.id === state.view) || VIEW_PRESETS[0];
const selectedPart = () => PARTS.find((part) => part.id === state.selected) || null;

function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  localStorage.setItem('solarsim-cad-theme', state.theme);
  $('#themeToggle').textContent = state.theme === 'dark' ? '☼' : '◐';
  $('#themeToggle').setAttribute('aria-label', state.theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
}

function renderViews() {
  $('#viewList').innerHTML = VIEW_PRESETS.map((view, index) => `<button class="view-button ${state.view === view.id ? 'active' : ''}" type="button" data-view="${view.id}" aria-pressed="${state.view === view.id}"><span class="view-index">${String(index + 1).padStart(2, '0')}</span><span>${view.short}</span><small>${view.label}</small></button>`).join('');
  $('#viewList').querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => selectView(button.dataset.view)));
}

function renderLayers() {
  $('#layerToggles').innerHTML = LAYERS.map((layer) => `<label class="toggle-row"><span class="toggle-dot ${layer.tone}"></span><span>${layer.label}</span><input type="checkbox" data-layer="${layer.id}" ${state.layers[layer.id] ? 'checked' : ''}/><i aria-hidden="true"></i></label>`).join('');
  $('#layerToggles').querySelectorAll('[data-layer]').forEach((input) => input.addEventListener('change', () => { state.layers[input.dataset.layer] = input.checked; setLayerVisibility(input.dataset.layer, input.checked); }));
}

function renderParts() {
  $('#partList').innerHTML = PARTS.map((part) => `<button class="part-row ${state.selected === part.id ? 'active' : ''}" type="button" data-part="${part.id}"><span class="part-id">${part.badge}</span><span><strong>${part.label}</strong><small>${part.meta}</small></span><span class="part-arrow">↗</span></button>`).join('');
  $('#partList').querySelectorAll('[data-part]').forEach((button) => button.addEventListener('click', () => selectPart(button.dataset.part)));
}

function renderInspector() {
  const view = currentView();
  const part = selectedPart();
  const detail = part || { badge: '00', label: view.label, note: view.note, dims: view.dims, id: 'assembly' };
  $('#activeViewLabel').textContent = view.label.toUpperCase();
  $('#stageDimensions').textContent = view.dims[0] + ' / ' + view.dims[1];
  $('#sceneModeReadout').textContent = `${view.label.toUpperCase()} / ${Object.values(state.layers).filter(Boolean).length} LAYERS`;
  $('#inspectorCode').textContent = part ? part.badge : view.code;
  $('#inspectorTitle').textContent = part ? part.label : view.label;
  $('#partBadge').textContent = detail.badge;
  $('#inspectorNote').textContent = part ? part.note : view.note;
  $('#miniDims').innerHTML = detail.dims.map((dim) => `<span>${dim}</span>`).join('');
  $('#coordinateReadout').textContent = part ? `${part.label.toUpperCase()} / SERVICE ENVELOPE` : 'ORIGIN / BASE CENTRE';
}

function selectView(viewId) {
  if (!VIEW_PRESETS.some((view) => view.id === viewId)) return;
  state.view = viewId;
  if (viewId !== 'assembly') state.selected = 'assembly';
  renderViews(); renderParts(); renderInspector(); setSceneView(viewId); setSelectedPart(state.selected);
}

function selectPart(partId) {
  if (!PARTS.some((part) => part.id === partId)) return;
  state.selected = partId;
  renderParts(); renderInspector(); setSelectedPart(partId);
}

function bindActions() {
  $('#themeToggle').addEventListener('click', () => { state.theme = state.theme === 'dark' ? 'light' : 'dark'; applyTheme(); });
  $('#zoomIn').addEventListener('click', () => zoomScene3D(1));
  $('#zoomOut').addEventListener('click', () => zoomScene3D(-1));
  $('#resetCamera').addEventListener('click', () => resetScene3D());
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') { state.selected = 'assembly'; renderParts(); renderInspector(); setSelectedPart('assembly'); }
    if (event.key >= '1' && event.key <= '7') selectView(VIEW_PRESETS[Number(event.key) - 1].id);
  });
}

function init() {
  applyTheme(); renderViews(); renderLayers(); renderParts(); renderInspector(); bindActions();
  initScene3D($('#sceneCanvas'), { onReady: () => { Object.entries(state.layers).forEach(([id, visible]) => setLayerVisibility(id, visible)); setSceneView(state.view); } });
}

init();
