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

  const K = { token: 'vpdk:token', user: 'vpdk:user', sync: 'vpdk:sync', game: 'vpdk:koloniya-v1', email: 'vpdk:email', team: 'vpdk:dept-team' };
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  function readJSON(k) { try { return JSON.parse(lsGet(k) || 'null'); } catch (e) { return null; } }

  // Моя команда з минулого входу — модулі читають її під час завантаження (до відповіді сервера)
  if (lsGet(K.team)) C.setMyTeam(lsGet(K.team));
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

  /* ==========================================================
     СПІЛЬНИЙ ВІДДІЛ
     • /api/dept — склад і команди з акаунтів, «я», чи можу я записувати, спільний стан гри.
     • /api/state — лише моє: місто, сповіщення, налаштування, що я вже бачив.
     • Мій справжній id у грі — 'me' (міняємо на межі з сервером).
     • Керівник / адмін / заступник записує спільний стан цілком (з версією; якщо хтось встиг раніше —
       зливаємо зміни: числа складаються, списки з id обʼєднуються). Оператор — лише через дії,
       які перевіряє сервер (покупки, подарунки, ставки, дохід міста, запити на призи).
     ========================================================== */
  const P_TOP = ['role', 'actor', 'pendingSummary', 'notices', 'inbox', 'pendingRecap', 'trophies', 'personal'];
  const P_MOD = ['city', 'shell', 'game', 'manager'];
  const P_SUB = { expedition: ['rvq', 'rvDone', 'shown'], auction: ['filter', 'status', 'pendingLines'] };
  let dept = null;            // остання відповідь /api/dept
  let myUid = null;           // мій справжній id (у грі — 'me')
  let writer = false;         // можу записувати спільний стан
  let deptVersion = 0, deptBase = null, lastSharedJson = null;

  function clone(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function remap(x, from, to) {
    if (Array.isArray(x)) return x.map(function (v) { return remap(v, from, to); });
    if (x && typeof x === 'object') {
      const o = {};
      Object.keys(x).forEach(function (k) { o[k === from ? to : k] = remap(x[k], from, to); });
      return o;
    }
    return x === from ? to : x;
  }
  function inLocal(x) { return myUid ? remap(x, myUid, 'me') : x; }
  function toServer(x) { return myUid ? remap(x, 'me', myUid) : x; }
  function localId(uid) { return uid === myUid ? 'me' : uid; }

  function personalOf(st) {
    const p = { dept: true, v: st.v, modules: {} };
    P_TOP.forEach(function (k) { if (k in st) p[k] = st[k]; });
    P_MOD.forEach(function (m) { if (st.modules && st.modules[m]) p.modules[m] = st.modules[m]; });
    Object.keys(P_SUB).forEach(function (m) {
      const src = st.modules && st.modules[m];
      if (!src) return;
      const o = {};
      P_SUB[m].forEach(function (k) { if (k in src) o[k] = src[k]; });
      p.modules[m] = o;
    });
    return p;
  }
  function sharedOf(st) {
    const o = {};
    Object.keys(st).forEach(function (k) { if (P_TOP.indexOf(k) < 0 && k !== 'modules') o[k] = st[k]; });
    o.modules = {};
    Object.keys(st.modules || {}).forEach(function (m) {
      if (P_MOD.indexOf(m) >= 0) return;
      const src = st.modules[m], skip = P_SUB[m] || [], t = {};
      Object.keys(src).forEach(function (k) { if (skip.indexOf(k) < 0) t[k] = src[k]; });
      o.modules[m] = t;
    });
    const c = clone(o);
    if (c.ops && c.ops.me && c.ops.me.phantom) delete c.ops.me;
    return c;
  }
  function compose(shared, personal) {
    const st = clone(shared);
    st.modules = st.modules || {};
    const p = personal || {};
    P_TOP.forEach(function (k) { if (k in p) st[k] = p[k]; });
    Object.keys(p.modules || {}).forEach(function (m) {
      if (P_MOD.indexOf(m) >= 0) st.modules[m] = p.modules[m];
      else if (P_SUB[m]) st.modules[m] = Object.assign(st.modules[m] || {}, p.modules[m]);
    });
    return st;
  }
  // Ролі керівників і адмінів — з акаунтів (Адмін → Акаунти); заступників видають у грі
  function staffRoles(st) {
    if (!st || !dept) return;
    if (!st.roles || typeof st.roles !== 'object') st.roles = {};
    const ids = {};
    (dept.staff || []).forEach(function (s) {
      const id = localId(s.uid), role = s.kind === 'admin' ? 'admin' : 'manager';
      ids[id] = 1;
      const cur = st.roles[id];
      if (!cur || cur.role !== role || (cur.team || null) !== (s.team || null)) st.roles[id] = { role: role, team: s.team || null, until: null, since: st.date || dept.today, staff: true };
    });
    Object.keys(st.roles).forEach(function (id) { if (st.roles[id] && st.roles[id].staff && !ids[id]) delete st.roles[id]; });
  }
  // Новий спільний стан → у поточний C.state на місці (модулі тримають посилання на свої обʼєкти)
  function overlay(sh) {
    const st = C.state;
    if (!st || !sh) return;
    Object.keys(st).forEach(function (k) { if (P_TOP.indexOf(k) < 0 && k !== 'modules' && !(k in sh)) delete st[k]; });
    Object.keys(sh).forEach(function (k) {
      if (P_TOP.indexOf(k) >= 0 || k === 'modules') return;
      if (k === 'ops') {
        const ph = st.ops && st.ops.me && st.ops.me.phantom ? st.ops.me : null;
        st.ops = clone(sh.ops);
        if (ph) st.ops.me = ph;
        return;
      }
      st[k] = clone(sh[k]);
    });
    st.modules = st.modules || {};
    Object.keys(sh.modules || {}).forEach(function (m) {
      if (P_MOD.indexOf(m) >= 0) return;
      const t = st.modules[m] || (st.modules[m] = {}), keep = P_SUB[m] || [], src = sh.modules[m];
      Object.keys(t).forEach(function (k) { if (keep.indexOf(k) < 0) delete t[k]; });
      Object.keys(src).forEach(function (k) { if (keep.indexOf(k) < 0) t[k] = clone(src[k]); });
    });
    afterShared(st);
  }
  function afterShared(st) {
    staffRoles(st);
    const au = st.modules && st.modules.auction;
    if (au && Array.isArray(au.lots)) au.lots.forEach(function (l) {
      l.myBid = 0;
      (l.bids || []).forEach(function (b) { if (b.who === 'me' && b.amount > l.myBid) l.myBid = b.amount; });
    });
  }

  /* ---------- Злиття, якщо спільний стан змінили одночасно (лише для керівників) ----------
     base — що ми бачили, local — наш варіант, remote — новий на сервері.
     Числа: remote + (local − base) (керівник нарахував +150, оператор тим часом витратив 100 — враховано обидва).
     Обʼєкти — по ключах; списки обʼєктів з id — по id (нові наші — на тому ж краї, де додані); інше — наш варіант. */
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function merge3(base, local, remote) {
    if (same(local, base)) return clone(remote);
    if (same(remote, base) || remote === undefined) return clone(local);
    if (typeof local === 'number' && typeof remote === 'number' && typeof base === 'number') return remote + (local - base);
    if (isObj(local) && isObj(remote)) {
      const b = isObj(base) ? base : {}, out = {};
      const keys = {};
      Object.keys(remote).concat(Object.keys(local), Object.keys(b)).forEach(function (k) { keys[k] = 1; });
      Object.keys(keys).forEach(function (k) {
        const inL = k in local, inR = k in remote, inB = k in b;
        if (!inL && inB) { if (inR && !same(remote[k], b[k])) out[k] = clone(remote[k]); return; } // ми видалили
        if (!inR && inB) { if (inL && !same(local[k], b[k])) out[k] = clone(local[k]); return; }   // там видалили
        if (!inR) { out[k] = clone(local[k]); return; }
        if (!inL) { out[k] = clone(remote[k]); return; }
        out[k] = merge3(inB ? b[k] : undefined, local[k], remote[k]);
      });
      return out;
    }
    if (Array.isArray(local) && Array.isArray(remote)) return mergeList(Array.isArray(base) ? base : [], local, remote);
    return clone(local);
  }
  function keyOf(x) { return isObj(x) ? (x.id != null ? 'i:' + x.id : x.d != null && x.eff != null ? 'd:' + x.d : null) : 's:' + JSON.stringify(x); }
  function mergeList(base, local, remote) {
    const keyed = local.concat(remote).every(function (x) { return keyOf(x) !== null; });
    if (!keyed) return clone(local);
    const bMap = {}, lMap = {};
    base.forEach(function (x) { bMap[keyOf(x)] = x; });
    local.forEach(function (x) { lMap[keyOf(x)] = x; });
    const out = [];
    const seen = {};
    remote.forEach(function (x) {
      const k = keyOf(x);
      seen[k] = 1;
      if (bMap[k] && !lMap[k]) return;                       // ми видалили
      out.push(lMap[k] && bMap[k] ? merge3(bMap[k], lMap[k], x) : clone(lMap[k] || x));
    });
    const added = local.filter(function (x) { const k = keyOf(x); return !seen[k] && !bMap[k]; });
    if (!added.length) return out;
    const front = local.length && added.indexOf(local[0]) >= 0;   // стрічки й запити — нові спереду
    return front ? clone(added).concat(out) : out.concat(clone(added));
  }

  /* ---------- Старт ---------- */
  function showWait(kind) {
    mountScreen();
    wake(null);
    const t = kind === 'start'
      ? ['🚀', 'Відділ ще не запущено', 'Спільну гру запускає адміністратор чи керівник — щойно він увійде, зайдіть знову.']
      : ['👥', 'Вас ще не додали до команди', 'Попросіть адміністратора: «Кабінет → Адмін → Акаунти» → ваша команда й роль «Оператор».'];
    body.innerHTML = '<div class="cl-state"><div class="cl-big" aria-hidden="true">' + t[0] + '</div><b>' + esc(t[1]) + '</b><p>' + esc(t[2]) + '</p>' +
      '<button class="k-btn k-btn-primary k-btn-block" type="button" data-cl="retry">' + icon('refresh', 18) + 'Оновити</button>' +
      '<button class="k-btn k-btn-ghost k-btn-block" type="button" data-cl="out">' + icon('logout', 18) + 'Вийти з акаунта</button></div>';
    body.querySelector('[data-cl="retry"]').onclick = afterAuth;
    body.querySelector('[data-cl="out"]').onclick = function () {
      api('POST', '/api/auth/logout', undefined, { timeout: 8000 }).catch(function () { /* ignore */ }).then(function () { dropToken(); [K.user, K.sync, K.game, K.team].forEach(lsDel); location.reload(); });
    };
  }

  async function afterAuth() {
    if (user.mustChange) await showNewPassword();
    showLoading('Завантажуємо відділ…');
    let dep, per;
    try {
      const res = await Promise.all([api('GET', '/api/dept', undefined, { timeout: 75000 }), api('GET', '/api/state', undefined, { timeout: 75000 })]);
      dep = res[0]; per = res[1];
    } catch (e) {
      if (e.status === 401) { dropToken(); return showForm('login', 'Сесія завершилась — увійдіть ще раз.'); }
      return showOffline(afterAuth);
    }
    dept = dep;
    myUid = user.id;
    writer = !!dep.writer;
    if (!dep.me.operator && !writer) return showWait('none');
    if (!dep.data && !writer) return showWait('start');
    // Команду модулі читають під час завантаження — запамʼятовуємо; змінилась — перезавантажуємо сторінку
    const team = dep.me.team || (dep.teams[0] && dep.teams[0].slot) || '';
    if (team && lsGet(K.team) !== team) { lsSet(K.team, team); location.reload(); return; }

    // Моє (місто, сповіщення…): з сервера або невідправлене з цього пристрою
    const mine = sync.owner === user.id;
    if (!mine) { lsDel(K.game); sync = { owner: user.id, version: per.version, dirty: false }; }
    const serverPersonal = per.data && per.data.dept ? per.data : null;
    let personal = serverPersonal;
    if (mine && sync.dirty && sync.version === per.version && hasLocalGame()) personal = personalOf(readJSON(K.game));
    else sync.dirty = false;
    sync.version = per.version;
    saveSync();
    lastJson = personal === serverPersonal && serverPersonal ? JSON.stringify(serverPersonal) : null;

    const shared = dep.data ? inLocal(dep.data) : null;
    if (shared) {
      staffRoles(shared);
      if (!personal || !personal.role) shared.role = dep.me.operator ? 'operator' : 'manager';   // перший вхід на цьому акаунті
      shared.actor = 'me';
    }
    C.useDept({
      roster: dep.roster.map(function (r) { return { id: localId(r.uid), uid: r.uid, name: r.uid === myUid ? user.name : r.name, team: r.team, staff: !!r.staff, activator: !!r.activator }; }),
      teams: dep.teams, me: { team: dep.me.team || team, name: user.name }, today: dep.today,
    });
    deptVersion = dep.version;
    deptBase = shared ? clone(shared) : null;
    lastSharedJson = shared ? JSON.stringify(shared) : null;
    C.preload(shared ? compose(shared, personal) : null);   // null — новий відділ (створює керівник / адмін)
    if (!writer) C.setOpHook(sendOp);
    launch();
    C.ready(postBoot);
  }

  function launch() {
    if (launched) return;
    launched = true;
    C.setMeName(user.name);
    C.cloud.user = user;
    document.documentElement.classList.remove('cl-locked');
    document.documentElement.classList.add('cl-dept');
    closeScreen();
    resolveGate();
  }
  function dropToken() { token = null; lsDel(K.token); }

  /* ---------- Статистика заходів: раз на хвилину і коли вкладку ховають ---------- */
  function hasVisits(b) { return !!b && (b.s > 0 || Object.keys(b.v).length > 0 || Object.keys(b.ms).length > 0); }
  async function sendVisits(keepalive) {
    if (!launched || !token || !C.takeVisits) return;
    const b = C.takeVisits();
    if (!hasVisits(b)) return;
    try { await api('POST', '/api/track', b, { keepalive: !!keepalive, timeout: 15000 }); }
    catch (e) { if (!keepalive && e.status !== 401) C.putBackVisits(b); }
  }
  setInterval(function () { sendVisits(false); }, 60000);
  document.addEventListener('visibilitychange', function () { if (document.hidden) sendVisits(true); });

  /* ---------- Міста колег: перегляд, лайки / дизлайки (анонімно), статистика для адміна ---------- */
  async function cities() {
    const r = await api('GET', '/api/cities', undefined, { timeout: 30000 });
    return { season: r.season, thanks: r.thanks, thanksLeft: r.thanksLeft, list: (r.cities || []).map(function (c) { return Object.assign({}, c, { id: localId(c.uid) }); }) };
  }
  async function react(id, kind) {
    const uid = id === 'me' ? myUid : id;
    const r = await api('POST', '/api/cities/' + encodeURIComponent(uid) + '/react', { kind: kind || 'none' });
    return Object.assign({}, r, { id: localId(r.uid) });
  }
  async function stats(month) { return api('GET', '/api/admin/stats' + (month ? '?month=' + encodeURIComponent(month) : ''), undefined, { timeout: 30000 }); }

  function postBoot() {
    const st = C.state;
    st.actor = 'me';
    staffRoles(st);
    if (C.isPhantom() && st.role !== 'manager') { st.role = 'manager'; C.emit('role', { role: 'manager' }); }
    if (!C.isPhantom() && st.role === 'manager' && !C.roleOf('me')) { st.role = 'operator'; C.emit('role', { role: 'operator' }); }
    if (writer) {
      C.catchUp(dept.today, String(dept.now || '').slice(11, 16));
      // Бали зі старої версії ÷10 переносить сервер (GET /api/dept), тут — нічого, щоб не задвоїти
    }
    if (!C.isPhantom()) C.observeNew();   // і керівник, який теж грає
    C.takeMail();
    afterShared(st);
    C.save();
    if (C.refreshView) C.refreshView();
    if (st.role === 'operator' && C.maybeShowPending) setTimeout(C.maybeShowPending, 700);
    setInterval(function () { refreshDept(false); }, writer ? 30000 : 45000);
  }

  /* ---------- Синхронізація спільного стану ---------- */
  let sharedTimer = 0, sharedBusy = false, sharedAgain = false;
  function scheduleShared() { clearTimeout(sharedTimer); sharedTimer = setTimeout(pushShared, 1500); }
  async function pushShared() {
    clearTimeout(sharedTimer);
    if (!launched || !writer || !C.state) return;
    if (sharedBusy) { sharedAgain = true; return; }
    let data = sharedOf(C.state);
    if (JSON.stringify(data) === lastSharedJson) return;
    sharedBusy = true;
    let merged = false;
    try {
      for (let attempt = 0; attempt < 5; attempt++) {
        try {
          const r = await api('PUT', '/api/dept', '{"version":' + (deptVersion || 0) + ',"data":' + JSON.stringify(toServer(data)) + '}', { gzip: true, timeout: 60000 });
          deptVersion = r.version;
          deptBase = data;
          lastSharedJson = JSON.stringify(data);
          if (merged) { overlay(data); C.emit('change'); if (C.refreshView) C.refreshView(); }
          if (r.version === 1) setTimeout(function () { refreshDept(true); }, 400); // новий відділ: сервер одразу перенесе старі бали
          if (fails) { fails = 0; updateSyncLabel(); }
          return;
        } catch (e) {
          if (e.status === 409) {
            const dep = await api('GET', '/api/dept', undefined, { timeout: 45000 });
            const remote = dep.data ? inLocal(dep.data) : null;
            if (!remote) throw e;
            dept.staff = dep.staff;
            staffRoles(remote);
            data = merge3(deptBase || {}, sharedOf(C.state), remote);
            deptVersion = dep.version;
            deptBase = remote;
            merged = true;
            continue;
          }
          if (e.status === 403) { writer = false; C.setOpHook(sendOp); V.toast('Права керівника змінились — оновлюємо', '', 3000); setTimeout(function () { location.reload(); }, 1500); return; }
          throw e;
        }
      }
    } catch (e) {
      if (e.status === 401) { expired(); return; }
      fails++;
      updateSyncLabel();
      if (fails >= 2 && !offlineToast) { offlineToast = true; V.toast('📴 Немає звʼязку з сервером — дані відділу надішлемо, щойно зʼявиться інтернет.', '', 4500); }
      sharedTimer = setTimeout(pushShared, Math.min(60000, 5000 * fails));
    } finally {
      sharedBusy = false;
      if (sharedAgain) { sharedAgain = false; scheduleShared(); }
    }
  }

  // Відповідь сервера зі спільним станом (після дії оператора чи оновлення)
  function rosterKey(list) { return (list || []).map(function (r) { return r.uid + ':' + r.team; }).sort().join('|'); }
  // Адмін змінив комусь ПІБ — оновлюємо імена на льоту (без перезавантаження)
  function syncNames(list) {
    let ch = false;
    (list || []).forEach(function (r) {
      const o = C.op && C.op(localId(r.uid));
      const nm = String(r.name || '').trim();
      if (!o || !nm || o.name === nm) return;
      const p = nm.split(/\s+/);
      o.name = nm; o.first = p[0]; o.short = p[1] ? p[0] + ' ' + p[1][0] + '.' : p[0];
      if (r.uid === myUid && user && user.name !== nm) setUser(Object.assign({}, user, { name: nm }));
      ch = true;
    });
    return ch;
  }
  function applyDept(r) {
    if (!r) return;
    if (rosterKey(r.roster) !== rosterKey(dept.roster) || !!r.writer !== writer) { location.reload(); return; }
    dept.today = r.today; dept.now = r.now; dept.staff = r.staff;
    if (syncNames(r.roster) && !(r.data && r.data !== 'same')) { C.emit('change'); if (C.refreshView) C.refreshView(); }
    if (r.data && r.data !== 'same') {
      const sh = inLocal(r.data);
      staffRoles(sh);
      deptVersion = r.version;
      deptBase = clone(sh);
      lastSharedJson = JSON.stringify(sh);
      overlay(sh);
      if (!C.isPhantom()) C.observeNew();
      C.takeMail();
      C.emit('change'); C.emit('requests');
      if (C.refreshView) C.refreshView();
    }
  }
  async function refreshDept(force) {
    if (!launched || (!force && document.visibilityState === 'hidden')) return;
    let r;
    try { r = await api('GET', '/api/dept' + (deptVersion ? '?since=' + deptVersion : ''), undefined, { timeout: 45000 }); }
    catch (e) { if (e.status === 401) expired(); return; }
    if (writer && r.data && r.data !== 'same' && JSON.stringify(sharedOf(C.state)) !== lastSharedJson) {
      dept.today = r.today; dept.now = r.now;
      pushShared();          // є наші невідправлені зміни — злиття всередині
    } else applyDept(r);
    if (writer && C.state && C.catchUp(r.today, String(r.now || '').slice(11, 16))) C.save();
  }

  // Дія оператора → сервер перевіряє і повертає новий спільний стан (локально зміна вже показана)
  const opQueue = [];
  let opBusy = false;
  function sendOp(type, args) {
    const a = Object.assign({ type: type }, args || {});
    if (a.to === 'me') a.to = myUid;
    opQueue.push(a);
    runOps();
    return true;
  }
  async function runOps() {
    if (opBusy) return;
    opBusy = true;
    while (opQueue.length) {
      const a = opQueue.shift();
      try {
        applyDept(await api('POST', '/api/dept/act', a, { timeout: 45000 }));
      } catch (e) {
        if (e.status === 401) { expired(); break; }
        V.toast('⚠️ ' + esc(errText(e)), 'danger', 4200);
        opQueue.length = 0;
        refreshDept(true);
      }
    }
    opBusy = false;
  }
  // Для модулів: у режимі оператора дія йде на сервер (true), у керівника — локально і разом зі станом (false)
  function deptOp(type, args) { if (!launched || writer) return false; return sendOp(type, args); }

  /* ==========================================================
     СИНХРОНІЗАЦІЯ МОГО (місто, сповіщення, налаштування)
     ========================================================== */
  let timer = 0, busy = false, again = false, lastJson = null, rev = 0, fails = 0, offlineToast = false, conflictOpen = false;
  function schedule() {
    rev++;
    if (!sync.dirty) { sync.dirty = true; saveSync(); }
    clearTimeout(timer);
    timer = setTimeout(push, 1200);
  }
  C.onSave(function () { if (!launched) return; schedule(); if (writer) scheduleShared(); });

  async function push(opts) {
    const o = opts || {};
    clearTimeout(timer);
    if (!launched || !token || !C.state) return;
    if (busy) { again = true; return; }
    const force = !!(o.force || sync.forceNext);
    const json = JSON.stringify(personalOf(C.state));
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
      title: 'Змінено на іншому пристрої',
      body: '<p class="muted">Ви грали в іншій вкладці чи на іншому пристрої (місто, налаштування). Що лишити?</p>',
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

  // Згортання / закриття — відправляємо; повернулись — підтягуємо, що змінилось у відділі
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', function () {
    if (!launched) return;
    if (document.visibilityState === 'hidden') {
      hiddenAt = Date.now();
      if (sync.dirty) push({ keepalive: true });
      if (writer) pushShared();
      return;
    }
    if (hiddenAt && Date.now() - hiddenAt > 15000) refreshDept(true);
  });
  window.addEventListener('pagehide', function () { if (launched && sync.dirty) push({ keepalive: true }); });
  window.addEventListener('online', function () { if (!launched) return; if (sync.dirty) push(); if (writer) pushShared(); });

  // «Скинути» у спільному відділі — лише моє (місто, налаштування), не дані відділу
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
    [K.user, K.sync, K.game, K.team].forEach(lsDel);   // прогрес цього акаунта не лишаємо на спільному пристрої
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
    let users = [], dinfo = { teams: [], people: {} };
    async function load() {
      try {
        const res = await Promise.all([api('GET', '/api/admin/users'), api('GET', '/api/admin/dept')]);
        users = res[0].users;
        dinfo = res[1];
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
          (dinfo.hidden && dinfo.hidden.length ? '<p class="cl-note">У грі до 4 команд, тож ці команди зі старої версії поза грою: ' + esc(dinfo.hidden.join(', ')) + '. Перенесіть людей у команди гри.</p>' : '') +
        users.map(function (u, i) {
          return '<button class="cl-urow' + (u.disabled ? ' is-off' : '') + '" type="button" data-i="' + i + '">' +
            '<span class="cl-uava" aria-hidden="true">' + esc((u.name || u.email).charAt(0).toUpperCase()) + '</span>' +
            '<span class="cl-umain"><b>' + esc(u.name) + (u.id === user.id ? ' <em>(ви)</em>' : '') + '</b><small>' + esc(u.email) + '</small>' +
              '<small class="cl-urole">' + esc(roleText(dinfo, u.id)) + pointsText(u.id) + '</small>' +
              '<small>Вхід: ' + esc(when(u.lastLoginAt)) + '</small></span>' +
            '<span class="cl-utags">' + (u.pending ? '<span class="cl-badge is-new">Нова заявка</span>' : '') + (u.role === 'admin' ? '<span class="cl-badge">Адмін</span>' : '') + (u.disabled ? '<span class="cl-badge is-off">Заблоковано</span>' : '') +
              (u.mustChange ? '<span class="cl-badge is-wait">Тимч. пароль</span>' : '') + '</span>' +
            (C.ui && C.ui.icon ? C.ui.icon('chevronR', 18) : '') + '</button>';
        }).join('');
      box.querySelectorAll('[data-i]').forEach(function (b) { b.onclick = function () { openUser(users[+b.dataset.i], load, dinfo); }; });
    }
    load();
  }
  const KIND_NAMES = { operator: 'Оператор', activator: 'Активатор', manager: 'Керівник команди', admin: 'Адмін відділу', none: 'Не грає' };
  function teamName(di, slot) { const t = (di.teams || []).find(function (x) { return x.slot === slot; }); return t ? t.name : ''; }
  function roleText(di, id) {
    const p = (di.people || {})[id];
    if (!p) return 'Не грає (чекає підтвердження або заблоковано)';
    if (p.kind === 'operator' || p.kind === 'activator') return (p.kind === 'activator' ? 'Активатор' : 'Оператор') + (p.team ? ' · ' + teamName(di, p.team) : ' · без команди — не в грі');
    if (p.kind === 'manager') return 'Керівник' + (p.team ? ' ' + teamName(di, p.team) : ' · оберіть команду');
    return KIND_NAMES[p.kind] || p.kind;
  }
  // Point людини (якщо вона грає у відділі)
  function pointsText(uid) {
    const st = C.state && C.opState && C.opState(localId(uid));
    return st && C.op && C.op(localId(uid)) ? ' · ' + V.fmt((st.coins || 0) - (st.reserved || 0)) + ' Point' : '';
  }
  function deptHtml(di, u) {
    const p = (di.people || {})[u.id] || { kind: 'none', team: null };
    return '<div class="cl-dept-edit"><b>У грі</b>' +
      '<label class="cl-field"><span>Роль</span><select class="cl-input" data-dk>' + Object.keys(KIND_NAMES).map(function (k) {
        return '<option value="' + k + '"' + (p.kind === k ? ' selected' : '') + '>' + esc(KIND_NAMES[k]) + '</option>';
      }).join('') + '</select></label>' +
      '<label class="cl-field"><span>Команда</span><select class="cl-input" data-dt><option value="">— без команди —</option>' + (di.teams || []).map(function (t) {
        return '<option value="' + esc(t.slot) + '"' + (p.team === t.slot ? ' selected' : '') + '>' + esc(t.name) + '</option>';
      }).join('') + '</select></label>' +
      '<button class="k-btn k-btn-primary k-btn-block" type="button" data-u="dept">Зберегти роль і команду</button>' +
      '<p class="cl-hint cl-hint-left">Оператор — грає й отримує бали з таблиці. Активатор — те саме, але його бали з таблиці спершу × 0,65 (Адмін → Бали). Керівник команди вносить видачі й погоджує призи. Адмін відділу — усе, включно з налаштуваннями. Керівник і адмін з командою теж грають (місто, аукціон, подарунки), але їх не видно в рейтингах і стрічці.</p></div>';
  }
  function openUser(u, reload, di) {
    di = di || { teams: [], people: {} };
    const self = u.id === user.id;
    const m = V.modal({
      title: u.name,
      body: '<div class="cl-uinfo"><div><span>Пошта</span><b>' + esc(u.email) + '</b></div>' +
          '<div><span>Зареєстровано</span><b>' + esc(when(u.createdAt)) + '</b></div>' +
          '<div><span>Останній вхід</span><b>' + esc(when(u.lastLoginAt)) + '</b></div>' +
          '<div><span>Прогрес збережено</span><b>' + esc(when(u.savedAt)) + (u.bytes ? ' · ' + Math.max(1, Math.round(u.bytes / 1024)) + ' КБ' : '') + '</b></div></div>' +
        '<div class="cl-dept-edit"><b>ПІБ</b>' +
          '<label class="cl-field"><span>Як у таблиці Excel — тоді бали знайдуть людину самі</span><input class="cl-input" data-dn type="text" maxlength="60" autocomplete="off" value="' + esc(u.name) + '"></label>' +
          '<button class="k-btn k-btn-soft k-btn-block" type="button" data-u="name">Зберегти ПІБ</button></div>' +
        (u.pending ? '' : deptHtml(di, u)) +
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
      try { await fn(); if (okMsg) V.toast(okMsg, 'success'); m.close(); reload(); return true; }
      catch (e) { if (e.status === 401) return expired(); V.toast('⚠️ ' + esc(errText(e)), 'danger', 4000); return false; }
    };
    m.el.querySelectorAll('[data-u]').forEach(function (b) {
      b.onclick = async function () {
        const a = b.dataset.u;
        if (a === 'dept') {
          const kind = m.el.querySelector('[data-dk]').value, team = m.el.querySelector('[data-dt]').value;
          if ((kind === 'operator' || kind === 'activator' || kind === 'manager') && !team) { V.toast('Оберіть команду', 'danger'); return; }
          run(function () { return api('PATCH', '/api/admin/users/' + encodeURIComponent(u.id) + '/dept', { kind: kind, team: team || null }); }, '✅ ' + u.name + ': ' + KIND_NAMES[kind] + (team ? ' · ' + teamName(di, team) : ''))
            .then(function () { if (C.cloud && C.cloud.refresh) setTimeout(C.cloud.refresh, 400); });
        } else if (a === 'name') {
          const nm = m.el.querySelector('[data-dn]').value.replace(/\s+/g, ' ').trim();
          if (nm.length < 2 || nm.length > 60) { V.toast('ПІБ — від 2 до 60 символів', 'danger'); return; }
          if (nm === u.name) { V.toast('ПІБ не змінився'); return; }
          run(function () { return api('PATCH', '/api/admin/users/' + encodeURIComponent(u.id), { name: nm }); }, '✅ ПІБ змінено: ' + nm)
            .then(function (ok) {
              if (!ok) return;
              if (self) { setUser(Object.assign({}, user, { name: nm })); if (C.setMeName) C.setMeName(nm); }
              if (C.cloud && C.cloud.refresh) setTimeout(C.cloud.refresh, 400);
            });
        } else if (a === 'approve') {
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
    deptOp: deptOp,
    isWriter: function () { return writer; },
    refresh: function () { return refreshDept(true); },
    cities: cities, react: react, stats: stats, localId: function (uid) { return localId(uid); },
    dept: function () { return dept; },
  };

  // Скрипти внизу <body>: на DOMContentLoaded усі модулі вже завантажені (C.ui для іконок)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
