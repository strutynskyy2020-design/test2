/* ==========================================================
   Концепт 5 — «Battle Pass»: сезонний трек нагород за видачі
   Залежить від ../shared/common.js (window.VPDK)
   ========================================================== */
(function () {
  'use strict';

  const V = window.VPDK;
  if (!V) { console.error('VPDK: shared/common.js не підключено'); return; }
  const $ = V.$, $$ = V.$$, esc = V.esc, fmt = V.fmt, plural = V.plural;

  /* ---------- Параметри сезону ---------- */
  const VERSION = 1;
  const XP_PER_LEVEL = 100;
  const MAX_LEVEL = 30;
  const PASS_MULT = 2;            // XP пропуску = XP видачі × 2 (помилка — без множника)
  const PREMIUM_PRICE = 600;
  const MILESTONES = [10, 20, 30];
  const SEASON_TITLE = 'Зимовий старт';
  const SEASON_MONTH = 'Листопад 2026';
  const MIN = 60000, HOUR = 3600000, DAY = 86400000;
  const ME = V.me();

  const RARITY = { common: 'Звичайна', rare: 'Рідкісна', epic: 'Епічна', legendary: 'Легендарна' };
  const SLOTS = { frame: 'Рамка аватара', title: 'Титул', nick: 'Колір імені', anim: 'Анімація', theme: 'Тема профілю' };

  const COSMETICS = {
    frame_frost:    { slot: 'frame', icon: '❄️', title: 'Морозна рамка', rarity: 'rare', desc: 'Крижане сяйво навколо аватара.' },
    frame_silver:   { slot: 'frame', icon: '🥈', title: 'Срібна рамка', rarity: 'rare', desc: 'Подвійний срібний контур аватара.' },
    frame_crown:    { slot: 'frame', icon: '👑', title: 'Крижана корона', rarity: 'legendary', desc: 'Золоте сяйво та корона над аватаром.' },
    title_rookie:   { slot: 'title', icon: '🏷️', title: 'Титул «Новачок сезону»', text: 'Новачок сезону', rarity: 'common', desc: 'Підпис під іменем у профілі та рейтингу.' },
    title_blizzard: { slot: 'title', icon: '🌪️', title: 'Титул «Хуртовина видач»', text: 'Хуртовина видач', rarity: 'rare', desc: 'Для тих, хто працює без зупинок.' },
    title_legend:   { slot: 'title', icon: '🏆', title: 'Титул «Легенда зими»', text: 'Легенда зими', rarity: 'legendary', desc: 'Найпочесніший титул сезону.' },
    nick_ice:       { slot: 'nick', icon: '🧊', title: 'Крижаний нік', rarity: 'rare', desc: 'Ім’я переливається холодним градієнтом.' },
    nick_aurora:    { slot: 'nick', icon: '🌈', title: 'Нік «Сяйво»', rarity: 'epic', desc: 'Ім’я мерехтить кольорами полярного сяйва.' },
    anim_snow:      { slot: 'anim', icon: '🌨️', title: 'Анімація «Сніжинки»', float: '❄️', rarity: 'rare', desc: 'Сніжинка над аватаром і снігопад при кожній видачі.' },
    anim_stars:     { slot: 'anim', icon: '🌠', title: 'Анімація «Зорепад»', float: '✨', rarity: 'epic', desc: 'Іскра над аватаром і зорепад при кожній видачі.' },
    theme_aurora:   { slot: 'theme', icon: '🌌', title: 'Тема «Північне сяйво»', rarity: 'epic', desc: 'Анімований фон картки профілю.' },
  };

  function C(amount, rarity) { return { type: 'coins', amount: amount, rarity: rarity || 'common' }; }
  function B(minutes, rarity) { return { type: 'boost', mult: 2, minutes: minutes, rarity: rarity || 'common' }; }
  function K(id) { return { type: 'cosmetic', id: id, rarity: COSMETICS[id].rarity }; }
  function R(id, rarity) { return { type: 'real', id: id, rarity: rarity || 'rare' }; }

  // 30 рівнів: безкоштовна + преміум лінія
  const TRACK = [
    /* 1 */  { free: C(25),                   prem: K('frame_frost') },
    /* 2 */  { free: B(15),                   prem: C(80, 'rare') },
    /* 3 */  { free: C(30),                   prem: R('coffee_week', 'rare') },
    /* 4 */  { free: K('title_rookie'),       prem: C(100, 'rare') },
    /* 5 */  { free: C(40),                   prem: B(30, 'rare') },
    /* 6 */  { free: C(40),                   prem: K('anim_snow') },
    /* 7 */  { free: B(15),                   prem: C(120, 'rare') },
    /* 8 */  { free: C(50),                   prem: R('long_lunch', 'epic') },
    /* 9 */  { free: K('nick_ice'),           prem: C(150, 'rare') },
    /* 10 */ { free: R('snack_box', 'rare'),  prem: R('cinema', 'epic') },
    /* 11 */ { free: C(50),                   prem: B(60, 'epic') },
    /* 12 */ { free: C(50),                   prem: R('early_leave', 'epic') },
    /* 13 */ { free: B(15),                   prem: C(180, 'rare') },
    /* 14 */ { free: C(60),                   prem: K('theme_aurora') },
    /* 15 */ { free: K('frame_silver'),       prem: R('lunch_boss', 'epic') },
    /* 16 */ { free: C(60),                   prem: C(200, 'rare') },
    /* 17 */ { free: B(30, 'rare'),           prem: K('anim_stars') },
    /* 18 */ { free: C(70),                   prem: R('shift_choice', 'epic') },
    /* 19 */ { free: C(70),                   prem: C(250, 'epic') },
    /* 20 */ { free: R('coffee_week', 'rare'), prem: R('cert_500', 'legendary') },
    /* 21 */ { free: C(80),                   prem: B(60, 'epic') },
    /* 22 */ { free: K('title_blizzard'),     prem: C(300, 'epic') },
    /* 23 */ { free: C(80),                   prem: K('nick_aurora') },
    /* 24 */ { free: B(30, 'rare'),           prem: R('parking', 'epic') },
    /* 25 */ { free: C(100),                  prem: K('title_legend') },
    /* 26 */ { free: C(100),                  prem: C(350, 'epic') },
    /* 27 */ { free: B(30, 'rare'),           prem: R('hoodie', 'epic') },
    /* 28 */ { free: C(120),                  prem: C(400, 'epic') },
    /* 29 */ { free: C(150, 'rare'),          prem: K('frame_crown') },
    /* 30 */ { free: R('course', 'epic'),     prem: R('day_off', 'legendary') },
  ];
  const ROWS = ['free', 'prem'];

  const PREM_COINS = TRACK.reduce(function (a, t) { return a + (t.prem.type === 'coins' ? t.prem.amount : 0); }, 0);
  const PREM_REAL = TRACK.filter(function (t) { return t.prem.type === 'real'; }).length;
  const COSMETIC_TOTAL = TRACK.reduce(function (a, t) { return a + (t.free.type === 'cosmetic') + (t.prem.type === 'cosmetic'); }, 0);

  /* ---------- Місії ---------- */
  const MISSIONS = {
    daily: [
      { id: 'd_issue15', icon: '📦', title: 'Зробити 15 видач', desc: 'Будь-які видачі за сьогодні', target: 15, xp: 100, prog: function () { return S.day.issues; } },
      { id: 'd_streak5', icon: '🎯', title: '5 видач поспіль без помилок', desc: 'Помилка обнуляє серію', target: 5, xp: 60, prog: function () { return S.day.best; } },
      { id: 'd_star3', icon: '⭐', title: 'Отримати 3 оцінки 5★', desc: 'Клієнти оцінюють після видачі', target: 3, xp: 80, prog: function () { return S.day.stars; } },
      { id: 'd_clean', icon: '🛡️', title: 'Без помилок увесь день', desc: 'Щонайменше 20 видач і жодної помилки', failDesc: 'Сьогодні була помилка — нова спроба завтра', target: 20, xp: 150, prog: function () { return S.day.issues; }, failed: function () { return S.day.errors > 0; } },
    ],
    weekly: [
      { id: 'w_issue100', icon: '🚚', title: '100 видач за тиждень', desc: 'Лічильник з понеділка', target: 100, xp: 300, prog: function () { return S.week.issues; } },
      { id: 'w_star15', icon: '🌟', title: '15 оцінок 5★ за тиждень', desc: 'Ввічливість і швидкість', target: 15, xp: 200, prog: function () { return S.week.stars; } },
      { id: 'w_daily6', icon: '📅', title: 'Виконати 6 щоденних місій', desc: 'Забирайте нагороди щоденних місій', target: 6, xp: 250, prog: function () { return S.week.dailyDone; } },
    ],
    season: [
      { id: 's_lvl15', icon: '🏔️', title: 'Досягти 15 рівня', desc: 'Половина сезону позаду', target: 15, xp: 300, prog: function () { return lvl(); } },
      { id: 's_prem', icon: '👑', title: 'Активувати преміум-пропуск', desc: 'Купується за зароблені монети', target: 1, xp: 150, prog: function () { return S.premium ? 1 : 0; } },
      { id: 's_issue500', icon: '🏁', title: '500 видач за сезон', desc: 'Усі видачі з початку місяця', target: 500, xp: 600, prog: function () { return S.season.issues; } },
      { id: 's_lvl30', icon: '🏆', title: 'Пройти сезон до 30 рівня', desc: 'Фінальна нагорода сезону', target: 30, coins: 500, prog: function () { return lvl(); } },
    ],
  };
  const MISSION_TABS = { daily: 'Щоденні', weekly: 'Тижневі', season: 'Сезонні' };
  const INV_TABS = { cosmetic: 'Косметика', real: 'Реальні бонуси', coins: 'Монети', boosts: 'Бустери' };

  /* ---------- Друзі (боти з VPDK) ---------- */
  const FRIEND_SEED = {
    op5:  { xp: 1180, premium: true,  g: 'f' },
    op2:  { xp: 960,  premium: true,  g: 'm' },
    op9:  { xp: 870,  premium: false, g: 'f' },
    op3:  { xp: 640,  premium: true,  g: 'f' },
    op12: { xp: 420,  premium: false, g: 'm' },
  };
  const FRIENDS = V.bots().filter(function (o) { return FRIEND_SEED[o.id]; });

  /* ---------- Дати ---------- */
  function pad(n) { return String(n).padStart(2, '0'); }
  function dayKey(d) { d = d || new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function weekStart() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }
  function weekKey() { return dayKey(weekStart()); }
  function nextMidnight() { const d = new Date(); d.setHours(24, 0, 0, 0); return d.getTime(); }
  function nextWeek() { const d = weekStart(); d.setDate(d.getDate() + 7); return d.getTime(); }
  function seasonEnd() { const d = new Date(); return new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime(); }
  function freshDay() { return { key: dayKey(), issues: 0, stars: 0, errors: 0, best: 0 }; }
  function freshWeek() { return { key: weekKey(), issues: 0, stars: 0, dailyDone: 0 }; }

  /* ---------- Стан ---------- */
  function makeDefaults() {
    const now = Date.now();
    function ago(d, h) { return now - d * DAY - (h || 0) * HOUR; }
    const friends = {};
    FRIENDS.forEach(function (o) { friends[o.id] = { xp: FRIEND_SEED[o.id].xp, premium: FRIEND_SEED[o.id].premium }; });
    return {
      v: VERSION,
      coins: 450,
      xp: 760,                         // рівень 8, 60/100 XP
      premium: false,
      premiumAt: null,
      claimed: { f1: ago(15), f2: ago(12), f3: ago(9), f4: ago(6), f5: ago(3), f6: ago(1, 2) },
      coinLog: [
        { ts: ago(1, 2), amount: 40, text: 'Рівень 6 · безкоштовна' },
        { ts: ago(3), amount: 40, text: 'Рівень 5 · безкоштовна' },
        { ts: ago(9), amount: 30, text: 'Рівень 3 · безкоштовна' },
        { ts: ago(15), amount: 25, text: 'Рівень 1 · безкоштовна' },
      ],
      boosts: [{ key: 'f2', mult: 2, minutes: 15, status: 'used', ts: ago(12) }],
      boost: null,
      equipped: { frame: null, title: 'title_rookie', nick: null, anim: null, theme: null },
      real: [],
      day: { key: dayKey(), issues: 9, stars: 3, errors: 0, best: 4 },
      streak: 4,
      week: { key: weekKey(), issues: 64, stars: 10, dailyDone: 3 },
      season: { issues: ME.monthIssues },
      missions: {},
      feed: [
        { ts: now - 14 * MIN, n: 5, coins: 60, xp: 120, errors: 0, icon: '📦', label: '', boosted: false },
        { ts: now - 41 * MIN, n: 1, coins: 15, xp: 30, errors: 0, icon: '⭐', label: 'Клієнт поставив 5★', boosted: false },
        { ts: now - 63 * MIN, n: 1, coins: 10, xp: 20, errors: 0, icon: '✅', label: 'Видача без помилок', boosted: false },
      ],
      friends: friends,
    };
  }

  let st = V.state('battlepass', makeDefaults);
  if (!st.data || st.data.v !== VERSION || !st.data.day || !st.data.claimed) {
    st.clear();
    st = V.state('battlepass', makeDefaults);
  }
  const S = st.data;
  // підстраховка для нових ботів / пошкоджених полів
  FRIENDS.forEach(function (o) { if (!S.friends[o.id]) S.friends[o.id] = { xp: FRIEND_SEED[o.id].xp, premium: FRIEND_SEED[o.id].premium }; });
  if (!S.equipped) S.equipped = { frame: null, title: null, nick: null, anim: null, theme: null };

  /* ---------- Рівні ---------- */
  function levelOf(xp) { return Math.min(MAX_LEVEL, 1 + Math.floor(Math.max(0, xp || 0) / XP_PER_LEVEL)); }
  function lvl() { return levelOf(S.xp); }
  function prog(xp) {
    if (xp == null) xp = S.xp;
    const L = levelOf(xp);
    if (L >= MAX_LEVEL) return { L: L, inLvl: XP_PER_LEVEL, pct: 100, toNext: 0, max: true };
    const inLvl = Math.max(0, xp - (L - 1) * XP_PER_LEVEL);
    return { L: L, inLvl: inLvl, pct: inLvl / XP_PER_LEVEL * 100, toNext: XP_PER_LEVEL - inLvl, max: false };
  }

  /* ---------- Нагороди ---------- */
  function keyOf(L, row) { return (row === 'free' ? 'f' : 'p') + L; }
  function rewardAt(L, row) { return TRACK[L - 1][row]; }
  function levelSrc(key) { return 'Рівень ' + key.slice(1) + ' · ' + (key.charAt(0) === 'f' ? 'безкоштовна' : 'преміум'); }
  function fxClass(id) { return id ? 'fx-' + id.replace('_', '-') : ''; }

  function rewardInfo(rw) {
    if (rw.type === 'coins') return { icon: '🪙', title: '+' + rw.amount + ' монет', kind: 'Монети', desc: 'Монети одразу зараховуються на баланс.' };
    if (rw.type === 'boost') return { icon: '⚡', title: 'x' + rw.mult + ' XP · ' + rw.minutes + ' хв', kind: 'XP-бустер', desc: 'Подвоює XP пропуску за видачі на ' + rw.minutes + ' хв. Можна активувати одразу або пізніше.' };
    if (rw.type === 'cosmetic') {
      const c = COSMETICS[rw.id];
      return { icon: c.icon, title: c.title, kind: 'Косметика · ' + SLOTS[c.slot], desc: c.desc };
    }
    const r = V.reward(rw.id) || { icon: '🎁', title: 'Бонус', desc: '' };
    return { icon: r.icon, title: r.title, kind: 'Реальний бонус', desc: r.desc + ' Після отримання — підтвердження керівника.' };
  }

  function tileState(L, row) {
    if (S.claimed[keyOf(L, row)]) return 'claimed';
    if (row === 'prem' && !S.premium) return 'prem-locked';
    if (L > lvl()) return 'locked';
    return 'claimable';
  }
  function claimables() {
    const out = [];
    const cur = lvl();
    for (let L = 1; L <= cur; L++) ROWS.forEach(function (row) { if (tileState(L, row) === 'claimable') out.push({ L: L, row: row }); });
    return out;
  }
  function waitingPrem() {
    if (S.premium) return 0;
    let n = 0;
    for (let L = 1; L <= lvl(); L++) if (!S.claimed[keyOf(L, 'prem')]) n++;
    return n;
  }

  /* ---------- Бустер ---------- */
  function boostMult() { return S.boost && S.boost.until > Date.now() ? S.boost.mult : 1; }
  function activateBoost(key) {
    const b = S.boosts.find(function (x) { return x.key === key && x.status === 'ready'; });
    if (!b) return false;
    const now = Date.now(), dur = b.minutes * MIN;
    if (S.boost && S.boost.until > now) {
      S.boost.until += dur;
    } else {
      S.boosts.forEach(function (x) { if (x.status === 'active') x.status = 'used'; });
      S.boost = { mult: b.mult, until: now + dur };
    }
    b.status = 'active';
    b.activatedAt = now;
    return true;
  }

  /* ---------- Видача нагороди ---------- */
  let popKeys = [];
  function grant(L, row) {
    const key = keyOf(L, row), rw = rewardAt(L, row), now = Date.now();
    const out = { rw: rw, key: key, activated: false, equipped: false };
    S.claimed[key] = now;
    if (rw.type === 'coins') {
      S.coins += rw.amount;
      S.coinLog.unshift({ ts: now, amount: rw.amount, text: levelSrc(key) });
    } else if (rw.type === 'boost') {
      S.boosts.unshift({ key: key, mult: rw.mult, minutes: rw.minutes, status: 'ready', ts: now });
      if (boostMult() === 1) out.activated = activateBoost(key);
    } else if (rw.type === 'cosmetic') {
      const c = COSMETICS[rw.id];
      if (!S.equipped[c.slot]) { S.equipped[c.slot] = rw.id; out.equipped = true; }
    } else if (rw.type === 'real') {
      S.real.unshift({ key: key, id: rw.id, ts: now, status: 'pending', approveAt: now + Math.round((8 + Math.random() * 7) * 1000) });
    }
    popKeys.push(key);
    return out;
  }
  function floatFor(rw) {
    if (rw.type === 'coins') return '+' + rw.amount + ' 🪙';
    if (rw.type === 'boost') return '⚡ x' + rw.mult + ' XP';
    if (rw.type === 'cosmetic') return '✨ ' + COSMETICS[rw.id].icon;
    return '🎁 ' + ((V.reward(rw.id) || {}).icon || '');
  }
  function floatColor(rw) {
    if (rw.type === 'coins') return null;
    if (rw.type === 'boost') return 'var(--xp)';
    if (rw.type === 'cosmetic') return 'var(--r-epic)';
    return 'var(--success)';
  }
  function claimFeedback(res) {
    const rw = res.rw, info = rewardInfo(rw);
    if (rw.type === 'boost') {
      V.toast(res.activated ? '⚡ Бустер x' + rw.mult + ' XP активовано на ' + rw.minutes + ' хв' : '⚡ Бустер у запасі — активуйте в панелі видач', 'info', 3000);
    } else if (rw.type === 'cosmetic') {
      V.toast(res.equipped ? '✨ «' + esc(info.title) + '» уже на вашому профілі' : '✨ «' + esc(info.title) + '» в інвентарі — натисніть «Застосувати»', 'success', 3000);
    } else if (rw.type === 'real') {
      V.toast(info.icon + ' «' + esc(info.title) + '» в інвентарі · очікує підтвердження керівника', 'success', 3400);
    } else {
      V.toast('+' + rw.amount + ' 🪙 на баланс', 'coin', 1800);
    }
    if (rw.rarity === 'legendary') V.confetti(80);
  }

  /* ---------- Місії: стан ---------- */
  function periodKey(group) { return group === 'daily' ? S.day.key : group === 'weekly' ? S.week.key : 'season'; }
  function missionStatus(m, group) {
    const claimed = S.missions[m.id] === periodKey(group);
    const raw = Math.max(0, m.prog() || 0);
    const p = Math.min(m.target, raw);
    const failed = !claimed && !!(m.failed && m.failed());
    const done = !failed && raw >= m.target;
    return { claimed: claimed, prog: p, failed: failed, done: done, ready: done && !claimed };
  }
  function allMissions() {
    const out = [];
    Object.keys(MISSIONS).forEach(function (g) { MISSIONS[g].forEach(function (m) { out.push({ m: m, group: g }); }); });
    return out;
  }
  function findMission(id) { return allMissions().find(function (x) { return x.m.id === id; }); }
  function readyMissionIds() { return allMissions().filter(function (x) { return missionStatus(x.m, x.group).ready; }).map(function (x) { return x.m.id; }); }
  function missionReward(m) { return m.xp ? '+' + m.xp + ' XP' : '+' + m.coins + ' 🪙'; }

  /* ---------- Топбар ---------- */
  function stats() {
    const p = prog();
    return [
      { id: 'coins', icon: '🪙', value: fmt(S.coins), label: 'монет', kind: 'coin' },
      { id: 'level', icon: '🎖️', value: p.L + '/' + MAX_LEVEL, label: 'рівень пропуску', kind: 'primary' },
      { id: 'xp', icon: '⚡', value: p.max ? '✓' : p.toNext + ' XP', label: p.max ? 'сезон пройдено' : 'до рівня ' + (p.L + 1), kind: 'xp' },
    ];
  }
  const tb = V.topbar({
    title: 'Battle Pass',
    subtitle: SEASON_MONTH + ': ' + SEASON_TITLE,
    icon: '🎟️',
    stats: stats(),
    onReset: function () { st.reset(); },
  });

  /* ---------- Дія: зміна стану → збереження → перерисовка → ефекти ---------- */
  function snap() { return { coins: S.coins, xp: S.xp, level: lvl(), ready: readyMissionIds() }; }
  function act(fn) {
    const before = snap();
    fn();
    st.save();
    renderAll();
    const after = snap();
    if (after.coins !== before.coins) tb.bump('coins');
    if (after.level !== before.level) tb.bump('level');
    if (after.xp !== before.xp) tb.bump('xp');
    after.ready.forEach(function (id) {
      if (before.ready.indexOf(id) >= 0) return;
      const f = findMission(id);
      if (f) V.toast('🎯 Місію виконано: «' + esc(f.m.title) + '» — заберіть ' + missionReward(f.m), 'success', 3200);
    });
    if (after.level > before.level) onLevelUp(before.level, after.level);
  }

  /* ---------- Рендер: профіль із косметикою ---------- */
  function meAvatarHTML(size) {
    const e = S.equipped;
    const cls = ['avatar', size === 'sm' ? 'avatar-sm' : 'avatar-lg', 'me-ava', fxClass(e.frame), fxClass(e.anim)].filter(Boolean).join(' ');
    return '<span class="' + cls + '" aria-hidden="true">' + ME.avatar + '</span>';
  }
  function meNameHTML(text) {
    const n = S.equipped.nick;
    return '<span class="me-name' + (n ? ' ' + fxClass(n) : '') + '">' + esc(text) + '</span>';
  }
  function meTitleHTML() {
    const t = S.equipped.title;
    if (!t || !COSMETICS[t]) return '';
    const c = COSMETICS[t];
    return '<span class="me-title r-' + c.rarity + '">' + c.icon + ' ' + esc(c.text) + '</span>';
  }
  function meChipHTML(withEdit) {
    const th = S.equipped.theme ? ' ' + fxClass(S.equipped.theme) : '';
    const tags = meTitleHTML() + (S.premium ? '<span class="prem-tag">👑 Преміум</span>' : '');
    return '<div class="me-chip' + th + '">' + meAvatarHTML('lg') +
      '<div class="me-meta">' + meNameHTML(ME.name) +
        '<div class="me-tags">' + (tags || '<span class="tiny muted">Без титулу</span>') + '</div>' +
      '</div>' +
      (withEdit ? '<button class="btn btn-sm btn-ghost me-edit" type="button" data-act="goto-inv" title="Косметика з інвентаря">🎨 Стиль</button>' : '') +
    '</div>';
  }

  /* ---------- Рендер: шапка сезону ---------- */
  let lastHero = null;   // { L, pct } для плавного заповнення смуги
  function renderHero() {
    $('#hero-profile').innerHTML = meChipHTML(true);

    const p = prog();
    let nextLine;
    if (!p.max) {
      const next = TRACK[p.L];   // нагороди рівня L+1
      const fi = rewardInfo(next.free), pi = rewardInfo(next.prem);
      nextLine = 'Рівень ' + (p.L + 1) + ': ' + fi.icon + ' ' + esc(fi.title) +
        ' <span class="' + (S.premium ? '' : 'hl-lock') + '">· 👑 ' + pi.icon + ' ' + esc(pi.title) + (S.premium ? '' : ' 🔒') + '</span>';
    } else {
      nextLine = 'Усі 30 рівнів пройдено — заберіть нагороди на треку!';
    }
    const boost = boostMult() > 1 ? '<div class="hero-boost">⚡ x' + S.boost.mult + ' XP · <b class="num" data-cd="boost"></b></div>' : '';
    const startPct = lastHero && lastHero.L === p.L ? lastHero.pct : 0;
    $('#hero-level').innerHTML =
      '<div class="hl-badge"><span>рівень</span><b class="num">' + p.L + '</b><span>з ' + MAX_LEVEL + '</span></div>' +
      '<div class="hl-main">' +
        '<div class="hl-row"><b class="num">' + (p.max ? 'Максимум!' : p.inLvl + ' / ' + XP_PER_LEVEL + ' XP') + '</b>' +
          '<span>' + (p.max ? '🏆 сезон пройдено' : 'ще ' + p.toNext + ' XP до рівня ' + (p.L + 1)) + '</span></div>' +
        '<div class="progress progress-lg hl-bar"><span style="width:' + startPct + '%"></span></div>' +
        '<div class="hl-next">' + nextLine + '</div>' +
        boost +
      '</div>';
    const bar = $('#hero-level .hl-bar > span');
    if (bar) { void bar.offsetWidth; bar.style.width = p.pct + '%'; }
    lastHero = { L: p.L, pct: p.pct };

    $('#hero-prem').innerHTML = premHTML();
  }

  function premPerksHTML() {
    const perks = [
      ['🎁', PREM_REAL + ' реальних бонусів: кава, довгий обід, кіно, сертифікат 500 ₴, вихідний'],
      ['🪙', '+' + fmt(PREM_COINS) + ' монет на треку — окупається з запасом'],
      ['⚡', 'Довші бустери x2 XP — до 60 хв'],
      ['🖼️', 'Ексклюзивна косметика: корона, «Північне сяйво», титули'],
    ];
    return perks.map(function (p) { return '<li><span>' + p[0] + '</span><span>' + esc(p[1]) + '</span></li>'; }).join('');
  }
  function premHTML() {
    const cur = lvl();
    if (!S.premium) {
      const waiting = waitingPrem();
      const need = Math.max(0, PREMIUM_PRICE - S.coins);
      const issuesNeed = Math.ceil(need / V.ISSUE_KINDS.ok.coins);
      return '<div class="prem-head"><span class="prem-crown">👑</span><div><h3>Преміум-пропуск</h3><div class="small muted">Друга лінія нагород на всі 30 рівнів</div></div></div>' +
        '<ul class="prem-perks">' + premPerksHTML() + '</ul>' +
        '<div class="prem-buy">' +
          (need > 0
            ? '<div class="prem-goal"><div class="row small"><span>Ваші монети</span><span class="spacer"></span><b class="num">' + fmt(S.coins) + ' / ' + PREMIUM_PRICE + ' 🪙</b></div>' +
              '<div class="progress progress-coin"><span style="width:' + Math.min(100, S.coins / PREMIUM_PRICE * 100) + '%"></span></div>' +
              '<div class="tiny muted">Ще ' + fmt(need) + ' 🪙 — це ≈ ' + issuesNeed + ' ' + plural(issuesNeed, 'видача', 'видачі', 'видач') + ' без помилок</div></div>'
            : '') +
          '<button class="btn btn-prem btn-block' + (need > 0 ? ' is-short' : ' pulse-prem') + '" type="button" data-act="buy">Купити преміум за ' + PREMIUM_PRICE + ' 🪙</button>' +
          (waiting ? '<div class="tiny prem-waiting">🔓 Одразу відкриються ' + waiting + ' ' + plural(waiting, 'нагорода', 'нагороди', 'нагород') + ' за вже пройдені рівні</div>' : '') +
          '<div class="tiny faint">Лише за зароблені монети — реальні гроші не потрібні.</div>' +
        '</div>';
    }
    let got = 0;
    for (let L = 1; L <= MAX_LEVEL; L++) if (S.claimed[keyOf(L, 'prem')]) got++;
    const ready = claimables().length;
    let next = '';
    if (cur < MAX_LEVEL) {
      const pi = rewardInfo(TRACK[cur].prem);
      next = '<div class="prem-next">Далі на рівні ' + (cur + 1) + ': ' + pi.icon + ' <b>' + esc(pi.title) + '</b></div>';
    }
    return '<div class="prem-head"><span class="prem-crown">👑</span><div><h3>Преміум активний</h3><div class="small muted">Друга лінія нагород відкрита</div></div></div>' +
      '<div class="prem-goal"><div class="row small"><span>Преміум-нагород отримано</span><span class="spacer"></span><b class="num">' + got + ' / ' + MAX_LEVEL + '</b></div>' +
        '<div class="progress progress-coin"><span style="width:' + (got / MAX_LEVEL * 100) + '%"></span></div></div>' +
      (ready
        ? '<button class="btn btn-prem btn-block pulse-prem" type="button" data-act="claim-all">🎁 Забрати все · ' + ready + '</button>'
        : '<div class="small muted">Усі доступні нагороди отримано.</div>') +
      next +
      '<div class="tiny faint prem-buy">Куплено за зароблені монети' + (S.premiumAt ? ' · ' + V.timeAgo(S.premiumAt) : '') + '</div>';
  }

  /* ---------- Рендер: трек ---------- */
  const STATE_LABEL = { claimable: 'Можна забрати', claimed: 'Отримано', locked: 'Ще не відкрито', 'prem-locked': 'Потрібен преміум' };

  function buildTrack() {
    let html = '<div class="track-labels" aria-hidden="true">' +
      '<div class="lvl-tag"></div>' +
      '<div class="track-label track-label-free">🎁 Безкоштовна</div>' +
      '<div class="lab-gap"></div>' +
      '<div class="track-label track-label-prem">👑 Преміум</div>' +
    '</div>';
    for (let L = 1; L <= MAX_LEVEL; L++) html += '<div class="lvl-col" data-level="' + L + '"></div>';
    html += '<div class="track-end" aria-hidden="true"><b>🏁</b><span>Фініш<br>сезону</span></div>';
    $('#track').innerHTML = html;
  }

  function tileHTML(L, row, ms) {
    const rw = rewardAt(L, row), info = rewardInfo(rw), s = tileState(L, row), key = keyOf(L, row);
    const reached = L <= lvl();
    let foot;
    if (s === 'claimable') foot = '<span class="tile-cta">Забрати</span>';
    else if (s === 'claimed') foot = '<span class="tile-done">Отримано</span>';
    else if (s === 'prem-locked') foot = reached ? '<span class="tile-wait">🔒 Преміум</span>' : '<span>🔒 Рів. ' + L + '</span>';
    else foot = '<span>Рів. ' + L + '</span>';
    const label = 'Рівень ' + L + ', ' + (row === 'free' ? 'безкоштовна' : 'преміум') + ' нагорода: ' + info.title + '. ' + STATE_LABEL[s];
    const cls = 'tile tile-' + row + ' r-' + rw.rarity + ' is-' + s + (ms ? ' is-ms' : '') + (s === 'prem-locked' && reached ? ' is-waiting' : '');
    return '<button type="button" class="' + cls + '" data-key="' + key + '" data-level="' + L + '" data-row="' + row + '" aria-label="' + esc(label) + '">' +
      '<span class="tile-icon">' + info.icon + '</span>' +
      '<span class="tile-title">' + esc(info.title) + '</span>' +
      '<span class="tile-foot">' + foot + '</span>' +
    '</button>';
  }

  function renderTrack() {
    const track = $('#track');
    const cur = lvl(), p = prog();
    $$('.lvl-col', track).forEach(function (col) {
      const L = Number(col.dataset.level);
      const ms = MILESTONES.indexOf(L) >= 0;
      let fill = 0;
      if (L < cur) fill = 100;
      else if (L === cur) fill = p.max ? 100 : 50 + p.pct / 2;
      col.className = 'lvl-col' + (ms ? ' is-milestone' : '') + (L <= cur ? ' is-reached' : '') + (L === cur ? ' is-current' : '');
      const tag = L === cur ? '<span class="lvl-here">📍 Ви тут</span>' : ms ? '<span class="lvl-ms">★ Віха</span>' : '';
      col.innerHTML =
        '<div class="lvl-tag">' + tag + '</div>' +
        tileHTML(L, 'free', ms) +
        '<div class="lvl-rail"><span class="lvl-rail-fill" style="width:' + fill + '%"></span><span class="lvl-node"><span>' + L + '</span></span></div>' +
        tileHTML(L, 'prem', ms);
    });
    popKeys.forEach(function (k) {
      const el = track.querySelector('.tile[data-key="' + k + '"]');
      if (el) el.classList.add('just-claimed');
    });
    popKeys = [];
  }

  function renderTrackHead() {
    const n = claimables().length;
    $('#track-actions').innerHTML =
      '<button class="btn btn-sm btn-ghost track-arrow" type="button" data-act="scroll" data-dir="-1" aria-label="Прокрутити назад">‹</button>' +
      '<button class="btn btn-sm btn-ghost track-arrow" type="button" data-act="scroll" data-dir="1" aria-label="Прокрутити вперед">›</button>' +
      '<button class="btn btn-sm" type="button" data-act="to-current">📍 До поточного рівня</button>' +
      (n ? '<button class="btn btn-sm btn-primary pulse" type="button" data-act="claim-all">🎁 Забрати все · ' + n + '</button>' : '');

    const legend = '<div class="legend">' + Object.keys(RARITY).map(function (r) {
      return '<span class="r-' + r + '"><i></i>' + RARITY[r] + '</span>';
    }).join('') + '</div>';
    let upsell = '';
    if (!S.premium) {
      const w = waitingPrem();
      upsell = '<div class="track-upsell"><span>🔒 Преміум-лінія закрита' +
        (w ? ' · ' + w + ' ' + plural(w, 'нагорода вже чекає', 'нагороди вже чекають', 'нагород уже чекають') + ' на вас' : '') +
        '</span><button class="btn btn-sm btn-prem" type="button" data-act="buy">Відкрити за ' + PREMIUM_PRICE + ' 🪙</button></div>';
    }
    $('#track-foot').innerHTML = legend + upsell;
  }

  function scrollTrackTo(L, smooth) {
    const track = $('#track');
    if (!track) return;
    const col = track.querySelector('.lvl-col[data-level="' + L + '"]');
    const labels = track.querySelector('.track-labels');
    if (!col || !labels) return;
    const visible = track.clientWidth - labels.offsetWidth;
    const left = Math.max(0, col.offsetLeft - labels.offsetWidth - Math.max(0, (visible - col.offsetWidth) * 0.3));
    if (smooth && track.scrollTo) track.scrollTo({ left: left, behavior: 'smooth' });
    else track.scrollLeft = left;
  }
  function scrollTrackBy(dir) {
    const track = $('#track');
    const col = track.querySelector('.lvl-col');
    const step = (col ? col.offsetWidth : 118) * 3;
    if (track.scrollBy) track.scrollBy({ left: dir * step, behavior: 'smooth' });
    else track.scrollLeft += dir * step;
  }

  /* ---------- Рендер: місії ---------- */
  let missionTab = 'daily';
  function missionHTML(m, g) {
    const s = missionStatus(m, g);
    const pct = s.prog / m.target * 100;
    let right;
    if (s.claimed) right = '<span class="badge badge-success">✓ Отримано</span>';
    else if (s.failed) right = '<span class="badge badge-danger">Провалено</span>';
    else if (s.ready) right = '<button class="btn btn-sm btn-primary pulse" type="button" data-act="mclaim" data-id="' + m.id + '">Забрати</button>';
    else right = '';
    const cls = 'mission' + (s.ready ? ' is-ready' : '') + (s.claimed ? ' is-claimed' : '') + (s.failed ? ' is-failed' : '');
    const desc = s.failed && m.failDesc ? m.failDesc : m.desc;
    const barCls = s.failed ? ' progress-fail' : (s.done || s.claimed) ? ' progress-success' : ' progress-xp';
    return '<div class="' + cls + '">' +
      '<div class="mission-icon">' + m.icon + '</div>' +
      '<div class="mission-body">' +
        '<div class="mission-title">' + esc(m.title) + '</div>' +
        (desc ? '<div class="tiny muted mission-desc">' + esc(desc) + '</div>' : '') +
        '<div class="mission-prog"><div class="progress progress-sm' + barCls + '"><span style="width:' + pct + '%"></span></div>' +
          '<span class="tiny num muted">' + s.prog + '/' + m.target + '</span></div>' +
      '</div>' +
      '<div class="mission-side"><span class="badge ' + (m.xp ? 'badge-xp' : 'badge-coin') + '">' + missionReward(m) + '</span>' + right + '</div>' +
    '</div>';
  }
  function renderMissions() {
    $('#mission-tabs').innerHTML = Object.keys(MISSION_TABS).map(function (g) {
      const n = MISSIONS[g].filter(function (m) { return missionStatus(m, g).ready; }).length;
      return '<button class="tab" role="tab" type="button" data-act="mtab" data-tab="' + g + '" aria-selected="' + (g === missionTab) + '">' +
        MISSION_TABS[g] + (n ? '<span class="tab-dot">' + n + '</span>' : '') + '</button>';
    }).join('');
    $('#mission-timer').innerHTML =
      missionTab === 'daily' ? '🔄 Нові щоденні місії через <b class="num" data-cd="day"></b>'
      : missionTab === 'weekly' ? '🔄 Оновлення в понеділок, через <b class="num" data-cd="week"></b>'
      : '⏳ Діють до кінця сезону: <b class="num" data-cd="season"></b>';
    $('#mission-list').innerHTML = MISSIONS[missionTab].map(function (m) { return missionHTML(m, missionTab); }).join('');
  }

  /* ---------- Рендер: панель видач + «Сьогодні» ---------- */
  function renderSide() {
    const mult = boostMult();
    const okXp = V.ISSUE_KINDS.ok.xp * PASS_MULT * mult;
    const starXp = V.ISSUE_KINDS.star.xp * PASS_MULT * mult;
    $('#xp-rate').textContent = '+' + okXp + ' XP за видачу' + (mult > 1 ? ' ⚡' : '');
    $('#xp-legend').innerHTML = '✅ +' + okXp + ' XP · ⭐ +' + starXp + ' XP · <span class="bad">⚠️ помилка: 0 🪙 і лише +' + V.ISSUE_KINDS.error.xp + ' XP</span>';

    const ready = S.boosts.filter(function (b) { return b.status === 'ready'; });
    let html;
    if (mult > 1) {
      html = '<div class="boost-chip is-on"><span class="boost-ic">⚡</span><span>x' + S.boost.mult + ' XP активний</span><b data-cd="boost"></b></div>' +
        (ready.length ? '<div class="tiny muted boost-note">У запасі ще ' + ready.length + ' ' + plural(ready.length, 'бустер', 'бустери', 'бустерів') +
          ' · <a href="#" data-act="boost" data-key="' + ready[0].key + '">продовжити на ' + ready[0].minutes + ' хв</a></div>' : '');
    } else if (ready.length) {
      html = '<div class="boost-chip"><span class="boost-ic">⚡</span><span>Бустер x' + ready[0].mult + ' на ' + ready[0].minutes + ' хв готовий</span>' +
        '<button class="btn btn-sm btn-soft" type="button" data-act="boost" data-key="' + ready[0].key + '">Активувати</button></div>';
    } else {
      html = '<div class="boost-chip is-empty"><span class="boost-ic">⚡</span><span class="small muted">Бустери x2 XP — нагороди треку</span></div>';
    }
    $('#boost-slot').innerHTML = html;
  }

  function feedRow(f) {
    const allErr = f.errors > 0 && f.errors === f.n;
    const head = f.n === 1 ? f.icon + ' ' + esc(f.label) : '📦 ' + f.n + ' ' + plural(f.n, 'видача', 'видачі', 'видач');
    const meta = (f.coins ? '+' + fmt(f.coins) + ' 🪙' : '0 🪙') + ' · +' + f.xp + ' XP' + (f.boosted ? ' ⚡' : '') +
      (f.n > 1 && f.errors ? ' · <span class="feed-err">⚠️ ' + f.errors + '</span>' : '');
    return '<div class="feed-row' + (allErr ? ' is-error' : f.errors ? ' is-mixed' : '') + '" title="' + esc(V.timeAgo(f.ts)) + '">' +
      '<span class="ellipsis">' + head + '</span><span class="feed-meta num">' + meta + '</span></div>';
  }
  function renderToday() {
    const d = S.day;
    function ts(val, label, cls) { return '<div class="ts' + (cls ? ' ' + cls : '') + '"><b>' + val + '</b><span>' + label + '</span></div>'; }
    const rows = S.feed.slice(0, 3).map(feedRow).join('') || '<div class="tiny muted">Видач ще не було</div>';
    $('#today-body').innerHTML =
      '<div class="today-stats">' +
        ts(d.issues, plural(d.issues, 'видача', 'видачі', 'видач')) +
        ts(d.stars, 'оцінок 5★') +
        ts(d.errors, plural(d.errors, 'помилка', 'помилки', 'помилок'), d.errors ? 'is-bad' : 'is-good') +
        ts(S.streak, 'серія ✅') +
      '</div>' +
      '<div class="feed">' + rows + '</div>';
  }

  /* ---------- Рендер: друзі ---------- */
  function renderFriends(flashId) {
    const rows = FRIENDS.map(function (o) {
      return { id: o.id, o: o, xp: S.friends[o.id].xp, premium: S.friends[o.id].premium };
    });
    rows.push({ id: 'me', o: ME, xp: S.xp, premium: S.premium, isMe: true });
    rows.sort(function (a, b) { return b.xp - a.xp; });
    const theme = S.equipped.theme ? ' ' + fxClass(S.equipped.theme) : '';
    $('#friends-list').innerHTML = rows.map(function (r, i) {
      const p = prog(r.xp);
      const name = r.isMe
        ? meNameHTML(r.o.short) + '<span class="badge badge-primary friend-you">ви</span>'
        : '<span class="nm">' + esc(r.o.short) + '</span>';
      return '<div class="list-row friend-row' + (r.isMe ? ' is-me' + theme : '') + (flashId === r.id ? ' flash' : '') + '" data-fid="' + r.id + '">' +
        '<span class="friend-rank num">' + (i + 1) + '</span>' +
        (r.isMe ? meAvatarHTML('sm') : '<span class="avatar avatar-sm" aria-hidden="true">' + r.o.avatar + '</span>') +
        '<div class="friend-main">' +
          '<div class="friend-name">' + name + (r.premium ? '<span class="friend-crown" title="Преміум-пропуск">👑</span>' : '') + '</div>' +
          '<div class="progress progress-sm"><span style="width:' + p.pct + '%"></span></div>' +
        '</div>' +
        '<span class="badge badge-primary friend-lvl num">Рів. ' + p.L + '</span>' +
      '</div>';
    }).join('');
  }

  /* ---------- Рендер: інвентар ---------- */
  let invTab = 'cosmetic';
  function ownedCosmetics() {
    const out = [];
    for (let L = 1; L <= MAX_LEVEL; L++) {
      ROWS.forEach(function (row) {
        const k = keyOf(L, row), rw = rewardAt(L, row);
        if (rw.type === 'cosmetic' && S.claimed[k]) out.push({ id: rw.id, key: k, ts: S.claimed[k] });
      });
    }
    return out;
  }
  function emptyHTML(icon, title, sub) {
    return '<div class="empty"><div class="empty-icon">' + icon + '</div><b>' + esc(title) + '</b>' + (sub ? '<div class="small">' + sub + '</div>' : '') + '</div>';
  }
  function nextRealHint() {
    const out = [];
    for (let L = 1; L <= MAX_LEVEL && out.length < 2; L++) {
      ROWS.forEach(function (row) {
        const rw = rewardAt(L, row);
        if (out.length < 2 && rw.type === 'real' && !S.claimed[keyOf(L, row)]) {
          const r = V.reward(rw.id);
          out.push(r.icon + ' ' + esc(r.title) + ' — рів. ' + L + (row === 'prem' ? ' 👑' : ''));
        }
      });
    }
    return out.length ? 'Найближчі: ' + out.join(', ') : '';
  }
  function invCosmetics(list) {
    let html = '<div class="inv-preview"><div class="tiny muted">Так вас бачать колеги — у шапці сезону та в рейтингу</div>' + meChipHTML(false) + '</div>';
    if (!list.length) return html + emptyHTML('🎨', 'Косметики поки немає', 'Рамки, титули та анімації — на треку сезону');
    html += '<div class="inv-grid">' + list.map(function (x) {
      const c = COSMETICS[x.id];
      const on = S.equipped[c.slot] === x.id;
      return '<div class="inv-item r-' + c.rarity + (on ? ' is-on' : '') + '">' +
        '<div class="inv-top"><span class="inv-icon">' + c.icon + '</span><div class="inv-main"><b>' + esc(c.title) + '</b>' +
          '<span class="tiny muted">' + SLOTS[c.slot] + ' · <span class="rar-label">' + RARITY[c.rarity] + '</span></span></div></div>' +
        '<button class="btn btn-sm btn-block ' + (on ? 'btn-soft' : 'btn-primary') + '" type="button" data-act="' + (on ? 'unequip' : 'equip') + '" data-id="' + x.id + '">' +
          (on ? '✓ Застосовано · зняти' : 'Застосувати') + '</button>' +
      '</div>';
    }).join('') + '</div>';
    const left = COSMETIC_TOTAL - list.length;
    if (left > 0) html += '<p class="tiny muted inv-note">Ще ' + left + ' ' + plural(left, 'предмет', 'предмети', 'предметів') + ' косметики чекають на треку' + (S.premium ? '' : ' — частина в преміум-лінії') + '.</p>';
    return html;
  }
  function invReal() {
    if (!S.real.length) return emptyHTML('🎁', 'Реальних бонусів поки немає', nextRealHint());
    return '<div class="list">' + S.real.map(function (r) {
      const rw = V.reward(r.id) || { icon: '🎁', title: r.id };
      const ok = r.status === 'approved';
      return '<div class="list-row inv-row"><span class="avatar" aria-hidden="true">' + rw.icon + '</span>' +
        '<div class="inv-main"><b>' + esc(rw.title) + '</b><div class="tiny muted">' + levelSrc(r.key) + ' · ' + V.timeAgo(r.ts) + '</div>' +
          '<div class="inv-status">' + (ok
            ? '<span class="badge badge-success">✓ Підтверджено</span><span class="tiny muted">керівник погодив — можна використати</span>'
            : '<span class="badge badge-warn inv-wait">⏳ Очікує підтвердження керівника</span>') +
          '</div></div></div>';
    }).join('') + '</div>';
  }
  function invCoins() {
    const earned = S.coinLog.reduce(function (a, c) { return a + (c.amount > 0 ? c.amount : 0); }, 0);
    const spent = S.coinLog.reduce(function (a, c) { return a + (c.amount < 0 ? -c.amount : 0); }, 0);
    const head = '<div class="inv-sum">' +
      '<div><span class="tiny muted">З пропуску</span><b class="num">+' + fmt(earned) + ' 🪙</b></div>' +
      '<div><span class="tiny muted">Витрачено</span><b class="num">' + (spent ? '−' + fmt(spent) : '0') + ' 🪙</b></div>' +
      '<div><span class="tiny muted">Баланс</span><b class="num">' + fmt(S.coins) + ' 🪙</b></div>' +
    '</div>';
    if (!S.coinLog.length) return head + emptyHTML('🪙', 'Історія порожня', 'Забирайте монети на треку сезону');
    return head + '<div class="list">' + S.coinLog.slice(0, 30).map(function (c) {
      return '<div class="list-row inv-row is-coin"><span class="coin-amt num' + (c.amount < 0 ? ' is-neg' : '') + '">' + (c.amount > 0 ? '+' : '−') + fmt(Math.abs(c.amount)) + ' 🪙</span>' +
        '<span class="inv-main ellipsis small">' + esc(c.text) + '</span><span class="tiny faint">' + V.timeAgo(c.ts) + '</span></div>';
    }).join('') + '</div>' +
    '<p class="tiny muted inv-note">Монети за видачі одразу йдуть на баланс — тут лише нагороди пропуску, місій і покупки.</p>';
  }
  function invBoosts() {
    if (!S.boosts.length) return emptyHTML('⚡', 'Бустерів поки немає', 'x2 XP на 15–60 хв — на рівнях треку');
    const active = boostMult() > 1;
    return '<div class="list">' + S.boosts.map(function (b) {
      let right;
      if (b.status === 'ready') right = '<button class="btn btn-sm btn-primary" type="button" data-act="boost" data-key="' + b.key + '">' + (active ? 'Продовжити' : 'Активувати') + '</button>';
      else if (b.status === 'active' && active) right = '<span class="badge badge-xp">Діє · <span class="num" data-cd="boost"></span></span>';
      else right = '<span class="badge">Використано</span>';
      return '<div class="list-row inv-row is-coin"><span class="avatar" aria-hidden="true">⚡</span>' +
        '<div class="inv-main"><b>x' + b.mult + ' XP на ' + b.minutes + ' хв</b><div class="tiny muted">' + levelSrc(b.key) + ' · ' + V.timeAgo(b.ts) + '</div></div>' + right + '</div>';
    }).join('') + '</div>';
  }
  function renderInventory() {
    const cos = ownedCosmetics();
    const counts = { cosmetic: cos.length, real: S.real.length, coins: S.coinLog.length, boosts: S.boosts.length };
    $('#inv-tabs').innerHTML = Object.keys(INV_TABS).map(function (k) {
      return '<button class="tab" type="button" role="tab" data-act="itab" data-tab="' + k + '" aria-selected="' + (k === invTab) + '">' +
        INV_TABS[k] + ' <span class="tab-count">' + counts[k] + '</span></button>';
    }).join('');
    const pending = S.real.filter(function (r) { return r.status === 'pending'; }).length;
    $('#inv-sub').textContent = pending ? '⏳ ' + pending + ' на підтвердженні' : '';
    let html;
    if (invTab === 'cosmetic') html = invCosmetics(cos);
    else if (invTab === 'real') html = invReal();
    else if (invTab === 'coins') html = invCoins();
    else html = invBoosts();
    $('#inv-body').innerHTML = html;
  }

  /* ---------- Таймери ---------- */
  function updateCountdowns() {
    const now = Date.now();
    const vals = {
      season: V.countdown(seasonEnd() - now),
      day: V.countdown(nextMidnight() - now),
      week: V.countdown(nextWeek() - now),
      boost: S.boost ? V.countdown(S.boost.until - now) : '00:00',
    };
    $$('[data-cd]').forEach(function (el) {
      const v = vals[el.dataset.cd];
      if (v != null && el.textContent !== v) el.textContent = v;
    });
  }

  function renderAll() {
    tb.update(stats());
    renderHero();
    renderTrackHead();
    renderTrack();
    renderMissions();
    renderSide();
    renderToday();
    renderFriends();
    renderInventory();
    updateCountdowns();
  }

  /* ---------- Рівень підвищено ---------- */
  let msModal = null;
  function onLevelUp(from, to) {
    scrollTrackTo(to, true);
    const crossed = MILESTONES.filter(function (m) { return m > from && m <= to; });
    if (crossed.length) milestoneModal(crossed[crossed.length - 1]);
    else levelPop(to, to - from);
  }
  function levelPop(L, gained) {
    const old = document.querySelector('.lvlup');
    if (old) old.remove();
    const fi = rewardInfo(rewardAt(L, 'free'));
    const el = V.h('<div class="lvlup" role="status">' +
      '<div class="lvlup-burst">🎉</div>' +
      '<div><div class="lvlup-h">Рівень ' + L + '!</div>' +
      '<div class="lvlup-sub">' + (gained > 1 ? '+' + gained + ' ' + plural(gained, 'рівень', 'рівні', 'рівнів') + ' · ' : '') +
        'нагорода: ' + fi.icon + ' ' + esc(fi.title) + (S.premium ? ' + 👑' : '') + '</div></div>' +
    '</div>');
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('show'); });
    setTimeout(function () { el.classList.remove('show'); setTimeout(function () { el.remove(); }, 350); }, 2600);
  }
  function msRewardHTML(L, row) {
    const rw = rewardAt(L, row), info = rewardInfo(rw);
    const locked = row === 'prem' && !S.premium;
    return '<div class="ms-rw r-' + rw.rarity + (row === 'prem' ? ' is-prem' : '') + (locked ? ' is-lock' : '') + '">' +
      '<span class="ms-rw-icon">' + info.icon + '</span><b>' + esc(info.title) + '</b>' +
      '<span class="tiny muted">' + (row === 'free' ? 'Безкоштовна' : (locked ? '🔒 Преміум' : '👑 Преміум')) + ' · <span class="rar-label">' + RARITY[rw.rarity] + '</span></span></div>';
  }
  function milestoneModal(L) {
    if (msModal) msModal.close();
    V.confetti(160);
    const final = L === MAX_LEVEL;
    const body = '<div class="ms-modal">' +
      '<div class="ms-big">' + (final ? '🏆' : '🏔️') + '</div>' +
      '<div class="ms-level">Рівень ' + L + '</div>' +
      '<p class="muted">' + (final ? 'Сезон «' + SEASON_TITLE + '» пройдено повністю. Неймовірний результат!' : 'Віха сезону! На вас чекають особливі нагороди.') + '</p>' +
      '<div class="ms-rewards">' + msRewardHTML(L, 'free') + msRewardHTML(L, 'prem') + '</div>' +
      (!S.premium ? '<p class="small muted">Преміум-нагорода відкриється після покупки пропуску за ' + PREMIUM_PRICE + ' 🪙.</p>' : '') +
    '</div>';
    msModal = V.modal({
      title: final ? 'Сезон пройдено!' : 'Віха досягнута!',
      body: body,
      actions: [
        { label: 'Пізніше' },
        { label: 'Забрати нагороди', kind: 'primary', onClick: function () { setTimeout(function () { claimLevel(L); }, 50); } },
      ],
      onClose: function () { msModal = null; },
    });
  }

  /* ---------- Дії користувача ---------- */
  function claimOne(L, row, anchor) {
    let res = null;
    act(function () {
      if (tileState(L, row) !== 'claimable') return;
      res = grant(L, row);
      V.floatText(anchor, floatFor(res.rw), floatColor(res.rw));
    });
    if (res) claimFeedback(res);
  }

  function claimLevel(L) {
    const got = [];
    act(function () {
      ROWS.forEach(function (row) { if (tileState(L, row) === 'claimable') got.push(grant(L, row)); });
    });
    const tile = $('#track .tile[data-key="f' + L + '"]');
    if (got.length && tile) V.floatText(tile, '🎁 +' + got.length);
    got.forEach(claimFeedback);
    scrollTrackTo(L, true);
  }

  function claimAll(anchor) {
    if (!claimables().length) return;
    const sum = { n: 0, coins: 0, real: 0, cos: 0, boost: 0, legendary: false };
    act(function () {
      claimables().forEach(function (c) {
        const r = grant(c.L, c.row);
        sum.n++;
        if (r.rw.type === 'coins') sum.coins += r.rw.amount;
        else if (r.rw.type === 'real') sum.real++;
        else if (r.rw.type === 'cosmetic') sum.cos++;
        else if (r.rw.type === 'boost') sum.boost++;
        if (r.rw.rarity === 'legendary') sum.legendary = true;
      });
      if (anchor) V.floatText(anchor, sum.coins ? '+' + fmt(sum.coins) + ' 🪙' : '🎁 +' + sum.n);
    });
    const parts = [];
    if (sum.coins) parts.push('+' + fmt(sum.coins) + ' 🪙');
    if (sum.cos) parts.push(sum.cos + ' ' + plural(sum.cos, 'предмет', 'предмети', 'предметів') + ' косметики');
    if (sum.real) parts.push(sum.real + ' ' + plural(sum.real, 'реальний бонус', 'реальні бонуси', 'реальних бонусів'));
    if (sum.boost) parts.push(sum.boost + ' ' + plural(sum.boost, 'бустер', 'бустери', 'бустерів'));
    V.toast('🎁 Отримано ' + sum.n + ' ' + plural(sum.n, 'нагороду', 'нагороди', 'нагород') + (parts.length ? ': ' + parts.join(', ') : ''), 'success', 3600);
    if (sum.real) V.toast('⏳ Реальні бонуси чекають підтвердження керівника', 'info', 3000);
    if (sum.n >= 5 || sum.legendary) V.confetti(sum.n >= 8 ? 130 : 80);
  }

  function buyPremium(anchor) {
    if (S.premium) return;
    if (S.coins < PREMIUM_PRICE) {
      const need = PREMIUM_PRICE - S.coins;
      const n = Math.ceil(need / V.ISSUE_KINDS.ok.coins);
      V.toast('Не вистачає ' + fmt(need) + ' 🪙 — це ≈ ' + n + ' ' + plural(n, 'видача', 'видачі', 'видач') + ' без помилок', 'danger', 3000);
      if (anchor) { anchor.classList.remove('shake'); void anchor.offsetWidth; anchor.classList.add('shake'); }
      return;
    }
    const waiting = waitingPrem();
    const body =
      '<ul class="buy-list prem-perks">' + premPerksHTML() + '</ul>' +
      '<div class="buy-note">З балансу спишеться <b>' + PREMIUM_PRICE + ' 🪙</b> (залишиться ' + fmt(S.coins - PREMIUM_PRICE) + ' 🪙). ' +
        'Це монети, зароблені за видачі, — реальні гроші не потрібні.' +
        (waiting ? '<br>🔓 Одразу стануть доступні <b>' + waiting + ' ' + plural(waiting, 'нагорода', 'нагороди', 'нагород') + '</b> за пройдені рівні.' : '') +
      '</div>';
    V.confirm('Преміум-пропуск сезону', body, 'Купити за ' + PREMIUM_PRICE + ' 🪙').then(function (ok) {
      if (!ok) return;
      let bought = false;
      act(function () {
        if (S.premium || S.coins < PREMIUM_PRICE) return;
        S.coins -= PREMIUM_PRICE;
        S.premium = true;
        S.premiumAt = Date.now();
        S.coinLog.unshift({ ts: S.premiumAt, amount: -PREMIUM_PRICE, text: 'Преміум-пропуск сезону' });
        bought = true;
      });
      if (!bought) return;
      V.confetti(140);
      const n = claimables().length;
      V.toast('👑 Преміум активний!' + (n ? ' Заберіть ' + n + ' ' + plural(n, 'нагороду', 'нагороди', 'нагород') + ' кнопкою «Забрати все»' : ''), 'success', 4000);
      scrollTrackTo(1, true);
    });
  }

  function claimMission(id, anchor) {
    const f = findMission(id);
    if (!f) return;
    act(function () {
      if (!missionStatus(f.m, f.group).ready) return;
      S.missions[id] = periodKey(f.group);
      if (f.group === 'daily') S.week.dailyDone++;
      if (f.m.xp) {
        S.xp += f.m.xp;
        V.floatText(anchor, '+' + f.m.xp + ' XP', 'var(--xp)');
      }
      if (f.m.coins) {
        S.coins += f.m.coins;
        S.coinLog.unshift({ ts: Date.now(), amount: f.m.coins, text: 'Місія «' + f.m.title + '»' });
        V.floatText(anchor, '+' + f.m.coins + ' 🪙');
      }
    });
  }

  function equip(id) {
    const c = COSMETICS[id];
    if (!c || !ownedCosmetics().some(function (x) { return x.id === id; })) return;
    act(function () { S.equipped[c.slot] = id; });
    V.toast('✨ Застосовано: ' + c.icon + ' ' + esc(c.title), 'success');
  }
  function unequip(id) {
    const c = COSMETICS[id];
    if (!c) return;
    act(function () { if (S.equipped[c.slot] === id) S.equipped[c.slot] = null; });
    V.toast('Знято: ' + c.icon + ' ' + esc(c.title));
  }

  function useBoost(key, anchor) {
    const b = S.boosts.find(function (x) { return x.key === key && x.status === 'ready'; });
    if (!b) return;
    const extending = boostMult() > 1;
    if (anchor) V.floatText(anchor, '⚡ x' + b.mult + ' XP', 'var(--xp)');
    act(function () { activateBoost(key); });
    V.toast(extending ? '⚡ Бустер продовжено на ' + b.minutes + ' хв' : '⚡ x' + b.mult + ' XP за видачі — ' + b.minutes + ' хв', 'info', 2600);
  }

  function tileDetails(L, row) {
    const rw = rewardAt(L, row), info = rewardInfo(rw), s = tileState(L, row), key = keyOf(L, row);
    let note = '';
    const actions = [{ label: 'Закрити' }];
    if (s === 'locked') {
      const need = Math.max(0, (L - 1) * XP_PER_LEVEL - S.xp);
      note = 'Відкриється на рівні ' + L + ' — ще ' + fmt(need) + ' XP (≈ ' + Math.ceil(need / (V.ISSUE_KINDS.ok.xp * PASS_MULT)) + ' видач без помилок).';
    } else if (s === 'prem-locked') {
      note = L <= lvl()
        ? 'Рівень уже пройдено — нагорода стане доступною одразу після покупки преміуму.'
        : 'Преміум-нагорода рівня ' + L + '. Відкривається пропуском за ' + PREMIUM_PRICE + ' 🪙.';
      actions.push({ label: 'Купити преміум · ' + PREMIUM_PRICE + ' 🪙', kind: 'prem', onClick: function () { setTimeout(function () { buyPremium(null); }, 230); } });
    } else if (s === 'claimed') {
      note = 'Отримано ' + V.timeAgo(S.claimed[key]) + '.';
      if (rw.type === 'real') {
        const r = S.real.find(function (x) { return x.key === key; });
        if (r) note += r.status === 'approved' ? ' Керівник підтвердив.' : ' Очікує підтвердження керівника.';
      }
      if (rw.type === 'cosmetic') {
        const c = COSMETICS[rw.id];
        const on = S.equipped[c.slot] === rw.id;
        actions.push(on
          ? { label: 'Зняти', kind: 'soft', onClick: function () { unequip(rw.id); } }
          : { label: 'Застосувати', kind: 'primary', onClick: function () { equip(rw.id); } });
      }
    }
    V.modal({
      title: 'Рівень ' + L + ' · ' + (row === 'free' ? 'Безкоштовна' : 'Преміум'),
      body: '<div class="rw-detail r-' + rw.rarity + '"><div class="rw-detail-icon">' + info.icon + '</div>' +
          '<div><b>' + esc(info.title) + '</b><div class="small muted">' + esc(info.kind) + ' · <span class="rar-label">' + RARITY[rw.rarity] + '</span></div></div></div>' +
        '<p class="small rw-text">' + esc(info.desc) + '</p>' +
        (note ? '<p class="small muted rw-note">' + note + '</p>' : ''),
      actions: actions,
    });
  }

  /* ---------- Видачі ---------- */
  function onIssue(results, anchor) {
    const mult = boostMult();
    let coins = 0, xp = 0, errors = 0;
    const firstErrorBefore = S.day.errors === 0;
    const cleanClaimed = S.missions.d_clean === S.day.key;
    act(function () {
      results.forEach(function (r) {
        coins += r.coins;
        S.day.issues++; S.week.issues++; S.season.issues++;
        if (r.kind === 'error') {
          errors++;
          S.day.errors++;
          S.streak = 0;
          xp += r.xp;                         // помилка — мінімальний XP без множників
        } else {
          S.streak++;
          if (S.streak > S.day.best) S.day.best = S.streak;
          xp += r.xp * PASS_MULT * mult;
          if (r.kind === 'star') { S.day.stars++; S.week.stars++; }
        }
      });
      S.coins += coins;
      S.xp += xp;
      S.feed.unshift({ ts: Date.now(), n: results.length, coins: coins, xp: xp, errors: errors, icon: results[0].icon, label: results[0].label, boosted: mult > 1 && errors < results.length });
      if (S.feed.length > 12) S.feed.length = 12;
    });

    const allErrors = errors === results.length;
    setTimeout(function () {
      V.floatText(anchor, '+' + xp + ' XP' + (mult > 1 && !allErrors ? ' ⚡' : ''), allErrors ? 'var(--danger)' : 'var(--xp)');
    }, 170);
    if (S.equipped.anim && COSMETICS[S.equipped.anim]) {
      const fx = COSMETICS[S.equipped.anim].float;
      setTimeout(function () { V.floatText(anchor, fx + ' ' + fx + ' ' + fx, 'var(--frost)'); }, 340);
    }
    if (errors) {
      const failNote = firstErrorBefore && !cleanClaimed ? ' Місію «Без помилок увесь день» провалено.' : '';
      if (results.length === 1) {
        V.toast('⚠️ Помилка в документах: 0 🪙 і лише +' + xp + ' XP. Серію обнулено.' + failNote, 'danger', 3400);
      } else {
        V.toast('⚠️ ' + errors + ' ' + plural(errors, 'помилка', 'помилки', 'помилок') + ' у документах: ' + (errors === 1 ? 'за неї' : 'за них') + ' 0 🪙 і лише +' + V.ISSUE_KINDS.error.xp + ' XP.' + failNote, 'danger', 3400);
      }
    }
  }

  /* ---------- Тік: таймери, підтвердження, боти ---------- */
  let tickN = 0;
  function botTick() {
    const o = V.pick(FRIENDS);
    if (!o) return;
    const f = S.friends[o.id];
    const before = levelOf(f.xp);
    const wasAhead = f.xp > S.xp;
    f.xp = Math.min((MAX_LEVEL - 1) * XP_PER_LEVEL + 99, f.xp + Math.round((12 + Math.random() * 26) * o.skill));
    const after = levelOf(f.xp);
    st.save();
    renderFriends(after > before ? o.id : null);
    if (!wasAhead && f.xp > S.xp) {
      const g = FRIEND_SEED[o.id].g === 'f' ? 'випередила' : 'випередив';
      V.toast(o.avatar + ' ' + esc(o.short) + ' ' + g + ' вас у сезоні — рівень ' + after, 'info', 2800);
    }
  }
  function tick() {
    tickN++;
    const now = Date.now();
    let dirty = false;
    if (S.day.key !== dayKey()) { S.day = freshDay(); S.streak = 0; dirty = true; }
    if (S.week.key !== weekKey()) { S.week = freshWeek(); dirty = true; }
    if (S.boost && S.boost.until <= now) {
      S.boost = null;
      S.boosts.forEach(function (b) { if (b.status === 'active') b.status = 'used'; });
      V.toast('⚡ Бустер x2 XP завершився', 'info', 2600);
      dirty = true;
    }
    S.real.forEach(function (r) {
      if (r.status === 'pending' && r.approveAt <= now) {
        r.status = 'approved';
        r.approvedAt = now;
        const rw = V.reward(r.id) || { icon: '🎁', title: r.id };
        V.toast('✅ Підтверджено керівником: ' + rw.icon + ' ' + esc(rw.title), 'success', 3200);
        dirty = true;
      }
    });
    if (dirty) { st.save(); renderAll(); }
    if (tickN % 6 === 0) botTick();
    updateCountdowns();
  }

  /* ---------- Події ---------- */
  document.addEventListener('click', function (e) {
    const tile = e.target.closest('#track .tile');
    if (tile) {
      const L = Number(tile.dataset.level), row = tile.dataset.row;
      if (tileState(L, row) === 'claimable') claimOne(L, row, tile);
      else tileDetails(L, row);
      return;
    }
    const el = e.target.closest('[data-act]');
    if (!el) return;
    switch (el.dataset.act) {
      case 'buy': buyPremium(el); break;
      case 'claim-all': claimAll(el); break;
      case 'to-current': scrollTrackTo(lvl(), true); break;
      case 'scroll': scrollTrackBy(Number(el.dataset.dir) || 1); break;
      case 'mtab': missionTab = el.dataset.tab; renderMissions(); updateCountdowns(); break;
      case 'itab': invTab = el.dataset.tab; renderInventory(); updateCountdowns(); break;
      case 'mclaim': claimMission(el.dataset.id, el); break;
      case 'equip': equip(el.dataset.id); break;
      case 'unequip': unequip(el.dataset.id); break;
      case 'boost': e.preventDefault(); useBoost(el.dataset.key, el); break;
      case 'goto-inv':
        invTab = 'cosmetic';
        renderInventory();
        $('#inv-card').scrollIntoView({ behavior: 'smooth', block: 'start' });
        break;
      default: break;
    }
  });

  /* ---------- Старт ---------- */
  buildTrack();
  const issue = V.issuePanel('#issue', { onIssue: onIssue });
  renderAll();
  scrollTrackTo(lvl(), false);
  requestAnimationFrame(function () { scrollTrackTo(lvl(), false); });

  // Мобільна плаваюча кнопка видачі (коли панель поза екраном)
  const fab = V.h('<button type="button" class="bp-fab" aria-label="Оформити видачу"><span>📦</span><span>Видача</span></button>');
  document.body.appendChild(fab);
  fab.addEventListener('click', function () { issue.run(1, fab); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { document.body.classList.toggle('issue-visible', en.isIntersecting); });
    }, { threshold: 0.25 }).observe($('#issue-card'));
  }

  setInterval(tick, 1000);
})();
