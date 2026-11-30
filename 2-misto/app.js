/* ==========================================================
   Концепт 2 — «Власне місто»
   Кожна якісна видача приносить ресурси (🧱 ⚡ 💎), з яких
   оператор будує місто. Будівлі відкривають реальні бонуси.
   ========================================================== */
(function () {
  'use strict';

  const V = window.VPDK;
  const $ = V.$, $$ = V.$$, esc = V.esc, fmt = V.fmt, plural = V.plural;

  /* ---------- Налаштування ---------- */
  const VERSION = 1;
  const DAY = 5000;                        // демо: 1 «день» кулдауну = 5 секунд
  const GAME_SPEED = 86400000 / DAY;
  const COLS = 6, ROWS = 5, PLOTS = COLS * ROWS;
  const ROAD_ROW = 2, ROAD_COL = 3;        // дорога в сітці 7×6 (рядок і стовпець)
  const STREAK_GOAL = 10;                  // 10 якісних видач поспіль → +1 💎
  const GAIN = {
    ok:   { bricks: 10, energy: 5,  crystals: 0 },
    star: { bricks: 10, energy: 10, crystals: 1 },
  };
  const RES = [
    { key: 'bricks',   icon: '🧱', color: 'var(--brick)' },
    { key: 'energy',   icon: '⚡', color: 'var(--energy)' },
    { key: 'crystals', icon: '💎', color: 'var(--crystal)' },
  ];
  function C(b, e, k) { return { bricks: b, energy: e, crystals: k || 0 }; }

  /* ---------- Будівлі ----------
     cost[0] — будівництво, cost[1..2] — покращення до рівнів 2 і 3.
     rating / pop — сумарний внесок на рівні 1..3.
     bonus[i] — реальний бонус на рівні i+1 (cd — кулдаун у днях). */
  const BUILDINGS = [
    {
      id: 'house', icon: '🏠', icons: ['🏠', '🏡', '🏘️'], name: 'Будинок', max: 12,
      desc: 'Затишне житло. Більше жителів — більші будівлі можна відкрити.',
      req: { level: 1, pop: 0 },
      cost: [C(40, 10), C(80, 25), C(140, 50, 1)], rating: [10, 22, 36], pop: [8, 16, 26],
    },
    {
      id: 'fountain', icon: '⛲', name: 'Фонтан', max: 10,
      desc: 'Прикраса площі. Підіймає рейтинг міста.',
      req: { level: 1, pop: 0 },
      cost: [C(50, 20), C(90, 40), C(150, 70, 1)], rating: [14, 30, 48], pop: [0, 0, 0],
    },
    {
      id: 'cafe', icon: '☕', name: 'Кав’ярня', unique: true,
      desc: 'Місце, де завжди пахне свіжою кавою.',
      req: { level: 1, pop: 0 },
      cost: [C(90, 30), C(160, 60, 1), C(260, 110, 2)], rating: [25, 50, 80], pop: [3, 6, 10],
      bonus: [
        { title: 'Кава на тиждень', desc: 'Щодня одна кава з кав’ярні поруч.', cd: 14 },
        { title: 'Кава й десерт на тиждень', desc: 'Щодня кава і щось солодке до неї.', cd: 10 },
        { title: 'Кава на тиждень для двох', desc: 'Пригостіть колегу — кава для вас обох.', cd: 7 },
      ],
    },
    {
      id: 'park', icon: '🌳', name: 'Парк', unique: true,
      desc: 'Зелена зона, де можна перевести подих.',
      req: { level: 1, pop: 0 },
      cost: [C(80, 40), C(150, 70, 1), C(240, 120, 2)], rating: [25, 50, 80], pop: [0, 0, 0],
      bonus: [
        { title: 'Довгий обід (+30 хв)', desc: 'Додаткові 30 хвилин до обідньої перерви.', cd: 7 },
        { title: 'Довгий обід (+45 хв)', desc: 'Більше часу на прогулянку в обід.', cd: 7 },
        { title: 'Довгий обід (+1 год)', desc: 'Ціла година понад звичайну перерву.', cd: 5 },
      ],
    },
    {
      id: 'parking', icon: '🅿️', name: 'Паркінг', unique: true,
      desc: 'Більше не треба шукати, де залишити авто.',
      req: { level: 2, pop: 0 },
      cost: [C(140, 50), C(220, 90, 1), C(320, 140, 3)], rating: [30, 60, 95], pop: [2, 3, 4],
      bonus: [
        { title: 'Паркомісце на місяць', desc: 'Закріплене місце біля офісу.', cd: 60 },
        { title: 'Паркомісце біля входу', desc: 'Найближче місце біля входу на місяць.', cd: 45 },
        { title: 'Паркомісце + мийка авто', desc: 'Місце біля входу на місяць і мийка авто.', cd: 30 },
      ],
    },
    {
      id: 'cinema', icon: '🎬', name: 'Кінотеатр', unique: true,
      desc: 'Прем’єри щовихідних.',
      req: { level: 2, pop: 30 },
      cost: [C(180, 90, 1), C(280, 140, 2), C(400, 200, 3)], rating: [40, 80, 125], pop: [4, 6, 8],
      bonus: [
        { title: '2 квитки в кіно', desc: 'На будь-який сеанс у вихідні.', cd: 30 },
        { title: '2 квитки + попкорн', desc: 'Кіно з попкорном і напоями на двох.', cd: 21 },
        { title: 'VIP-зал на двох', desc: 'Найзручніші крісла та снеки.', cd: 14 },
      ],
    },
    {
      id: 'library', icon: '📚', name: 'Бібліотека', unique: true,
      desc: 'Тут ростуть знання і навички.',
      req: { level: 3, pop: 0 },
      cost: [C(200, 80, 2), C(300, 130, 3), C(420, 190, 4)], rating: [40, 80, 125], pop: [4, 6, 8],
      bonus: [
        { title: 'Онлайн-курс на вибір', desc: 'Навчання за рахунок компанії.', cd: 90 },
        { title: 'Курс із сертифікатом', desc: 'Онлайн-курс з офіційним сертифікатом.', cd: 60 },
        { title: 'Курс або конференція', desc: 'Будь-яке професійне навчання на вибір.', cd: 45 },
      ],
    },
    {
      id: 'office', icon: '🏢', name: 'Бізнес-центр', unique: true,
      desc: 'Ділове серце міста.',
      req: { level: 3, pop: 40 },
      cost: [C(260, 110, 2), C(380, 170, 3), C(520, 240, 5)], rating: [55, 110, 170], pop: [12, 18, 26],
      bonus: [
        { title: 'Вибір зміни на тиждень', desc: 'Обираєте зручний графік на наступний тиждень.', cd: 30 },
        { title: 'Вибір зміни на 2 тижні', desc: 'Зручний графік одразу на два тижні.', cd: 30 },
        { title: 'Вибір зміни на місяць', desc: 'Самі складаєте собі графік на місяць.', cd: 45 },
      ],
    },
    {
      id: 'hall', icon: '🏛️', name: 'Ратуша', unique: true,
      desc: 'Тут ухвалюють важливі рішення.',
      req: { level: 4, pop: 55 },
      cost: [C(320, 140, 3), C(460, 200, 4), C(620, 280, 6)], rating: [70, 140, 220], pop: [6, 8, 10],
      bonus: [
        { title: 'Обід з керівником', desc: 'Неформальна розмова про розвиток та ідеї.', cd: 60 },
        { title: 'Обід і менторство', desc: 'Обід з керівником і місяць менторських зустрічей.', cd: 60 },
        { title: 'Голос у плануванні', desc: 'Обід з керівником і участь у плануванні роботи команди.', cd: 45 },
      ],
    },
    {
      id: 'resort', icon: '🏖️', name: 'Курорт', unique: true,
      desc: 'Найпрестижніша будівля міста.',
      req: { level: 5, pop: 75 },
      cost: [C(400, 200, 6), C(560, 280, 8), C(760, 360, 10)], rating: [90, 180, 280], pop: [8, 12, 16],
      bonus: [
        { title: 'Додатковий вихідний', desc: 'Оплачуваний вихідний день протягом місяця.', cd: 90 },
        { title: 'Додатковий вихідний', desc: 'Той самий вихідний — але частіше.', cd: 60 },
        { title: 'Вихідний і пріоритет відпустки', desc: 'Вихідний і першочерговий вибір дат відпустки.', cd: 60 },
      ],
    },
  ];
  const BMAP = {};
  BUILDINGS.forEach(function (b) { BMAP[b.id] = b; });

  const CITY_NAMES = ['Сонячне', 'Вишневе', 'Каштанове', 'Липове', 'Яблуневе', 'Світанкове', 'Озерне', 'Кленове', 'Веселкове', 'Зелений Гай', 'Ясне'];
  const TIME_LABEL = { day: '☀️ День', evening: '🌇 Вечір', night: '🌙 Ніч' };
  const TIME_CYCLE = ['auto', 'day', 'evening', 'night'];

  /* ---------- Чиста логіка міста ---------- */
  function needFor(level) { return 60 + (level - 1) * 50; }
  function levelFromRating(r) {
    let level = 1, rest = r;
    while (rest >= needFor(level)) { rest -= needFor(level); level++; }
    return { level: level, inLevel: rest, forNext: needFor(level), pct: (rest / needFor(level)) * 100 };
  }
  function cityInfo(plots) {
    let rating = 0, pop = 0, count = 0;
    plots.forEach(function (p) {
      if (!p) return;
      const b = BMAP[p.type];
      rating += b.rating[p.level - 1];
      pop += b.pop[p.level - 1];
      count++;
    });
    return Object.assign({ rating: rating, pop: pop, count: count }, levelFromRating(rating));
  }
  function countType(plots, type) { return plots.filter(function (p) { return p && p.type === type; }).length; }
  function bIcon(type, level) { const b = BMAP[type]; return (b.icons && b.icons[level - 1]) || b.icon; }
  // Відстань ділянки до перехрестя — місто «росте» від центру
  function plotDist(idx) {
    const pr = Math.floor(idx / COLS), pc = idx % COLS;
    const r = pr < ROAD_ROW ? pr : pr + 1, c = pc < ROAD_COL ? pc : pc + 1;
    return Math.abs(r - ROAD_ROW) + Math.abs(c - ROAD_COL);
  }
  const CENTER_ORDER = Array.from({ length: PLOTS }, function (_, k) { return k; })
    .sort(function (a, b) { return plotDist(a) - plotDist(b) || a - b; });

  /* ---------- Стартовий стан ---------- */
  function defaults() {
    const now = Date.now();
    const plots = new Array(PLOTS).fill(null);
    plots[8] = { type: 'house', level: 2 };
    plots[9] = { type: 'cafe', level: 1 };
    plots[14] = { type: 'park', level: 1 };
    plots[15] = { type: 'fountain', level: 1 };
    return {
      v: VERSION,
      cityName: 'Затишне',
      res: { bricks: 150, energy: 60, crystals: 2 },
      plots: plots,
      streak: 4,
      totals: { issues: 0, good: 0, stars: 0, errors: 0 },
      bonuses: {
        cafe: { status: 'ready' },
        park: { status: 'cooldown', title: 'Довгий обід (+30 хв)', approvedAt: now - Math.round(4.6 * DAY), availableAt: now + Math.round(2.4 * DAY) },
      },
      history: [
        { id: now - 1, type: 'park', title: 'Довгий обід (+30 хв)', at: now - Math.round(4.8 * DAY), status: 'approved' },
        { id: now - 2, type: 'cafe', title: 'Кава на тиждень', at: now - Math.round(16 * DAY), status: 'approved' },
      ],
      feed: [],
      liked: {},
      myLikes: 9,
      bestLevel: cityInfo(plots).level,
      ui: { tab: 'bonuses', time: 'auto' },
    };
  }

  const store = V.state('misto', defaults);
  if (!normalize(store.data)) { store.data = defaults(); store.save(); }
  const d = store.data;
  function save() { store.save(); }

  function normalize(x) {
    if (!x || x.v !== VERSION || !Array.isArray(x.plots) || x.plots.length !== PLOTS || !x.res) return false;
    x.plots = x.plots.map(function (p) {
      return p && BMAP[p.type] ? { type: p.type, level: Math.min(3, Math.max(1, p.level | 0)) } : null;
    });
    RES.forEach(function (r) { x.res[r.key] = Math.max(0, Math.floor(Number(x.res[r.key]) || 0)); });
    if (!x.bonuses || typeof x.bonuses !== 'object') x.bonuses = {};
    if (!Array.isArray(x.history)) x.history = [];
    if (!Array.isArray(x.feed)) x.feed = [];
    if (!x.liked || typeof x.liked !== 'object') x.liked = {};
    if (!x.totals) x.totals = { issues: 0, good: 0, stars: 0, errors: 0 };
    x.ui = Object.assign({ tab: 'bonuses', time: 'auto' }, x.ui);
    x.streak = Math.max(0, x.streak | 0);
    x.myLikes = Math.max(0, x.myLikes | 0);
    x.bestLevel = Math.max(x.bestLevel | 0, cityInfo(x.plots).level);
    if (typeof x.cityName !== 'string' || !x.cityName.trim()) x.cityName = 'Затишне';
    // кожна збудована «бонусна» будівля має стан бонусу
    BUILDINGS.forEach(function (b) {
      if (b.bonus && countType(x.plots, b.id) && !x.bonuses[b.id]) x.bonuses[b.id] = { status: 'ready' };
    });
    return true;
  }

  /* ---------- Міста колег (детерміновано через VPDK.rng) ---------- */
  function genCity(op, i) {
    const rand = V.rng(op.id);
    const plots = new Array(PLOTS).fill(null);
    const order = Array.from({ length: PLOTS }, function (_, k) { return { k: k, w: plotDist(k) + rand() * 2.2 }; })
      .sort(function (a, b) { return a.w - b.w; })
      .map(function (x) { return x.k; });
    const n = Math.max(3, Math.min(17, Math.round((op.monthIssues - 105) / 9)));
    let placed = 0;
    for (let s = 0; s < n; s++) {
      const info = cityInfo(plots);
      const uniq = BUILDINGS.filter(function (b) {
        return b.unique && !countType(plots, b.id) && b.req.level <= info.level && b.req.pop <= info.pop;
      });
      const houses = countType(plots, 'house'), fountains = countType(plots, 'fountain');
      const r = rand();
      let type = null;
      if (uniq.length && r < 0.5) type = uniq[Math.floor(rand() * uniq.length)].id;
      else if (r < 0.85 && houses < BMAP.house.max) type = 'house';
      else if (fountains < BMAP.fountain.max) type = 'fountain';
      else if (houses < BMAP.house.max) type = 'house';
      if (!type) continue;
      plots[order[placed++]] = { type: type, level: 1 };
    }
    plots.forEach(function (p) {
      if (!p) return;
      const r = rand();
      p.level = r < 0.1 * op.skill ? 3 : r < 0.4 * op.skill ? 2 : 1;
    });
    return {
      op: op,
      name: CITY_NAMES[i % CITY_NAMES.length],
      plots: plots,
      info: cityInfo(plots),
      likes: 3 + Math.floor(V.rng(op.id + ':likes')() * 22),
    };
  }
  const botCities = V.bots().map(genCity);
  function likesOf(c) { return c.likes + (d.liked[c.op.id] ? 1 : 0); }
  function myRank() {
    const mine = cityInfo(d.plots).rating;
    const above = botCities.filter(function (c) { return c.info.rating > mine; }).length;
    return { place: above + 1, total: botCities.length + 1 };
  }

  /* ---------- Хелпери стану ---------- */
  function plotOf(type) { return d.plots.find(function (p) { return p && p.type === type; }) || null; }
  function curBonus(b) { const p = plotOf(b.id); return b.bonus[(p ? p.level : 1) - 1]; }
  function firstEmpty() {
    for (let i = 0; i < CENTER_ORDER.length; i++) if (!d.plots[CENTER_ORDER[i]]) return CENTER_ORDER[i];
    return -1;
  }
  function missingList(cost) {
    return RES.filter(function (r) { return (cost[r.key] || 0) > d.res[r.key]; })
      .map(function (r) { return r.icon + ' ' + fmt(cost[r.key] - d.res[r.key]); });
  }
  function missing(cost) { return missingList(cost).join(' · '); }
  function costSum(cost) { return cost.bricks + cost.energy * 2 + cost.crystals * 40; }
  function readiness(cost) {
    const parts = RES.filter(function (r) { return cost[r.key] > 0; });
    if (!parts.length) return 100;
    return parts.reduce(function (a, r) { return a + Math.min(1, d.res[r.key] / cost[r.key]); }, 0) / parts.length * 100;
  }
  function reqText(b) {
    const out = [];
    if (b.req.level > 1) out.push('рівень міста ' + b.req.level);
    if (b.req.pop) out.push(b.req.pop + ' ' + plural(b.req.pop, 'житель', 'жителі', 'жителів'));
    return out.join(' і ');
  }
  function buildState(type, info) {
    const b = BMAP[type];
    const n = countType(d.plots, type);
    if (b.unique && n) return { ok: false, code: 'built', why: 'Вже є у вашому місті' };
    if (b.max && n >= b.max) return { ok: false, code: 'max', why: 'Ліміт: ' + b.max + ' на місто' };
    if (b.req.level > info.level) return { ok: false, code: 'lock', why: '🔒 Потрібен рівень міста ' + b.req.level };
    if (b.req.pop > info.pop) return { ok: false, code: 'lock', why: '🔒 Потрібно ' + b.req.pop + ' ' + plural(b.req.pop, 'житель', 'жителі', 'жителів') + ' (зараз ' + info.pop + ')' };
    const miss = missing(b.cost[0]);
    if (miss) return { ok: false, code: 'poor', why: 'Бракує: ' + miss };
    return { ok: true, code: 'ok', why: '' };
  }
  function pay(cost) {
    const delta = {};
    RES.forEach(function (r) {
      const v = cost[r.key] || 0;
      d.res[r.key] = Math.max(0, d.res[r.key] - v);
      delta[r.key] = -v;
    });
    return delta;
  }

  /* ---------- Форматування ---------- */
  function costHTML(cost, plain) {
    return RES.filter(function (r) { return cost[r.key] > 0; }).map(function (r) {
      const short = !plain && cost[r.key] > d.res[r.key];
      return '<span class="rc rc-' + r.key + (short ? ' short' : '') + '">' + r.icon + ' ' + fmt(cost[r.key]) + '</span>';
    }).join('');
  }
  function gainHTML(g) {
    const parts = RES.filter(function (r) { return g[r.key] > 0; })
      .map(function (r) { return '<span class="g-' + r.key + '">+' + fmt(g[r.key]) + ' ' + r.icon + '</span>'; });
    return '<span class="gain">' + (parts.length ? parts.join(' ') : '0') + '</span>';
  }
  function gainText(g) {
    return RES.filter(function (r) { return g[r.key] > 0; })
      .map(function (r) { return '+' + fmt(g[r.key]) + ' ' + r.icon; }).join('  ');
  }
  function cdText(days) { return 'раз на ' + days + ' ' + plural(days, 'день', 'дні', 'днів'); }
  function gameDur(ms) {
    const H = 3600000, D = 24 * H;
    if (ms >= D) {
      const dd = Math.floor(ms / D), hh = Math.floor((ms % D) / H);
      return dd + ' дн.' + (hh ? ' ' + hh + ' год' : '');
    }
    if (ms >= H) return Math.floor(ms / H) + ' год';
    return Math.max(1, Math.ceil(ms / 60000)) + ' хв';
  }
  function leftText(ts) { return gameDur(Math.max(0, ts - Date.now()) * GAME_SPEED); }
  function agoGame(ts) {
    const ms = Math.max(0, Date.now() - ts) * GAME_SPEED;
    return ms < 3600000 ? 'щойно' : gameDur(ms) + ' тому';
  }
  function popWord(n) { return plural(n, 'житель', 'жителі', 'жителів'); }

  /* ---------- Топбар ---------- */
  function topStats() {
    const info = cityInfo(d.plots);
    return [
      { id: 'bricks', icon: '🧱', value: fmt(d.res.bricks), label: plural(d.res.bricks, 'цеглина', 'цеглини', 'цеглин'), kind: 'brick' },
      { id: 'energy', icon: '⚡', value: fmt(d.res.energy), label: 'енергії', kind: 'energy' },
      { id: 'crystals', icon: '💎', value: fmt(d.res.crystals), label: plural(d.res.crystals, 'кристал', 'кристали', 'кристалів'), kind: 'crystal' },
      { id: 'level', icon: '🏙️', value: 'Рів. ' + info.level, kind: 'success' },
    ];
  }
  const tb = V.topbar({
    title: 'Власне місто',
    subtitle: 'Будуйте місто за якісні видачі',
    icon: '🏙️',
    stats: topStats(),
    onReset: function () { store.reset(); },
  });
  function renderTop() { tb.update(topStats()); }
  // Анімація ресурсів: пілюлі «підстрибують», над ними спливають числа
  function resFx(delta) {
    RES.forEach(function (r, i) {
      const v = delta[r.key] || 0;
      if (!v) return;
      tb.bump(r.key);
      const pill = tb.el.querySelector('[data-stat="' + r.key + '"]');
      if (pill) setTimeout(function () {
        V.floatText(pill, (v > 0 ? '+' : '−') + fmt(Math.abs(v)), v > 0 ? r.color : 'var(--danger)');
      }, i * 90);
    });
  }

  /* ---------- DOM ---------- */
  const cityEl = $('#city');
  const skyEl = $('#sky');
  const statsEl = $('#city-stats');
  const lvlLabel = $('#lvl-label');
  const lvlNum = $('#lvl-num');
  const lvlBar = $('#lvl-bar');
  const island = $('#island');
  const streakEl = $('#streak');
  const rulesEl = $('#rules');
  const feedEl = $('#feed');
  const goalEl = $('#goal');
  const tabsEl = $('#tabs');
  const tabBody = $('#tab-body');

  /* ---------- Небо та час доби ---------- */
  function timeOfDay() {
    const m = d.ui.time;
    if (m === 'day' || m === 'evening' || m === 'night') return m;
    const h = new Date().getHours();
    if (h >= 7 && h < 17) return 'day';
    if ((h >= 17 && h < 20) || (h >= 5 && h < 7)) return 'evening';
    return 'night';
  }
  function renderSky() {
    skyEl.innerHTML =
      '<div class="sky-stars" aria-hidden="true"></div>' +
      '<div class="sky-deco" aria-hidden="true"><span class="cloud c1">☁️</span><span class="cloud c2">☁️</span></div>' +
      '<div class="sky-main">' +
        '<h2 class="city-h"><button type="button" class="city-name" data-act="rename" title="Перейменувати місто"><span class="city-title" data-sky="name"></span><span class="edit" aria-hidden="true">✏️</span></button></h2>' +
        '<div class="sky-sub" data-sky="sub"></div>' +
      '</div>' +
      '<span class="sky-orb" data-sky="orb" aria-hidden="true"></span>' +
      '<button type="button" class="time-chip" data-act="time" data-sky="time" title="Час доби: за годинником. Натисніть, щоб змінити (демо)"></button>';
    updateSky();
  }
  function updateSky() {
    const t = timeOfDay();
    cityEl.dataset.time = t;
    $('[data-sky="name"]', skyEl).textContent = d.cityName;
    $('[data-sky="sub"]', skyEl).textContent = 'Мер: ' + V.me().name + ' · ❤️ ' + d.myLikes;
    $('[data-sky="orb"]', skyEl).textContent = t === 'night' ? '🌙' : '☀️';
    $('[data-sky="time"]', skyEl).textContent = TIME_LABEL[t] + (d.ui.time === 'auto' ? ' · авто' : '');
  }
  function cycleTime() {
    const i = TIME_CYCLE.indexOf(d.ui.time);
    d.ui.time = TIME_CYCLE[(i + 1) % TIME_CYCLE.length];
    save();
    updateSky();
  }
  function openRename() {
    const m = V.modal({
      title: 'Назва міста',
      body: '<label class="small muted" for="city-name-in">Як назвемо ваше місто?</label>' +
        '<input id="city-name-in" class="input" maxlength="24" autocomplete="off" value="' + esc(d.cityName) + '">',
      actions: [
        { label: 'Скасувати' },
        {
          label: 'Зберегти', kind: 'primary',
          onClick: function (ov) {
            const inp = $('input', ov);
            const v = inp.value.trim();
            if (!v) { inp.classList.remove('shake'); void inp.offsetWidth; inp.classList.add('shake'); return false; }
            d.cityName = v.slice(0, 24);
            save();
            updateSky();
            if (d.ui.tab === 'friends') renderTabBody();
            V.toast('🏙️ Тепер ваше місто — «' + esc(d.cityName) + '»', 'success');
          },
        },
      ],
    });
    const inp = $('input', m.el);
    setTimeout(function () { inp.focus(); inp.select(); }, 60);
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { const ok = $('.btn-primary', m.el); if (ok) ok.click(); }
    });
  }

  /* ---------- Статистика міста ---------- */
  function renderStats() {
    const info = cityInfo(d.plots);
    const rank = myRank();
    const cell = function (ico, val, lab) {
      return '<div class="cstat"><span class="cstat-ico" aria-hidden="true">' + ico + '</span><div class="min0">' +
        '<span class="cstat-val">' + val + '</span><span class="cstat-lab">' + lab + '</span></div></div>';
    };
    statsEl.innerHTML =
      cell('🏙️', info.level, 'рівень міста') +
      cell('👥', fmt(info.pop), popWord(info.pop)) +
      cell('⭐', fmt(info.rating), 'рейтинг міста') +
      cell('🏆', '#' + rank.place, 'місце з ' + rank.total);
    lvlLabel.textContent = 'До рівня ' + (info.level + 1);
    lvlNum.textContent = fmt(info.inLevel) + ' / ' + fmt(info.forNext) + ' ⭐';
    lvlBar.style.width = info.pct.toFixed(1) + '%';
  }

  /* ---------- Мапа ---------- */
  function tileHTML(p, idx, o) {
    if (!p) {
      if (o.readonly) return '<div class="tile empty"></div>';
      return '<button type="button" class="tile empty" data-plot="' + idx + '" aria-label="Порожня ділянка — збудувати"><span class="tile-plus" aria-hidden="true">+</span></button>';
    }
    const b = BMAP[p.type];
    let mark = '';
    if (!o.readonly && b.bonus) {
      const st = d.bonuses[b.id];
      if (st && st.status === 'ready') mark = '<span class="tile-mark" title="Бонус готовий до активації">🎁</span>';
      else if (st && st.status === 'pending') mark = '<span class="tile-mark is-wait" title="Очікує підтвердження керівника">⏳</span>';
    }
    const label = b.name + ', рівень ' + p.level;
    const inner = mark + '<span class="bld" aria-hidden="true">' + bIcon(b.id, p.level) + '</span><span class="lvl-badge" aria-hidden="true">' + p.level + '</span>';
    if (o.readonly) return '<div class="tile built lvl-' + p.level + '" title="' + esc(label) + '">' + inner + '</div>';
    return '<button type="button" class="tile built lvl-' + p.level + '" data-plot="' + idx + '" title="' + esc(label) + '" aria-label="' + esc(label) + '">' + inner + '</button>';
  }
  function mapHTML(plots, opts) {
    const o = opts || {};
    let cells = '';
    for (let r = 0; r <= ROWS; r++) {
      for (let c = 0; c <= COLS; c++) {
        if (r === ROAD_ROW && c === ROAD_COL) { cells += '<div class="road road-x" aria-hidden="true"></div>'; continue; }
        if (r === ROAD_ROW) { cells += '<div class="road road-h' + (c === 0 ? ' edge-l' : c === COLS ? ' edge-r' : '') + '" aria-hidden="true"></div>'; continue; }
        if (c === ROAD_COL) { cells += '<div class="road road-v' + (r === 0 ? ' edge-t' : r === ROWS ? ' edge-b' : '') + '" aria-hidden="true"></div>'; continue; }
        const pr = r < ROAD_ROW ? r : r - 1;
        const pc = c < ROAD_COL ? c : c - 1;
        const idx = pr * COLS + pc;
        cells += tileHTML(plots[idx], idx, o);
      }
    }
    return '<div class="map-wrap"><div class="map">' + cells +
      '<div class="traffic" aria-hidden="true"><span class="car car-1">🚗</span><span class="car car-2"><span>🚙</span></span></div>' +
      '</div></div>';
  }
  function renderMap() { island.innerHTML = mapHTML(d.plots, {}); }
  function tileEl(idx) { return island.querySelector('[data-plot="' + idx + '"]'); }
  function animateTile(idx, cls) {
    const el = tileEl(idx);
    if (!el) return;
    el.classList.add(cls);
    const poof = document.createElement('span');
    poof.className = 'poof';
    el.appendChild(poof);
    setTimeout(function () { el.classList.remove(cls); poof.remove(); }, 900);
  }

  /* ---------- Бічна панель: серія, правила, стрічка, ціль ---------- */
  let lastWasError = false;
  function initSide() {
    streakEl.innerHTML =
      '<div class="row small"><span>🔥 Серія без помилок</span><span class="spacer"></span><b class="num" data-s="val"></b></div>' +
      '<div class="progress progress-coin"><span data-s="bar"></span></div>' +
      '<div class="tiny muted" data-s="hint"></div>';
    rulesEl.innerHTML = [
      ['✅', 'Видача без помилок', gainHTML(GAIN.ok)],
      ['⭐', 'Клієнт поставив 5★', gainHTML(GAIN.star)],
      ['🔥', STREAK_GOAL + ' поспіль без помилок', gainHTML({ bricks: 0, energy: 0, crystals: 1 })],
      ['⚠️', 'Помилка в документах', '<span class="danger-text">0 · серія з нуля</span>'],
    ].map(function (r) {
      return '<li><span class="rule-ico" aria-hidden="true">' + r[0] + '</span><span class="grow min0">' + r[1] + '</span><span class="rule-gain">' + r[2] + '</span></li>';
    }).join('');
  }
  function renderStreak() {
    $('[data-s="val"]', streakEl).textContent = d.streak + ' / ' + STREAK_GOAL;
    $('[data-s="bar"]', streakEl).style.width = (d.streak / STREAK_GOAL) * 100 + '%';
    const left = STREAK_GOAL - d.streak;
    $('[data-s="hint"]', streakEl).innerHTML = lastWasError && d.streak === 0
      ? '<span class="danger-text">Серію обнулено: помилка в документах</span>'
      : 'Ще ' + left + ' ' + plural(left, 'якісна видача', 'якісні видачі', 'якісних видач') + ' — і +1 💎';
    streakEl.classList.toggle('is-reset', lastWasError && d.streak === 0);
  }
  function renderFeed() {
    if (!d.feed.length) { feedEl.innerHTML = '<div class="tiny faint feed-empty">Оформіть видачу — і місто отримає ресурси.</div>'; return; }
    feedEl.innerHTML = d.feed.map(function (f) {
      const zero = !(f.gain.bricks || f.gain.energy || f.gain.crystals);
      return '<div class="feed-row' + (zero ? ' is-err' : '') + '"><span aria-hidden="true">' + f.icon + '</span>' +
        '<span class="grow min0 ellipsis">' + esc(f.text) + '</span>' +
        (zero ? '<span class="gain">0 ресурсів</span>' : gainHTML(f.gain)) + '</div>';
    }).join('');
  }
  function renderGoal() {
    const info = cityInfo(d.plots);
    const notBuilt = BUILDINGS.filter(function (b) { return b.unique && !plotOf(b.id); });
    const open = notBuilt.filter(function (b) { return b.req.level <= info.level && b.req.pop <= info.pop; });
    let html = '<div class="card-title"><h3>🎯 Наступна ціль</h3></div>';
    if (open.length) {
      const b = open.slice().sort(function (x, y) { return costSum(x.cost[0]) - costSum(y.cost[0]); })[0];
      const miss = missing(b.cost[0]);
      const pct = readiness(b.cost[0]);
      html += '<div class="goal-main"><div class="goal-icon" aria-hidden="true">' + b.icon + '</div><div class="min0">' +
        '<b>' + esc(b.name) + '</b><div class="small muted">🎁 ' + esc(b.bonus[0].title) + '</div></div></div>' +
        '<div class="goal-body"><div class="cost">' + costHTML(b.cost[0]) + '</div>' +
        '<div class="progress progress-success progress-sm"><span style="width:' + pct.toFixed(1) + '%"></span></div>' +
        (miss
          ? '<div class="small muted">Бракує: <b>' + miss + '</b>. Ще кілька якісних видач!</div>'
          : '<button type="button" class="btn btn-primary btn-block" data-goal="build">🏗️ Будувати</button>') +
        '</div>';
    } else if (notBuilt.length) {
      const b = notBuilt.slice().sort(function (x, y) { return x.req.level - y.req.level || x.req.pop - y.req.pop; })[0];
      const needs = [];
      if (b.req.level > info.level) needs.push('рівень міста ' + b.req.level + ' (зараз ' + info.level + ')');
      if (b.req.pop > info.pop) needs.push(b.req.pop + ' ' + popWord(b.req.pop) + ' (зараз ' + info.pop + ')');
      html += '<div class="goal-main"><div class="goal-icon locked" aria-hidden="true">' + b.icon + '</div><div class="min0">' +
        '<b>' + esc(b.name) + '</b><div class="small muted">🎁 ' + esc(b.bonus[0].title) + '</div></div></div>' +
        '<div class="goal-body"><div class="small">🔒 Потрібно: ' + needs.join(', ') + '</div>' +
        '<div class="tiny muted">Будуйте будинки 🏠 і покращуйте будівлі — це додає жителів і рейтинг.</div>' +
        (firstEmpty() >= 0 ? '<button type="button" class="btn btn-soft btn-block" data-goal="build">🏗️ Збудувати щось</button>' : '') +
        '</div>';
    } else {
      const ups = [];
      d.plots.forEach(function (p, i) { if (p && p.level < 3 && BMAP[p.type].bonus) ups.push(i); });
      if (ups.length) {
        ups.sort(function (a, b) { return costSum(BMAP[d.plots[a].type].cost[d.plots[a].level]) - costSum(BMAP[d.plots[b].type].cost[d.plots[b].level]); });
        const i = ups[0], p = d.plots[i], b = BMAP[p.type];
        html += '<div class="goal-main"><div class="goal-icon" aria-hidden="true">' + b.icon + '</div><div class="min0">' +
          '<b>' + esc(b.name) + ' → рівень ' + (p.level + 1) + '</b><div class="small muted">🎁 ' + esc(b.bonus[p.level].title) + '</div></div></div>' +
          '<div class="goal-body"><div class="cost">' + costHTML(b.cost[p.level]) + '</div>' +
          '<button type="button" class="btn btn-soft btn-block" data-goal="up" data-plot="' + i + '">⬆️ Відкрити будівлю</button></div>';
      } else {
        html += '<div class="empty"><div class="empty-icon">🏆</div>Ваше місто — справжня столиця! Усі бонуси відкрито на максимум.</div>';
      }
    }
    goalEl.innerHTML = html;
  }
  function renderSide() { renderStreak(); renderFeed(); renderGoal(); }

  /* ---------- Будівництво ---------- */
  function boptHTML(b, st) {
    const perk = b.bonus
      ? '🎁 ' + esc(b.bonus[0].title)
      : (b.pop[0] ? '👥 +' + b.pop[0] + ' ' + popWord(b.pop[0]) + ' · ' : '') + '⭐ +' + b.rating[0] + ' рейтингу';
    return '<button type="button" class="bopt' + (st.ok ? '' : ' is-' + st.code) + '" data-type="' + b.id + '"' + (st.ok ? '' : ' disabled') + '>' +
      '<span class="bopt-icon" aria-hidden="true">' + b.icon + '</span>' +
      '<span class="bopt-body">' +
        '<span class="bopt-name">' + esc(b.name) + '</span>' +
        '<span class="bopt-perk">' + perk + '</span>' +
        '<span class="cost">' + costHTML(b.cost[0]) + '</span>' +
        (st.ok ? '<span class="bopt-ok">✓ Можна будувати</span>' : '<span class="bopt-why">' + esc(st.why) + '</span>') +
      '</span></button>';
  }
  function haveHTML() {
    return RES.map(function (r) { return '<span class="rc rc-' + r.key + '">' + r.icon + ' ' + fmt(d.res[r.key]) + '</span>'; }).join('');
  }
  function openBuild(idx) {
    if (idx < 0 || d.plots[idx]) {
      if (idx < 0) V.toast('Вільних ділянок немає — покращуйте наявні будівлі', 'info');
      return;
    }
    const info = cityInfo(d.plots);
    const order = { ok: 0, poor: 1, lock: 2, max: 3, built: 4 };
    const list = BUILDINGS.map(function (b, i) { return { b: b, i: i, st: buildState(b.id, info) }; })
      .sort(function (x, y) { return order[x.st.code] - order[y.st.code] || x.i - y.i; });
    const body = '<div class="build-have small muted">У вас: ' + haveHTML() + '</div>' +
      '<div class="build-grid">' + list.map(function (x) { return boptHTML(x.b, x.st); }).join('') + '</div>';
    const m = V.modal({ title: '🏗️ Що збудуємо?', body: body, wide: true, actions: [{ label: 'Скасувати' }] });
    $$('.bopt', m.el).forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.disabled) return;
        m.close();
        build(idx, btn.dataset.type);
      });
    });
  }
  function build(idx, type) {
    const b = BMAP[type];
    if (!b || d.plots[idx]) return;
    const info0 = cityInfo(d.plots);
    if (!buildState(type, info0).ok) return;
    const delta = pay(b.cost[0]);
    d.plots[idx] = { type: type, level: 1 };
    if (b.bonus) d.bonuses[type] = { status: 'ready' };
    save();
    renderAll();
    resFx(delta);
    animateTile(idx, 'just-built');
    const t = tileEl(idx);
    if (t) V.floatText(t, '+' + b.rating[0] + ' ⭐', 'var(--coin)');
    if (b.bonus) V.toast('🎁 Відкрито бонус: <b>' + esc(b.bonus[0].title) + '</b>', 'success', 3400);
    else V.toast(b.icon + ' ' + esc(b.name) + ' — збудовано!', 'info');
    checkLevelUp();
  }
  function upgrade(idx) {
    const p = d.plots[idx];
    if (!p || p.level >= 3) return;
    const b = BMAP[p.type];
    const cost = b.cost[p.level];
    if (missing(cost)) return;
    const delta = pay(cost);
    p.level++;
    let refreshed = false;
    if (b.bonus) {
      const st = d.bonuses[b.id] || (d.bonuses[b.id] = { status: 'ready' });
      if (st.status === 'cooldown') { st.status = 'ready'; refreshed = true; }
    }
    save();
    renderAll();
    resFx(delta);
    animateTile(idx, 'just-upgraded');
    const t = tileEl(idx);
    if (t) V.floatText(t, '⬆️ Рівень ' + p.level, 'var(--coin)');
    V.toast(b.icon + ' ' + esc(b.name) + ': рівень ' + p.level +
      (b.bonus ? '. Бонус: <b>' + esc(b.bonus[p.level - 1].title) + '</b>' + (refreshed ? ' — вже доступний!' : '') : ''), 'success', 3600);
    checkLevelUp();
  }
  function checkLevelUp() {
    const info = cityInfo(d.plots);
    if (info.level <= d.bestLevel) return;
    const from = d.bestLevel;
    d.bestLevel = info.level;
    const opened = BUILDINGS.filter(function (b) { return b.req.level > from && b.req.level <= info.level; });
    const fans = V.randInt(Math.random, 1, 3);
    d.myLikes += fans;
    save();
    updateSky();
    tb.bump('level');
    setTimeout(function () {
      V.confetti(120);
      V.toast('🎉 Місто досягло рівня ' + info.level + '!' +
        (opened.length ? ' Відкрито: ' + opened.map(function (b) { return b.icon + ' ' + esc(b.name); }).join(', ') : ''), 'success', 4200);
    }, 350);
    setTimeout(function () {
      V.toast('❤️ +' + fans + ' ' + plural(fans, 'вподобання', 'вподобання', 'вподобань') + ' від колег за нове місто', 'info', 3000);
    }, 2200);
  }

  /* ---------- Деталі будівлі ---------- */
  function bonusStatusHTML(type) {
    const st = d.bonuses[type];
    if (!st || st.status === 'ready') return '<span class="badge badge-success">🎁 Готовий до активації</span>';
    if (st.status === 'pending') return '<span class="badge badge-warn">⏳ Очікує підтвердження керівника</span>';
    return '<span class="badge badge-success">✅ Підтверджено</span> <span class="tiny muted">знову через ' + leftText(st.availableAt) + '</span>';
  }
  function openDetails(idx) {
    const p = d.plots[idx];
    if (!p) return;
    const b = BMAP[p.type];
    const lvl = p.level;
    const maxed = lvl >= 3;
    const next = maxed ? null : b.cost[lvl];
    const can = !maxed && !missing(next);
    const st = b.bonus ? d.bonuses[b.id] : null;
    let pips = '';
    for (let i = 1; i <= 3; i++) pips += '<span class="pip' + (i <= lvl ? ' on' : '') + '"></span>';

    let body = '<div class="detail">' +
      '<div class="detail-hero"><div class="detail-icon" aria-hidden="true">' + bIcon(b.id, lvl) + '</div><div class="detail-info">' +
        '<div class="pips">' + pips + '<span class="small muted">Рівень ' + lvl + ' з 3</span></div>' +
        '<p class="small muted">' + esc(b.desc) + '</p>' +
        '<div class="row row-wrap" style="gap:6px"><span class="badge badge-coin">⭐ ' + b.rating[lvl - 1] + ' рейтингу</span>' +
        (b.pop[lvl - 1] ? '<span class="badge badge-info">👥 ' + b.pop[lvl - 1] + ' ' + popWord(b.pop[lvl - 1]) + '</span>' : '') + '</div>' +
      '</div></div>';

    if (b.bonus) {
      const bn = b.bonus[lvl - 1];
      body += '<div class="perk-box"><div class="perk-h">🎁 Бонус зараз</div><b>' + esc(bn.title) + '</b>' +
        '<div class="small muted">' + esc(bn.desc) + ' · ' + cdText(bn.cd) + '</div>' +
        '<div class="perk-status">' + bonusStatusHTML(b.id) + '</div></div>';
    } else {
      body += '<div class="perk-box"><div class="perk-h">🌿 Без бонусу</div><div class="small muted">' +
        (b.id === 'house'
          ? 'Будинки додають жителів — вони потрібні для Кінотеатру, Бізнес-центру, Ратуші та Курорту.'
          : 'Фонтан підіймає рейтинг міста і наближає новий рівень.') + '</div></div>';
    }

    if (!maxed) {
      const nb = b.bonus ? b.bonus[lvl] : null;
      const dPop = b.pop[lvl] - b.pop[lvl - 1];
      body += '<div class="perk-box perk-next"><div class="perk-h">⬆️ На рівні ' + (lvl + 1) + '</div>' +
        (nb ? '<b>' + esc(nb.title) + '</b><div class="small muted">' + esc(nb.desc) + ' · ' + cdText(nb.cd) + '</div>' : '') +
        '<div class="small muted">⭐ +' + (b.rating[lvl] - b.rating[lvl - 1]) + ' рейтингу' + (dPop > 0 ? ' · 👥 +' + dPop + ' ' + popWord(dPop) : '') + '</div>' +
        '<div class="upg-cost"><span class="small">Вартість:</span><span class="cost">' + costHTML(next) + '</span></div>' +
        (can ? '' : '<div class="bopt-why">Бракує: ' + missing(next) + '</div>') +
        (nb && st && st.status === 'cooldown' ? '<div class="tiny faint">Покращення одразу оновить бонус — його можна буде активувати знову.</div>' : '') +
        '</div>';
    } else {
      body += '<div class="maxed">🏆 Максимальний рівень</div>';
    }
    body += '</div>';

    const actions = [{ label: 'Закрити' }];
    if (st && st.status === 'ready') actions.push({ label: '🎁 Активувати', kind: 'soft', onClick: function () { activate(b.id); } });
    if (!maxed) actions.push({ label: '⬆️ Покращити', kind: 'primary', disabled: !can, onClick: function () { upgrade(idx); } });
    V.modal({ title: b.icon + ' ' + b.name, body: body, actions: actions });
  }

  /* ---------- Бонуси ---------- */
  function activate(type) {
    const b = BMAP[type];
    const p = plotOf(type);
    const st = d.bonuses[type];
    if (!b || !b.bonus || !p || !st || st.status !== 'ready') return;
    const bn = b.bonus[p.level - 1];
    V.confirm('Активувати бонус?',
      '<div class="confirm-bonus"><div class="bonus-icon" aria-hidden="true">' + b.icon + '</div><div class="min0"><b>' + esc(bn.title) + '</b>' +
      '<p class="small muted">' + esc(bn.desc) + '</p></div></div>' +
      '<p class="small muted">Запит піде керівнику на підтвердження. Повторно бонус можна взяти через ' + bn.cd + ' ' + plural(bn.cd, 'день', 'дні', 'днів') + ' після підтвердження.</p>',
      'Активувати'
    ).then(function (ok) {
      const s2 = d.bonuses[type];
      if (!ok || !s2 || s2.status !== 'ready') return;
      const now = Date.now();
      s2.status = 'pending';
      s2.requestedAt = now;
      s2.pendingUntil = now + 8000 + Math.round(Math.random() * 7000);
      s2.level = p.level;
      s2.title = bn.title;
      d.history.unshift({ id: now, type: type, title: bn.title, at: now, status: 'pending' });
      d.history = d.history.slice(0, 10);
      save();
      renderMap();
      renderTabs();
      if (d.ui.tab === 'bonuses') renderTabBody();
      V.toast('📨 Запит надіслано керівнику', 'info');
    });
  }
  function approve(b, st, now) {
    const lvl = Math.min(3, Math.max(1, st.level || (plotOf(b.id) || { level: 1 }).level));
    const bn = b.bonus[lvl - 1];
    st.status = 'cooldown';
    st.approvedAt = now;
    st.availableAt = now + bn.cd * DAY;
    const h = d.history.find(function (x) { return x.type === b.id && x.status === 'pending'; });
    if (h) { h.status = 'approved'; h.approvedAt = now; }
    V.toast('✅ Керівник підтвердив: <b>' + esc(st.title || bn.title) + '</b>', 'success', 3800);
  }
  function cdPct(st) {
    const total = st.availableAt - st.approvedAt;
    return total > 0 ? Math.min(100, Math.max(0, (Date.now() - st.approvedAt) / total * 100)) : 100;
  }
  function bonusCardHTML(b) {
    const p = plotOf(b.id);
    const bn = b.bonus[p.level - 1];
    const st = d.bonuses[b.id] || { status: 'ready' };
    let foot;
    if (st.status === 'pending') {
      const total = Math.max(1, st.pendingUntil - st.requestedAt);
      const elapsed = Math.max(0, Math.min(total, Date.now() - st.requestedAt));
      foot = '<span class="badge badge-warn">⏳ Очікує підтвердження керівника</span>' +
        '<div class="progress progress-sm pend"><span style="animation-duration:' + total + 'ms;animation-delay:-' + elapsed + 'ms"></span></div>';
    } else if (st.status === 'cooldown') {
      foot = '<div class="row row-wrap" style="gap:6px"><span class="badge badge-success">✅ Підтверджено</span><span class="tiny muted">' + agoGame(st.approvedAt) + '</span></div>' +
        '<div class="cd-line small muted">Знову доступно через <b data-cd="' + b.id + '">' + leftText(st.availableAt) + '</b></div>' +
        '<div class="progress progress-success progress-sm"><span data-cdbar="' + b.id + '" style="width:' + cdPct(st).toFixed(1) + '%"></span></div>';
    } else {
      foot = '<button type="button" class="btn btn-primary btn-block" data-activate="' + b.id + '">Активувати</button>';
    }
    return '<div class="card bonus-card is-' + st.status + '">' +
      '<div class="bonus-top"><div class="bonus-icon" aria-hidden="true">' + b.icon + '</div><div class="min0">' +
        '<h4>' + esc(st.status === 'pending' && st.title ? st.title : bn.title) + '</h4>' +
        '<div class="tiny muted">' + esc(b.name) + ' · рівень ' + p.level + '</div></div></div>' +
      '<p class="small muted">' + esc(bn.desc) + '</p>' +
      '<div class="bonus-meta"><span class="badge">↻ ' + cdText(bn.cd) + '</span><span class="badge badge-info">👤 через керівника</span></div>' +
      '<div class="bonus-foot">' + foot + '</div>' +
    '</div>';
  }
  function lockedCardHTML(b, info) {
    const st = buildState(b.id, info);
    return '<div class="card bonus-card is-locked">' +
      '<div class="bonus-top"><div class="bonus-icon locked" aria-hidden="true">' + b.icon + '</div><div class="min0">' +
        '<h4>' + esc(b.bonus[0].title) + '</h4><div class="tiny muted">Збудуйте: ' + esc(b.name) + '</div></div></div>' +
      '<div class="cost">' + costHTML(b.cost[0]) + '</div>' +
      '<div class="bonus-foot">' +
        (st.ok
          ? '<div class="tiny ok-text">✓ Можна збудувати вже зараз</div><button type="button" class="btn btn-soft btn-sm" data-buildnow="' + b.id + '">🏗️ Обрати ділянку</button>'
          : '<div class="tiny muted">' + esc(st.why) + '</div>') +
      '</div>' +
    '</div>';
  }
  function historyHTML() {
    if (!d.history.length) return '<div class="card card-soft empty"><div class="empty-icon">🗂️</div>Запитів ще не було.</div>';
    return '<div class="card"><div class="list">' + d.history.map(function (h) {
      const b = BMAP[h.type];
      return '<div class="list-row"><div class="avatar" aria-hidden="true">' + (b ? b.icon : '🎁') + '</div>' +
        '<div class="min0 grow"><div class="ellipsis"><b>' + esc(h.title) + '</b></div><div class="tiny muted">' + agoGame(h.at) + '</div></div>' +
        (h.status === 'pending' ? '<span class="badge badge-warn">⏳ Очікує</span>' : '<span class="badge badge-success">✅ Підтверджено</span>') +
      '</div>';
    }).join('') + '</div></div>';
  }
  function bonusesHTML() {
    const info = cityInfo(d.plots);
    const built = BUILDINGS.filter(function (b) { return b.bonus && plotOf(b.id); });
    const locked = BUILDINGS.filter(function (b) { return b.bonus && !plotOf(b.id); });
    let html = '<div class="section-head"><h2>Мої бонуси</h2><span class="tiny faint">⏩ Демо-час прискорено: 1 день ≈ ' + DAY / 1000 + ' с</span></div>';
    html += built.length
      ? '<div class="grid-3">' + built.map(bonusCardHTML).join('') + '</div>'
      : '<div class="card card-soft empty"><div class="empty-icon">🎁</div>Збудуйте кав’ярню чи парк — і тут з’явиться перший бонус.</div>';
    if (locked.length) {
      html += '<h3 class="sub-h">🔒 Ще можна відкрити</h3><div class="grid-3">' +
        locked.map(function (b) { return lockedCardHTML(b, info); }).join('') + '</div>';
    }
    html += '<h3 class="sub-h">🗂️ Історія запитів</h3>' + historyHTML();
    return html;
  }
  function updateCountdowns() {
    $$('[data-cd]', tabBody).forEach(function (el) {
      const st = d.bonuses[el.dataset.cd];
      if (st && st.status === 'cooldown') el.textContent = leftText(st.availableAt);
    });
    $$('[data-cdbar]', tabBody).forEach(function (el) {
      const st = d.bonuses[el.dataset.cdbar];
      if (st && st.status === 'cooldown') el.style.width = cdPct(st).toFixed(1) + '%';
    });
  }

  /* ---------- Міста колег ---------- */
  function topIcons(plots, n) {
    const seen = {};
    return plots.filter(Boolean)
      .sort(function (a, b) { return BMAP[b.type].rating[b.level - 1] - BMAP[a.type].rating[a.level - 1]; })
      .filter(function (p) { if (seen[p.type]) return false; seen[p.type] = true; return true; })
      .slice(0, n)
      .map(function (p) { return BMAP[p.type].icon; })
      .join('');
  }
  function friendRowHTML(r, place) {
    const team = V.team(r.op.team);
    const head = r.isMe
      ? '<div class="list-row friend-row is-me">'
      : '<button type="button" class="list-row friend-row" data-friend="' + esc(r.op.id) + '">';
    return head +
      '<span class="rank">' + place + '</span>' +
      '<span class="avatar' + (r.isMe ? ' avatar-me' : '') + '" aria-hidden="true">' + r.op.avatar + '</span>' +
      '<span class="min0 grow"><span class="fr-name ellipsis">' + esc(r.op.name) + (r.isMe ? ' <span class="badge badge-primary">Ви</span>' : '') + '</span>' +
        '<span class="fr-sub tiny muted ellipsis">🏙️ ' + esc(r.name) + ' · ' + (team ? team.icon + ' ' + esc(team.name) : '') + '</span></span>' +
      '<span class="fr-icons" aria-hidden="true">' + topIcons(r.plots, 4) + '</span>' +
      '<span class="fr-stat"><b>Рів. ' + r.info.level + '</b><span class="tiny muted">⭐ ' + fmt(r.info.rating) + '</span></span>' +
      '<span class="fr-like">❤️ ' + r.likes + '</span>' +
      (r.isMe ? '</div>' : '<span class="chev" aria-hidden="true">›</span></button>');
  }
  function friendsHTML() {
    const me = V.me();
    const rows = botCities.map(function (c) {
      return { op: c.op, name: c.name, info: c.info, plots: c.plots, likes: likesOf(c), isMe: false };
    }).concat([{ op: me, name: d.cityName, info: cityInfo(d.plots), plots: d.plots, likes: d.myLikes, isMe: true }])
      .sort(function (a, b) { return b.info.rating - a.info.rating || (a.isMe ? -1 : b.isMe ? 1 : 0); });
    const place = rows.findIndex(function (r) { return r.isMe; }) + 1;
    return '<div class="section-head"><h2>Міста колег</h2><span class="small muted">Ваше місто — #' + place + ' з ' + rows.length + ' за рейтингом</span></div>' +
      '<div class="card"><div class="list">' + rows.map(function (r, i) { return friendRowHTML(r, i + 1); }).join('') + '</div></div>' +
      '<p class="tiny faint" style="margin-top:10px">Натисніть на місто колеги, щоб роздивитися його і поставити ❤️.</p>';
  }
  function paintLike(btn, c) {
    const liked = !!d.liked[c.op.id];
    btn.classList.toggle('is-liked', liked);
    btn.setAttribute('aria-pressed', liked ? 'true' : 'false');
    btn.innerHTML = '❤️ ' + (liked ? 'Вам подобається' : 'Подобається') + ' <span class="like-n">' + likesOf(c) + '</span>';
  }
  function openFriend(id) {
    const c = botCities.find(function (x) { return x.op.id === id; });
    if (!c) return;
    const team = V.team(c.op.team);
    const bonuses = BUILDINGS.filter(function (b) { return b.bonus && countType(c.plots, b.id); }).map(function (b) {
      const p = c.plots.find(function (x) { return x && x.type === b.id; });
      return '<span class="badge badge-primary">' + b.icon + ' ' + esc(b.bonus[p.level - 1].title) + '</span>';
    }).join('');
    const body = '<div class="friend-view">' +
      '<div class="fv-head"><div class="avatar avatar-lg" aria-hidden="true">' + c.op.avatar + '</div><div class="min0">' +
        '<h3>🏙️ ' + esc(c.name) + '</h3><div class="small muted">Мер: ' + esc(c.op.name) + (team ? ' · ' + team.icon + ' ' + esc(team.name) : '') + '</div></div></div>' +
      '<div class="fv-stats">' +
        '<span class="badge badge-success">🏙️ Рівень ' + c.info.level + '</span>' +
        '<span class="badge badge-info">👥 ' + c.info.pop + ' ' + popWord(c.info.pop) + '</span>' +
        '<span class="badge badge-coin">⭐ ' + fmt(c.info.rating) + ' рейтингу</span>' +
        '<span class="badge">🏗️ ' + c.info.count + ' ' + plural(c.info.count, 'будівля', 'будівлі', 'будівель') + '</span>' +
      '</div>' +
      '<div class="island island-mini">' + mapHTML(c.plots, { readonly: true }) + '</div>' +
      (bonuses ? '<div><div class="perk-h" style="margin-bottom:6px">Відкриті бонуси</div><div class="fv-bonuses">' + bonuses + '</div></div>' : '') +
      '<div class="fv-like"><button type="button" class="btn like-btn" data-like="' + esc(c.op.id) + '"></button>' +
        '<span class="tiny muted">Підтримайте колегу — вподобання бачить уся команда.</span></div>' +
    '</div>';
    const m = V.modal({ title: c.op.avatar + ' Місто колеги', body: body, wide: true, actions: [{ label: 'Закрити' }] });
    const btn = $('[data-like]', m.el);
    if (!btn) return;
    paintLike(btn, c);
    btn.addEventListener('click', function () {
      if (d.liked[c.op.id]) delete d.liked[c.op.id];
      else d.liked[c.op.id] = true;
      save();
      paintLike(btn, c);
      V.bump(btn);
      if (d.liked[c.op.id]) V.floatText(btn, '❤️', 'var(--heart)');
      if (d.ui.tab === 'friends') renderTabBody();
    });
  }

  /* ---------- Довідник будівель ---------- */
  function catCardHTML(b) {
    const n = countType(d.plots, b.id);
    const p = b.unique ? plotOf(b.id) : null;
    const status = b.unique
      ? (p ? '<span class="badge badge-success">✅ Рівень ' + p.level + '</span>' : '<span class="badge">Не збудовано</span>')
      : '<span class="badge">' + n + ' / ' + b.max + '</span>';
    const req = reqText(b);
    const curLvl = p ? p.level : 0;
    let rows = '';
    for (let L = 1; L <= 3; L++) {
      const title = b.bonus
        ? esc(b.bonus[L - 1].title)
        : (b.pop[L - 1] ? '👥 ' + b.pop[L - 1] + ' ' + popWord(b.pop[L - 1]) : '⭐ ' + b.rating[L - 1] + ' рейтингу');
      const meta = (b.bonus ? cdText(b.bonus[L - 1].cd) + ' · ' : '') + '⭐ ' + b.rating[L - 1] + (b.bonus && b.pop[L - 1] ? ' · 👥 ' + b.pop[L - 1] : '');
      rows += '<div class="lv-row"><span class="lv-n' + (L <= curLvl ? ' on' : '') + '">' + L + '</span><div class="lv-body">' +
        '<div class="small"><b>' + title + '</b></div><div class="tiny muted">' + (L === 1 ? 'Будівництво' : 'Покращення') + ' · ' + meta + '</div>' +
        '<div class="cost">' + costHTML(b.cost[L - 1], true) + '</div></div></div>';
    }
    return '<div class="card cat-card">' +
      '<div class="cat-head"><span class="bopt-icon" aria-hidden="true">' + b.icon + '</span><div class="min0 grow">' +
        '<h4>' + esc(b.name) + '</h4><div class="tiny muted">' + (req ? '🔒 ' + esc(req) : 'Доступно одразу') + '</div></div>' + status + '</div>' +
      '<p class="small muted">' + esc(b.desc) + '</p>' + rows +
    '</div>';
  }
  function catalogHTML() {
    return '<div class="section-head"><h2>Будівлі та бонуси</h2><span class="small muted">Кожна велика будівля відкриває реальний бонус</span></div>' +
      '<div class="grid-3">' + BUILDINGS.map(catCardHTML).join('') + '</div>';
  }

  /* ---------- Вкладки ---------- */
  function readyCount() {
    return BUILDINGS.filter(function (b) {
      return b.bonus && plotOf(b.id) && (!d.bonuses[b.id] || d.bonuses[b.id].status === 'ready');
    }).length;
  }
  function renderTabs() {
    const ready = readyCount();
    const tabs = [
      ['bonuses', '🎁 Мої бонуси' + (ready ? ' <span class="badge badge-success">' + ready + '</span>' : '')],
      ['friends', '🏙️ Міста колег'],
      ['catalog', '📖 Будівлі'],
    ];
    if (!tabs.some(function (t) { return t[0] === d.ui.tab; })) d.ui.tab = 'bonuses';
    tabsEl.innerHTML = tabs.map(function (t) {
      return '<button type="button" class="tab" role="tab" data-tab="' + t[0] + '" aria-selected="' + (d.ui.tab === t[0]) + '">' + t[1] + '</button>';
    }).join('');
  }
  function renderTabBody() {
    tabBody.innerHTML = d.ui.tab === 'friends' ? friendsHTML() : d.ui.tab === 'catalog' ? catalogHTML() : bonusesHTML();
  }

  function renderAll() {
    renderTop();
    updateSky();
    renderStats();
    renderMap();
    renderSide();
    renderTabs();
    renderTabBody();
  }

  /* ---------- Видачі ---------- */
  function onIssue(results, anchor) {
    // Спільна панель показує монети 🪙 — у цьому концепті їх замінюють ресурси
    $$('.float-text').forEach(function (el) { if (el.textContent.indexOf('🪙') !== -1) el.remove(); });

    const gain = { bricks: 0, energy: 0, crystals: 0 };
    let errors = 0, stars = 0, good = 0, streakBonus = 0;
    results.forEach(function (r) {
      if (r.kind === 'error') { errors++; d.streak = 0; return; }
      const g = r.kind === 'star' ? GAIN.star : GAIN.ok;
      if (r.kind === 'star') stars++;
      good++;
      RES.forEach(function (x) { gain[x.key] += g[x.key]; });
      d.streak++;
      if (d.streak >= STREAK_GOAL) { d.streak = 0; gain.crystals++; streakBonus++; }
    });
    lastWasError = results.length > 0 && results[results.length - 1].kind === 'error';
    RES.forEach(function (x) { d.res[x.key] += gain[x.key]; });
    d.totals.issues += results.length;
    d.totals.good += good;
    d.totals.stars += stars;
    d.totals.errors += errors;

    const n = results.length;
    const any = gain.bricks || gain.energy || gain.crystals;
    const text = n === 1
      ? results[0].label
      : n + ' ' + plural(n, 'видача', 'видачі', 'видач') + (errors ? ' · ⚠️ ' + errors + ' з помилкою' : ' без помилок');
    d.feed.unshift({ icon: n === 1 ? results[0].icon : '📦', text: text, gain: gain, at: Date.now() });
    d.feed = d.feed.slice(0, 4);
    save();

    const last = $('.issue-last', panel.el);
    if (last) {
      last.innerHTML = n === 1
        ? results[0].icon + ' ' + esc(results[0].label) + ' · ' + (any ? gainHTML(gain) : '<span class="danger-text">ресурси не нараховано</span>')
        : '📦 ' + esc(text) + ' · ' + gainHTML(gain);
    }

    renderTop();
    renderSide();
    renderTabs();
    if (d.ui.tab !== 'friends') renderTabBody();

    if (anchor) V.floatText(anchor, any ? gainText(gain) : '⚠️ 0 ресурсів', any ? 'var(--brick)' : 'var(--danger)');
    resFx(gain);
    if (errors && n === 1) {
      const ip = $('.issue-panel', panel.el);
      if (ip) { ip.classList.remove('shake'); void ip.offsetWidth; ip.classList.add('shake'); }
      V.toast('⚠️ Помилка в документах — ресурси не нараховано, серія з нуля', 'danger', 3000);
    }
    if (streakBonus) V.toast('🔥 ' + STREAK_GOAL + ' видач без помилок поспіль — +' + streakBonus + ' 💎', 'coin', 3200);
  }

  /* ---------- Таймер: підтвердження, кулдауни, час доби ---------- */
  let tickN = 0;
  function tick() {
    const now = Date.now();
    let changed = false;
    BUILDINGS.forEach(function (b) {
      const st = d.bonuses[b.id];
      if (!b.bonus || !st) return;
      if (st.status === 'pending' && now >= (st.pendingUntil || 0)) {
        approve(b, st, now);
        changed = true;
      } else if (st.status === 'cooldown' && now >= (st.availableAt || 0)) {
        st.status = 'ready';
        changed = true;
        if (plotOf(b.id)) V.toast(b.icon + ' Бонус знову доступний: <b>' + esc(curBonus(b).title) + '</b>', 'info', 3000);
      }
    });
    if (changed) {
      save();
      renderMap();
      renderTabs();
      if (d.ui.tab === 'bonuses') renderTabBody();
    } else {
      updateCountdowns();
    }
    tickN++;
    if (tickN % 20 === 0 && timeOfDay() !== cityEl.dataset.time) updateSky();
  }

  /* ---------- Події ---------- */
  island.addEventListener('click', function (e) {
    const t = e.target.closest('[data-plot]');
    if (!t) return;
    const idx = Number(t.dataset.plot);
    if (d.plots[idx]) openDetails(idx);
    else openBuild(idx);
  });
  skyEl.addEventListener('click', function (e) {
    const a = e.target.closest('[data-act]');
    if (!a) return;
    if (a.dataset.act === 'rename') openRename();
    else if (a.dataset.act === 'time') cycleTime();
  });
  tabsEl.addEventListener('click', function (e) {
    const t = e.target.closest('[data-tab]');
    if (!t || t.dataset.tab === d.ui.tab) return;
    d.ui.tab = t.dataset.tab;
    save();
    renderTabs();
    renderTabBody();
  });
  tabBody.addEventListener('click', function (e) {
    const act = e.target.closest('[data-activate]');
    if (act) { activate(act.dataset.activate); return; }
    const fr = e.target.closest('[data-friend]');
    if (fr) { openFriend(fr.dataset.friend); return; }
    const bn = e.target.closest('[data-buildnow]');
    if (bn) { openBuild(firstEmpty()); }
  });
  goalEl.addEventListener('click', function (e) {
    const g = e.target.closest('[data-goal]');
    if (!g) return;
    if (g.dataset.goal === 'up') openDetails(Number(g.dataset.plot));
    else openBuild(firstEmpty());
  });

  /* ---------- Старт ---------- */
  const panel = V.issuePanel('#issue', { onIssue: onIssue });
  renderSky();
  initSide();
  renderAll();
  setInterval(tick, 1000);
})();
