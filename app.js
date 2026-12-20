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
const resetPhotoBtn = document.getElementById('resetPhotoBtn');
const swapModeBtn = document.getElementById('swapModeBtn');
const autoLayoutBtn = document.getElementById('autoLayoutBtn');
const layerUpBtn = document.getElementById('layerUpBtn');
const layerDownBtn = document.getElementById('layerDownBtn');
const editorHint = document.getElementById('editorHint');

// --- Константы ---
const MAX_PHOTOS = 15;
const SNAP_GAP = 16;
const MAX_CANVAS_DIM = 2000;
const MAX_SIDE_PADDING = {
  polaroid: { side: 36, top: 36, bottom: 104 },
  gold: { side: 44, top: 44, bottom: 44 },
  film: { side: 46, top: 46, bottom: 46 },
  blur: { side: 32, top: 32, bottom: 32 },
  custom: { side: 26, top: 26, bottom: 26 }
};

// --- Состояние ---
// Каждое фото: { dataUrl, img, aspect, baseW, scale, w, h, x, y }
let photos
