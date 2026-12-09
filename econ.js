'use strict';
// Экономика «Черепахи»: чистые функции без экрана. В браузере лежит в window.ECON, в node отдаётся через module.exports.
(function () {
  // ---------- числа ----------
  const UNITS = ['', 'тыс', 'млн', 'млрд', 'трлн'];
  function fmt(n) {
    if (!(n > 0)) return '0'; // ноль, отрицательное и NaN
    if (!Number.isFinite(n)) n = Number.MAX_VALUE;
    if (n < 1000) return String(Math.floor(n));
    let gr = Math.floor(Math.log10(n) / 3), v = n / Math.pow(10, gr * 3);
    if (v >= 1000) { gr++; v /= 1000; } else if (v < 1) { gr--; v *= 1000; } // погрешность логарифма
    const unit = gr < UNITS.length ? UNITS[gr] : String.fromCharCode(1072 + Math.floor((gr - 5) / 26) % 26) + String.fromCharCode(1072 + (gr - 5) % 26);
    const s = v < 100 ? String(Math.floor(v * 10 + 1e-9) / 10).replace('.', ',') : String(Math.floor(v + 1e-9));
    return s + ' ' + unit;
  }

  // ---------- постройки ----------
  // base: цена первой штуки, prod: ракушек в секунду с одной штуки, sea: с какого моря можно ставить
  const BUILD = [
    { id: 'hut', name: 'ХИЖИНА', base: 10, prod: 0.4 },
    { id: 'raft', name: 'РЫБАЦКИЙ ПЛОТ', base: 90, prod: 2.5 },
    { id: 'garden', name: 'ОГОРОД', base: 800, prod: 14 },
    { id: 'pier', name: 'ПРИЧАЛ', base: 7000, prod: 75 },
    { id: 'workshop', name: 'МАСТЕРСКАЯ', base: 60000, prod: 400 },
    { id: 'market', name: 'РЫНОК', base: 550000, prod: 2200 },
    { id: 'lighthouse', name: 'МАЯК', base: 5000000, prod: 12000 },
    { id: 'orchard', name: 'САД', base: 48000000, prod: 65000 },
    { id: 'pilot', name: 'ЛОЦМАНСКАЯ БАШНЯ', base: 430000000, prod: 120000, sea: 1 },
    { id: 'bath', name: 'БАНЯ', base: 5200000000000, prod: 110000000, from: 2 },
    { id: 'school', name: 'ШКОЛА', base: 2000000000000000, prod: 5900000000, from: 3 },
    { id: 'stove', name: 'ПЕЧЬ', base: 270000000000000, prod: 1250000000, sea: 3 },
    { id: 'breakw', name: 'ВОЛНОРЕЗ', base: 200000000000000000, prod: 120000000000, sea: 4 },
    { id: 'shipyard', name: 'ВЕРФЬ', base: 1500000000000000000, prod: 580000000000, from: 4 },
    { id: 'lamp', name: 'ФОНАРЬ', base: 160000000000000000000, prod: 13000000000000, sea: 5 },
  ];
  BUILD.push({ id: 'observatory', name: 'ОБСЕРВАТОРИЯ', base: 1.2e+21, prod: 61000000000000, from: 5 });
  const B = Object.fromEntries(BUILD.map(b => [b.id, b]));
  const GROW = 1.15;
  const cap = v => (Number.isFinite(v) ? v : Number.MAX_VALUE);
  // постройка от беды не дороже FIX_SEC секунд дохода, с которым игрок приплыл в море: кто рос дешёвыми домами, не упирается в стену
  const FIX_SEC = 150, FIXER = { pilot: 1, stove: 1, breakw: 1, lamp: 1 };
  // туман: маяки, поставленные уже в тумане, не дешевле S.fq (REL_SEC секунд дохода на входе), иначе старые дешёвые маяки снимают беду за секунды
  const REL_SEC = 12;
  function costS(S, id, owned, k = 1) { const sea = S && SEAS[S.sea]; if (sea && sea.rel && sea.fix === id && S.fq > 0) { let s = 0; for (let i = 0; i < k; i++) s += Math.max(Math.ceil(B[id].base * Math.pow(GROW, owned + i)), Math.ceil(S.fq * Math.pow(GROW, Math.max(0, owned - (S.fx0 || 0)) + i))); return cap(s); } const fb = S && S.fb && S.fb[id]; if (!fb || fb >= B[id].base) return cost(id, owned, k); let s = 0; for (let i = 0; i < k; i++) s += Math.ceil(fb * Math.pow(GROW, owned + i)); return cap(s); }
  function cost(id, owned, k = 1) { let s = 0; for (let i = 0; i < k; i++) s += Math.ceil(B[id].base * Math.pow(GROW, owned + i)); return cap(s); }

  // пороги: набрал столько штук вида, можно купить ×2 к нему
  const TIERS = [10, 25, 50, 100, 200, 300, 400];
  const TIER_K = [50, 500, 5000, 5e4, 5e5, 5e6, 5e7];
  const tierCost = (id, i) => B[id].base * TIER_K[i];

  // рост черепахи: общее число построек для размеров 1…8
  const SIZES = [0, 70, 235, 720, 980, 1080, 1950, 2650]; // подобрано по игроку, который скупает всё подряд (sim.mjs --greedy): он растёт быстрее всех
  const SIZE_MUL = 1.5;
  // каждой следующей черепахе для роста нужно больше построек: иначе с яйцами и наследием путь пролетал бы за 10 минут. Первый путь у игрока, который скупает всё подряд, около 70 минут, дальше 45 и около 40; время растёт от f очень круто, поэтому f взяты с запасом вниз
  const TUNE = { pearlFree: true, f: [1.04, 1.56, 1.896, 2.088, 2.212, 2.3], step: 0.03 }; // во сколько раз больше построек на пути 1, 2, 3…; дальше по step за путь
  const pathK = p => (p < TUNE.f.length ? TUNE.f[p] : TUNE.f[TUNE.f.length - 1] + TUNE.step * (p - TUNE.f.length + 1));
  const sizesOf = S => { const k = pathK((S && S.m && S.m.paths) || 0); return SIZES.map(x => Math.round(x * k)); };
  function sizeOf(total, S) { const Z = sizesOf(S); let s = 1; for (let i = 1; i < Z.length; i++) if (total >= Z[i]) s = i + 1; return s; }
  const total = S => BUILD.reduce((a, b) => a + (S.own[b.id] || 0), 0);
  // полоса «до роста»: сколько есть, сколько надо, с какого числа начался этот размер
  function growth(S) { const Z = sizesOf(S), have = total(S), sz = Math.max(S.size, sizeOf(have, S)); return sz >= Z.length ? { have, need: 0, from: Z[sz - 1] } : { have, need: Z[sz], from: Math.min(have, Z[sz - 1]) }; }

  // ---------- моря ----------
  // size: какого размера должна быть черепаха, чтобы приплыть; cross: секунд пути; k: во сколько раз беда режет доход;
  // fix и need: какая постройка и сколько штук снимают беду полностью (каждая штука снимает долю)
  const SEA_MUL = 3; // в каждом новом море ракушек больше
  const SEAS = [
    { id: 'lagoon', name: 'ТЁПЛАЯ ЛАГУНА', size: 1, cross: 0 },
    { id: 'reef', name: 'РИФЫ', size: 3, cross: 45, k: 0.5, fix: 'pilot', need: 8, rule: { tap: 1.5, txt: 'НА МЕЛИ ТАП СИЛЬНЕЕ В ПОЛТОРА РАЗА', say: ['НА МЕЛИ ТАПАЙ, ОНА ОТТАЛКИВАЕТСЯ!', 'ТАП ТУТ СИЛЬНЕЕ'] }, bad: 'МЕЛЬ', why: 'МЕЛЬ РЕЖЕТ ДОХОД ВДВОЕ. СТАВЬ ЛОЦМАНСКИЕ БАШНИ' },
    { id: 'fog', name: 'ТУМАННОЕ МОРЕ', size: 4, cross: 60, k: 0.4, fix: 'lighthouse', need: 12, rel: true, rule: { hide: true, chest: 2, txt: 'СУНДУКИ ПРЯЧУТСЯ В ТУМАНЕ, ЗАТО В НИХ ВДВОЕ БОЛЬШЕ', say: ['ТАМ В ТУМАНЕ ЧТО-ТО ПЛЫВЁТ', 'ГЛЯДИ В ОБА, СУНДУКИ ПРЯЧУТСЯ'] }, bad: 'ТУМАН', why: 'ЛОДКИ ТЕРЯЮТСЯ В ТУМАНЕ. СТАВЬ НОВЫЕ МАЯКИ' },
    { id: 'ice', name: 'ЛЕДЯНОЕ МОРЕ', size: 5, cross: 90, k: 0.35, fix: 'stove', need: 10, rule: { heat: 2, cool: 2, txt: 'РАЗГОН ДО ×2, НО ОСТЫВАЕТ ВДВОЕ БЫСТРЕЕ', say: ['НЕ ОСТАНАВЛИВАЙСЯ, ОСТЫНЕМ!', 'ТАПАЙ, ЧТОБ НЕ ЗАМЁРЗНУТЬ'] }, bad: 'ХОЛОД', why: 'ДОМА МЁРЗНУТ. СТАВЬ ПЕЧИ' },
    { id: 'storm', name: 'ШТОРМОВОЕ МОРЕ', size: 6, cross: 120, k: 0.3, fix: 'breakw', need: 12, rule: { rate: 2, txt: 'ВОЛНЫ ПРИНОСЯТ СУНДУКИ ВДВОЕ ЧАЩЕ', say: ['ВОЛНЫ НЕСУТ СУНДУКИ!', 'ЛОВИ, ЧТО ПРИБИЛО'] }, bad: 'ШТОРМ', why: 'ВЕТЕР ТРЕПЛЕТ ГОРОД. СТАВЬ ВОЛНОРЕЗЫ' },
    { id: 'night', name: 'НОЧНОЕ МОРЕ', size: 7, cross: 150, k: 0.25, fix: 'lamp', need: 15, rule: { gold: 0.06, txt: 'В ТЕМНОТЕ ЧАЩЕ ЗОЛОТОЙ ТАП', say: ['В ТЕМНОТЕ ЗОЛОТО БЛЕСТИТ', 'ТАПАЙ, ЗДЕСЬ ВЕЗЁТ'] }, bad: 'ТЬМА', why: 'ЗДЕСЬ ВСЕГДА НОЧЬ. СТАВЬ ФОНАРИ' },
    { id: 'shore', name: 'БЕРЕГ', size: 8, cross: 60, shore: true, why: 'ЗДЕСЬ ЧЕРЕПАХА РОДИЛАСЬ. ПОРА ОТЛОЖИТЬ ЯЙЦА' },
  ];
  const own = (S, id) => S.own[id] || 0;
  // правило моря поверх общих систем (ревью 09.12.2026): у каждого моря своя игра, а не только «поставь N штук»
  const seaRule = S => (SEAS[S.sea] && SEAS[S.sea].rule) || {};
  // беда текущего моря: { bad, why, fix, have, need, mul } или null. В пути беды нет.
  function trouble(S) {
    const sea = SEAS[S.sea]; if (!sea || !sea.fix || S.cross > 0) return null;
    const need = needOf(S, sea), have = Math.min(need, Math.max(0, own(S, sea.fix) - (sea.rel ? S.fx0 || 0 : 0))), left = 1 - have / need;
    return { bad: sea.bad, why: sea.why, fix: sea.fix, rel: !!sea.rel, have, need, mul: 1 - (1 - sea.k) * left };
  }
  const nextSea = S => SEAS[S.sea + 1] || null;
  const sizeOk = S => { const n = nextSea(S); return !!n && !(S.cross > 0) && S.size >= n.size; }; // доросла ли до следующего моря
  const canSail = S => { if (!sizeOk(S)) return false; const tr = trouble(S); return !tr || tr.have >= tr.need; }; // и беда снята
  const crossTime = (S, sea) => sea.cross * Math.pow(0.8, leg(S, 'lasty')) * (breedOf(S).cross || 1); // секунд пути с учётом наследия и породы
  const needOf = (S, sea) => Math.max(3, Math.ceil(sea.need * (1 - 0.1 * leg(S, 'njuh'))));
  const atShore = S => !!(SEAS[S.sea] && SEAS[S.sea].shore);
  function sail(S) { if (!canSail(S)) return false; S.cross = crossTime(S, nextSea(S)); return true; }
  // время идёт: возвращает true в тот шаг, когда приплыли
  // разгон: серия быстрых тапов усиливает тап, без тапов остывает
  const HEAT = { add: 0.03, cool: 0.06, mul: 0.5 };
  function heatTap(S) { S.heat = Math.min(1, (S.heat || 0) + HEAT.add); }
  function tick(S, dt) { if (!(dt > 0)) return false; if (S.boost > 0) S.boost = Math.max(0, S.boost - dt); if (S.heat > 0) S.heat = Math.max(0, S.heat - HEAT.cool * (seaRule(S).cool || 1) * dt); if (!(S.cross > 0)) return false; S.cross -= dt; if (S.cross > 0) return false; S.cross = 0; S.sea = Math.min(SEAS.length - 1, S.sea + 1); S.fx0 = SEAS[S.sea].rel ? own(S, SEAS[S.sea].fix) : 0; S.fq = SEAS[S.sea].rel ? perSec(S) / (S.boost > 0 ? GUEST.mul : 1) * REL_SEC : 0; { const fx = SEAS[S.sea].fix; if (FIXER[fx]) { const v = perSec(S) / (S.boost > 0 ? GUEST.mul : 1) * FIX_SEC; if (!S.fb) S.fb = {}; if (v > 0 && v < B[fx].base) S.fb[fx] = Math.max(1, v); else delete S.fb[fx]; } } return true; }

  // золотой гость: поймал, и весь доход ×7 на полминуты
  const GUEST = { mul: 7, time: 30 };
  const boostTime = S => (GUEST.time + 5 * leg(S, 'primanka')) * (breedOf(S).boost || 1);
  function startBoost(S) { S.boost = boostTime(S); }
  // сокровища: одно на море, лежат в сундуках, каждое даёт +10% навсегда
  const TRE_MUL = 1.1;
  const TREASURES = [
    { id: 'pearl', name: 'РОЗОВАЯ ЖЕМЧУЖИНА' }, { id: 'coral', name: 'КОРАЛЛОВАЯ ВЕТВЬ' }, { id: 'amber', name: 'ЯНТАРЬ' },
    { id: 'crystal', name: 'ЛЕДЯНОЙ КРИСТАЛЛ' }, { id: 'anchor', name: 'СТАРЫЙ ЯКОРЬ' }, { id: 'star', name: 'ЗВЕЗДА СО ДНА' },
  ];
  const treasures = S => TREASURES.reduce((a, x) => a + (S.tre[x.id] ? 1 : 0), 0);
  function findTreasure(S) { const x = TREASURES[S.sea]; if (!x || S.tre[x.id]) return null; S.tre[x.id] = 1; reward(S, PEARL.tre); return x; }

  // ---------- Берег: яйца, наследие, породы, Бухта (всё это переживает новый путь, лежит в S.m) ----------
  const meta0 = () => ({ eggs: 0, eggsAll: 0, paths: 0, leg: {}, breed: 'green', cove: [], ach: {}, mas: {}, cnt: { guest: 0, chest: 0 }, day: { k: 0, t: {}, got: {} }, streak: 0, pearl: 0, bank: 0, skins: {}, skin: '', towns: {}, town: '', noads: 0, weeks: 0, mon: 0 });
  // узлы наследия: max уровней, цена c * g^уровень яиц
  const LEGACY = [
    { id: 'kladka', name: 'БОЛЬШАЯ КЛАДКА', d: 'ВЕСЬ ДОХОД +25%', max: 10, c: 3, g: 1.5 },
    { id: 'zapas', name: 'ЗАПАС В ДОРОГУ', d: 'НОВЫЙ ПУТЬ НАЧИНАЕШЬ С РАКУШКАМИ, КАЖДЫЙ УРОВЕНЬ ×100', max: 5, c: 5, g: 3 },
    { id: 'lapa', name: 'ТЯЖЁЛАЯ ЛАПА', d: 'ТАП: ЕЩЁ +2% ДОХОДА В СЕКУНДУ', max: 5, c: 4, g: 2 },
    { id: 'lasty', name: 'СИЛЬНЫЕ ЛАСТЫ', d: 'ПЕРЕХОД МЕЖДУ МОРЯМИ НА 20% БЫСТРЕЕ', max: 5, c: 4, g: 2 },
    { id: 'njuh', name: 'МОРСКОЙ НЮХ', d: 'БЕДУ СНИМАЕТ НА 10% МЕНЬШЕ ПОСТРОЕК', max: 4, c: 8, g: 2.5 },
    { id: 'primanka', name: 'ПРИМАНКА', d: 'ЗОЛОТОЙ ЧАС НА 5 СЕКУНД ДОЛЬШЕ', max: 4, c: 6, g: 2 },
    { id: 'sunduk', name: 'ТОЛСТЫЕ СУНДУКИ', d: 'В СУНДУКАХ В ПОЛТОРА РАЗА БОЛЬШЕ', max: 4, c: 5, g: 2 },
    { id: 'son', name: 'КРЕПКИЙ СОН', d: 'ПОКА ТЕБЯ НЕТ, РАКУШКИ КОПЯТСЯ НА 2 ЧАСА ДОЛЬШЕ', max: 4, c: 6, g: 2 },
    // сток для яиц: остальное дерево выкупается к концу второго пути, дальше яйца копились без дела (ревью 09.12.2026)
    { id: 'krov', name: 'ДРЕВНЯЯ КРОВЬ', d: 'ВЕСЬ ДОХОД +10% ЗА КАЖДЫЙ УРОВЕНЬ', max: 99, c: 150, g: 1.25 },
  ];
  const LG = Object.fromEntries(LEGACY.map(x => [x.id, x]));
  const leg = (S, id) => (S.m && S.m.leg[id]) || 0;
  const legCost = (S, id) => Math.ceil(LG[id].c * Math.pow(LG[id].g, leg(S, id)));
  function buyLegacy(S, id) { const x = LG[id]; if (!x || leg(S, id) >= x.max) return false; const c = legCost(S, id); if (S.m.eggs < c) return false; S.m.eggs -= c; S.m.leg[id] = leg(S, id) + 1; return true; }
  // породы: after это сколько путей надо пройти, чтобы открылась
  const BREEDS = [
    { id: 'green', name: 'ЗЕЛЁНАЯ', d: 'ОБЫЧНАЯ ЧЕРЕПАХА. С НЕЁ ВСЁ НАЧАЛОСЬ', after: 0 },
    { id: 'fisher', name: 'РЫБАЧЬЯ', d: 'ПЛОТЫ И ПРИЧАЛЫ ×3', after: 1, mul: { raft: 3, pier: 3 } },
    { id: 'swift', name: 'БЫСТРАЯ', d: 'ПЕРЕХОД МЕЖДУ МОРЯМИ ВДВОЕ БЫСТРЕЕ', after: 2, cross: 0.5 },
    { id: 'big', name: 'БОЛЬШАЯ', d: 'РОЖДАЕТСЯ СРАЗУ ВТОРОГО РАЗМЕРА', after: 3, size: 2 },
    { id: 'gold', name: 'ЗОЛОТАЯ', d: 'ЗОЛОТОЙ ЧАС ВДВОЕ ДОЛЬШЕ, ЗОЛОТОЙ ТАП ЧАЩЕ', after: 4, boost: 2, gold: 0.05 },
    { id: 'old', name: 'ДРЕВНЯЯ', d: 'НА БЕРЕГУ ОТКЛАДЫВАЕТ В ПОЛТОРА РАЗА БОЛЬШЕ ЯИЦ', after: 5, eggs: 1.5 },
  ];
  const BR = Object.fromEntries(BREEDS.map(x => [x.id, x]));
  const breedOf = S => BR[S.m && S.m.breed] || BREEDS[0];
  const breedOpen = (S, id) => !!BR[id] && S.m.paths >= BR[id].after;
  // древние яйца: по одному за каждое сокровище и за каждую породу в Бухте; каждое делает обычные яйца сильнее
  const ancient = S => treasures(S) + new Set(S.m.cove.map(c => c.b)).size;
  const eggPower = S => 0.02 + 0.005 * ancient(S); // доля дохода за каждое яйцо, отложенное за всё время
  const COVE_MUL = 0.05; // каждая черепаха в Бухте
  const metaMul = S => (1 + S.m.eggsAll * eggPower(S)) * (1 + COVE_MUL * S.m.cove.length) * Math.pow(1.25, leg(S, 'kladka')) * (1 + 0.1 * leg(S, 'krov')) * (1 + ACH_MUL * achCount(S)) * (1 + MON_MUL[S.m.mon || 0]);
  // яйца за путь: от ракушек пути со спадом (степень 0,4)
  function eggsFor(S) { return Math.max(10, Math.floor(5 * Math.pow(Math.max(0, S.run) / 1.5e18, 0.4) * (breedOf(S).eggs || 1))); }
  function layEggs(S) {
    if (!atShore(S) || S.laid) return 0; const n = eggsFor(S);
    S.m.eggs += n; S.m.eggsAll += n; S.m.paths++; S.m.cove.push({ b: breedOf(S).id, t: Math.round(S.pt), n: total(S) }); if (S.m.cove.length > COVE_MAX) S.m.cove.shift(); S.laid = 1; for (const x of MASTERS) if (x.ach && masLvl(S, x.id)) masUp(S, x); return n;
  }
  const COVE_MAX = 60;
  const allBreeds = S => BREEDS.every(b => S.m.cove.some(c => c.b === b.id));
  function newPath(S, breed) { // новая черепаха: город и ракушки с нуля, наследие и сокровища остаются
    if (!S.laid || !breedOpen(S, breed)) return null;
    const N = newState(); N.m = S.m; N.m.breed = breed; N.tre = S.tre; N.earned = S.earned; N.t = S.t; N.ts = S.ts;
    N.size = BR[breed].size || 1; const z = leg(N, 'zapas'); if (z) N.shells = Math.pow(100, z) * 100; return N;
  }
  // ---------- достижения: каждое +1% ко всему доходу навсегда ----------
  const ACH = [], ach = (id, name, text, ok) => ACH.push({ id, name, text, ok });
  [[10, 'НОВОСЁЛЫ'], [50, 'ДЕРЕВНЯ'], [100, 'ПОСЁЛОК'], [250, 'ГОРОДОК'], [500, 'ГОРОД'], [1000, 'ТЕСНОВАТО'], [1500, 'МУРАВЕЙНИК'], [2000, 'СТОЛИЦА НА ПАНЦИРЕ']].forEach(([n, nm]) => ach('b' + n, nm, n + ' ПОСТРОЕК НА ПАНЦИРЕ', S => total(S) >= n));
  [[100, 'РАЗМЯЛСЯ'], [1000, 'НАБИЛ РУКУ'], [5000, 'ДЯТЕЛ'], [20000, 'ПАЛЕЦ-МОЛОТОК']].forEach(([n, nm]) => ach('t' + n, nm, n + ' ТАПОВ ЗА ПУТЬ', S => S.taps >= n));
  ['ПЕРВЫЙ ПЕРЕХОД', 'КАК В МОЛОКЕ', 'ЗУБ НА ЗУБ', 'КАЧАЕТ', 'ХОТЬ ГЛАЗ ВЫКОЛИ', 'ДОМА'].forEach((nm, i) => ach('s' + (i + 1), nm, 'ДОПЛЫТЬ: ' + SEAS[i + 1].name, S => S.sea >= i + 1));
  [[2, 'ПОДРОСЛА'], [4, 'ПОДРОСТОК'], [6, 'ВЕЛИКАНША'], [8, 'ОСТРОВ С ЛАСТАМИ']].forEach(([n, nm]) => ach('z' + n, nm, 'ЧЕРЕПАХА ' + n + ' РАЗМЕРА', S => S.size >= n));
  [[1, 'НАХОДКА'], [3, 'КЛАДОИСКАТЕЛЬ'], [6, 'ПОЛНЫЙ СУНДУК']].forEach(([n, nm]) => ach('r' + n, nm, 'СОКРОВИЩ МОРЕЙ: ' + n, S => treasures(S) >= n));
  [[1, 'ЗОЛОТАЯ РЫБКА'], [10, 'РЫБОЛОВ'], [50, 'ЗОЛОТЫЕ РУКИ']].forEach(([n, nm]) => ach('g' + n, nm, 'ПОЙМАНО ЗОЛОТЫХ ГОСТЕЙ: ' + n, S => S.m.cnt.guest >= n));
  [[5, 'ЧТО В ЯЩИКЕ'], [50, 'МОРСКОЙ СТАРЬЁВЩИК']].forEach(([n, nm]) => ach('c' + n, nm, 'ОТКРЫТО СУНДУКОВ: ' + n, S => S.m.cnt.chest >= n));
  [[1, 'ПЕРВАЯ КЛАДКА'], [3, 'ОПЫТНАЯ МАТЬ'], [6, 'ШЕСТЬ ДОРОГ'], [10, 'КРУГОСВЕТКА']].forEach(([n, nm]) => ach('p' + n, nm, 'ПРОЙДЕНО ПУТЕЙ: ' + n, S => S.m.paths >= n));
  [[2, 'ПАРА'], [4, 'КОМПАНИЯ'], [6, 'ВСЯ РОДНЯ']].forEach(([n, nm]) => ach('k' + n, nm, 'ПОРОД В БУХТЕ: ' + n, S => new Set(S.m.cove.map(c => c.b)).size >= n));
  const legSum = S => LEGACY.reduce((a, x) => a + leg(S, x.id), 0);
  [[5, 'СЕМЕЙНАЯ ПАМЯТЬ'], [20, 'РОДОВОЕ ГНЕЗДО'], [42, 'ВСЁ ПОМНЮ']].forEach(([n, nm]) => ach('l' + n, nm, 'УРОВНЕЙ НАСЛЕДИЯ: ' + n, S => legSum(S) >= n));
  ach('d10', 'ЛЮБОПЫТНЫЙ', '10 ОТКРЫТИЙ ЗА ПУТЬ', S => Object.keys(S.disc).length >= 10);
  ach('dall', 'ВСЕЗНАЙКА', 'ВСЕ ОТКРЫТИЯ ЗА ПУТЬ', S => Object.keys(S.disc).length >= DISC.length);
  ach('tier5', 'ДО ПОСЛЕДНЕГО ЭТАЖА', 'ВСЕ СЕМЬ ПОРОГОВ У ОДНОГО ВИДА', S => BUILD.some(b => (S.tiers[b.id] || 0) >= TIERS.length));
  const ACH_MUL = 0.01, achCount = S => ACH.reduce((a, x) => a + (S.m.ach[x.id] ? 1 : 0), 0);

  // ---------- мастера: жители с именами, удваивают свой вид построек; уровень растёт от повторов ----------
  const MAS_MAX = 5;
  const MASTERS = [
    { id: 'gosha', name: 'БОЦМАН ГОША', of: ['raft'], d: 'ПЛОТЫ', sea: 1 },
    { id: 'njura', name: 'БАБКА НЮРА', of: ['garden'], d: 'ОГОРОДЫ', sea: 2 },
    { id: 'foma', name: 'ПЛОТНИК ФОМА', of: ['workshop'], d: 'МАСТЕРСКИЕ', sea: 3 },
    { id: 'zina', name: 'ТОРГОВКА ЗИНА', of: ['market'], d: 'РЫНКИ', sea: 4 },
    { id: 'efim', name: 'СМОТРИТЕЛЬ ЕФИМ', of: ['lighthouse', 'lamp'], d: 'МАЯКИ И ФОНАРИ', sea: 5 },
    { id: 'pahom', name: 'ДЕД ПАХОМ', of: ['hut'], d: 'ХИЖИНЫ', sea: 6 },
    { id: 'varja', name: 'САДОВНИЦА ВАРЯ', of: ['orchard'], d: 'САДЫ', ach: 10 },
    { id: 'tihon', name: 'ЛОЦМАН ТИХОН', of: ['pier', 'pilot'], d: 'ПРИЧАЛЫ И БАШНИ', ach: 25 },
  ];
  const masLvl = (S, id) => S.m.mas[id] || 0;
  const masUp = (S, x) => { const lv = Math.min(MAS_MAX, masLvl(S, x.id) + 1); if (lv === masLvl(S, x.id)) return null; S.m.mas[x.id] = lv; return { m: x, lv }; };
  // приплыли в море: мастер этого моря приходит или растёт; { m, lv } или null
  function meetMaster(S) { const x = MASTERS.find(q => q.sea === S.sea); return x ? masUp(S, x) : null; }
  // проверка достижений: новые достижения и мастера за них
  function checkAch(S) {
    const got = [], mas = []; for (const a of ACH) if (!S.m.ach[a.id] && a.ok(S)) { S.m.ach[a.id] = 1; got.push(a); reward(S, PEARL.ach); }
    if (got.length) { const n = achCount(S); for (const x of MASTERS) if (x.ach && n >= x.ach && !masLvl(S, x.id)) mas.push(masUp(S, x)); }
    return { got, mas };
  }

  // ---------- задания дня: три штуки, счёт идёт сам, награда ракушками ----------
  const TASKS = [
    { id: 'taps', need: 300, text: 'СДЕЛАЙ 300 ТАПОВ' }, { id: 'build', need: 40, text: 'ПОСТАВЬ 40 ПОСТРОЕК' }, { id: 'chest', need: 3, text: 'ОТКРОЙ 3 СУНДУКА' },
    { id: 'guest', need: 1, text: 'ПОЙМАЙ ЗОЛОТОГО ГОСТЯ' }, { id: 'upg', need: 3, text: 'КУПИ 3 УЛУЧШЕНИЯ' },
  ];
  const dayTasks = k => { const skip = [k % TASKS.length, (k * 3 + 2) % TASKS.length]; if (skip[0] === skip[1]) skip[1] = (skip[1] + 1) % TASKS.length; return TASKS.filter((_, i) => !skip.includes(i)); };
  // новый день: новые задания; дни подряд считаются, пропуск обнуляет
  // подарок за дни подряд: шесть дней жемчуг и доход по нарастающей, на седьмой награда недели.
  // Награды недели идут по списку и остаются навсегда: постройка в центре панциря, панцири и облики города, которых нет в лавке.
  // Пропуск дня начинает неделю с первого дня, но уже полученное не отбирает и очередь наград не сбрасывает.
  const STREAK = [{ pearl: 1, min: 5 }, { pearl: 2, min: 10 }, { pearl: 3, min: 20 }, { pearl: 4, min: 30 }, { pearl: 5, min: 60 }, { pearl: 5, min: 120 }, { pearl: 8, min: 60, week: 1 }];
  const WEEK_GIFTS = [
    { t: 'mon', lv: 1, name: 'ФОНТАН', d: 'ВСТАЛ ВМЕСТО КОЛОДЦА. ВЕСЬ ДОХОД +5%' },
    { t: 'skin', id: 'sunset', name: 'ЗАКАТНЫЙ ПАНЦИРЬ', d: 'ТАКОГО НЕТ В ЛАВКЕ. НАДЕНЬ ЕГО ТАМ' },
    { t: 'town', id: 'sea', name: 'БИРЮЗОВЫЙ ГОРОД', d: 'ТАКОГО НЕТ В ЛАВКЕ. НАДЕНЬ ЕГО ТАМ' },
    { t: 'mon', lv: 2, name: 'СТАТУЯ ЧЕРЕПАХИ', d: 'ВСТАЛА ВМЕСТО ФОНТАНА. ВЕСЬ ДОХОД +10%' },
    { t: 'skin', id: 'emerald', name: 'ИЗУМРУДНЫЙ ПАНЦИРЬ', d: 'ТАКОГО НЕТ В ЛАВКЕ. НАДЕНЬ ЕГО ТАМ' },
    { t: 'town', id: 'gilt', name: 'ЗОЛОТОЙ ГОРОД', d: 'ТАКОГО НЕТ В ЛАВКЕ. НАДЕНЬ ЕГО ТАМ' },
    { t: 'mon', lv: 3, name: 'ЗОЛОТАЯ ЧЕРЕПАХА', d: 'СТАТУЯ СТАЛА ЗОЛОТОЙ. ВЕСЬ ДОХОД +15%' },
  ];
  const MON_MUL = [0, 0.05, 0.1, 0.15], WEEK_PEARL = 7; // когда награды кончились, седьмой день даёт ещё жемчуг
  const streakAt = n => STREAK[(Math.max(1, n) - 1) % STREAK.length];
  const weekGift = S => WEEK_GIFTS[S.m.weeks] || null; // что ждёт на ближайший седьмой день
  function giveWeek(S) { const w = weekGift(S); if (!w) { reward(S, WEEK_PEARL); return null; } S.m.weeks++; if (w.t === 'mon') S.m.mon = Math.max(S.m.mon, w.lv); else if (w.t === 'skin') S.m.skins[w.id] = 1; else S.m.towns[w.id] = 1; return w; }
  // возвращает подарок дня { n, pearl, min, shells, week, gift } или false, если день тот же
  function dayRoll(S, k) { const d = S.m.day; if (!(k > d.k)) return false; S.m.streak = k === d.k + 1 ? S.m.streak + 1 : 1; S.m.day = { k, t: {}, got: {} }; const r = streakAt(S.m.streak), sh = atShore(S) ? 0 : cap(Math.max(100, perSec(S) / (S.boost > 0 ? GUEST.mul : 1) * r.min * 60)); gain(S, sh); reward(S, r.pearl); const gift = r.week ? giveWeek(S) : null; return { n: S.m.streak, pearl: r.pearl, min: r.min, shells: sh, week: !!r.week, gift }; }
  const tasksOf = S => (S.m.day.k ? dayTasks(S.m.day.k) : []).map(x => { const have = Math.min(x.need, S.m.day.t[x.id] || 0); return { id: x.id, text: x.text, have, need: x.need, done: have >= x.need, got: !!S.m.day.got[x.id] }; });
  // что-то случилось: тап, постройка, сундук, гость, улучшение
  function note(S, id, n = 1) { if (id in S.m.cnt) S.m.cnt[id] += n; if (S.m.day.k) S.m.day.t[id] = (S.m.day.t[id] || 0) + n; }
  const taskPrize = S => Math.max(100, perSec(S) / (S.boost > 0 ? GUEST.mul : 1) * 120); // две минуты дохода
  function claimTask(S, id, mult = 1) { const x = tasksOf(S).find(q => q.id === id); if (!x || !x.done || x.got) return 0; const n = taskPrize(S) * mult; S.m.day.got[id] = 1; gain(S, n); return n; }

  // ---------- жемчуг: вторая валюта. На рост, моря и яйца не тратится ----------
  // TUNE.pearlFree: на Пикабу жемчуг капает бесплатно; в VK валюту можно давать только за голоса, там те же награды приходят минутами прыжка во времени
  const PEARL = { ach: 1, tre: 3, streakMax: 5, skip: 2, jumps: [{ h: 1, cost: 5 }, { h: 4, cost: 15 }], bankMin: 12 };
  function reward(S, n) { if (!(n > 0)) return; if (TUNE.pearlFree) S.m.pearl += n; else S.m.bank += n * PEARL.bankMin; }
  const baseInc = S => perSec(S) / (S.boost > 0 ? GUEST.mul : 1);
  // прыжок во времени: доход за h часов сразу. i это номер из PEARL.jumps
  function jump(S, i) { const j = PEARL.jumps[i]; if (!j || S.m.pearl < j.cost || atShore(S) || !(perSec(S) > 0)) return 0; S.m.pearl -= j.cost; const n = cap(baseInc(S) * j.h * 3600); gain(S, n); return n; }
  // запас минут прыжка (VK): тратится весь сразу
  function jumpBank(S) { if (!(S.m.bank > 0) || atShore(S) || !(perSec(S) > 0)) return 0; const n = cap(baseInc(S) * S.m.bank * 60); S.m.bank = 0; gain(S, n); return n; }
  // покупки за деньги: цена в голосах VK тут, на Пикабу цены в рублях заводятся в Студии с теми же id
  const PACKS = [{ id: 'pearl_s', name: 'ГОРСТЬ ЖЕМЧУГА', n: 30, votes: 3 }, { id: 'pearl_m', name: 'МЕШОЧЕК ЖЕМЧУГА', n: 80, votes: 7 }, { id: 'pearl_l', name: 'ЛАРЕЦ ЖЕМЧУГА', n: 200, votes: 15 }];
  function grant(S, id) { const p = PACKS.find(x => x.id === id); if (!p) return false; if (p.n) S.m.pearl += p.n; else S.m.noads = 1; return true; }
  const AD_CHEST = 300, adChestPrize = S => Math.max(200, perSec(S) / (S.boost > 0 ? GUEST.mul : 1) * AD_CHEST); // сундук за видео: пять минут дохода
  // скины панциря: только вид, на доход не влияют
  const SKINS = [{ id: 'coral', name: 'КОРАЛЛОВЫЙ ПАНЦИРЬ', cost: 20 }, { id: 'night', name: 'НОЧНОЙ ПАНЦИРЬ', cost: 30 }, { id: 'pearl', name: 'ЖЕМЧУЖНЫЙ ПАНЦИРЬ', cost: 45 }, { id: 'sunset', name: 'ЗАКАТНЫЙ ПАНЦИРЬ', gift: 1 }, { id: 'emerald', name: 'ИЗУМРУДНЫЙ ПАНЦИРЬ', gift: 1 }]; // gift: не продаётся, только награда недели
  const TOWNS = [{ id: 'white', name: 'БЕЛЫЙ ГОРОД', cost: 25 }, { id: 'tile', name: 'ЧЕРЕПИЧНЫЙ ГОРОД', cost: 25 }, { id: 'fest', name: 'ПРАЗДНИЧНЫЙ ГОРОД', cost: 40 }, { id: 'sea', name: 'БИРЮЗОВЫЙ ГОРОД', gift: 1 }, { id: 'gilt', name: 'ЗОЛОТОЙ ГОРОД', gift: 1 }]; // облик домов, только вид
  function setTown(S, id) { if (!id) { S.m.town = ''; return true; } const k = TOWNS.find(x => x.id === id); if (!k) return false; if (!S.m.towns[id]) { if (k.gift || S.m.pearl < k.cost) return false; S.m.pearl -= k.cost; S.m.towns[id] = 1; } S.m.town = id; return true; }
  function setSkin(S, id) { if (!id) { S.m.skin = ''; return true; } const k = SKINS.find(x => x.id === id); if (!k) return false; if (!S.m.skins[id]) { if (k.gift || S.m.pearl < k.cost) return false; S.m.pearl -= k.cost; S.m.skins[id] = 1; } S.m.skin = id; return true; }
  function skipCross(S) { if (!(S.cross > 0) || S.m.pearl < PEARL.skip) return false; S.m.pearl -= PEARL.skip; S.cross = 0.001; return true; }

  const chestMul = S => Math.pow(1.5, leg(S, 'sunduk')) * (seaRule(S).chest || 1);
  const offlineMax = S => OFFLINE_MAX + 7200 * leg(S, 'son');

  // ---------- открытия ----------
  const DISC = [
    { id: 'grjadki', name: 'ГРЯДКИ', cost: 250, need: S => own(S, 'hut') >= 5, needText: '5 ХИЖИН', eff: { unlock: 'garden' }, d: 'НОВОЕ: ОГОРОДЫ' },
    { id: 'seti', name: 'СЕТИ', cost: 700, need: S => own(S, 'raft') >= 5, needText: '5 ПЛОТОВ', eff: { mul: { raft: 2 } }, d: 'ПЛОТЫ ×2' },
    { id: 'ladoni', name: 'КРЕПКИЕ ЛАДОНИ', cost: 150, need: S => own(S, 'hut') >= 3, needText: '3 ХИЖИНЫ', eff: { tapPct: 0.03 }, d: 'ТАП: ЕЩЁ +3% ДОХОДА В СЕКУНДУ' },
    { id: 'svai', name: 'СВАИ', cost: 3000, need: S => own(S, 'raft') >= 10, needText: '10 ПЛОТОВ', eff: { unlock: 'pier' }, d: 'НОВОЕ: ПРИЧАЛЫ' },
    { id: 'motyga', name: 'МОТЫГА', cost: 6000, need: S => own(S, 'garden') >= 5, needText: '5 ОГОРОДОВ', eff: { mul: { garden: 2 } }, d: 'ОГОРОДЫ ×2' },
    { id: 'pesni', name: 'ПЕСНИ У КОСТРА', cost: 4000, need: S => own(S, 'hut') >= 25, needText: '25 ХИЖИН', eff: { all: 1.5 }, d: 'ВЕСЬ ДОХОД ×1,5' },
    { id: 'udacha', name: 'УДАЧА', cost: 2000, need: S => S.taps >= 150, needText: '150 ТАПОВ', eff: { gold: 0.02 }, d: 'ИНОГДА ТАП ×10' },
    { id: 'instr', name: 'ИНСТРУМЕНТЫ', cost: 30000, need: S => own(S, 'garden') >= 5 && own(S, 'pier') >= 1, needText: '5 ОГОРОДОВ И ПРИЧАЛ', eff: { unlock: 'workshop' }, d: 'НОВОЕ: МАСТЕРСКИЕ' },
    { id: 'lodki', name: 'ЛОДКИ', cost: 60000, need: S => own(S, 'pier') >= 10, needText: '10 ПРИЧАЛОВ', eff: { mul: { pier: 2 } }, d: 'ПРИЧАЛЫ ×2' },
    { id: 'torg', name: 'ТОРГОВЛЯ', cost: 300000, need: S => own(S, 'pier') >= 3 && own(S, 'workshop') >= 1, needText: '3 ПРИЧАЛА И МАСТЕРСКАЯ', eff: { unlock: 'market' }, d: 'НОВОЕ: РЫНКИ' },
    { id: 'bashnja', name: 'ОГОНЬ НА БАШНЕ', cost: 3000000, need: S => own(S, 'market') >= 3, needText: '3 РЫНКА', eff: { unlock: 'lighthouse' }, d: 'НОВОЕ: МАЯКИ' },
    { id: 'kraski', name: 'КРАСКИ', cost: 5000000, need: S => own(S, 'market') >= 10, needText: '10 РЫНКОВ', eff: { mul: { market: 2 } }, d: 'РЫНКИ ×2' },
    { id: 'sazhency', name: 'САЖЕНЦЫ', cost: 30000000, need: S => own(S, 'lighthouse') >= 1 && S.size >= 2, needText: 'МАЯК И ЧЕРЕПАХА 2 РАЗМЕРА', eff: { unlock: 'orchard' }, d: 'НОВОЕ: САДЫ' },
    { id: 'techenija', name: 'КАРТА ТЕЧЕНИЙ', cost: 20000000, need: S => S.size >= 3, needText: 'ЧЕРЕПАХА 3 РАЗМЕРА', eff: { all: 2 }, d: 'ВЕСЬ ДОХОД ×2' },
    { id: 'mozoli', name: 'МОЗОЛИ', cost: 2e6, need: S => S.taps >= 1000, needText: '1000 ТАПОВ', eff: { tapPct: 0.03 }, d: 'ТАП: ЕЩЁ +3% ДОХОДА В СЕКУНДУ' },
    // рифы
    { id: 'locija', name: 'ЛОЦИЯ', cost: 2100000000, need: S => own(S, 'pilot') >= 3, needText: '3 ЛОЦМАНСКИЕ БАШНИ', eff: { all: 1.5 }, d: 'ВЕСЬ ДОХОД ×1,5' },
    { id: 'busy', name: 'КОРАЛЛОВЫЕ БУСЫ', cost: 5400000000, need: S => S.sea >= 1 && own(S, 'market') >= 25, needText: 'РИФЫ И 25 РЫНКОВ', eff: { mul: { market: 3 } }, d: 'РЫНКИ ×3' },
    // туман
    { id: 'rog', name: 'ТУМАННЫЙ РОГ', cost: 2100000000000, need: S => S.sea >= 2 && own(S, 'lighthouse') >= 8, needText: 'ТУМАННОЕ МОРЕ И 8 МАЯКОВ', eff: { mul: { lighthouse: 3 } }, d: 'МАЯКИ ×3' },
    { id: 'kompas', name: 'КОМПАС', cost: 6900000000000, need: S => S.sea >= 2 && own(S, 'pilot') >= 15, needText: 'ТУМАННОЕ МОРЕ И 15 БАШЕН', eff: { all: 1.5 }, d: 'ВЕСЬ ДОХОД ×1,5' },
    { id: 'ritm', name: 'РИТМ', cost: 4300000000000, need: S => S.taps >= 4000, needText: '4000 ТАПОВ', eff: { tapPct: 0.04 }, d: 'ТАП: ЕЩЁ +4% ДОХОДА В СЕКУНДУ' },
    // лёд
    { id: 'venik', name: 'БЕРЁЗОВЫЕ ВЕНИКИ', cost: 2600000000000, need: S => S.sea >= 2 && own(S, 'orchard') >= 10, needText: 'ТУМАННОЕ МОРЕ И 10 САДОВ', eff: { unlock: 'bath' }, d: 'НОВОЕ: БАНИ' },
    { id: 'bukvar', name: 'БУКВАРЬ', cost: 1350000000000000, need: S => S.sea >= 3 && own(S, 'bath') >= 5, needText: 'ЛЕДЯНОЕ МОРЕ И 5 БАНЬ', eff: { unlock: 'school' }, d: 'НОВОЕ: ШКОЛЫ' },
    { id: 'stapel', name: 'СТАПЕЛЬ', cost: 1000000000000000000, need: S => S.sea >= 4 && own(S, 'pier') >= 40, needText: 'ШТОРМОВОЕ МОРЕ И 40 ПРИЧАЛОВ', eff: { unlock: 'shipyard' }, d: 'НОВОЕ: ВЕРФИ' },
    { id: 'teleskop', name: 'ТЕЛЕСКОП', cost: 790000000000000000000, need: S => S.sea >= 5 && own(S, 'school') >= 10, needText: 'НОЧНОЕ МОРЕ И 10 ШКОЛ', eff: { unlock: 'observatory' }, d: 'НОВОЕ: ОБСЕРВАТОРИИ' },
    { id: 'tulupy', name: 'ТУЛУПЫ', cost: 1700000000000000, need: S => own(S, 'stove') >= 3, needText: '3 ПЕЧИ', eff: { all: 1.5 }, d: 'ВЕСЬ ДОХОД ×1,5' },
    { id: 'prorub', name: 'ПРОРУБЬ', cost: 4000000000000000, need: S => S.sea >= 3 && own(S, 'raft') >= 60, needText: 'ЛЕДЯНОЕ МОРЕ И 60 ПЛОТОВ', eff: { mul: { raft: 5, pier: 3 } }, d: 'ПЛОТЫ ×5, ПРИЧАЛЫ ×3' },
    // шторм
    { id: 'jakorja', name: 'ЯКОРЯ', cost: 1300000000000000000, need: S => own(S, 'breakw') >= 3, needText: '3 ВОЛНОРЕЗА', eff: { all: 1.5 }, d: 'ВЕСЬ ДОХОД ×1,5' },
    { id: 'parusa', name: 'ШТОРМОВЫЕ ПАРУСА', cost: 3000000000000000000, need: S => S.sea >= 4 && own(S, 'stove') >= 20, needText: 'ШТОРМОВОЕ МОРЕ И 20 ПЕЧЕЙ', eff: { mul: { stove: 3 } }, d: 'ПЕЧИ ×3' },
    // ночь
    { id: 'svetljaki', name: 'СВЕТЛЯЧКИ', cost: 990000000000000000000, need: S => own(S, 'lamp') >= 3, needText: '3 ФОНАРЯ', eff: { all: 2 }, d: 'ВЕСЬ ДОХОД ×2' },
    { id: 'zvezdy', name: 'ЗВЁЗДНАЯ КАРТА', cost: 6e+21, need: S => own(S, 'lamp') >= 15, needText: '15 ФОНАРЕЙ', eff: { all: 2 }, d: 'ВЕСЬ ДОХОД ×2' },
  ];
  const D = Object.fromEntries(DISC.map(d => [d.id, d]));

  // ---------- состояние ----------
  const newState = () => ({ v: 1, shells: 0, earned: 0, taps: 0, own: {}, tiers: {}, disc: {}, tre: {}, boost: 0, size: 1, sea: 0, cross: 0, fb: {}, fx0: 0, fq: 0, t: 0, ts: 0, run: 0, pt: 0, laid: 0, m: meta0() });
  function allMul(S) {
    if (atShore(S)) return 0; // на Берегу город отдыхает
    let m = Math.pow(SIZE_MUL, S.size - 1) * Math.pow(SEA_MUL, S.sea) * metaMul(S);
    for (const id in S.disc) { const e = D[id] && D[id].eff; if (e && e.all) m *= e.all; }
    m *= Math.pow(TRE_MUL, treasures(S)); if (S.boost > 0) m *= GUEST.mul;
    const tr = trouble(S); if (tr) m *= tr.mul; return m;
  }
  function mulOf(S, id) { let m = Math.pow(2, S.tiers[id] || 0); const bm = breedOf(S).mul; if (bm && bm[id]) m *= bm[id]; for (const x of MASTERS) if (S.m.mas[x.id] && x.of.includes(id)) m *= 1 + S.m.mas[x.id]; for (const k in S.disc) { const e = D[k] && D[k].eff; if (e && e.mul && e.mul[id]) m *= e.mul[id]; } return m; }
  const prodOf = (S, id) => cap(own(S, id) * B[id].prod * mulOf(S, id) * allMul(S)); // доход всех штук одного вида
  function perSec(S) { let s = 0; for (const b of BUILD) s += prodOf(S, b.id); return cap(s); }
  const TAP_PCT = 0.02; // тап всегда даёт 2% дохода в секунду сверх единицы
  function tapValue(S) { let pct = TAP_PCT + 0.02 * leg(S, 'lapa'); for (const id in S.disc) { const e = D[id] && D[id].eff; if (e && e.tapPct) pct += e.tapPct; } const r = seaRule(S); return cap((1 + pct * perSec(S)) * (1 + HEAT.mul * (r.heat || 1) * (S.heat || 0)) * (r.tap || 1)); }
  function goldChance(S) { let c = (breedOf(S).gold || 0) + (seaRule(S).gold || 0); for (const id in S.disc) { const e = D[id] && D[id].eff; if (e && e.gold) c += e.gold; } return c; }
  function available(S) {
    const a = ['hut', 'raft']; for (const d of DISC) if (S.disc[d.id] && d.eff.unlock) a.push(d.eff.unlock);
    for (const b of BUILD) if (b.sea && S.sea >= b.sea) a.push(b.id);
    return BUILD.map(b => b.id).filter(id => a.includes(id));
  }
  function gain(S, n) { if (!(n > 0)) return; S.shells = cap(S.shells + n); S.earned = cap(S.earned + n); S.run = cap(S.run + n); }

  function buy(S, id) {
    if (!B[id] || !available(S).includes(id)) return false;
    const c = costS(S, id, own(S, id)); if (S.shells < c) return false;
    S.shells -= c; S.own[id] = own(S, id) + 1; S.size = Math.max(S.size, sizeOf(total(S), S)); note(S, 'build'); return true;
  }
  // следующий порог вида: { i, at, cost } или null, если все взяты
  function nextTier(S, id) { const i = S.tiers[id] || 0; return i < TIERS.length ? { i, at: TIERS[i], cost: tierCost(id, i) } : null; }
  function buyTier(S, id) {
    const t = B[id] && nextTier(S, id); if (!t || own(S, id) < t.at || S.shells < t.cost) return false;
    S.shells -= t.cost; S.tiers[id] = t.i + 1; note(S, 'upg'); return true;
  }
  function buyDisc(S, id) {
    const d = D[id]; if (!d || S.disc[id] || !d.need(S) || S.shells < d.cost) return false;
    S.shells -= d.cost; S.disc[id] = 1; note(S, 'upg'); return true;
  }

  // ракушки за время без игры: не больше 8 часов, часы назад дают ноль
  const OFFLINE_MAX = 8 * 3600;
  function offline(S, nowMs) { const dt = (nowMs - S.ts) / 1000; if (!(dt > 0)) return 0; return cap(perSec(S) * Math.min(offlineMax(S), dt)); }

  // ---------- сохранение ----------
  const pack = S => JSON.stringify(S);
  const num = v => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  function unpack(str) {
    let o; try { o = JSON.parse(str); } catch (e) { return null; }
    if (!o || typeof o !== 'object' || o.v !== 1) return null;
    for (const k of ['shells', 'earned', 'taps', 't', 'ts']) if (!num(o[k])) return null;
    const S = newState(); S.shells = o.shells; S.earned = o.earned; S.taps = o.taps; S.t = o.t; S.ts = o.ts;
    const src = (v) => (v && typeof v === 'object' ? v : {});
    for (const [k, v] of Object.entries(src(o.own))) { if (!B[k]) continue; if (!num(v) || v !== Math.floor(v)) return null; S.own[k] = v; }
    for (const [k, v] of Object.entries(src(o.tiers))) { if (!B[k]) continue; if (!num(v) || v !== Math.floor(v) || v > TIERS.length) return null; S.tiers[k] = v; }
    for (const k of Object.keys(src(o.disc))) if (D[k]) S.disc[k] = 1;
    for (const x of TREASURES) if (src(o.tre)[x.id]) S.tre[x.id] = 1;
    S.sea = num(o.sea) ? Math.min(SEAS.length - 1, Math.floor(o.sea)) : 0; // старые сохранения без морей
    S.cross = num(o.cross) && S.sea < SEAS.length - 1 ? Math.min(SEAS[S.sea + 1].cross, o.cross) : 0;
    for (const [k, v] of Object.entries(src(o.fb))) if (FIXER[k] && num(v) && v > 0 && v < B[k].base) S.fb[k] = v;
    S.fx0 = num(o.fx0) && SEAS[S.sea].rel ? Math.min(Math.floor(o.fx0), own(S, SEAS[S.sea].fix)) : 0;
    S.fq = num(o.fq) && SEAS[S.sea].rel ? o.fq : 0;
    S.run = num(o.run) ? o.run : S.earned; S.pt = num(o.pt) ? o.pt : S.t; S.laid = o.laid && atShore(S) ? 1 : 0; // старые сохранения без Берега
    const m = src(o.m), int = v => (num(v) ? Math.floor(v) : 0);
    S.m.eggs = int(m.eggs); S.m.eggsAll = Math.max(int(m.eggsAll), S.m.eggs); S.m.paths = int(m.paths); S.m.breed = BR[m.breed] ? m.breed : 'green';
    for (const x of LEGACY) { const v = int(src(m.leg)[x.id]); if (v) S.m.leg[x.id] = Math.min(x.max, v); }
    if (Array.isArray(m.cove)) for (const c of m.cove.slice(-COVE_MAX)) if (c && BR[c.b]) S.m.cove.push({ b: c.b, t: int(c.t), n: int(c.n) });
    for (const a of ACH) if (src(m.ach)[a.id]) S.m.ach[a.id] = 1;
    for (const x of MASTERS) { const v = int(src(m.mas)[x.id]); if (v) S.m.mas[x.id] = Math.min(MAS_MAX, v); }
    S.m.cnt.guest = int(src(m.cnt).guest); S.m.cnt.chest = int(src(m.cnt).chest); S.m.streak = int(m.streak); S.m.pearl = int(m.pearl); S.m.bank = int(m.bank); for (const x of SKINS) if (src(m.skins)[x.id]) S.m.skins[x.id] = 1; S.m.skin = S.m.skins[m.skin] ? m.skin : ''; for (const x of TOWNS) if (src(m.towns)[x.id]) S.m.towns[x.id] = 1; S.m.town = S.m.towns[m.town] ? m.town : ''; S.m.noads = m.noads ? 1 : 0; S.m.weeks = Math.min(WEEK_GIFTS.length, int(m.weeks)); S.m.mon = Math.min(MON_MUL.length - 1, int(m.mon));
    const dd = src(m.day); S.m.day.k = int(dd.k); for (const x of TASKS) { const v = int(src(dd.t)[x.id]); if (v) S.m.day.t[x.id] = v; if (src(dd.got)[x.id]) S.m.day.got[x.id] = 1; }
    S.size = Math.max(sizeOf(total(S), S), num(o.size) ? Math.min(SIZES.length, Math.floor(o.size)) : 1); // после наследия: пороги роста зависят от числа путей
    return S;
  }

  const ECON = { fmt, seaRule, TUNE, pathK, sizesOf, BUILD, B, cost, costS, TIERS, tierCost, nextTier, DISC, D, SIZES, SIZE_MUL, SEAS, SEA_MUL, sizeOf, total, growth, newState, perSec, prodOf, mulOf, allMul, tapValue, goldChance, available, gain, buy, buyTier, buyDisc, trouble, nextSea, sizeOk, canSail, sail, tick, GUEST, startBoost, boostTime, crossTime, needOf, atShore, LEGACY, leg, legCost, buyLegacy, BREEDS, breedOf, breedOpen, ancient, eggPower, COVE_MUL, metaMul, eggsFor, layEggs, allBreeds, newPath, chestMul, STREAK, streakAt, WEEK_GIFTS, WEEK_PEARL, MON_MUL, weekGift, giveWeek, offlineMax, PEARL, reward, jump, jumpBank, skipCross, HEAT, heatTap, SKINS, setSkin, TOWNS, setTown, PACKS, grant, AD_CHEST, adChestPrize, ACH, ACH_MUL, achCount, checkAch, MASTERS, MAS_MAX, masLvl, meetMaster, TASKS, dayRoll, tasksOf, note, taskPrize, claimTask, TREASURES, TRE_MUL, treasures, findTreasure, offline, OFFLINE_MAX, pack, unpack };
  if (typeof module !== 'undefined' && module.exports) module.exports = ECON; else window.ECON = ECON;
})();
