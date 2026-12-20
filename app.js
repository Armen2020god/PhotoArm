const tg = window.Telegram.WebApp;
tg.ready();
tg.expand();

const fileInput = document.getElementById('fileInput');
const preview = document.getElementById('preview');
const controls = document.getElementById('controls');
const generateBtn = document.getElementById('generateBtn');
const resultCanvas = document.getElementById('resultCanvas');
const sendBtn = document.getElementById('sendBtn');
let selectedFiles = [];

fileInput.addEventListener('change', (e) => {
  selectedFiles = Array.from(e.target.files).slice(0, 5);
  preview.innerHTML = '';
  selectedFiles.forEach(file => {
    const img = document.createElement('img');
    img.src = URL.createObjectURL(file);
    preview.appendChild(img);
  });
  controls.style.display = 'block';
});

generateBtn.addEventListener('click', async () => {
  const mode = document.querySelector('input[name="mode"]:checked').value;
  const images = await Promise.all(selectedFiles.map(loadImage));

  const canvas = resultCanvas;
  const ctx = canvas.getContext('2d');

  if (mode === 'frame') {
    // Режим "одна рамка": берём первое фото и накладываем полупрозрачную рамку
    const img = images[0];
    canvas.width = img.width;
    canvas.height = img.height;
    ctx.drawImage(img, 0, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = img.width * 0.05;
    ctx.strokeRect(0, 0, canvas.width, canvas.height);
  } else {
    // Режим "коллаж": сетка 2x2 или 1xN в зависимости от количества
    const cols = images.length <= 2 ? images.length : 2;
    const rows = Math.ceil(images.length / cols);
    const cellW = 500 / cols;
    const cellH = 500 / rows;
    canvas.width = 500;
    canvas.height = 500;
    images.forEach((img, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      ctx.drawImage(img, col * cellW, row * cellH, cellW, cellH);
    });
  }

  canvas.style.display = 'block';
  sendBtn.style.display = 'block';
});

sendBtn.addEventListener('click', () => {
  // Отправляем Base64 готового изображения боту
  const dataUrl = resultCanvas.toDataURL('image/jpeg', 0.9);
  tg.sendData(JSON.stringify({ image: dataUrl }));
  tg.close();
});

function loadImage(file) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = URL.createObjectURL(file);
  });
}
