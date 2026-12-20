/* ============================================================
   Photo Studio (PhotoArm) — Vanilla JS
   ============================================================ */

/* ⚠️ ВСТАВЬТЕ ВАШ URL Google Apps Script здесь (как в старом коде) */
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbz_REPLACE_ME/exec';

/* ---------- КОНСТАНТЫ ---------- */
const MAX_PHOTOS = 15;
const SNAP_GAP = 8;
const SNAP_THRESHOLD = 22;
const FRAME_WIDTH = 14;

const ASPECTS = {
  '1:1':  { w: 1, h: 1 },
  '4:5':  { w: 4, h: 5 },
  '9:16': { w: 9, h: 16 },
  '3:4':  { w: 3, h: 4 },
  '16:9': { w: 16, h: 9 },
};

const FILTERS = {
  none:     'none',
  bw:       'grayscale(1) contrast(1.08)',
  warm:     'saturate(1.25) sepia(0.15) brightness(1.05)',
  film:     'sepia(0.28) contrast(1.12) saturate(0.9)',
  contrast: 'contrast(1.35) saturate(1.1)',
  vintage:  'sepia(0.42) contrast(0.92) brightness(1.06) saturate(0.78)',
};

const FILTER_LABELS = {
  none: 'Оригинал', bw: 'Ч/Б', warm: 'Тёплый',
  film: 'Плёнка', contrast: 'Контраст', vintage: 'Винтаж',
};

const TEMPLATES = {
  polaroid: { label: 'Polaroid', color: '#ffffff', frameColor: '#ffffff', accent: '#ffffff' },
  gold:     { label: 'Gold',     color: '#1a1208', frameColor: '#d4af37', accent: '#d4af37' },
  film:     { label: 'Film',     color: '#0a0a0a', frameColor: '#1a1a1a', accent: '#222' },
  blur:     { label: 'Blur',     color: '#000',    frameColor: '#ffffff', accent: '#ffffff' },
  minimal:  { label: 'Minimal',  color: '#ffffff', frameColor: '#ffffff', accent: '#e5e7eb' },
  custom:   { label: 'Своя PNG', color: '#000',    frameColor: '#ffffff', accent: '#ffffff' },
};

/* ---------- TELEGRAM ---------- */
const tg = window.Telegram?.WebApp || null;
function tgInit() {
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    tg.disableVerticalSwipes?.();
  } catch (e) {}
}

/* ---------- STATE ---------- */
const state = {
  photos: [],
  selectedId: null,
  mode: 'collage',
  aspect: '1:1',
  template: 'polaroid',
  gap: 10,
  padding: 24,
  radius: 8,
  theme: 'dark',
  customFrameImg: null,
  customHole: null,
  customHoleCanvas: null,
};

/* ---------- HISTORY ---------- */
let history = [];
let historyIndex = -1;

function snapshotState() {
  return {
    photos: state.photos.map(p => ({ ...p })),
    selectedId: state.selectedId,
    mode: state.mode,
    aspect: state.aspect,
    template: state.template,
    gap: state.gap,
    padding: state.padding,
    radius: state.radius,
    customFrameImg: state.customFrameImg,
    customHole: state.customHole,
    customHoleCanvas: state.customHoleCanvas,
  };
}
function restoreState(snap) {
  state.photos = snap.photos.map(p => ({ ...p }));
  state.selectedId = snap.selectedId;
  state.mode = snap.mode;
  state.aspect = snap.aspect;
  state.template = snap.template;
  state.gap = snap.gap;
  state.padding = snap.padding;
  state.radius = snap.radius;
  state.customFrameImg = snap.customFrameImg;
  state.customHole = snap.customHole;
  state.customHoleCanvas = snap.customHoleCanvas;
  updateCanvasResolution();
  layoutCanvas();
  autoArrangePhotos();
  renderAll();
  syncUIFromState();
  renderThumbnails();
  updateHistoryButtons();
}
function pushHistory() {
  history = history.slice(0, historyIndex + 1);
  history.push(snapshotState());
  if (history.length > 30) history.shift();
  historyIndex = history.length - 1;
  updateHistoryButtons();
}
function undo() {
  if (historyIndex > 0) {
    historyIndex--;
    restoreState(history[historyIndex]);
  }
}
function redo() {
  if (historyIndex < history.length - 1) {
    historyIndex++;
    restoreState(history[historyIndex]);
  }
}
function updateHistoryButtons() {
  document.getElementById('undoBtn').disabled = historyIndex <= 0;
  document.getElementById('redoBtn').disabled = historyIndex >= history.length - 1;
}

/* ---------- CANVAS & SCRATCH ---------- */
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const _frameMask = document.createElement('canvas');
const _frameMaskCtx = _frameMask.getContext('2d');
const _blurScratch = document.createElement('canvas');
_blurScratch.width = 96;
_blurScratch.height = 96;
const _blurScratchCtx = _blurScratch.getContext('2d');

/* ---------- УТИЛИТЫ ---------- */
const $ = (id) => document.getElementById(id);
const uid = () => Math.random().toString(36).slice(2, 9);

function roundRectPath(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Image load error'));
    img.src = src;
  });
}

async function fileToImage(file) {
  try {
    const url = URL.createObjectURL(file);
    const img = await loadImage(url);
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('empty image');
    return img;
  } catch (e) {
    const dataUrl = await new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(fr.result);
      fr.onerror = () => reject(new Error('FileReader error'));
      fr.readAsDataURL(file);
    });
    const img = await loadImage(dataUrl);
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('empty image');
    return img;
  }
}

function getPhotoW(p) { return p.baseW * p.scale; }
function getPhotoH(p) { return p.baseH * p.scale; }

function selectedPhoto() {
  return state.photos.find(p => p.id === state.selectedId) || null;
}

/* ---------- CANVAS RESOLUTION ---------- */
function updateCanvasResolution() {
  const { w: aw, h: ah } = ASPECTS[state.aspect];
  const maxDim = 1080;
  let nw, nh;
  if (aw >= ah) {
    nw = maxDim;
    nh = Math.round(maxDim * ah / aw);
  } else {
    nh = maxDim;
    nw = Math.round(maxDim * aw / ah);
  }
  if (canvas.width !== nw || canvas.height !== nh) {
    canvas.width = nw;
    canvas.height = nh;
  }
}

function layoutCanvas() {
  const wrap = $('canvasWrap');
  const rect = wrap.getBoundingClientRect();
  if (rect.width < 10 || rect.height < 10) {
    // Layout ещё не пересчитан (например, только что показали editor). Пробуем после RAF.
    requestAnimationFrame(() => {
      const r2 = wrap.getBoundingClientRect();
      if (r2.width >= 10 && r2.height >= 10) {
        layoutCanvas();
        renderAll();
      }
    });
    return;
  }
  const { w: aw, h: ah } = ASPECTS[state.aspect];
  const aspect = aw / ah;
  let dw = rect.width;
  let dh = dw / aspect;
  if (dh > rect.height) {
    dh = rect.height;
    dw = dh * aspect;
  }
  canvas.style.width = dw + 'px';
  canvas.style.height = dh + 'px';
}

/* ---------- ТЕМА ---------- */
function applyTheme(theme) {
  state.theme = theme;
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  const bg = theme === 'dark' ? '#0f172a' : '#f1f5f9';
  if (meta) meta.setAttribute('content', bg);
  if (tg) {
    try {
      tg.setHeaderColor(bg);
      tg.setBackgroundColor(bg);
    } catch (e) {}
  }
}

/* ---------- ЗАГРУЗКА ФОТО ---------- */
async function addFiles(fileList) {
  const rawFiles = Array.from(fileList || []);
  if (!rawFiles.length) return;

  // Не отбрасываем файлы с пустым MIME (баг Android WebView)
  const files = rawFiles.filter((f) => {
    if (!f) return false;
    if (f.type && f.type.startsWith('image/')) return true;
    if (!f.type || f.type === 'application/octet-stream') return true;
    return /\.(jpe?g|png|webp|gif|bmp|heic|heif|avif)$/i.test(f.name || '');
  });

  if (!files.length) {
    toast('Выберите изображение (JPG/PNG)');
    $('fileInput').value = '';
    return;
  }

  const remaining = MAX_PHOTOS - state.photos.length;
  if (remaining <= 0) {
    toast('Максимум 15 фото');
    $('fileInput').value = '';
    return;
  }

  const toAdd = files.slice(0, remaining);
  let added = 0;

  for (const file of toAdd) {
    try {
      const img = await fileToImage(file);
      state.photos.push({
        id: uid(),
        img,
        baseW: img.naturalWidth,
        baseH: img.naturalHeight,
        x: 0, y: 0,
        scale: 1,
        rotation: 0,
        flipX: false,
        filter: 'none',
        fit: 'cover',
        lastScale: 1,
      });
      added++;
    } catch (err) {
      console.warn('[PhotoArm] load fail:', file?.name, err);
    }
  }

  $('fileInput').value = '';

  console.log('[PhotoArm] added:', added, 'total:', state.photos.length);

  if (!added) {
    toast('Не удалось открыть фото');
    return;
  }

  // Показать редактор, если скрыт, и ДОЖДАТЬСЯ пересчёта layout
  const needShow = $('editor').classList.contains('hidden');
  if (needShow) {
    $('emptyState').classList.add('hidden');
    $('editor').classList.remove('hidden');
    // два RAF надёжнее одного — гарантирует, что layout применён
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  }

  // ВАЖНО: порядок — сначала резолюция и layout, потом раскладка и рендер
  updateCanvasResolution();
  layoutCanvas();
  autoArrangePhotos();
  renderAll();
  renderThumbnails();
  syncUIFromState();
  pushHistory();
}

/* ---------- АВТО-РАСКЛАДКА ---------- */
function gridFor(n) {
  if (n <= 1) return [1, 1];
  if (n === 2) return [2, 1];
  if (n === 3) return [3, 1];
  if (n === 4) return [2, 2];
  if (n <= 6) return [3, 2];
  if (n <= 9) return [3, 3];
  if (n <= 12) return [4, 3];
  return [5, 3];
}

function getCollageCell(index) {
  const n = state.photos.length;
  const [cols, rows] = gridFor(n);
  const pad = state.padding;
  const gap = state.gap;
  const availW = canvas.width - 2 * pad - (cols - 1) * gap;
  const availH = canvas.height - 2 * pad - (rows - 1) * gap;
  const cellW = availW / cols;
  const cellH = availH / rows;
  const col = index % cols;
  const row = Math.floor(index / cols);
  return {
    x: pad + col * (cellW + gap),
    y: pad + row * (cellH + gap),
    w: cellW,
    h: cellH,
  };
}

function coverFitSize(img, boxW, boxH) {
  const ir = img.naturalWidth / img.naturalHeight;
  const cr = boxW / boxH;
  let w, h;
  if (ir > cr) { h = boxH; w = h * ir; }
  else { w = boxW; h = w / ir; }
  return { w, h };
}
function containFitSize(img, boxW, boxH) {
  const ir = img.naturalWidth / img.naturalHeight;
  const cr = boxW / boxH;
  let w, h;
  if (ir > cr) { w = boxW; h = w / ir; }
  else { h = boxH; w = h * ir; }
  return { w, h };
}

function autoArrangePhotos() {
  const n = state.photos.length;
  if (!n) return;

  let hole = state.customHoleCanvas;

  for (let i = 0; i < n; i++) {
    const p = state.photos[i];

    if (state.mode === 'collage') {
      const cell = getCollageCell(i);
      let size;
      if (p.fit === 'cover') size = coverFitSize(p.img, cell.w, cell.h);
      else size = containFitSize(p.img, cell.w, cell.h);
      p.baseW = size.w;
      p.baseH = size.h;
      p.x = cell.x + cell.w / 2;
      p.y = cell.y + cell.h / 2;
      p.scale = 1;
      p.lastScale = 1;
      p.rotation = 0;
    } else {
      const [cols, rows] = gridFor(n);
      const pad = state.padding + 12;
      const gap = state.gap + 12;
      const availW = canvas.width - 2 * pad - (cols - 1) * gap;
      const availH = canvas.height - 2 * pad - (rows - 1) * gap;
      const cellW = availW / cols;
      const cellH = availH / rows;
      const col = i % cols;
      const row = Math.floor(i / cols);
      const size = containFitSize(p.img, cellW * 0.92, cellH * 0.92);

      p.baseW = size.w;
      p.baseH = size.h;
      p.x = pad + col * (cellW + gap) + cellW / 2;
      p.y = pad + row * (cellH + gap) + cellH / 2;
      p.scale = 1;
      p.lastScale = 1;
      p.rotation = 0;
    }
  }

  if (hole && state.template === 'custom') {
    const [cols, rows] = gridFor(n);
    const gap = state.gap;
    const cw = (hole.w - (cols - 1) * gap) / cols;
    const ch = (hole.h - (rows - 1) * gap) / rows;
    for (let i = 0; i < n; i++) {
      const p = state.photos[i];
      const col = i % cols;
      const row = Math.floor(i / cols);
      const size = containFitSize(p.img, cw * 0.95, ch * 0.95);
      p.baseW = size.w;
      p.baseH = size.h;
      p.x = hole.x + col * (cw + gap) + cw / 2;
      p.y = hole.y + row * (ch + gap) + ch / 2;
      p.scale = 1;
      p.lastScale = 1;
    }
  }
}

/* ---------- PNG-РАМКА: ПОИСК ОКНА ---------- */
function detectTransparentHole(img) {
  const maxSide = 400;
  let sw = img.naturalWidth, sh = img.naturalHeight;
  const scale = Math.min(1, maxSide / Math.max(sw, sh));
  const cw = Math.max(1, Math.round(sw * scale));
  const ch = Math.max(1, Math.round(sh * scale));
  const c = document.createElement('canvas');
  c.width = cw; c.height = ch;
  const cx = c.getContext('2d');
  cx.drawImage(img, 0, 0, cw, ch);
  const data = cx.getImageData(0, 0, cw, ch).data;
  let minX = cw, minY = ch, maxX = 0, maxY = 0, found = false;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const a = data[(y * cw + x) * 4 + 3];
      if (a < 128) {
        found = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (!found) return null;
  return {
    x: minX / scale,
    y: minY / scale,
    w: (maxX - minX + 1) / scale,
    h: (maxY - minY + 1) / scale,
  };
}

function computeCustomHoleCanvasRect() {
  if (!state.customFrameImg || !state.customHole) {
    state.customHoleCanvas = null;
    return;
  }
  const img = state.customFrameImg;
  const cw = canvas.width, ch = canvas.height;
  const ir = img.naturalWidth / img.naturalHeight;
  const cr = cw / ch;
  let pw, ph;
  if (ir > cr) { pw = cw; ph = pw / ir; }
  else { ph = ch; pw = ph * ir; }
  const ox = (cw - pw) / 2;
  const oy = (ch - ph) / 2;
  const sx = pw / img.naturalWidth;
  const sy = ph / img.naturalHeight;
  state.customHoleCanvas = {
    x: ox + state.customHole.x * sx,
    y: oy + state.customHole.y * sy,
    w: state.customHole.w * sx,
    h: state.customHole.h * sy,
  };
}

/* ---------- РЕНДЕР: ФОН ---------- */
function drawBackground() {
  const tpl = TEMPLATES[state.template] || TEMPLATES.polaroid;

  if (state.template === 'blur') {
    const p = state.photos[0];
    ctx.fillStyle = '#111';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (p) {
      const size = coverFitSize(p.img, canvas.width, canvas.height);
      _blurScratchCtx.clearRect(0, 0, _blurScratch.width, _blurScratch.height);
      _blurScratchCtx.drawImage(p.img, 0, 0, _blurScratch.width, _blurScratch.height);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      const scale = Math.max(canvas.width / size.w, canvas.height / size.h);
      const dw = size.w * scale;
      const dh = size.h * scale;
      ctx.drawImage(_blurScratch, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
      ctx.restore();
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  } else {
    ctx.fillStyle = tpl.color;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}

/* ---------- РЕНДЕР: ФОТО ---------- */
function drawPhotoSimple(p, clipRect) {
  const w = getPhotoW(p);
  const h = getPhotoH(p);

  ctx.save();
  if (clipRect) {
    roundRectPath(ctx, clipRect.x, clipRect.y, clipRect.w, clipRect.h, state.radius);
    ctx.clip();
  }

  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);
  if (p.flipX) ctx.scale(-1, 1);

  ctx.filter = FILTERS[p.filter] || 'none';
  ctx.drawImage(p.img, -w / 2, -h / 2, w, h);
  ctx.filter = 'none';
  ctx.restore();
}

/* ---------- РЕНДЕР: COLLAGE ---------- */
function drawCollage() {
  const n = state.photos.length;
  if (!n) return;

  for (let i = 0; i < n; i++) {
    const p = state.photos[i];
    const cell = getCollageCell(i);

    if (state.template !== 'blur') {
      ctx.save();
      roundRectPath(ctx, cell.x, cell.y, cell.w, cell.h, state.radius);
      ctx.fillStyle = TEMPLATES[state.template].frameColor;
      ctx.fill();
      ctx.restore();
    }

    drawPhotoSimple(p, {
      x: cell.x, y: cell.y, w: cell.w, h: cell.h,
    });
  }

  if (state.template === 'gold' || state.template === 'film') {
    ctx.save();
    ctx.strokeStyle = TEMPLATES[state.template].accent;
    ctx.lineWidth = Math.max(2, canvas.width * 0.004);
    for (let i = 0; i < n; i++) {
      const cell = getCollageCell(i);
      roundRectPath(ctx, cell.x, cell.y, cell.w, cell.h, state.radius);
      ctx.stroke();
    }
    ctx.restore();
  }
}

/* ---------- РЕНДЕР: FRAME MODE ---------- */
function drawPhotoShape(c, p, expand, fillStyle) {
  const w = getPhotoW(p) + expand * 2;
  const h = getPhotoH(p) + expand * 2;
  c.save();
  c.translate(p.x, p.y);
  c.rotate(p.rotation);
  roundRectPath(c, -w / 2, -h / 2, w, h, state.radius);
  if (fillStyle) c.fillStyle = fillStyle;
  c.fill();
  c.restore();
}

function drawAdaptiveFrame() {
  const W = canvas.width, H = canvas.height;
  if (_frameMask.width !== W || _frameMask.height !== H) {
    _frameMask.width = W;
    _frameMask.height = H;
  }
  _frameMaskCtx.clearRect(0, 0, W, H);

  const frameColor = TEMPLATES[state.template].frameColor;

  _frameMaskCtx.fillStyle = frameColor;
  for (const p of state.photos) {
    drawPhotoShape(_frameMaskCtx, p, FRAME_WIDTH, null);
  }
  _frameMaskCtx.globalCompositeOperation = 'destination-out';
  for (const p of state.photos) {
    drawPhotoShape(_frameMaskCtx, p, 0, null);
  }
  _frameMaskCtx.globalCompositeOperation = 'source-over';

  ctx.drawImage(_frameMask, 0, 0);
}

function drawFrameMode() {
  drawAdaptiveFrame();
  for (const p of state.photos) {
    drawPhotoSimple(p, null);
  }
}

/* ---------- РЕНДЕР: CUSTOM PNG ---------- */
function drawCustomPngOverlay() {
  if (!state.customFrameImg) return;
  const img = state.customFrameImg;
  const cw = canvas.width, ch = canvas.height;
  const ir = img.naturalWidth / img.naturalHeight;
  const cr = cw / ch;
  let pw, ph;
  if (ir > cr) { pw = cw; ph = pw / ir; }
  else { ph = ch; pw = ph * ir; }
  const ox = (cw - pw) / 2;
  const oy = (ch - ph) / 2;
  ctx.drawImage(img, ox, oy, pw, ph);
}

/* ---------- РЕНДЕР: SELECTION + GUIDES ---------- */
let snapGuides = [];

function drawSelectionOverlay() {
  const p = selectedPhoto();
  if (!p) return;
  const w = getPhotoW(p), h = getPhotoH(p);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.rotation);
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = Math.max(2, canvas.width * 0.003);
  ctx.setLineDash([10, 8]);
  roundRectPath(ctx, -w / 2 - 4, -h / 2 - 4, w + 8, h + 8, state.radius + 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
}

function drawGuides() {
  if (!snapGuides.length) return;
  ctx.save();
  ctx.strokeStyle = '#3b82f6';
  ctx.lineWidth = Math.max(1.5, canvas.width * 0.002);
  ctx.setLineDash([6, 6]);
  for (const g of snapGuides) {
    ctx.beginPath();
    if (g.type === 'x') {
      ctx.moveTo(g.value, 0);
      ctx.lineTo(g.value, canvas.height);
    } else {
      ctx.moveTo(0, g.value);
      ctx.lineTo(canvas.width, g.value);
    }
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------- ГЛАВНЫЙ РЕНДЕР ---------- */
function renderAll() {
  if (!state.photos.length) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }

  drawBackground();

  if (state.template === 'custom' && state.customFrameImg) {
    for (const p of state.photos) drawPhotoSimple(p, null);
    drawCustomPngOverlay();
  } else {
    if (state.mode === 'collage') drawCollage();
    else drawFrameMode();
  }

  drawSelectionOverlay();
  drawGuides();
}

/* ---------- HIT TEST ---------- */
function hitTestPhoto(px, py) {
  if (!state.photos.length) return null;

  if (state.mode === 'collage') {
    for (let i = state.photos.length - 1; i >= 0; i--) {
      const p = state.photos[i];
      const cell = getCollageCell(i);
      if (px >= cell.x && px <= cell.x + cell.w &&
          py >= cell.y && py <= cell.y + cell.h) {
        return p;
      }
    }
    return null;
  }

  for (let i = state.photos.length - 1; i >= 0; i--) {
    const p = state.photos[i];
    const dx = px - p.x;
    const dy = py - p.y;
    const cos = Math.cos(-p.rotation);
    const sin = Math.sin(-p.rotation);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const hw = getPhotoW(p) / 2;
    const hh = getPhotoH(p) / 2;
    if (Math.abs(lx) <= hw && Math.abs(ly) <= hh) return p;
  }
  return null;
}

/* ---------- КООРДИНАТЫ СОБЫТИЙ ---------- */
function canvasPoint(e) {
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width * canvas.width;
  const y = (e.clientY - rect.top) / rect.height * canvas.height;
  return { x, y };
}

/* ---------- МАГНИТНЫЙ СНАП ---------- */
function applySnapping(p, targetX, targetY) {
  snapGuides = [];
  let sx = targetX, sy = targetY;

  if (state.mode !== 'frame') return { x: sx, y: sy };

  const hw = getPhotoW(p) / 2;
  const hh = getPhotoH(p) / 2;

  const xLines = [state.padding, canvas.width - state.padding, canvas.width / 2];
  for (const o of state.photos) {
    if (o.id === p.id) continue;
    const ow = getPhotoW(o) / 2;
    xLines.push(o.x - ow, o.x + ow, o.x);
  }
  const yLines = [state.padding, canvas.height - state.padding, canvas.height / 2];
  for (const o of state.photos) {
    if (o.id === p.id) continue;
    const oh = getPhotoH(o) / 2;
    yLines.push(o.y - oh, o.y + oh, o.y);
  }

  let bestDx = SNAP_THRESHOLD + 1, bestX = null;
  for (const line of xLines) {
    let d = Math.abs((targetX - hw) - line);
    if (d < bestDx) { bestDx = d; bestX = line + hw; }
    d = Math.abs((targetX + hw) - line);
    if (d < bestDx) { bestDx = d; bestX = line - hw; }
    d = Math.abs(targetX - line);
    if (d < bestDx) { bestDx = d; bestX = line; }
  }
  if (bestX !== null && bestDx <= SNAP_THRESHOLD) {
    sx = bestX;
    for (const line of xLines) {
      if (Math.abs(sx - hw - line) < 1 || Math.abs(sx + hw - line) < 1 || Math.abs(sx - line) < 1) {
        snapGuides.push({ type: 'x', value: line });
        break;
      }
    }
  }

  let bestDy = SNAP_THRESHOLD + 1, bestY = null;
  for (const line of yLines) {
    let d = Math.abs((targetY - hh) - line);
    if (d < bestDy) { bestDy = d; bestY = line + hh; }
    d = Math.abs((targetY + hh) - line);
    if (d < bestDy) { bestDy = d; bestY = line - hh; }
    d = Math.abs(targetY - line);
    if (d < bestDy) { bestDy = d; bestY = line; }
  }
  if (bestY !== null && bestDy <= SNAP_THRESHOLD) {
    sy = bestY;
    for (const line of yLines) {
      if (Math.abs(sy - hh - line) < 1 || Math.abs(sy + hh - line) < 1 || Math.abs(sy - line) < 1) {
        snapGuides.push({ type: 'y', value: line });
        break;
      }
    }
  }

  return { x: sx, y: sy };
}

/* ---------- DRAG ---------- */
let dragState = null;
let rafPending = false;

function scheduleRender() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(() => {
    rafPending = false;
    renderAll();
  });
}

function onPointerDown(e) {
  if (!state.photos.length) return;
  const pt = canvasPoint(e);
  const p = hitTestPhoto(pt.x, pt.y);
  if (p) {
    state.selectedId = p.id;
    renderThumbnails();
    syncPhotoPanel();
    dragState = {
      photo: p,
      pointerId: e.pointerId,
      offsetX: p.x - pt.x,
      offsetY: p.y - pt.y,
      startX: p.x, startY: p.y,
    };
    canvas.setPointerCapture?.(e.pointerId);
    scheduleRender();
    e.preventDefault();
  } else {
    state.selectedId = null;
    renderThumbnails();
    syncPhotoPanel();
    renderAll();
  }
}

function onPointerMove(e) {
  if (!dragState || dragState.pointerId !== e.pointerId) return;
  const pt = canvasPoint(e);
  const p = dragState.photo;
  let tx = pt.x + dragState.offsetX;
  let ty = pt.y + dragState.offsetY;

  if (state.mode === 'collage') {
    const i = state.photos.indexOf(p);
    const cell = getCollageCell(i);
    const maxDX = Math.max(0, (getPhotoW(p) - cell.w) / 2) + 30;
    const maxDY = Math.max(0, (getPhotoH(p) - cell.h) / 2) + 30;
    tx = Math.max(cell.x + cell.w / 2 - maxDX, Math.min(cell.x + cell.w / 2 + maxDX, tx));
    ty = Math.max(cell.y + cell.h / 2 - maxDY, Math.min(cell.y + cell.h / 2 + maxDY, ty));
    p.x = tx; p.y = ty;
  } else {
    const snapped = applySnapping(p, tx, ty);
    p.x = snapped.x;
    p.y = snapped.y;
  }
  scheduleRender();
  e.preventDefault();
}

function onPointerUp(e) {
  if (!dragState) return;
  dragState = null;
  snapGuides = [];
  pushHistory();
  renderAll();
}

/* ---------- ФИЛЬТРЫ / УПРАВЛЕНИЕ ФОТО ---------- */
function applyPhotoAction(act) {
  const p = selectedPhoto();
  if (!p) return;
  switch (act) {
    case 'rot-90': p.rotation -= Math.PI / 2; break;
    case 'rot+90': p.rotation += Math.PI / 2; break;
    case 'flip':   p.flipX = !p.flipX; break;
    case 'layer-up': {
      const i = state.photos.indexOf(p);
      if (i < state.photos.length - 1) {
        [state.photos[i], state.photos[i + 1]] = [state.photos[i + 1], state.photos[i]];
      }
      break;
    }
    case 'layer-down': {
      const i = state.photos.indexOf(p);
      if (i > 0) {
        [state.photos[i], state.photos[i - 1]] = [state.photos[i - 1], state.photos[i]];
      }
      break;
    }
    case 'swap': {
      const i = state.photos.indexOf(p);
      const j = (i + 1) % state.photos.length;
      if (i === j) break;
      const q = state.photos[j];
      if (state.mode === 'collage') {
        [p.img, q.img] = [q.img, p.img];
        autoArrangePhotos();
      } else {
        [p.x, q.x] = [q.x, p.x];
        [p.y, q.y] = [q.y, p.y];
        [p.rotation, q.rotation] = [q.rotation, p.rotation];
        [p.scale, q.scale] = [q.scale, p.scale];
        [p.flipX, q.flipX] = [q.flipX, p.flipX];
      }
      break;
    }
    case 'fit-toggle': {
      p.fit = p.fit === 'cover' ? 'contain' : 'cover';
      if (state.mode === 'collage') autoArrangePhotos();
      break;
    }
  }
  renderAll();
  syncPhotoPanel();
  renderThumbnails();
  pushHistory();
}

function setFilter(f) {
  const p = selectedPhoto();
  if (!p) return;
  p.filter = f;
  renderAll();
  renderThumbnails();
  syncPhotoPanel();
  pushHistory();
}

/* ---------- UI: ПЕРЕХОДЫ ---------- */
function showEditor() {
  $('emptyState').classList.add('hidden');
  $('editor').classList.remove('hidden');
  updateCanvasResolution();
  requestAnimationFrame(() => {
    layoutCanvas();
    autoArrangePhotos();
    renderAll();
    renderThumbnails();
    syncUIFromState();
  });
}

function showEmpty() {
  $('editor').classList.add('hidden');
  $('emptyState').classList.remove('hidden');
}

/* ---------- UI: THUMBNAILS (canvas-рендер вместо img) ---------- */
function renderThumbnails() {
  const wrap = $('thumbs');
  wrap.innerHTML = '';
  state.photos.forEach((p) => {
    const div = document.createElement('div');
    div.className = 'thumb' + (p.id === state.selectedId ? ' selected' : '');
    div.dataset.id = p.id;

    // Миниатюра через canvas (надёжнее, чем <img> с blob URL в WebView)
    const tc = document.createElement('canvas');
    const S = 66;
    tc.width = S;
    tc.height = S;
    tc.style.width = '100%';
    tc.style.height = '100%';
    tc.style.display = 'block';
    const tctx = tc.getContext('2d');
    try {
      const ir = (p.img.naturalWidth || p.img.width || 1) / (p.img.naturalHeight || p.img.height || 1);
      let dw, dh;
      if (ir > 1) { dh = S; dw = dh * ir; }
      else { dw = S; dh = dw / ir; }
      tctx.fillStyle = '#000';
      tctx.fillRect(0, 0, S, S);
      tctx.filter = FILTERS[p.filter] || 'none';
      tctx.drawImage(p.img, (S - dw) / 2, (S - dh) / 2, dw, dh);
      tctx.filter = 'none';
      div.appendChild(tc);
    } catch (e) {
      // Аварийный fallback — img
      const img = document.createElement('img');
      img.src = p.img.src;
      img.draggable = false;
      img.style.filter = FILTERS[p.filter] || '';
      div.appendChild(img);
    }

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'thumb-del';
    del.textContent = '×';
    del.dataset.del = p.id;
    div.appendChild(del);

    wrap.appendChild(div);
  });

  if (state.photos.length < MAX_PHOTOS) {
    const addBtn = document.createElement('label');
    addBtn.htmlFor = 'fileInput';
    addBtn.className = 'thumb-add';
    addBtn.id = 'thumbAddBtn';
    addBtn.textContent = '+';
    wrap.appendChild(addBtn);
  }
}

/* ---------- UI: СИНХРОНИЗАЦИЯ ИЗ STATE ---------- */
function syncUIFromState() {
  $('photoCounter').textContent = `${state.photos.length}/${MAX_PHOTOS}`;

  document.querySelectorAll('.mode-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.mode === state.mode);
  });

  document.querySelectorAll('.aspect-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.aspect === state.aspect);
  });

  document.querySelectorAll('.tpl-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tpl === state.template);
  });
  $('customFrameRow').style.display = state.template === 'custom' ? 'flex' : 'none';

  $('gapSlider').value = state.gap;
  $('gapVal').textContent = state.gap;
  $('paddingSlider').value = state.padding;
  $('paddingVal').textContent = state.padding;
  $('radiusSlider').value = state.radius;
  $('radiusVal').textContent = state.radius;

  syncPhotoPanel();
  updateHistoryButtons();
}

function syncPhotoPanel() {
  const p = selectedPhoto();
  const empty = $('photoPanelEmpty');
  const controls = $('photoPanelControls');
  if (!p) {
    empty.style.display = 'block';
    controls.style.display = 'none';
    return;
  }
  empty.style.display = 'none';
  controls.style.display = 'block';

  $('scaleSlider').value = Math.round(p.scale * 100);
  $('scaleVal').textContent = Math.round(p.scale * 100) + '%';

  const deg = Math.round((p.rotation * 180 / Math.PI) % 360);
  $('rotSlider').value = deg;
  $('rotVal').textContent = deg + '°';

  $('fitChip').textContent = p.fit === 'cover' ? 'Cover' : 'Contain';
  $('fitChip').classList.toggle('active', p.fit === 'contain');

  document.querySelectorAll('.filter-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.filter === p.filter);
  });
}

/* ---------- UI: ПОСТРОЕНИЕ ПАНЕЛЕЙ ---------- */
function buildAspectGrid() {
  const grid = $('aspectGrid');
  grid.innerHTML = '';
  for (const key of Object.keys(ASPECTS)) {
    const { w, h } = ASPECTS[key];
    let rw, rh;
    const scale = 18 / Math.max(w, h);
    rw = w * scale; rh = h * scale;
    const x = (24 - rw) / 2, y = (24 - rh) / 2;
    const btn = document.createElement('button');
    btn.className = 'aspect-btn' + (key === state.aspect ? ' active' : '');
    btn.dataset.aspect = key;
    btn.innerHTML = `<svg viewBox="0 0 24 24"><rect x="${x}" y="${y}" width="${rw}" height="${rh}" rx="2"/></svg><span>${key}</span>`;
    grid.appendChild(btn);
  }
}

function buildTemplateRow() {
  const row = $('templateRow');
  row.innerHTML = '';
  for (const key of Object.keys(TEMPLATES)) {
    const tpl = TEMPLATES[key];
    const btn = document.createElement('button');
    btn.className = 'tpl-btn' + (key === state.template ? ' active' : '');
    btn.dataset.tpl = key;
    let swatchBg = tpl.color;
    if (key === 'blur') swatchBg = 'linear-gradient(135deg,#93c5fd,#c4b5fd)';
    if (key === 'gold') swatchBg = 'linear-gradient(135deg,#d4af37,#8a6d1f)';
    if (key === 'film') swatchBg = '#0a0a0a';
    btn.innerHTML = `<div class="tpl-swatch" style="background:${swatchBg}"></div><span>${tpl.label}</span>`;
    row.appendChild(btn);
  }
}

function buildFilterRow() {
  const row = $('filterRow');
  row.innerHTML = '';
  for (const key of Object.keys(FILTERS)) {
    const btn = document.createElement('button');
    btn.className = 'filter-btn';
    btn.dataset.filter = key;
    btn.innerHTML = `<div class="filter-swatch" style="filter:${FILTERS[key] === 'none' ? '' : FILTERS[key]}"></div><span>${FILTER_LABELS[key]}</span>`;
    row.appendChild(btn);
  }
}

/* ---------- TOAST ---------- */
let toastTimer;
function toast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 2200);
}

/* ---------- СОХРАНЕНИЕ ---------- */
function getChatId() {
  if (tg?.initDataUnsafe?.user?.id) return String(tg.initDataUnsafe.user.id);
  const params = new URLSearchParams(tg?.initData || '');
  const user = params.get('user');
  if (user) {
    try { return String(JSON.parse(user).id); } catch (e) {}
  }
  return '';
}

function dataURLtoBlob(dataUrl) {
  const arr = dataUrl.split(',');
  const mime = arr[0].match(/:(.*?);/)[1];
  const bstr = atob(arr[1]);
  const n = bstr.length;
  const u8 = new Uint8Array(n);
  for (let i = 0; i < n; i++) u8[i] = bstr.charCodeAt(i);
  return new Blob([u8], { type: mime });
}

async function save() {
  if (!state.photos.length) return;

  const prevSelected = state.selectedId;
  state.selectedId = null;
  const prevGuides = snapGuides;
  snapGuides = [];
  renderAll();

  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

  state.selectedId = prevSelected;
  snapGuides = prevGuides;
  renderAll();

  const chatId = getChatId();

  try {
    const resp = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ chatId, image: dataUrl }),
    });
    if (resp.ok) {
      toast('✅ Отправлено в Telegram');
      return;
    }
  } catch (e) {
    console.warn('script upload fail', e);
  }

  if (navigator.share && navigator.canShare) {
    try {
      const blob = dataURLtoBlob(dataUrl);
      const file = new File([blob], 'photoarm.jpg', { type: 'image/jpeg' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'PhotoArm' });
        return;
      }
    } catch (e) {}
  }

  const img = $('previewImg');
  img.src = dataUrl;
  $('previewModal').classList.remove('hidden');
  $('previewShare').onclick = async () => {
    try {
      const blob = dataURLtoBlob(dataUrl);
      const file = new File([blob], 'photoarm.jpg', { type: 'image/jpeg' });
      if (navigator.share) await navigator.share({ files: [file] });
    } catch (e) {}
  };
}

/* ---------- ИНИЦИАЛИЗАЦИЯ ---------- */
function init() {
  tgInit();

  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const initialTheme = tg?.colorScheme || (prefersDark ? 'dark' : 'light');
  applyTheme(initialTheme);

  buildAspectGrid();
  buildTemplateRow();
  buildFilterRow();

  $('fileInput').addEventListener('change', (e) => addFiles(e.target.files));

  $('pngFrameInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    $('pngFrameInput').value = '';
    if (!file) return;
    try {
      const img = await fileToImage(file);
      state.customFrameImg = img;
      state.customHole = detectTransparentHole(img);
      state.template = 'custom';
      computeCustomHoleCanvasRect();
      $('pngFrameName').textContent = file.name;
      autoArrangePhotos();
      renderAll();
      syncUIFromState();
      pushHistory();
      toast(state.customHole ? 'PNG-рамка применена' : 'Прозрачное окно не найдено');
    } catch (err) {
      toast('Ошибка загрузки PNG');
    }
  });

  $('thumbs').addEventListener('click', (e) => {
    const delId = e.target.dataset?.del;
    if (delId) {
      state.photos = state.photos.filter(p => p.id !== delId);
      if (state.selectedId === delId) state.selectedId = null;
      if (!state.photos.length) showEmpty();
      else {
        autoArrangePhotos();
        renderAll();
        renderThumbnails();
        syncUIFromState();
        pushHistory();
      }
      return;
    }
    const thumb = e.target.closest('.thumb');
    if (thumb) {
      state.selectedId = thumb.dataset.id;
      renderThumbnails();
      syncPhotoPanel();
      renderAll();
    }
  });

  $('undoBtn').addEventListener('click', undo);
  $('redoBtn').addEventListener('click', redo);
  $('saveBtn').addEventListener('click', save);
  $('themeBtn').addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  document.querySelectorAll('.dock-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.dock-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.dock-panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.querySelector(`.dock-panel[data-panel="${tab.dataset.tab}"]`)?.classList.add('active');
    });
  });

  document.querySelectorAll('.mode-btn').forEach(b => {
    b.addEventListener('click', () => {
      state.mode = b.dataset.mode;
      autoArrangePhotos();
      renderAll();
      syncUIFromState();
      pushHistory();
    });
  });

  $('aspectGrid').addEventListener('click', (e) => {
    const b = e.target.closest('.aspect-btn');
    if (!b) return;
    state.aspect = b.dataset.aspect;
    updateCanvasResolution();
    layoutCanvas();
    autoArrangePhotos();
    renderAll();
    syncUIFromState();
    pushHistory();
  });

  $('templateRow').addEventListener('click', (e) => {
    const b = e.target.closest('.tpl-btn');
    if (!b) return;
    state.template = b.dataset.tpl;
    if (state.template === 'custom') computeCustomHoleCanvasRect();
    autoArrangePhotos();
    renderAll();
    syncUIFromState();
    pushHistory();
  });

  $('gapSlider').addEventListener('input', (e) => {
    state.gap = +e.target.value;
    $('gapVal').textContent = state.gap;
    autoArrangePhotos();
    renderAll();
  });
  $('gapSlider').addEventListener('change', pushHistory);

  $('paddingSlider').addEventListener('input', (e) => {
    state.padding = +e.target.value;
    $('paddingVal').textContent = state.padding;
    autoArrangePhotos();
    renderAll();
  });
  $('paddingSlider').addEventListener('change', pushHistory);

  $('radiusSlider').addEventListener('input', (e) => {
    state.radius = +e.target.value;
    $('radiusVal').textContent = state.radius;
    renderAll();
  });
  $('radiusSlider').addEventListener('change', pushHistory);

  $('scaleSlider').addEventListener('input', (e) => {
    const p = selectedPhoto();
    if (!p) return;
    p.scale = +e.target.value / 100;
    $('scaleVal').textContent = e.target.value + '%';
    renderAll();
  });
  $('scaleSlider').addEventListener('change', () => { pushHistory(); renderThumbnails(); });

  $('rotSlider').addEventListener('input', (e) => {
    const p = selectedPhoto();
    if (!p) return;
    p.rotation = +e.target.value * Math.PI / 180;
    $('rotVal').textContent = e.target.value + '°';
    renderAll();
  });
  $('rotSlider').addEventListener('change', pushHistory);

  document.querySelectorAll('.chip[data-act]').forEach(ch => {
    ch.addEventListener('click', () => applyPhotoAction(ch.dataset.act));
  });

  $('filterRow').addEventListener('click', (e) => {
    const b = e.target.closest('.filter-btn');
    if (b) setFilter(b.dataset.filter);
  });

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  const ro = new ResizeObserver(() => { layoutCanvas(); });
  ro.observe($('canvasWrap'));
  window.addEventListener('orientationchange', () => setTimeout(layoutCanvas, 200));

  $('previewClose').addEventListener('click', () => $('previewModal').classList.add('hidden'));

  updateCanvasResolution();
  layoutCanvas();
}

document.addEventListener('DOMContentLoaded', init);
