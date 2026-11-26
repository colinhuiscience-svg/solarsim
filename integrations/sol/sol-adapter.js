export function createSolAdapter({ apiBase = '', onStatus = () => {}, onSiteModel = () => {} } = {}) {
  async function analyzeImage(file, { latitude = 22.3, longitude = 114.2, start, end } = {}) {
    if (!(file instanceof File)) throw new TypeError('analyzeImage expects an image File.');
    if (!file.type.startsWith('image/')) throw new TypeError('Choose a JPG, PNG, or WEBP image.');
    const form = new FormData();
    form.append('image', file, file.name || 'site-image');
    form.append('latitude', String(latitude));
    form.append('longitude', String(longitude));
    if (start) form.append('start', start);
    if (end) form.append('end', end);
    onStatus('Uploading site image for analysis…');
    const response = await fetch(`${apiBase}/api/analyze`, { method: 'POST', body: form, credentials: 'same-origin' });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || payload.status !== 'success') throw new Error(payload.message || `Sol API failed with HTTP ${response.status}.`);
    if (!payload.siteModel || payload.siteModel.schemaVersion !== 1) throw new Error('Sol returned an unsupported site-model schema.');
    onSiteModel(payload.siteModel);
    onStatus('Site analysis complete. Review dimensions and confidence before using it for estimates.');
    return payload.siteModel;
  }

  return { analyzeImage };
}
