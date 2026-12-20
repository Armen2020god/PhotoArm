// Поддержка работы в Telegram и в браузере
const tg = window.Telegram?.WebApp || { ready(){}, expand(){}, initDataUnsafe: {} };
tg.ready();
tg.expand();

// Убираем старую кнопку сохранения в Диск/Таблицу, если она есть
const sendBtn = document.getElementById('sendBtn');
if (sendBtn) sendBtn.remove();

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
  customFrameHole = detectTransparentHole(customFrameImg);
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
    statusMsg.textContent = "Предпросмотр готов. Фото не обрезаются.";
  }, 120);
}

// --- 5. Основная отрисовка ---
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
      if (w > innerW) {
        w = innerW;
        H = w / r;
      }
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

// --- Отрисовка со своей PNG-рамкой ---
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

// --- Автопоиск прозрачного окна в PNG-рамке ---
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

// --- Вспомогательные функции ---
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

function drawBuiltinOverlay(w, h, border, drawW, drawH, bottomExtra) {
  if (currentTemplate === 'polaroid') {
    ctx.fillStyle = '#555';
    ctx.font = `500 ${Math.round(w * 0.032)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText("Telegram Mini App • " + new Date().toLocaleDateString('ru-RU'), w / 2, h - bottomExtra * 0.42);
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

// --- Загрузка фото во временное хранилище для получения https-ссылки ---
async function uploadImage(blob, filename) {
  // 1. Catbox
  try {
    const form = new FormData();
    form.append('reqtype', 'fileupload');
    form.append('fileToUpload', blob, filename);
    const res = await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: form });
    if (res.ok) {
      const text = (await res.text()).trim();
      if (text.startsWith('https://')) return text;
    }
  } catch (e) {}

  // 2. Uguu
  try {
    const form = new FormData();
    form.append('files[]', blob, filename);
    const res = await fetch('https://uguu.se/upload?output=text', { method: 'POST', body: form });
    if (res.ok) {
      const text = (await res.text()).trim();
      if (text.startsWith('https://')) return text;
    }
  } catch (e) {}

  // 3. Tmpfiles
  try {
    const form = new FormData();
    form.append('file', blob, filename);
    const res = await fetch('https://tmpfiles.org/api/v1/upload', { method: 'POST', body: form });
    if (res.ok) {
      const j = await res.json();
      if (j && j.data && j.data.url) {
        return j.data.url.replace('tmpfiles.org/', 'tmpfiles.org/dl/');
      }
    }
  } catch (e) {}

  return null;
}

// --- Копирование PNG в буфер обмена ---
function copyCanvasPngToClipboard() {
  return new Promise((resolve) => {
    canvas.toBlob(async (blob) => {
      try {
        if (navigator.clipboard && window.ClipboardItem) {
          const item = new ClipboardItem({ 'image/png': blob });
          await navigator.clipboard.write([item]);
          resolve(true);
        } else {
          resolve(false);
        }
      } catch (e) {
        resolve(false);
      }
    }, 'image/png');
  });
}

// --- Нажатие на главную кнопку "Скачать фото" ---
downloadBtn.addEventListener('click', () => {
  const dataUrl = canvas.toDataURL('image/jpeg', 0.95);
  const blob = dataUrlToBlob(dataUrl);
  const filename = `photo_${Date.now()}.jpg`;

  showActionModal(dataUrl, blob, filename);
});

// --- Модальное окно с раздельными кнопками ---
function showActionModal(dataUrl, blob, filename) {
  let modal = document.getElementById('saveModalOverlay');
  if (modal) modal.remove();

  modal = document.createElement('div');
  modal.id = 'saveModalOverlay';
  modal.style.cssText = `
    position: fixed; inset: 0; z-index: 99999;
    background: rgba(0,0,0,0.9);
    display: flex; flex-direction: column;
    align-items: center; justify-content: flex-start;
    padding: 16px; box-sizing: border-box;
    font-family: -apple-system, BlinkMacSystemFont, sans-serif;
    color: #fff; overflow-y: auto;
  `;

  modal.innerHTML = `
    <div style="font-size:18px; font-weight:700; margin:6px 0 4px; text-align:center;">
      Фото готово!
    </div>
    <div id="modalStatus" style="font-size:13px; color:#b8d8ff; text-align:center; max-width:360px; margin-bottom:10px;">
      Подготавливаю ссылку для сохранения...
    </div>
    <img src="${dataUrl}" style="
      max-width:100%; max-height:44vh; border-radius:12px;
      box-shadow: 0 6px 24px rgba(0,0,0,0.6);
      -webkit-touch-callout: default;
      user-select: auto;
      margin-bottom: 14px;
    ">
    <button id="savePhoneBtn" class="modal-btn" style="background:#2ea6ff;">💾 Сохранить на телефон</button>
    <button id="shareBtn" class="modal-btn" style="background:#22c55e;">📤 Поделиться</button>
    <button id="copyBtn" class="modal-btn" style="background:#7c3aed;">📋 Копировать фото</button>
    <button id="openBrowserBtn" class="modal-btn" style="background:#475569;">🌐 Открыть в браузере</button>
    <button id="closeModalBtn" class="modal-btn" style="background:#222; margin-top:6px;">Закрыть</button>
  `;

  // Общие стили для кнопок
  const style = document.createElement('style');
  style.textContent = `
    .modal-btn {
      width: 100%; max-width: 360px; padding: 14px;
      margin-bottom: 10px; border: none; border-radius: 12px;
      color: #fff; font-size: 16px; font-weight: 600;
      cursor: pointer;
    }
    .modal-btn:disabled { opacity: 0.55; }
  `;
  document.head.appendChild(style);

  document.body.appendChild(modal);

  const modalStatus = document.getElementById('modalStatus');
  const savePhoneBtn = document.getElementById('savePhoneBtn');
  const shareBtn = document.getElementById('shareBtn');
  const copyBtn = document.getElementById('copyBtn');
  const openBrowserBtn = document.getElementById('openBrowserBtn');
  const closeModalBtn = document.getElementById('closeModalBtn');

  let uploadedUrl = null;
  const uploadPromise = uploadImage(blob, filename).then(url => {
    uploadedUrl = url;
    if (url) {
      modalStatus.textContent = "Ссылка готова. Выбери нужное действие.";
    } else {
      modalStatus.textContent = "Не удалось загрузить ссылку. Попробуй «Копировать фото» или «Открыть в браузере».";
    }
    return url;
  });

  async function ensureUrl() {
    if (uploadedUrl) return uploadedUrl;
    modalStatus.textContent = "Жду загрузку ссылки...";
    return await uploadPromise;
  }

  // 1. Сохранить на телефон
  savePhoneBtn.addEventListener('click', async () => {
    modalStatus.textContent = "Готовлю скачивание...";
    const url = await ensureUrl();
    if (!url) {
      modalStatus.textContent = "Нет прямой ссылки. Нажми «Открыть в браузере» и сохрани фото там.";
      return;
    }

    if (typeof tg.downloadFile === 'function') {
      try {
        tg.downloadFile({ url: url, file_name: filename });
        modalStatus.textContent = "Скачивание запущено! Проверь папку «Загрузки» или уведомления Telegram.";
        return;
      } catch (e) {}
    }

    // Резерв
    modalStatus.textContent = "Открываю фото в браузере для сохранения...";
    if (typeof tg.openLink === 'function') tg.openLink(url);
    else window.open(url, '_blank');
  });

  // 2. Поделиться
  shareBtn.addEventListener('click', async () => {
    modalStatus.textContent = "Готовлю отправку...";
    const url = await ensureUrl();
    if (!url) {
      modalStatus.textContent = "Не удалось получить ссылку. Скопируй фото и вставь в чат вручную.";
      return;
    }

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Моё фото',
          text: 'Фото из PhotoArm',
          url: url
        });
        modalStatus.textContent = "Меню «Поделиться» открыто.";
        return;
      } catch (e) {}
    }

    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent('Моё фото из PhotoArm')}`;
    if (typeof tg.openTelegramLink === 'function') {
      tg.openTelegramLink(shareUrl);
    } else if (typeof tg.openLink === 'function') {
      tg.openLink(shareUrl);
    } else {
      window.open(shareUrl, '_blank');
    }
    modalStatus.textContent = "Открыто меню пересылки Telegram. Выбери чат или «Избранное».";
  });

  // 3. Копировать фото
  copyBtn.addEventListener('click', async () => {
    modalStatus.textContent = "Копирую фото в буфер обмена...";
    const ok = await copyCanvasPngToClipboard();
    if (ok) {
      modalStatus.textContent = "Фото скопировано! Вставь его в чат Telegram (удерживай поле ввода → Вставить).";
      return;
    }

    const url = await ensureUrl();
    if (url) {
      try {
        await navigator.clipboard.writeText(url);
        modalStatus.textContent = "Ссылка на фото скопирована в буфер обмена!";
        return;
      } catch (e) {}
    }
    modalStatus.textContent = "Копирование не поддерживается на этом устройстве. Используй «Открыть в браузере».";
  });

  // 4. Открыть в браузере
  openBrowserBtn.addEventListener('click', async () => {
    modalStatus.textContent = "Готовлю ссылку...";
    const url = await ensureUrl();
    if (!url) {
      modalStatus.textContent = "Не удалось получить ссылку.";
      return;
    }
    if (typeof tg.openLink === 'function') tg.openLink(url);
    else window.open(url, '_blank');
    modalStatus.textContent = "Фото открыто в браузере — нажми и удерживай его для сохранения.";
  });

  // 5. Закрыть
  closeModalBtn.addEventListener('click', () => {
    modal.remove();
  });
}

function dataUrlToBlob(dataUrl) {
  const parts = dataUrl.split(',');
  const mime = parts[0].match(/:(.*?);/)[1];
  const bstr = atob(parts[1]);
  const n = bstr.length;
  const u8arr = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    u8arr[i] = bstr.charCodeAt(i);
  }
  return new Blob([u8arr], { type: mime });
}

// --- Утилиты чтения файлов ---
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
