const tg = window.Telegram?.WebApp || {
  ready(){}, expand(){}, close(){},
  initDataUnsafe: {}, colorScheme: 'light',
  setHeaderColor(){}, setBackgroundColor(){}
};
tg.ready();
tg.expand();

// ВСТАВЬ СЮДА СВОЙ URL ВЕБ-ПРИЛОЖЕНИЯ GOOGLE SCRIPT (заканчивается на /exec)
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
const resetPhotoBtn = document.getElementById('resetPhotoBtn');
const swapModeBtn = document.getElementById('swapModeBtn');
const autoLayoutBtn = document.getElementById('autoLayoutBtn');
const layerUpBtn = document.getElementById('layerUpBtn');
const layerDownBtn = document.getElementById('layerDownBtn');
const editorHint = document.getElementById('editorHint');

// --- Константы ---
const MAX_PHOTOS = 15;
const STAGE_W = 1000;
const STAGE_H = 1100;
const SNAP_GAP = 16;
const SNAP_THRESHOLD = 28;

// --- Состояние ---
// Фото: { dataUrl, img, aspect, scale, x, y, w, h }
let photos = [];
let customFrameImg = null;
let customFrameHole = null;
let currentTemplate = 'polaroid';
let selectedIndex = 0;
let swapMode = false;
let swapFirstIndex = null;
let dragState = null;
let activeSnap = null;
let renderScheduled = false;

// Вспомогательный офскрин для адаптивной рамки
const maskCanvas = document.createElement('canvas');
const maskCtx = maskCanvas.getContext('2d');
const frameCanvas = document.createElement('canvas');
const frameCtx = frameCanvas.getContext('2d');

// --- 1. Загрузка фото ---
fileInput.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files || []).slice(0, MAX_PHOTOS);
  if (!files.length) return;

  statusMsg.textContent = "Загружаю фотографии...";

  const loaded = [];
  for (const file of files) {
    try {
      const dataUrl = await fileToDataUrl(file);
      const img = await loadImageFromSrc(dataUrl);
      const aspect = img.width / img.height;
      const scale = 1.0;
      loaded.push({
        dataUrl,
        img,
        aspect,
        scale,
        x: 0,
        y: 0,
        w: 0,
        h: 0
      });
    } catch (err) {
      console.warn("Ошибка загрузки файла", err);
    }
  }

  if (!loaded.length) {
    statusMsg.textContent = "Не удалось загрузить фото.";
    return;
  }

  photos = loaded;
  selectedIndex = 0;
  swapMode = false;
  swapFirstIndex = null;
  updateSwapButtonUI();

  editorPanel.classList.remove('hidden');
  autoArrangePhotos();
  updateThumbsUI();
  updatePhotoEditorUI();
  renderAll();

  statusMsg.textContent = `Загружено фото: ${photos.length}. Перетаскивай их по полю.`;
});

// --- 2. Автоматическая раскладка (без обрезки) ---
function autoArrangePhotos() {
  const N = photos.length;
  if (!N) return;

  let cols = 1;
  if (N <= 2) cols = 1;
  else if (N <= 4) cols = 2;
  else if (N <= 9) cols = 2;
  else cols = 3;

  const rows = Math.ceil(N / cols);
  const gap = SNAP_GAP;
  const marginX = 70;
  const marginY = 70;
  const availW = STAGE_W - marginX * 2;
  const availH = STAGE_H - marginY * 2;

  const cellW = (availW - gap * (cols - 1)) / cols;
  const cellH = (availH - gap * (rows - 1)) / rows;

  photos.forEach((p, idx) => {
    p.scale = 1.0;
    const col = idx % cols;
    const row = Math.floor(idx / cols);

    // Подгоняем размер так, чтобы фото целиком влезало в свою ячейку
    const maxW = cellW;
    const maxH = cellH;
    let w = maxW;
    let h = w / p.aspect;
    if (h > maxH) {
      h = maxH;
      w = h * p.aspect;
    }

    p.w = w;
    p.h = h;

    const cellX = marginX + col * (cellW + gap);
    const cellY = marginY + row * (cellH + gap);

    p.x = cellX + (cellW - w) / 2;
    p.y = cellY + (cellH - h) / 2;
  });
}

// --- 3. Миниатюры ---
function updateThumbsUI() {
  previewThumbs.innerHTML = '';

  photos.forEach((p, idx) => {
    const wrap = document.createElement('div');
    wrap.className = 'thumb-item';
    if (idx === selectedIndex) wrap.classList.add('active');
    if (swapFirstIndex === idx) wrap.classList.add('swap-source');

    const img = document.createElement('img');
    img.src = p.dataUrl;

    const del = document.createElement('button');
    del.className = 'thumb-del';
    del.type = 'button';
    del.textContent = '✕';
    del.addEventListener('click', (ev) => {
      ev.stopPropagation();
      removePhoto(idx);
    });

    wrap.appendChild(img);
    wrap.appendChild(del);

    wrap.addEventListener('click', () => {
      if (swapMode) {
        handleSwapClick(idx);
        return;
      }
      selectedIndex = idx;
      updateThumbsUI();
      updatePhotoEditorUI();
      drawOverlay();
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
  swapFirstIndex = null;

  updateThumbsUI();
  updatePhotoEditorUI();
  renderAll();
}

// --- 4. Режим, шаблоны, своя рамка ---
document.querySelectorAll('input[name="mode"]').forEach(r => {
  r.addEventListener('change', () => {
    autoArrangePhotos();
    renderAll();
  });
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
  renderAll();
});

frameInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  customFrameImg = await loadImageFromFile(file);
  customFrameHole = detectTransparentHole(customFrameImg);
  frameStatus.textContent = `Загружена: ${file.name} (${customFrameImg.width}×${customFrameImg.height})`;
  renderAll();
});

// --- 5. Редактор ---
function updatePhotoEditorUI() {
  if (!photos.length) {
    photoEditor.classList.add('hidden');
    return;
  }

  photoEditor.classList.remove('hidden');
  const p = photos[selectedIndex];
  selectedLabel.textContent = `Фото №${selectedIndex + 1} из ${photos.length}`;

  const pct = Math.round(p.scale * 100);
  sizeSlider.value = Math.max(30, Math.min(250, pct));
  sizeValue.textContent = `${Math.round(p.scale * 100)}%`;

  layerUpBtn.disabled = selectedIndex === photos.length - 1;
  layerDownBtn.disabled = selectedIndex === 0;
}

function applyScaleToSelected(newScale) {
  const p = photos[selectedIndex];
  if (!p) return;

  const clamped = Math.max(0.3, Math.min(2.5, newScale));
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;

  p.scale = clamped;
  // Базовый размер берем из текущего отношения w / scale или пересчитываем
  // Чтобы не накапливать погрешность, храним baseW пропорционально размеру ячейки:
  const baseW = p.baseW || (p.w / (p.lastScale || 1));
  p.baseW = baseW;
  p.lastScale = clamped;

  p.w = baseW * clamped;
  p.h = p.w / p.aspect;

  // Сохраняем центр при изменении размера
  p.x = cx - p.w / 2;
  p.y = cy - p.h / 2;

  sizeValue.textContent = `${Math.round(clamped * 100)}%`;
  scheduleRender();
}

// Инициализируем baseW и lastScale при первом использовании
function ensureBaseSize(p) {
  if (!p.baseW) {
    p.baseW = p.w;
    p.lastScale = 1;
  }
}

sizeSlider.addEventListener('input', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  ensureBaseSize(p);
  const val = Number(sizeSlider.value) / 100;
  p.scale = val;
  applyScaleToSelected(val);
});

sizeMinusBtn.addEventListener('click', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  ensureBaseSize(p);
  const next = p.scale - 0.1;
  sizeSlider.value = Math.round(next * 100);
  p.scale = next;
  applyScaleToSelected(next);
});

sizePlusBtn.addEventListener('click', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  ensureBaseSize(p);
  const next = p.scale + 0.1;
  sizeSlider.value = Math.round(next * 100);
  p.scale = next;
  applyScaleToSelected(next);
});

resetPhotoBtn.addEventListener('click', () => {
  autoArrangePhotos();
  updatePhotoEditorUI();
  renderAll();
});

autoLayoutBtn.addEventListener('click', () => {
  autoArrangePhotos();
  updatePhotoEditorUI();
  renderAll();
});

layerUpBtn.addEventListener('click', () => {
  if (selectedIndex >= photos.length - 1) return;
  const tmp = photos[selectedIndex];
  photos[selectedIndex] = photos[selectedIndex + 1];
  photos[selectedIndex + 1] = tmp;
  selectedIndex++;
  updateThumbsUI();
  updatePhotoEditorUI();
  renderAll();
});

layerDownBtn.addEventListener('click', () => {
  if (selectedIndex <= 0) return;
  const tmp = photos[selectedIndex];
  photos[selectedIndex] = photos[selectedIndex - 1];
  photos[selectedIndex - 1] = tmp;
  selectedIndex--;
  updateThumbsUI();
  updatePhotoEditorUI();
  renderAll();
});

// --- Режим обмена местами ---
function updateSwapButtonUI() {
  if (swapMode) {
    swapModeBtn.classList.add('active');
    swapModeBtn.textContent = swapFirstIndex === null
      ? "Выбери 1-е фото"
      : "Выбери 2-е фото";
  } else {
    swapModeBtn.classList.remove('active');
    swapModeBtn.textContent = "⇄ Поменять местами";
  }
}

swapModeBtn.addEventListener('click', () => {
  swapMode = !swapMode;
  swapFirstIndex = null;
  updateSwapButtonUI();
  updateThumbsUI();
  drawOverlay();
});

function handleSwapClick(idx) {
  if (swapFirstIndex === null) {
    swapFirstIndex = idx;
    selectedIndex = idx;
    updateSwapButtonUI();
    updateThumbsUI();
    drawOverlay();
    return;
  }

  if (swapFirstIndex === idx) {
    swapFirstIndex = null;
    updateSwapButtonUI();
    updateThumbsUI();
    drawOverlay();
    return;
  }

  // Меняем позиции двух фото
  const a = photos[swapFirstIndex];
  const b = photos[idx];

  const ax = a.x, ay = a.y;
  const bx = b.x, by = b.y;

  a.x = bx; a.y = by;
  b.x = ax; b.y = ay;

  selectedIndex = idx;
  swapMode = false;
  swapFirstIndex = null;
  updateSwapButtonUI();
  updateThumbsUI();
  updatePhotoEditorUI();
  renderAll();
}

// --- 6. Отрисовка ---
function scheduleRender() {
  if (renderScheduled) return;
  renderScheduled = true;
  requestAnimationFrame(() => {
    renderScheduled = false;
    renderAll();
  });
}

function renderAll() {
  if (!photos.length) return;

  canvas.width = STAGE_W;
  canvas.height = STAGE_H;
  overlayCanvas.width = STAGE_W;
  overlayCanvas.height = STAGE_H;

  ctx.clearRect(0, 0, STAGE_W, STAGE_H);

  const mode = document.querySelector('input[name="mode"]:checked').value;

  if (currentTemplate === 'custom' && customFrameImg) {
    drawCustomTemplateScene();
  } else {
    // Сначала рисуем адаптивную рамку вокруг фактического расположения фото
    drawAdaptiveFrame(ctx, STAGE_W, STAGE_H);

    // Затем рисуем фото с учётом слоёв (порядка в массиве)
    photos.forEach((p) => {
      drawPhotoItem(ctx, p);
    });

    // Дополнительные элементы шаблона
    drawTemplateForeground(ctx, STAGE_W, STAGE_H);
  }

  drawOverlay();
}

// --- Отрисовка одного фото ---
function drawPhotoItem(c, p) {
  c.save();
  roundRectPath(c, p.x, p.y, p.w, p.h, 14);
  c.clip();
  c.drawImage(p.img, p.x, p.y, p.w, p.h);
  c.restore();

  // Тонкая окантовка каждого фото
  c.save();
  roundRectPath(c, p.x, p.y, p.w, p.h, 14);
  c.lineWidth = 3;
  c.strokeStyle = currentTemplate === 'gold'
    ? '#d4af37'
    : 'rgba(0,0,0,0.08)';
  c.stroke();
  c.restore();
}

// --- Адаптивная нестандартная рамка вокруг группы фото ---
function drawAdaptiveFrame(c, W, H) {
  if (!photos.length) return;

  const pad = currentTemplate === 'polaroid'
    ? 40
    : currentTemplate === 'gold'
      ? 46
      : currentTemplate === 'film'
        ? 48
        : 34;

  // Рисуем маску из всех фото, увеличенных на pad
  maskCanvas.width = W;
  maskCanvas.height = H;
  maskCtx.clearRect(0, 0, W, H);

  maskCtx.fillStyle = '#ffffff';
  photos.forEach(p => {
    const x = p.x - pad;
    const y = p.y - pad;
    const w = p.w + pad * 2;
    const h = p.h + pad * 2;
    roundRectPath(maskCtx, x, y, w, h, 26);
    maskCtx.fill();
  });

  // Определяем цвета шаблона
  let fillColor = '#ffffff';
  let strokeColor = '#e2e2ea';
  let strokeWidth = 0;

  if (currentTemplate === 'polaroid') {
    fillColor = '#ffffff';
    strokeColor = '#e4e4eb';
    strokeWidth = 4;
  } else if (currentTemplate === 'gold') {
    fillColor = '#141414';
    strokeColor = '#d4af37';
    strokeWidth = 8;
  } else if (currentTemplate === 'film') {
    fillColor = '#111111';
    strokeColor = '#111111';
    strokeWidth = 6;
  } else if (currentTemplate === 'blur') {
    fillColor = 'rgba(255,255,255,0.92)';
    strokeColor = 'rgba(255,255,255,0.98)';
    strokeWidth = 6;
  }

  // Копируем маску в цветной слой
  frameCanvas.width = W;
  frameCanvas.height = H;
  frameCtx.clearRect(0, 0, W, H);

  // Заливка внутренней области
  frameCtx.drawImage(maskCanvas, 0, 0);
  frameCtx.globalCompositeOperation = 'source-in';
  frameCtx.fillStyle = fillColor;
  frameCtx.fillRect(0, 0, W, H);
  frameCtx.globalCompositeOperation = 'source-over';

  // Внешняя обводка по контуру (8 направлений)
  if (strokeWidth > 0) {
    const coloredMask = document.createElement('canvas');
    coloredMask.width = W;
    coloredMask.height = H;
    const cmCtx = coloredMask.getContext('2d');
    cmCtx.drawImage(maskCanvas, 0, 0);
    cmCtx.globalCompositeOperation = 'source-in';
    cmCtx.fillStyle = strokeColor;
    cmCtx.fillRect(0, 0, W, H);

    for (let a = 0; a < 8; a++) {
      const angle = (Math.PI * 2 / 8) * a;
      const dx = Math.cos(angle) * strokeWidth;
      const dy = Math.sin(angle) * strokeWidth;
      c.drawImage(coloredMask, dx, dy);
    }
  }

  // Рисуем саму залитую форму поверх обводки
  c.drawImage(frameCanvas, 0, 0);
}

// --- Дополнительные эффекты поверх фото ---
function drawTemplateForeground(c, W, H) {
  if (!photos.length) return;

  if (currentTemplate === 'polaroid') {
    // Подпись под самой нижней точкой группы фото
    let maxY = 0;
    photos.forEach(p => { if (p.y + p.h > maxY) maxY = p.y + p.h; });

    c.fillStyle = '#666';
    c.font = '500 26px sans-serif';
    c.textAlign = 'center';
    c.fillText("Photo Studio • " + new Date().toLocaleDateString('ru-RU'), W / 2, Math.min(H - 16, maxY + 62));
  } else if (currentTemplate === 'film') {
    // Перфорация по краям общего холста / вокруг группы
    drawFilmPerforation(c, W, H);
  }
}

function drawFilmPerforation(c, W, H) {
  c.fillStyle = '#ffffff';
  const holeW = 14, holeH = 20, gap = 22;
  const margin = 10;
  for (let y = margin; y < H - holeH; y += gap + holeH) {
    c.fillRect(margin, y, holeW, holeH);
    c.fillRect(W - margin - holeW, y, holeW, holeH);
  }
}

// --- Своя PNG-рамка ---
function drawCustomTemplateScene() {
  if (!customFrameImg) return;

  const maxSide = 1400;
  const scale = Math.min(1, maxSide / Math.max(customFrameImg.width, customFrameImg.height));
  const fw = Math.round(customFrameImg.width * scale);
  const fh = Math.round(customFrameImg.height * scale);

  canvas.width = fw;
  canvas.height = fh;
  overlayCanvas.width = fw;
  overlayCanvas.height = fh;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, fw, fh);

  const hole = customFrameHole || {
    x: Math.round(fw * 0.08),
    y: Math.round(fh * 0.08),
    w: Math.round(fw * 0.84),
    h: Math.round(fh * 0.84)
  };

  // Масштабируем координаты фото из STAGE_W/H внутрь окна PNG-рамки
  const hx = Math.round(hole.x * scale);
  const hy = Math.round(hole.y * scale);
  const hw = Math.round(hole.w * scale);
  const hh = Math.round(hole.h * scale);

  const sx = hw / STAGE_W;
  const sy = hh / STAGE_H;

  ctx.save();
  ctx.beginPath();
  ctx.rect(hx, hy, hw, hh);
  ctx.clip();

  photos.forEach(p => {
    const px = hx + p.x * sx;
    const py = hy + p.y * sy;
    const pw = p.w * sx;
    const ph = p.h * sy;

    ctx.save();
    roundRectPath(ctx, px, py, pw, ph, 8);
    ctx.clip();
    ctx.drawImage(p.img, px, py, pw, ph);
    ctx.restore();
  });

  ctx.restore();

  ctx.drawImage(customFrameImg, 0, 0, fw, fh);
}

// --- Слой выделения и подсказок (не попадает в итог) ---
function drawOverlay() {
  octx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
  if (!photos.length) return;

  const scaleX = overlayCanvas.width / STAGE_W;
  const scaleY = overlayCanvas.height / STAGE_H;

  // Рисуем номера и рамки
  photos.forEach((p, idx) => {
    const x = p.x * scaleX;
    const y = p.y * scaleY;
    const w = p.w * scaleX;
    const h = p.h * scaleY;

    // Номер фото
    const badgeR = 15;
    octx.save();
    octx.beginPath();
    octx.arc(x + badgeR + 6, y + badgeR + 6, badgeR, 0, Math.PI * 2);
    octx.fillStyle = 'rgba(0,0,0,0.62)';
    octx.fill();
    octx.fillStyle = '#fff';
    octx.font = '700 16px sans-serif';
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';
    octx.fillText(String(idx + 1), x + badgeR + 6, y + badgeR + 7);
    octx.restore();

    if (idx === selectedIndex) {
      octx.save();
      roundRectPath(octx, x, y, w, h, 14 * scaleX);
      octx.lineWidth = 5;
      octx.strokeStyle = swapMode ? '#22c55e' : '#2ea6ff';
      octx.stroke();
      octx.restore();
    }

    if (swapFirstIndex === idx) {
      octx.save();
      roundRectPath(octx, x, y, w, h, 14 * scaleX);
      octx.lineWidth = 6;
      octx.strokeStyle = '#22c55e';
      octx.setLineDash([12, 8]);
      octx.stroke();
      octx.restore();
    }
  });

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
