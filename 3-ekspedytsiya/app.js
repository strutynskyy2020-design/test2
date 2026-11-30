/* ==========================================================
   Концепт 3 — «Командна експедиція»
   Кожна видача без помилок = паливо ⛽ для корабля команди.
   Кораблі летять маршрутом планет до мети сезону.
   ========================================================== */
(function () {
  'use strict';

  const V = window.VPDK;
  const $ = V.$;
  const esc = V.esc;
  const fmt = V.fmt;
  const plural = V.plural;
  const NS = 'http://www.w3.org/2000/svg';

  /* ---------- Налаштування гри ---------- */
  const VERSION = 1;
  const MY_TEAM = V.me().team;
  const GOAL = 3000;                         // ⛽ на команду за сезон (місяць)
  const FUEL = { ok: 1, star: 2, error: 0 };  // паливо за видачу
  const AVG_FUEL = 1.06;                      // у середньому ⛽ за одну видачу
  const TURBO_MULT = 1.5;
  const TURBO_MS = 10 * 60 * 1000;
  const TICK_MS = 3000;                       // крок симуляції колег і суперників
  const BOT_RATE = 0.38;                      // імовірність видачі бота за крок (× skill)
  const PRICE = { turbo: 300, thanks: 50, tank: 250 };
  const TANK_FUEL = 40;
  const THANKS_GIFT = 25;
  const BOT_STREAK = 10;
  const MY_STREAK = 25;
  const FEM = { me: 1, op3: 1, op5: 1, op7: 1, op9: 1, op11: 1 };
  const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
  const PLACE = ['', '1-ше', '2-ге', '3-тє'];
  const MEDALS = ['🥇', '🥈', '🥉'];
  const THANKS_MSGS = ['Дякую за допомогу з чергою!', 'Ти рятуєш зміну 🙌', 'Дякую за підказку з документами!', 'Супер командна робота!'];
  const REPLIES = ['Навзаєм! Разом долетимо 🚀', 'Дякую! Летимо далі 💪', 'Завжди на зв’язку 🤝'];

  // Чекпоінти маршруту. r — радіус планети на карті.
  const CPS = [
    { name: 'Орбіта', label: 'Орбіта', gen: 'орбіти', pct: 0, kind: 'earth', r: 24, emoji: '🌍' },
    { name: 'Місяць', label: 'Місяць', gen: 'Місяця', pct: 15, kind: 'moon', r: 17, emoji: '🌙',
      reward: { icon: '🍩', title: 'Солодощі для команди', short: 'Солодощі', status: 'Отримано' } },
    { name: 'Станція Альфа', label: 'Станція Альфа', gen: 'Станції Альфа', pct: 30, kind: 'station', r: 20, emoji: '🛰️',
      reward: { icon: '🍕', title: 'Піца для команди', short: 'Піца', status: 'Замовлено на п’ятницю' } },
    { name: 'Марс', label: 'Марс', gen: 'Марса', pct: 50, kind: 'mars', r: 21, emoji: '🔴',
      reward: { icon: '🎬', title: 'Кіновечір', short: 'Кіновечір', status: 'Бронюємо зал на суботу' } },
    { name: 'Пояс астероїдів', label: 'Пояс астероїдів', gen: 'Поясу астероїдів', pct: 70, kind: 'belt', r: 26, emoji: '☄️',
      reward: { icon: '🎳', title: 'Тімбілдинг: боулінг', short: 'Боулінг', status: 'Заплановано на наступний тиждень' } },
    { name: 'Юпітер', label: 'Юпітер', gen: 'Юпітера', pct: 85, kind: 'jupiter', r: 32, emoji: '🪐',
      reward: { icon: '🏖️', title: '+½ вихідного кожному', short: '½ вихідного', status: 'Нараховано в табель' } },
    { name: 'Сатурн', label: 'Фінал: Сатурн', gen: 'Сатурна', pct: 100, kind: 'saturn', r: 24, emoji: '🪐',
      reward: { icon: '🎉', title: 'Корпоратив + 1000 🪙 кожному', short: 'Корпоратив', status: '1000 🪙 нараховано, корпоратив — у кінці сезону', coins: 1000 } },
  ];

  const CHALLENGES = [
    { target: 300, fuel: 100, coins: 100 },
    { target: 450, fuel: 150, coins: 150 },
    { target: 600, fuel: 200, coins: 200 },
  ];

  // Стартові дані: [паливо за сезон, паливо за тиждень, подяк]
  const START = {
    me: [262, 58, 3], op2: [318, 71, 5], op3: [289, 63, 4], op4: [241, 49, 2],
    op5: [402, 88, 0], op6: [338, 70, 0], op7: [279, 57, 0], op8: [316, 66, 0],
    op9: [262, 60, 0], op10: [196, 41, 0], op11: [244, 55, 0], op12: [168, 36, 0],
  };

  // Макети карти: широкий (десктоп) і високий (мобільний)
  const LAYOUTS = {
    wide: { w: 900, h: 430, pts: [[60, 330], [185, 168], [320, 330], [452, 165], [588, 330], [716, 160], [836, 312]] },
    tall: { w: 400, h: 790, pts: [[70, 728], [160, 622], [70, 516], [160, 410], [70, 304], [160, 198], [76, 92]] },
  };
  const TALL_LABEL_X = 212;
  const LANE_W = 36;
  const NEAR = 70;
  const LANE = {};
  (function () {
    let n = 0;
    V.TEAMS.forEach(function (t) { LANE[t.id] = t.id === MY_TEAM ? 0 : (n++ % 2 ? 1 : -1); });
  })();

  /* ---------- Утиліти ---------- */
  const nf1 = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 1 });
  function ff(n) { return nf1.format(Math.round((n || 0) * 10) / 10); }
  function pctTxt(p) { return p >= 100 ? '100%' : nf1.format(Math.floor(p * 10) / 10) + '%'; }
  function g(o, m, f) { return FEM[o.id] ? f : m; }
  function dayKey() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function seasonEnd() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(); }
  function weekEnd() {
    const d = new Date();
    const fromMon = (d.getDay() + 6) % 7;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() - fromMon + 7).getTime();
  }
  function daysLeftTxt() {
    const d = Math.max(0, Math.ceil((seasonEnd() - Date.now()) / 86400000));
    return 'ще ' + d + ' ' + plural(d, 'день', 'дні', 'днів');
  }
  function setText(el, s) { if (el && el.textContent !== s) el.textContent = s; }
  function setHTML(el, html) { if (el && el._h !== html) { el._h = html; el.innerHTML = html; } }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- Стан ---------- */
  function makeDefaults() {
    const now = Date.now(), MIN = 60000, HR = 3600000, DAY = 86400000;
    const members = {};
    Object.keys(START).forEach(function (id) { const v = START[id]; members[id] = { fuel: v[0], week: v[1], thanks: v[2] }; });
    const d = new Date();
    const seasonStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime();
    function reached(ago) { return CPS.map(function (c, i) { return i === 0 ? seasonStart : (ago[i] ? now - ago[i] : 0); }); }
    const src = [
      ['🔥', '<b>Андрій М.</b> зробив 10 видач поспіль без помилок', 'team', 2 * MIN],
      ['💌', '<b>Ірина Ш.</b> подякувала вам: «Дякую за допомогу з чергою!»', 'team', 7 * MIN],
      ['🚀', '<b>🐺 Вовки</b> увімкнули турбо-двигун: x1.5 палива на 10 хв', 'rival', 13 * MIN],
      ['📦', '', 'me', 19 * MIN, { agg: { n: 5, fuel: 6, err: 0, stars: 1 } }],
      ['🎯', 'Виклик тижня: команда вже має понад 200 видач без помилок 💪', 'team', 34 * MIN],
      ['🐻', '<b>🐻 Ведмеді</b> підлітають до Станції Альфа', 'rival', 52 * MIN],
      ['🍕', 'Піцу для команди замовлено на п’ятницю', 'team', 80 * MIN],
      ['🛰️', '<b>🦅 Соколи</b> досягли Станції Альфа! Розблоковано: 🍕 Піца для команди', 'team', 3 * HR],
      ['🛰️', '<b>🐺 Вовки</b> досягли Станції Альфа', 'rival', 5 * HR],
      ['⭐', '<b>Максим Б.</b> отримав три оцінки 5★ поспіль', 'team', 9 * HR],
      ['🏅', '<b>Андрій М.</b> — MVP минулого тижня', 'team', DAY],
      ['🌙', '<b>🐻 Ведмеді</b> досягли Місяця', 'rival', 2 * DAY],
      ['🌙', '<b>🦅 Соколи</b> досягли Місяця! Розблоковано: 🍩 Солодощі для команди', 'team', 4 * DAY],
      ['🌙', '<b>🐺 Вовки</b> досягли Місяця', 'rival', 6 * DAY],
    ];
    const feed = src.map(function (f, i) {
      return Object.assign({ id: i + 1, icon: f[0], text: f[1], cat: f[2], ts: now - f[3] }, f[4] || {});
    });
    return {
      v: VERSION,
      day: dayKey(),
      coins: 520,
      members: members,
      teams: {
        sokoly: { bonus: 40, turboUntil: 0, reached: reached({ 1: 4 * DAY, 2: 3 * HR }) },
        vovky: { bonus: 0, turboUntil: 0, reached: reached({ 1: 6 * DAY, 2: 5 * HR }) },
        vedmedi: { bonus: 0, turboUntil: 0, reached: reached({ 1: 2 * DAY }) },
      },
      my: {
        today: { n: 14, fuel: 15, err: 1 },
        week: { n: 56, fuel: 58, err: 2 },
        month: { n: 249, fuel: 262, err: 9 },
      },
      myStreak: 6,
      thanksSent: 0,
      tanks: 0,
      challenge: { tier: 0, good: 212, err: 3 },
      mvp: 'op2',
      place: 2,
      seq: feed.length,
      feed: feed,
    };
  }

  const S = V.state('ekspedytsiya', makeDefaults);
  if (!S.data || S.data.v !== VERSION || !S.data.members || !S.data.teams || !S.data.my || !Array.isArray(S.data.feed)) {
    S.data = makeDefaults();
  }
  const D = S.data;
  let resetting = false;
  function save() { if (!resetting) S.save(); }
  V.OPERATORS.forEach(function (o) { if (!D.members[o.id]) D.members[o.id] = { fuel: 0, week: 0, thanks: 0 }; });
  V.TEAMS.forEach(function (t) {
    if (!D.teams[t.id]) D.teams[t.id] = { bonus: 0, turboUntil: 0, reached: CPS.map(function (c, i) { return i === 0 ? Date.now() : 0; }) };
  });
  if (D.day !== dayKey()) { D.my.today = { n: 0, fuel: 0, err: 0 }; D.day = dayKey(); }

  /* ---------- Розрахунки ---------- */
  function teamFuel(t) {
    let s = D.teams[t].bonus || 0;
    V.teamMembers(t).forEach(function (o) { s += D.members[o.id].fuel; });
    return s;
  }
  function teamPct(t) { return Math.min(100, teamFuel(t) / GOAL * 100); }
  function nextIdx(t) {
    const p = teamPct(t);
    for (let i = 1; i < CPS.length; i++) if (p < CPS[i].pct - 1e-9) return i;
    return -1;
  }
  function fuelTo(i, t) { return Math.max(0, CPS[i].pct / 100 * GOAL - teamFuel(t)); }
  function isTurbo(t) { return D.teams[t].turboUntil > Date.now(); }
  function mult(t) { return isTurbo(t) ? TURBO_MULT : 1; }
  function standings() {
    return V.TEAMS.map(function (t) { return { t: t, fuel: teamFuel(t.id), pct: teamPct(t.id) }; })
      .sort(function (a, b) { return b.fuel - a.fuel; });
  }
  function mates() { return V.teamMembers(MY_TEAM).filter(function (o) { return !o.isMe; }); }

  /* ---------- Стрічка ---------- */
  let feedRev = 0;
  function addFeed(icon, text, cat, extra) {
    D.seq = (D.seq || 0) + 1;
    const it = Object.assign({ id: D.seq, ts: Date.now(), icon: icon, text: text, cat: cat }, extra || {});
    D.feed.unshift(it);
    if (D.feed.length > 60) D.feed.length = 60;
    feedRev++;
    return it;
  }
  function feedText(it) {
    if (!it.agg) return it.text;
    const a = it.agg;
    return 'Ви оформили <b>' + a.n + '</b> ' + plural(a.n, 'видачу', 'видачі', 'видач') +
      ' → <b>+' + ff(a.fuel) + ' ⛽</b> у бак команди' +
      (a.stars ? ' · ⭐ ' + a.stars : '') +
      (a.err ? ' · <span class="ex-err">⚠️ ' + a.err + ' з помилкою — без палива</span>' : '');
  }

  /* ---------- DOM ---------- */
  const els = {
    season: $('#seasonInfo'), kpi: $('#mapKpi'), track: $('#mapTrack'), next: $('#mapNext'),
    map: $('#map'), mapSvg: $('#mapSvg'), banner: $('#banner'), legend: $('#legend'),
    turboChip: $('#turboChip'), todayLine: $('#todayLine'),
    race: $('#race'), raceGap: $('#raceGap'),
    rewards: $('#rewards'), rewardsBadge: $('#rewardsBadge'),
    feed: $('#feed'), feedTabs: $('#feedTabs'),
    contrib: $('#contrib'), contribTotal: $('#contribTotal'), contribBonus: $('#contribBonus'), contribHint: $('#contribHint'),
    personal: $('#personal'),
    challenge: $('#challenge'), turbo: $('#boostTurbo'), thanks: $('#boostThanks'), tank: $('#boostTank'),
  };

  const myTeam = V.team(MY_TEAM);
  const tb = V.topbar({
    title: 'Командна експедиція',
    subtitle: myTeam.name + ' ' + myTeam.icon + ' · сезон «' + MONTHS[new Date().getMonth()] + '»',
    icon: '🚀',
    stats: [],
    onReset: function () { resetting = true; S.reset(); },
  });

  /* ---------- Статичні частини ---------- */
  function buildStatic() {
    // Трек прогресу з насічками чекпоінтів
    els.track.innerHTML = '<div class="progress"><span></span></div>' +
      CPS.slice(1, -1).map(function (c) {
        return '<i class="ex-tick" style="left:' + c.pct + '%" title="' + esc(c.name) + ' · ' + c.pct + '%"></i>';
      }).join('');
    els.trackFill = els.track.querySelector('.progress > span');

    // Легенда карти
    els.legend.innerHTML = V.TEAMS.map(function (t) {
      return '<span class="ex-leg' + (t.id === MY_TEAM ? ' is-me' : '') + '" style="--tc: var(--team-' + t.id + ')"><i></i>' +
        t.icon + ' ' + esc(t.name) + (t.id === MY_TEAM ? ' (ми)' : '') + '</span>';
    }).join('') + '<span class="ex-legend-note">Мета сезону — ' + fmt(GOAL) + ' ⛽ на команду</span>';

    // Нагороди команди
    els.rewards.innerHTML = CPS.slice(1).map(function (c, j) {
      return '<div class="ex-reward" data-i="' + (j + 1) + '">' +
        '<div class="ex-reward-top"><span class="ex-reward-icon">' + c.reward.icon + '</span>' +
        '<span class="ex-reward-cp">' + c.emoji + ' ' + esc(c.name) + '<br>' + c.pct + '%</span></div>' +
        '<div class="ex-reward-title">' + esc(c.reward.title) + '</div>' +
        '<div class="ex-reward-foot"><div class="progress progress-sm ex-reward-bar" hidden><span></span></div>' +
        '<div class="ex-reward-status"></div></div>' +
      '</div>';
    }).join('');
    els.rewardTiles = Array.prototype.slice.call(els.rewards.querySelectorAll('.ex-reward'));

    // Внесок: колір команди
    els.contrib.style.setProperty('--tc', 'var(--team-' + MY_TEAM + ')');

    // Виклик тижня
    els.challenge.innerHTML =
      '<div class="ex-boost-head"><span class="ex-boost-icon">🎯</span><div class="ex-boost-titles">' +
        '<div class="ex-eyebrow" data-k="tier"></div><h3 data-k="title"></h3></div></div>' +
      '<div class="progress progress-success progress-lg"><span data-k="bar"></span></div>' +
      '<div class="row small"><span class="ex-ch-count num" data-k="count"></span><span class="spacer"></span><span class="muted num" data-k="left"></span></div>' +
      '<div class="ex-ch-reward" data-k="reward"></div>' +
      '<div class="tiny muted" data-k="err"></div>';

    // Бусти
    boostCard(els.turbo, {
      icon: '🚀', title: 'Турбо-двигун', price: PRICE.turbo, cta: 'Увімкнути',
      desc: 'x1.5 палива для всієї команди на 10 хв — діє на видачі кожного.',
      state: '<div class="ex-boost-meter" hidden><div class="progress progress-coin progress-sm"><span></span></div></div><div class="tiny muted" data-k="txt"></div>',
      onClick: buyTurbo,
    });
    boostCard(els.thanks, {
      icon: '💌', title: 'Подяка колезі', price: PRICE.thanks, cta: 'Подякувати',
      desc: 'Публічна подяка у стрічці, а колега отримає +' + THANKS_GIFT + ' 🪙.',
      state: '<div class="tiny muted" data-k="txt"></div>',
      onClick: openThanks,
    });
    boostCard(els.tank, {
      icon: '🛢️', title: 'Запасний бак', price: PRICE.tank, cta: 'Заправити',
      desc: 'Миттєво +' + TANK_FUEL + ' ⛽ у бак команди — корабель зрушить одразу.',
      state: '<div class="tiny muted" data-k="txt"></div>',
      onClick: buyTank,
    });

    // Вкладки стрічки
    els.feedTabs.addEventListener('click', function (e) {
      const b = e.target.closest('[data-f]');
      if (!b) return;
      feedFilter = b.dataset.f;
      V.$$('[data-f]', els.feedTabs).forEach(function (x) { x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
      renderFeed(true);
    });
  }

  function boostCard(el, o) {
    el.innerHTML =
      '<div class="ex-boost-head"><span class="ex-boost-icon">' + o.icon + '</span><div class="ex-boost-titles">' +
        '<h3>' + esc(o.title) + '</h3><p class="small muted">' + o.desc + '</p></div></div>' +
      '<div class="ex-boost-state">' + o.state + '</div>' +
      '<div class="ex-boost-foot"><span class="badge badge-coin">' + o.price + ' 🪙</span>' +
        '<button class="btn btn-primary btn-sm" type="button" data-k="btn">' + esc(o.cta) + '</button></div>';
    el.querySelector('[data-k="btn"]').addEventListener('click', o.onClick);
  }

  /* ==========================================================
     Карта: SVG, планети, кораблі
     ========================================================== */
  const map = { layout: null, svg: null, path: null, done: null, floats: null, lens: [], total: 0, ships: {}, shipPos: {}, nodes: [], labels: [] };
  let nodesKey = '';

  function curveSegs(pts) {
    const r1 = function (v) { return Math.round(v * 10) / 10; };
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || pts[i + 1];
      segs.push({
        from: p1,
        c1: [r1(p1[0] + (p2[0] - p0[0]) / 6), r1(p1[1] + (p2[1] - p0[1]) / 6)],
        c2: [r1(p2[0] - (p3[0] - p1[0]) / 6), r1(p2[1] - (p3[1] - p1[1]) / 6)],
        to: p2,
      });
    }
    return segs;
  }

  function stop(o, v, a) { return '<stop offset="' + o + '" style="stop-color:var(--' + v + ');stop-opacity:' + (a == null ? 1 : a) + '"/>'; }
  function radial(id, stops, cx, cy, r) {
    return '<radialGradient id="ex-g-' + id + '" cx="' + (cx || '35%') + '" cy="' + (cy || '32%') + '" r="' + (r || '72%') + '">' + stops + '</radialGradient>';
  }
  function defsSvg() {
    return '<defs>' +
      radial('earth', stop(0, 'earth-1') + stop(0.55, 'earth-2') + stop(1, 'earth-3')) +
      radial('atmo', stop(0, 'atmo', 0.35) + stop(0.7, 'atmo', 0.3) + stop(1, 'atmo', 0), '50%', '50%', '50%') +
      radial('moon', stop(0, 'moon-1') + stop(1, 'moon-2')) +
      radial('mars', stop(0, 'mars-1') + stop(0.6, 'mars-2') + stop(1, 'mars-3')) +
      radial('jup', stop(0, 'jup-1') + stop(0.7, 'jup-2') + stop(1, 'jup-band')) +
      radial('sat', stop(0, 'sat-1') + stop(1, 'sat-2')) +
      radial('neb1', stop(0, 'nebula-1', 0.5) + stop(1, 'nebula-1', 0), '50%', '50%', '50%') +
      radial('neb2', stop(0, 'nebula-2', 0.35) + stop(1, 'nebula-2', 0), '50%', '50%', '50%') +
      '<clipPath id="ex-c-earth"><circle r="24"/></clipPath>' +
      '<clipPath id="ex-c-mars"><circle r="21"/></clipPath>' +
      '<clipPath id="ex-c-jup"><circle r="32"/></clipPath>' +
      '<filter id="ex-glow" x="-20%" y="-20%" width="140%" height="140%">' +
        '<feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
      '</filter>' +
    '</defs>';
  }

  function skySvg(L, key) {
    const r = V.rng('ex-stars-' + key);
    let s = '<ellipse cx="' + L.w * 0.22 + '" cy="' + L.h * 0.3 + '" rx="' + L.w * 0.28 + '" ry="' + L.h * 0.22 + '" fill="url(#ex-g-neb1)"/>' +
      '<ellipse cx="' + L.w * 0.8 + '" cy="' + L.h * 0.72 + '" rx="' + L.w * 0.3 + '" ry="' + L.h * 0.2 + '" fill="url(#ex-g-neb2)"/>';
    const n = Math.round(L.w * L.h / 3400);
    for (let i = 0; i < n; i++) {
      const x = (r() * L.w).toFixed(1), y = (r() * L.h).toFixed(1);
      const rad = (0.5 + r() * 1.3).toFixed(2), op = (0.3 + r() * 0.7).toFixed(2);
      const tw = r() < 0.25;
      s += '<circle class="ex-star' + (tw ? ' tw' : '') + '" cx="' + x + '" cy="' + y + '" r="' + rad + '" opacity="' + op + '"' +
        (tw ? ' style="animation-delay:-' + (r() * 3.4).toFixed(2) + 's"' : '') + '/>';
    }
    for (let i = 0; i < 5; i++) {
      const x = (r() * L.w).toFixed(1), y = (r() * L.h).toFixed(1), sc = (0.6 + r() * 0.7).toFixed(2);
      s += '<path class="ex-spark" transform="translate(' + x + ' ' + y + ') scale(' + sc + ')" d="M0 -7 L1.4 -1.4 L7 0 L1.4 1.4 L0 7 L-1.4 1.4 L-7 0 L-1.4 -1.4 Z"/>';
    }
    return s;
  }

  function planetSvg(kind, r) {
    const fill = function (v) { return 'style="fill:var(--' + v + ')"'; };
    switch (kind) {
      case 'earth':
        return '<circle r="' + (r + 10) + '" fill="url(#ex-g-atmo)"/>' +
          '<circle r="' + r + '" fill="url(#ex-g-earth)"/>' +
          '<g clip-path="url(#ex-c-earth)" ' + fill('land') + ' opacity=".9">' +
            '<ellipse cx="-8" cy="-7" rx="10" ry="6" transform="rotate(-25 -8 -7)"/>' +
            '<ellipse cx="9" cy="9" rx="8" ry="5" transform="rotate(20 9 9)"/>' +
            '<ellipse cx="13" cy="-12" rx="4" ry="3"/>' +
          '</g>' +
          '<ellipse class="pl-orbit" rx="' + (r + 14) + '" ry="9" transform="rotate(-18)"/>';
      case 'moon':
        return '<circle r="' + r + '" fill="url(#ex-g-moon)"/>' +
          '<g ' + fill('crater') + ' opacity=".55">' +
            '<circle cx="-5" cy="-4" r="4.2"/><circle cx="6" cy="5" r="3"/><circle cx="5" cy="-8" r="1.8"/><circle cx="-6" cy="8" r="2.2"/>' +
          '</g>';
      case 'station':
        return '<line class="pl-strut" x1="-30" y1="0" x2="30" y2="0"/>' +
          '<rect class="pl-panel" x="-33" y="-7" width="17" height="14" rx="2"/>' +
          '<rect class="pl-panel" x="16" y="-7" width="17" height="14" rx="2"/>' +
          '<line class="pl-panel-line" x1="-24.5" y1="-7" x2="-24.5" y2="7"/>' +
          '<line class="pl-panel-line" x1="24.5" y1="-7" x2="24.5" y2="7"/>' +
          '<circle class="pl-torus" r="14"/>' +
          '<circle class="pl-hub" r="8"/>' +
          '<circle class="pl-beacon" r="2.6"/>';
      case 'mars':
        return '<circle r="' + r + '" fill="url(#ex-g-mars)"/>' +
          '<g clip-path="url(#ex-c-mars)" ' + fill('mars-3') + ' opacity=".45">' +
            '<ellipse cx="-6" cy="4" rx="8" ry="4"/><ellipse cx="8" cy="-7" rx="5" ry="3"/><ellipse cx="2" cy="14" rx="10" ry="3"/>' +
          '</g>';
      case 'belt': {
        const rr = V.rng('ex-belt');
        const cos = Math.cos(-0.21), sin = Math.sin(-0.21);
        let s = '<ellipse class="pl-beltband" rx="32" ry="11" transform="rotate(-12)"/>';
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + rr() * 0.3;
          const x = Math.cos(a) * (24 + rr() * 10), y = Math.sin(a) * (8 + rr() * 5);
          const X = x * cos - y * sin, Y = x * sin + y * cos;
          const size = 1.6 + rr() * 3;
          s += '<ellipse cx="' + X.toFixed(1) + '" cy="' + Y.toFixed(1) + '" rx="' + (size * 1.3).toFixed(1) + '" ry="' + size.toFixed(1) + '" ' + fill(i % 2 ? 'rock-1' : 'rock-2') + '/>';
        }
        s += '<path ' + fill('rock-1') + ' d="M-8 -4 L0 -9 L8 -4 L7 4 L-1 8 L-8 3 Z"/>' +
          '<path ' + fill('rock-2') + ' opacity=".7" d="M-3 -2 L2 -4 L4 0 L1 3 L-3 2 Z"/>';
        return s;
      }
      case 'jupiter':
        return '<circle r="' + r + '" fill="url(#ex-g-jup)"/>' +
          '<g clip-path="url(#ex-c-jup)" ' + fill('jup-band') + ' opacity=".5">' +
            '<rect x="-34" y="-21" width="68" height="5"/><rect x="-34" y="-9" width="68" height="7"/>' +
            '<rect x="-34" y="6" width="68" height="4"/><rect x="-34" y="17" width="68" height="6"/>' +
          '</g>' +
          '<ellipse cx="10" cy="12" rx="7" ry="4" ' + fill('jup-spot') + ' opacity=".85"/>';
      case 'saturn':
        return '<g transform="rotate(-16)"><ellipse class="pl-ring" rx="44" ry="11"/><ellipse class="pl-ring2" rx="35" ry="8"/></g>' +
          '<circle r="' + r + '" fill="url(#ex-g-sat)"/>' +
          '<g transform="rotate(-16)"><path class="pl-ring" d="M-44 0 A44 11 0 0 0 44 0"/><path class="pl-ring2" d="M-35 0 A35 8 0 0 0 35 0"/></g>';
      default:
        return '<circle r="' + r + '"/>';
    }
  }

  function labelPos(key, L, i) {
    const c = CPS[i], x = L.pts[i][0], y = L.pts[i][1];
    if (key === 'tall') return { x: TALL_LABEL_X, y: y - 3, dy: 19, anchor: 'start' };
    const top = y < L.h / 2;
    return { x: clamp(x, 74, L.w - 74), y: top ? y - c.r - 37 : y + c.r + 28, dy: 18, anchor: 'middle' };
  }

  function shipSvg(t, i) {
    const me = t.id === MY_TEAM;
    const R = me ? 19 : 16;
    return '<g class="ship' + (me ? ' is-me' : '') + '" data-team="' + t.id + '">' +
      '<g class="ship-bob" style="animation-delay:-' + (i * 0.8).toFixed(1) + 's">' +
        '<g class="ship-dir">' +
          '<path class="ship-flame ship-flame-turbo" d="M' + (2 - R) + ' -9 Q' + (-R - 36) + ' 0 ' + (2 - R) + ' 9 Z"/>' +
          '<path class="ship-flame" d="M' + (2 - R) + ' -6 Q' + (-R - 20) + ' 0 ' + (2 - R) + ' 6 Z"/>' +
          '<path class="ship-hull" d="M' + (R + 12) + ' 0 L' + (R - 4) + ' -10 L' + (R - 4) + ' 10 Z"/>' +
        '</g>' +
        (me ? '<circle class="ship-ring" r="' + (R + 5) + '"/>' : '') +
        '<circle class="ship-badge" r="' + R + '"/>' +
        '<text class="ship-emoji" text-anchor="middle" dominant-baseline="central">' + t.icon + '</text>' +
        (me ? '<g class="ship-tag" transform="translate(0 ' + (-R - 16) + ')"><rect x="-18" y="-10" width="36" height="20" rx="10"/>' +
          '<text text-anchor="middle" dominant-baseline="central">Ми</text></g>' : '') +
      '</g>' +
    '</g>';
  }

  function buildMap() {
    const host = els.mapSvg;
    const width = els.map.clientWidth || host.clientWidth || 900;
    const key = width < 640 ? 'tall' : 'wide';
    if (key === map.layout && map.svg) return;
    map.layout = key;
    const L = LAYOUTS[key], pts = L.pts;
    els.map.classList.toggle('is-tall', key === 'tall');

    const segs = curveSegs(pts);
    const d = 'M' + pts[0] + segs.map(function (s) { return ' C' + s.c1 + ' ' + s.c2 + ' ' + s.to; }).join('');

    let s = '<svg viewBox="0 0 ' + L.w + ' ' + L.h + '" role="img" aria-label="Карта маршруту експедиції: кораблі трьох команд летять до Сатурна">';
    s += defsSvg() + skySvg(L, key);
    s += '<path class="ex-route-glow" d="' + d + '"/>' +
      '<path class="ex-route" d="' + d + '"/>' +
      '<path class="ex-route-done" d="' + d + '" filter="url(#ex-glow)" style="stroke:var(--ship-' + MY_TEAM + ');stroke-dasharray:0 99999"/>';

    // Пунктирні виноски до підписів (мобільний макет)
    if (key === 'tall') {
      CPS.forEach(function (c, i) {
        const x1 = pts[i][0] + c.r + 12, x2 = TALL_LABEL_X - 14, y = pts[i][1];
        if (x2 - x1 > 6) s += '<line class="ex-connector" x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '"/>';
      });
    }

    // Планети
    CPS.forEach(function (c, i) {
      const k = c.r * 0.72;
      s += '<g class="cp' + (i === 0 ? ' is-start' : '') + '" data-i="' + i + '" transform="translate(' + pts[i][0] + ' ' + pts[i][1] + ')">' +
        '<circle class="cp-halo" r="' + (c.r + 9) + '"/>' +
        '<g class="cp-planet">' + planetSvg(c.kind, c.r) + '</g>' +
        '<g class="cp-check" transform="translate(' + k.toFixed(1) + ' ' + (-k).toFixed(1) + ')"><circle r="8"/>' +
          '<text text-anchor="middle" dominant-baseline="central">✓</text></g>' +
        '<title>' + esc(c.name) + (c.reward ? ' · ' + c.pct + '% · ' + esc(c.reward.title) : ' · старт') + '</title>' +
      '</g>';
    });

    // Підписи
    CPS.forEach(function (c, i) {
      const p = labelPos(key, L, i);
      s += '<g class="cp-lab" data-i="' + i + '" data-bx="' + p.x + '" data-by="' + p.y + '" transform="translate(' + p.x + ' ' + p.y + ')">' +
        '<rect class="cp-chip" rx="9" width="0" height="0"/>' +
        '<text class="cp-name" text-anchor="' + p.anchor + '">' + esc(c.label) + '</text>' +
        '<text class="cp-rew" y="' + p.dy + '" text-anchor="' + p.anchor + '"></text>' +
      '</g>';
    });

    // Кораблі: суперники, потім ми (зверху)
    const order = V.TEAMS.filter(function (t) { return t.id !== MY_TEAM; }).concat([myTeam]);
    s += '<g class="ex-ships">' + order.map(shipSvg).join('') + '</g>';
    s += '<g class="ex-floats"></g></svg>';

    host.innerHTML = s;
    map.w = L.w;
    map.svg = host.querySelector('svg');
    map.path = map.svg.querySelector('.ex-route');
    map.done = map.svg.querySelector('.ex-route-done');
    map.floats = map.svg.querySelector('.ex-floats');

    // Довжини маршруту до кожного чекпоінта
    const tmp = document.createElementNS(NS, 'path');
    tmp.setAttribute('fill', 'none');
    map.svg.appendChild(tmp);
    map.lens = [0];
    let acc = 0;
    segs.forEach(function (sg) {
      tmp.setAttribute('d', 'M' + sg.from + ' C' + sg.c1 + ' ' + sg.c2 + ' ' + sg.to);
      acc += tmp.getTotalLength();
      map.lens.push(acc);
    });
    tmp.remove();
    map.total = map.path.getTotalLength() || acc;

    map.ships = {};
    V.TEAMS.forEach(function (t) {
      const el = map.svg.querySelector('.ship[data-team="' + t.id + '"]');
      if (el) map.ships[t.id] = { el: el, dir: el.querySelector('.ship-dir') };
    });
    map.nodes = Array.prototype.slice.call(map.svg.querySelectorAll('.cp'));
    map.labels = Array.prototype.slice.call(map.svg.querySelectorAll('.cp-lab'));

    nodesKey = '';
    updateNodes();
    placeShips();
    updateShipsState();
  }

  function fitLabels() {
    map.labels.forEach(function (gEl) {
      let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
      gEl.querySelectorAll('text').forEach(function (t) {
        let b;
        try { b = t.getBBox(); } catch (e) { b = null; }
        if (!b || (!b.width && !b.height)) return;
        x1 = Math.min(x1, b.x); y1 = Math.min(y1, b.y);
        x2 = Math.max(x2, b.x + b.width); y2 = Math.max(y2, b.y + b.height);
      });
      if (!isFinite(x1)) return;
      const rect = gEl.querySelector('.cp-chip');
      const left = x1 - 9, right = x2 + 9;
      rect.setAttribute('x', left.toFixed(1));
      rect.setAttribute('y', (y1 - 5).toFixed(1));
      rect.setAttribute('width', (right - left).toFixed(1));
      rect.setAttribute('height', (y2 - y1 + 10).toFixed(1));
      // Не даємо підпису вилізти за край карти
      const bx = Number(gEl.dataset.bx) || 0, by = Number(gEl.dataset.by) || 0, edge = 6;
      let shift = 0;
      if (bx + right > map.w - edge) shift = (map.w - edge) - (bx + right);
      if (bx + left + shift < edge) shift = edge - (bx + left);
      gEl.setAttribute('transform', 'translate(' + (bx + shift).toFixed(1) + ' ' + by + ')');
    });
  }

  function updateNodes() {
    if (!map.svg) return;
    const r = D.teams[MY_TEAM].reached, ni = nextIdx(MY_TEAM);
    const key = r.map(function (x) { return x ? 1 : 0; }).join('') + ':' + ni;
    if (key === nodesKey) return;
    nodesKey = key;
    CPS.forEach(function (c, i) {
      const st = (i === 0 || r[i]) ? 'is-done' : i === ni ? 'is-next' : 'is-locked';
      [map.nodes[i], map.labels[i]].forEach(function (el) {
        if (!el) return;
        el.classList.remove('is-done', 'is-next', 'is-locked');
        el.classList.add(st);
      });
      const rew = map.labels[i] && map.labels[i].querySelector('.cp-rew');
      if (rew) rew.textContent = i === 0 ? 'Старт сезону' : (st === 'is-done' ? '✓ ' : '') + c.pct + '% · ' + c.reward.icon + ' ' + c.reward.short;
    });
    fitLabels();
  }

  function pctToLen(p) {
    p = clamp(p, 0, 100);
    for (let i = 0; i < CPS.length - 1; i++) {
      const a = CPS[i].pct, b = CPS[i + 1].pct;
      if (p <= b) return map.lens[i] + (p - a) / (b - a) * (map.lens[i + 1] - map.lens[i]);
    }
    return map.total;
  }

  function placeShips() {
    if (!map.svg || !map.total) return;
    const lens = {};
    V.TEAMS.forEach(function (t) { lens[t.id] = Math.min(map.total, pctToLen(anim.disp[t.id] || 0)); });
    V.TEAMS.forEach(function (t) {
      const ship = map.ships[t.id];
      if (!ship) return;
      const len = lens[t.id];
      const p = map.path.getPointAtLength(len);
      const a = map.path.getPointAtLength(Math.max(0, len - 3));
      const b = map.path.getPointAtLength(Math.min(map.total, len + 3));
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      let k = 0;
      V.TEAMS.forEach(function (o) { if (o.id !== t.id) k = Math.max(k, 1 - Math.abs(lens[o.id] - len) / NEAR); });
      const off = (LANE[t.id] || 0) * LANE_W * k;
      const x = p.x - Math.sin(ang) * off, y = p.y + Math.cos(ang) * off;
      ship.el.setAttribute('transform', 'translate(' + x.toFixed(1) + ' ' + y.toFixed(1) + ')');
      if (ship.dir) ship.dir.setAttribute('transform', 'rotate(' + (ang * 180 / Math.PI).toFixed(1) + ')');
      map.shipPos[t.id] = { x: x, y: y };
    });
    if (map.done) map.done.style.strokeDasharray = lens[MY_TEAM].toFixed(1) + ' ' + Math.ceil(map.total + 20);
  }

  function updateShipsState() {
    V.TEAMS.forEach(function (t) {
      const s = map.ships[t.id];
      if (s) s.el.classList.toggle('turbo', isTurbo(t.id));
    });
  }

  function mapFloat(text, cls, dx) {
    if (!map.floats) return;
    const p = map.shipPos[MY_TEAM];
    if (!p) return;
    const gEl = document.createElementNS(NS, 'g');
    gEl.setAttribute('transform', 'translate(' + (p.x + (dx || 0)).toFixed(1) + ' ' + (p.y - 46).toFixed(1) + ')');
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('class', 'ex-mfloat' + (cls ? ' ' + cls : ''));
    t.setAttribute('text-anchor', 'middle');
    t.textContent = text;
    gEl.appendChild(t);
    map.floats.appendChild(gEl);
    setTimeout(function () { gEl.remove(); }, 1400);
  }

  // Короткий «форсаж» мого корабля після заправки
  let thrustTimer = 0;
  function thrust() {
    const s = map.ships[MY_TEAM];
    if (!s) return;
    s.el.classList.add('thrust');
    clearTimeout(thrustTimer);
    thrustTimer = setTimeout(function () { s.el.classList.remove('thrust'); }, 900);
  }

  /* ---------- Плавний рух кораблів ---------- */
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const anim = { disp: {}, target: {}, running: false, last: 0 };

  function setTargets() {
    V.TEAMS.forEach(function (t) {
      anim.target[t.id] = teamPct(t.id);
      if (anim.disp[t.id] == null) anim.disp[t.id] = anim.target[t.id];
    });
    if (reduceMotion) {
      V.TEAMS.forEach(function (t) { anim.disp[t.id] = anim.target[t.id]; });
      placeShips();
      return;
    }
    if (!anim.running) {
      anim.running = true;
      anim.last = performance.now();
      requestAnimationFrame(frame);
    }
  }
  function frame(now) {
    const dt = clamp((now - anim.last) / 1000, 0, 0.1);
    anim.last = now;
    let moving = false;
    V.TEAMS.forEach(function (t) {
      const id = t.id, diff = anim.target[id] - anim.disp[id];
      if (Math.abs(diff) < 0.004) anim.disp[id] = anim.target[id];
      else { anim.disp[id] += diff * Math.min(1, dt * 2.6); moving = true; }
    });
    placeShips();
    if (moving) requestAnimationFrame(frame);
    else anim.running = false;
  }

  /* ---------- Банер чекпоінта ---------- */
  let bannerTimer = 0;
  function showBanner(icon, title, sub) {
    const b = els.banner;
    b.innerHTML = '<span class="ex-banner-icon">' + icon + '</span>' +
      '<span class="ex-banner-text"><b>' + esc(title) + '</b><span>' + esc(sub) + '</span></span>' +
      '<button type="button" class="ex-banner-x" aria-label="Закрити">×</button>';
    b.querySelector('.ex-banner-x').addEventListener('click', hideBanner);
    b.hidden = false;
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(hideBanner, 6500);
  }
  function hideBanner() {
    const b = els.banner;
    b.classList.remove('show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { b.hidden = true; }, 350);
  }

  /* ==========================================================
     Ігрові події
     ========================================================== */
  let pendingCoinBump = false;
  let lastPlaceMsg = 0;

  function syncReached() {
    V.TEAMS.forEach(function (t) {
      const p = teamPct(t.id), r = D.teams[t.id].reached;
      for (let i = 1; i < CPS.length; i++) if (!r[i] && p >= CPS[i].pct - 1e-9) r[i] = Date.now();
    });
  }

  function checkCheckpoints() {
    const fresh = [];
    V.TEAMS.forEach(function (t) {
      const p = teamPct(t.id), r = D.teams[t.id].reached;
      for (let i = 1; i < CPS.length; i++) {
        if (!r[i] && p >= CPS[i].pct - 1e-9) { r[i] = Date.now(); fresh.push([t.id, i]); }
      }
    });
    fresh.forEach(function (f) { onReach(f[0], f[1]); });
  }

  function onReach(tid, i) {
    const c = CPS[i], team = V.team(tid), rw = c.reward;
    if (tid === MY_TEAM) {
      addFeed(c.emoji, '<b>' + team.icon + ' ' + esc(team.name) + '</b> досягли ' + esc(c.gen) + '! Розблоковано: ' + rw.icon + ' ' + esc(rw.title) + ' — ' + esc(rw.status), 'team');
      if (rw.coins) { D.coins += rw.coins; pendingCoinBump = true; }
      showBanner(rw.icon, 'Ми досягли ' + c.gen + '!', rw.title + ' · ' + rw.status);
      V.toast('🎉 Чекпоінт «' + esc(c.name) + '»: ' + rw.icon + ' ' + esc(rw.title), 'success', 3600);
      V.confetti(i === CPS.length - 1 ? 180 : 110);
    } else {
      addFeed(c.emoji, '<b>' + team.icon + ' ' + esc(team.name) + '</b> досягли ' + esc(c.gen) + '! У них — ' + rw.icon + ' ' + esc(rw.short), 'rival');
      V.toast(team.icon + ' ' + esc(team.name) + ' досягли ' + esc(c.gen) + '!');
    }
  }

  function checkOrder() {
    const st = standings();
    const place = st.findIndex(function (x) { return x.t.id === MY_TEAM; }) + 1;
    const prev = D.place || place;
    if (place === prev) return;
    const now = Date.now();
    if (now - lastPlaceMsg > 15000) {
      lastPlaceMsg = now;
      if (place < prev) {
        const passed = st[place] && st[place].t;
        if (place === 1) {
          addFeed('🏆', 'Ми вийшли в лідери перегонів! ' + (passed ? passed.icon + ' ' + esc(passed.name) + ' позаду' : ''), 'team');
          V.toast('🏆 ' + esc(myTeam.name) + ' — лідери перегонів!', 'success');
        } else {
          addFeed('🏁', 'Ми обігнали <b>' + (passed ? passed.icon + ' ' + esc(passed.name) : 'суперників') + '</b> — тепер ' + PLACE[place] + ' місце!', 'team');
          V.toast('🏁 Обігнали ' + (passed ? passed.icon + ' ' + esc(passed.name) : 'суперників') + '!', 'success');
        }
      } else {
        const ahead = st[place - 2] && st[place - 2].t;
        if (ahead) {
          addFeed('⚡', '<b>' + ahead.icon + ' ' + esc(ahead.name) + '</b> обігнали нас. Наздоженемо! 💪', 'rival');
          V.toast(ahead.icon + ' ' + esc(ahead.name) + ' обігнали нас — наздоганяймо!');
        }
      }
    }
    D.place = place;
  }

  function checkMvp() {
    const list = V.teamMembers(MY_TEAM);
    let best = D.mvp && D.members[D.mvp] && V.op(D.mvp) && V.op(D.mvp).team === MY_TEAM ? D.mvp : list[0].id;
    list.forEach(function (o) { if (D.members[o.id].week > D.members[best].week + 1e-9) best = o.id; });
    if (best === D.mvp) return;
    const o = V.op(best), prev = D.mvp;
    D.mvp = best;
    if (best === 'me') {
      addFeed('🏅', 'Ви — <b>MVP тижня</b> у команді! Так тримати', 'me');
      V.toast('🏅 Ви — MVP тижня!', 'success');
    } else if (prev === 'me') {
      addFeed('🏅', '<b>' + esc(o.short) + '</b> ' + g(o, 'обійшов', 'обійшла') + ' вас і тепер MVP тижня', 'team');
    } else {
      addFeed('🏅', '<b>' + esc(o.short) + '</b> — новий MVP тижня', 'team');
    }
  }

  function checkChallenge() {
    const c = D.challenge;
    while (CHALLENGES[c.tier] && c.good >= CHALLENGES[c.tier].target) {
      const ch = CHALLENGES[c.tier];
      c.tier++;
      D.teams[MY_TEAM].bonus = (D.teams[MY_TEAM].bonus || 0) + ch.fuel;
      D.coins += ch.coins;
      pendingCoinBump = true;
      addFeed('🎯', 'Виклик тижня виконано: <b>' + ch.target + ' видач без помилок</b>! Команді +' + ch.fuel + ' ⛽, кожному +' + ch.coins + ' 🪙', 'team');
      V.toast('🎯 Виклик виконано! +' + ch.fuel + ' ⛽ команді, +' + ch.coins + ' 🪙 вам', 'success', 3600);
      V.confetti(70);
      challengeFlash = Date.now();
    }
  }
  let challengeFlash = 0;

  function afterChange() {
    checkChallenge();
    checkCheckpoints();
    checkOrder();
    checkMvp();
    save();
    render();
    if (pendingCoinBump) { tb.bump('coins'); pendingCoinBump = false; }
  }

  /* ---------- Мої видачі ---------- */
  function onIssue(results) {
    const mul = mult(MY_TEAM);
    let fuel = 0, coins = 0, err = 0, stars = 0;
    results.forEach(function (r) {
      fuel += (FUEL[r.kind] || 0) * mul;
      coins += r.coins || 0;
      if (r.kind === 'error') { err++; D.myStreak = 0; }
      else {
        if (r.kind === 'star') stars++;
        D.myStreak = (D.myStreak || 0) + 1;
        if (D.myStreak % MY_STREAK === 0) {
          addFeed('🔥', 'Ви зробили <b>' + D.myStreak + ' видач поспіль</b> без помилок!', 'me');
          V.toast('🔥 ' + D.myStreak + ' видач поспіль без помилок!', 'success');
        }
      }
    });
    const n = results.length, good = n - err;
    const m = D.members.me;
    m.fuel += fuel; m.week += fuel;
    ['today', 'week', 'month'].forEach(function (k) { const s = D.my[k]; s.n += n; s.fuel += fuel; s.err += err; });
    D.coins += coins;
    D.challenge.good += good;
    D.challenge.err += err;

    // Стрічка: об'єднуємо мої видачі за останні 2 хв
    const top = D.feed[0];
    if (top && top.agg && Date.now() - top.ts < 120000) {
      top.agg.n += n; top.agg.fuel += fuel; top.agg.err += err; top.agg.stars += stars;
      top.ts = Date.now();
      feedRev++;
    } else {
      addFeed('📦', '', 'me', { agg: { n: n, fuel: fuel, err: err, stars: stars } });
    }

    // Ефекти
    if (fuel > 0) { mapFloat('+' + ff(fuel) + ' ⛽' + (mul > 1 ? ' 🚀' : '')); thrust(); }
    if (err) {
      setTimeout(function () { mapFloat(err === n ? '⚠️ 0 ⛽' : '⚠️ ' + err + ' без палива', 'err', fuel > 0 ? 44 : 0); }, fuel > 0 ? 280 : 0);
      if (n === 1) V.toast('⚠️ Помилка в документах — паливо не нараховано', 'danger');
    }

    afterChange();
    if (coins) tb.bump('coins');
    if (fuel) tb.bump('fuel');
    tb.bump('today');
  }

  /* ---------- Симуляція колег і суперників ---------- */
  const streaks = {};
  V.bots().forEach(function (o) { streaks[o.id] = Math.floor(Math.random() * 8); });

  function botTick() {
    V.bots().forEach(function (o) {
      const t = o.team;
      if (teamFuel(t) >= GOAL) return;
      if (Math.random() >= BOT_RATE * o.skill) return;
      const res = V.simulateIssuance();
      const f = (FUEL[res.kind] || 0) * mult(t);
      const m = D.members[o.id];
      m.fuel += f; m.week += f;
      if (res.kind === 'error') {
        streaks[o.id] = 0;
        if (t === MY_TEAM) D.challenge.err++;
      } else {
        streaks[o.id] = (streaks[o.id] || 0) + 1;
        if (t === MY_TEAM) {
          D.challenge.good++;
          if (streaks[o.id] % BOT_STREAK === 0) {
            addFeed('🔥', '<b>' + esc(o.short) + '</b> ' + g(o, 'зробив', 'зробила') + ' ' + streaks[o.id] + ' видач поспіль без помилок', 'team');
          }
        }
      }
    });
    randomEvents();
    afterChange();
  }

  function randomEvents() {
    const now = Date.now(), team = mates();
    // Колега дякує вам
    if (team.length && Math.random() < 1 / 45) {
      const o = V.pick(team), msg = V.pick(THANKS_MSGS);
      D.coins += THANKS_GIFT;
      D.members.me.thanks++;
      pendingCoinBump = true;
      addFeed('💌', '<b>' + esc(o.short) + '</b> ' + g(o, 'подякував', 'подякувала') + ' вам: «' + esc(msg) + '» · <b>+' + THANKS_GIFT + ' 🪙</b>', 'team');
      V.toast('💌 ' + esc(o.short) + ': «' + esc(msg) + '» · +' + THANKS_GIFT + ' 🪙', 'coin', 3200);
    }
    // Колеги дякують одне одному
    if (team.length > 1 && Math.random() < 1 / 70) {
      const a = V.pick(team);
      let b = V.pick(team);
      if (b.id === a.id) b = team[(team.indexOf(a) + 1) % team.length];
      D.members[b.id].thanks++;
      addFeed('💌', '<b>' + esc(a.short) + '</b> → <b>' + esc(b.short) + '</b>: «' + esc(V.pick(THANKS_MSGS)) + '»', 'team');
    }
    // Турбо від колег і суперників
    V.TEAMS.forEach(function (t) {
      const td = D.teams[t.id];
      if (td.turboUntil > now || teamFuel(t.id) >= GOAL) return;
      if (t.id === MY_TEAM) {
        if (team.length && Math.random() < 1 / 400) {
          const o = V.pick(team);
          td.turboUntil = now + TURBO_MS;
          addFeed('🚀', '<b>' + esc(o.short) + '</b> ' + g(o, 'увімкнув', 'увімкнула') + ' турбо-двигун для команди: x1.5 палива на 10 хв', 'team');
          V.toast('🚀 ' + esc(o.short) + ' ' + g(o, 'увімкнув', 'увімкнула') + ' турбо для команди!', 'success');
        }
      } else if (Math.random() < 1 / 220) {
        td.turboUntil = now + TURBO_MS;
        addFeed('🚀', '<b>' + t.icon + ' ' + esc(t.name) + '</b> увімкнули турбо-двигун: x1.5 палива на 10 хв', 'rival');
      }
    });
  }

  /* ---------- Бусти ---------- */
  function buyTurbo() {
    if (isTurbo(MY_TEAM) || D.coins < PRICE.turbo) return;
    V.confirm('Увімкнути турбо-двигун?',
      '<p class="muted">Уся команда отримуватиме <b>x1.5 палива</b> за кожну видачу протягом 10 хвилин. З вашого балансу спишеться <b>' + PRICE.turbo + ' 🪙</b>.</p>',
      'Увімкнути · ' + PRICE.turbo + ' 🪙'
    ).then(function (ok) {
      if (!ok || isTurbo(MY_TEAM) || D.coins < PRICE.turbo) return;
      D.coins -= PRICE.turbo;
      D.teams[MY_TEAM].turboUntil = Date.now() + TURBO_MS;
      turboWas = true;
      addFeed('🚀', 'Ви увімкнули <b>турбо-двигун</b>: x1.5 палива для всієї команди на 10 хв', 'me');
      V.toast('🚀 Турбо увімкнено! x1.5 палива на 10 хв', 'success');
      afterChange();
      tb.bump('coins');
    });
  }

  function buyTank() {
    if (D.coins < PRICE.tank || nextIdx(MY_TEAM) < 0) return;
    V.confirm('Заправити запасний бак?',
      '<p class="muted">Команда миттєво отримає <b>+' + TANK_FUEL + ' ⛽</b>. З вашого балансу спишеться <b>' + PRICE.tank + ' 🪙</b>.</p>',
      'Заправити · ' + PRICE.tank + ' 🪙'
    ).then(function (ok) {
      if (!ok || D.coins < PRICE.tank) return;
      D.coins -= PRICE.tank;
      D.teams[MY_TEAM].bonus = (D.teams[MY_TEAM].bonus || 0) + TANK_FUEL;
      D.tanks = (D.tanks || 0) + 1;
      addFeed('🛢️', 'Ви заправили запасний бак: <b>+' + TANK_FUEL + ' ⛽</b> для команди', 'me');
      mapFloat('+' + TANK_FUEL + ' ⛽ 🛢️');
      thrust();
      afterChange();
      tb.bump('coins');
      tb.bump('fuel');
    });
  }

  function openThanks() {
    if (D.coins < PRICE.thanks) return;
    const list = mates();
    const body =
      '<p class="muted small">Подяка з’явиться у стрічці команди, а колега отримає +' + THANKS_GIFT + ' 🪙. Вартість — ' + PRICE.thanks + ' 🪙.</p>' +
      '<div class="ex-pick-label" style="margin-top:12px">Кому</div>' +
      '<div class="ex-pick">' + list.map(function (o, i) {
        return '<label class="ex-pick-item"><input type="radio" name="ex-mate" value="' + o.id + '"' + (i === 0 ? ' checked' : '') + '>' +
          '<span class="avatar avatar-sm">' + o.avatar + '</span><span>' + esc(o.name) + '</span>' +
          '<span class="spacer"></span><span class="tiny muted">💌 ' + D.members[o.id].thanks + '</span></label>';
      }).join('') + '</div>' +
      '<div class="ex-pick-label">Повідомлення</div>' +
      '<div class="ex-pick">' + THANKS_MSGS.map(function (m, i) {
        return '<label class="ex-pick-item"><input type="radio" name="ex-msg" value="' + i + '"' + (i === 0 ? ' checked' : '') + '><span>' + esc(m) + '</span></label>';
      }).join('') + '</div>';
    V.modal({
      title: '💌 Подяка колезі',
      body: body,
      actions: [
        { label: 'Скасувати' },
        {
          label: 'Надіслати · ' + PRICE.thanks + ' 🪙', kind: 'primary',
          onClick: function (ov) {
            const mateEl = ov.querySelector('input[name="ex-mate"]:checked');
            const msgEl = ov.querySelector('input[name="ex-msg"]:checked');
            if (!mateEl) return false;
            sendThanks(mateEl.value, msgEl ? Number(msgEl.value) : 0);
          },
        },
      ],
    });
  }

  function sendThanks(id, mi) {
    const o = V.op(id);
    if (!o || D.coins < PRICE.thanks) return;
    const msg = THANKS_MSGS[mi] || THANKS_MSGS[0];
    D.coins -= PRICE.thanks;
    D.members[id].thanks++;
    D.thanksSent = (D.thanksSent || 0) + 1;
    addFeed('💌', 'Ви надіслали подяку: <b>' + esc(o.short) + '</b> — «' + esc(msg) + '» · колезі +' + THANKS_GIFT + ' 🪙', 'me');
    V.toast('💌 Подяку надіслано: ' + esc(o.short), 'success');
    afterChange();
    tb.bump('coins');
    if (Math.random() < 0.6) {
      setTimeout(function () {
        addFeed('💬', '<b>' + esc(o.short) + '</b>: «' + esc(V.pick(REPLIES)) + '»', 'team');
        save();
        renderFeed();
      }, 5000 + Math.random() * 5000);
    }
  }

  /* ==========================================================
     Рендер
     ========================================================== */
  let tbKey = '';
  function renderTopbar() {
    const stats = [
      { id: 'fuel', icon: '⛽', value: pctTxt(teamPct(MY_TEAM)), label: 'паливо команди', kind: 'primary' },
      { id: 'coins', icon: '🪙', value: fmt(D.coins), label: 'монет', kind: 'coin' },
      { id: 'today', icon: '📦', value: fmt(D.my.today.n), label: 'видач сьогодні', kind: 'success' },
    ];
    const key = stats.map(function (s) { return s.value; }).join('|');
    if (key !== tbKey) { tbKey = key; tb.update(stats); }
  }

  function turboBadge() {
    const left = D.teams[MY_TEAM].turboUntil - Date.now();
    return left > 0 ? '<span class="badge badge-coin">🚀 Турбо x1.5 · ' + V.countdown(left) + '</span>' : '';
  }

  function renderMapHead() {
    const f = teamFuel(MY_TEAM), p = teamPct(MY_TEAM);
    setHTML(els.season, 'Сезон «' + MONTHS[new Date().getMonth()] + '» · ' + daysLeftTxt());
    setHTML(els.kpi, '<div class="ex-kpi-pct num">' + pctTxt(p) + '</div>' +
      '<div class="ex-kpi-sub num"><b>' + fmt(f) + '</b> / ' + fmt(GOAL) + ' ⛽</div>');
    els.trackFill.style.width = p + '%';
    const ni = nextIdx(MY_TEAM);
    let html;
    if (ni < 0) {
      html = '<span>🎉 <b>Фініш сезону!</b> Корпоратив і +1000 🪙 кожному</span>';
    } else {
      const rem = Math.ceil(fuelTo(ni, MY_TEAM)), rw = CPS[ni].reward;
      html = '<span>До <b>' + esc(CPS[ni].gen) + '</b> ще <b class="num">' + fmt(rem) + ' ⛽</b> ' +
        '<span class="muted">(≈ ' + fmt(Math.ceil(rem / AVG_FUEL)) + ' видач)</span> → ' + rw.icon + ' ' + esc(rw.title) + '</span>';
    }
    setHTML(els.next, html + turboBadge());
  }

  const raceRows = {};
  function renderRace() {
    const st = standings();
    st.forEach(function (x, idx) {
      const id = x.t.id;
      let row = raceRows[id];
      if (!row) {
        row = V.h('<div class="list-row ex-team' + (id === MY_TEAM ? ' is-me' : '') + '" data-id="' + id + '" style="--tc: var(--team-' + id + ')">' +
          '<div class="ex-place"></div>' +
          '<div class="avatar ex-team-av">' + x.t.icon + '</div>' +
          '<div class="ex-team-main">' +
            '<div class="row ex-team-top"><b class="ellipsis">' + esc(x.t.name) + '</b>' +
              (id === MY_TEAM ? '<span class="badge badge-primary">ми</span>' : '') +
              '<span class="spacer"></span><b class="num ex-team-pct"></b></div>' +
            '<div class="progress progress-sm ex-team-bar"><span></span></div>' +
            '<div class="tiny muted ellipsis ex-team-next"></div>' +
          '</div></div>');
        raceRows[id] = row;
      }
      setText(row.querySelector('.ex-place'), MEDALS[idx] || String(idx + 1));
      row.querySelector('.ex-team-bar > span').style.width = x.pct + '%';
      setText(row.querySelector('.ex-team-pct'), pctTxt(x.pct));
      const ni = nextIdx(id);
      setText(row.querySelector('.ex-team-next'), ni < 0 ? 'Фініш! 🎉' :
        'Далі: ' + CPS[ni].name + ' · ще ' + fmt(Math.ceil(fuelTo(ni, id))) + ' ⛽' + (isTurbo(id) ? ' · 🚀 турбо' : ''));
    });
    const cur = Array.prototype.map.call(els.race.children, function (c) { return c.dataset.id; }).join(',');
    const want = st.map(function (x) { return x.t.id; }).join(',');
    if (cur !== want) st.forEach(function (x) { els.race.appendChild(raceRows[x.t.id]); });

    const myIdx = st.findIndex(function (x) { return x.t.id === MY_TEAM; });
    let gap;
    if (myIdx === 0) {
      gap = 'Ми попереду на <b>' + fmt(st[0].fuel - st[1].fuel) + ' ⛽</b>. Тримаємо темп! 💪';
    } else {
      const ahead = st[myIdx - 1], diff = Math.max(1, Math.ceil(ahead.fuel - st[myIdx].fuel));
      gap = ahead.t.icon + ' ' + esc(ahead.t.name) + ' попереду на <b>' + fmt(diff) + ' ⛽</b> — це ≈ ' +
        Math.max(1, Math.ceil(diff / (10 * AVG_FUEL))) + ' × «+10 видач».';
    }
    setHTML(els.raceGap, gap);
  }

  function renderRewards() {
    const r = D.teams[MY_TEAM].reached, p = teamPct(MY_TEAM), ni = nextIdx(MY_TEAM), now = Date.now();
    let done = 0;
    for (let i = 1; i < CPS.length; i++) {
      const c = CPS[i], tile = els.rewardTiles[i - 1];
      if (!tile) continue;
      const st = r[i] ? 'is-done' : i === ni ? 'is-next' : 'is-locked';
      if (r[i]) done++;
      if (tile.dataset.st !== st) {
        tile.classList.remove('is-done', 'is-next', 'is-locked');
        tile.classList.add(st);
        tile.dataset.st = st;
      }
      tile.classList.toggle('is-fresh', !!r[i] && now - r[i] < 8000);
      const bar = tile.querySelector('.ex-reward-bar');
      bar.hidden = st !== 'is-next';
      if (st === 'is-next') {
        const prev = CPS[i - 1].pct;
        bar.firstElementChild.style.width = clamp((p - prev) / (c.pct - prev) * 100, 0, 100) + '%';
      }
      let html;
      if (st === 'is-done') html = '<span class="ex-status">✓ ' + esc(c.reward.status) + '</span><span class="tiny faint">' + V.timeAgo(r[i]) + '</span>';
      else if (st === 'is-next') html = '<span class="tiny"><b class="num">ще ' + fmt(Math.ceil(fuelTo(i, MY_TEAM))) + ' ⛽</b> до ' + esc(c.gen) + '</span>';
      else html = '<span class="tiny faint">🔒 Відкриється на ' + c.pct + '%</span>';
      setHTML(tile.querySelector('.ex-reward-status'), html);
    }
    setText(els.rewardsBadge, done + ' з ' + (CPS.length - 1));
  }

  let feedFilter = 'all';
  let feedRendered = -1;
  let feedRenderedAt = 0;
  let feedFirst = true;
  const feedSeen = {};
  function renderFeed(force) {
    const now = Date.now();
    if (!force && feedRendered === feedRev && now - feedRenderedAt < 30000) return;
    feedRendered = feedRev;
    feedRenderedAt = now;
    const items = D.feed.filter(function (it) {
      if (feedFilter === 'all') return true;
      if (feedFilter === 'rival') return it.cat === 'rival';
      return it.cat !== 'rival';
    }).slice(0, 40);
    if (!items.length) {
      els.feed.innerHTML = '<div class="empty"><div class="empty-icon">📡</div>Поки тихо. Зробіть видачу — і тут з’явиться подія.</div>';
      return;
    }
    els.feed.innerHTML = items.map(function (it) {
      const isNew = !feedFirst && !feedSeen[it.id];
      feedSeen[it.id] = 1;
      return '<div class="list-row ex-ev ex-ev-' + it.cat + (isNew ? ' is-new' : '') + '">' +
        '<div class="ex-ev-icon">' + it.icon + '</div>' +
        '<div class="ex-ev-body"><div class="ex-ev-text">' + feedText(it) + '</div>' +
        '<div class="ex-ev-time">' + V.timeAgo(it.ts) + '</div></div></div>';
    }).join('');
    D.feed.forEach(function (it) { feedSeen[it.id] = 1; });
    feedFirst = false;
  }

  const contribRows = {};
  function renderContrib() {
    const list = V.teamMembers(MY_TEAM).map(function (o) { return { o: o, m: D.members[o.id] }; })
      .sort(function (a, b) { return b.m.fuel - a.m.fuel; });
    const max = Math.max.apply(null, list.map(function (x) { return x.m.fuel; }).concat([1]));
    list.forEach(function (x) {
      const id = x.o.id, me = !!x.o.isMe;
      let row = contribRows[id];
      if (!row) {
        row = V.h('<div class="list-row ex-member' + (me ? ' is-me' : '') + '" data-id="' + id + '">' +
          '<div class="avatar' + (me ? ' avatar-me' : '') + '">' + x.o.avatar + '</div>' +
          '<div class="ex-member-main">' +
            '<div class="row ex-member-top"><b class="ellipsis">' + esc(x.o.name) + '</b>' +
              (me ? '<span class="badge badge-primary">ви</span>' : '') +
              '<span class="ex-mvp"></span><span class="spacer"></span><span class="num ex-member-val"></span></div>' +
            '<div class="progress progress-sm ex-member-bar"><span></span></div>' +
            '<div class="tiny muted ex-member-sub"></div>' +
          '</div></div>');
        contribRows[id] = row;
      }
      setHTML(row.querySelector('.ex-mvp'), D.mvp === id ? '<span class="badge badge-coin">🏅 MVP<span class="ex-hide-sm"> тижня</span></span>' : '');
      setText(row.querySelector('.ex-member-val'), fmt(x.m.fuel) + ' ⛽');
      row.querySelector('.ex-member-bar > span').style.width = (x.m.fuel / max * 100) + '%';
      setText(row.querySelector('.ex-member-sub'), 'За тиждень: ' + fmt(x.m.week) + ' ⛽ · 💌 ' + x.m.thanks + ' ' + plural(x.m.thanks, 'подяка', 'подяки', 'подяк'));
    });
    const cur = Array.prototype.map.call(els.contrib.children, function (c) { return c.dataset.id; }).join(',');
    const want = list.map(function (x) { return x.o.id; }).join(',');
    if (cur !== want) list.forEach(function (x) { els.contrib.appendChild(contribRows[x.o.id]); });

    setText(els.contribTotal, 'Разом ' + fmt(teamFuel(MY_TEAM)) + ' ⛽');
    setHTML(els.contribBonus, '🎁 Бонуси команди (виклики, запасні баки): <b>+' + fmt(D.teams[MY_TEAM].bonus || 0) + ' ⛽</b>');
    const mvpW = D.members[D.mvp] ? D.members[D.mvp].week : 0, myW = D.members.me.week;
    let hint;
    if (D.mvp === 'me') hint = '🏅 Ви — MVP тижня! Тримайте темп: колеги наздоганяють.';
    else {
      const need = Math.max(1, Math.floor(mvpW - myW) + 1);
      hint = '🏅 До звання MVP тижня бракує <b>' + fmt(need) + ' ⛽</b> (≈ ' + fmt(Math.ceil(need / AVG_FUEL)) + ' ' +
        plural(Math.ceil(need / AVG_FUEL), 'видача', 'видачі', 'видач') + ').';
    }
    setHTML(els.contribHint, hint);
  }

  function renderPersonal() {
    const my = D.my, me = D.members.me, tf = teamFuel(MY_TEAM) || 1;
    const tile = function (label, s) {
      return '<div class="ex-stat"><div class="ex-stat-label">' + label + '</div>' +
        '<div class="ex-stat-val num">' + fmt(s.n) + '</div>' +
        '<div class="ex-stat-sub">' + plural(s.n, 'видача', 'видачі', 'видач') + '</div>' +
        '<div class="ex-stat-fuel num">⛽ ' + ff(s.fuel) + (s.err ? ' · <span class="ex-err">⚠️ ' + s.err + '</span>' : '') + '</div></div>';
    };
    const team = V.teamMembers(MY_TEAM).slice().sort(function (a, b) { return D.members[b.id].week - D.members[a.id].week; });
    const rank = team.findIndex(function (o) { return o.isMe; }) + 1;
    const share = Math.round(me.fuel / tf * 100);
    const acc = my.month.n ? Math.round((1 - my.month.err / my.month.n) * 100) : 100;
    const html =
      '<div class="ex-stats3">' + tile('Сьогодні', my.today) + tile('Тиждень', my.week) + tile('Місяць', my.month) + '</div>' +
      '<div class="list ex-mini">' +
        '<div class="list-row"><span>⛽ Частка в паливі команди</span><span class="spacer"></span><b class="num">' + share + '%</b></div>' +
        '<div class="list-row"><span>🎯 Точність за місяць</span><span class="spacer"></span><b class="num">' + acc + '%</b></div>' +
        '<div class="list-row"><span>🏅 Місце в команді за тиждень</span><span class="spacer"></span><b>' + rank + ' з ' + team.length + '</b></div>' +
        '<div class="list-row"><span>🔥 Серія без помилок</span><span class="spacer"></span><b class="num">' + (D.myStreak || 0) + '</b></div>' +
        '<div class="list-row"><span>💌 Подяк отримано</span><span class="spacer"></span><b class="num">' + me.thanks + '</b></div>' +
        '<div class="list-row"><span>🪙 Мої монети</span><span class="spacer"></span><b class="num">' + fmt(D.coins) + '</b></div>' +
      '</div>' +
      '<p class="tiny muted ex-note">🪙 10 монет за видачу без помилок, 15 — за оцінку 5★. Помилка — 0 🪙 і 0 ⛽.</p>';
    setHTML(els.personal, html);
  }

  function renderChallenge() {
    const el = els.challenge, c = D.challenge, ch = CHALLENGES[c.tier];
    const q = function (k) { return el.querySelector('[data-k="' + k + '"]'); };
    el.classList.toggle('is-complete', !ch);
    if (ch) {
      setText(q('tier'), 'Виклик тижня · рівень ' + (c.tier + 1) + ' з ' + CHALLENGES.length);
      setText(q('title'), 'Команда: ' + ch.target + ' видач без помилок');
      q('bar').style.width = clamp(c.good / ch.target * 100, 0, 100) + '%';
      setText(q('count'), fmt(Math.min(c.good, ch.target)) + ' / ' + fmt(ch.target));
      setHTML(q('reward'), '🎁 Нагорода: <b>+' + ch.fuel + ' ⛽</b> команді і <b>+' + ch.coins + ' 🪙</b> кожному');
    } else {
      setText(q('tier'), 'Виклик тижня');
      setText(q('title'), 'Усі виклики тижня виконано! 🎉');
      q('bar').style.width = '100%';
      setText(q('count'), fmt(c.good) + ' видач без помилок');
      setHTML(q('reward'), '🏆 Команда забрала всі бонуси тижня. Нові виклики — з понеділка.');
    }
    setText(q('left'), 'до кінця: ' + V.countdown(weekEnd() - Date.now()));
    setText(q('err'), '⚠️ Видачі з помилками не зараховуються. Цього тижня: ' + c.err + '.');
    el.classList.toggle('is-active', Date.now() - challengeFlash < 4000);
  }

  function btnState(btn, override, disabled, price, label) {
    const txt = override || (D.coins < price ? 'Бракує ' + fmt(price - D.coins) + ' 🪙' : label);
    setText(btn, txt);
    btn.disabled = !!disabled;
  }

  function renderBoosts() {
    const now = Date.now();
    // Турбо
    const tu = D.teams[MY_TEAM].turboUntil, active = tu > now;
    const meter = els.turbo.querySelector('.ex-boost-meter');
    meter.hidden = !active;
    if (active) meter.querySelector('.progress > span').style.width = clamp((tu - now) / TURBO_MS * 100, 0, 100) + '%';
    setText(els.turbo.querySelector('[data-k="txt"]'), active ? '🔥 Активно ще ' + V.countdown(tu - now) : 'Найвигідніше вмикати, коли вся команда на зміні.');
    els.turbo.classList.toggle('is-active', active);
    btnState(els.turbo.querySelector('[data-k="btn"]'), active ? 'Працює 🔥' : null, active || D.coins < PRICE.turbo, PRICE.turbo, 'Увімкнути');
    // Подяка
    setText(els.thanks.querySelector('[data-k="txt"]'), D.thanksSent ? 'Ви вже надіслали ' + D.thanksSent + ' ' + plural(D.thanksSent, 'подяку', 'подяки', 'подяк') + ' цього сезону.' : 'Підтримайте колегу, який вам допоміг.');
    btnState(els.thanks.querySelector('[data-k="btn"]'), null, D.coins < PRICE.thanks, PRICE.thanks, 'Подякувати');
    // Бак
    const ni = nextIdx(MY_TEAM);
    setText(els.tank.querySelector('[data-k="txt"]'), ni < 0 ? 'Команда вже на фініші 🎉' :
      'До ' + CPS[ni].gen + ' ще ' + fmt(Math.ceil(fuelTo(ni, MY_TEAM))) + ' ⛽' + (D.tanks ? ' · заправлено: ' + D.tanks : ''));
    btnState(els.tank.querySelector('[data-k="btn"]'), ni < 0 ? 'Фініш 🎉' : null, ni < 0 || D.coins < PRICE.tank, PRICE.tank, 'Заправити');
  }

  function renderIssueExtras() {
    const t = D.my.today;
    setHTML(els.todayLine, 'Сьогодні: <b>' + fmt(t.n) + '</b> ' + plural(t.n, 'видача', 'видачі', 'видач') +
      ' · <b>' + ff(t.fuel) + ' ⛽</b> у бак команди' + (t.err ? ' · <span class="ex-err">⚠️ ' + t.err + '</span>' : ''));
    setHTML(els.turboChip, turboBadge());
  }

  function render() {
    renderTopbar();
    renderMapHead();
    updateNodes();
    setTargets();
    updateShipsState();
    renderRace();
    renderRewards();
    renderFeed();
    renderContrib();
    renderPersonal();
    renderChallenge();
    renderBoosts();
    renderIssueExtras();
  }

  /* ---------- Годинник (раз на секунду) ---------- */
  let turboWas = false;
  function clock() {
    const on = isTurbo(MY_TEAM);
    if (turboWas && !on) {
      addFeed('🚀', 'Турбо-двигун вимкнувся — паливо знову x1', 'team');
      V.toast('🚀 Турбо завершилось');
      save();
      renderFeed();
    }
    turboWas = on;
    renderMapHead();
    renderChallenge();
    renderBoosts();
    renderIssueExtras();
    updateShipsState();
    renderRace();
  }

  /* ==========================================================
     Старт
     ========================================================== */
  syncReached();
  if (!D.place) D.place = standings().findIndex(function (x) { return x.t.id === MY_TEAM; }) + 1;
  turboWas = isTurbo(MY_TEAM);

  buildStatic();
  V.issuePanel('#issue', { onIssue: onIssue });

  // Невеликий «підліт» кораблів при завантаженні
  V.TEAMS.forEach(function (t) { anim.disp[t.id] = Math.max(0, teamPct(t.id) - 4); });
  buildMap();
  render();
  save();

  if ('ResizeObserver' in window) {
    let roFrame = 0;
    new ResizeObserver(function () {
      cancelAnimationFrame(roFrame);
      roFrame = requestAnimationFrame(buildMap);
    }).observe(els.map);
  } else {
    window.addEventListener('resize', buildMap);
  }
  if (document.fonts) {
    if (document.fonts.ready && typeof document.fonts.ready.then === 'function') document.fonts.ready.then(function () { fitLabels(); });
    if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', function () { fitLabels(); });
  }

  setInterval(botTick, TICK_MS);
  setInterval(clock, 1000);
})();
