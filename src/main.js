import './styles.css';
import {
  TECHNOLOGIES, DEPLOYMENTS, LOCATIONS, WEATHER, SOILING, DURATIONS, SPEEDS, FORMULAS,
  DEFAULT_SETTINGS, calculateSimulation, calculateComparison, getInitialSettings, saveSettings,
  getPreset, formatNumber, formatMoney, formatEnergy, formatPower
} from './model.js';
import { renderLineChart, renderComparisonBars, renderDonut } from './charts.js';

const $ = (selector) => document.querySelector(selector);
const state = getInitialSettings();
const simulation = { running: false, elapsedHours: 0, lastFrame: 0, raf: null };
const scene = { panX: 0, panY: 0, scale: 1, dragging: false, lastX: 0, lastY: 0 };
let currentResult;
let comparisonResults;
let toastTimer;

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
    altitude: state.altitude, tilt: state.tilt, azimuth: state.azimuth, azimuthAngle: state.azimuthAngle, surface: state.surface, panelCoverage: state.panelCoverage, panelCount: state.panelCount, fieldArea: state.fieldArea, systemSize: state.systemSize,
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
  $('#customLocation').classList.toggle('hidden', state.location !== 'custom');
  $('#specificDateWrap').classList.toggle('hidden', state.season !== 'specific');
  $('#customAzimuth').classList.toggle('hidden', state.azimuth !== 'custom');
}

function renderTechnologyOptions() {
  $('#technologyOptions').innerHTML = Object.values(TECHNOLOGIES).map((tech) => `
    <button class="option-card${state.technology === tech.id ? ' active' : ''}" type="button" data-tech="${tech.id}" aria-pressed="${state.technology === tech.id}">
      <span class="radio" aria-hidden="true"></span><span><strong>${tech.name}</strong><small>${tech.initialLabel}</small></span>
    </button>`).join('');
  $('#technologyNote').textContent = TECHNOLOGIES[state.technology].note;
  $('#technologyOptions').querySelectorAll('[data-tech]').forEach((button) => button.addEventListener('click', () => {
    state.technology = button.dataset.tech;
    if (!state.selectedTechs.includes(state.technology)) state.selectedTechs = [...state.selectedTechs, state.technology].slice(-4);
    saveSettings(state);
    render();
  }));
}

function renderComparisonOptions() {
  $('#comparisonOptions').innerHTML = Object.values(TECHNOLOGIES).map((tech) => `
    <label class="check-row"><input type="checkbox" data-compare="${tech.id}" ${state.selectedTechs.includes(tech.id) ? 'checked' : ''} /><span>${tech.short}</span><span class="swatch" style="background:${tech.color}"></span></label>`).join('');
  $('#compareCount').textContent = `${state.selectedTechs.length} / 4`;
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
    target.innerHTML = `<div class="conditional-panel"><strong>DIRECT NORMAL IRRADIANCE / DNI</strong><p>CSP concentrates direct sunlight onto a receiver. Cloudy conditions reduce DNI sharply; thermal storage can dispatch simplified output after sunset.</p><label class="field-label" for="storage">Thermal storage</label><select id="storage" class="select-control"><option value="0">None</option><option value="4">4 hours</option><option value="8">8 hours</option></select></div>`;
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
    ['altitude', 'altitude', Number], ['tilt', 'tilt', Number], ['azimuth', 'azimuth', String], ['azimuthAngle', 'azimuthAngle', Number], ['surface', 'surface', String], ['panelCoverage', 'panelCoverage', Number], ['panelCount', 'panelCount', Number], ['fieldArea', 'fieldArea', Number],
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
    });
  });
  $('#deployment').addEventListener('change', (event) => { state.deployment = event.target.value; saveSettings(state); render(); });
  $('#resetBtn').addEventListener('click', () => { Object.assign(state, DEFAULT_SETTINGS, { selectedTechs: [...DEFAULT_SETTINGS.selectedTechs] }); simulation.elapsedHours = 0; simulation.running = false; saveSettings(state); render(); showToast('Defaults restored.'); });
  $('#simulateBtn').addEventListener('click', toggleSimulation);
  $('#stageSimulateBtn').addEventListener('click', toggleSimulation);
  $('#openControlsBtn').addEventListener('click', () => toggleDrawer('controls'));
  $('#openDashboardBtn').addEventListener('click', () => toggleDrawer('dashboard'));
  $('#closeControlsBtn').addEventListener('click', () => toggleDrawer('controls', false));
  $('#closeDashboardBtn').addEventListener('click', () => toggleDrawer('dashboard', false));
  $('#exportBtn').addEventListener('click', exportCsv);
  $('#helpBtn').addEventListener('click', () => $('#assumptions').scrollIntoView({ behavior: 'smooth', block: 'start' }));
  document.querySelectorAll('[data-preset]').forEach((button) => button.addEventListener('click', () => applyPreset(button.dataset.preset)));
  document.addEventListener('keydown', (event) => { if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') toggleSimulation(); if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); toggleDrawer('controls'); } });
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
  drawer.classList.toggle('is-open', next);
  if (next) other.classList.remove('is-open');
  document.body.classList.toggle('drawer-open', next);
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
  const world = $('#worldLayer');
  if (!world || !currentResult) return;
  world.setAttribute('transform', `translate(${scene.panX.toFixed(1)} ${scene.panY.toFixed(1)}) scale(${scene.scale.toFixed(2)})`);
  const horizonHours = DURATIONS[state.duration].days * 24;
  const progress = Math.min(1, simulation.elapsedHours / horizonHours);
  const isPreview = simulation.elapsedHours === 0 && !simulation.running;
  const hour = isPreview ? 10 : simulation.elapsedHours % 24;
  const daylightT = Math.max(0, Math.min(1, (hour - 6) / 12));
  const sunX = isPreview ? 600 : 150 + 900 * daylightT;
  const sunY = isPreview ? 340 : 370 - 275 * Math.sin(Math.PI * daylightT);
  $('#sunGroup').setAttribute('transform', `translate(${(sunX - 210).toFixed(1)} ${(sunY - 235).toFixed(1)})`);
  const coverage = Math.max(5, Math.min(100, Number(state.panelCoverage) || 40));
  const areaScale = Math.max(.72, Math.min(1.3, Math.sqrt((Number(state.fieldArea) || 2500) / 2500)));
  const coverageScale = (0.68 + coverage / 100 * 0.48) * areaScale;
  $('#coverageGlow').setAttribute('transform', `translate(${600 - 600 * coverageScale} ${560 - 560 * coverageScale}) scale(${coverageScale})`);
  $('#coveragePlate').setAttribute('transform', `translate(${600 - 600 * coverageScale} ${560 - 560 * coverageScale}) scale(${coverageScale})`);
  $('#coverageGrid').setAttribute('transform', `translate(${600 - 600 * coverageScale} ${560 - 560 * coverageScale}) scale(${coverageScale})`);
  const surface = currentResult.deployment.surface || state.surface || 'flat';
  $('#surfaceContour').setAttribute('d', surface === 'hilly' ? 'M250 650 Q430 560 620 645 T960 620' : surface === 'water' ? 'M250 650 Q600 620 960 650' : 'M250 650 Q600 590 960 650');
  $('#surfaceContour').setAttribute('stroke', surface === 'water' ? '#63d6df' : '#71d39d');
  $('#coverageGlow').setAttribute('fill', surface === 'water' ? '#174c5b' : 'url(#panelGradient)');
  const roundedHour = Math.floor(hour);
  const minutes = Math.floor((hour - roundedHour) * 60);
  $('#sceneClock').textContent = `${String(roundedHour).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  $('#sceneStatus').textContent = simulation.running ? 'MODEL RUNNING' : progress >= 1 ? 'HORIZON COMPLETE' : 'MODEL READY';
  $('#sceneConfig').textContent = `${currentResult.technology.short} · ${surface} · ${formatNumber(state.panelCount)} panels`;
  $('#sceneReadout').textContent = currentResult.technology.short;
  $('#sceneLocation').textContent = `${surface} · ${formatNumber(currentResult.coverageArea)} m² active coverage`;
  const cumulative = cumulativeEnergyAtElapsed();
  $('#sceneEnergy').textContent = formatEnergy(cumulative);
  $('#sceneMetaphor').textContent = energyMetaphor(cumulative);
  $('#zoomResetBtn').textContent = `${Math.round(scene.scale * 100)}%`;
}

function setupSceneInteractions() {
  const viewport = $('#sceneViewport');
  if (!viewport) return;
  viewport.addEventListener('pointerdown', (event) => { if (event.target.closest('button')) return; scene.dragging = true; scene.lastX = event.clientX; scene.lastY = event.clientY; viewport.setPointerCapture(event.pointerId); viewport.classList.add('is-dragging'); });
  viewport.addEventListener('pointermove', (event) => { if (!scene.dragging) return; scene.panX += (event.clientX - scene.lastX) / scene.scale; scene.panY += (event.clientY - scene.lastY) / scene.scale; scene.lastX = event.clientX; scene.lastY = event.clientY; updateScene(); });
  const endDrag = (event) => { scene.dragging = false; viewport.classList.remove('is-dragging'); if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId); };
  viewport.addEventListener('pointerup', endDrag); viewport.addEventListener('pointercancel', endDrag);
  viewport.addEventListener('wheel', (event) => { event.preventDefault(); scene.scale = Math.max(.72, Math.min(1.9, scene.scale * (event.deltaY > 0 ? .9 : 1.1))); updateScene(); }, { passive: false });
  $('#zoomInBtn').addEventListener('click', () => { scene.scale = Math.min(1.9, scene.scale * 1.15); updateScene(); });
  $('#zoomOutBtn').addEventListener('click', () => { scene.scale = Math.max(.72, scene.scale / 1.15); updateScene(); });
  $('#zoomResetBtn').addEventListener('click', () => { scene.scale = 1; scene.panX = 0; scene.panY = 0; updateScene(); });
}

function energyParts(kwh) {
  if (kwh >= 1000000) return { value: formatNumber(kwh / 1000000, 2), unit: 'GWh' };
  if (kwh >= 1000) return { value: formatNumber(kwh / 1000, 1), unit: 'MWh' };
  return { value: formatNumber(kwh, 0), unit: 'kWh' };
}

function metric(label, value, unit, tone = '') { return `<div class="metric-card ${tone}"><span class="metric-label">${label}</span><strong class="metric-value">${value}</strong><span class="metric-unit">${unit}</span></div>`; }

function renderMetrics(result) {
  const lifetime = energyParts(result.lifetimeEnergy);
  const annual = energyParts(result.averageAnnual);
  const payback = result.payback > 30 ? '>30' : formatNumber(result.payback, 1);
  $('#metrics').innerHTML = [
    metric('Lifetime energy', lifetime.value, lifetime.unit, 'accent'),
    metric('Average annual energy', annual.value, `${annual.unit} / year`),
    metric('Final efficiency', formatNumber(result.finalEfficiency * 100, 1), '%', 'cyan'),
    metric('Total system cost', formatMoney(result.totalCost), 'USD incl. O&M', 'accent'),
    metric('Cost per watt', formatMoney(result.costPerW, 2), 'USD / W'),
    metric('LCOE', formatMoney(result.lcoe, 3), 'USD / kWh', 'cyan'),
    metric('Simple payback', payback, 'years', result.payback <= 10 ? 'good' : ''),
    metric('Capacity factor', formatNumber(result.capacityFactor * 100, 1), '% of nameplate', 'good')
  ].join('');
  $('#modelTag').textContent = `${result.technology.short.toUpperCase()} · ${result.deployment.short.toUpperCase()}`;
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
  $('#costList').innerHTML = `<div class="cost-line"><span>Module + BOS</span><strong>${formatMoney(result.upfrontCost)}</strong></div><div class="cost-line"><span>Annual O&M</span><strong>${formatMoney(result.annualOpex)}/yr</strong></div><div class="cost-line"><span>Lifetime O&M</span><strong>${formatMoney(result.lifetimeOpex)}</strong></div><div class="cost-line"><span>Value at ${formatMoney(state.tariff, 2)}/kWh</span><strong>${formatMoney(result.averageAnnual * state.tariff)}/yr</strong></div>`;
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
  currentResult = calculateSimulation(state, state.technology);
  comparisonResults = calculateComparison(state, state.selectedTechs);
  refreshStaticInputs();
  renderTechnologyOptions();
  renderComparisonOptions();
  renderDeploymentOptions();
  renderMetrics(currentResult);
  renderCharts(currentResult, comparisonResults);
  renderComparison(comparisonResults);
  renderEconomics(currentResult);
  $('#formulaRegistry').innerHTML = FORMULAS.map(([name, formula]) => `<div class="formula-row"><strong>${name}</strong><span>${formula}</span></div>`).join('');
  updateRangeOutputs();
  renderScene();
  updateLiveTelemetry();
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

function applyPreset(id) {
  Object.assign(state, getPreset(id));
  simulation.elapsedHours = 0;
  simulation.running = false;
  saveSettings(state);
  render();
  showToast(`${id === 'hk' ? 'Hong Kong rooftop' : id === 'dubai' ? 'Dubai desert CSP' : id === 'floating' ? 'Floating solar in Singapore' : 'Agrivoltaics in rural China'} preset loaded.`);
}

function exportCsv() {
  const rows = [
    ['SolarSim Lab educational estimate'],
    ['Parameter', 'Value'],
    ['Technology', currentResult.technology.name], ['Deployment', currentResult.deployment.name], ['Surface', state.surface], ['Panel count', state.panelCount], ['Panel coverage (%)', state.panelCoverage], ['Available field area (m²)', state.fieldArea], ['Location', currentResult.location.name], ['Weather', currentResult.weather.name], ['System size (kW)', state.systemSize], ['Horizon', currentResult.duration.name],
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

initializeControls();
setupSceneInteractions();
render();
