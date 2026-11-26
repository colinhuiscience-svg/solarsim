export const TECHNOLOGIES = {
  tandem: {
    id: 'tandem', name: 'Commercial Tandem Cell', short: 'Commercial tandem',
    type: 'Perovskite–silicon tandem module', initialEfficiency: 0.26, initialLabel: '26% module efficiency',
    lifetime: 25, costPerW: 0.15, degradation: 0.0075, tempCoeff: -0.0029,
    note: 'Higher efficiency; still relatively new technology.', color: '#f6b73c'
  },
  longi: {
    id: 'longi', name: 'LONGi 36.1 Tandem', short: 'LONGi 36.1',
    type: 'Crystalline silicon–perovskite tandem cell concept', initialCellEfficiency: 0.361, moduleDerate: 0.85,
    initialEfficiency: 0.361 * 0.85, initialLabel: '36.1% lab cell × 85% module derate ≈ 30.7%',
    lifetime: 20, costPerW: 0.25, degradation: 0.01, tempCoeff: -0.0027,
    note: 'Laboratory / record-level cell efficiency; not a commercially available module efficiency.', color: '#b49cff', lab: true
  },
  solar: {
    id: 'solar', name: 'Commercial Solar', short: 'Commercial solar',
    type: 'Mainstream monocrystalline silicon PV module', initialEfficiency: 0.21, initialLabel: '21% module efficiency',
    lifetime: 28, costPerW: 0.12, degradation: 0.005, tempCoeff: -0.0035,
    note: 'Mature, reliable, and lower cost.', color: '#63d6df'
  },
  perovskite: {
    id: 'perovskite', name: 'Commercial Perovskite', short: 'Commercial perovskite',
    type: 'Single-junction perovskite module', initialEfficiency: 0.19, initialLabel: '19% module efficiency',
    lifetime: 10, costPerW: 0.20, degradation: 0.02, tempCoeff: -0.0025,
    note: 'Potentially low-cost and lightweight, but stability and lifetime remain major challenges.', color: '#71d39d'
  }
};

export const DEPLOYMENTS = {
  standard: {
    id: 'standard', name: 'Standard rooftop / ground-mount PV', short: 'Standard PV',
    baseFactor: 1, capexMultiplier: 1, opexMultiplier: 1, tempMountFactor: 1,
    description: 'Fixed tilt, standard mounting, baseline performance.',
    note: 'Reference case: fixed tilt and conventional access.'
  },
  agri: {
    id: 'agri', name: 'Agrivoltaics', short: 'Agrivoltaics',
    baseFactor: 0.985, capexMultiplier: 1.12, opexMultiplier: 1.08, tempMountFactor: 0.86,
    description: 'Elevated panels share land with crops; airflow cools the array slightly.',
    note: 'Coverage changes the crop-shading trade-off and land-use efficiency.', coverage: 0.4
  },
  floating: {
    id: 'floating', name: 'Aquavoltaics / floating PV', short: 'Floating PV',
    baseFactor: 1.015, capexMultiplier: 1.18, opexMultiplier: 1.2, tempMountFactor: 0.78,
    description: 'Water cooling adds a small hot-weather bonus with extra maintenance cost.',
    note: 'Risks include waves, corrosion, maintenance access, and environmental considerations.', waterType: 'reservoir'
  },
  csp: {
    id: 'csp', name: 'Concentrated Solar Power (CSP)', short: 'CSP',
    baseFactor: 0.82, capexMultiplier: 2.25, opexMultiplier: 1.65, tempMountFactor: 1.08,
    description: 'Mirrors concentrate direct normal irradiance onto a receiver; storage can shift output after sunset.',
    note: 'CSP is not normal PV: it needs strong direct sunlight, tracking, and a receiver/thermal loop.', storage: 4, csp: true
  }
};

export const CSP_ARRANGEMENTS = {
  tower: { id: 'tower', name: 'Central receiver tower', short: 'Tower / heliostat field', factor: 1, capex: 0, note: 'Radial sun-tracking heliostats focus DNI onto a receiver at the top of a tower.' },
  trough: { id: 'trough', name: 'Parabolic trough', short: 'Parabolic trough rows', factor: .96, capex: .06, note: 'Single-axis tracking curved mirrors focus onto receiver tubes along each trough.' },
  fresnel: { id: 'fresnel', name: 'Linear Fresnel reflector', short: 'Linear Fresnel rows', factor: .88, capex: -.04, note: 'Flat mirror strips track toward elevated linear receivers with compact row spacing.' },
  dish: { id: 'dish', name: 'Dish / engine', short: 'Parabolic dish engines', factor: .91, capex: .12, note: 'Two-axis dishes focus onto a receiver and engine at the focal point.' }
};

export const TRACKING_MODES = {
  fixed: { id: 'fixed', name: 'Fixed tilt', energyGain: 1, capex: 0, opex: 0, energyUse: 0, note: 'Panels hold the chosen installation angle.' },
  single: { id: 'single', name: 'Single-axis tracking', energyGain: 1.18, capex: 0.12, opex: 0.18, energyUse: 0.008, note: 'Panels follow the sun east–west while keeping the selected tilt.' },
  dual: { id: 'dual', name: 'Dual-axis tracking', energyGain: 1.30, capex: 0.28, opex: 0.35, energyUse: 0.015, note: 'Panels follow solar azimuth and elevation for maximum capture.' }
};

const CSP_TECH = {
  id: 'csp', name: 'Concentrated Solar Thermal', short: 'CSP thermal', type: 'Mirrors + receiver + thermal power block', initialEfficiency: .38, initialLabel: '38% solar-to-electric teaching assumption', lifetime: 30, costPerW: .22, degradation: .004, tempCoeff: 0, color: '#f6b73c', note: 'CSP is modeled as a thermal system; PV module technology is not used.'
};

export const LOCATIONS = {
  hongkong: { id: 'hongkong', name: 'Hong Kong', lat: 22.3, lon: 114.2, solarHours: 3.9, resource: 0.86 },
  shanghai: { id: 'shanghai', name: 'Shanghai', lat: 31.2, lon: 121.5, solarHours: 3.6, resource: 0.8 },
  dubai: { id: 'dubai', name: 'Dubai', lat: 25.2, lon: 55.3, solarHours: 6.1, resource: 1.12 },
  london: { id: 'london', name: 'London', lat: 51.5, lon: -0.1, solarHours: 2.7, resource: 0.64 },
  phoenix: { id: 'phoenix', name: 'Phoenix', lat: 33.4, lon: -112.1, solarHours: 6.6, resource: 1.18 },
  singapore: { id: 'singapore', name: 'Singapore', lat: 1.35, lon: 103.8, solarHours: 4.2, resource: 0.9 },
  custom: { id: 'custom', name: 'Custom coordinates', lat: 22.3, lon: 114.2, solarHours: 4.2, resource: 0.92 }
};

export const WEATHER = {
  clear: { name: 'Clear', factor: 1, dni: 1, cloud: 0 },
  partly: { name: 'Partly cloudy', factor: 0.76, dni: 0.58, cloud: 0.24 },
  overcast: { name: 'Overcast', factor: 0.42, dni: 0.18, cloud: 0.58 },
  lightRain: { name: 'Light rain', factor: 0.53, dni: 0.22, cloud: 0.47 },
  heavyRain: { name: 'Heavy rain', factor: 0.24, dni: 0.08, cloud: 0.76 },
  snowy: { name: 'Snowy', factor: 0.31, dni: 0.12, cloud: 0.69 }
};

export const SOILING = {
  none: { name: 'None', loss: 0 }, low: { name: 'Low', loss: 0.02 }, medium: { name: 'Medium', loss: 0.06 }, high: { name: 'High', loss: 0.12 }
};

export const DURATIONS = {
  day: { name: '1 day', days: 1 }, month: { name: '1 month', days: 30 }, year: { name: '1 year', days: 365 }, ten: { name: '10 years', days: 3650 }, twentyfive: { name: '25 years', days: 9125 }, thirty: { name: '30 years', days: 10950 }
};

export const SPEEDS = {
  realtime: { name: 'Real-time', hoursPerSecond: 1 / 3600 }, hour: { name: '1 hour per second', hoursPerSecond: 1 }, day: { name: '1 day per second', hoursPerSecond: 24 }, month: { name: '1 month per second', hoursPerSecond: 720 }
};

export const PRESETS = {
  hk: { technology: 'tandem', deployment: 'standard', location: 'hongkong', season: 'specific', date: '2026-06-21', weather: 'partly', temperature: 28, wind: 4, humidity: 65, soiling: 'medium', altitude: 30, tilt: 23, azimuth: 'south', systemSize: 100, panelCount: 250, duration: 'twentyfive', speed: 'day', systemLoss: 14 },
  dubai: { technology: 'longi', deployment: 'csp', location: 'dubai', season: 'summer', date: '2026-06-21', weather: 'clear', temperature: 42, wind: 5, humidity: 28, soiling: 'high', altitude: 20, tilt: 25, azimuth: 'south', systemSize: 1000, panelCount: 2500, duration: 'twentyfive', speed: 'month', systemLoss: 12, storage: 8 },
  floating: { technology: 'solar', deployment: 'floating', location: 'singapore', season: 'specific', date: '2026-03-20', weather: 'partly', temperature: 31, wind: 3.5, humidity: 82, soiling: 'low', altitude: 0, tilt: 12, azimuth: 'south', systemSize: 500, panelCount: 1250, duration: 'twentyfive', speed: 'day', systemLoss: 13, waterType: 'reservoir', surface: 'water' },
  agri: { technology: 'tandem', deployment: 'agri', location: 'shanghai', season: 'specific', date: '2026-09-22', weather: 'partly', temperature: 24, wind: 4, humidity: 68, soiling: 'low', altitude: 80, tilt: 30, azimuth: 'south', systemSize: 250, panelCount: 625, duration: 'twentyfive', speed: 'day', systemLoss: 14, coverage: 0.4 }
};

export const DEFAULT_SETTINGS = {
  technology: 'tandem', deployment: 'standard', cspArrangement: 'tower', trackingMode: 'fixed', location: 'hongkong', season: 'specific', date: '2026-06-21', latitude: 22.3, longitude: 114.2, weather: 'partly', temperature: 28, wind: 4, humidity: 65, soiling: 'medium', altitude: 30, tilt: 23, azimuth: 'south', azimuthAngle: 180, systemSize: 100, panelCount: 250, panelCoverage: 40, fieldArea: 2500, surface: 'flat', duration: 'twentyfive', speed: 'day', systemLoss: 14, tariff: 0.12, carbon: 0.6, household: 4000, coverage: 0.4, waterType: 'reservoir', storage: 4, selectedTechs: ['tandem', 'longi', 'solar', 'perovskite'], siteModel: null
};

export const FORMULAS = [
  ['Array capacity', 'nameplate kW = panel count × 0.4 kW per educational model panel'],
  ['Surface modifier', 'flat = 1.00×; hilly = 0.94× performance; water = 1.015× performance with higher cost/O&M'],
  ['Solar position', 'sun factor = max(0, sin(elevation)) × daylight / 12'],
  ['Usable irradiance', 'irradiance = 1000 × sun factor × weather × resource × altitude × humidity × orientation'],
  ['Panel temperature', 'Tpanel = Tambient + (irradiance / 1000) × 25 / (wind + 7) × mounting factor'],
  ['Temperature correction', 'ηtemp = ηinitial × [1 + temperature coefficient × (Tpanel − 25°C)]'],
  ['Instantaneous power', 'P = system size × ηtemp × (1 − soiling) × (1 − system losses) × deployment factor'],
  ['CSP thermal mode', 'CSP replaces PV efficiency with a 38% teaching solar-to-electric assumption × arrangement factor × weather DNI; storage dispatches a simplified evening block'],
  ['Degradation', 'ηyear = ηinitial × (1 − annual degradation)^year'],
  ['Lifetime energy', 'sum of representative daily energy across the selected horizon, capped at useful lifetime'],
  ['LCOE', 'LCOE = (upfront cost + lifetime O&M) / lifetime energy'],
  ['Cost breakdown', 'manufacturing = upfront × 72% for PV or 62% for CSP; installation + BOS = remainder'],
  ['Avoided carbon', 'CO₂ avoided = lifetime energy × editable grid carbon intensity'],
  ['Capacity factor', 'average annual energy / (system size × 8760 hours)']
];

const rad = (degrees) => degrees * Math.PI / 180;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const dayOfYear = (dateString, season) => {
  const seasonDays = { spring: 80, summer: 172, autumn: 266, winter: 355 };
  if (season !== 'specific') return seasonDays[season] || 172;
  const date = new Date(`${dateString || '2026-06-21'}T12:00:00`);
  const start = new Date(date.getFullYear(), 0, 0);
  return Math.max(1, Math.floor((date - start) / 86400000));
};

function resolveLocation(settings) {
  if (settings.location === 'custom') return { ...LOCATIONS.custom, lat: Number(settings.latitude), lon: Number(settings.longitude), name: 'Custom coordinates', resource: clamp(1.02 - Math.abs(Number(settings.latitude)) / 120, 0.55, 1.18), solarHours: clamp(5.2 - Math.abs(Number(settings.latitude)) / 20, 2.5, 6.4) };
  return LOCATIONS[settings.location] || LOCATIONS.hongkong;
}

function orientationFactor(settings, lat) {
  const azimuthAngles = { north: 0, east: 90, south: 180, west: 270 };
  const angle = settings.azimuth === 'custom' ? Number(settings.azimuthAngle) : azimuthAngles[settings.azimuth] ?? 180;
  const hemisphereTarget = lat < 0 ? 0 : 180;
  const difference = Math.min(Math.abs(angle - hemisphereTarget), 360 - Math.abs(angle - hemisphereTarget));
  return clamp(1 - difference / 260, 0.68, 1);
}

function tiltFactor(tilt, lat) {
  const target = clamp(Math.abs(lat) * 0.76, 10, 42);
  return clamp(1 - Math.abs(Number(tilt) - target) * 0.006, 0.72, 1);
}

function deploymentDetails(settings, weather) {
  const deployment = DEPLOYMENTS[settings.deployment] || DEPLOYMENTS.standard;
  const surface = settings.surface || 'flat';
  const surfaceFactor = { flat: 1, hilly: 0.94, water: 1.015 }[surface] || 1;
  const surfaceCapex = { flat: 0, hilly: 0.08, water: 0.16 }[surface] || 0;
  const surfaceOpex = { flat: 0, hilly: 0.05, water: 0.12 }[surface] || 0;
  const tracking = TRACKING_MODES[settings.trackingMode] || TRACKING_MODES.fixed;
  if (settings.deployment === 'agri') {
    const coverage = Number(settings.coverage || 0.4);
    return { ...deployment, surface, coverage, tracking, performanceFactor: (deployment.baseFactor - coverage * 0.055) * surfaceFactor, coolingFactor: 0.86, capexMultiplier: deployment.capexMultiplier + coverage * 0.12 + surfaceCapex + tracking.capex, opexMultiplier: deployment.opexMultiplier + coverage * 0.04 + surfaceOpex + tracking.opex, cropImpact: coverage * 58, landUse: 1 + coverage * 1.4, contextNote: `${Math.round(coverage * 100)}% canopy coverage on ${surface} surface; estimated crop-shading impact ${Math.round(coverage * 58)}%. ${tracking.note}` };
  }
  if (settings.deployment === 'floating') {
    const water = settings.waterType || 'reservoir';
    const waterFactor = { pond: 0.99, reservoir: 1.02, coastal: 1.035 }[water] || 1.02;
    const hotBonus = Number(settings.temperature) > 30 ? 0.028 : 0.008;
    return { ...deployment, surface, waterType: water, tracking, performanceFactor: (deployment.baseFactor * waterFactor + hotBonus) * surfaceFactor, coolingFactor: 0.78, capexMultiplier: deployment.capexMultiplier + surfaceCapex + (water === 'coastal' ? 0.08 : 0) + tracking.capex, opexMultiplier: deployment.opexMultiplier + surfaceOpex + (water === 'coastal' ? 0.16 : 0) + tracking.opex, landUse: 1.22, contextNote: `${water[0].toUpperCase() + water.slice(1)} water-body context on ${surface} site surface: water cooling bonus ${Math.round(hotBonus * 100)}% in hot conditions; access and corrosion remain risks. ${tracking.note}` };
  }
  if (settings.deployment === 'csp') {
    const storage = Number(settings.storage || 0);
    const cloudPenalty = weather.dni;
    const arrangement = CSP_ARRANGEMENTS[settings.cspArrangement] || CSP_ARRANGEMENTS.tower;
    return { ...deployment, storage, arrangement: arrangement.id, arrangementFactor: arrangement.factor, performanceFactor: deployment.baseFactor * arrangement.factor * (0.9 + cloudPenalty * 0.1), coolingFactor: 1.08, capexMultiplier: deployment.capexMultiplier + arrangement.capex + storage * 0.07, opexMultiplier: deployment.opexMultiplier + storage * 0.03, landUse: 0.7, contextNote: `${arrangement.name}: ${arrangement.note} ${storage ? `${storage}-hour thermal storage` : 'No thermal storage'}; DNI, tracking, and a thermal receiver are required.` };
  }
  return { ...deployment, surface, tracking, performanceFactor: deployment.baseFactor * surfaceFactor, coolingFactor: 1, capexMultiplier: deployment.capexMultiplier + surfaceCapex + tracking.capex, opexMultiplier: deployment.opexMultiplier + surfaceOpex + tracking.opex, landUse: 1, contextNote: `${surface[0].toUpperCase() + surface.slice(1)} surface: ${deployment.note} ${tracking.note}` };
}

function buildPowerCurve(settings, tech, location, deployment, weather, degradation = 1) {
  const tilt = tiltFactor(settings.tilt, location.lat);
  const orientation = orientationFactor(settings, location.lat);
  const baseResource = location.resource * (Number(settings.altitude) / 30000 + 1) * (1 - Number(settings.humidity) * 0.00035);
  const soilingLoss = SOILING[settings.soiling]?.loss ?? 0.06;
  const lossFactor = 1 - Number(settings.systemLoss) / 100;
  const tempCoeff = tech.tempCoeff;
  const tracking = deployment.tracking || TRACKING_MODES.fixed;
  const raw = [];
  for (let hour = 0; hour < 24; hour += 1) {
    const longitudeShift = ((Number(location.lon) % 15) / 15) * 0.8;
    const sunAngle = Math.PI * (hour - 6 - longitudeShift) / 12;
    const daylight = Math.max(0, Math.sin(sunAngle));
    const seasonal = 0.88 + 0.12 * Math.cos(rad((dayOfYear(settings.date, settings.season) - 172) * 0.98));
    const irradiance = 1000 * daylight * seasonal * weather.factor * baseResource * tilt * orientation;
    const panelTemp = Number(settings.temperature) + (irradiance / 1000) * (25 / (Number(settings.wind) + 7)) * deployment.coolingFactor;
    const temperatureEfficiency = tech.initialEfficiency * (1 + tempCoeff * (panelTemp - 25)) * degradation;
    const weatherConversion = settings.deployment === 'csp' ? weather.dni * 0.96 : 1;
    const systemScale = Number(settings.systemSize);
    const relativePerformance = temperatureEfficiency / tech.initialEfficiency;
    let power = systemScale * (irradiance / 1000) * relativePerformance * weatherConversion * lossFactor * (1 - soilingLoss) * deployment.performanceFactor * tracking.energyGain;
    const trackerEnergy = power * tracking.energyUse;
    power -= trackerEnergy;
    if (settings.deployment === 'csp') power *= 0.82;
    raw.push({ hour, irradiance: Math.round(irradiance), panelTemp, power: Math.max(0, power), grossPower: Math.max(0, power + trackerEnergy), trackerEnergy, efficiency: Math.max(0, temperatureEfficiency) });
  }
  if (settings.deployment === 'csp' && deployment.storage > 0) {
    const daylightEnergy = raw.reduce((sum, point) => sum + point.power, 0);
    const dispatch = Math.min(daylightEnergy * 0.16, Number(settings.systemSize) * deployment.storage * 0.18);
    const available = raw.filter((point) => point.hour >= 11 && point.hour <= 16);
    available.forEach((point) => { point.power = Math.max(0, point.power - dispatch / available.length); });
    const evening = Array.from({ length: deployment.storage }, (_, index) => raw[(19 + index) % 24]);
    evening.forEach((point) => { point.power += dispatch / Math.max(1, evening.length); point.storage = true; });
  }
  return raw;
}

function normalizedHorizon(durationDays, lifetime) {
  const horizonYears = Math.min(durationDays / 365, lifetime);
  if (durationDays <= 30) return Array.from({ length: Math.max(1, Math.round(durationDays)) }, (_, index) => ({ label: `D${index + 1}`, year: Math.min(horizonYears, (index + 1) / 365), fraction: (index + 1) / durationDays }));
  if (durationDays <= 365) return Array.from({ length: 12 }, (_, index) => ({ label: `M${index + 1}`, year: Math.min(horizonYears, (index + 1) / 12), fraction: (index + 1) / 12 }));
  const count = Math.min(30, Math.max(2, Math.ceil(horizonYears)));
  return Array.from({ length: count }, (_, index) => ({ label: `Y${index + 1}`, year: Math.min(horizonYears, index + 1), fraction: Math.min(1, (index + 1) / horizonYears) }));
}

export function calculateSimulation(settings, technologyId = settings.technology) {
  const normalizedSettings = Number(settings.panelCount) > 0 ? { ...settings, systemSize: Number(settings.panelCount) * 0.4 } : settings;
  const tech = normalizedSettings.deployment === 'csp' ? CSP_TECH : (TECHNOLOGIES[technologyId] || TECHNOLOGIES.tandem);
  const location = resolveLocation(normalizedSettings);
  const weather = WEATHER[normalizedSettings.weather] || WEATHER.partly;
  const deployment = deploymentDetails(normalizedSettings, weather);
  const duration = DURATIONS[normalizedSettings.duration] || DURATIONS.twentyfive;
  const horizonDays = duration.days;
  const maxYears = Math.min(horizonDays / 365, tech.lifetime);
  const baseCurve = buildPowerCurve(normalizedSettings, tech, location, deployment, weather, 1);
  const dailyEnergy = baseCurve.reduce((sum, item) => sum + item.power, 0);
  const averagePanelTemp = baseCurve.reduce((sum, point) => sum + point.panelTemp, 0) / baseCurve.length;
  const temperatureFactor = 1 + tech.tempCoeff * (averagePanelTemp - 25);
  const yearlySeries = normalizedHorizon(horizonDays, tech.lifetime);
  const annualEnergy = dailyEnergy * 365;
  const cumulativeCurve = [];
  let cumulative = 0;
  const energySeries = yearlySeries.map((point) => {
    const degradation = Math.pow(1 - tech.degradation, Math.max(0, point.year - 1));
    const periodFraction = horizonDays <= 30 ? 1 / 365 : horizonDays <= 365 ? 1 / 12 : 1;
    const energy = annualEnergy * degradation * periodFraction;
    cumulative += energy;
    cumulativeCurve.push({ label: point.label, value: cumulative });
    return { ...point, value: energy, cumulative };
  });
  const lifetimeEnergy = energySeries.length ? energySeries[energySeries.length - 1].cumulative : 0;
  const finalDegradation = Math.pow(1 - tech.degradation, Math.max(0, maxYears));
  const finalEfficiency = tech.initialEfficiency * finalDegradation * temperatureFactor;
  const costPerW = tech.costPerW * deployment.capexMultiplier;
  const systemWatts = Number(normalizedSettings.systemSize) * 1000;
  const upfrontCost = systemWatts * costPerW;
  const manufacturingShare = normalizedSettings.deployment === 'csp' ? 0.62 : 0.72;
  const manufacturingCost = upfrontCost * manufacturingShare;
  const installationCost = Math.max(0, upfrontCost - manufacturingCost);
  const annualOpex = upfrontCost * 0.012 * deployment.opexMultiplier;
  const lifetimeOpex = annualOpex * maxYears;
  const trackingEnergyAnnual = baseCurve.reduce((sum, item) => sum + item.trackerEnergy, 0) * 365;
  const trackingEnergyLifetime = trackingEnergyAnnual * maxYears;
  const trackingEnergyCost = trackingEnergyLifetime * Number(normalizedSettings.tariff || 0);
  const totalCost = upfrontCost + lifetimeOpex + trackingEnergyCost;
  const lcoe = lifetimeEnergy > 0 ? totalCost / lifetimeEnergy : 0;
  const averageAnnual = maxYears > 0 ? lifetimeEnergy / maxYears : 0;
  const capacityFactor = systemWatts > 0 ? averageAnnual / (Number(normalizedSettings.systemSize) * 8760) : 0;
  const payback = averageAnnual * Number(normalizedSettings.tariff) > 0 ? upfrontCost / (averageAnnual * Number(normalizedSettings.tariff)) : 0;
  const co2 = lifetimeEnergy * Number(normalizedSettings.carbon);
  const households = averageAnnual / Number(normalizedSettings.household);
  const degradationCurve = yearlySeries.map((point) => ({ label: point.label, value: Math.pow(1 - tech.degradation, Math.max(0, point.year)) * 100 }));
  const efficiencyCurve = yearlySeries.map((point) => ({ label: point.label, value: tech.initialEfficiency * temperatureFactor * Math.pow(1 - tech.degradation, Math.max(0, point.year)) * 100 }));
  const powerCurve = baseCurve.map((item) => ({ ...item, power: item.power }));
  return {
    technologyId, technology: tech, deploymentId: settings.deployment, deployment, location, weather, duration, maxYears, panelCount: Number(normalizedSettings.panelCount) || null, mirrorCount: normalizedSettings.deployment === 'csp' ? Number(normalizedSettings.panelCount) || null : null, panelCoverage: Number(normalizedSettings.panelCoverage) || 40, fieldArea: Number(normalizedSettings.fieldArea) || 2500, coverageArea: (Number(normalizedSettings.fieldArea) || 2500) * (Number(normalizedSettings.panelCoverage) || 40) / 100, surface: normalizedSettings.surface || 'flat',
    dailyEnergy, annualEnergy, lifetimeEnergy, averageAnnual, finalEfficiency, finalDegradation, upfrontCost, manufacturingCost, installationCost, annualOpex, lifetimeOpex, trackingEnergyAnnual, trackingEnergyLifetime, trackingEnergyCost, totalCost,
    costPerW, lcoe, capacityFactor, payback, co2, households, powerCurve, energySeries, cumulativeCurve, degradationCurve, efficiencyCurve,
    peakPower: Math.max(...powerCurve.map((point) => point.power)), peakIrradiance: Math.max(...powerCurve.map((point) => point.irradiance)),
    averagePanelTemp,
    cropImpact: deployment.cropImpact || 0, landUse: deployment.landUse || 1,
    trackingMode: normalizedSettings.trackingMode || 'fixed', description: tech.note, contextNote: deployment.contextNote
  };
}

export function calculateComparison(settings, ids = settings.selectedTechs) {
  if (settings.deployment === 'csp') return [calculateSimulation(settings, 'csp')];
  return ids.slice(0, 4).map((id) => calculateSimulation(settings, id));
}

export function getInitialSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem('solarsim-settings'));
    if (saved && typeof saved === 'object') return { ...DEFAULT_SETTINGS, ...saved };
  } catch { /* ignore malformed browser state */ }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(settings) {
  try { localStorage.setItem('solarsim-settings', JSON.stringify(settings)); } catch { /* storage can be unavailable in private contexts */ }
}

export function getPreset(id) {
  return { ...DEFAULT_SETTINGS, ...(PRESETS[id] || {}) };
}

export function formatNumber(value, digits = 0) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(Number.isFinite(value) ? value : 0);
}

export function formatMoney(value, digits = 0) {
  return `$${formatNumber(value, digits)}`;
}

export function formatEnergy(kwh) {
  if (kwh >= 1000000) return `${formatNumber(kwh / 1000000, 2)} GWh`;
  if (kwh >= 1000) return `${formatNumber(kwh / 1000, 1)} MWh`;
  return `${formatNumber(kwh, 0)} kWh`;
}

export function formatPower(kw) {
  if (kw >= 1000) return { value: formatNumber(kw / 1000, 2), unit: 'MW' };
  return { value: formatNumber(kw, 1), unit: 'kW' };
}
