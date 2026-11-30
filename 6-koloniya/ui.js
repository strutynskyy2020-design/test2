/* ==========================================================
   КОЛОНІЯ — UI-хелпери мобільного застосунку: Colony.ui
   Підключається після core.js і перед модулями.

   Colony.ui.icon(name, size?)            -> '<svg …>' лінійна іконка 24×24 (stroke = currentColor)
   Colony.ui.ring({ pct, size, stroke, color, track, value, sub }) -> HTML кільця прогресу (pct 0..100)
   Colony.ui.haptic(ms|pattern)            -> коротка вібрація (Android), якщо доступно
   Colony.ui.countUp(el, from, to, ms)     -> анімований лічильник у textContent
   Colony.ui.flyCoins(fromEl, toEl, n)     -> монетки летять від кнопки до балансу в шапці
   Colony.ui.coin(sm?)                     -> HTML золотої монетки
   Colony.ui.setTheme('system'|'light'|'dark'), Colony.ui.themeMode()
   Colony.ui.isStandalone(), isIOS(), canInstall(), install()  — встановлення PWA
   Colony.ui.greeting()                    -> 'Доброго ранку' / 'Доброго дня' / 'Доброго вечора'
   ========================================================== */
(function () {
  'use strict';
  const C = window.Colony;

  /* ---------- Іконки (власні прості лінійні, 24×24) ---------- */
  const P = {
    home: ['M3.5 10.5 12 3.5l8.5 7', 'M5.5 9v10.5a1 1 0 0 0 1 1H10v-6h4v6h3.5a1 1 0 0 0 1-1V9'],
    rocket: ['M12 15.5 8.5 12c1.6-4.8 5-8.4 11.5-8.5-.1 6.5-3.7 9.9-8 11.5Z', 'M8.5 12H5l2.5-3.5h4', 'M12 15.5V19l3.5-2.5v-4', 'M7 17c-1.2.4-2.2 1.7-2.5 3.5 1.8-.3 3.1-1.3 3.5-2.5', 'M15 9h.01'],
    city: ['M3 21h18', 'M5 21V9l6-3.5V21', 'M11 21V11h8v10', 'M14 14h2', 'M14 17h2', 'M7.5 11h1', 'M7.5 14h1', 'M7.5 17h1'],
    gavel: ['M14.5 3.5l6 6', 'M11.5 6.5l6 6', 'M13 5 6.5 11.5', 'M19 11l-6.5 6.5', 'M9.5 14.5 3.5 20.5', 'M3 21h9'],
    user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M4.5 20.5a7.5 7.5 0 0 1 15 0'],
    inbox: ['M3.5 13.5 6 5h12l2.5 8.5', 'M3.5 13.5V19a1 1 0 0 0 1 1h15a1 1 0 0 0 1-1v-5.5h-5l-1.5 2.5h-4L8.5 13.5Z'],
    check: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M8 12.5l2.7 2.7L16.2 9.5'],
    users: ['M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z', 'M2.5 20a6.5 6.5 0 0 1 13 0', 'M16 4.6a3.5 3.5 0 0 1 0 6.8', 'M18 14.2a6.5 6.5 0 0 1 3.5 5.8'],
    chart: ['M4 20V11', 'M10 20V5', 'M16 20v-6', 'M21 20H3'],
    more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
    settings: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6'],
    bell: ['M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15Z', 'M10 21h4'],
    calendar: ['M4 6.5h16v14H4Z', 'M4 10.5h16', 'M8.5 3.5v4', 'M15.5 3.5v4'],
    flame: ['M12 21.5c3.9 0 6.5-2.6 6.5-6.3 0-3.4-2.4-5.7-4.1-7.6-.4 2-1.5 3.2-2.8 3.6.3-2.8-.8-5.4-3.1-7.2-.2 3.1-3.5 6-3.5 10.8 0 4.1 2.9 6.7 7 6.7Z'],
    trophy: ['M8 4h8v5a4 4 0 0 1-8 0Z', 'M8 6H5.5a2.8 2.8 0 0 0 2.8 3.7', 'M16 6h2.5a2.8 2.8 0 0 1-2.8 3.7', 'M12 13v3.5', 'M8.5 20.5h7', 'M9.5 16.5h5v4h-5Z'],
    gift: ['M4 11h16v9.5H4Z', 'M3 7.5h18V11H3Z', 'M12 7.5v13', 'M12 7.5c-1.5-3.5-5-3.8-5-1.5 0 1.5 2.5 1.5 5 1.5Z', 'M12 7.5c1.5-3.5 5-3.8 5-1.5 0 1.5-2.5 1.5-5 1.5Z'],
    star: ['M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8Z'],
    chevronR: ['M9.5 6l6 6-6 6'], chevronL: ['M14.5 6l-6 6 6 6'], chevronD: ['M6 9.5l6 6 6-6'],
    x: ['M6 6l12 12', 'M18 6 6 18'], plus: ['M12 5v14', 'M5 12h14'], minus: ['M5 12h14'],
    download: ['M12 3.5v11', 'M7.5 10.5 12 15l4.5-4.5', 'M5 20.5h14'],
    share: ['M12 15V3.5', 'M8 7.5l4-4 4 4', 'M6 11H5v9.5h14V11h-1'],
    sun: ['M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z', 'M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'],
    moon: ['M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z'],
    refresh: ['M20 11.5a8 8 0 1 0-2.3 5.7', 'M20 4.5v7h-7'],
    play: ['M7.5 4.5l12 7.5-12 7.5Z'],
    clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 7v5l3.5 2'],
    lock: ['M5.5 11h13v9.5h-13Z', 'M8.5 11V8a3.5 3.5 0 0 1 7 0v3'],
    grid: ['M4 4h7v7H4Z', 'M13 4h7v7h-7Z', 'M4 13h7v7H4Z', 'M13 13h7v7h-7Z'],
    info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 11v5.5', 'M12 7.5h.01'],
    snow: ['M12 2.5v19', 'M3.8 7.25l16.4 9.5', 'M3.8 16.75l16.4-9.5', 'M9.6 4.2L12 6.4l2.4-2.2', 'M9.6 19.8L12 17.6l2.4 2.2', 'M4.4 10.6l2.9-.9-.7-3', 'M19.6 13.4l-2.9.9.7 3', 'M4.4 13.4l2.9.9-.7 3', 'M19.6 10.6l-2.9-.9.7-3'],
    sparkle: ['M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8Z', 'M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7Z'],
    edit: ['M4 20h4L19 9l-4-4L4 16Z', 'M13.5 6.5l4 4'],
    megaphone: ['M3.5 10v4h3l8 4.5v-13l-8 4.5Z', 'M18 9a4 4 0 0 1 0 6', 'M7 14l1.5 5.5h2.5L10 15'],
    heart: ['M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z'],
    target: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z', 'M12 12h.01'],
    coins: ['M9 10.5c3.6 0 6.5-1.3 6.5-3s-2.9-3-6.5-3-6.5 1.3-6.5 3 2.9 3 6.5 3Z', 'M2.5 7.5v4c0 1.7 2.9 3 6.5 3', 'M2.5 11.5v4c0 1.7 2.9 3 6.5 3', 'M15 13.5c3.6 0 6.5-1.3 6.5-3', 'M21.5 10.5v6c0 1.7-2.9 3-6.5 3s-6.5-1.3-6.5-3v-3'],
    flag: ['M5 21V4', 'M5 4.5h11l-2 4 2 4H5'],
    map: ['M9 4.5 3.5 7v13L9 17.5l6 2.5 5.5-2.5v-13L15 7Z', 'M9 4.5v13', 'M15 7v13'],
    volume: ['M4 9.5h3.5L12 5.5v13l-4.5-4H4Z', 'M15.5 9a4 4 0 0 1 0 6', 'M18 6.5a7.5 7.5 0 0 1 0 11'],
    mute: ['M4 9.5h3.5L12 5.5v13l-4.5-4H4Z', 'M16 9.5l5 5', 'M21 9.5l-5 5'],
    medal: ['M8 3h8l-2.5 6h-3Z', 'M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z', 'M12 12.2l1 2 2.2.3-1.6 1.5.4 2.2-2-1.1-2 1.1.4-2.2-1.6-1.5 2.2-.3Z'],
    frame: ['M12 3l2.2 2.6 3.3-.6.6 3.3L21 10.5l-2.1 2.5.9 3.2-3.2.9-1.2 3.1L12 18.7l-3.4 1.5-1.2-3.1-3.2-.9.9-3.2L3 10.5l2.9-2.2.6-3.3 3.3.6Z', 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z'],
    shield: ['M12 3l7.5 3v5.5c0 4.6-3.2 8.3-7.5 9.5-4.3-1.2-7.5-4.9-7.5-9.5V6Z'],
    logout: ['M14 4.5h4.5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H14', 'M10 16.5 14.5 12 10 7.5', 'M14.5 12H4'],
  };
  function icon(name, size) {
    const d = P[name] || P.info;
    const s = size || 24;
    return '<svg class="k-svg" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      d.map(function (p) { return '<path d="' + p + '"/>'; }).join('') + '</svg>';
  }

  /* ---------- Кільце ---------- */
  let ringSeq = 0;
  function ring(o) {
    const size = o.size || 96, stroke = o.stroke || 10;
    const r = (size - stroke) / 2, c = 2 * Math.PI * r;
    const pct = Math.max(0, Math.min(100, o.pct || 0));
    const id = 'kr' + (++ringSeq);
    const color = o.color || 'var(--primary)';
    const grad = o.gradient ? '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' + o.gradient.map(function (g, i) { return '<stop offset="' + (i / (o.gradient.length - 1)) + '" stop-color="' + g + '"/>'; }).join('') + '</linearGradient></defs>' : '';
    return '<div class="k-ring" style="width:' + size + 'px;height:' + size + 'px">' +
      '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">' + grad +
        '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + (o.track || 'var(--ring-track)') + '" stroke-width="' + stroke + '"/>' +
        '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + (o.gradient ? 'url(#' + id + ')' : color) + '" stroke-width="' + stroke + '" stroke-linecap="round" stroke-dasharray="' + c + '" stroke-dashoffset="' + (c * (1 - pct / 100)) + '"/>' +
      '</svg>' +
      '<div class="k-ring-label"><div><div class="k-ring-val" style="font-size:' + Math.round(size * 0.22) + 'px">' + (o.value != null ? o.value : Math.round(pct) + '%') + '</div>' + (o.sub ? '<div class="k-ring-sub">' + o.sub + '</div>' : '') + '</div></div>' +
    '</div>';
  }

  /* ---------- Дрібниці ---------- */
  function coin(sm) { return '<span class="k-coin' + (sm ? ' k-coin-sm' : '') + '" aria-hidden="true">К</span>'; }
  function haptic(p) {
    try {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; // вібрація лише після першого дотику
      if (navigator.vibrate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate(p || 12);
    } catch (e) { /* ignore */ }
  }
  function countUp(el, from, to, ms) {
    if (!el) return;
    const t0 = performance.now(), d = ms || 700, fmt = window.VPDK.fmt;
    function step(t) {
      const k = Math.min(1, (t - t0) / d);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmt(from + (to - from) * e);
      if (k < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
    setTimeout(function () { el.textContent = fmt(to); }, d + 80); // якщо rAF призупинено
  }
  function flyCoins(fromEl, toEl, n) {
    if (!fromEl || !toEl) return;
    const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    const count = Math.min(12, Math.max(4, n || 8));
    for (let i = 0; i < count; i++) {
      const c = document.createElement('div');
      c.className = 'k-fly-coin';
      c.style.left = (a.left + a.width / 2 - 12 + (Math.random() * 60 - 30)) + 'px';
      c.style.top = (a.top + a.height / 2 - 12 + (Math.random() * 20 - 10)) + 'px';
      document.body.appendChild(c);
      const dx = b.left + 14 - parseFloat(c.style.left), dy = b.top + 8 - parseFloat(c.style.top);
      setTimeout(function () { c.style.transform = 'translate(' + dx + 'px,' + dy + 'px) scale(.6)'; c.style.opacity = '0.2'; }, 30 + i * 45);
      setTimeout(function () { c.remove(); }, 900 + i * 45);
    }
    setTimeout(function () { window.VPDK.bump(toEl); haptic(18); }, 650);
  }
  function greeting() {
    const h = new Date().getHours();
    return h < 5 ? 'Доброї ночі' : h < 12 ? 'Доброго ранку' : h < 18 ? 'Доброго дня' : 'Доброго вечора';
  }

  /* ---------- Тема: лише темна (як у VPDK BONUS) ---------- */
  function themeMode() { return 'dark'; }
  function setTheme() { document.documentElement.dataset.theme = 'dark'; syncThemeColor(); }
  function isDark() { return true; }
  function syncThemeColor() {
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.content = '#0b0b0d'; });
  }
  document.documentElement.dataset.theme = 'dark';

  /* ---------- Встановлення (PWA) ---------- */
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; C.emit('install:available'); });
  window.addEventListener('appinstalled', function () { deferredPrompt = null; window.VPDK.toast('📲 Колонію встановлено на головний екран', 'success'); C.emit('install:done'); });
  function isStandalone() { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function canInstall() { return !!deferredPrompt; }
  function install() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      return deferredPrompt.userChoice.then(function (r) { deferredPrompt = null; return r && r.outcome === 'accepted'; });
    }
    // Інструкція для iOS / браузерів без автоматичного запиту
    window.VPDK.modal({
      title: 'Додати на головний екран',
      body: isIOS()
        ? '<ol class="k-steps"><li>Натисніть <b>«Поділитися»</b> ' + icon('share', 18) + ' унизу Safari.</li><li>Оберіть <b>«На початковий екран»</b>.</li><li>Натисніть <b>«Додати»</b> — іконка Колонії з’явиться поруч з іншими застосунками.</li></ol>'
        : '<ol class="k-steps"><li>Відкрийте меню браузера <b>⋮</b>.</li><li>Оберіть <b>«Встановити застосунок»</b> або <b>«Додати на головний екран»</b>.</li><li>Підтвердьте — Колонія відкриватиметься як окремий застосунок, без адресного рядка.</li></ol>' +
          '<p class="small muted">Повноцінне встановлення працює, коли сайт відкрито через https (або localhost).</p>',
      actions: [{ label: 'Зрозуміло', kind: 'primary' }],
    });
    return Promise.resolve(false);
  }

  C.ui = {
    icon: icon, ring: ring, coin: coin, haptic: haptic, countUp: countUp, flyCoins: flyCoins, greeting: greeting,
    setTheme: setTheme, themeMode: themeMode, isDark: isDark, syncThemeColor: syncThemeColor,
    isStandalone: isStandalone, isIOS: isIOS, canInstall: canInstall, install: install,
  };
  syncThemeColor();
})();
