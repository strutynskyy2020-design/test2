/* ==========================================================
   КОЛОНІЯ — модуль «Експедиція» (спрощена версія: один екран).
   Префікс класів: ex-   ·   Стан модуля: Colony.mod('expedition')

   ЩО НА ЕКРАНІ (згори донизу) — «ігровий» вигляд у стилі сезонної карти великих ігор
   1. Заголовок «Експедиція» (g-title), таймер сезону (g-timer) і «?» — шторка «Як це працює».
   2. Банер команди: герб кольору команди, «ТМ6», місце, % мети, відрізок до наступної планети,
      «До Марса ще N Point · ~N днів» і картка наступної нагороди з рамкою рідкості.
   3. Карта сезону Орбіта → Сатурн: світний шлях, пройдені планети з ✓, ціль пульсує,
      закриті — притемнені; праворуч — картки нагород за рідкістю (Місяць рідкісна … Сатурн міфічна).
      Наш корабель («МИ · 45%») стоїть на шляху; кораблі суперників — кольорові ракети.
      Планети й корабель — картинки з assets/ (planets/<id>, ui/ship) або запасна SVG.
      Торкніться планети — шторка: нагорода, будівля в місті, хто вже долетів.
      Після нових даних кораблі роблять «нічний переліт», угорі — короткий банер.
      Наша команда долетіла до планети — екран нагороди Colony.game.reveal (один раз на планету
      за сезон; черга rvq/rvDone у стані модуля; показ — на цій вкладці або одразу після «Підсумку дня»).
   4. «Перегони команд» — табло як у матчі: позиції, герби, стрілки ▲▼ (зміна місця за останній день).
   5. «Квест дня» — одне спільне завдання команди (обирається автоматично щоранку).
      Виконали — +1% до мети команди; не вийшло — без штрафу. (Множник «Чорна діра» прибрано
      заради балансу: так мети місяця досягають ~2 команди з 4, а не всі.)
      Таке саме завдання дня мають і інші команди, тож перегони чесні.
   6. «Внесок команди» — пʼєдестал топ-3, далі 4–5 і ви; повний список у шторці.
      Портрети — Colony.art.framed (рамка за рівнем), у «вас» — бейдж «ВИ» на портреті.

   СУМІСНІСТЬ: старі поля стану (events, votes, tows, modLv, modLog, ach, station, boss…)
   просто ігноруються. Голосування, буксир, відсіки, досягнення й журнал прибрано —
   жодних прихованих бонусів вони більше не дають.
   ========================================================== */
(function () {
  'use strict';
  const V = window.VPDK;
  const C = window.Colony;
  if (!V || !C) return;
  const U = C.ui || {};
  const esc = V.esc;
  const plural = V.plural;
  const MY = C.MY_TEAM;
  const TASKS_ON = false;   // «Завдання дня» трималися на відсотках від норми — вимкнено (бали вносяться напряму)
  const CPS = C.CHECKPOINTS;
  const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
  const HAS_RAF = typeof window.requestAnimationFrame === 'function';
  const reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function ico(name, size) { return typeof U.icon === 'function' ? U.icon(name, size) : ''; }
  function haptic(p) { if (typeof U.haptic === 'function') U.haptic(p); }
  // Портрет у рамці за рівнем (Colony.art.framed); запасний варіант — емодзі в колі
  function ava(op, size, opts) {
    try { if (C.art && typeof C.art.framed === 'function') { const h = C.art.framed(op, size, opts); if (h) return h; } } catch (e) { /* fallback */ }
    return '<span class="ex-ava-fb" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.5) + 'px" aria-hidden="true">' + ((op && op.avatar) || '👤') + '</span>';
  }
  // Ігровий шар (Colony.game) — з запасними варіантами, якщо game.js не завантажився
  function gimg(slot, fallback, cls) {
    try { if (C.game && typeof C.game.img === 'function') return C.game.img(slot, fallback, cls); } catch (e) { /* fallback */ }
    return fallback || '';
  }
  function hasImg(slot) { try { return !!(C.game && typeof C.game.has === 'function' && C.game.has(slot)); } catch (e) { return false; } }
  function canRevealApi() { return !!(C.game && typeof C.game.reveal === 'function'); }
  function fmtN(n) { return typeof V.fmt === 'function' ? V.fmt(n) : String(Math.round(n)); }
  // Рідкість нагороди зростає вздовж маршруту
  const RARITY_OF = { orbit: 'common', moon: 'rare', alpha: 'rare', mars: 'epic', belt: 'epic', jupiter: 'legendary', saturn: 'mythic' };
  const RARITY_F = { common: 'Звичайна', rare: 'Рідкісна', epic: 'Епічна', legendary: 'Легендарна', mythic: 'Міфічна' };
  function rarOf(cp) { return RARITY_OF[cp && cp.id] || 'rare'; }
  function rarName(r) {
    try { if (C.game && typeof C.game.rarityLabel === 'function') return C.game.rarityLabel(r, 'f'); } catch (e) { /* fallback */ }
    return RARITY_F[r] || '';
  }
  // До кінця сезону: «13д 4г»
  function seasonLeftText() {
    try { if (C.game && typeof C.game.seasonLeft === 'function') return C.game.seasonLeft().text; } catch (e) { /* fallback */ }
    return '';
  }
  // До кінця дня: «6г» / «40хв»
  function dayLeftText() {
    const d = new Date();
    const h = 23 - d.getHours();
    return h > 0 ? h + 'г' : (59 - d.getMinutes()) + 'хв';
  }

  /* ==========================================================
     Довідники
     ========================================================== */
  const BUILDINGS = {
    house: ['🏠', 'Будинок'], garden: ['🌳', 'Сад'], cafe: ['☕', 'Кавʼярня'], workshop: ['🛠️', 'Майстерня'],
    park: ['🎡', 'Парк'], market: ['🏪', 'Ринок'], greenhouse: ['🌱', 'Теплиця'], mine: ['⛏️', 'Шахта'],
    observatory: ['🔭', 'Обсерваторія'], monument: ['🗿', 'Монумент сезону'],
  };
  // Одна коротка фраза на планету
  const PLANET_LINE = {
    orbit: 'Старт сезону. Кожна видача — крок команди до Сатурна.',
    moon: 'Перша зупинка — і перша нагорода для всієї команди.',
    alpha: 'Остання станція перед далеким космосом. Час на перерву.',
    mars: 'Червона планета: тут діляться досвідом.',
    belt: 'Тисяча каменів — проходимо разом, без відстаючих.',
    jupiter: 'Велетень, що розганяє корабель до фінішу.',
    saturn: 'Фінал сезону: звання «Команда місяця» і монумент у місті.',
  };

  // «До Марса», «до Станції Альфа»…
  const GEN = { orbit: 'Орбіти', moon: 'Місяця', alpha: 'Станції Альфа', mars: 'Марса', belt: 'Поясу астероїдів', jupiter: 'Юпітера', saturn: 'Сатурна' };
  function toName(cp) { return GEN[cp.id] || '«' + cp.name + '»'; }

  function taskPct() { const v = C.cfg('exp.quest'); return v == null ? 1 : v; } // +N% до мети команди за виконане завдання дня (налаштовує адмін)
  const FLIGHT_MS = 2400;
  const NBSP = '\u00a0';           // щоб «ще 2,3%» не розривалося

  // Завдання дня. test(w): w = [{op, eff}] — ті з команди, хто працював того дня.
  const TASKS = {
    half: {
      icon: '🤝', text: 'Більше половини команди — на нормі', tip: 'вийти на 100% норми',
      test: function (w) {
        const n = w.filter(function (x) { return x.eff >= 1; }).length;
        const need = Math.floor(w.length / 2) + 1;
        return { ok: n >= need, text: n + ' з ' + w.length + ' на нормі' };
      },
    },
    nolow: {
      icon: '🛡️', text: 'Ніхто не нижче 65% норми', tip: 'не опускатися нижче 65%',
      test: function (w) {
        const m = w.reduce(function (a, b) { return b.eff < a.eff ? b : a; });
        return { ok: m.eff >= 0.65, text: 'найнижчий результат — ' + effPct(m.eff) };
      },
    },
    star: {
      icon: '⭐', text: 'Хтось із команди видасть 160% норми', tip: 'спробувати 160% і більше',
      test: function (w) {
        const m = w.reduce(function (a, b) { return b.eff > a.eff ? b : a; });
        return { ok: m.eff >= 1.6, text: 'найкращий результат — ' + effPct(m.eff) };
      },
    },
    avg: {
      icon: '📈', text: 'Середній результат команди — від 105%', tip: 'видати якомога більше',
      test: function (w) {
        const a = w.reduce(function (s, x) { return s + x.eff; }, 0) / w.length;
        return { ok: a >= 1.05, text: 'у середньому ' + effPct(a) };
      },
    },
    quarter: {
      icon: '🚀', text: 'Чверть команди — від 130% норми', tip: 'видати 130% і більше',
      test: function (w) {
        const n = w.filter(function (x) { return x.eff >= 1.3; }).length;
        const need = Math.ceil(w.length / 4);
        return { ok: n >= need, text: n + ' з ' + w.length + ' від 130%' };
      },
    },
    third: {
      icon: '🔥', text: 'Третина команди — від 120% норми', tip: 'видати 120% і більше',
      test: function (w) {
        const n = w.filter(function (x) { return x.eff >= 1.2; }).length;
        const need = Math.ceil(w.length / 3);
        return { ok: n >= need, text: n + ' з ' + w.length + ' від 120%' };
      },
    },
  };
  const TASK_IDS = Object.keys(TASKS);

  /* ==========================================================
     Утиліти
     ========================================================== */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function pc(n) { return C.fmt1(n) + '%'; }
  function effPct(eff) { return Math.round((eff || 0) * 100) + '%'; }
  function latestDate() { const d = C.lastDays(1)[0]; return d ? d.date : null; }
  function seasonStart() { return C.state.season + '-01'; }
  function seasonEnd() { return C.monthEnd(seasonStart()); }
  function teamPctMap() { const m = {}; C.TEAMS.forEach(function (t) { m[t.id] = C.teamPct(t.id); }); return m; }
  function zeroMap() { const m = {}; C.TEAMS.forEach(function (t) { m[t.id] = 0; }); return m; }
  function cloneMap(a) { const m = {}; C.TEAMS.forEach(function (t) { m[t.id] = (a && Number(a[t.id])) || 0; }); return m; }
  function daysWord(n) { return n + ' ' + plural(n, 'день', 'дні', 'днів'); }
  function ordinal(n) { return n + '-' + (n === 1 ? 'ше' : n === 2 ? 'ге' : n === 3 ? 'тє' : 'те'); }
  function medalHtml(place) {
    const m = place === 1 ? '👑' : place === 2 ? '🥈' : place === 3 ? '🥉' : '';
    return m ? '<span class="ex-medal" aria-label="' + place + ' місце">' + m + '</span>' : '<span class="ex-place">' + place + '</span>';
  }
  function prune(obj, keep) {
    if (!obj || typeof obj !== 'object') return;
    const keys = Object.keys(obj).sort();
    while (keys.length > keep) delete obj[keys.shift()];
  }
  // Відкрита шторка / «Результат зміни» / екран нагороди (allowReveal — екрани нагороди не рахуємо:
  // Colony.game.reveal сам ставить їх у чергу)
  function modalOpen(allowReveal) {
    if (!HAS_DOM) return false;
    const list = document.querySelectorAll('.modal-overlay, [aria-modal="true"]');
    for (let i = 0; i < list.length; i++) {
      const el = list[i];
      if (el.classList.contains('is-out')) continue;
      if (allowReveal && el.closest('.g-rv')) continue;
      return true;
    }
    return false;
  }
  function isOperator() { return C.role() === 'operator'; }
  function raf(fn) { if (HAS_RAF) window.requestAnimationFrame(fn); else setTimeout(fn, 16); }
  function teamDayPts(rec, teamId) {
    let p = 0;
    C.teamMembers(teamId).forEach(function (o) { const e = rec && rec.entries ? rec.entries[o.id] : null; if (e) p += e.pts; });
    return p;
  }
  function myPlace() { const r = C.teamRanking().find(function (x) { return x.team.id === MY; }); return r ? r.place : 1; }
  function nextCp() { return C.nextCheckpoint(MY); }
  function prevCp(tp) {
    const passed = C.passed(MY);
    return CPS.filter(function (c) { return passed.indexOf(c.id) >= 0 && c.pct <= tp + 1e-9; }).pop() || CPS[0];
  }
  // Скільки Point команді лишилося до планети
  function ptsTo(cp, teamId) {
    const id = teamId || MY;
    return Math.max(1, Math.ceil(cp.pct * C.teamGoal(id) / 100 - C.teamPoints(id)));
  }
  // % команд до останнього внесеного дня (для стрілок ▲▼ на табло); null — немає даних
  function prevPctMap() {
    const d = latestDate();
    const fl = d ? S().flights[d] : null;
    if (!isObj(fl) || C.monthKey(d) !== C.state.season) return null;
    const m = {};
    C.TEAMS.forEach(function (t) {
      const b = t.id === MY ? (Number(fl.bonus) || 0) : ((isObj(fl.rb) && Number(fl.rb[t.id])) || 0);
      m[t.id] = C.teamPct(t.id) - (Number(fl[t.id]) || 0) - b / C.teamGoal(t.id) * 100;
    });
    return m;
  }

  /* ---------- Нагороди (тексти) ---------- */
  function rewardOf(cp) { return cp && cp.pct > 0 ? C.rewardFor(MY, cp) : null; }
  function prizeOf(r) { return r && C.PRIZES ? C.PRIZES[r.prize] || null : null; }
  // Коротко для підпису планети
  function rewardShort(r) {
    const p = prizeOf(r);
    if (!r) return '';
    if (p && p.kind === 'break') return '+' + p.minutes + ' хв';
    if (p && p.kind === 'exchange') return 'обмін досвідом';
    if (p && p.kind === 'status') return 'звання';
    if (p && p.kind === 'points') return '+' + (r.amount || 0) + ' Point';
    if (p && p.kind === 'team') return 'зустріч групи';
    return r.text || (p ? p.title : '');
  }
  // Один рядок — для героя, банера й шторки
  function rewardLine(r) {
    const p = prizeOf(r);
    if (!r) return '';
    const who = r.scope === 'top3' ? 'трьом найкращим' : 'кожному';
    if (p && p.kind === 'break') return '+' + p.minutes + ' хв перерви ' + who;
    if (p && p.kind === 'exchange') return 'Обмін досвідом ' + who;
    if (p && p.kind === 'status') return p.title;
    if (p && p.kind === 'points') return '+' + (r.amount || 0) + ' Point ' + who;
    if (p && p.kind === 'team') return 'Зустріч групи — для всієї команди';
    return r.text || (p ? p.title : '');
  }
  function rewardIcon(r) { const p = prizeOf(r); return p ? p.icon : '🎁'; }

  /* ==========================================================
     Стан модуля
     ========================================================== */
  function defaults() {
    return {
      v: 3,
      shown: null,   // { season, date, pct: {teamId: %} } — що сцена показала востаннє
      flights: {},   // date -> { teamId: приріст % від видач, bonus: бали нашої команди за завдання, rb: {teamId: бали} }
      tasks: {},     // date -> { id, st: 'wait'|'ok'|'fail'|'none'|'skip', bonus, res, teams: {teamId: bool} }
      rvq: [],       // черга екранів нагороди: [{ key: 'YYYY-MM:cpId', id }]
      rvDone: [],    // ключі вже показаних екранів (щоб не показати двічі)
    };
  }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function S() {
    const s = C.mod('expedition', defaults);
    if (s.v !== 3 || !isObj(s.flights) || !isObj(s.tasks) || !Array.isArray(s.rvq) || !Array.isArray(s.rvDone)) migrate(s);
    return s;
  }
  // Старий збережений стан (v1/v2): лишаємо як є, додаємо потрібне. Старі поля не читаються.
  function migrate(s) {
    if (!isObj(s.flights)) s.flights = {};
    if (!isObj(s.tasks)) s.tasks = {};
    if (!Array.isArray(s.rvq)) s.rvq = [];
    if (!Array.isArray(s.rvDone)) s.rvDone = [];
    if (s.shown && (!isObj(s.shown) || !isObj(s.shown.pct))) s.shown = null;
    s.v = 3;
  }

  /* ==========================================================
     Завдання дня
     ========================================================== */
  function pickTaskId(date) {
    const r = V.rng('ex-task-' + date);
    let i = Math.floor(r() * TASK_IDS.length);
    const prev = S().tasks[C.addDays(date, -1)];
    if (prev && prev.id === TASK_IDS[i]) i = (i + 1 + Math.floor(r() * (TASK_IDS.length - 1))) % TASK_IDS.length;
    return TASK_IDS[i];
  }
  // Завдання на дату (створюється автоматично). Якщо дані за дату вже внесено, а завдання не було — 'skip'.
  function taskOf(date, create, forEval) {
    const s = S();
    const t = s.tasks[date];
    if (isObj(t) && TASKS[t.id]) return t;
    if (!create) return null;
    const nt = { id: pickTaskId(date), st: !forEval && C.isEntered(date) ? 'skip' : 'wait' };
    s.tasks[date] = nt;
    prune(s.tasks, 40);
    return nt;
  }
  function workers(rec, teamId) {
    if (!rec || !rec.entries) return [];
    return C.teamMembers(teamId).map(function (op) { return { op: op, e: rec.entries[op.id] }; })
      .filter(function (x) { return x.e; })
      .map(function (x) { return { op: x.op, eff: x.e.eff }; });
  }
  function evalTask(id, rec, teamId) {
    const w = workers(rec, teamId);
    if (!TASKS[id]) return { ok: false, none: true, text: '' };
    if (!w.length) return { ok: false, none: true, text: 'ніхто з команди не працював' };
    return TASKS[id].test(w);
  }
  function taskBonusPts(teamId) { return taskPct() > 0 ? Math.max(1, Math.round(C.teamGoal(teamId) * taskPct() / 100)) : 0; }

  /* ==========================================================
     Обробники подій ядра
     ========================================================== */
  function onEntered(e) {
    const s = S();
    const date = e.date;
    const rec = e.record;
    if (!rec) return;

    // Приріст кожної команди від видач (у % мети)
    const fl = { bonus: 0, rb: {} };
    C.TEAMS.forEach(function (t) { fl[t.id] = teamDayPts(rec, t.id) / C.teamGoal(t.id) * 100; });

    // Завдання дня за date — однакове для всіх команд
    const task = taskOf(date, true, true);
    if (TASKS_ON && (task.st === 'wait' || task.st === 'skip')) {
      task.teams = {};
      C.TEAMS.forEach(function (t) {
        const r = evalTask(task.id, rec, t.id);
        task.teams[t.id] = !!r.ok;
        if (t.id === MY) {
          task.res = r.text || '';
          task.st = r.ok ? 'ok' : r.none ? 'none' : 'fail';
        }
        if (!r.ok) return;
        const b = taskBonusPts(t.id);
        if (t.id === MY) { task.bonus = b; fl.bonus = b; } else fl.rb[t.id] = b;
        C.addTeamPoints(t.id, b, null);
      });
      if (task.st === 'ok') {
        C.addFeed('🎯', C.myTeam().name + ': завдання дня виконано — +' + taskPct() + '% до мети команди', { team: MY, kind: 'expedition', act: 'Завдання дня виконано', val: '+' + taskPct() + '%' });
      }
    }
    s.flights[date] = fl;
    prune(s.flights, 21);

    // Один короткий рядок у «Підсумок дня»
    const after = C.teamPct(MY);
    const before = e.summary && typeof e.summary.teamBefore === 'number' ? e.summary.teamBefore : after - fl[MY] - fl.bonus / C.teamGoal(MY) * 100;
    let tail = '';
    if (!TASKS_ON) tail = '';
    else if (task.st === 'ok') tail = ' · завдання дня виконано ✅ +' + taskPct() + '%';
    else if (task.st === 'fail') tail = ' · завдання дня цього разу не вийшло';
    C.addSummaryLine({ icon: '🚀', order: 5, html: 'Команда пролетіла <b>+' + pc(Math.max(0, after - before)) + '</b> → ' + pc(after) + tail });
    C.save();
  }

  function onAmended(e) {
    const s = S();
    const rec = e.record;
    const old = s.flights[e.date];
    if (!rec || !isObj(old)) return;
    const fl = { bonus: old.bonus || 0, rb: isObj(old.rb) ? old.rb : {} };
    C.TEAMS.forEach(function (t) { fl[t.id] = teamDayPts(rec, t.id) / C.teamGoal(t.id) * 100; });
    s.flights[e.date] = fl;
    C.save();
  }

  function onSeasonStart(e) {
    // Новий сезон: кораблі знову на Орбіті
    S().shown = { season: e.season || C.state.season, date: latestDate(), pct: zeroMap() };
    anim.disp = zeroMap();
    view.dirty = true;
  }

  /* ==========================================================
     Темп і прогнози
     ========================================================== */
  // Середній денний приріст команди за останні (до 5) внесених днів сезону, у % мети
  function recentGain(teamId) {
    const sk = C.state.season;
    const goal = C.teamGoal(teamId);
    const tasks = S().tasks;
    const days = C.lastDays(8).filter(function (r) { return r && C.monthKey(r.date) === sk; }).slice(0, 5);
    if (!days.length) return 0;
    let sum = 0;
    days.forEach(function (r) {
      sum += teamDayPts(r, teamId) / goal * 100;
      const t = tasks[r.date];
      if (isObj(t) && isObj(t.teams) && t.teams[teamId]) sum += taskPct();
    });
    return sum / days.length;
  }
  function daysLeft() { return C.diffDays(C.today(), seasonEnd()) + 1; }

  /* ==========================================================
     SVG-художник: планети (кольори — лише токени --ex-*)
     ========================================================== */
  function sp(off, tok, op) { return '<stop offset="' + off + '" style="stop-color:var(--ex-' + tok + ')' + (op != null ? ';stop-opacity:' + op : '') + '"/>'; }
  function rg(id, stops, cx, cy, r) { return '<radialGradient id="' + id + '" cx="' + (cx || '50%') + '" cy="' + (cy || '50%') + '" r="' + (r || '50%') + '">' + stops + '</radialGradient>'; }
  function lg(id, stops, x1, y1, x2, y2) { return '<linearGradient id="' + id + '" x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '">' + stops + '</linearGradient>'; }
  function F(tok, op) { return 'style="fill:var(--ex-' + tok + ')' + (op != null ? ';fill-opacity:' + op : '') + '"'; }
  function SK(tok, w, op) { return 'style="fill:none;stroke:var(--ex-' + tok + ');stroke-width:' + w + (op != null ? ';stroke-opacity:' + op : '') + '"'; }
  function shadeDef(p) { return rg(p + 'sh', sp(0.48, 'shade', 0) + sp(0.8, 'shade', 0.32) + sp(1, 'shade', 0.7), '30%', '26%', '82%'); }
  function hl(r) {
    const x = (-r * 0.34).toFixed(1), y = (-r * 0.42).toFixed(1);
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + (r * 0.3).toFixed(1) + '" ry="' + (r * 0.15).toFixed(1) + '" transform="rotate(-32 ' + x + ' ' + y + ')" ' + F('shine', 0.2) + '/>';
  }
  function crater(x, y, r, tok) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" ' + F(tok || 'crater', 0.55) + '/>' +
      '<circle cx="' + (x + r * 0.28).toFixed(1) + '" cy="' + (y + r * 0.28).toFixed(1) + '" r="' + (r * 0.62).toFixed(1) + '" ' + F('shine', 0.1) + '/>';
  }
  function rockPts(cx, cy, s, rr, n) {
    const pts = [];
    const k = n || 6;
    for (let i = 0; i < k; i++) {
      const a = (i / k) * Math.PI * 2 + rr() * 0.4;
      const d = s * (0.7 + rr() * 0.5);
      pts.push((cx + Math.cos(a) * d).toFixed(1) + ',' + (cy + Math.sin(a) * d * 0.85).toFixed(1));
    }
    return pts.join(' ');
  }
  const BASE_R = { earth: 44, moon: 31, station: 36, mars: 39, belt: 44, jupiter: 54, saturn: 40 };
  const PAINT = {
    earth: function (p) {
      return '<defs>' +
          rg(p + 'a', sp(0, 'atmo', 0.55) + sp(0.74, 'atmo', 0.42) + sp(1, 'atmo', 0)) +
          rg(p + 'b', sp(0, 'earth-1') + sp(0.5, 'earth-2') + sp(1, 'earth-3'), '34%', '28%', '78%') +
          shadeDef(p) + '<clipPath id="' + p + 'c"><circle r="44"/></clipPath>' +
        '</defs>' +
        '<circle r="60" fill="url(#' + p + 'a)"/>' +
        '<circle r="44" fill="url(#' + p + 'b)"/>' +
        '<g clip-path="url(#' + p + 'c)">' +
          '<g ' + F('land') + '>' +
            '<path d="M-34 -10 C-30 -22 -16 -30 -6 -26 C2 -22 -2 -14 -10 -10 C-16 -6 -12 2 -20 8 C-26 12 -30 4 -34 -2 Z"/>' +
            '<path d="M-18 12 C-12 10 -6 16 -8 24 C-10 32 -18 36 -20 28 C-22 22 -24 14 -18 12 Z"/>' +
            '<path d="M8 -32 C18 -34 30 -26 30 -16 C30 -8 20 -10 16 -2 C12 6 18 16 12 24 C8 30 2 26 2 18 C2 10 -4 2 0 -8 C2 -16 0 -26 8 -32 Z"/>' +
            '<path d="M24 14 C30 12 38 16 36 24 C34 30 26 30 22 24 C20 20 20 16 24 14 Z"/>' +
          '</g>' +
          '<ellipse cx="0" cy="-43" rx="24" ry="7" ' + F('shine', 0.9) + '/><ellipse cx="0" cy="44" rx="20" ry="6" ' + F('shine', 0.85) + '/>' +
          '<g class="ex-anim ex-clouds" ' + F('shine', 0.55) + '>' +
            '<ellipse cx="-16" cy="-22" rx="16" ry="3.2"/><ellipse cx="10" cy="-6" rx="20" ry="3.6"/><ellipse cx="-8" cy="14" rx="18" ry="3"/><ellipse cx="22" cy="28" rx="12" ry="2.6"/>' +
          '</g>' +
        '</g>' +
        '<circle r="44" fill="url(#' + p + 'sh)"/>' + hl(44);
    },
    moon: function (p) {
      return '<defs>' +
          rg(p + 'g', sp(0, 'moon-1', 0.32) + sp(0.72, 'moon-1', 0.1) + sp(1, 'moon-1', 0)) +
          rg(p + 'b', sp(0, 'moon-1') + sp(0.6, 'moon-2') + sp(1, 'moon-3'), '36%', '30%', '76%') +
          shadeDef(p) + '<clipPath id="' + p + 'c"><circle r="31"/></clipPath>' +
        '</defs>' +
        '<circle r="42" fill="url(#' + p + 'g)"/>' +
        '<circle r="31" fill="url(#' + p + 'b)"/>' +
        '<g clip-path="url(#' + p + 'c)">' +
          '<g ' + F('moon-3', 0.38) + '><ellipse cx="-8" cy="-6" rx="11" ry="8" transform="rotate(20 -8 -6)"/><ellipse cx="9" cy="8" rx="8" ry="6"/><ellipse cx="5" cy="-16" rx="6" ry="4"/></g>' +
          crater(-12, 10, 4.5) + crater(12, -6, 3.6) + crater(-2, -19, 2.8) + crater(17, 13, 2.6) + crater(-19, -8, 2.2) +
        '</g>' +
        '<circle r="31" fill="url(#' + p + 'sh)"/>' + hl(31);
    },
    station: function (p) {
      function panel(x) {
        let s = '<rect x="' + x + '" y="-11" width="26" height="22" rx="2" fill="url(#' + p + 'pn)" style="stroke:var(--ex-st-line);stroke-width:.7;stroke-opacity:.8"/>';
        for (let i = 1; i < 4; i++) s += '<line x1="' + (x + i * 6.5) + '" y1="-11" x2="' + (x + i * 6.5) + '" y2="11" ' + SK('st-line', 0.5, 0.55) + '/>';
        return s;
      }
      let spokes = '';
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + i * Math.PI / 2;
        spokes += '<line x1="' + (Math.cos(a) * 9).toFixed(1) + '" y1="' + (Math.sin(a) * 9).toFixed(1) + '" x2="' + (Math.cos(a) * 19).toFixed(1) + '" y2="' + (Math.sin(a) * 19).toFixed(1) + '" ' + SK('hub-2', 2) + '/>';
      }
      return '<defs>' +
          lg(p + 'pn', sp(0, 'panel-1') + sp(1, 'panel-2'), 0, 0, 0, 1) +
          rg(p + 'h', sp(0, 'hub-1') + sp(1, 'hub-2'), '35%', '30%', '70%') +
          rg(p + 'g', sp(0, 'st-glow', 0.38) + sp(1, 'st-glow', 0)) +
        '</defs>' +
        '<circle r="54" fill="url(#' + p + 'g)"/>' +
        '<line x1="-58" y1="0" x2="58" y2="0" ' + SK('st-line', 2.2, 0.9) + '/>' +
        panel(-58) + panel(32) +
        '<circle r="22" ' + SK('hub-2', 6) + '/>' +
        spokes +
        '<circle r="10" fill="url(#' + p + 'h)"/><circle r="4" ' + F('panel-1') + '/>' +
        '<line x1="0" y1="-10" x2="0" y2="-34" ' + SK('st-line', 1.4) + '/>' +
        '<circle class="ex-anim ex-blink" cy="-35" r="2.8" ' + F('next') + '/>';
    },
    mars: function (p) {
      return '<defs>' +
          rg(p + 'hz', sp(0, 'mars-haze', 0.5) + sp(0.76, 'mars-haze', 0.26) + sp(1, 'mars-haze', 0)) +
          rg(p + 'b', sp(0, 'mars-1') + sp(0.55, 'mars-2') + sp(1, 'mars-3'), '35%', '30%', '78%') +
          shadeDef(p) + '<clipPath id="' + p + 'c"><circle r="39"/></clipPath>' +
        '</defs>' +
        '<circle r="52" fill="url(#' + p + 'hz)"/>' +
        '<circle r="39" fill="url(#' + p + 'b)"/>' +
        '<g clip-path="url(#' + p + 'c)">' +
          '<path ' + F('mars-3', 0.5) + ' d="M-42 8 C-30 0 -18 12 -6 6 C6 0 14 12 26 9 C34 7 40 12 44 16 L44 44 L-44 44 Z"/>' +
          '<ellipse cx="12" cy="-12" rx="11" ry="6" ' + F('mars-3', 0.35) + '/>' +
          '<path d="M-26 -2 C-14 -7 0 -4 14 -9 C20 -11 26 -10 30 -12" ' + SK('mars-3', 2.4, 0.7) + ' stroke-linecap="round"/>' +
          '<ellipse cx="0" cy="-38" rx="17" ry="6" ' + F('shine', 0.92) + '/>' +
          crater(14, 18, 3.4, 'mars-3') + crater(-17, 20, 2.4, 'mars-3') + crater(22, -2, 2, 'mars-3') +
        '</g>' +
        '<circle r="39" fill="url(#' + p + 'sh)"/>' + hl(39);
    },
    belt: function (p) {
      const rr = V.rng('ex-belt-rocks');
      const cos = Math.cos(-0.21), sin = Math.sin(-0.21);
      let back = '', front = '';
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + rr() * 0.25;
        const x = Math.cos(a) * (50 + rr() * 8), y = Math.sin(a) * (13 + rr() * 5);
        const X = x * cos - y * sin, Y = x * sin + y * cos;
        const size = 2 + rr() * 3.6;
        const s = '<polygon points="' + rockPts(X, Y, size, rr) + '" ' + F(i % 3 ? 'rock-1' : 'rock-2') + '/>';
        if (Y < 0) back += s; else front += s;
      }
      let big = '<polygon points="' + rockPts(0, 0, 22, rr, 10) + '" fill="url(#' + p + 'r)"/>';
      big += crater(-6, -4, 3.6, 'rock-3') + crater(7, 5, 2.6, 'rock-3') + crater(2, -11, 1.8, 'rock-3');
      return '<defs>' +
          rg(p + 'r', sp(0, 'rock-1') + sp(0.6, 'rock-2') + sp(1, 'rock-3'), '34%', '30%', '78%') +
          rg(p + 'g', sp(0, 'rock-dust', 0.25) + sp(1, 'rock-dust', 0)) +
        '</defs>' +
        '<ellipse rx="64" ry="26" fill="url(#' + p + 'g)" transform="rotate(-12)"/>' +
        '<ellipse rx="54" ry="15" transform="rotate(-12)" ' + SK('rock-dust', 10, 0.2) + '/>' +
        back + big + front;
    },
    jupiter: function (p) {
      const bands = [[-48, 8, 'jup-band', 0.5], [-36, 5, 'jup-light', 0.55], [-26, 9, 'jup-band', 0.55], [-12, 5, 'jup-light', 0.5], [-4, 11, 'jup-band', 0.45],
        [12, 5, 'jup-light', 0.5], [20, 9, 'jup-band', 0.5], [34, 6, 'jup-light', 0.45], [43, 7, 'jup-band', 0.4]];
      const bh = bands.map(function (b) { return '<rect x="-80" y="' + b[0] + '" width="160" height="' + b[1] + '" rx="' + (b[1] / 2) + '" ' + F(b[2], b[3]) + '/>'; }).join('');
      return '<defs>' +
          rg(p + 'g', sp(0, 'jup-glow', 0.3) + sp(0.8, 'jup-glow', 0.1) + sp(1, 'jup-glow', 0)) +
          rg(p + 'b', sp(0, 'jup-1') + sp(0.55, 'jup-2') + sp(1, 'jup-3'), '36%', '30%', '78%') +
          shadeDef(p) + '<clipPath id="' + p + 'c"><circle r="54"/></clipPath>' +
        '</defs>' +
        '<circle r="68" fill="url(#' + p + 'g)"/>' +
        '<circle r="54" fill="url(#' + p + 'b)"/>' +
        '<g clip-path="url(#' + p + 'c)"><g class="ex-anim ex-bands">' + bh +
          '<ellipse cx="18" cy="16" rx="11" ry="6.5" ' + F('jup-spot') + '/><ellipse cx="18" cy="16" rx="6" ry="3.4" ' + F('jup-spot-2', 0.85) + '/>' +
        '</g></g>' +
        '<circle r="54" fill="url(#' + p + 'sh)"/>' + hl(54);
    },
    saturn: function (p) {
      function half(sweep) {
        function arc(rx, ry, tok, w, op) { return '<path d="M' + (-rx) + ' 0 A' + rx + ' ' + ry + ' 0 0 ' + sweep + ' ' + rx + ' 0" ' + SK(tok, w, op) + '/>'; }
        return '<g transform="rotate(-14)">' + arc(90, 20, 'sat-ring', 9, 0.85) + arc(72, 16, 'sat-ring-2', 7, 0.92) + arc(62, 13.6, 'sat-ring', 3, 0.55) + '</g>';
      }
      const bands = [[-30, 6, 0.35], [-17, 4, 0.3], [-5, 7, 0.25], [11, 5, 0.3], [23, 6, 0.35]];
      return '<defs>' +
          rg(p + 'g', sp(0, 'sat-glow', 0.32) + sp(0.7, 'sat-glow', 0.1) + sp(1, 'sat-glow', 0)) +
          rg(p + 'b', sp(0, 'sat-1') + sp(0.6, 'sat-2') + sp(1, 'sat-3'), '36%', '30%', '78%') +
          shadeDef(p) + '<clipPath id="' + p + 'c"><circle r="40"/></clipPath>' +
        '</defs>' +
        '<circle r="62" fill="url(#' + p + 'g)"/>' +
        half(1) +
        '<circle r="40" fill="url(#' + p + 'b)"/>' +
        '<g clip-path="url(#' + p + 'c)">' + bands.map(function (b) { return '<rect x="-50" y="' + b[0] + '" width="100" height="' + b[1] + '" ' + F('sat-band', b[2]) + '/>'; }).join('') + '</g>' +
        '<circle r="40" fill="url(#' + p + 'sh)"/>' + hl(40) +
        half(0);
    },
  };
  function paint(kind, r, p) {
    const k = r / (BASE_R[kind] || r);
    const fn = PAINT[kind] || PAINT.moon;
    return k === 1 ? fn(p) : '<g transform="scale(' + k.toFixed(3) + ')">' + fn(p) + '</g>';
  }
  // Розмір планет на маршруті (r) і «розмах» кілець Сатурна (span)
  const PLANET = {
    orbit: { kind: 'earth', r: 25 }, moon: { kind: 'moon', r: 18 }, alpha: { kind: 'station', r: 20 },
    mars: { kind: 'mars', r: 21 }, belt: { kind: 'belt', r: 23 }, jupiter: { kind: 'jupiter', r: 28 }, saturn: { kind: 'saturn', r: 21, span: 48 },
  };
  function pv(cp) { return PLANET[cp.id] || { kind: 'moon', r: 20 }; }
  function reachOf(v) { return Math.max(v.r + 7, v.span ? v.span + 2 : 0, 24); }
  // Піврозмір рамки планети (у базовому масштабі): з ореолом — для карти; «щільна» — для мініатюр і екрана нагороди
  const GLOW_R = { earth: 62, moon: 43, station: 60, mars: 53, belt: 66, jupiter: 70, saturn: 96 };
  const TIGHT_R = { earth: 50, moon: 36, station: 60, mars: 45, belt: 60, jupiter: 60, saturn: 74 };
  function planetSvg(cp, px, pfx, tight) {
    const kind = pv(cp).kind;
    const R = (tight ? TIGHT_R : GLOW_R)[kind] || 50;
    return '<svg class="ex-pl-svg" viewBox="' + (-R) + ' ' + (-R) + ' ' + (2 * R) + ' ' + (2 * R) + '" width="' + px + '" height="' + px + '" aria-hidden="true">' +
      (PAINT[kind] || PAINT.moon)(pfx) + '</svg>';
  }
  // Картинка планети з assets/planets/<id> або запасна SVG
  function planetArt(cp, px, pfx, tight) { return gimg('planets/' + cp.id, planetSvg(cp, px, pfx, tight), 'ex-pl-img'); }

  // Герб команди: щит кольору корабля з ракетою (у стилі емблем ліг)
  function crest(t, size) {
    return '<span class="ex-crest" style="--c:var(--ex-ship-' + t.id + ');width:' + size + 'px;height:' + size + 'px" aria-hidden="true">' +
      '<svg viewBox="0 0 120 120">' +
        '<circle cx="60" cy="60" r="56" style="fill:var(--c);fill-opacity:.16"/>' +
        '<path d="M60 6L100 20V58C100 86 81 104 60 114C39 104 20 86 20 58V20Z" style="fill:var(--c);stroke:#000;stroke-opacity:.55;stroke-width:3"/>' +
        '<path d="M60 6L100 20V40C86 31 34 31 20 40V20Z" style="fill:#fff;fill-opacity:.3"/>' +
        '<path d="M60 17L90 28V58C90 79 77 93 60 101C43 93 30 79 30 58V28Z" style="fill:#0d0b18;fill-opacity:.86;stroke:#fff;stroke-opacity:.35;stroke-width:1.5"/>' +
        '<g transform="rotate(32 60 60) translate(44 30) scale(.8)">' +
          '<path d="M13 44 Q20 64 27 44 Z" style="fill:var(--ex-gold)"/>' +
          '<path d="M10 30 L2 44 L11 42 Z M30 30 L38 44 L29 42 Z" style="fill:var(--c)"/>' +
          '<path d="M20 2 C30 11 32 26 29 44 L11 44 C8 26 10 11 20 2 Z" style="fill:var(--c)"/>' +
          '<path d="M20 2 C30 11 32 26 29 44 L24 44 C26 28 25 13 20 2 Z" style="fill:#000;fill-opacity:.2"/>' +
          '<circle cx="20" cy="20" r="5.4" style="fill:#0d0b18;stroke:#fff;stroke-width:1.6"/>' +
        '</g>' +
        '<path d="M60 1L67 9L60 17L53 9Z" style="fill:#fff6c8;stroke:#7a4f00;stroke-width:1.5"/>' +
      '</svg></span>';
  }
  // Номер місця в «самоцвіті»
  function posBadge(place) { return '<span class="ex-pos-b is-p' + place + '">' + place + '</span>'; }

  let artSeq = 0;
  // Ілюстрація для шторки планети
  function artSvg(cp) {
    const p = 'exa' + (++artSeq) + '-';
    const r = V.rng('ex-art-' + cp.id);
    let stars = '';
    for (let i = 0; i < 30; i++) stars += '<circle cx="' + (r() * 320 - 160).toFixed(1) + '" cy="' + (r() * 200 - 100).toFixed(1) + '" r="' + (0.4 + r() * 1.1).toFixed(2) + '" ' + F(i % 5 ? 'star' : 'star-2', (0.3 + r() * 0.6).toFixed(2)) + '/>';
    const v = pv(cp);
    const scale = v.kind === 'saturn' ? 1.3 : v.kind === 'jupiter' ? 1.2 : v.kind === 'station' || v.kind === 'belt' ? 1.4 : 1.6;
    return '<svg class="ex-art-svg" viewBox="-160 -100 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
      stars + '<g transform="scale(' + scale + ')">' + paint(v.kind, BASE_R[v.kind], p) + '</g></svg>';
  }

  /* ==========================================================
     Маршрут: розкладка, шлях, кораблі
     ========================================================== */
  // Шлях — спокійна «змійка» в лівій частині, підписи планет — рівною колонкою праворуч
  const XS = [0.13, 0.25, 0.13, 0.25, 0.13, 0.25, 0.17];
  const SCN = { gap: 96, top: 58, bottom: 54 };
  const LANE_W = 14;
  const NEAR = 46;
  const LANE = {};
  (function () {
    const lanes = [-1, 1, -2];
    let n = 0;
    C.TEAMS.forEach(function (t) { LANE[t.id] = t.id === MY ? 0 : lanes[n++ % lanes.length]; });
  })();

  const scene = {
    el: null, svgHost: null, nodesHost: null, shipsHost: null, starsHost: null, floats: null,
    built: false, W: 0, H: 0, pts: [], X: [], Y: [], Lc: [], cpLen: [0], total: 1,
    ships: {}, shipPos: {}, nodes: [], labels: [], labelKey: [], done: null, doneGlow: null,
  };
  const anim = { disp: {}, running: false, pending: false, raf: 0, crossed: {}, target: null, done: null, guard: 0 };

  function layout(W) {
    const n = CPS.length;
    const H = SCN.top + (n - 1) * SCN.gap + SCN.bottom;
    const pts = CPS.map(function (c, i) { return [Math.round(W * XS[i % XS.length]), Math.round(H - SCN.bottom - i * SCN.gap)]; });
    let col = 0;
    CPS.forEach(function (c, i) { col = Math.max(col, pts[i][0] + reachOf(pv(c))); });
    return { W: W, H: H, pts: pts, col: Math.round(col + 10) };
  }
  function curveSegs(pts) {
    const r1 = function (v) { return Math.round(v * 10) / 10; };
    const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i], a = pts[i], b = pts[i + 1], p3 = pts[i + 2] || pts[i + 1];
      segs.push({
        from: a,
        c1: [r1(a[0] + (b[0] - p0[0]) / 5), r1(a[1] + (b[1] - p0[1]) / 5)],
        c2: [r1(b[0] - (p3[0] - a[0]) / 5), r1(b[1] - (p3[1] - a[1]) / 5)],
        to: b,
      });
    }
    return segs;
  }
  function bez(sg, t) {
    const u = 1 - t;
    const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * sg.from[0] + b * sg.c1[0] + c * sg.c2[0] + d * sg.to[0], a * sg.from[1] + b * sg.c1[1] + c * sg.c2[1] + d * sg.to[1]];
  }
  function buildLut(segs) {
    const X = [], Y = [], Lc = [], cpLen = [0];
    let acc = 0;
    segs.forEach(function (sg, si) {
      const N = 40;
      for (let k = si === 0 ? 0 : 1; k <= N; k++) {
        const p = bez(sg, k / N);
        if (X.length) acc += Math.hypot(p[0] - X[X.length - 1], p[1] - Y[Y.length - 1]);
        X.push(p[0]); Y.push(p[1]); Lc.push(acc);
      }
      cpLen.push(acc);
    });
    scene.X = X; scene.Y = Y; scene.Lc = Lc; scene.cpLen = cpLen; scene.total = Math.max(1, acc);
  }
  function pointAt(len) {
    const Lc = scene.Lc, X = scene.X, Y = scene.Y;
    if (!Lc.length) return { x: 0, y: 0, a: -Math.PI / 2 };
    len = clamp(len, 0, scene.total);
    let lo = 0, hi = Lc.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (Lc[mid] <= len) lo = mid; else hi = mid; }
    const seg = Lc[hi] - Lc[lo] || 1;
    const k = clamp((len - Lc[lo]) / seg, 0, 1);
    return { x: X[lo] + (X[hi] - X[lo]) * k, y: Y[lo] + (Y[hi] - Y[lo]) * k, a: Math.atan2(Y[hi] - Y[lo], X[hi] - X[lo]) };
  }
  function pctToLen(p) {
    p = clamp(p, 0, 100);
    for (let i = 0; i < CPS.length - 1; i++) {
      const a = CPS[i].pct, b = CPS[i + 1].pct;
      if (p <= b) return scene.cpLen[i] + (b > a ? (p - a) / (b - a) : 0) * (scene.cpLen[i + 1] - scene.cpLen[i]);
    }
    return scene.total;
  }

  function rocketSvg(t) {
    const id = 'exr-' + t.id;
    return '<svg class="ex-rocket" viewBox="0 0 40 64" aria-hidden="true">' +
      '<defs>' + lg(id + 'b', '<stop offset="0" style="stop-color:var(--ex-shine)"/><stop offset=".35" style="stop-color:var(--c)"/><stop offset="1" style="stop-color:var(--c);stop-opacity:.75"/>', 0, 0, 1, 0) +
        lg(id + 'f', sp(0, 'gold') + sp(0.6, 'gold-2') + sp(1, 'gold-2', 0), 0, 0, 0, 1) + '</defs>' +
      '<g class="ex-flame"><path d="M13 44 Q20 66 27 44 Z" fill="url(#' + id + 'f)"/><path d="M16 44 Q20 56 24 44 Z" ' + F('shine', 0.85) + '/></g>' +
      '<path d="M10 30 L2 44 L11 42 Z" style="fill:var(--c)"/><path d="M30 30 L38 44 L29 42 Z" style="fill:var(--c)"/>' +
      '<path d="M20 2 C30 11 32 26 29 44 L11 44 C8 26 10 11 20 2 Z" fill="url(#' + id + 'b)"/>' +
      '<path d="M20 2 C30 11 32 26 29 44 L24 44 C26 28 25 13 20 2 Z" ' + F('shade', 0.18) + '/>' +
      '<circle cx="20" cy="20" r="5.4" ' + F('earth-3') + ' style="stroke:var(--ex-shine);stroke-width:1.6"/>' +
      '<rect x="12" y="42" width="16" height="4" rx="2" ' + F('hub-2') + '/>' +
    '</svg>';
  }
  // Наш корабель — картинка assets/ui/ship (носом праворуч) або ракета; суперники — ракети кольору команди
  function shipHtml(t) {
    const me = t.id === MY;
    const isImg = me && hasImg('ui/ship');
    return '<div class="ex-ship' + (me ? ' is-me' : '') + (isImg ? ' is-img' : '') + '" data-team="' + t.id + '" style="--c:var(--ex-ship-' + t.id + ')">' +
      (me ? '<span class="ex-ship-halo" aria-hidden="true"></span>' : '') +
      '<div class="ex-ship-rot">' + (isImg ? '<span class="ex-ship-trail" aria-hidden="true"></span>' + gimg('ui/ship', rocketSvg(t), 'ex-ship-img') : rocketSvg(t)) + '</div>' +
      (me ? '<span class="ex-ship-tag"><b>Ми</b><span data-ex-shippct></span></span>' : '') +
    '</div>';
  }
  function sceneSvg(L, d) {
    const dash = 'stroke-dasharray:0 ' + Math.ceil(scene.total + 40);
    return '<svg class="ex-svg" width="' + L.W + '" height="' + L.H + '" viewBox="0 0 ' + L.W + ' ' + L.H + '" aria-hidden="true">' +
      '<defs><linearGradient id="exs-done" gradientUnits="userSpaceOnUse" x1="0" y1="' + L.H + '" x2="0" y2="0">' +
        '<stop offset="0" style="stop-color:var(--ex-ship-' + MY + ')"/>' + sp(1, 'gold') + '</linearGradient></defs>' +
      '<path class="ex-route-glow" d="' + d + '"/>' +
      '<path class="ex-route" d="' + d + '"/>' +
      '<path class="ex-route-done-glow" d="' + d + '" style="' + dash + '"/>' +
      '<path class="ex-route-done" d="' + d + '" style="stroke:url(#exs-done);' + dash + '"/>' +
    '</svg>';
  }
  function buildScene(force) {
    if (!scene.el || !HAS_DOM) return;
    const cw = Math.round(scene.el.clientWidth || 0);
    if (!cw && scene.built && !force) return;           // схована вкладка — нічого не перебудовуємо
    const W = clamp(cw || 328, 280, 600);
    if (scene.built && Math.abs(W - scene.W) < 2 && !force) return;
    const L = layout(W);
    scene.W = W; scene.H = L.H; scene.pts = L.pts;
    const segs = curveSegs(L.pts);
    buildLut(segs);
    const d = 'M' + L.pts[0] + segs.map(function (sg) { return ' C' + sg.c1 + ' ' + sg.c2 + ' ' + sg.to; }).join('');
    scene.el.style.height = L.H + 'px';
    scene.svgHost.innerHTML = sceneSvg(L, d);
    scene.done = scene.svgHost.querySelector('.ex-route-done');
    scene.doneGlow = scene.svgHost.querySelector('.ex-route-done-glow');

    // Кілька зірок, що повільно мерехтять
    const rr = V.rng('ex-tw-' + W);
    let tw = '';
    for (let i = 0; i < 14; i++) {
      tw += '<i style="left:' + (rr() * 100).toFixed(2) + '%;top:' + (rr() * 100).toFixed(2) + '%;animation-delay:-' + (rr() * 6).toFixed(2) + 's"></i>';
    }
    scene.starsHost.innerHTML = tw;

    // Планети (кнопки з картинкою) і картки нагород (рівною колонкою праворуч)
    let nodes = '';
    const lw = Math.max(110, Math.min(250, W - L.col - 10));
    CPS.forEach(function (c, i) {
      const v = pv(c), x = L.pts[i][0], y = L.pts[i][1], D = Math.max(48, (v.r + 7) * 2);
      // рамка: SVG — з ореолом; картинка з assets/ — щільніша (у ній немає ореолу)
      const A = Math.round(2 * ((hasImg('planets/' + c.id) ? TIGHT_R : GLOW_R)[v.kind] || 50) * v.r / (BASE_R[v.kind] || v.r));
      nodes += '<button type="button" class="ex-node" data-ex-act="cp" data-ex-arg="' + i + '" style="left:' + x + 'px;top:' + y + 'px;width:' + D + 'px;height:' + D + 'px;--r:' + v.r + 'px" aria-label="' + esc(c.name) + '">' +
        '<span class="ex-node-halo" aria-hidden="true"><i class="g-rays"></i></span>' +
        '<span class="ex-node-art" style="width:' + A + 'px;height:' + A + 'px" aria-hidden="true">' + planetArt(c, A, 'exm' + i + '-', false) + '</span>' +
        '<span class="ex-node-ring" aria-hidden="true"></span>' +
        '<span class="ex-node-check" aria-hidden="true">✓</span><span class="ex-node-lock" aria-hidden="true">' + ico('lock', 12) + '</span></button>';
      nodes += '<button type="button" class="ex-label g-card g-r-' + rarOf(c) + '" data-ex-act="cp" data-ex-arg="' + i + '" style="left:' + L.col + 'px;top:' + y + 'px;width:' + lw + 'px" tabindex="-1"></button>';
    });
    scene.nodesHost.innerHTML = nodes;
    scene.nodes = Array.prototype.slice.call(scene.nodesHost.querySelectorAll('.ex-node'));
    scene.labels = Array.prototype.slice.call(scene.nodesHost.querySelectorAll('.ex-label'));
    scene.labelKey = [];

    // Кораблі (наш — останнім, поверх інших)
    const order = C.TEAMS.filter(function (t) { return t.id !== MY; }).concat([C.myTeam()]);
    scene.shipsHost.innerHTML = order.map(shipHtml).join('');
    scene.ships = {};
    C.TEAMS.forEach(function (t) {
      const el = scene.shipsHost.querySelector('.ex-ship[data-team="' + t.id + '"]');
      if (el) scene.ships[t.id] = { el: el, rot: el.querySelector('.ex-ship-rot'), img: el.classList.contains('is-img'), tag: el.querySelector('[data-ex-shippct]'), tagTxt: '' };
    });
    scene.built = true;
    updateNodes();
    placeShips();
  }

  // Стан планет — за ПОКАЗАНОЮ позицією нашого корабля (під час перельоту оновлюється)
  function nodeStates() {
    const dp = anim.disp[MY] || 0;
    const ni = CPS.findIndex(function (c) { return c.pct > dp + 1e-9; });
    return CPS.map(function (c, i) { return i === 0 || c.pct <= dp + 1e-9 ? 'done' : i === ni ? 'next' : 'locked'; });
  }
  // Картка нагороди біля планети: назва, % і коротка нагорода (рамка — рідкість)
  function labelHtml(i, state) {
    const c = CPS[i];
    if (i === 0) return '<span class="ex-lbl-name">' + esc(c.name) + '</span><span class="ex-lbl-sub"><i class="is-ok">старт</i></span>';
    const r = rewardOf(c);
    let tag;
    if (state === 'done') tag = '<i class="is-ok">✓ ' + c.pct + '%</i>';
    else if (state === 'next') tag = '<i class="is-next">' + c.pct + '%</i>';
    else tag = '<i class="is-lock">' + ico('lock', 10) + c.pct + '%</i>';
    return (state === 'next' ? '<b class="ex-lbl-flag">Ціль</b>' : '') +
      '<span class="ex-lbl-name">' + esc(c.name) + '</span>' +
      '<span class="ex-lbl-sub">' + tag + '<span class="ex-lbl-rw"><span class="ex-lbl-ico" aria-hidden="true">' + rewardIcon(r) + '</span>' + esc(rewardShort(r)) + '</span></span>';
  }
  function updateNodes() {
    if (!scene.built) return;
    const states = nodeStates();
    CPS.forEach(function (c, i) {
      const st = states[i];
      const node = scene.nodes[i], lab = scene.labels[i];
      const html = labelHtml(i, st);
      const key = st + '|' + html;
      if (scene.labelKey[i] === key) return;
      scene.labelKey[i] = key;
      [node, lab].forEach(function (el) {
        if (!el) return;
        el.classList.toggle('is-done', st === 'done');
        el.classList.toggle('is-next', st === 'next');
        el.classList.toggle('is-locked', st === 'locked');
      });
      if (lab) {
        lab.classList.toggle('g-shine', st === 'next' && !reduceMotion);
        lab.innerHTML = html;
      }
      if (node) node.setAttribute('aria-label', c.name + (i ? ', ' + c.pct + '% мети' : '') + (st === 'done' && i ? ', пройдено' : st === 'next' ? ', наступна ціль' : ''));
    });
  }
  function placeShips() {
    if (!scene.built) return;
    const lens = {};
    C.TEAMS.forEach(function (t) { lens[t.id] = Math.min(scene.total, pctToLen(anim.disp[t.id] || 0)); });
    C.TEAMS.forEach(function (t) {
      const sh = scene.ships[t.id];
      if (!sh) return;
      const len = lens[t.id];
      const p = pointAt(len);
      let k = 0;
      C.TEAMS.forEach(function (o) { if (o.id !== t.id) k = Math.max(k, 1 - Math.abs(lens[o.id] - len) / NEAR); });
      const off = (LANE[t.id] || 0) * LANE_W * k;
      const x = p.x - Math.sin(p.a) * off, y = p.y + Math.cos(p.a) * off;
      sh.el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      // ракета намальована носом угору (+90°), картинка корабля — носом праворуч
      sh.rot.style.transform = 'rotate(' + (p.a * 180 / Math.PI + (sh.img ? 0 : 90)).toFixed(1) + 'deg)';
      scene.shipPos[t.id] = { x: x, y: y };
      if (sh.tag) {
        const txt = pc(anim.disp[t.id] || 0);
        if (sh.tagTxt !== txt) { sh.tagTxt = txt; sh.tag.textContent = txt; }
      }
    });
    const dash = lens[MY].toFixed(1) + ' ' + Math.ceil(scene.total + 40);
    if (scene.done) scene.done.style.strokeDasharray = dash;
    if (scene.doneGlow) scene.doneGlow.style.strokeDasharray = dash;
  }
  function sceneFloat(text, cls) {
    if (!scene.floats || !HAS_DOM) return;
    const p = scene.shipPos[MY];
    if (!p) return;
    const f = document.createElement('div');
    f.className = 'ex-float' + (cls ? ' ' + cls : '');
    f.textContent = text;
    f.style.left = clamp(p.x, 70, scene.W - 70).toFixed(0) + 'px';
    f.style.top = (p.y - 38).toFixed(0) + 'px';
    scene.floats.appendChild(f);
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 2200);
  }
  // Якщо нашого корабля не видно — плавно підвести екран до нього
  function revealShip(pct) {
    if (!scene.built || !HAS_DOM) return;
    const rect = scene.el.getBoundingClientRect();
    if (!rect.height) return;
    const pos = pointAt(pctToLen(pct));
    const y = rect.top + pos.y;
    const vh = window.innerHeight || 700;
    if (y > 130 && y < vh - 150) return;
    const top = rect.top + (window.scrollY || 0) + pos.y - vh * 0.45;
    try { window.scrollTo({ top: Math.max(0, Math.round(top)), behavior: reduceMotion ? 'auto' : 'smooth' }); }
    catch (e) { window.scrollTo(0, Math.max(0, Math.round(top))); }
  }

  /* ---------- «Нічний переліт» ---------- */
  function ease(k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function setThrust(on) {
    C.TEAMS.forEach(function (t) { const s = scene.ships[t.id]; if (s) s.el.classList.toggle('is-thrust', !!on); });
  }
  function animateTo(target, ms, done) {
    if (anim.raf && HAS_RAF && window.cancelAnimationFrame) window.cancelAnimationFrame(anim.raf);
    anim.pending = false;
    const from = cloneMap(anim.disp);
    if (reduceMotion || !HAS_RAF || !scene.built) {
      anim.disp = cloneMap(target); anim.running = false;
      placeShips(); updateNodes();
      if (done) done();
      return;
    }
    anim.running = true;
    anim.target = cloneMap(target);
    anim.done = done || null;
    clearTimeout(anim.guard);
    anim.guard = setTimeout(finishAnim, ms + 1500); // якщо кадри не надходять (фонова вкладка)
    setThrust(true);
    let t0 = null;
    function step(now) {
      if (!anim.running) return;
      if (t0 == null) t0 = now;
      const k = Math.min(1, (now - t0) / ms);
      const e = ease(k);
      C.TEAMS.forEach(function (t) { anim.disp[t.id] = from[t.id] + (target[t.id] - from[t.id]) * e; });
      CPS.forEach(function (c) {
        if (c.pct > 0 && from[MY] < c.pct && anim.disp[MY] >= c.pct && !anim.crossed[c.id]) {
          anim.crossed[c.id] = true;
          sceneFloat(c.icon + ' ' + c.name + '!', 'is-cp');
          haptic([16, 40, 16]);
          // конфеті — на екрані нагороди (Colony.game.reveal); без нього — тут
          if (HAS_DOM && !reduceMotion && !canRevealApi() && typeof V.confetti === 'function') V.confetti(60);
        }
      });
      placeShips();
      updateNodes();
      if (k < 1) anim.raf = window.requestAnimationFrame(step);
      else finishAnim();
    }
    anim.raf = window.requestAnimationFrame(step);
  }
  function finishAnim() {
    clearTimeout(anim.guard);
    if (!anim.running) return;
    if (anim.raf && window.cancelAnimationFrame) window.cancelAnimationFrame(anim.raf);
    anim.raf = 0; anim.running = false; anim.crossed = {};
    if (anim.target) anim.disp = cloneMap(anim.target);
    setThrust(false); placeShips(); updateNodes();
    const d = anim.done; anim.done = null;
    if (d) d();
  }
  function shownState() {
    const s = S();
    const sh = s.shown;
    if (!isObj(sh) || !isObj(sh.pct)) {
      s.shown = { season: C.state.season, date: latestDate(), pct: teamPctMap() };
    } else if (sh.season !== C.state.season) {
      // давно не відкривали — новий сезон починаємо з Орбіти
      s.shown = { season: C.state.season, date: C.addDays(seasonStart(), -1), pct: zeroMap() };
    }
    return s.shown;
  }
  function hasUnseenFlight() {
    const sh = S().shown;
    if (!isObj(sh) || !isObj(sh.pct) || sh.season !== C.state.season) return false;
    return C.TEAMS.some(function (t) { return Math.abs(C.teamPct(t.id) - (Number(sh.pct[t.id]) || 0)) > 0.0005; });
  }
  // «Режисер» сцени: якщо з останнього показу щось змінилося — летимо
  function maybeFly() {
    if (!view.visible || !scene.built || anim.running || anim.pending) return false;
    const sh = shownState();
    const cur = teamPctMap();
    const differs = C.TEAMS.some(function (t) { return Math.abs(cur[t.id] - (Number(sh.pct[t.id]) || 0)) > 0.0005; });
    if (!differs) {
      if (C.TEAMS.some(function (t) { return Math.abs((anim.disp[t.id] || 0) - cur[t.id]) > 0.0005; })) { anim.disp = cloneMap(cur); placeShips(); updateNodes(); }
      return false;
    }
    anim.disp = cloneMap(sh.pct); placeShips(); updateNodes();
    if (modalOpen()) return false; // зачекаємо, поки закриють «Підсумок дня»
    const ps = C.state.pendingSummary;
    if (ps && !ps.seen && isOperator()) return false;
    const latest = latestDate();
    const night = !!latest && latest !== sh.date;
    const from = cloneMap(sh.pct);
    S().shown = { season: C.state.season, date: latest, pct: cloneMap(cur) };
    C.save();
    C.emit('change'); // оновити бейдж вкладки
    fly(from, cur, night ? sh.date : null, night ? latest : null);
    return true;
  }
  function fly(from, to, prevDate, date) {
    anim.pending = true;
    anim.disp = cloneMap(from); placeShips(); updateNodes();
    revealShip((from[MY] + to[MY]) / 2);
    setTimeout(function () {
      if (!view.visible) { anim.pending = false; anim.disp = cloneMap(to); placeShips(); updateNodes(); return; }
      if (date) showFlightBanner(from, to, prevDate, date);
      animateTo(to, FLIGHT_MS, function () {
        const gain = to[MY] - from[MY];
        if (gain > 0.05) sceneFloat('+' + pc(gain));
        if (S().rvq.length) queueReveal(reduceMotion ? 200 : 700); // долетіли — екран нагороди
      });
    }, reduceMotion ? 0 : 480);
  }

  /* ---------- Екран нагороди: команда долетіла до планети ---------- */
  // Чергу наповнює подія ядра 'checkpoint'; показуємо на цій вкладці (після перельоту)
  // або одразу після «Підсумку дня». Кожну планету — один раз за сезон.
  let revealTimer = 0;
  function onCheckpoint(e) {
    if (!e || e.teamId !== MY || !e.cp || !(e.cp.pct > 0)) return;
    const s = S();
    const key = (e.season || C.state.season) + ':' + e.cp.id;
    if (s.rvDone.indexOf(key) >= 0 || s.rvq.some(function (x) { return x && x.key === key; })) return;
    s.rvq.push({ key: key, id: e.cp.id });
    C.save();
  }
  function queueReveal(ms) {
    clearTimeout(revealTimer);
    revealTimer = setTimeout(runReveals, ms == null ? 400 : ms);
  }
  function runReveals() {
    const s = S();
    if (!s.rvq.length || !HAS_DOM || !canRevealApi() || !isOperator()) return;
    if (anim.running || anim.pending) return;        // покажемо, коли корабель долетить
    if (modalOpen(true)) return;
    const ps = C.state.pendingSummary;
    if (ps && !ps.seen) return;                      // спершу «Підсумок дня»
    const items = s.rvq.splice(0, s.rvq.length);
    items.forEach(function (x) { if (x && s.rvDone.indexOf(x.key) < 0) s.rvDone.push(x.key); });
    if (s.rvDone.length > 40) s.rvDone.splice(0, s.rvDone.length - 40);
    C.save();
    items.forEach(function (x) {
      const cp = x && CPS.find(function (c) { return c.id === x.id; });
      if (cp) revealCp(cp);
    });
  }
  function revealCp(cp) {
    const r = rewardOf(cp);
    const rar = rarOf(cp);
    const fin = !CPS.some(function (c) { return c.pct > cp.pct; });
    try {
      C.game.reveal({
        eyebrow: 'Команда долетіла',
        art: '<div class="ex-rv-planet g-r-' + rar + '">' + planetArt(cp, 170, 'exrv-' + cp.id + '-', true) + '</div>',
        title: cp.name,
        sub: r ? rewardLine(r) : '',
        rarity: rar,
        gender: 'f',
        button: fin ? 'Ура!' : 'Летимо далі',
        sound: fin ? 'levelup' : 'unlock',
        confetti: rar === 'legendary' || rar === 'mythic',
      });
    } catch (err) { console.error(err); }
  }

  /* ---------- Короткий банер угорі ---------- */
  let bannerTimer = 0;
  function showFlightBanner(from, to, prevDate, date) {
    const gain = Math.max(0, to[MY] - from[MY]);
    const days = prevDate ? Math.max(1, C.diffDays(prevDate, date)) : 1;
    const when = days > 1 ? 'за ' + daysWord(days) : 'за ' + C.fmtDate(date, { weekday: false });
    const crossed = CPS.filter(function (c) { return c.pct > 0 && from[MY] < c.pct && to[MY] >= c.pct; });
    let sub;
    if (crossed.length) {
      const last = crossed[crossed.length - 1];
      const r = rewardOf(last);
      sub = '✓ ' + last.name + (r ? ' · ' + rewardLine(r) : '');
    } else {
      const n = nextCp();
      sub = n ? 'До ' + toName(n) + ' ще' + NBSP + pc(Math.max(0.1, n.pct - to[MY])) : 'Мету місяця виконано!';
    }
    showBanner(crossed.length ? crossed[crossed.length - 1].icon : '🚀', '+' + pc(gain), when, sub);
  }
  function showBanner(icon, big, when, sub) {
    const b = els.banner;
    if (!b) return;
    b.innerHTML = '<span class="ex-banner-ico">' + icon + '</span>' +
      '<span class="ex-banner-txt"><span class="ex-banner-eye">Нічний переліт</span>' +
        '<span class="ex-banner-big">' + esc(big) + ' <small>' + esc(when) + '</small></span>' +
        '<span class="ex-banner-sub">' + esc(sub) + '</span></span>' +
      '<button type="button" class="ex-banner-x" aria-label="Закрити">' + ico('x', 18) + '</button>';
    b.querySelector('.ex-banner-x').onclick = hideBanner;
    b.hidden = false;
    b.classList.remove('is-show');
    void b.offsetWidth;
    b.classList.add('is-show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(hideBanner, 6000);
  }
  function hideBanner() {
    const b = els.banner;
    if (!b || b.hidden) return;
    b.classList.remove('is-show');
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(function () { b.hidden = true; }, 300);
  }

  /* ==========================================================
     Рендер (частинами, з кешем HTML — «change» приходить часто)
     ========================================================== */
  const view = { el: null, visible: false, mounted: false, dirty: true, renderQueued: false, ticker: 0 };
  const els = { parts: {}, banner: null };

  function part(name, html) {
    const el = els.parts[name];
    if (!el || el._exHtml === html) return;
    el._exHtml = html;
    el.innerHTML = html;
  }
  function render() {
    view.renderQueued = false;
    if (!view.mounted) return;
    view.dirty = false;
    taskOf(C.yesterday(), true);
    taskOf(C.today(), true);
    part('head', headHtml());
    part('hero', heroHtml());
    part('maphead', mapHeadHtml());
    part('race', raceHtml());
    if (TASKS_ON) part('task', taskHtml());
    part('contrib', contribHtml());
    if (scene.built && !anim.running && !anim.pending) { updateNodes(); if (!hasUnseenFlight()) { anim.disp = teamPctMap(); placeShips(); updateNodes(); } }
  }
  function queueRender() {
    if (!view.mounted) return;
    if (!view.visible) { view.dirty = true; return; }
    if (view.renderQueued) return;
    view.renderQueued = true;
    setTimeout(render, 0);
  }

  /* ---------- 1. Заголовок ---------- */
  function headHtml() {
    const sl = seasonLeftText();
    return '<div class="ex-head-txt">' +
        '<div class="ex-head-eye"><span class="k-eyebrow">Сезон · ' + esc(C.seasonName(seasonStart()).split(' ')[0]) + '</span>' +
          (sl ? '<span class="g-timer ex-timer" role="timer" aria-label="До кінця сезону ' + esc(sl) + '">' + ico('clock', 13) + ' ' + esc(sl) + '</span>' : '') + '</div>' +
        '<div class="g-title ex-title">Експедиція</div></div>' +
      '<button class="ex-help-btn" type="button" data-ex-act="help" aria-label="Як це працює">?</button>';
  }

  /* ---------- 2. Банер команди ---------- */
  // Картка нагороди з рамкою рідкості
  function rewardCard(rar, icon, label, text) {
    return '<div class="g-card g-r-' + rar + (reduceMotion ? '' : ' g-shine') + ' ex-rw">' +
      '<span class="ex-rw-ico" aria-hidden="true">' + icon + '</span>' +
      '<span class="ex-rw-txt"><span class="ex-rw-top"><span class="g-rarity g-r-' + rar + '">' + esc(rarName(rar)) + '</span><small>' + esc(label) + '</small></span>' +
        '<b>' + esc(text) + '</b></span></div>';
  }
  function heroHtml() {
    const t = C.myTeam();
    const tp = C.teamPct(MY);
    const next = nextCp();
    const prev = prevCp(tp);
    const place = myPlace();
    let body;
    if (next) {
      const seg = clamp((tp - prev.pct) / Math.max(0.1, next.pct - prev.pct) * 100, 0, 100);
      const remain = Math.max(0.1, next.pct - tp);
      const left = daysLeft();
      const g = recentGain(MY);
      let pace = '';
      if (g > 0.05) {
        const n = Math.max(1, Math.ceil(remain / g));
        pace = ' · <span class="ex-nw' + (left > 0 && n > left ? ' ex-warn' : '') + '">~' + daysWord(n) + '</span>';
      }
      const r = rewardOf(next);
      body =
        '<div class="ex-tb-leg">' +
          '<span class="ex-tb-pl" aria-hidden="true">' + planetArt(prev, 34, 'exh-a-', true) + '</span>' +
          '<div class="ex-tb-track">' +
            '<div class="ex-tb-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(seg) + '" aria-label="Шлях до ' + esc(toName(next)) + '"><i style="width:' + seg.toFixed(1) + '%"></i></div>' +
            '<div class="ex-tb-ends"><span>' + prev.pct + '%</span><span class="is-to">' + esc(next.name) + ' · ' + next.pct + '%</span></div>' +
          '</div>' +
          '<span class="ex-tb-pl is-to" aria-hidden="true">' + planetArt(next, 40, 'exh-b-', true) + '</span>' +
        '</div>' +
        '<div class="ex-tb-need">До ' + esc(toName(next)) + ' ще <b class="ex-nw">' + fmtN(ptsTo(next)) + ' Point</b>' + pace + '</div>' +
        (r ? rewardCard(rarOf(next), rewardIcon(r), 'Нагорода · ' + next.name, rewardLine(r)) : '');
    } else {
      body =
        '<div class="ex-tb-leg"><div class="ex-tb-track"><div class="ex-tb-bar is-full"><i style="width:100%"></i></div></div></div>' +
        '<div class="ex-tb-need">Маршрут пройдено · <b class="ex-nw">' + fmtN(C.teamPoints(MY)) + ' Point</b></div>' +
        rewardCard('mythic', '🏆', 'Мету виконано', 'Ви — «Команда місяця»');
    }
    return '<div class="ex-tb' + (place === 1 ? ' is-lead' : '') + '" style="--c:var(--ex-ship-' + MY + ')">' +
      '<div class="ex-tb-rays" aria-hidden="true"><i class="g-rays"></i></div>' +
      '<div class="ex-tb-head">' + crest(t, 54) +
        '<div class="ex-tb-id"><div class="ex-tb-name"><span class="g-title">' + esc(t.name) + '</span><span class="ex-me-tag">Ми</span></div>' +
          '<div class="ex-tb-place">' + posBadge(place) + '<span>' + ordinal(place) + ' місце</span></div></div>' +
        '<div class="ex-tb-pct"><b class="g-title g-title-gold">' + pc(tp) + '</b><small>мети місяця</small></div>' +
      '</div>' +
      body +
    '</div>';
  }

  /* ---------- 3. Заголовок карти ---------- */
  function mapHeadHtml() {
    const n = C.passed(MY).filter(function (id) { return id !== 'orbit'; }).length;
    return '<h2 class="g-title">Карта сезону</h2><span class="ex-h-sub is-gold">' + n + ' / ' + (CPS.length - 1) + ' планет</span>';
  }

  /* ---------- 4. Перегони команд (табло) ---------- */
  function raceHtml() {
    const rk = C.teamRanking();
    const myRow = rk.find(function (r) { return r.team.id === MY; });
    // Зміна місць за останній внесений день
    const prev = prevPctMap();
    let prevPlace = null;
    if (prev) {
      prevPlace = {};
      C.TEAMS.slice().sort(function (a, b) { return prev[b.id] - prev[a.id]; }).forEach(function (t, i) { prevPlace[t.id] = i + 1; });
    }
    const rows = rk.map(function (r) {
      const me = r.team.id === MY;
      const d = prevPlace ? prevPlace[r.team.id] - r.place : 0;
      const mv = !prevPlace ? '' : d > 0 ? '<i class="ex-mv is-up" aria-label="вгору на ' + d + '">▲' + d + '</i>'
        : d < 0 ? '<i class="ex-mv is-down" aria-label="вниз на ' + (-d) + '">▼' + (-d) + '</i>' : '<i class="ex-mv" aria-hidden="true">–</i>';
      const gain = prev ? r.pct - prev[r.team.id] : 0;
      const sub = prev && gain > 0.05 ? '<span class="is-up">+' + pc(gain) + '</span> за день' : fmtN(r.pts) + ' Point';
      return '<div class="ex-sb-row' + (me ? ' is-me' : '') + (r.place === 1 ? ' is-lead' : '') + '" style="--c:var(--ex-ship-' + r.team.id + ')">' +
        '<span class="ex-sb-pos">' + r.place + '</span>' + crest(r.team, 38) +
        '<div class="ex-sb-main"><div class="ex-sb-name"><b>' + esc(r.team.name) + '</b>' + (me ? '<span class="ex-me-tag">Ми</span>' : '') + (r.place === 1 ? '<span class="ex-crown" aria-label="лідер">👑</span>' : '') + '</div>' +
          '<div class="ex-bar"><i style="width:' + Math.min(100, r.pct).toFixed(1) + '%"></i></div>' +
          '<div class="ex-sb-sub">' + sub + '</div></div>' +
        '<div class="ex-sb-val"><b>' + pc(r.pct) + '</b>' + mv + '</div></div>';
    }).join('');
    let note;
    if (rk[0].pct < 0.05) note = 'Новий місяць — усі на Орбіті';
    else if (myRow.place === 1) note = rk[1] && myRow.pct - rk[1].pct < 0.05 ? 'Ділимо лідерство з ' + esc(rk[1].team.name) : 'Відрив від ' + esc(rk[1].team.name) + ' — <b class="ex-nw">' + pc(myRow.pct - rk[1].pct) + '</b>';
    else {
      const gapPts = Math.max(1, Math.ceil((rk[0].pct - myRow.pct) / 100 * C.teamGoal(MY)));
      note = 'До лідера — <b class="ex-nw">' + pc(rk[0].pct - myRow.pct) + '</b> <span class="ex-nw">≈ ' + fmtN(gapPts) + ' Point</span>';
    }
    const past = (C.state.seasons || []).slice(-1)[0];
    const fresh = C.lastDays(3).filter(function (r) { return r && C.monthKey(r.date) === C.state.season; }).length < 3;
    if (past && fresh && Array.isArray(past.teams)) {
      const mine = past.teams.find(function (x) { return x.id === MY; });
      if (mine) note += ' · минулого місяця <span class="ex-nw">' + (mine.place === 1 ? '1-ше 🏆' : ordinal(mine.place)) + '</span>';
    }
    const ld = latestDate();
    return '<div class="ex-h"><h2 class="g-title">Перегони команд</h2>' + (ld ? '<span class="ex-h-sub">дані за ' + esc(C.fmtDate(ld, { weekday: false })) + '</span>' : '') + '</div>' +
      '<div class="ex-board">' + rows + '</div>' +
      '<p class="ex-note">' + note + '</p>';
  }

  /* ---------- 5. Завдання дня ---------- */
  function taskHtml() {
    const today = C.today();
    const t = taskOf(today, true);
    const T = TASKS[t.id];
    const y = C.yesterday();
    const ty = taskOf(y, false);
    let yline = '';
    if (ty) {
      if (ty.st === 'ok') yline = '<div class="ex-task-y is-ok">✅ Учора виконано · <b class="ex-nw">+' + taskPct() + '%</b>' + (ty.res ? '<span> · ' + esc(ty.res) + '</span>' : '') + '</div>';
      else if (ty.st === 'fail') yline = '<div class="ex-task-y">Учора не вийшло' + (ty.res ? '<span> · ' + esc(ty.res) + '</span>' : '') + '</div>';
      else if (ty.st === 'wait') yline = '<div class="ex-task-y is-wait">⏳ Учора — чекаємо дані</div>';
    }
    // Квести місяця: скільки виконано з тих, що вже оцінено
    const all = S().tasks;
    const done = Object.keys(all).filter(function (d) { return C.monthKey(d) === C.state.season && isObj(all[d]) && (all[d].st === 'ok' || all[d].st === 'fail'); });
    const okN = done.filter(function (d) { return all[d].st === 'ok'; }).length;
    const prog = done.length
      ? '<div class="ex-q-prog"><div class="ex-q-prog-top"><span>Квести місяця</span><b>' + okN + ' з ' + done.length + '</b></div>' +
        '<div class="ex-q-bar"><i style="width:' + (okN / done.length * 100).toFixed(1) + '%"></i></div></div>'
      : '';
    return '<div class="ex-h"><h2 class="g-title">Квест дня</h2><span class="g-timer ex-timer" aria-label="До кінця дня ' + esc(dayLeftText()) + '">' + ico('clock', 13) + ' ' + esc(dayLeftText()) + '</span></div>' +
      '<div class="g-card g-r-legendary ex-quest">' +
        '<div class="ex-q-top"><span class="ex-q-ico" aria-hidden="true"><span>' + T.icon + '</span></span>' +
          '<div class="ex-q-main"><div class="ex-q-eye">Командний квест</div><div class="ex-q-title">' + esc(T.text) + '</div>' +
          '<div class="ex-q-tip">Ви: <b>' + esc(T.tip) + '</b></div></div></div>' +
        '<div class="ex-q-rw"><span>Нагорода команді</span><b class="ex-nw">+' + taskPct() + '% мети · +' + fmtN(taskBonusPts(MY)) + ' Point</b></div>' +
        prog + yline +
      '</div>';
  }

  /* ---------- 6. Внесок команди ---------- */
  function contribRows() {
    const goal = C.teamGoal(MY);
    return C.teamRankingOps(MY).map(function (r) {
      const st = C.opState(r.op.id) || {};
      return { op: r.op, place: r.place, share: r.pts / goal * 100, avg: st.worked ? Math.round(r.pts / st.worked) : null };
    });
  }
  function memberRow(r) {
    const o = r.op;
    // «ВИ» — бейдж на портреті (як «МИ» на кораблі маршруту)
    const pic = o.isMe ? '<span class="ex-ava-me">' + ava(o, 44) + '<b class="ex-me-badge">Ви</b></span>' : ava(o, 44);
    return '<div class="ex-row ex-mrow' + (o.isMe ? ' is-me' : '') + '">' + medalHtml(r.place) + pic +
      '<div class="ex-row-main"><div class="ex-row-name"><b>' + esc(o.name) + '</b></div>' +
        '<div class="ex-row-sub">' + (r.avg != null ? 'результат <span class="ex-nw">' + r.avg + '%</span>' : 'ще без змін') + '</div></div>' +
      '<b class="ex-row-val">+' + pc(r.share) + '</b></div>';
  }
  // Пʼєдестал: 2 · 1 · 3
  function podiumHtml(top) {
    const order = [top[1], top[0], top[2]].filter(Boolean);
    return '<div class="ex-podium">' + order.map(function (r) {
      const o = r.op;
      const p = r.place;
      const size = p === 1 ? 64 : 52;
      return '<div class="ex-pod is-p' + Math.min(3, p) + (o.isMe ? ' is-me' : '') + '">' +
        '<span class="ex-pod-ava">' + (p === 1 ? '<span class="ex-pod-crown" aria-hidden="true">👑</span>' : '') + ava(o, size) +
          (o.isMe ? '<b class="ex-me-badge">Ви</b>' : '') + '</span>' +
        '<b class="ex-pod-name">' + esc(o.short || o.name) + '</b>' +
        '<span class="ex-pod-val">+' + pc(r.share) + '</span>' +
        '<span class="ex-pod-step" aria-label="' + p + ' місце"><b>' + p + '</b></span>' +
      '</div>';
    }).join('') + '</div>';
  }
  function contribHtml() {
    const rows = contribRows();
    if (!rows.length) return '';
    const top = rows.slice(0, 3);
    const rest = rows.slice(3, 5);
    const me = rows.find(function (r) { return r.op.isMe; });
    const extra = me && me.place > 5 ? '<div class="ex-gap" aria-hidden="true">⋯</div>' + memberRow(me) : '';
    return '<div class="ex-h"><h2 class="g-title">Внесок команди</h2><span class="ex-h-sub">% мети</span></div>' +
      (top.length >= 3 ? podiumHtml(top) : '<div class="ex-list">' + top.map(memberRow).join('') + '</div>') +
      (rest.length || extra ? '<div class="ex-list ex-list-rest">' + rest.map(memberRow).join('') + extra + '</div>' : '') +
      '<button class="k-btn k-btn-ghost k-btn-block ex-all" type="button" data-ex-act="all">Уся команда · ' + rows.length + '</button>';
  }
  function openAll() {
    if (!HAS_DOM) return;
    haptic(8);
    const rows = contribRows();
    V.modal({
      title: 'Внесок команди',
      body: '<div class="ex-sheet-sum"><span>' + esc(C.myTeam().name) + ' · % мети</span><b>' + pc(C.teamPct(MY)) + '</b></div>' +
        '<div class="ex-list ex-list-sheet">' + rows.map(memberRow).join('') + '</div>',
      actions: [{ label: 'Закрити', kind: 'primary' }],
    });
  }

  /* ---------- «?» — коротко, як це працює ---------- */
  function openHelp() {
    if (!HAS_DOM) return;
    haptic(8);
    const items = [
      ['🎯', 'Мета місяця', 'Кожна видача наближає команду до Сатурна (100%).'],
      ['🪐', 'Планети', 'Нагорода команді й нова будівля в місті.'],
      ['👥', 'Внесок', 'Скільки % мети приніс кожен.'],
    ];
    V.modal({
      title: 'Як це працює',
      body: '<div class="ex-help">' + items.map(function (x) {
        return '<div class="ex-help-row"><span class="ex-help-ico" aria-hidden="true">' + x[0] + '</span><div><b>' + esc(x[1]) + '</b><p>' + esc(x[2]) + '</p></div></div>';
      }).join('') + '</div>',
      actions: [{ label: 'Зрозуміло', kind: 'primary' }],
    });
  }

  /* ---------- Шторка планети ---------- */
  function openPlanet(i) {
    const c = CPS[i];
    if (!c || !HAS_DOM) return;
    haptic(8);
    const passed = i === 0 || C.passed(MY).indexOf(c.id) >= 0;
    const next = nextCp();
    const isNext = !!next && next.id === c.id;
    const reward = rewardOf(c);
    let chip;
    if (i === 0) chip = '<span class="k-chip k-chip-glass">🚀 старт сезону</span>';
    else if (passed) chip = '<span class="k-chip k-chip-success">✓ ми вже тут</span>';
    else if (isNext) chip = '<span class="k-chip k-chip-primary">ціль · ще ' + fmtN(ptsTo(c)) + ' Point</span>';
    else chip = '<span class="k-chip k-chip-glass">' + ico('lock', 13) + ' ' + c.pct + '% мети</span>';
    const blds = (c.unlocks || []).map(function (id) { const b = BUILDINGS[id] || ['🏗️', id]; return '<span class="ex-bld"><span>' + b[0] + '</span>' + esc(b[1]) + '</span>'; }).join('');
    const teams = C.teamRanking().map(function (r) {
      const t = r.team;
      const ok = C.passed(t.id).indexOf(c.id) >= 0;
      return '<div class="ex-tr' + (t.id === MY ? ' is-me' : '') + '"><span class="ex-tr-dot" style="background:' + t.color + '"></span><span class="ex-tr-name">' + esc(t.name) + (t.id === MY ? ' · ми' : '') + '</span>' +
        (ok ? '<b class="is-ok">✓ долетіли</b>' : '<b>ще ' + pc(Math.max(0.1, c.pct - r.pct)) + '</b>') + '</div>';
    }).join('');
    const rar = rarOf(c);
    const art = hasImg('planets/' + c.id)
      ? '<span class="ex-sheet-pl">' + planetArt(c, 128, 'exa-' + c.id + '-', true) + '</span>'
      : artSvg(c);
    const body = '<div class="ex-sheet">' +
      '<div class="ex-sheet-art g-r-' + rar + '">' + art + '<div class="ex-sheet-chip">' + chip + '</div></div>' +
      '<p class="ex-sheet-line">' + esc(PLANET_LINE[c.id] || '') + '</p>' +
      (reward ? '<div class="g-card g-r-' + rar + ' ex-sheet-box ex-sheet-rwbox"><div class="ex-sheet-rwtop"><span class="k-eyebrow">Нагорода команди</span><span class="g-rarity g-r-' + rar + '">' + esc(rarName(rar)) + '</span></div><div class="ex-sheet-rew"><span>' + rewardIcon(reward) + '</span><b>' + esc(rewardLine(reward)) + '</b></div></div>' : '') +
      (blds ? '<div class="ex-sheet-box"><div class="k-eyebrow">' + (i === 0 ? 'Є в місті' : passed ? 'Відкрито в місті' : 'Відкриє в місті') + '</div><div class="ex-blds">' + blds + '</div></div>' : '') +
      (i === 0 ? '' : '<div class="ex-sheet-box"><div class="k-eyebrow">Хто вже долетів</div><div class="ex-trs">' + teams + '</div></div>') +
    '</div>';
    const actions = [];
    if (isOperator() && typeof C.openTab === 'function') actions.push({ label: 'До міста', kind: 'ghost', onClick: function () { setTimeout(function () { C.openTab('city'); }, 240); } });
    actions.push({ label: 'Добре', kind: 'primary' });
    V.modal({ title: c.icon + ' ' + c.name + (i ? ' · ' + c.pct + '%' : ''), body: body, actions: actions });
  }

  /* ==========================================================
     Дії й монтування
     ========================================================== */
  function act(name, arg) {
    if (name === 'cp') openPlanet(Number(arg) || 0);
    else if (name === 'all') openAll();
    else if (name === 'help') openHelp();
  }
  function tick() {
    if (!view.visible) return;
    if (hasUnseenFlight()) maybeFly();
    else if (S().rvq.length) runReveals();
  }
  // Після «перельоту» (або якщо летіти нікуди) — екран нагороди, якщо він у черзі
  function flyThenReveal() {
    if (!view.visible) return;
    if (!maybeFly() && !anim.running && !anim.pending && S().rvq.length) queueReveal(350);
  }
  function startTicker() { if (!view.ticker) view.ticker = setInterval(tick, 1500); }
  function stopTicker() { if (view.ticker) { clearInterval(view.ticker); view.ticker = 0; } }

  const SKELETON =
    '<div class="ex-root">' +
      '<div class="ex-head" data-ex-part="head"></div>' +
      '<section data-ex-part="hero" aria-label="Наша команда"></section>' +
      '<section class="ex-sec">' +
        '<div class="ex-h" data-ex-part="maphead"></div>' +
        '<div class="ex-scene" role="group" aria-label="Маршрут від Орбіти до Сатурна: кораблі чотирьох команд">' +
          '<div class="ex-nebula" aria-hidden="true"></div>' +
          '<div class="ex-twinkle" aria-hidden="true"></div>' +
          '<div class="ex-svg-host"></div>' +
          '<div class="ex-nodes"></div>' +
          '<div class="ex-ships"></div>' +
          '<div class="ex-floats" aria-live="polite"></div>' +
        '</div>' +
        '<div class="ex-legend" aria-hidden="true">' + C.TEAMS.map(function (t) {
          return '<span class="ex-leg' + (t.id === MY ? ' is-me' : '') + '"><i style="background:var(--ex-ship-' + t.id + ')"></i>' + esc(t.name) + (t.id === MY ? ' · ми' : '') + '</span>';
        }).join('') + '</div>' +
      '</section>' +
      '<section class="ex-sec" data-ex-part="race" aria-label="Перегони команд"></section>' +
      '<section class="ex-sec" data-ex-part="task" aria-label="Квест дня"></section>' +
      '<section class="ex-sec" data-ex-part="contrib" aria-label="Внесок команди"></section>' +
    '</div>';

  function ensureBanner() {
    if (!HAS_DOM || els.banner) return;
    els.banner = document.getElementById('ex-banner') || document.createElement('div');
    els.banner.id = 'ex-banner';
    els.banner.className = 'ex-banner';
    els.banner.setAttribute('role', 'status');
    els.banner.setAttribute('aria-live', 'polite');
    els.banner.hidden = true;
    if (!els.banner.parentNode) document.body.appendChild(els.banner);
  }

  function mount(el) {
    view.el = el;
    el.innerHTML = SKELETON;
    els.parts = {};
    Array.prototype.forEach.call(el.querySelectorAll('[data-ex-part]'), function (p) { els.parts[p.getAttribute('data-ex-part')] = p; });
    scene.el = el.querySelector('.ex-scene');
    scene.svgHost = el.querySelector('.ex-svg-host');
    scene.nodesHost = el.querySelector('.ex-nodes');
    scene.shipsHost = el.querySelector('.ex-ships');
    scene.starsHost = el.querySelector('.ex-twinkle');
    scene.floats = el.querySelector('.ex-floats');
    ensureBanner();
    el.addEventListener('click', function (e) {
      const b = e.target && e.target.closest ? e.target.closest('[data-ex-act]') : null;
      if (!b || !el.contains(b) || b.disabled) return;
      act(b.getAttribute('data-ex-act'), b.getAttribute('data-ex-arg'));
    });
    window.addEventListener('resize', function () { if (view.visible) buildScene(); });
    if ('ResizeObserver' in window && scene.el) {
      let rt = 0;
      new window.ResizeObserver(function () {
        if (!view.visible) return;
        clearTimeout(rt);
        rt = setTimeout(function () { buildScene(); }, 80);
      }).observe(scene.el);
    }
    // Карта поза екраном — CSS-анімації всередині на паузі
    if ('IntersectionObserver' in window && scene.el) {
      new window.IntersectionObserver(function (list) {
        list.forEach(function (en) { scene.el.classList.toggle('is-off', !en.isIntersecting); });
      }).observe(scene.el);
    }
    view.mounted = true;
    view.visible = true;
    anim.disp = cloneMap(shownState().pct);
    render();
    buildScene(true);
    setTimeout(function () { if (view.visible) { buildScene(); flyThenReveal(); } }, 120);
    startTicker();
  }

  function init() {
    S();
    shownState();
    taskOf(C.yesterday(), true);
    taskOf(C.today(), true);
    C.save();
    C.on('day:entered', function (e) { try { onEntered(e); } finally { queueRender(); } });
    C.on('day:changed', function () { taskOf(C.today(), true); queueRender(); });
    C.on('day:amended', function (e) { onAmended(e); queueRender(); });
    C.on('season:start', onSeasonStart);
    C.on('checkpoint', onCheckpoint);
    // Підсумок дня закрито: на цій вкладці — переліт, потім нагорода; на інших — нагорода одразу
    C.on('summary:closed', function () {
      if (view.visible) setTimeout(flyThenReveal, 360);
      else queueReveal(700);
    });
    // Зʼявилися нові картинки в assets/ — перемалювати карту
    C.on('assets', function () {
      if (scene.built) { scene.built = false; scene.labelKey = []; if (view.visible) buildScene(true); }
      queueRender();
    });
    C.on('role', function () { queueRender(); });
    C.on('change', function () { queueRender(); });
  }

  C.registerView({
    id: 'expedition', title: 'Експедиція', tab: 'Експедиція', svg: 'rocket', icon: '🚀', order: 20,
    roles: ['operator', 'manager'], tabRoles: ['operator'],
    init: init,
    mount: mount,
    show: function () {
      view.visible = true;
      render();
      buildScene();
      setTimeout(flyThenReveal, 120);
      startTicker();
    },
    hide: function () {
      view.visible = false;
      clearTimeout(revealTimer);
      stopTicker();
      hideBanner();
      if (anim.running) { anim.done = null; finishAnim(); }
      anim.pending = false;
    },
    badge: function () {
      try { return C.role() === 'operator' && hasUnseenFlight() ? 1 : null; } catch (e) { return null; }
    },
  });
})();
