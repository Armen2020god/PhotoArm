const tg = window.Telegram?.WebApp || {
  ready(){}, expand(){}, close(){},
  initDataUnsafe: {}, colorScheme: 'dark',
  setHeaderColor(){}, setBackgroundColor(){}
};
tg.ready();
tg.expand();

const SCRIPT_URL = "https://script.google.com/macros/s/AKfycby_9kYrISxwlD7XV8j2HI8dtBXamcgckjEm3IzgEHEfRCx934NPTqj1cXQ3oJlPnIgo0A/exec";

// --- Тема ---
const themeToggle = document.getElementById('themeToggle');
const themeIcon = document.getElementById('themeIcon');
const metaTheme = document.querySelector('meta[name="theme-color"]');

function safeGetTheme() {
  try { return localStorage.getItem('photoStudioTheme'); } catch (e) { return null; }
}
function safeSetTheme(v) {
  try { localStorage.setItem('photoStudioTheme', v); } catch (e) {}
}

function applyTheme(theme, save = true) {
  document.documentElement.setAttribute('data-theme', theme);
  themeIcon.textContent = theme === 'dark' ? '☀' : '☾';
  const bg = theme === 'dark' ? '#06060a' : '#f3f4f8';
  if (metaTheme) metaTheme.setAttribute('content', bg);
  try { tg.setHeaderColor?.(bg); tg.setBackgroundColor?.(bg); } catch (e) {}
  if (save) safeSetTheme(theme);
}

(function initTheme() {
  const saved = safeGetTheme();
  const systemDark = tg.colorScheme !== 'light';
  applyTheme(saved || (systemDark ? 'dark' : 'light'), false);
})();

themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark', true);
});

if (tg.onEvent) {
  tg.onEvent('themeChanged', () => {
    if (!safeGetTheme()) {
      applyTheme(tg.colorScheme === 'dark' ? 'dark' : 'light', false);
    }
  });
}

// --- Loading overlay ---
let loadingElement = null;
function showLoading(text) {
  if (!loadingElement) {
    loadingElement = document.createElement('div');
    loadingElement.className = 'loading-overlay';
    loadingElement.innerHTML =
      '<div class="loading-card">' +
        '<div class="loading-spinner"></div>' +
        '<div class="loading-text"></div>' +
      '</div>';
    document.body.appendChild(loadingElement);
  }
  loadingElement.querySelector('.loading-text').textContent = text || 'Обработка...';
}
function hideLoading() {
  if (loadingElement) { loadingElement.remove(); loadingElement = null; }
}

// --- Элементы ---
const uploadSection = document.getElementById('uploadSection');
const fileInput = document.getElementById('fileInput');
const fileInputMore = document.getElementById('fileInputMore');
const replaceInput = document.getElementById('replaceInput');
const frameInput = document.getElementById('frameInput');
const bgInput = document.getElementById('bgInput');
const bgList = document.getElementById('bgList');
const bgStatus = document.getElementById('bgStatus');

const previewThumbs = document.getElementById('previewThumbs');
const editorPanel = document.getElementById('editorPanel');
const templateList = document.getElementById('templateList');
const customFrameBox = document.getElementById('customFrameBox');
const frameStatus = document.getElementById('frameStatus');
const frameToggleBtn = document.getElementById('frameToggleBtn');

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

const opacitySlider = document.getElementById('opacitySlider');
const opacityValue = document.getElementById('opacityValue');
const opacityMinusBtn = document.getElementById('opacityMinusBtn');
const opacityPlusBtn = document.getElementById('opacityPlusBtn');

const rotationSlider = document.getElementById('rotationSlider');
const rotationValue = document.getElementById('rotationValue');
const rotMinusBtn = document.getElementById('rotMinusBtn');
const rotPlusBtn = document.getElementById('rotPlusBtn');

const effectPresets = document.getElementById('effectPresets');
const effBrightness = document.getElementById('effBrightness');
const effBrightnessVal = document.getElementById('effBrightnessVal');
const effContrast = document.getElementById('effContrast');
const effContrastVal = document.getElementById('effContrastVal');
const effSaturation = document.getElementById('effSaturation');
const effSaturationVal = document.getElementById('effSaturationVal');
const effHue = document.getElementById('effHue');
const effHueVal = document.getElementById('effHueVal');
const effBlur = document.getElementById('effBlur');
const effBlurVal = document.getElementById('effBlurVal');
const applyEffectsAllBtn = document.getElementById('applyEffectsAllBtn');

const resetPhotoBtn = document.getElementById('resetPhotoBtn');
const cropModeBtn = document.getElementById('cropModeBtn');
const swapModeBtn = document.getElementById('swapModeBtn');
const autoLayoutBtn = document.getElementById('autoLayoutBtn');
const layerUpBtn = document.getElementById('layerUpBtn');
const layerDownBtn = document.getElementById('layerDownBtn');
const editorHint = document.getElementById('editorHint');

const cropModal = document.getElementById('cropModal');
const cropCanvas = document.getElementById('cropCanvas');
const cropCtx = cropCanvas.getContext('2d');
const cropResetBtn = document.getElementById('cropResetBtn');
const cropApplyBtn = document.getElementById('cropApplyBtn');
const cropCancelBtn = document.getElementById('cropCancelBtn');

const dockTabs = document.getElementById('dockTabs');
const dockBody = document.getElementById('dockBody');
const panels = {
  transform: document.getElementById('panel-transform'),
  effects: document.getElementById('panel-effects'),
  frame: document.getElementById('panel-frame')
};

const hideSheetBtn = document.getElementById('hideSheetBtn');
const reopenSheetBtn = document.getElementById('reopenSheetBtn');
const reopenSheetText = document.getElementById('reopenSheetText');
const sheetTitle = document.getElementById('sheetTitle');
const appRoot = document.getElementById('appRoot');

const PANEL_TITLES = {
  transform: 'Правка фото',
  effects: 'Эффекты',
  frame: 'Рамка и фон'
};

const undoActionBtn = document.getElementById('undoActionBtn');
const redoActionBtn = document.getElementById('redoActionBtn');
const duplicateSideBtn = document.getElementById('duplicateSideBtn');
const flipSideBtn = document.getElementById('flipSideBtn');
const layersBtn = document.getElementById('layersBtn');
const layersMenu = document.getElementById('layersMenu');
const menuLayerUp = document.getElementById('menuLayerUp');
const menuLayerDown = document.getElementById('menuLayerDown');
const menuDuplicate = document.getElementById('menuDuplicate');
const menuDelete = document.getElementById('menuDelete');

// === ТАБЫ / ШТОРКА ===
let activePanelName = null;
let sheetMinimized = false;

function setActivePanel(name, options = {}) {
  const minimize = !!options.minimize;

  if (!name) {
    activePanelName = null;
    sheetMinimized = false;

    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    Object.keys(panels).forEach(k => panels[k].classList.add('hidden'));

    if (dockBody) dockBody.classList.add('hidden');
    if (reopenSheetBtn) reopenSheetBtn.classList.add('hidden');
    if (appRoot) appRoot.classList.remove('sheet-minimized');

    fitCanvasToStage();
    setTimeout(fitCanvasToStage, 260);
    return;
  }

  activePanelName = name;
  sheetMinimized = minimize;

  document.querySelectorAll('.tool-btn').forEach(b => {
    b.classList.toggle('active', !!b.dataset.panel && b.dataset.panel === name);
  });

  Object.keys(panels).forEach(k => {
    panels[k].classList.toggle('hidden', k !== name);
  });

  if (sheetTitle) {
    sheetTitle.textContent = PANEL_TITLES[name] || 'Настройки';
  }

  if (dockBody) dockBody.classList.toggle('hidden', minimize);

  if (reopenSheetBtn) {
    reopenSheetBtn.classList.toggle('hidden', !minimize);
    if (minimize && reopenSheetText) {
      reopenSheetText.textContent = 'Показать: ' + (PANEL_TITLES[name] || 'панель');
    }
  }

  if (appRoot) {
    appRoot.classList.toggle('sheet-minimized', minimize);
  }

  fitCanvasToStage();
  setTimeout(fitCanvasToStage, 280);
}

function handleToolAction(action) {
  switch (action) {
    case 'add':
      fileInputMore.click();
      break;
    case 'replace':
      if (photos.length) replaceInput.click();
      break;
    case 'crop':
      if (photos.length) cropModeBtn.click();
      break;
    case 'layout':
      if (photos.length) autoLayoutBtn.click();
      break;
    case 'flip':
      flipSelectedPhoto();
      break;
    case 'duplicate':
      duplicateSelectedPhoto();
      break;
    case 'reset':
      if (photos.length) resetPhotoBtn.click();
      break;
  }
}

dockTabs.addEventListener('click', (e) => {
  const btn = e.target.closest('.tool-btn');
  if (!btn) return;

  if (btn.dataset.action) {
    handleToolAction(btn.dataset.action);
    return;
  }

  const name = btn.dataset.panel;
  if (!name) return;

  if (activePanelName === name) {
    setActivePanel(name, { minimize: !sheetMinimized });
  } else {
    setActivePanel(name, { minimize: false });
  }
});

if (hideSheetBtn) {
  hideSheetBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (activePanelName) {
      setActivePanel(activePanelName, { minimize: true });
    } else {
      if (dockBody) dockBody.classList.add('hidden');
      if (reopenSheetBtn) reopenSheetBtn.classList.add('hidden');
      if (appRoot) appRoot.classList.remove('sheet-minimized');
      fitCanvasToStage();
    }
  });
}

if (reopenSheetBtn) {
  reopenSheetBtn.addEventListener('click', () => {
    if (activePanelName) {
      setActivePanel(activePanelName, { minimize: false });
    } else {
      setActivePanel('transform', { minimize: false });
    }
  });
}

document.querySelectorAll('.panel-collapse-btn').forEach(btn => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const panelId = btn.dataset.collapsePanel;
    const panel = panelId ? document.getElementById(panelId) : btn.closest('.dock-panel');
    if (!panel) return;

    const collapsed = panel.classList.toggle('panel-collapsed');
    btn.textContent = collapsed ? '▸ Развернуть' : '▾ Свернуть';

    fitCanvasToStage();
    setTimeout(fitCanvasToStage, 260);
  });
});

document.querySelectorAll('.sub-toggle').forEach(toggle => {
  toggle.addEventListener('click', (e) => {
    e.stopPropagation();
    const block = toggle.closest('.sub-block');
    if (!block) return;

    block.classList.toggle('collapsed');
    fitCanvasToStage();
    setTimeout(fitCanvasToStage, 260);
  });
});

document.querySelectorAll('.c-slider-head').forEach(head => {
  head.addEventListener('click', (e) => {
    e.stopPropagation();
    const slider = head.closest('.c-slider');
    if (!slider) return;
    slider.classList.toggle('collapsed');
    fitCanvasToStage();
  });
});

document.querySelectorAll('.adjust-head').forEach(head => {
  head.addEventListener('click', (e) => {
    e.stopPropagation();
    const item = head.closest('.adjust-item');
    if (!item) return;
    item.classList.toggle('collapsed');
    fitCanvasToStage();
  });
});

// --- Константы ---
const MAX_PHOTOS = 10;
const STAGE_W = 1000;
const STAGE_H = 1500;
const SNAP_GAP = 16;
const SNAP_THRESHOLD = 28;
const MAX_EFFECT_DIM = 900;
const HEAVY_EFFECT_DIM = 720;
const MAX_UNDO = 30;
const HEAVY_PRESETS = new Set(['anime', 'cartoon', 'dreamy']);
const MAX_FILE_SIZE = 15 * 1024 * 1024;
const ALLOWED_IMAGE_EXT = /\.(jpe?g|png|webp|heic|heif|gif|bmp)$/i;

const HANDLE_R = 22;
const HANDLE_HIT = 42;
const ROTATE_OFFSET = 78;

// --- Состояние ---
let photos = [];
let customFrameImg = null;
let customFrameHole = null;
let customBgImg = null;
let customFrameDataUrl = null;
let customBgDataUrl = null;
let currentBg = 'default';
let currentTemplate = 'polaroid';
let selectedIndex = 0;
let swapMode = false;
let swapFirstIndex = null;
let dragState = null;
let gestureState = null;
let activeSnap = null;
let renderScheduled = false;
let cropState = null;

let currentModeValue = 'frame';
let frameEnabled = false;

let undoStack = [];
let redoStack = [];
let sliderGestureActive = false;
let sliderGestureTimer = null;
let effectRebuildTimer = null;

// --- История (состояние) ---
let historyDbPromise = null;
let currentProjectId = null;
let historyAutosaveTimer = null;
let autosaveInFlight = false;
let saveAgain = false;
let suppressAutosave = false;

const maskCanvas = document.createElement('canvas');
const maskCtx = maskCanvas.getContext('2d');
const frameCanvas = document.createElement('canvas');
const frameCtx = frameCanvas.getContext('2d');
const borderMaskCanvas = document.createElement('canvas');
const borderMaskCtx = borderMaskCanvas.getContext('2d');
const finalCanvas = document.createElement('canvas');
const finalCtx = finalCanvas.getContext('2d');

// === Подгонка canvas под экран (rAF-коалесцинг) ===
let fitQueued = false;
function fitCanvasToStage() {
  if (fitQueued) return;
  fitQueued = true;
  requestAnimationFrame(doFitCanvasToStage);
}
function doFitCanvasToStage() {
  fitQueued = false;
  const stage = document.querySelector('.stage-area');
  if (!stage || !canvas.width) return;
  const rect = stage.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const padX = 10;

  let topOccupied = 96;
  const thumbBar = document.querySelector('.thumb-bar');
  if (thumbBar && !thumbBar.classList.contains('hidden') && editorPanel && !editorPanel.classList.contains('hidden')) {
    const tbRect = thumbBar.getBoundingClientRect();
    topOccupied = Math.max(84, tbRect.bottom - rect.top + 10);
  }

  let bottomOccupied = 112;
  if (dockBody && !dockBody.classList.contains('hidden')) {
    const sheetRect = dockBody.getBoundingClientRect();
    if (sheetRect.height > 0) {
      bottomOccupied = Math.max(60, rect.bottom - sheetRect.top + 10);
    }
  } else {
    const toolbar = document.querySelector('.bottom-toolbar');
    if (toolbar) {
      const tRect = toolbar.getBoundingClientRect();
      bottomOccupied = Math.max(90, rect.bottom - tRect.top + 10);
    }
  }

  stage.style.paddingTop = topOccupied + 'px';
  stage.style.paddingBottom = bottomOccupied + 'px';

  const availW = Math.max(1, rect.width - padX * 2);
  const availH = Math.max(1, rect.height - topOccupied - bottomOccupied);

  const aspect = canvas.width / canvas.height;
  let w = availW;
  let h = w / aspect;
  if (h > availH) {
    h = availH;
    w = h * aspect;
  }

  canvas.style.width = w + 'px';
  canvas.style.height = h + 'px';
}

if (window.ResizeObserver) {
  const ro = new ResizeObserver(() => fitCanvasToStage());
  const stage = document.querySelector('.stage-area');
  if (stage) ro.observe(stage);
  const tb = document.querySelector('.thumb-bar');
  if (tb) ro.observe(tb);
  if (dockBody) ro.observe(dockBody);
}

if (dockBody) {
  dockBody.addEventListener('animationend', () => fitCanvasToStage());
}

window.addEventListener('resize', fitCanvasToStage);
window.addEventListener('orientationchange', () => setTimeout(fitCanvasToStage, 150));

function updateScreenMode() {
  const hasPhotos = photos.length > 0;
  uploadSection.classList.toggle('hidden', hasPhotos);
  editorPanel.classList.toggle('hidden', !hasPhotos);

  if (!hasPhotos) {
    activePanelName = null;
    sheetMinimized = false;
    if (dockBody) dockBody.classList.add('hidden');
    if (reopenSheetBtn) reopenSheetBtn.classList.add('hidden');
    if (appRoot) appRoot.classList.remove('sheet-minimized');
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    Object.keys(panels).forEach(k => panels[k].classList.add('hidden'));
    renderHistoryList();
  }

  updateUndoButtonUI();
  if (hasPhotos) {
    fitCanvasToStage();
    setTimeout(fitCanvasToStage, 280);
  }
}

function createDefaultEffects() {
  return {
    preset: 'none',
    brightness: 100, contrast: 100, saturation: 100,
    hue: 0, blur: 0, grayscale: 0, sepia: 0, invert: 0
  };
}

function hasActiveEffects(e) {
  if (!e) return false;
  if (e.preset && e.preset !== 'none') return true;
  return (
    e.brightness !== 100 || e.contrast !== 100 || e.saturation !== 100 ||
    e.hue !== 0 || e.blur !== 0 || e.grayscale !== 0 ||
    e.sepia !== 0 || e.invert !== 0
  );
}

function buildCssFilter(e) {
  if (!e) return 'none';
  return `brightness(${e.brightness}%) contrast(${e.contrast}%) saturate(${e.saturation}%) hue-rotate(${e.hue}deg) grayscale(${e.grayscale}%) sepia(${e.sepia}%) invert(${e.invert}%) blur(${e.blur}px)`;
}

function clamp255(v) { return v < 0 ? 0 : (v > 255 ? 255 : v); }
function getLuma(r, g, b) { return 0.299 * r + 0.587 * g + 0.114 * b; }
function smoothstep(edge0, edge1, x) {
  let t = (x - edge0) / (edge1 - edge0);
  t = t < 0 ? 0 : (t > 1 ? 1 : t);
  return t * t * (3 - 2 * t);
}

function applyVignetteToCtx(x, w, h, strength = 0.55) {
  const grad = x.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.76);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, `rgba(0,0,0,${strength})`);
  x.save(); x.fillStyle = grad; x.fillRect(0, 0, w, h); x.restore();
}

function applyScanlinesToCtx(x, w, h, alpha = 0.18, step = 4) {
  x.save();
  x.fillStyle = `rgba(0,0,0,${alpha})`;
  for (let y = 0; y < h; y += step) {
    x.fillRect(0, y, w, Math.max(1, Math.floor(step / 2)));
  }
  x.restore();
}

// Детерминированный PRNG (mulberry32) для glitch/vhs
function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function makeRng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getGlitchRng(p) {
  const e = p.effects || {};
  const url = p.dataUrl || '';
  const key = url.length + '|' + url.slice(-48) + '|' + (e.preset || 'none') + '|' +
    e.brightness + '|' + e.contrast + '|' + e.saturation + '|' + e.hue + '|' + e.blur;
  return makeRng(hashString(key));
}

function applyAnimeEffect(targetCtx, srcCanvas, w, h) {
  const workC = document.createElement('canvas');
  workC.width = w; workC.height = h;
  const wctx = workC.getContext('2d', { willReadFrequently: true });

  const dsW = Math.max(1, Math.round(w / 2));
  const dsH = Math.max(1, Math.round(h / 2));
  const tmpC = document.createElement('canvas');
  tmpC.width = dsW; tmpC.height = dsH;
  const tctx = tmpC.getContext('2d');
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(srcCanvas, 0, 0, dsW, dsH);

  wctx.imageSmoothingEnabled = true;
  wctx.imageSmoothingQuality = 'high';
  wctx.drawImage(tmpC, 0, 0, dsW, dsH, 0, 0, w, h);

  const imgData = wctx.getImageData(0, 0, w, h);
  let buf = imgData.data;

  function bilateralPass(src, width, height, colorSigma) {
    const out = new Uint8ClampedArray(src.length);
    const inv2cs2 = 1 / (2 * colorSigma * colorSigma);
    for (let y = 0; y < height; y++) {
      for (let gx = 0; gx < width; gx++) {
        const i = (y * width + gx) * 4;
        const r0 = src[i], g0 = src[i + 1], b0 = src[i + 2];
        let sr = 0, sg = 0, sb = 0, sw = 0;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = gx + dx;
            if (nx < 0 || nx >= width) continue;
            const j = (ny * width + nx) * 4;
            const dr = src[j] - r0;
            const dg = src[j + 1] - g0;
            const db = src[j + 2] - b0;
            const dist2 = dr * dr + dg * dg + db * db;
            const wgt = 1 / (1 + dist2 * inv2cs2);
            sr += src[j] * wgt;
            sg += src[j + 1] * wgt;
            sb += src[j + 2] * wgt;
            sw += wgt;
          }
        }
        out[i] = sr / sw; out[i + 1] = sg / sw; out[i + 2] = sb / sw; out[i + 3] = 255;
      }
    }
    return out;
  }

  buf = bilateralPass(buf, w, h, 42);
  buf = bilateralPass(buf, w, h, 34);

  const gray = new Float32Array(w * h);
  for (let i = 0, k = 0; i < buf.length; i += 4, k++) {
    gray[k] = 0.299 * buf[i] + 0.587 * buf[i + 1] + 0.114 * buf[i + 2];
  }

  const grayS = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let gx = 0; gx < w; gx++) {
      let sum = 0, cnt = 0;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = gx + dx;
          if (nx < 0 || nx >= w) continue;
          sum += gray[ny * w + nx]; cnt++;
        }
      }
      grayS[y * w + gx] = sum / cnt;
    }
  }

  const at = (gx, gy) => {
    if (gx < 0 || gy < 0 || gx >= w || gy >= h) return 0;
    return grayS[gy * w + gx];
  };

  const out = new Uint8ClampedArray(buf.length);

  for (let y = 0; y < h; y++) {
    for (let gx = 0; gx < w; gx++) {
      const idx = (y * w + gx) * 4;
      let r = buf[idx], g = buf[idx + 1], b = buf[idx + 2];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      const t = l / 255;
      const lq = Math.round(t * 18) / 18 * 255;
      const l2 = l * 0.42 + lq * 0.58;
      r = l2 + (r - l) * 1.38 + 8;
      g = l2 + (g - l) * 1.34 + 5;
      b = l2 + (b - l) * 1.28 + 10;
      if (t > 0.55) { const k = (t - 0.55) * 1.8; r += 12 * k; g += 5 * k; b -= 3 * k; }
      else if (t < 0.35) { const k = (0.35 - t) * 1.6; r -= 4 * k; g += 2 * k; b += 14 * k; }
      r = r * 0.93 + 10; g = g * 0.93 + 9; b = b * 0.94 + 12;

      const tl = at(gx - 1, y - 1), tc = at(gx, y - 1), tr = at(gx + 1, y - 1);
      const ml = at(gx - 1, y), mr = at(gx + 1, y);
      const bl = at(gx - 1, y + 1), bc = at(gx, y + 1), br = at(gx + 1, y + 1);
      const gxv = -tl - 2 * ml - bl + tr + 2 * mr + br;
      const gyv = -tl - 2 * tc - tr + bl + 2 * bc + br;
      const mag = Math.sqrt(gxv * gxv + gyv * gyv);
      const edge = smoothstep(30, 92, mag) * 0.86;
      const inkR = 24, inkG = 18, inkB = 36;
      r = r * (1 - edge) + inkR * edge;
      g = g * (1 - edge) + inkG * edge;
      b = b * (1 - edge) + inkB * edge;
      out[idx] = clamp255(r); out[idx + 1] = clamp255(g); out[idx + 2] = clamp255(b); out[idx + 3] = 255;
    }
  }

  imgData.data.set(out);
  targetCtx.putImageData(imgData, 0, 0);

  try {
    const bloomC = document.createElement('canvas');
    bloomC.width = w; bloomC.height = h;
    const bctx = bloomC.getContext('2d');
    bctx.drawImage(srcCanvas, 0, 0, w, h);
    bctx.globalCompositeOperation = 'source-over';
    bctx.filter = 'blur(14px) brightness(1.18) saturate(1.15)';
    bctx.drawImage(srcCanvas, 0, 0, w, h);
    bctx.filter = 'none';
    targetCtx.save();
    targetCtx.globalCompositeOperation = 'screen';
    targetCtx.globalAlpha = 0.20;
    targetCtx.drawImage(bloomC, 0, 0, w, h);
    targetCtx.restore();
  } catch (e) {}
}

function rebuildPhotoRender(p) {
  if (!p || !p.img) return;
  const e = p.effects || createDefaultEffects();

  if (!hasActiveEffects(e)) { p.renderImg = p.img; return; }

  const srcW = p.img.width || p.img.naturalWidth || 800;
  const srcH = p.img.height || p.img.naturalHeight || 800;
  const preset = e.preset || 'none';
  const dimLimit = (preset === 'anime' || preset === 'cartoon') ? HEAVY_EFFECT_DIM : MAX_EFFECT_DIM;
  const sc = Math.min(1, dimLimit / Math.max(srcW, srcH));
  const w = Math.max(1, Math.round(srcW * sc));
  const h = Math.max(1, Math.round(srcH * sc));

  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });

  try {
    x.filter = buildCssFilter(e);
    x.drawImage(p.img, 0, 0, w, h);
    x.filter = 'none';
  } catch (err) {
    x.drawImage(p.img, 0, 0, w, h);
  }

  const needRng = (preset === 'vhs' || preset === 'glitch');
  const rng = needRng ? getGlitchRng(p) : null;

  if (preset !== 'none') {
    if (preset === 'anime') {
      applyAnimeEffect(x, c, w, h);
    } else if (preset === 'pixelate') {
      const block = Math.max(6, Math.floor(Math.min(w, h) / 70));
      const sw = Math.max(1, Math.floor(w / block));
      const sh = Math.max(1, Math.floor(h / block));
      const small = document.createElement('canvas');
      small.width = sw; small.height = sh;
      const sctx = small.getContext('2d');
      sctx.drawImage(c, 0, 0, sw, sh);
      x.clearRect(0, 0, w, h);
      x.imageSmoothingEnabled = false;
      x.drawImage(small, 0, 0, sw, sh, 0, 0, w, h);
      x.imageSmoothingEnabled = true;
    } else if (preset === 'dreamy') {
      const blurC = document.createElement('canvas');
      blurC.width = w; blurC.height = h;
      const bctx = blurC.getContext('2d');
      try {
        bctx.filter = 'blur(14px) brightness(1.08) saturate(1.15)';
        bctx.drawImage(c, 0, 0, w, h);
        bctx.filter = 'none';
      } catch (err) { bctx.drawImage(c, 0, 0, w, h); }
      x.save();
      x.globalCompositeOperation = 'screen';
      x.globalAlpha = 0.48;
      x.drawImage(blurC, 0, 0, w, h);
      x.restore();
      const grad = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
      grad.addColorStop(0, 'rgba(255,210,245,0.18)');
      grad.addColorStop(1, 'rgba(130,150,255,0.08)');
      x.save();
      x.globalCompositeOperation = 'screen';
      x.fillStyle = grad;
      x.fillRect(0, 0, w, h);
      x.restore();
    } else if (preset === 'cartoon') {
      const smoothC = document.createElement('canvas');
      smoothC.width = w; smoothC.height = h;
      const sctx = smoothC.getContext('2d', { willReadFrequently: true });
      const dsW = Math.max(1, Math.round(w / 3));
      const dsH = Math.max(1, Math.round(h / 3));
      const smallC = document.createElement('canvas');
      smallC.width = dsW; smallC.height = dsH;
      const smCtx = smallC.getContext('2d');
      smCtx.drawImage(c, 0, 0, dsW, dsH);
      try {
        sctx.filter = 'blur(1px)';
        sctx.imageSmoothingEnabled = true;
        sctx.drawImage(smallC, 0, 0, w, h);
        sctx.filter = 'none';
      } catch (err) { sctx.drawImage(smallC, 0, 0, w, h); }
      const smoothData = sctx.getImageData(0, 0, w, h);
      const sData = smoothData.data;
      const gray = new Float32Array(w * h);
      for (let i = 0, k = 0; i < sData.length; i += 4, k++) {
        gray[k] = 0.299 * sData[i] + 0.587 * sData[i + 1] + 0.114 * sData[i + 2];
      }
      const levels = 5;
      const step = 255 / (levels - 1);
      const at = (gx, gy) => {
        if (gx < 0 || gy < 0 || gx >= w || gy >= h) return 0;
        return gray[gy * w + gx];
      };
      const out = new Uint8ClampedArray(sData.length);
      for (let y = 0; y < h; y++) {
        for (let gx = 0; gx < w; gx++) {
          const idx = (y * w + gx) * 4;
          const tl = at(gx - 1, y - 1), tc = at(gx, y - 1), tr = at(gx + 1, y - 1);
          const ml = at(gx - 1, y), mr = at(gx + 1, y);
          const bl = at(gx - 1, y + 1), bc = at(gx, y + 1), br = at(gx + 1, y + 1);
          const gxv = -tl - 2 * ml - bl + tr + 2 * mr + br;
          const gyv = -tl - 2 * tc - tr + bl + 2 * bc + br;
          const mag = Math.sqrt(gxv * gxv + gyv * gyv);
          if (mag > 55) {
            out[idx] = 20; out[idx + 1] = 18; out[idx + 2] = 26; out[idx + 3] = 255;
          } else {
            let r = sData[idx], g = sData[idx + 1], b = sData[idx + 2];
            const l = 0.299 * r + 0.587 * g + 0.114 * b;
            r = clamp255(l + (r - l) * 1.45 + 8);
            g = clamp255(l + (g - l) * 1.45 + 8);
            b = clamp255(l + (b - l) * 1.45 + 8);
            r = Math.round(r / step) * step;
            g = Math.round(g / step) * step;
            b = Math.round(b / step) * step;
            out[idx] = clamp255(r); out[idx + 1] = clamp255(g); out[idx + 2] = clamp255(b); out[idx + 3] = 255;
          }
        }
      }
      smoothData.data.set(out);
      x.putImageData(smoothData, 0, 0);
    } else if (preset === 'sketch' || preset === 'neon') {
      const imgData = x.getImageData(0, 0, w, h);
      const data = imgData.data;
      const gray = new Float32Array(w * h);
      for (let i = 0, k = 0; i < data.length; i += 4, k++) {
        gray[k] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      }
      const out = new Uint8ClampedArray(data.length);
      const at = (gx, gy) => {
        if (gx < 0 || gy < 0 || gx >= w || gy >= h) return 0;
        return gray[gy * w + gx];
      };
      for (let y = 0; y < h; y++) {
        for (let gx = 0; gx < w; gx++) {
          const tl = at(gx - 1, y - 1), tc = at(gx, y - 1), tr = at(gx + 1, y - 1);
          const ml = at(gx - 1, y), mr = at(gx + 1, y);
          const bl = at(gx - 1, y + 1), bc = at(gx, y + 1), br = at(gx + 1, y + 1);
          const gxv = -tl - 2 * ml - bl + tr + 2 * mr + br;
          const gyv = -tl - 2 * tc - tr + bl + 2 * bc + br;
          const mag = Math.sqrt(gxv * gxv + gyv * gyv);
          const idx = (y * w + gx) * 4;
          if (preset === 'sketch') {
            const v = clamp255(255 - mag * 1.4);
            out[idx] = clamp255(v * 0.98);
            out[idx + 1] = clamp255(v * 0.99);
            out[idx + 2] = clamp255(v * 0.94);
            out[idx + 3] = 255;
          } else {
            const edge = mag > 42;
            if (edge) {
              const t = Math.min(1, mag / 180);
              out[idx] = clamp255(0 + 255 * t * 0.4);
              out[idx + 1] = clamp255(235 + 20 * t);
              out[idx + 2] = clamp255(180 + 75 * t);
            } else {
              out[idx] = 8; out[idx + 1] = 10; out[idx + 2] = 24;
            }
            out[idx + 3] = 255;
          }
        }
      }
      imgData.data.set(out);
      x.putImageData(imgData, 0, 0);
      if (preset === 'sketch') applyVignetteToCtx(x, w, h, 0.18);
    } else {
      const imgData = x.getImageData(0, 0, w, h);
      const data = imgData.data;
      const orig = new Uint8ClampedArray(data);
      if (preset === 'vhs' || preset === 'glitch') {
        const shift = preset === 'vhs' ? Math.max(2, Math.round(w * 0.006)) : Math.max(4, Math.round(w * 0.012));
        for (let y = 0; y < h; y++) {
          for (let gx = 0; gx < w; gx++) {
            const i = (y * w + gx) * 4;
            const rIdx = (y * w + Math.max(0, gx - shift)) * 4;
            const bIdx = (y * w + Math.min(w - 1, gx + shift)) * 4;
            data[i] = orig[rIdx];
            data[i + 1] = orig[i + 1];
            data[i + 2] = orig[bIdx + 2];
            data[i + 3] = 255;
          }
        }
      }
      if (preset === 'glitch') {
        const slices = 10;
        for (let s = 0; s < slices; s++) {
          const sy = Math.floor(rng() * h);
          const sh = Math.floor(rng() * (h * 0.06)) + 8;
          const dx = Math.floor((rng() - 0.5) * w * 0.08);
          for (let y = sy; y < Math.min(h, sy + sh); y++) {
            for (let gx = 0; gx < w; gx++) {
              const i = (y * w + gx) * 4;
              const srcX = ((gx + dx) % w + w) % w;
              const si = (y * w + srcX) * 4;
              data[i] = data[si];
              data[i + 1] = data[si + 1];
              data[i + 2] = data[si + 2];
              data[i + 3] = 255;
            }
          }
        }
      }
      for (let i = 0; i < data.length; i += 4) {
        let r = data[i], g = data[i + 1], b = data[i + 2];
        if (preset === 'vintage') {
          const l = getLuma(r, g, b);
          r = l * 1.08 + 24; g = l * 0.96 + 12; b = l * 0.78 + 4;
          r = (r - 128) * 1.06 + 128; g = (g - 128) * 1.04 + 128; b = (b - 128) * 1.02 + 128;
        } else if (preset === 'noir') {
          const l = getLuma(r, g, b);
          const c2 = (l - 128) * 1.45 + 128;
          r = g = b = c2;
        } else if (preset === 'warm') {
          r = r * 1.08 + 16; g = g * 1.02 + 6; b = b * 0.9 - 4;
        } else if (preset === 'cold') {
          r = r * 0.9 - 4; g = g * 1.01 + 4; b = b * 1.12 + 18;
        } else if (preset === 'fade') {
          r = r * 0.84 + 28; g = g * 0.84 + 26; b = b * 0.86 + 24;
        } else if (preset === 'dramatic') {
          const l = getLuma(r, g, b);
          const f = 1.35;
          r = (r - 128) * f + 128; g = (g - 128) * f + 128; b = (b - 128) * f + 128;
          const desat = 0.88;
          r = l * (1 - desat) + r * desat; g = l * (1 - desat) + g * desat; b = l * (1 - desat) + b * desat;
        } else if (preset === 'popart') {
          const levels = 4;
          const step = 255 / (levels - 1);
          r = Math.round(r / step) * step; g = Math.round(g / step) * step; b = Math.round(b / step) * step;
          const l = getLuma(r, g, b);
          r = l + (r - l) * 1.55; g = l + (g - l) * 1.55; b = l + (b - l) * 1.55;
        } else if (preset === 'duotone') {
          const l = getLuma(r, g, b) / 255;
          const dr = 27, dg = 11, db = 59, lr = 255, lg = 126, lb = 179;
          r = dr + (lr - dr) * l; g = dg + (lg - dg) * l; b = db + (lb - db) * l;
        } else if (preset === 'thermal') {
          const l = getLuma(r, g, b) / 255;
          let rr, gg, bb;
          if (l < 0.2) { const t = l / 0.2; rr = 0 + 74 * t; gg = 0 + 14 * t; bb = 20 + 58 * t; }
          else if (l < 0.45) { const t = (l - 0.2) / 0.25; rr = 74 + (214 - 74) * t; gg = 14 + (40 - 14) * t; bb = 78 + (40 - 78) * t; }
          else if (l < 0.7) { const t = (l - 0.45) / 0.25; rr = 214 + (247 - 214) * t; gg = 40 + (127 - 40) * t; bb = 40 + (0 - 40) * t; }
          else { const t = (l - 0.7) / 0.3; rr = 247 + (255 - 247) * t; gg = 127 + (255 - 127) * t; bb = 0 + (255 - 0) * t; }
          r = rr; g = gg; b = bb;
        } else if (preset === 'invert') {
          r = 255 - r; g = 255 - g; b = 255 - b;
          r = (r - 128) * 1.12 + 128; g = (g - 128) * 1.12 + 128; b = (b - 128) * 1.12 + 128;
        } else if (preset === 'cyberpunk') {
          const l = getLuma(r, g, b);
          const c2 = (l - 128) * 1.5 + 128;
          const t = clamp255(c2) / 255;
          r = 0 + 255 * t;
          g = 245 * (1 - Math.abs(t - 0.5) * 1.2);
          b = 255 * (1 - t * 0.2);
        } else if (preset === 'vhs' || preset === 'glitch') {
          r = (r - 128) * 1.08 + 128; g = (g - 128) * 1.04 + 128; b = (b - 128) * 1.12 + 128;
          const n = (rng() - 0.5) * 26;
          r += n; g += n; b += n;
        }
        data[i] = clamp255(r); data[i + 1] = clamp255(g); data[i + 2] = clamp255(b); data[i + 3] = 255;
      }
      x.putImageData(imgData, 0, 0);
      if (preset === 'noir') applyVignetteToCtx(x, w, h, 0.45);
      if (preset === 'vintage') { applyVignetteToCtx(x, w, h, 0.42); applyScanlinesToCtx(x, w, h, 0.06, 4); }
      if (preset === 'dramatic') applyVignetteToCtx(x, w, h, 0.5);
      if (preset === 'fade') applyVignetteToCtx(x, w, h, 0.2);
      if (preset === 'vhs') applyScanlinesToCtx(x, w, h, 0.22, 4);
      if (preset === 'cyberpunk') applyScanlinesToCtx(x, w, h, 0.14, 4);
      if (preset === 'glitch') applyScanlinesToCtx(x, w, h, 0.12, 5);
      if (preset === 'popart') {
        x.save();
        x.strokeStyle = '#111';
        x.lineWidth = Math.max(6, w * 0.012);
        x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, w - x.lineWidth, h - x.lineWidth);
        x.restore();
      }
    }
  }

  p.renderImg = c;
}

// --- Undo / Redo ---
function cloneEffects(e) { return e ? { ...e } : createDefaultEffects(); }
function clonePhoto(p) { return { ...p, effects: cloneEffects(p.effects) }; }

function captureSnapshot() {
  return {
    photos: photos.map(clonePhoto),
    selectedIndex, currentTemplate, currentBg,
    mode: currentModeValue,
    frameEnabled,
    customFrameImg, customFrameHole, customBgImg,
    customFrameDataUrl, customBgDataUrl
  };
}

function pushUndoSnapshot() {
  undoStack.push(captureSnapshot());
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  redoStack = [];
  updateUndoButtonUI();
}

function beginSliderGestureUndo() {
  if (!sliderGestureActive) { pushUndoSnapshot(); sliderGestureActive = true; }
  clearTimeout(sliderGestureTimer);
  sliderGestureTimer = setTimeout(() => { sliderGestureActive = false; }, 500);
}

function updateUndoButtonUI() {
  const hasUndo = undoStack.length > 0;
  const hasRedo = redoStack.length > 0;
  if (undoActionBtn) undoActionBtn.disabled = !hasUndo;
  if (redoActionBtn) redoActionBtn.disabled = !hasRedo;
}

function restoreSnapshot(snap) {
  photos = snap.photos.map(clonePhoto);
  selectedIndex = snap.selectedIndex;
  currentTemplate = snap.currentTemplate;
  currentBg = snap.currentBg;
  frameEnabled = !!snap.frameEnabled;
  customFrameImg = snap.customFrameImg;
  customFrameHole = snap.customFrameHole;
  customBgImg = snap.customBgImg;
  customFrameDataUrl = snap.customFrameDataUrl || null;
  customBgDataUrl = snap.customBgDataUrl || null;

  currentModeValue = snap.mode;
  const modeRadio = document.querySelector(`input[name="mode"][value="${snap.mode}"]`);
  if (modeRadio) modeRadio.checked = true;
  updateSegmentUI();

  document.querySelectorAll('.tpl-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.tpl === currentTemplate);
  });
  customFrameBox.classList.toggle('hidden', currentTemplate !== 'custom');
  frameStatus.textContent = customFrameImg ? 'Загружена своя PNG-рамка' : 'PNG не выбран';

  document.querySelectorAll('.bg-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.bg === currentBg);
  });
  bgStatus.textContent = customBgImg
    ? 'Выбран свой фон'
    : (currentBg === 'default' ? 'Фон берётся из выбранного шаблона' : 'Выбран готовый фон');

  updateFrameToggleUI();

  swapMode = false;
  swapFirstIndex = null;
  updateSwapButtonUI();
  activeSnap = null;
  dragState = null;
  gestureState = null;

  if (!photos.length) {
    canvas.width = 0; canvas.height = 0;
    overlayCanvas.width = 0; overlayCanvas.height = 0;
    previewThumbs.innerHTML = '';
    updateScreenMode();
    return;
  }

  if (selectedIndex >= photos.length) selectedIndex = photos.length - 1;
  if (selectedIndex < 0) selectedIndex = 0;
  updateScreenMode();
  updateThumbsUI();
  updatePhotoEditorUI();
  renderAll();
}

function undoLastAction() {
  if (!undoStack.length) return;
  const current = captureSnapshot();
  const snap = undoStack.pop();
  redoStack.push(current);
  if (redoStack.length > MAX_UNDO) redoStack.shift();
  restoreSnapshot(snap);
  updateUndoButtonUI();
  statusMsg.textContent = "Действие отменено";
}

function redoLastAction() {
  if (!redoStack.length) return;
  const current = captureSnapshot();
  const snap = redoStack.pop();
  undoStack.push(current);
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  restoreSnapshot(snap);
  updateUndoButtonUI();
  statusMsg.textContent = "Действие повторено";
}

if (undoActionBtn) undoActionBtn.addEventListener('click', undoLastAction);
if (redoActionBtn) redoActionBtn.addEventListener('click', redoLastAction);

window.addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  if ((e.ctrlKey || e.metaKey) && key === 'z') {
    e.preventDefault();
    if (e.shiftKey) redoLastAction(); else undoLastAction();
  } else if ((e.ctrlKey || e.metaKey) && key === 'y') {
    e.preventDefault();
    redoLastAction();
  }
});

// --- Загрузка фото ---
function isAcceptableImageFile(file) {
  if (!file) return false;
  if (file.size > MAX_FILE_SIZE) return false;
  const typeOk = /^image\//i.test(file.type || '') || ALLOWED_IMAGE_EXT.test(file.name || '');
  return typeOk;
}

async function loadPhotosFromFiles(files, append = false) {
  const arr = Array.from(files || []);
  const valid = [];
  let skipped = 0;
  for (const f of arr) {
    if (!isAcceptableImageFile(f)) { skipped++; continue; }
    valid.push(f);
  }

  const maxAllowed = append ? Math.max(0, MAX_PHOTOS - photos.length) : MAX_PHOTOS;
  const list = valid.slice(0, maxAllowed);
  if (!list.length) {
    if (skipped) statusMsg.textContent = "Файлы не подходят (тип или размер > 15 МБ)";
    return;
  }

  statusMsg.textContent = "Загружаю фотографии...";

  const loaded = [];
  for (const file of list) {
    try {
      const dataUrl = await fileToDataUrl(file);
      const img = await loadImageFromSrc(dataUrl);
      const aspect = img.width / img.height;
      loaded.push({
        dataUrl, img, renderImg: img, aspect,
        scale: 1.0, opacity: 1.0, rotation: 0,
        flipX: false,
        baseW: 200, x: 0, y: 0, w: 0, h: 0,
        effects: createDefaultEffects()
      });
    } catch (err) { console.warn("Ошибка загрузки", err); }
  }

  if (!loaded.length) { statusMsg.textContent = "Не удалось загрузить фото."; return; }

  if (photos.length) pushUndoSnapshot();

  if (append) {
    photos = photos.concat(loaded);
  } else {
    photos = loaded;
    selectedIndex = 0;
    // Новая работа — сброс привязки к истории и пользовательских рамок/фонов
    currentProjectId = null;
    customFrameDataUrl = null;
    customBgDataUrl = null;
    customFrameImg = null;
    customFrameHole = null;
    customBgImg = null;
    if (currentTemplate === 'custom') {
      currentTemplate = 'polaroid';
      document.querySelectorAll('.tpl-btn').forEach(b =>
        b.classList.toggle('active', b.dataset.tpl === 'polaroid'));
      customFrameBox.classList.add('hidden');
    }
    if (currentBg === 'custom') {
      currentBg = 'default';
      document.querySelectorAll('.bg-btn').forEach(b =>
        b.classList.toggle('active', b.dataset.bg === 'default'));
      bgStatus.textContent = 'Фон берётся из выбранного шаблона';
    }
  }

  swapMode = false;
  swapFirstIndex = null;
  updateSwapButtonUI();

  updateScreenMode();
  autoArrangePhotos();
  updateThumbsUI();
  updatePhotoEditorUI();
  renderAll();
  updateUndoButtonUI();

  statusMsg.textContent = `Загружено: ${photos.length}` + (skipped ? ` · пропущено: ${skipped}` : '');
}

fileInput.addEventListener('change', async (e) => {
  await loadPhotosFromFiles(e.target.files, false);
  fileInput.value = '';
});

fileInputMore.addEventListener('change', async (e) => {
  await loadPhotosFromFiles(e.target.files, true);
  fileInputMore.value = '';
});

replaceInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  replaceInput.value = '';
  if (!file || !photos.length) return;
  if (!isAcceptableImageFile(file)) {
    statusMsg.textContent = "Файл не подходит (тип или размер > 15 МБ)";
    return;
  }
  try {
    const dataUrl = await fileToDataUrl(file);
    const img = await loadImageFromSrc(dataUrl);
    pushUndoSnapshot();
    const p = photos[selectedIndex];
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    p.img = img;
    p.dataUrl = dataUrl;
    p._histDataUrl = null;
    p._histSourceUrl = null;
    p.aspect = img.width / img.height;
    p.renderImg = img;
    rebuildPhotoRender(p);
    p.h = p.w / p.aspect;
    p.x = cx - p.w / 2;
    p.y = cy - p.h / 2;
    updateThumbsUI();
    updatePhotoEditorUI();
    renderAll();
    statusMsg.textContent = "Фото заменено";
  } catch (err) {
    statusMsg.textContent = "Не удалось заменить фото";
  }
});

// --- Авто-раскладка ---
function autoArrangePhotos() {
  const N = photos.length;
  if (!N) return;

  const mode = currentModeValue;
  let cols = 1;
  if (mode === 'frame') cols = N <= 3 ? 1 : (N <= 8 ? 2 : 3);
  else cols = N === 1 ? 1 : (N <= 4 ? 2 : 3);

  const gap = SNAP_GAP;
  const margin = N === 1 ? 26 : 90;
  const availW = STAGE_W - margin * 2;
  const availH = STAGE_H - margin * 2;

  const rowsData = [];
  let idx = 0;
  while (idx < N) {
    const chunk = photos.slice(idx, idx + cols);
    idx += cols;

    const maxW = (availW - gap * (cols - 1)) / cols;
    const maxH = (availH / Math.max(1, Math.ceil(N / cols))) - gap;

    const tempSizes = chunk.map(p => {
      let w = maxW;
      let h = w / p.aspect;
      if (h > maxH) { h = maxH; w = h * p.aspect; }
      return { p, w, h };
    });

    const rowH = Math.max(...tempSizes.map(s => s.h));
    const rowW = tempSizes.reduce((sum, s) => sum + s.w, 0) + gap * (chunk.length - 1);
    rowsData.push({ items: tempSizes, rowH, rowW });
  }

  const totalH = rowsData.reduce((s, r) => s + r.rowH, 0) + gap * (rowsData.length - 1);
  let curY = (STAGE_H - totalH) / 2;

  rowsData.forEach((row) => {
    let curX = (STAGE_W - row.rowW) / 2;
    row.items.forEach((it) => {
      const p = it.p;
      p.scale = 1.0;
      p.rotation = 0;
      p.baseW = it.w;
      p.w = it.w;
      p.h = it.h;
      p.x = curX;
      p.y = curY + (row.rowH - it.h) / 2;
      curX += it.w + gap;
    });
    curY += row.rowH + gap;
  });
}

// --- Миниатюры ---
function updateThumbsUI() {
  previewThumbs.innerHTML = '';
  photos.forEach((p, idx) => {
    const wrap = document.createElement('div');
    wrap.className = 'thumb-item';
    if (idx === selectedIndex) wrap.classList.add('active');
    if (swapFirstIndex === idx) wrap.classList.add('swap-source');

    const img = document.createElement('img');
    img.src = p.dataUrl;
    if (p.effects && hasActiveEffects(p.effects)) {
      img.style.filter = buildCssFilter(p.effects);
    }

    const del = document.createElement('button');
    del.className = 'thumb-del';
    del.type = 'button';
    del.textContent = '✕';
    del.addEventListener('click', (ev) => { ev.stopPropagation(); removePhoto(idx); });

    wrap.appendChild(img);
    wrap.appendChild(del);

    wrap.addEventListener('click', () => {
      if (swapMode) { handleSwapClick(idx); return; }
      selectedIndex = idx;
      updateThumbsUI();
      updatePhotoEditorUI();
      drawOverlay();
    });

    previewThumbs.appendChild(wrap);
  });
}

function removePhoto(idx) {
  if (!photos.length) return;
  pushUndoSnapshot();
  photos.splice(idx, 1);
  if (!photos.length) {
    canvas.width = 0; canvas.height = 0;
    overlayCanvas.width = 0; overlayCanvas.height = 0;
    statusMsg.textContent = "";
    updateScreenMode();
    return;
  }
  if (selectedIndex >= photos.length) selectedIndex = photos.length - 1;
  if (selectedIndex < 0) selectedIndex = 0;
  swapFirstIndex = null;
  updateThumbsUI();
  updatePhotoEditorUI();
  renderAll();
}

function duplicateSelectedPhoto() {
  const src = photos[selectedIndex];
  if (!src) return;
  if (photos.length >= MAX_PHOTOS) {
    statusMsg.textContent = "Максимум 10 фото";
    return;
  }
  pushUndoSnapshot();
  const copy = {
    ...src,
    effects: cloneEffects(src.effects),
    _histDataUrl: null,
    _histSourceUrl: null,
    x: src.x + 36,
    y: src.y + 36
  };
  photos.splice(selectedIndex + 1, 0, copy);
  selectedIndex = selectedIndex + 1;
  updateThumbsUI();
  updatePhotoEditorUI();
  renderAll();
  statusMsg.textContent = "Фото продублировано";
}

function flipSelectedPhoto() {
  const p = photos[selectedIndex];
  if (!p) return;
  pushUndoSnapshot();
  p.flipX = !p.flipX;
  updateThumbsUI();
  renderAll();
  statusMsg.textContent = "Фото отражено";
}

if (duplicateSideBtn) duplicateSideBtn.addEventListener('click', duplicateSelectedPhoto);
if (flipSideBtn) flipSideBtn.addEventListener('click', flipSelectedPhoto);

if (layersBtn) {
  layersBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    layersMenu.classList.toggle('hidden');
  });
  document.addEventListener('click', (e) => {
    if (!layersMenu.classList.contains('hidden') && !e.target.closest('.layers-wrap')) {
      layersMenu.classList.add('hidden');
    }
  });
}
if (menuLayerUp) menuLayerUp.addEventListener('click', () => {
  layersMenu.classList.add('hidden');
  layerUpBtn.click();
});
if (menuLayerDown) menuLayerDown.addEventListener('click', () => {
  layersMenu.classList.add('hidden');
  layerDownBtn.click();
});
if (menuDuplicate) menuDuplicate.addEventListener('click', () => {
  layersMenu.classList.add('hidden');
  duplicateSelectedPhoto();
});
if (menuDelete) menuDelete.addEventListener('click', () => {
  layersMenu.classList.add('hidden');
  removePhoto(selectedIndex);
});

// --- Формат ---
function updateSegmentUI() {
  document.querySelectorAll('.segment-item').forEach(lbl => {
    const inp = lbl.querySelector('input');
    lbl.classList.toggle('active', !!(inp && inp.checked));
  });
}

document.querySelectorAll('input[name="mode"]').forEach(r => {
  r.addEventListener('change', () => {
    pushUndoSnapshot();
    currentModeValue = getCurrentModeValue();
    updateSegmentUI();
    autoArrangePhotos();
    updatePhotoEditorUI();
    renderAll();
  });
});

function getCurrentModeValue() {
  return document.querySelector('input[name="mode"]:checked')?.value || 'frame';
}

templateList.addEventListener('click', (e) => {
  const btn = e.target.closest('.tpl-btn');
  if (!btn) return;
  if (btn.dataset.tpl === currentTemplate) return;
  pushUndoSnapshot();
  document.querySelectorAll('.tpl-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentTemplate = btn.dataset.tpl;
  customFrameBox.classList.toggle('hidden', currentTemplate !== 'custom');
  renderAll();
});

frameInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  pushUndoSnapshot();
  customFrameDataUrl = await fileToDataUrl(file);
  customFrameImg = await loadImageFromSrc(customFrameDataUrl);
  customFrameHole = detectTransparentHole(customFrameImg);
  frameStatus.textContent = `Загружена: ${file.name} (${customFrameImg.width}×${customFrameImg.height})`;
  renderAll();
});

bgList.addEventListener('click', (e) => {
  const btn = e.target.closest('.bg-btn');
  if (!btn) return;
  if (btn.dataset.bg === currentBg && currentBg !== 'custom') return;
  pushUndoSnapshot();
  document.querySelectorAll('.bg-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  currentBg = btn.dataset.bg;
  if (currentBg !== 'custom') {
    bgStatus.textContent = currentBg === 'default'
      ? 'Фон берётся из выбранного шаблона' : 'Выбран готовый фон';
  }
  renderAll();
});

bgInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  pushUndoSnapshot();
  customBgDataUrl = await fileToDataUrl(file);
  customBgImg = await loadImageFromSrc(customBgDataUrl);
  currentBg = 'custom';
  document.querySelectorAll('.bg-btn').forEach(b => b.classList.remove('active'));
  bgStatus.textContent = `Свой фон: ${file.name} (${customBgImg.width}×${customBgImg.height})`;
  renderAll();
});

function updateFrameToggleUI() {
  if (!frameToggleBtn) return;
  frameToggleBtn.classList.toggle('active', frameEnabled);
  frameToggleBtn.textContent = frameEnabled ? '✓ Рамка включена' : 'Добавить рамку';
}

if (frameToggleBtn) {
  frameToggleBtn.addEventListener('click', () => {
    pushUndoSnapshot();
    frameEnabled = !frameEnabled;
    updateFrameToggleUI();
    renderAll();
  });
  updateFrameToggleUI();
}

// --- Редактор ---
function updatePhotoEditorUI() {
  if (!photos.length) { photoEditor.classList.add('hidden'); return; }
  photoEditor.classList.remove('hidden');
  const p = photos[selectedIndex];
  if (!p.effects) p.effects = createDefaultEffects();

  selectedLabel.textContent = `Фото №${selectedIndex + 1} из ${photos.length}`;

  const sizePct = Math.round((p.scale ?? 1) * 100);
  sizeSlider.value = Math.max(30, Math.min(250, sizePct));
  sizeValue.textContent = `${sizePct}%`;

  const opPct = Math.round((p.opacity ?? 1) * 100);
  opacitySlider.value = Math.max(10, Math.min(100, opPct));
  opacityValue.textContent = `${opPct}%`;

  const rotDeg = Math.round(p.rotation ?? 0) % 360;
  rotationSlider.value = Math.max(0, Math.min(360, rotDeg));
  rotationValue.textContent = `${rotDeg}°`;

  const e = p.effects;
  document.querySelectorAll('.effect-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.effect === (e.preset || 'none'));
  });

  effBrightness.value = e.brightness; effBrightnessVal.textContent = `${e.brightness}%`;
  effContrast.value = e.contrast; effContrastVal.textContent = `${e.contrast}%`;
  effSaturation.value = e.saturation; effSaturationVal.textContent = `${e.saturation}%`;
  effHue.value = e.hue; effHueVal.textContent = `${e.hue}°`;
  effBlur.value = e.blur; effBlurVal.textContent = `${e.blur}px`;

  layerUpBtn.disabled = selectedIndex === photos.length - 1;
  layerDownBtn.disabled = selectedIndex === 0;
}

function syncSelectedTransformSliders() {
  const p = photos[selectedIndex];
  if (!p) return;
  const sizePct = Math.round((p.scale ?? 1) * 100);
  sizeSlider.value = Math.max(30, Math.min(250, sizePct));
  sizeValue.textContent = `${sizePct}%`;
  const rotDeg = Math.round(p.rotation ?? 0) % 360;
  rotationSlider.value = Math.max(0, Math.min(360, rotDeg));
  rotationValue.textContent = `${rotDeg}°`;
}

function scheduleEffectRebuildAndRender() {
  const p = photos[selectedIndex];
  if (!p) return;

  const preset = p.effects?.preset || 'none';
  const isHeavy = HEAVY_PRESETS.has(preset);

  if (isHeavy) {
    showLoading('Обработка...');
    clearTimeout(effectRebuildTimer);
    effectRebuildTimer = setTimeout(() => {
      if (!photos.includes(p)) { hideLoading(); return; }
      try {
        rebuildPhotoRender(p);
        updateThumbsUI();
        scheduleRender();
      } finally { hideLoading(); }
    }, 100);
  } else {
    clearTimeout(effectRebuildTimer);
    hideLoading();
    rebuildPhotoRender(p);
    updateThumbsUI();
    scheduleRender();
  }
}

effectPresets.addEventListener('click', (e) => {
  const btn = e.target.closest('.effect-btn');
  if (!btn) return;
  const p = photos[selectedIndex];
  if (!p) return;
  if (!p.effects) p.effects = createDefaultEffects();
  if (p.effects.preset === btn.dataset.effect) return;

  pushUndoSnapshot();
  p.effects.preset = btn.dataset.effect;
  document.querySelectorAll('.effect-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  scheduleEffectRebuildAndRender();
});

function bindEffectSlider(el, prop, fmt) {
  el.addEventListener('input', () => {
    const p = photos[selectedIndex];
    if (!p) return;
    if (!p.effects) p.effects = createDefaultEffects();
    beginSliderGestureUndo();
    p.effects[prop] = Number(el.value);
    fmt(p.effects[prop]);
    scheduleEffectRebuildAndRender();
  });
}

bindEffectSlider(effBrightness, 'brightness', v => effBrightnessVal.textContent = `${v}%`);
bindEffectSlider(effContrast, 'contrast', v => effContrastVal.textContent = `${v}%`);
bindEffectSlider(effSaturation, 'saturation', v => effSaturationVal.textContent = `${v}%`);
bindEffectSlider(effHue, 'hue', v => effHueVal.textContent = `${v}°`);
bindEffectSlider(effBlur, 'blur', v => effBlurVal.textContent = `${v}px`);

applyEffectsAllBtn.addEventListener('click', () => {
  const src = photos[selectedIndex];
  if (!src) return;
  if (!src.effects) src.effects = createDefaultEffects();
  if (applyEffectsAllBtn.disabled) return;

  pushUndoSnapshot();
  const isHeavy = HEAVY_PRESETS.has(src.effects.preset);

  const applyAll = () => {
    photos.forEach(p => {
      p.effects = { ...src.effects };
      rebuildPhotoRender(p);
    });
    updateThumbsUI();
    renderAll();
    statusMsg.textContent = "Эффекты применены ко всем фото";
  };

  if (isHeavy) {
    statusMsg.textContent = "Применяю эффекты...";
    showLoading(`Применяю к ${photos.length} фото...`);
    applyEffectsAllBtn.disabled = true;
    setTimeout(() => {
      try { applyAll(); } finally {
        hideLoading();
        applyEffectsAllBtn.disabled = false;
      }
    }, 50);
  } else {
    applyAll();
  }
});

function applyPhotoScale(idx, newScale) {
  const p = photos[idx];
  if (!p) return;
  const clamped = Math.max(0.3, Math.min(2.5, newScale));
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  p.scale = clamped;
  if (!p.baseW) p.baseW = p.w;
  p.w = p.baseW * clamped;
  p.h = p.w / p.aspect;
  p.x = cx - p.w / 2;
  p.y = cy - p.h / 2;
  sizeValue.textContent = `${Math.round(clamped * 100)}%`;
  sizeSlider.value = Math.round(clamped * 100);
  scheduleRender();
}

sizeSlider.addEventListener('input', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  beginSliderGestureUndo();
  applyPhotoScale(selectedIndex, Number(sizeSlider.value) / 100);
});

sizeMinusBtn.addEventListener('click', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  pushUndoSnapshot();
  const next = Math.round((p.scale - 0.1) * 100) / 100;
  applyPhotoScale(selectedIndex, next);
});

sizePlusBtn.addEventListener('click', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  pushUndoSnapshot();
  const next = Math.round((p.scale + 0.1) * 100) / 100;
  applyPhotoScale(selectedIndex, next);
});

function applyPhotoOpacity(idx, newOpacity) {
  const p = photos[idx];
  if (!p) return;
  const clamped = Math.max(0.1, Math.min(1.0, newOpacity));
  p.opacity = clamped;
  opacityValue.textContent = `${Math.round(clamped * 100)}%`;
  opacitySlider.value = Math.round(clamped * 100);
  scheduleRender();
}

opacitySlider.addEventListener('input', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  beginSliderGestureUndo();
  applyPhotoOpacity(selectedIndex, Number(opacitySlider.value) / 100);
});

opacityMinusBtn.addEventListener('click', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  pushUndoSnapshot();
  const next = Math.max(0.1, Math.round(((p.opacity ?? 1) - 0.1) * 100) / 100);
  applyPhotoOpacity(selectedIndex, next);
});

opacityPlusBtn.addEventListener('click', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  pushUndoSnapshot();
  const next = Math.min(1.0, Math.round(((p.opacity ?? 1) + 0.1) * 100) / 100);
  applyPhotoOpacity(selectedIndex, next);
});

function normalizeDeg(d) {
  return ((d % 360) + 360) % 360;
}
function snapAngle(deg) {
  const d = normalizeDeg(deg);
  for (const t of [0, 90, 180, 270, 360]) {
    if (Math.abs(d - t) <= 4) return t % 360;
  }
  return d;
}

function applyPhotoRotation(idx, deg) {
  const p = photos[idx];
  if (!p) return;
  const clamped = normalizeDeg(Number(deg) || 0);
  p.rotation = clamped;
  rotationSlider.value = Math.round(clamped);
  rotationValue.textContent = `${Math.round(clamped)}°`;
  scheduleRender();
}

rotationSlider.addEventListener('input', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  beginSliderGestureUndo();
  applyPhotoRotation(selectedIndex, Number(rotationSlider.value));
});

rotMinusBtn.addEventListener('click', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  pushUndoSnapshot();
  applyPhotoRotation(selectedIndex, (p.rotation ?? 0) - 45);
});

rotPlusBtn.addEventListener('click', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  pushUndoSnapshot();
  applyPhotoRotation(selectedIndex, (p.rotation ?? 0) + 45);
});

resetPhotoBtn.addEventListener('click', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  pushUndoSnapshot();
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  p.scale = 1.0;
  p.opacity = 1.0;
  p.rotation = 0;
  p.flipX = false;
  p.effects = createDefaultEffects();
  rebuildPhotoRender(p);
  p.w = p.baseW;
  p.h = p.w / p.aspect;
  p.x = cx - p.w / 2;
  p.y = cy - p.h / 2;
  updateThumbsUI();
  updatePhotoEditorUI();
  renderAll();
  statusMsg.textContent = "Фото сброшено";
});

autoLayoutBtn.addEventListener('click', () => {
  pushUndoSnapshot();
  autoArrangePhotos();
  updatePhotoEditorUI();
  renderAll();
  statusMsg.textContent = "Сетка обновлена";
});

layerUpBtn.addEventListener('click', () => {
  if (selectedIndex >= photos.length - 1) return;
  pushUndoSnapshot();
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
  pushUndoSnapshot();
  const tmp = photos[selectedIndex];
  photos[selectedIndex] = photos[selectedIndex - 1];
  photos[selectedIndex - 1] = tmp;
  selectedIndex--;
  updateThumbsUI();
  updatePhotoEditorUI();
  renderAll();
});

// --- Обмен ---
function updateSwapButtonUI() {
  if (swapMode) {
    swapModeBtn.classList.add('active');
    swapModeBtn.textContent = swapFirstIndex === null ? "1-е фото" : "2-е фото";
  } else {
    swapModeBtn.classList.remove('active');
    swapModeBtn.textContent = "⇄ Местами";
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
    updatePhotoEditorUI();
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
  pushUndoSnapshot();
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

// --- Обрезка ---
cropModeBtn.addEventListener('click', () => {
  const p = photos[selectedIndex];
  if (!p) return;
  openCropModal(p);
});

function openCropModal(photo) {
  cropModal.classList.remove('hidden');
  const SIZE = 800;
  cropCanvas.width = SIZE;
  cropCanvas.height = SIZE;

  const iw = photo.img.width;
  const ih = photo.img.height;
  const rad = ((photo.rotation || 0) * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));

  const rw = iw * absCos + ih * absSin;
  const rh = iw * absSin + ih * absCos;

  const PAD = 50;
  const scale = Math.min((SIZE - PAD * 2) / rw, (SIZE - PAD * 2) / rh, 1.5);
  const dispW = rw * scale;
  const dispH = rh * scale;
  const ox = (SIZE - dispW) / 2;
  const oy = (SIZE - dispH) / 2;

  cropState = {
    photoRef: photo, iw, ih, rad, scale, ox, oy, dispW, dispH,
    box: { x: ox, y: oy, w: dispW, h: dispH },
    drag: null
  };
  drawCropScene();
}

function drawCropScene() {
  if (!cropState) return;
  const { photoRef, iw, ih, rad, scale, ox, oy, dispW, dispH, box } = cropState;
  const W = cropCanvas.width;
  const H = cropCanvas.height;

  cropCtx.save();
  cropCtx.setTransform(1, 0, 0, 1, 0, 0);
  cropCtx.fillStyle = '#111116';
  cropCtx.fillRect(0, 0, W, H);

  cropCtx.save();
  cropCtx.translate(ox + dispW / 2, oy + dispH / 2);
  cropCtx.rotate(rad);
  if (photoRef.flipX) cropCtx.scale(-1, 1);
  cropCtx.drawImage(photoRef.img, -iw * scale / 2, -ih * scale / 2, iw * scale, ih * scale);
  cropCtx.restore();

  cropCtx.fillStyle = 'rgba(0, 0, 0, 0.58)';
  cropCtx.beginPath();
  cropCtx.rect(0, 0, W, H);
  cropCtx.rect(box.x, box.y, box.w, box.h);
  cropCtx.fill('evenodd');

  cropCtx.save();
  cropCtx.beginPath();
  cropCtx.rect(box.x, box.y, box.w, box.h);
  cropCtx.clip();

  cropCtx.strokeStyle = 'rgba(255,255,255,0.35)';
  cropCtx.lineWidth = 1.5;
  for (let i = 1; i <= 2; i++) {
    const gx = box.x + (box.w * i) / 3;
    const gy = box.y + (box.h * i) / 3;
    cropCtx.beginPath(); cropCtx.moveTo(gx, box.y); cropCtx.lineTo(gx, box.y + box.h); cropCtx.stroke();
    cropCtx.beginPath(); cropCtx.moveTo(box.x, gy); cropCtx.lineTo(box.x + box.w, gy); cropCtx.stroke();
  }
  cropCtx.restore();

  cropCtx.strokeStyle = '#2ea6ff';
  cropCtx.lineWidth = 4;
  cropCtx.strokeRect(box.x, box.y, box.w, box.h);

  const hs = 26;
  cropCtx.fillStyle = '#ffffff';
  cropCtx.strokeStyle = '#2ea6ff';
  cropCtx.lineWidth = 4;

  const corners = [
    [box.x, box.y], [box.x + box.w, box.y],
    [box.x, box.y + box.h], [box.x + box.w, box.y + box.h]
  ];
  corners.forEach(([cx, cy]) => {
    cropCtx.beginPath();
    cropCtx.arc(cx, cy, hs, 0, Math.PI * 2);
    cropCtx.fill();
    cropCtx.stroke();
  });

  cropCtx.restore();
}

function getCropPoint(clientX, clientY) {
  const rect = cropCanvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (cropCanvas.width / rect.width),
    y: (clientY - rect.top) * (cropCanvas.height / rect.height)
  };
}

function startCropDrag(clientX, clientY) {
  if (!cropState) return;
  const pt = getCropPoint(clientX, clientY);
  const b = cropState.box;
  const handleR = 38;
  const corners = [
    { name: 'tl', x: b.x, y: b.y },
    { name: 'tr', x: b.x + b.w, y: b.y },
    { name: 'bl', x: b.x, y: b.y + b.h },
    { name: 'br', x: b.x + b.w, y: b.y + b.h }
  ];
  for (const c of corners) {
    if (Math.hypot(pt.x - c.x, pt.y - c.y) <= handleR) {
      cropState.drag = { mode: c.name, startPt: pt, startBox: { ...b } };
      return;
    }
  }
  if (pt.x >= b.x && pt.x <= b.x + b.w && pt.y >= b.y && pt.y <= b.y + b.h) {
    cropState.drag = { mode: 'move', startPt: pt, startBox: { ...b } };
  }
}

function moveCropDrag(clientX, clientY, event) {
  if (!cropState || !cropState.drag) return;
  if (event && event.cancelable) event.preventDefault();
  const pt = getCropPoint(clientX, clientY);
  const d = cropState.drag;
  const sb = d.startBox;
  const dx = pt.x - d.startPt.x;
  const dy = pt.y - d.startPt.y;
  const minX = cropState.ox, minY = cropState.oy;
  const maxX = cropState.ox + cropState.dispW;
  const maxY = cropState.oy + cropState.dispH;
  const MIN_SIZE = 60;
  let b = { ...sb };

  if (d.mode === 'move') {
    b.x = Math.max(minX, Math.min(maxX - b.w, sb.x + dx));
    b.y = Math.max(minY, Math.min(maxY - b.h, sb.y + dy));
  } else {
    let left = sb.x, right = sb.x + sb.w, top = sb.y, bottom = sb.y + sb.h;
    if (d.mode.includes('l')) left = Math.max(minX, Math.min(right - MIN_SIZE, sb.x + dx));
    if (d.mode.includes('r')) right = Math.min(maxX, Math.max(left + MIN_SIZE, sb.x + sb.w + dx));
    if (d.mode.includes('t')) top = Math.max(minY, Math.min(bottom - MIN_SIZE, sb.y + dy));
    if (d.mode.includes('b')) bottom = Math.min(maxY, Math.max(top + MIN_SIZE, sb.y + sb.h + dy));
    b = { x: left, y: top, w: right - left, h: bottom - top };
  }
  cropState.box = b;
  drawCropScene();
}

function endCropDrag() {
  if (!cropState) return;
  cropState.drag = null;
}

cropCanvas.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1) return;
  const t = e.touches[0];
  if (e.cancelable) e.preventDefault();
  startCropDrag(t.clientX, t.clientY);
}, { passive: false });

cropCanvas.addEventListener('touchmove', (e) => {
  if (!cropState || !cropState.drag || e.touches.length !== 1) return;
  const t = e.touches[0];
  moveCropDrag(t.clientX, t.clientY, e);
}, { passive: false });

cropCanvas.addEventListener('touchend', endCropDrag);
cropCanvas.addEventListener('touchcancel', endCropDrag);
cropCanvas.addEventListener('mousedown', (e) => startCropDrag(e.clientX, e.clientY));
window.addEventListener('mousemove', (e) => {
  if (!cropState || !cropState.drag) return;
  moveCropDrag(e.clientX, e.clientY, e);
});
window.addEventListener('mouseup', endCropDrag);

cropResetBtn.addEventListener('click', () => {
  if (!cropState) return;
  cropState.box = { x: cropState.ox, y: cropState.oy, w: cropState.dispW, h: cropState.dispH };
  drawCropScene();
});

cropCancelBtn.addEventListener('click', () => {
  cropModal.classList.add('hidden');
  cropState = null;
});

cropApplyBtn.addEventListener('click', () => {
  if (!cropState) return;
  const { photoRef, iw, ih, rad, scale, ox, oy, dispW, dispH, box } = cropState;

  if (box.w < 20 || box.h < 20) {
    cropModal.classList.add('hidden');
    cropState = null;
    return;
  }

  pushUndoSnapshot();

  const outW = Math.max(10, Math.round(box.w / scale));
  const outH = Math.max(10, Math.round(box.h / scale));
  const outCanvas = document.createElement('canvas');
  outCanvas.width = outW;
  outCanvas.height = outH;
  const outCtx = outCanvas.getContext('2d');

  outCtx.setTransform(1 / scale, 0, 0, 1 / scale, -box.x / scale, -box.y / scale);
  outCtx.translate(ox + dispW / 2, oy + dispH / 2);
  outCtx.rotate(rad);
  if (photoRef.flipX) outCtx.scale(-1, 1);
  outCtx.drawImage(photoRef.img, -iw * scale / 2, -ih * scale / 2, iw * scale, ih * scale);

  const cx = photoRef.x + photoRef.w / 2;
  const cy = photoRef.y + photoRef.h / 2;
  const prevBaseW = photoRef.baseW || photoRef.w || 200;

  photoRef.img = outCanvas;
  photoRef.dataUrl = outCanvas.toDataURL('image/jpeg', 0.88);
  photoRef._histDataUrl = null;
  photoRef._histSourceUrl = null;
  photoRef.aspect = outW / outH;
  photoRef.rotation = 0;
  photoRef.flipX = false;

  photoRef.baseW = prevBaseW * (outW / Math.max(1, iw));
  photoRef.w = photoRef.baseW * (photoRef.scale || 1);
  photoRef.h = photoRef.w / photoRef.aspect;
  photoRef.x = cx - photoRef.w / 2;
  photoRef.y = cy - photoRef.h / 2;

  rebuildPhotoRender(photoRef);

  cropModal.classList.add('hidden');
  cropState = null;

  updateThumbsUI();
  updatePhotoEditorUI();
  renderAll();
  statusMsg.textContent = "Фото обрезано";
});

// --- Отрисовка ---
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

  if (canvas.width !== STAGE_W || canvas.height !== STAGE_H) {
    canvas.width = STAGE_W;
    canvas.height = STAGE_H;
  }
  if (overlayCanvas.width !== STAGE_W || overlayCanvas.height !== STAGE_H) {
    overlayCanvas.width = STAGE_W;
    overlayCanvas.height = STAGE_H;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, STAGE_W, STAGE_H);

  if (currentTemplate === 'custom' && customFrameImg) {
    drawCustomScene(ctx, STAGE_W, STAGE_H);
  } else {
    drawTemplateBackground(ctx, STAGE_W, STAGE_H);

    if (frameEnabled) {
      const pad = getTemplatePad(currentTemplate);
      drawAdaptiveBacking(ctx, STAGE_W, STAGE_H, 1, 0, 0, pad);
    }

    photos.forEach((p) => drawPhotoItem(ctx, p));
    drawTemplateForeground(ctx, STAGE_W, STAGE_H);
  }

  drawOverlay();
  fitCanvasToStage();
  scheduleHistoryAutosave();
}

function drawPresetBackground(c, W, H, bgId) {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);

  if (bgId === 'white') { c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); }
  else if (bgId === 'black') { c.fillStyle = '#121214'; c.fillRect(0, 0, W, H); }
  else if (bgId === 'cream') { c.fillStyle = '#f7f1e3'; c.fillRect(0, 0, W, H); }
  else if (bgId === 'sunset') {
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#ff9a9e'); g.addColorStop(0.5, '#fad0c4'); g.addColorStop(1, '#fbc2eb');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  } else if (bgId === 'ocean') {
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#2193b0'); g.addColorStop(1, '#6dd5ed');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  } else if (bgId === 'purple') {
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#667eea'); g.addColorStop(1, '#764ba2');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  } else if (bgId === 'mint') {
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#d4fc79'); g.addColorStop(1, '#96e6a1');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  } else if (bgId === 'peach') {
    const g = c.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#ffecd2'); g.addColorStop(1, '#fcb69f');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  } else if (bgId === 'dots') {
    c.fillStyle = '#f7f7fb'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#c8c8d8';
    const step = Math.max(18, Math.round(W / 45));
    const r = Math.max(2, step * 0.14);
    for (let y = step / 2; y < H; y += step) {
      for (let x = step / 2; x < W; x += step) {
        c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill();
      }
    }
  } else if (bgId === 'grid') {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#e5e5ef'; c.lineWidth = Math.max(1, W / 700);
    const step = Math.max(22, Math.round(W / 40));
    for (let x = 0; x <= W; x += step) {
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke();
    }
    for (let y = 0; y <= H; y += step) {
      c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
    }
  } else {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
  }

  c.restore();
}

function drawCustomBgCover(c, W, H) {
  if (!customBgImg) return;
  const iw = customBgImg.width, ih = customBgImg.height;
  const sc = Math.max(W / iw, H / ih);
  const dw = iw * sc, dh = ih * sc;
  const dx = (W - dw) / 2, dy = (H - dh) / 2;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(customBgImg, dx, dy, dw, dh);
  c.restore();
}

function drawTemplateBackground(c, W, H) {
  if (currentBg === 'custom' && customBgImg) { drawCustomBgCover(c, W, H); return; }
  if (currentBg !== 'default') { drawPresetBackground(c, W, H, currentBg); return; }

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);

  if (currentTemplate === 'gold') {
    c.fillStyle = '#121214'; c.fillRect(0, 0, W, H);
  } else if (currentTemplate === 'film') {
    c.fillStyle = '#0e0e11'; c.fillRect(0, 0, W, H);
  } else if (currentTemplate === 'blur') {
    const bg = photos[selectedIndex] || photos[0];
    c.fillStyle = '#d8d8e0'; c.fillRect(0, 0, W, H);
    if (bg && (bg.renderImg || bg.img)) {
      const src = bg.renderImg || bg.img;
      const iw = src.width || src.naturalWidth;
      const ih = src.height || src.naturalHeight;
      const sc = Math.max(W / iw, H / ih);
      const dw = iw * sc, dh = ih * sc;
      const dx = (W - dw) / 2, dy = (H - dh) / 2;
      try {
        c.save(); c.filter = 'blur(28px) brightness(0.9)';
        c.drawImage(src, dx, dy, dw, dh); c.restore();
      } catch (e) { c.drawImage(src, dx, dy, dw, dh); }
    }
  } else {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H);
  }
  c.restore();
}

function getTemplatePad(tpl) {
  if (tpl === 'polaroid') return 34;
  if (tpl === 'gold') return 40;
  if (tpl === 'film') return 42;
  if (tpl === 'blur') return 28;
  return 32;
}

function getRotatedAABB(p) {
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const rad = ((p.rotation || 0) * Math.PI) / 180;
  const c = Math.abs(Math.cos(rad));
  const s = Math.abs(Math.sin(rad));
  const ex = (p.w / 2) * c + (p.h / 2) * s;
  const ey = (p.w / 2) * s + (p.h / 2) * c;
  return { minX: cx - ex, maxX: cx + ex, minY: cy - ey, maxY: cy + ey, w: ex * 2, h: ey * 2, cx, cy };
}

function drawAdaptiveBacking(c, canvasW, canvasH, scale, tx, ty, pad) {
  if (!photos.length) return;

  maskCanvas.width = canvasW;
  maskCanvas.height = canvasH;
  maskCtx.clearRect(0, 0, canvasW, canvasH);
  maskCtx.save();
  maskCtx.setTransform(scale, 0, 0, scale, tx, ty);
  maskCtx.fillStyle = '#ffffff';

  photos.forEach(p => {
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const rad = ((p.rotation || 0) * Math.PI) / 180;
    const w = p.w + pad * 2;
    const h = p.h + pad * 2;
    maskCtx.save();
    maskCtx.translate(cx, cy);
    maskCtx.rotate(rad);
    roundRectPath(maskCtx, -w / 2, -h / 2, w, h, 26 + pad * 0.5);
    maskCtx.fill();
    maskCtx.restore();
  });
  maskCtx.restore();

  let fillColor = '#ffffff';
  let borderColor = '#e6e6ef';
  let borderWidth = 2;

  if (currentTemplate === 'polaroid') { fillColor = '#ffffff'; borderColor = '#e6e6ef'; borderWidth = 2; }
  else if (currentTemplate === 'gold') { fillColor = '#1c1c20'; borderColor = '#d4af37'; borderWidth = 4; }
  else if (currentTemplate === 'film') { fillColor = '#1a1a1f'; borderColor = '#2e2e36'; borderWidth = 3; }
  else if (currentTemplate === 'blur') { fillColor = 'rgba(255,255,255,0.78)'; borderColor = 'rgba(255,255,255,0.95)'; borderWidth = 3; }

  frameCanvas.width = canvasW;
  frameCanvas.height = canvasH;
  frameCtx.clearRect(0, 0, canvasW, canvasH);
  frameCtx.drawImage(maskCanvas, 0, 0);
  frameCtx.globalCompositeOperation = 'source-in';
  frameCtx.fillStyle = fillColor;
  frameCtx.fillRect(0, 0, canvasW, canvasH);
  frameCtx.globalCompositeOperation = 'source-over';

  borderMaskCanvas.width = canvasW;
  borderMaskCanvas.height = canvasH;
  borderMaskCtx.clearRect(0, 0, canvasW, canvasH);
  borderMaskCtx.drawImage(maskCanvas, 0, 0);
  borderMaskCtx.globalCompositeOperation = 'source-in';
  borderMaskCtx.fillStyle = borderColor;
  borderMaskCtx.fillRect(0, 0, canvasW, canvasH);
  borderMaskCtx.globalCompositeOperation = 'source-over';

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  if (borderWidth > 0) {
    const bw = Math.max(1, borderWidth * scale);
    for (let a = 0; a < 8; a++) {
      const ang = (Math.PI * 2 / 8) * a;
      c.drawImage(borderMaskCanvas, Math.cos(ang) * bw, Math.sin(ang) * bw);
    }
  }
  c.drawImage(frameCanvas, 0, 0);
  c.restore();
}

function drawPhotoItem(c, p) {
  const alpha = p.opacity ?? 1;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const rad = ((p.rotation || 0) * Math.PI) / 180;
  const src = p.renderImg || p.img;

  c.save();
  c.globalAlpha = alpha;
  c.translate(cx, cy);
  c.rotate(rad);
  if (p.flipX) c.scale(-1, 1);
  roundRectPath(c, -p.w / 2, -p.h / 2, p.w, p.h, 14);
  c.clip();
  c.drawImage(src, -p.w / 2, -p.h / 2, p.w, p.h);
  c.restore();

  c.save();
  c.globalAlpha = Math.min(1, alpha + 0.15);
  c.translate(cx, cy);
  c.rotate(rad);
  roundRectPath(c, -p.w / 2, -p.h / 2, p.w, p.h, 14);
  c.lineWidth = 2.5;
  c.strokeStyle = currentTemplate === 'gold' ? '#d4af37' : 'rgba(0,0,0,0.08)';
  c.stroke();
  c.restore();
}

function drawTemplateForeground(c, canvasW, canvasH) {
  if (!photos.length) return;
  if (currentTemplate === 'film' && currentBg === 'default') {
    drawFilmPerforation(c, canvasW, canvasH);
  }
}

function drawFilmPerforation(c, W, H) {
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = '#ffffff';
  const holeW = 14, holeH = 20, gap = 24, margin = 10;
  for (let y = margin; y < H - holeH; y += gap + holeH) {
    c.fillRect(margin, y, holeW, holeH);
    c.fillRect(W - margin - holeW, y, holeW, holeH);
  }
  c.restore();
}

function drawCustomScene(c, W, H) {
  if (!customFrameImg) return;
  const scale = Math.min(W / customFrameImg.width, H / customFrameImg.height);
  const fw = Math.round(customFrameImg.width * scale);
  const fh = Math.round(customFrameImg.height * scale);
  const ox = (W - fw) / 2;
  const oy = (H - fh) / 2;

  if (currentBg === 'custom' && customBgImg) drawCustomBgCover(c, W, H);
  else if (currentBg !== 'default') drawPresetBackground(c, W, H, currentBg);
  else {
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, W, H); c.restore();
  }

  const hole = customFrameHole || {
    x: Math.round(customFrameImg.width * 0.08),
    y: Math.round(customFrameImg.height * 0.08),
    w: Math.round(customFrameImg.width * 0.84),
    h: Math.round(customFrameImg.height * 0.84)
  };

  const hx = ox + hole.x * scale;
  const hy = oy + hole.y * scale;
  const hw = hole.w * scale;
  const hh = hole.h * scale;

  const bbox = computeBBox();
  const bw = Math.max(1, bbox.maxX - bbox.minX);
  const bh = Math.max(1, bbox.maxY - bbox.minY);
  const fit = Math.min(hw / bw, hh / bh);
  const cx = (bbox.minX + bbox.maxX) / 2;
  const cy = (bbox.minY + bbox.maxY) / 2;
  const photoTx = (hx + hw / 2) - cx * fit;
  const photoTy = (hy + hh / 2) - cy * fit;

  c.save();
  c.beginPath();
  c.rect(hx, hy, hw, hh);
  c.clip();
  c.setTransform(fit, 0, 0, fit, photoTx, photoTy);
  photos.forEach(p => drawPhotoItem(c, p));
  c.restore();

  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.drawImage(customFrameImg, ox, oy, fw, fh);
  c.restore();
}

// --- Геометрия ---
function localToWorld(p, lx, ly) {
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const rad = ((p.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  return {
    x: cx + lx * cos - ly * sin,
    y: cy + lx * sin + ly * cos
  };
}
function worldToLocal(p, wx, wy) {
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  const rad = ((p.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad), sin = Math.sin(rad);
  const dx = wx - cx, dy = wy - cy;
  return {
    x: dx * cos + dy * sin,
    y: -dx * sin + dy * cos
  };
}

function drawOverlay() {
  octx.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);
  if (!photos.length) return;

  if (swapFirstIndex !== null && photos[swapFirstIndex]) {
    const p = photos[swapFirstIndex];
    const hw = p.w / 2, hh = p.h / 2;
    const pts = [
      localToWorld(p, -hw, -hh),
      localToWorld(p, hw, -hh),
      localToWorld(p, hw, hh),
      localToWorld(p, -hw, hh)
    ];
    octx.save();
    octx.beginPath();
    octx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < 4; i++) octx.lineTo(pts[i].x, pts[i].y);
    octx.closePath();
    octx.lineWidth = 6;
    octx.strokeStyle = '#22c55e';
    octx.setLineDash([14, 10]);
    octx.stroke();
    octx.restore();
  }

  const p = photos[selectedIndex];
  if (p) {
    const hw = p.w / 2, hh = p.h / 2;
    const rad = ((p.rotation || 0) * Math.PI) / 180;

    const tl = localToWorld(p, -hw, -hh);
    const tr = localToWorld(p,  hw, -hh);
    const br = localToWorld(p,  hw,  hh);
    const bl = localToWorld(p, -hw,  hh);

    octx.save();

    octx.strokeStyle = 'rgba(255,255,255,0.88)';
    octx.lineWidth = 2.5;
    octx.beginPath();
    octx.moveTo(tl.x, tl.y);
    octx.lineTo(tr.x, tr.y);
    octx.lineTo(br.x, br.y);
    octx.lineTo(bl.x, bl.y);
    octx.closePath();
    octx.stroke();

    const edges = [
      { pt: localToWorld(p, 0, -hh), vertical: false },
      { pt: localToWorld(p, 0,  hh), vertical: false },
      { pt: localToWorld(p, -hw, 0), vertical: true },
      { pt: localToWorld(p,  hw, 0), vertical: true }
    ];
    edges.forEach(({ pt, vertical }) => {
      octx.save();
      octx.translate(pt.x, pt.y);
      octx.rotate(rad);
      const pw = vertical ? 10 : 36;
      const ph = vertical ? 36 : 10;
      roundRectPath(octx, -pw / 2, -ph / 2, pw, ph, 5);
      octx.fillStyle = '#ffffff';
      octx.fill();
      octx.lineWidth = 2;
      octx.strokeStyle = 'rgba(0,0,0,0.35)';
      octx.stroke();
      octx.restore();
    });

    const rotBottom = localToWorld(p, 0, hh);
    const rotHandle = localToWorld(p, 0, hh + ROTATE_OFFSET);

    octx.strokeStyle = 'rgba(255,255,255,0.75)';
    octx.lineWidth = 2.5;
    octx.beginPath();
    octx.moveTo(rotBottom.x, rotBottom.y);
    octx.lineTo(rotHandle.x, rotHandle.y);
    octx.stroke();

    octx.save();
    octx.translate(rotHandle.x, rotHandle.y);
    octx.rotate(rad);
    octx.beginPath();
    octx.arc(0, 0, 26, 0, Math.PI * 2);
    octx.fillStyle = '#ffffff';
    octx.fill();
    octx.lineWidth = 2.5;
    octx.strokeStyle = 'rgba(0,0,0,0.35)';
    octx.stroke();

    octx.strokeStyle = '#111';
    octx.lineWidth = 3.2;
    octx.beginPath();
    octx.arc(0, 0, 10, -Math.PI * 0.75, Math.PI * 0.75);
    octx.stroke();
    octx.beginPath();
    octx.moveTo(7, -10);
    octx.lineTo(12, -3);
    octx.lineTo(4, -1);
    octx.closePath();
    octx.fillStyle = '#111';
    octx.fill();
    octx.restore();

    [tl, tr, br, bl].forEach(c => {
      octx.beginPath();
      octx.arc(c.x, c.y, HANDLE_R, 0, Math.PI * 2);
      octx.fillStyle = '#ffffff';
      octx.fill();
      octx.lineWidth = 2.5;
      octx.strokeStyle = 'rgba(0,0,0,0.35)';
      octx.stroke();
    });

    octx.restore();
  }

  if (activeSnap) {
    octx.save();
    octx.strokeStyle = '#22c55e';
    octx.lineWidth = 4;
    octx.setLineDash([10, 8]);
    if (activeSnap.x !== null) {
      octx.beginPath(); octx.moveTo(activeSnap.x, 0);
      octx.lineTo(activeSnap.x, overlayCanvas.height); octx.stroke();
    }
    if (activeSnap.y !== null) {
      octx.beginPath(); octx.moveTo(0, activeSnap.y);
      octx.lineTo(overlayCanvas.width, activeSnap.y); octx.stroke();
    }
    octx.restore();
  }
}

function getCanvasPoint(clientX, clientY) {
  const rect = overlayCanvas.getBoundingClientRect();
  return {
    x: (clientX - rect.left) * (overlayCanvas.width / rect.width),
    y: (clientY - rect.top) * (overlayCanvas.height / rect.height)
  };
}

function hitTestPhoto(pt) {
  for (let i = photos.length - 1; i >= 0; i--) {
    const p = photos[i];
    const local = worldToLocal(p, pt.x, pt.y);
    if (Math.abs(local.x) <= p.w / 2 && Math.abs(local.y) <= p.h / 2) return i;
  }
  return null;
}

function hitTestHandle(p, pt) {
  if (!p) return null;
  const local = worldToLocal(p, pt.x, pt.y);
  const hw = p.w / 2, hh = p.h / 2;

  const rotDist = Math.hypot(local.x, local.y - (hh + ROTATE_OFFSET));
  if (rotDist <= HANDLE_HIT * 1.15) return { type: 'rotate' };

  const corners = [
    { x: -hw, y: -hh }, { x: hw, y: -hh },
    { x: -hw, y: hh },  { x: hw, y: hh }
  ];
  for (const c of corners) {
    if (Math.hypot(local.x - c.x, local.y - c.y) <= HANDLE_HIT) return { type: 'scale' };
  }

  const edges = [
    { x: 0, y: -hh }, { x: 0, y: hh },
    { x: -hw, y: 0 }, { x: hw, y: 0 }
  ];
  for (const e of edges) {
    if (Math.hypot(local.x - e.x, local.y - e.y) <= HANDLE_HIT) return { type: 'scale' };
  }

  return null;
}

function startMoveGesture(idx, pt) {
  const p = photos[idx];
  if (!p) return;
  gestureState = {
    mode: 'move',
    photoIndex: idx,
    offsetX: pt.x - p.x,
    offsetY: pt.y - p.y,
    undoPushed: false
  };
  dragState = gestureState;
  activeSnap = null;
  drawOverlay();
}

function startHandleGesture(idx, type, pt) {
  const p = photos[idx];
  if (!p) return;
  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;
  gestureState = {
    mode: 'handle',
    handleType: type,
    photoIndex: idx,
    startPt: pt,
    startCenter: { x: cx, y: cy },
    startScale: p.scale || 1,
    startRotation: p.rotation || 0,
    startDist: Math.max(1, Math.hypot(pt.x - cx, pt.y - cy)),
    startAngle: Math.atan2(pt.y - cy, pt.x - cx),
    undoPushed: false
  };
  dragState = gestureState;
  activeSnap = null;
  drawOverlay();
}

function startPinchGesture(touches) {
  if (!photos.length) return;
  let idx = selectedIndex;
  if (idx < 0 || idx >= photos.length) idx = 0;
  const p = photos[idx];

  const t1 = touches[0], t2 = touches[1];
  const p1 = getCanvasPoint(t1.clientX, t1.clientY);
  const p2 = getCanvasPoint(t2.clientX, t2.clientY);
  const dist = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y));
  const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
  const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };

  gestureState = {
    mode: 'pinch',
    photoIndex: idx,
    startDist: dist,
    startAngle: angle,
    startMid: mid,
    startScale: p.scale || 1,
    startRotation: p.rotation || 0,
    startCenter: { x: p.x + p.w / 2, y: p.y + p.h / 2 },
    undoPushed: false
  };
  dragState = gestureState;
  activeSnap = null;
}

function updateMoveGesture(pt) {
  const g = gestureState;
  if (!g) return;
  const p = photos[g.photoIndex];
  if (!p) return;

  let nx = pt.x - g.offsetX;
  let ny = pt.y - g.offsetY;

  nx = Math.max(-p.w * 0.25, Math.min(STAGE_W - p.w * 0.75, nx));
  ny = Math.max(-p.h * 0.25, Math.min(STAGE_H - p.h * 0.75, ny));

  p.x = nx;
  p.y = ny;

  const pBox = getRotatedAABB(p);
  let bestDx = Infinity, bestDy = Infinity;
  let snapDeltaX = null, snapDeltaY = null;
  let snapLineX = null, snapLineY = null;

  photos.forEach((other, idx) => {
    if (idx === g.photoIndex) return;
    const oBox = getRotatedAABB(other);

    const candX = [
      oBox.maxX + SNAP_GAP, oBox.minX - SNAP_GAP - pBox.w,
      oBox.minX, oBox.maxX - pBox.w, (oBox.minX + oBox.maxX) / 2 - pBox.w / 2
    ];
    const candY = [
      oBox.maxY + SNAP_GAP, oBox.minY - SNAP_GAP - pBox.h,
      oBox.minY, oBox.maxY - pBox.h, (oBox.minY + oBox.maxY) / 2 - pBox.h / 2
    ];

    candX.forEach(cxTarget => {
      const d = Math.abs(pBox.minX - cxTarget);
      if (d < SNAP_THRESHOLD && d < bestDx) {
        const yOverlap = (pBox.minY < oBox.maxY + 120) && (pBox.maxY > oBox.minY - 120);
        if (yOverlap) {
          bestDx = d;
          snapDeltaX = cxTarget - pBox.minX;
          if (Math.abs(cxTarget - (oBox.maxX + SNAP_GAP)) < 0.5) snapLineX = oBox.maxX + SNAP_GAP / 2;
          else if (Math.abs(cxTarget - (oBox.minX - SNAP_GAP - pBox.w)) < 0.5) snapLineX = oBox.minX - SNAP_GAP / 2;
          else snapLineX = cxTarget + pBox.w / 2;
        }
      }
    });

    candY.forEach(cyTarget => {
      const d = Math.abs(pBox.minY - cyTarget);
      if (d < SNAP_THRESHOLD && d < bestDy) {
        const xOverlap = (pBox.minX < oBox.maxX + 120) && (pBox.maxX > oBox.minX - 120);
        if (xOverlap) {
          bestDy = d;
          snapDeltaY = cyTarget - pBox.minY;
          if (Math.abs(cyTarget - (oBox.maxY + SNAP_GAP)) < 0.5) snapLineY = oBox.maxY + SNAP_GAP / 2;
          else if (Math.abs(cyTarget - (oBox.minY - SNAP_GAP - pBox.h)) < 0.5) snapLineY = oBox.minY - SNAP_GAP / 2;
          else snapLineY = cyTarget + pBox.h / 2;
        }
      }
    });
  });

  if (snapDeltaX !== null) p.x += snapDeltaX;
  if (snapDeltaY !== null) p.y += snapDeltaY;

  activeSnap = (snapLineX !== null || snapLineY !== null)
    ? { x: snapLineX, y: snapLineY } : null;

  scheduleRender();
}

function updateHandleGesture(pt) {
  const g = gestureState;
  if (!g) return;
  const p = photos[g.photoIndex];
  if (!p) return;

  const cx = p.x + p.w / 2;
  const cy = p.y + p.h / 2;

  if (g.handleType === 'rotate') {
    const ang = Math.atan2(pt.y - cy, pt.x - cx);
    let dAng = ang - g.startAngle;
    while (dAng > Math.PI) dAng -= Math.PI * 2;
    while (dAng < -Math.PI) dAng += Math.PI * 2;
    let newRot = normalizeDeg(g.startRotation + (dAng * 180) / Math.PI);
    newRot = snapAngle(newRot);
    p.rotation = newRot;
    rotationSlider.value = Math.round(newRot);
    rotationValue.textContent = `${Math.round(newRot)}°`;
    scheduleRender();
  } else if (g.handleType === 'scale') {
    const dist = Math.hypot(pt.x - cx, pt.y - cy);
    let newScale = g.startScale * (dist / g.startDist);
    newScale = Math.max(0.3, Math.min(2.5, newScale));
    applyPhotoScale(g.photoIndex, newScale);
  }
}

function updatePinchGesture(dist, angle, mid) {
  const g = gestureState;
  if (!g) return;
  const p = photos[g.photoIndex];
  if (!p) return;

  let newScale = g.startScale * (dist / g.startDist);
  newScale = Math.max(0.3, Math.min(2.5, newScale));

  let dAng = angle - g.startAngle;
  while (dAng > Math.PI) dAng -= Math.PI * 2;
  while (dAng < -Math.PI) dAng += Math.PI * 2;
  let newRot = normalizeDeg(g.startRotation + (dAng * 180) / Math.PI);
  newRot = snapAngle(newRot);

  const newW = p.baseW * newScale;
  const newH = newW / p.aspect;

  const dx = mid.x - g.startMid.x;
  const dy = mid.y - g.startMid.y;
  const newCx = g.startCenter.x + dx;
  const newCy = g.startCenter.y + dy;

  p.scale = newScale;
  p.rotation = newRot;
  p.w = newW;
  p.h = newH;
  p.x = newCx - newW / 2;
  p.y = newCy - newH / 2;

  syncSelectedTransformSliders();
  scheduleRender();
}

function endGesture() {
  gestureState = null;
  dragState = null;
  activeSnap = null;
  drawOverlay();
}

overlayCanvas.addEventListener('touchstart', (e) => {
  if (!photos.length) return;

  if (e.touches.length >= 2) {
    if (e.cancelable) e.preventDefault();
    startPinchGesture(e.touches);
    return;
  }

  if (e.touches.length === 1) {
    const t = e.touches[0];
    const pt = getCanvasPoint(t.clientX, t.clientY);

    if (swapMode) {
      const idx = hitTestPhoto(pt);
      if (idx !== null) {
        if (e.cancelable) e.preventDefault();
        handleSwapClick(idx);
      }
      return;
    }

    const sel = photos[selectedIndex];
    const h = hitTestHandle(sel, pt);
    if (h) {
      if (e.cancelable) e.preventDefault();
      startHandleGesture(selectedIndex, h.type, pt);
      return;
    }

    const idx = hitTestPhoto(pt);
    if (idx !== null) {
      if (e.cancelable) e.preventDefault();
      if (idx !== selectedIndex) {
        selectedIndex = idx;
        updateThumbsUI();
        updatePhotoEditorUI();
      }
      startMoveGesture(idx, pt);
    }
  }
}, { passive: false });

overlayCanvas.addEventListener('touchmove', (e) => {
  if (!photos.length) return;

  if (gestureState && gestureState.mode === 'pinch') {
    if (e.touches.length >= 2) {
      if (e.cancelable) e.preventDefault();
      const t1 = e.touches[0], t2 = e.touches[1];
      const p1 = getCanvasPoint(t1.clientX, t1.clientY);
      const p2 = getCanvasPoint(t2.clientX, t2.clientY);
      const dist = Math.max(1, Math.hypot(p2.x - p1.x, p2.y - p1.y));
      const angle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };

      if (!gestureState.undoPushed) {
        pushUndoSnapshot();
        gestureState.undoPushed = true;
      }
      updatePinchGesture(dist, angle, mid);
    }
    return;
  }

  if (!gestureState) return;

  if (e.touches.length === 1) {
    if (e.cancelable) e.preventDefault();
    const t = e.touches[0];
    const pt = getCanvasPoint(t.clientX, t.clientY);

    if (!gestureState.undoPushed) {
      pushUndoSnapshot();
      gestureState.undoPushed = true;
    }

    if (gestureState.mode === 'move') updateMoveGesture(pt);
    else if (gestureState.mode === 'handle') updateHandleGesture(pt);
  }
}, { passive: false });

overlayCanvas.addEventListener('touchend', (e) => {
  if (e.touches.length === 0) endGesture();
});
overlayCanvas.addEventListener('touchcancel', (e) => {
  if (e.touches.length === 0) endGesture();
});

overlayCanvas.addEventListener('mousedown', (e) => {
  if (!photos.length) return;
  const pt = getCanvasPoint(e.clientX, e.clientY);

  if (swapMode) {
    const idx = hitTestPhoto(pt);
    if (idx !== null) handleSwapClick(idx);
    return;
  }

  const sel = photos[selectedIndex];
  const h = hitTestHandle(sel, pt);
  if (h) {
    e.preventDefault();
    startHandleGesture(selectedIndex, h.type, pt);
    return;
  }

  const idx = hitTestPhoto(pt);
  if (idx !== null) {
    e.preventDefault();
    if (idx !== selectedIndex) {
      selectedIndex = idx;
      updateThumbsUI();
      updatePhotoEditorUI();
    }
    startMoveGesture(idx, pt);
  }
});

window.addEventListener('mousemove', (e) => {
  if (!gestureState) return;
  const pt = getCanvasPoint(e.clientX, e.clientY);
  if (!gestureState.undoPushed) {
    pushUndoSnapshot();
    gestureState.undoPushed = true;
  }
  if (gestureState.mode === 'move') updateMoveGesture(pt);
  else if (gestureState.mode === 'handle') updateHandleGesture(pt);
});

window.addEventListener('mouseup', () => {
  if (gestureState) endGesture();
});

// --- Экспорт ---
function computeBBox() {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  photos.forEach(p => {
    const b = getRotatedAABB(p);
    if (b.minX < minX) minX = b.minX;
    if (b.minY < minY) minY = b.minY;
    if (b.maxX > maxX) maxX = b.maxX;
    if (b.maxY > maxY) maxY = b.maxY;
  });
  if (!isFinite(minX)) return { minX: 0, minY: 0, maxX: 100, maxY: 100 };
  return { minX, minY, maxX, maxY };
}

function renderFinalCenteredCanvas() {
  if (currentTemplate === 'custom' && customFrameImg) {
    const maxSide = 1600;
    const sc = Math.min(1, maxSide / Math.max(customFrameImg.width, customFrameImg.height));
    const fw = Math.round(customFrameImg.width * sc);
    const fh = Math.round(customFrameImg.height * sc);
    finalCanvas.width = fw;
    finalCanvas.height = fh;
    finalCtx.setTransform(1, 0, 0, 1, 0, 0);
    drawCustomScene(finalCtx, fw, fh);
    return finalCanvas;
  }

  const bbox = computeBBox();
  const pad = frameEnabled ? getTemplatePad(currentTemplate) : 0;
  const bboxW = Math.max(1, bbox.maxX - bbox.minX);
  const bboxH = Math.max(1, bbox.maxY - bbox.minY);

  const rawW = bboxW + pad * 2;
  const rawH = bboxH + pad * 2;

  const maxDim = 1800;
  const outScale = Math.min(1, maxDim / Math.max(rawW, rawH));

  const cw = Math.max(1, Math.round(rawW * outScale));
  const ch = Math.max(1, Math.round(rawH * outScale));

  finalCanvas.width = cw;
  finalCanvas.height = ch;
  finalCtx.setTransform(1, 0, 0, 1, 0, 0);
  finalCtx.clearRect(0, 0, cw, ch);

  drawTemplateBackground(finalCtx, cw, ch);

  const tx = (-bbox.minX + pad) * outScale;
  const ty = (-bbox.minY + pad) * outScale;

  if (frameEnabled) {
    drawAdaptiveBacking(finalCtx, cw, ch, outScale, tx, ty, pad);
  }

  finalCtx.save();
  finalCtx.setTransform(outScale, 0, 0, outScale, tx, ty);
  photos.forEach(p => drawPhotoItem(finalCtx, p));
  finalCtx.restore();

  if (currentTemplate === 'film' && currentBg === 'default') {
    drawFilmPerforation(finalCtx, cw, ch);
  }

  return finalCanvas;
}

downloadBtn.addEventListener('click', () => {
  if (!photos.length) return;
  renderFinalCenteredCanvas();
  saveCurrentProjectToHistory();
  const dataUrl = finalCanvas.toDataURL('image/jpeg', 0.92);
  showSaveModal(dataUrl);
});

function showSaveModal(dataUrl) {
  const old = document.getElementById('saveModalOverlay');
  if (old) old.remove();

  const overlay = document.createElement('div');
  overlay.id = 'saveModalOverlay';
  overlay.className = 'save-overlay';

  const sheet = document.createElement('div');
  sheet.className = 'save-sheet';

  const title = document.createElement('div');
  title.className = 'save-title';
  title.textContent = 'Фото готово';

  const desc = document.createElement('div');
  desc.className = 'save-desc';
  desc.textContent = 'Итоговое фото отцентрировано. Нажми «Сохранить в галерею» — оно придёт в чат бота.';

  const preview = document.createElement('img');
  preview.className = 'save-preview';
  preview.src = dataUrl;
  preview.alt = 'Предпросмотр';

  const modalStatus = document.createElement('div');
  modalStatus.className = 'save-status';
  modalStatus.id = 'modalStatus';

  const saveGalleryBtn = document.createElement('button');
  saveGalleryBtn.className = 'save-btn-primary';
  saveGalleryBtn.id = 'saveGalleryBtn';
  saveGalleryBtn.type = 'button';
  saveGalleryBtn.textContent = 'Сохранить в галерею';

  const closeModalBtn = document.createElement('button');
  closeModalBtn.className = 'save-btn-secondary';
  closeModalBtn.id = 'closeModalBtn';
  closeModalBtn.type = 'button';
  closeModalBtn.textContent = 'Закрыть';

  sheet.append(title, desc, preview, modalStatus, saveGalleryBtn, closeModalBtn);
  overlay.appendChild(sheet);
  document.body.appendChild(overlay);

  saveGalleryBtn.addEventListener('click', async () => {
    if (saveGalleryBtn.disabled) return;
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
          saveGalleryBtn.textContent = "Сохранить в галерею";
        }
      } catch (err) {
        modalStatus.textContent = "Сервер не ответил. Пробую другой способ...";
        saveGalleryBtn.textContent = "Сохранить в галерею";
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

  closeModalBtn.addEventListener('click', () => { overlay.remove(); });
}

// --- Утилиты ---
function detectTransparentHole(img) {
  const origW = img.width || img.naturalWidth || 0;
  const origH = img.height || img.naturalHeight || 0;
  if (!origW || !origH) {
    return { x: 0, y: 0, w: 100, h: 100 };
  }

  // Даунскейл до 512px — чтобы не вешать UI на 4K-PNG
  const MAX_SIDE = 512;
  const sc = Math.min(1, MAX_SIDE / Math.max(origW, origH));
  const w = Math.max(1, Math.round(origW * sc));
  const h = Math.max(1, Math.round(origH * sc));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, w, h);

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
    return {
      x: Math.max(0, Math.round(minX / sc)),
      y: Math.max(0, Math.round(minY / sc)),
      w: Math.max(1, Math.round((maxX - minX + 1) / sc)),
      h: Math.max(1, Math.round((maxY - minY + 1) / sc))
    };
  }
  return {
    x: Math.round(origW * 0.08),
    y: Math.round(origH * 0.08),
    w: Math.round(origW * 0.84),
    h: Math.round(origH * 0.84)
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

// ============================================================
//  ИСТОРИЯ РАБОТ (IndexedDB)
// ============================================================
const HISTORY_DB = 'photoStudioDB_v1';
const HISTORY_STORE_META = 'projects';
const HISTORY_STORE_STATE = 'states';
const MAX_HISTORY = 20;

function openHistoryDB() {
  if (historyDbPromise) return historyDbPromise;
  historyDbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(HISTORY_DB, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HISTORY_STORE_META)) {
        const s = db.createObjectStore(HISTORY_STORE_META, { keyPath: 'id' });
        s.createIndex('updatedAt', 'updatedAt');
      }
      if (!db.objectStoreNames.contains(HISTORY_STORE_STATE)) {
        db.createObjectStore(HISTORY_STORE_STATE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return historyDbPromise;
}

async function historyList() {
  const db = await openHistoryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(HISTORY_STORE_META, 'readonly');
    const req = tx.objectStore(HISTORY_STORE_META).getAll();
    req.onsuccess = () => {
      const arr = req.result || [];
      arr.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      resolve(arr);
    };
    req.onerror = () => reject(req.error);
  });
}

async function historyGetMeta(id) {
  const db = await openHistoryDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(HISTORY_STORE_META, 'readonly')
      .objectStore(HISTORY_STORE_META).get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function historyGetState(id) {
  const db = await openHistoryDB();
  return new Promise((resolve, reject) => {
    const req = db.transaction(HISTORY_STORE_STATE, 'readonly')
      .objectStore(HISTORY_STORE_STATE).get(id);
    req.onsuccess = () => resolve(req.result?.state || null);
    req.onerror = () => reject(req.error);
  });
}

async function historyPut(meta, state) {
  const db = await openHistoryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([HISTORY_STORE_META, HISTORY_STORE_STATE], 'readwrite');
    tx.objectStore(HISTORY_STORE_META).put(meta);
    tx.objectStore(HISTORY_STORE_STATE).put({ id: meta.id, state });
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function historyDelete(id) {
  const db = await openHistoryDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction([HISTORY_STORE_META, HISTORY_STORE_STATE], 'readwrite');
    tx.objectStore(HISTORY_STORE_META).delete(id);
    tx.objectStore(HISTORY_STORE_STATE).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function trimHistory() {
  const list = await historyList();
  if (list.length <= MAX_HISTORY) return;
  for (const m of list.slice(MAX_HISTORY)) await historyDelete(m.id);
}

async function downscaleDataUrl(dataUrl, maxSide, mime, quality) {
  const img = await loadImageFromSrc(dataUrl);
  const w0 = img.width || img.naturalWidth;
  const h0 = img.height || img.naturalHeight;
  const sc = Math.min(1, maxSide / Math.max(w0, h0));
  if (sc >= 0.999) return dataUrl;
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w0 * sc));
  c.height = Math.max(1, Math.round(h0 * sc));
  const x = c.getContext('2d');
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = 'high';
  x.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL(mime, quality);
}

function buildHistoryThumb() {
  if (!canvas.width || !canvas.height) return '';
  const max = 240;
  const sc = Math.min(1, max / Math.max(canvas.width, canvas.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(canvas.width * sc));
  c.height = Math.max(1, Math.round(canvas.height * sc));
  c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
  try { return c.toDataURL('image/jpeg', 0.8); } catch (e) { return ''; }
}

async function saveCurrentProjectToHistory() {
  if (!photos.length) return;
  if (suppressAutosave) return;
  if (autosaveInFlight) { saveAgain = true; return; }
  autosaveInFlight = true;
  saveAgain = false;
  try {
    if (!currentProjectId) {
      currentProjectId = 'p_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
    }
    const now = Date.now();
    const prevMeta = await historyGetMeta(currentProjectId).catch(() => null);

    const serializedPhotos = [];
    for (const p of photos) {
      let url = p._histDataUrl;
      if (!url || p._histSourceUrl !== p.dataUrl) {
        url = await downscaleDataUrl(p.dataUrl, 1600, 'image/jpeg', 0.84)
          .catch(() => p.dataUrl);
        p._histDataUrl = url;
        p._histSourceUrl = p.dataUrl;
      }
      serializedPhotos.push({
        dataUrl: url,
        x: p.x, y: p.y, w: p.w, h: p.h,
        baseW: p.baseW || p.w,
        aspect: p.aspect,
        scale: p.scale ?? 1,
        opacity: p.opacity ?? 1,
        rotation: p.rotation ?? 0,
        flipX: !!p.flipX,
        effects: cloneEffects(p.effects)
      });
    }

    const state = {
      photos: serializedPhotos,
      selectedIndex,
      currentTemplate,
      currentBg,
      frameEnabled,
      mode: currentModeValue,
      customFrameDataUrl: customFrameDataUrl || null,
      customFrameHole: customFrameHole ? { ...customFrameHole } : null,
      customBgDataUrl: customBgDataUrl || null
    };

    const meta = {
      id: currentProjectId,
      name: prevMeta?.name || `Работа ${new Date(now).toLocaleDateString('ru-RU')} ${new Date(now).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}`,
      createdAt: prevMeta?.createdAt || now,
      updatedAt: now,
      thumbnail: buildHistoryThumb() || prevMeta?.thumbnail || '',
      photoCount: photos.length
    };

    await historyPut(meta, state);
    await trimHistory();
  } catch (e) {
    console.warn('History save failed:', e);
  } finally {
    autosaveInFlight = false;
    if (saveAgain) { saveAgain = false; saveCurrentProjectToHistory(); }
  }
}

function scheduleHistoryAutosave() {
  if (!photos.length || suppressAutosave) return;
  clearTimeout(historyAutosaveTimer);
  historyAutosaveTimer = setTimeout(() => { saveCurrentProjectToHistory(); }, 900);
}

function formatHistoryDate(ts) {
  const d = new Date(ts);
  const today = new Date();
  const time = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  return d.toDateString() === today.toDateString()
    ? time
    : d.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' }) + ' ' + time;
}

async function renderHistoryList() {
  const section = document.getElementById('historySection');
  const container = document.getElementById('historyList');
  if (!section || !container) return;

  let list = [];
  try { list = await historyList(); } catch (e) { list = []; }

  if (!list.length) {
    section.classList.add('hidden');
    container.innerHTML = '';
    return;
  }
  section.classList.remove('hidden');
  container.innerHTML = '';

  list.forEach(proj => {
    const card = document.createElement('div');
    card.className = 'history-card';

    const img = document.createElement('img');
    img.className = 'history-thumb';
    img.src = proj.thumbnail || '';
    img.alt = '';

    const info = document.createElement('div');
    info.className = 'history-info';
    const name = document.createElement('div');
    name.className = 'history-name';
    name.textContent = proj.name;
    const meta = document.createElement('div');
    meta.className = 'history-meta';
    meta.textContent = `${proj.photoCount} фото · ${formatHistoryDate(proj.updatedAt)}`;
    info.append(name, meta);

    const actions = document.createElement('div');
    actions.className = 'history-actions';

    const openBtn = document.createElement('button');
    openBtn.className = 'history-btn open';
    openBtn.type = 'button';
    openBtn.textContent = 'Продолжить';
    openBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      loadProjectFromHistory(proj.id);
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'history-btn del';
    delBtn.type = 'button';
    delBtn.textContent = '✕';
    delBtn.title = 'Удалить';
    delBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await historyDelete(proj.id);
      if (currentProjectId === proj.id) currentProjectId = null;
      renderHistoryList();
    });

    actions.append(openBtn, delBtn);
    card.append(img, info, actions);
    card.addEventListener('click', () => loadProjectFromHistory(proj.id));
    container.appendChild(card);
  });
}

async function loadProjectFromHistory(id) {
  const state = await historyGetState(id);
  if (!state || !state.photos?.length) return;
  showLoading('Загружаю работу...');
  try {
    currentProjectId = id;
    suppressAutosave = true;

    const loadedPhotos = [];
    for (const sp of state.photos) {
      const img = await loadImageFromSrc(sp.dataUrl);
      const p = {
        dataUrl: sp.dataUrl,
        img,
        renderImg: img,
        aspect: sp.aspect || img.width / img.height,
        scale: sp.scale ?? 1,
        opacity: sp.opacity ?? 1,
        rotation: sp.rotation ?? 0,
        flipX: !!sp.flipX,
        baseW: sp.baseW || sp.w || 200,
        x: sp.x, y: sp.y, w: sp.w, h: sp.h,
        effects: sp.effects ? { ...createDefaultEffects(), ...sp.effects } : createDefaultEffects(),
        _histDataUrl: sp.dataUrl,
        _histSourceUrl: sp.dataUrl
      };
      if (hasActiveEffects(p.effects)) rebuildPhotoRender(p);
      loadedPhotos.push(p);
    }

    photos = loadedPhotos;
    selectedIndex = Math.min(state.selectedIndex || 0, photos.length - 1);
    currentTemplate = state.currentTemplate || 'polaroid';
    currentBg = state.currentBg || 'default';
    frameEnabled = !!state.frameEnabled;
    currentModeValue = state.mode || 'frame';

    customFrameDataUrl = state.customFrameDataUrl || null;
    customBgDataUrl = state.customBgDataUrl || null;
    customFrameImg = customFrameDataUrl ? await loadImageFromSrc(customFrameDataUrl) : null;
    customFrameHole = state.customFrameHole ||
      (customFrameImg ? detectTransparentHole(customFrameImg) : null);
    customBgImg = customBgDataUrl ? await loadImageFromSrc(customBgDataUrl) : null;

    swapMode = false;
    swapFirstIndex = null;
    dragState = null;
    gestureState = null;
    activeSnap = null;
    undoStack = [];
    redoStack = [];
    updateUndoButtonUI();
    updateSwapButtonUI();

    const modeRadio = document.querySelector(`input[name="mode"][value="${currentModeValue}"]`);
    if (modeRadio) modeRadio.checked = true;
    updateSegmentUI();

    document.querySelectorAll('.tpl-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.tpl === currentTemplate));
    customFrameBox.classList.toggle('hidden', currentTemplate !== 'custom');
    frameStatus.textContent = customFrameImg ? 'Загружена своя PNG-рамка' : 'PNG не выбран';

    document.querySelectorAll('.bg-btn').forEach(b =>
      b.classList.toggle('active', b.dataset.bg === currentBg));
    bgStatus.textContent = customBgImg
      ? 'Выбран свой фон'
      : (currentBg === 'default' ? 'Фон берётся из выбранного шаблона' : 'Выбран готовый фон');

    updateFrameToggleUI();
    updateScreenMode();
    updateThumbsUI();
    updatePhotoEditorUI();
    renderAll();
    statusMsg.textContent = 'Работа загружена';
  } catch (e) {
    console.warn('History load failed:', e);
    statusMsg.textContent = 'Не удалось загрузить работу';
  } finally {
    hideLoading();
    setTimeout(() => { suppressAutosave = false; }, 200);
  }
}

function askConfirm(text) {
  return new Promise(resolve => {
    if (typeof tg.showConfirm === 'function') {
      try { tg.showConfirm(text, (ok) => resolve(!!ok)); return; } catch (e) {}
    }
    resolve(window.confirm(text));
  });
}

const clearHistoryBtn = document.getElementById('clearHistoryBtn');
if (clearHistoryBtn) {
  clearHistoryBtn.addEventListener('click', async () => {
    const ok = await askConfirm('Удалить всю историю работ?');
    if (!ok) return;
    const list = await historyList();
    for (const m of list) await historyDelete(m.id);
    currentProjectId = null;
    renderHistoryList();
  });
}

window.addEventListener('pagehide', () => {
  if (photos.length) saveCurrentProjectToHistory();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && photos.length) {
    saveCurrentProjectToHistory();
  }
});

// --- Инициализация ---
currentModeValue = getCurrentModeValue();
updateSegmentUI();
updateScreenMode();
renderHistoryList();
