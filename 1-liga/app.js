/* ==========================================================
   Концепція 1 — «Магазин + Ліга»
   Місячні сезони й ліги, щоденні квести, серії з множником,
   щаслива година, магазин бонусів, замовлення, досягнення.
   ========================================================== */
(function () {
  'use strict';

  const V = window.VPDK;
  if (!V) { console.error('VPDK не завантажено'); return; }
  const $ = V.$, $$ = V.$$, esc = V.esc, fmt = V.fmt, plural = V.plural;

  /* ---------- Константи ---------- */
  const STATE_V = 1;
  const DAY = 86400000;
  const MIN = 60000;
  const PLAN = 25;              // денний план: якісних видач
  const PLAN_BONUS = 50;
  const CHEST_BONUS = 100;
  const LEVEL_BONUS = 100;
  const PROMO = 3;              // топ-3 — підвищення
  const RELEG = 2;              // останні 2 — пониження
  const HAPPY_FROM = 15;        // щаслива година: 15:00–16:00
  const HAPPY_TO = 16;
  const HAPPY_DEMO_MS = 5 * MIN;
  const BOT_TICK_MS = 3000;
  const TABS = ['home', 'liga', 'shop', 'orders', 'ach'];
  const MEDALS = ['🥇', '🥈', '🥉'];
  const MONTHS = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];

  const TIERS = [
    { id: 'bronze', name: 'Бронза', icon: '🛡️' },
    { id: 'silver', name: 'Срібло', icon: '🛡️' },
    { id: 'gold', name: 'Золото', icon: '🛡️' },
    { id: 'diamond', name: 'Діамант', icon: '💎' },
  ];

  const STREAK_STEPS = [
    { days: 3, mult: 1.2 },
    { days: 5, mult: 1.5 },
    { days: 7, mult: 2 },
  ];

  const N_OPS = V.OPERATORS.length;
  const SEASON_REWARDS = [
    { from: 1, to: 1, coins: 1000, extra: '🏆 титул «Чемпіон сезону»' },
    { from: 2, to: 2, coins: 700, extra: '' },
    { from: 3, to: 3, coins: 500, extra: '' },
    { from: 4, to: 6, coins: 300, extra: '' },
    { from: 7, to: N_OPS - RELEG, coins: 150, extra: '' },
    { from: N_OPS - RELEG + 1, to: N_OPS, coins: 50, extra: '' },
  ];

  const QUEST_DEFS = {
    window: {
      icon: '⏰',
      title: (q) => 'Зробити ' + q.target + ' ' + plural(q.target, 'видачу', 'видачі', 'видач') + (q.deadline < 24 ? ' до ' + q.deadline + ':00' : ' до кінця зміни'),
      hint: 'Помилкові видачі не зараховуються',
      value: (t) => t.windowIssues,
    },
    clean: {
      icon: '🎯',
      title: (q) => q.target + ' ' + plural(q.target, 'видача', 'видачі', 'видач') + ' без помилок поспіль',
      hint: 'Помилка обнуляє лічильник',
      value: (t) => t.bestRun,
    },
    stars: {
      icon: '⭐',
      title: (q) => 'Отримати ' + q.target + ' ' + plural(q.target, 'оцінку', 'оцінки', 'оцінок') + ' 5★',
      hint: 'Клієнти ставлять оцінку після видачі',
      value: (t) => t.stars,
    },
  };

  const BADGES = [
    { id: 'first_issue', icon: '📦', title: 'Перша видача', desc: 'Оформити першу видачу', target: 1, reward: 20, value: () => d.totalIssues },
    { id: 'issues_100', icon: '💯', title: '100 видач', desc: 'Сотня видач загалом', target: 100, reward: 50, value: () => d.totalIssues },
    { id: 'month_200', icon: '📅', title: '200 за сезон', desc: '200 видач за один місяць', target: 200, reward: 100, value: () => d.monthIssues },
    { id: 'issues_1000', icon: '🏭', title: 'Тисячник', desc: '1000 видач загалом', target: 1000, reward: 200, value: () => d.totalIssues },
    { id: 'streak_7', icon: '🔥', title: '7 днів серії', desc: 'Виконувати план 7 днів поспіль', target: 7, reward: 150, value: () => curStreak() },
    { id: 'clean_20', icon: '🎯', title: 'Без помилок ×20', desc: '20 видач без помилок поспіль', target: 20, reward: 100, value: () => d.bestClean },
    { id: 'stars_50', icon: '⭐', title: 'Улюбленець клієнтів', desc: 'Зібрати 50 оцінок 5★', target: 50, reward: 100, value: () => d.totalStars },
    { id: 'league_first', icon: '🏆', title: 'Перше місце в лізі', desc: 'Очолити таблицю своєї ліги', target: 1, reward: 200, value: () => (myRank() === 1 && d.points.me > 0 ? 1 : 0), progressText: () => 'Зараз ви на ' + myRank() + ' місці' },
    { id: 'first_purchase', icon: '🛍️', title: 'Перша покупка', desc: 'Купити бонус у магазині', target: 1, reward: 20, value: () => d.purchases },
    { id: 'thanks_3', icon: '💌', title: 'Командний гравець', desc: 'Подякувати колегам 3 рази', target: 3, reward: 50, value: () => d.thanksSent },
    { id: 'quests_10', icon: '📜', title: 'Мисливець за квестами', desc: 'Виконати 10 щоденних квестів', target: 10, reward: 100, value: () => d.questsDone },
    { id: 'happy_20', icon: '🍀', title: 'Щасливчик', desc: '20 видач у щасливу годину', target: 20, reward: 80, value: () => d.happyIssues },
  ];

  const COSMETIC_INFO = {
    frame_gold: 'Золота рамка навколо аватара в профілі та рейтингу',
    nick_color: 'Ваше ім’я переливається веселкою',
    title_king: 'Титул «👑 Король видач» біля імені',
    theme_space: 'Анімований космічний фон картки профілю',
    anim_fire: 'Полум’я на кнопці видачі та ефект при кожній видачі',
  };

  /* ---------- Дати та формат ---------- */
  function startOfMonth(ts) { const x = new Date(ts); return new Date(x.getFullYear(), x.getMonth(), 1).getTime(); }
  function nextMonthStart(ts) { const x = new Date(ts); return new Date(x.getFullYear(), x.getMonth() + 1, 1).getTime(); }
  function dateKey(ts) { const x = new Date(ts == null ? Date.now() : ts); return x.getFullYear() + '-' + (x.getMonth() + 1) + '-' + x.getDate(); }
  function keyToTs(k) {
    const p = String(k || '').split('-').map(Number);
    return p.length === 3 && p.every((n) => !isNaN(n)) ? new Date(p[0], p[1] - 1, p[2]).getTime() : Date.now();
  }
  function nextMidnight() { const x = new Date(); x.setHours(24, 0, 0, 0); return x.getTime(); }
  function todayAt(h) { const x = new Date(); x.setHours(h, 0, 0, 0); return x.getTime(); }
  function daysWord(n) { return plural(n, 'день', 'дні', 'днів'); }
  function issuesWord(n) { return plural(n, 'видача', 'видачі', 'видач'); }
  function pointsWord(n) { return plural(n, 'очко', 'очки', 'очок'); }
  function fmtMult(m) { return 'x' + (Math.round(m * 10) / 10).toLocaleString('uk-UA'); }
  function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

  /* ---------- Рейтинг ---------- */
  function sortIds(points) {
    return V.OPERATORS.map((o) => o.id).sort((a, b) =>
      ((points[b] || 0) - (points[a] || 0)) || (a === 'me' ? -1 : b === 'me' ? 1 : 0));
  }
  function rankMapOf(points) {
    const m = {};
    sortIds(points).forEach((id, i) => { m[id] = i + 1; });
    return m;
  }

  /* ---------- Стартовий стан ---------- */
  function makeToday(idx, initial) {
    const h = new Date().getHours();
    const r = V.rng('liga-day-' + idx);
    const deadline = initial ? 12 : h < 12 ? 12 : h < 18 ? 18 : 24;
    const winT = initial ? 10 : V.pick([8, 10, 12], r);
    const cleanT = initial ? 5 : V.pick([5, 7, 10], r);
    const starT = initial ? 3 : V.pick([2, 3, 4], r);
    return {
      realDate: dateKey(),
      issues: initial ? 15 : 0,
      quality: initial ? 14 : 0,
      errors: initial ? 1 : 0,
      stars: initial ? 1 : 0,
      windowIssues: initial ? 10 : 0,
      run: initial ? 4 : 0,
      bestRun: initial ? 9 : 0,
      planMet: false,
      chest: false,
      quests: [
        { type: 'window', target: winT, deadline: deadline, coins: winT * 6, xp: winT * 3, claimed: false },
        { type: 'clean', target: cleanT, coins: cleanT * 8, xp: cleanT * 4, claimed: !!initial },
        { type: 'stars', target: starT, coins: starT * 15 + 5, xp: starT * 8, claimed: false },
      ],
    };
  }

  function defaults() {
    const now = Date.now();
    const r = V.rng('liga-start-v1');
    const points = {}, morning = {};
    V.OPERATORS.forEach((o) => {
      if (o.isMe) { points.me = 1935; morning.me = 1785; return; }
      points[o.id] = Math.round(o.monthIssues * 10.6 + (r() * 50 - 25));
      morning[o.id] = points[o.id] - Math.round((70 + r() * 110) * o.skill);
    });

    const stock = {};
    V.REWARDS.forEach((x) => { if (x.stock != null) stock[x.id] = x.stock; });
    const sold = { day_off: 1, snack_box: 4, hoodie: 2, cert_500: 3, cinema: 3 };
    Object.keys(sold).forEach((k) => { if (k in stock) stock[k] = Math.max(1, stock[k] - sold[k]); });

    const kinds = ['ok', 'ok', 'star', 'ok', 'error', 'ok', 'ok', 'ok'];
    const feed = kinds.map((k, i) => {
      const base = V.ISSUE_KINDS[k].coins;
      return { k: k, base: base, c: Math.round(base * 1.2), m: base ? 1.2 : 1, ts: now - (i * 5 + 2) * MIN - Math.round(r() * 2 * MIN) };
    });

    const sd = new Date(now);
    const prev = new Date(sd.getFullYear(), sd.getMonth() - 1, 1);

    return {
      v: STATE_V,
      coins: 640,
      xp: 1240,
      totalIssues: 946,
      monthIssues: 182,
      totalStars: 41,
      cleanRun: 4,
      bestClean: 14,
      streak: 3,
      dayOffset: 0,
      dayIndex: 0,
      tier: 2,
      seasonY: sd.getFullYear(),
      seasonM: sd.getMonth(),
      seasonStart: startOfMonth(now),
      seasonEnd: nextMonthStart(now),
      points: points,
      dayStartRanks: rankMapOf(morning),
      happyUntil: 0,
      happyIssues: 0,
      purchases: 4,
      thanksSent: 1,
      questsDone: 8,
      spent: 750,
      stock: stock,
      owned: { frame_gold: true },
      applied: { frame_gold: true },
      orders: [
        { id: 'o-start-1', rid: 'long_lunch', ts: now - 40 * 1000, status: 'pending', approveAt: now + 11000, note: null },
        { id: 'o-start-2', rid: 'thanks', ts: now - 3 * DAY - 2 * 3600000, status: 'received', note: { to: 'op3', msg: 'Дякую, що підмінила на зміні!' } },
        { id: 'o-start-3', rid: 'coffee_week', ts: now - 6 * DAY, status: 'received', note: null },
        { id: 'o-start-4', rid: 'frame_gold', ts: now - 12 * DAY, status: 'received', note: null },
      ],
      badges: { first_issue: now - 150 * DAY, issues_100: now - 120 * DAY, first_purchase: now - 60 * DAY },
      feed: feed,
      today: makeToday(0, true),
      history: [{ label: MONTHS[prev.getMonth()] + ' ' + prev.getFullYear(), tier: 1, rank: 2, coins: 700, move: 1 }],
    };
  }

  /* ---------- Стан ---------- */
  const S = V.state('liga', defaults);
  const d = S.data;
  if (d.v !== STATE_V || !d.today || !Array.isArray(d.today.quests) || !d.points || typeof d.points !== 'object' || !Array.isArray(d.orders)) {
    const fresh = defaults();
    Object.keys(d).forEach((k) => { delete d[k]; });
    Object.assign(d, fresh);
  }
  V.OPERATORS.forEach((o) => { if (typeof d.points[o.id] !== 'number') d.points[o.id] = 0; });
  ['owned', 'applied', 'badges', 'stock', 'dayStartRanks'].forEach((k) => { if (!d[k] || typeof d[k] !== 'object') d[k] = {}; });
  if (!Array.isArray(d.feed)) d.feed = [];
  if (!Array.isArray(d.history)) d.history = [];

  let resetting = false;
  function save() { if (!resetting) S.save(); }

  /* ---------- Похідні значення ---------- */
  function lvl() { return V.levelInfo(d.xp); }
  function vnow() { return Date.now() + (d.dayOffset || 0) * DAY; }
  function curStreak() { return d.streak + (d.today.planMet ? 1 : 0); }
  function streakMult(s) { let m = 1; STREAK_STEPS.forEach((x) => { if (s >= x.days) m = x.mult; }); return m; }
  function nextStreakStep(s) { return STREAK_STEPS.find((x) => s < x.days) || null; }
  function happyDemoActive() { return (d.happyUntil || 0) > Date.now(); }
  function happyScheduled() { const h = new Date().getHours(); return h >= HAPPY_FROM && h < HAPPY_TO; }
  function isHappy() { return happyDemoActive() || happyScheduled(); }
  function happyEndsAt() { return Math.max(happyDemoActive() ? d.happyUntil : 0, happyScheduled() ? todayAt(HAPPY_TO) : 0); }
  function nextHappyAt() { const t = todayAt(HAPPY_FROM); return t > Date.now() ? t : t + DAY; }
  function mult() {
    const s = streakMult(curStreak());
    const h = isHappy() ? 2 : 1;
    return { streak: s, happy: h, total: Math.round(s * h * 100) / 100 };
  }
  function seasonLabel() { return MONTHS[d.seasonM] + ' ' + d.seasonY; }
  function seasonCdTarget() { return d.seasonEnd - (d.dayOffset || 0) * DAY; }
  function daysLeft() { return Math.max(0, Math.ceil((d.seasonEnd - vnow()) / DAY)); }
  function rankIds() { return sortIds(d.points); }
  function myRank() { return rankIds().indexOf('me') + 1; }
  function seasonRewardFor(place) { return SEASON_REWARDS.find((r) => place >= r.from && place <= r.to) || SEASON_REWARDS[SEASON_REWARDS.length - 1]; }
  function stockLeft(r) { return r.stock == null ? null : (typeof d.stock[r.id] === 'number' ? d.stock[r.id] : r.stock); }
  function isOwned(r) { return r.category === 'virtual' && !!d.owned[r.id]; }
  function canBuy(r) { return !isOwned(r) && stockLeft(r) !== 0 && d.coins >= r.price; }
  function questState(q) {
    const def = QUEST_DEFS[q.type];
    const raw = def ? def.value(d.today) || 0 : 0;
    const done = raw >= q.target;
    const expired = !done && q.type === 'window' && q.deadline < 24 && new Date().getHours() >= q.deadline;
    return { val: Math.min(raw, q.target), done: done, expired: expired, pct: Math.min(100, (raw / q.target) * 100) };
  }
  function claimableCount() {
    const t = d.today;
    let n = t.quests.filter((q) => !q.claimed && questState(q).done).length;
    if (!t.chest && t.quests.every((q) => q.claimed)) n++;
    return n;
  }

  /* ---------- Дрібні UI-хелпери ---------- */
  let bumps = [];
  let gains = {};
  let meUpFlash = false;
  let activeTab = 'home';
  let shopCat = 'all';
  let shopSort = 'default';
  const barPrev = {};
  const numPrev = {};
  const freshSeen = {};

  // Прогрес-бар, що плавно анімується від попереднього значення
  function bar(key, pct, cls) {
    const to = Math.max(0, Math.min(100, pct || 0));
    const has = Object.prototype.hasOwnProperty.call(barPrev, key);
    const from = has ? (barPrev[key] <= to ? barPrev[key] : 0) : to;
    barPrev[key] = to;
    return '<div class="progress ' + (cls || '') + '"><span data-bar-to="' + to.toFixed(2) + '" style="width:' + from.toFixed(2) + '%"></span></div>';
  }
  function animateBars() {
    const els = $$('[data-bar-to]');
    if (!els.length) return;
    void document.body.offsetWidth;
    els.forEach((el) => { el.style.width = el.dataset.barTo + '%'; el.removeAttribute('data-bar-to'); });
  }
  function pop(key, val) {
    const changed = Object.prototype.hasOwnProperty.call(numPrev, key) && numPrev[key] !== val;
    numPrev[key] = val;
    return changed ? ' num-pop' : '';
  }
  function cd(ts) { return '<span class="num" data-cd="' + ts + '">' + V.countdown(ts - Date.now()) + '</span>'; }
  function updateCountdowns() {
    const now = Date.now();
    $$('[data-cd]').forEach((el) => { el.textContent = V.countdown(Number(el.dataset.cd) - now); });
  }
  function fixedAnchor(el) {
    const r = el.getBoundingClientRect();
    return { getBoundingClientRect: () => r };
  }
  function avatarHtml(o, cls) {
    const me = !!o.isMe;
    return '<div class="avatar ' + (cls || '') + (me ? ' avatar-me' : '') + (me && d.applied.frame_gold ? ' frame-gold' : '') + '">' + o.avatar + '</div>';
  }
  function nameHtml(o, short) {
    const rainbow = o.isMe && d.applied.nick_color;
    return '<span class="nick' + (rainbow ? ' nick-rainbow' : '') + '">' + esc(short ? o.short : o.name) + '</span>';
  }
  function titleHtml() {
    return d.applied.title_king ? '<span class="badge title-badge">👑 Король видач</span>' : '';
  }
  function tierBadge(i) {
    const t = TIERS[i];
    return '<span class="badge tier-badge tier-' + t.id + '">' + t.icon + ' Ліга ' + t.name + '</span>';
  }
  function emptyHtml(icon, text, extra) {
    return '<div class="empty"><div class="empty-icon">' + icon + '</div><div>' + text + '</div>' + (extra || '') + '</div>';
  }

  /* ---------- Топбар ---------- */
  function topStats() {
    const L = lvl();
    const t = TIERS[d.tier];
    return [
      { id: 'coins', icon: '🪙', value: fmt(d.coins), label: 'монет', kind: 'coin' },
      { id: 'level', icon: '⭐', value: 'Рів. ' + L.level, label: L.xpInLevel + '/' + L.xpForNext + ' XP', kind: 'xp' },
      { id: 'league', icon: t.icon, value: t.name, label: myRank() + ' місце', kind: 'primary' },
    ];
  }
  function subtitleText() { return 'Сезон «' + seasonLabel() + '» · Ліга ' + TIERS[d.tier].name; }

  const tb = V.topbar({
    title: 'Магазин + Ліга',
    subtitle: subtitleText(),
    icon: '🏆',
    stats: topStats(),
    onReset: function () { resetting = true; S.reset(); },
  });
  let lastTopSig = '';
  function renderTop() {
    const st = topStats();
    const sig = JSON.stringify(st) + subtitleText();
    const b = bumps;
    bumps = [];
    if (sig !== lastTopSig) {
      lastTopSig = sig;
      tb.update(st);
      const sub = tb.el.querySelector('.topbar-sub');
      if (sub) sub.textContent = subtitleText();
    }
    Array.from(new Set(b)).forEach((id) => tb.bump(id));
  }

  /* ---------- Головна ---------- */
  function renderHappy() {
    const el = $('#happy');
    if (!el) return;
    if (isHappy()) {
      el.innerHTML =
        '<div class="happy is-on" role="status">' +
          '<div class="happy-emoji">🍀</div>' +
          '<div class="happy-text"><b>Щаслива година!</b><span>Монети за кожну видачу подвоюються · ще ' + cd(happyEndsAt()) + '</span></div>' +
          '<div class="happy-x">x2</div>' +
        '</div>';
    } else {
      el.innerHTML =
        '<div class="happy">' +
          '<div class="happy-emoji">🍀</div>' +
          '<div class="happy-text"><b>Щаслива година x2</b><span>Щодня ' + HAPPY_FROM + ':00–' + HAPPY_TO + ':00 · почнеться через ' + cd(nextHappyAt()) + '</span></div>' +
          '<button class="btn btn-sm" type="button" data-action="happy-demo">Запустити зараз <span class="demo-tag">демо</span></button>' +
        '</div>';
    }
  }

  function stat(icon, label, value, sub, key, cls) {
    return '<div class="stat ' + (cls || '') + '">' +
      '<div class="stat-label"><span aria-hidden="true">' + icon + '</span>' + label + '</div>' +
      '<div class="stat-value num' + pop(key, value) + '">' + value + '</div>' +
      (sub ? '<div class="stat-sub">' + sub + '</div>' : '') +
    '</div>';
  }

  function renderProfile() {
    const el = $('#profile');
    if (!el) return;
    const me = V.me();
    const L = lvl();
    const tm = V.team(me.team);
    const t = d.today;
    const s = curStreak();
    const sm = streakMult(s);
    const date = cap(new Date(vnow()).toLocaleDateString('uk-UA', { weekday: 'long', day: 'numeric', month: 'long' }));
    el.classList.toggle('theme-space', !!d.applied.theme_space);
    el.innerHTML =
      '<div class="profile-top">' +
        avatarHtml(me, 'avatar-xl') +
        '<div class="profile-id">' +
          '<div class="tiny muted">' + esc(date) + (d.dayOffset ? ' · <span class="demo-tag">демо-день +' + d.dayOffset + '</span>' : '') + '</div>' +
          '<h2 class="profile-name">' + nameHtml(me) + '</h2>' +
          '<div class="profile-tags">' + titleHtml() +
            '<span class="badge">' + tm.icon + ' ' + esc(tm.name) + '</span>' + tierBadge(d.tier) +
          '</div>' +
        '</div>' +
        '<div class="level-chip"><small>рівень</small><b class="num' + pop('lvl', L.level) + '">' + L.level + '</b></div>' +
      '</div>' +
      '<div class="xp-line">' +
        '<div class="row"><b class="small">Досвід</b><span class="spacer"></span><span class="small muted num">' + L.xpInLevel + ' / ' + L.xpForNext + ' XP</span></div>' +
        bar('xp', L.pct, 'progress-xp') +
        '<div class="tiny faint">Ще ' + (L.xpForNext - L.xpInLevel) + ' XP до рівня ' + (L.level + 1) + ' · бонус +' + LEVEL_BONUS + ' 🪙. Досвід не витрачається.</div>' +
      '</div>' +
      '<div class="stat-grid">' +
        stat('🪙', 'Баланс', fmt(d.coins), 'монет', 'coins', 'stat-coin') +
        stat('📦', 'Сьогодні', String(t.issues), t.errors ? 'помилок: <b class="txt-danger">' + t.errors + '</b>' : 'без помилок 👌', 'today') +
        stat('🔥', 'Серія', s + ' ' + daysWord(s), 'множник <b>' + fmtMult(sm) + '</b>', 'streak', s >= 3 ? 'stat-hot' : '') +
        stat('📅', 'За місяць', fmt(d.monthIssues), issuesWord(d.monthIssues), 'month') +
      '</div>';
  }

  function streakDaysHtml() {
    const s = d.streak;
    const met = d.today.planMet;
    let html = '';
    for (let k = 6; k >= 0; k--) {
      const wd = new Date(vnow() - k * DAY).toLocaleDateString('uk-UA', { weekday: 'short' });
      const on = k === 0 ? met : k <= s;
      html += '<div class="sday' + (on ? ' on' : '') + (k === 0 ? ' today' : '') + '"><i>' + (on ? '🔥' : k === 0 ? '🎯' : '·') + '</i><span>' + esc(wd) + '</span></div>';
    }
    return html;
  }

  function renderPlan() {
    const el = $('#plan');
    if (!el) return;
    const t = d.today;
    const s = curStreak();
    const curM = streakMult(s);
    const next = nextStreakStep(s);
    let status;
    if (t.planMet) status = 'Сьогодні зараховано ✓';
    else if (d.streak > 0) status = 'Виконайте план сьогодні, щоб не втратити серію';
    else status = 'Виконайте план, щоб почати нову серію';
    const nextTxt = next ? 'Ще ' + (next.days - s) + ' ' + daysWord(next.days - s) + ' до ' + fmtMult(next.mult) : 'Максимальний множник!';
    const steps = [{ days: 0, mult: 1 }].concat(STREAK_STEPS);
    el.innerHTML =
      '<div class="card-title"><h3>🎯 Денний план</h3>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-action="next-day">⏭ Наступний день <span class="demo-tag">демо</span></button></div>' +
      '<div class="plan-line">' +
        '<span class="plan-big num' + pop('plan', t.quality) + '">' + Math.min(t.quality, PLAN) + '</span>' +
        '<span class="muted">/ ' + PLAN + ' якісних видач</span>' +
        '<span class="spacer"></span>' +
        (t.planMet ? '<span class="badge badge-success">✓ Виконано · +' + PLAN_BONUS + ' 🪙</span>' : '<span class="badge badge-coin">ще ' + (PLAN - t.quality) + ' · +' + PLAN_BONUS + ' 🪙</span>') +
      '</div>' +
      bar('plan', (t.quality / PLAN) * 100, 'progress-lg progress-success') +
      '<div class="tiny muted plan-note">Помилкові видачі в план не зараховуються' + (t.errors ? ' · сьогодні помилок: <b class="txt-danger">' + t.errors + '</b>' : '') + '</div>' +
      '<div class="divider"></div>' +
      '<div class="streak-head">' +
        '<div class="streak-flame' + (s >= 3 ? ' hot' : '') + '" aria-hidden="true">🔥</div>' +
        '<div class="streak-info"><div class="streak-num"><b class="num' + pop('streak-n', s) + '">' + s + '</b> ' + daysWord(s) + ' поспіль</div>' +
          '<div class="small muted">' + status + '</div></div>' +
        '<div class="mult-big" title="Множник монет за серію">' + fmtMult(curM) + '</div>' +
      '</div>' +
      '<div class="streak-days">' + streakDaysHtml() + '</div>' +
      '<div class="mult-ladder">' + steps.map((st) =>
        '<div class="mstep' + (s >= st.days ? ' reached' : '') + (curM === st.mult ? ' current' : '') + '"><b>' + fmtMult(st.mult) + '</b>' + (st.days ? st.days + ' ' + daysWord(st.days) : 'старт') + '</div>'
      ).join('') + '</div>' +
      '<div class="tiny muted streak-next">' + nextTxt + ' · множник діє на всі монети за видачі</div>';
  }

  function questRow(q, i) {
    const def = QUEST_DEFS[q.type];
    const st = questState(q);
    let hint = esc(def.hint);
    if (q.type === 'window' && !st.done && !st.expired && q.deadline < 24) hint = 'До ' + q.deadline + ':00 залишилось ' + cd(todayAt(q.deadline));
    if (st.expired) hint = 'Час вийшов — завтра буде новий квест';
    let action;
    if (q.claimed) action = '<span class="badge badge-success">✓ Отримано</span>';
    else if (st.done) action = '<button class="btn btn-coin btn-sm glow" type="button" data-action="claim" data-idx="' + i + '">Забрати</button>';
    else if (st.expired) action = '<span class="badge">⏰ Час вийшов</span>';
    else action = '';
    return '<div class="quest' + (st.done ? ' is-done' : '') + (q.claimed ? ' is-claimed' : '') + (st.expired ? ' is-expired' : '') + '">' +
      '<div class="quest-icon">' + def.icon + '</div>' +
      '<div class="quest-body">' +
        '<div class="quest-title">' + esc(def.title(q)) + '</div>' +
        bar('q' + i, st.pct, 'progress-sm' + (st.done ? ' progress-success' : '')) +
        '<div class="quest-meta tiny"><b class="num">' + st.val + '/' + q.target + '</b><span>·</span><span>' + hint + '</span></div>' +
      '</div>' +
      '<div class="quest-side">' +
        '<div class="quest-reward"><span class="badge badge-coin">+' + q.coins + ' 🪙</span><span class="badge badge-xp">+' + q.xp + ' XP</span></div>' +
        action +
      '</div>' +
    '</div>';
  }

  function renderQuests() {
    const el = $('#quests');
    if (!el) return;
    const t = d.today;
    const claimedN = t.quests.filter((q) => q.claimed).length;
    const all = claimedN === t.quests.length;
    let chestAction;
    if (t.chest) chestAction = '<span class="badge badge-success">✓ Відкрито</span>';
    else if (all) chestAction = '<button class="btn btn-coin btn-sm glow" type="button" data-action="chest">Відкрити · +' + CHEST_BONUS + ' 🪙</button>';
    else chestAction = '<span class="badge badge-coin">+' + CHEST_BONUS + ' 🪙</span>';
    el.innerHTML =
      '<div class="card-title"><h3>📜 Щоденні квести</h3><span class="tiny muted">оновлення через ' + cd(nextMidnight()) + '</span></div>' +
      '<div class="quests">' + t.quests.map(questRow).join('') + '</div>' +
      '<div class="chest' + (all && !t.chest ? ' is-ready' : '') + (t.chest ? ' is-open' : '') + '">' +
        '<div class="chest-icon">' + (t.chest ? '📭' : '🎁') + '</div>' +
        '<div class="chest-main"><b>Скриня дня</b><div class="tiny muted">' + (t.chest ? 'Повертайтесь завтра по нову' : 'Заберіть нагороди всіх квестів · ' + claimedN + '/' + t.quests.length) + '</div></div>' +
        chestAction +
      '</div>';
  }

  function feedRow(f) {
    const k = V.ISSUE_KINDS[f.k] || V.ISSUE_KINDS.ok;
    const err = f.k === 'error';
    const right = err
      ? '<span class="feed-coins zero">0 🪙</span>'
      : '<span class="feed-coins">+' + f.c + ' 🪙' + (f.m > 1 ? ' <span class="badge badge-coin">' + fmtMult(f.m) + '</span>' : '') + '</span>';
    return '<div class="list-row feed-row' + (err ? ' is-error' : '') + '">' +
      '<div class="feed-icon">' + k.icon + '</div>' +
      '<div class="feed-main"><div class="ellipsis">' + esc(k.label) + '</div><div class="tiny muted">' + V.timeAgo(f.ts) + (err ? ' · монети не нараховано' : '') + '</div></div>' +
      right +
    '</div>';
  }

  function renderFeed() {
    const el = $('#feed');
    if (!el) return;
    const t = d.today;
    const q = t.issues ? Math.round((t.quality / t.issues) * 100) : 100;
    const qc = q >= 95 ? 'badge-success' : q >= 85 ? 'badge-warn' : 'badge-danger';
    el.innerHTML =
      '<div class="card-title"><h3>🧾 Останні видачі</h3><span class="badge ' + qc + '">Якість сьогодні · ' + q + '%</span></div>' +
      (d.feed.length ? '<div class="list">' + d.feed.slice(0, 6).map(feedRow).join('') + '</div>' : emptyHtml('📭', 'Видач ще не було')) +
      '<div class="tip tiny">💡 Видача з помилкою дає <b>0 🪙</b>, 0 очок ліги й обнуляє серію без помилок. Якість важливіша за кількість.</div>';
  }

  function renderMini() {
    const el = $('#mini-league');
    if (!el) return;
    const ids = rankIds();
    const i = ids.indexOf('me');
    const place = i + 1;
    const N = ids.length;
    const tier = TIERS[d.tier];
    let zone;
    if (place <= PROMO) zone = '<span class="badge badge-success">▲ Зона підвищення</span>';
    else if (TIERS[d.tier - 1] && place > N - RELEG) zone = '<span class="badge badge-danger">▼ Зона пониження</span>';
    else {
      const need = d.points[ids[PROMO - 1]] - d.points.me + 1;
      zone = '<span class="badge">До топ-3: ' + fmt(need) + ' ' + pointsWord(need) + '</span>';
    }
    const rows = [ids[i - 1], 'me', ids[i + 1]].filter(Boolean).map((id) => {
      const o = V.op(id);
      const p = ids.indexOf(id) + 1;
      const gap = d.points[id] - d.points.me;
      let right;
      if (id === 'me') right = '<b class="num">' + fmt(d.points.me) + '</b>';
      else if (gap >= 0) right = '<span class="tiny muted">попереду на</span> <b class="num txt-danger">' + fmt(gap) + '</b>';
      else right = '<span class="tiny muted">позаду на</span> <b class="num txt-success">' + fmt(-gap) + '</b>';
      return '<div class="list-row mini-row' + (id === 'me' ? ' is-me' : '') + '">' +
        '<span class="mini-p num">' + (p <= 3 ? MEDALS[p - 1] : p) + '</span>' +
        avatarHtml(o, 'avatar-sm') +
        '<span class="ellipsis mini-name">' + nameHtml(o, true) + '</span>' +
        '<span class="mini-gap">' + right + '</span>' +
      '</div>';
    }).join('');
    el.innerHTML =
      '<div class="card-title"><h3>' + tier.icon + ' Ліга ' + tier.name + '</h3>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-action="tab" data-tab="liga">Таблиця →</button></div>' +
      '<div class="mini-rank">' +
        '<div class="mini-place tier-' + tier.id + '"><b class="num' + pop('mini-place', place) + '">' + place + '</b><small>/' + N + '</small></div>' +
        '<div><div class="small muted">місце в сезоні «' + esc(seasonLabel()) + '»</div>' + zone + '</div>' +
      '</div>' +
      '<div class="list mini-rows">' + rows + '</div>' +
      '<div class="tiny faint mini-foot">До кінця сезону ' + daysLeft() + ' ' + daysWord(daysLeft()) + ' · нагорода зараз: +' + fmt(seasonRewardFor(place).coins) + ' 🪙</div>';
  }

  function renderMult() {
    const m = mult();
    const chip = m.total > 1
      ? '<span class="badge badge-coin mult-chip' + (m.happy > 1 ? ' is-happy' : '') + '">🔥 ' + fmtMult(m.total) + '</span>'
      : '<span class="badge">x1</span>';
    $$('[data-mult]').forEach((el) => { el.innerHTML = chip; });
    const parts = ['серія ' + fmtMult(m.streak)];
    if (m.happy > 1) parts.push('щаслива година x2');
    const line = 'Множник монет: ' + parts.join(' × ') + (m.happy > 1 ? ' = <b>' + fmtMult(m.total) + '</b>' : '');
    $$('[data-mult-line]').forEach((el) => { el.innerHTML = line; });
    $$('.issue-card').forEach((el) => { el.classList.toggle('is-happy', m.happy > 1); });
    $$('.issue-panel').forEach((p) => { p.classList.toggle('has-fire', !!d.applied.anim_fire); });
  }

  function renderHome() {
    renderHappy();
    renderProfile();
    renderPlan();
    renderQuests();
    renderFeed();
    renderMini();
  }

  /* ---------- Ліга ---------- */
  function renderLeagueHead() {
    const el = $('#league-head');
    if (!el) return;
    const tier = TIERS[d.tier];
    const place = myRank();
    const dl = daysLeft();
    const up = TIERS[d.tier + 1], down = TIERS[d.tier - 1];
    const total = Math.max(1, d.seasonEnd - d.seasonStart);
    const elapsed = Math.max(0, Math.min(100, ((vnow() - d.seasonStart) / total) * 100));
    const rules = (up ? 'Топ-' + PROMO + ' переходять у ' + up.name : 'Топ-' + PROMO + ' — призери найвищої ліги') +
      (down ? ', останні ' + RELEG + ' — у ' + down.name : '') + '.';
    el.innerHTML =
      '<div class="league-top">' +
        '<div class="season-box">' +
          '<div class="tiny muted upper">Поточний сезон</div>' +
          '<h2 class="season-name">' + esc(seasonLabel()) + '</h2>' +
          '<div class="small muted">Залишилось <b>' + dl + ' ' + daysWord(dl) + '</b> · ' + cd(seasonCdTarget()) + '</div>' +
        '</div>' +
        '<div class="my-division tier-' + tier.id + '">' +
          '<div class="tier-emblem big">' + tier.icon + '</div>' +
          '<div><div class="tiny muted">Ваша ліга</div><div class="division-name">' + tier.name + '</div><div class="small"><b class="num' + pop('lh-place', place) + '">' + place + '</b> місце з ' + N_OPS + '</div></div>' +
        '</div>' +
      '</div>' +
      '<div class="season-progress">' + bar('season', elapsed, 'progress-sm') + '</div>' +
      '<div class="tier-ladder">' + TIERS.map((t, i) =>
        '<div class="tier-step tier-' + t.id + (i === d.tier ? ' is-current' : '') + (i < d.tier ? ' is-passed' : '') + '">' +
          '<div class="tier-emblem">' + t.icon + '</div><span>' + t.name + '</span>' + (i === d.tier ? '<em>ви тут</em>' : '') +
        '</div>'
      ).join('<div class="tier-arrow" aria-hidden="true">›</div>') + '</div>' +
      '<div class="league-actions">' +
        '<span class="small muted">' + rules + '</span>' +
        '<button class="btn btn-ghost btn-sm" type="button" data-action="end-season">⏩ Завершити сезон <span class="demo-tag">демо</span></button>' +
      '</div>';
  }

  function lbRow(id, place, N) {
    const o = V.op(id);
    const me = !!o.isMe;
    const tm = V.team(o.team);
    const hasDown = !!TIERS[d.tier - 1];
    const zone = place <= PROMO ? ' zone-up' : (hasDown && place > N - RELEG ? ' zone-down' : '');
    const start = d.dayStartRanks[id];
    const diff = start ? start - place : 0;
    const trend = diff > 0 ? '<span class="txt-success">▲' + diff + '</span>' : diff < 0 ? '<span class="txt-danger">▼' + (-diff) + '</span>' : '<span class="faint">—</span>';
    const gain = gains[id];
    return '<div class="list-row lb-row' + zone + (me ? ' is-me' : '') + (me && meUpFlash ? ' me-up' : '') + (gain ? ' has-gain' : '') + '" data-row="' + id + '">' +
      '<div class="lb-place' + (place <= 3 ? ' medal' : '') + '">' + (place <= 3 ? MEDALS[place - 1] : place) + '</div>' +
      avatarHtml(o, '') +
      '<div class="lb-name"><div class="lb-nm ellipsis">' + nameHtml(o) + (me ? titleHtml() : '') + '</div>' +
        '<div class="tiny muted ellipsis">' + tm.icon + ' ' + esc(tm.name) + (me ? ' · це ви' : '') + '</div></div>' +
      '<div class="lb-trend" title="Зміна місця за сьогодні">' + trend + '</div>' +
      '<div class="lb-pts num"><b>' + fmt(d.points[id]) + '</b>' + (gain ? '<span class="gain">+' + gain + '</span>' : '') + '</div>' +
    '</div>';
  }

  function renderTable() {
    const host = $('#lb');
    if (!host) return;
    const visible = host.offsetParent !== null;
    const old = {};
    if (visible) $$('[data-row]', host).forEach((el) => { old[el.dataset.row] = el.getBoundingClientRect().top; });
    const ids = rankIds();
    const N = ids.length;
    const tier = TIERS[d.tier];
    const up = TIERS[d.tier + 1], down = TIERS[d.tier - 1];
    let html = '';
    ids.forEach((id, i) => {
      const place = i + 1;
      if (place === 1) html += '<div class="zone-label up">' + (up ? '▲ Зона підвищення → ' + up.name : '▲ Призові місця') + '</div>';
      if (place === PROMO + 1) html += '<div class="zone-sep"></div>';
      if (down && place === N - RELEG + 1) html += '<div class="zone-label down">▼ Зона пониження → ' + down.name + '</div>';
      html += lbRow(id, place, N);
    });
    host.innerHTML = html;
    const title = $('#lb-title');
    if (title) title.innerHTML = tier.icon + ' Ліга ' + tier.name + ' <span class="muted small">· ' + N + ' учасників</span>';
    if (!visible) return;
    const moved = [];
    $$('[data-row]', host).forEach((el) => {
      const prev = old[el.dataset.row];
      if (prev == null) return;
      const dy = prev - el.getBoundingClientRect().top;
      if (Math.abs(dy) > 1) {
        el.style.transition = 'none';
        el.style.transform = 'translateY(' + dy + 'px)';
        moved.push(el);
      }
    });
    if (moved.length) {
      void host.offsetHeight;
      moved.forEach((el) => {
        el.style.transition = 'transform .65s cubic-bezier(.2,.8,.2,1)';
        el.style.transform = '';
      });
    }
  }

  function renderSeasonRewards() {
    const el = $('#season-rewards');
    if (!el) return;
    const place = myRank();
    const up = TIERS[d.tier + 1], down = TIERS[d.tier - 1];
    el.innerHTML =
      '<div class="card-title"><h3>🎁 Нагороди сезону</h3><span class="tiny muted">після завершення</span></div>' +
      '<div class="list">' + SEASON_REWARDS.map((r) => {
        const mine = place >= r.from && place <= r.to;
        const label = r.from === r.to
          ? (r.from <= 3 ? MEDALS[r.from - 1] + ' ' : '') + r.from + ' місце'
          : r.from + '–' + r.to + ' місця';
        let move = '';
        if (r.to <= PROMO && up) move = '<span class="badge badge-success">▲ ' + up.name + '</span>';
        else if (r.from > N_OPS - RELEG && down) move = '<span class="badge badge-danger">▼ ' + down.name + '</span>';
        return '<div class="list-row sr-row' + (mine ? ' is-me' : '') + '">' +
          '<div class="sr-place">' + label + (mine ? '<div class="tiny sr-you">ви тут</div>' : '') + '</div>' +
          '<div class="sr-reward"><b class="num">+' + fmt(r.coins) + ' 🪙</b>' + (r.extra ? '<div class="tiny muted">' + r.extra + '</div>' : '') + '</div>' +
          move +
        '</div>';
      }).join('') + '</div>';
  }

  function renderHistory() {
    const el = $('#season-history');
    if (!el) return;
    el.innerHTML =
      '<div class="card-title"><h3>📜 Минулі сезони</h3></div>' +
      (d.history.length
        ? '<div class="list">' + d.history.map((h) => {
            const t = TIERS[h.tier] || TIERS[0];
            return '<div class="list-row hist-row">' +
              '<div class="tier-emblem sm tier-' + t.id + '">' + t.icon + '</div>' +
              '<div class="hist-main"><b>' + esc(h.label) + '</b><div class="tiny muted">' + t.name + ' · ' + h.rank + ' місце' + (h.rank === 1 ? ' · 🏆 Чемпіон' : '') + '</div></div>' +
              '<div class="hist-side">' + (h.move > 0 ? '<span class="badge badge-success">▲</span>' : h.move < 0 ? '<span class="badge badge-danger">▼</span>' : '') +
                '<b class="num">+' + fmt(h.coins) + ' 🪙</b></div>' +
            '</div>';
          }).join('') + '</div>'
        : emptyHtml('🗓️', 'Це ваш перший сезон'));
  }

  function renderLeague() {
    renderLeagueHead();
    renderTable();
    renderSeasonRewards();
    renderHistory();
  }

  /* ---------- Магазин ---------- */
  function rewardCard(r) {
    const left = stockLeft(r);
    const owned = isOwned(r);
    const out = left === 0;
    const lack = r.price - d.coins;
    const catCls = r.category === 'virtual' ? 'badge-primary' : r.category === 'social' ? 'badge-info' : 'badge-success';
    const badges = ['<span class="badge ' + catCls + '">' + esc(V.REWARD_CATEGORIES[r.category] || '') + '</span>'];
    if (r.approval) badges.push('<span class="badge badge-warn">👔 Потрібне підтвердження керівника</span>');
    if (left != null) badges.push(out ? '<span class="badge badge-danger">Розібрали</span>' : '<span class="badge' + (left <= 3 ? ' badge-danger' : '') + '">Залишилось ' + left + '</span>');
    let action;
    let goal = '';
    if (owned) {
      action = d.applied[r.id]
        ? '<span class="badge badge-success">✓ Застосовано</span>'
        : '<button class="btn btn-soft btn-sm" type="button" data-action="apply" data-id="' + r.id + '">✨ Застосувати</button>';
    } else if (out) {
      action = '<button class="btn btn-sm" type="button" disabled>Немає в наявності</button>';
    } else if (lack > 0) {
      action = '<button class="btn btn-sm" type="button" disabled>Не вистачає ' + fmt(lack) + ' 🪙</button>';
      const n = Math.ceil(lack / Math.max(1, 10 * mult().total));
      goal = '<div class="goal">' + bar('g-' + r.id, (d.coins / r.price) * 100, 'progress-sm progress-coin') +
        '<div class="tiny muted">≈ ' + n + ' ' + issuesWord(n) + ' без помилок до мети</div></div>';
    } else {
      action = '<button class="btn btn-primary btn-sm" type="button" data-action="buy" data-id="' + r.id + '">Купити</button>';
    }
    return '<article class="card reward-card cat-' + r.category + (lack > 0 && !owned ? ' is-short' : '') + (out ? ' is-out' : '') + (owned ? ' is-owned' : '') + '">' +
      '<div class="reward-top">' +
        '<div class="reward-icon">' + r.icon + '</div>' +
        '<div class="reward-info"><div class="reward-title">' + esc(r.title) + '</div><div class="reward-desc">' + esc(r.desc) + '</div></div>' +
      '</div>' +
      '<div class="reward-badges">' + badges.join('') + '</div>' +
      goal +
      '<div class="reward-foot">' +
        '<div class="price num">' + (owned ? '<span class="small muted">Придбано</span>' : '<span aria-hidden="true">🪙</span> ' + fmt(r.price)) + '</div>' +
        action +
      '</div>' +
    '</article>';
  }

  function renderShop() {
    const head = $('#shop-bar'), grid = $('#shop-grid');
    if (!head || !grid) return;
    const cats = [['all', 'Усі'], ['real', V.REWARD_CATEGORIES.real], ['virtual', V.REWARD_CATEGORIES.virtual], ['social', V.REWARD_CATEGORIES.social]];
    const count = (c) => V.REWARDS.filter((r) => c === 'all' || r.category === c).length;
    const sorts = [['default', 'Рекомендовані'], ['afford', 'Доступні зараз'], ['price-asc', 'Спочатку дешевші'], ['price-desc', 'Спочатку дорожчі']];
    const affordable = V.REWARDS.filter(canBuy).length;
    head.innerHTML =
      '<div class="shop-top">' +
        '<div><h2>🛍️ Магазин бонусів</h2><div class="small muted">Доступно зараз: <b>' + affordable + '</b> з ' + V.REWARDS.length + ' · реальні бонуси погоджує керівник</div></div>' +
        '<div class="shop-balance"><span class="tiny muted">Ваш баланс</span><span class="shop-coins num' + pop('shop-coins', d.coins) + '">🪙 ' + fmt(d.coins) + '</span></div>' +
      '</div>' +
      '<div class="shop-tools">' +
        '<div class="tabs shop-tabs" role="tablist" aria-label="Категорії">' + cats.map((c) =>
          '<button class="tab" type="button" role="tab" data-action="cat" data-cat="' + c[0] + '" aria-selected="' + (shopCat === c[0]) + '">' + esc(c[1]) + ' <span class="tab-count">' + count(c[0]) + '</span></button>'
        ).join('') + '</div>' +
        '<label class="sort"><span class="small muted">Сортування</span><select class="select" id="shop-sort">' + sorts.map((s) =>
          '<option value="' + s[0] + '"' + (shopSort === s[0] ? ' selected' : '') + '>' + s[1] + '</option>'
        ).join('') + '</select></label>' +
      '</div>';
    let items = V.REWARDS.filter((r) => shopCat === 'all' || r.category === shopCat);
    if (shopSort === 'price-asc') items = items.slice().sort((a, b) => a.price - b.price);
    else if (shopSort === 'price-desc') items = items.slice().sort((a, b) => b.price - a.price);
    else if (shopSort === 'afford') items = items.slice().sort((a, b) => ((canBuy(b) ? 1 : 0) - (canBuy(a) ? 1 : 0)) || a.price - b.price);
    grid.innerHTML = items.length ? items.map(rewardCard).join('') : emptyHtml('🛒', 'У цій категорії поки порожньо');
  }

  /* ---------- Замовлення ---------- */
  function orderRow(o) {
    const r = V.reward(o.rid);
    if (!r) return '';
    let status;
    if (o.status === 'pending') status = '<span class="badge badge-warn"><span class="spin" aria-hidden="true">⏳</span> Очікує підтвердження</span>';
    else if (o.status === 'approved') status = '<span class="badge badge-success">✅ Підтверджено керівником</span>';
    else status = '<span class="badge badge-info">🎁 Отримано</span>';
    let note = '';
    if (o.note && o.note.to) {
      const c = V.op(o.note.to);
      note = '<div class="tiny order-note">💌 для ' + esc(c ? c.short : 'колеги') + (o.note.msg ? ': «' + esc(o.note.msg) + '»' : '') + '</div>';
    }
    let act = '';
    if (r.category === 'virtual' && d.owned[r.id]) {
      act = d.applied[r.id]
        ? '<button class="btn btn-ghost btn-sm" type="button" data-action="unapply" data-id="' + r.id + '">Зняти</button>'
        : '<button class="btn btn-soft btn-sm" type="button" data-action="apply" data-id="' + r.id + '">✨ Застосувати</button>';
    }
    const sub = o.status === 'pending' ? ' · керівник розглядає запит…' : '';
    return '<div class="list-row order-row' + (o.status === 'pending' ? ' is-pending' : '') + (Date.now() - o.ts < 4000 ? ' is-new' : '') + '">' +
      '<div class="order-icon">' + r.icon + '</div>' +
      '<div class="order-main"><div class="order-title">' + esc(r.title) + '</div>' +
        '<div class="tiny muted">' + V.timeAgo(o.ts) + ' · −' + fmt(r.price) + ' 🪙' + sub + '</div>' + note + '</div>' +
      '<div class="order-side">' + status + act + '</div>' +
    '</div>';
  }

  function renderStyle() {
    const el = $('#style-card');
    if (!el) return;
    const me = V.me();
    const tm = V.team(me.team);
    const virt = V.REWARDS.filter((r) => r.category === 'virtual');
    const ownedN = virt.filter((r) => d.owned[r.id]).length;
    el.innerHTML =
      '<div class="card-title"><h3>✨ Мій стиль</h3><span class="tiny muted">' + ownedN + '/' + virt.length + ' предметів</span></div>' +
      '<div class="small muted">Так вас бачать колеги в рейтингу:</div>' +
      '<div class="style-preview' + (d.applied.theme_space ? ' theme-space' : '') + '">' +
        '<div class="list-row lb-row is-me">' +
          '<div class="lb-place">' + myRank() + '</div>' + avatarHtml(me, '') +
          '<div class="lb-name"><div class="lb-nm ellipsis">' + nameHtml(me) + titleHtml() + '</div><div class="tiny muted ellipsis">' + tm.icon + ' ' + esc(tm.name) + '</div></div>' +
          '<div class="lb-pts num"><b>' + fmt(d.points.me) + '</b></div>' +
        '</div>' +
      '</div>' +
      '<div class="style-slots">' + virt.map((r) => {
        const owned = !!d.owned[r.id];
        const on = !!d.applied[r.id];
        let btn;
        if (!owned) btn = '<button class="btn btn-ghost btn-sm" type="button" data-action="shop-virtual">🔒 ' + fmt(r.price) + ' 🪙</button>';
        else if (on) btn = '<button class="btn btn-ghost btn-sm" type="button" data-action="unapply" data-id="' + r.id + '">Зняти</button>';
        else btn = '<button class="btn btn-primary btn-sm" type="button" data-action="apply" data-id="' + r.id + '">Застосувати</button>';
        return '<div class="slot' + (owned ? ' is-owned' : '') + (on ? ' is-on' : '') + '">' +
          '<div class="slot-icon">' + r.icon + '</div>' +
          '<div class="slot-main"><div class="slot-title">' + esc(r.title) + (on ? ' <span class="badge badge-success">активно</span>' : '') + '</div>' +
            '<div class="tiny muted">' + esc(COSMETIC_INFO[r.id] || r.desc) + '</div></div>' +
          btn +
        '</div>';
      }).join('') + '</div>';
  }

  function renderOrders() {
    renderStyle();
    const host = $('#orders-list');
    const sum = $('#orders-sum');
    if (!host) return;
    const pending = d.orders.filter((o) => o.status === 'pending').length;
    if (sum) sum.innerHTML = d.orders.length + ' ' + plural(d.orders.length, 'замовлення', 'замовлення', 'замовлень') + (pending ? ' · <b class="txt-warn">' + pending + ' очікує</b>' : '') + ' · витрачено ' + fmt(d.spent) + ' 🪙';
    host.innerHTML = d.orders.length
      ? d.orders.map(orderRow).join('')
      : emptyHtml('🛍️', 'Замовлень поки немає', '<button class="btn btn-primary btn-sm" type="button" data-action="tab" data-tab="shop">До магазину</button>');
  }

  /* ---------- Досягнення ---------- */
  function renderAch() {
    const head = $('#ach-head'), grid = $('#ach-grid');
    if (!head || !grid) return;
    const n = BADGES.filter((b) => d.badges[b.id]).length;
    const earned = BADGES.filter((b) => d.badges[b.id]).reduce((a, b) => a + b.reward, 0);
    head.innerHTML =
      '<div class="ach-summary">' +
        '<div class="ach-count"><b class="num">' + n + '</b><small>/' + BADGES.length + '</small></div>' +
        '<div class="ach-sum-text"><h3>Досягнення</h3><div class="small muted">Кожне відкрите досягнення приносить монети · зароблено ' + fmt(earned) + ' 🪙</div>' +
          bar('ach', (n / BADGES.length) * 100, 'progress-coin') + '</div>' +
      '</div>';
    grid.innerHTML = BADGES.map((b) => {
      const at = d.badges[b.id];
      const val = Math.min(b.value() || 0, b.target);
      const fresh = !!at && Date.now() - at < 60000 && !freshSeen[b.id];
      if (fresh) freshSeen[b.id] = true;
      let prog;
      if (at) prog = '<span class="badge badge-success">✓ ' + (Date.now() - at < 60000 ? 'щойно' : esc(V.timeAgo(at))) + '</span>';
      else if (b.progressText) prog = '<div class="tiny muted">' + esc(b.progressText()) + '</div>';
      else prog = bar('a-' + b.id, (val / b.target) * 100, 'progress-sm') + '<div class="tiny muted num">' + fmt(val) + ' / ' + fmt(b.target) + '</div>';
      return '<div class="card ach-card ' + (at ? 'is-unlocked' : 'is-locked') + (fresh ? ' is-fresh' : '') + '">' +
        '<div class="ach-icon' + (at ? '' : ' locked') + '">' + b.icon + '</div>' +
        '<div class="ach-title">' + esc(b.title) + '</div>' +
        '<div class="tiny muted ach-desc">' + esc(b.desc) + '</div>' +
        '<div class="ach-prog">' + prog + '</div>' +
        '<span class="badge badge-coin">+' + b.reward + ' 🪙</span>' +
      '</div>';
    }).join('');
  }

  /* ---------- Загальний рендер ---------- */
  function renderTabCounts() {
    const pending = d.orders.filter((o) => o.status === 'pending').length;
    const oc = $('#orders-count');
    if (oc) { oc.textContent = pending ? String(pending) : ''; oc.classList.toggle('is-hot', pending > 0); }
    const ac = $('#ach-count');
    if (ac) ac.textContent = BADGES.filter((b) => d.badges[b.id]).length + '/' + BADGES.length;
    const hc = $('#home-count');
    if (hc) { const n = claimableCount(); hc.textContent = n ? '🎁 ' + n : ''; }
  }

  function renderAll() {
    renderTop();
    renderTabCounts();
    renderMult();
    if (activeTab === 'home') renderHome();
    else if (activeTab === 'liga') renderLeague();
    else if (activeTab === 'shop') renderShop();
    else if (activeTab === 'orders') renderOrders();
    else if (activeTab === 'ach') renderAch();
    animateBars();
    meUpFlash = false;
    gains = {};
  }

  /* ---------- Перевірки після змін ---------- */
  let lastLevel = lvl().level;
  function checkLevel() {
    const L = lvl().level;
    if (L > lastLevel) {
      const bonus = (L - lastLevel) * LEVEL_BONUS;
      d.coins += bonus;
      bumps.push('level', 'coins');
      setTimeout(() => { V.confetti(130); V.toast('⬆️ Новий рівень ' + L + '! Бонус +' + bonus + ' 🪙', 'coin', 3600); }, 200);
    }
    lastLevel = L;
  }

  function checkBadges() {
    const fresh = BADGES.filter((b) => !d.badges[b.id] && (b.value() || 0) >= b.target);
    if (!fresh.length) return;
    fresh.forEach((b) => { d.badges[b.id] = Date.now(); d.coins += b.reward; });
    bumps.push('coins');
    setTimeout(() => V.confetti(150), 450);
    fresh.forEach((b, i) => {
      setTimeout(() => V.toast('🏅 Нове досягнення «' + esc(b.title) + '» · +' + b.reward + ' 🪙', 'coin', 3800), 500 + i * 900);
    });
  }

  function commit() {
    checkLevel();
    checkBadges();
    save();
    renderAll();
  }

  /* ---------- Видачі ---------- */
  function issueSummary(results, coins, errors, m) {
    const mtag = m.total > 1 && coins ? ' <span class="badge badge-coin">' + fmtMult(m.total) + '</span>' : '';
    if (results.length === 1) {
      const r = results[0];
      if (r.kind === 'error') return '⚠️ ' + esc(r.label) + ' · <b class="txt-danger">0 🪙</b> · серію без помилок обнулено';
      return r.icon + ' ' + esc(r.label) + ' · <b>+' + coins + ' 🪙</b>' + mtag;
    }
    const n = results.length;
    return '📦 ' + n + ' ' + issuesWord(n) + ' · <b>+' + coins + ' 🪙</b>' + mtag +
      (errors ? ' · <span class="txt-danger">⚠️ ' + errors + ' з помилкою → 0 🪙</span>' : '');
  }

  function fireBurst(panel) {
    const btn = panel.querySelector('.issue-btn');
    if (!btn) return;
    btn.classList.remove('fire-burst');
    void btn.offsetWidth;
    btn.classList.add('fire-burst');
    [0, 1, 2].forEach((i) => setTimeout(() => V.floatText(btn, '🔥'), 80 + i * 120));
  }

  function handleIssue(results, anchor) {
    if (!results || !results.length) return;
    const t = d.today;
    const m = mult();
    const before = rankIds();
    const myB = before.indexOf('me');
    const wasPlan = t.planMet;
    const wq = t.quests.find((q) => q.type === 'window');
    const inWindow = !!wq && new Date().getHours() < wq.deadline;
    const happy = m.happy > 1;
    let coins = 0, base = 0, xp = 0, errors = 0;

    results.forEach((r) => {
      const c = Math.round(r.coins * m.total);
      coins += c; base += r.coins; xp += r.xp;
      d.totalIssues++; d.monthIssues++; t.issues++;
      if (happy) d.happyIssues++;
      if (r.kind === 'error') {
        errors++; t.errors++; d.cleanRun = 0; t.run = 0;
      } else {
        t.quality++; d.cleanRun++; t.run++;
        if (d.cleanRun > d.bestClean) d.bestClean = d.cleanRun;
        if (t.run > t.bestRun) t.bestRun = t.run;
        if (inWindow) t.windowIssues++;
        if (r.kind === 'star') { t.stars++; d.totalStars++; }
      }
      d.feed.unshift({ k: r.kind, base: r.coins, c: c, m: r.coins ? m.total : 1, ts: r.ts || Date.now() });
    });
    if (d.feed.length > 40) d.feed.length = 40;
    d.coins += coins;
    d.xp += xp;
    d.points.me += base;
    if (base) gains.me = base;

    const panel = anchor && anchor.closest ? anchor.closest('.issue-panel') : null;
    const last = panel ? panel.querySelector('.issue-last') : null;
    if (last) last.innerHTML = issueSummary(results, coins, errors, m);
    if (coins > base && anchor) {
      setTimeout(() => V.floatText(anchor, '🔥 ' + fmtMult(m.total) + ' · +' + (coins - base) + ' бонус', 'var(--warn)'), 280);
    }
    if (d.applied.anim_fire && panel && coins) fireBurst(panel);
    if (errors && panel) { panel.classList.remove('shake'); void panel.offsetWidth; panel.classList.add('shake'); }
    if (results.length === 1 && errors) V.toast('⚠️ Помилка в документах — 0 🪙. Якість важливіша за кількість', 'danger', 3000);
    if (coins) bumps.push('coins');

    // денний план
    if (!wasPlan && t.quality >= PLAN) {
      t.planMet = true;
      d.coins += PLAN_BONUS;
      const s = curStreak();
      setTimeout(() => {
        V.confetti(120);
        V.toast('🎯 Денний план виконано! +' + PLAN_BONUS + ' 🪙 · серія ' + s + ' ' + daysWord(s), 'success', 3800);
      }, 350);
    }

    // обгони в лізі
    const after = rankIds();
    const myA = after.indexOf('me');
    if (myA < myB) {
      const names = before.slice(myA, myB).map((id) => V.op(id).short);
      const who = names.length === 1 ? names[0] : names[0] + ' та ще ' + (names.length - 1);
      meUpFlash = true;
      bumps.push('league');
      setTimeout(() => V.toast('🚀 Ви обігнали ' + esc(who) + '! Тепер ви на ' + (myA + 1) + ' місці', 'success', 3200), 150);
      if (myA + 1 <= PROMO && myB + 1 > PROMO) {
        const up = TIERS[d.tier + 1];
        setTimeout(() => V.toast('▲ Ви в зоні підвищення' + (up ? ' — до ліги ' + up.name : '') + '!', 'success', 3200), 1000);
      }
    }
    commit();
  }

  /* ---------- Квести ---------- */
  function claimQuest(idx, btn) {
    const q = d.today.quests[idx];
    if (!q || q.claimed || !questState(q).done) return;
    const a = fixedAnchor(btn);
    q.claimed = true;
    d.coins += q.coins;
    d.xp += q.xp;
    d.questsDone++;
    V.floatText(a, '+' + q.coins + ' 🪙');
    setTimeout(() => V.floatText(a, '+' + q.xp + ' XP', 'var(--xp)'), 220);
    V.confetti(45);
    V.toast('📜 Квест виконано! +' + q.coins + ' 🪙 · +' + q.xp + ' XP', 'coin');
    bumps.push('coins');
    commit();
  }

  function claimChest(btn) {
    const t = d.today;
    if (t.chest || !t.quests.every((q) => q.claimed)) return;
    const a = fixedAnchor(btn);
    t.chest = true;
    d.coins += CHEST_BONUS;
    V.floatText(a, '+' + CHEST_BONUS + ' 🪙');
    V.confetti(110);
    V.toast('🎁 Скриню дня відкрито! +' + CHEST_BONUS + ' 🪙', 'coin');
    bumps.push('coins');
    commit();
  }

  /* ---------- Щаслива година ---------- */
  let lastHappy = isHappy();
  function startHappyDemo() {
    d.happyUntil = Date.now() + HAPPY_DEMO_MS;
    lastHappy = true;
    V.confetti(50);
    V.toast('🍀 Щаслива година почалась! Усі монети x2 на 5 хвилин', 'success', 3200);
    commit();
  }

  /* ---------- Дні та сезони ---------- */
  function nextDay(auto) {
    const t = d.today;
    const gap = auto ? Math.max(1, Math.round((keyToTs(dateKey()) - keyToTs(t.realDate)) / DAY)) : 1;
    let msg, type = 'info';
    if (t.planMet && gap === 1) {
      d.streak += 1;
      msg = '🔥 Серія триває: ' + d.streak + ' ' + daysWord(d.streak) + ' · множник ' + fmtMult(streakMult(d.streak));
      type = 'success';
    } else if (d.streak > 0 || t.planMet) {
      const lost = d.streak + (t.planMet ? 1 : 0);
      d.streak = 0;
      msg = '💔 Серію з ' + lost + ' ' + daysWord(lost) + ' перервано. Почніть нову сьогодні!';
      type = 'danger';
    } else {
      msg = '☀️ Новий день — новий план!';
    }
    const k = Math.min(gap, 5);
    V.bots().forEach((b) => { d.points[b.id] += Math.round(b.skill * k * (100 + Math.random() * 80)); });
    if (!auto) d.dayOffset = (d.dayOffset || 0) + 1;
    d.dayIndex = (d.dayIndex || 0) + 1;
    d.today = makeToday(d.dayIndex, false);
    d.dayStartRanks = rankMapOf(d.points);
    d.happyUntil = 0;
    lastHappy = isHappy();
    setTimeout(() => V.toast(msg, type, 3800), 60);
    if (vnow() >= d.seasonEnd) endSeason();
  }

  function askNextDay() {
    const t = d.today;
    const ask = !t.planMet && d.streak > 0
      ? V.confirm('Завершити день?', '<p>План ще не виконано (' + t.quality + '/' + PLAN + '). Серія з <b>' + d.streak + ' ' + daysWord(d.streak) + '</b> згорить, а множник впаде до x1.</p><p class="small muted">Колеги за день теж наберуть очок у лізі.</p>', 'Так, далі')
      : Promise.resolve(true);
    ask.then((ok) => { if (!ok) return; nextDay(false); commit(); });
  }

  function endSeason() {
    const ids = rankIds();
    const N = ids.length;
    const place = ids.indexOf('me') + 1;
    const rw = seasonRewardFor(place);
    const oldTier = d.tier;
    let move = 0;
    if (place <= PROMO && d.tier < TIERS.length - 1) { d.tier++; move = 1; }
    else if (place > N - RELEG && d.tier > 0) { d.tier--; move = -1; }
    const label = seasonLabel();
    d.coins += rw.coins;
    d.history.unshift({ label: label, tier: oldTier, rank: place, coins: rw.coins, move: move });
    if (d.history.length > 6) d.history.length = 6;

    const natural = vnow() >= d.seasonEnd;
    d.seasonStart = natural ? d.seasonEnd : vnow();
    d.seasonEnd = natural ? nextMonthStart(d.seasonEnd) : vnow() + 30 * DAY;
    while (d.seasonEnd <= vnow()) d.seasonEnd = nextMonthStart(d.seasonEnd);
    if (natural) {
      const sd = new Date(d.seasonStart);
      d.seasonY = sd.getFullYear();
      d.seasonM = sd.getMonth();
    } else {
      d.seasonM += 1;
      if (d.seasonM > 11) { d.seasonM = 0; d.seasonY += 1; }
    }
    V.OPERATORS.forEach((o) => { d.points[o.id] = o.isMe ? 0 : Math.round(Math.random() * 30 * o.skill); });
    d.dayStartRanks = rankMapOf(d.points);
    d.monthIssues = 0;
    bumps.push('coins', 'league');

    const newTier = TIERS[d.tier];
    const moveHtml = move > 0
      ? '<span class="badge badge-success">▲ Підвищення: ліга ' + newTier.name + '</span>'
      : move < 0
        ? '<span class="badge badge-danger">▼ Пониження: ліга ' + newTier.name + '</span>'
        : '<span class="badge">Залишаєтесь у лізі ' + newTier.name + '</span>';
    V.modal({
      title: 'Сезон «' + label + '» завершено',
      body:
        '<div class="season-result">' +
          '<div class="sres-medal">' + (place <= 3 ? MEDALS[place - 1] : '🏁') + '</div>' +
          '<div class="sres-place">' + place + ' місце</div>' +
          '<div class="small muted">Ліга ' + TIERS[oldTier].name + ' · ' + N + ' учасників</div>' +
          '<div class="sres-coins num">+' + fmt(rw.coins) + ' 🪙</div>' +
          moveHtml +
          (place === 1 ? '<div class="small">🏆 Ви — чемпіон сезону!</div>' : '') +
          '<p class="small muted">Новий сезон «' + esc(seasonLabel()) + '» уже стартував: очки обнулено, усі починають з нуля.</p>' +
        '</div>',
      actions: [{ label: 'До нового сезону', kind: 'primary' }],
    });
    if (place <= 3) V.confetti(170);
  }

  function askEndSeason() {
    const place = myRank();
    V.confirm('Завершити сезон зараз?',
      '<p>Демо: підсумуємо сезон «' + esc(seasonLabel()) + '» за поточною таблицею. Ви на <b>' + place + ' місці</b> — нагорода <b>+' + fmt(seasonRewardFor(place).coins) + ' 🪙</b>.</p>',
      'Завершити'
    ).then((ok) => { if (!ok) return; endSeason(); commit(); });
  }

  /* ---------- Магазин: покупки ---------- */
  function doPurchase(r, note, anchor) {
    if (!canBuy(r)) {
      V.toast(stockLeft(r) === 0 ? 'Цей бонус уже розібрали' : 'Не вистачає монет', 'danger');
      return false;
    }
    d.coins -= r.price;
    d.spent = (d.spent || 0) + r.price;
    if (r.stock != null) d.stock[r.id] = Math.max(0, stockLeft(r) - 1);
    const order = {
      id: 'o' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      rid: r.id, ts: Date.now(), status: r.approval ? 'pending' : 'received', note: note || null,
    };
    if (r.approval) order.approveAt = Date.now() + 8000 + Math.round(Math.random() * 7000);
    d.orders.unshift(order);
    d.purchases = (d.purchases || 0) + 1;
    if (r.category === 'virtual') d.owned[r.id] = true;
    if (r.id === 'thanks') d.thanksSent = (d.thanksSent || 0) + 1;
    if (anchor) V.floatText(anchor, '−' + fmt(r.price) + ' 🪙', 'var(--danger)');
    bumps.push('coins');
    commit();

    if (r.category === 'virtual') {
      V.confetti(60);
      V.modal({
        title: 'Придбано: ' + r.title,
        body: '<div class="buy-preview"><div class="reward-icon">' + r.icon + '</div><div><b>' + esc(r.title) + '</b><p class="small muted">' + esc(COSMETIC_INFO[r.id] || r.desc) + '</p></div></div><p class="small">Застосувати зараз? Змінити можна будь-коли у «Мої замовлення».</p>',
        actions: [{ label: 'Пізніше' }, { label: '✨ Застосувати', kind: 'primary', onClick: () => { applyItem(r.id, true); } }],
      });
    } else if (r.id === 'thanks' && note && note.to) {
      const c = V.op(note.to);
      V.confetti(40);
      V.toast('💌 Подяку для ' + esc(c ? c.short : 'колеги') + ' опубліковано у стрічці команди', 'success', 3200);
    } else if (r.approval) {
      V.toast('📨 Запит на «' + esc(r.title) + '» надіслано керівнику', 'info', 3200);
    } else {
      if (r.price >= 900) V.confetti(90);
      V.toast('🎉 Отримано: «' + esc(r.title) + '»', 'success', 3000);
    }
    return true;
  }

  function buy(id, btn) {
    const r = V.reward(id);
    if (!r || !canBuy(r)) return;
    const a = fixedAnchor(btn);
    if (r.id === 'thanks') { thanksFlow(r, a); return; }
    const left = stockLeft(r);
    const body =
      '<div class="buy-preview"><div class="reward-icon">' + r.icon + '</div><div><b>' + esc(r.title) + '</b><p class="small muted">' + esc(r.desc) + '</p></div></div>' +
      '<div class="buy-sum"><span>Баланс</span><b class="num">' + fmt(d.coins) + ' → ' + fmt(d.coins - r.price) + ' 🪙</b></div>' +
      (left != null ? '<p class="small muted">Після покупки залишиться: ' + (left - 1) + ' шт.</p>' : '') +
      (r.approval ? '<p class="small buy-warn">👔 Запит піде керівнику на підтвердження. Якщо його відхилять — монети повернуться.</p>' : '');
    V.confirm('Купити «' + r.title + '»?', body, 'Купити за ' + fmt(r.price) + ' 🪙').then((ok) => {
      if (!ok) return;
      doPurchase(r, null, a);
    });
  }

  function thanksFlow(r, anchor) {
    const me = V.me();
    const list = V.bots().slice().sort((a, b) => (a.team === me.team ? 0 : 1) - (b.team === me.team ? 0 : 1));
    const body =
      '<p class="small muted">Оберіть колегу — подяка з’явиться у стрічці команди.</p>' +
      '<div class="pick-grid">' + list.map((o) => {
        const tm = V.team(o.team);
        return '<label class="pick"><input type="radio" name="thx" value="' + o.id + '"><span class="avatar avatar-sm">' + o.avatar + '</span>' +
          '<span class="pick-txt"><span class="ellipsis">' + esc(o.short) + '</span><span class="tiny muted">' + tm.icon + ' ' + esc(tm.name) + '</span></span></label>';
      }).join('') + '</div>' +
      '<label class="field"><span class="small muted">Текст подяки</span><input class="input" type="text" name="thx-msg" maxlength="80" value="Дякую за допомогу з клієнтом!"></label>';
    V.modal({
      title: '💌 Публічна подяка колезі',
      body: body,
      actions: [
        { label: 'Скасувати' },
        {
          label: 'Надіслати · ' + fmt(r.price) + ' 🪙', kind: 'primary',
          onClick: (ov) => {
            const sel = ov.querySelector('input[name="thx"]:checked');
            if (!sel) {
              const g = ov.querySelector('.pick-grid');
              if (g) { g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake'); }
              V.toast('Оберіть колегу', 'danger', 1800);
              return false;
            }
            const inp = ov.querySelector('input[name="thx-msg"]');
            const msg = ((inp && inp.value) || '').trim().slice(0, 80);
            doPurchase(r, { to: sel.value, msg: msg }, anchor);
          },
        },
      ],
    });
  }

  function applyItem(id, on) {
    const r = V.reward(id);
    if (!r || !d.owned[id]) return;
    if (on) d.applied[id] = true; else delete d.applied[id];
    V.toast(on ? '✨ Застосовано: «' + esc(r.title) + '»' : 'Знято: «' + esc(r.title) + '»', on ? 'success' : 'info');
    if (on) V.confetti(35);
    commit();
  }

  /* ---------- Бот-оператори ---------- */
  function botTick() {
    if (document.hidden) return;
    const before = rankIds();
    const myB = before.indexOf('me');
    let any = false;
    V.bots().forEach((b) => {
      if (Math.random() < 0.15 * b.skill) {
        const g = Math.random() < 0.15 ? 15 : 10;
        d.points[b.id] += g;
        gains[b.id] = (gains[b.id] || 0) + g;
        any = true;
      }
    });
    if (!any) return;
    const after = rankIds();
    const myA = after.indexOf('me');
    if (myA > myB) {
      const passers = after.filter((id, i) => i < myA && before.indexOf(id) > myB).map((id) => V.op(id).short);
      if (passers.length) V.toast('😬 Вас обійшли: ' + esc(passers.join(', ')) + ' · ви на ' + (myA + 1) + ' місці', 'info', 2800);
      bumps.push('league');
    }
    save();
    renderTop();
    if (activeTab === 'liga') {
      renderLeagueHead();
      renderTable();
      renderSeasonRewards();
      animateBars();
    } else if (activeTab === 'home') {
      renderMini();
    }
    gains = {};
  }

  /* ---------- Таймер (щосекунди) ---------- */
  let lastHour = new Date().getHours();
  function tick() {
    let changed = false;
    const now = Date.now();
    d.orders.forEach((o) => {
      if (o.status === 'pending' && o.approveAt && now >= o.approveAt) {
        o.status = 'approved';
        changed = true;
        const r = V.reward(o.rid);
        V.toast('✅ Керівник підтвердив: «' + esc(r ? r.title : 'бонус') + '»', 'success', 3400);
      }
    });
    const hp = isHappy();
    if (hp !== lastHappy) {
      lastHappy = hp;
      changed = true;
      V.toast(hp ? '🍀 Щаслива година! Усі монети x2' : '⏰ Щаслива година завершилась', hp ? 'success' : 'info', 3000);
    }
    const hr = new Date().getHours();
    if (hr !== lastHour) { lastHour = hr; changed = true; }
    if (d.today.realDate !== dateKey()) { nextDay(true); changed = true; }
    if (vnow() >= d.seasonEnd) { endSeason(); changed = true; }
    if (changed) commit(); else updateCountdowns();
  }

  /* ---------- Вкладки ---------- */
  function switchTab(id) {
    if (TABS.indexOf(id) < 0) id = 'home';
    const changed = id !== activeTab;
    activeTab = id;
    $$('.main-tabs .tab').forEach((t) => { t.setAttribute('aria-selected', String(t.dataset.tab === id)); });
    $$('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== id; });
    try { history.replaceState(null, '', '#' + id); } catch (e) { /* file:// тощо */ }
    renderAll();
    const nav = $('.main-tabs');
    const btn = $('.main-tabs .tab[data-tab="' + id + '"]');
    if (nav && btn && nav.scrollWidth > nav.clientWidth) {
      nav.scrollTo({ left: Math.max(0, btn.offsetLeft - 24), behavior: 'smooth' });
    }
    if (changed && nav) {
      const top = nav.getBoundingClientRect().top;
      if (top < 0) window.scrollTo({ top: Math.max(0, window.scrollY + top - 90), behavior: 'smooth' });
    }
  }

  /* ---------- Події ---------- */
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const a = el.dataset.action;
    if (a === 'tab') switchTab(el.dataset.tab);
    else if (a === 'claim') claimQuest(Number(el.dataset.idx), el);
    else if (a === 'chest') claimChest(el);
    else if (a === 'next-day') askNextDay();
    else if (a === 'happy-demo') startHappyDemo();
    else if (a === 'end-season') askEndSeason();
    else if (a === 'buy') buy(el.dataset.id, el);
    else if (a === 'apply') applyItem(el.dataset.id, true);
    else if (a === 'unapply') applyItem(el.dataset.id, false);
    else if (a === 'cat') { shopCat = el.dataset.cat || 'all'; renderShop(); animateBars(); }
    else if (a === 'shop-virtual') { shopCat = 'virtual'; switchTab('shop'); }
  });

  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!t) return;
    if (t.id === 'shop-sort') { shopSort = t.value; renderShop(); animateBars(); }
    if (t.name === 'thx') {
      const grid = t.closest('.pick-grid');
      if (grid) $$('.pick', grid).forEach((l) => { l.classList.toggle('is-checked', l.contains(t)); });
    }
  });

  /* ---------- Старт ---------- */
  V.issuePanel('#issue-home', { onIssue: handleIssue });
  V.issuePanel('#issue-liga', { onIssue: handleIssue, hint: 'Дивіться, як змінюється таблиця' });

  const initial = (location.hash || '').replace('#', '');
  checkBadges();
  switchTab(TABS.indexOf(initial) >= 0 ? initial : 'home');
  tick();
  save();

  setInterval(tick, 1000);
  setInterval(botTick, BOT_TICK_MS);
})();
