/* ==========================================================
   Прототип 4 — «Аукціон дефіцитних бонусів»
   Дефіцитні бонуси розігруються за монети: резерв ставки,
   повернення при перебитті, антиснайпінг, боти-суперники.
   ========================================================== */
(function () {
  'use strict';

  const V = window.VPDK;
  const esc = V.esc;
  const fmt = V.fmt;
  const plural = V.plural;

  /* ---------- Константи ---------- */
  const VERSION = 1;
  const SEC = 1000;
  const MIN = 60 * SEC;
  const SNIPE_WINDOW = 30 * SEC;   // ставка в останні 30 с…
  const SNIPE_EXT = 30 * SEC;      // …подовжує лот на 30 с
  const DELIVER_DELAY = 10 * SEC;  // «Очікує видачі» → «Видано»
  const ENDED_SHOW = 5 * SEC;      // скільки показуємо завершений лот до заміни
  const NEW_BADGE = 25 * SEC;
  const EXT_BADGE = 4 * SEC;
  const URGENT = MIN;
  const CRITICAL = 10 * SEC;
  const LOTS_COUNT = 6;
  const START_AVAILABLE = 1200;
  const BUY_NOW = ['coffee_week', 'snack_box', 'long_lunch', 'team_pizza'];
  const TABS = ['lots', 'my', 'won', 'results'];

  /* ---------- Каталог дефіцитних лотів ----------
     start — стартова ціна, value — «ринкова» цінність (від неї боти рахують бюджет) */
  const TEMPLATES = [
    { key: 'friday', icon: '🏖️', title: 'Вихідний у п’ятницю', desc: 'Довгі вихідні: п’ятниця наступного тижня — ваша, без відпрацювання.', start: 300, value: 700 },
    { key: 'parking', icon: '🅿️', title: 'Найкраще паркомісце на місяць', desc: 'Місце №1 біля входу — під навісом і без пошуків о 8:55.', start: 200, value: 540 },
    { key: 'vacation', icon: '✈️', title: 'Перший вибір дат відпустки', desc: 'Обираєте дати літньої відпустки раніше за всю команду.', start: 400, value: 950 },
    { key: 'window', icon: '🪑', title: 'Робоче місце біля вікна на місяць', desc: 'Денне світло, краєвид і жодного протягу від кондиціонера.', start: 150, value: 360 },
    { key: 'director', icon: '🤝', title: 'Обід з директором', desc: 'Година неформальної розмови: ідеї, кар’єра, будь-які питання.', start: 250, value: 680 },
    { key: 'headphones', icon: '🎧', title: 'Нові навушники', desc: 'Бездротова гарнітура з шумозаглушенням — тиша між дзвінками.', start: 350, value: 820 },
    { key: 'schedule', icon: '📅', title: 'Ідеальний графік на 2 тижні', desc: 'Самі складаєте собі зміни на два тижні вперед.', start: 220, value: 580 },
    { key: 'concert', icon: '🎟️', title: '2 квитки на концерт', desc: 'Найкращі місця на концерт у вашому місті цього місяця.', start: 300, value: 760 },
    { key: 'massage', icon: '💆', title: 'Масаж у робочий час', desc: '30 хвилин масажу шиї та спини просто посеред зміни.', start: 160, value: 420 },
    { key: 'remote', icon: '🏠', title: 'Тиждень роботи з дому', desc: 'П’ять днів віддаленої роботи без додаткових погоджень.', start: 350, value: 880 },
    { key: 'chair', icon: '🛋️', title: 'Ергономічне крісло', desc: 'Крісло з підтримкою спини — назавжди ваше.', start: 400, value: 960 },
  ];

  /* Стартовий стан демо: на «вікні» ви лідер, на «паркомісці» вас перебили.
     ends — хвилин до завершення, botIn — секунд до першого ходу ботів,
     bots — [id, максимальний бюджет] */
  const PLAN = [
    { key: 'friday', ends: 2.2, botIn: 6,
      bids: [['op8', 300], ['op5', 340], ['op11', 380], ['op5', 420], ['op11', 460], ['op5', 520]],
      bots: [['op5', 760], ['op11', 640], ['op8', 430]] },
    { key: 'window', ends: 4.1, botIn: 12,
      bids: [['op7', 150], ['op3', 200], ['me', 260], ['op7', 280], ['me', 340]],
      bots: [['op3', 380], ['op7', 300]] },
    { key: 'parking', ends: 6, botIn: 20,
      bids: [['op9', 200], ['op2', 260], ['me', 420], ['op2', 460]],
      bots: [['op2', 640], ['op9', 520], ['op12', 400]] },
    { key: 'director', ends: 8, botIn: 26,
      bids: [['op9', 250], ['op4', 300], ['op9', 360]],
      bots: [['op9', 720], ['op4', 480]] },
    { key: 'vacation', ends: 10, botIn: 34,
      bids: [['op6', 400], ['op5', 480], ['op10', 520], ['op5', 600]],
      bots: [['op5', 1150], ['op6', 900], ['op10', 640]] },
    { key: 'headphones', ends: 11.8, botIn: 42,
      bids: [['op12', 350], ['op6', 400]],
      bots: [['op6', 860], ['op12', 520], ['op8', 700]] },
  ];

  /* ---------- Утиліти ---------- */
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
  function round5(n) { return Math.round(n / 5) * 5; }
  function round10(n) { return Math.round(n / 10) * 10; }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function coin(n) { return '🪙 ' + fmt(n); }
  function tplByKey(key) { return TEMPLATES.find(function (t) { return t.key === key; }); }
  function who(id) { return V.op(id) || { id: id, name: 'Оператор', short: 'Оператор', avatar: '🙂' }; }
  function bidsWord(n) { return n + ' ' + plural(n, 'ставка', 'ставки', 'ставок'); }
  function stepFor(price) { return Math.max(20, Math.ceil((price * 0.05) / 5) * 5); }
  function minNext(lot) { return lot.bidCount > 0 ? lot.price + stepFor(lot.price) : lot.price; }
  function isVisible(el) { return !!(el && el.isConnected && el.offsetParent !== null); }
  function restartClass(el, cls, ms) {
    if (!el) return;
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
    const key = '_auk_' + cls;
    clearTimeout(el[key]);
    el[key] = setTimeout(function () { el.classList.remove(cls); }, ms || 950);
  }
  function weightedPick(list) {
    const total = list.reduce(function (a, b) { return a + (b.aggr || 1); }, 0);
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i++) { r -= list[i].aggr || 1; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }
  function isoWeek(date) {
    const t = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
    return Math.ceil(((t - y0) / 86400000 + 1) / 7);
  }

  /* ---------- Створення лотів ---------- */
  function makeBots(t, n) {
    return shuffle(V.bots()).slice(0, n).map(function (o) {
      return {
        id: o.id,
        max: Math.max(t.start + 40, round10(t.value * rand(0.72, 1.3) * (0.9 + 0.1 * o.skill))),
        aggr: rand(0.6, 1.4),
      };
    });
  }
  function newLot(d, t, endsAt, now) {
    return {
      id: 'L' + (d.seq++),
      key: t.key, icon: t.icon, title: t.title, desc: t.desc, start: t.start,
      price: t.start, leader: null, bidCount: 0, myBid: 0, bids: [],
      bots: makeBots(t, randInt(2, 4)),
      endsAt: endsAt, createdAt: now, nextBotAt: now + rand(6, 15) * SEC,
      status: 'active', endedAt: 0, extAt: 0, extCount: 0,
    };
  }
  function seedBids(lot, n, now) {
    for (let i = 0; i < n; i++) {
      const min = minNext(lot);
      const cands = lot.bots.filter(function (b) { return b.id !== lot.leader && b.max >= min; });
      if (!cands.length) break;
      const b = V.pick(cands);
      lot.bids.push({ who: b.id, amount: min, ts: now - (n - i) * 3 * MIN - randInt(0, 60) * SEC });
      lot.price = min; lot.leader = b.id; lot.bidCount++;
    }
  }
  function freshSet(d, now) {
    const offs = [2.2, 4, 6, 8, 10, 11.8];
    return shuffle(TEMPLATES).slice(0, LOTS_COUNT).map(function (t, i) {
      const lot = newLot(d, t, now + offs[i] * MIN + randInt(-10, 10) * SEC, now);
      lot.createdAt = now - NEW_BADGE;
      lot.nextBotAt = now + rand(5, 30) * SEC;
      seedBids(lot, randInt(1, 3), now);
      return lot;
    });
  }

  function makeInitial() {
    const now = Date.now();
    const d = {
      v: VERSION, seq: 1, coins: 0, lots: [], won: [], results: [], buys: {},
      issued: 0, earned: 0, tab: 'lots',
    };
    PLAN.forEach(function (p) {
      const t = tplByKey(p.key);
      const lot = newLot(d, t, now + p.ends * MIN + randInt(-6, 6) * SEC, now);
      lot.createdAt = now - NEW_BADGE;
      lot.nextBotAt = now + p.botIn * SEC;
      lot.bots = p.bots.map(function (b) { return { id: b[0], max: b[1], aggr: rand(0.7, 1.3) }; });
      lot.bids = p.bids.map(function (b, i) {
        return { who: b[0], amount: b[1], ts: now - (p.bids.length - i) * 4 * MIN - randInt(0, 90) * SEC };
      });
      const last = p.bids[p.bids.length - 1];
      lot.price = last[1];
      lot.leader = last[0];
      lot.bidCount = p.bids.length;
      const mine = p.bids.filter(function (b) { return b[0] === 'me'; });
      lot.myBid = mine.length ? mine[mine.length - 1][1] : 0;
      d.lots.push(lot);
    });
    const reserve = d.lots.reduce(function (a, l) { return a + (l.leader === 'me' ? l.price : 0); }, 0);
    d.coins = START_AVAILABLE + reserve;

    const tConcert = tplByKey('concert');
    const tMassage = tplByKey('massage');
    const massageEnd = now - 3 * 3600 * SEC;
    d.results = [
      { id: 'R1', key: 'concert', icon: tConcert.icon, title: tConcert.title, winner: 'op5', price: 980, bids: 14, myBid: 760, endedAt: now - 26 * MIN },
      { id: 'R2', key: 'massage', icon: tMassage.icon, title: tMassage.title, winner: 'me', price: 410, bids: 8, myBid: 410, endedAt: massageEnd },
    ];
    d.won = [
      { id: 'R2', icon: tMassage.icon, title: tMassage.title, price: 410, endedAt: massageEnd, status: 'done', deliverAt: massageEnd + DELIVER_DELAY },
    ];
    return d;
  }

  /* ---------- Стан ---------- */
  function validState(d) {
    return !!(d && d.v === VERSION && Array.isArray(d.lots) && d.lots.length &&
      d.lots.every(function (l) { return l && l.id && Array.isArray(l.bids) && Array.isArray(l.bots) && typeof l.endsAt === 'number'; }));
  }
  const S = V.state('auktsion', makeInitial);
  if (!validState(S.data)) S.data = makeInitial();
  const D = S.data;
  ['won', 'results'].forEach(function (k) { if (!Array.isArray(D[k])) D[k] = []; });
  if (!D.buys || typeof D.buys !== 'object') D.buys = {};
  if (typeof D.seq !== 'number') D.seq = 100;
  if (typeof D.coins !== 'number') D.coins = START_AVAILABLE;
  if (TABS.indexOf(D.tab) < 0) D.tab = 'lots';

  let resetting = false;
  function save() { if (!resetting) S.save(); }

  function findLot(id) { return D.lots.find(function (l) { return l.id === id; }); }
  function reserved() {
    return D.lots.reduce(function (a, l) { return a + (l.status === 'active' && l.leader === 'me' ? l.price : 0); }, 0);
  }
  function available() { return Math.max(0, D.coins - reserved()); }
  function myActive() { return D.lots.filter(function (l) { return l.status === 'active' && l.myBid > 0; }); }

  /* ---------- Логіка торгів (лише стан) ---------- */
  function applyBid(lot, whoId, amount, now) {
    lot.price = amount;
    lot.leader = whoId;
    lot.bidCount++;
    lot.bids.push({ who: whoId, amount: amount, ts: now });
    if (lot.bids.length > 50) lot.bids.splice(0, lot.bids.length - 50);
    if (lot.endsAt - now < SNIPE_WINDOW) {
      lot.endsAt += SNIPE_EXT;
      lot.extAt = now;
      lot.extCount = (lot.extCount || 0) + 1;
      return true;
    }
    return false;
  }

  function endLot(lot, now) {
    lot.status = 'ended';
    lot.endedAt = now;
    const winner = lot.bidCount > 0 ? lot.leader : null;
    const res = {
      id: lot.id, key: lot.key, icon: lot.icon, title: lot.title, winner: winner,
      price: winner ? lot.price : 0, bids: lot.bidCount, myBid: lot.myBid || 0,
      endedAt: Math.min(now, lot.endsAt),
    };
    D.results.unshift(res);
    if (D.results.length > 40) D.results.length = 40;
    if (winner === 'me') {
      // Резерв перетворюється на реальне списання
      D.coins = Math.max(0, D.coins - lot.price);
      D.won.unshift({
        id: lot.id, icon: lot.icon, title: lot.title, price: lot.price,
        endedAt: res.endedAt, status: 'pending', deliverAt: now + DELIVER_DELAY,
      });
      if (D.won.length > 30) D.won.length = 30;
    }
    return res;
  }

  function nextLot(now, idx) {
    const busy = D.lots.filter(function (l, i) { return i !== idx && l.status === 'active'; }).map(function (l) { return l.key; });
    const cur = D.lots[idx] ? D.lots[idx].key : null;
    const recent = D.results.slice(0, 3).map(function (r) { return r.key; });
    let pool = TEMPLATES.filter(function (t) { return busy.indexOf(t.key) < 0 && t.key !== cur && recent.indexOf(t.key) < 0; });
    if (!pool.length) pool = TEMPLATES.filter(function (t) { return busy.indexOf(t.key) < 0 && t.key !== cur; });
    if (!pool.length) pool = TEMPLATES;
    return newLot(D, V.pick(pool), now + rand(2.5, 6) * MIN, now);
  }

  function botDelay(rem, meLead) {
    let a, b;
    if (rem > 3 * MIN) { a = 12; b = 32; }
    else if (rem > MIN) { a = 6; b = 16; }
    else if (rem > SNIPE_WINDOW) { a = 4; b = 10; }
    else { a = 2.5; b = 8; }
    const k = meLead ? 0.8 : 1;
    return rand(a * k, b * k) * SEC;
  }

  /* Відновлення після перезавантаження / повернення на сторінку */
  function catchUp(now) {
    const awayWins = [];
    const anyAlive = D.lots.some(function (l) { return l.status === 'active' && l.endsAt > now; });
    D.lots.forEach(function (l) {
      if (l.status === 'active' && l.endsAt <= now) {
        const r = endLot(l, now);
        if (r.winner === 'me') awayWins.push(l.title);
      }
    });
    if (!anyAlive) {
      D.lots = freshSet(D, now);
    } else {
      for (let i = 0; i < D.lots.length; i++) {
        if (D.lots[i].status !== 'active') D.lots[i] = nextLot(now, i);
      }
    }
    while (D.lots.length < LOTS_COUNT) D.lots.push(nextLot(now, D.lots.length));
    D.lots.forEach(function (l) { if (l.nextBotAt < now + 2 * SEC) l.nextBotAt = now + rand(3, 15) * SEC; });
    D.won.forEach(function (w) { if (w.status === 'pending' && w.deliverAt <= now) w.status = 'done'; });
    return awayWins;
  }

  const awayWins = catchUp(Date.now());
  save();

  /* ---------- Топбар ---------- */
  function stats() {
    const n = myActive().length;
    return [
      { id: 'coins', icon: '🪙', value: fmt(available()), label: 'доступно', kind: 'coin' },
      { id: 'reserve', icon: '🔒', value: fmt(reserved()), label: 'у резерві' },
      { id: 'bids', icon: '🔨', value: String(n), label: plural(n, 'ставка', 'ставки', 'ставок'), kind: 'primary' },
    ];
  }
  const tb = V.topbar({
    title: 'Аукціон бонусів',
    subtitle: 'Дефіцитні бонуси — тільки за ставками',
    icon: '🔨',
    stats: stats(),
    onReset: function () { resetting = true; S.reset(); },
  });
  const prevStat = {};
  stats().forEach(function (s) { prevStat[s.id] = s.value; });
  function refreshTop() {
    const list = stats();
    const changed = list.filter(function (s) { return prevStat[s.id] !== s.value; });
    if (!changed.length) return;
    tb.update(list);
    changed.forEach(function (s) { prevStat[s.id] = s.value; tb.bump(s.id); });
  }
  function pillEl(id) { return tb.el.querySelector('[data-stat="' + id + '"]'); }

  /* ---------- DOM-посилання ---------- */
  const grid = V.$('#lotsGrid');
  const cards = {};
  function q(el, f) { return el.querySelector('[data-f="' + f + '"]'); }

  /* ---------- Картки лотів ---------- */
  function cardHtml(lot) {
    return '<article class="card lot" data-lot="' + esc(lot.id) + '" tabindex="0" aria-label="' + esc(lot.title) + ' — відкрити деталі лоту">' +
      '<div class="lot-head">' +
        '<div class="lot-icon" aria-hidden="true">' + lot.icon + '</div>' +
        '<div class="lot-hd">' +
          '<span class="badge badge-primary lot-new">✨ Новий лот</span>' +
          '<h3 class="lot-title">' + esc(lot.title) + '</h3>' +
          '<p class="lot-desc">' + esc(lot.desc) + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="lot-stats">' +
        '<div class="lot-bid">' +
          '<div class="auk-label" data-f="priceLabel"></div>' +
          '<div class="lot-price num" data-f="price"></div>' +
        '</div>' +
        '<div class="lot-clock" data-f="clock">' +
          '<div class="auk-label"><span class="badge badge-warn lot-ext">+30 с</span><span class="lbl-normal">До кінця</span><span class="lbl-urgent">🔥 Остання хвилина</span></div>' +
          '<div class="lot-time num" data-timer="' + esc(lot.id) + '">' + V.countdown(lot.endsAt - Date.now()) + '</div>' +
        '</div>' +
      '</div>' +
      '<div class="lot-leader" data-f="leader"></div>' +
      '<div class="lot-foot">' +
        '<span class="lot-meta" data-f="meta"></span>' +
        '<button type="button" class="btn btn-sm btn-primary" data-act="bid" data-f="btn">Зробити ставку</button>' +
      '</div>' +
      '<div class="lot-ended" data-f="ended" hidden></div>' +
    '</article>';
  }

  function leaderHtml(lot) {
    if (!lot.bidCount) return '<span class="lot-noone">🕊️ Ставок ще немає — будьте першим</span>';
    if (lot.leader === 'me') {
      return '<span class="avatar avatar-sm avatar-me">' + V.me().avatar + '</span>' +
        '<b class="lot-me">Ви лідируєте!</b>' +
        '<span class="badge badge-success">🔒 у резерві</span>';
    }
    const o = who(lot.leader);
    return '<span class="avatar avatar-sm">' + o.avatar + '</span>' +
      '<span class="ellipsis"><b>' + esc(o.short) + '</b> <span class="muted">лідирує</span></span>' +
      (lot.myBid ? '<span class="badge badge-danger">Вас перебили</span>' : '');
  }

  function endedHtml(lot) {
    const w = lot.bidCount ? lot.leader : null;
    if (w === 'me') {
      return '<div class="lot-ended-icon">🎉</div><b>Лот ваш!</b>' +
        '<span class="small muted">за ' + coin(lot.price) + ' · очікує видачі</span>';
    }
    if (!w) return '<div class="lot-ended-icon">🕊️</div><b>Завершено без ставок</b><span class="tiny muted">Новий лот — за мить…</span>';
    const o = who(w);
    return '<div class="lot-ended-icon">🏁</div><b>Лот завершено</b>' +
      '<span class="lot-ended-who"><span class="avatar avatar-sm">' + o.avatar + '</span>' + esc(o.short) + ' · ' + coin(lot.price) + '</span>' +
      '<span class="tiny muted">Новий лот — за мить…</span>';
  }

  function fillCard(el, lot) {
    if (!el) return;
    const active = lot.status === 'active';
    const leading = active && lot.leader === 'me';
    const outbid = active && lot.myBid > 0 && lot.leader !== 'me';
    el.classList.toggle('is-leading', leading);
    el.classList.toggle('is-outbid', outbid);
    el.classList.toggle('is-ended', !active);
    q(el, 'priceLabel').textContent = lot.bidCount ? 'Поточна ставка' : 'Стартова ціна';
    q(el, 'price').textContent = coin(lot.price);
    q(el, 'leader').innerHTML = leaderHtml(lot);
    let meta = bidsWord(lot.bidCount);
    if (lot.bidCount) meta += ' · крок +' + stepFor(lot.price);
    if (lot.extCount) meta += ' · ⏱️ ×' + lot.extCount;
    q(el, 'meta').textContent = meta;
    const btn = q(el, 'btn');
    btn.hidden = !active || leading;
    btn.textContent = outbid ? 'Перебити' : 'Зробити ставку';
    const endEl = q(el, 'ended');
    if (active) { endEl.hidden = true; endEl.innerHTML = ''; }
    else { endEl.hidden = false; endEl.innerHTML = endedHtml(lot); }
    updateCardTime(el, lot, Date.now());
  }

  function updateCardTime(el, lot, now) {
    const active = lot.status === 'active';
    const rem = lot.endsAt - now;
    el.classList.toggle('is-urgent', active && rem < URGENT);
    el.classList.toggle('is-critical', active && rem < CRITICAL);
    el.classList.toggle('is-ext', active && now - (lot.extAt || 0) < EXT_BADGE);
    el.classList.toggle('is-new', active && now - (lot.createdAt || 0) < NEW_BADGE);
  }

  function createCard(lot) {
    const el = V.h(cardHtml(lot));
    cards[lot.id] = el;
    fillCard(el, lot);
    return el;
  }

  function buildGrid() {
    grid.innerHTML = '';
    Object.keys(cards).forEach(function (k) { delete cards[k]; });
    D.lots.forEach(function (lot) { grid.appendChild(createCard(lot)); });
  }

  function animateCard(lot, kind) {
    const el = cards[lot.id];
    if (!el) return;
    restartClass(q(el, 'price'), 'flash', 950);
    restartClass(el, kind, 950);
  }

  /* ---------- Дії: ставки ---------- */
  function placeMyBid(lotId, amount) {
    const lot = findLot(lotId);
    const now = Date.now();
    if (!lot || lot.status !== 'active' || now >= lot.endsAt) { V.toast('Цей лот уже завершено'); return false; }
    if (lot.leader === 'me') { V.toast('✓ Ви вже лідируєте на цьому лоті'); return false; }
    const min = minNext(lot);
    if (!(amount >= min)) { V.toast('Мінімальна ставка — ' + coin(min)); return false; }
    if (amount > available()) { V.toast('Недостатньо доступних монет'); return false; }

    const extended = applyBid(lot, 'me', amount, now);
    lot.myBid = amount;
    lot.nextBotAt = now + rand(3, 8) * SEC; // суперники реагують
    save();

    const el = cards[lot.id];
    fillCard(el, lot);
    animateCard(lot, 'hit-me');
    afterChange(lot.id);

    setTimeout(function () {
      const anchor = isVisible(el) ? q(el, 'price') : pillEl('reserve');
      if (anchor) V.floatText(anchor, '🔒 ' + fmt(amount), 'var(--primary)');
      if (extended && isVisible(el)) V.floatText(q(el, 'clock'), '+30 с', 'var(--warn)');
    }, 230);
    V.toast('🔨 Ставку ' + coin(amount) + ' прийнято — ви лідируєте!' + (extended ? ' ⏱️ Лот подовжено на 30 с.' : ''), 'success', 3200);
    return true;
  }

  function botTurn(lot, now) {
    const rem = lot.endsAt - now;
    const meLead = lot.leader === 'me';
    lot.nextBotAt = now + botDelay(rem, meLead);
    const min = minNext(lot);
    const cands = lot.bots.filter(function (b) { return b.id !== lot.leader && b.max >= min; });
    if (!cands.length) return;
    let pass = rem > 3 * MIN ? 0.35 : rem > MIN ? 0.2 : 0.08;
    if (meLead) pass *= 0.5;
    if (Math.random() < pass) return;

    const bot = weightedPick(cands);
    const inc = Math.max(lot.bidCount ? stepFor(lot.price) : 0, 20);
    let amt = min;
    const r = Math.random();
    if (r > 0.9) amt += 2 * inc;
    else if (r > 0.65) amt += inc;
    amt = Math.max(min, Math.min(bot.max, round5(amt)));

    const prevLeader = lot.leader;
    const prevPrice = lot.price;
    const extended = applyBid(lot, bot.id, amt, now);

    const el = cards[lot.id];
    fillCard(el, lot);
    animateCard(lot, prevLeader === 'me' ? 'hit-bad' : 'hit');
    if (extended && isVisible(el)) V.floatText(q(el, 'clock'), '+30 с', 'var(--warn)');
    afterChange(lot.id);

    if (prevLeader === 'me') {
      V.toast('💔 Вашу ставку на «' + esc(lot.title) + '» перебили на <b>' + coin(amt) + '</b>, монети повернуто (+' + fmt(prevPrice) + ' 🪙)' +
        '<button type="button" class="toast-btn" data-rebid="' + esc(lot.id) + '">Перебити</button>', 'info', 5500);
      const pill = pillEl('coins');
      if (pill) V.floatText(pill, '+' + fmt(prevPrice) + ' 🪙');
    }
  }

  function finishLot(lot, now) {
    const res = endLot(lot, now);
    if (bidUI && bidUI.lotId === lot.id) bidUI.m.close();
    fillCard(cards[lot.id], lot);
    afterChange(lot.id);
    announceEnd(lot, res);
  }

  function replaceLot(idx, now) {
    const old = D.lots[idx];
    const lot = nextLot(now, idx);
    D.lots[idx] = lot;
    const oldEl = cards[old.id];
    delete cards[old.id];
    const el = createCard(lot);
    el.classList.add('lot-enter');
    setTimeout(function () { el.classList.remove('lot-enter'); }, 600);
    if (oldEl && oldEl.parentNode) oldEl.parentNode.replaceChild(el, oldEl);
    else grid.appendChild(el);
    afterChange(null);
  }

  function announceEnd(lot, res) {
    if (res.winner === 'me') {
      V.confetti(130);
      if (!document.querySelector('.modal-overlay.show')) {
        V.modal({
          title: '🏆 Перемога в аукціоні!',
          body: '<div class="win-box">' +
            '<div class="win-icon">' + lot.icon + '</div>' +
            '<h3>' + esc(lot.title) + '</h3>' +
            '<p class="muted">Ваша ставка ' + coin(res.price) + ' виявилась найвищою. Монети списано з резерву.</p>' +
            '<div class="win-tags"><span class="badge badge-coin">Списано ' + coin(res.price) + '</span><span class="badge badge-warn">⏳ Очікує видачі</span></div>' +
            '</div>',
          actions: [
            { label: 'Чудово' },
            { label: 'До виграних', kind: 'primary', onClick: function () { goTab('won'); } },
          ],
        });
      } else {
        V.toast('🎉 Лот «' + esc(lot.title) + '» ваш! Списано ' + coin(res.price), 'success', 4200);
      }
      return;
    }
    if (!res.winner) { V.toast('🏁 «' + esc(lot.title) + '» завершився без ставок'); return; }
    const o = who(res.winner);
    if (res.myBid) V.toast('😕 Лот «' + esc(lot.title) + '» не ваш: переможець — ' + esc(o.short) + ', ' + coin(res.price), 'info', 3800);
    else V.toast('🏁 «' + esc(lot.title) + '» завершено: переможець — ' + esc(o.short) + ', ' + coin(res.price), 'info', 3200);
  }

  function deliver(w) {
    w.status = 'done';
    w.deliveredAt = Date.now();
    V.toast('📦 «' + esc(w.title) + '» видано! Приємного користування', 'success', 3600);
  }

  /* ---------- Модальне вікно ставки ---------- */
  let bidUI = null;

  function bidBodyHtml(lot) {
    return '<div class="bidm">' +
      '<div class="bidm-lot">' +
        '<div class="lot-icon lot-icon-sm" aria-hidden="true">' + lot.icon + '</div>' +
        '<div class="row-main"><div class="bidm-title">' + esc(lot.title) + '</div>' +
        '<div class="tiny muted">До кінця: <b class="num" data-timer="' + esc(lot.id) + '">' + V.countdown(lot.endsAt - Date.now()) + '</b></div></div>' +
      '</div>' +
      '<div class="bidm-grid">' +
        '<div class="bidm-cell"><div class="auk-label" data-b="priceLabel">Поточна ставка</div><div class="bidm-price num" data-b="price"></div><div class="tiny muted ellipsis" data-b="leader"></div></div>' +
        '<div class="bidm-cell"><div class="auk-label">Мінімальна ставка</div><div class="bidm-price num" data-b="min"></div><div class="tiny muted ellipsis" data-b="step"></div></div>' +
      '</div>' +
      '<div><div class="auk-label bidm-sub">Швидка ставка</div><div class="bidm-chips" data-b="chips"></div></div>' +
      '<label class="bidm-input"><span class="auk-label">Своя сума</span>' +
        '<span class="bidm-field" data-b="field"><span aria-hidden="true">🪙</span>' +
        '<input type="number" inputmode="numeric" min="1" step="1" autocomplete="off" data-b="input" aria-label="Сума ставки"></span>' +
      '</label>' +
      '<div class="bidm-msg small" data-b="msg" aria-live="polite"></div>' +
      '<div class="bidm-bal small"><span>Доступно: <b class="num" data-b="avail"></b></span><span>У резерві: <b class="num" data-b="res"></b></span></div>' +
      '<p class="tiny muted">🔒 Поки ви лідер, сума ставки в резерві. Перебили — монети повертаються одразу. ⏱️ Ставка в останні 30 с подовжує лот на 30 с.</p>' +
    '</div>';
  }

  function chipList(lot, avail) {
    const min = minNext(lot);
    const out = [];
    if (lot.bidCount) out.push({ amt: min, top: '+' + fmt(min - lot.price) + ' мін.', sub: fmt(min) });
    else out.push({ amt: min, top: 'Старт', sub: fmt(min) });
    [50, 100, 200, 500].forEach(function (inc) {
      if (out.length >= 3) return;
      const a = lot.price + inc;
      if (a > min) out.push({ amt: a, top: '+' + inc, sub: fmt(a) });
    });
    const last = out[out.length - 1].amt;
    if (avail > last) out.push({ amt: avail, top: 'Усе', sub: fmt(avail) });
    return out;
  }

  function openBid(lotId) {
    const lot = findLot(lotId);
    if (!lot || lot.status !== 'active') { V.toast('Цей лот уже завершено'); return false; }
    if (lot.leader === 'me') { V.toast('✓ Ви вже лідируєте на цьому лоті'); return false; }
    closeDetails();
    if (bidUI) bidUI.m.close();

    const ui = { lotId: lotId, notice: '' };
    ui.m = V.modal({
      title: 'Зробити ставку',
      body: bidBodyHtml(lot),
      actions: [
        { label: 'Скасувати' },
        { label: 'Поставити', kind: 'primary', onClick: function () { return submitBid(ui); } },
      ],
      onClose: function () { if (bidUI === ui) bidUI = null; },
    });
    bidUI = ui;
    const root = ui.m.el;
    ui.b = function (name) { return root.querySelector('[data-b="' + name + '"]'); };
    ui.input = ui.b('input');
    ui.okBtn = root.querySelector('.modal-actions .btn-primary');
    ui.input.value = String(minNext(lot));
    ui.input.addEventListener('input', function () { ui.notice = ''; markChip(ui); validateBid(ui); });
    ui.input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); if (submitBid(ui)) ui.m.close('ok'); }
    });
    ui.b('chips').addEventListener('click', function (e) {
      const c = e.target.closest('[data-amt]');
      if (!c || c.disabled) return;
      ui.notice = '';
      ui.input.value = c.dataset.amt;
      markChip(ui);
      validateBid(ui);
    });
    refreshBid(ui, false);
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      setTimeout(function () { if (bidUI === ui) { ui.input.focus(); ui.input.select(); } }, 80);
    }
    return true;
  }

  function refreshBid(ui, priceChanged) {
    const lot = findLot(ui.lotId);
    if (!lot || lot.status !== 'active') { ui.m.close(); return; }
    if (lot.leader === 'me') return; // ставку щойно прийнято — вікно закривається
    const min = minNext(lot);
    const avail = available();
    ui.b('priceLabel').textContent = lot.bidCount ? 'Поточна ставка' : 'Стартова ціна';
    ui.b('price').textContent = coin(lot.price);
    ui.b('leader').textContent = lot.bidCount ? 'Лідер: ' + who(lot.leader).avatar + ' ' + who(lot.leader).short : 'Ставок ще немає';
    ui.b('min').textContent = coin(min);
    ui.b('step').textContent = lot.bidCount ? 'крок +' + fmt(min - lot.price) + ' (5%, мін. 20)' : 'перша ставка — за стартом';
    ui.b('avail').textContent = coin(avail);
    ui.b('res').textContent = '🔒 ' + fmt(reserved());
    const chipsHtml = chipList(lot, avail).map(function (c) {
      return '<button type="button" class="chip" data-amt="' + c.amt + '"' + (c.amt > avail ? ' disabled' : '') + '>' +
        esc(c.top) + '<small>🪙 ' + esc(c.sub) + '</small></button>';
    }).join('');
    if (ui.chipsHtml !== chipsHtml) { ui.chipsHtml = chipsHtml; ui.b('chips').innerHTML = chipsHtml; }
    if (priceChanged) {
      restartClass(ui.b('price'), 'flash', 950);
      const val = Math.floor(Number(ui.input.value));
      if (!(val >= min)) {
        ui.notice = '⚡ Ціну щойно підняли — мінімум тепер ' + coin(min);
        if (document.activeElement !== ui.input) ui.input.value = String(min);
      }
    }
    markChip(ui);
    validateBid(ui);
  }

  function markChip(ui) {
    const v = String(Math.floor(Number(ui.input.value)));
    ui.b('chips').querySelectorAll('[data-amt]').forEach(function (c) { c.classList.toggle('is-on', c.dataset.amt === v); });
  }

  function validateBid(ui) {
    const lot = findLot(ui.lotId);
    if (!lot || lot.status !== 'active') return 0;
    const min = minNext(lot);
    const avail = available();
    const raw = String(ui.input.value || '').trim();
    const amt = Math.floor(Number(raw));
    let msg, cls, ok = false;
    if (avail < min) {
      msg = 'Не вистачає ' + coin(min - avail) + ' до мінімальної ставки. Оформіть кілька видач — монети нарахуються одразу.';
      cls = 'bad';
    } else if (!raw || !isFinite(amt) || amt <= 0) {
      msg = 'Введіть суму ставки'; cls = 'warn';
    } else if (amt < min) {
      msg = 'Мінімальна ставка — ' + coin(min); cls = 'bad';
    } else if (amt > avail) {
      msg = 'Недостатньо монет: доступно лише ' + coin(avail); cls = 'bad';
    } else {
      ok = true;
      msg = (ui.notice ? ui.notice + '. ' : '') + 'У резерв піде ' + coin(amt) + ', залишиться ' + coin(avail - amt);
      cls = ui.notice ? 'warn' : 'ok';
    }
    const msgEl = ui.b('msg');
    msgEl.className = 'bidm-msg small is-' + cls;
    msgEl.textContent = msg;
    ui.b('field').classList.toggle('is-bad', cls === 'bad' && !!raw);
    if (ui.okBtn) {
      ui.okBtn.disabled = !ok;
      ui.okBtn.textContent = ok ? 'Поставити ' + coin(amt) : 'Поставити';
    }
    return ok ? amt : 0;
  }

  function submitBid(ui) {
    const amt = validateBid(ui);
    if (!amt) { restartClass(ui.b('field'), 'shake', 450); return false; }
    return placeMyBid(ui.lotId, amt);
  }

  /* ---------- Модальне вікно деталей лоту ---------- */
  let detUI = null;

  function detailsHtml(lot) {
    const active = lot.status === 'active';
    const hist = lot.bids.slice().reverse();
    const rows = hist.length ? hist.map(function (b, i) {
      const o = who(b.who);
      const mine = b.who === 'me';
      const tag = i === 0 ? ' <span class="badge ' + (active ? 'badge-success">лідер' : 'badge-coin">переможець') + '</span>' : '';
      return '<div class="list-row det-row' + (mine ? ' is-me' : '') + '">' +
        '<span class="avatar avatar-sm' + (mine ? ' avatar-me' : '') + '">' + o.avatar + '</span>' +
        '<span class="det-who ellipsis"><b>' + esc(mine ? 'Ви' : o.name) + '</b>' + tag + '</span>' +
        '<span class="tiny muted" data-ago="' + b.ts + '">' + V.timeAgo(b.ts) + '</span>' +
        '<b class="num det-amt">' + coin(b.amount) + '</b>' +
      '</div>';
    }).join('') : '<div class="empty"><div class="empty-icon">🕊️</div>Ставок ще немає — ваша може стати першою</div>';
    const watchers = lot.bots.map(function (b) {
      const o = who(b.id);
      return '<span class="avatar avatar-sm" title="' + esc(o.name) + '">' + o.avatar + '</span>';
    }).join('');
    let leader;
    if (!lot.bidCount) leader = '<span class="muted">Лідера ще немає</span>';
    else if (lot.leader === 'me') leader = '<b class="lot-me">' + (active ? 'Ви лідируєте!' : 'Переможець — ви!') + '</b>';
    else leader = '<span>' + (active ? 'Лідер: ' : 'Переможець: ') + who(lot.leader).avatar + ' <b>' + esc(who(lot.leader).name) + '</b></span>';
    const hidden = hist.length < lot.bidCount ? '<p class="tiny faint">Показано останні ' + hist.length + ' з ' + lot.bidCount + '</p>' : '';

    return '<div class="det-top">' +
        '<div class="lot-icon" aria-hidden="true">' + lot.icon + '</div>' +
        '<div class="row-main"><p>' + esc(lot.desc) + '</p><p class="small muted" style="margin-top:6px">' + leader + '</p></div>' +
      '</div>' +
      '<div class="det-stats">' +
        '<div class="det-stat"><div class="auk-label">' + (active ? (lot.bidCount ? 'Поточна ставка' : 'Стартова ціна') : 'Фінальна ціна') + '</div><b>' + coin(lot.price) + '</b></div>' +
        '<div class="det-stat"><div class="auk-label">До кінця</div><b data-timer="' + esc(lot.id) + '">' + (active ? V.countdown(lot.endsAt - Date.now()) : 'Завершено') + '</b></div>' +
        '<div class="det-stat"><div class="auk-label">Ставок</div><b>' + lot.bidCount + '</b></div>' +
        '<div class="det-stat"><div class="auk-label">Наступна від</div><b>' + (active ? coin(minNext(lot)) : '—') + '</b></div>' +
      '</div>' +
      '<div class="det-watch small muted">👀 Стежать за лотом: ' + watchers + '</div>' +
      (lot.extCount ? '<p class="small muted">⏱️ Подовжено антиснайпінгом: ' + lot.extCount + ' ' + plural(lot.extCount, 'раз', 'рази', 'разів') + '</p>' : '') +
      '<div><h4 style="margin-bottom:4px">Історія ставок</h4><div class="list">' + rows + '</div>' + hidden + '</div>';
  }

  function openDetails(lotId) {
    const lot = findLot(lotId);
    if (!lot) return;
    if (detUI) detUI.m.close();
    const ui = { lotId: lotId };
    ui.m = V.modal({
      title: lot.icon + ' ' + lot.title,
      wide: true,
      body: '<div class="det" data-det></div>',
      actions: [
        { label: 'Закрити' },
        { label: 'Зробити ставку', kind: 'primary', onClick: function () { return openBid(lotId) ? undefined : false; } },
      ],
      onClose: function () { if (detUI === ui) detUI = null; },
    });
    detUI = ui;
    ui.body = ui.m.el.querySelector('[data-det]');
    ui.btn = ui.m.el.querySelector('.modal-actions .btn-primary');
    refreshDetails();
  }

  function closeDetails() { if (detUI) detUI.m.close(); }

  function refreshDetails() {
    if (!detUI) return;
    const lot = findLot(detUI.lotId);
    if (!lot) return; // лот уже замінено — лишаємо фінальний вигляд
    detUI.body.innerHTML = detailsHtml(lot);
    const b = detUI.btn;
    if (!b) return;
    if (lot.status !== 'active') { b.disabled = true; b.textContent = 'Лот завершено'; }
    else if (lot.leader === 'me') { b.disabled = true; b.textContent = '✓ Ви лідируєте'; }
    else { b.disabled = false; b.textContent = lot.myBid ? 'Перебити' : 'Зробити ставку'; }
  }

  /* ---------- Вкладки ---------- */
  const panelSig = {};

  function setTab(t) {
    if (TABS.indexOf(t) < 0) t = 'lots';
    D.tab = t;
    save();
    V.$$('[data-tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.tab === t)); });
    V.$$('[data-panel]').forEach(function (p) { p.hidden = p.dataset.panel !== t; });
    renderPanel(t, true);
  }
  function goTab(t) {
    setTab(t);
    const tabs = V.$('.auk-tabs');
    if (tabs && tabs.getBoundingClientRect().top < 60) tabs.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function sigFor(tab) {
    if (tab === 'my') return myActive().map(function (l) { return l.id + ':' + l.leader + ':' + l.price + ':' + l.myBid; }).join('|') + '#' + reserved();
    if (tab === 'won') return D.won.map(function (w) { return w.id + ':' + w.status; }).join('|');
    if (tab === 'results') return D.results.length + ':' + (D.results[0] ? D.results[0].id : '');
    return '';
  }
  function renderPanel(tab, force) {
    if (tab === 'lots') return;
    const sig = sigFor(tab);
    if (!force && panelSig[tab] === sig) return;
    panelSig[tab] = sig;
    if (tab === 'my') renderMy();
    else if (tab === 'won') renderWon();
    else if (tab === 'results') renderResults();
  }

  function renderTabCounts() {
    const mine = myActive();
    const outbid = mine.filter(function (l) { return l.leader !== 'me'; }).length;
    const counts = {
      lots: D.lots.filter(function (l) { return l.status === 'active'; }).length,
      my: mine.length,
      won: D.won.length,
      results: D.results.length,
    };
    V.$$('[data-count]').forEach(function (el) {
      const k = el.dataset.count;
      el.textContent = counts[k] ? String(counts[k]) : '';
      el.classList.toggle('is-alert', k === 'my' && outbid > 0);
    });
  }

  function emptyHtml(icon, title, text, btnLabel) {
    return '<div class="empty auk-empty"><div class="empty-icon">' + icon + '</div>' +
      '<div><b>' + esc(title) + '</b></div><div class="small">' + esc(text) + '</div>' +
      (btnLabel ? '<button type="button" class="btn btn-soft btn-sm" data-goto="lots">' + esc(btnLabel) + '</button>' : '') +
    '</div>';
  }

  function renderMy() {
    const host = V.$('#myPanel');
    const mine = myActive();
    if (!mine.length) {
      host.innerHTML = emptyHtml('🙋', 'Ви ще не зробили жодної ставки', 'Оберіть лот — монети резервуються, лише поки ви лідер.', 'До лотів');
      return;
    }
    const lead = mine.filter(function (l) { return l.leader === 'me'; }).length;
    host.innerHTML =
      '<div class="panel-head"><h3>Мої ставки</h3><span class="small muted">Лідирую: <b>' + lead + '</b> · Перебили: <b>' + (mine.length - lead) +
      '</b> · У резерві: <b>' + coin(reserved()) + '</b></span></div>' +
      '<div class="list">' + mine.map(function (l) {
        const leading = l.leader === 'me';
        return '<div class="list-row auk-row" data-open="' + esc(l.id) + '">' +
          '<div class="lot-icon lot-icon-sm" aria-hidden="true">' + l.icon + '</div>' +
          '<div class="row-main">' +
            '<div class="row-title ellipsis">' + esc(l.title) + '</div>' +
            '<div class="row-sub"><span>Ваша: <b>' + coin(l.myBid) + '</b></span><span>Зараз: <b>' + coin(l.price) + '</b></span>' +
            '<span>⏳ <span class="num" data-timer="' + esc(l.id) + '">' + V.countdown(l.endsAt - Date.now()) + '</span></span></div>' +
          '</div>' +
          '<div class="row-side">' +
            (leading
              ? '<span class="badge badge-success">✓ Лідирую</span><span class="tiny muted">🔒 ' + fmt(l.price) + '</span>'
              : '<span class="badge badge-danger">Перебили</span><button type="button" class="btn btn-sm btn-primary" data-act="bid" data-id="' + esc(l.id) + '">Перебити</button>') +
          '</div>' +
        '</div>';
      }).join('') + '</div>';
  }

  function renderWon() {
    const host = V.$('#wonPanel');
    if (!D.won.length) {
      host.innerHTML = emptyHtml('🏆', 'Поки що без виграшів', 'Перший лот може стати вашим — загляньте в активні лоти.', 'До лотів');
      return;
    }
    const total = D.won.reduce(function (a, w) { return a + w.price; }, 0);
    const pending = D.won.filter(function (w) { return w.status === 'pending'; }).length;
    host.innerHTML =
      '<div class="panel-head"><h3>Виграні лоти</h3><span class="small muted">Перемог: <b>' + D.won.length + '</b> · Витрачено: <b>' + coin(total) + '</b>' +
      (pending ? ' · Очікують: <b>' + pending + '</b>' : '') + '</span></div>' +
      '<div class="list">' + D.won.map(function (w) {
        const isPending = w.status === 'pending';
        return '<div class="list-row auk-row">' +
          '<div class="lot-icon lot-icon-sm" aria-hidden="true">' + w.icon + '</div>' +
          '<div class="row-main">' +
            '<div class="row-title ellipsis">' + esc(w.title) + '</div>' +
            '<div class="row-sub"><span>Виграно за <b>' + coin(w.price) + '</b></span><span data-ago="' + w.endedAt + '">' + V.timeAgo(w.endedAt) + '</span></div>' +
          '</div>' +
          '<div class="row-side">' +
            (isPending
              ? '<span class="badge badge-warn won-pending">⏳ Очікує видачі</span><div class="progress progress-sm won-prog"><span data-deliver="' + esc(w.id) + '"></span></div>'
              : '<span class="badge badge-success">✅ Видано</span>') +
          '</div>' +
        '</div>';
      }).join('') + '</div>';
    updateDeliver(Date.now());
  }

  function renderResults() {
    const host = V.$('#resultsPanel');
    if (!D.results.length) {
      host.innerHTML = emptyHtml('📜', 'Результатів ще немає', 'Тут з’являться завершені лоти: переможець і фінальна ціна.', '');
      return;
    }
    const wins = D.results.filter(function (r) { return r.winner === 'me'; }).length;
    host.innerHTML =
      '<div class="panel-head"><h3>Результати торгів</h3><span class="small muted">Завершено: <b>' + D.results.length + '</b> · Ваших перемог: <b>' + wins + '</b></span></div>' +
      '<div class="list">' + D.results.map(function (r) {
        const mine = r.winner === 'me';
        let winner;
        if (!r.winner) winner = '<span>Без ставок</span>';
        else if (mine) winner = '<span class="row-who">' + V.me().avatar + ' <b>Ви</b></span>';
        else winner = '<span class="row-who">' + who(r.winner).avatar + ' <b>' + esc(who(r.winner).short) + '</b></span>';
        let side;
        if (mine) side = '<span class="badge badge-success">🏆 Ваш виграш</span>';
        else if (r.myBid) side = '<span class="badge badge-danger">Не вистачило</span><span class="tiny muted">ваша ' + coin(r.myBid) + '</span>';
        else side = '<span class="badge">' + bidsWord(r.bids) + '</span>';
        return '<div class="list-row auk-row' + (mine ? ' is-win' : '') + '">' +
          '<div class="lot-icon lot-icon-sm" aria-hidden="true">' + r.icon + '</div>' +
          '<div class="row-main">' +
            '<div class="row-title ellipsis">' + esc(r.title) + '</div>' +
            '<div class="row-sub">' + winner + (r.winner ? '<span><b>' + coin(r.price) + '</b></span>' : '') +
            '<span data-ago="' + r.endedAt + '">' + V.timeAgo(r.endedAt) + '</span></div>' +
          '</div>' +
          '<div class="row-side">' + side + '</div>' +
        '</div>';
      }).join('') + '</div>';
  }

  /* ---------- Купити зараз ---------- */
  function renderBuy() {
    const host = V.$('#buyGrid');
    host.innerHTML = BUY_NOW.map(V.reward).filter(Boolean).map(function (r) {
      return '<div class="card card-flat buy-card">' +
        '<div class="buy-top"><span class="buy-icon" aria-hidden="true">' + r.icon + '</span>' +
          (r.approval ? '<span class="badge badge-info" title="Потрібне погодження керівника">✍️ погодження</span>' : '<span class="badge badge-success">одразу</span>') +
        '</div>' +
        '<div class="buy-title">' + esc(r.title) + '</div>' +
        '<div class="tiny muted buy-desc">' + esc(r.desc) + '</div>' +
        '<div class="buy-foot"><span class="buy-price num">' + coin(r.price) + '</span>' +
          '<button type="button" class="btn btn-sm btn-coin" data-buy="' + esc(r.id) + '">Купити</button></div>' +
        '<div class="tiny faint" data-bought="' + esc(r.id) + '" hidden></div>' +
      '</div>';
    }).join('');
    updateBuy();
  }
  function updateBuy() {
    const a = available();
    V.$$('[data-buy]').forEach(function (b) {
      const r = V.reward(b.dataset.buy);
      const lack = r ? r.price - a : 0;
      b.disabled = !r || lack > 0;
      b.title = lack > 0 ? 'Не вистачає ' + fmt(lack) + ' 🪙' : '';
    });
    V.$$('[data-bought]').forEach(function (el) {
      const n = D.buys[el.dataset.bought] || 0;
      el.hidden = !n;
      el.textContent = n ? 'Куплено: ' + n + '×' : '';
    });
  }
  function buy(id, btn) {
    const r = V.reward(id);
    if (!r) return;
    if (available() < r.price) { V.toast('Недостатньо доступних монет: потрібно ' + coin(r.price)); return; }
    V.confirm('Купити «' + r.title + '»?',
      '<p class="muted">' + esc(r.desc) + '</p>' +
      '<p style="margin-top:10px">Спишеться <b>' + coin(r.price) + '</b> · доступно зараз ' + coin(available()) + '.</p>' +
      (r.approval ? '<p class="small muted" style="margin-top:6px">✍️ Після покупки заявка піде керівнику на погодження.</p>' : ''),
      'Купити за ' + fmt(r.price) + ' 🪙'
    ).then(function (ok) {
      if (!ok) return;
      if (available() < r.price) { V.toast('Поки ви думали, монет стало замало'); return; }
      D.coins -= r.price;
      D.buys[id] = (D.buys[id] || 0) + 1;
      save();
      afterChange(null);
      if (isVisible(btn)) V.floatText(btn, '−' + fmt(r.price) + ' 🪙', 'var(--danger)');
      if (r.approval) V.toast('📨 Заявку на «' + esc(r.title) + '» надіслано керівнику', 'info', 3200);
      else V.toast('✅ «' + esc(r.title) + '» — ваше! −' + fmt(r.price) + ' 🪙', 'coin', 3200);
    });
  }

  /* ---------- Бічна колонка ---------- */
  function renderEarn() {
    const K = V.ISSUE_KINDS;
    V.$('#earnCard').innerHTML =
      '<div class="card-title"><h3>💡 Як заробити більше</h3></div>' +
      '<div class="list earn-list">' + [K.ok, K.star, K.error].map(function (k) {
        return '<div class="list-row"><span class="earn-ic" aria-hidden="true">' + k.icon + '</span>' +
          '<span class="spacer small">' + esc(k.label) + '</span>' +
          '<span class="badge ' + (k.coins ? 'badge-coin' : 'badge-danger') + '">' + (k.coins ? '+' + k.coins : '0') + ' 🪙</span></div>';
      }).join('') + '</div>' +
      '<p class="tiny muted earn-tip">Якість важливіша за швидкість: помилка не приносить монет. Не тримайте весь баланс у резерві — 1–2 сильні ставки працюють краще, ніж п’ять дрібних.</p>' +
      '<p class="tiny muted earn-stat" id="earnStat"></p>';
  }

  function refreshBalance() {
    const a = available();
    const r = reserved();
    const t = D.coins;
    const leadCount = D.lots.filter(function (l) { return l.status === 'active' && l.leader === 'me'; }).length;
    V.$('#balAvail').textContent = coin(a);
    V.$('#balRes').textContent = '🔒 ' + fmt(r);
    V.$('#balTotal').textContent = 'Всього ' + fmt(t) + ' 🪙';
    V.$('#balBar').style.width = (t > 0 ? Math.round((a / t) * 100) : 0) + '%';
    V.$('#balNote').textContent = r
      ? 'Резерв тримають ' + leadCount + ' ' + plural(leadCount, 'лот', 'лоти', 'лотів') + '. Якщо вас переб’ють — монети повернуться миттєво.'
      : 'Резерв порожній — усі монети можна ставити.';
    const es = V.$('#earnStat');
    if (es) {
      es.textContent = D.issued
        ? 'У цьому демо: ' + D.issued + ' ' + plural(D.issued, 'видача', 'видачі', 'видач') + ' → +' + fmt(D.earned) + ' 🪙'
        : 'Пакет «+10 видач» — це близько 100 🪙.';
    }
  }

  /* ---------- Найближче завершення ---------- */
  const nextEl = V.$('#nextLot');
  function updateNext(now) {
    const act = D.lots.filter(function (l) { return l.status === 'active'; });
    if (!act.length) {
      if (nextEl.dataset.lot !== '') {
        nextEl.dataset.lot = '';
        nextEl.innerHTML = '<span class="auk-next-ic">⏳</span><span class="auk-next-txt"><span class="auk-label">Найближче завершення</span><b>Нові лоти — за мить</b></span>';
      }
      return;
    }
    const s = act.reduce(function (a, b) { return a.endsAt <= b.endsAt ? a : b; });
    if (nextEl.dataset.lot !== s.id) {
      nextEl.dataset.lot = s.id;
      nextEl.innerHTML = '<span class="auk-next-ic" aria-hidden="true">' + s.icon + '</span>' +
        '<span class="auk-next-txt"><span class="auk-label">Найближче завершення</span><b class="ellipsis">' + esc(s.title) + '</b></span>' +
        '<span class="auk-next-time num" data-timer="' + esc(s.id) + '">' + V.countdown(s.endsAt - now) + '</span>';
    }
    nextEl.classList.toggle('is-urgent', s.endsAt - now < URGENT);
  }

  /* ---------- Оновлення після змін ---------- */
  function afterChange(lotId) {
    refreshTop();
    refreshBalance();
    updateBuy();
    renderTabCounts();
    renderPanel(D.tab, false);
    if (bidUI) refreshBid(bidUI, lotId != null && bidUI.lotId === lotId);
    if (detUI && lotId != null && detUI.lotId === lotId) refreshDetails();
  }

  function updateTimers(now) {
    V.$$('[data-timer]').forEach(function (el) {
      const lot = findLot(el.dataset.timer);
      const txt = !lot ? 'Завершено' : lot.status !== 'active' ? 'Завершено' : V.countdown(lot.endsAt - now);
      if (el.textContent !== txt) el.textContent = txt;
      el.classList.toggle('t-urgent', !!lot && lot.status === 'active' && lot.endsAt - now < URGENT);
    });
  }

  function updateDeliver(now) {
    V.$$('[data-deliver]').forEach(function (el) {
      const w = D.won.find(function (x) { return x.id === el.dataset.deliver; });
      const pct = !w ? 100 : Math.max(0, Math.min(100, (1 - (w.deliverAt - now) / DELIVER_DELAY) * 100));
      el.style.width = pct + '%';
    });
  }

  /* ---------- Головний цикл ---------- */
  let lastAgo = Date.now();
  function tick() {
    const now = Date.now();
    let dirty = false;
    for (let i = 0; i < D.lots.length; i++) {
      const lot = D.lots[i];
      if (lot.status === 'active') {
        if (now >= lot.endsAt) { finishLot(lot, now); dirty = true; }
        else if (now >= lot.nextBotAt) { botTurn(lot, now); dirty = true; }
      } else if (now - lot.endedAt >= ENDED_SHOW) {
        replaceLot(i, now);
        dirty = true;
      }
    }
    let delivered = false;
    D.won.forEach(function (w) {
      if (w.status === 'pending' && now >= w.deliverAt) { deliver(w); delivered = true; }
    });
    if (delivered) { dirty = true; afterChange(null); }
    if (dirty) save();

    D.lots.forEach(function (l) { const el = cards[l.id]; if (el) updateCardTime(el, l, now); });
    updateNext(now);
    updateTimers(now);
    updateDeliver(now);
    if (now - lastAgo > 10 * SEC) {
      lastAgo = now;
      V.$$('[data-ago]').forEach(function (el) { el.textContent = V.timeAgo(Number(el.dataset.ago)); });
    }
  }

  /* ---------- Події ---------- */
  grid.addEventListener('click', function (e) {
    const card = e.target.closest('.lot');
    if (!card) return;
    if (e.target.closest('[data-act="bid"]')) { openBid(card.dataset.lot); return; }
    openDetails(card.dataset.lot);
  });
  grid.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('lot')) {
      e.preventDefault();
      openDetails(e.target.dataset.lot);
    }
  });

  V.$('.auk-tabs').addEventListener('click', function (e) {
    const t = e.target.closest('[data-tab]');
    if (t) setTab(t.dataset.tab);
  });

  ['#myPanel', '#wonPanel', '#resultsPanel'].forEach(function (sel) {
    V.$(sel).addEventListener('click', function (e) {
      const bidBtn = e.target.closest('[data-act="bid"]');
      if (bidBtn) { openBid(bidBtn.dataset.id); return; }
      const row = e.target.closest('[data-open]');
      if (row) openDetails(row.dataset.open);
    });
  });

  V.$('#buyGrid').addEventListener('click', function (e) {
    const b = e.target.closest('[data-buy]');
    if (b && !b.disabled) buy(b.dataset.buy, b);
  });

  nextEl.addEventListener('click', function () {
    if (nextEl.dataset.lot) openDetails(nextEl.dataset.lot);
  });

  document.addEventListener('click', function (e) {
    const rb = e.target.closest('[data-rebid]');
    if (rb) {
      const t = rb.closest('.toast');
      if (t) t.classList.remove('show');
      openBid(rb.dataset.rebid);
      return;
    }
    const go = e.target.closest('[data-goto]');
    if (go) goTab(go.dataset.goto);
  });

  /* ---------- Старт ---------- */
  V.$('#weekBadge').textContent = '🗓️ Тиждень ' + isoWeek(new Date());
  V.issuePanel('#issue', {
    onIssue: function (results) {
      const c = results.reduce(function (a, r) { return a + r.coins; }, 0);
      D.coins += c;
      D.issued = (D.issued || 0) + results.length;
      D.earned = (D.earned || 0) + c;
      save();
      afterChange(null);
    },
  });
  renderEarn();
  buildGrid();
  renderBuy();
  refreshBalance();
  renderTabCounts();
  setTab(D.tab);
  tick();
  setInterval(tick, 500);

  if (awayWins.length) {
    setTimeout(function () {
      V.confetti(110);
      V.toast('🎉 Поки вас не було, ви виграли: ' + awayWins.map(function (t) { return '«' + esc(t) + '»'; }).join(', '), 'success', 5200);
    }, 600);
  }
})();
