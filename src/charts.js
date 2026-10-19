const esc = (value) => String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[character]));

function scale(values, min = Math.min(...values), max = Math.max(...values)) {
  const span = max - min || 1;
  return { min, max, point: (value) => (value - min) / span };
}

function gridLines(width, height, left, top, right, bottom, count = 4) {
  const usableHeight = height - top - bottom;
  return Array.from({ length: count + 1 }, (_, index) => {
    const y = top + usableHeight * (index / count);
    return `<line x1="${left}" x2="${width - right}" y1="${y}" y2="${y}" class="chart-grid-line"/>`;
  }).join('');
}

export function renderLineChart(container, series, options = {}) {
  if (!container) return;
  const width = 760;
  const height = options.height || 250;
  const left = 42;
  const right = 18;
  const top = 20;
  const bottom = 28;
  const allValues = series.flatMap((item) => item.values.map((point) => point.value));
  const valueScale = scale(allValues, options.min ?? Math.min(...allValues), options.max ?? Math.max(...allValues));
  const maxLength = Math.max(...series.map((item) => item.values.length), 1);
  const x = (index) => left + (width - left - right) * (maxLength <= 1 ? 0 : index / (maxLength - 1));
  const y = (value) => top + (height - top - bottom) * (1 - valueScale.point(value));
  const labelEvery = Math.max(1, Math.floor(maxLength / 6));
  const paths = series.map((item) => {
    const path = item.values.map((point, index) => `${index === 0 ? 'M' : 'L'} ${x(index).toFixed(1)} ${y(point.value).toFixed(1)}`).join(' ');
    const area = `${path} L ${x(item.values.length - 1)} ${height - bottom} L ${x(0)} ${height - bottom} Z`;
    const dots = item.values.filter((_, index) => index === 0 || index === item.values.length - 1 || index % Math.max(1, Math.ceil(item.values.length / 8)) === 0).map((point, index) => `<circle cx="${x(item.values.indexOf(point))}" cy="${y(point.value)}" r="2.8" fill="${item.color}" class="chart-point"/>`).join('');
    return `<path d="${area}" fill="${item.color}" opacity="${options.areaOpacity ?? 0.06}" class="chart-area"/><path d="${path}" fill="none" stroke="${item.color}" stroke-width="${item.width || 2.5}" stroke-linecap="round" stroke-linejoin="round" class="chart-line"/>${dots}`;
  }).join('');
  const xLabels = (series[0]?.values || []).map((point, index) => index % labelEvery === 0 || index === maxLength - 1 ? `<text x="${x(index)}" y="${height - 8}" text-anchor="middle" class="chart-axis-label">${esc(point.label)}</text>` : '').join('');
  const yLabels = Array.from({ length: 4 }, (_, index) => {
    const value = valueScale.max - (valueScale.max - valueScale.min) * (index / 3);
    return `<text x="${left - 10}" y="${y(value) + 4}" text-anchor="end" class="chart-axis-label">${esc(options.formatValue ? options.formatValue(value) : Math.round(value))}</text>`;
  }).join('');
  container.innerHTML = `<svg class="line-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(options.label || 'Simulation chart')}">${gridLines(width, height, left, top, right, bottom)}${paths}${xLabels}${yLabels}</svg>`;
}

export function renderComparisonBars(container, rows, options = {}) {
  if (!container) return;
  const width = 760;
  const rowHeight = 36;
  const height = Math.max(130, rows.length * rowHeight + 46);
  const left = 142;
  const right = 82;
  const max = Math.max(...rows.map((row) => row.value), 1);
  const scaleValue = (value) => (width - left - right) * value / max;
  const bars = rows.map((row, index) => {
    const y = 18 + index * rowHeight;
    const barWidth = scaleValue(row.value);
    return `<text x="${left - 12}" y="${y + 15}" text-anchor="end" class="bar-label">${esc(row.label)}</text><rect x="${left}" y="${y + 3}" width="${width - left - right}" height="16" rx="3" class="bar-track"/><rect x="${left}" y="${y + 3}" width="${barWidth}" height="16" rx="3" fill="${row.color}" class="bar-fill"/><text x="${Math.min(width - right + 4, left + barWidth + 8)}" y="${y + 15}" class="bar-value">${esc(row.display ?? Math.round(row.value))}</text>`;
  }).join('');
  container.innerHTML = `<svg class="bar-chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(options.label || 'Comparison bars')}">${bars}</svg>`;
}

export function renderDonut(container, moduleCost, opexCost) {
  if (!container) return;
  const total = Math.max(1, moduleCost + opexCost);
  const angle = 360 * moduleCost / total;
  container.style.setProperty('--donut-angle', `${angle}deg`);
  container.style.setProperty('--donut-amber', `${Math.max(0, Math.min(100, moduleCost / total * 100))}%`);
}
