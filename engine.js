'use strict';
// Движок «Черепахи»: воксельные модели → спрайт-стакинг, экран с целым увеличением, шрифт, звук, ночь.
// Перенесён из «От костра до ракеты» без игровой логики.
const Q = new URLSearchParams('');

function hash(a, b, s) { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(s | 0, 2246822519); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function vnoise(x, y, s) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

// ---------- палитра: одна на всю игру ----------
const PAL = {
  shell: '#6f8a3c', shell2: '#4c6330', shell3: '#809b48', rim: '#cdb86c', skinT: '#8fae6c', skinT2: '#74935a', eye: '#1e2420', beak: '#c9b46a',
  turf: '#79a04c', turf2: '#6c9244', earth: '#7f6a4c', earth2: '#6e5b40', path: '#c2a879', crop: '#a9c255', crop2: '#d8c060',
  wallW: '#e8dec6', wallW2: '#d2c6aa', wallP: '#e6b8a0', wallP2: '#cf9f88', roofR: '#c0533e', roofR2: '#a4442f', roofB: '#4f7ea6', roofB2: '#41698c', roofY: '#d9a441', roofY2: '#bb8a33',
  thatch: '#c8a85c', thatch2: '#ac8c48', log: '#9a6a42', logD: '#7d5434', log2: '#7d5434', stone2: '#7f7b73',
  win: '#f2d27a', door: '#5a3e28', trunk: '#6b4a32', pine: '#3f6b45', pine2: '#335a3b', leaf: '#8fae4a', leaf2: '#a7bf55', apple: '#d8493e',
  stone: '#a19d94', stoneD: '#7f7b73', white: '#efeee8', red: '#c23b3b', sail: '#ece6d6', plank: '#8a6440', plank2: '#6f5034', clothR: '#c0533e', clothW: '#ece6d6',
  skin: '#e2b48c', legs: '#3a3b40', shirtR: '#b8433a', shirtB: '#3d6a98', shirtY: '#d8b440', shirtG: '#4f7f5a', shirtW: '#e6e2d8',
  metal: '#6d7880', metal2: '#56616a', net: '#d8d2bc', fish: '#c9d2d6', iron: '#4a4b50', barrel: '#a8743e',
  ice: '#dcecf4', ice2: '#a9cde2', dolph: '#8fa9bc', dolph2: '#6c879c', fishO: '#e8a24a', babyT: '#9bbf74',
};
const hex2rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const shade = (c, f) => c.map(v => Math.max(0, Math.min(255, Math.round(v * f))));
const MAT = {}; for (const k in PAL) { const c = hex2rgb(PAL[k]); MAT[k] = [shade(c, 0.72), c, shade(c, 1.14)]; }
// цвета интерфейса
const UI = { ink: '#efe8d6', dim: '#a9a59c', gold: '#f2d27a', green: '#a7bf55', dark: '#2e2b28', bad: '#d0694f', btn: '#d8b440', btnD: '#8f7a3a' };

// ---------- модели ----------
function buildModel(sx, sy, sz, f) {
  const vox = [];
  for (let z = 0; z < sz; z++) { const a = new Array(sx * sy); for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) a[y * sx + x] = f(x, y, z) || null; vox.push(a); }
  const layers = [];
  for (let z = 0; z < sz; z++) {
    const v = vox[z]; let any = false;
    const c = mk(sx, sy), gg = c.getContext('2d'), id = gg.createImageData(sx, sy), d = id.data;
    for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
      const m = v[y * sx + x]; if (!m) continue; any = true;
      const covered = z + 1 < sz && vox[z + 1][y * sx + x];
      let col; if (covered) col = MAT[m][0]; else { const edge = x === 0 || !v[y * sx + x - 1] || y === 0 || !v[(y - 1) * sx + x]; col = edge ? MAT[m][2] : MAT[m][1]; }
      const i = (y * sx + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    }
    if (any) { gg.putImageData(id, 0, 0); layers.push(c); } else layers.push(null);
  }
  // свет ночью: видимые сверху окна и огни
  const gh = sy + sz - 1, lit = new Uint8Array(sx * gh); let anyLit = false;
  for (let z = 0; z < sz; z++) for (let y = 0; y < sy; y++) for (let x = 0; x < sx; x++) {
    const m = vox[z][y * sx + x]; if (!m) continue; const j = (y + sz - 1 - z) * sx + x; lit[j] = m === 'win' ? 1 : 0; if (m === 'win') anyLit = true;
  }
  const m = { sx, sy, sz, layers };
  m.img = mk(sx, gh); const gi = m.img.getContext('2d'); for (let z = 0; z < sz; z++) if (layers[z]) gi.drawImage(layers[z], 0, sz - 1 - z);
  m.sh = mk(sx + Math.ceil(sz * 0.6) + 1, sy + Math.ceil(sz * 0.32) + 1);
  const s = m.sh.getContext('2d'); for (let z = 0; z < sz; z++) if (layers[z]) s.drawImage(layers[z], Math.round(z * 0.6), Math.round(z * 0.32));
  s.globalCompositeOperation = 'source-in'; s.fillStyle = '#10202a'; s.fillRect(0, 0, m.sh.width, m.sh.height);
  if (anyLit) { const c = mk(sx, gh), gg = c.getContext('2d'); gg.fillStyle = '#ffd47a'; for (let j = 0; j < lit.length; j++) if (lit[j]) gg.fillRect(j % sx, Math.floor(j / sx), 1, 1); m.glow = c; }
  return m;
}
const CACHE = {};
const M = (key, fn) => CACHE[key] || (CACHE[key] = fn());

// ---------- экран: один холст в логических точках, увеличение целое в физических пикселях ----------
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
const buf = mk(1, 1); let g = buf.getContext('2d');
let SC = 3, UW = 426, UH = 240, PORT = false;
const onResize = [];
function resize() {
  const w = innerWidth, h = innerHeight, dpr = Math.min(3, window.devicePixelRatio || 1);
  PORT = Q.has('portrait') || h > w * 1.15;
  const fit = s => (Q.get('s') ? +Q.get('s') : Math.max(1, Math.floor(s * dpr)) / dpr);
  SC = PORT ? fit(w / 216) : fit(Math.min(w / 380, h / 200)); // точка крупнее, пока на экран влезает 380×200: окно 800×600 заполняется целиком
  UW = Math.min(PORT ? 300 : 560, Math.floor(w / SC)); UH = Math.min(PORT ? 720 : 320, Math.floor(h / SC));
  buf.width = UW; buf.height = UH; g = buf.getContext('2d'); g.imageSmoothingEnabled = false;
  cv.width = Math.round(UW * SC * dpr); cv.height = Math.round(UH * SC * dpr);
  cv.style.width = Math.round(UW * SC) + 'px'; cv.style.height = Math.round(UH * SC) + 'px';
  for (const f of onResize) f();
}
addEventListener('resize', resize);
const uiPt = (cx, cy) => { const r = cv.getBoundingClientRect(); return { x: (cx - r.left) / r.width * UW, y: (cy - r.top) / r.height * UH }; };
function present() { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, 0, 0, cv.width, cv.height); }

const spr = (m, x, y) => g.drawImage(m.img, Math.round(x - m.sx / 2), Math.round(y - m.sy / 2 - (m.sz - 1)));
const shd = (m, x, y, a = 0.3) => { g.globalAlpha = a; g.drawImage(m.sh, Math.round(x - m.sx / 2), Math.round(y - m.sy / 2)); g.globalAlpha = 1; };
const glowSpr = (m, x, y) => { if (m.glow) g.drawImage(m.glow, Math.round(x - m.sx / 2), Math.round(y - m.sy / 2 - (m.sz - 1))); };
// свет ступеньками, без гладкого градиента
function halo(x, y, r, a, col = '255,200,110') {
  for (const [k, mm] of [[1, 0.5], [0.62, 0.8], [0.3, 1]]) {
    const rr = Math.max(1, Math.round(r * k)), ry = Math.max(1, Math.round(rr * 0.75)); g.fillStyle = `rgba(${col},${a * mm})`;
    for (let py = -ry; py <= ry; py++) { const yy = py / ry * rr, hw = Math.round(Math.sqrt(Math.max(0, rr * rr - yy * yy)) * 1.3); g.fillRect(Math.round(x) - hw, Math.round(y) + py, hw * 2 + 1, 1); }
  }
}

// ---------- день и ночь: круг 6 минут, ночь около минуты; ночь это сдвиг цвета, а не темнота ----------
const DAY = 360;
function nightK(t) {
  if (Q.has('day')) return 0; if (Q.has('night')) return +Q.get('night') || 1;
  const u = ((t + DAY * 0.25) % DAY) / DAY;
  if (u < 0.62) return 0; if (u < 0.72) return (u - 0.62) / 0.1; if (u < 0.88) return 1; return 1 - (u - 0.88) / 0.12;
}
function nightTint(n) { // белый → закат → ночная синева (умножение)
  const Dk = [255, 200, 160], Nn = [92, 110, 170], k = Math.min(1, n * 2), k2 = Math.max(0, n * 2 - 1);
  const c = [0, 1, 2].map(i => Math.round(255 + (Dk[i] - 255) * k + (Nn[i] - Dk[i]) * k2)); return `rgb(${c[0]},${c[1]},${c[2]})`;
}

// ---------- шрифт 5×7 ----------
const FONT_SRC = {
  'А': '01110 10001 10001 11111 10001 10001 10001', 'Б': '11111 10000 10000 11110 10001 10001 11110',
  'В': '11110 10001 10001 11110 10001 10001 11110', 'Г': '11111 10000 10000 10000 10000 10000 10000',
  'Д': '00110 01010 01010 01010 01010 11111 10001', 'Е': '11111 10000 10000 11110 10000 10000 11111',
  'Ё': '01010 11111 10000 11110 10000 10000 11111', 'Ж': '10101 10101 10101 01110 10101 10101 10101',
  'З': '01110 10001 00001 00110 00001 10001 01110', 'И': '10001 10001 10011 10101 11001 10001 10001',
  'Й': '01010 10001 10011 10101 11001 10001 10001', 'К': '10001 10010 10100 11000 10100 10010 10001',
  'Л': '00111 01001 01001 01001 01001 01001 11001', 'М': '10001 11011 10101 10101 10001 10001 10001',
  'Н': '10001 10001 10001 11111 10001 10001 10001', 'О': '01110 10001 10001 10001 10001 10001 01110',
  'П': '11111 10001 10001 10001 10001 10001 10001', 'Р': '11110 10001 10001 11110 10000 10000 10000',
  'С': '01110 10001 10000 10000 10000 10001 01110', 'Т': '11111 00100 00100 00100 00100 00100 00100',
  'У': '10001 10001 10001 01111 00001 10001 01110', 'Ф': '00100 01110 10101 10101 10101 01110 00100',
  'Х': '10001 10001 01010 00100 01010 10001 10001', 'Ц': '10010 10010 10010 10010 10010 11111 00001',
  'Ч': '10001 10001 10001 01111 00001 00001 00001', 'Ш': '10101 10101 10101 10101 10101 10101 11111',
  'Щ': '10101 10101 10101 10101 10101 11111 00001', 'Ъ': '11000 01000 01000 01110 01001 01001 01110',
  'Ы': '10001 10001 10001 11101 10011 10011 11101', 'Ь': '10000 10000 10000 11110 10001 10001 11110',
  'Э': '01110 10001 00001 00111 00001 10001 01110', 'Ю': '10010 10101 10101 11101 10101 10101 10010',
  'Я': '01111 10001 10001 01111 00101 01001 10001',
  '0': '01110 10001 10011 10101 11001 10001 01110', '1': '00100 01100 00100 00100 00100 00100 01110',
  '2': '01110 10001 00001 00010 00100 01000 11111', '3': '11111 00010 00100 00010 00001 10001 01110',
  '4': '00010 00110 01010 10010 11111 00010 00010', '5': '11111 10000 11110 00001 00001 10001 01110',
  '6': '00110 01000 10000 11110 10001 10001 01110', '7': '11111 00001 00010 00100 01000 01000 01000',
  '8': '01110 10001 10001 01110 10001 10001 01110', '9': '01110 10001 10001 01111 00001 00010 01100',
  '+': '00000 00100 00100 11111 00100 00100 00000', '-': '00000 00000 00000 11111 00000 00000 00000',
  ':': '00000 01100 01100 00000 01100 01100 00000', '.': '00000 00000 00000 00000 00000 01100 01100',
  ',': '00000 00000 00000 00000 01100 00100 01000', '!': '00100 00100 00100 00100 00100 00000 00100',
  '/': '00001 00010 00010 00100 01000 01000 10000', '%': '11001 11010 00010 00100 01000 01011 10011', '×': '00000 10001 01010 00100 01010 10001 00000',
};
// обрезаем пустые столбцы: у «1», «:» и «.» ширина меньше
const FONT = {};
for (const ch in FONT_SRC) {
  const rows = FONT_SRC[ch].split(' ');
  let l = 5, r = -1;
  for (const row of rows) for (let x = 0; x < 5; x++) if (row[x] === '1') { l = Math.min(l, x); r = Math.max(r, x); }
  const px = []; rows.forEach((row, y) => { for (let x = l; x <= r; x++) if (row[x] === '1') px.push(x - l, y); });
  FONT[ch] = { w: r - l + 1, px };
}
FONT[' '] = { w: 3, px: [] };
const glyph = ch => FONT[ch] || FONT[' '];
const FONT_H = 7;
function textW(s) { let w = 0; for (const ch of String(s).toUpperCase()) w += glyph(ch).w + 1; return Math.max(0, w - 1); }
Object.assign(FONT, (() => { // знаки, которых не было в прошлой игре
  const add = { '?': '01110 10001 00001 00110 00100 00000 00100', '=': '00000 00000 11111 00000 11111 00000 00000', '(': '00010 00100 01000 01000 01000 00100 00010', ')': '01000 00100 00010 00010 00010 00100 01000', '«': '00000 00101 01010 10100 01010 00101 00000', '»': '00000 10100 01010 00101 01010 10100 00000' };
  const out = {};
  for (const ch in add) { const rows = add[ch].split(' '); let l = 5, r = -1; for (const row of rows) for (let x = 0; x < 5; x++) if (row[x] === '1') { l = Math.min(l, x); r = Math.max(r, x); } const px = []; rows.forEach((row, y) => { for (let x = l; x <= r; x++) if (row[x] === '1') px.push(x - l, y); }); out[ch] = { w: r - l + 1, px }; }
  return out;
})());
function textBig(s, x, y, col) { // тот же шрифт ×2
  s = String(s).toUpperCase();
  const draw = (ox, oy, c) => { g.fillStyle = c; let cx = ox; for (const ch of s) { const f = glyph(ch); for (let i = 0; i < f.px.length; i += 2) g.fillRect(cx + f.px[i] * 2, oy + f.px[i + 1] * 2, 2, 2); cx += (f.w + 1) * 2; } };
  draw(x + 1, y + 1, 'rgba(0,0,0,0.6)'); draw(x, y, col);
}
function text(s, x, y, col, sh = true) {
  s = String(s).toUpperCase();
  const draw = (ox, oy, c) => { g.fillStyle = c; let cx = ox; for (const ch of s) { const f = glyph(ch); for (let i = 0; i < f.px.length; i += 2) g.fillRect(cx + f.px[i], oy + f.px[i + 1], 1, 1); cx += f.w + 1; } };
  if (sh) draw(x + 1, y + 1, 'rgba(0,0,0,0.55)'); draw(x, y, col);
}
function panel(x, y, w, h, a = 0.78, col = '22,30,38') { g.fillStyle = `rgba(${col},${a})`; g.fillRect(x + 1, y, w - 2, h); g.fillRect(x, y + 1, w, h - 2); }
function wrap(s, maxW) {
  const out = []; let cur = '';
  for (const w of String(s).split(' ')) { const t = cur ? cur + ' ' + w : w; if (cur && textW(t) > maxW) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur); return out;
}

// ---------- звук: синтез на WebAudio, без файлов ----------
const SND = (() => {
  let ac = null, master = null, on = true, mus = true, muted = false, lastTap = 0, ambG = null, musG = null, mNext = 0, mStep = 0, mSea = -1, phrase = [];
  try { const v = localStorage.getItem('turtle.snd'); on = v !== '0'; mus = v !== '2'; } catch (e) { }
  // фон: у каждого моря свой лад, шаг и громкость прибоя. Ноты: корень в Гц, ступени в полутонах
  const MOOD = [
    // type и d: тембр и длина ноты; v: громкость; hi: вторая нота октавой выше на слабую долю; echo: эхо через столько секунд;
    // bell: звон сверху; drum: глухой удар каждые столько шагов; pad: долгий тихий аккорд в начале фразы; bass: через сколько шагов бас
    { root: 261.6, sc: [0, 2, 4, 7, 9], step: 0.5, amb: 0.05, type: 'sine', d: 1.4, v: 1.2, bass: 8 }, // лагуна: светлая пентатоника, мягкий щипок
    { root: 293.7, sc: [0, 2, 4, 7, 9], step: 0.34, amb: 0.05, type: 'triangle', d: 0.5, v: 1.3, hi: 1, bass: 4 }, // рифы: быстро и коротко, как маримба
    { root: 220, sc: [0, 3, 5, 7, 10], step: 0.78, amb: 0.035, type: 'sine', d: 3, v: 1.1, echo: 0.39, bass: 16, pad: 1 }, // туман: минор, медленно, с эхом
    { root: 659.3, sc: [0, 2, 7, 9, 14], step: 0.6, amb: 0.04, type: 'sine', d: 2, v: 0.9, bell: 1, bass: 16 }, // лёд: высоко, пустые квинты, звон
    { root: 146.8, sc: [0, 3, 5, 7, 10], step: 0.3, amb: 0.11, type: 'triangle', d: 0.6, v: 1.5, drum: 4, bass: 4 }, // шторм: низко, быстро, с ударами, море громче
    { root: 207.7, sc: [0, 2, 3, 7, 8], step: 0.86, amb: 0.035, type: 'sine', d: 3.4, v: 1.1, pad: 1, echo: 0.43, bass: 16 }, // ночь: редкие долгие ноты над аккордом
  ];
  function ambient() { // прибой: закольцованный низкий шум, громкость дышит
    const F = Math.floor(ac.sampleRate * 0.3), n = ac.sampleRate * 4, gen = new Float32Array(n + F), b = ac.createBuffer(1, n, ac.sampleRate), ch = b.getChannelData(0); let l = 0;
    for (let i = 0; i < n + F; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; gen[i] = l * 3.5; }
    for (let i = 0; i < n; i++) ch[i] = i < F ? gen[i] * (i / F) + gen[n + i] * (1 - i / F) : gen[i]; // шов петли не щёлкает
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), lfo = ac.createOscillator(), lg = ac.createGain();
    s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 700; ambG = ac.createGain(); ambG.gain.value = 0;
    lfo.frequency.value = 0.13; lg.gain.value = 0.02; lfo.connect(lg); lg.connect(ambG.gain);
    s.connect(f); f.connect(ambG); ambG.connect(master); s.start(); lfo.start();
    musG = ac.createGain(); musG.gain.value = mus ? 1 : 0; musG.connect(master);
  }
  function pluck(f, t, v, d = 1.4, type = 'sine') { // мягкий щипок: быстрый подъём, долгий спад
    const o = ac.createOscillator(), o2 = ac.createOscillator(), gn = ac.createGain(), g2 = ac.createGain();
    o.type = type; o.frequency.value = f; o2.type = 'triangle'; o2.frequency.value = f * 2.005; g2.gain.value = 0.22;
    gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(v, t + 0.012); gn.gain.exponentialRampToValueAtTime(0.0005, t + d);
    o.connect(gn); o2.connect(g2); g2.connect(gn); gn.connect(musG); o.start(t); o2.start(t); o.stop(t + d + 0.05); o2.stop(t + d + 0.05);
  }
  function makePhrase(sea, p) { // 16 шагов: короткие ходы по ладу, паузы, в конце устойчивая нота
    let s = (sea * 7919 + p * 104729 + 13) >>> 0; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const rest = p % 4 === 3 ? 0.78 : 0.36, out = []; let d = [2, 4, 5][Math.floor(rnd() * 3)];
    for (let i = 0; i < 16; i++) { d = Math.max(0, Math.min(9, d + [-2, -1, -1, 1, 1, 2][Math.floor(rnd() * 6)])); out.push(i && rnd() < rest ? null : d); }
    out[0] = out[0] == null ? 2 : out[0]; out[14] = rnd() < 0.5 ? 5 : 2; out[15] = null; return out;
  }
  const vol = () => (on && !muted ? 0.5 : 0);
  // музыка на Walzer (09.12.2026): music.js с темами морей грузится после первого звука; если не вышло, играет прежний синтез ниже
  let wz = null, wzSongs = null, wzState = 0, wzSea = -1, wzI = 0.3, wzSet = -1, wzPaused = false;
  function wzStart(sea) {
    wzState = 1;
    import('./music.js?v=2612092205').then(async M => {
      const p = new M.Player({ context: ac, output: musG, base: new URL('vendor/walzer/public/', location.href).href, cache: false, intensity: wzI });
      await p.load(M.SONGS[sea]); await p.play(); wz = p; wzSongs = M.SONGS; wzSea = sea; wzSet = wzI; wzState = 2;
    }).catch(err => { wzState = -1; try { console.warn('walzer', err); } catch (x) { } });
  }
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = vol(); master.connect(ac.destination); ambient(); } catch (e) { ac = null; }
  }
  function tone(f, d, type = 'square', v = 0.12, slide = 0, at = 0) {
    if (!ac || !vol()) return;
    const t = ac.currentTime + at, o = ac.createOscillator(), gn = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.linearRampToValueAtTime(Math.max(30, f + slide), t + d);
    gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(gn); gn.connect(master); o.start(t); o.stop(t + d + 0.02);
  }
  function noise(d, v, freq, at = 0) {
    if (!ac || !vol()) return;
    const t = ac.currentTime + at, n = Math.floor(ac.sampleRate * d), b = ac.createBuffer(1, n, ac.sampleRate), ch = b.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), gn = ac.createGain();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2; gn.gain.value = v;
    s.buffer = b; s.connect(f); f.connect(gn); gn.connect(master); s.start(t);
  }
  return {
    init, get on() { return on; },
    get label() { return on ? (mus ? 'ЗВУК' : 'БЕЗ МУЗЫКИ') : 'ТИХО'; },
    toggle() { if (on && mus) mus = false; else if (on) { on = false; mus = true; } else on = true; try { localStorage.setItem('turtle.snd', on ? (mus ? '1' : '2') : '0'); } catch (e) { } init(); if (master) master.gain.value = vol(); if (musG) musG.gain.value = mus ? 1 : 0; }, // звук, звук без музыки, тихо
    music(sea) { // зовётся каждый кадр: ставит ноты чуть вперёд по часам звука
      if (!ac || ac.state !== 'running' || !musG) return; const md = MOOD[sea] || MOOD[0], now = ac.currentTime;
      ambG.gain.setTargetAtTime(md.amb, now, 1.5);
      if (!mus || !vol()) { mNext = 0; if (wz && !wzPaused) { wzPaused = true; wz.pause().catch(() => { }); } return; }
      if (wzState === 0) wzStart(sea);
      if (wzState === 1) return; // пока грузится, тихо
      if (wzState === 2) {
        if (wzPaused) { wzPaused = false; wz.resume().catch(() => { }); }
        if (sea !== wzSea) { wzSea = sea; wz.update(wzSongs[sea] || wzSongs[0]).catch(() => { }); }
        if (Math.abs(wzI - wzSet) > 0.03) { wzSet = wzI; wz.setIntensity(wzI); }
        return;
      }
      if (mSea !== sea) { mSea = sea; mStep = 0; mNext = now + 1.2; }
      if (!mNext || mNext < now - 0.5) mNext = now + 0.4;
      while (mNext < now + 0.25) {
        const s = mStep % 16, p = Math.floor(mStep / 32); if (s === 0) phrase = makePhrase(sea, p);
        const d = phrase[s], v = md.v || 1;
        if (d != null) { const f = md.root * 2 ** ((md.sc[d % 5] + 12 * Math.floor(d / 5)) / 12), nv = (s % 4 ? 0.035 : 0.05) * v;
          pluck(f, mNext, nv, md.d, md.type); if (md.hi && s % 2) pluck(f * 2, mNext + md.step * 0.5, nv * 0.45, md.d * 0.7, md.type);
          if (md.echo) { pluck(f, mNext + md.echo, nv * 0.4, md.d, md.type); pluck(f, mNext + md.echo * 2, nv * 0.18, md.d, md.type); }
          if (md.bell) pluck(f * 2.76, mNext, nv * 0.3, 0.5, 'sine'); }
        const bs = md.root > 400 ? md.root / 4 : md.root / 2;
        if (s % (md.bass || 8) === 0) pluck(bs * (s % 16 === 8 && p % 2 ? 1.4983 : 1), mNext, 0.06 * v, md.bass === 4 ? 0.9 : 2.4);
        if (md.pad && s === 0) for (const k of [0, 2, 3]) pluck(bs * 2 * 2 ** (md.sc[k] / 12), mNext, 0.022 * v, md.step * 15, 'sine');
        if (md.drum && s % md.drum === 0) noise(0.16, s % 16 === 0 ? 0.3 : 0.16, 110, Math.max(0, mNext - now));
        mNext += md.step * (s % 2 ? 0.94 : 1.06); mStep++;
      }
    },
    get wzInfo() { let rms = 0; try { const an = wz && wz.analyser(); if (an) { const b = new Float32Array(an.fftSize); an.getFloatTimeDomainData(b); rms = Math.sqrt(b.reduce((s, v) => s + v * v, 0) / b.length); } } catch (x) { } return { state: wzState, sea: wzSea, i: wzSet, paused: wzPaused, rms }; }, // для проверки: грузится ли и звучит ли Walzer
    intensity(x) { wzI = Math.max(0, Math.min(1, x)); }, // 0…1: насколько плотно играет музыка (беда моря, разгон)
    mute(m) { muted = m; if (master) master.gain.value = vol(); }, // реклама и свёрнутое окно: тишина (требование VK)
    tap(k = 0) { const t = performance.now(); if (t - lastTap < 45) return; lastTap = t; tone(520 + (k % 5) * 40, 0.05, 'triangle', 0.09, 60); noise(0.03, 0.12, 1800); },
    gold() { [988, 1319, 1760].forEach((f, i) => tone(f, 0.12, 'square', 0.05, 0, i * 0.05)); },
    coin() { tone(784, 0.07, 'square', 0.05); tone(1175, 0.12, 'square', 0.05, 0, 0.07); },
    build() { [523, 659, 784].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, 0, i * 0.08)); noise(0.04, 0.2, 700); },
    disc() { [659, 784, 988, 1319].forEach((f, i) => tone(f, 0.18, 'triangle', 0.09, 0, i * 0.07)); },
    grow() { [262, 330, 392, 523, 659, 784].forEach((f, i) => tone(f, i === 5 ? 0.8 : 0.2, 'triangle', 0.12, 0, i * 0.13)); noise(0.5, 0.1, 500); },
    no() { tone(170, 0.09, 'square', 0.06, -40); },
    splash() { noise(0.22, 0.16, 1400); tone(900, 0.1, 'sine', 0.05, 500); },
    ui() { tone(700, 0.03, 'square', 0.03); },
  };
})();
