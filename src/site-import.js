// Local mode intentionally targets the user's own connector when the page is
// hosted on GitHub Pages. A build-time VITE_SOL_API_BASE can still override it.
const configuredBase = window.__SOL_API_BASE__ ?? import.meta.env.VITE_SOL_API_BASE;
const apiBase = (configuredBase ?? ((location.hostname === 'localhost' || location.hostname === '127.0.0.1') ? '' : 'http://127.0.0.1:5000')).replace(/\/$/, '');
const MIN_PHOTOS = 5;

async function readJson(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || `Sol service returned HTTP ${response.status}.`);
  return payload;
}

export async function fetchTrustedWeather(payload) {
  const response = await fetch(`${apiBase}/api/weather`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(payload),
    credentials: 'same-origin',
  });
  const result = await readJson(response);
  return result.weather;
}

export function initWebODMImport({ input, button, status, photoList, clearPhotosButton, connectionCard, connectionTitle, connectionDetail, solCheck, webodmCheck, checkButton, onSiteModel, onToast }) {
  let files = [];
  let thumbnails = [];
  let polling = false;

  const revokeThumbnails = () => {
    thumbnails.forEach((url) => { if (url) URL.revokeObjectURL(url); });
    thumbnails = [];
  };

  const renderPhotoList = () => {
    if (!photoList) return;
    photoList.innerHTML = '';
    files.forEach((file, index) => {
      const item = document.createElement('div');
      item.className = 'photo-item';
      const img = document.createElement('img');
      img.className = 'photo-thumb';
      img.loading = 'lazy';
      img.alt = file.name;
      const url = URL.createObjectURL(file);
      thumbnails.push(url);
      img.src = url;
      img.onerror = () => { img.remove(); };
      const name = document.createElement('span');
      name.className = 'photo-name';
      name.textContent = file.name;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'photo-remove';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Remove ${file.name}`);
      remove.addEventListener('click', () => {
        files.splice(index, 1);
        revokeThumbnails();
        renderPhotoList();
        updateButton();
        setStatus(files.length ? `${files.length} photos ready. WebODM will build a 3D surface before estimation.` : 'Select at least 5 overlapping photos.', files.length >= MIN_PHOTOS ? 'ready' : 'warning');
      });
      item.append(img, name, remove);
      photoList.append(item);
    });
    if (clearPhotosButton) clearPhotosButton.style.display = files.length ? '' : 'none';
  };

  const setStatus = (message, kind = '') => {
    status.textContent = message;
    status.dataset.state = kind;
  };

  const updateButton = () => {
    button.disabled = polling;
    button.textContent = polling ? 'Scanning with WebODM…' : files.length ? `Scan ${files.length} photos with WebODM` : 'Import photos for WebODM scan';
  };

  const setConnection = (state, title, detail, checks = {}) => {
    connectionCard?.setAttribute('data-state', state);
    if (connectionTitle) connectionTitle.textContent = title;
    if (connectionDetail) connectionDetail.textContent = detail;
    if (solCheck) solCheck.textContent = `Sol connector · ${checks.sol || 'checking'}`;
    if (webodmCheck) webodmCheck.textContent = `WebODM · ${checks.webodm || 'checking'}`;
  };

  const checkConnection = async () => {
    setConnection('checking', 'Checking your local tools…', `Looking for Sol at ${apiBase || 'this page'} and WebODM behind it.`);
    try {
      const response = await fetch(`${apiBase}/api/health`, { headers: { Accept: 'application/json' } });
      const health = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(health.message || `Sol returned HTTP ${response.status}.`);
      const webodmReady = health.webodmConfigured === true && health.webodm !== 'unavailable';
      setConnection(webodmReady ? 'ready' : 'partial', webodmReady ? 'Local tools are ready' : 'Sol is ready; WebODM needs attention', webodmReady ? 'Photos will be processed on this computer.' : 'Start WebODM and confirm it is available at port 8000.', { sol: 'connected', webodm: webodmReady ? 'ready' : 'not ready' });
      setStatus(webodmReady ? 'Local Sol and WebODM are ready. Select at least five overlapping photos.' : 'Sol is connected, but WebODM is not ready yet. Start WebODM, then refresh this check.', webodmReady ? 'ready' : 'warning');
      return health;
    } catch (error) {
      setConnection('offline', 'Local connector not found', 'Start Sol from integrations/sol, then use Check again. Your photos remain on this computer.', { sol: 'offline', webodm: 'waiting for Sol' });
      setStatus('Start the local Sol connector before importing photos.', 'warning');
      return null;
    }
  };

  input.addEventListener('change', (event) => {
    revokeThumbnails();
    files = [...event.target.files];
    renderPhotoList();
    if (files.length < MIN_PHOTOS) setStatus(`Select at least ${MIN_PHOTOS} overlapping photos. WebODM needs multiple views to estimate dimensions.`, 'warning');
    else setStatus(`${files.length} photos ready. WebODM will build a 3D surface before estimation.`, 'ready');
    updateButton();
  });

  clearPhotosButton?.addEventListener('click', () => {
    revokeThumbnails();
    files = [];
    input.value = '';
    renderPhotoList();
    setStatus('Photos cleared. Select at least 5 overlapping photos.', 'warning');
    updateButton();
  });

  checkButton?.addEventListener('click', checkConnection);

  button.addEventListener('click', async () => {
    if (polling) return;
    if (files.length < MIN_PHOTOS) {
      input.click();
      return;
    }
    polling = true;
    updateButton();
    const runScan = async (profile) => {
      const form = new FormData();
      files.forEach((file) => form.append('images', file, file.name));
      form.append('profile', profile);
      const queued = await readJson(await fetch(`${apiBase}/api/webodm/scan`, { method: 'POST', body: form, credentials: 'same-origin' }));
      const taskId = queued.taskId;
      if (!taskId) throw new Error('WebODM did not return a task ID.');
      setStatus(`WebODM task ${taskId} queued (${profile} settings). Waiting for photogrammetry…`, 'working');
      onToast?.('WebODM scan started. This may take several minutes.');

      for (let attempt = 0; attempt < 600; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        const result = await readJson(await fetch(`${apiBase}/api/webodm/scan/${taskId}`, { credentials: 'same-origin' }));
        if (result.status === 'completed') {
          const webodmResult = result.siteModel?.webodm || {};
          const taskId = webodmResult.taskId || queued?.taskId;
          const modelUrl = `${apiBase}/api/webodm/scan/${taskId}/model`;
          result.siteModel = result.siteModel || {};
          result.siteModel.webodm = { ...webodmResult, taskId, modelUrl, modelEndpoint: `/api/webodm/scan/${taskId}/model` };
          await onSiteModel?.(result.siteModel);
          const estimate = result.siteModel?.estimate || {};
          const site = result.siteModel?.site || {};
          const webodmInfo = result.siteModel?.webodm || {};
          const bounds = result.siteModel?.terrain?.bounds || {};
          const width = Number(site.widthM ?? bounds.widthM);
          const depth = Number(site.depthM ?? bounds.depthM);
          const scaleKnown = estimate.scaleKnown !== false && estimate.usableAreaM2 != null;
          const area = scaleKnown ? Number(estimate.usableAreaM2) : null;
          const panels = scaleKnown ? Number(estimate.panelCount) : null;
          const confidence = Number.isFinite(Number(site.confidence)) ? Number(site.confidence) : null;
          const modelAvailable = Boolean(webodmInfo.modelAsset || webodmInfo.modelUrl);
          const usable = estimate.scanUsable !== false;
          const noUsableScan = !usable && !scaleKnown && !modelAvailable;
          let headline = 'WebODM mapped your roof.';
          let detail = '';
          if (noUsableScan) {
            headline = 'We could not read the roof area from these photos.';
            detail = 'Add one photo that shows all four edges of the roof, then scan again.';
          } else if (scaleKnown && Number.isFinite(area) && Number.isFinite(panels)) {
            detail = `Estimated usable area ${Math.round(area).toLocaleString()} m² · ${panels.toLocaleString()} panels.`;
          } else {
            headline = 'WebODM built a 3D model, but we could not measure the roof area.';
            detail = 'The photos had no scale reference (GPS). Enter the area yourself or add photos with GPS.';
          }
          const parts = [headline, detail];
          if (Number.isFinite(width) && width > 0 && Number.isFinite(depth) && depth > 0) {
            parts.push(`Mapped width ${Math.round(width)} m · depth ${Math.round(depth)} m.`);
          }
          if (confidence != null) {
            parts.push(`Confidence ${Math.round(confidence * 100)}%.`);
          } else {
            parts.push('Confidence not reported by WebODM.');
          }
          if (modelAvailable) {
            parts.push('3D model available.');
          } else {
            parts.push('No 3D model was produced.');
          }
          const stateKind = (noUsableScan || (!scaleKnown && !modelAvailable)) ? 'warning' : (scaleKnown ? 'ready' : 'warning');
          setStatus(`${parts.join(' ')} Review before applying.`, stateKind);
          onToast?.(noUsableScan ? 'WebODM scan finished, but no usable area was found.' : 'WebODM result ready for review.');
          return;
        }
        if (result.status === 'failed' || result.status === 'cancelled') throw new Error(`WebODM task ${result.status}.`);
        setStatus(`WebODM is processing task ${taskId}… (${attempt + 1} checks)`, 'working');
      }
      throw new Error('WebODM is still processing after 30 minutes. Check the WebODM task directly.');
    };
    try {
      try {
        await runScan('high');
      } catch (firstError) {
        onToast?.('High-quality scan failed; retrying with lighter settings.');
        setStatus('High-quality scan failed. Retrying with lighter settings…', 'working');
        await runScan('fallback');
      }
    } catch (error) {
      setStatus(error.message || 'WebODM scan failed.', 'error');
      onToast?.(error.message || 'WebODM scan failed.');
    } finally {
      polling = false;
      updateButton();
    }
  });

  updateButton();
  checkConnection();
  return { getFiles: () => [...files], apiBase, checkConnection };
}
