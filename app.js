/* ============================================================
   Photo Studio (PhotoArm) — Vanilla JS
   ============================================================ */

/* ⚠️ ВСТАВЬТЕ ВАШ URL Google Apps Script здесь (как в старом коде) */
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycby_9kYrISxwlD7XV8j2HI8dtBXamcgckjEm3IzgEHEfRCx934NPTqj1cXQ3oJlPnIgo0A/exec';

/* ---------- КОНСТАНТЫ ---------- */
const MAX_PHOTOS = 15;
const SNAP_GAP = 8;          // зазор магнитного снапа (в канвас-координатах)
const SNAP_THRESHOLD = 22;   // порог срабатывания
const FRAME_WIDTH = 14;      // толщина адаптивной рамки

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
  photos: [],            // { id, img, baseW, baseH, x, y, scale, rotation, flipX, filter, fit, lastScale }
  selectedId: null,
  mode: 'collage',       // 'collage' | 'frame'
  aspect: '1:1',
  template: 'polaroid',
  gap: 10,
  padding: 24,
  radius: 8,
  theme: 'dark',
  customFrameImg: null,
  customHole: null,      // { x, y, w, h } в пикселях PNG
  customHoleCanvas: null,// { x, y, w, h } в координатах канваса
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

/* Переиспользуемые оффскрин-канвасы (фикс #4) */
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
    img.onerror = reject;
    img.crossOrigin = 'anonymous';
    img.src = src;
  });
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
  if (aw >= ah) {
    canvas.width = maxDim;
    canvas.height = Math.round(maxDim * ah / aw);
  } else {
    canvas.height = maxDim;
    canvas.width = Math.round(maxDim * aw / ah);
  }
}

function layoutCanvas() {
  const wrap = $('canvasWrap');
  const rect = wrap.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return;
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
  const files = Array.from(fileList).filter(f => f.type.startsWith('image/'));
  if (!files.length) return;
  const remaining = MAX_PHOTOS - state.photos.length;
  if (remaining <= 0) { toast('Максимум 15 фото'); return; }
  const toAdd = files.slice(0, remaining);

  for (const file of toAdd) {
    try {
      const url = URL.createObjectURL(file);
      const img = await loadImage(url);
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
    } catch (e) { console.warn('load fail', e); }
  }

  $('fileInput').value = '';   // фикс #6
  if (state.photos.length) {
    showEditor();
    autoArrangePhotos();
    renderAll();
    renderThumbnails();
    syncUIFromState();
    pushHistory();
  }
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

  // Прозрачное окно PNG-рамки (если задано)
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
      // frame mode: свободная раскладка
      // Разложим по условной сетке (без жёсткой привязки к ячейкам),
      // фото масштабируются, чтобы поместиться в воображаемые ячейки.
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

  // Если есть PNG-рамка с hole — вписываем фото в окно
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
  // Даунскейл для скорости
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
  // переводим обратно в пиксели оригинала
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
  // PNG рисуется по размеру канваса (растягиваем по ширине/высоте канваса с сохранением пропорций? 
  // Упростим: PNG рисуется "contain" по канвасу)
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
    // Настоящий размытый фон из первого фото (fallback через даунскейл)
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
      // лёгкое затемнение для контраста
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
  } else {
    // Обычный однотонный фон (фикс #1: явная заливка перед рендером)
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

  // Рамка вокруг фото (для collage — рисуем под фото; для frame — своя)
  if (state.mode === 'collage' && clipRect) {
    // ничего: фон подложен, clip делает свою работу
  }

  ctx.drawImage(p.img, -w / 2, -h / 2, w, h);
  ctx.filter = 'none';
  ctx.restore();
}

/* ---------- РЕНДЕР: COLLAGE ---------- */
function drawCollage() {
  const n = state.photos.length;
  if (!n) return;

  // Фон ячеек (для polaroid — белый; для gold — тёмный; и т.п.)
  for (let i = 0; i < n; i++) {
    const p = state.photos[i];
    const cell = getCollageCell(i);

    // Заливка "рамки" ячейки (внешний контур)
    if (state.template !== 'blur') {
      ctx.save();
      roundRectPath(ctx, cell.x, cell.y, cell.w, cell.h, state.radius);
      ctx.fillStyle = TEMPLATES[state.template].frameColor;
      ctx.fill();
      ctx.restore();
    }

    // Фото (клип по ячейке + скругление)
    drawPhotoSimple(p, {
      x: cell.x, y: cell.y, w: cell.w, h: cell.h,
    });
  }

  // Обводка ячеек (для gold/film — акцент)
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
  // Фикс #4: переиспользуемый оффскрин-канвас
  const W = canvas.width, H = canvas.height;
  if (_frameMask.width !== W || _frameMask.height !== H) {
    _frameMask.width = W;
    _frameMask.height = H;
  }
  _frameMaskCtx.clearRect(0, 0, W, H);

  const frameColor = TEMPLATES[state.template].frameColor;

  // 1. расширенные формы
  _frameMaskCtx.fillStyle = frameColor;
  for (const p of state.photos) {
    drawPhotoShape(_frameMaskCtx, p, FRAME_WIDTH, null);
  }
  // 2. вырезаем фото
  _frameMaskCtx.globalCompositeOperation = 'destination-out';
  for (const p of state.photos) {
    drawPhotoShape(_frameMaskCtx, p, 0, null);
  }
  _frameMaskCtx.globalCompositeOperation = 'source-over';

  ctx.drawImage(_frameMask, 0, 0);
}

function drawFrameMode() {
  // Адаптивная рамка под фото
  drawAdaptiveFrame();
  // Сами фото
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
let snapGuides = []; // [{ type:'x'|'y', value, from, to }]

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
    // Сначала фото (внутри hole), потом PNG сверху
    if (state.mode === 'collage') {
      // В custom-режиме коллаж рисуем без своих ячеек — просто фото
      for (const p of state.photos) drawPhotoSimple(p, null);
    } else {
      for (const p of state.photos) drawPhotoSimple(p, null);
    }
    drawCustomPngOverlay();
  } else {
    if (state.mode === 'collage') drawCollage();
    else drawFrameMode();
  }

  drawSelectionOverlay();
  drawGuides();
}

/* ---------- HIT TEST (фикс #5) ---------- */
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

  // frame mode: тест с учётом поворота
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

  // Целевые линии (вертикали) — x
  const xLines = [state.padding, canvas.width - state.padding, canvas.width / 2];
  // границы других фото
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

  // Проверяем каждую грань фото
  let bestDx = SNAP_THRESHOLD + 1, bestX = null;
  for (const line of xLines) {
    // левая грань фото к линии
    let d = Math.abs((targetX - hw) - line);
    if (d < bestDx) { bestDx = d; bestX = line + hw; }
    // правая грань
    d = Math.abs((targetX + hw) - line);
    if (d < bestDx) { bestDx = d; bestX = line - hw; }
    // центр
    d = Math.abs(targetX - line);
    if (d < bestDx) { bestDx = d; bestX = line; }
  }
  if (bestX !== null && bestDx <= SNAP_THRESHOLD) {
    sx = bestX;
    // найдём линию для гайда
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
    // клик по пустому — снимаем выделение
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
    // В коллаже разрешаем "панорамирование" внутри ячейки (сдвиг контента)
    const i = state.photos.indexOf(p);
    const cell = getCollageCell(i);
    // ограничим, чтобы фото не улетало совсем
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
function recomputeBaseDims(p) {
  // пересчёт baseH по аспекту img (для frame mode при swap)
  const ir = p.img.naturalWidth / p.img.naturalHeight;
  p.baseH = p.baseW / ir;
}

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
      // В коллаже меняем содержимое (img), в frame — трансформы
      if (state.mode === 'collage') {
        [p.img, q.img] = [q.img, p.img];
        autoArrangePhotos();
      } else {
        // меняем позицию/поворот/масштаб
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
  requestAnimationFrame(() => {
    updateCanvasResolution();
    layoutCanvas();
    renderAll();
  });
}

function showEmpty() {
  $('editor').classList.add('hidden');
  $('emptyState').classList.remove('hidden');
}

/* ---------- UI: THUMBNAILS ---------- */
function renderThumbnails() {
  const wrap = $('thumbs');
  wrap.innerHTML = '';
  state.photos.forEach((p) => {
    const div = document.createElement('div');
    div.className = 'thumb' + (p.id === state.selectedId ? ' selected' : '');
    div.dataset.id = p.id;

    const img = document.createElement('img');
    img.src = p.img.src;
    img.draggable = false;
    img.style.filter = FILTERS[p.filter] || '';
    div.appendChild(img);

    const del = document.createElement('button');
    del.className = 'thumb-del';
    del.textContent = '×';
    del.dataset.del = p.id;
    div.appendChild(del);

    wrap.appendChild(div);
  });

  if (state.photos.length < MAX_PHOTOS) {
    const addBtn = document.createElement('button');
    addBtn.className = 'thumb-add';
    addBtn.id = 'thumbAddBtn';
    addBtn.textContent = '+';
    wrap.appendChild(addBtn);
  }
}

/* ---------- UI: СИНХРОНИЗАЦИЯ ИЗ STATE ---------- */
function syncUIFromState() {
  // counter
  $('photoCounter').textContent = `${state.photos.length}/${MAX_PHOTOS}`;

  // mode
  document.querySelectorAll('.mode-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.mode === state.mode);
  });

  // aspect
  document.querySelectorAll('.aspect-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.aspect === state.aspect);
  });

  // template
  document.querySelectorAll('.tpl-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tpl === state.template);
  });
  $('customFrameRow').style.display = state.template === 'custom' ? 'flex' : 'none';

  // sliders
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
    // mini SVG: вписать прямоугольник в 24x24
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

/* ---------- СОХРАНЕНИЕ (сохраняем логику Telegram) ---------- */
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

  // Рендерим финальный кадр БЕЗ выделения и гайдов (фикс #1: явный фон)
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

  // 1. Отправка в Google Apps Script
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

  // 2. navigator.share
  if (navigator.share && navigator.canShare) {
    try {
      const blob = dataURLtoBlob(dataUrl);
      const file = new File([blob], 'photoarm.jpg', { type: 'image/jpeg' });
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'PhotoArm' });
        return;
      }
    } catch (e) { /* отменили шейр — идём в модалку */ }
  }

  // 3. Модалка с долгим нажатием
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

  // тема
  const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  const initialTheme = tg?.colorScheme || (prefersDark ? 'dark' : 'light');
  applyTheme(initialTheme);

  buildAspectGrid();
  buildTemplateRow();
  buildFilterRow();

  // ---- file inputs
  $('fileInput').addEventListener('change', (e) => addFiles(e.target.files));
  $('pngFrameInput').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const url = URL.createObjectURL(file);
      const img = await loadImage(url);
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
    } catch (err) { toast('Ошибка загрузки PNG'); }
    $('pngFrameInput').value = '';
  });

  // ---- empty state upload
  $('emptyUploadBtn').addEventListener('click', () => $('fileInput').click());
  $('addPhotoBtn').addEventListener('click', () => $('fileInput').click());
  $('thumbs').addEventListener('click', (e) => {
    if (e.target.id === 'thumbAddBtn') { $('fileInput').click(); return; }
    const delId = e.target.dataset?.del;
    if (delId) {
      state.photos = state.photos.filter(p => p.id !== delId);
      if (state.selectedId === delId) state.selectedId = null;
      if (!state.photos.length) showEmpty();
      else { autoArrangePhotos(); renderAll(); renderThumbnails(); syncUIFromState(); pushHistory(); }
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

  // ---- top actions
  $('undoBtn').addEventListener('click', undo);
  $('redoBtn').addEventListener('click', redo);
  $('saveBtn').addEventListener('click', save);
  $('themeBtn').addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  // ---- tabs
  document.querySelectorAll('.dock-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.dock-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.dock-panel').forEach(p => p.classList.remove('active'));
      tab.classList.add('active');
      document.querySelector(`.dock-panel[data-panel="${tab.dataset.tab}"]`)?.classList.add('active');
    });
  });

  // ---- mode switch
  document.querySelectorAll('.mode-btn').forEach(b => {
    b.addEventListener('click', () => {
      state.mode = b.dataset.mode;
      autoArrangePhotos();
      renderAll();
      syncUIFromState();
      pushHistory();
    });
  });

  // ---- aspect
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

  // ---- templates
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

  // ---- sliders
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

  // ---- custom PNG
  $('loadPngBtn').addEventListener('click', () => $('pngFrameInput').click());

  // ---- photo controls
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

  // ---- canvas interaction
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);

  // ---- resize
  const ro = new ResizeObserver(() => { layoutCanvas(); });
  ro.observe($('canvasWrap'));
  window.addEventListener('orientationchange', () => setTimeout(layoutCanvas, 200));

  // ---- preview modal
  $('previewClose').addEventListener('click', () => $('previewModal').classList.add('hidden'));

  // ---- welcome: держим canvas-резолюцию на всякий случай
  updateCanvasResolution();
  layoutCanvas();
}

document.addEventListener('DOMContentLoaded', init);

  // Линии примагничивания
  if (activeSnap) {
    octx.save();
    octx.strokeStyle = '#22c55e';
    octx.lineWidth = 4;
    octx.setLineDash([10, 8]);

    if (activeSnap.x !== null) {
      const lx = activeSnap.x * scaleX;
      octx.beginPath();
      octx.moveTo(lx, 0);
      octx.lineTo(lx, overlayCanvas.height);
      octx.stroke();
    }
    if (activeSnap.y !== null) {
      const ly = activeSnap.y * scaleY;
      octx.beginPath();
      octx.moveTo(0, ly);
      octx.lineTo(overlayCanvas.width, ly);
      octx.stroke();
    }
    octx.restore();
  }
}

// --- 7. Перемещение, примагничивание и выбор на канвасе ---
function getCanvasPoint(clientX, clientY) {
  const rect = overlayCanvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (overlayCanvas.width / rect.width),
    y: (clientY - rect.top) * (overlayCanvas.height / rect.height)
  };
}

function hitTestPhoto(pt) {
  // Проверяем сверху вниз (последние в массиве — выше по слою)
  for (let i = photos.length - 1; i >= 0; i--) {
    const p = photos[i];
    if (pt.x >= p.x && pt.x <= p.x + p.w && pt.y >= p.y && pt.y <= p.y + p.h) {
      return i;
    }
  }
  return null;
}

function startDrag(clientX, clientY) {
  const pt = getCanvasPoint(clientX, clientY);
  const idx = hitTestPhoto(pt);

  if (idx === null) return;

  if (swapMode) {
    handleSwapClick(idx);
    return;
  }

  selectedIndex = idx;
  updateThumbsUI();
  updatePhotoEditorUI();

  dragState = {
    index: idx,
    offsetX: pt.x - photos[idx].x,
    offsetY: pt.y - photos[idx].y
  };

  activeSnap = null;
  drawOverlay();
}

function moveDrag(clientX, clientY, event) {
  if (!dragState) return;
  if (event && event.cancelable) event.preventDefault();

  const pt = getCanvasPoint(clientX, clientY);
  const p = photos[dragState.index];

  let nx = pt.x - dragState.offsetX;
  let ny = pt.y - dragState.offsetY;

  // Границы поля с небольшим запасом
  nx = Math.max(-p.w * 0.4, Math.min(STAGE_W - p.w * 0.6, nx));
  ny = Math.max(-p.h * 0.4, Math.min(STAGE_H - p.h * 0.6, ny));

  // Магнитное примагничивание к соседним фото
  let bestDx = Infinity;
  let bestDy = Infinity;
  let snapX = null;
  let snapY = null;

  photos.forEach((other, idx) => {
    if (idx === dragState.index) return;

    const candX = [
      other.x + other.w + SNAP_GAP,      // справа вплотную
      other.x - p.w - SNAP_GAP,         // слева вплотную
      other.x,                          // по левому краю
      other.x + other.w - p.w,          // по правому краю
      other.x + (other.w - p.w) / 2     // по центру X
    ];

    const candY = [
      other.y + other.h + SNAP_GAP,     // снизу вплотную
      other.y - p.h - SNAP_GAP,         // сверху вплотную
      other.y,                          // по верхнему краю
      other.y + other.h - p.h,          // по нижнему краю
      other.y + (other.h - p.h) / 2     // по центру Y
    ];

    candX.forEach(cx => {
      const d = Math.abs(nx - cx);
      if (d < SNAP_THRESHOLD && d < bestDx) {
        // Проверяем, что по Y фото рядом или пересекается
        const yOverlap = (ny < other.y + other.h + 120) && (ny + p.h > other.y - 120);
        if (yOverlap) {
          bestDx = d;
          snapX = cx;
        }
      }
    });

    candY.forEach(cy => {
      const d = Math.abs(ny - cy);
      if (d < SNAP_THRESHOLD && d < bestDy) {
        const xOverlap = (nx < other.x + other.w + 120) && (nx + p.w > other.x - 120);
        if (xOverlap) {
          bestDy = d;
          snapY = cy;
        }
      }
    });
  });

  if (snapX !== null) nx = snapX;
  if (snapY !== null) ny = snapY;

  p.x = nx;
  p.y = ny;

  activeSnap = (snapX !== null || snapY !== null)
    ? { x: snapX, y: snapY }
    : null;

  scheduleRender();
}

function endDrag() {
  dragState = null;
  activeSnap = null;
  drawOverlay();
}

// Touch
overlayCanvas.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  const pt = getCanvasPoint(t.clientX, t.clientY);
  if (hitTestPhoto(pt) !== null) {
    if (e.cancelable) e.preventDefault();
    startDrag(t.clientX, t.clientY);
  }
}, { passive: false });

overlayCanvas.addEventListener('touchmove', (e) => {
  if (!dragState || e.touches.length !== 1) return;
  const t = e.touches[0];
  moveDrag(t.clientX, t.clientY, e);
}, { passive: false });

overlayCanvas.addEventListener('touchend', endDrag);
overlayCanvas.addEventListener('touchcancel', endDrag);

// Mouse
overlayCanvas.addEventListener('mousedown', (e) => {
  startDrag(e.clientX, e.clientY);
});
window.addEventListener('mousemove', (e) => {
  if (!dragState) return;
  moveDrag(e.clientX, e.clientY, e);
});
window.addEventListener('mouseup', endDrag);

// --- 8. Вспомогательные функции ---
function detectTransparentHole(img) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const x = c.getContext('2d');
  x.drawImage(img, 0, 0);

  const w = c.width, h = c.height;
  const data = x.getImageData(0, 0, w, h).data;
  const alphaAt = (px, py) => data[(py * w + px) * 4 + 3];

  const outside = new Uint8Array(w * h);
  const queue = [];
  const push = (px, py) => {
    const idx = py * w + px;
    if (!outside[idx] && alphaAt(px, py) < 180) {
      outside[idx] = 1;
      queue.push(idx);
    }
  };

  for (let px = 0; px < w; px++) { push(px, 0); push(px, h - 1); }
  for (let py = 0; py < h; py++) { push(0, py); push(w - 1, py); }

  let head = 0;
  while (head < queue.length) {
    const idx = queue[head++];
    const px = idx % w;
    const py = Math.floor(idx / w);
    if (px > 0) push(px - 1, py);
    if (px < w - 1) push(px + 1, py);
    if (py > 0) push(px, py - 1);
    if (py < h - 1) push(px, py + 1);
  }

  let minX = w, minY = h, maxX = -1, maxY = -1, count = 0;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const idx = py * w + px;
      if (!outside[idx] && alphaAt(px, py) < 180) {
        count++;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
  }

  if (count > (w * h * 0.05)) {
    return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  }
  return {
    x: Math.round(w * 0.08),
    y: Math.round(h * 0.08),
    w: Math.round(w * 0.84),
    h: Math.round(h * 0.84)
  };
}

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

// --- 9. Сохранение ---
downloadBtn.addEventListener('click', () => {
  const dataUrl = canvas.toDataURL('image/jpeg', 0.92);
  showSaveModal(dataUrl);
});

function showSaveModal(dataUrl) {
  const old = document.getElementById('saveModalOverlay');
  if (old) old.remove();

  const overlay = document.createElement('div');
  overlay.id = 'saveModalOverlay';
  overlay.className = 'save-overlay';

  overlay.innerHTML = `
    <div class="save-sheet">
      <div class="save-title">Фото готово</div>
      <div class="save-desc">Нажми «Сохранить в галерею» — фото придёт в чат бота, откуда его можно сохранить в галерею телефона.</div>
      <img class="save-preview" src="${dataUrl}">
      <div class="save-status" id="modalStatus"></div>
      <button class="save-btn-primary" id="saveGalleryBtn">Сохранить в галерею</button>
      <button class="save-btn-secondary" id="closeModalBtn">Закрыть</button>
    </div>
  `;

  document.body.appendChild(overlay);

  const modalStatus = document.getElementById('modalStatus');
  const saveGalleryBtn = document.getElementById('saveGalleryBtn');
  const closeModalBtn = document.getElementById('closeModalBtn');

  saveGalleryBtn.addEventListener('click', async () => {
    saveGalleryBtn.disabled = true;
    saveGalleryBtn.textContent = "Отправляю...";

    const chatId = tg.initDataUnsafe?.user?.id;

    if (!SCRIPT_URL.includes("ВСТАВЬ") && chatId) {
      try {
        const res = await fetch(SCRIPT_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ chatId: chatId, image: dataUrl })
        });
        const json = await res.json();

        if (json.status === "ok") {
          modalStatus.textContent = "Отправлено в чат бота. Закрываю...";
          saveGalleryBtn.textContent = "Отправлено ✓";
          setTimeout(() => tg.close(), 900);
          return;
        } else {
          modalStatus.textContent = "Ошибка: " + (json.message || "неизвестно");
        }
      } catch (err) {
        modalStatus.textContent = "Сервер не ответил. Пробую другой способ...";
      }
    }

    try {
      const blob = dataUrlToBlob(dataUrl);
      const file = new File([blob], `photo_${Date.now()}.jpg`, { type: 'image/jpeg' });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Моё фото' });
        modalStatus.textContent = "Открыто меню «Поделиться».";
        saveGalleryBtn.disabled = false;
        saveGalleryBtn.textContent = "Сохранить в галерею";
        return;
      }
    } catch (e) {}

    modalStatus.textContent = "Удерживай фото выше → «Сохранить изображение».";
    saveGalleryBtn.disabled = false;
    saveGalleryBtn.textContent = "Сохранить в галерею";
  });

  closeModalBtn.addEventListener('click', () => {
    overlay.remove();
  });
}

function dataUrlToBlob(dataUrl) {
  const parts = dataUrl.split(',');
  const mime = parts[0].match(/:(.*?);/)[1];
  const bstr = atob(parts[1]);
  const n = bstr.length;
  const u8arr = new Uint8Array(n);
  for (let i = 0; i < n; i++) u8arr[i] = bstr.charCodeAt(i);
  return new Blob([u8arr], { type: mime });
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function loadImageFromFile(file) {
  return fileToDataUrl(file).then(loadImageFromSrc);
}

function loadImageFromSrc(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}
