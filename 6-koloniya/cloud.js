/* ==========================================================
   VPDK BONUS («Колонія») — онлайн-режим: вхід через пошту й пароль, прогрес на сервері (server/: Render + MongoDB).
   Адреса API — у config.js (на Netlify її записує збірка зі змінної API_URL).
   Якщо адреси немає — модуль нічого не робить: гра працює як демо лише на цьому пристрої.

   ЯК ПРАЦЮЄ
   • Підключається одразу після core.js і ставить «ворота» (Colony.setGate): модулі й app.js стартують
     через Colony.ready(...), тобто лише після входу.
   • Після входу прогрес береться з сервера (GET /api/state) і підставляється перед Colony.boot().
   • Кожне Colony.save() → через 1,2 с прогрес стискається (gzip) і йде на сервер разом із версією.
     Якщо тим часом зберегли з іншого пристрою — питаємо, який прогрес лишити.
   • Без інтернету граємо далі: зміни лежать на пристрої й доходять на сервер, щойно звʼязок повернеться.
   • Профіль: акаунт, «Змінити пароль», «Вийти». Адмін (ADMIN_EMAILS на сервері) — «Адмін → Акаунти».
   Префікс класів: cl-
   ========================================================== */
(function () {
  'use strict';
  const V = window.VPDK;
  const C = window.Colony;
  const API = String((window.KOLONIYA_CONFIG || {}).api || '').trim().replace(/\/+$/, '');
  if (!V || !C || !API) return;
  const esc = V.esc;

  const K = { token: 'vpdk:token', user: 'vpdk:user', sync: 'vpdk:sync', game: 'vpdk:koloniya-v1', email: 'vpdk:email' };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  function readJSON(k) { try { return JSON.parse(lsGet(k) || 'null'); } catch (e) { return null; } }

  let token = lsGet(K.token);
  let user = readJSON(K.user);
  // sync: { owner — чий прогрес лежить на пристрої, version — версія сервера, від якої він пішов, dirty — є невідправлені зміни }
  let sync = readJSON(K.sync) || {};
  let invite = false;        // на сервері є код запрошення (з ним акаунт діє одразу)
  let approval = true;       // нові акаунти підтверджує адміністратор
  let launched = false;
  let lastPassword = '';     // щойно введений пароль — щоб після тимчасового не питати його вдруге

  function saveSync() { lsSet(K.sync, JSON.stringify(sync)); }
  function setUser(u) { user = u; lsSet(K.user, JSON.stringify(u)); if (u && u.email) lsSet(K.email, u.email); }
  function hasLocalGame() { const g = readJSON(K.game); return !!(g && g.v === 1 && g.ops); }

  /* ---------- Іконки, яких немає в ui.js ---------- */
  function svg(paths, size) {
    const s = size || 20;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      paths.map(function (d) { return '<path d="' + d + '"/>'; }).join('') + '</svg>';
  }
  const ICO = {
    eye: ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'],
    eyeOff: ['M3 3l18 18', 'M10.6 5.1A10.7 10.7 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.1', 'M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7c1.9 0 3.6-.6 5-1.4', 'M9.9 9.9a3 3 0 0 0 4.2 4.2'],
    copy: ['M9 9h11v11H9z', 'M5 15H4V4h11v1'],
  };
  function icon(name, size) { return ICO[name] ? svg(ICO[name], size) : (C.ui && C.ui.icon ? C.ui.icon(name, size) : ''); }

  /* ---------- Запити до API ---------- */
  async function gzip(text) {
    if (!window.CompressionStream || text.length < 2048) return { body: text };
    try {
      const buf = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
      return { body: buf, gz: true };
    } catch (e) { return { body: text }; }
  }
  async function api(method, path, body, opts) {
    const o = opts || {};
    const headers = {};
    if (token) headers.Authorization = 'Bearer ' + token;
    let payload;
    if (body !== undefined) {
      const text = typeof body === 'string' ? body : JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
      const z = o.gzip ? await gzip(text) : { body: text };
      if (z.gz) headers['Content-Encoding'] = 'gzip';
      payload = z.body;
    }
    // keepalive (відправка при закритті) має ліміт 64 КБ
    const size = payload == null ? 0 : (payload.byteLength != null ? payload.byteLength : payload.length * 2);
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, o.timeout || 25000);
    let res;
    try {
      res = await fetch(API + path, {
        method: method, headers: headers, body: payload, signal: ctrl.signal,
        keepalive: !!o.keepalive && size < 60000, cache: 'no-store', credentials: 'omit',
      });
    } catch (e) {
      const err = new Error('network'); err.network = true; throw err;
    } finally { clearTimeout(timer); }
    let data = null;
    if (res.status !== 204) { try { data = await res.json(); } catch (e) { data = null; } }
    if (!res.ok) {
      const err = new Error((data && data.message) || 'Помилка сервера (' + res.status + ')');
      err.status = res.status; err.data = data || {};
      throw err;
    }
    return data;
  }
  function errText(e) {
    if (e && e.network) return 'Немає звʼязку з сервером. Перевірте інтернет і спробуйте ще раз.';
    return (e && e.message) || 'Щось пішло не так. Спробуйте ще раз.';
  }

  /* ==========================================================
     ЕКРАН ВХОДУ
     ========================================================== */
  let resolveGate;
  C.setGate(new Promise(function (r) { resolveGate = r; }));
  document.documentElement.classList.add('cl-locked');
  let scr = null, body = null, wakeTimer = 0;

  function mountScreen() {
    if (scr) return;
    scr = document.createElement('div');
    scr.className = 'cl-auth';
    scr.innerHTML =
      '<div class="cl-card">' +
        '<div class="cl-hero" aria-hidden="true"><img src="assets/ui/ship.webp" alt="" decoding="async" onerror="this.remove()"></div>' +
        '<div class="cl-logo"><span>VPDK</span> <b>BONUS</b><small>2.0</small></div>' +
        '<p class="cl-tag">Гра операторів: експедиція, місто й аукціон вільного часу</p>' +
        '<div class="cl-body" aria-live="polite"></div>' +
      '</div>';
    document.body.appendChild(scr);
    body = scr.querySelector('.cl-body');
  }
  function closeScreen() {
    if (!scr) return;
    const el = scr;
    scr = null; body = null;
    el.classList.add('is-out');
    setTimeout(function () { el.remove(); }, 350);
  }
  // Render free засинає без запитів: перший запит може йти до хвилини — підказуємо
  function wake(el, on) {
    clearTimeout(wakeTimer);
    if (!el) return;
    el.hidden = true;
    if (on) wakeTimer = setTimeout(function () { el.hidden = false; }, 3500);
  }

  function showLoading(text) {
    mountScreen();
    body.innerHTML = '<div class="cl-state"><div class="cl-spin" aria-hidden="true"></div><b>' + esc(text) + '</b>' +
      '<p class="cl-wake" hidden>Сервер прокидається після сну — це може тривати до хвилини.</p></div>';
    wake(body.querySelector('.cl-wake'), true);
  }

  function showOffline(retry) {
    mountScreen();
    wake(null);
    const canOffline = sync.owner && user && sync.owner === user.id && hasLocalGame();
    body.innerHTML = '<div class="cl-state"><div class="cl-big" aria-hidden="true">📡</div><b>Не вдалося зʼєднатися з сервером</b>' +
      '<p>Перевірте інтернет. Якщо сайт щойно відкрили після перерви — сервер міг ще прокидатися, спробуйте ще раз.</p>' +
      '<button class="k-btn k-btn-primary k-btn-block" type="button" data-cl="retry">' + icon('refresh', 18) + 'Спробувати ще</button>' +
      (canOffline ? '<button class="k-btn k-btn-ghost k-btn-block" type="button" data-cl="offline">Грати офлайн</button><p class="cl-hint">Зміни збережуться на пристрої й підуть на сервер, щойно зʼявиться звʼязок.</p>' : '') +
      '</div>';
    body.querySelector('[data-cl="retry"]').onclick = retry;
    const off = body.querySelector('[data-cl="offline"]');
    if (off) off.onclick = function () { launch(); setTimeout(push, 5000); };
  }

  function field(name, label, type, attrs) {
    const pass = type === 'password';
    return '<label class="cl-field"><span>' + esc(label) + '</span>' +
      (pass ? '<span class="cl-pass">' : '') +
      '<input class="cl-input" name="' + name + '" type="' + type + '" ' + (attrs || '') + '>' +
      (pass ? '<button class="cl-eye" type="button" aria-label="Показати пароль" aria-pressed="false">' + icon('eye') + '</button></span>' : '') +
      '</label>';
  }
  function bindEyes(root) {
    root.querySelectorAll('.cl-eye').forEach(function (b) {
      b.onclick = function () {
        const inp = b.parentNode.querySelector('input');
        const show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        b.setAttribute('aria-pressed', String(show));
        b.setAttribute('aria-label', show ? 'Сховати пароль' : 'Показати пароль');
        b.innerHTML = icon(show ? 'eyeOff' : 'eye');
      };
    });
  }
  function markField(form, name) {
    form.querySelectorAll('.cl-input').forEach(function (i) { i.removeAttribute('aria-invalid'); });
    const inp = name && form.querySelector('[name="' + name + '"]');
    if (inp) { inp.setAttribute('aria-invalid', 'true'); inp.focus(); }
  }
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function showForm(mode, note) {
    mountScreen();
    wake(null);
    const reg = mode === 'register';
    const email = (user && user.email) || lsGet(K.email) || '';
    body.innerHTML =
      '<div class="cl-tabs" role="tablist" aria-label="Вхід або реєстрація">' +
        '<button type="button" role="tab" data-mode="login" aria-selected="' + !reg + '">Вхід</button>' +
        '<button type="button" role="tab" data-mode="register" aria-selected="' + reg + '">Реєстрація</button>' +
      '</div>' +
      (note ? '<p class="cl-note">' + esc(note) + '</p>' : '') +
      '<form class="cl-form" novalidate>' +
        (reg ? field('name', 'Імʼя та прізвище', 'text', 'autocomplete="name" maxlength="60" placeholder="Як вас бачитимуть колеги" required') : '') +
        field('email', 'Пошта', 'email', 'autocomplete="username" inputmode="email" autocapitalize="off" spellcheck="false" maxlength="254" placeholder="name@company.com" required value="' + esc(reg ? '' : email) + '"') +
        field('password', 'Пароль', 'password', 'autocomplete="' + (reg ? 'new-password' : 'current-password') + '" minlength="8" maxlength="128" placeholder="' + (reg ? 'Щонайменше 8 символів' : '') + '" required') +
        (reg ? '<div data-invite' + (invite ? '' : ' hidden') + '>' + field('invite', 'Код запрошення (якщо є)', 'text', 'autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="80" placeholder="З кодом акаунт діє одразу"') + '</div>' : '') +
        '<p class="cl-err" role="alert"></p>' +
        '<button class="k-btn k-btn-primary k-btn-block cl-submit" type="submit">' + (reg ? 'Створити акаунт' : 'Увійти') + '</button>' +
        '<p class="cl-wake" hidden>Сервер прокидається після сну — це може тривати до хвилини.</p>' +
        '<p class="cl-hint" data-reghint>' + (reg ? regHint() : 'Забули пароль? Попросіть адміністратора видати тимчасовий.') + '</p>' +
      '</form>';
    body.querySelectorAll('[data-mode]').forEach(function (b) { b.onclick = function () { if (b.dataset.mode !== mode) showForm(b.dataset.mode); }; });
    const form = body.querySelector('form');
    bindEyes(form);
    form.onsubmit = function (e) { e.preventDefault(); submitAuth(form, reg); };
    const first = form.querySelector(reg ? '[name="name"]' : (email ? '[name="password"]' : '[name="email"]'));
    if (first && window.matchMedia('(min-width: 700px)').matches) first.focus();
  }

  function regHint() {
    return approval ? 'Новий акаунт підтверджує адміністратор — після цього можна входити. Прогрес зберігається в акаунті.'
      : 'Прогрес зберігатиметься в акаунті — можна грати з телефона й компʼютера.';
  }
  async function submitAuth(form, reg) {
    const err = form.querySelector('.cl-err'), btn = form.querySelector('.cl-submit');
    const val = function (n) { const i = form.querySelector('[name="' + n + '"]'); return i ? i.value : ''; };
    const data = { email: val('email').trim(), password: val('password') };
    if (reg) { data.name = val('name').replace(/\s+/g, ' ').trim(); const code = val('invite').trim(); if (code) data.invite = code; }
    const bad = function (msg, name) { err.textContent = msg; markField(form, name); };
    if (reg && data.name.length < 2) return bad('Вкажіть імʼя та прізвище', 'name');
    if (!EMAIL_RE.test(data.email)) return bad('Перевірте адресу пошти', 'email');
    if (data.password.length < (reg ? 8 : 1)) return bad(reg ? 'Пароль — щонайменше 8 символів' : 'Введіть пароль', 'password');
    err.textContent = '';
    markField(form, null);
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = 'Зачекайте…';
    wake(form.querySelector('.cl-wake'), true);
    try {
      const r = await api('POST', reg ? '/api/auth/register' : '/api/auth/login', data, { timeout: 75000 });
      if (r && r.pending) {   // заявка чекає підтвердження адміністратора
        lsSet(K.email, data.email);
        return showForm('login', r.message || 'Заявку надіслано. Увійти можна після підтвердження адміністратором.');
      }
      token = r.token; lsSet(K.token, token);
      setUser(r.user);
      lastPassword = data.password;
      afterAuth();
    } catch (e) {
      wake(form.querySelector('.cl-wake'), false);
      btn.disabled = false; btn.textContent = label;
      bad(errText(e), e.data && e.data.field);
    }
  }

  // Після тимчасового пароля від адміна — одразу свій
  function showNewPassword() {
    return new Promise(function (resolve) {
      mountScreen();
      wake(null);
      const askCurrent = !lastPassword;
      body.innerHTML =
        '<div class="cl-state cl-state-left"><b>Задайте свій пароль</b><p>Ви увійшли з тимчасовим паролем від адміністратора. Придумайте свій — щонайменше 8 символів.</p></div>' +
        '<form class="cl-form" novalidate>' +
          (askCurrent ? field('current', 'Тимчасовий пароль', 'password', 'autocomplete="current-password" required') : '') +
          field('next', 'Новий пароль', 'password', 'autocomplete="new-password" minlength="8" maxlength="128" required') +
          field('repeat', 'Ще раз', 'password', 'autocomplete="new-password" minlength="8" maxlength="128" required') +
          '<p class="cl-err" role="alert"></p>' +
          '<button class="k-btn k-btn-primary k-btn-block cl-submit" type="submit">Зберегти пароль</button>' +
        '</form>';
      const form = body.querySelector('form');
      bindEyes(form);
      form.onsubmit = async function (e) {
        e.preventDefault();
        const v = function (n) { const i = form.querySelector('[name="' + n + '"]'); return i ? i.value : ''; };
        const errEl = form.querySelector('.cl-err'), btn = form.querySelector('.cl-submit');
        const bad = function (msg, n) { errEl.textContent = msg; markField(form, n); };
        const cur = askCurrent ? v('current') : lastPassword;
        if (v('next').length < 8) return bad('Пароль — щонайменше 8 символів', 'next');
        if (v('next') !== v('repeat')) return bad('Паролі не збігаються', 'repeat');
        btn.disabled = true;
        try {
          const r = await api('POST', '/api/auth/password', { current: cur, next: v('next') }, { timeout: 60000 });
          setUser(r.user);
          lastPassword = '';
          resolve();
        } catch (ex) {
          btn.disabled = false;
          if (ex.status === 401) return expired();
          bad(errText(ex), ex.data && ex.data.field === 'current' ? 'current' : (ex.data && ex.data.field) || 'next');
        }
      };
    });
  }

  /* ---------- Старт ---------- */
  async function start() {
    // Заодно «будимо» сервер, поки людина вводить пошту
    api('GET', '/api/health', undefined, { timeout: 75000 }).then(function (h) {
      invite = !!(h && h.invite);
      approval = !(h && h.approval === false);
      const w = body && body.querySelector('[data-invite]');
      if (w) w.hidden = !invite;
      const hint = body && body.querySelector('[data-mode="register"][aria-selected="true"]') && body.querySelector('[data-reghint]');
      if (hint) hint.textContent = regHint();
    }).catch(function () { /* ignore */ });
    if (!token) return showForm(lsGet(K.email) ? 'login' : 'register');
    showLoading('Вхід…');
    try {
      const r = await api('GET', '/api/auth/me', undefined, { timeout: 75000 });
      setUser(r.user);
    } catch (e) {
      if (e.status === 401) { dropToken(); return showForm('login', 'Сесія завершилась — увійдіть ще раз.'); }
      return showOffline(start);
    }
    afterAuth();
  }

  async function afterAuth() {
    if (user.mustChange) await showNewPassword();
    showLoading('Завантажуємо ваш прогрес…');
    let srv;
    try {
      srv = await api('GET', '/api/state', undefined, { timeout: 75000 });
    } catch (e) {
      if (e.status === 401) { dropToken(); return showForm('login', 'Сесія завершилась — увійдіть ще раз.'); }
      return showOffline(afterAuth);
    }
    const mine = sync.owner === user.id && hasLocalGame();
    if (!mine) {
      // На пристрої чужий прогрес (інший акаунт) або нічого — беремо з сервера
      lsDel(K.game);
      sync = { owner: user.id, version: srv.version, dirty: false };
      C.preload(srv.data);
    } else if (sync.dirty && sync.version === srv.version) {
      // Є невідправлені зміни з цього пристрою, а на сервері нічого нового — лишаємо їх і відправимо
    } else if (sync.dirty && srv.data) {
      const keepServer = await V.confirm('Два різні прогреси',
        'На цьому пристрої є зміни, які не встигли відправитися, а з іншого пристрою вже збережено новіший прогрес. Завантажити прогрес із сервера?', 'Із сервера');
      if (keepServer) { sync.dirty = false; C.preload(srv.data); } else { sync.forceNext = true; }
    } else {
      C.preload(srv.data);
      sync.dirty = false;
    }
    sync.owner = user.id;
    sync.version = srv.version;
    saveSync();
    lastJson = srv.data && !sync.dirty ? JSON.stringify(srv.data) : null;
    launch();
  }

  function launch() {
    if (launched) return;
    launched = true;
    C.setMeName(user.name);
    C.cloud.user = user;
    document.documentElement.classList.remove('cl-locked');
    closeScreen();
    resolveGate();
  }
  function dropToken() { token = null; lsDel(K.token); }

  /* ==========================================================
     СИНХРОНІЗАЦІЯ ПРОГРЕСУ
     ========================================================== */
  let timer = 0, busy = false, again = false, lastJson = null, rev = 0, fails = 0, offlineToast = false, conflictOpen = false;
  function schedule() {
    rev++;
    if (!sync.dirty) { sync.dirty = true; saveSync(); }
    clearTimeout(timer);
    timer = setTimeout(push, 1200);
  }
  C.onSave(function () { if (launched) schedule(); });

  async function push(opts) {
    const o = opts || {};
    clearTimeout(timer);
    if (!launched || !token || !C.state) return;
    if (busy) { again = true; return; }
    const force = !!(o.force || sync.forceNext);
    const json = JSON.stringify(C.state);
    if (json === lastJson && !force) { sync.dirty = false; saveSync(); return; }
    busy = true;
    const r0 = rev;
    try {
      const r = await api('PUT', '/api/state', '{"version":' + (sync.version || 0) + (force ? ',"force":true' : '') + ',"data":' + json + '}',
        { gzip: true, keepalive: o.keepalive, timeout: 60000 });
      lastJson = json;
      sync.version = r.version;
      sync.dirty = rev !== r0;      // поки відправляли, могли щось змінити
      delete sync.forceNext;
      saveSync();
      if (fails) { fails = 0; if (offlineToast) V.toast('☁️ Звʼязок є — прогрес збережено', 'success'); offlineToast = false; }
      updateSyncLabel();
    } catch (e) {
      if (e.status === 409) { busy = false; conflict(); return; }
      if (e.status === 401) { busy = false; expired(); return; }
      fails++;
      if (fails >= 2 && !offlineToast) { offlineToast = true; V.toast('📴 Немає звʼязку з сервером. Прогрес на пристрої — надішлемо, щойно зʼявиться інтернет.', '', 4500); }
      updateSyncLabel();
      clearTimeout(timer);
      timer = setTimeout(push, Math.min(60000, 5000 * fails));
    } finally {
      busy = false;
      if (again) { again = false; schedule(); }
    }
  }

  function conflict() {
    if (conflictOpen) return;
    conflictOpen = true;
    V.modal({
      title: 'Прогрес змінено на іншому пристрої',
      body: '<p class="muted">Ви грали в іншій вкладці чи на іншому пристрої, і там уже збережено новіший прогрес. Який лишити?</p>',
      actions: [{ label: 'Цей', value: 'mine' }, { label: 'Завантажити той', kind: 'primary', value: 'theirs' }],
      onClose: function (v) {
        conflictOpen = false;
        if (v === 'mine') push({ force: true });
        else if (v === 'theirs') { sync.dirty = false; saveSync(); location.reload(); }
      },
    });
  }
  function expired() {
    if (expired.done) return;
    expired.done = true;
    dropToken();        // невідправлені зміни лишаються на пристрої і підуть після входу
    V.toast('🔒 Сесія завершилась — увійдіть ще раз', '', 2500);
    setTimeout(function () { location.reload(); }, 1400);
  }

  // Відправляємо при згортанні / закритті; повертаючись — підтягуємо прогрес з іншого пристрою
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (!launched) return;
    if (document.visibilityState === 'hidden') { hiddenAt = Date.now(); if (sync.dirty) push({ keepalive: true }); return; }
    if (hiddenAt && Date.now() - hiddenAt > 30000 && !sync.dirty) checkRemote();
  });
  window.addEventListener('pagehide', function () { if (launched && sync.dirty) push({ keepalive: true }); });
  window.addEventListener('online', function () { if (launched && sync.dirty) push(); });
  async function checkRemote() {
    try {
      const m = await api('GET', '/api/state?meta=1');
      if (m.version > (sync.version || 0) && !sync.dirty) {
        V.toast('🔄 Підтягуємо прогрес з іншого пристрою…');
        setTimeout(function () { location.reload(); }, 700);
      }
    } catch (e) { if (e.status === 401) expired(); }
  }

  // «Скинути демо» в онлайн-режимі — і на сервері
  C.onReset(function () {
    sync = { owner: user && user.id, version: 0, dirty: false }; saveSync();
    return api('DELETE', '/api/state').catch(function () { /* ignore */ });
  });

  /* ==========================================================
     ПРОФІЛЬ: акаунт, пароль, вихід
     ========================================================== */
  function syncLabel() {
    if (fails) return '<i class="is-off"></i>Немає звʼязку — зміни чекають на пристрої';
    if (sync.dirty) return '<i class="is-wait"></i>Зберігаємо…';
    return '<i></i>Прогрес збережено в акаунті';
  }
  function updateSyncLabel() { document.querySelectorAll('[data-cl-sync]').forEach(function (el) { el.innerHTML = syncLabel(); }); }
  function profileHtml() {
    if (!user) return '';
    return '<div class="cl-acc">' +
      '<div class="cl-acc-top"><span class="cl-acc-ico">' + icon('user', 22) + '</span>' +
        '<span class="cl-acc-main"><b>' + esc(user.name) + '</b><small>' + esc(user.email) + '</small></span>' +
        (user.role === 'admin' ? '<span class="cl-badge">Адмін</span>' : '') + '</div>' +
      '<div class="cl-sync" data-cl-sync>' + syncLabel() + '</div>' +
      '<div class="cl-acc-btns">' +
        '<button class="k-btn k-btn-ghost" type="button" data-cl="pass">' + icon('lock', 18) + 'Пароль</button>' +
        '<button class="k-btn k-btn-ghost" type="button" data-cl="logout">' + icon('logout', 18) + 'Вийти</button>' +
      '</div></div>';
  }
  function bindProfile(el) {
    const p = el.querySelector('[data-cl="pass"]'), l = el.querySelector('[data-cl="logout"]');
    if (p) p.onclick = openPassword;
    if (l) l.onclick = logout;
  }

  function openPassword() {
    const m = V.modal({
      title: 'Змінити пароль',
      body: '<form class="cl-form cl-form-modal" novalidate>' +
        field('current', 'Поточний пароль', 'password', 'autocomplete="current-password" required') +
        field('next', 'Новий пароль', 'password', 'autocomplete="new-password" minlength="8" maxlength="128" placeholder="Щонайменше 8 символів" required') +
        '<p class="cl-err" role="alert"></p>' +
        '<button class="k-btn k-btn-primary k-btn-block cl-submit" type="submit">Зберегти</button>' +
        '<p class="cl-hint">На інших пристроях після зміни треба буде увійти знову.</p></form>',
      actions: [],
    });
    const form = m.el.querySelector('form');
    bindEyes(form);
    form.onsubmit = async function (e) {
      e.preventDefault();
      const cur = form.querySelector('[name="current"]').value, next = form.querySelector('[name="next"]').value;
      const errEl = form.querySelector('.cl-err'), btn = form.querySelector('.cl-submit');
      const bad = function (msg, n) { errEl.textContent = msg; markField(form, n); };
      if (!cur) return bad('Введіть поточний пароль', 'current');
      if (next.length < 8) return bad('Новий пароль — щонайменше 8 символів', 'next');
      btn.disabled = true;
      try {
        const r = await api('POST', '/api/auth/password', { current: cur, next: next });
        setUser(r.user);
        m.close();
        V.toast('🔒 Пароль змінено', 'success');
      } catch (ex) {
        btn.disabled = false;
        if (ex.status === 401) return expired();
        bad(errText(ex), ex.data && ex.data.field);
      }
    };
  }

  async function logout() {
    let ok = true;
    if (sync.dirty) { await push(); }
    if (sync.dirty) ok = await V.confirm('Вийти без збереження?', 'Останні зміни ще не дійшли на сервер (немає звʼязку). Якщо вийти зараз — вони пропадуть.', 'Вийти');
    else ok = await V.confirm('Вийти з акаунта?', 'Прогрес збережено. Щоб продовжити, увійдіть знову з пошти й пароля.', 'Вийти');
    if (!ok) return;
    try { await api('POST', '/api/auth/logout', undefined, { timeout: 8000 }); } catch (e) { /* ignore */ }
    launched = false;
    dropToken();
    [K.user, K.sync, K.game].forEach(lsDel);   // прогрес цього акаунта не лишаємо на спільному пристрої
    location.reload();
  }

  /* ==========================================================
     АДМІН: АКАУНТИ
     ========================================================== */
  function when(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    return d.toLocaleString('uk-UA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  function openAccounts() {
    const m = V.modal({ title: 'Акаунти', body: '<div class="cl-accs"><div class="cl-state"><div class="cl-spin" aria-hidden="true"></div></div></div>', actions: [], wide: true });
    const box = m.el.querySelector('.cl-accs');
    let users = [];
    async function load() {
      try {
        users = (await api('GET', '/api/admin/users')).users;
        render();
      } catch (e) {
        if (e.status === 401) return expired();
        box.innerHTML = '<p class="cl-err">' + esc(errText(e)) + '</p>';
      }
    }
    function render() {
      const admins = users.filter(function (u) { return u.role === 'admin'; }).length;
      const pend = users.filter(function (u) { return u.pending; }).length;
      box.innerHTML =
        '<p class="cl-hint cl-hint-left">' + users.length + ' ' + V.plural(users.length, 'акаунт', 'акаунти', 'акаунтів') + ' · ' + admins + ' ' + V.plural(admins, 'адмін', 'адміни', 'адмінів') +
          (pend ? ' · <b class="cl-pend-n">' + pend + ' ' + V.plural(pend, 'заявка чекає', 'заявки чекають', 'заявок чекають') + ' підтвердження</b>' : '') +
          '. Забув пароль — видайте тимчасовий: після входу людина задасть свій.</p>' +
        users.map(function (u, i) {
          return '<button class="cl-urow' + (u.disabled ? ' is-off' : '') + '" type="button" data-i="' + i + '">' +
            '<span class="cl-uava" aria-hidden="true">' + esc((u.name || u.email).charAt(0).toUpperCase()) + '</span>' +
            '<span class="cl-umain"><b>' + esc(u.name) + (u.id === user.id ? ' <em>(ви)</em>' : '') + '</b><small>' + esc(u.email) + '</small>' +
              '<small>Вхід: ' + esc(when(u.lastLoginAt)) + ' · збережено: ' + esc(when(u.savedAt)) + '</small></span>' +
            '<span class="cl-utags">' + (u.pending ? '<span class="cl-badge is-new">Нова заявка</span>' : '') + (u.role === 'admin' ? '<span class="cl-badge">Адмін</span>' : '') + (u.disabled ? '<span class="cl-badge is-off">Заблоковано</span>' : '') +
              (u.mustChange ? '<span class="cl-badge is-wait">Тимч. пароль</span>' : '') + '</span>' +
            (C.ui && C.ui.icon ? C.ui.icon('chevronR', 18) : '') + '</button>';
        }).join('');
      box.querySelectorAll('[data-i]').forEach(function (b) { b.onclick = function () { openUser(users[+b.dataset.i], load); }; });
    }
    load();
  }
  function openUser(u, reload) {
    const self = u.id === user.id;
    const m = V.modal({
      title: u.name,
      body: '<div class="cl-uinfo"><div><span>Пошта</span><b>' + esc(u.email) + '</b></div>' +
          '<div><span>Зареєстровано</span><b>' + esc(when(u.createdAt)) + '</b></div>' +
          '<div><span>Останній вхід</span><b>' + esc(when(u.lastLoginAt)) + '</b></div>' +
          '<div><span>Прогрес збережено</span><b>' + esc(when(u.savedAt)) + (u.bytes ? ' · ' + Math.max(1, Math.round(u.bytes / 1024)) + ' КБ' : '') + '</b></div></div>' +
        '<div class="cl-uact">' +
          (u.pending ? '<button class="k-btn k-btn-primary k-btn-block" type="button" data-u="approve">' + icon('check', 18) + 'Підтвердити акаунт</button>' : '') +
          '<button class="k-btn k-btn-soft k-btn-block" type="button" data-u="temp">' + icon('lock', 18) + 'Видати тимчасовий пароль</button>' +
          (self ? '<p class="cl-hint">Це ваш акаунт: роль і блокування змінює інший адмін.</p>' :
            '<button class="k-btn k-btn-ghost k-btn-block" type="button" data-u="role">' + icon('shield', 18) + (u.role === 'admin' ? 'Забрати права адміна' : 'Зробити адміном') + '</button>' +
            '<button class="k-btn k-btn-ghost k-btn-block" type="button" data-u="block">' + (u.disabled ? 'Розблокувати' : 'Заблокувати вхід') + '</button>' +
            '<button class="k-btn k-btn-danger k-btn-block" type="button" data-u="del">Видалити акаунт</button>') +
        '</div>',
      actions: [],
    });
    const run = async function (fn, okMsg) {
      try { await fn(); if (okMsg) V.toast(okMsg, 'success'); m.close(); reload(); }
      catch (e) { if (e.status === 401) return expired(); V.toast('⚠️ ' + esc(errText(e)), 'danger', 4000); }
    };
    m.el.querySelectorAll('[data-u]').forEach(function (b) {
      b.onclick = async function () {
        const a = b.dataset.u;
        if (a === 'approve') {
          run(function () { return api('PATCH', '/api/admin/users/' + encodeURIComponent(u.id), { approved: true }); }, '✅ ' + u.name + ' може входити');
        } else if (a === 'temp') {
          if (!(await V.confirm('Тимчасовий пароль для ' + u.name + '?', 'Старий пароль перестане діяти, людину буде виведено з усіх пристроїв. Після входу вона задасть свій.', 'Видати'))) return;
          try {
            const r = await api('POST', '/api/admin/users/' + encodeURIComponent(u.id) + '/reset-password');
            m.close();
            showTemp(u, r.password);
            reload();
          } catch (e) { if (e.status === 401) return expired(); V.toast('⚠️ ' + esc(errText(e)), 'danger', 4000); }
        } else if (a === 'role') {
          const to = u.role === 'admin' ? 'user' : 'admin';
          if (!(await V.confirm(to === 'admin' ? 'Зробити адміном?' : 'Забрати права адміна?', to === 'admin' ? 'Адмін бачить усі акаунти, видає тимчасові паролі, блокує й видаляє акаунти.' : 'Людина більше не бачитиме список акаунтів.', 'Так'))) return;
          run(function () { return api('PATCH', '/api/admin/users/' + encodeURIComponent(u.id), { role: to }); }, to === 'admin' ? '🛡️ Тепер адмін' : 'Права адміна забрано');
        } else if (a === 'block') {
          const to = !u.disabled;
          if (to && !(await V.confirm('Заблокувати ' + u.name + '?', 'Людина вийде з усіх пристроїв і не зможе увійти, поки ви не розблокуєте. Прогрес збережеться.', 'Заблокувати'))) return;
          run(function () { return api('PATCH', '/api/admin/users/' + encodeURIComponent(u.id), { disabled: to }); }, to ? 'Акаунт заблоковано' : 'Акаунт розблоковано');
        } else if (a === 'del') {
          if (!(await V.confirm('Видалити акаунт назавжди?', '<p class="muted">' + esc(u.name) + ' (' + esc(u.email) + '): акаунт і весь його прогрес буде видалено без можливості відновити.</p>', 'Видалити'))) return;
          run(function () { return api('DELETE', '/api/admin/users/' + encodeURIComponent(u.id)); }, 'Акаунт видалено');
        }
      };
    });
  }
  function showTemp(u, pass) {
    const m = V.modal({
      title: 'Тимчасовий пароль',
      body: '<p class="muted">Передайте його <b>' + esc(u.name) + '</b> особисто (не в загальний чат). Пароль показується лише зараз.</p>' +
        '<div class="cl-temp"><code>' + esc(pass) + '</code><button class="k-icon-btn" type="button" data-copy aria-label="Скопіювати">' + icon('copy') + '</button></div>' +
        '<p class="cl-hint cl-hint-left">Пошта для входу: ' + esc(u.email) + '. Після входу гра попросить задати свій пароль.</p>',
      actions: [{ label: 'Готово', kind: 'primary' }],
    });
    m.el.querySelector('[data-copy]').onclick = function () {
      const done = function () { V.toast('Скопійовано', 'success'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(pass).then(done, function () { V.toast('Не вдалося скопіювати — перепишіть вручну'); });
    };
  }

  C.cloud = {
    user: user,
    isAdmin: function () { return !!(user && user.role === 'admin'); },
    profileHtml: profileHtml,
    bindProfile: bindProfile,
    openAccounts: openAccounts,
    logout: logout,
    sync: function () { return push(); },
  };

  // Скрипти внизу <body>: на DOMContentLoaded усі модулі вже завантажені (C.ui для іконок)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
