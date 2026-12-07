'use strict';
// Площадки: ВКонтакте и Одноклассники через VK Bridge (dev.vk.com/ru/bridge), Пикабу Игры через PkbSDK (games.pikabu.ru/sdk/docs).
// Слой взят из «Погони» (E:\games2\kopeyka\app\platform.js), GamePush убран: он отказал 25.11.
// Без площадки игра идёт сама: сохранение в браузере, рекламы нет, кнопки за рекламу скрыты.
// Проверка без площадки: ?sdkmock (реклама-заглушка 1,5 с).
// Покупки: VK за голоса (VKWebAppShowOrderBox, цену и подтверждение отдаёт наш сервер server/vk-payments.js),
// Пикабу за рубли (sdk.store, товары заводятся в Студии с теми же id, постоянные). Всё купленное хранится и в сохранении игры.
const VK_SUPPORT = ''; // ссылка на поддержку (сообщество VK), вписывает сборка -VK
const Platform = (() => {
  const PKB_URL = 'https://games.pikabu.ru/sdk/sdk.js', PKB_KEY = 'turtle-save';
  let sdk = null, vk = null, flushT = 0, pauseCb = null;
  const mock = /[?&]sdkmock/.test(location.search);
  const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]);
  const loadScript = src => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { s.remove(); rej(new Error('load ' + src)); }; document.head.append(s); });
  const embedded = (() => { try { return window.top !== window; } catch (e) { return true; } })();

  // ---- Пикабу ----
  async function connectPikabu() {
    await timeout(loadScript(PKB_URL), 6000); if (!window.PkbSDK) throw new Error('no PkbSDK');
    return await timeout(window.PkbSDK.init(), 6000);
  }
  // проверка перед каждым показом, как просит документация
  async function pkbAd(kind) { const ad = sdk.ads[kind]; if (!ad || !ad.isSupported || !(await ad.canShow())) return null; return await ad.show(); }

  // ---- VK Bridge ----
  const vkParams = new URLSearchParams(location.search);
  const vkOn = vkParams.has('vk_app_id');
  const VK_KEYS = ['ks0', 'ks1', 'ks2', 'ks3', 'ksn'], VK_CHUNK = 3800;
  let vkSave = null, vkPending = null, vkWriting = false;
  async function connectVK() {
    await timeout(loadScript('assets/vk-bridge.min.js'), 6000); if (!window.vkBridge) throw new Error('no vkBridge');
    const b = window.vkBridge;
    await timeout(b.send('VKWebAppInit'), 6000);
    try {
      const r = await timeout(b.send('VKWebAppStorageGet', { keys: VK_KEYS }), 6000);
      const m = {}; for (const k of r.keys || []) m[k.key] = k.value;
      const n = parseInt(m.ksn, 10) || 0; let j = ''; for (let i = 0; i < n; i++) j += m['ks' + i] || '';
      vkSave = j || null;
    } catch (e) { }
    b.subscribe(e => {
      const t = e.detail && e.detail.type;
      if (t === 'VKWebAppViewHide') { pauseCb && pauseCb(true); vkFlush(); }
      else if (t === 'VKWebAppViewRestore') pauseCb && pauseCb(false);
    });
    // заранее подгружаем рекламу, чтобы показ был без ожидания
    b.send('VKWebAppCheckNativeAds', { ad_format: 'interstitial' }).catch(() => { });
    b.send('VKWebAppCheckNativeAds', { ad_format: 'reward' }).catch(() => { });
    return b;
  }
  // запись кусками по 3800 знаков: у VK не больше 4096 на ключ
  async function vkFlush() {
    if (!vk || vkWriting || vkPending == null) return;
    vkWriting = true; const j = vkPending; vkPending = null;
    try {
      const parts = []; for (let i = 0; i < j.length; i += VK_CHUNK) parts.push(j.slice(i, i + VK_CHUNK));
      if (parts.length > 4) throw new Error('save too big');
      for (let i = 0; i < parts.length; i++) await vk.send('VKWebAppStorageSet', { key: 'ks' + i, value: parts[i] });
      await vk.send('VKWebAppStorageSet', { key: 'ksn', value: String(parts.length) });
    } catch (e) { if (vkPending == null && !/too big/.test(e.message)) vkPending = j; }
    vkWriting = false;
    if (vkPending != null) setTimeout(vkFlush, 2000);
  }
  async function vkAd(format) {
    try { await vk.send('VKWebAppCheckNativeAds', { ad_format: format }); } catch (e) { }
    const r = await vk.send('VKWebAppShowNativeAds', { ad_format: format });
    vk.send('VKWebAppCheckNativeAds', { ad_format: format }).catch(() => { });
    return !!(r && r.result);
  }

  return {
    get name() { return vk ? 'vk' : sdk ? 'pikabu' : mock ? 'mock' : 'web'; },
    get hasAds() { return !!(sdk || vk) || mock; },
    get hasShare() { return !!vk || mock; },
    get support() { return vk ? VK_SUPPORT : mock ? VK_SUPPORT || 'https://vk.com' : ''; },
    async share() {
      if (mock) { alert('Тут откроется «Поделиться» VK'); return; }
      try { if (vk) await vk.send('VKWebAppShare', { link: 'https://vk.com/app' + vkParams.get('vk_app_id') }); } catch (e) { }
    },
    async connect() {
      if (vkOn) { try { vk = await connectVK(); return true; } catch (e) { vk = null; } }
      if (!embedded) return false;
      try { sdk = await connectPikabu(); return true; } catch (e) { sdk = null; return false; }
    },
    onPause(cb) { pauseCb = cb; },
    ready() { try { if (sdk) sdk.gameStarted(); } catch (e) { } },
    cloudLoad() { try { if (vk) return vkSave; return sdk ? sdk.storage.get(PKB_KEY) ?? null : null; } catch (e) { return null; } },
    cloudSave(json, now) {
      if (vk) { vkPending = json; if (now || performance.now() - flushT > 30000) { flushT = performance.now(); vkFlush(); } return; }
      if (!sdk) return;
      try { sdk.storage.set(PKB_KEY, json); } catch (e) { return; }
      if (now || performance.now() - flushT > 30000) { flushT = performance.now(); sdk.storage.flush().catch(() => { }); }
    },
    async rewarded() {
      if (mock) { await new Promise(r => setTimeout(r, 1500)); return true; }
      try {
        if (vk) return await vkAd('reward');
        if (sdk) { const r = await pkbAd('rewarded'); return !!(r && r.rendered && r.reward === true); }
        return false;
      } catch (e) { return false; }
    },
    async fullscreen() {
      if (mock) { await new Promise(r => setTimeout(r, 700)); return; }
      try {
        if (vk) await vkAd('interstitial');
        else if (sdk) await pkbAd('fullscreen'); // Пикабу сам не даёт показывать чаще раза в 120 с
      } catch (e) { }
    },
    get canBuy() { return !!vk || !!(sdk && sdk.store) || mock; },
    // цены с площадки: на Пикабу из Студии (в копейках), на VK цена в голосах задана у нас
    async products() {
      try {
        if (sdk && sdk.store) { const r = await sdk.store.getProducts(); const L = Array.isArray(r) ? r : (r && r.products) || []; return Object.fromEntries(L.map(p => [p.id, Math.round(p.price / 100) + ' РУБ'])); }
      } catch (e) { }
      return {};
    },
    async buy(id) {
      if (mock) { await new Promise(r => setTimeout(r, 500)); return true; }
      try {
        if (vk) { const r = await vk.send('VKWebAppShowOrderBox', { type: 'item', item: id }); return !!r && r.success !== false; }
        if (sdk && sdk.store) { const r = await sdk.store.purchase({ productId: id }); return !!(r && r.success) || (r && r.reason === 'NON_CONSUMABLE_ALREADY_OWNED'); }
      } catch (e) { }
      return false;
    },
    // постоянные покупки Пикабу восстанавливаются при входе; на VK купленное лежит в облачном сохранении
    async owned() {
      try { if (sdk && sdk.store) { const r = await sdk.store.getPurchases(); const L = Array.isArray(r) ? r : (r && r.purchases) || []; return L.map(p => p.productId); } } catch (e) { }
      return [];
    },
    async preloader() { try { if (sdk) await pkbAd('preloader'); } catch (e) { } }, // Пикабу: только до gameStarted()
  };
})();
