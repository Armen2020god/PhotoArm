const tg = window.Telegram?.WebApp || {
  ready(){}, expand(){}, close(){},
  initDataUnsafe: {}, colorScheme: 'light',
  setHeaderColor(){}, setBackgroundColor(){}
};
tg.ready();
tg.expand();

// ВСТАВЬ СВОЙ URL ВЕБ-ПРИЛОЖЕНИЯ GOOGLE SCRIPT (заканчивается на /exec)
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycby_9kYrISxwlD7XV8j2HI8dtBXamcgckjEm3IzgEHEfRCx934NPTqj1cXQ3oJlPnIgo0A/exec";

// --- Тема ---
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const metaTheme = document.querySelector('meta[name="theme-color"]');

function applyTheme(theme, save = true) {
  document.documentElement.setAttribute('data-theme', theme);
  themeIcon.textContent = theme === 'dark' ? '☀' : '☾';

  const bg = theme === 'dark' ? '#0d0d0f' : '#f4f4f6';
  if (metaTheme) metaTheme.setAttribute('content', bg);

  try {
    tg.setHeaderColor?.(bg);
    tg.setBackgroundColor?.(bg);
  } catch (e) {}

  if (save) localStorage.setItem('photoStudioTheme', theme);
}

(function initTheme() {
  const saved = localStorage.getItem('photoStudioTheme');
  const systemDark = tg.colorScheme === 'dark';
  applyTheme(saved || (systemDark ? 'dark' : 'light'), false);
})();

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark', true);
});

if (tg.onEvent) {
  tg.onEvent('themeChanged', () => {
    if (!localStorage.getItem('photoStudioTheme')) {
      applyTheme(tg.colorScheme === 'dark' ? 'dark' : 'light', false);
    }
  });
}

// --- Элементы ---
const fileInput = document.getElementById('fileInput');
const frameInput = document.getElementById('frameInput');
const previewThumbs = document.getElementById('previewThumbs');
const editorPanel = document.getElementById('editorPanel');
const templateList = document.getElementById('templateList');
const customFrameBox = document.getElementById('customFrameBox');
const frameStatus = document.getElementById('frameStatus');

const canvas = document.getElementById('resultCanvas');
const ctx = canvas.getContext('2d');
const overlayCanvas = document.getElementById('overlayCanvas');
const octx = overlayCanvas.getContext('2d');

const downloadBtn = document.getElementById('downloadBtn');
const statusMsg = document.getElementById('statusMsg');

const photoEditor = document.getElementById('photoEditor');
const selectedLabel = document.getElementById('selectedLabel');
const sizeSlider = document.getElementById('sizeSlider');
const sizeValue = document.getElementById('sizeValue');
const sizeMinusBtn = document.getElementById('sizeMinusBtn');
const sizePlusBtn = document.getElementById('sizePlusBtn');
const movePrevBtn = document.getElementById('movePrevBtn');
const moveNextBtn = document.getElementById('moveNextBtn');
const resetPhotoBtn = document.getElementById('resetPhotoBtn');

// --- Состояние ---
// Каждый элемент: { dataUrl, img, scale, offsetX, offsetY }
let photos = [];
let customFrameImg = null;
let customFrameHole = null;
let currentTemplate = 'polaroid';
let renderTimer = null;
let selectedIndex = 0;
let swapTargetIndex = null;
let hitRects = [];
let dragState = null;
let rafPending = false;

// --- 1. Загрузка фото (до 15) ---
fileInput.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files).slice(0, 15);
  if (!files.length) return;

  statusMsg.textContent = "Загружаю фотографии...";
  const loaded = [];

  for (const file of files) {
    const dataUrl = await fileToDataUrl(file);
    const img = await loadImageFromSrc(dataUrl);
    loaded.push({
      dataUrl,
      img,
      scale: 1.0,
      offsetX: 0,
      offsetY: 0
    });
  }

  photos = loaded;
  selectedIndex = 0;
  swapTargetIndex = null;
  editorPanel.classList.remove('hidden');
  updateThumbsUI();
  updatePhotoEditorUI();
  await renderPreview();
  statusMsg.textContent = "Готово. Нажми на фото в предпросмотре для редактирования.";
});

// --- 2. Миниатюры ---
function updateThumbsUI() {
  previewThumbs.innerHTML = '';

  photos.forEach((p, idx) => {
    const wrap = document.createElement('div');
    wrap.className = 'thumb-item' + (idx === selectedIndex ? ' active' : '');

    const img = document.createElement('img');
    img.src = p.dataUrl;

    const del = document.createElement('button');
    del.className = 'thumb-del';
    del.textContent = '✕';
    del.type = 'button';
    del.addEventListener('click', (ev) => {
      ev.stopPropagation();
      removePhoto(idx);
    });

    wrap.appendChild(img);
    wrap.appendChild(del);

    wrap.addEventListener('click', () => {
      selectedIndex = idx;
      swapTargetIndex = null;
      updateThumbsUI();
      updatePhotoEditorUI();
      renderPreview();
    });

    previewThumbs.appendChild(wrap);
  });
}

function removePhoto(idx) {
  photos.splice(idx, 1);

  if (!photos.length) {
    editorPanel.classList.add('hidden');
    canvas.width = 0;
    canvas.height = 0;
    overlayCanvas.width = 0;
    overlayCanvas.height = 0;
    statusMsg.textContent = "";
    return;
  }

  if (selectedIndex >= photos.length) selectedIndex = photos.length - 1;
  if (selectedIndex < 0) selectedIndex = 0;

  swapTargetIndex = null;
  updateThumbsUI();
  updatePhotoEditorUI();
  renderPreview();
}

// --- 3. Режим и шаблоны ---
document.querySelectorAll('input[name="mode"]').forEach(r => {
  r.addEventListener('change', () => renderPreview());
});

templateList.addEventListener('click', (e) => {
  const btn = e.target.closest('.tpl-btn');
  if (!btn) return;

  document.querySelectorAll('.tpl-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentTemplate = btn.dataset.tpl;

  if (currentTemplate === 'custom') {
    customFrameBox.classList.remove('hidden');
  } else {
    customFrameBox.classList.add('hidden');
  }
  renderPreview();
});

frameInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  customFrameImg = await loadImageFromFile(file);
  customFrameHole = detectTransparentHole(customFrameImg);
  frameStatus.textContent = `Загружена: ${file.name} (${customFrameImg.width}×${customFrameImg.height})`;
  renderPreview();
});

// --- 4. Панель редактора выбранного фото ---
function updatePhotoEditorUI() {
  if (!photos.length) {
    photoEditor.classList.add('hidden');
    return;
  }

  photoEditor.classList.remove('hidden');
  const p = photos[selectedIndex];
  selectedLabel.textContent = `Фото №${selectedIndex + 1} из ${photos.length}`;
  const pct = Math.round(p.scale * 100);
  sizeSlider.value = pct;
  sizeValue.textContent = pct + '%';

  movePrevBtn.disabled = selectedIndex === 0;
  moveNextBtn.disabled = selectedIndex === photos.length - 1;
}

sizeSlider.addEventListener('input', () => {
  if (!photos[selectedIndex]) return;
  const val = Number(sizeSlider.value);
  photos[selectedIndex].scale = val / 100;
  sizeValue.textContent = val + '%';
  scheduleRender();
});

sizeMinusBtn.addEventListener('click', () => {
  if (!photos[selectedIndex]) return;
  const val = Math.max(50, Math.round(photos[selectedIndex].scale * 100) - 10);
  photos[selectedIndex].scale = val / 100;
  updatePhotoEditorUI();
  scheduleRender();
});

sizePlusBtn.addEventListener('click', () => {
  if (!photos[selectedIndex]) return;
  const val = Math.min(160, Math.round(photos[selectedIndex].scale * 100) + 10);
  photos[selectedIndex].scale = val / 100;
  updatePhotoEditorUI();
  scheduleRender();
});

movePrevBtn.addEventListener('click', () => swapPhotoWith(selectedIndex - 1));
moveNextBtn.addEventListener('click', () => swapPhotoWith(selectedIndex + 1));

resetPhotoBtn.addEventListener('click', () => {
  if (!photos[selectedIndex]) return;
  photos[selectedIndex].scale = 1.0;
  photos[selectedIndex].offsetX = 0;
  photos[selectedIndex].offsetY = 0;
  updatePhotoEditorUI();
  renderPreview();
});

function swapPhotoWith(targetIdx) {
  if (targetIdx < 0 || targetIdx >= photos.length) return;
  const tmp = photos[selectedIndex];
  photos[selectedIndex] = photos[targetIdx];
  photos[targetIdx] = tmp;
  selectedIndex = targetIdx;
  updateThumbsUI();
  updatePhotoEditorUI();
  renderPreview();
}

// --- 5. Отрисовка предпросмотра ---
function scheduleRender() {
  if (rafPending) return;
  rafPending = true;
  requestAnimationFrame(async () => {
    rafPending = false;
    await renderPreview();
  });
}

async function renderPreview() {
  if (!photos.length) return;

  const mode = document.querySelector('input[name="mode"]:checked').value;

  if (currentTemplate === 'custom' && customFrameImg) {
    drawWithCustomFrame(mode);
  } else if (mode === 'frame') {
    drawFrameModeNoCrop();
  } else {
    drawCollageModeNoCrop();
  }

  drawOverlay();
}

// --- Адаптивная сетка для режима "В одну рамку" ---
function computeFrameLayout(innerW, gap, maxInnerH) {
  const N = photos.length;
  let maxScale = 1;
  photos.forEach(p => { if (p.scale > maxScale) maxScale = p.scale; });

  const cols = N <= 4 ? 1 : (N <= 10 ? 2 : 3);
  const rows = Math.ceil(N / cols);
  const cellW = cols === 1 ? innerW : (innerW - gap * (cols - 1)) / cols;

  const rowsData = [];
  let rawTotalH = 0;

  for (let r = 0; r < rows; r++) {
    const rowItems = [];
    let rowH = 0;

    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      if (idx >= N) break;

      const p = photos[idx];
      const f = p.scale / maxScale;
      const ratio = p.img.width / p.img.height;

      const w = cols === 1 ? Math.max(120, innerW * f) : cellW * f;
      const h = w / ratio;

      rowItems.push({ idx, w, h });
      if (h > rowH) rowH = h;
    }

    rowsData.push({ items: rowItems, h: rowH });
    rawTotalH += rowH;
  }

  rawTotalH += gap * (rowsData.length - 1);

  let fit = 1;
  if (rawTotalH > maxInnerH) {
    fit = maxInnerH / rawTotalH;
  }

  return { cols, cellW, rowsData, rawTotalH, fit };
}

// --- Режим "В одну рамку" ---
function drawFrameModeNoCrop() {
  const border = 48;
  const bottomExtra = currentTemplate === 'polaroid' ? 110 : 0;
  const gap = 16;
  const innerW = 780;
  const MAX_INNER_H = 2300;

  const layout = computeFrameLayout(innerW, gap, MAX_INNER_H);
  const fit = layout.fit;
  const scaledInnerW = innerW * fit;
  const scaledGap = gap * fit;
  const scaledTotalH = layout.rawTotalH * fit;

  canvas.width = Math.round(scaledInnerW + border * 2);
  canvas.height = Math.round(scaledTotalH + border * 2 + bottomExtra);

  hitRects = new Array(photos.length);

  applyTemplateBackground(canvas.width, canvas.height);

  let curY = border;

  layout.rowsData.forEach((row) => {
    const rowH = row.h * fit;
    let cellLeft = border;

    row.items.forEach((it) => {
      const w = it.w * fit;
      const h = it.h * fit;
      const cellW = layout.cellW * fit;

      const x = layout.cols === 1
        ? border + (scaledInnerW - w) / 2
        : cellLeft + (cellW - w) / 2;
      const y = curY + (rowH - h) / 2;

      drawSlot(photos[it.idx], it.idx, x, y, w, h, 12);

      if (layout.cols > 1) cellLeft += cellW + scaledGap;
    });

    curY += rowH + scaledGap;
  });

  drawBuiltinOverlay(
    canvas.width,
    canvas.height,
    border,
    scaledInnerW,
    scaledTotalH,
    bottomExtra
  );
}

// --- Адаптивный коллаж ---
function computeCollageLayout(innerW, gap) {
  const N = photos.length;
  let maxScale = 1;
  photos.forEach(p => { if (p.scale > maxScale) maxScale = p.scale; });

  let perRow = 2;
  if (N === 1) perRow = 1;
  else if (N === 2) perRow = 2;
  else if (N <= 4) perRow = 2;
  else perRow = 3;

  const rowsData = [];
  let idx = 0;

  while (idx < N) {
    const chunk = photos.slice(idx, idx + perRow).map((p, k) => ({
      idx: idx + k,
      p,
      ratio: p.img.width / p.img.height,
      f: p.scale / maxScale
    }));
    idx += perRow;

    if (chunk.length === 1) {
      const rp = chunk[0];
      const baseRatio = rp.ratio * rp.f;
      let H = Math.min(innerW / baseRatio, 640);
      let w = H * baseRatio;
      if (w > innerW) {
        w = innerW;
        H = w / baseRatio;
      }
      rowsData.push({
        items: [{ idx: rp.idx, w, h: H, centered: true }],
        H
      });
    } else {
      const sumRF = chunk.reduce((s, rp) => s + rp.ratio * rp.f, 0);
      const H = (innerW - gap * (chunk.length - 1)) / sumRF;
      const items = chunk.map(rp => ({
        idx: rp.idx,
        w: H * rp.ratio * rp.f,
        h: H * rp.f
      }));
      const rowH = Math.max(...items.map(it => it.h));
      rowsData.push({ items, H: rowH });
    }
  }

  return { rowsData };
}

// --- Режим "Коллаж" ---
function drawCollageModeNoCrop() {
  const W = 1080;
  const pad = 30;
  const gap = 16;
  const innerW = W - pad * 2;

  const layout = computeCollageLayout(innerW, gap);
  const totalH = pad * 2 + layout.rowsData.reduce((s, r) => s + r.H, 0) + gap * (layout.rowsData.length - 1);

  canvas.width = W;
  canvas.height = Math.round(totalH);

  hitRects = new Array(photos.length);

  applyTemplateBackground(canvas.width, canvas.height);

  let curY = pad;

  layout.rowsData.forEach((row) => {
    let x = row.items[0].centered
      ? pad + (innerW - row.items[0].w) / 2
      : pad;

    row.items.forEach((it) => {
      const y = curY + (row.H - it.h) / 2;
      drawSlot(photos[it.idx], it.idx, x, y, it.w, it.h, 14);
      x += it.w + gap;
    });

    curY += row.H + gap;
  });

  if (currentTemplate === 'film') {
    drawFilmPerforation(canvas.width, canvas.height);
  } else if (currentTemplate === 'gold') {
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 8;
    ctx.strokeRect(pad * 0.55, pad * 0.55, canvas.width - pad * 1.1, canvas.height - pad * 1.1);
  } else if (currentTemplate === 'blur') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 8;
    ctx.strokeRect(pad * 0.55, pad * 0.55, canvas.width - pad * 1.1, canvas.height - pad * 1.1);
  }
}

// --- Отрисовка одного слота ---
function drawSlot(item, index, x, y, w, h, radius = 12) {
  hitRects[index] = { x, y, w, h };

  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.clip();

  const ox = (item.offsetX || 0) * w;
  const oy = (item.offsetY || 0) * h;
  ctx.drawImage(item.img, x + ox, y + oy, w, h);
  ctx.restore();

  ctx.save();
  roundRectPath(ctx, x, y, w, h, radius);
  ctx.lineWidth = Math.max(2, w * 0.005);
  ctx.strokeStyle = currentTemplate === 'gold' ? '#d4af37' : 'rgba(0,0,0,0.08)';
  ctx.stroke();
  ctx.restore();
}

// --- Своя PNG-рамка (до 15 фото внутри окна) ---
function drawWithCustomFrame(mode) {
  const maxSide = 1600;
  const scale = Math.min(1, maxSide / Math.max(customFrameImg.width, customFrameImg.height));

  canvas.width = Math.round(customFrameImg.width * scale);
  canvas.height = Math.round(customFrameImg.height * scale);

  hitRects = new Array(photos.length);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const hole = customFrameHole || {
    x: Math.round(canvas.width * 0.08),
    y: Math.round(canvas.height * 0.08),
    w: Math.round(canvas.width * 0.84),
    h: Math.round(canvas.height * 0.84)
  };

  const hx = Math.round(hole.x * scale);
  const hy = Math.round(hole.y * scale);
  const hw = Math.round(hole.w * scale);
  const hh = Math.round(hole.h * scale);

  if (mode === 'frame') {
    const gap = 8;
    const layout = computeFrameLayout(hw, gap, hh);
    const fit = layout.fit;
    const useW = hw;
    const totalH = layout.rawTotalH * fit;
    const startY = hy + (hh - totalH) / 2;

    let curY = startY;
    layout.rowsData.forEach((row) => {
      const rowH = row.h * fit;
      let cellLeft = hx;
      const cellW = layout.cellW;

      row.items.forEach((it) => {
        const w = it.w * fit;
        const h = it.h * fit;
        const x = layout.cols === 1
          ? hx + (useW - w) / 2
          : cellLeft + (cellW * fit - w) / 2;
        const y = curY + (rowH - h) / 2;

        drawSlot(photos[it.idx], it.idx, x, y, w, h, 8);

        if (layout.cols > 1) cellLeft += cellW * fit + gap * fit;
      });
      curY += rowH + gap * fit;
    });
  } else {
    const gap = 8;
    const layout = computeCollageLayout(hw, gap);
    const rawH = layout.rowsData.reduce((s, r) => s + r.H, 0) + gap * (layout.rowsData.length - 1);
    const fit = Math.min(1, hh / rawH);
    const totalH = rawH * fit;
    const startY = hy + (hh - totalH) / 2;

    let curY = startY;
    layout.rowsData.forEach((row) => {
      const rowH = row.H * fit;
      let x = row.items[0].centered
        ? hx + (hw - row.items[0].w * fit) / 2
        : hx;

      row.items.forEach((it) => {
        const w = it.w * fit;
        const h = it.h * fit;
        const y = curY + (rowH - h) / 2;
        drawSlot(photos[it.idx], it.idx, x, y, w, h, 8);
        x += w + gap * fit;
      });
      curY += rowH + gap * fit;
    });
  }

  ctx.drawImage(customFrameImg, 0, 0, canvas.width, canvas.height);
}

// --- Слой выделения (не попадает в итоговое фото) ---
function drawOverlay() {
  overlayCanvas.width = canvas.width;
  overlayCanvas.height = canvas.height;
  octx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

  if (!hitRects.length) return;

  const lineW = Math.max(4, canvas.width * 0.006);

  hitRects.forEach((r, idx) => {
    if (!r) return;

    // Маленький номер на каждом фото
    const badgeR = Math.max(12, canvas.width * 0.016);
    octx.save();
    octx.beginPath();
    octx.arc(r.x + badgeR + 6, r.y + badgeR + 6, badgeR, 0, Math.PI * 2);
    octx.fillStyle = 'rgba(0,0,0,0.55)';
    octx.fill();
    octx.fillStyle = '#ffffff';
    octx.font = `700 ${Math.round(badgeR * 1.15)}px sans-serif`;
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillText(String(idx + 1), r.x + badgeR + 6, r.y + badgeR + 7);
    octx.restore();

    if (idx === selectedIndex) {
      octx.save();
      roundRectPath(octx, r.x, r.y, r.w, r.h, 12);
      octx.lineWidth = lineW;
      octx.strokeStyle = '#2ea6ff';
      octx.stroke();
      octx.restore();
    }

    if (idx === swapTargetIndex) {
      octx.save();
      roundRectPath(octx, r.x, r.y, r.w, r.h, 12);
      octx.lineWidth = lineW;
      octx.strokeStyle = '#22c55e';
      octx.setLineDash([lineW * 2, lineW * 1.5]);
      octx.stroke();
      octx.restore();

      // Значок обмена
      octx.save();
      octx.fillStyle = 'rgba(34,197,94,0.92)';
      const cr = Math.max(18, canvas.width * 0.024);
      octx.beginPath();
      octx.arc(r.x + r.w / 2, r.y + r.h / 2, cr, 0, Math.PI * 2);
      octx.fill();
      octx.fillStyle = '#ffffff';
      octx.font = `700 ${Math.round(cr * 1.2)}px sans-serif`;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.fillText('⇄', r.x + r.w / 2, r.y + r.h / 2 + 1);
      octx.restore();
    }
  });
}

// --- Вспомогательные функции ---
function applyTemplateBackground(w, h) {
  ctx.fillStyle = currentTemplate === 'gold' || currentTemplate === 'film' ? '#121212' : '#ffffff';
  ctx.fillRect(0, 0, w, h);
}

function drawBuiltinOverlay(w, h, border, drawW, drawH, bottomExtra) {
  if (currentTemplate === 'polaroid') {
    ctx.fillStyle = '#555';
    ctx.font = `500 ${Math.round(w * 0.032)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText("Photo Studio • " + new Date().toLocaleDateString('ru-RU'), w / 2, h - bottomExtra * 0.42);
  } else if (currentTemplate === 'gold') {
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = Math.max(4, w * 0.009);
    ctx.strokeRect(border * 0.45, border * 0.45, w - border * 0.9, h - border * 0.9);
    ctx.lineWidth = Math.max(2, w * 0.004);
    ctx.strokeRect(border * 0.65, border * 0.65, w - border * 1.3, h - border * 1.3);
  } else if (currentTemplate === 'film') {
    drawFilmPerforation(w, h);
  } else if (currentTemplate === 'blur') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 6;
    ctx.strokeRect(border * 0.5, border * 0.5, w - border, h - border);
  }
}

function drawFilmPerforation(w, h) {
  ctx.fillStyle = '#ffffff';
  const holeW = 14, holeH = 20, gap = 20;
  const margin = 12;
  for (let y = margin; y < h - holeH; y += gap + holeH) {
    ctx.fillRect(margin, y, holeW, holeH);
    ctx.fillRect(w - margin - holeW, y, holeW, holeH);
  }
}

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

// --- Интерактив: выбор, сдвиг и обмен фото пальцем на предпросмотре ---
function getCanvasPoint(clientX, clientY) {
  const rect = overlayCanvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (overlayCanvas.width / rect.width),
    y: (clientY - rect.top) * (overlayCanvas.height / rect.height)
  };
}

function findHitIndex(pt) {
  for (let i = hitRects.length - 1; i >= 0; i--) {
    const r = hitRects[i];
    if (!r) continue;
    if (pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h) {
      return i;
    }
  }
  return null;
}

function onPointerDown(clientX, clientY) {
  const pt = getCanvasPoint(clientX, clientY);
  const idx = findHitIndex(pt);

  if (idx === null) {
    dragState = null;
    return;
  }

  selectedIndex = idx;
  swapTargetIndex = null;
  updateThumbsUI();
  updatePhotoEditorUI();

  dragState = {
    index: idx,
    startPt: pt,
    startOffsetX: photos[idx].offsetX || 0,
    startOffsetY: photos[idx].offsetY || 0,
    moved: false
  };

  drawOverlay();
}

function onPointerMove(clientX, clientY, event) {
  if (!dragState) return;

  if (event && event.cancelable) event.preventDefault();

  const pt = getCanvasPoint(clientX, clientY);
  const dx = pt.x - dragState.startPt.x;
  const dy = pt.y - dragState.startPt.y;

  if (!dragState.moved && Math.hypot(dx, dy) > 10) {
    dragState.moved = true;
  }
  if (!dragState.moved) return;

  const overIdx = findHitIndex(pt);

  if (overIdx !== null && overIdx !== dragState.index) {
    swapTargetIndex = overIdx;
    drawOverlay();
    return;
  }

  swapTargetIndex = null;

  const r = hitRects[dragState.index];
  if (!r) return;

  let newOx = dragState.startOffsetX + dx / r.w;
  let newOy = dragState.startOffsetY + dy / r.h;

  newOx = Math.max(-0.45, Math.min(0.45, newOx));
  newOy = Math.max(-0.45, Math.min(0.45, newOy));

  photos[dragState.index].offsetX = newOx;
  photos[dragState.index].offsetY = newOy;

  scheduleRender();
}

function onPointerUp() {
  if (!dragState) return;

  if (swapTargetIndex !== null && swapTargetIndex !== dragState.index) {
    const from = dragState.index;
    const to = swapTargetIndex;
    const tmp = photos[from];
    photos[from] = photos[to];
    photos[to] = tmp;
    selectedIndex = to;
    swapTargetIndex = null;
    updateThumbsUI();
    updatePhotoEditorUI();
    renderPreview();
  } else {
    swapTargetIndex = null;
    drawOverlay();
  }

  dragState = null;
}

// Touch events (мобильные)
overlayCanvas.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  const pt = getCanvasPoint(t.clientX, t.clientY);
  if (findHitIndex(pt) !== null) {
    if (e.cancelable) e.preventDefault();
    onPointerDown(t.clientX, t.clientY);
  }
}, { passive: false });

overlayCanvas.addEventListener('touchmove', (e) => {
  if (!dragState || e.touches.length !== 1) return;
  const t = e.touches[0];
  onPointerMove(t.clientX, t.clientY, e);
}, { passive: false });

overlayCanvas.addEventListener('touchend', () => {
  onPointerUp();
});

overlayCanvas.addEventListener('touchcancel', () => {
  onPointerUp();
});

// Mouse events (для проверки на компьютере)
overlayCanvas.addEventListener('mousedown', (e) => {
  onPointerDown(e.clientX, e.clientY);
});

window.addEventListener('mousemove', (e) => {
  if (!dragState) return;
  onPointerMove(e.clientX, e.clientY, e);
});

window.addEventListener('mouseup', () => {
  onPointerUp();
});

// --- Сохранение фото ---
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
