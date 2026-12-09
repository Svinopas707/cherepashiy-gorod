'use strict';
// Игра: цикл, тап, покупки, рост черепахи, подсказки, сохранение.
// Проверка: ?new (с нуля), ?nosave (не писать), ?demo=1|2|3 (готовый город), ?models=1 (все модели), ?portrait, ?night=1, ?day,
// ?bot=4 (сам тапает 4 раза в секунду и покупает, итог пишет в заголовок страницы), ?bot=4&run=360 (сразу проиграть 360 секунд).
(() => {
  const PROMO = Q.has('promo'); const E = ECON, SAVE_KEY = 'turtle.save', NOSAVE = Q.has('nosave') || Q.has('demo') || Q.has('models');
  let S = E.newState(), shown = 1, T = 0, disp = 0, tab = 0, mode = 0, ready = false;
  const scroll = [0, 0, 0, 0], maxScroll = [0, 0, 0, 0]; let cove = false, pick = 'green', sawLeg = false, adBusy = false, achT = 0, story = -1; const bq = [];
  const STORY = ['ДАВНЫМ-ДАВНО НА ТЁПЛОМ БЕРЕГУ ВЫЛУПИЛАСЬ ЧЕРЕПАШКА И УПЛЫЛА В МОРЕ', 'ОДНАЖДЫ НА ЕЁ ПАНЦИРЬ ВЫБРАЛСЯ РЫБАК. ОГЛЯДЕЛСЯ И РЕШИЛ ОСТАТЬСЯ', 'ЧЕРЕПАХА РАСТЁТ, ГОРОД РАСТЁТ ВМЕСТЕ С НЕЙ. ВПЕРЕДИ ШЕСТЬ МОРЕЙ И ДОРОГА ДОМОЙ, НА БЕРЕГ'];
  const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 864e5), tasksOn = () => S.size >= 2 || S.m.paths > 0;
  const masterNote = r => { if (r) bq.push({ a: r.m.name, b: (r.lv === 1 ? 'НОВЫЙ МАСТЕР В ГОРОДЕ. ' : 'МАСТЕР НАБРАЛСЯ ОПЫТА. ') + r.m.d + ' ×' + (r.lv + 1) }); };
  const giftShort = r => (E.TUNE.pearlFree ? r.pearl + ' ЖЕМЧ.' : r.pearl * E.PEARL.bankMin + ' МИН ПРЫЖКА') + ' И ' + r.min + ' МИН', giftText = r => giftShort(r) + ' ДОХОДА';
  const weekName = () => { const w = E.weekGift(S); return w ? w.name : '+' + (E.streakAt(7).pearl + E.WEEK_PEARL) + ' ЖЕМЧ.'; }, tomorrow = () => { const r = E.streakAt(S.m.streak + 1); return 'ЗАВТРА: ' + (r.week ? weekName() : giftShort(r)); };
  function claim(id, mult) { const n = E.claimTask(S, id, mult); if (!n) { SND.no(); return; } SND.coin(); SND.gold(); flashRow['q' + id] = T; bq.push({ a: '+' + E.fmt(n), b: mult > 1 ? 'НАГРАДА ЗА ЗАДАНИЕ, УДВОЕНА' : 'НАГРАДА ЗА ЗАДАНИЕ', small: true }); save(); }
  function ad(fn) { if (adBusy) return; adBusy = true; SND.mute(true); Promise.resolve().then(() => Platform.rewarded()).then(ok => { if (ok) fn(); else SND.no(); }, () => { }).then(() => { adBusy = false; SND.mute(false); last = 0; }); } // реклама только по кнопке игрока
  const pct = p => String(Math.round(p * 1000) / 10).replace('.', ','), plur = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
  const floats = [], flies = [], puffs = [], ripples = [], flashRow = {};
  let bob = 0, bobV = 0, hop = 0, flash = 0, bump = -9, molt = null, banner = null, modal = null, barMax = 0, growHintT = -1, sawUpg = false, tapTimes = [], hits = [];
  const MODES = ['×1', '×10', 'МАКС'];
  const wbuf = mk(1, 1); let wg = wbuf.getContext('2d'), fullT = 0, waveChest = false, chest = null, chestNext = 18, gotChest = false, guest = null, guestNext = 80 + Math.random() * 40, gotGuest = false, dry = 0, live = [], liveGot = {}, liveN = 0, folk = [], grab = null, drops = {}, adChestNext = 150;
  const toUI = (L, wx, wy) => [L.V.x + wx * L.W.K, L.V.y + wy * L.W.K];

  const f1 = n => { if (n > 0 && n < 100) { const r = Math.floor(n * 10 + 1e-9) / 10; if (r % 1) return r.toFixed(1).replace('.', ','); } return E.fmt(n); };
  const own = id => S.own[id] || 0;
  const inR = (p, r) => p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h;

  // ---------- раскладка ----------
  function lay() {
    let P, V;
    if (PROMO) { P = { x: UW, y: 0, w: 0, h: UH }; V = { x: 0, y: 0, w: UW, h: UH }; }
    else if (PORT) { const ph = Math.floor(UH * 0.45); P = { x: 0, y: UH - ph, w: UW, h: ph }; V = { x: 0, y: 0, w: UW, h: UH - ph }; }
    else { const pw = Math.max(150, Math.min(190, Math.floor(UW * 0.38))); P = { x: UW - pw, y: 0, w: pw, h: UH }; V = { x: 0, y: 0, w: UW - pw, h: UH }; }
    // камера: точка мира в целое число экранных пикселей, сколько влезает для этого размера черепахи
    const s = cv.width / UW, G = WORLD.geom(shown), needW = 2 * (G.A + 38), up = G.B + G.TOP + 34, down = G.B + Math.round(34 * G.f);
    const pw = Math.max(1, Math.min(Math.floor(V.w * s / needW), Math.floor(V.h * s / (up + down)))), K = pw / s, ww = Math.ceil(V.w / K), wh = Math.ceil(V.h / K);
    return { P, V, W: { pw, K, ww, wh, TX: Math.floor(ww / 2), TY: E.atShore(S) ? Math.min(Math.floor(wh / 2) + Math.round((up - down) / 2), Math.round(wh * 0.24) + G.B + G.TOP - 4) : Math.floor(wh / 2) + Math.round((up - down) / 2) } };
  }

  // ---------- покупки ----------
  function howMany(id) {
    if (mode === 0) return 1; if (mode === 1) return 10;
    let k = 0, sum = 0; while (k < 500) { const c = E.costS(S, id, own(id) + k); if (sum + c > S.shells) break; sum += c; k++; } return Math.max(1, k);
  }
  function puffAt(x, y, n, cols, sp = 26) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = sp * (0.4 + Math.random() * 0.6); puffs.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7 - 12, t0: T, col: cols[i % cols.length], life: 0.45 + Math.random() * 0.3 }); } }
  function afterBuy() { if (S.size > shown && !molt) molt = { t0: T, to: S.size }; save(); }
  function buyB(id) {
    const k = howMany(id); if (S.shells < E.costS(S, id, own(id), k)) { SND.no(); return; }
    for (let i = 0; i < k; i++) E.buy(S, id);
    SND.build(); flashRow[id] = T; const L = lay(), [dx, dy] = WORLD.where(S, shown, id); puffAt(L.W.TX + dx, L.W.TY + dy, 10, ['#efe8d6', '#c2a879', '#f2d27a']); kindHop(id); afterBuy();
  }
  function buyU(it) {
    const ok = it.kind === 'd' ? E.buyDisc(S, it.d.id) : E.buyTier(S, it.id);
    if (!ok) { SND.no(); return; }
    SND.disc(); const L = lay(); flashRow['u'] = T;
    if (it.kind === 't') { const [dx, dy] = WORLD.where(S, shown, it.id); puffAt(L.W.TX + dx, L.W.TY + dy, 22, ['#f2d27a', '#efe8d6', '#fff3c4'], 40); floats.push({ x: L.W.TX + dx, y: L.W.TY + dy - 16, txt: '×2', t0: T, gold: true }); kindHop(it.id, 0.07); hop = 1; flash = Math.max(flash, 0.25); }
    else { puffAt(L.W.TX, L.W.TY - 20, 16, ['#f2d27a', '#a7bf55', '#efe8d6'], 40); banner = { a: it.d.name, b: it.d.d, t0: T, small: true }; }
    afterBuy();
  }
  function upgrades() {
    const can = [], lock = [];
    for (const d of E.DISC) if (!S.disc[d.id]) (d.need(S) ? can : lock).push({ kind: 'd', d, cost: d.cost, name: d.name, desc: d.d, need: d.needText });
    for (const b of E.BUILD) {
      const n = E.nextTier(S, b.id); if (!n || !own(b.id)) continue;
      const left = n.at - own(b.id), it = { kind: 't', id: b.id, cost: n.cost, name: b.name + ' ×2', desc: 'ДОХОД ЭТОГО ВИДА ×2', need: 'ЕЩЁ ' + left + ' ШТ.', left };
      (left <= 0 ? can : lock).push(it);
    }
    can.sort((a, b) => a.cost - b.cost);
    return { can, lock: [...lock.filter(i => i.kind === 'd').slice(0, 2), ...lock.filter(i => i.kind === 't').sort((a, b) => a.left - b.left).slice(0, 2)] };
  }

  // ---------- тап ----------
  function tap(x, y) {
    if (E.atShore(S)) return; // на Берегу тапать нечего
    const now = performance.now(); tapTimes = tapTimes.filter(t => now - t < 1000); if (tapTimes.length >= 20) return; tapTimes.push(now); // не больше 20 тапов в секунду
    const L = lay(), ux = x, uy = y; x = (ux - L.V.x) / L.W.K; y = (uy - L.V.y) / L.W.K; // дальше x, y в точках мира
    if (chest && chest.ad && Math.hypot(x - chest.x, y - (chest.y - 2)) < 14) { modal = { ad: true }; chest = null; chestNext = T + 20; adChestNext = T + 240 + Math.random() * 60; SND.ui(); return; } // сундук за видео: сначала спросим
    if (chest && Math.hypot(x - chest.x, y - (chest.y - 2)) < 14) { // плавучий сундук
      const prize = Math.max(30, E.perSec(S) / (S.boost > 0 ? E.GUEST.mul : 1) * 15 * E.chestMul(S) + E.tapValue(S) * 10); E.gain(S, prize);
      const tre = ++dry >= 3 || Math.random() < 0.3 ? E.findTreasure(S) : null; if (tre) { dry = 0; flash = 0.6; banner = { a: tre.name, b: 'СОКРОВИЩЕ МОРЯ. ВЕСЬ ДОХОД +10% НАВСЕГДА. НАЙДЕНО ' + E.treasures(S) + ' ИЗ ' + E.TREASURES.length, t0: T }; save(true); }
      floats.push({ x, y: y - 8, txt: '+' + E.fmt(prize), t0: T, gold: true }); puffAt(x, y, 18, ['#f2d27a', '#fff3c4', '#8a6440'], 40);
      for (let i = 0; i < 5; i++) flies.push({ x: ux + Math.random() * 16 - 8, y: uy + Math.random() * 10 - 5, t0: T + i * 0.05 });
      SND.gold(); hop = 1; chest = null; chestNext = T + (35 + Math.random() * 30) / (E.seaRule(S).rate || 1); gotChest = true; E.note(S, 'chest'); return;
    }
    if (guest && Math.hypot(x - guest.x, y - guest.y) < (guest.big ? 20 : 15)) { catchGuest(x, y, ux, uy); return; }
    const lv = live.find(q => !liveGot[q[3]] && Math.hypot(x - q[0], y - q[1]) < q[2]); // живность: каждую можно поймать один раз, меньше секунды дохода
    if (lv) { liveGot[lv[3]] = 1; liveN++; const prize = Math.max(10, E.perSec(S) / (S.boost > 0 ? E.GUEST.mul : 1) * 0.5 + E.tapValue(S) * 2); E.gain(S, prize); floats.push({ x, y: y - 8, txt: lv[4] + ' +' + E.fmt(prize), t0: T, gold: true }); puffAt(x, y, 10, ['#d6ecf0', '#fff3c4', '#8fd0e0'], 30); SND.coin(); hop = 0.5; return; }
    E.heatTap(S); let v = E.tapValue(S); const gold = Math.random() < E.goldChance(S); if (gold) v *= 10;
    E.gain(S, v); S.taps++; E.note(S, 'taps');
    let hb = null; for (let i = bhit.length - 1; i >= 0 && !hb; i--) { const q = bhit[i]; if (Math.abs(x - q[0]) < q[2] && y > q[1] - q[5] / 2 - 3 && y < q[1] + q[5] / 2 + 4) hb = q; }
    if (hb) { bhopT[hb[3]] = T; puffAt(hb[0], hb[1] - hb[5] / 2, 5, ['#f2d27a', '#fff3c4', '#e8dec6'], 22); bobV += 16; hop = 0.6; } else { bobV += 46; hop = 1; }
    floats.push({ x: x + ((S.taps % 3) - 1) * 13 + (Math.random() * 6 - 3), y: y - 6 - (S.taps % 2) * 7, txt: '+' + f1(v), t0: T, gold }); // соседние цифры не лезут друг на друга
    if (flies.length < 24) flies.push({ x: ux, y: uy, t0: T }); ripples.push({ x, y, t0: T });
    if (gold) { SND.gold(); puffAt(x, y, 8, ['#f2d27a', '#fff3c4']); } else SND.tap(S.taps);
  }

  let autoT = 0, autoAcc = 0, autoNext = 0, say = null, sayNext = 9; // автотап за видео; реплики жителей
  function autoTap(dt) {
    if (!(autoT > 0)) return; autoT -= dt; if (autoT <= 0) { autoT = 0; autoNext = T + 180; banner = { a: 'АВТОТАП КОНЧИЛСЯ', b: 'СНОВА МОЖНО ЧЕРЕЗ 3 МИНУТЫ', t0: T, small: true }; return; }
    if (E.atShore(S)) return; autoAcc += 6 * dt;
    for (; autoAcc >= 1; autoAcc--) { E.heatTap(S); const v = E.tapValue(S); E.gain(S, v); S.taps++; E.note(S, 'taps'); const W = lay().W, G = WORLD.geom(shown), a = Math.random() * 6.283, x = W.TX + Math.cos(a) * (G.A + 22), y = W.TY + Math.sin(a) * (G.B + 16) + 8; if (S.taps % 2) floats.push({ x, y: y - 6, txt: '+' + f1(v), t0: T }); ripples.push({ x, y, t0: T }); bobV += 10; SND.tap(S.taps); }
  }
  const SAY = { pilot: ['ОПЯТЬ СЕЛИ НА МЕЛЬ', 'НУЖНЫ ЛОЦМАНЫ'], lighthouse: ['НИЧЕГО НЕ ВИДНО', 'ГДЕ НАШИ ЛОДКИ?'], stove: ['ХОЛОДНО. ГДЕ ПЕЧИ?', 'НОС ОТМЁРЗ'], breakw: ['КРЫШУ СДУВАЕТ!', 'ДЕРЖИТЕ ШАПКИ'], lamp: ['ТЕМНО, ХОТЬ ГЛАЗ ВЫКОЛИ', 'КТО ВЗЯЛ ФОНАРЬ?'] };
  const SAY0 = ['ХОРОШО ПЛЫВЁМ', 'А КТО РУЛИТ?', 'РЫБА НЫНЧЕ КРУПНАЯ', 'ЧЕРЕПАХА, НЕ КАЧАЙ', 'ВИЖУ ДЕЛЬФИНОВ!', 'ЕЩЁ БЫ ОДНУ ХИЖИНУ', 'БЕЛЬЁ ОПЯТЬ МОКРОЕ', 'СОСЕДИ ШУМЯТ', 'ПОДНИМИ МЕНЯ, ПОКАТАЙ'];
  function talk() { // жители говорят о том, что сейчас важно
    if (say && T - say.t0 > 3.6) say = null; if (say || T < sayNext || E.atShore(S) || story >= 0 || modal || !E.total(S)) return;
    const tr = E.trouble(S), open = tr && tr.have < tr.need, r = Math.random(); let pool = SAY0;
    if (open && SAY[tr.fix] && r < 0.6) pool = SAY[tr.fix]; else if (E.canSail(S) && r < 0.7) pool = ['ПОРА ПЛЫТЬ ДАЛЬШЕ', 'ЧТО ТАМ, ЗА МОРЕМ?']; else if (upgrades().can.some(i => S.shells >= i.cost) && r < 0.5) pool = ['В УЛУЧШЕНИЯХ ЕСТЬ НОВОЕ']; else if ((S.heat || 0) > 0.9 && r < 0.6) pool = ['ВОТ ЭТО РАЗГОН!', 'ДЕРЖИТЕСЬ!']; else if (E.seaRule(S).say && r < 0.35) pool = E.seaRule(S).say; else if (S.cross > 0) pool = ['ЗЕМЛИ НЕ ВИДНО', 'ДОЛГО ЕЩЁ?', 'КАЧАЕТ'];
    const G = WORLD.geom(shown); say = { txt: pool[Math.floor(Math.random() * pool.length)], t0: T, dx: Math.round((Math.random() - 0.5) * G.pa * 0.8), dy: -G.TOP - 2 - Math.round(Math.random() * 6) }; sayNext = T + 13 + Math.random() * 9;
  }
  let bhit = []; const bhopT = {};
  function bhopNow() { const o = {}; for (const k in bhopT) { const u = (T - bhopT[k]) / 0.3; if (u >= 1) delete bhopT[k]; else if (u > 0) o[k] = -Math.round(Math.sin(u * 3.1416) * 5); } return o; }
  function kindHop(id, gap = 0.05) { let i = 0; for (const q of bhit) if (q[4] === id) bhopT[q[3]] = T + (i++) * gap; }
  function catchGuest(x, y, ux, uy) { // золотой гость: весь доход ×7 на полминуты
    E.startBoost(S); E.note(S, 'guest'); floats.push({ x, y: y - 8, txt: '×' + E.GUEST.mul, t0: T, gold: true }); puffAt(x, y, 26, ['#f2d27a', '#fff3c4', '#ffb84a'], 54);
    for (let i = 0; i < 6; i++) flies.push({ x: ux + Math.random() * 20 - 10, y: uy + Math.random() * 12 - 6, t0: T + i * 0.05 });
    SND.gold(); SND.disc(); hop = 1; flash = 0.5; guest = null; guestNext = T + 330 + Math.random() * 180; gotGuest = true;
    banner = { a: 'ЗОЛОТОЙ ЧАС', b: 'ВЕСЬ ДОХОД ×' + E.GUEST.mul + ' НА ' + E.GUEST.time + ' СЕКУНД. ЖМИ И СТРОЙ', t0: T, small: true };
  }

  // ---------- сохранение ----------
  function save(now) {
    if (NOSAVE || !ready) return; S.ts = Date.now(); const j = E.pack(S);
    try { localStorage.setItem(SAVE_KEY, j); } catch (e) { }
    try { Platform.cloudSave(j, !!now); } catch (e) { }
  }
  function load() {
    if (Q.has('new')) { story = 0; return; }
    let a = null, b = null;
    try { a = E.unpack(localStorage.getItem(SAVE_KEY)); } catch (e) { }
    try { const c = Platform.cloudLoad(); b = E.unpack(typeof c === 'string' ? c : JSON.stringify(c)); } catch (e) { }
    const best = a && b ? (b.earned > a.earned ? b : a) : (a || b);
    if (!best) { story = 0; return; }
    S = best; const n = E.offline(S, Date.now()), away = (Date.now() - S.ts) / 1000;
    if (n > 0) { E.gain(S, n); if (away > 60) modal = { n, away: Math.min(away, E.offlineMax(S)) }; }
    if (away > 0 && E.tick(S, away)) E.meetMaster(S); // доплыли, пока игра была закрыта
  }
  function demo(k) {
    const sets = { 1: { hut: 6, raft: 5, garden: 3 }, 2: { hut: 16, raft: 10, garden: 8, pier: 6, workshop: 3, market: 1 }, 3: { hut: 60, raft: 35, garden: 30, pier: 20, workshop: 16, market: 15, lighthouse: 6, orchard: 5 } };
    S.own = { ...sets[k] }; for (const d of E.DISC) if (k === 3 || d.cost < (k === 2 ? 2e6 : 1000)) S.disc[d.id] = 1;
    for (const id in S.own) S.tiers[id] = Q.has('tier') ? +Q.get('tier') : k === 3 ? 3 : k === 2 ? 1 : 0;
    S.size = E.sizeOf(E.total(S), S); S.shells = [0, 340, 5.2e5, 7.4e9][k]; S.taps = 400;
    S.sea = Math.min(E.SEAS.length - 1, +Q.get('sea') || 0); if (Q.has('size')) S.size = Math.max(1, Math.min(E.SIZES.length, +Q.get('size')));
    for (const b of E.BUILD) if (b.from && b.from <= S.sea) { S.own[b.id] = 16; S.tiers[b.id] = Q.has('tier') ? +Q.get('tier') : 1; }
    for (const b of E.BUILD) if (b.sea && b.sea <= S.sea) { S.own[b.id] = Q.has('fix') ? +Q.get('fix') : 4; S.tiers[b.id] = Q.has('tier') ? +Q.get('tier') : 1; }
    if (Q.has('cross')) S.cross = +Q.get('cross'); if (Q.has('boost')) S.boost = +Q.get('boost'); if (Q.has('tre')) E.TREASURES.slice(0, +Q.get('tre')).forEach(x => { S.tre[x.id] = 1; });
    if (Q.has('guest')) guestNext = 0;
    S.run = 3e19; S.pt = 2700; if (Q.has('eggs')) S.m.eggs = S.m.eggsAll = +Q.get('eggs'); if (Q.has('paths')) S.m.paths = +Q.get('paths'); if (Q.has('laid')) S.laid = 1; if (Q.has('breed')) S.m.breed = Q.get('breed');
    if (Q.has('cove')) { for (let i = 0; i < +Q.get('cove'); i++) S.m.cove.push({ b: E.BREEDS[i % E.BREEDS.length].id, t: 2700, n: 1100 }); cove = Q.get('covem') === '1'; } if (Q.has('tab')) tab = +Q.get('tab'); if (Q.has('pearl')) S.m.pearl = +Q.get('pearl'); if (Q.has('town')) { S.m.towns[Q.get('town')] = 1; S.m.town = Q.get('town'); } if (Q.has('skin')) { S.m.skins[Q.get('skin')] = 1; S.m.skin = Q.get('skin'); } if (Q.has('mas')) E.MASTERS.slice(0, +Q.get('mas')).forEach((x, i) => { S.m.mas[x.id] = 1 + i % 3; }); if (Q.has('task')) { E.dayRoll(S, today()); const q = E.tasksOf(S); E.note(S, q[0].id, q[0].need); E.note(S, q[1].id, 1); }
  }

  // ---------- шаг ----------
  function update(dt, real) {
    T += dt; S.t += dt; S.pt += dt; dist += (S.cross > 0 ? 18 : 5) * dt;
    if (E.tick(S, real > 2 ? real : dt)) arrive();
    const inc = E.perSec(S); autoTap(dt); if (!BOT) talk();
    if (real > 2) { const n = inc * Math.min(real, E.offlineMax(S)); E.gain(S, n); if (real > 60 && n > 0) modal = { n, away: Math.min(real, E.offlineMax(S)) }; } // окно было свёрнуто
    else E.gain(S, inc * dt);
    disp += (S.shells - disp) * Math.min(1, dt / 0.1); if (Math.abs(S.shells - disp) < 0.5) disp = S.shells;
    bobV += (-320 * bob - 20 * bobV) * dt; bob += bobV * dt; if (bob > 3) { bob = 3; bobV = 0; }
    hop = Math.max(0, hop - dt * 6); flash = Math.max(0, flash - dt * 1.6);
    if (molt) {
      const u = T - molt.t0;
      if (u < 0.9) bob = Math.sin(u * 46) * 1.4 * (u / 0.9);
      else if (shown < molt.to) {
        shown = molt.to; barMax = 0; flash = 1; SND.grow(); hop = 1; prebuild();
        const L = lay(), G = WORLD.geom(shown); for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283; puffs.push({ x: L.W.TX + Math.cos(a) * G.A * 0.9, y: L.W.TY + Math.sin(a) * G.B * 0.9, vx: Math.cos(a) * 50, vy: Math.sin(a) * 36 - 18, t0: T, col: [PAL.shell, PAL.shell2, PAL.shell3, PAL.rim][i % 4], life: 0.9, big: 1 }); }
        banner = { a: 'ЧЕРЕПАХА ВЫРОСЛА', b: E.canSail(S) ? 'ВЕСЬ ДОХОД ×1,5. МОЖНО ПЛЫТЬ В НОВОЕ МОРЕ' : 'ВЕСЬ ДОХОД ×1,5. НА ПАНЦИРЕ БОЛЬШЕ МЕСТА', t0: T };
      }
      if (u > 1.8) molt = null;
    }
    if (banner && T - banner.t0 > (banner.small ? 2.6 : 4)) banner = null;
    if (!banner && bq.length && !molt) { banner = bq.shift(); banner.t0 = T; if (!banner.small) SND.disc(); }
    achT += dt; if (achT > 1) { achT = 0; if (tasksOn()) { const gf = E.dayRoll(S, today()); if (gf) { SND.gold(); bq.push({ a: 'ДЕНЬ ПОДРЯД: ' + gf.n, b: 'ПОДАРОК: ' + giftText(gf) + '. ' + tomorrow() }); if (gf.gift) { flash = 0.6; hop = 1; bq.push({ a: 'НАГРАДА НЕДЕЛИ: ' + gf.gift.name, b: gf.gift.d }); } else if (gf.week) bq.push({ a: 'НАГРАДА НЕДЕЛИ', b: 'ВСЕ НАГРАДЫ СОБРАНЫ. +' + E.WEEK_PEARL + ' ЖЕМЧ. СВЕРХУ', small: true }); save(true); } } const r = E.checkAch(S); for (const a of r.got) bq.push({ a: a.name, b: 'ДОСТИЖЕНИЕ. ВЕСЬ ДОХОД +1%', small: true }); r.mas.forEach(masterNote); if (r.got.length) { SND.coin(); save(); } if (bq.length > 6) bq.splice(0, bq.length - 6); }
    for (const p of puffs) { const k = dt; p.x += p.vx * k; p.y += p.vy * k; p.vy += 90 * k; }
    for (const A of [floats, flies, puffs, ripples]) for (let i = A.length - 1; i >= 0; i--) if (T - A[i].t0 > (A[i].life || (A === flies ? 0.45 : A === ripples ? 0.5 : 0.85))) { if (A === flies) bump = T; A.splice(i, 1); }
    saveT += dt; if (saveT > 10) { saveT = 0; save(); }
    if (BOT) bot(dt);
    if (!chest && T > chestNext && !E.atShore(S)) { const W = lay().W, G = WORLD.geom(shown), side = Math.random() < 0.5 ? -1 : 1; chest = { ad: !waveChest && hasAds() && T > adChestNext, wave: waveChest, x: Math.max(10, Math.min(W.ww - 10, W.TX + side * (G.A + 20 + Math.random() * Math.max(4, W.TX - G.A - 34)))), y: W.wh + 8, vx: 0 }; waveChest = false; }
    if (!guest && T > guestNext && !E.atShore(S) && !(S.boost > 0) && !molt && E.total(S) >= 8) {
      const W = lay().W, G = WORLD.geom(shown), dir = Math.random() < 0.5 ? -1 : 1, topH = W.TY - G.B - G.TOP - 14, botY = W.TY + G.B + Math.round(26 * G.f), up = topH > 30 && Math.random() < 0.5;
      guest = { x: dir > 0 ? -16 : W.ww + 16, y0: up ? 16 + Math.random() * (topH - 20) : Math.min(W.wh - 14, botY + 8 + Math.random() * Math.max(4, W.wh - botY - 24)), y: 0, dir, big: S.sea >= 3, t0: T }; guest.y = guest.y0;
    }
    if (guest) { guest.x += guest.dir * 15 * dt; guest.y = guest.y0 + Math.sin((T - guest.t0) * 1.7) * 5; if (guest.x < -24 || guest.x > lay().W.ww + 24) { guest = null; guestNext = T + 70 + Math.random() * 50; } }
    if (chest) { chest.y -= 7 * dt; chest.x += chest.vx * dt; if (chest.y < -12) { if (chest.ad) adChestNext = T + 120; chest = null; chestNext = T + (30 + Math.random() * 25) / (E.seaRule(S).rate || 1); } }
    // полный разгон: если держать его 30 секунд, волна приносит сундук (тап важен и после первых минут)
    if ((S.heat || 0) >= 0.99 && !E.atShore(S)) fullT += dt; else fullT = Math.max(0, fullT - dt * 0.5);
    if (fullT >= 30 && !chest) { fullT = 0; chestNext = 0; waveChest = true; bq.push({ a: 'ВОЛНА!', b: 'РАЗГОН ПРИГНАЛ СУНДУК', small: true }); }
  }
  let saveT = 0, dist = 0, last = 0;
  const prebuild = () => setTimeout(() => { try { WORLD.turtleModel(Math.min(E.SIZES.length, shown + 1), S.m.breed, S.m.skin); } catch (e) { } }, 1500); // следующую черепаху лепим заранее, чтобы рост не подвисал
  function arrive() { const sea = E.SEAS[S.sea]; flash = 1; hop = 1; SND.grow(); banner = { a: sea.name, b: sea.why || '', t0: T }; if (sea.rule) bq.push({ a: 'ПРАВИЛО МОРЯ', b: sea.rule.txt, small: true }); masterNote(E.meetMaster(S)); save(true); }
  function doLay() { // отложить яйца на Берегу
    const was = E.allBreeds(S), n = E.layEggs(S); if (!n) { SND.no(); return; }
    flash = 1; hop = 1; SND.grow(); SND.coin(); tab = 2; scroll[2] = 0; pick = S.m.breed;
    banner = !was && E.allBreeds(S) ? { a: 'ВСЕ ПОРОДЫ В БУХТЕ', b: 'ИГРА ПРОЙДЕНА. ПЛЫТЬ ДАЛЬШЕ МОЖНО РАДИ ЯИЦ И НАСЛЕДИЯ', t0: T } : { a: '+' + n + ' ' + plur(n, 'ЯЙЦО', 'ЯЙЦА', 'ЯИЦ'), b: 'ТРАТЬ ИХ В НАСЛЕДИИ. ПОТОМ ВЫБЕРИ ЧЕРЕПАШОНКА', t0: T, small: true };
    save(true);
  }
  function doNewPath() {
    const N = E.newPath(S, pick); if (!N) { SND.no(); return; }
    S = N; shown = S.size; molt = null; chest = null; guest = null; chestNext = T + 18; guestNext = T + 80 + Math.random() * 40; barMax = 0; disp = S.shells; tab = 0; scroll[0] = scroll[1] = scroll[2] = 0; growHintT = -1;
    flash = 1; hop = 1; SND.grow(); banner = { a: 'НОВЫЙ ПУТЬ', b: E.breedOf(S).name + ' ЧЕРЕПАХА. ' + E.breedOf(S).d, t0: T }; prebuild(); save(true);
  }
  const hasAds = () => { try { return !!Platform.hasAds; } catch (e) { return false; } };
  // реклама между экранами: только на нажатии «Плыть», в начале перехода (не в момент прибытия, ревью 09.12.2026), не в первые две минуты и не чаще раза в четыре минуты; «без рекламы» её убирает
  let lastAd = -1e9;
  function between() { if (!hasAds() || S.m.noads || adBusy || BOT || T < 120 || T - lastAd < 240) return; lastAd = T; adBusy = true; SND.mute(true); Promise.resolve().then(() => Platform.fullscreen()).then(() => { }, () => { }).then(() => { adBusy = false; SND.mute(false); last = 0; }); }
  let prices = {}; function purchase(p) { if (adBusy) return; adBusy = true; Promise.resolve().then(() => Platform.buy(p.id)).then(ok => { if (ok && E.grant(S, p.id)) { SND.gold(); SND.coin(); flash = 0.5; bq.push({ a: p.n ? '+' + p.n + ' ЖЕМЧУГА' : 'РЕКЛАМЫ МЕЖДУ МОРЯМИ БОЛЬШЕ НЕТ', b: 'СПАСИБО ЗА ПОКУПКУ', small: true }); save(true); } else SND.no(); }, () => { }).then(() => { adBusy = false; last = 0; }); }
  const canBuy = () => { try { return !!Platform.canBuy; } catch (e) { return false; } };
  function shopDone(n, what) { if (!n) { SND.no(); return; } SND.gold(); SND.coin(); flash = 0.4; hop = 1; bq.push({ a: '+' + E.fmt(n), b: what, small: true }); save(true); }
  function buyL(id) { if (!E.buyLegacy(S, id)) { SND.no(); return; } SND.disc(); flashRow['g' + id] = T; save(); }
  function doSail() { if (!E.sail(S)) { SND.no(); return; } SND.disc(); between(); banner = { a: 'В ПУТЬ', b: 'ПЛЫВЁМ В НОВОЕ МОРЕ. ДОХОД ИДЁТ, СТРОИТЬ МОЖНО', t0: T, small: true }; save(true); }
  const BOT = +Q.get('bot') || 0; let botAcc = 0, botT = 0, botSea = 0, botLog = '';
  function bot(dt) {
    const L = lay(); botAcc += BOT * dt; for (; botAcc >= 1; botAcc--) tap(...toUI(L, L.W.TX + Math.random() * 40 - 20, L.W.TY + WORLD.geom(shown).B + 26));
    botT += dt; if (botT < 0.4) return; botT = 0; if (modal) modal = null;
    document.title = 'ok t=' + Math.round(T) + ' paths=' + S.m.paths + ' eggs=' + S.m.eggs + ' breed=' + S.m.breed + ' size=' + shown + ' sea=' + S.sea + botLog + ' g' + S.m.cnt.guest + ' c' + S.m.cnt.chest + ' tre' + E.treasures(S) + ' ach' + E.achCount(S) + ' live' + liveN + (E.trouble(S) ? ' fix' + E.trouble(S).have + '/' + E.trouble(S).need + ' cost' + E.fmt(E.costS(S, E.trouble(S).fix, own(E.trouble(S).fix))) + ' av' + (E.available(S).includes(E.trouble(S).fix) ? 1 : 0) : '') + ' sh' + E.fmt(S.shells) + ' inc' + E.fmt(E.perSec(S)) + ' n' + E.total(S);
    { const q = live.find(q => !liveGot[q[3]]); if (q && Math.random() < 0.5) { const p = toUI(L, q[0], q[1]); tapTimes = []; tap(p[0], p[1]); } }
    if (S.sea !== botSea) { botSea = S.sea; botLog += ' s' + S.sea + '@' + Math.round(T); }
    if (!Q.has('notask')) for (const q of E.tasksOf(S)) if (q.done && !q.got) claim(q.id, 1);
    if (E.atShore(S)) { if (!S.laid) doLay(); else { for (const x of E.LEGACY) while (E.buyLegacy(S, x.id)); pick = ([...E.BREEDS].reverse().find(q => E.breedOpen(S, q.id) && !S.m.cove.some(c => c.b === q.id)) || E.BREEDS[0]).id; doNewPath(); } return; }
    if (guest && guest.x > 20 && Math.random() < 0.7) { const p = toUI(L, guest.x, guest.y); tapTimes = []; tap(p[0], p[1]); }
    const tr = E.trouble(S); if (E.canSail(S)) doSail();
    const u = upgrades().can.find(i => S.shells >= i.cost);
    if (tr && tr.have < tr.need && E.available(S).includes(tr.fix) && S.shells >= E.costS(S, tr.fix, own(tr.fix))) buyB(tr.fix);
    else if (u) buyU(u); else { const fc = tr && tr.have < tr.need ? E.costS(S, tr.fix, own(tr.fix)) : 0, lim = fc && fc < E.perSec(S) * 90 ? fc * 0.05 : Infinity; const av = E.available(S).filter(id => S.shells >= E.costS(S, id, own(id)) && E.costS(S, id, own(id)) <= lim); if (av.length) buyB(av[av.length - 1]); } // копит на постройку от беды

  }

  // ---------- рисование ----------
  const ICO = ['..###..', '.#aba#.', '#ababa#', '#ababa#', '.#aba#.', '..###..'], ICOC = { '#': '#8a5a3c', a: '#f6d7b0', b: '#e0a878' };
  function ico(x, y) { for (let r = 0; r < ICO.length; r++) for (let c = 0; c < 7; c++) { const ch = ICO[r][c]; if (ch !== '.') { g.fillStyle = ICOC[ch]; g.fillRect(x + c, y + r, 1, 1); } } }
  function egg(x, y) { g.fillStyle = '#cfc8b4'; g.fillRect(x + 1, y + 1, 5, 6); g.fillRect(x, y + 2, 7, 4); g.fillStyle = '#fbf7ea'; g.fillRect(x + 1, y, 4, 6); g.fillRect(x, y + 2, 6, 3); g.fillStyle = '#ffffff'; g.fillRect(x + 2, y + 1, 1, 2); }
  function mini(x, y, breed) { // маленькая черепаха породы, 13×11
    const c = WORLD.breedCol(breed); g.fillStyle = c.skin; g.fillRect(x - 1, y + 2, 2, 2); g.fillRect(x + 11, y + 2, 2, 2); g.fillRect(x, y + 7, 2, 2); g.fillRect(x + 10, y + 7, 2, 2); g.fillRect(x + 4, y + 8, 4, 3);
    g.fillStyle = c.shell2; g.fillRect(x + 2, y, 8, 9); g.fillRect(x + 1, y + 1, 10, 7); g.fillStyle = c.shell; g.fillRect(x + 3, y + 1, 6, 7); g.fillRect(x + 2, y + 2, 8, 5);
    g.fillStyle = c.shell3; g.fillRect(x + 4, y + 2, 2, 2); g.fillRect(x + 7, y + 4, 2, 2); g.fillStyle = '#1e2420'; g.fillRect(x + 4, y + 9, 1, 1); g.fillRect(x + 7, y + 9, 1, 1);
  }
  const hit = (x, y, w, h, fn) => hits.push({ x, y, w, h, fn });
  function btn(x, y, w, h, label, fn, on = true, col = UI.btn) {
    g.fillStyle = on ? UI.btnD : '#3a4750'; g.fillRect(x + 1, y + 1, w - 2, h); g.fillRect(x, y + 2, w, h - 2);
    g.fillStyle = on ? col : '#55636c'; g.fillRect(x + 1, y, w - 2, h - 2); g.fillRect(x, y + 1, w, h - 4);
    text(label, x + Math.floor((w - textW(label)) / 2), y + Math.floor((h - 9) / 2), on ? '#2e2b28' : '#aab3b8', false); hit(x, y, w, h, fn);
  }
  function centered(lines, cx, y, col, big) { for (const s of lines) { const w = textW(s) * (big ? 2 : 1); (big ? textBig : text)(s, Math.round(cx - w / 2), y, col); y += big ? 18 : 10; } return y; }

  function drawGuest() { // золотая рыба, в холодных морях золотой кит; g здесь холст мира
    const x = Math.round(guest.x), y = Math.round(guest.y), d = guest.dir, k = Math.floor(T * 6) % 2, R = (a, b, w, h, c) => { g.fillStyle = c; g.fillRect(d > 0 ? x + a : x - a - w + 1, y + b, w, h); };
    g.globalCompositeOperation = 'lighter'; halo(x, y, guest.big ? 20 : 13, 0.16 + 0.06 * Math.sin(T * 5), '255,214,110'); g.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 5; i++) { const a = 0.75 - i * 0.15; g.fillStyle = 'rgba(255,240,190,' + a.toFixed(2) + ')'; g.fillRect(Math.round(x - d * ((guest.big ? 14 : 8) + i * 5 + (T * 20 + i * 3) % 4)), Math.round(y + Math.sin(T * 3 + i * 1.3) * 3), 1, 1); }
    if (guest.big) {
      R(-10, -3, 20, 7, '#b8791e'); R(-8, -4, 15, 9, '#d9982e'); R(-7, -4, 13, 6, '#f2c65a'); R(-5, -4, 9, 2, '#fff0b4'); R(-9, 2, 16, 2, '#fff6dc');
      R(-13, -1, 4, 3, '#d9982e'); R(-16, -4 + k, 4, 2, '#f2c65a'); R(-16, 2 - k, 4, 2, '#f2c65a'); R(5, -1, 1, 1, '#2e2b28'); R(-2, 4, 4, 2, '#b8791e');
      const sp = Math.floor(T * 3) % 3; g.fillStyle = 'rgba(232,246,252,0.9)'; g.fillRect(x + d * 2, y - 7 - sp, 1, 3 + sp); g.fillRect(x + d * 2 - 2, y - 8 - sp, 1, 1); g.fillRect(x + d * 2 + 2, y - 8 - sp, 1, 1);
    } else {
      R(-4, -2, 9, 5, '#d9982e'); R(-3, -3, 7, 7, '#f2c65a'); R(-2, -3, 5, 2, '#fff0b4'); R(-7, -3 + k, 3, 2, '#f2a53a'); R(-7, 2 - k, 3, 2, '#f2a53a'); R(-5, -1, 2, 3, '#d9982e');
      R(3, -1, 1, 1, '#2e2b28'); R(-1, -5, 3, 2, '#f2a53a'); R(-1, 4, 2, 1, '#f2a53a');
    }
    const q = Math.floor(T * 5) % 4; g.fillStyle = '#ffffff'; g.fillRect(x - 6 + q * 4, y - 7 + (q % 2) * 2, 1, 1); g.fillRect(x + 5 - q * 3, y + 6 - (q % 2), 1, 1);
  }

  function hud(L) {
    const x = L.V.x + 6, y = L.V.y + 6, by = T - bump < 0.09 ? -1 : 0, inc = E.perSec(S), gr = E.growth(S), tr = E.trouble(S), nx = E.nextSea(S);
    const ht = S.heat || 0, hl = ht >= 0.99 ? ' РАЗГОН!' : ht > 0.15 ? ' РАЗГОН ' + Math.round(ht * 100) + '%' : '';
    const top = [['+' + f1(inc) + '/СЕК', UI.ink], ['ТАП +' + f1(E.tapValue(S)) + hl, ht >= 0.99 ? UI.gold : UI.dim]];
    const grow = gr.need ? 'ДО РОСТА ' + gr.have + '/' + gr.need : (nx ? 'ЧЕРЕПАХА ВЫРОСЛА' : 'ЧЕРЕПАХА ДОМА');
    if (PORT) { top.length = 0; top.push(['+' + f1(inc) + '/СЕК  ТАП +' + f1(E.tapValue(S)) + (ht >= 0.99 ? ' РАЗГОН!' : ''), ht >= 0.99 ? UI.gold : UI.ink]); } // на телефоне плашка ниже, чтобы не закрывать город
    const low = [], open = tr && tr.have < tr.need;
    if (!open) low.push([S.cross > 0 ? 'ОТКРЫТОЕ МОРЕ' : E.SEAS[S.sea].name + (tr && !PORT ? '' : ''), UI.dim]);
    if (open && PORT) low.push([tr.bad + ' -' + Math.round((1 - tr.mul) * 100) + '%: ' + (tr.rel ? 'НОВЫЙ ' : '') + E.B[tr.fix].name + ' ' + tr.have + '/' + tr.need, UI.bad]);
    else if (open) low.push([tr.bad + ': ДОХОД -' + Math.round((1 - tr.mul) * 100) + '%', UI.bad], [(tr.rel ? 'НОВЫЙ ' : '') + E.B[tr.fix].name + ' ' + tr.have + '/' + tr.need, UI.bad]);
    else if (tr && !PORT) low.push(['БЕДА СНЯТА: ' + tr.bad, UI.green]);
    let pearlRow = -1; if (!PORT && S.m.pearl > 0) { pearlRow = low.length; low.push(['ЖЕМЧУГ ' + S.m.pearl, '#d8e6f2']); }
    if (S.boost > 0) { top[0][1] = UI.gold; low.push(['ЗОЛОТОЙ ЧАС ×' + E.GUEST.mul + '  0:' + String(Math.ceil(S.boost)).padStart(2, '0'), UI.gold]); }
    const dyT = (top.length - 2) * 10, bw = 84; let autoY = 20;
    const bar = (bx, by2) => { const fr = Math.min(1, (gr.have - gr.from) / (gr.need - gr.from)); barMax = Math.max(barMax, fr); g.fillStyle = 'rgba(16,26,34,0.75)'; g.fillRect(bx, by2, bw, 5); g.fillStyle = UI.green; g.fillRect(bx + 1, by2 + 1, Math.round((bw - 2) * barMax), 3); }; // полоса назад не едет
    if (PORT) {
      const w = Math.max(11 + textW(E.fmt(disp)) * 2, textW(grow), bw, ...top.map(l => textW(l[0])), ...low.map(l => textW(l[0]))) + 9, y2 = y + 42 + dyT + (gr.need ? 18 : 11);
      panel(x - 4, y - 4, w, y2 - y + low.length * 10 + 5, 0.46);
      ico(x, y + 3 + by); textBig(E.fmt(disp), x + 11, y + by, UI.gold);
      top.forEach((l, i) => text(l[0], x, y + 19 + i * 10, l[1]));
      text(grow, x, y + 42 + dyT, gr.need ? UI.ink : UI.gold); if (gr.need) bar(x, y + 52 + dyT);
      low.forEach((l, i) => text(l[0], x, y2 + i * 10, l[1]));
    } else { // широкий экран: счёт слева вверху, рост и море справа вверху. Одна высокая плашка закрывала маленькую черепаху
      const w1 = Math.max(11 + textW(E.fmt(disp)) * 2, ...top.map(l => textW(l[0]))) + 9;
      panel(x - 4, y - 4, w1, 19 + top.length * 10 + 5, 0.46);
      ico(x, y + 3 + by); textBig(E.fmt(disp), x + 11, y + by, UI.gold);
      top.forEach((l, i) => text(l[0], x, y + 19 + i * 10, l[1]));
      const gh = gr.need ? 18 : 10, w2 = Math.max(bw, textW(grow), ...low.map(l => textW(l[0]))) + 10, rx = L.V.x + L.V.w - w2 - 4, ry = L.V.y + 20, h2 = gh + low.length * 10 + 7;
      panel(rx, ry, w2, h2, 0.46); text(grow, rx + 5, ry + 4, gr.need ? UI.ink : UI.gold); if (gr.need) bar(rx + 5, ry + 14);
      low.forEach((l, i) => text(l[0], rx + 5, ry + 4 + gh + i * 10, l[1]));
      if (pearlRow >= 0) hit(rx, ry + 2 + gh + pearlRow * 10, w2, 11, () => { tab = 3; SND.ui(); });
      autoY = ry + h2 + 3;
    }
    const sl = SND.label, sw = textW(sl) + 8, sx = L.V.x + L.V.w - sw - 4;
    panel(sx, L.V.y + 4, sw, 13, 0.55); text(sl, sx + 4, L.V.y + 7, SND.on ? UI.ink : UI.dim); hit(sx, L.V.y + 4, sw, 13, () => { SND.toggle(); SND.ui(); });
    if (autoT > 0) { const s = 'АВТОТАП 0:' + String(Math.ceil(autoT)).padStart(2, '0'), w = textW(s) + 8, x = PORT ? L.V.x + 4 : L.V.x + L.V.w - w - 4, y = L.V.y + (PORT ? L.V.h - 58 : autoY); panel(x, y, w, 13, 0.7); text(s, x + 4, y + 3, UI.gold); }
    else if (hasAds() && !E.atShore(S) && T >= autoNext && T > 45 && story < 0) { const s = 'АВТОТАП 1 МИН', w = textW(s) + 19, x = PORT ? L.V.x + 4 : L.V.x + L.V.w - w - 4, y = L.V.y + (PORT ? L.V.h - 58 : autoY); panel(x, y, w, 13, 0.7); g.fillStyle = UI.gold; for (let i = 0; i < 4; i++) g.fillRect(x + 5 + i, y + 3 + i, 1, 7 - i * 2); text(s, x + 14, y + 3, UI.ink); hit(x, y, w, 13, () => { SND.ui(); ad(() => { autoT = 60; autoAcc = 0; SND.gold(); banner = { a: 'АВТОТАП', b: 'МИНУТУ ЧЕРЕПАХА ТАПАЕТ САМА', t0: T, small: true }; }); }); }
  }

  function shoreCard(L) { // Берег: сначала яйца, потом выбор черепашонка. Панель справа остаётся рабочей
    const V = L.V, cx = Math.round(V.x + V.w / 2), w = Math.min(V.w - 10, 206), x = Math.round(cx - w / 2);
    if (!S.laid) {
      const n = E.eggsFor(S), mm = Math.max(1, Math.round(S.pt / 60)), l1 = wrap('ПУТЬ ЗА ' + mm + ' МИН, ПОСТРОЕК ' + E.total(S), w - 12), ls = wrap('ЯЙЦО: +' + pct(E.eggPower(S)) + '% ДОХОДА НАВСЕГДА', w - 12), h = 67 + (l1.length + ls.length) * 10, y = V.y + V.h - h - 6;
      panel(x, y, w, h, 0.93, '28,42,52'); centered(['БЕРЕГ'], cx, y + 5, UI.gold, true); centered(l1, cx, y + 24, UI.ink);
      const sn = '+' + n, sw = textW(sn) * 2 + 10, ey = y + 26 + l1.length * 10; egg(Math.round(cx - sw / 2), ey + 4); textBig(sn, Math.round(cx - sw / 2) + 10, ey, UI.gold);
      centered(ls, cx, ey + 18, UI.dim); btn(cx - 52, y + h - 22 + Math.round(Math.sin(T * 4)), 104, 17, 'ОТЛОЖИТЬ ЯЙЦА', doLay);
    } else {
      if (!E.breedOpen(S, pick)) pick = 'green';
      const b = E.BREEDS.find(q => q.id === pick), ls = wrap(b.d, w - 16).slice(0, 2), n = E.BREEDS.length, h = 19 + n * 15 + 26 + 24, y = V.y + V.h - h - 6;
      panel(x, y, w, h, 0.93, '28,42,52'); centered(['ВЫБЕРИ ЧЕРЕПАШОНКА'], cx, y + 6, UI.gold);
      E.BREEDS.forEach((q, i) => {
        const ry = y + 19 + i * 15, open = E.breedOpen(S, q.id), on = q.id === pick, inC = S.m.cove.some(c => c.b === q.id), left = q.after - S.m.paths;
        g.fillStyle = on ? '#3d5c6c' : '#223540'; g.fillRect(x + 5, ry, w - 10, 13); if (on) { g.fillStyle = UI.gold; g.fillRect(x + 5, ry, 1, 13); }
        g.globalAlpha = open ? 1 : 0.35; mini(x + 10, ry + 1, q.id); g.globalAlpha = 1; text(q.name, x + 28, ry + 3, open ? UI.ink : '#7f8a90', false);
        const st = open ? (inC ? 'В БУХТЕ' : 'НОВАЯ') : 'ЧЕРЕЗ ' + left + ' ' + plur(left, 'ПУТЬ', 'ПУТИ', 'ПУТЕЙ'); text(st, x + w - 9 - textW(st), ry + 3, open ? (inC ? UI.dim : UI.green) : '#7f8a90', false);
        if (open) hit(x + 5, ry, w - 10, 13, () => { pick = q.id; SND.ui(); });
      });
      centered(ls, cx, y + 21 + n * 15, UI.green); btn(cx - 44, y + h - 22, 88, 17, 'НОВЫЙ ПУТЬ', doNewPath);
    }
  }
  function coveModal() { // Бухта: все прошлые черепахи
    hits = []; g.fillStyle = 'rgba(10,18,24,0.6)'; g.fillRect(0, 0, UW, UH);
    const w = Math.min(UW - 12, 236), h = Math.min(UH - 12, 176), x = Math.round((UW - w) / 2), y = Math.round((UH - h) / 2), cx = Math.round(UW / 2), C = S.m.cove, kinds = new Set(C.map(q => q.b)).size;
    panel(x, y, w, h, 0.97, '28,42,52'); centered(['БУХТА'], cx, y + 6, UI.gold, true);
    const wy = y + 26, wh = h - 26 - 50; g.fillStyle = '#2a7fa0'; g.fillRect(x + 6, wy, w - 12, wh); g.fillStyle = '#3a93b2'; for (let i = 0; i < 26; i++) g.fillRect(x + 8 + Math.floor(hash(i, 3, 7) * (w - 22)), wy + 2 + Math.floor(hash(i, 4, 7) * (wh - 4)) , 5, 1);
    const cols = Math.max(1, Math.floor((w - 20) / 24)), rows = Math.max(1, Math.floor((wh - 4) / 22)), from = Math.max(0, C.length - cols * rows);
    if (!C.length) centered(['ПОКА ПУСТО. ПЕРВАЯ ЧЕРЕПАХА', 'ПРИПЛЫВЁТ СЮДА С БЕРЕГА'], cx, wy + Math.round(wh / 2) - 9, '#cfe6ee');
    for (let i = from; i < C.length; i++) { const k = i - from, mx = x + 14 + (k % cols) * 24, my = wy + 4 + Math.floor(k / cols) * 22 + Math.round(Math.sin(T * 1.6 + i) * 1); g.fillStyle = 'rgba(214,236,240,0.5)'; g.fillRect(mx, my + 11, 11, 1); mini(mx, my, C[i].b); const nn = String(i + 1); text(nn, mx + 6 - Math.floor(textW(nn) / 2), my + 12, '#d6ecf0', false); }
    centered(['ЧЕРЕПАХ: ' + C.length + '. ДОХОД +' + Math.round(C.length * E.COVE_MUL * 100) + '%', kinds >= E.BREEDS.length ? 'ВСЕ ПОРОДЫ ДОМА. ИГРА ПРОЙДЕНА' : 'ПОРОД СОБРАНО ' + kinds + ' ИЗ ' + E.BREEDS.length], cx, y + h - 46, kinds >= E.BREEDS.length ? UI.gold : UI.ink);
    btn(cx - 36, y + h - 22, 72, 17, 'ЗАКРЫТЬ', () => { cove = false; SND.ui(); });
  }
  const SIL = {}; function silOf(id) { // тёмный силуэт постройки, которой ещё нет
    const k = id + (S.m.town || ''); if (SIL[k]) return SIL[k]; const im = WORLD.bmodel(id, 1).img, c = mk(im.width, im.height), gg = c.getContext('2d'); gg.drawImage(im, 0, 0); gg.globalCompositeOperation = 'source-in'; gg.fillStyle = '#0e1a22'; gg.fillRect(0, 0, c.width, c.height); return (SIL[k] = c);
  }
  function iconOf(id) { for (let v = WORLD.visual(S, id); v >= 0; v--) { const m = WORLD.bmodel(id, v); if (m.img.width <= 22 && m.img.height <= 24) return m.img; } return WORLD.bmodel(id, 0).img; }
  function drawPanel(L) {
    const P = L.P; g.fillStyle = '#18262f'; g.fillRect(P.x, P.y, P.w, P.h); g.fillStyle = '#2f4654'; if (PORT) g.fillRect(P.x, P.y, P.w, 1); else g.fillRect(P.x, P.y, 1, P.h);
    const up = upgrades(), nCan = up.can.filter(i => S.shells >= i.cost).length; if (tab === 1) sawUpg = true;
    const legOn = S.m.paths > 0 || E.atShore(S) || Object.keys(S.m.mas).length > 0, tasks = tasksOn() ? E.tasksOf(S) : [], TABS = [[0, 'ПОСТРОЙКИ', 'ДОМА'], [1, 'УЛУЧШЕНИЯ', 'УЛУЧШ.'], ...(legOn ? [[2, 'НАСЛЕДИЕ', 'ЯЙЦА']] : []), [3, 'ЛАВКА', 'ЛАВКА']]; if (!legOn && tab === 2) tab = 0; if (tab === 2) sawLeg = true;
    const tw = Math.floor((P.w - 5 - 2 * TABS.length) / TABS.length), nLeg = legOn ? E.LEGACY.filter(x => E.leg(S, x.id) < x.max && S.m.eggs >= E.legCost(S, x.id)).length : 0;
    const shortT = TABS.some(nn => textW(nn[1]) > tw - 6);
    TABS.forEach((nn, k) => { const i = nn[0], nm = shortT ? nn[2] : nn[1];
      const x = P.x + 4 + k * (tw + 2), y = P.y + 4, on = tab === i;
      g.fillStyle = on ? '#35505f' : '#223540'; g.fillRect(x + 1, y, tw - 2, 14); g.fillRect(x, y + 1, tw, 13);
      text(nm, x + Math.floor((tw - textW(nm)) / 2), y + 4, on ? UI.ink : UI.dim, false);
      const bd = i === 1 ? nCan + tasks.filter(q => q.done && !q.got).length : i === 2 ? nLeg : 0; if (bd) { const s = String(bd), bw = textW(s) + 4; g.fillStyle = UI.gold; g.fillRect(x + tw - bw - 1, y - 1, bw, 9); text(s, x + tw - bw + 1, y, '#2e2b28', false); }
      hit(x, y, tw, 14, () => { tab = i; SND.ui(); });
    });
    let y0 = P.y + 21;
    if (tab === 0) { const lbl = 'ПОКУПАТЬ ' + MODES[mode]; text(lbl, P.x + 6, y0 + 2, UI.dim, false); const bw = 34; btn(P.x + P.w - bw - 5, y0 - 1, bw, 12, 'СМЕНА', () => { mode = (mode + 1) % 3; SND.ui(); }, true, '#b9c4c9'); y0 += 14; }
    const lh = P.y + P.h - y0 - 2, rx = P.x + 4, rw = P.w - 9, tx = rw - 30, base = hits.length;
    g.save(); g.beginPath(); g.rect(P.x, y0, P.w, lh); g.clip();
    let y = y0 - scroll[tab];
    const row = (h, can, key, fn) => {
      const fl = flashRow[key] != null && T - flashRow[key] < 0.15;
      g.fillStyle = fl ? '#5c7c8c' : can ? '#2d4553' : '#20323c'; g.fillRect(rx + 1, y, rw - 2, h - 2); g.fillRect(rx, y + 1, rw, h - 4);
      if (can) { g.fillStyle = UI.gold; g.fillRect(rx, y + 2, 1, h - 6); }
      const top = Math.max(y, y0), bot = Math.min(y + h - 2, y0 + lh); if (fn && bot > top) hit(rx, top, rw, bot - top, fn);
    };
    if (tab === 0) {
      const av = E.available(S);
      for (const id of av) {
        const b = E.B[id], k = howMany(id), c = E.costS(S, id, own(id), k), can = S.shells >= c, h = 28;
        row(h, can, id, () => buyB(id));
        if (!can && c > 0) { g.fillStyle = '#28404c'; g.fillRect(rx + 1, y + 1, Math.round((rw - 2) * Math.min(1, S.shells / c)), h - 4); }
        { const nt = E.nextTier(S, id); if (nt) { const prev = nt.i ? E.TIERS[nt.i - 1] : 0, fr = Math.max(0, Math.min(1, (own(id) - prev) / (nt.at - prev))), bw2 = rw - 33, full = fr >= 1; g.fillStyle = '#16232b'; g.fillRect(rx + 28, y + h - 5, bw2, 2); g.fillStyle = full ? (Math.floor(T * 3) % 2 ? UI.gold : '#fff3c4') : '#6f8f5a'; g.fillRect(rx + 28, y + h - 5, Math.round(bw2 * fr), 2); } }
        const im = iconOf(id); g.drawImage(im, rx + 3 + Math.floor((22 - im.width) / 2), y + 1 + (24 - im.height));
        text(b.name, rx + 28, y + 3, UI.ink, false);
        const n = String(own(id)); text(n, rx + rw - 4 - textW(n), y + 3, UI.gold, false);
        ico(rx + 28, y + 14); const cs = E.fmt(c) + (k > 1 ? ' ×' + k : ''); text(cs, rx + 37, y + 14, can ? UI.gold : UI.bad, false);
        const ps = '+' + f1(b.prod * E.mulOf(S, id) * E.allMul(S)); if (rx + 37 + textW(cs) + 8 + textW(ps) < rx + rw - 3) text(ps, rx + rw - 4 - textW(ps), y + 14, UI.green, false);
        y += h;
      }
      const nb = E.BUILD.find(b => !av.includes(b.id));
      if (nb) {
        const d0 = E.DISC.find(q => q.eff.unlock === nb.id), d = d0 || { need: () => false, needText: 'ДОПЛЫТЬ В ' + E.SEAS[nb.sea].name }, ls = wrap(d.need(S) ? 'ОТКРОЙ В УЛУЧШЕНИЯХ: ' + d.name : 'НУЖНО: ' + d.needText, rw - 12), h = 17 + ls.length * 10;
        row(h, false, 'lock'); text('ДАЛЬШЕ: ' + nb.name, rx + 6, y + 3, UI.dim, false); ls.forEach((s, i) => text(s, rx + 6, y + 13 + i * 10, d.need(S) ? UI.gold : '#7f8a90', false)); { const im = silOf(nb.id); g.drawImage(im, rx + rw - 5 - im.width, y + h - 4 - Math.min(im.height, h - 6)); } y += h;
        for (const fb of E.BUILD.filter(b => !av.includes(b.id) && b.id !== nb.id).slice(0, 2)) { // ещё две впереди: только тень и цена
          row(24, false, 'f' + fb.id); const im = silOf(fb.id); g.drawImage(im, 0, 0, Math.min(22, im.width), Math.min(20, im.height), rx + 3 + Math.floor((22 - Math.min(22, im.width)) / 2), y + 21 - Math.min(20, im.height), Math.min(22, im.width), Math.min(20, im.height));
          text('???', rx + 28, y + 3, '#7f8a90', false); ico(rx + 28, y + 12); g.globalAlpha = 0.6; text(E.fmt(fb.base), rx + 37, y + 12, UI.dim, false); g.globalAlpha = 1; y += 24;
        }
      }
    } else if (tab === 2) {
      const all = S.m.eggsAll, an = E.ancient(S); row(49, false, 'eg'); egg(rx + 6, y + 3); text('ЯИЦ: ' + S.m.eggs, rx + 16, y + 3, UI.gold, false);
      text('ВСЕГО ' + all + ': ДОХОД +' + Math.round(all * E.eggPower(S) * 100) + '%', rx + 6, y + 14, UI.green, false); text('ДРЕВНИХ ЯИЦ ' + an + ': ЯЙЦО +' + pct(E.eggPower(S)) + '%', rx + 6, y + 24, UI.ink, false); text('ЗА СОКРОВИЩА И ПОРОДЫ', rx + 6, y + 34, UI.dim, false); y += 49;
      for (const x of E.LEGACY) {
        const lv = E.leg(S, x.id), full = lv >= x.max, c = full ? 0 : E.legCost(S, x.id), can = !full && S.m.eggs >= c, ls = full ? [] : wrap(x.d, rw - 12), h = full ? 17 : 27 + ls.length * 10, lt = lv + '/' + x.max;
        row(h, can, 'g' + x.id, full ? null : () => buyL(x.id)); text(x.name, rx + 6, y + 3, full ? UI.dim : UI.ink, false); text(lt, rx + rw - 4 - textW(lt), y + 3, full ? UI.green : UI.gold, false);
        if (!full) { ls.forEach((q, i) => text(q, rx + 6, y + 13 + i * 10, UI.green, false)); egg(rx + 6, y + 12 + ls.length * 10); text(String(c), rx + 16, y + 13 + ls.length * 10, can ? UI.gold : UI.bad, false); }
        y += h;
      }
      const nc = S.m.cove.length, kinds = new Set(S.m.cove.map(q => q.b)).size;
      row(28, true, 'cove', () => { cove = true; SND.ui(); }); text('БУХТА: ' + nc + ' ' + plur(nc, 'ЧЕРЕПАХА', 'ЧЕРЕПАХИ', 'ЧЕРЕПАХ'), rx + 6, y + 3, UI.ink, false);
      text('ДОХОД +' + Math.round(nc * E.COVE_MUL * 100) + '%. ПОРОД ' + kinds + '/' + E.BREEDS.length, rx + 6, y + 14, UI.green, false); y += 28;
    } else if (tab === 1) {
      if (tasks.length) {
        row(51, false, 'sk'); text('ДНЕЙ ПОДРЯД: ' + S.m.streak, rx + 6, y + 3, UI.gold, false);
        { const w7 = E.STREAK.length, at = (Math.max(1, S.m.streak) - 1) % w7, pw = Math.min(12, Math.floor((rw - 12) / w7) - 2); for (let i = 0; i < w7; i++) { const px = rx + 6 + i * (pw + 2); g.fillStyle = 'rgba(16,26,34,0.75)'; g.fillRect(px, y + 14, pw, 7); g.fillStyle = i <= at ? (i === w7 - 1 ? UI.gold : UI.green) : (i === w7 - 1 ? '#6b5a2c' : '#33464f'); g.fillRect(px + 1, y + 15, pw - 2, 5); } }
        text(tomorrow(), rx + 6, y + 26, UI.green, false); text('НА 7-Й ДЕНЬ: ' + weekName(), rx + 6, y + 38, UI.gold, false); y += 51;
        row(15, false, 'qh'); text('ЗАДАНИЯ ДНЯ', rx + 6, y + 3, UI.gold, false); y += 15;
        for (const q of tasks) {
          const open = q.done && !q.got, pr = q.got ? 'ГОТОВО' : q.have + '/' + q.need;
          row(27, open, 'q' + q.id, open ? () => claim(q.id, 1) : null); text(q.text, rx + 6, y + 3, q.got ? UI.dim : UI.ink, false);
          if (open) { text('ВЗЯТЬ +' + E.fmt(E.taskPrize(S)), rx + 6, y + 14, UI.gold, false); if (hasAds() && y + 12 >= y0 && y + 23 <= y0 + lh) btn(rx + rw - 56, y + 12, 53, 12, adBusy ? '...' : '×2 ВИДЕО', () => ad(() => claim(q.id, 2)), true, '#b9c4c9'); }
          else { text(pr, rx + 6, y + 14, q.got ? UI.green : UI.dim, false); if (!q.got) { g.fillStyle = 'rgba(16,26,34,0.75)'; g.fillRect(rx + 50, y + 16, rw - 58, 4); g.fillStyle = UI.green; g.fillRect(rx + 51, y + 17, Math.round((rw - 60) * q.have / q.need), 2); } }
          y += 27;
        }
      }
      for (const it of up.can) {
        const can = S.shells >= it.cost, ls = wrap(it.desc, rw - 12 - (it.kind === 't' ? 26 : 0)), h = 27 + ls.length * 10;
        row(h, can, 'u' + it.name, () => buyU(it));
        if (it.kind === 't') { const im = WORLD.bmodel(it.id, Math.min(3, (S.tiers[it.id] || 0) + 1)).img, hh = Math.min(im.height, h - 6), ww = Math.min(im.width, 24); g.globalAlpha = can ? 1 : 0.55; g.drawImage(im, 0, 0, ww, hh, rx + rw - 5 - ww, y + h - 4 - hh, ww, hh); g.globalAlpha = 1; }
        text(it.name, rx + 6, y + 3, UI.ink, false); ls.forEach((s, i) => text(s, rx + 6, y + 13 + i * 10, UI.green, false));
        ico(rx + 6, y + 13 + ls.length * 10); text(E.fmt(it.cost), rx + 15, y + 13 + ls.length * 10, can ? UI.gold : UI.bad, false); y += h;
      }
      if (!up.can.length && !up.lock.length) text('ВСЁ КУПЛЕНО', rx + 6, y + 4, UI.dim, false);
      for (const it of up.lock) {
        const ls = wrap('НУЖНО: ' + it.need, rw - 12), h = 17 + ls.length * 10;
        row(h, false, 'l'); text(it.name, rx + 6, y + 3, UI.dim, false); ls.forEach((s, i) => text(s, rx + 6, y + 13 + i * 10, '#7f8a90', false)); y += h;
      }
    }
    if (tab === 1) { const n = E.treasures(S), h = 17 + E.TREASURES.length * 10; row(h, false, 'tre'); text('СОКРОВИЩА МОРЕЙ ' + n + '/' + E.TREASURES.length, rx + 6, y + 3, n ? UI.gold : UI.dim, false);
      E.TREASURES.forEach((x, i) => text(S.tre[x.id] ? x.name + ' +10%' : S.sea >= i ? '??? ИЩИ В СУНДУКАХ' : '??? ' + E.SEAS[i].name, rx + 6, y + 13 + i * 10, S.tre[x.id] ? UI.green : '#7f8a90', false)); y += h; }
    if (tab === 1) { const n = E.achCount(S), next = E.ACH.filter(a => !S.m.ach[a.id]).slice(0, 5), got = E.ACH.filter(a => S.m.ach[a.id]), h = 17 + next.length * 20 + (got.length ? 13 : 0);
      row(h, false, 'ach'); text('ДОСТИЖЕНИЯ ' + n + '/' + E.ACH.length + ': +' + n + '%', rx + 6, y + 3, n ? UI.gold : UI.dim, false);
      next.forEach((a, i) => { text(a.name, rx + 6, y + 14 + i * 20, UI.ink, false); text(a.text, rx + 6, y + 23 + i * 20, '#7f8a90', false); });
      if (got.length) text('ПОСЛЕДНЕЕ: ' + got[got.length - 1].name, rx + 6, y + 15 + next.length * 20, UI.green, false); y += h; }
    if (tab === 3) {
      const inc = E.perSec(S) / (S.boost > 0 ? E.GUEST.mul : 1), ls = wrap(E.TUNE.pearlFree ? 'ЖЕМЧУГ ДАЮТ ДОСТИЖЕНИЯ, СОКРОВИЩА И ДНИ ПОДРЯД' : 'МИНУТЫ ПРЫЖКА ДАЮТ ДОСТИЖЕНИЯ, СОКРОВИЩА И ДНИ ПОДРЯД', rw - 12), hh = 16 + ls.length * 10;
      row(hh, false, 'shop'); text('ЛАВКА', rx + 6, y + 3, UI.gold, false); const pl = 'ЖЕМЧУГ ' + S.m.pearl; text(pl, rx + rw - 4 - textW(pl), y + 3, '#d8e6f2', false); ls.forEach((q, i) => text(q, rx + 6, y + 13 + i * 10, '#7f8a90', false)); y += hh;
      const item = (key, name, sub, cost, can, fn) => { row(27, can, key, fn); text(name, rx + 6, y + 3, UI.ink, false); text(sub, rx + 6, y + 14, UI.green, false); const c = cost ? cost + ' ЖЕМЧ.' : 'ДАРОМ'; text(c, rx + rw - 4 - textW(c), y + 14, can ? UI.gold : UI.bad, false); y += 27; };
      if (canBuy()) E.PACKS.forEach(p => { if (!p.n && S.m.noads) return; row(27, !adBusy, 'pk' + p.id, () => purchase(p)); text(p.name, rx + 6, y + 3, UI.ink, false); text(p.n ? '+' + p.n + ' ЖЕМЧУГА' : 'НАВСЕГДА', rx + 6, y + 14, UI.green, false); const c = prices[p.id] || p.votes + ' ' + plur(p.votes, 'ГОЛОС', 'ГОЛОСА', 'ГОЛОСОВ'); text(c, rx + rw - 4 - textW(c), y + 14, UI.gold, false); y += 27; });
      if (!canBuy()) { const ls = wrap('ПОКУПКА ЖЕМЧУГА ЗА ДЕНЬГИ РАБОТАЕТ, КОГДА ИГРА ОТКРЫТА НА ПЛОЩАДКЕ', rw - 12), hh = 6 + ls.length * 10; row(hh, false, 'nopay'); ls.forEach((q, i) => text(q, rx + 6, y + 3 + i * 10, '#7f8a90', false)); y += hh; }
      if (S.m.bank > 0) item('bank', 'ПРЫЖОК ИЗ ЗАПАСА: ' + S.m.bank + ' МИН', '+' + E.fmt(inc * S.m.bank * 60), 0, inc > 0 && !E.atShore(S), () => shopDone(E.jumpBank(S), 'ПРЫЖОК ВО ВРЕМЕНИ'));
      E.PEARL.jumps.forEach((j, i) => item('j' + i, 'ПРЫЖОК НА ' + j.h + (j.h === 1 ? ' ЧАС' : ' ЧАСА'), '+' + E.fmt(inc * j.h * 3600), j.cost, S.m.pearl >= j.cost && inc > 0 && !E.atShore(S), () => shopDone(E.jump(S, i), 'ПРЫЖОК ВО ВРЕМЕНИ НА ' + j.h + ' Ч')));
      if (S.cross > 0) item('skip', 'ДОПЛЫТЬ СРАЗУ', 'ПЕРЕХОД БЕЗ ОЖИДАНИЯ', E.PEARL.skip, S.m.pearl >= E.PEARL.skip, () => { if (E.skipCross(S)) { SND.disc(); save(true); } else SND.no(); });
      if (E.TUNE.pearlFree || canBuy() || Object.keys(S.m.towns).length) E.TOWNS.forEach(k => { const own = S.m.towns[k.id], on = S.m.town === k.id; row(27, own || (!k.gift && S.m.pearl >= k.cost), 'tw' + k.id, () => { if (E.setTown(S, on ? '' : k.id)) { SND.disc(); flash = 0.5; hop = 1; WORLD.setTown(S.m.town); save(true); } else SND.no(); }); text(k.name, rx + 6, y + 3, UI.ink, false); text(on ? 'НАДЕТ. НАЖМИ, ЧТОБЫ СНЯТЬ' : own ? 'КУПЛЕН. НАЖМИ, ЧТОБЫ НАДЕТЬ' : k.gift ? 'НАГРАДА ЗА ДНИ ПОДРЯД' : 'КРЫШИ И СТЕНЫ', rx + 6, y + 14, on ? UI.gold : own ? UI.green : '#7f8a90', false); if (!own && !k.gift) { const c = k.cost + ' ЖЕМЧ.'; text(c, rx + rw - 4 - textW(c), y + 14, S.m.pearl >= k.cost ? UI.gold : UI.bad, false); } y += 27; });
      if (E.TUNE.pearlFree || canBuy() || Object.keys(S.m.skins).length) E.SKINS.forEach(k => { const own = S.m.skins[k.id], on = S.m.skin === k.id; row(27, own || (!k.gift && S.m.pearl >= k.cost), 'sk' + k.id, () => { if (E.setSkin(S, on ? '' : k.id)) { SND.disc(); flash = 0.5; prebuild(); save(true); } else SND.no(); }); text(k.name, rx + 6, y + 3, UI.ink, false); text(on ? 'НАДЕТ. НАЖМИ, ЧТОБЫ СНЯТЬ' : own ? 'КУПЛЕН. НАЖМИ, ЧТОБЫ НАДЕТЬ' : k.gift ? 'НАГРАДА ЗА ДНИ ПОДРЯД' : 'ТОЛЬКО ВИД', rx + 6, y + 14, on ? UI.gold : own ? UI.green : '#7f8a90', false); if (!own && !k.gift) { const c = k.cost + ' ЖЕМЧ.'; text(c, rx + rw - 4 - textW(c), y + 14, S.m.pearl >= k.cost ? UI.gold : UI.bad, false); } y += 27; });
    }
    if (tab === 1) { // требования VK: связь с поддержкой и «рассказать друзьям»
      let hs = false, sup = ''; try { hs = Platform.hasShare; sup = Platform.support; } catch (e) { }
      if (hs) { row(27, true, 'share', () => { SND.ui(); Platform.share(); }); text('РАССКАЗАТЬ ДРУЗЬЯМ', rx + 6, y + 3, UI.ink, false); text('ПОЗВАТЬ ИХ НА ЧЕРЕПАХУ', rx + 6, y + 14, '#7f8a90', false); y += 27; }
      if (sup) { row(27, true, 'sup', () => { SND.ui(); try { window.open(sup, '_blank'); } catch (e) { } }); text('ПОДДЕРЖКА', rx + 6, y + 3, UI.ink, false); text('НАПИСАТЬ АВТОРУ ИГРЫ', rx + 6, y + 14, '#7f8a90', false); y += 27; }
    }
    if (tab === 2) { const n = Object.keys(S.m.mas).length, h = 17 + E.MASTERS.length * 20; row(h, false, 'mas'); text('МАСТЕРА ' + n + '/' + E.MASTERS.length, rx + 6, y + 3, n ? UI.gold : UI.dim, false);
      E.MASTERS.forEach((x, i) => { const lv = E.masLvl(S, x.id), yy = y + 14 + i * 20; if (lv) { text(x.name, rx + 6, yy, UI.ink, false); const l = 'УР. ' + lv; text(l, rx + rw - 4 - textW(l), yy, UI.gold, false); text(x.d + ' ×' + (lv + 1), rx + 6, yy + 9, UI.green, false); } else { text('???', rx + 6, yy, '#7f8a90', false); text(x.sea ? 'ЖДЁТ: ' + E.SEAS[x.sea].name : 'ПРИДЁТ ЗА ' + x.ach + ' ДОСТИЖЕНИЙ', rx + 6, yy + 9, '#7f8a90', false); } }); y += h; }
    g.restore();
    const total = y + scroll[tab] - y0; maxScroll[tab] = Math.max(0, total - lh); scroll[tab] = Math.max(0, Math.min(maxScroll[tab], scroll[tab]));
    if (maxScroll[tab] > 0) { const bh = Math.max(10, Math.round(lh * lh / total)); g.fillStyle = '#4f6b7a'; g.fillRect(P.x + P.w - 3, y0 + Math.round((lh - bh) * scroll[tab] / maxScroll[tab]), 2, bh); }
    void base; void tx;
  }

  // одна подсказка за раз, держится до выполнения
  function hint() {
    if (E.atShore(S) || story >= 0) return null;
    if (S.m.paths > 0 && !sawLeg && S.m.eggs >= 3) return 'ЕСТЬ ЯЙЦА: ЗАГЛЯНИ В НАСЛЕДИЕ';
    if (!own('hut')) { if (S.taps < 8) return 'ЖМИ НА МОРЕ: ЧЕРЕПАХА СОБИРАЕТ РАКУШКИ'; return S.shells >= 12 ? 'ПОСТАВЬ ХИЖИНУ: ЕЁ ЖИТЕЛИ НОСЯТ РАКУШКИ САМИ' : 'ЕЩЁ НЕМНОГО, И ХВАТИТ НА ХИЖИНУ'; }
    if (guest && !gotGuest && guest.x > 10 && guest.x < lay().W.ww - 10) return guest.big ? 'ЗОЛОТОЙ КИТ! ЖМИ НА НЕГО, ПОКА НЕ УПЛЫЛ' : 'ЗОЛОТАЯ РЫБА! ЖМИ НА НЕЁ, ПОКА НЕ УПЛЫЛА';
    if (chest && !gotChest && chest.y < lay().W.wh - 14) return 'ПО МОРЮ ПЛЫВЁТ СУНДУК: ЖМИ НА НЕГО';
    if (!sawUpg && upgrades().can.some(i => S.shells >= i.cost)) return 'ЗАГЛЯНИ В УЛУЧШЕНИЯ: ТАМ ЕСТЬ ЧТО КУПИТЬ';
    if (shown === 1 && E.total(S) >= 4) { if (growHintT < 0) growHintT = T; if (T - growHintT < 12) return 'ЧЕРЕПАХА ВЫРАСТЕТ, КОГДА ПОСТРОЕК СТАНЕТ ' + E.sizesOf(S)[1]; }
    return null;
  }

  function render() {
    if (!BOT) { const tr = E.trouble(S); SND.intensity && SND.intensity(E.atShore(S) ? 0.3 : S.cross > 0 ? 0.5 : 0.3 + (tr && tr.have < tr.need ? 0.35 : 0) + 0.3 * (S.heat || 0)); SND.music(E.atShore(S) ? E.SEAS.length - 1 : S.sea); }
    hits = []; const L = lay(), W = L.W;
    if (wbuf.width !== W.ww || wbuf.height !== W.wh) { wbuf.width = W.ww; wbuf.height = W.wh; wg = wbuf.getContext('2d'); wg.imageSmoothingEnabled = false; }
    const ug = g, uw = UW, uh = UH; g = wg; UW = W.ww; UH = W.wh; // мир рисуем в свой холст: у него своя величина точки
    WORLD.setTown(S.m.town);
    { const tr = E.trouble(S); WORLD.draw(S, T, { TX: W.TX, TY: W.TY, size: shown, bob, hop, nk: E.atShore(S) ? 0 : S.sea === 5 && !Q.has('day') ? 1 : nightK(T), V: { x: 0, y: 0, w: W.ww, h: W.wh }, sea: E.atShore(S) ? 0 : S.sea, live: (live = []), got: liveGot, mon: S.m.mon, folk: (folk = []), held: grab && grab.moved ? grab : null, drops, hitB: (bhit = []), bhop: bhopNow(), squint: T - bump < 0.12 && (S.heat || 0) > 0.6, shore: E.atShore(S), laid: S.laid, breed: S.m.breed, skin: S.m.skin, cross: S.cross > 0 || E.atShore(S), left: tr ? 1 - tr.have / tr.need : 0, scroll: dist }); }
    if (!E.atShore(S)) for (const q of live) if (!liveGot[q[3]]) { // то, что можно поймать, обведено бегущими искрами
      const k = Math.floor(T * 5), rx = q[2] + 4, ry = Math.round(q[2] * 0.55) + 3, cx = Math.round(q[0]), cy = Math.round(q[1]);
      g.fillStyle = `rgba(255,243,196,${(0.1 + 0.05 * Math.sin(T * 4)).toFixed(2)})`; for (let dy = -ry; dy <= ry; dy++) { const w = Math.round(rx * Math.sqrt(1 - (dy / ry) ** 2)); g.fillRect(cx - w, cy + dy, w * 2 + 1, 1); } // светлое пятно под живностью
      g.fillStyle = 'rgba(255,236,170,0.95)';
      for (let a = 0; a < 20; a++) { if ((a + k) % 4 === 0) continue; const an = a * 0.31416 + T * 0.9; g.fillRect(Math.round(cx + Math.cos(an) * rx), Math.round(cy + Math.sin(an) * ry), 1, 1); }
      g.fillStyle = '#ffffff'; g.fillRect(Math.round(q[0]) - 4 + (k % 4) * 3, Math.round(q[1]) - q[2] * 0.55 - 3 - (k % 2), 1, 1);
    }
    for (const i in drops) if (T - drops[i].t0 > 2.6) delete drops[i];
    if (chest) { if (E.seaRule(S).hide && !chest.ad && !chest.wave) g.globalAlpha = 0.3 + 0.15 * Math.sin(T * 1.7); const m = WORLD.chest(), x = Math.round(chest.x), y = Math.round(chest.y + Math.sin(T * 2.2) * 1.2), k = Math.floor(T * 4) % 4; g.fillStyle = 'rgba(214,236,240,0.7)'; g.fillRect(x - 5, y + 3, 10, 1); shd(m, x + 1, y + 2, 0.18); spr(m, x, y); g.fillStyle = '#fff3c4'; g.fillRect(x - 5 + k * 3, y - 8 - (k % 2) * 2, 1, 1); g.fillRect(x + 4 - k * 2, y - 5 + (k % 2), 1, 1); if (chest.ad) { const by = y - 20 - Math.round(Math.sin(T * 3) * 1.5); g.fillStyle = '#1c2a34'; g.fillRect(x - 6, by, 12, 11); g.fillStyle = UI.gold; g.fillRect(x - 6, by, 12, 1); g.fillRect(x - 6, by + 10, 12, 1); for (let i = 0; i < 4; i++) g.fillRect(x - 2 + i, by + 2 + i, 1, 7 - i * 2); } } g.globalAlpha = 1; // табличка со значком «смотреть»
    if (guest) drawGuest();
    for (const r of ripples) { const u = (T - r.t0) / 0.5, R = 3 + u * 11; g.fillStyle = `rgba(214,236,240,${(0.8 * (1 - u)).toFixed(2)})`; for (let a = 0; a < 6.28; a += 0.35) g.fillRect(Math.round(r.x + Math.cos(a) * R * 1.3), Math.round(r.y + Math.sin(a) * R), 1, 1); }
    for (const p of puffs) { g.fillStyle = p.col; const s = p.big ? 2 : 1; g.fillRect(Math.round(p.x), Math.round(p.y), s, s); }
    for (const f of floats) { const u = (T - f.t0) / 0.85; g.globalAlpha = Math.min(1, (1 - u) * 2.2); (f.gold ? textBig : text)(f.txt, Math.round(f.x - textW(f.txt) * (f.gold ? 1 : 0.5)), Math.round(f.y - u * 16 - (f.gold ? 8 : 0)), f.gold ? UI.gold : '#fff6dc'); g.globalAlpha = 1; }
    if (flash > 0) { g.fillStyle = `rgba(255,252,236,${(flash * 0.75).toFixed(2)})`; g.fillRect(0, 0, W.ww, W.wh); }
    g = ug; UW = uw; UH = uh; g.clearRect(0, 0, UW, UH);
    for (const f of flies) { const u = (T - f.t0) / 0.45; if (u < 0) continue; const k = u * u, hx = L.V.x + 9, hy = L.V.y + 11; ico(Math.round(f.x + (hx - f.x) * k) - 3, Math.round(f.y + (hy - f.y) * k - Math.sin(u * 3.14) * 14) - 3); }
    if (S.boost > 0) { const a = S.boost < 5 ? (Math.floor(T * 6) % 2 ? 0.9 : 0.3) : 0.75 + 0.2 * Math.sin(T * 6); g.fillStyle = `rgba(242,210,122,${a.toFixed(2)})`; g.fillRect(L.V.x, L.V.y, L.V.w, 2); g.fillRect(L.V.x, L.V.y + L.V.h - 2, L.V.w, 2); g.fillRect(L.V.x, L.V.y, 2, L.V.h); g.fillRect(L.V.x + L.V.w - 2, L.V.y, 2, L.V.h); }
    if (say) { const u = T - say.t0, p = toUI(L, W.TX + say.dx, W.TY + say.dy), w = textW(say.txt) + 8, ax = Math.round(p[0]), x = Math.max(L.V.x + 2, Math.min(L.V.x + L.V.w - w - 2, ax - Math.round(w / 2))), y = Math.max(L.V.y + 2, Math.round(p[1] - 16 - Math.min(1, u * 8) * 3)); g.globalAlpha = Math.max(0, Math.min(1, u * 6, (3.6 - u) * 4)); g.fillStyle = '#fbf7ea'; g.fillRect(x + 1, y, w - 2, 13); g.fillRect(x, y + 1, w, 11); g.fillRect(ax - 1, y + 13, 3, 2); g.fillRect(ax, y + 15, 1, 1); text(say.txt, x + 4, y + 3, '#2e2b28', false); g.globalAlpha = 1; }
    hud(L);
    const cx = L.V.x + L.V.w / 2; let lift = 0;
    if (E.atShore(S)) shoreCard(L);
    else if (S.cross > 0) { // в пути: куда и сколько осталось
      const n = E.nextSea(S), sec = Math.ceil(S.cross), lbl = 'ПЛЫВЁМ: ' + n.name + ' ' + Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0'), bw = textW(lbl) + 14, bx = Math.round(cx - bw / 2), yy = L.V.y + L.V.h - 27;
      panel(bx, yy, bw, 21, 0.8); text(lbl, bx + 7, yy + 4, UI.ink); g.fillStyle = 'rgba(16,26,34,0.85)'; g.fillRect(bx + 6, yy + 15, bw - 12, 3); g.fillStyle = UI.gold; g.fillRect(bx + 6, yy + 15, Math.round((bw - 12) * Math.max(0, 1 - S.cross / E.crossTime(S, n))), 3); lift = 26;
    } else if (E.sizeOk(S) && !E.canSail(S) && !molt) { // доросла, но беда держит
      const tr = E.trouble(S), ls = wrap('ЧТОБЫ ПЛЫТЬ ДАЛЬШЕ: ' + (tr.rel ? 'НОВЫЙ ' : '') + E.B[tr.fix].name + ' ' + tr.have + '/' + tr.need, L.V.w - 20), bw = Math.max(...ls.map(textW)) + 14, hh = ls.length * 10 + 7, yy = L.V.y + L.V.h - hh - 6;
      panel(Math.round(cx - bw / 2), yy, bw, hh, 0.8); centered(ls, cx, yy + 4, UI.bad); lift = hh + 6;
    } else if (E.canSail(S) && !molt) { const lbl = 'ПЛЫТЬ: ' + E.nextSea(S).name, bw = textW(lbl) + 18; btn(Math.round(cx - bw / 2), L.V.y + L.V.h - 26 + Math.round(Math.sin(T * 4)), bw, 18, lbl, doSail); lift = 26; }
    if (banner) { const big = !banner.small, ls = wrap(banner.b, L.V.w - 24), h = (big ? 22 : 14) + ls.length * 10 + 6, bw = Math.min(L.V.w - 8, Math.max(textW(banner.a) * (big ? 2 : 1), ...ls.map(textW)) + 18), y = E.atShore(S) ? L.V.y + (PORT ? 62 : 72) : L.V.y + L.V.h - h - 8 - lift, a = Math.min(1, (T - banner.t0) * 6); g.globalAlpha = a; panel(Math.round(cx - bw / 2), y, bw, h, 0.82); const y2 = centered([banner.a], cx, y + 5, UI.gold, big); centered(ls, cx, y2 + (big ? 0 : 2), UI.ink); g.globalAlpha = 1; }
    else { const h = hint(); if (h && !modal) { const ls = wrap(h, L.V.w - 20), bw = Math.max(...ls.map(textW)) + 14, y = L.V.y + L.V.h - 12 - lift - ls.length * 10 + Math.round(Math.sin(T * 3)); panel(Math.round(cx - bw / 2), y - 4, bw, ls.length * 10 + 7, 0.7); centered(ls, cx, y, UI.ink); } }
    drawPanel(L);
    if (story >= 0 && !modal) { // «История» при первом запуске
      hits = []; g.fillStyle = 'rgba(10,18,24,0.35)'; g.fillRect(0, 0, UW, UH);
      const w = Math.min(L.V.w - 12, 220), ls = wrap(STORY[story], w - 18), h = 18 + ls.length * 10 + 28, x = Math.round(cx - w / 2), y = L.V.y + L.V.h - h - 10;
      panel(x, y, w, h, 0.95, '28,42,52'); centered(ls, cx, y + 10, UI.ink); for (let i = 0; i < STORY.length; i++) { g.fillStyle = i === story ? UI.gold : '#4f6b7a'; g.fillRect(Math.round(cx) - 9 + i * 7, y + h - 29, 4, 2); }
      btn(Math.round(cx) - 36, y + h - 22, 72, 17, story < STORY.length - 1 ? 'ДАЛЬШЕ' : 'В ПУТЬ', () => { story = story < STORY.length - 1 ? story + 1 : -1; SND.ui(); });
    }
    if (cove && !modal) coveModal();
    if (modal && modal.ad) {
      hits = []; g.fillStyle = 'rgba(10,18,24,0.6)'; g.fillRect(0, 0, UW, UH);
      const w = Math.min(UW - 16, 200), h = 92, x = Math.round((UW - w) / 2), y = Math.round((UH - h) / 2), n = E.adChestPrize(S);
      panel(x, y, w, h, 0.96, '28,42,52'); centered(['СУНДУК ЗА ВИДЕО'], UW / 2, y + 9, UI.ink); centered(['ПОСМОТРИ РОЛИК И ЗАБЕРИ'], UW / 2, y + 21, UI.dim);
      const s = '+' + E.fmt(n), sw = textW(s) * 2 + 11; ico(Math.round(UW / 2 - sw / 2), y + 41); textBig(s, Math.round(UW / 2 - sw / 2) + 11, y + 38, UI.gold);
      btn(Math.round(UW / 2 - 84), y + 66, 76, 17, 'НЕ НАДО', () => { modal = null; SND.ui(); }, true, '#b9c4c9');
      btn(Math.round(UW / 2 + 8), y + 66, 76, 17, adBusy ? '...' : 'СМОТРЕТЬ', () => ad(() => { const v = E.adChestPrize(S); E.gain(S, v); modal = null; SND.coin(); SND.gold(); hop = 1; bq.push({ a: '+' + E.fmt(v), b: 'СУНДУК ЗА ВИДЕО', small: true }); save(); }));
    } else if (modal) {
      hits = []; g.fillStyle = 'rgba(10,18,24,0.6)'; g.fillRect(0, 0, UW, UH);
      const w = Math.min(UW - 16, 200), h = 92, x = Math.round((UW - w) / 2), y = Math.round((UH - h) / 2), mm = Math.floor(modal.away / 60), tm = mm >= 60 ? Math.floor(mm / 60) + ' Ч ' + (mm % 60) + ' МИН' : mm + ' МИН';
      panel(x, y, w, h, 0.96, '28,42,52'); centered(['ПОКА ТЕБЯ НЕ БЫЛО'], UW / 2, y + 9, UI.ink); centered([tm], UW / 2, y + 21, UI.dim);
      const s = '+' + E.fmt(modal.n), sw = textW(s) * 2 + 11; ico(Math.round(UW / 2 - sw / 2), y + 41); textBig(s, Math.round(UW / 2 - sw / 2) + 11, y + 38, UI.gold);
      btn(Math.round(UW / 2 - (hasAds() ? 84 : 38)), y + 66, 76, 17, 'ЗАБРАТЬ', () => { modal = null; SND.coin(); });
      if (hasAds()) btn(Math.round(UW / 2 + 8), y + 66, 76, 17, adBusy ? '...' : '×3 ЗА ВИДЕО', () => { const m = modal; ad(() => { E.gain(S, m.n * 2); modal = null; SND.coin(); SND.gold(); bq.push({ a: '+' + E.fmt(m.n * 3), b: 'ДОХОД ЗА ОТСУТСТВИЕ УТРОЕН', small: true }); save(); }); }, true, '#b9c4c9');
    }
    if (PROMO) { hits = []; g.clearRect(0, 0, UW, UH); const s = Q.get('promo') || ''; if (s) { const k = Math.max(1, Math.min(+Q.get('pk') || 2, Math.floor((UW - 12) / textW(s)))), w = textW(s) * k, x = Math.round((UW - w) / 2), y = Math.round(UH * (+Q.get('py') || 0.08)), c = mk(textW(s) + 2, 12), og = g; g = c.getContext('2d'); text(s, 1, 1, '#fff6dc'); g = og; g.imageSmoothingEnabled = false; g.drawImage(c, x - k, y - k, c.width * k, c.height * k); } }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; const sc = cv.width / UW;
    ctx.save(); ctx.beginPath(); ctx.rect(L.V.x * sc, L.V.y * sc, L.V.w * sc, L.V.h * sc); ctx.clip(); ctx.drawImage(wbuf, Math.round(L.V.x * sc), Math.round(L.V.y * sc), W.ww * W.pw, W.wh * W.pw); ctx.restore();
    ctx.drawImage(buf, 0, 0, cv.width, cv.height);
  }

  function models() { // ?models=1: все модели на одном листе
    g.fillStyle = '#28688e'; g.fillRect(0, 0, UW, UH);
    if (Q.get('models') === '2') { let x = 50; for (let s = 1; s <= 3; s++) { const m = WORLD.turtleModel(s), G = WORLD.geom(s); g.drawImage(m.img, x - G.cx + G.A, 120 - G.cy - (m.sz - 1)); x += G.A * 2 + 52; } present(); return; }
    E.BUILD.forEach((b, r) => { const y = 22 + r * (UH - 24) / E.BUILD.length; text(b.name, 4, y - 8, UI.ink); for (let v = 0; v < 4; v++) { const m = WORLD.bmodel(b.id, v), x = 110 + v * 70; shd(m, x, y); spr(m, x, y); } });
    present();
  }

  // ---------- ввод ----------
  let press = null;
  const find = p => { for (let i = hits.length - 1; i >= 0; i--) if (inR(p, hits[i])) return hits[i]; return null; };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); SND.init(); if (!ready || adBusy) return; const p = uiPt(e.clientX, e.clientY), h = find(p), L = lay();
    if (modal || cove || story >= 0) { if (h) h.fn(); return; }
    if (h || inR(p, L.P)) { press = { h, y: p.y, moved: false, sc: scroll[tab], inP: inR(p, L.P) }; return; }
    if (!E.atShore(S)) { const wx = (p.x - L.V.x) / L.W.K, wy = (p.y - L.V.y) / L.W.K, f = folk.find(q => Math.hypot(wx - q[0], wy - (q[1] - 3)) < 5); if (f) { grab = { i: f[2], x: wx, y: wy, sx: wx, sy: wy, px: p.x, py: p.y, moved: false }; return; } }
    tap(p.x, p.y);
  });
  const DROP_SAY = ['ЭЙ, ПОЛЕГЧЕ!', 'ПОСТАВЬ, ГДЕ ВЗЯЛ', 'ВЫСОКО!', 'Я САМ ДОЙДУ', 'ЕЩЁ РАЗОК!', 'У МЕНЯ ДЕЛА'], WET_SAY = ['БУЛЬК', 'ВОДА ХОЛОДНАЯ!', 'Я НЕ УМЕЮ ПЛАВАТЬ', 'ТЕПЕРЬ СУШИТЬСЯ'];
  function dropFolk(q) { // отпустили жителя: на панцире идёт обратно, в воде плюхается и вылезает у края
    const c = folk.c; if (!c) return; let dx = q.x - c[0], dy = q.y - c[1]; const r = Math.hypot(dx / c[2], dy / c[3]), W = lay().W, wet = r > 1;
    if (wet) { puffAt(q.x, q.y, 14, ['#d6ecf0', '#ffffff', '#8fd0e0'], 34); ripples.push({ x: q.x, y: q.y, t0: T }); SND.coin(); dx /= r; dy /= r; } else SND.ui();
    drops[q.i] = { x: dx, y: dy, t0: T }; const pool = wet ? WET_SAY : DROP_SAY; say = { txt: pool[Math.floor(Math.random() * pool.length)], dx: c[0] + dx - W.TX, dy: c[1] + dy - W.TY - 6, t0: T }; sayNext = T + 8;
  }
  addEventListener('pointermove', e => { if (grab) { const p = uiPt(e.clientX, e.clientY), L = lay(); grab.x = (p.x - L.V.x) / L.W.K; grab.y = (p.y - L.V.y) / L.W.K; if (Math.hypot(grab.x - grab.sx, grab.y - grab.sy) > 3) grab.moved = true; return; } if (!press) return; const p = uiPt(e.clientX, e.clientY), dy = p.y - press.y; if (Math.abs(dy) > 4) press.moved = true; if (press.moved && press.inP) scroll[tab] = Math.max(0, Math.min(maxScroll[tab], press.sc - dy)); });
  addEventListener('pointerup', () => { if (grab) { const q = grab; grab = null; if (adBusy) return; if (q.moved) dropFolk(q); else tap(q.px, q.py); return; } if (press && !press.moved && press.h && !adBusy) press.h.fn(); press = null; });
  addEventListener('pointercancel', () => { press = null; grab = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); scroll[tab] = Math.max(0, Math.min(maxScroll[tab], scroll[tab] + Math.sign(e.deltaY) * 28)); }, { passive: false });
  addEventListener('keydown', e => { if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat && ready && !adBusy && !modal && !cove && story < 0) { e.preventDefault(); SND.init(); const L = lay(); tap(...toUI(L, L.W.TX + (Math.random() * 30 - 15), L.W.TY + WORLD.geom(shown).B + 26)); } });
  addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => { SND.mute(document.hidden); if (document.hidden) save(true); });
  addEventListener('pagehide', () => save(true));

  // ---------- запуск ----------
  function frame(now) {
    const real = last ? (now - last) / 1000 : 0; last = now;
    if (adBusy) { last = 0; render(); requestAnimationFrame(frame); return; }
    update(Math.min(real, 0.05), real); render(); requestAnimationFrame(frame);
  }
  async function start() {
    resize();
    if (Q.has('models')) { onResize.push(models); models(); document.title = 'ok models'; return; }
    { const s = 'ЧЕРЕПАХА ПРОСЫПАЕТСЯ'; g.fillStyle = '#28688e'; g.fillRect(0, 0, UW, UH); g.fillStyle = '#2f7399'; for (let y = 6; y < UH; y += 14) for (let x = (y * 7) % 23; x < UW; x += 23) g.fillRect(x, y, 5, 1); text(s, Math.round((UW - textW(s)) / 2), Math.round(UH / 2) - 4, '#fbf7ea'); present(); }
    try { await Platform.connect(); } catch (e) { }
    try { E.TUNE.pearlFree = Platform.name !== 'vk'; } catch (e) { } // в VK валюта только за голоса: награды приходят минутами прыжка
    try { Platform.products().then(r => { prices = r || {}; }, () => { }); Platform.owned().then(L => { if ((L || []).includes('noads') && !S.m.noads) { S.m.noads = 1; save(true); } }, () => { }); } catch (e) { }
    try { Platform.onPause(p => { SND.mute(p); if (p) save(true); }); } catch (e) { }
    if (Q.has('demo')) demo(+Q.get('demo') || 1); else load(); if (BOT || PROMO || Q.has('nostory')) story = -1;
    shown = S.size; disp = S.shells; prebuild(); if (Q.has('weeks')) { for (let i = +Q.get('weeks') || 0; i > 0; i--) { const w = E.giveWeek(S); if (w && w.t === 'skin') S.m.skin = w.id; if (w && w.t === 'town') S.m.town = w.id; } } if (Q.has('streak') && tasksOn()) { S.m.streak = Math.max(0, (+Q.get('streak') || 1) - 1); S.m.day.k = today() - 1; E.dayRoll(S, today()); } if (Q.has('t')) T = +Q.get('t') || 0; if (Q.has('tab')) tab = Math.min(3, +Q.get('tab') || 0); if (Q.has('scroll')) { maxScroll[tab] = 1e4; scroll[tab] = +Q.get('scroll'); }
    ready = true; try { Platform.ready(); } catch (e) { }
    if (Q.has('adchest')) { const W = lay().W; chest = { ad: true, x: Math.round(W.ww * 0.2), y: W.wh - 40, vx: 0 }; chestNext = 1e9; if (Q.get('adchest') === '2') { chest = null; modal = { ad: true }; } }
    if (Q.has('guest') && !BOT) { const W = lay().W; guest = { x: Math.round(W.ww * 0.2), y0: W.wh - 30, y: W.wh - 30, dir: 1, big: S.sea >= 3, t0: 0 }; guestNext = 1e9; } // ?guest: гость стоит в кадре
    document.title = 'Черепаший город';
    if (Q.has('grow')) { S.own.hut = (S.own.hut || 0) + 40; S.size = E.sizeOf(E.total(S), S); molt = { t0: T, to: S.size }; const n = Math.round(+Q.get('grow') * 30); for (let i = 0; i < n; i++) update(1 / 30, 1 / 30); } // ?demo=1&grow=1.2: кадр роста
    if (BOT && Q.has('run')) { const n = Math.round(+Q.get('run') * 30); for (let i = 0; i < n; i++) { tapTimes = []; update(1 / 30, 1 / 30); if (i % 20 === 0) render(); } }
    requestAnimationFrame(frame);
  }
  start();
})();
