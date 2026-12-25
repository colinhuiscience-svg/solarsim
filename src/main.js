import './styles.css';
import {
  TECHNOLOGIES, DEPLOYMENTS, CSP_ARRANGEMENTS, TRACKING_MODES, LOCATIONS, WEATHER, SOILING, DURATIONS, SPEEDS, FORMULAS,
  DEFAULT_SETTINGS, calculateSimulation, calculateComparison, getInitialSettings, saveSettings,
  getPreset, formatNumber, formatMoney, formatEnergy, formatPower
} from './model.js';
import { renderLineChart, renderComparisonBars, renderDonut } from './charts.js';
import { initScene3D, updateScene3D, zoomScene3D, resetScene3D, getSceneZoom } from './scene3d.js';
import { fetchTrustedWeather, initWebODMImport } from './site-import.js';

const $ = (selector) => document.querySelector(selector);
const state = getInitialSettings();
const simulation = { running: false, elapsedHours: 0, lastFrame: 0, raf: null };
let currentResult;
let comparisonResults;
let toastTimer;
let weatherData = null;
let weatherRefreshTimer = null;
let weatherRequestId = 0;
const themeState = { mode: localStorage.getItem('solarsim-theme') || 'light' };

function applyTheme(mode = themeState.mode) {
  themeState.mode = mode === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = themeState.mode;
  const button = $('#themeToggleBtn');
  if (!button) return;
  const dark = themeState.mode === 'dark';
  button.setAttribute('aria-pressed', String(dark));
  button.title = dark ? 'Switch to light theme' : 'Switch to dark theme';
  button.setAttribute('aria-label', button.title);
  $('#themeToggleLabel').textContent = dark ? 'Dark theme' : 'Light theme';
  localStorage.setItem('solarsim-theme', themeState.mode);
}

let dialogReturnFocus;
let drawerReturnFocus;
function activeLayer() {
  return ['#guideModal', '#receiptModal'].map($).find((layer) => layer.classList.contains('is-visible'))
    || document.querySelector('.control-rail.is-open, .main-canvas.is-open');
}
function syncLayers() {
  const dialog =   ['#guideModal', '#receiptModal', '#widgetModal'].map($).find((layer) => layer.classList.contains('is-visible'));
  const drawer = document.querySelector('.control-rail.is-open, .main-canvas.is-open');
  $('.app-shell').inert = Boolean(dialog);
  $('#simulationStage').inert = Boolean(drawer || dialog);
  ['#controlsDrawer', '#dashboardDrawer'].forEach((id) => { $(id).inert = Boolean(dialog) || !$(id).classList.contains('is-open'); });
  ['#guideModal', '#receiptModal', '#widgetModal'].forEach((id) => { $(id).inert = !$(id).classList.contains('is-visible'); });
  $('#drawerBackdrop').inert = !drawer || Boolean(dialog);
}
function focusLayer(layer) { layer.querySelector('.drawer-close, .receipt-close, button')?.focus({ preventScroll: true }); }
function restoreFocus(element, fallback = '#openControlsBtn') {
  const target = element?.isConnected && !element.closest('[inert]') ? element : $(fallback);
  target?.focus({ preventScroll: true });
}
function handleKeyboard(event) {
  const layer = activeLayer();
  if (event.key === 'Escape' && layer) {
    event.preventDefault();
    if (layer.id === 'guideModal') closeGuide();
    else if (layer.id === 'receiptModal') closeReceipt();
    else if (layer.id === 'widgetModal') closeWidget();
    else closeDrawers();
    return;
  }
  if (event.key === 'Tab' && layer) {
    const items = [...layer.querySelectorAll('button, input, select, summary, [tabindex="0"]')]
      .filter((item) => !item.disabled && !item.closest('[inert]') && item.getClientRects().length);
    const first = items[0], last = items.at(-1);
    if (!first) { event.preventDefault(); return; }
    if (event.shiftKey && (document.activeElement === first || !layer.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !layer.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
  }
  if (layer?.classList.contains('is-visible')) return;
  if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') { event.preventDefault(); toggleSimulation(); }
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); toggleDrawer('controls'); }
}

const setOptions = (element, options, selected) => {
  element.innerHTML = options.map(([value, label]) => `<option value="${value}"${value === selected ? ' selected' : ''}>${label}</option>`).join('');
};

function initializeControls() {
  $('#location').innerHTML = Object.values(LOCATIONS).map((location) => `<option value="${location.id}">${location.name}</option>`).join('');
  setOptions($('#weather'), Object.entries(WEATHER).map(([key, item]) => [key, item.name]), state.weather);
  setOptions($('#soiling'), Object.entries(SOILING).map(([key, item]) => [key, item.name]), state.soiling);
  setOptions($('#duration'), Object.entries(DURATIONS).map(([key, item]) => [key, item.name]), state.duration);
  setOptions($('#speed'), Object.entries(SPEEDS).map(([key, item]) => [key, item.name]), state.speed);
  setOptions($('#deployment'), Object.entries(DEPLOYMENTS).map(([key, item]) => [key, item.name]), state.deployment);
  $('#location').value = state.location;
  $('#season').value = state.season;
  $('#date').value = state.date;
  $('#azimuth').value = state.azimuth;
  refreshStaticInputs();
  renderTechnologyOptions();
  renderComparisonOptions();
  bindStaticEvents();
}

function refreshStaticInputs() {
  const values = {
    location: state.location, season: state.season, date: state.date, latitude: state.latitude, longitude: state.longitude,
    weather: state.weather, temperature: state.temperature, wind: state.wind, humidity: state.humidity, soiling: state.soiling,
    deployment: state.deployment, altitude: state.altitude, tilt: state.tilt, azimuth: state.azimuth, azimuthAngle: state.azimuthAngle, trackingMode: state.trackingMode, surface: state.surface, panelCoverage: state.panelCoverage, panelCount: state.panelCount, fieldArea: state.fieldArea, systemSize: state.systemSize,
    duration: state.duration, speed: state.speed, systemLoss: state.systemLoss, tariff: state.tariff, carbon: state.carbon, household: state.household
  };
  Object.entries(values).forEach(([id, value]) => { const element = $(`#${id}`); if (element) element.value = value; });
  $('#temperatureValue').textContent = `${state.temperature}°C`;
  $('#windValue').textContent = Number(state.wind).toFixed(1);
  $('#humidityValue').textContent = `${state.humidity}%`;
  $('#altitudeValue').textContent = `${formatNumber(state.altitude)} m`;
  $('#tiltValue').textContent = `${state.tilt}°`;
  $('#systemLossValue').textContent = `${state.systemLoss}%`;
  $('#panelCoverageValue').textContent = `${state.panelCoverage}%`;
  $('#panelCountLabel').textContent = state.deployment === 'csp' ? 'Mirror count' : 'Panel count';
  $('#panelCount').setAttribute('aria-label', state.deployment === 'csp' ? 'CSP mirror count' : 'Solar panel count');
  $('#customLocation').classList.toggle('hidden', state.location !== 'custom');
  $('#specificDateWrap').classList.toggle('hidden', state.season !== 'specific');
  $('#customAzimuth').classList.toggle('hidden', state.azimuth !== 'custom');
  $('#trackingNote').textContent = TRACKING_MODES[state.trackingMode || 'fixed']?.note || '';
  const fieldAreaInput = $('#fieldArea');
  if (fieldAreaInput) {
    const locked = Boolean(state.siteModel?.webodm?.taskId);
    fieldAreaInput.disabled = locked;
    fieldAreaInput.readOnly = locked;
    fieldAreaInput.title = locked ? 'Locked to the area mapped by WebODM.' : '';
    fieldAreaInput.closest('.field-wrap')?.classList.toggle('is-locked', locked);
  }
  const cspMode = state.deployment === 'csp';
  ['panelCoverage', 'trackingMode'].forEach((id) => { const element = $(`#${id}`); if (element) { element.disabled = cspMode; element.closest('.field-wrap, .field-grid')?.classList.toggle('csp-disabled', cspMode); } });
}

function weatherPayload() {
  return { latitude: state.latitude, longitude: state.longitude, date: state.date, durationDays: DURATIONS[state.duration]?.days || 1 };
}

function weatherLabel(weather) {
  if (weather.status === 'fetched') {
    const summary = weather.summary || {};
    const temp = Number.isFinite(Number(summary.temperatureC)) ? `${Math.round(summary.temperatureC)}°C` : 'weather values';
    return `${weather.sourceLabel} · ${weather.startDate}–${weather.endDate} · ${temp}`;
  }
  return `${weather.sourceLabel} · manual conditions remain active`;
}

function weatherModelKey(summary) {
  const rain = Number(summary?.precipitationMm || 0);
  const cloud = Number(summary?.cloudCoverPct || 0);
  if (rain >= 8) return 'heavyRain';
  if (rain > 0.3) return 'lightRain';
  if (cloud >= 85) return 'overcast';
  if (cloud >= 45) return 'partly';
  return 'clear';
}

function setWeatherStatus(text, stateName = 'idle') {
  const card = $('#weatherSourceCard');
  if (card) card.dataset.state = stateName;
  const status = $('#weatherStatus');
  if (status) status.textContent = text;
  const button = $('#weatherFetchBtn');
  if (button) { button.disabled = stateName === 'loading'; button.textContent = stateName === 'loading' ? 'Fetching…' : 'Fetch weather'; }
}

async function refreshTrustedWeather({ quiet = false } = {}) {
  const requestId = ++weatherRequestId;
  setWeatherStatus('Requesting a bounded window from the server-selected weather source…', 'loading');
  try {
    const weather = await fetchTrustedWeather(weatherPayload());
    if (requestId !== weatherRequestId) return weather;
    weatherData = weather;
    if (weather.status === 'fetched' && weather.summary) {
      const summary = weather.summary;
      if (Number.isFinite(Number(summary.temperatureC))) state.temperature = Math.round(Math.max(-10, Math.min(50, summary.temperatureC)));
      if (Number.isFinite(Number(summary.windSpeedMs))) state.wind = Math.round(Math.max(0, Math.min(20, summary.windSpeedMs)) * 2) / 2;
      if (Number.isFinite(Number(summary.relativeHumidityPct))) state.humidity = Math.round(Math.max(0, Math.min(100, summary.relativeHumidityPct)));
      state.weather = weatherModelKey(summary);
      saveSettings(state);
      setWeatherStatus(`${weatherLabel(weather)}${weather.windowCapped ? ' · 30-day representative cap' : ''}`, 'ready');
      render();
    } else {
      setWeatherStatus(`${weatherLabel(weather)} · ${weather.reason}`, 'fallback');
    }
    return weather;
  } catch (error) {
    if (requestId !== weatherRequestId) return null;
    setWeatherStatus(error.message || 'Weather unavailable; manual conditions remain active.', 'error');
    if (!quiet) showToast(error.message || 'Weather unavailable; manual conditions remain active.');
    return null;
  }
}

function scheduleWeatherRefresh() {
  clearTimeout(weatherRefreshTimer);
  weatherRefreshTimer = setTimeout(() => refreshTrustedWeather({ quiet: true }), 450);
}

function renderTechnologyOptions() {
  $('#technologyOptions').innerHTML = Object.values(TECHNOLOGIES).map((tech) => `
    <button class="option-card${state.technology === tech.id ? ' active' : ''}${state.deployment === 'csp' ? ' disabled' : ''}" type="button" data-tech="${tech.id}" aria-pressed="${state.technology === tech.id}" ${state.deployment === 'csp' ? 'disabled' : ''}>
      <span class="radio" aria-hidden="true"></span><span><strong>${tech.name}</strong><small>${tech.initialLabel}</small></span>
    </button>`).join('');
  $('#technologyNote').textContent = state.deployment === 'csp' ? 'PV technology is inactive: CSP uses mirror optics, a receiver, and thermal storage.' : TECHNOLOGIES[state.technology].note;
  $('#technologyOptions').querySelectorAll('[data-tech]').forEach((button) => button.addEventListener('click', () => {
    state.technology = button.dataset.tech;
    if (!state.selectedTechs.includes(state.technology)) state.selectedTechs = [...state.selectedTechs, state.technology].slice(-4);
    saveSettings(state);
    render();
  }));
}

function renderComparisonOptions() {
  $('#comparisonOptions').innerHTML = Object.values(TECHNOLOGIES).map((tech) => `
    <label class="check-row${state.deployment === 'csp' ? ' disabled' : ''}"><input type="checkbox" data-compare="${tech.id}" ${state.selectedTechs.includes(tech.id) ? 'checked' : ''} ${state.deployment === 'csp' ? 'disabled' : ''} /><span>${tech.short}</span><span class="swatch" style="background:${tech.color}"></span></label>`).join('');
  $('#compareCount').textContent = state.deployment === 'csp' ? 'CSP mode' : `${state.selectedTechs.length} / 4`;
  $('#comparisonOptions').querySelectorAll('[data-compare]').forEach((input) => input.addEventListener('change', () => {
    const id = input.dataset.compare;
    if (input.checked && !state.selectedTechs.includes(id)) {
      if (state.selectedTechs.length >= 4) { input.checked = false; showToast('Comparison mode supports up to four technologies.'); return; }
      state.selectedTechs = [...state.selectedTechs, id];
    } else if (!input.checked) {
      if (state.selectedTechs.length === 1) { input.checked = true; showToast('Keep at least one technology selected for comparison.'); return; }
      state.selectedTechs = state.selectedTechs.filter((item) => item !== id);
    }
    saveSettings(state);
    render();
  }));
}

function renderDeploymentOptions() {
  const target = $('#deploymentOptions');
  if (state.deployment === 'agri') {
    target.innerHTML = `<div class="conditional-panel"><strong>LAND-SHARING MODE</strong><p>Elevated modules trade crop shade for land-use efficiency. More coverage slightly lowers array output but can increase combined land productivity.</p><label class="field-label" for="coverage">Panel coverage</label><select id="coverage" class="select-control"><option value="0.25">25% coverage</option><option value="0.4">40% coverage</option><option value="0.55">55% coverage</option><option value="0.7">70% coverage</option></select></div>`;
    $('#coverage').value = state.coverage;
    $('#coverage').addEventListener('change', (event) => { state.coverage = Number(event.target.value); saveSettings(state); render(); });
  } else if (state.deployment === 'floating') {
    target.innerHTML = `<div class="conditional-panel"><strong>WATER-BODY CONTEXT</strong><p>Floating arrays get a small cooling benefit in hot weather, with higher installation and maintenance cost.</p><label class="field-label" for="waterType">Water-body type</label><select id="waterType" class="select-control"><option value="pond">Pond</option><option value="reservoir">Reservoir</option><option value="coastal">Coastal</option></select></div>`;
    $('#waterType').value = state.waterType;
    $('#waterType').addEventListener('change', (event) => { state.waterType = event.target.value; saveSettings(state); render(); });
  } else if (state.deployment === 'csp') {
    target.innerHTML = `<div class="conditional-panel csp-panel"><strong>CSP THERMAL SYSTEM / PV CONTROLS OFF</strong><p>CSP uses mirrors, a receiver, and a thermal power block—not photovoltaic panels. The count control sets the number of reflector units in the selected arrangement; PV coverage and tracking controls are inactive.</p><label class="field-label" for="cspArrangement">Mirror arrangement</label><select id="cspArrangement" class="select-control">${Object.values(CSP_ARRANGEMENTS).map((item) => `<option value="${item.id}">${item.name}</option>`).join('')}</select><p id="cspArrangementNote" class="conditional-subnote"></p><label class="field-label" for="storage">Thermal storage</label><select id="storage" class="select-control"><option value="0">None</option><option value="4">4 hours</option><option value="8">8 hours</option></select></div>`;
    $('#cspArrangement').value = state.cspArrangement || 'tower';
    $('#cspArrangementNote').textContent = CSP_ARRANGEMENTS[state.cspArrangement || 'tower'].note;
    $('#cspArrangement').addEventListener('change', (event) => { state.cspArrangement = event.target.value; saveSettings(state); render(); });
    $('#storage').value = state.storage;
    $('#storage').addEventListener('change', (event) => { state.storage = Number(event.target.value); saveSettings(state); render(); });
  } else {
    target.innerHTML = `<div class="conditional-panel"><strong>BASELINE PV</strong><p>Fixed tilt with standard mounting. Use this case as a reference for the same technology under the current environment.</p></div>`;
  }
}

function bindStaticEvents() {
  const bindings = [
    ['location', 'location', String], ['season', 'season', String], ['date', 'date', String], ['latitude', 'latitude', Number], ['longitude', 'longitude', Number],
    ['weather', 'weather', String], ['temperature', 'temperature', Number], ['wind', 'wind', Number], ['humidity', 'humidity', Number], ['soiling', 'soiling', String],
    ['altitude', 'altitude', Number], ['tilt', 'tilt', Number], ['azimuth', 'azimuth', String], ['azimuthAngle', 'azimuthAngle', Number], ['trackingMode', 'trackingMode', String], ['surface', 'surface', String], ['panelCoverage', 'panelCoverage', Number], ['panelCount', 'panelCount', Number], ['fieldArea', 'fieldArea', Number],
    ['duration', 'duration', String], ['speed', 'speed', String], ['systemLoss', 'systemLoss', Number], ['tariff', 'tariff', Number], ['carbon', 'carbon', Number], ['household', 'household', Number]
  ];
  bindings.forEach(([id, key, cast]) => {
    const element = $(`#${id}`);
    const eventName = element.type === 'range' || element.type === 'number' ? 'input' : 'change';
    element.addEventListener(eventName, (event) => {
      state[key] = cast(event.target.value);
      if (id === 'panelCount') state.systemSize = Math.max(1, state.panelCount * 0.4);
      if (id === 'location') { const loc = LOCATIONS[state.location]; state.latitude = loc.lat; state.longitude = loc.lon; state.tilt = Math.round(Math.min(45, Math.max(10, Math.abs(loc.lat) * .76))); refreshStaticInputs(); }
      if (id === 'season') refreshStaticInputs();
      updateRangeOutputs();
      saveSettings(state);
      render();
      if (['location', 'date', 'latitude', 'longitude', 'duration'].includes(id)) scheduleWeatherRefresh();
    });
  });
  $('#weatherFetchBtn')?.addEventListener('click', () => refreshTrustedWeather());
  $('#deployment').addEventListener('change', (event) => { state.deployment = event.target.value; saveSettings(state); render(); });
  $('#resetBtn').addEventListener('click', () => { Object.assign(state, DEFAULT_SETTINGS, { selectedTechs: [...DEFAULT_SETTINGS.selectedTechs] }); simulation.elapsedHours = 0; simulation.running = false; if (simulation.raf) cancelAnimationFrame(simulation.raf); saveSettings(state); render(); showToast('Defaults restored.'); });
  $('#restartBtn').addEventListener('click', restartSimulation);
  $('#simulateBtn').addEventListener('click', toggleSimulation);
  $('#stageSimulateBtn').addEventListener('click', toggleSimulation);
  $('#openControlsBtn').addEventListener('click', () => toggleDrawer('controls'));
  $('#openDashboardBtn').addEventListener('click', () => toggleDrawer('dashboard'));
  $('#themeToggleBtn').addEventListener('click', () => { applyTheme(themeState.mode === 'dark' ? 'light' : 'dark'); showToast(`${themeState.mode === 'dark' ? 'Dark theme' : 'Light theme'} enabled.`); });
  $('#closeControlsBtn').addEventListener('click', () => toggleDrawer('controls', false));
  $('#closeDashboardBtn').addEventListener('click', () => toggleDrawer('dashboard', false));
  $('#drawerBackdrop').addEventListener('click', () => closeDrawers());
  $('#receiptCloseBtn').addEventListener('click', () => closeReceipt());
  $('#receiptModal').addEventListener('click', (event) => { if (event.target.id === 'receiptModal') closeReceipt(); });
  $('#widgetModal')?.addEventListener('click', (event) => { if (event.target.id === 'widgetModal') closeWidget(); });
  $('#widgetCloseBtn')?.addEventListener('click', closeWidget);
  document.addEventListener('click', (event) => {
    const button = event.target.closest('.widget-expand-btn');
    if (!button) return;
    if (button.dataset.widgetMetric) {
      const card = button.closest('.metric-card');
      const label = card?.querySelector('.metric-label')?.textContent || button.dataset.widgetMetric;
      const value = card?.querySelector('.metric-value')?.textContent || '';
      const unit = card?.querySelector('.metric-unit')?.textContent || '';
      openWidget(label, `<div class="widget-metric"><span class="metric-label">${label}</span><strong class="metric-value">${value}</strong><span class="metric-unit">${unit}</span></div>`);
    } else if (button.dataset.widgetChart) {
      const map = { power: '#powerChart', energy: '#energyChart', efficiency: '#efficiencyChart', degradation: '#degradationChart', comparison: '#comparisonChart', cost: '#costDonut', co2: '#co2Value' };
      const selector = map[button.dataset.widgetChart];
      const node = selector ? $(selector) : null;
      const title = button.dataset.widgetTitle || button.getAttribute('title') || 'Detail';
      if (node) {
        openWidget(title, `<div class="widget-chart">${node.innerHTML}</div>`);
      }
    }
  });
  $('#exportBtn').addEventListener('click', exportCsv);
  $('#helpBtn').addEventListener('click', () => openGuide('start'));
  $('#connectionHelpBtn')?.addEventListener('click', () => openGuide('start'));
  $('#guideCloseBtn')?.addEventListener('click', closeGuide);
  $('#guideModal')?.addEventListener('click', (event) => { if (event.target.id === 'guideModal') closeGuide(); });
  $('#guideStartBtn')?.addEventListener('click', () => { closeGuide(); toggleDrawer('controls', true); });
  $('#guideDemoBtn')?.addEventListener('click', () => { closeGuide(); closeDrawers(); });
  document.querySelectorAll('[data-guide-tab]').forEach((tab) => tab.addEventListener('click', () => openGuide(tab.dataset.guideTab)));
  document.querySelectorAll('[data-preset]').forEach((button) => button.addEventListener('click', () => applyPreset(button.dataset.preset)));
  document.addEventListener('keydown', handleKeyboard);
}

function updateRangeOutputs() {
  $('#temperatureValue').textContent = `${state.temperature}°C`;
  $('#windValue').textContent = Number(state.wind).toFixed(1);
  $('#humidityValue').textContent = `${state.humidity}%`;
  $('#altitudeValue').textContent = `${formatNumber(state.altitude)} m`;
  $('#tiltValue').textContent = `${state.tilt}°`;
  $('#systemLossValue').textContent = `${state.systemLoss}%`;
  $('#panelCoverageValue').textContent = `${state.panelCoverage}%`;
}

function toggleDrawer(target, force) {
  const drawer = target === 'controls' ? $('.control-rail') : $('.main-canvas');
  const other = target === 'controls' ? $('.main-canvas') : $('.control-rail');
  const next = typeof force === 'boolean' ? force : !drawer.classList.contains('is-open');
  if (next && !document.querySelector('.control-rail.is-open, .main-canvas.is-open')) drawerReturnFocus = document.activeElement;
  drawer.classList.toggle('is-open', next);
  if (next) other.classList.remove('is-open');
  const openTarget = next ? target : (other.classList.contains('is-open') ? (target === 'controls' ? 'dashboard' : 'controls') : null);
  $('.control-rail').setAttribute('aria-hidden', String(!$('.control-rail').classList.contains('is-open')));
  $('.main-canvas').setAttribute('aria-hidden', String(!$('.main-canvas').classList.contains('is-open')));
  $('#openControlsBtn').setAttribute('aria-expanded', String(openTarget === 'controls'));
  $('#openDashboardBtn').setAttribute('aria-expanded', String(openTarget === 'dashboard'));
  document.body.classList.toggle('drawer-open', Boolean(openTarget));
  syncLayers();
  if (next) focusLayer(drawer); else restoreFocus(drawerReturnFocus, target === 'controls' ? '#openControlsBtn' : '#openDashboardBtn');
}

function closeDrawers() {
  const wasOpen = document.querySelector('.control-rail.is-open, .main-canvas.is-open');
  $('.control-rail').classList.remove('is-open');
  $('.main-canvas').classList.remove('is-open');
  $('.control-rail').setAttribute('aria-hidden', 'true');
  $('.main-canvas').setAttribute('aria-hidden', 'true');
  $('#openControlsBtn').setAttribute('aria-expanded', 'false');
  $('#openDashboardBtn').setAttribute('aria-expanded', 'false');
  document.body.classList.remove('drawer-open');
  syncLayers();
  if (wasOpen) restoreFocus(drawerReturnFocus);
}

function renderScene() {
  updateScene();
}

function cumulativeEnergyAtElapsed() {
  if (!currentResult) return 0;
  const hours = Math.max(0, simulation.elapsedHours);
  const fullDays = Math.floor(hours / 24);
  const partialHours = hours % 24;
  const partial = currentResult.powerCurve.slice(0, Math.floor(partialHours)).reduce((sum, point) => sum + point.power, 0);
  const next = currentResult.powerCurve[Math.min(23, Math.floor(partialHours))];
  return fullDays * currentResult.dailyEnergy + partial + (next ? next.power * (partialHours % 1) : 0);
}

function energyMetaphor(kwh) {
  const evKm = kwh * 6;
  if (evKm >= 400750) return `EVs around Earth ${formatNumber(evKm / 400750, 1)}×`;
  if (evKm >= 1000) return `EV travel ${formatNumber(evKm / 1000, 1)}k km`;
  return `EV travel ${formatNumber(evKm, 0)} km`;
}

function updateScene() {
  if (!currentResult) return;
  updateScene3D(state, currentResult, simulation.elapsedHours);
  const horizonHours = DURATIONS[state.duration].days * 24;
  const progress = Math.min(1, simulation.elapsedHours / horizonHours);
  const hour = simulation.elapsedHours === 0 && !simulation.running ? 10 : simulation.elapsedHours % 24;
  const roundedHour = Math.floor(hour);
  const minutes = Math.floor((hour - roundedHour) * 60);
  $('#sceneClock').textContent = `${String(roundedHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  $('#sceneStatus').textContent = simulation.running ? 'MODEL RUNNING' : progress >= 1 ? 'HORIZON COMPLETE' : 'MODEL READY';
  const surface = currentResult.deployment.surface || state.surface || 'flat';
  const sceneMode = currentResult.deploymentId === 'csp' ? `${CSP_ARRANGEMENTS[state.cspArrangement || 'tower'].short} · ${formatNumber(state.panelCount)} mirrors · ${state.storage}h storage` : `${surface} · ${formatNumber(state.panelCount)} panels`;
  $('#sceneConfig').textContent = currentResult.deploymentId === 'csp' ? `${sceneMode} · mirrors only` : `${currentResult.technology.short} · ${sceneMode}`;
  $('#sceneReadout').textContent = currentResult.deploymentId === 'csp' ? 'CSP thermal system' : currentResult.technology.short;
  const siteConfidence = state.siteModel?.site?.confidence;
  const siteNote = state.siteModel?.webodm?.taskId ? (Number.isFinite(Number(siteConfidence)) ? ` · WebODM ${Math.round(Number(siteConfidence) * 100)}% confidence` : ' · WebODM confidence not reported') : '';
  const weatherNote = weatherData?.status === 'fetched' ? ` · ${weatherData.sourceLabel}` : '';
  $('#sceneLocation').textContent = currentResult.deploymentId === 'csp' ? `${state.cspArrangement || 'tower'} arrangement · ${formatNumber(state.panelCount)} mirrors · DNI receiver model${weatherNote}` : `${state.siteModel?.terrain?.heightsM?.length === 64 ? 'WebODM mapped terrain · ' : ''}${surface} · ${formatNumber(currentResult.coverageArea)} m² active coverage${siteNote}${weatherNote}`;
  const cumulative = cumulativeEnergyAtElapsed();
  $('#sceneEnergy').textContent = formatEnergy(cumulative);
  $('#sceneMetaphor').textContent = energyMetaphor(cumulative);
  $('#zoomResetBtn').textContent = `${getSceneZoom()}%`;
}

document.addEventListener('solarsim:modelbounds', (event) => {
  const width = Number(event?.detail?.width);
  const depth = Number(event?.detail?.depth);
  if (!Number.isFinite(width) || !Number.isFinite(depth) || width <= 1 || depth <= 1) return;
  if (!state.siteModel?.webodm?.taskId) return;
  const estimate = state.siteModel?.estimate || {};
  const scaleKnown = estimate.scaleKnown !== false && estimate.usableAreaM2 != null;
  if (scaleKnown) return;
  const site = state.siteModel?.site || {};
  const bounds = state.siteModel?.terrain?.bounds || {};
  const hasWidth = Number.isFinite(Number(site.widthM ?? bounds.widthM)) && Number(site.widthM ?? bounds.widthM) > 0;
  const hasDepth = Number.isFinite(Number(site.depthM ?? bounds.depthM)) && Number(site.depthM ?? bounds.depthM) > 0;
  state.siteModel = {
    ...state.siteModel,
    site: { ...site, widthM: hasWidth ? site.widthM : Math.round(width * 100) / 100, depthM: hasDepth ? site.depthM : Math.round(depth * 100) / 100, scaleSource: site.scaleSource || 'webodm_model_bounds', scaleKnown: false },
    terrain: { ...(state.siteModel.terrain || {}), bounds: { widthM: hasWidth ? bounds.widthM : Math.round(width * 100) / 100, depthM: hasDepth ? bounds.depthM : Math.round(depth * 100) / 100 } },
    estimate: { ...estimate, usableAreaM2: null, panelCount: null, systemSizeKw: null, scaleKnown: false, assumption: 'Real-world scale unknown; width/depth shown are 3D model units and may not be metres.' },
  };
  saveSettings(state);
  render();
  showToast('WebODM 3D model loaded. Real-world scale is unknown; size shown in model units.');
});

function setupSceneInteractions() {
  if (!$('#sceneCanvas')) return;
  initScene3D($('#sceneCanvas'));
  $('#zoomInBtn').addEventListener('click', () => { zoomScene3D(1); updateScene(); });
  $('#zoomOutBtn').addEventListener('click', () => { zoomScene3D(-1); updateScene(); });
  $('#zoomResetBtn').addEventListener('click', () => { resetScene3D(); updateScene(); });
}

function applyWebODMSiteModel(siteModel) {
  const customCoordinates = state.location === 'custom' && Number.isFinite(Number(state.latitude)) && Number.isFinite(Number(state.longitude));
  state.siteModel = siteModel;
  const estimate = siteModel?.estimate || {};
  const scaleKnown = estimate.scaleKnown !== false && estimate.usableAreaM2 != null;
  if (scaleKnown && Number.isFinite(Number(estimate.usableAreaM2)) && Number(estimate.usableAreaM2) > 0) {
    state.fieldArea = Math.round(Number(estimate.usableAreaM2));
  }
  if (Number.isFinite(Number(estimate.panelCount)) && Number(estimate.panelCount) > 0) {
    state.panelCount = Math.round(Number(estimate.panelCount));
    state.systemSize = Math.max(1, state.panelCount * 0.4);
  }
  const surface = siteModel?.terrain?.surface;
  if (['flat', 'hilly', 'water'].includes(surface)) state.surface = surface;
  if (!customCoordinates && siteModel?.site?.latitude != null && siteModel?.site?.longitude != null) {
    state.location = 'custom';
    state.latitude = Number(siteModel.site.latitude);
    state.longitude = Number(siteModel.site.longitude);
  }
  saveSettings(state);
  render();
  const confidenceValue = siteModel?.site?.confidence;
  const confidence = Number.isFinite(Number(confidenceValue)) ? Math.round(Number(confidenceValue) * 100) : null;
  showToast(confidence != null ? `WebODM estimate applied for review · ${confidence}% confidence.` : 'WebODM estimate applied for review · confidence not reported by WebODM.');
}

function setupWebODMImport() {
  const input = $('#webodmPhotoInput');
  const button = $('#webodmImportBtn');
  const status = $('#webodmImportStatus');
  if (!input || !button || !status) return;
  initWebODMImport({
    input,
    button,
    status,
    connectionCard: $('#localConnectionCard'),
    connectionTitle: $('#localConnectionTitle'),
    connectionDetail: $('#localConnectionDetail'),
    solCheck: $('#solCheck'),
    webodmCheck: $('#webodmCheck'),
    checkButton: $('#connectionCheckBtn'),
    onSiteModel: async (siteModel) => {
      applyWebODMSiteModel(siteModel);
      const weather = await refreshTrustedWeather({ quiet: true });
      if (weather) state.siteModel = { ...state.siteModel, weather };
      render();
    },
    onToast: showToast,
  });
}

function openGuide(section = 'start') {
  const modal = $('#guideModal');
  if (!modal) return;
  const wasOpen = modal.classList.contains('is-visible');
  if (!wasOpen) dialogReturnFocus = document.activeElement;
  modal.classList.add('is-visible');
  modal.setAttribute('aria-hidden', 'false');
  document.body.classList.add('guide-open');
  document.querySelectorAll('[data-guide-tab]').forEach((tab) => tab.classList.toggle('active', tab.dataset.guideTab === section));
  document.querySelectorAll('[data-guide-panel]').forEach((panel) => panel.classList.toggle('active', panel.dataset.guidePanel === section));
  localStorage.setItem('solarsim-guide-seen', '1');
  syncLayers();
  if (!wasOpen) { $('.guide-sheet').scrollTop = 0; focusLayer(modal); }
}

function closeGuide() {
  const modal = $('#guideModal');
  if (!modal?.classList.contains('is-visible')) return;
  modal.classList.remove('is-visible');
  modal.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('guide-open');
  syncLayers();
  restoreFocus(dialogReturnFocus);
}

function energyParts(kwh) {
  if (kwh >= 1000000) return { value: formatNumber(kwh / 1000000, 2), unit: 'GWh' };
  if (kwh >= 1000) return { value: formatNumber(kwh / 1000, 1), unit: 'MWh' };
  return { value: formatNumber(kwh, 0), unit: 'kWh' };
}

function metric(label, value, unit, tone = '') { return `<div class="metric-card ${tone}"><span class="metric-label">${label}</span><button class="widget-expand-btn" type="button" data-widget-metric="${label}" aria-label="Expand ${label}">⤢</button><strong class="metric-value">${value}</strong><span class="metric-unit">${unit}</span></div>`; }
function receiptMetric(label, value, unit, tone = '') { return `<div class="metric-card receipt-metric ${tone}"><div class="metric-heading"><span class="metric-label">${label}</span><button class="printer-button" id="openReceiptBtn" type="button" aria-label="Print cost receipt" title="Print cost receipt"><span aria-hidden="true">⎙</span></button></div><strong class="metric-value">${value}</strong><span class="metric-unit">${unit}</span></div>`; }

function renderMetrics(result) {
  const lifetime = energyParts(result.lifetimeEnergy);
  const annual = energyParts(result.averageAnnual);
  const payback = result.payback > 30 ? '>30' : formatNumber(result.payback, 1);
  $('#metrics').innerHTML = [
    metric('Lifetime energy', lifetime.value, lifetime.unit, 'accent'),
    metric('Average annual energy', annual.value, `${annual.unit} / year`),
    metric('Final efficiency', formatNumber(result.finalEfficiency * 100, 1), '%', 'cyan'),
    receiptMetric('Total system cost', formatMoney(result.totalCost), 'USD incl. O&M · print breakdown', 'accent'),
    metric('Cost per watt', formatMoney(result.costPerW, 2), 'USD / W'),
    metric('LCOE', formatMoney(result.lcoe, 3), 'USD / kWh', 'cyan'),
    metric('Simple payback', payback, 'years', result.payback <= 10 ? 'good' : ''),
    metric('Capacity factor', formatNumber(result.capacityFactor * 100, 1), '% of nameplate', 'good')
  ].join('');
  $('#openReceiptBtn').addEventListener('click', openReceipt);
  $('#modelTag').textContent = `${result.technology.short.toUpperCase()} · ${result.deployment.short.toUpperCase()}`;
}

function openReceipt() {
  if (!currentResult) return;
  dialogReturnFocus = document.activeElement;
  const manufacturing = currentResult.manufacturingCost ?? currentResult.upfrontCost;
  const installation = currentResult.installationCost ?? 0;
  const lines = [
    ['Module / mirror manufacturing', formatMoney(manufacturing)],
    ['Site installation + BOS', formatMoney(installation)],
    ['Annual maintenance (included below)', `${formatMoney(currentResult.annualOpex)}/yr`],
    ['Lifetime maintenance', formatMoney(currentResult.lifetimeOpex)],
    ['Tracker energy use', `${formatNumber(currentResult.trackingEnergyLifetime || 0)} kWh · ${formatMoney(currentResult.trackingEnergyCost || 0)}`],
    ['Energy value / year', formatMoney(currentResult.averageAnnual * state.tariff)]
  ];
  $('#receiptMeta').innerHTML = `<span>${currentResult.technology.short} · ${currentResult.deployment.short}</span><span>${state.systemSize} kW · ${currentResult.location.name}</span>`;
  $('#receiptLines').innerHTML = lines.map(([label, value]) => `<div class="receipt-line"><span>${label}</span><strong>${value}</strong></div>`).join('');
  $('#receiptTotal').textContent = formatMoney(currentResult.totalCost, 0);
  $('#receiptLcoe').textContent = `LCOE ${formatMoney(currentResult.lcoe, 3)} / kWh · payback ${currentResult.payback > 30 ? '>30' : formatNumber(currentResult.payback, 1)} yr`;
  $('#receiptModal').classList.remove('is-printing', 'is-visible');
  requestAnimationFrame(() => $('#receiptModal').classList.add('is-printing', 'is-visible'));
  $('#receiptModal').setAttribute('aria-hidden', 'false');
  $('#receiptModal').classList.add('is-visible');
  syncLayers();
  $('.receipt-paper').scrollTop = 0;
  focusLayer($('#receiptModal'));
}

function closeReceipt() {
  if (!$('#receiptModal').classList.contains('is-visible')) return;
  $('#receiptModal').classList.remove('is-visible', 'is-printing');
  $('#receiptModal').setAttribute('aria-hidden', 'true');
  syncLayers();
  restoreFocus(dialogReturnFocus, '#openDashboardBtn');
}

function openWidget(title, bodyHtml) {
  const modal = $('#widgetModal');
  if (!modal) return;
  dialogReturnFocus = document.activeElement;
  $('#widgetTitle').textContent = title;
  $('#widgetBody').innerHTML = bodyHtml;
  modal.classList.add('is-visible');
  modal.setAttribute('aria-hidden', 'false');
  syncLayers();
  modal.querySelector('.widget-close')?.focus({ preventScroll: true });
}

function closeWidget() {
  const modal = $('#widgetModal');
  if (!modal?.classList.contains('is-visible')) return;
  modal.classList.remove('is-visible');
  modal.setAttribute('aria-hidden', 'true');
  syncLayers();
  restoreFocus(dialogReturnFocus, '#openDashboardBtn');
}

function renderCharts(result, comparisons) {
  const peak = formatPower(result.peakPower);
  $('#powerPeak').textContent = `PEAK ${peak.value} ${peak.unit}`;
  const powerSeries = result.powerCurve.map((point) => ({ label: `${String(point.hour).padStart(2, '0')}:00`, value: point.power }));
  const solarSeries = result.powerCurve.map((point) => ({ label: `${String(point.hour).padStart(2, '0')}:00`, value: result.peakPower * (point.irradiance / Math.max(result.peakIrradiance, 1)) * .92 }));
  renderLineChart($('#powerChart'), [{ values: powerSeries, color: result.technology.color, width: 3 }, { values: solarSeries, color: '#63d6df', width: 1.4 }], { height: 250, min: 0, formatValue: (value) => value >= 1000 ? `${Math.round(value / 1000)}M` : `${Math.round(value)}`, label: 'Power output over a representative day' });
  renderLineChart($('#energyChart'), [{ values: result.cumulativeCurve.map((point) => ({ label: point.label, value: point.value })), color: '#f6b73c' }], { height: 190, min: 0, formatValue: (value) => formatEnergy(value).replace(' ', '') });
  renderLineChart($('#efficiencyChart'), [{ values: result.efficiencyCurve, color: '#63d6df' }], { height: 190, min: 0, max: Math.max(35, result.technology.initialEfficiency * 100 + 2), formatValue: (value) => `${Math.round(value)}%` });
  renderLineChart($('#degradationChart'), [{ values: result.degradationCurve, color: '#b49cff' }], { height: 190, min: Math.max(0, Math.min(...result.degradationCurve.map((point) => point.value)) - 3), max: 102, formatValue: (value) => `${Math.round(value)}%` });
  $('#energyBadge').textContent = `${result.duration.name.toUpperCase()} / CAP ${result.technology.lifetime} YR`;
  $('#energyFoot').textContent = formatEnergy(result.lifetimeEnergy);
  $('#efficiencyFoot').textContent = `${formatNumber(result.finalEfficiency * 100, 1)}% final`;
  $('#degradationFoot').textContent = `${formatNumber((1 - result.finalDegradation) * 100, 1)}% lost`;
  $('#powerChartMeta').textContent = `${result.location.name} · ${result.weather.name} · representative hour`; 

  const rows = comparisons.map((item) => ({ label: item.technology.short, value: item.lcoe, color: item.technology.color, display: formatMoney(item.lcoe, 3) }));
  renderComparisonBars($('#comparisonChart'), rows, { label: 'LCOE comparison' });
}

function renderComparison(comparisons) {
  $('#comparisonBadge').textContent = `${comparisons.length} SYSTEM${comparisons.length === 1 ? '' : 'S'}`;
  $('#comparisonTable').innerHTML = `<div class="compare-row header"><span>Technology</span><span>Lifetime</span><span>LCOE</span><span>Degradation</span></div>${comparisons.map((item) => `<div class="compare-row"><strong class="tech-name"><i class="swatch" style="background:${item.technology.color}"></i>${item.technology.short}</strong><span>${formatEnergy(item.lifetimeEnergy)}</span><span>${formatMoney(item.lcoe, 3)}</span><span>${formatNumber((1 - item.finalDegradation) * 100, 1)}%</span></div>`).join('')}`;
}

function renderEconomics(result) {
  renderDonut($('#costDonut'), result.upfrontCost, result.lifetimeOpex);
  $('#costDonutValue').textContent = formatMoney(result.upfrontCost + result.lifetimeOpex, 0);
  $('#costList').innerHTML = `<div class="cost-line"><span>Manufacturing / equipment</span><strong>${formatMoney(result.manufacturingCost)}</strong></div><div class="cost-line"><span>Installation + BOS</span><strong>${formatMoney(result.installationCost)}</strong></div><div class="cost-line"><span>Annual maintenance</span><strong>${formatMoney(result.annualOpex)}/yr</strong></div><div class="cost-line"><span>Lifetime maintenance</span><strong>${formatMoney(result.lifetimeOpex)}</strong></div><div class="cost-line"><span>Tracker energy use</span><strong>${formatNumber(result.trackingEnergyAnnual || 0)} kWh/yr</strong></div><div class="cost-line"><span>Value at ${formatMoney(state.tariff, 2)}/kWh</span><strong>${formatMoney(result.averageAnnual * state.tariff)}/yr</strong></div>`;
  $('#lcoeValue').textContent = formatMoney(result.lcoe, 3);
  $('#co2Value').textContent = `${formatNumber(result.co2 / 1000, 1)} t`;
  $('#householdValue').textContent = formatNumber(result.households, 1);
  $('#landValue').textContent = `${formatNumber(result.landUse, 2)}×`;
  $('#landUnit').textContent = result.deploymentId === 'agri' ? `${Math.round(state.coverage * 100)}% coverage / shared land` : result.deploymentId === 'floating' ? 'water surface index' : result.deploymentId === 'csp' ? 'land intensity index' : 'relative index';
  $('#designNote').textContent = result.contextNote;
}

function updateLiveTelemetry() {
  if (!currentResult) return;
  const horizonHours = DURATIONS[state.duration].days * 24;
  const progress = Math.min(1, simulation.elapsedHours / horizonHours);
  const currentHour = Math.min(23, Math.floor(simulation.elapsedHours % 24));
  const point = currentResult.powerCurve[currentHour] || currentResult.powerCurve[0];
  const power = formatPower(point.power);
  $('#livePower').textContent = power.value;
  $('#livePowerUnit').textContent = power.unit;
  $('#liveIrradiance').textContent = formatNumber(point.irradiance);
  $('#livePanelTemp').textContent = formatNumber(point.panelTemp, 1);
  $('#progressBar').style.width = `${progress * 100}%`;
  $('#progressLabel').textContent = `${Math.round(progress * 100)}%`;
  const status = simulation.running ? `RUNNING · T+${formatNumber(simulation.elapsedHours, 1)} H` : progress >= 1 ? 'HORIZON COMPLETE' : 'READY TO RUN';
  $('#telemetryStatus').textContent = status;
  $('#modelStatus').textContent = simulation.running ? 'SIMULATION ACTIVE' : progress >= 1 ? 'HORIZON COMPLETE' : 'MODEL READY';
  updateScene();
}

function render() {
  const focused = document.activeElement;
  const focusKey = focused?.dataset.tech ? `[data-tech="${focused.dataset.tech}"]`
    : focused?.dataset.compare ? `[data-compare="${focused.dataset.compare}"]` : focused?.id ? `#${focused.id}` : null;
  currentResult = calculateSimulation(state, state.technology);
  comparisonResults = calculateComparison(state, state.selectedTechs);
  refreshStaticInputs();
  renderTechnologyOptions();
  renderComparisonOptions();
  renderDeploymentOptions();
  renderMetrics(currentResult);
  renderCharts(currentResult, comparisonResults);
  renderComparison(comparisonResults);
  renderEconomics(comparisonResults);
  $('#formulaRegistry').innerHTML = FORMULAS.map(([name, formula]) => `<div class="formula-row"><strong>${name}</strong><span>${formula}</span></div>`).join('');
  updateRangeOutputs();
  renderScene();
  updateLiveTelemetry();
  if (focusKey && !focused.isConnected) $(focusKey)?.focus({ preventScroll: true });
  if (!simulation.running) syncRunLabels();
}

function tick(timestamp) {
  if (!simulation.running) return;
  if (!simulation.lastFrame) simulation.lastFrame = timestamp;
  const delta = Math.min(.5, (timestamp - simulation.lastFrame) / 1000);
  simulation.lastFrame = timestamp;
  simulation.elapsedHours += SPEEDS[state.speed].hoursPerSecond * delta;
  const horizonHours = DURATIONS[state.duration].days * 24;
  if (simulation.elapsedHours >= horizonHours) {
    simulation.elapsedHours = horizonHours;
    simulation.running = false;
    $('#simulateLabel').textContent = 'Run again';
    $('#simulateBtn').querySelector('.action-icon').textContent = '↻';
    $('#stageSimulateLabel').textContent = 'Run again';
    $('#stageSimulateIcon').textContent = '↻';
    showToast('Simulation horizon complete. Results are ready to export.');
  }
  updateLiveTelemetry();
  simulation.raf = requestAnimationFrame(tick);
}

function toggleSimulation() {
  if (simulation.running) {
    simulation.running = false;
    $('#simulateLabel').textContent = 'Resume simulation';
    $('#simulateBtn').querySelector('.action-icon').textContent = '▶';
    $('#stageSimulateLabel').textContent = 'Resume model';
    $('#stageSimulateIcon').textContent = '▶';
    updateLiveTelemetry();
    return;
  }
  if (simulation.elapsedHours >= DURATIONS[state.duration].days * 24) simulation.elapsedHours = 0;
  simulation.running = true;
  simulation.lastFrame = 0;
  $('#simulateLabel').textContent = 'Pause simulation';
  $('#simulateBtn').querySelector('.action-icon').textContent = 'Ⅱ';
  $('#stageSimulateLabel').textContent = 'Pause model';
  $('#stageSimulateIcon').textContent = 'Ⅱ';
  simulation.raf = requestAnimationFrame(tick);
}

function restartSimulation() {
  simulation.running = false;
  simulation.elapsedHours = 0;
  simulation.lastFrame = 0;
  if (simulation.raf) cancelAnimationFrame(simulation.raf);
  syncRunLabels();
  updateScene();
  updateLiveTelemetry();
  showToast('Simulation restarted from the beginning. Your settings were kept.');
}

function syncRunLabels() {
  const complete = simulation.elapsedHours >= DURATIONS[state.duration].days * 24;
  const paused = simulation.elapsedHours > 0 && !complete;
  $('#simulateLabel').textContent = complete ? 'Run again' : paused ? 'Resume simulation' : 'Run simulation';
  $('#simulateBtn').querySelector('.action-icon').textContent = complete ? '↻' : '▶';
  $('#stageSimulateLabel').textContent = complete ? 'Run again' : paused ? 'Resume model' : 'Run model';
  $('#stageSimulateIcon').textContent = complete ? '↻' : '▶';
}

function applyPreset(id) {
  state.siteModel = null;
  Object.assign(state, getPreset(id));
  simulation.elapsedHours = 0;
  simulation.running = false;
  if (simulation.raf) cancelAnimationFrame(simulation.raf);
  saveSettings(state);
  render();
  showToast(`${id === 'hk' ? 'Hong Kong rooftop' : id === 'dubai' ? 'Dubai desert CSP' : id === 'floating' ? 'Floating solar in Singapore' : 'Agrivoltaics in rural China'} preset loaded.`);
}

function exportCsv() {
  const rows = [
    ['SolarSim Lab educational estimate'],
    ['Parameter', 'Value'],
    ['Technology', currentResult.technology.name], ['Deployment', currentResult.deployment.name], ['CSP mirror arrangement', state.deployment === 'csp' ? CSP_ARRANGEMENTS[state.cspArrangement || 'tower'].name : 'n/a'], ['Thermal storage (hours)', state.deployment === 'csp' ? state.storage : 'n/a'], ['Surface', state.surface], ['Panel / mirror count', state.panelCount], ['Panel coverage (%)', state.deployment === 'csp' ? 'n/a — CSP uses mirror field' : state.panelCoverage], ['Available field area (m²)', state.fieldArea], ['Location', currentResult.location.name], ['Weather', currentResult.weather.name], ['System size (kW)', state.systemSize], ['Horizon', currentResult.duration.name],
    [], ['Metric', 'Value'], ['Generated energy at current simulation time (kWh)', Math.round(cumulativeEnergyAtElapsed())], ['Power metaphor', energyMetaphor(cumulativeEnergyAtElapsed())], ['Lifetime energy (kWh)', Math.round(currentResult.lifetimeEnergy)], ['Average annual energy (kWh)', Math.round(currentResult.averageAnnual)], ['Final efficiency (%)', (currentResult.finalEfficiency * 100).toFixed(2)], ['Total system cost incl. O&M (USD)', Math.round(currentResult.totalCost)], ['Upfront system cost (USD)', Math.round(currentResult.upfrontCost)], ['Lifetime O&M (USD)', Math.round(currentResult.lifetimeOpex)], ['Cost per watt (USD/W)', currentResult.costPerW.toFixed(3)], ['LCOE (USD/kWh)', currentResult.lcoe.toFixed(4)], ['Simple payback (years)', currentResult.payback.toFixed(2)], ['Capacity factor (%)', (currentResult.capacityFactor * 100).toFixed(2)], ['CO2 avoided (kg)', Math.round(currentResult.co2)], ['Equivalent households', currentResult.households.toFixed(2)],
    [], ['Comparison technology', 'Lifetime energy (kWh)', 'LCOE (USD/kWh)', 'Final degradation loss (%)'],
    ...comparisonResults.map((item) => [item.technology.name, Math.round(item.lifetimeEnergy), item.lcoe.toFixed(4), ((1 - item.finalDegradation) * 100).toFixed(2)])
  ];
  const csv = rows.map((row) => row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a'); link.href = url; link.download = 'solarsim-summary.csv'; link.click(); URL.revokeObjectURL(url);
  showToast('CSV summary downloaded.');
}

function showToast(message) {
  const toast = $('#toast'); toast.textContent = message; toast.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}

applyTheme();
initializeControls();
setupSceneInteractions();
setupWebODMImport();
render();
syncLayers();
if (!localStorage.getItem('solarsim-guide-seen')) requestAnimationFrame(() => openGuide('start'));
