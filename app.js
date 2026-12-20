const tg = window.Telegram?.WebApp || {
  ready(){}, expand(){}, close(){},
  initDataUnsafe: {}, colorScheme: 'light',
  setHeaderColor(){}, setBackgroundColor(){}
};
tg.ready();
tg.expand();

// ВСТАВЬ СВОЙ URL ВЕБ-ПРИЛОЖЕНИЯ GOOGLE SCRIPT (заканчивается на /exec)
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycby_9kYrISxwlD7XV8j2HI8dtBXamcgckjEm3IzgEHEfRCx934NPTqj1cXQ3oJlPnIgo0A/exec";

// --- Тема (светлая / тёмная) ---
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const metaTheme = document.querySelector('meta[name="theme-color"]');

function applyTheme(theme, save = true) {
  document.documentElement.setAttribute('data-theme', theme);
  themeIcon.textContent = theme === 'dark' ? '☀' : '☾';

  const bg = theme === 'dark' ? '#0d0d0f' : '#f4f4f6';
  const header = theme === 'dark' ? '#0d0d0f' : '#f4f4f6';
  if (metaTheme) metaTheme.setAttribute('content', bg);

  try {
    tg.setHeaderColor?.(header);
    tg.setBackgroundColor?.(bg);
  } catch (e) {}

  if (save) localStorage.setItem('photoStudioTheme', theme);
}

(function initTheme() {
  const saved = localStorage.getItem('photoStudioTheme');
  const systemDark = tg.colorScheme === 'dark';
  const initial = saved || (systemDark ? 'dark' : 'light');
  applyTheme(initial, false);
})();

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark', true);
});

// Если пользователь не выбирал вручную — слушаем смену темы в Telegram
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
const downloadBtn = document.getElementById('downloadBtn');
const statusMsg = document.getElementById('statusMsg');

let photoDataUrls = [];
let customFrameImg = null;
let customFrameHole = null;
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

// --- 2. Режим и шаблоны ---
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

// --- 3. Своя PNG-рамка ---
frameInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;

  customFrameImg = await loadImageFromFile(file);
  customFrameHole = detectTransparentHole(customFrameImg);
  frameStatus.textContent = `Загружена: ${file.name} (${customFrameImg.width}×${customFrameImg.height})`;
  schedulePreview();
});

// --- 4. Предпросмотр ---
function schedulePreview() {
  if (!photoDataUrls.length) return;
  clearTimeout(renderTimer);
  statusMsg.textContent = "Обновляю...";
  renderTimer = setTimeout(async () => {
    await renderPreview();
    statusMsg.textContent = "Готово к сохранению";
  }, 120);
}

async function renderPreview() {
  const mode = document.querySelector('input[name="mode"]:checked').value;
  const images = await Promise.all(photoDataUrls.map(loadImageFromSrc));
  if (!images.length) return;

  if (currentTemplate === 'custom' && customFrameImg) {
    await drawWithCustomFrame(images, mode);
    return;
  }

  if (mode === 'frame') {
    drawFrameModeNoCrop(images);
  } else {
    drawCollageModeNoCrop(images);
  }
}

// --- Режим "В одну рамку" без обрезки ---
function drawFrameModeNoCrop(images) {
  const border = 48;
  const bottomExtra = currentTemplate === 'polaroid' ? 110 : 0;
  const gap = 16;

  let innerW = 780;
  const ratios = images.map(img => img.width / img.height);

  let heights = ratios.map(r => innerW / r);
  let totalInnerH = heights.reduce((a, b) => a + b, 0) + gap * (images.length - 1);

  const MAX_INNER_H = 1750;
  let scale = 1;
  if (totalInnerH > MAX_INNER_H) {
    scale = MAX_INNER_H / totalInnerH;
    innerW = Math.round(innerW * scale);
    heights = heights.map(h => h * scale);
    totalInnerH = MAX_INNER_H;
  }

  canvas.width = Math.round(innerW + border * 2);
  canvas.height = Math.round(totalInnerH + border * 2 + bottomExtra);

  applyTemplateBackground(canvas.width, canvas.height);

  let y = border;
  images.forEach((img, i) => {
    const h = heights[i];
    const w = innerW;

    ctx.save();
    roundRectPath(ctx, border, y, w, h, 12);
    ctx.clip();
    ctx.drawImage(img, border, y, w, h);
    ctx.restore();

    y += h + gap;
  });

  drawBuiltinOverlay(canvas.width, canvas.height, border, innerW, totalInnerH, bottomExtra);
}

// --- Режим "Коллаж" без обрезки ---
function drawCollageModeNoCrop(images) {
  const W = 1080;
  const pad = 30;
  const gap = 16;
  const innerW = W - pad * 2;
  const ratios = images.map(img => img.width / img.height);

  const rows = [];
  for (let i = 0; i < images.length; i += 2) {
    rows.push(images.slice(i, i + 2).map((img, idx) => ({
      img,
      ratio: ratios[i + idx]
    })));
  }

  const rowLayouts = [];
  rows.forEach((row) => {
    if (row.length === 2) {
      const H = (innerW - gap) / (row[0].ratio + row[1].ratio);
      rowLayouts.push({
        H,
        items: [
          { img: row[0].img, w: H * row[0].ratio, h: H },
          { img: row[1].img, w: H * row[1].ratio, h: H }
        ]
      });
    } else {
      const r = row[0].ratio;
      let H = Math.min(innerW / r, 640);
      let w = H * r;
      if (w > innerW) { w = innerW; H = w / r; }
      rowLayouts.push({
        H,
        items: [{ img: row[0].img, w, h: H, centered: true }]
      });
    }
  });

  const totalH = pad * 2 + rowLayouts.reduce((sum, r) => sum + r.H, 0) + gap * (rowLayouts.length - 1);
  canvas.width = W;
  canvas.height = Math.round(totalH);

  applyTemplateBackground(canvas.width, canvas.height);

  let y = pad;
  rowLayouts.forEach((row) => {
    let x = row.items[0].centered ? pad + (innerW - row.items[0].w) / 2 : pad;

    row.items.forEach((item) => {
      ctx.save();
      roundRectPath(ctx, x, y, item.w, item.h, 14);
      ctx.clip();
      ctx.drawImage(item.img, x, y, item.w, item.h);
      ctx.restore();

      ctx.save();
      roundRectPath(ctx, x, y, item.w, item.h, 14);
      ctx.lineWidth = 3;
      ctx.strokeStyle = currentTemplate === 'gold' ? '#d4af37' : 'rgba(0,0,0,0.08)';
      ctx.stroke();
      ctx.restore();

      x += item.w + gap;
    });
    y += row.H + gap;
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

// --- Своя PNG-рамка ---
async function drawWithCustomFrame(images, mode) {
  const maxSide = 1400;
  const scale = Math.min(1, maxSide / Math.max(customFrameImg.width, customFrameImg.height));

  canvas.width = Math.round(customFrameImg.width * scale);
  canvas.height = Math.round(customFrameImg.height * scale);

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
    const ratios = images.map(img => img.width / img.height);
    let totalNatH = ratios.reduce((sum, r) => sum + hw / r, 0) + gap * (images.length - 1);
    let fitScale = Math.min(1, hh / totalNatH);
    let curW = hw * fitScale;
    let curX = hx + (hw - curW) / 2;
    let curY = hy + (hh - totalNatH * fitScale) / 2;

    images.forEach((img, i) => {
      const h = (hw / ratios[i]) * fitScale;
      ctx.save();
      roundRectPath(ctx, curX, curY, curW, h, 8);
      ctx.clip();
      ctx.drawImage(img, curX, curY, curW, h);
      ctx.restore();
      curY += h + gap * fitScale;
    });
  } else {
    drawCollageInsideBox(images, hx, hy, hw, hh);
  }

  ctx.drawImage(customFrameImg, 0, 0, canvas.width, canvas.height);
}

function drawCollageInsideBox(images, bx, by, bw, bh) {
  const gap = 8;
  const ratios = images.map(img => img.width / img.height);
  const rows = [];
  for (let i = 0; i < images.length; i += 2) {
    rows.push(images.slice(i, i + 2).map((img, idx) => ({
      img,
      ratio: ratios[i + idx]
    })));
  }

  const rowH = [];
  let totalH = 0;
  rows.forEach(row => {
    if (row.length === 2) {
      const H = (bw - gap) / (row[0].ratio + row[1].ratio);
      rowH.push(H);
      totalH += H;
    } else {
      const H = Math.min(bw / row[0].ratio, bh * 0.5);
      rowH.push(H);
      totalH += H;
    }
  });
  totalH += gap * (rows.length - 1);

  const fit = Math.min(1, bh / totalH);
  let curY = by + (bh - totalH * fit) / 2;

  rows.forEach((row, rIdx) => {
    const H = rowH[rIdx] * fit;
    if (row.length === 2) {
      const totalW = (row[0].ratio + row[1].ratio) * H + gap * fit;
      let curX = bx + (bw - totalW) / 2;
      row.forEach(item => {
        const w = item.ratio * H;
        ctx.save();
        roundRectPath(ctx, curX, curY, w, H, 8);
        ctx.clip();
        ctx.drawImage(item.img, curX, curY, w, H);
        ctx.restore();
        curX += w + gap * fit;
      });
    } else {
      const w = row[0].ratio * H;
      const curX = bx + (bw - w) / 2;
      ctx.save();
      roundRectPath(ctx, curX, curY, w, H, 8);
      ctx.clip();
      ctx.drawImage(row[0].img, curX, curY, w, H);
      ctx.restore();
    }
    curY += H + gap * fit;
  });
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

function roundRectPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

// --- Кнопка "Сохранить фото" ---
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
