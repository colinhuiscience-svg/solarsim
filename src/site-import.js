// Production should serve Sol behind the same origin. For a separate API host,
// set VITE_SOL_API_BASE at build time or window.__SOL_API_BASE__ at runtime.
const apiBase = (window.__SOL_API_BASE__ ?? import.meta.env.VITE_SOL_API_BASE ?? '').replace(/\/$/, '');
const MIN_PHOTOS = 5;

async function readJson(response) {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.message || `Sol service returned HTTP ${response.status}.`);
  return payload;
}

export function initWebODMImport({ input, button, status, onSiteModel, onToast }) {
  let files = [];
  let polling = false;

  const setStatus = (message, kind = '') => {
    status.textContent = message;
    status.dataset.state = kind;
  };

  const updateButton = () => {
    button.disabled = polling;
    button.textContent = polling ? 'Scanning with WebODM…' : files.length ? `Scan ${files.length} photos with WebODM` : 'Import photos for WebODM scan';
  };

  input.addEventListener('change', (event) => {
    files = [...event.target.files];
    if (files.length < MIN_PHOTOS) setStatus(`Select at least ${MIN_PHOTOS} overlapping photos. WebODM needs multiple views to estimate dimensions.`, 'warning');
    else setStatus(`${files.length} photos ready. WebODM will build a 3D surface before estimation.`, 'ready');
    updateButton();
  });

  button.addEventListener('click', async () => {
    if (polling) return;
    if (files.length < MIN_PHOTOS) {
      input.click();
      return;
    }
    polling = true;
    updateButton();
    try {
      const form = new FormData();
      files.forEach((file) => form.append('images', file, file.name));
      const queued = await readJson(await fetch(`${apiBase}/api/webodm/scan`, { method: 'POST', body: form, credentials: 'same-origin' }));
      const taskId = queued.taskId;
      if (!taskId) throw new Error('WebODM did not return a task ID.');
      setStatus(`WebODM task ${taskId} queued. Waiting for photogrammetry…`, 'working');
      onToast?.('WebODM scan started. This may take several minutes.');

      for (let attempt = 0; attempt < 600; attempt += 1) {
        await new Promise((resolve) => setTimeout(resolve, 3000));
        const result = await readJson(await fetch(`${apiBase}/api/webodm/scan/${taskId}`, { credentials: 'same-origin' }));
        if (result.status === 'completed') {
          onSiteModel(result.siteModel);
          const estimate = result.siteModel?.estimate || {};
          const area = Number(estimate.usableAreaM2);
          const panels = Number(estimate.panelCount);
          const summary = Number.isFinite(area) && Number.isFinite(panels) ? ` Estimated usable area ${Math.round(area).toLocaleString()} m² · ${panels.toLocaleString()} panels.` : '';
          setStatus(`WebODM surface ready.${summary} Review the mapped area and confidence before applying it.`, 'ready');
          onToast?.('WebODM estimate ready for review.');
          polling = false;
          updateButton();
          return;
        }
        if (result.status === 'failed' || result.status === 'cancelled') throw new Error(`WebODM task ${result.status}.`);
        setStatus(`WebODM is processing task ${taskId}… (${attempt + 1} checks)`, 'working');
      }
      throw new Error('WebODM is still processing after 30 minutes. Check the WebODM task directly.');
    } catch (error) {
      setStatus(error.message || 'WebODM scan failed.', 'error');
      onToast?.(error.message || 'WebODM scan failed.');
    } finally {
      polling = false;
      updateButton();
    }
  });

  updateButton();
  return { getFiles: () => [...files], apiBase };
}
