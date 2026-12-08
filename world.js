'use strict';
// Мир «Черепахи»: сама черепаха, постройки на панцире и на воде, море, живность. Игровой логики тут нет.
const WORLD = (() => {
  // ---------- черепаха ----------
  const SHELL = [null, { A: 40, B: 30 }, { A: 52, B: 38 }, { A: 64, B: 47 }, { A: 72, B: 53 }, { A: 80, B: 59 }, { A: 88, B: 65 }, { A: 96, B: 71 }, { A: 104, B: 76 }];
  const GEO = {};
  function geom(size) {
    if (GEO[size]) return GEO[size];
    const { A, B } = SHELL[size], K = Math.round(A * 0.39), TOP = Math.round(K * 0.68), f = 0.5 + 0.5 * A / 64;
    const cx = A + Math.ceil(22 * f), cy = B + 12, hy = cy + B + Math.round(14 * f), k = Math.sqrt(1 - (TOP / K) ** 2);
    return GEO[size] = { size, A, B, K, TOP, f, cx, cy, hy, sx: cx * 2 + 1, sy: hy + Math.ceil(13 * f) + 2, sz: K + 1, pa: Math.floor(A * k) - 2, pb: Math.floor(B * k) - 2 };
  }
  // породы: свои цвета панциря и кожи; на время лепки модели подменяем материалы
  const BREED_PAL = {
    fisher: { shell: '#3f7f8c', shell2: '#2c5a66', shell3: '#4f97a2', skinT: '#7fb0a8', skinT2: '#64958e' },
    swift: { shell: '#b0803c', shell2: '#7a5628', shell3: '#c8964a', skinT: '#c9b07a', skinT2: '#ab9462' },
    big: { shell: '#5a5f44', shell2: '#3e4230', shell3: '#6b7052', skinT: '#7d8c68', skinT2: '#66745a' },
    gold: { shell: '#c9a13a', shell2: '#94702a', shell3: '#e0bb52', rim: '#fff0b4', skinT: '#d8c07a', skinT2: '#b8a060' },
    old: { shell: '#6e6a86', shell2: '#4c4960', shell3: '#84809c', rim: '#b8b0c8', skinT: '#8f97a0', skinT2: '#757d86' },
  };
  const SKIN_PAL = {
    coral: { shell: '#d9705e', shell2: '#a04a48', shell3: '#f09a7c', rim: '#ffd9c0' },
    night: { shell: '#34406e', shell2: '#222a4c', shell3: '#4a5a94', rim: '#9fb4ff' },
    pearl: { shell: '#d9dde6', shell2: '#a3aabb', shell3: '#f4f6fa', rim: '#ffffff' },
    sunset: { shell: '#b8527a', shell2: '#7a3460', shell3: '#f08c5a', rim: '#ffd08a' },
    emerald: { shell: '#1f9e78', shell2: '#14705a', shell3: '#48c79a', rim: '#c8ffe6' },
  };
  const breedCol = b => ({ shell: PAL.shell, shell2: PAL.shell2, shell3: PAL.shell3, skin: PAL.skinT, ...(BREED_PAL[b] ? { ...BREED_PAL[b], skin: BREED_PAL[b].skinT } : {}) });
  const turtleModel = (size, breed, skin) => { const sp = SKIN_PAL[skin], bp = sp ? { ...(BREED_PAL[breed] || {}), ...sp } : BREED_PAL[breed]; return M('turtle' + size + (BREED_PAL[breed] ? breed : '') + (sp ? '_' + skin : ''), () => {
    const keep = {}; if (bp) for (const k in bp) { keep[k] = MAT[k]; const c = hex2rgb(bp[k]); MAT[k] = [shade(c, 0.72), c, shade(c, 1.14)]; }
    try { const m = turtleBuild(size); m.fl = FL.map((q, i) => [0, 1, 2].map(ph => flipper(size, i, ph))); m.skinCol = 'rgb(' + MAT.skinT[1].join(',') + ')'; m.eyes = eyePix(size); return m; } finally { for (const k in keep) MAT[k] = keep[k]; }
  }); };
  // ласты: место на панцире, угол покоя, размах гребка. Три кадра на ласт, тело не пересобирается
  const FL = [[-1, 0.35, -0.5, 0.2], [1, 0.35, 0.5, -0.2], [-0.82, -0.62, 0.6, -0.13], [0.82, -0.62, -0.6, 0.13]];
  function flipper(size, i, ph) {
    const G = geom(size), { A, B, f, cx, cy } = G, [fx, fy, a0, sw] = FL[i], ang = a0 + sw * (ph - 1), Rd = Math.ceil(21 * f), W = Rd * 2 + 1, fz = Math.max(2, Math.round(3 * f)), px = Math.round(cx + fx * A * 0.98), py = Math.round(cy + fy * B), ca = Math.cos(ang), sa = Math.sin(ang);
    const m = buildModel(W, W, fz + 1, (x, y, z) => {
      const wx = x - Rd + px, wy = y - Rd + py; if (((wx - cx) / A) ** 2 + ((wy - cy) / B) ** 2 < 1) return null;
      const ox = x - Rd, oy = y - Rd, u = ox * ca + oy * sa, v = -ox * sa + oy * ca;
      return (u / (20 * f)) ** 2 + (v / (8 * f)) ** 2 < 1 ? (z === fz ? 'skinT2' : 'skinT') : null;
    });
    m.px = px - Rd; m.py = py - Rd; return m;
  }
  function eyePix(size) { // какие точки картинки заняты глазами: по ним рисуется моргание
    const G = geom(size), { f, cx, cy, hy } = G, out = [];
    const at = (x, y, z) => { const hd = ((x - cx) / (12 * f)) ** 2 + ((y - hy) / (13 * f)) ** 2 + ((z - 8 * f) / (7 * f)) ** 2; return hd >= 1 ? 0 : (Math.abs(Math.abs(x - cx) - 5 * f) < 1.2 && y > hy + 2 * f && y < hy + 6 * f && hd > 0.5 && z > 8 * f ? 2 : 1); };
    for (let x = Math.floor(cx - 7 * f); x <= cx + 7 * f; x++) for (let r = Math.floor(hy - 16 * f); r <= hy + 7 * f; r++) for (let z = Math.ceil(15 * f); z >= 0; z--) { const k = at(x, r + z, z); if (k) { if (k === 2) out.push([x - cx, r - cy]); break; } }
    return out;
  }
  const turtleBuild = size => (() => {
    const G = geom(size), { A, B, K, TOP, f, cx, cy, hy } = G, rx = G.pa * 0.3, ry = G.pb * 0.3, fz = Math.max(2, Math.round(3 * f));
    return buildModel(G.sx, G.sy, G.sz, (x, y, z) => {
      const dx = (x - cx) / A, dy = (y - cy) / B, r2 = dx * dx + dy * dy;
      if (r2 < 1) {
        const top = Math.min(TOP, Math.floor(K * Math.sqrt(1 - r2)));
        if (z > top) return null;
        if (top === TOP && z >= TOP - 2) { // земля на панцире
          if (z < TOP) return 'earth';
          const px = x - cx, py = y - cy, ring = (px / rx) ** 2 + (py / ry) ** 2, far = (px / G.pa) ** 2 + (py / G.pb) ** 2;
          if ((ring > 0.8 && ring < 1.3) || (far < 0.36 && (Math.abs(px) <= 1 || Math.abs(py) <= 1))) return 'path';
          return hash(x, y, 3) > 0.7 ? 'turf2' : 'turf';
        }
        if (r2 > 0.86 && z <= Math.round(4 * f)) return 'rim';
        const r = Math.floor(y / 11), xs = x + (r % 2) * 7, ix = ((xs % 14) + 14) % 14, iy = ((y % 11) + 11) % 11;
        if (ix === 0 || iy === 0) return 'shell2';
        return (Math.floor(xs / 14) + r) % 2 ? 'shell' : 'shell3';
      }
      // голова и шея
      const hd = ((x - cx) / (12 * f)) ** 2 + ((y - hy) / (13 * f)) ** 2 + ((z - 8 * f) / (7 * f)) ** 2;
      if (hd < 1) {
        if (Math.abs(Math.abs(x - cx) - 5 * f) < 1.2 && y > hy + 2 * f && y < hy + 6 * f && hd > 0.5 && z > 8 * f) return 'eye';
        if (y > hy + 9 * f && z <= 7 * f) return 'beak';
        return hash(x >> 1, y >> 1, z) > 0.75 ? 'skinT2' : 'skinT';
      }
      if (Math.abs(x - cx) < 9 * f && y >= cy + B - 4 && y < hy && z >= Math.round(3 * f) && z <= 10 * f) return 'skinT2';
      // ласты и хвост
      if (Math.abs(x - cx) < 4 * f && y < cy - B + 2 && y > cy - B - 10 * f && z <= fz) return 'skinT2';
      return null;
    });
  })();

  // ---------- постройки: у каждого вида 4 облика, облик растёт с купленным порогом ×2 ----------
  function house(L, Wd, h, wall, rA, rB, chim) {
    const rh = Math.ceil(Wd / 2) + 1;
    const m = buildModel(L + 2, Wd + 2, h + rh + (chim ? 2 : 0), (x, y, z) => {
      const ix = x - 1, iy = y - 1;
      if (chim && ix === L - 3 && iy === 2 && z >= h && z < h + rh + 2) return z === h + rh + 1 ? 'stoneD' : 'stone';
      if (z < h) {
        if (ix < 0 || iy < 0 || ix >= L || iy >= Wd) return null;
        if (!(ix === 0 || iy === 0 || ix === L - 1 || iy === Wd - 1)) return wall + '2';
        if (iy === Wd - 1 && z <= 3 && ix === (L >> 1)) return 'door';
        const wz = z >= 2 && (z - 2) % 4 < 2;
        if (iy === Wd - 1 && wz && ix % 4 === 1) return 'win';
        if (ix === L - 1 && wz && iy % 4 === 2) return 'win';
        return z === 0 ? wall + '2' : wall;
      }
      const k = z - h, mid = (Wd + 1) / 2;
      return k < rh && Math.abs(y - mid) <= mid - k ? (k % 2 ? rA : rB) : null;
    });
    if (chim) m.smoke = [L - 2 - (L + 2) / 2, 3 - (Wd + 2) / 2, h + rh + 2];
    return m;
  }
  const man = (x, y, z, px, py, shirt, z0) => (x === px && y === py && z > z0 && z <= z0 + 6 ? (z <= z0 + 2 ? 'legs' : z <= z0 + 5 ? shirt : 'skin') : null);
  function raft(v) {
    if (v === 0) return buildModel(9, 7, 9, (x, y, z) => {
      if (z === 0) return (x === 0 || x === 8) && (y === 0 || y === 6) ? null : (y % 2 ? 'log' : 'logD');
      if (x === 7 && y === 2 && z <= 8) return 'plank';
      return man(x, y, z, 3, 3, 'shirtB', 0);
    });
    if (v === 1) return buildModel(12, 7, 9, (x, y, z) => {
      if (z === 0) return y % 2 ? 'log' : 'logD';
      if (x <= 4 && y >= 1 && y <= 5 && z <= 4) return z === 4 ? (y >= 2 && y <= 4 ? 'thatch2' : null) : z === 3 ? 'thatch' : (x === 0 || x === 4 || y === 1 || y === 5 ? 'plank' : 'plank2');
      if (x === 10 && y === 2 && z <= 8) return 'plank';
      return man(x, y, z, 7, 4, 'shirtR', 0);
    });
    if (v === 2) return buildModel(13, 5, 12, (x, y, z) => {
      if (z < 2) { const w = x < 2 || x > 10 ? 1 : 2; return Math.abs(y - 2) <= w ? (z === 1 && Math.abs(y - 2) < w ? 'plank2' : 'plank') : null; }
      if (x === 6 && y === 2) return 'plank';
      if (z >= 4 && y === 2 && x >= 7 && x <= 6 + Math.floor((11 - z) * 0.7)) return 'sail';
      return null;
    });
    return buildModel(18, 7, 15, (x, y, z) => {
      if (z < 3) { const w = x < 2 || x > 15 ? 1 : x < 4 || x > 13 ? 2 : 3; return Math.abs(y - 3) <= w ? (z === 2 && Math.abs(y - 3) < w ? 'plank2' : 'plank') : null; }
      if ((x === 5 || x === 11) && y === 3) return z === 14 && x === 11 ? 'red' : 'plank';
      if (z === 13 && x === 12 && y === 3) return 'red';
      for (const mx of [5, 11]) if (z >= 5 && z <= 12 && y === 3 && x > mx && x <= mx + Math.floor((13 - z) * 0.6)) return 'sail';
      return null;
    });
  }
  function garden(v) {
    const W = v === 3 ? 15 : 13;
    return buildModel(W, 9, v >= 2 ? 7 : 3, (x, y, z) => {
      if (z === 0) return (x + y) % 7 === 0 ? 'earth2' : 'earth';
      if (v >= 2 && y === 4) { // пугало
        if (x === 6) return z <= 4 ? 'plank' : z === 5 ? 'thatch' : null;
        if ((x === 5 || x === 7) && z === 3) return 'shirtR';
      }
      const row = y % 3 !== 0;
      if (z === 1 && row) { if (v === 0) return hash(x, y, 1) > 0.5 ? 'crop' : null; return x % 5 < 3 ? 'crop' : 'crop2'; }
      if (z === 2 && row && v >= 2 && hash(x, y, 2) > 0.45) return v === 3 && hash(x, y, 3) > 0.55 ? 'apple' : 'crop';
      return null;
    });
  }
  function pier(v, dir) {
    const L = [10, 14, 17, 21][v];
    return buildModel(L, 5, v === 3 ? 10 : v === 2 ? 10 : 6, (x, y, z) => {
      const xx = dir > 0 ? x : L - 1 - x;
      if (z < 3) return (xx % 4 === 3 || xx === L - 1) && (y === 0 || y === 4) ? 'plank2' : null;
      if (z === 3) return xx % 3 === 0 ? 'plank2' : 'plank';
      if (v >= 1 && xx >= L - 4 && xx <= L - 3 && y >= 1 && y <= 2 && z <= 5) return 'barrel';
      if (v >= 2 && xx === L - 1 && y === 4) return z <= 8 ? 'plank2' : z === 9 ? 'win' : null;
      if (v === 3 && xx >= 3 && xx <= 9 && y <= 3) { if (z <= 6) return xx === 3 || xx === 9 || y === 0 || y === 3 ? (y === 3 && z === 5 && xx % 3 === 2 ? 'win' : 'wallW') : 'wallW2'; if (z === 7) return 'roofB'; if (z === 8 && y >= 1 && y <= 2) return 'roofB2'; }
      return null;
    });
  }
  function workshop(v) {
    if (v === 0) return buildModel(10, 8, 7, (x, y, z) => {
      if (z < 4) { if (x < 1 || x > 8 || y < 1 || y > 5) return null; if (!(x === 1 || x === 8 || y === 1 || y === 5)) return 'plank2'; return y === 5 && x === 4 && z <= 2 ? 'door' : (z === 0 ? 'plank2' : 'plank'); }
      return y <= 7 - (z - 4) * 3 ? (z % 2 ? 'thatch2' : 'thatch') : null;
    });
    if (v === 1) return house(10, 7, 5, 'log', 'roofR', 'roofR2', true);
    if (v === 2) return house(11, 8, 6, 'stone', 'metal', 'metal2', true);
    return house(13, 9, 7, 'stone', 'roofB', 'roofB2', true);
  }
  const stallV = (xs, y, z, c) => (z < 4 ? ((xs === 0 || xs === 6) && (y === 0 || y === 4) ? 'plank' : (z === 1 && y > 1 ? 'plank2' : (z === 2 && y > 1 && xs > 0 && xs < 6 && xs % 2 ? (xs === 3 ? 'apple' : 'crop2') : null))) : (xs % 2 ? c : 'clothW'));
  function market(v) {
    if (v === 0) return buildModel(7, 5, 6, (x, y, z) => stallV(x, y, z, 'clothR'));
    if (v === 1) return buildModel(15, 5, 6, (x, y, z) => (x === 7 ? null : stallV(x % 8, y, z, x < 8 ? 'clothR' : 'roofB')));
    const W = v === 3 ? 17 : 15, D = v === 3 ? 10 : 9, H = 6;
    return buildModel(W, D, v === 3 ? 12 : 8, (x, y, z) => {
      const corner = (x === 0 || x === W - 1) && (y === 0 || y === D - 1);
      if (v === 3 && corner && y === 0 && z >= H) return z <= 10 ? 'plank' : null;
      if (v === 3 && y === 0 && (x === 1 || x === W - 2) && z >= 9 && z <= 10) return 'red';
      if (z < H) {
        if (corner) return 'plank';
        const in1 = x >= 2 && x <= W - 3 && y >= 2 && y <= D - 3, edge = in1 && (x === 2 || x === W - 3 || y === 2 || y === D - 3);
        if (z === 1 && edge) return 'plank2';
        if (z === 2 && edge && hash(x, y, 5) > 0.35) return ['apple', 'crop2', 'fish', 'crop'][Math.floor(hash(x, y, 6) * 4)];
        return null;
      }
      const c = v === 3 ? 'clothR' : 'roofY';
      if (z === H) return x % 2 ? c : 'clothW';
      if (z === H + 1) return y >= 2 && y <= D - 3 ? (x % 2 ? c : 'clothW') : null;
      return null;
    });
  }
  function tower(h, stripes, gal) {
    return buildModel(11, 11, h, (x, y, z) => {
      const d = Math.hypot(x - 5, y - 5);
      if (z < 2) return d < 4.6 ? 'stone' : null;
      if (gal && z === h - 7) return d < 4.4 ? 'metal' : null;
      if (z < h - 6) return d < 3.3 - z * 0.04 ? (stripes ? (Math.floor(z / 4) % 2 ? 'red' : 'white') : (hash(x, y, z) > 0.8 ? 'stoneD' : 'stone')) : null;
      if (z < h - 3) return d < 2.6 ? (d > 1.6 ? 'win' : 'metal') : null;
      return d < 2.6 - (z - (h - 3)) ? (stripes ? 'red' : 'stoneD') : null;
    });
  }
  function lighthouse(v) {
    if (v === 0) return buildModel(7, 7, 13, (x, y, z) => {
      const post = (x === 1 || x === 5) && (y === 1 || y === 5), in1 = x >= 1 && x <= 5 && y >= 1 && y <= 5;
      if (z < 9) return post ? 'plank' : (z === 4 && in1 && (x === 1 || x === 5 || y === 1 || y === 5) ? 'plank2' : null);
      if (z === 9) return x >= 0 && y >= 0 ? 'plank2' : null;
      if (z === 10) return in1 && !(x === 3 && y === 3) && Math.hypot(x - 3, y - 3) < 1.6 ? 'stone' : (x === 3 && y === 3 ? 'win' : null);
      return z <= 11 && x === 3 && y === 3 ? 'win' : null;
    });
    return v === 1 ? tower(18, false) : v === 2 ? tower(24, true) : tower(30, true, true);
  }
  function orchard(v) {
    const T = [[[3, 4, 1.7, 5], [9, 5, 1.7, 5]], [[3, 4, 2.7, 8], [10, 3, 2.7, 8], [7, 8, 2.7, 8]], [[3, 4, 2.7, 8], [10, 3, 2.7, 8], [7, 8, 2.7, 8]], [[4, 4, 3.3, 10], [12, 3, 3.3, 10], [5, 10, 3.3, 10], [13, 10, 3.3, 10]]][v];
    const S = [[13, 9, 6], [14, 12, 9], [14, 12, 9], [17, 14, 11]][v];
    return buildModel(S[0], S[1], S[2], (x, y, z) => {
      for (const [tx, ty, r, h] of T) {
        const dx = x - tx, dy = y - ty; if (dx === 0 && dy === 0 && z < h - r) return 'trunk';
        const d = Math.hypot(dx, dy, (z - (h - r - 0.5)) * 1.15);
        if (z >= 2 && d <= r) return v >= 2 && hash(x, y, z) > 0.84 ? 'apple' : (dx + dy < -1 ? 'leaf2' : 'leaf');
      }
      return null;
    });
  }
  // двускатная крыша над коробкой: общая часть бани и школы
  const gable = (W, D, H, wall, rA, rB, extra) => buildModel(W, D, H + Math.ceil(D / 2) + 6, (x, y, z) => {
    const e = extra && extra(x, y, z); if (e !== undefined) return e;
    if (z < H) return x === 0 || x === W - 1 || y === 0 || y === D - 1 ? (y === D - 1 && z < 3 && x === Math.floor(W / 2) ? 'plank2' : (z === 2 && y === D - 1 && x > 1 && x < W - 2 && x % 3 === 1 ? 'win' : wall)) : null;
    const k = z - H; return y >= k - 1 && y <= D - k ? (y === k - 1 || y === D - k || (k === Math.ceil(D / 2)) ? rB : rA) : null;
  });
  function bath(v) { // баня: сруб с каменной трубой и бочкой, с порогами растёт и белеет дым
    const W = 9 + v, D = 7, H = 4 + (v > 1 ? 1 : 0), cx = W - 3;
    return gable(W, D, H, v === 3 ? 'wallP' : 'log', v >= 2 ? 'roofR' : 'plank2', v >= 2 ? 'roofR2' : 'plank', (x, y, z) => {
      if (x === cx && y === 2 && z >= H && z <= H + 6) return 'stone';
      if (x === cx && y === 2 && z === H + 7) return 'white';
      if (v >= 1 && x === cx + 1 && y === 2 && z === H + 8) return 'white';
      return undefined;
    });
  }
  function school(v) { // школа: белёный дом с синей крышей и колокольней
    const W = 12 + v, D = 8, H = 5 + (v > 1 ? 1 : 0), tx = 2;
    return gable(W, D, H, 'wallW', 'roofB', 'roofB2', (x, y, z) => {
      const inT = Math.abs(x - tx) <= 1 && Math.abs(y - 3) <= 1;
      if (inT && z >= H && z < H + 6) return z === H + 4 && x === tx ? 'win' : 'wallW';
      if (inT && z === H + 6) return 'roofB2'; if (x === tx && y === 3 && z === H + 7) return v >= 2 ? 'roofY' : 'roofB';
      if (v === 3 && x === tx && y === 3 && z === H + 8) return 'red';
      return undefined;
    });
  }
  function shipyard(v) { // верфь: корпус корабля на стапеле, с порогами появляются мачта и парус
    const W = 15 + v, D = 7, H = 13;
    return buildModel(W, D, H, (x, y, z) => {
      const cx = (W - 1) / 2, t = Math.abs(x - cx) / (W / 2), half = Math.round((1 - t * t) * 2.4);
      if (z === 0) return (x === 2 || x === W - 3 || x === Math.round(cx)) ? 'plank2' : null; // подпорки
      if (z >= 1 && z <= 3) { const hw = Math.max(0, half - (3 - z)); if (Math.abs(y - 3) > hw) return null; return Math.abs(y - 3) === hw || z === 1 ? (z === 3 ? 'plank2' : 'plank') : null; }
      if (v >= 1 && x === Math.round(cx) && y === 3 && z <= (v >= 2 ? 11 : 8)) return 'trunk';
      if (v >= 2 && y === 3 && z >= 6 && z <= 10 && x > cx && x < cx + (11 - z)) return v === 3 ? 'clothR' : 'clothW';
      return null;
    });
  }
  function observatory(v) { // обсерватория: каменный барабан с куполом и щелью
    const R = 4 + (v > 1 ? 1 : 0), Wd = R * 2 + 1, H = 6 + v;
    return buildModel(Wd + 4, Wd, H + R + 4, (x, y, z) => {
      const dx = x - R, dy = y - R, d = Math.hypot(dx, dy), j = dx - 1;
      if ((dy === 1 || dy === 2) && j >= 0 && j <= 4 + (v > 1 ? 1 : 0) && z === H + R - 3 + j) return j === 4 + (v > 1 ? 1 : 0) ? 'win' : 'roofY2'; // латунная труба смотрит вправо вверх
      if (z === 0 && d <= R + 1 && d > R - 1.3 && x < Wd + 1) return 'stoneD';
      if (z < H) return d <= R && d > R - 1.3 ? (z === H - 2 && (dx + dy) % 3 === 0 ? 'win' : (hash(x, y, z) > 0.8 ? 'stoneD' : 'stone')) : null;
      const k = z - H, r = Math.sqrt(Math.max(0, R * R - k * k * 1.1)); if (d > r) return null;
      if (dx === 0 && dy >= 1) return 'iron'; return v === 3 ? 'roofY' : (dx + dy < -1 ? 'metal' : 'white');
    });
  }
  const BM = {
    hut: v => [() => house(8, 6, 3, 'log', 'thatch', 'thatch2'), () => house(10, 7, 5, 'wallW', 'roofR', 'roofR2'), () => house(11, 8, 6, 'wallP', 'roofB', 'roofB2'), () => house(12, 8, 8, 'wallW', 'roofY', 'roofY2')][v](),
    raft, garden, pier: v => pier(v, 1), workshop, market, lighthouse, orchard, bath, school, shipyard, observatory,
    // постройки морей
    pilot: v => { const h = 13 + v * 2; return buildModel(5, 5, h + (v >= 2 ? 2 : 0), (x, y, z) => {
      if (z < h - 4) return Math.hypot(x - 2, y - 2) < 1.5 ? (z % 3 === 2 ? 'plank2' : 'plank') : null;
      if (z === h - 4) return 'plank2';
      const in1 = x >= 1 && x <= 3 && y >= 1 && y <= 3; if (z < h - 1) return in1 ? (y === 3 && x === 2 ? 'win' : (x === 3 && y === 2 ? 'win' : 'wallW')) : null;
      if (z === h - 1) return in1 ? (v >= 2 ? 'roofR' : 'roofB') : null;
      return x === 2 && y === 2 ? (z === h ? 'plank' : 'red') : (z === h + 1 && x === 3 && y === 2 ? 'red' : null);
    }); },
    stove: v => { const r = v >= 2 ? 4 : 3, W = r * 2 + 1, ch = r + 4 + v, m = buildModel(W, W, ch + 1, (x, y, z) => {
      const dx = x - r, dy = y - r; if (dx === 0 && dy === -1 && z <= ch) return z === ch ? 'stoneD' : 'stone';
      if (Math.hypot(dx, dy, z * 0.95) > r + 0.3) return null;
      if (dy >= r - 1 && Math.abs(dx) <= 1 && z >= 1 && z <= 2) return 'win';
      return z === 0 || hash(x, y, z) > 0.75 ? 'stone2' : 'stone';
    }); m.smoke = [0, -1, ch + 1]; return m; },
    breakw: v => { const L = 14 + v * 2; return buildModel(L, 5, v >= 2 ? 8 : 4, (x, y, z) => {
      if (v >= 2 && x === L - 2 && y === 2 && z >= 3) return z <= 6 ? 'iron' : (z === 7 ? 'win' : null);
      const w = z === 0 ? 2 : z === 1 ? 2 : 1, e = x < 1 || x > L - 2 ? 1 : 0; if (z > 2 || Math.abs(y - 2) > w - e) return null;
      return hash(x, y, z) > 0.6 ? 'stoneD' : 'stone';
    }); },
    lamp: v => { const h = 10 + v, lh = v >= 2 ? 3 : 2; return buildModel(5, 5, h + 1, (x, y, z) => {
      const dx = Math.abs(x - 2), dy = Math.abs(y - 2), c = dx === 0 && dy === 0;
      if (z === 0) return dx <= 1 && dy <= 1 ? 'stone' : null;
      if (z < h - lh - 1) return c ? 'iron' : null;
      if (z === h - lh - 1) return dx <= 1 && dy <= 1 ? 'iron' : null;
      if (z < h - 1) return dx <= 1 && dy <= 1 ? (dx === 1 && dy === 1 ? 'iron' : 'win') : null;
      if (z === h - 1) return dx + dy <= (v === 3 ? 1 : 0) ? (v === 3 ? 'roofY' : 'iron') : null;
      return c && v === 3 ? 'roofY2' : null;
    }); },
  };
  // облик города: другие крыши и стены у всех построек сразу
  const HOUSE_PAL = {
    white: { roofR: '#3f78b8', roofR2: '#32629a', roofB: '#2f5f9a', roofB2: '#264e80', roofY: '#5a9ad0', roofY2: '#4883b6', thatch: '#e9e3d2', thatch2: '#d3ccb8', log: '#ece6d6', wallP: '#f6f1e6', wallP2: '#ddd6c6', wallW: '#fbf8f0', wallW2: '#e2dccd' },
    tile: { roofR: '#c8623a', roofR2: '#a94e2c', roofB: '#b5532f', roofB2: '#984425', roofY: '#d97a45', roofY2: '#bb6536', thatch: '#c98a4e', thatch2: '#ad733d', wallP: '#f0d9b0', wallP2: '#d7bf96', wallW: '#f3e3c2', wallW2: '#d9c8a6' },
    sea: { roofR: '#2fa39a', roofR2: '#238078', roofB: '#278f9c', roofB2: '#1d7380', roofY: '#58c2b0', roofY2: '#42a595', thatch: '#9fd6c8', thatch2: '#84bdaf', log: '#e8cf9a', wallP: '#f0dcae', wallP2: '#d6c295', wallW: '#f6ecd0', wallW2: '#dcd2b6' },
    gilt: { roofR: '#e0b03a', roofR2: '#c0922a', roofB: '#d19c2a', roofB2: '#b08020', roofY: '#f4d060', roofY2: '#d8b44a', thatch: '#f0d890', thatch2: '#d4bc74', log: '#f4e8c8', wallP: '#fff6dc', wallP2: '#e6dcc0', wallW: '#fffaf0', wallW2: '#e8e0cc' },
    fest: { roofR: '#d8497e', roofR2: '#b93a68', roofB: '#3fae9a', roofB2: '#32917f', roofY: '#f0b83a', roofY2: '#d19c2a', thatch: '#e9c46a', thatch2: '#cba852', wallP: '#f7d6e0', wallP2: '#dfbcc7', wallW: '#fdf3d8', wallW2: '#e6dabb' },
  };
  let TOWN = ''; const setTown = t => { TOWN = HOUSE_PAL[t] ? t : ''; };
  const withPal = (bp, fn) => { const keep = {}; if (bp) for (const k in bp) if (MAT[k]) { keep[k] = MAT[k]; const c = hex2rgb(bp[k]); MAT[k] = [shade(c, 0.72), c, shade(c, 1.14)]; } try { return fn(); } finally { for (const k in keep) MAT[k] = keep[k]; } };
  const bmodel = (id, v, dir) => M('b_' + id + v + (dir < 0 ? 'L' : '') + (TOWN ? '_' + TOWN : ''), () => withPal(HOUSE_PAL[TOWN], () => (id === 'pier' ? pier(v, dir || 1) : BM[id](v))));
  const visual = (S, id) => Math.min(3, S.tiers[id] || 0);

  // украшения
  const pineT = s => M('pine' + s, () => { const r0 = 4 + s, h = 13 + s * 2, Wd = r0 * 2 + 1; return buildModel(Wd, Wd, h, (x, y, z) => { const dx = x - r0, dy = y - r0, d = Math.hypot(dx, dy); if (z < 3) return d < 1.2 ? 'trunk' : null; const t = (z - 3) / (h - 3), band = ((z - 3) % 4) / 4, r = (1 - t) * r0 * (1.05 - band * 0.35); return d <= r ? ((dx + dy < -1 && d > r - 1.5) ? 'pine' : (z % 4 < 2 ? 'pine2' : 'pine')) : null; }); });
  const roundT = s => M('round' + s, () => { const r = 4 + s, h = 11 + s * 2, Wd = r * 2 + 1; return buildModel(Wd, Wd, h, (x, y, z) => { const dx = x - r, dy = y - r; if (z < 5 && dx === 0 && dy === 0) return 'trunk'; const d = Math.hypot(dx, dy, (z - (h - r - 1)) * 1.2); return z >= 4 && d <= r + 0.2 ? ((dx + dy < -2) ? 'leaf2' : (hash(x, y, z) > 0.5 ? 'leaf' : 'leaf2')) : null; }); });
  const well = () => M('well', () => buildModel(5, 5, 4, (x, y, z) => { const d = Math.hypot(x - 2, y - 2); return z < 2 ? (d < 2.6 && d > 1.2 ? 'stone' : null) : (z === 3 && d < 2.6 ? 'roofR' : ((x === 0 || x === 4) && y === 2 ? 'plank' : null)); }));
  // награда за дни подряд: встаёт на место колодца. 1 фонтан, 2 каменная черепаха, 3 золотая
  const monument = lv => M('mon' + lv, () => (lv === 1 ? buildModel(9, 9, 7, (x, y, z) => {
    const d = Math.hypot(x - 4, y - 4); if (z === 0) return d < 4.4 ? 'stone' : null; if (z === 1) return d < 4.4 ? (d > 3.1 ? 'stone' : 'roofB') : null;
    if (z <= 3) return d < 0.8 ? 'stone' : null; if (z === 4) return d < 1.9 ? 'stoneD' : null; return d < 0.8 ? 'white' : null;
  }) : buildModel(11, 11, 9, (x, y, z) => {
    const dx = x - 5, dy = y - 5, gold = lv === 3; if (z === 0) return Math.hypot(dx, dy) < 5.2 ? (gold ? 'white' : 'stone') : null;
    if (z <= 2) return Math.abs(dx) <= 3 && Math.abs(dy) <= 3 ? (gold ? 'white' : (z === 2 ? 'stoneD' : 'stone')) : null;
    const k = z - 3; if (Math.hypot(dx / 3.3, dy / 2.6, k / 2.7) <= 1) return gold ? (k === 0 ? 'roofY2' : 'roofY') : (k === 0 ? 'shell2' : (dx + dy < -1 ? 'shell3' : 'shell'));
    if (k <= 1 && dx === 0 && (dy === 3 || dy === 4)) return gold ? 'roofY2' : 'skinT'; if (k === 0 && Math.abs(dx) === 4 && Math.abs(dy) === 2) return gold ? 'roofY2' : 'skinT'; return null;
  })));
  const rock = () => M('rock', () => buildModel(11, 9, 7, (x, y, z) => (Math.hypot((x - 5) / 5.5, (y - 4) / 4.5, z / 6.5) <= 1 ? (z > 2 && hash(x, y, z) > 0.45 ? 'stone' : 'stoneD') : null)));
  const islet = () => M('islet', () => buildModel(17, 13, 14, (x, y, z) => {
    const d = ((x - 8) / 8.5) ** 2 + ((y - 6) / 6.5) ** 2; if (z < 3) return d + z * 0.22 <= 1 ? (z === 2 && d < 0.35 ? 'turf' : 'path') : null;
    if (z < 11) return x === 8 + Math.floor((z - 3) / 4) && y === 6 ? 'trunk' : null;
    const dx = x - 10, dy = y - 6; if (z === 11) return (Math.abs(dx) <= 4 && dy === 0) || (Math.abs(dy) <= 3 && dx === 0) || (Math.abs(dx) === Math.abs(dy) && Math.abs(dx) <= 2) ? 'leaf' : null;
    return z === 12 && Math.abs(dx) <= 1 && Math.abs(dy) <= 1 ? 'leaf2' : null;
  }));
  const chest = () => M('chest', () => buildModel(7, 5, 5, (x, y, z) => {
    if (z < 3) return x === 3 && y === 4 && z === 2 ? 'win' : (x === 0 || x === 6 || x === 3 ? 'roofY2' : (z === 0 ? 'plank2' : 'plank'));
    if (z === 3) return x % 3 === 0 ? 'roofY' : 'plank2';
    return y >= 1 && y <= 3 ? (x % 3 === 0 ? 'roofY' : 'plank') : null;
  }));
  const SHIRTS = ['shirtR', 'shirtB', 'shirtY', 'shirtG', 'shirtW'];
  const person = i => M('man' + i % 5, () => buildModel(3, 3, 7, (x, y, z) => { if (z <= 1) return x !== 1 && y === 1 ? 'legs' : null; if (z <= 4) return (x === 1 || z >= 3 || y === 1) ? SHIRTS[i % 5] : null; return z === 5 && x === 1 && y === 1 ? 'skin' : null; }));

  // ---------- места под постройки: у каждого размера своя расстановка ----------
  // [вид, какой по счёту, x, y] в точках от центра панциря. k-е место вида занято, когда штук не меньше REQ[k].
  const REQ = [1, 5, 15, 30, 50];
  const LAND = {
    1: [['hut', 0, -14, -8], ['hut', 1, 14, -9], ['garden', 0, 15, 8], ['workshop', 0, -15, 8], ['market', 0, 0, 13], ['lighthouse', 0, 0, -15]],
    2: [['hut', 0, -18, -10], ['hut', 1, 19, -11], ['garden', 0, 20, 11], ['workshop', 0, -20, 11], ['market', 0, 0, 18], ['lighthouse', 0, 9, -20], ['hut', 2, -30, 0], ['hut', 3, 30, -1], ['orchard', 0, -9, -19]],
    3: [['hut', 0, -29, -15], ['hut', 1, 30, -12], ['hut', 2, -38, 2], ['hut', 3, 38, 1], ['hut', 4, 20, -24], ['orchard', 0, -13, -24], ['lighthouse', 0, 4, -27], ['workshop', 0, -30, 15], ['workshop', 1, -14, 23], ['market', 0, 2, 24], ['garden', 0, 31, 12], ['garden', 1, 18, 22], ['market', 1, -20, -2], ['orchard', 1, 21, 1], ['pilot', 0, -40, -11]],
  };
  const DECOR = {
    1: [['p', 0, -23, -2], ['r', 0, 23, 1]],
    2: [['p', 0, -27, -14], ['r', 0, 29, 13], ['p', 0, 28, -14], ['r', 0, -29, 13]],
    3: [['r', 1, 41, -12], ['p', 0, 41, 12], ['r', 1, -41, 12], ['p', 0, -24, -26], ['r', 0, 33, -21]],
  };
  // с четвёртого размера места добавляются кольцом вокруг старых: старые дома не двигаются
  const RING = {
    4: ['pilot', 'bath', 'hut', 'pilot', 'garden', 'lighthouse', 'bath', 'pilot', 'market', 'orchard'],
    5: ['stove', 'school', 'stove', 'bath', 'stove', 'garden', 'school', 'stove', 'market', 'workshop'],
    6: ['shipyard', 'pilot', 'stove', 'school', 'orchard', 'shipyard', 'workshop', 'bath', 'hut', 'stove'],
    7: ['lamp', 'observatory', 'lamp', 'garden', 'lamp', 'shipyard', 'lamp', 'observatory', 'lamp', 'school', 'lamp', 'stove'],
    8: ['lamp', 'observatory', 'lamp', 'lighthouse', 'shipyard', 'lamp', 'stove', 'bath', 'lamp', 'school', 'garden', 'lamp'],
  };
  const SLOTS = {};
  function slots(size) {
    if (SLOTS[size]) return SLOTS[size];
    if (size <= 3) return SLOTS[size] = LAND[size];
    const out = slots(size - 1).slice(), G = geom(size), G0 = geom(size - 1), R = rng(size * 977), cnt = {}, list = RING[size];
    for (const s of out) cnt[s[0]] = Math.max(cnt[s[0]] || 0, s[1] + 1);
    for (let tries = 0, li = 0; tries < 1500 && li < list.length * 2; tries++) {
      const a = R() * 6.283, rr = Math.sqrt(R()), x = Math.round(Math.cos(a) * rr * (G.pa - 6)), y = Math.round(Math.sin(a) * rr * (G.pb - 5));
      if ((x / (G0.pa - 4)) ** 2 + (y / (G0.pb - 4)) ** 2 < 1) continue; // только новое кольцо
      if (out.some(s => Math.abs(s[2] - x) < 14 && Math.abs(s[3] - y) < 11)) continue;
      const id = list[li++ % list.length], k = cnt[id] || 0; cnt[id] = k + 1; out.push([id, k, x, y]);
    }
    return SLOTS[size] = out;
  }
  const FIXERS = { pilot: 1, stove: 1, lamp: 1, breakw: 1 };
  const reqOf = (id, k) => (FIXERS[id] ? 1 + k * 2 : k < REQ.length ? REQ[k] : 50 + (k - 4) * 25);
  const waterSlots = G => ({
    breakw: [35, 145, 65, 115, -25, 205].map(d => [Math.round(Math.cos(d * Math.PI / 180) * (G.A + 30)), Math.round(Math.sin(d * Math.PI / 180) * (G.B + 32))]),
    raft: [[-Math.round(G.A * 0.5), -(G.B + 15)], [Math.round(G.A * 0.55), -(G.B + 19)], [-(G.A + 26), Math.round(G.B * 0.95)], [G.A + 28, Math.round(G.B * 0.85)]],
    pier: [[1, -Math.round(G.B * 0.12)], [-1, -Math.round(G.B * 0.12)]],
  });
  const own = (S, id) => S.own[id] || 0;
  // где на экране стоит вид (для искр при покупке): смещение от центра панциря
  function where(S, size, id) {
    const G = geom(size);
    if (id === 'raft' || id === 'pier' || id === 'breakw') { const w = waterSlots(G)[id], n = Math.max(1, w.filter((p, k) => own(S, id) >= reqOf(id, k)).length), p = w[Math.min(w.length, n) - 1]; return id === 'pier' ? [p[0] * (G.A + 6), p[1]] : [p[0], p[1]]; }
    let best = null; for (const s of slots(size)) if (s[0] === id && (own(S, id) >= reqOf(id, s[1]) || !best)) best = s;
    return best ? [best[2], best[3] - G.TOP - 4] : [0, -G.TOP];
  }

  // ---------- море ----------
  const SEA_IDS = ['lagoon', 'reef', 'fog', 'ice', 'storm', 'night'];
  const SEAS = {
    lagoon: { id: 'lagoon', deep: [36, 96, 134], mid: [40, 104, 142], lite: [44, 112, 150], wave: [70, 140, 176], spark: '200,232,240', foam: '214,236,240', shadow: '#0d2a3c', fish: '176,214,228' },
    reef: { id: 'reef', deep: [30, 128, 140], mid: [38, 142, 150], lite: [52, 158, 160], wave: [120, 200, 196], spark: '220,246,240', foam: '224,244,240', shadow: '#0c3a40', fish: '250,214,140' },
    fog: { id: 'fog', deep: [70, 96, 104], mid: [78, 106, 114], lite: [88, 116, 122], wave: [120, 144, 148], spark: '200,214,216', foam: '206,218,220', shadow: '#23343a', fish: '150,170,176' },
    ice: { id: 'ice', deep: [58, 108, 140], mid: [72, 124, 154], lite: [90, 142, 168], wave: [176, 212, 230], spark: '236,246,255', foam: '232,244,252', shadow: '#0e2440', fish: '180,210,235' },
    storm: { id: 'storm', deep: [28, 50, 70], mid: [34, 60, 82], lite: [42, 72, 94], wave: [96, 128, 150], spark: '170,196,210', foam: '190,210,220', shadow: '#0a1822', fish: '120,150,170' },
    night: { id: 'night', deep: [44, 88, 150], mid: [48, 98, 158], lite: [54, 106, 166], wave: [90, 140, 190], spark: '190,220,255', foam: '200,224,244', shadow: '#0a1c3c', fish: '150,230,236' },
  };
  const NT = 128;
  const seaTiles = pal => M('sea_' + pal.id, () => {
    const c = 4, pn = (x, y) => {
      const fx = x / NT * c, fy = y / NT * c, xi = Math.floor(fx), yi = Math.floor(fy), xf = fx - xi, yf = fy - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const h = (a, b) => hash(((a % c) + c) % c, ((b % c) + c) % c, 4), a = h(xi, yi), b = h(xi + 1, yi), cc = h(xi, yi + 1), d = h(xi + 1, yi + 1);
      return a + (b - a) * u + (cc - a) * v + (a - b - cc + d) * u * v;
    };
    const paint = fn => { const cnv = mk(NT, NT), gg = cnv.getContext('2d'), id = gg.createImageData(NT, NT), d = id.data; for (let y = 0; y < NT; y++) for (let x = 0; x < NT; x++) { const col = fn(x, y); if (!col) continue; const i = (y * NT + x) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; } gg.putImageData(id, 0, 0); return cnv; };
    const base = paint((x, y) => { const n = pn(x, y); return n > 0.55 ? pal.lite : n > 0.35 ? pal.mid : pal.deep; });
    const hi = []; for (let p = 0; p < 6; p++) hi.push(paint((x, y) => (Math.sin(y * 6.2832 * 11 / NT + x * 6.2832 * 2 / NT + pn(x, y) * 6 + p * 1.0472) > 0.94 ? pal.wave : null)));
    return { base, hi };
  });
  function sea(t, pal, scroll) {
    const T = seaTiles(pal), off = ((Math.floor(scroll) % NT) + NT) % NT, ph = Math.floor(t * 5) % 6;
    for (let y = -off; y < UH; y += NT) for (let x = 0; x < UW; x += NT) { g.drawImage(T.base, x, y); g.drawImage(T.hi[ph], x, y); }
    for (let i = 0; i < 26; i++) { const n = Math.floor(t * 2 + i * 0.37); g.fillStyle = `rgba(${pal.spark},0.85)`; g.fillRect(Math.floor(hash(i, n, 1) * UW), Math.floor(hash(i, n, 2) * UH), 1, 1); }
  }
  // пена у панциря, след за хвостом, волна от головы, тень под водой
  function wakes(t, pal, TX, TY, G) {
    const { A, B } = G, n = Math.floor(t * 4);
    g.globalAlpha = 0.22; g.fillStyle = pal.shadow;
    for (let y = -B - 6; y <= B + 6; y++) { const hw = Math.round((A + 10) * Math.sqrt(Math.max(0, 1 - (y / (B + 6)) ** 2))); g.fillRect(TX - hw + 10, TY + y + 8, hw * 2, 1); }
    g.globalAlpha = 1; g.fillStyle = `rgb(${pal.foam})`;
    for (let y = -B - 2; y <= B + 3; y++) {
      const e = (A + 2) * Math.sqrt(Math.max(0, 1 - (y / (B + 3)) ** 2));
      for (const s of [-1, 1]) if (hash(y, s, n) < 0.6) { const j = Math.floor(hash(y, s * 3, n) * 3); g.fillRect(Math.round(TX + s * (e + j)), TY + y, 1 + (hash(y, s, n + 7) > 0.6 ? 1 : 0), 1); }
    }
    for (let wy = 0; wy < 70; wy++) for (const s of [-1, 1]) if (hash(wy + n, s, 5) < 0.7 - wy / 110) g.fillRect(Math.round(TX + s * (wy * 0.45 + 6 * G.f)), TY - B - 4 - wy, 1 + (wy % 3 === 0 ? 1 : 0), 1);
    const hy = TY + B + Math.round(22 * G.f), R = 15 * G.f;
    for (let a = 0.15; a < 2.99; a += 0.07) if (hash(Math.round(a * 20), n, 6) < 0.6) g.fillRect(Math.round(TX + Math.cos(a) * R * 1.3), Math.round(hy + Math.sin(a) * R), 1, 1);
  }

  // ---------- живность: всё считается от времени, без состояния ----------
  function lane(n, s, o, G) {
    // верхняя полоса занята цифрами, нижняя подсказкой: живность туда не ставим, иначе её не видно и не поймать
    for (let i = 0; i < 14; i++) { const x = o.V.x + 14 + hash(n, i, s) * (o.V.w - 28), y = o.V.y + 30 + hash(n, i, s + 50) * (o.V.h - 58); if (((x - o.TX) / (G.A + 26)) ** 2 + ((y - o.TY) / (G.B + 30)) ** 2 > 1) return [x, y]; }
    return [o.V.x + 18 + hash(n, 1, s) * 14, o.V.y + o.V.h - 34];
  }
  function creaturesUnder(t, o, G, pal) {
    const sid = pal.id;
    for (let i = 0; i < 2; i++) { // косяки рыб
      const P = 24 + i * 11, tt = t + i * 7.3, n = Math.floor(tt / P), u = (tt % P) / P, [x0, y0] = lane(n, 10 + i, o, G), dir = hash(n, i, 3) < 0.5 ? -1 : 1;
      const x = x0 + dir * (u - 0.5) * 70, y = y0 + (0.5 - u) * 60; if (o.live && Math.sin(Math.PI * u) > 0.2 && ((x - o.TX) / (G.A + 14)) ** 2 + ((y - o.TY) / (G.B + 16)) ** 2 > 1) o.live.push([x, y, 15, 'f' + i + '_' + n, 'КОСЯК']); // живность можно тапать, пока она видна и не под черепахой
      const took = o.got && o.got['f' + i + '_' + n], al = (took ? 0.3 : 1) * Math.min(1, Math.sin(Math.PI * u) * 3); // непойманный косяк светлый и с тенью, пойманный бледнеет
      for (let j = 0; j < 12; j++) {
        const fx = Math.round(x + (hash(j, i, n) - 0.5) * 30 + Math.sin(t * 2 + j) * 1.5), fy = Math.round(y + (hash(j, i, n + 9) - 0.5) * 16);
        if (!took) { g.fillStyle = `rgba(10,36,56,${(al * 0.5).toFixed(2)})`; g.fillRect(fx, fy + 1, 4, 1); }
        g.fillStyle = `rgba(${took ? pal.fish : '238,248,252'},${al.toFixed(2)})`; g.fillRect(fx, fy, 3, 1); g.fillRect(fx - dir * 2 + 1, fy + (Math.floor(t * 6 + j) % 2 ? 1 : -1), 1, 1);
      }
    }
    if (sid === 'lagoon' || sid === 'reef') { // пара дельфинов
      const P = 27, n = Math.floor(t / P), u = t % P;
      if (u < 5.2) {
        const [x0, y0] = lane(n, 30, o, G), dir = hash(n, 1, 31) < 0.5 ? -1 : 1, X = s => x0 + dir * 26 * (s - 2.4), Y = (s, d) => y0 - 5 * s + d * 8; if (o.live) o.live.push([X(u), Y(u, 0.5) - 4, 18, 'd' + n, 'ДЕЛЬФИНЫ']);
        for (let d = 0; d < 2; d++) for (let jmp = 0; jmp < 3; jmp++) {
          const ts = jmp * 1.5 + d * 0.45, tau = u - ts; if (tau < -0.1 || tau > 1.45) continue;
          g.fillStyle = `rgba(${pal.foam},0.9)`; // брызги на входе и выходе
          for (const [at, on] of [[ts, tau < 0.25], [ts + 1, tau > 0.9 && tau < 1.3]]) if (on) for (let k = 0; k < 6; k++) g.fillRect(Math.round(X(at) + (hash(k, n, jmp) - 0.5) * 9), Math.round(Y(at, d) - hash(k, jmp, d) * 4 * (1 - Math.abs(tau - (at - ts)) * 3)), 1, 1);
          for (let j = 8; j >= 0; j--) {
            const p = tau - j * 0.045; if (p <= 0 || p >= 1) continue;
            const z = Math.sin(Math.PI * p) * 12, px = Math.round(X(ts + p)), py = Math.round(Y(ts + p, d) - z);
            g.fillStyle = 'rgba(13,42,60,0.18)'; g.fillRect(px + 3, Math.round(Y(ts + p, d)) + 2, 2, 1);
            g.fillStyle = j < 2 ? PAL.dolph : PAL.dolph2; g.fillRect(px, py, 2, j === 8 ? 1 : 2);
            if (j === 4) { g.fillStyle = PAL.dolph2; g.fillRect(px, py - 1, 1, 1); }
            if (j < 7 && j > 0) { g.fillStyle = PAL.dolph; g.fillRect(px, py + 1, 2, 1); }
          }
        }
      }
    }
    for (let i = 0; i < 3; i++) { // мимо проплывают лодка, скала и островок: стоят на воде, море несёт их назад
      const avail = o.TX - G.A - 46 - o.V.x, dur = (o.V.h + 60) / 5, P = dur + 7 + i * 6, tt = t + i * 13, n = Math.floor(tt / P), u = (tt % P) / dur;
      if (avail < -14 || u >= 1 || o.cross) continue;
      const side = hash(n, i, 60) < 0.5 ? -1 : 1, off = G.A + 36 + hash(n, i, 61) * Math.max(0, avail - 6), bx = Math.round(o.TX + side * off), by = Math.round(o.V.y + o.V.h + 30 - u * (o.V.h + 60)) + (i === 0 ? Math.round(Math.sin(t * 1.4)) : 0);
      const m = sid === 'ice' ? iceberg(i) : i === 0 ? bmodel('raft', 2) : i === 1 || sid === 'fog' || sid === 'storm' || sid === 'night' ? rock() : islet(), fn = Math.floor(t * 3);
      g.fillStyle = `rgba(${pal.foam},0.75)`;
      if (i === 0 && sid !== 'ice') { g.fillRect(bx - 9, by + 3, 4, 1); g.fillRect(bx - 13, by + 4, 3, 1); }
      else for (let x = -(m.sx >> 1) - 1; x <= (m.sx >> 1) + 1; x++) if (hash(x, fn, i) < 0.55) g.fillRect(bx + x, by + (m.sy >> 1) + (hash(x, i, 3) > 0.5 ? 1 : 0), 1, 1);
      shd(m, bx + 1, by + 2, 0.16); spr(m, bx, by);
    }
  }
  const iceberg = i => M('berg' + i, () => { const r = 6 + i * 2; return buildModel(r * 2 + 1, r * 2 - 1, r + 5, (x, y, z) => {
    const d = Math.hypot((x - r) / r, (y - r + 1) / (r - 1)), top = (r + 3) * (1 - d) * (0.6 + 0.5 * vnoise(x / 3, y / 3, i + 5));
    return d < 1 && z <= top + 1 ? (z > top - 1 && hash(x, y, 9) > 0.3 ? 'white' : (z < 2 ? 'ice2' : 'ice')) : null;
  }); });
  function corals(scroll, o) { // рифы: пятна кораллов под водой, едут вместе с морем
    const C = 44, cols = ['255,134,172', '255,160,96', '192,138,255', '255,226,122'];
    for (let cy = Math.floor(scroll / C) - 1; cy <= Math.floor((scroll + o.V.h) / C) + 1; cy++) for (let cx = 0; cx <= Math.ceil(o.V.w / C); cx++) {
      if (hash(cx, cy, 71) < 0.5) continue;
      const px = o.V.x + cx * C + hash(cx, cy, 72) * 30, py = o.V.y + cy * C - scroll + hash(cx, cy, 73) * 30, n = 8 + Math.floor(hash(cx, cy, 74) * 10);
      for (let i = 0; i < n; i++) { const a = hash(cx * 31 + i, cy, 75) * 6.283, r = hash(cx, cy * 17 + i, 76) * 10; g.fillStyle = `rgba(${cols[(cx + cy + i) & 3]},0.72)`; g.fillRect(Math.round(px + Math.cos(a) * r * 1.3), Math.round(py + Math.sin(a) * r), hash(i, cy, cx) > 0.6 ? 3 : 2, 2); }
    }
  }
  function deepShadow(t, o, G, whale) { // скат в рифах, кит в тумане: тень под водой
    const P = whale ? 34 : 19, dur = whale ? 22 : 12, n = Math.floor(t / P), u = (t % P) / dur; if (u >= 1) return;
    const [x0, y0] = lane(n, 90, o, G), dir = hash(n, 5, 91) < 0.5 ? -1 : 1, x = Math.round(x0 + dir * (u - 0.5) * (whale ? 60 : 110)), y = Math.round(y0 + (0.5 - u) * 40); if (o.live) o.live.push([x, y, whale ? 22 : 14, 's' + n, whale ? 'КИТ' : 'СКАТ']);
    g.fillStyle = `rgba(8,24,34,${(0.34 * Math.min(1, Math.sin(Math.PI * u) * 4)).toFixed(2)})`;
    if (whale) {
      for (let i = -22; i <= 22; i++) { const h = Math.round(6 * Math.sqrt(Math.max(0, 1 - (i / 22) ** 2))); g.fillRect(x + i, y - h, 1, h * 2 + 1); }
      g.fillRect(x - dir * 27 - 2, y - 5, 4, 3); g.fillRect(x - dir * 27 - 2, y + 3, 4, 3); g.fillRect(x - dir * 24 - 1, y - 1, 3, 3);
      if (u > 0.4 && u < 0.52) { g.fillStyle = 'rgba(230,240,244,0.85)'; for (let k = 0; k < 8; k++) g.fillRect(x + dir * 12 + Math.round((hash(k, n, 2) - 0.5) * 7), y - 4 - Math.round(hash(k, n, 3) * 90 * (u - 0.4)), 1, 1); }
    } else {
      const flap = Math.round(Math.sin(t * 3));
      for (let i = -6; i <= 6; i++) { const h = 4 - Math.round(Math.abs(i) * 0.6); g.fillRect(x + i, y - h + (Math.abs(i) > 3 ? flap : 0), 1, h * 2); }
      g.fillRect(dir > 0 ? x - 11 : x + 7, y, 5, 1);
    }
  }
  function floes(scroll, o, G) { // ледяное море: плоские льдины, едут вместе с водой
    const C = 38;
    for (let cy = Math.floor(scroll / C) - 1; cy <= Math.floor((scroll + o.V.h) / C) + 1; cy++) for (let cx = 0; cx <= Math.ceil(o.V.w / C); cx++) {
      if (hash(cx, cy, 61) < 0.42) continue;
      const px = Math.round(o.V.x + cx * C + hash(cx, cy, 62) * 24), py = Math.round(o.V.y + cy * C - scroll + hash(cx, cy, 63) * 24), w = 7 + Math.floor(hash(cx, cy, 64) * 13), h = 3 + Math.floor(hash(cx, cy, 65) * 5);
      if (((px + w / 2 - o.TX) / (G.A + 22)) ** 2 + ((py - o.TY) / (G.B + 30)) ** 2 < 1) continue;
      g.fillStyle = 'rgba(14,36,64,0.35)'; g.fillRect(px + 1, py + h, w, 2);
      g.fillStyle = '#9cc4de'; g.fillRect(px, py + 1, w + 2, h); g.fillStyle = '#e6f2fa'; g.fillRect(px + 1, py, w, h); g.fillStyle = '#ffffff'; g.fillRect(px + 2, py, Math.max(2, w - 5), 1);
      if (w > 13) { g.fillStyle = '#b8d8ea'; g.fillRect(px + 4 + Math.floor(hash(cx, cy, 66) * 5), py + 2, 4, 1); }
    }
  }
  function beach(t, o) { // Берег: песок сверху, пальмы, гнездо с яйцами
    const V = o.V, bh = Math.round(V.h * 0.24);
    for (let x = 0; x < V.w; x++) {
      const e = bh + Math.round(Math.sin(x * 0.07) * 3 + Math.sin(x * 0.19 + 1) * 2), X = V.x + x;
      g.fillStyle = '#e6d3a0'; g.fillRect(X, V.y, 1, e - 3); g.fillStyle = '#cdb88a'; g.fillRect(X, V.y + e - 3, 1, 3);
      g.fillStyle = 'rgba(170,230,224,0.4)'; g.fillRect(X, V.y + e, 1, 7); g.fillStyle = 'rgba(244,252,250,0.9)'; g.fillRect(X, V.y + e + Math.round(Math.sin(t * 1.5 + x * 0.11) * 1.5), 1, 1);
    }
    for (let i = 0; i < 90; i++) { g.fillStyle = i % 3 ? '#d6c08a' : '#f2e4b8'; g.fillRect(V.x + Math.floor(hash(i, 1, 41) * V.w), V.y + Math.floor(hash(i, 2, 41) * (bh - 8)), 1, 1); }
    [0.1, 0.27, 0.74, 0.9].forEach((fx, i) => { // пальмы
      const x = Math.round(V.x + fx * V.w), y = Math.round(V.y + bh * (0.5 + 0.25 * (i % 2))), sw = Math.round(Math.sin(t * 1.2 + i) * 1);
      g.fillStyle = 'rgba(60,50,30,0.25)'; g.fillRect(x + 2, y, 9, 2); g.fillStyle = '#8a6440'; g.fillRect(x, y - 5, 2, 6); g.fillRect(x + 1, y - 10, 2, 6); g.fillStyle = '#6e4e30'; g.fillRect(x, y - 3, 2, 1); g.fillRect(x + 1, y - 7, 2, 1);
      g.fillStyle = '#2f6e3c'; g.fillRect(x - 5 + sw, y - 12, 6, 2); g.fillRect(x + 3 + sw, y - 12, 6, 2); g.fillRect(x - 6 + sw, y - 10, 3, 2); g.fillRect(x + 7 + sw, y - 10, 3, 2);
      g.fillStyle = '#48944e'; g.fillRect(x - 3 + sw, y - 14, 4, 2); g.fillRect(x + 2 + sw, y - 14, 5, 2); g.fillRect(x + sw, y - 15, 3, 2); g.fillStyle = '#7a4a2a'; g.fillRect(x + 1, y - 11, 2, 2);
    });
    const nx = Math.round(V.x + V.w * 0.6), ny = Math.round(V.y + bh * 0.42); // гнездо
    g.fillStyle = '#c2a879'; g.fillRect(nx - 8, ny - 2, 16, 6); g.fillRect(nx - 6, ny - 3, 12, 8); g.fillStyle = '#ab9060'; g.fillRect(nx - 6, ny + 3, 12, 2);
    if (o.laid) for (let i = 0; i < 6; i++) { // черепашата
      const u = (t * 0.07 + i / 6) % 1, hx = Math.round(nx + (i - 2.5) * 9 + Math.sin(t * 2 + i * 1.7) * 2 + u * (i - 2.5) * 6), hy = Math.round(ny + 8 + u * (bh - (ny - V.y) - 2)), st = Math.floor(t * 6 + i) % 2;
      if (u > 0.94) { g.fillStyle = 'rgba(244,252,250,0.8)'; g.fillRect(hx - 2, hy, 5, 1); continue; }
      g.fillStyle = 'rgba(60,50,30,0.22)'; g.fillRect(hx - 1, hy + 2, 4, 1); g.fillStyle = '#7fa35a'; g.fillRect(hx - 2 + st, hy - 1, 1, 1); g.fillRect(hx + 2 - st, hy + 1, 1, 1); g.fillRect(hx, hy + 2, 1, 1);
      g.fillStyle = '#4f7a3e'; g.fillRect(hx - 1, hy - 1, 3, 3); g.fillStyle = '#6c9a50'; g.fillRect(hx, hy - 1, 1, 1);
    }
    if (o.laid) for (const [ex, ey] of [[-4, 0], [0, -1], [4, 0], [-2, 2], [2, 2]]) { g.fillStyle = '#d8d2c0'; g.fillRect(nx + ex - 1, ny + ey - 1, 3, 4); g.fillStyle = '#fbf7ea'; g.fillRect(nx + ex - 1, ny + ey - 2, 3, 4); g.fillRect(nx + ex, ny + ey - 3, 1, 1); }
  }
  function weather(sid, t, o, left) { // туман, снег, дождь с молнией: слабеют, когда беда снята
    const V = o.V;
    if (sid === 'fog') {
      const k = 0.3 + 0.7 * left; g.fillStyle = `rgba(206,216,220,${(0.24 * k).toFixed(3)})`; g.fillRect(V.x, V.y, V.w, V.h);
      for (let i = 0; i < 6; i++) { const y = V.y + ((i * 53 + Math.floor(hash(i, 1, 95) * 40)) % Math.max(1, V.h)), h = 8 + (i % 3) * 5, x = Math.round(V.x + ((t * (4 + i * 1.5) + i * 97) % (V.w + 160)) - 160); g.fillStyle = `rgba(232,238,240,${(0.3 * k).toFixed(3)})`; g.fillRect(x, y, 150, h); g.fillRect(x + 14, y - 3, 110, 3); g.fillRect(x + 24, y + h, 96, 3); }
    }
    if (sid === 'ice') { g.fillStyle = 'rgba(240,248,255,0.9)'; const n = Math.round(50 + 110 * left); for (let i = 0; i < n; i++) { const sp = 14 + hash(i, 2, 96) * 16, y = (hash(i, 3, 96) * V.h + t * sp) % V.h, x = (hash(i, 4, 96) * V.w + t * 6 + Math.sin(t + i) * 3) % V.w, b = i % 4 ? 1 : 2; g.fillRect(Math.round(V.x + x), Math.round(V.y + y), b, b); } }
    if (sid === 'storm') {
      const k = 0.4 + 0.6 * left; g.globalCompositeOperation = 'multiply'; g.fillStyle = left > 0.5 ? '#a9b6c4' : '#c2ccd6'; g.fillRect(V.x, V.y, V.w, V.h); g.globalCompositeOperation = 'source-over';
      g.fillStyle = 'rgba(210,226,238,0.75)'; const n = Math.round(170 * k);
      for (let i = 0; i < n; i++) { const y = (hash(i, 5, 97) * V.h + t * 190) % V.h, x = (((hash(i, 6, 97) * V.w - t * 70) % V.w) + V.w) % V.w, xx = Math.round(V.x + x), yy = Math.round(V.y + y); g.fillRect(xx, yy, 1, 3); g.fillRect(xx - 1, yy + 3, 1, 3); }
      const fl = t % 11; if (fl < 0.12 || (fl > 0.25 && fl < 0.32)) { g.fillStyle = `rgba(236,244,255,${(0.3 * k).toFixed(2)})`; g.fillRect(V.x, V.y, V.w, V.h); }
    }
  }
  function jellies(t, o, G, TX, TY) { // ночное море: светящиеся медузы
    g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const P = 40 + i * 3, tt = t + i * 9.1, n = Math.floor(tt / P), u = (tt % P) / P, x = Math.round(o.V.x + hash(i, n, 98) * o.V.w + Math.sin(t * 0.5 + i) * 6), y = Math.round(o.V.y + o.V.h + 10 - u * (o.V.h + 20));
      if (((x - TX) / (G.A + 24)) ** 2 + ((y - TY - 6) / (G.B + 30)) ** 2 < 1) continue;
      const a = 0.4 + 0.25 * Math.sin(t * 2 + i), c = i % 3 ? '90,230,235' : '200,140,255', sw = Math.floor(t * 2 + i) % 2;
      g.fillStyle = `rgba(${c},${a.toFixed(2)})`; g.fillRect(x - 1, y, 3, 2); g.fillRect(x, y - 1, 1, 1); g.fillRect(x - 1, y + 2 + sw, 1, 2); g.fillRect(x + 1, y + 3 - sw, 1, 2); halo(x, y, 6, a * 0.12, c);
    }
    g.globalCompositeOperation = 'source-over';
  }
  function clouds(t, o) { // тени облаков: тёмные пятна ступеньками
    g.fillStyle = 'rgba(8,28,48,0.10)';
    for (let i = 0; i < 3; i++) {
      const P = 70 + i * 23, tt = t + i * 31, u = (tt % P) / P, cx = o.V.x - 70 + u * (o.V.w + 140), cy = o.V.y + hash(i, Math.floor(tt / P), 80) * o.V.h, R = 30 + i * 9;
      for (let y = -Math.round(R * 0.5); y <= R * 0.5; y += 2) { const hw = Math.round(R * Math.sqrt(Math.max(0, 1 - (y / (R * 0.5)) ** 2)) / 2) * 2; g.fillRect(Math.round(cx - hw), Math.round(cy + y), hw * 2, 2); }
    }
  }
  function creaturesOver(t, o) {
    for (let f = 0; f < 2; f++) { // чайки
      const P = 21 + f * 8, tt = t + f * 11, n = Math.floor(tt / P), u = (tt % P) / 9; if (u > 1) continue;
      const dir = hash(n, f, 40) < 0.5 ? -1 : 1, y0 = o.V.y + 14 + hash(n, f, 41) * (o.V.h - 50);
      for (let j = 0; j < 3; j++) {
        const x = Math.round((dir > 0 ? o.V.x - 10 + u * (o.V.w + 44) : o.V.x + o.V.w + 10 - u * (o.V.w + 44)) - dir * j * 8), y = Math.round(y0 + (j % 2) * 6 - u * 14 + Math.sin(t * 1.5 + j) * 2), up = Math.floor(t * 5 + j) % 2;
        g.fillStyle = 'rgba(10,40,60,0.22)'; g.fillRect(x + 13, y + 26, 3, 1);
        g.fillStyle = '#f4f4ee'; g.fillRect(x, y, 1, 1); g.fillRect(x - 2, y - (up ? 1 : 0), 2, 1); g.fillRect(x + 1, y - (up ? 1 : 0), 2, 1);
      }
    }
  }

  const MAN_UP = {}; // на сколько точек поднять человека над водой для модели такой высоты (подбирается по кадру)
  // ---------- жители: ходят по кругу и по дорожкам ----------
  function walker(i, t, G) {
    const rx = G.pa * 0.3, ry = G.pb * 0.3;
    if (i % 3 !== 2) { const a = hash(i, 1, 7) * 6.283 + t * (0.22 + hash(i, 2, 7) * 0.2) * (i % 2 ? 1 : -1), r = 1 + (hash(i, 3, 7) - 0.5) * 0.3; return [Math.cos(a) * rx * r, Math.sin(a) * ry * r]; }
    const ax = hash(i, 4, 7) < 0.5, s = Math.sin(t * (0.25 + hash(i, 5, 7) * 0.2) + hash(i, 6, 7) * 6.283) * (ax ? G.pa : G.pb) * 0.55;
    return ax ? [s, (i % 2) * 2 - 1] : [(i % 2) * 2 - 1, s];
  }

  // ---------- кадр ----------
  const seen = {}; let primed = false;
  function drop(key, t) { if (!(key in seen)) seen[key] = primed ? t : -9; const u = (t - seen[key]) / 0.3; return u >= 1 ? 0 : -Math.round((1 - u) * (1 - u) * 8); }
  // o: { TX, TY центр панциря, size, bob осадка от тапа, hop прыжок жителей 0..1, nk ночь 0..1, V: {x,y,w,h} видимое море }
  function draw(S, t, o) {
    const G = geom(o.size), tm = turtleModel(o.size, o.breed, o.skin), pal = SEAS[SEA_IDS[o.sea || 0]], sid = pal.id, left = o.left || 0, scroll = o.scroll == null ? t * 5 : o.scroll, TX = Math.round(o.TX), TW = Math.round(o.TY), TY = TW + Math.round(o.bob || 0), lit = [];
    const oo = { ...o, TX, TY: TW };
    sea(t, pal, scroll); if (sid === 'reef' && !o.cross) { corals(scroll, o); deepShadow(t, oo, G, false); } if (sid === 'fog') deepShadow(t, oo, G, true); if (sid === 'ice') floes(scroll, oo, G);
    wakes(t, pal, TX, TW, G); creaturesUnder(t, oo, G, pal); if (o.shore) beach(t, o);
    // на воде: плоты и причалы
    const ws = waterSlots(G), wat = [];
    ws.raft.forEach((p, k) => { if (own(S, 'raft') >= REQ[k]) { const v = visual(S, 'raft'); wat.push({ m: bmodel('raft', v), x: TX + p[0], y: TW + p[1] + Math.round(Math.sin(t * 1.3 + k * 2)) + drop('raft' + k + v, t), foam: 1, man: 3 + k, mx: k % 2 ? 3 : -3, my: 0 }); } });
    ws.pier.forEach((p, k) => { if (own(S, 'pier') >= REQ[k]) { const v = visual(S, 'pier'), m = bmodel('pier', v, p[0]); wat.push({ m, x: TX + p[0] * (G.A - 4 + Math.floor(m.sx / 2)), y: TW + p[1] + drop('pier' + k + v, t), back: 1, man: 7 + k, mx: Math.sign(p[0]) * (Math.floor(m.sx / 2) - 3 - Math.round((Math.sin(t * 0.35 + k * 1.7) + 1) * (m.sx / 2 - 5) * 0.5)), my: 0 }); } });
    ws.breakw.forEach((p, k) => { if (own(S, 'breakw') >= reqOf('breakw', k)) { const v = visual(S, 'breakw'); wat.push({ m: bmodel('breakw', v), x: TX + p[0], y: TW + p[1] + drop('breakw' + k + v, t), foam: 1 }); } });
    const dw = w => { if (w.foam) { g.fillStyle = `rgba(${pal.foam},0.6)`; g.fillRect(Math.round(w.x - w.m.sx / 2) + 1, Math.round(w.y + w.m.sy / 2), w.m.sx - 2, 1); } shd(w.m, w.x + 1, w.y + 2, 0.16); spr(w.m, w.x, w.y); lit.push(w); if (w.man != null) spr(person(w.man), w.x + w.mx, w.y + w.my - (MAN_UP[w.m.sz] ?? 2)); };
    for (const w of wat) if (w.back || w.y < TW) dw(w);
    if (tm.fl) { const ph = o.shore ? 1 : [0, 1, 2, 1][Math.floor(t * (o.cross ? 3.4 : 2.2)) % 4]; for (let i = 0; i < 4; i++) { const m = tm.fl[i][i < 2 ? ph : 2 - ph]; g.drawImage(m.img, TX - G.cx + m.px, TY - G.cy + m.py - (m.sz - 1)); } }
    g.drawImage(tm.img, TX - G.cx, TY - G.cy - (tm.sz - 1));
    if (tm.eyes) { const bt = (t + 1.7) % 3.9, tw = hash(Math.floor((t + 1.7) / 3.9), 2, 9) > 0.65; if (bt < 0.14 || (tw && bt > 0.32 && bt < 0.44) || o.squint) { g.fillStyle = tm.skinCol; for (const [ex, ey] of tm.eyes) g.fillRect(TX + ex, TY + ey, 1, 1); g.fillStyle = 'rgba(20,30,24,0.75)'; const low = {}; for (const [ex, ey] of tm.eyes) low[ex] = Math.max(low[ex] == null ? -1e9 : low[ex], ey); for (const ex in low) g.fillRect(TX + +ex, TY + low[ex], 1, 1); } }
    // на панцире
    const objs = [], base = TY - G.TOP - 1, put = (m, px, py, dy = 0, id, key) => objs.push({ m, x: TX + px, y: base + py, dy, id, key });
    put(o.mon ? monument(Math.min(3, o.mon)) : well(), 0, 0);
    for (const [k, s, px, py] of DECOR[Math.min(3, o.size)]) put(k === 'p' ? pineT(s) : roundT(s), px, py);
    for (const [id, k, px, py] of slots(o.size)) if (own(S, id) >= reqOf(id, k)) { const v = visual(S, id); put(bmodel(id, v), px, py, drop(id + k + v + o.size, t) + ((o.bhop && o.bhop[id + k]) || 0), id, id + k); }
    const total = ECON.total(S), nW = Math.min(o.size * 7 + 2, 44, total ? 1 + Math.floor(total / 2) : 0), hop = Math.round((o.hop || 0) * 3);
    for (let i = 0; i < nW; i++) { // жителя можно поднять (o.held) и отпустить (o.drops): тогда он идёт обратно на свою дорожку
      let [wx, wy] = walker(i, t, G), dy = -(hop && (i % 2 ? hop : Math.max(0, hop - 1)));
      const dr = o.drops && o.drops[i]; if (dr) { const u = Math.min(1, Math.max(0, (t - dr.t0 - 0.5) / 2)), e = u * u * (3 - 2 * u); wx = dr.x + (wx - dr.x) * e; wy = dr.y + (wy - dr.y) * e; if (u > 0 && u < 1) dy -= Math.floor(t * 8) % 2; }
      if (o.held && o.held.i === i) { wx = o.held.x - TX; wy = o.held.y - base + 4; dy = -6 - (Math.floor(t * 6) % 2); }
      if (o.folk) o.folk.push([TX + Math.round(wx), base + Math.round(wy), i]);
      put(person(i), Math.round(wx), Math.round(wy), dy);
    }
    if (o.folk) o.folk.c = [TX, base, G.pa, G.pb];
    objs.sort((a, b) => a.y - b.y);
    for (const ob of objs) shd(ob.m, ob.x, ob.y, 0.28);
    for (const ob of objs) { spr(ob.m, ob.x, ob.y + ob.dy); if (ob.m.glow) lit.push(ob); if (ob.key && o.hitB) o.hitB.push([ob.x, ob.y - ob.m.sz / 2, Math.max(5, (ob.m.sx + ob.m.sy) / 4 + 1), ob.key, ob.id, ob.m.sz]); }
    for (const ob of objs) if (ob.m.smoke) for (let j = 0; j < 3; j++) { // дым из труб
      const age = (t * 0.45 + j / 3 + ob.x * 0.13) % 1; g.fillStyle = `rgba(232,232,226,${((1 - age) * 0.55).toFixed(2)})`;
      g.fillRect(Math.round(ob.x + ob.m.smoke[0] + age * 5), Math.round(ob.y + ob.m.smoke[1] - ob.m.smoke[2] - age * 9), age > 0.5 ? 2 : 1, age > 0.5 ? 2 : 1);
    }
    for (const w of wat) if (!(w.back || w.y < TW)) dw(w);
    weather(sid, t, o, left); if (sid !== 'fog' && sid !== 'storm') clouds(t, o); creaturesOver(t, o);
    primed = true;
    // ночь: сдвиг цвета умножением, потом свет окон
    const nk = o.nk || 0;
    if (nk > 0.01) {
      g.globalCompositeOperation = 'multiply'; g.fillStyle = nightTint(nk); g.fillRect(0, 0, UW, UH); g.globalCompositeOperation = 'source-over';
      if (nk > 0.35) {
        g.globalAlpha = Math.min(1, (nk - 0.35) * 2.5); for (const ob of lit) glowSpr(ob.m, ob.x, ob.y + (ob.dy || 0)); g.globalAlpha = 1;
        g.globalCompositeOperation = 'lighter';
        for (const ob of lit) if (ob.m.glow) { if (ob.id === 'lighthouse') { halo(ob.x, ob.y - ob.m.sz + 5, 30, 0.1 * nk); halo(ob.x, ob.y - ob.m.sz + 5, 9, 0.2 * nk); } else halo(ob.x, ob.y - ob.m.sz * 0.4, 13, 0.07 * nk); }
        g.globalCompositeOperation = 'source-over';
      }
    }
    if (sid === 'night') jellies(t, o, G, TX, TW);
  }

  return { breedCol, geom, turtleModel, setTown, bmodel, visual, where, draw, chest, REQ, LAND, SEAS };
})();
