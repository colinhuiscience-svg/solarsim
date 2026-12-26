const SOL_API = 'http://127.0.0.1:5000';

const state = {
  container: null,
  callbacks: {},
  photos: [],
  profile: 'high',
  scanning: false,
  lastResult: null
};

export function webodmProfile() { return state.profile; }
export function getSiteImportSettings() { return state.lastResult?.settings || null; }
export function getSiteImportResult() { return state.lastResult; }

function emitStatus(message, stateName) { state.callbacks.onStatus?.(message, stateName); }
function emitModel(model) { state.callbacks.onModel?.(model); }
function emitResult(result) { state.callbacks.onResult?.(result); }
function emitError(error) { state.callbacks.onError?.(error); }

function el(id) { return state.container?.querySelector(`#${id}`) || document.getElementById(id); }

function renderPhotoList() {
  const list = el('photoList');
  if (!list) return;
  list.innerHTML = '';
  state.photos.forEach((file, index) => {
    const item = document.createElement('li');
    item.className = 'photo-item';
    const name = document.createElement('span');
    name.className = 'photo-name';
    name.textContent = file.name;
    const size = document.createElement('span');
    size.className = 'photo-size';
    size.textContent = `${(file.size / 1024 / 1024).toFixed(1)} MB`;
    const remove = document.createElement('button');
    remove.className = 'photo-remove';
    remove.type = 'button';
    remove.textContent = '×';
    remove.addEventListener('click', () => {
      state.photos.splice(index, 1);
      renderPhotoList();
    });
    item.append(name, size, remove);
    list.append(item);
  });
  const count = el('photoCount');
  if (count) count.textContent = `${state.photos.length} photo${state.photos.length === 1 ? '' : 's'}`;
}

function clearPhotos() {
  state.photos = [];
  renderPhotoList();
}

async function convertHeic(file) {
  try {
    const { default: heic2any } = await import('heic2any');
    const blob = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.92 });
    return new File([blob], file.name.replace(/\.heic$/i, '.jpg'), { type: 'image/jpeg' });
  } catch (error) {
    throw new Error('HEIC conversion failed. Please convert photos to JPEG first.');
  }
}

function isHeic(file) {
  return /\.heic$/i.test(file.name) || file.type === 'image/heic' || file.type === 'image/heif';
}

async function handleFiles(files) {
  const incoming = Array.from(files || []);
  for (const file of incoming) {
    let next = file;
    if (isHeic(file)) {
      try { next = await convertHeic(file); }
      catch (error) { emitError(error); continue; }
    }
    state.photos.push(next);
  }
  renderPhotoList();
}

function buildFormData() {
  const form = new FormData();
  state.photos.forEach((file) => form.append('photos', file));
  form.append('profile', state.profile);
  return form;
}

async function runScan() {
  if (state.scanning || !state.photos.length) return;
  state.scanning = true;
  const scanBtn = el('scanBtn'); if (scanBtn) scanBtn.disabled = true;
  emitStatus('Uploading photos…', 'running');
  try {
    const response = await fetch(`${SOL_API}/scan`, { method: 'POST', body: buildFormData() });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Scan failed (HTTP ${response.status}).`);
    state.lastResult = data;
    emitResult(data);
    if (data.settings) emitModel({ webodm: { modelUrl: data.modelUrl }, ...data.settings });
    emitStatus(data.message || 'Scan complete.', 'ready');
  } catch (error) {
    emitError(error);
  } finally {
    state.scanning = false;
    if (scanBtn) scanBtn.disabled = false;
  }
}

function profileChanged(value) {
  state.profile = value === 'fallback' ? 'fallback' : 'high';
}

export function initSiteImport(container, callbacks) {
  state.container = container;
  state.callbacks = callbacks || {};
  container.innerHTML = `
    <div class="site-import">
      <div class="photo-guide">
        <strong>Photo tips</strong>
        <ul>
          <li>20–60 overlapping photos, 70%+ overlap.</li>
          <li>Fly a grid or orbit pattern; include nadir and oblique shots.</li>
          <li>Avoid motion blur and extreme shadows.</li>
          <li>HEIC photos are converted to JPEG automatically.</li>
        </ul>
      </div>
      <label class="file-picker">
        <input id="photoInput" type="file" accept="image/*,.heic,.heif" multiple />
        <span>Choose photos</span>
      </label>
      <div class="photo-toolbar">
        <span id="photoCount">0 photos</span>
        <button id="clearPhotosBtn" type="button" class="btn secondary small">Clear</button>
      </div>
      <ul id="photoList" class="photo-list"></ul>
      <label class="profile-picker">Quality profile
        <select id="profileSelect">
          <option value="high" selected>High (default)</option>
          <option value="fallback">Fallback (lighter)</option>
        </select>
      </label>
      <button id="scanBtn" type="button" class="btn primary">Scan site</button>
    </div>
  `;
  const input = el('photoInput');
  if (input) input.addEventListener('change', (e) => { handleFiles(e.target.files); e.target.value = ''; });
  const clearBtn = el('clearPhotosBtn'); if (clearBtn) clearBtn.addEventListener('click', clearPhotos);
  const profileSelect = el('profileSelect'); if (profileSelect) profileSelect.addEventListener('change', (e) => profileChanged(e.target.value));
  const scanBtn = el('scanBtn'); if (scanBtn) scanBtn.addEventListener('click', runScan);
  renderPhotoList();
}
