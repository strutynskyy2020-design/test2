/* ==========================================================
   VPDK — спільні демо-дані та утиліти для всіх прототипів.
   Підключення:  <script src="../shared/common.js"></script>
   Глобальний об'єкт: window.VPDK
   ========================================================== */
(function () {
  'use strict';

  /* ---------- Безпечний localStorage ---------- */
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  function lsRemove(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }

  /* ---------- Тема (світла / темна) ---------- */
  const THEME_KEY = 'vpdk-theme';
  const savedTheme = lsGet(THEME_KEY);
  if (savedTheme === 'light' || savedTheme === 'dark') document.documentElement.dataset.theme = savedTheme;
  function currentTheme() {
    const t = document.documentElement.dataset.theme;
    if (t) return t;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function toggleTheme() {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    lsSet(THEME_KEY, next);
  }

  /* ---------- Генератор випадкових чисел із зерном ---------- */
  function rng(seed) {
    let a = (typeof seed === 'string' ? hash(seed) : seed) >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function randInt(rand, min, max) { return Math.floor(rand() * (max - min + 1)) + min; }
  function pick(arr, rand) { return arr[Math.floor((rand || Math.random)() * arr.length)]; }

  /* ---------- Команди та оператори ---------- */
  const TEAMS = [
    { id: 'sokoly', name: 'Соколи', icon: '🦅' },
    { id: 'vovky', name: 'Вовки', icon: '🐺' },
    { id: 'vedmedi', name: 'Ведмеді', icon: '🐻' },
  ];

  // skill — множник для «ботів» (як швидко вони роблять видачі у симуляції)
  // monthIssues — скільки видач уже зроблено цього місяця (стартові демо-дані)
  const OPERATORS = [
    { id: 'me',   name: 'Олена Коваль',     avatar: '🦊', team: 'sokoly',  skill: 1.00, monthIssues: 182, isMe: true },
    { id: 'op2',  name: 'Андрій Мельник',   avatar: '🐯', team: 'sokoly',  skill: 1.18, monthIssues: 214 },
    { id: 'op3',  name: 'Ірина Шевчук',     avatar: '🦉', team: 'sokoly',  skill: 0.92, monthIssues: 167 },
    { id: 'op4',  name: 'Максим Бондар',    avatar: '🐼', team: 'sokoly',  skill: 0.81, monthIssues: 139 },
    { id: 'op5',  name: 'Наталія Ткаченко', avatar: '🦄', team: 'vovky',   skill: 1.25, monthIssues: 236 },
    { id: 'op6',  name: 'Дмитро Кравець',   avatar: '🐺', team: 'vovky',   skill: 1.05, monthIssues: 193 },
    { id: 'op7',  name: 'Юлія Олійник',     avatar: '🐰', team: 'vovky',   skill: 0.88, monthIssues: 158 },
    { id: 'op8',  name: 'Сергій Поліщук',   avatar: '🦁', team: 'vovky',   skill: 0.97, monthIssues: 176 },
    { id: 'op9',  name: 'Марія Лисенко',    avatar: '🐨', team: 'vedmedi', skill: 1.10, monthIssues: 201 },
    { id: 'op10', name: 'Олег Мороз',       avatar: '🐻', team: 'vedmedi', skill: 0.85, monthIssues: 149 },
    { id: 'op11', name: 'Катерина Савчук',  avatar: '🐱', team: 'vedmedi', skill: 1.02, monthIssues: 188 },
    { id: 'op12', name: 'Віталій Гончар',   avatar: '🐸', team: 'vedmedi', skill: 0.76, monthIssues: 128 },
  ].map(function (o) {
    const parts = o.name.split(' ');
    return Object.assign({}, o, { short: parts[0] + ' ' + parts[1][0] + '.', first: parts[0] });
  });

  function op(id) { return OPERATORS.find(function (o) { return o.id === id; }); }
  function me() { return op('me'); }
  function team(id) { return TEAMS.find(function (t) { return t.id === id; }); }
  function teamMembers(teamId) { return OPERATORS.filter(function (o) { return o.team === teamId; }); }
  function bots() { return OPERATORS.filter(function (o) { return !o.isMe; }); }

  /* ---------- Каталог бонусів (спільний) ----------
     category: real | virtual | social
     stock: null = без обмежень
     approval: true = потребує підтвердження керівника */
  const REWARDS = [
    { id: 'early_leave',  icon: '⏰', title: 'Піти на 1 год раніше',        category: 'real',    price: 400,  stock: null, approval: true,  desc: 'Одноразово, у погоджений з керівником день.' },
    { id: 'long_lunch',   icon: '🍱', title: 'Довгий обід (+30 хв)',        category: 'real',    price: 250,  stock: null, approval: true,  desc: 'Додаткові 30 хвилин до обідньої перерви.' },
    { id: 'day_off',      icon: '🏖️', title: 'Додатковий вихідний',         category: 'real',    price: 2500, stock: 3,    approval: true,  desc: 'Оплачуваний вихідний день протягом місяця.' },
    { id: 'shift_choice', icon: '📅', title: 'Вибір зміни на тиждень',      category: 'real',    price: 800,  stock: null, approval: true,  desc: 'Обираєте зручний графік на наступний тиждень.' },
    { id: 'vacation',     icon: '✈️', title: 'Пріоритет у виборі відпустки', category: 'real',    price: 3000, stock: 1,    approval: true,  desc: 'Першим обираєте дати відпустки на сезон.' },
    { id: 'coffee_week',  icon: '☕', title: 'Кава на тиждень',             category: 'real',    price: 300,  stock: null, approval: false, desc: 'Щодня одна кава з кав’ярні поруч.' },
    { id: 'snack_box',    icon: '🍫', title: 'Бокс смаколиків',             category: 'real',    price: 350,  stock: 15,   approval: false, desc: 'Набір снеків на робоче місце.' },
    { id: 'hoodie',       icon: '👕', title: 'Худі з фірмовим мерчем',      category: 'real',    price: 1500, stock: 5,    approval: false, desc: 'Тепле худі з логотипом команди.' },
    { id: 'cert_500',     icon: '🎁', title: 'Сертифікат на 500 ₴',         category: 'real',    price: 2000, stock: 10,   approval: false, desc: 'Подарунковий сертифікат у популярний магазин.' },
    { id: 'cinema',       icon: '🎬', title: '2 квитки в кіно',             category: 'real',    price: 900,  stock: 8,    approval: false, desc: 'На будь-який сеанс у вихідні.' },
    { id: 'course',       icon: '📚', title: 'Онлайн-курс на вибір',        category: 'real',    price: 1800, stock: null, approval: true,  desc: 'Навчання за рахунок компанії.' },
    { id: 'parking',      icon: '🅿️', title: 'Паркомісце на місяць',        category: 'real',    price: 1200, stock: 2,    approval: true,  desc: 'Найближче місце біля входу.' },
    { id: 'frame_gold',   icon: '🖼️', title: 'Золота рамка аватара',        category: 'virtual', price: 150,  stock: null, approval: false, desc: 'Виділяє вас у рейтингу.' },
    { id: 'title_king',   icon: '👑', title: 'Титул «Король видач»',         category: 'virtual', price: 300,  stock: null, approval: false, desc: 'Відображається біля імені.' },
    { id: 'nick_color',   icon: '🌈', title: 'Кольоровий нік',              category: 'virtual', price: 120,  stock: null, approval: false, desc: 'Ваше ім’я — веселкою.' },
    { id: 'theme_space',  icon: '🌌', title: 'Тема профілю «Космос»',       category: 'virtual', price: 200,  stock: null, approval: false, desc: 'Анімований фон профілю.' },
    { id: 'anim_fire',    icon: '🔥', title: 'Вогняна анімація видачі',      category: 'virtual', price: 250,  stock: null, approval: false, desc: 'Ефект полум’я при кожній видачі.' },
    { id: 'thanks',       icon: '💌', title: 'Публічна подяка колезі',       category: 'social',  price: 50,   stock: null, approval: false, desc: 'Подяка з’являється у стрічці команди.' },
    { id: 'team_pizza',   icon: '🍕', title: 'Внесок у командну піцу',       category: 'social',  price: 200,  stock: null, approval: false, desc: 'Збираємо разом — піца для всієї команди.' },
    { id: 'lunch_boss',   icon: '🤝', title: 'Обід з керівником',            category: 'social',  price: 1000, stock: 1,    approval: true,  desc: 'Неформальна розмова про розвиток і ідеї.' },
  ];
  const REWARD_CATEGORIES = { real: 'Реальні', virtual: 'Віртуальні', social: 'Соціальні' };
  function reward(id) { return REWARDS.find(function (r) { return r.id === id; }); }

  /* ---------- Видачі (симуляція) ----------
     У реальній системі дані приходять із CRM / 1С автоматично.
     Помилкова видача монет не дає — якість важливіша за кількість. */
  const ISSUE_KINDS = {
    ok:    { kind: 'ok',    icon: '✅', label: 'Видача без помилок',    coins: 10, xp: 10 },
    star:  { kind: 'star',  icon: '⭐', label: 'Клієнт поставив 5★',     coins: 15, xp: 15 },
    error: { kind: 'error', icon: '⚠️', label: 'Помилка в документах',  coins: 0,  xp: 2 },
  };
  function simulateIssuance(rand) {
    const r = (rand || Math.random)();
    const k = r < 0.08 ? 'error' : r < 0.22 ? 'star' : 'ok';
    return Object.assign({ ts: Date.now() }, ISSUE_KINDS[k]);
  }
  function rewardText(res) {
    if (!res.coins) return res.icon + ' без монет';
    return '+' + res.coins + ' 🪙';
  }

  /* ---------- Рівні за досвідом ---------- */
  function xpForLevel(level) { return 100 + (level - 1) * 50; } // скільки XP треба з рівня level на level+1
  function levelInfo(xp) {
    let level = 1;
    let rest = Math.max(0, Math.floor(xp || 0));
    while (rest >= xpForLevel(level)) { rest -= xpForLevel(level); level++; }
    const need = xpForLevel(level);
    return { level: level, xpInLevel: rest, xpForNext: need, pct: (rest / need) * 100 };
  }

  /* ---------- Збереження стану прототипу ---------- */
  // const s = VPDK.state('liga', { coins: 0 }); s.data.coins += 10; s.save(); s.reset();
  function state(ns, defaults) {
    const key = 'vpdk:' + ns;
    const base = typeof defaults === 'function' ? defaults() : JSON.parse(JSON.stringify(defaults || {}));
    let saved = null;
    try { saved = JSON.parse(lsGet(key)); } catch (e) { saved = null; }
    const data = saved && typeof saved === 'object' ? Object.assign(base, saved) : base;
    const s = {
      data: data,
      save: function () { lsSet(key, JSON.stringify(s.data)); },
      clear: function () { lsRemove(key); },
      reset: function () { lsRemove(key); location.reload(); },
    };
    return s;
  }

  /* ---------- Форматування ---------- */
  const nf = new Intl.NumberFormat('uk-UA');
  function fmt(n) { return nf.format(Math.round(n || 0)); }
  function plural(n, one, few, many) {
    const a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return many;
    if (b > 1 && b < 5) return few;
    if (b === 1) return one;
    return many;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function timeAgo(ts) {
    const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 30) return 'щойно';
    if (s < 3600) { const m = Math.max(1, Math.round(s / 60)); return m + ' хв тому'; }
    if (s < 86400) { const h = Math.round(s / 3600); return h + ' год тому'; }
    const d = Math.round(s / 86400); return d + ' ' + plural(d, 'день', 'дні', 'днів') + ' тому';
  }
  // 3725000 мс -> "1:02:05", 65000 -> "01:05", з днями -> "2д 04:12:09"
  function countdown(ms) {
    let s = Math.max(0, Math.floor(ms / 1000));
    const d = Math.floor(s / 86400); s -= d * 86400;
    const h = Math.floor(s / 3600); s -= h * 3600;
    const m = Math.floor(s / 60); s -= m * 60;
    const p = function (x) { return String(x).padStart(2, '0'); };
    if (d) return d + 'д ' + p(h) + ':' + p(m) + ':' + p(s);
    if (h) return h + ':' + p(m) + ':' + p(s);
    return p(m) + ':' + p(s);
  }

  /* ---------- DOM-хелпери ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  function bump(el) { if (!el) return; el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }

  /* ---------- Тости ---------- */
  // type: info | success | danger | coin.  msg — HTML (довірений текст)
  function toast(msg, type, ms) {
    let wrap = $('.toast-wrap');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
    const t = document.createElement('div');
    t.className = 'toast' + (type && type !== 'info' ? ' toast-' + type : '');
    t.innerHTML = msg;
    wrap.appendChild(t);
    while (wrap.children.length > 4) wrap.firstElementChild.remove();
    void t.offsetWidth;
    t.classList.add('show');
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 300); }, ms || 2600);
  }

  /* ---------- Модальні вікна ---------- */
  // VPDK.modal({ title, body: '<p>HTML</p>', actions: [{ label, kind: 'primary'|'ghost'|..., value, onClick(overlayEl) -> false щоб не закривати }], onClose(value), wide })
  function modal(opts) {
    const o = opts || {};
    const ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.innerHTML =
      '<div class="modal' + (o.wide ? ' modal-wide' : '') + '" role="dialog" aria-modal="true">' +
        '<div class="modal-head"><h3>' + esc(o.title || '') + '</h3><button class="modal-x" aria-label="Закрити">×</button></div>' +
        '<div class="modal-body">' + (o.body || '') + '</div>' +
        '<div class="modal-actions"></div>' +
      '</div>';
    const actionsEl = ov.querySelector('.modal-actions');
    let closed = false;
    function close(value) {
      if (closed) return; closed = true;
      ov.classList.remove('show');
      document.removeEventListener('keydown', onKey);
      setTimeout(function () { ov.remove(); }, 200);
      if (o.onClose) o.onClose(value);
    }
    function onKey(e) { if (e.key === 'Escape') close(undefined); }
    (o.actions || [{ label: 'Закрити' }]).forEach(function (a) {
      const b = document.createElement('button');
      b.className = 'btn ' + (a.kind ? 'btn-' + a.kind : 'btn-ghost');
      b.textContent = a.label;
      b.disabled = !!a.disabled;
      b.onclick = function () { const r = a.onClick ? a.onClick(ov) : undefined; if (r !== false) close(a.value); };
      actionsEl.appendChild(b);
    });
    if (!actionsEl.children.length) actionsEl.remove();
    ov.querySelector('.modal-x').onclick = function () { close(undefined); };
    ov.addEventListener('mousedown', function (e) { if (e.target === ov) close(undefined); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
    void ov.offsetWidth; // примусовий reflow, щоб спрацював transition (без залежності від rAF)
    ov.classList.add('show');
    return { el: ov, close: close };
  }
  // await VPDK.confirm('Купити?', '<p>HTML</p>', 'Купити') -> true / false
  function confirmDialog(title, bodyHtml, okLabel) {
    return new Promise(function (resolve) {
      modal({
        title: title,
        body: bodyHtml ? (bodyHtml.charAt(0) === '<' ? bodyHtml : '<p class="muted">' + esc(bodyHtml) + '</p>') : '',
        actions: [{ label: 'Скасувати', value: false }, { label: okLabel || 'Підтвердити', kind: 'primary', value: true }],
        onClose: function (v) { resolve(v === true); },
      });
    });
  }

  /* ---------- Ефекти ---------- */
  function confetti(count) {
    const colors = ['#6c4cff', '#f5a700', '#16a34a', '#0ea5c6', '#ef4444', '#ec4899', '#a78bfa'];
    const wrap = document.createElement('div');
    wrap.className = 'confetti';
    const n = count || 90;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('i');
      p.style.left = Math.random() * 100 + 'vw';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = Math.random() * 0.35 + 's';
      p.style.animationDuration = 1.7 + Math.random() * 1.5 + 's';
      p.style.setProperty('--dx', Math.random() * 220 - 110 + 'px');
      p.style.setProperty('--rot', Math.random() * 900 - 450 + 'deg');
      if (Math.random() < 0.3) { p.style.width = '10px'; p.style.height = '10px'; p.style.borderRadius = '50%'; }
      wrap.appendChild(p);
    }
    document.body.appendChild(wrap);
    setTimeout(function () { wrap.remove(); }, 3800);
  }
  // Плаваючий текст над елементом: VPDK.floatText(btn, '+10 🪙')
  function floatText(anchor, text, color) {
    const r = anchor.getBoundingClientRect();
    const f = document.createElement('div');
    f.className = 'float-text';
    f.textContent = text;
    if (color) f.style.color = color;
    f.style.left = r.left + r.width / 2 + (Math.random() * 40 - 20) + 'px';
    f.style.top = r.top - 4 + 'px';
    document.body.appendChild(f);
    setTimeout(function () { f.remove(); }, 1200);
  }

  /* ---------- Топбар ----------
     const tb = VPDK.topbar({ title, subtitle, icon, stats: [{ id, icon, value, label, kind: 'coin'|'xp'|'primary'|'success' }], onReset })
     tb.update(stats) — перемалювати пілюлі;  tb.bump('coins') — анімація пілюлі */
  function topbar(opts) {
    const o = opts || {};
    const host = typeof o.mount === 'string' ? $(o.mount) : (o.mount || $('#topbar'));
    host.classList.add('topbar');
    host.innerHTML =
      '<div class="topbar-inner">' +
        '<a class="topbar-back" href="../index.html" title="До всіх прототипів" aria-label="До всіх прототипів">←</a>' +
        '<div class="topbar-title">' +
          '<div class="topbar-h">' + (o.icon ? '<span>' + o.icon + '</span>' : '') + '<span class="ellipsis">' + esc(o.title || '') + '</span></div>' +
          (o.subtitle ? '<div class="topbar-sub">' + esc(o.subtitle) + '</div>' : '') +
        '</div>' +
        '<div class="topbar-stats"></div>' +
        '<div class="topbar-actions">' +
          '<button class="btn btn-ghost btn-icon" data-act="theme" title="Світла / темна тема" aria-label="Змінити тему">🌓</button>' +
          '<button class="btn btn-ghost btn-sm" data-act="reset" title="Скинути демо-дані" aria-label="Скинути демо-дані">↺<span class="hide-sm"> Скинути</span></button>' +
        '</div>' +
      '</div>';
    const statsEl = host.querySelector('.topbar-stats');
    host.querySelector('[data-act="theme"]').onclick = toggleTheme;
    host.querySelector('[data-act="reset"]').onclick = function () {
      confirmDialog('Скинути демо?', 'Увесь прогрес у цьому прототипі буде видалено.', 'Скинути').then(function (ok) {
        if (!ok) return;
        if (o.onReset) o.onReset(); else location.reload();
      });
    };
    function update(list) {
      statsEl.innerHTML = (list || []).map(function (s) {
        return '<div class="pill' + (s.kind ? ' pill-' + s.kind : '') + '"' + (s.id ? ' data-stat="' + esc(s.id) + '"' : '') + ' title="' + esc(s.label || '') + '">' +
          '<span class="pill-icon">' + (s.icon || '') + '</span><span class="pill-val">' + s.value + '</span>' +
          (s.label ? '<span class="pill-label">' + esc(s.label) + '</span>' : '') + '</div>';
      }).join('');
    }
    update(o.stats);
    return {
      el: host,
      update: update,
      bump: function (id) { bump(statsEl.querySelector('[data-stat="' + id + '"]')); },
    };
  }

  /* ---------- Панель «Оформити видачу» (демо) ----------
     VPDK.issuePanel('#issue', { onIssue(results, anchorEl) {...} })
     results — масив результатів simulateIssuance(): 1 шт. або 10 шт. (кнопка «+10»). */
  function issuePanel(mount, opts) {
    const o = opts || {};
    const host = typeof mount === 'string' ? $(mount) : mount;
    host.innerHTML =
      '<div class="issue-panel">' +
        '<button class="issue-btn" type="button"><span>📦</span><span>' + esc(o.label || 'Оформити видачу') + '</span></button>' +
        '<div class="issue-row">' +
          '<button class="btn btn-sm" type="button" data-n="5">+5 видач</button>' +
          '<button class="btn btn-sm" type="button" data-n="10">+10 видач</button>' +
        '</div>' +
        '<div class="issue-last" aria-live="polite"></div>' +
        '<div class="issue-hint">' + esc(o.hint || 'Демо: у робочій версії видачі підтягуються з CRM автоматично') + '</div>' +
      '</div>';
    const main = host.querySelector('.issue-btn');
    const last = host.querySelector('.issue-last');
    function run(n, anchor) {
      const res = [];
      for (let i = 0; i < n; i++) res.push(simulateIssuance());
      const coins = res.reduce(function (a, r) { return a + r.coins; }, 0);
      const errors = res.filter(function (r) { return r.kind === 'error'; }).length;
      if (n === 1) last.innerHTML = res[0].icon + ' ' + esc(res[0].label) + (res[0].coins ? ' · <b>+' + res[0].coins + ' 🪙</b>' : ' · монети не нараховано');
      else last.innerHTML = '📦 ' + n + ' ' + plural(n, 'видача', 'видачі', 'видач') + ' · <b>+' + coins + ' 🪙</b>' + (errors ? ' · ⚠️ помилок: ' + errors : '');
      floatText(anchor, coins ? '+' + coins + ' 🪙' : '⚠️ 0 🪙', coins ? null : 'var(--danger)');
      if (o.onIssue) o.onIssue(res, anchor);
    }
    main.onclick = function () { run(1, main); };
    host.querySelectorAll('[data-n]').forEach(function (b) { b.onclick = function () { run(Number(b.dataset.n), b); }; });
    return { el: host, run: run };
  }

  window.VPDK = {
    // дані
    TEAMS: TEAMS, OPERATORS: OPERATORS, REWARDS: REWARDS, REWARD_CATEGORIES: REWARD_CATEGORIES, ISSUE_KINDS: ISSUE_KINDS,
    op: op, me: me, team: team, teamMembers: teamMembers, bots: bots, reward: reward,
    // логіка
    simulateIssuance: simulateIssuance, rewardText: rewardText, levelInfo: levelInfo, xpForLevel: xpForLevel,
    state: state, rng: rng, randInt: randInt, pick: pick,
    // формат
    fmt: fmt, plural: plural, esc: esc, timeAgo: timeAgo, countdown: countdown,
    // DOM / UI
    $: $, $$: $$, h: h, bump: bump, toast: toast, modal: modal, confirm: confirmDialog,
    confetti: confetti, floatText: floatText, topbar: topbar, issuePanel: issuePanel,
    toggleTheme: toggleTheme,
  };
})();
