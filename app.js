// Поддержка работы и в Telegram, и в обычном браузере для теста
const tg = window.Telegram?.WebApp || { ready(){}, expand(){}, initDataUnsafe: {} };
tg.ready();
tg.expand();

// ВСТАВЬ СВОЙ URL ВЕБ-ПРИЛОЖЕНИЯ GOOGLE SCRIPT (заканчивается на /exec)
const SCRIPT_URL = "ВСТАВЬ_СЮДА_ТВОЙ_URL_/exec";

const fileInput = document.getElementById('fileInput');
const frameInput = document.getElementById('frameInput');
const previewThumbs = document.getElementById('previewThumbs');
const editorPanel = document.getElementById('editorPanel');
const templateList = document.getElementById('templateList');
const customFrameBox = document.getElementById('customFrameBox');
const frameStatus = document.getElementById('frameStatus');
const canvas = document.getElementById('resultCanvas');
const ctx = canvas.getContext('2d');
const downloadBtn = document.getElementById('downloadBtn');
const sendBtn = document.getElementById('sendBtn');
const statusMsg = document.getElementById('statusMsg');

let photoDataUrls = [];
let customFrameImg = null;
let currentTemplate = 'polaroid';
let renderTimer = null;

// --- 1. Загрузка фото ---
fileInput.addEventListener('change', async (e) => {
  const files = Array.from(e.target.files).slice(0, 5);
  if (!files.length) return;

  previewThumbs.innerHTML = '';
  photoDataUrls = [];

  for (const file of files) {
    const dataUrl = await fileToDataUrl(file);
    photoDataUrls.push(dataUrl);

    const img = document.createElement('img');
    img.src = dataUrl;
    previewThumbs.appendChild(img);
  }

  editorPanel.classList.remove('hidden');
  schedulePreview();
});

// --- 2. Переключение режима / шаблона ---
document.querySelectorAll('input[name="mode"]').forEach(r => {
  r.addEventListener('change', schedulePreview);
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
  schedulePreview();
});

// --- 3. Загрузка своей PNG-рамки ---
frameInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  customFrameImg = await loadImageFromFile(file);
  frameStatus.textContent = `Загружена рамка: ${file.name} (${customFrameImg.width}×${customFrameImg.height})`;
  schedulePreview();
});

// --- 4. Планировщик предпросмотра ---
function schedulePreview() {
  if (!photoDataUrls.length) return;
  clearTimeout(renderTimer);
  statusMsg.textContent = "Обновляю предпросмотр...";
  renderTimer = setTimeout(async () => {
    await renderPreview();
    statusMsg.textContent = "Предпросмотр готов. Можно скачать или сохранить.";
  }, 120);
}

// --- 5. Основная отрисовка (Предпросмотр) ---
async function renderPreview() {
  const mode = document.querySelector('input[name="mode"]:checked').value;
  const images = await Promise.all(photoDataUrls.map(loadImageFromSrc));
  if (!images.length) return;

  // Базовый размер выходного фото
  const MAX_SIDE = 1080;

  if (mode === 'frame') {
    await drawFrameMode(images, MAX_SIDE);
  } else {
    await drawCollageMode(images, MAX_SIDE);
  }
}

// --- Режим "В одну рамку" ---
async function drawFrameMode(images, maxSide) {
  // Если загружена своя PNG-рамка и выбран шаблон custom — подгоняем пропорции под неё
  if (currentTemplate === 'custom' && customFrameImg) {
    const scale = maxSide / Math.max(customFrameImg.width, customFrameImg.height);
    canvas.width = Math.round(customFrameImg.width * scale);
    canvas.height = Math.round(customFrameImg.height * scale);

    drawBaseForFrame(images, canvas.width, canvas.height);
    // Накладываем PNG-рамку поверх
    ctx.drawImage(customFrameImg, 0, 0, canvas.width, canvas.height);
    return;
  }

  // Встроенные шаблоны
  if (images.length === 1) {
    // Одно фото в рамке
    const img = images[0];
    const border = 70;
    const bottomExtra = currentTemplate === 'polaroid' ? 150 : 0;

    const targetW = Math.min(maxSide, 900);
    const scale = targetW / img.width;
    let drawW = img.width * scale;
    let drawH = img.height * scale;

    canvas.width = Math.round(drawW + border * 2);
    canvas.height = Math.round(drawH + border * 2 + bottomExtra);

    applyTemplateBackground(canvas.width, canvas.height);
    ctx.drawImage(img, border, border, drawW, drawH);

    // Эффект шаблона поверх
    drawBuiltinOverlay(canvas.width, canvas.height, border, drawW, drawH, bottomExtra);
  } else {
    // Несколько фото в ОДНУ рамку (вертикальная фотополоса)
    const stripW = 760;
    const padding = 36;
    const gap = 18;

    // Считаем высоту ячеек
    let cellH = 440;
    const totalH = padding * 2 + images.length * cellH + (images.length - 1) * gap + (currentTemplate === 'polaroid' ? 110 : 0);

    canvas.width = stripW;
    canvas.height = Math.min(totalH, 1600);

    applyTemplateBackground(canvas.width, canvas.height);

    let y = padding;
    const imgW = canvas.width - padding * 2;

    images.forEach((img) => {
      const drawH = Math.min(cellH, canvas.height - y - padding - 30);
      ctx.save();
      roundRectPath(ctx, padding, y, imgW, drawH, 14);
      ctx.clip();
      drawImageCover(ctx, img, padding, y, imgW, drawH);
      ctx.restore();
      y += drawH + gap;
    });

    drawBuiltinOverlay(canvas.width, canvas.height, padding, imgW, y - padding, currentTemplate === 'polaroid' ? 80 : 0);
  }
}

// --- Режим "Коллаж" ---
async function drawCollageMode(images, maxSide) {
  const size = 1000;
  canvas.width = size;
  canvas.height = size;

  // Фон
  ctx.fillStyle = currentTemplate === 'gold' ? '#141414' : '#ffffff';
  ctx.fillRect(0, 0, size, size);

  const pad = 28;
  const gap = 16;
  const innerW = size - pad * 2;
  const innerH = size - pad * 2;

  // Сетка
  const count = images.length;
  let cols, rows;
  if (count === 1) { cols = 1; rows = 1; }
  else if (count === 2) { cols = 1; rows = 2; }
  else if (count <= 4) { cols = 2; rows = 2; }
  else { cols = 2; rows = 3; }

  const cellW = (innerW - gap * (cols - 1)) / cols;
  const cellH = (innerH - gap * (rows - 1)) / rows;

  images.forEach((img, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    if (row >= rows) return;
    const x = pad + col * (cellW + gap);
    const y = pad + row * (cellH + gap);

    ctx.save();
    roundRectPath(ctx, x, y, cellW, cellH, 16);
    ctx.clip();
    drawImageCover(ctx, img, x, y, cellW, cellH);
    ctx.restore();

    // Обводка ячейки
    ctx.save();
    roundRectPath(ctx, x, y, cellW, cellH, 16);
    ctx.lineWidth = 3;
    ctx.strokeStyle = currentTemplate === 'gold' ? '#d4af37' : 'rgba(0,0,0,0.08)';
    ctx.stroke();
    ctx.restore();
  });

  // Если своя PNG-рамка выбрана и в режиме коллажа — накладываем её тоже
  if (currentTemplate === 'custom' && customFrameImg) {
    ctx.drawImage(customFrameImg, 0, 0, size, size);
  } else if (currentTemplate === 'film') {
    drawFilmPerforation(size, size);
  }
}

// --- Вспомогательные функции отрисовки ---

function applyTemplateBackground(w, h) {
  if (currentTemplate === 'gold') {
    ctx.fillStyle = '#121212';
  } else if (currentTemplate === 'film') {
    ctx.fillStyle = '#101010';
  } else {
    ctx.fillStyle = '#ffffff';
  }
  ctx.fillRect(0, 0, w, h);
}

function drawBaseForFrame(images, w, h) {
  // Рисуем подложку под свою PNG-рамку
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  const pad = Math.round(w * 0.08);
  if (images.length === 1) {
    drawImageCover(ctx, images[0], pad, pad, w - pad * 2, h - pad * 2);
  } else {
    const gap = 12;
    const cellH = (h - pad * 2 - gap * (images.length - 1)) / images.length;
    images.forEach((img, i) => {
      drawImageCover(ctx, img, pad, pad + i * (cellH + gap), w - pad * 2, cellH);
    });
  }
}

function drawBuiltinOverlay(w, h, border, drawW, drawH, bottomExtra) {
  if (currentTemplate === 'polaroid') {
    // Подпись снизу
    ctx.fillStyle = '#555';
    ctx.font = `500 ${Math.round(w * 0.035)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText("Telegram Mini App • " + new Date().toLocaleDateString('ru-RU'), w / 2, h - bottomExtra * 0.45);
  } else if (currentTemplate === 'gold') {
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = Math.max(4, w * 0.01);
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
  const holeW = 16, holeH = 22, gap = 22;
  const margin = 14;
  for (let y = margin; y < h - holeH; y += gap + holeH) {
    ctx.fillRect(margin, y, holeW, holeH);
    ctx.fillRect(w - margin - holeW, y, holeW, holeH);
  }
}

function drawImageCover(c, img, x, y, w, h) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// --- 6. Кнопки скачивания и сохранения ---

downloadBtn.addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/jpeg', 0.92);
  a.download = `photo_${Date.now()}.jpg`;
  a.click();
  statusMsg.textContent = "Фото скачано на телефон.";
});

sendBtn.addEventListener('click', async () => {
  if (SCRIPT_URL.includes("ВСТАВЬ_СЮДА")) {
    statusMsg.textContent = "Сначала укажи SCRIPT_URL в app.js!";
    return;
  }

  sendBtn.disabled = true;
  sendBtn.textContent = "Сохраняю...";

  try {
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    const res = await fetch(SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        userId: tg.initDataUnsafe?.user?.id || "anon",
        mode: document.querySelector('input[name="mode"]:checked').value + ":" + currentTemplate,
        image: dataUrl
      })
    });
    const json = await res.json();
    if (json.status === "ok") {
      statusMsg.textContent = json.url
        ? "Сохранено! Ссылка: " + json.url
        : "Сохранено в таблицу!";
    } else {
      statusMsg.textContent = "Ошибка сервера: " + (json.message || "неизвестно");
    }
  } catch (err) {
    statusMsg.textContent = "Не удалось отправить на сервер, но можно скачать кнопкой выше.";
  }

  sendBtn.disabled = false;
  sendBtn.textContent = "☁️ Сохранить в Диск/Таблицу";
});

// --- 7. Утилиты чтения файлов ---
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
