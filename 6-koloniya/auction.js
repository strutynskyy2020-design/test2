/* ==========================================================
   VPDK BONUS 2.0 («Колонія») — модуль «Аукціон». Префікс класів: au-
   Екран — подієва вітрина як у мобільних іграх: заголовок із балансом, панель допуску (поділки 5 змін,
   ліга для еліти), фільтри, «Мої ставки», «Лот дня» з променями, сітка карток-колекційок 2 × N
   (рамка рідкості, таймер, цінник, кнопка дії), «Купити зараз». Ставити й купувати — лише в шторці.
   Ігровий шар — Colony.game (game.js): картинки assets/prizes/<id> (запасна — Colony.art.prize),
   рідкість, звуки, емблеми ліг, екран нагороди (виграш лота / покупка).
   Аватарки лідерів і ставок — Colony.art.avatar / framed (art.js).
   Тексти — короткі: на картці назва + один рядок (лідер з аватаркою або мій стан) + ціна + дія.

   ПРАВИЛА
   • Лоти — лише нематеріальні призи (Colony.PRIZES): перерви +20…+60 хв, обмін досвідом —
     щоранку нові (auc.lots), закриваються ТОГО Ж дня о 16:00 (auc.close).
   • Лоти команд: «Місяць без змін вихідного дня» і «Місяць без змін до 20:00» — окремий лот
     для кожної команди (ставлять лише її учасники), закриваються 28-го о 16:00 (auc.teamDay / auc.teamTime).
   • Кожен лот має свій час закриття (lot.closeDate + lot.closeTime, за Києвом); адмін може посунути
     будь-який відкритий лот (Адмін → «Лоти аукціону», lot.custom). Ставки після закриття сервер не приймає.
   • Мінімальний крок: +10% від поточної ставки, не менше +10 Point.
   • Резерв (Colony.setReserved) = сума лідируючих ставок — і в мене, і в ботів.
     Перебили — Point одразу знову вільні.
   • Лот закривається у свій час: лідер платить (Colony.spendCoins), запит на приз іде керівнику
     (Colony.requestPrize, source 'auction'). Відхилив — Point повертаються. Закриті сьогодні лоти
     лишаються на вітрині з переможцем до 00:00, тоді — нові.
   • Спільний відділ: лоти створює й закриває СЕРВЕР (auction_tick у server.py) — гра лише показує.
     Демо: усе тут (нові лоти — 'day:changed', закриття — 'day:end').
   • «Купити зараз»: +10 хв (100 Point) і +15 хв (140 Point), раз на тиждень.
   • Боти — інші оператори з допуском; ставлять зі СВОГО балансу (≤ 35%, для еліти ≤ 60%).
   • Щоранку — нові лоти; у «Підсумок дня» — короткі рядки: перебили / виграли / доступ / еліта.
   ========================================================== */
(function () {
  'use strict';
  const V = window.VPDK;
  const C = window.Colony;
  const esc = V.esc;
  const fmt = V.fmt;
  const plural = V.plural;
  const UI = C.ui || { icon: function () { return ''; }, coin: function () { return ''; }, haptic: function () {} };

  /* ---------- Константи ---------- */
  const VERSION = 3;
  const SEC = 1000;
  // start — стартова ціна; value — орієнтовна цінність (від неї боти рахують свій максимум)
  const LOT_TYPES = {
    break20:      { start: 50,  value: 90 },
    break30:      { start: 70,  value: 130 },
    break45:      { start: 100, value: 180 },
    break60:      { start: 140, value: 240 },
    exchange:     { start: 80,  value: 150 },
    fixed_dayoff: { start: 150, value: 420, elite: true },   // лот команди
    no_late:      { start: 150, value: 420, elite: true },   // лот команди
  };
  // Короткі назви для карток (повна назва — у шторці).   — щоб рядок не рвався в негарному місці
  const SHORT = {
    break10: '+10 хв перерви', break15: '+15 хв перерви', break20: '+20 хв перерви', break30: '+30 хв перерви',
    break45: '+45 хв перерви', break60: '+60 хв перерви', exchange: 'Обмін досвідом',
    fixed_dayoff: 'Вихідний без змін', no_late: 'Без змін до 20:00',
  };
  // Один короткий рядок опису (у шторці)
  const DESC = {
    exchange: 'Пів зміни поруч з оператором, якого оберете.',
    fixed_dayoff: 'Наступний місяць вихідний не переносять.',
    no_late: 'Наступний місяць — без змін до 20:00.',
  };
  const ALL_REGULAR = ['break20', 'break30', 'break45', 'break60', 'exchange'];
  const ALL_ELITE = ['fixed_dayoff', 'no_late'];
  let REGULAR = ALL_REGULAR.slice();
  let ELITE = ALL_ELITE.slice();
  const BUY_ALL = [{ prize: 'break10', price: 100 }, { prize: 'break15', price: 140 }];
  let BUY_NOW = BUY_ALL.slice();
  // Правила, які змінює адмін (Colony.defineSettings нижче)
  const RULES = { stepPct: 10, stepMin: 10, lots: 3, buyWeek: 1 };
  function closeAt() { return C.cfg('schedule.close') || '18:30'; }   // лише для старих лотів без власного часу
  const HM = /^\d\d:\d\d$/;
  function regTime() { const t = C.cfg('auc.close'); return HM.test(t || '') ? t : '16:00'; }
  function teamTime() { const t = C.cfg('auc.teamTime'); return HM.test(t || '') ? t : '16:00'; }
  function lotTime(l) { return l && HM.test(l.closeTime || '') ? l.closeTime : closeAt(); }
  // Лоти команд закриваються N-го числа місяця сезону (не пізніше за останній день місяця)
  function teamClose(season) {
    const last = Number(C.monthEnd(season + '-01').slice(8));
    const d = Math.max(1, Math.min(last, Math.round(Number(C.cfg('auc.teamDay')) || 28)));
    return season + '-' + (d < 10 ? '0' : '') + d;
  }
  function teamName(id) { const t = C.TEAMS.find(function (x) { return x.id === id; }); return t ? t.name : 'іншої команди'; }
  function deptMode() { return !!(C.isDept && C.isDept()); }
  // Київський час: за ним живе спільний відділ (і сервер перевіряє ставки)
  function kyivNow() {
    const now = new Date();
    const zones = ['Europe/Kyiv', 'Europe/Kiev'];
    for (let i = 0; i < zones.length; i++) {
      try {
        const p = {};
        new Intl.DateTimeFormat('en-CA', { timeZone: zones[i], year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
          .formatToParts(now).forEach(function (x) { p[x.type] = x.value; });
        if (p.year && p.hour) return { date: p.year + '-' + p.month + '-' + p.day, hm: (p.hour === '24' ? '00' : p.hour) + ':' + p.minute };
      } catch (e) { /* наступний пояс */ }
    }
    const pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return { date: now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()), hm: pad(now.getHours()) + ':' + pad(now.getMinutes()) };
  }
  function toMin(hm) { const p = String(hm).split(':'); return Number(p[0]) * 60 + Number(p[1]); }
  // Чи настав час закриття: дата — ігрова (або київська), година — за годинником
  function isDue(l, date, hm) { return l.closeDate < date || (l.closeDate === date && hm >= lotTime(l)); }
  // Спільний відділ: лот уже закрився за часом, але пристрій керівника ще не підбив підсумки
  function closedNow(l) { if (!deptMode()) return false; const k = kyivNow(); return isDue(l, k.date, k.hm); }
  function auToday() { return deptMode() ? kyivNow().date : C.today(); }
  // Лоти, які бачу я: звичайні + лоти моєї команди
  function shownLots() { return D.lots.filter(function (l) { return !l.team || l.team === C.MY_TEAM; }); }
  const TIME_OPTS = (function () {
    const out = [];
    for (let h = 8; h <= 22; h++) ['00', '30'].forEach(function (m) { const t = (h < 10 ? '0' : '') + h + ':' + m; out.push([t, t]); });
    return out;
  })();
  function accEff() { return (C.ECON && C.ECON.ACCESS_EFF) || 1; }
  function accPct() { return Math.round(accEff() * 100) + '%'; }
  function shiftsTxt() { const n = (C.ECON && C.ECON.ACCESS_DAYS) || 5; return n + ' ' + plural(n, 'зміну', 'зміни', 'змін'); }
  function accTxt() { return accPct() + ' за ' + shiftsTxt(); }
  function topN() { return (C.ECON && C.ECON.ELITE_TOP) || 10; }
  function buyLimitTxt() { const n = RULES.buyWeek; return n === 1 ? 'раз на тиждень' : n + ' ' + plural(n, 'раз', 'рази', 'разів') + ' на тиждень'; }
  const BOT_CAP = { regular: 0.35, elite: 0.6 };
  const FILTERS = [['all', 'Все'], ['breaks', 'Перерви'], ['exchange', 'Обмін'], ['elite', 'Команда'], ['my', 'Мої ставки']];
  const FILTER_IDS = FILTERS.map(function (f) { return f[0]; });
  const MAX_RESULTS = 40, MAX_MY_RESULTS = 30, MAX_BIDS = 40, MAX_PRICES = 240;
  const LIVE_MIN = 20, LIVE_MAX = 45, LIVE_PROB = 0.3; // «жива» активність ботів: раз на 20–45 с з імовірністю 30%
  const ISO = /^\d{4}-\d\d-\d\d$/;

  /* ---------- Утиліти ---------- */
  function rand(a, b) { return a + Math.random() * (b - a); }
  function randInt(a, b) { return Math.floor(rand(a, b + 1)); }
  function round10(n) { return Math.round(n / 10) * 10; }
  function ceil10(n) { return Math.ceil(n / 10) * 10; }
  function num(n) { const x = Number(n); return isFinite(x) ? x : 0; }
  function sumArr(a) { return a.reduce(function (x, y) { return x + y; }, 0); }
  function isoOr(s, def) { return typeof s === 'string' && ISO.test(s) ? s : def; }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function weightedPick(list) {
    const total = list.reduce(function (s, x) { return s + (x.aggr || 1); }, 0);
    let r = Math.random() * total;
    for (let i = 0; i < list.length; i++) { r -= list[i].aggr || 1; if (r <= 0) return list[i]; }
    return list[list.length - 1];
  }
  function reduceMotion() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  // Вібрація лише після першого дотику (інакше браузер блокує її з попередженням)
  function haptic(p) {
    try { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; } catch (e) { return; }
    UI.haptic(p);
  }
  function P(n) { return fmt(n) + ' Point'; } // нерозривний пробіл: «340 Point» не рветься
  function cap1(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
  function who(id) { return C.op(id) || { id: id, name: 'Оператор', short: 'Оператор', avatar: '🙂', team: null }; }
  function bidsWord(n) { return n + ' ' + plural(n, 'ставка', 'ставки', 'ставок'); }
  function prize(id) { return C.PRIZES[id] || { id: id, icon: '🎁', title: String(id) }; }
  function shortName(id) { return SHORT[id] || prize(id).title; }
  function ltype(id) { return LOT_TYPES[id] || { start: 200, value: 340 }; }
  function buyItem(pid) { return BUY_NOW.find(function (b) { return b.prize === pid; }) || null; }
  function lotDesc(id) {
    if (DESC[id]) return DESC[id];
    const p = prize(id);
    if (p.kind === 'break') return 'У день, який погодите з керівником.';
    return p.desc || '';
  }
  // Картинка призу (art-prizes.js); без неї — емодзі
  function art(pid, size) {
    if (C.art && C.art.prize) return C.art.prize(pid, size);
    return '<span class="au-emo" style="font-size:' + Math.round(size * 0.6) + 'px">' + prize(pid).icon + '</span>';
  }
  /* ---------- Ігровий шар (game.js): картинки з assets/, рідкість, звуки, ліги ---------- */
  const RANK = { common: 1, rare: 2, epic: 3, legendary: 4, mythic: 5 };
  // Картинка призу: assets/prizes/<id>.(webp|png), якщо є, інакше SVG
  function pic(pid, size) {
    const base = art(pid, size);
    return C.game && C.game.img ? C.game.img('prizes/' + pid, base) : base;
  }
  function rar(pid) { return C.game && C.game.rarityOfPrize ? C.game.rarityOfPrize(pid) : 'common'; }
  function rarLabel(r) { return C.game && C.game.rarityLabel ? C.game.rarityLabel(r, 'm') : ''; }
  // Звук — лише після першого дотику (інакше браузер блокує аудіо з попередженням)
  function sfx(name) {
    try {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return;
      if (C.game && C.game.sfx) C.game.sfx(name);
    } catch (e) { /* ignore */ }
  }
  function emb(id, size) { try { return C.game && C.game.emblem ? C.game.emblem(id, size) : ''; } catch (e) { return ''; } }
  // Екран нагороди (game.js); false — якщо ігрового шару немає
  function reveal(o) { if (!C.game || !C.game.reveal) return false; C.game.reveal(o); return true; }
  function revealArt(pid) { return '<span class="au-rv-art">' + pic(pid, 170) + '</span>'; }
  // Аватар-портрет (art.js); frame — у рамці за рівнем
  function ava(id, size, frame) {
    const op = C.op(id);
    const A = C.art;
    if (op && A && (frame ? A.framed : A.avatar)) return frame ? A.framed(op, size) : A.avatar(op, size);
    return '<span class="au-emo" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.7) + 'px">' + (op ? op.avatar : '🙂') + '</span>';
  }
  function whoName(id) { return id === 'me' ? 'Ви' : who(id).short; }
  function dayLabel(date) {
    const d = C.diffDays(date, C.today());
    return d <= 0 ? 'сьогодні' : d === 1 ? 'вчора' : C.fmtDate(date, { weekday: false });
  }
  const CROWN = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true"><path d="M3 7.5l4.8 4.2L12 4.5l4.2 7.2L21 7.5 19.2 17.5H4.8Z" fill="currentColor"/><rect x="4.8" y="19" width="14.4" height="2.2" rx="1.1" fill="currentColor"/></svg>';
  function stepFor(price) { return Math.max(RULES.stepMin, Math.ceil((price * RULES.stepPct / 100) / 10) * 10); }
  function minNext(lot) { return lot.count ? lot.price + stepFor(lot.price) : lot.start; }
  // «сьогодні о 16:00» / «завтра о 16:00» / «пн, 28 грудня о 16:00» — у кожного лота свій час
  function closeLong(lot) {
    const t = lotTime(lot);
    const d = C.diffDays(C.today(), lot.closeDate);
    if (d <= 0) return 'сьогодні о ' + t;
    if (d === 1) return 'завтра о ' + t;
    if (d === 2) return 'післязавтра о ' + t;
    return C.fmtDate(lot.closeDate) + ' о ' + t;
  }
  // Таймер: сьогодні — «2г 41хв» до часу закриття (за Києвом), далі «Завтра» / «2 дні»
  function timerFor(lot, today) {
    if (closedNow(lot)) return { text: 'Закрито', hot: true, urgent: true };
    const d = C.diffDays(today, lot.closeDate);
    if (d <= 0) {
      const m = toMin(lotTime(lot)) - toMin(kyivNow().hm);
      if (m <= 0) return { text: 'До ' + lotTime(lot), hot: true, urgent: true };
      const h = Math.floor(m / 60);
      return { text: h ? h + 'г ' + (m % 60) + 'хв' : m + 'хв', hot: true, urgent: m <= 60 };
    }
    if (d === 1) return { text: 'Завтра', hot: false };
    return { text: d + ' ' + plural(d, 'день', 'дні', 'днів'), hot: false };
  }
  function timerPill(lot, today, cls) {
    const t = timerFor(lot, today);
    return '<span class="g-timer au-timer' + (t.hot ? ' is-hot' : '') + (t.urgent ? ' is-urgent' : '') + (cls ? ' ' + cls : '') + '" data-au-cd="' + esc(lot.id) + '" title="Закриття: ' + esc(closeLong(lot)) + '">' +
      UI.icon('clock', 13) + '<span>' + esc(t.text) + '</span></span>';
  }
  function weekStart(date) { return C.addDays(date, -((C.weekday(date) + 6) % 7)); } // понеділок
  // Старі тексти (🪙 340 / 340 🪙) -> «340 Point»
  function fixCoinText(s) {
    return String(s == null ? '' : s)
      .replace(/🪙\s*(\d[\d\s\u00a0\u202f]*\d|\d)/g, function (m, n) { return n + ' Point'; })
      .replace(/(\d)\s*🪙/g, '$1 Point')
      .replace(/\s*🪙\s*/g, ' Point ')
      .replace(/монет(ами|ах|и|а|у)?/gi, 'Point'); // \b не працює з кирилицею
  }

  /* ---------- Стан модуля (Colony.state.modules.auction) ---------- */
  let D = null;
  function defaults() {
    return {
      v: VERSION, seeded: false, seq: 1,
      lots: [],          // відкриті лоти
      results: [],       // закриті лоти (нові спочатку)
      buys: [],          // «Купити зараз»: { id, prize, price, date, reqId, refunded }
      prices: [],        // журнал виграшних цін: { p, v, d } — для підказки «зазвичай виграють за…»
      filter: 'all',
      status: null,      // останній відомий { access, elite } — щоб помітити зміну
      pendingLines: [],  // рядки для наступного «Підсумку дня» (виграші)
    };
  }
  function findLot(id) { return D.lots.find(function (l) { return l.id === id; }) || null; }
  // Скільки в кого має бути в резерві: лідируючі ставки відкритих лотів
  function reserveMap() {
    const need = {};
    D.lots.forEach(function (l) { if (l.count && l.leader) need[l.leader] = (need[l.leader] || 0) + l.price; });
    return need;
  }
  function freeCoins(id) { return C.coins(id) - (reserveMap()[id] || 0); }
  function myFree() { return Math.max(0, Math.min(C.available('me'), freeCoins('me'))); }
  function syncReserves() {
    const need = reserveMap();
    C.OPERATORS.forEach(function (o) {
      const st = C.opState(o.id);
      const want = need[o.id] || 0;
      if (st && st.reserved !== want) C.setReserved(o.id, want);
    });
  }
  function isLeading(l, id) { return !!l.count && l.leader === id; }
  function myBids() { return D.lots.filter(function (l) { return l.myBid > 0; }); }
  function outbidLots() { return myBids().filter(function (l) { return !isLeading(l, 'me'); }); }
  function leadLots() { return D.lots.filter(function (l) { return isLeading(l, 'me'); }); }
  function byClose(a, b) {
    return a.closeDate < b.closeDate ? -1 : a.closeDate > b.closeDate ? 1 : (Number(String(a.id).slice(1)) || 0) - (Number(String(b.id).slice(1)) || 0);
  }

  /* ---------- Допуск ---------- */
  function qualCache() {
    let elite = null;
    const acc = {};
    const q = {
      elite: function (id) { if (!elite) elite = C.eliteIds(); return elite.indexOf(id) >= 0; },
      access: function (id) { if (!(id in acc)) acc[id] = C.access(id).ok; return acc[id]; },
      ok: function (id, lot) { return lot.team ? (C.op(id) || {}).team === lot.team : lot.elite ? q.elite(id) : q.access(id); },
    };
    return q;
  }
  function snapshot() {
    const elite = C.isElite('me');
    const rank = C.rankOf('me');
    return {
      today: auToday(), acc: C.access('me'), elite: elite, rank: rank,
      early: !elite && rank > 0 && rank <= C.ECON.ELITE_TOP, // перші дні сезону: діє топ-10 минулого
      gap: elite ? 0 : C.eliteGap('me'),
      avail: Math.max(0, C.available('me')),
      mine: myBids(), outbid: outbidLots(), lead: leadLots(),
    };
  }
  function accNow(acc) { return Math.floor((acc.avgEff || 0) * 100) + '%'; } // floor: 99,6% — це ще не 100%
  // Чому мені не можна ставити (null — можна). Лот команди — лише її учасникам; старі елітні лоти (без команди) — топ сезону
  function lockFor(lot, x) {
    if (lot && closedNow(lot)) return { label: 'Закрито', text: 'Лот закрився о ' + lotTime(lot) + ' — підбиваємо підсумки.', closed: true };
    if (lot && lot.team) return lot.team === C.MY_TEAM ? null : { label: 'Лише ' + teamName(lot.team), text: 'Цей лот — для команди ' + teamName(lot.team) + '.', team: true };
    if (lot && lot.elite) {
      if (x.elite) return null;
      if (x.early) return { label: '👑 Лише топ-' + topN() + '', text: 'Елітні лоти — для топ-' + topN() + '. Ви #' + x.rank + ', відкриються з 3-го дня сезону.' };
      return { label: '👑 Лише топ-' + topN() + '', text: 'Елітні лоти — для топ-' + topN() + '. До топ-' + topN() + ': ' + P(x.gap) + '.' };
    }
    if (x.acc.ok) return null;
    const label = '🔒 Потрібно ' + accPct() + '';
    if (x.acc.days < x.acc.needDays) return { label: label, text: 'Ставки — від ' + accTxt() + '. Поки змін: ' + x.acc.days + '.' };
    return { label: label, text: 'Ставки — від ' + accTxt() + '. Зараз ' + accNow(x.acc) + '.' };
  }

  /* ---------- Ціни (для підказки) ---------- */
  function logPrice(p, v, d) {
    D.prices.push({ p: p, v: v, d: d });
    if (D.prices.length > MAX_PRICES) D.prices.splice(0, D.prices.length - MAX_PRICES);
  }
  // «Зазвичай виграють за ~N»: 70-й перцентиль останніх 10 виграшних цін
  function recommend(pid) {
    const list = D.prices.filter(function (x) { return x.p === pid; }).map(function (x) { return x.v; }).slice(-10);
    if (list.length < 3) return 0;
    list.sort(function (a, b) { return a - b; });
    return ceil10(list[Math.max(0, Math.ceil(0.7 * list.length) - 1)] + 10);
  }

  /* ---------- Лоти та ставки ботів ---------- */
  function botPool(lot, Q) {
    if (deptMode()) return [];   // спільний відділ: ставлять справжні люди
    return C.OPERATORS.filter(function (o) { return !o.isMe && Q.ok(o.id, lot); });
  }
  function makeBot(lot, id) {
    const t = ltype(lot.prize);
    return { id: id, max: Math.max(lot.start + 20, round10(t.value * rand(0.75, 1.3))), aggr: Math.round(rand(0.6, 1.4) * 100) / 100 };
  }
  function pickBots(lot, Q, n) {
    const have = lot.bots.map(function (b) { return b.id; });
    shuffle(botPool(lot, Q).filter(function (o) { return have.indexOf(o.id) < 0; }))
      .slice(0, Math.max(0, n)).forEach(function (o) { lot.bots.push(makeBot(lot, o.id)); });
  }
  function ensureInterest(lot, Q) {
    const ok = lot.bots.filter(function (b) { return Q.ok(b.id, lot); }).length;
    if (ok < 2 && lot.bots.length < 7) pickBots(lot, Q, Math.min(2 - ok + (Math.random() < 0.4 ? 1 : 0), 7 - lot.bots.length));
  }
  // opt: { time: 'HH:MM', team: 'sokoly' } — час закриття і команда (для лотів команд)
  function newLot(prizeId, closeDate, Q, opt) {
    const o = opt || {};
    const t = ltype(prizeId);
    const lot = {
      id: 'L' + D.seq++, prize: prizeId, elite: !!t.elite, start: t.start, price: t.start,
      leader: null, count: 0, myBid: 0, bids: [], bots: [],
      openDate: C.today(), closeDate: closeDate, closeTime: o.time || regTime(), createdAt: Date.now(),
    };
    if (o.team) lot.team = o.team;
    pickBots(lot, Q, randInt(2, 4));
    return lot;
  }

  function placeBid(lot, id, amount, date, at) {
    const prev = lot.count ? lot.leader : null;
    lot.price = amount;
    lot.leader = id;
    lot.count++;
    lot.bids.push({ who: id, amount: amount, date: date || C.today(), at: at || Date.now() });
    if (lot.bids.length > MAX_BIDS) lot.bids.splice(0, lot.bids.length - MAX_BIDS);
    if (id === 'me') lot.myBid = amount;
    return { lot: lot, who: id, amount: amount, prev: prev };
  }
  // Скільки бот готовий поставити: свій максимум, частка балансу і не більше вільних Point
  function capFor(bot, lot) {
    const pct = lot.elite ? BOT_CAP.elite : BOT_CAP.regular;
    return Math.min(bot.max, Math.floor(C.coins(bot.id) * pct), freeCoins(bot.id));
  }
  function botMove(lot, Q) {
    const min = minNext(lot);
    const cands = lot.bots.filter(function (b) { return b.id !== lot.leader && Q.ok(b.id, lot) && capFor(b, lot) >= min; });
    if (!cands.length) return null;
    const b = weightedPick(cands);
    const cap = Math.floor(capFor(b, lot) / 10) * 10; // круглі суми
    const inc = stepFor(lot.count ? lot.price : lot.start);
    let amt = min;
    const r = Math.random();
    if (r > 0.88) amt += 2 * inc;
    else if (r > 0.6) amt += inc;
    amt = Math.min(cap, Math.max(min, round10(amt)));
    if (amt < min) return null;
    return placeBid(lot, b.id, amt);
  }
  // kind: 'morning' — ранок нового дня; 'entry' — щойно внесено дані (у всіх нові Point)
  function burst(kind) {
    const Q = qualCache();
    const today = C.today();
    const events = [];
    D.lots.forEach(function (lot) {
      ensureInterest(lot, Q);
      const closing = lot.closeDate <= today;
      let tries, p;
      if (kind === 'entry') { tries = closing ? randInt(2, 3) : 1; p = closing ? 0.7 : 0.45; }
      else { tries = 2; p = lot.count ? 0.4 : 0.6; }
      for (let i = 0; i < tries; i++) {
        if (Math.random() > (isLeading(lot, 'me') ? p * 0.85 : p)) continue;
        const ev = botMove(lot, Q);
        if (ev) events.push(ev);
      }
    });
    return events;
  }
  // Лоти, де мене щойно перебили (і я досі не лідер)
  function outbidIn(events) {
    const seen = {}, out = [];
    events.forEach(function (e) {
      if (e.prev !== 'me' || seen[e.lot.id]) return;
      seen[e.lot.id] = 1;
      if (findLot(e.lot.id) && !isLeading(e.lot, 'me')) out.push(e.lot);
    });
    return out;
  }
  function toastBtn(label, attr) { return '<button type="button" class="au-toast-btn" ' + attr + '>' + esc(label) + '</button>'; }
  function notifyOutbid(lots) {
    if (C.role() !== 'operator') return;
    // Лот, відкритий у шторці, сам показує зміну — тост там лише заважав би
    const list = lots.filter(function (l) { return !(sh && sh.kind === 'lot' && sh.id === l.id); });
    if (!list.length) return;
    if (list.length === 1) {
      const l = list[0];
      V.toast('💔 Вас перебили: «' + esc(shortName(l.prize)) + '» — тепер ' + P(l.price) + '. Ваші Point повернулися.' +
        toastBtn('Перебити', 'data-au-rebid="' + esc(l.id) + '"'), 'info', 6500);
    } else {
      V.toast('💔 Вас перебили на ' + list.length + ' лотах. Ваші Point повернулися.' + toastBtn('Мої ставки', 'data-au-mine="1"'), 'info', 6500);
    }
    sfx('whoosh');
    haptic([20, 40, 20]);
  }
  function afterRival(events) {
    syncReserves();
    const out = outbidIn(events);
    C.save();
    C.emit('change');
    notifyOutbid(out);
  }
  function liveTick() {
    if (!D || !D.lots.length) return;
    const today = C.today();
    const lot = weightedPick(D.lots.map(function (l) { return { lot: l, aggr: (l.closeDate <= today ? 2 : 1) * (l.count ? 1 : 0.6) }; })).lot;
    if (isLeading(lot, 'me') && Math.random() < 0.35) return; // даємо шанс утримати лідерство
    const ev = botMove(lot, qualCache());
    if (ev) afterRival([ev]);
  }
  // Після моєї ставки суперник інколи відповідає за 6–16 с
  const reactT = {};
  function scheduleReaction(lot) {
    const id = lot.id;
    clearTimeout(reactT[id]);
    delete reactT[id];
    if (Math.random() > (lot.closeDate <= C.today() ? 0.5 : 0.3)) return;
    reactT[id] = setTimeout(function () {
      delete reactT[id];
      if (!D || C.role() !== 'operator') return;
      const l = findLot(id);
      if (!l || !isLeading(l, 'me')) return;
      const ev = botMove(l, qualCache());
      if (ev) afterRival([ev]);
    }, rand(6, 16) * SEC);
  }

  /* ---------- Мої дії (повертають { ok, msg }) ---------- */
  function fail(msg) { return { ok: false, msg: msg }; }
  function placeMyBid(lotId, amount) {
    const lot = findLot(lotId);
    if (!lot) return fail('Цей лот уже закрито');
    const lock = lockFor(lot, snapshot());
    if (lock) return fail(lock.text);
    if (isLeading(lot, 'me')) return fail('Ви вже лідируєте на цьому лоті');
    const min = minNext(lot);
    amount = Math.floor(num(amount));
    if (!(amount >= min)) return fail('Мінімальна ставка — ' + P(min));
    if (amount > myFree()) return fail('Не вистачає Point: потрібно ' + P(amount));
    if (C.cloud && C.cloud.deptOp) C.cloud.deptOp('bid', { lot: lotId, amount: amount }); // спільний відділ: перевіряє сервер
    placeBid(lot, 'me', amount);
    syncReserves();
    C.save();
    C.emit('change');
    scheduleReaction(lot);
    return { ok: true, amount: amount, lot: lot };
  }
  // Моя покупка: у спільному відділі в кожної є who (хто купив); у демо старі записи без who — мої
  function myBuy(b) { return b.who ? b.who === 'me' : !deptMode(); }
  function boughtThisWeek(prizeId) {
    const wk = weekStart(C.today());
    const mine = function (b) { return myBuy(b) && b.prize === prizeId && !b.refunded && weekStart(b.date) === wk; };
    const n = D.buys.filter(mine).length;
    return n >= RULES.buyWeek ? D.buys.find(mine) || true : null;
  }
  function nextWeek() { return C.addDays(weekStart(C.today()), 7); }
  function doBuy(prizeId) {
    const item = buyItem(prizeId);
    if (!item) return fail('Немає такого призу');
    const p = prize(prizeId);
    const acc = C.access('me');
    if (!acc.ok) return fail('Купувати можна з результатом ≥ ' + accTxt() + '. Зараз — ' + accNow(acc) + '.');
    if (boughtThisWeek(prizeId)) return fail('Цього тижня вже куплено. Знову — з ' + C.fmtDate(nextWeek()) + '.');
    if (C.available('me') < item.price) return fail('Не вистачає Point: потрібно ' + P(item.price));
    // Спільний відділ (оператор): купівлю проводить сервер, тут лише показуємо одразу
    if (C.cloud && C.cloud.deptOp && C.cloud.deptOp('buy', { prize: prizeId })) {
      C.opState('me').coins -= item.price;
      D.buys.unshift({ id: 'B' + D.seq++, prize: prizeId, price: item.price, date: C.today(), reqId: null, refunded: false, who: 'me' });
      C.save(); C.emit('change');
      return { ok: true, price: item.price };
    }
    if (!C.spendCoins('me', item.price, 'Купити зараз: ' + p.title)) return fail('Не вистачає Point: потрібно ' + P(item.price));
    const req = C.requestPrize('me', prizeId, { source: 'auction', note: 'Аукціон · Купити зараз · ' + P(item.price) });
    D.buys.unshift({ id: 'B' + D.seq++, prize: prizeId, price: item.price, date: C.today(), reqId: req.id, refunded: false, who: 'me' });
    if (D.buys.length > 30) D.buys.length = 30;
    C.save();
    C.emit('change');
    return { ok: true, price: item.price };
  }

  /* ---------- Статус допуску / еліти ---------- */
  // Порівнюємо з останнім відомим станом. mode: 'summary' | 'toast' | 'silent'
  function checkStatus(mode) {
    const acc = C.access('me');
    const elite = C.isElite('me');
    const was = D.status || { access: acc.ok, elite: elite };
    const lines = [];
    if (acc.always) { /* ставки — усім, без допуску */ }
    else if (acc.ok && !was.access) lines.push({ icon: '✅', html: '<b>Аукціон відкрито!</b> Ваш результат за ' + shiftsTxt() + ' — ' + C.pct(acc.avgEff) + '.' });
    else if (!acc.ok && was.access) lines.push({ icon: '🔒', html: 'Аукціон на паузі: результат за ' + shiftsTxt() + ' ' + accNow(acc) + ', потрібно ' + accPct() + '. Зроблені ставки діють.' });
    D.status = { access: acc.ok, elite: elite };
    if (mode === 'summary') lines.forEach(function (l) { C.addSummaryLine(l); });
    else if (mode === 'toast' && lines.length && C.role() === 'operator') {
      lines.forEach(function (l, i) { setTimeout(function () { V.toast(l.icon + ' ' + l.html, 'info', 5000); }, 400 + i * 300); });
    }
    return lines;
  }

  /* ---------- Закриття лотів (кожен — у свій час) ---------- */
  function pruneResults(list) {
    let others = 0, mine = 0;
    return list.filter(function (r) { return r.winner === 'me' ? ++mine <= MAX_MY_RESULTS : ++others <= MAX_RESULTS; });
  }
  // hm — котра година (за Києвом); без неї закриваються всі лоти з датою ≤ date (кінець дня)
  function closeLots(date, quiet, hm) {
    const at = hm || '24:00';
    const due = function (l) { return isDue(l, date, at); };
    const closing = D.lots.filter(due);
    if (!closing.length) return [];
    D.lots = D.lots.filter(function (l) { return !due(l); });
    syncReserves(); // резерв за цими лотами звільнено — далі списуємо ціну
    let botReq = false;
    const results = closing.map(function (lot) {
      clearTimeout(reactT[lot.id]); delete reactT[lot.id];
      const title = prize(lot.prize).title;
      const res = {
        id: lot.id, prize: lot.prize, elite: lot.elite, winner: null, price: 0, count: lot.count,
        myBid: lot.myBid, closeDate: lot.closeDate, reqId: null, refunded: false, failed: false,
      };
      if (lot.team) res.team = lot.team;
      if (lot.count && lot.leader) {
        if (C.spendCoins(lot.leader, lot.price, 'Аукціон: ' + title)) { res.winner = lot.leader; res.price = lot.price; } else res.failed = true;
      }
      if (res.winner) {
        const req = C.requestPrize(res.winner, lot.prize, { source: 'auction', note: 'Аукціон · ' + P(res.price), silent: res.winner !== 'me' });
        res.reqId = req.id;
        if (res.winner !== 'me') botReq = true;
        logPrice(lot.prize, res.price, lot.closeDate);
      }
      return res;
    });
    const won = results.filter(function (r) { return r.winner; });
    if (won.length) {
      const mine = won.find(function (r) { return r.winner === 'me'; });
      // Кожен виграш — окремий рядок (з аватаркою переможця в стрічці активності)
      won.forEach(function (r) {
        const w = who(r.winner);
        C.addFeed('🔨', w.short + ' — виграш на аукціоні: «' + shortName(r.prize) + '» за ' + P(r.price), { kind: 'auction', opId: r.winner, team: w.team || null, act: 'Виграш на аукціоні: «' + shortName(r.prize) + '»', val: fmt(r.price) });
        if (r.winner !== 'me' && C.notifyOp) C.notifyOp(r.winner, '🏆', 'Ви виграли «' + shortName(r.prize) + '» за ' + P(r.price) + '. Запит — у керівника.', { title: 'Аукціон', go: 'prizes' });
        if (r.winner === 'me') C.notifyMe('🏆', 'Ви виграли «' + shortName(r.prize) + '» за ' + P(r.price) + '. Запит — у керівника.', { title: 'Аукціон', go: 'prizes', toast: false });
      });
    }
    D.results = pruneResults(results.concat(D.results));
    if (botReq) C.emit('requests');
    if (sh && sh.kind === 'lot' && !findLot(sh.id)) { sh.m.close(); if (!quiet) V.toast('Лот закрито'); }

    const wins = results.filter(function (r) { return r.winner === 'me'; });
    wins.forEach(function (r) {
      D.pendingLines.push({ icon: '🏆', html: 'Ви виграли <b>«' + esc(prize(r.prize).title) + '»</b> за ' + P(r.price) + ' — чекає погодження керівника.' });
    });
    if (!quiet && C.role() === 'operator') {
      if (wins.length) {
        haptic([20, 60, 20, 60, 40]);
        // Екран нагороди (як у великих іграх) — для кожного виграного лота; без ігрового шару — тост
        const shown = wins.map(function (r, i, arr) {
          return reveal({
            eyebrow: 'Лот виграно', art: revealArt(r.prize), title: shortName(r.prize),
            sub: 'За ' + P(r.price) + ' · запит уже в керівника', rarity: rar(r.prize), gender: 'm',
            sound: 'reward', confetti: i === 0, button: i < arr.length - 1 ? 'Далі' : 'Супер!',
          });
        })[0];
        if (!shown) {
          if (!reduceMotion()) V.confetti(140);
          V.toast('🏆 Ви виграли ' + wins.map(function (r) { return '«' + esc(shortName(r.prize)) + '»'; }).join(', ') +
            ' за ' + P(sumArr(wins.map(function (r) { return r.price; }))) + '! Запит — у керівника.' + toastBtn('Мої призи', 'data-au-mine="1"'), 'success', 6500);
        }
      }
      results.filter(function (r) { return r.myBid > 0 && r.winner !== 'me'; }).forEach(function (r) {
        V.toast('«' + esc(shortName(r.prize)) + '» ' + (r.winner ? 'дістався ' + esc(who(r.winner).short) + ' за ' + P(r.price) : 'не розіграно') + '. Ваші Point не списано.', 'info', 4200);
      });
    }
    return results;
  }

  /* ---------- Нові лоти ----------
     Звичайні (перерви, обмін): щоранку RULES.lots штук, закриваються того ж дня о regTime() (16:00).
     Якщо пристрій керівника відкрили вже після 16:00 — сьогодні звичайних лотів не буде.
     Лоти команд (ELITE): по одному на кожну команду й приз на місяць, закриваються teamClose() о teamTime(). */
  function topUp(Q) {
    const today = C.today();
    const lastDay = C.seasonReset().date; // лоти не переходять у новий сезон
    const added = [];
    const k = deptMode() ? kyivNow() : null;
    const late = !!(k && k.date === today && k.hm >= regTime());
    if (D.regDay !== today && !late && today <= lastDay && REGULAR.length) {
      D.regDay = today;
      const recent = D.results.slice(0, 3).map(function (r) { return r.prize; });
      const has = function (p) { return D.lots.some(function (l) { return !l.team && l.prize === p; }); };
      const pickFrom = function (list) {
        let pool = list.filter(function (p) { return !has(p) && recent.indexOf(p) < 0; });
        if (!pool.length) pool = list.filter(function (p) { return !has(p); });
        return pool.length ? V.pick(pool) : null;
      };
      for (let i = 0; i < RULES.lots; i++) {
        const p = pickFrom(REGULAR);
        if (!p) break;
        const lot = newLot(p, today, Q, { time: regTime() });
        D.lots.push(lot);
        added.push(lot);
      }
    }
    ensureTeamLots(Q, added);
    return added;
  }
  function ensureTeamLots(Q, added) {
    if (!ELITE.length || !C.state) return;
    const season = C.state.season, today = C.today();
    if (C.monthKey(today) !== season) return;           // 1-ше число до закриття сезону — ще минулий місяць
    const close = teamClose(season);
    if (today > close) return;
    const k = deptMode() ? kyivNow() : null;
    if (today === close && k && k.date === today && k.hm >= teamTime()) return;
    if (!D.teamMade || D.teamMade.season !== season || !Array.isArray(D.teamMade.keys)) D.teamMade = { season: season, keys: [] };
    C.TEAMS.forEach(function (t) {
      ELITE.forEach(function (p) {
        const key = t.id + ':' + p;
        if (D.teamMade.keys.indexOf(key) >= 0) return;
        D.teamMade.keys.push(key);
        const lot = newLot(p, close, Q, { team: t.id, time: teamTime() });
        D.lots.push(lot);
        if (added) added.push(lot);
      });
    });
  }
  // Спільний відділ (керівник / адмін): закрити лоти, чий час настав. Раз на 30 с
  function autoClose() {
    if (deptMode()) return;   // спільний відділ: лоти закриває сервер (кожне оновлення стану)
    if (!D || !deptMode() || !sharedWriter()) return;
    const k = kyivNow();
    if (!D.lots.some(function (l) { return isDue(l, k.date, k.hm); })) return;
    closeLots(k.date, false, k.hm);
    syncReserves();
    C.save();
    C.emit('change');
  }
  // Адмін змінив час у налаштуваннях — відкриті лоти (крім посунутих вручну) переходять на новий
  function retimeLots() {
    if (!D || !sharedWriter()) return false;
    let ch = false;
    D.lots.forEach(function (l) {
      if (l.custom || !HM.test(l.closeTime || '')) return;
      const t = l.team ? teamTime() : regTime();
      const d = l.team ? teamClose(C.state.season) : l.closeDate;
      if (l.closeTime !== t || l.closeDate !== d) { l.closeTime = t; l.closeDate = d; ch = true; }
    });
    return ch;
  }

  /* ---------- Повернення Point, якщо керівник відхилив запит ---------- */
  // Спільний відділ: закривають лоти й повертають Point лише керівники (у них повний запис стану)
  function sharedWriter() { return !(C.isDept && C.isDept()) || !!(C.cloud && C.cloud.isWriter && C.cloud.isWriter()); }
  function checkRefunds() {
    if (!sharedWriter()) return;
    const declined = C.requests({ status: 'declined' });
    if (!declined.length) return;
    const map = {};
    D.results.forEach(function (r) { if (r.reqId && !r.refunded && r.winner) map[r.reqId] = { rec: r, opId: r.winner }; });
    D.buys.forEach(function (b) { if (b.reqId && !b.refunded) map[b.reqId] = { rec: b, opId: b.who || 'me' }; });
    declined.forEach(function (req) {
      const m = map[req.id];
      if (!m || !C.op(m.opId)) return;
      m.rec.refunded = true;
      C.addCoins(m.opId, m.rec.price, 'Повернення: керівник відхилив «' + req.title + '»');
      if (m.opId !== 'me' && C.notifyOp) C.notifyOp(m.opId, '↩️', P(m.rec.price) + ' повернуто: керівник відхилив «' + req.title + '»', { title: 'Повернення Point', go: 'wallet' });
      if (m.opId === 'me') {
        V.toast('+' + P(m.rec.price) + ' повернуто: керівник відхилив «' + esc(req.title) + '»', 'coin', 4200);
        C.notifyMe('↩️', P(m.rec.price) + ' повернуто: керівник відхилив «' + req.title + '»', { title: 'Повернення Point', go: 'wallet', toast: false });
      }
    });
  }

  /* ---------- Стартові дані (вт, 17 листопада) ---------- */
  function seedPrices() {
    const r = V.rng('au-prices-v2');
    const today = C.today();
    Object.keys(LOT_TYPES).forEach(function (pid) {
      const t = LOT_TYPES[pid];
      const n = 5 + Math.floor(r() * 3);
      for (let i = 0; i < n; i++) {
        const d = C.addDays(today, -26 + Math.round((i * 20) / n) + Math.floor(r() * 2));
        logPrice(pid, Math.max(t.start, round10(t.value * (0.72 + r() * 0.42))), d);
      }
    });
  }
  function seed() {
    const Q = qualCache();
    const today = C.today();
    const now = Date.now();
    seedPrices();
    // Я лідирую на «+30 хв», а на «Обміні досвідом» мене перебили (усі звичайні лоти — до 16:00 сьогодні)
    const PLAN = [
      { prize: 'break30', open: 0, close: 0, bids: ['b', 'me', 'b', 'me'] },
      { prize: 'exchange', open: 0, close: 0, bids: ['b', 'me', 'b'] },
      { prize: 'break60', open: 0, close: 0, bids: ['b'] },
    ];
    D.regDay = today;
    PLAN.forEach(function (p, li) {
      const lot = newLot(p.prize, C.addDays(today, p.close), Q);
      lot.openDate = C.addDays(today, p.open);
      lot.createdAt = now - 3600e3 * (2 + li);
      const span = Math.max(0, C.diffDays(lot.openDate, C.yesterday()));
      const n = p.bids.length;
      p.bids.forEach(function (w, i) {
        const min = minNext(lot);
        const date = C.addDays(lot.openDate, Math.min(span, Math.floor((i * (span + 1)) / Math.max(1, n))));
        const at = now - (n - i) * randInt(40, 110) * 60e3 - li * 7 * 60e3;
        if (w === 'me') {
          if (freeCoins('me') - min >= 100) placeBid(lot, 'me', min, date, at);
          return;
        }
        let cands = lot.bots.filter(function (b) { return b.id !== lot.leader && Q.ok(b.id, lot) && capFor(b, lot) >= min; });
        if (!cands.length) {
          pickBots(lot, Q, 3);
          cands = lot.bots.filter(function (b) { return b.id !== lot.leader && Q.ok(b.id, lot) && capFor(b, lot) >= min; });
        }
        if (cands.length) placeBid(lot, V.pick(cands).id, min, date, at);
      });
      D.lots.push(lot);
    });
    // Лоти команд (до 28-го): на лоті моєї команди вже є дві ставки колег
    ensureTeamLots(Q, null);
    D.lots.filter(function (l) { return l.team === C.MY_TEAM; }).slice(0, 1).forEach(function (l) { botMove(l, Q); botMove(l, Q); });

    // Минулі результати
    const accPool = botPool({}, Q);
    const elitePool = botPool({ elite: true }, Q);
    const PAST = [
      { prize: 'break45', d: -1, w: 'bot', price: 150, my: 130, count: 6 },
      { prize: 'break20', d: -1, w: 'me', price: 70, my: 70, count: 3 },
      { prize: 'break30', d: -3, w: 'bot', price: 110, my: 0, count: 5 },
      { prize: 'exchange', d: -4, w: 'bot', price: 120, my: 0, count: 4 },
      { prize: 'break60', d: -5, w: null, price: 0, my: 0, count: 0 },
    ];
    PAST.slice().reverse().forEach(function (p) { if (p.w) logPrice(p.prize, p.price, C.addDays(today, p.d)); });
    PAST.forEach(function (p) {
      const pool = p.w === 'elite' ? elitePool : accPool;
      const winner = p.w === 'me' ? 'me' : p.w && pool.length ? V.pick(pool).id : null;
      const res = {
        id: 'L' + D.seq++, prize: p.prize, elite: !!ltype(p.prize).elite, winner: winner, price: winner ? p.price : 0,
        count: winner ? p.count : 0, myBid: p.my, closeDate: C.addDays(today, p.d), reqId: null, refunded: false, failed: false,
      };
      if (winner === 'me') {
        // Point уже враховано в стартовому балансі; запит ще чекає керівника
        const req = C.requestPrize('me', p.prize, { source: 'auction', note: 'Аукціон · ' + P(p.price), silent: true });
        req.date = res.closeDate;
        res.reqId = req.id;
      }
      D.results.push(res);
    });
  }

  /* ---------- Нормалізація збереженого стану (старі версії, пошкоджені поля) ----------
     v1/v2 мали автоставку, таємний лот, обране, розклад, вкладки — тут їх прибираємо без втрат:
     таємний лот стає звичайним (лідер — найвища таємна ставка), автоставка просто вимикається. */
  function normBids(list, today) {
    return (Array.isArray(list) ? list : []).filter(function (b) { return b && C.op(b.who) && num(b.amount) > 0; })
      .map(function (b) { return { who: b.who, amount: num(b.amount), date: isoOr(b.date, today), at: num(b.at) || Date.now() }; });
  }
  function normLot(l) {
    if (!l || typeof l !== 'object' || !LOT_TYPES[l.prize]) return null;
    const t = ltype(l.prize);
    const today = C.today();
    if (typeof l.id !== 'string' || !l.id) l.id = 'L' + D.seq++;
    l.elite = !!t.elite;
    l.start = num(l.start) > 0 ? num(l.start) : t.start;
    l.bots = (Array.isArray(l.bots) ? l.bots : []).filter(function (b) { return b && C.op(b.id) && !C.op(b.id).isMe; })
      .map(function (b) { return { id: b.id, max: num(b.max) || round10(t.value), aggr: num(b.aggr) || 1 }; });
    if (l.sealed) {
      const sb = l.sealedBids && typeof l.sealedBids === 'object' ? l.sealedBids : {};
      const arr = Object.keys(sb).filter(function (id) { return C.op(id) && sb[id] && num(sb[id].a) > 0; })
        .map(function (id) { return { who: id, amount: num(sb[id].a), date: isoOr(sb[id].date, today), at: num(sb[id].at) || Date.now() }; })
        .sort(function (a, b) { return a.amount - b.amount || b.at - a.at; }); // остання — найвища (за рівності — раніша)
      l.bids = arr;
      const top = arr[arr.length - 1];
      l.leader = top ? top.who : null;
      l.price = top ? top.amount : l.start;
      l.count = arr.length;
      l.myBid = sb.me ? Math.max(0, num(sb.me.a)) : 0;
    } else {
      l.bids = normBids(l.bids, today);
      l.price = num(l.price) > 0 ? num(l.price) : l.start;
      l.count = Math.max(0, Math.floor(num(l.count)));
      if (l.leader && !C.op(l.leader)) l.leader = null;
      if (!l.leader || !l.count) { l.leader = null; l.count = 0; l.price = l.start; }
      l.myBid = Math.max(0, num(l.myBid));
    }
    delete l.sealed; delete l.sealedBids; delete l.auto;
    if (l.closeTime && !HM.test(l.closeTime)) delete l.closeTime;
    if (l.team && !C.TEAMS.some(function (t) { return t.id === l.team; })) delete l.team;
    if (l.custom !== undefined) l.custom = !!l.custom;
    l.closeDate = isoOr(l.closeDate, today);
    l.openDate = isoOr(l.openDate, today);
    return l;
  }
  function normalize(migrated) {
    ['lots', 'results', 'buys', 'pendingLines', 'prices'].forEach(function (k) { if (!Array.isArray(D[k])) D[k] = []; });
    ['watch', 'autoLog', 'sealedWeek', 'tab', 'hist', 'day', 'unlock'].forEach(function (k) { delete D[k]; });
    if (typeof D.seq !== 'number' || !isFinite(D.seq)) D.seq = 100;
    if (FILTER_IDS.indexOf(D.filter) < 0) D.filter = 'all';
    if (D.status && (typeof D.status !== 'object' || Array.isArray(D.status))) D.status = null;
    const today = C.today();
    D.lots = D.lots.map(normLot).filter(Boolean);
    D.results = D.results.filter(function (r) { return r && typeof r === 'object' && r.prize; }).map(function (r) {
      r.id = r.id || 'L' + D.seq++;
      r.elite = !!r.elite;
      r.winner = r.winner && C.op(r.winner) ? r.winner : null;
      r.price = num(r.price); r.count = num(r.count); r.myBid = num(r.myBid);
      r.closeDate = isoOr(r.closeDate, today);
      delete r.reveal; delete r.sealed;
      return r;
    });
    D.buys = D.buys.filter(function (b) { return b && typeof b === 'object' && b.prize; }).map(function (b) {
      b.price = num(b.price); b.date = isoOr(b.date, today); return b;
    });
    D.prices = D.prices.filter(function (x) { return x && LOT_TYPES[x.p] && num(x.v) > 0 && typeof x.d === 'string'; })
      .map(function (x) { return { p: x.p, v: num(x.v), d: x.d }; });
    D.pendingLines = D.pendingLines.filter(function (l) { return l && l.html; })
      .map(function (l) { return { icon: l.icon || '🔨', html: fixCoinText(l.html) }; });
    if (migrated) {
      // Старі записи модуля в ядрі (нотатки запитів, стрічка) — теж у Point
      C.requests({}).forEach(function (r) { if (r.source === 'auction' || /^Аукціон/.test(r.note || '')) r.note = fixCoinText(r.note); });
      C.feed({ kind: 'auction' }).forEach(function (f) { f.text = fixCoinText(f.text); });
    }
  }

  /* ==========================================================
     UI: екран — як подієва вітрина в мобільних іграх:
     «Лот дня» з променями, картки-колекційки з рамкою рідкості (g-card), таймери-пілюлі,
     цінник із монетою, кнопка дії на картці, чіткий стан «закрито» (замок + прогрес до вимоги).
     Ставити й купувати — лише в шторці (кнопка на картці відкриває її).
     ========================================================== */
  let root = null;
  let visible = false;
  let lastAvail = null;
  let bumpLot = null, bumpAt = 0; // лот, на який щойно поставили, — одноразова анімація картки
  const STAR = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5L2.5 9.3l6.6-.8Z" fill="currentColor"/></svg>';

  function headHtml(x) {
    return '<div class="au-head">' +
      '<div class="au-head-txt"><div class="k-eyebrow">Обмін балів</div><h1 class="k-page-title au-title g-title g-title-gold">Аукціон</h1></div>' +
    '</div>';   // баланс — у верхній панелі гри (C.hudTarget)
  }

  /* ---------- Допуск: «поділки» останніх 5 змін + прогрес до 100% ---------- */
  function accStats() {
    const n = (C.ECON && C.ECON.ACCESS_DAYS) || 5;
    let h = [];
    try { h = (C.opState('me').hist || []).slice(-n); } catch (e) { h = []; }
    return { n: n, h: h, ok: h.filter(function (e) { return (e.eff || 0) >= accEff(); }).length };
  }
  function pipsHtml(st) {
    let s = '';
    for (let i = 0; i < st.n; i++) {
      const e = st.h[i];
      if (!e) { s += '<i class="au-pip"></i>'; continue; }
      s += '<i class="au-pip ' + ((e.eff || 0) >= accEff() ? 'is-ok' : 'is-low') + '" title="' + esc(C.fmtDate(e.d, { weekday: false }) + ': ' + Math.floor((e.eff || 0) * 100) + '%') + '"></i>';
    }
    return '<span class="au-pips" aria-hidden="true">' + s + '</span>';
  }
  function accRow(o) {
    return '<div class="au-acc ' + o.cls + '">' +
      '<span class="au-acc-ico' + (o.emb ? ' is-emb' : '') + '" aria-hidden="true">' + o.ico + '</span>' +
      '<span class="au-acc-main"><b>' + esc(o.title) + '</b><span class="au-acc-sub">' + o.sub + '</span>' + (o.bar != null ? '<span class="au-acc-bar"><i style="width:' + o.bar + '%"></i></span>' : '') + '</span>' +
      (o.val ? '<span class="au-acc-val"><b>' + esc(o.val) + '</b>' + (o.small ? '<small>' + esc(o.small) + '</small>' : '') + '</span>' : '') +
    '</div>';
  }
  function accessHtml(x) {
    const st = accStats();
    const pct = Math.floor((x.acc.avgEff || 0) * 100);
    const pips = pipsHtml(st);
    const okTxt = '<span>' + st.ok + ' з ' + st.n + ' змін ≥ ' + accPct() + '</span>';
    let a;
    // Ставки — усім (без відсотків від норми): лише рядок балансу
    if (x.acc.always) a = accRow({ cls: 'is-ok', ico: UI.icon('check', 22), title: 'Ставки — для всіх', sub: '<span>Перерви й обмін — до ' + esc(regTime()) + ' того ж дня</span>', val: P(x.avail), small: 'вільно' });
    else if (x.acc.ok) a = accRow({ cls: 'is-ok', ico: UI.icon('check', 22), title: 'Ставки відкрито', sub: pips + okTxt, val: C.pct(x.acc.avgEff), small: 'середнє' });
    else if (x.acc.days < x.acc.needDays) {
      a = accRow({ cls: 'is-no', ico: UI.icon('lock', 22), title: 'Ставки закрито', sub: pips + '<span>Потрібно від ' + x.acc.needDays + ' змін · є ' + x.acc.days + '</span>',
        bar: Math.round(100 * x.acc.days / x.acc.needDays), val: x.acc.days + ' з ' + x.acc.needDays, small: 'змін' });
    } else {
      a = accRow({ cls: 'is-no', ico: UI.icon('lock', 22), title: 'Ставки — від ' + accPct(), sub: pips + okTxt,
        bar: Math.min(100, Math.round(pct / (accEff() * 100) * 100)), val: pct + '%', small: 'з ' + accPct() });
    }
    const ico = emb('me', 50) || CROWN;
    const tl = D.lots.filter(function (l) { return l.team === C.MY_TEAM; });
    const tc = tl.length ? tl.slice().sort(byClose)[0] : null;
    const b = accRow({ cls: 'is-ok is-elite', ico: ico, emb: true, title: 'Лоти команди ' + esc(teamName(C.MY_TEAM)),
      sub: '<span>' + (tc ? '«Місяць без змін» · до ' + esc(closeLong(tc)) : 'Наступні — на початку місяця') + '</span>', val: String(tl.length), small: plural(tl.length, 'лот', 'лоти', 'лотів') });
    return '<div class="k-card au-access">' + a + b + '</div>';
  }
  function filtersHtml(x) {
    const out = x.outbid.length;
    return '<div class="k-filters au-filters" role="group" aria-label="Які лоти показати">' + FILTERS.map(function (f) {
      return '<button type="button" class="k-filter" data-au-filter="' + f[0] + '" aria-pressed="' + (D.filter === f[0]) + '">' + esc(f[1]) +
        (f[0] === 'my' && out ? '<span class="au-fcount" aria-label="перебили: ' + out + '">' + out + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }
  function wonList() {
    const reqs = {};
    C.requests({ opId: 'me' }).forEach(function (r) { reqs[r.id] = r; });
    const list = [];
    D.results.forEach(function (r) { if (r.winner === 'me') list.push({ prize: r.prize, price: r.price, date: r.closeDate, req: reqs[r.reqId] || null, refunded: r.refunded, buy: false }); });
    D.buys.forEach(function (b) { if (myBuy(b)) list.push({ prize: b.prize, price: b.price, date: b.date, req: reqs[b.reqId] || null, refunded: b.refunded, buy: true }); });
    return list.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  }
  // «Мої ставки»: лічильники-чипи (лідер / перебили / призи)
  function summaryHtml(x) {
    const n = x.mine.length, k = x.lead.length, out = x.outbid.length;
    const won = wonList().length;
    const st = [];
    if (out) st.push('<span class="au-st is-out">' + UI.icon('flame', 13) + 'Перебили: ' + out + '</span>');
    if (k) st.push('<span class="au-st is-lead">' + UI.icon('check', 13) + 'Лідер: ' + k + '</span>');
    if (won) st.push('<span class="au-st is-won">' + UI.icon('trophy', 13) + 'Призи: ' + won + '</span>');
    if (!st.length) st.push('<span class="au-st">Ставок ще немає</span>');
    const isMy = D.filter === 'my';
    return '<button type="button" class="k-card au-sum' + (out ? ' has-out' : '') + '" data-au-filter="my"' + (isMy ? ' aria-current="true"' : '') + '>' +
      '<span class="au-sum-ico" aria-hidden="true">' + UI.icon('gavel', 24) + (out ? '<span class="g-pip">' + out + '</span>' : '') + '</span>' +
      '<span class="au-sum-txt"><b>' + esc('Мої ставки' + (n ? ' · ' + n : '')) + '</b><span class="au-sum-stats">' + st.join('') + '</span></span>' +
      (isMy ? '' : '<span class="au-sum-go" aria-hidden="true">' + UI.icon('chevronR', 20) + '</span>') +
    '</button>';
  }

  /* ---------- Картки лотів ---------- */
  function lineTxt(t) { return '<span class="au-line-txt">' + esc(t) + '</span>'; }
  function lineIco(name) { return '<span class="au-line-ico">' + UI.icon(name, 13) + '</span>'; }
  // Цінник: монета + сума, підпис праворуч
  function tagHtml(label, price, cls) {
    return '<div class="au-tag' + (cls ? ' ' + cls : '') + '"><span class="au-tag-val">' + UI.coin(true) + '<b>' + fmt(price) + '</b></span>' +
      '<span class="au-tag-lbl">' + esc(label) + '</span></div>';
  }
  function lockBadge(text, label) {
    return '<span class="au-lock" role="img" aria-label="' + esc(label) + '">' + UI.icon('lock', 14) + '<b>' + esc(text) + '</b></span>';
  }
  function card(o) {
    const r = rar(o.prize);
    const shine = !o.locked && !o.done && RANK[r] >= 3;
    return '<div class="au-card g-card g-r-' + r + (shine ? ' g-shine' : '') + o.cls + '" data-au-open="' + esc(o.id) + '">' +
      (o.ribbon ? '<span class="au-ribbon" role="img" aria-label="' + esc(o.ribbonLabel) + '">' + esc(o.ribbon) + '</span>' : '') +
      '<div class="au-art">' +
        '<div class="au-top">' + o.tl + (o.tr || '') + '</div>' +
        '<span class="au-pic">' + pic(o.prize, 112) + '</span>' +
        (o.lock ? lockBadge(o.lock, o.lockLabel) : '') +
        '<span class="g-rarity au-rar">' + esc(rarLabel(r)) + '</span>' +
      '</div>' +
      '<div class="au-body">' +
        '<h3 class="au-name">' + esc(o.name) + '</h3>' +
        '<div class="au-line' + (o.lineCls ? ' ' + o.lineCls : '') + '">' + o.line + '</div>' +
        tagHtml(o.priceLbl, o.price) +
        '<button type="button" class="g-play au-cta' + (o.ctaCls ? ' ' + o.ctaCls : '') + '" data-au-open="' + esc(o.id) + '" aria-label="' + esc(o.ctaAria) + '">' + o.cta + '</button>' +
      '</div>' +
    '</div>';
  }
  function lotState(lot, x) {
    const lock = lockFor(lot, x);
    const lead = isLeading(lot, 'me');
    return { lock: lock, lead: lead, out: !lead && lot.myBid > 0 };
  }
  // Кнопка дії: ставка / перебити / лідер / замок
  // Короткий текст замка на картці
  function lockShort(lot, lock) { return lock.closed ? 'Закрито' : lock.team ? teamName(lot.team) : lot.elite ? 'Топ-' + topN() : accPct(); }
  function ctaFor(s, lot, big) {
    const elite = !!lot.elite;
    if (s.lock && s.lock.closed) return { html: UI.icon('clock', 16) + 'Закрито', cls: 'au-cta-lock', aria: 'Лот закрито' };
    if (s.lock && s.lock.team) return { html: UI.icon('lock', 16) + esc(teamName(lot.team)), cls: 'au-cta-lock', aria: s.lock.label };
    if (s.lock) return { html: (elite ? CROWN : UI.icon('lock', 16)) + (elite ? (big ? 'Лише топ-' + topN() + '' : 'Топ-' + topN() + '') : (big ? 'Потрібно ' + accPct() + '' : accPct())), cls: 'au-cta-lock', aria: s.lock.label };
    if (s.lead) return { html: UI.icon('check', 16) + (big ? 'Ви лідер' : 'Лідер'), cls: 'g-play-green', aria: 'Ви лідер' };
    if (s.out) return { html: big ? 'Перебити ставку' : 'Перебити', cls: 'au-cta-hot' + (big ? ' g-play-pulse' : ''), aria: 'Перебити ставку' };
    return { html: big ? 'Зробити ставку' : 'Ставка', cls: big ? 'g-play-pulse' : '', aria: 'Зробити ставку' };
  }
  function lotCard(lot, x) {
    const s = lotState(lot, x);
    const cta = ctaFor(s, lot, false);
    let line, lineCls = '';
    if (!lot.count) { line = lineTxt('Ставок немає'); lineCls = 'is-none'; }
    else {
      // Аватар — завжди поточного лідера; текст — мій стан або його імʼя
      line = ava(lot.leader, 22) + lineTxt(s.lead ? 'Ви лідер' : s.out ? 'Перебили' : who(lot.leader).short);
      lineCls = s.lead ? 'is-lead' : s.out ? 'is-out' : '';
    }
    const name = shortName(lot.prize);
    return card({
      id: lot.id, prize: lot.prize, locked: !!s.lock,
      cls: (lot.elite ? ' is-elite' : '') + (s.lock ? ' is-locked' : '') + (s.lead ? ' is-lead' : '') + (s.out ? ' is-out' : '') + (x.bump === lot.id ? ' is-bumped' : ''),
      tl: timerPill(lot, x.today),
      tr: lot.elite ? '<span class="au-crown" role="img" aria-label="' + esc(lot.team ? 'Лот команди ' + teamName(lot.team) : 'Елітний лот — лише топ-' + topN()) + '">' + CROWN + '</span>' : '',
      ribbon: x.hot === lot.id ? 'Хіт' : '', ribbonLabel: 'Найбільше ставок',
      lock: s.lock ? lockShort(lot, s.lock) : '', lockLabel: s.lock ? s.lock.label : '',
      name: name, line: line, lineCls: lineCls,
      priceLbl: lot.count ? 'ставка' : 'старт', price: lot.price,
      cta: cta.html, ctaCls: cta.cls, ctaAria: cta.aria + ': ' + name,
    });
  }
  function buyCard(item, x) {
    const bought = boughtThisWeek(item.prize);
    const lock = !x.acc.ok && !bought;
    const name = shortName(item.prize);
    return card({
      id: 'buy:' + item.prize, prize: item.prize, locked: lock, done: !!bought,
      cls: ' is-buy' + (bought ? ' is-done' : '') + (lock ? ' is-locked' : ''),
      tl: '<span class="g-timer au-timer is-buy">' + UI.icon('sparkle', 13) + '<span>Одразу</span></span>',
      lock: lock ? accPct() : '', lockLabel: 'Потрібен результат ' + accPct(),
      name: name,
      line: bought ? lineIco('check') + lineTxt('Куплено') : lineIco('flame') + lineTxt('Без торгів'),
      lineCls: bought ? 'is-lead' : '',
      priceLbl: 'ціна', price: item.price,
      cta: bought ? UI.icon('check', 16) + 'Готово' : lock ? UI.icon('lock', 16) + accPct() : 'Купити',
      ctaCls: bought ? 'au-cta-done' : lock ? 'au-cta-lock' : '',
      ctaAria: (bought ? 'Куплено' : lock ? 'Потрібен результат ' + accPct() : 'Купити') + ': ' + name,
    });
  }
  // «Лот дня»: найрідкісніший лот, на який мені можна ставити (за рівності — той, що закривається раніше)
  function heroLot(x) {
    const all = shownLots();
    if (D.filter !== 'all' || all.length < 2) return null;
    let best = null, bs = -1;
    all.sort(byClose).forEach(function (l) {
      const sc = (lockFor(l, x) ? 0 : 100) + (RANK[rar(l.prize)] || 1) * 10;
      if (sc > bs) { bs = sc; best = l; }
    });
    return best;
  }
  function heroHtml(lot, x) {
    const s = lotState(lot, x);
    const r = rar(lot.prize);
    const cta = ctaFor(s, lot, true);
    const name = shortName(lot.prize);
    const lead = lot.count
      ? ava(lot.leader, 30, true) + '<span class="au-hc-who">' + (s.lead ? '<b>Ви лідер</b>' : s.out ? '<b class="is-out">Вас перебили</b>' : esc(who(lot.leader).short)) + '</span>' + emb(lot.leader, 20)
      : '<span class="au-hc-who is-none">Ставок ще немає</span>';
    return '<div class="au-hc g-card g-r-' + r + (s.lock ? ' is-locked' : ' g-shine') + (x.bump === lot.id ? ' is-bumped' : '') + '" data-au-open="' + esc(lot.id) + '">' +
      '<div class="au-hc-fx" aria-hidden="true"><div class="g-rays"></div></div>' +
      '<div class="au-hc-head"><span class="au-hc-eyebrow">' + STAR + (lot.team ? 'Лот команди' : 'Лот дня') + '</span>' + timerPill(lot, x.today) + '</div>' +
      '<div class="au-hc-main">' +
        '<span class="au-hc-pic">' + pic(lot.prize, 150) + (s.lock ? lockBadge(lockShort(lot, s.lock), s.lock.label) : '') + '</span>' +
        '<div class="au-hc-info">' +
          '<span class="g-rarity">' + esc(rarLabel(r)) + '</span>' +
          '<h2 class="au-hc-name">' + esc(name) + '</h2>' +
          '<div class="au-hc-lead">' + lead + '</div>' +
          tagHtml(lot.count ? 'ставка' : 'старт', lot.price, 'au-tag-lg') +
        '</div>' +
      '</div>' +
      '<button type="button" class="g-play au-hc-cta ' + cta.cls + '" data-au-open="' + esc(lot.id) + '" aria-label="' + esc(cta.aria + ': ' + name) + '">' + cta.html + '</button>' +
    '</div>';
  }
  function hotLot() {
    let best = null;
    shownLots().forEach(function (l) { if (!l.elite && l.count >= 3 && (!best || l.count > best.count)) best = l; });
    return best ? best.id : null;
  }
  function filterKind(prizeId, elite, filter) {
    if (filter === 'breaks') return prize(prizeId).kind === 'break';
    if (filter === 'exchange') return prize(prizeId).kind === 'exchange';
    if (filter === 'elite') return !!elite;
    return true;
  }
  // Лоти, що закрилися сьогодні (звичайні + моєї команди): лишаються на вітрині з переможцем до 00:00
  function doneToday(x, filter) {
    if (filter === 'my') return [];
    return D.results.filter(function (r) {
      return r.closeDate === x.today && (!r.team || r.team === C.MY_TEAM) && filterKind(r.prize, r.elite, filter);
    });
  }
  function doneCard(r) {
    const name = shortName(r.prize);
    const mine = r.winner === 'me';
    const line = r.winner ? ava(r.winner, 22) + lineTxt(mine ? 'Ви виграли' : who(r.winner).short) : lineTxt('Ставок не було');
    return card({
      id: 'res:' + r.id, prize: r.prize, locked: false, done: true,
      cls: ' is-done is-closed' + (r.elite ? ' is-elite' : '') + (mine ? ' is-lead' : ''),
      tl: '<span class="g-timer au-timer is-done">' + UI.icon('check', 13) + '<span>Завершено' + (r.closeTime ? ' о ' + esc(r.closeTime) : '') + '</span></span>',
      tr: '',
      name: name, line: line, lineCls: mine ? 'is-lead' : r.winner ? '' : 'is-none',
      priceLbl: r.winner ? 'виграш' : 'старт', price: r.winner ? r.price : ltype(r.prize).start,
      cta: mine ? UI.icon('trophy', 16) + 'Ваш приз' : UI.icon('check', 16) + 'Завершено',
      ctaCls: 'au-cta-done', ctaAria: 'Лот завершено: ' + name,
    });
  }
  function lotsFor(filter) {
    const lots = shownLots().sort(byClose);
    if (filter === 'breaks') return lots.filter(function (l) { return prize(l.prize).kind === 'break'; });
    if (filter === 'exchange') return lots.filter(function (l) { return prize(l.prize).kind === 'exchange'; });
    if (filter === 'elite') return lots.filter(function (l) { return l.elite; });
    if (filter === 'my') {
      return lots.filter(function (l) { return l.myBid > 0; })
        .sort(function (a, b) { return (isLeading(a, 'me') ? 1 : 0) - (isLeading(b, 'me') ? 1 : 0) || byClose(a, b); });
    }
    return lots;
  }
  function wonHtml() {
    const list = wonList().slice(0, 12);
    if (!list.length) return '';
    const rows = list.map(function (w) {
      const st = w.req ? w.req.status : 'pending';
      const chip = st === 'approved' ? '<span class="k-chip k-chip-success">Погоджено</span>'
        : st === 'declined' ? '<span class="k-chip k-chip-danger">' + (w.refunded ? 'Point повернуто' : 'Відхилено') + '</span>'
        : '<span class="k-chip k-chip-warn">У керівника</span>';
      return '<div class="k-row au-won-row" title="' + esc((w.buy ? 'Куплено ' : 'Виграно ') + C.fmtDate(w.date)) + '">' +
        '<span class="au-won-pic g-r-' + rar(w.prize) + '">' + pic(w.prize, 48) + '</span>' +
        '<div class="k-row-main"><div class="k-row-title">' + esc(shortName(w.prize)) + '</div>' +
        '<div class="au-won-st">' + chip + '<span class="au-won-price">' + UI.coin(true) + fmt(w.price) + '</span></div></div></div>';
    }).join('');
    return '<div class="au-won"><div class="k-section-head"><h2>Мої призи</h2><span class="k-sub">' + list.length + '</span></div>' +
      '<div class="k-card k-card-tight"><div class="k-list">' + rows + '</div></div></div>';
  }
  function emptyHtml(icon, text, btn) {
    return '<div class="k-card au-empty"><div class="k-empty"><div class="k-empty-ico">' + icon + '</div><div>' + esc(text) + '</div>' +
      (btn ? '<button type="button" class="k-btn k-btn-ghost au-empty-btn" ' + btn.attr + '>' + esc(btn.label) + '</button>' : '') + '</div></div>';
  }
  function secHead(title, sub) {
    return '<div class="k-section-head au-sec"><h2>' + esc(title) + '</h2>' + (sub ? '<span class="k-sub">' + esc(sub) + '</span>' : '') + '</div>';
  }
  function bodyHtml(x) {
    const f = D.filter;
    const hero = heroLot(x);
    const lots = lotsFor(f).filter(function (l) { return !hero || l.id !== hero.id; });
    const buys = f === 'all' || f === 'breaks' ? BUY_NOW : [];
    const done = doneToday(x, f);
    let html = '';
    if (hero) html += heroHtml(hero, x);
    if (lots.length) {
      if (buys.length || done.length) html += secHead(hero ? 'Інші лоти' : 'Лоти', String(lots.length));
      html += '<div class="au-grid">' + lots.map(function (l) { return lotCard(l, x); }).join('') + '</div>';
    }
    if (done.length) {
      html += secHead('Завершені сьогодні', 'нові — о 00:00') + '<div class="au-grid">' + done.map(doneCard).join('') + '</div>';
    } else if (!lots.length && !hero) {
      if (f === 'my') html += emptyHtml(UI.icon('gavel', 40), 'Ставок ще немає', { label: 'До лотів', attr: 'data-au-filter="all"' });
      else if (!buys.length) html += emptyHtml(UI.icon('gift', 40), 'Таких лотів зараз немає', { label: 'Усі лоти', attr: 'data-au-filter="all"' });
    }
    if (buys.length) html += secHead('Купити зараз', buyLimitTxt()) + '<div class="au-grid">' + buys.map(function (b) { return buyCard(b, x); }).join('') + '</div>';
    if (f === 'my') html += wonHtml();
    else html += '<p class="au-note">Виграє найвища ставка. Перерви й обмін — до ' + esc(regTime()) + ' того ж дня; лоти команди — до ' +
      esc(C.fmtDate(teamClose(C.state.season), { weekday: false })) + ' о ' + esc(teamTime()) + ' (за Києвом).</p>';
    return html;
  }
  function render() {
    if (!root || !D) return;
    const x = snapshot();
    x.bump = bumpLot && Date.now() - bumpAt < 2500 ? bumpLot : null;
    bumpLot = null;
    x.hot = hotLot();
    const fl = root.querySelector('.au-filters');
    const sl = fl ? fl.scrollLeft : 0;
    root.innerHTML = '<div class="au-root">' + headHtml(x) + accessHtml(x) + filtersHtml(x) + summaryHtml(x) + bodyHtml(x) + '</div>';
    const nf = root.querySelector('.au-filters');
    if (nf && sl) nf.scrollLeft = sl;
    if (lastAvail != null && lastAvail !== x.avail) V.bump(hudPill());
    lastAvail = x.avail;
  }
  // Таймери на картках: оновлюємо лише текст (раз на 30 с, поки вкладка видима)
  let cdT = null;
  function tickCd() {
    if (!root || !visible || !D || document.hidden) return;
    const today = C.today();
    V.$$('[data-au-cd]', root).forEach(function (el) {
      const l = findLot(el.dataset.auCd);
      if (!l) return;
      const t = timerFor(l, today);
      const s = el.querySelector('span');
      if (s && s.textContent !== t.text) s.textContent = t.text;
      el.classList.toggle('is-urgent', !!t.urgent);
    });
  }
  function startCd() { stopCd(); cdT = setInterval(tickCd, 30 * SEC); }
  function stopCd() { if (cdT) clearInterval(cdT); cdT = null; }
  let queued = false;
  function queueRender() {
    if (queued) return;
    queued = true;
    setTimeout(function () {
      queued = false;
      if (!D) return;
      try {
        if (root && visible) render();
        if (sh) refreshSheet(sh, false);
      } catch (e) { console.error('[auction] render', e); }
    }, 0);
  }
  function setFilter(f) {
    if (FILTER_IDS.indexOf(f) < 0) f = 'all';
    if (D.filter !== f) haptic(8);
    D.filter = f;
    C.save();
    if (!root) return;
    render();
    // Фільтри «прилипають» під шапкою — повертаємо початок списку у видиму зону
    const fl = root.querySelector('.au-filters');
    const anchor = root.querySelector('.au-sum');
    if (fl && anchor && visible) {
      // Липкий рядок завжди «на місці», тож міряємо за карткою під ним
      const head = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--k-header-h')) || 68;
      const flH = fl.getBoundingClientRect().height;
      const top = anchor.getBoundingClientRect().top;
      if (top < head + flH) window.scrollTo(0, Math.max(0, window.scrollY + top - head - flH - 8));
      const on = fl.querySelector('[aria-pressed="true"]');
      if (on && on.scrollIntoView) { try { on.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* ignore */ } }
    }
  }
  function goMine() {
    D.filter = 'my';
    C.save();
    if (C.openTab) C.openTab('auction');
    if (root && visible) setFilter('my');
  }
  function onRootClick(e) {
    const t = e.target;
    if (!t || !t.closest) return;
    let n;
    if ((n = t.closest('[data-au-filter]'))) { setFilter(n.dataset.auFilter); return; }
    if ((n = t.closest('[data-au-act="wallet"]'))) { if (C.openWallet) C.openWallet(); return; }
    if ((n = t.closest('[data-au-open]'))) {
      const id = n.dataset.auOpen;
      if (id.indexOf('res:') === 0) {
        const r = D.results.find(function (x) { return 'res:' + x.id === id; });
        if (r) V.toast(r.winner ? '«' + esc(shortName(r.prize)) + '» — ' + (r.winner === 'me' ? 'ваш приз' : 'переможець ' + esc(who(r.winner).short)) + ' за ' + P(r.price) + '. Нові лоти — о 00:00.' : '«' + esc(shortName(r.prize)) + '» закрився без ставок. Нові лоти — о 00:00.', 'info', 3500);
        return;
      }
      openSheet(id);
    }
  }
  // Кнопки в тостах (тости живуть поза вкладкою)
  document.addEventListener('click', function (e) {
    const t = e.target;
    if (!t || !t.closest || !t.closest('.toast') || !D) return;
    const rb = t.closest('[data-au-rebid]');
    const mine = t.closest('[data-au-mine]');
    if (!rb && !mine) return;
    t.closest('.toast').classList.remove('show');
    if (rb) openSheet(rb.dataset.auRebid);
    else goMine();
  });

  /* ==========================================================
     UI: шторка «Деталі» — єдине місце, де ставлять і купують
     ========================================================== */
  let sh = null;
  // Вітрина шторки: картинка на променях + рідкість + один рядок опису + чип доступу
  function sheetTop(pid, elite, tag, desc) {
    const r = rar(pid);
    return '<div class="au-show g-card g-r-' + r + (RANK[r] >= 3 ? ' g-shine' : '') + '">' +
      '<span class="au-show-fx" aria-hidden="true"><span class="g-rays"></span></span>' +
      '<span class="au-hero-pic">' + pic(pid, 120) + '</span>' +
      '<div class="au-hero-txt"><span class="g-rarity">' + esc(rarLabel(r)) + '</span>' +
        '<p class="au-hero-desc">' + esc(desc) + '</p>' +
        '<span class="k-chip ' + (elite ? 'k-chip-primary' : 'k-chip-info') + '">' + (elite ? CROWN : '') + esc(tag) + '</span></div></div>';
  }
  // Чому закрито: замок + прогрес до вимоги (або місце в сезоні для еліти). lot — null для «Купити зараз»
  function lockPanel(lot, x) {
    const lk = lot ? lockFor(lot, x) : null;
    if (lk && (lk.closed || lk.team)) {
      return '<div class="au-lockp"><span class="au-lockp-ico">' + UI.icon(lk.closed ? 'clock' : 'lock', 24) + '</span>' +
        '<span class="au-lockp-txt"><b>' + esc(lk.closed ? 'Лот закрито' : lk.label) + '</b><small>' + esc(lk.text) + '</small></span></div>';
    }
    if (lot && lot.elite) {
      return '<div class="au-lockp is-elite"><span class="au-lockp-ico">' + (emb('me', 44) || CROWN) + '</span>' +
        '<span class="au-lockp-txt"><b>Лише для топ-' + topN() + ' сезону</b><small>' +
        esc(x.early ? 'Ви #' + x.rank + '. Відкриються з 3-го дня сезону.' : 'Ви #' + x.rank + ' · до топ-' + topN() + ' ще ' + P(x.gap)) + '</small></span></div>';
    }
    const st = accStats();
    const pct = Math.floor((x.acc.avgEff || 0) * 100);
    const few = x.acc.days < x.acc.needDays;
    return '<div class="au-lockp"><span class="au-lockp-ico">' + UI.icon('lock', 24) + '</span>' +
      '<span class="au-lockp-txt"><b>Ставки — від ' + accTxt() + '</b>' +
      '<small>' + esc(few ? 'Потрібно від ' + x.acc.needDays + ' змін · є ' + x.acc.days : 'Зараз ' + pct + '% · ' + st.ok + ' з ' + st.n + ' змін ≥ ' + accPct()) + '</small>' +
      '<span class="au-acc-bar"><i style="width:' + (few ? Math.round(100 * x.acc.days / x.acc.needDays) : Math.min(100, pct)) + '%"></i></span>' +
      pipsHtml(st) + '</span></div>';
  }
  function lotSheetHtml(lot) {
    return '<div class="au-sh">' +
      sheetTop(lot.prize, lot.elite, lot.team ? 'Лот команди ' + teamName(lot.team) : lot.elite ? 'Лише топ-' + topN() + '' : (C.access('me').always ? 'Для всіх' : 'Від ' + accTxt()), lotDesc(lot.prize)) +
      '<div class="k-card k-card-gold au-sh-price" data-s="pwrap"><div class="k-eyebrow" data-s="plabel"></div>' +
        '<div class="au-sh-big">' + UI.coin() + '<b data-s="price"></b></div><div class="au-sh-lead" data-s="leader"></div></div>' +
      '<div class="au-facts"><div class="au-fact"><span>Закриття</span><b>' + esc(cap1(closeLong(lot))) + '</b></div>' +
        '<div class="au-fact"><span>Мін. крок</span><b data-s="step"></b></div></div>' +
      '<div class="au-state" data-s="state" hidden></div>' +
      '<div class="au-ctrl" data-s="ctrl">' +
        '<div class="au-ctrl-label">Ваша ставка</div>' +
        '<div class="au-stepper" data-s="field">' +
          '<button type="button" class="au-step" data-step="-1" aria-label="Менше на 10 Point">' + UI.icon('minus') + '</button>' +
          '<label class="au-input">' + UI.coin(true) + '<input data-s="input" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" enterkeyhint="done" aria-label="Сума ставки, Point"></label>' +
          '<button type="button" class="au-step" data-step="1" aria-label="Більше на 10 Point">' + UI.icon('plus') + '</button>' +
        '</div>' +
        '<div class="au-qchips" data-s="chips"></div>' +
        '<div class="au-hint" data-s="hint" hidden></div>' +
      '</div>' +
      '<div class="au-msg" data-s="msg" aria-live="polite" hidden></div>' +
      '<div class="au-bids" data-s="bids" hidden></div>' +
      '<div class="au-go"><button type="button" class="g-play au-go-btn" data-s="go" data-nosfx>Поставити</button>' +
        '<p class="au-sh-note" data-s="note"></p></div>' +
    '</div>';
  }
  function buySheetHtml(item) {
    return '<div class="au-sh">' +
      sheetTop(item.prize, false, cap1(buyLimitTxt()), 'Без торгів — запит одразу йде керівнику.') +
      '<div class="k-card k-card-gold au-sh-price"><div class="k-eyebrow">Ціна</div>' +
        '<div class="au-sh-big">' + UI.coin() + '<b>' + fmt(item.price) + '</b></div></div>' +
      '<div class="au-state" data-s="state" hidden></div>' +
      '<div class="au-go"><button type="button" class="g-play au-go-btn" data-s="go" data-nosfx>Купити</button>' +
        '<p class="au-sh-note" data-s="note"></p></div>' +
    '</div>';
  }
  // Підпис головної кнопки: великий рядок + дрібний під ним
  function setGo(go, label, sub) {
    go.innerHTML = '<span class="au-go-lbl">' + esc(label) + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</span>';
  }
  function openSheet(id) {
    if (!D) return false;
    if (typeof id === 'string' && id.indexOf('buy:') === 0) return openBuySheet(id.slice(4));
    return openLotSheet(id);
  }
  function newSheet(kind, id, title, body) {
    if (sh) sh.m.close();
    const u = { kind: kind, id: id, notice: '' };
    u.m = V.modal({ title: title, body: body, actions: [], onClose: function () { if (sh === u) sh = null; } });
    sh = u;
    const box = u.m.el;
    const modalEl = box.querySelector('.modal');
    if (modalEl) modalEl.classList.add('au-modal');
    u.q = function (name) { return box.querySelector('[data-s="' + name + '"]'); };
    haptic(8);
    return u;
  }
  function openLotSheet(lotId) {
    const lot = findLot(lotId);
    if (!lot) { V.toast('Цей лот уже закрито'); return false; }
    const u = newSheet('lot', lotId, prize(lot.prize).title, lotSheetHtml(lot));
    u.lastPrice = lot.price; u.lastLeader = lot.leader;
    u.input = u.q('input');
    u.input.value = String(minNext(lot));
    u.input.addEventListener('input', function () {
      const clean = u.input.value.replace(/\D/g, '').slice(0, 6);
      if (clean !== u.input.value) u.input.value = clean;
      u.notice = '';
      markChip(u); validateLot(u);
    });
    u.input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); submitLot(u); } });
    u.input.addEventListener('focus', function () { setTimeout(function () { try { u.input.select(); } catch (er) { /* ignore */ } }, 0); });
    u.q('chips').addEventListener('click', function (e) {
      const c = e.target.closest('[data-amt]');
      if (!c || c.disabled) return;
      u.notice = '';
      u.input.value = c.dataset.amt;
      haptic(8);
      markChip(u); validateLot(u);
    });
    u.q('field').addEventListener('click', function (e) {
      const b = e.target.closest('[data-step]');
      const l = findLot(u.id);
      if (!b || !l) return;
      const min = minNext(l);
      const cur = parseInt(u.input.value.replace(/\D/g, ''), 10) || min;
      u.input.value = String(Math.max(min, cur + Number(b.dataset.step) * 10));
      u.notice = '';
      haptic(6);
      markChip(u); validateLot(u);
    });
    u.q('go').addEventListener('click', function () { submitLot(u); });
    refreshSheet(u, true);
    return true;
  }
  function openBuySheet(pid) {
    const item = buyItem(pid);
    if (!item) return false;
    const u = newSheet('buy', pid, prize(pid).title, buySheetHtml(item));
    u.q('go').addEventListener('click', function () {
      const r = doBuy(pid);
      if (!r.ok) { V.toast(esc(r.msg)); sfx('error'); haptic([10, 30, 10]); refreshSheet(u, false); return; }
      u.m.close('ok');
      haptic([12, 40, 18]);
      floatOnPill('−' + fmt(r.price));
      const shown = reveal({
        eyebrow: 'Куплено', art: revealArt(pid), title: shortName(pid), sub: P(r.price) + ' · запит уже в керівника',
        rarity: rar(pid), gender: 'm', sound: 'reward', button: 'Супер!',
      });
      if (!shown) V.toast('✅ Куплено «' + esc(shortName(pid)) + '» за ' + P(r.price) + '. Запит — у керівника.', 'success', 4200);
    });
    refreshSheet(u, true);
    return true;
  }
  function hudPill() { return C.hudTarget ? C.hudTarget() : null; }
  function floatOnPill(text) {
    const pill = root && visible ? hudPill() : null;
    if (pill) setTimeout(function () { if (pill.isConnected) V.floatText(pill, text, 'var(--primary)'); }, 60);
  }
  function setState(u, cls, html) {
    const el = u.q('state');
    el.className = 'au-state' + (cls ? ' ' + cls : '');
    el.innerHTML = html;
    el.hidden = !html;
  }
  function refreshSheet(u, first) {
    if (u.kind === 'buy') return refreshBuy(u);
    const lot = findLot(u.id);
    if (!lot) { u.m.close(); return; }
    const x = snapshot();
    const lock = lockFor(lot, x);
    const lead = isLeading(lot, 'me');
    const min = minNext(lot);
    const free = myFree();
    const rival = !first && (lot.price !== u.lastPrice || lot.leader !== u.lastLeader) && lot.leader !== 'me';
    u.lastPrice = lot.price; u.lastLeader = lot.leader;
    u.q('plabel').textContent = lot.count ? 'Поточна ставка' : 'Стартова ціна';
    const pe = u.q('price');
    const pText = fmt(lot.price);
    if (pe.textContent !== pText) {
      pe.textContent = pText;
      if (!first) V.bump(pe);
    }
    const lsig = lot.count + ':' + lot.leader;
    if (u.leadSig !== lsig) {
      u.leadSig = lsig;
      u.q('leader').innerHTML = lot.count
        ? ava(lot.leader, 28, true) + '<span>' + (lead ? '<b>Ви лідер</b>' : 'Лідер <b>' + esc(who(lot.leader).short) + '</b>') + ' · ' + bidsWord(lot.count) + '</span>' + emb(lot.leader, 20)
        : '<span>Ставок ще немає — будьте першими</span>';
    }
    u.q('step').textContent = '+' + P(stepFor(lot.price));
    if (rival) {
      const pw = u.q('pwrap');
      pw.classList.remove('au-flash'); void pw.offsetWidth; pw.classList.add('au-flash');
      sfx('whoosh');
      haptic(15);
      u.notice = '⚡ Вас щойно перебили — мінімум тепер ' + P(min);
    }
    if (lock) {
      const sig = 'lock:' + (lock.closed ? 'c' : lock.team ? 't' : lot.elite ? 'e' : 'a') + ':' + x.rank + ':' + x.gap + ':' + x.acc.days + ':' + x.acc.avgEff;
      if (u.lockSig !== sig) { u.lockSig = sig; setState(u, 'is-lock' + (lot.elite ? ' is-elite' : ''), lockPanel(lot, x)); }
    } else {
      u.lockSig = '';
      if (lead) setState(u, 'is-lead', '✅ <b>Ви лідер.</b> ' + P(lot.price) + ' у резерві до закриття.');
      else if (lot.myBid > 0) setState(u, 'is-out', '💔 <b>Вас перебили.</b> Ваші ' + P(lot.myBid) + ' повернулися.');
      else setState(u, '', '');
    }
    renderBids(u, lot);
    u.q('ctrl').hidden = !!(lock || lead);
    if (document.activeElement !== u.input) {
      const v = parseInt(u.input.value, 10) || 0;
      if (v < min || rival) u.input.value = String(min);
    }
    // Швидкі суми: мінімум, +50, +100
    const chips = [['Мінімум', min], ['+50', min + 50], ['+100', min + 100]];
    const cs = chips.map(function (c) { return c[1] + ':' + (c[1] > free ? 0 : 1); }).join(',');
    if (u.chipsSig !== cs) {
      u.chipsSig = cs;
      u.q('chips').innerHTML = chips.map(function (c) {
        return '<button type="button" class="au-qchip" data-amt="' + c[1] + '"' + (c[1] > free ? ' disabled' : '') + '><span>' + esc(c[0]) + '</span><b>' + fmt(c[1]) + '</b></button>';
      }).join('');
    }
    markChip(u);
    const rec = recommend(lot.prize);
    const hint = u.q('hint');
    hint.hidden = !(rec > min);
    hint.textContent = rec > min ? '💡 Зазвичай виграють за ~' + P(rec) : '';
    validateLot(u);
  }
  // Останні 3 ставки з аватарками й емблемами ліг (перша — лідер)
  function renderBids(u, lot) {
    const el = u.q('bids');
    if (!el) return;
    const list = lot.count ? lot.bids.slice(-3).reverse() : [];
    const sig = list.map(function (b) { return b.who + ':' + b.amount; }).join(',');
    if (u.bidsSig === sig) return;
    u.bidsSig = sig;
    el.hidden = !list.length;
    el.innerHTML = list.length ? '<div class="au-bids-h">Останні ставки</div>' + list.map(function (b, i) {
      return '<div class="au-bid' + (i === 0 ? ' is-top' : '') + (b.who === 'me' ? ' is-me' : '') + '">' + ava(b.who, 36, true) +
        '<span class="au-bid-main"><span class="au-bid-name"><b>' + esc(whoName(b.who)) + '</b>' + emb(b.who, 18) + '</span>' +
        '<small>' + esc(i === 0 ? 'лідер · ' + dayLabel(b.date) : dayLabel(b.date)) + '</small></span>' +
        '<span class="au-bid-amt">' + UI.coin(true) + fmt(b.amount) + '</span></div>';
    }).join('') : '';
  }
  function markChip(u) {
    const v = String(parseInt(u.input.value, 10) || '');
    V.$$('[data-amt]', u.q('chips')).forEach(function (c) { c.classList.toggle('is-on', c.dataset.amt === v); });
  }
  function setMsg(u, cls, text) {
    const msg = u.q('msg');
    if (!msg) return;
    msg.className = 'au-msg' + (cls ? ' is-' + cls : '');
    msg.textContent = text;
    msg.hidden = !text;
  }
  function validateLot(u) {
    const lot = findLot(u.id);
    if (!lot) return 0;
    const x = snapshot();
    const lock = lockFor(lot, x);
    const lead = isLeading(lot, 'me');
    const min = minNext(lot);
    const free = myFree();
    const raw = String(u.input.value || '').replace(/\D/g, '');
    const amt = raw ? parseInt(raw, 10) : 0;
    let ok = false, text = '', cls = '', label = 'Поставити', sub = '';
    if (lock) label = lock.label;
    else if (lead) { label = '✓ Ви лідер'; sub = P(lot.price) + ' у резерві'; }
    else if (free < min) { label = 'Не вистачає Point'; sub = 'потрібно ' + P(min); text = 'Потрібно ' + P(min) + ', вільних — ' + P(free) + '.'; cls = 'bad'; }
    else if (!amt) { text = 'Введіть суму ставки'; cls = 'warn'; }
    else if (amt < min) { text = 'Мінімальна ставка — ' + P(min); cls = 'bad'; }
    else if (amt > free) { text = 'Вільних лише ' + P(free); cls = 'bad'; }
    else { ok = true; sub = P(amt); }
    if (u.notice && !lock && !lead && cls !== 'bad') { text = u.notice; cls = 'warn'; }
    setMsg(u, cls, text);
    u.q('field').classList.toggle('is-bad', cls === 'bad' && !!raw);
    const go = u.q('go');
    go.disabled = !ok;
    go.classList.toggle('g-play-green', lead && !lock);
    go.classList.toggle('is-lead', lead && !lock);
    go.classList.toggle('is-lock', !!lock);
    const sig = label + '|' + sub;
    if (u.goSig !== sig) { u.goSig = sig; setGo(go, label, sub); }
    u.q('note').textContent = lock || lead ? 'Вільних: ' + P(free) : 'Вільних: ' + P(free) + ' · перебʼють — повернемо';
    return ok ? amt : 0;
  }
  function submitLot(u) {
    const amt = validateLot(u);
    if (!amt) {
      const f = u.q('field');
      f.classList.remove('shake'); void f.offsetWidth; f.classList.add('shake');
      sfx('error');
      haptic([10, 30, 10]);
      return;
    }
    const lot = findLot(u.id);
    if (!lot) return;
    bumpLot = lot.id; bumpAt = Date.now();
    const r = placeMyBid(u.id, amt);
    if (!r.ok) { bumpLot = null; V.toast(esc(r.msg)); sfx('error'); haptic([10, 30, 10]); return; }
    u.m.close('ok');
    sfx('bid');
    haptic([12, 40, 18]);
    V.toast('🔨 Ставку ' + P(amt) + ' прийнято — ви лідер! Закриття ' + esc(closeLong(lot)) + '.', 'success', 3600);
    floatOnPill('−' + fmt(amt));
  }
  function refreshBuy(u) {
    const item = buyItem(u.id);
    if (!item) { u.m.close(); return; }
    const acc = C.access('me');
    const bought = boughtThisWeek(item.prize);
    const avail = Math.max(0, C.available('me'));
    const go = u.q('go');
    let ok = false, label, sub = '';
    if (!acc.ok) {
      label = '🔒 Потрібно ' + accPct();
      const x = snapshot();
      const sig = 'lock:' + x.acc.days + ':' + x.acc.avgEff;
      if (u.lockSig !== sig) { u.lockSig = sig; setState(u, 'is-lock', lockPanel(null, x)); }
    } else {
      u.lockSig = '';
      if (bought) { label = 'Куплено цього тижня'; setState(u, 'is-lead', '✅ <b>Уже куплено.</b> Знову — з ' + esc(C.fmtDate(nextWeek())) + '.'); }
      else if (avail < item.price) { label = 'Не вистачає'; sub = P(item.price - avail); setState(u, '', ''); }
      else { ok = true; label = 'Купити'; sub = P(item.price); setState(u, '', ''); }
    }
    go.disabled = !ok;
    go.classList.toggle('is-lock', !acc.ok);
    go.classList.toggle('g-play-green', !!bought && acc.ok);
    go.classList.toggle('is-lead', !!bought && acc.ok);
    const sig = label + '|' + sub;
    if (u.goSig !== sig) { u.goSig = sig; setGo(go, label, sub); }
    u.q('note').textContent = 'Вільних: ' + P(avail);
  }

  /* ---------- Таймер «живої» активності ботів ---------- */
  let loopT = null;
  let autoT = null;   // спільний відділ: перевірка закриття лотів раз на 30 с
  function startLoop() { stopLoop(); loopT = setTimeout(loop, rand(LIVE_MIN, LIVE_MAX) * SEC); }
  function stopLoop() { if (loopT) clearTimeout(loopT); loopT = null; }
  function loop() {
    loopT = null;
    try {
      if (D && !document.hidden && C.role() === 'operator' && Math.random() < LIVE_PROB) liveTick();
    } catch (e) { console.error('[auction] live', e); }
    loopT = setTimeout(loop, rand(LIVE_MIN, LIVE_MAX) * SEC);
  }
  function stopAllTimers() {
    stopLoop();
    stopCd();
    Object.keys(reactT).forEach(function (k) { clearTimeout(reactT[k]); delete reactT[k]; });
  }
  window.addEventListener('pagehide', stopAllTimers);
  window.addEventListener('pageshow', function (e) { if (e && e.persisted && D) { startLoop(); if (visible) startCd(); } });

  /* ---------- Події ядра ---------- */
  C.on('change', function () { if (D) queueRender(); });
  C.on('requests', function () { if (D) checkRefunds(); });
  // Кінець дня (18:30): запасне закриття. Спільний відділ, сьогодні — лише лоти, чий час уже настав (адмін міг посунути на пізніше)
  C.on('day:end', function (e) {
    if (!D || deptMode()) return;   // спільний відділ: закриває сервер
    const date = e.date || C.today();
    const k = deptMode() ? kyivNow() : null;
    closeLots(date, false, k && k.date === date ? k.hm : '24:00');
    C.save();
  });
  C.on('season:start', function () {
    if (!D || !sharedWriter() || deptMode()) return;   // спільний відділ: лоти команд створює сервер
    ensureTeamLots(qualCache(), null);
    C.save();
  });
  C.on('day:changed', function () {
    if (!D) return;
    const Q = qualCache();
    if (!deptMode()) topUp(Q);   // спільний відділ: нові лоти створює сервер
    const out = outbidIn(burst('morning'));
    syncReserves();
    checkStatus('toast');
    C.save();
    if (out.length) {
      setTimeout(function () {
        if (D) notifyOutbid(out.filter(function (l) { return findLot(l.id) && !isLeading(l, 'me'); }));
      }, 1200);
    }
  });
  C.on('day:entered', function () {
    if (!D) return;
    D.pendingLines.forEach(function (l) { C.addSummaryLine(l); });
    D.pendingLines = [];
    checkStatus('summary');
    const out = outbidIn(burst('entry'));
    syncReserves();
    const today = C.today();
    const fresh = {};
    out.forEach(function (l) {
      fresh[l.id] = 1;
      C.addSummaryLine({ icon: '💔', html: 'Вас перебили: <b>«' + esc(shortName(l.prize)) + '»</b> — тепер ' + P(l.price) + '.' + (l.closeDate <= today ? ' Закриття сьогодні о ' + lotTime(l) + '.' : '') });
    });
    outbidLots().forEach(function (l) {
      if (!fresh[l.id] && l.closeDate <= today) C.addSummaryLine({ icon: '⏰', html: 'Сьогодні о ' + lotTime(l) + ' закривається <b>«' + esc(shortName(l.prize)) + '»</b>, де вас перебили.' });
    });
    C.save();
  });

  /* ---------- Кінець сезону: усі лоти й ставки скасовуються (Point однаково обнуляються) ---------- */
  C.on('season:end', function () {
    if (!D) return;
    D.lots = [];
    D.pendingLines = [];
    syncReserves();
    C.save();
  });

  /* ---------- Налаштування адміна ---------- */
  const SHORT_NAME = function (id) { return SHORT[id] || prize(id).title; };
  C.defineSettings({
    id: 'auction', title: 'Аукціон', icon: 'gavel', order: 20, sub: 'Стартові ціни, крок ставки, «Купити зараз», допуск',
    groups: [
      { title: 'Стартові ціни лотів', fields: Object.keys(LOT_TYPES).map(function (id) {
        return { key: 'auc.start.' + id, label: (LOT_TYPES[id].elite ? '👑 ' : '') + SHORT_NAME(id), short: 'Старт «' + SHORT_NAME(id) + '»', type: 'int', def: LOT_TYPES[id].start, min: 10, max: 5000, step: 10, unit: 'Point' };
      }) },
      { title: 'Ставки', fields: [
        { key: 'auc.stepPct', label: 'Крок ставки', hint: 'від поточної ставки', type: 'int', def: 10, min: 1, max: 50, step: 1, unit: '%' },
        { key: 'auc.stepMin', label: 'Крок — не менше', type: 'int', def: 10, min: 5, max: 500, step: 5, unit: 'Point' },
        { key: 'auc.lots', label: 'Звичайних лотів щодня', hint: 'перерви й обмін досвідом', type: 'int', def: 3, min: 1, max: 8, step: 1 },
      ] },
      { title: 'Завершення лотів', note: 'Час — за Києвом. Окремий відкритий лот можна посунути: Адмін → «Лоти аукціону».', fields: [
        { key: 'auc.close', label: 'Перерви й обмін — до', hint: 'того ж дня, коли лот зʼявився', type: 'time', def: '16:00', options: TIME_OPTS },
        { key: 'auc.teamDay', label: 'Лоти команд — до', hint: '«Місяць без змін вихідного» і «без змін до 20:00» — окремо в кожної команди', type: 'int', def: 28, min: 1, max: 31, step: 1, unit: 'числа' },
        { key: 'auc.teamTime', label: 'Лоти команд — о', type: 'time', def: '16:00', options: TIME_OPTS },
      ] },
      { title: 'Які призи на аукціоні', fold: true, fields: ALL_REGULAR.concat(ALL_ELITE).map(function (id) {
        return { key: 'auc.on.' + id, label: (ALL_ELITE.indexOf(id) >= 0 ? '👑 ' : '') + SHORT_NAME(id) + (ALL_ELITE.indexOf(id) >= 0 ? ' (лот команди)' : ''), short: 'Лот «' + SHORT_NAME(id) + '»', type: 'bool', def: true };
      }) },
      { title: '«Купити зараз»', fields: BUY_ALL.map(function (b) {
        return { key: 'auc.buy.' + b.prize, label: 'Ціна «' + SHORT_NAME(b.prize) + '»', type: 'int', def: b.price, min: 10, max: 5000, step: 10, unit: 'Point' };
      }).concat([{ key: 'auc.buyWeek', label: 'Скільки разів на тиждень', hint: '0 — вимкнено', type: 'int', def: 1, min: 0, max: 7, step: 1 }]) },
      { title: 'Допуск', fields: [
        { key: 'auc.accEff', label: 'Результат для ставок', type: 'int', def: 100, min: 50, max: 150, step: 5, unit: '%' },
        { key: 'auc.accDays', label: 'Рахуємо за останні', type: 'int', def: 5, min: 3, max: 15, step: 1, unit: 'змін' },
        { key: 'auc.elite', label: 'Еліта сезону — топ-', hint: 'звання «Топ-10» і ліга; лоти команд — для всієї команди', type: 'int', def: 10, min: 3, max: 30, step: 1 },
      ] },
    ],
    validate: function (get) {
      if (!ALL_REGULAR.concat(ALL_ELITE).some(function (id) { return get('auc.on.' + id); })) return 'Залиште на аукціоні хоча б один приз';
      return null;
    },
    apply: function (c) {
      Object.keys(LOT_TYPES).forEach(function (id) { LOT_TYPES[id].start = c('auc.start.' + id); });
      RULES.stepPct = c('auc.stepPct'); RULES.stepMin = c('auc.stepMin'); RULES.lots = c('auc.lots'); RULES.buyWeek = c('auc.buyWeek');
      REGULAR = ALL_REGULAR.filter(function (id) { return c('auc.on.' + id); });
      ELITE = ALL_ELITE.filter(function (id) { return c('auc.on.' + id); });
      BUY_NOW = RULES.buyWeek > 0 ? BUY_ALL.map(function (b) { return { prize: b.prize, price: c('auc.buy.' + b.prize) }; }) : [];
      C.ECON.ACCESS_EFF = c('auc.accEff') / 100;
      C.ECON.ACCESS_DAYS = c('auc.accDays');
      C.ECON.ELITE_TOP = c('auc.elite');
    },
  });
  // Для «Економіки» в кабінеті адміна: середня ціна виграшу за 30 днів
  C.auctionStats = function () {
    if (!D) return { wins: 0, avg: 0, open: 0 };
    const from = C.addDays(C.today(), -30);
    const w = D.results.filter(function (r) { return r.winner && r.price > 0 && r.closeDate >= from; });
    return { wins: w.length, avg: w.length ? Math.round(sumArr(w.map(function (r) { return r.price; })) / w.length) : 0, open: D.lots.length };
  };
  C.on('config', function () {
    if (!D) return;
    if (retimeLots()) C.save();
    queueRender();
  });

  /* ---------- Реєстрація вкладки ---------- */
  C.registerView({
    id: 'auction', title: 'Аукціон', tab: 'Аукціон', svg: 'gavel', icon: '🔨', order: 40, roles: ['operator'],
    init: function () {
      const mods = C.state.modules;
      if (!mods.auction || typeof mods.auction !== 'object' || Array.isArray(mods.auction)) mods.auction = defaults();
      D = mods.auction;
      if (!D.v && Array.isArray(D.lots)) D.v = VERSION;   // стан, створений сервером, — не старий
      const v = num(D.v);
      if (!(v >= 1 && v <= VERSION)) { Object.keys(D).forEach(function (k) { delete D[k]; }); Object.assign(D, defaults()); }
      const migrated = num(D.v) < VERSION;
      const fromV1 = num(D.v) === 1;
      const base = defaults();
      Object.keys(base).forEach(function (k) { if (!(k in D)) D[k] = base[k]; });
      D.v = VERSION;
      normalize(migrated);
      if (!sharedWriter()) { /* оператор у спільному відділі: лоти створює й закриває сервер */ }
      else if (deptMode()) { D.seeded = true; }   // спільний відділ: жодних демо-лотів, лоти веде сервер
      else if (!D.seeded) { seed(); D.seeded = true; }
      else {
        if (fromV1 && !D.prices.length) {
          seedPrices();
          D.results.slice().reverse().forEach(function (r) { if (r.winner && r.price) logPrice(r.prize, r.price, r.closeDate); });
        }
        // Наздогнати пропущене (наприклад, стан збережено старою версією): старі лоти — закрити, сьогоднішні — додати
        closeLots(C.addDays(C.today(), -1), true);
        topUp(qualCache());
      }
      if (!D.status) checkStatus('silent');
      checkRefunds();
      syncReserves();
      C.save();
      startLoop();
      if (!autoT) { autoT = setInterval(autoClose, 30 * SEC); setTimeout(autoClose, 3 * SEC); }
    },
    mount: function (el) {
      root = el;
      el.addEventListener('click', onRootClick);
      visible = true;
      render();
      startCd();
    },
    show: function () { visible = true; render(); startCd(); },
    hide: function () { visible = false; stopCd(); },
    badge: function () {
      if (!D) return null;
      const n = outbidLots().length;
      return n || null;
    },
  });

  /* ---------- Адмін: коли закривається кожен відкритий лот ---------- */
  function lotAdminRow(l, today, last) {
    return '<div class="au-adm-row" data-lot="' + esc(l.id) + '">' +
      '<div class="au-adm-head"><span class="au-won-pic g-r-' + rar(l.prize) + '">' + pic(l.prize, 40) + '</span>' +
        '<div class="au-adm-main"><b>' + esc(shortName(l.prize)) + (l.team ? ' · ' + esc(teamName(l.team)) : '') + '</b>' +
        '<small>' + (l.count ? 'Ставка ' + P(l.price) + ' · ' + esc(who(l.leader).short) : 'Ставок ще немає') + (l.custom ? ' · посунуто вручну' : '') + '</small></div></div>' +
      '<div class="au-adm-edit">' +
        '<input class="au-adm-in" type="date" data-d value="' + esc(l.closeDate) + '" min="' + esc(today) + '" max="' + esc(last) + '" aria-label="Дата закриття">' +
        '<input class="au-adm-in" type="time" data-t value="' + esc(lotTime(l)) + '" step="300" aria-label="Час закриття">' +
        '<button type="button" class="k-btn k-btn-soft au-adm-save" data-save>Зберегти</button>' +
      '</div></div>';
  }
  function openLotAdmin() {
    if (!D) return;
    if (!(C.can && C.can('settings'))) { V.toast('Лише для адміна', 'danger'); return; }
    if (!sharedWriter()) { V.toast('Зараз змінити не вийде — оновіть сторінку', 'danger'); return; }
    const today = C.today(), last = C.seasonReset().date;
    const list = D.lots.slice().sort(byClose);
    const m = V.modal({
      title: 'Лоти аукціону',
      body: '<p class="muted au-adm-hint">Коли закривається кожен відкритий лот (за Києвом). Нові лоти беруть час із налаштувань «Аукціон»: перерви й обмін — до ' +
          esc(regTime()) + ' того ж дня, лоти команд — ' + esc(C.fmtDate(teamClose(C.state.season), { weekday: false })) + ' о ' + esc(teamTime()) + '.</p>' +
        (list.length ? '<div class="au-adm-list">' + list.map(function (l) { return lotAdminRow(l, today, last); }).join('') + '</div>' : '<p class="muted">Відкритих лотів зараз немає.</p>'),
      actions: [{ label: 'Готово', kind: 'primary' }],
      wide: true,
    });
    m.el.querySelectorAll('[data-save]').forEach(function (b) {
      b.onclick = function () {
        const row = b.closest('[data-lot]');
        const lot = row && findLot(row.dataset.lot);
        if (!lot) { V.toast('Цей лот уже закрито', 'danger'); return; }
        const d = String(row.querySelector('[data-d]').value || ''), t = String(row.querySelector('[data-t]').value || '').slice(0, 5);
        if (!ISO.test(d) || !HM.test(t)) { V.toast('Вкажіть дату й час', 'danger'); return; }
        if (d < today) { V.toast('Ця дата вже минула', 'danger'); return; }
        if (d > last) { V.toast('Лот має закритися до кінця сезону (' + C.fmtDate(last, { weekday: false }) + ')', 'danger'); return; }
        lot.closeDate = d; lot.closeTime = t; lot.custom = true;
        C.journal({ kind: 'auction', icon: '🔨', text: 'Аукціон: «' + shortName(lot.prize) + '»' + (lot.team ? ' (' + teamName(lot.team) + ')' : '') + ' закриється ' + closeLong(lot) });
        C.save();
        C.emit('change');
        V.toast('✅ «' + esc(shortName(lot.prize)) + '» закриється ' + esc(closeLong(lot)), 'success');
        row.querySelector('small').textContent = (lot.count ? 'Ставка ' + P(lot.price) + ' · ' + who(lot.leader).short : 'Ставок ще немає') + ' · посунуто вручну';
        autoClose();
        if (deptMode()) {
          // сервер закриє лот, щойно настане час (з наступним оновленням стану)
          if (closedNow(lot)) setTimeout(function () { if (C.cloud && C.cloud.refresh) C.cloud.refresh(); }, 2500);
        } else if (!findLot(lot.id)) { row.remove(); V.toast('Час уже настав — лот закрито й підбито підсумки', 'info', 4000); }
      };
    });
  }
  C.auctionAdmin = { open: openLotAdmin };

  // Для налагодження в консолі / тестів
  window.ColonyAuction = {
    get state() { return D; },
    placeMyBid: placeMyBid, buy: doBuy, openSheet: openSheet, sheet: function () { return sh; }, setFilter: setFilter, goMine: goMine,
    liveTick: liveTick, minNext: minNext, reserveMap: reserveMap, recommend: recommend,
    burst: function (k) { const e = burst(k || 'morning'); afterRival(e); return e.length; },
    rivalBid: function (lotId) { const l = findLot(lotId); const ev = l ? botMove(l, qualCache()) : null; if (ev) afterRival([ev]); return !!ev; },
    stop: stopAllTimers, start: startLoop, autoClose: autoClose, closeLots: closeLots, topUp: function () { return topUp(qualCache()); }, kyivNow: kyivNow,
  };
})();
