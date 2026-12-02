/* ==========================================================
   КОЛОНІЯ — ядро прототипу: дані, економіка, стан, події, реєстр розділів.
   Глобальний об'єкт: window.Colony  (UI-хелпери — у window.VPDK з ../shared/common.js)

   ЯК ПРАЦЮЄ ГРА
   • Керівник команди завантажує таблицю з Excel (ПІБ × дні) — у пн, ср, пт або будь-коли пізніше.
     Нараховуються лише дні, яких ще не було; бали × 10 (активаторам спершу × 0,65). Colony.importPoints.
     Норми, відсотків, проекції й серій немає.
   • Внесені бали = Point (1:1) + бали сезону (рейтинг) + досвід + паливо команди в експедиції.
   • Кожна команда вносить свої бали окремо — чекати інших не треба. Виправити — внести ще раз.
   • Point витрачаються в Місті та на Аукціоні (ставки — усім, елітні лоти — топ-10 сезону).
   • Реальних грошових призів немає: лише додаткова перерва 10–60 хв, обмін досвідом,
     місяць без змін вихідного дня, місяць без змін до 20:00. Усі призи погоджує керівник.

   СЕЗОН = КАЛЕНДАРНИЙ МІСЯЦЬ. Наприкінці ВСЕ починається з нуля: Point, бали сезону, серії,
     експедиція, міста, ставки аукціону. Лишаються: рівень і рамки, аватар, архів сезонів, трофеї,
     погоджені призи. Останній день місяця вноситься 1-го числа, тож скидання — 1-го о 18:30
     (Colony.seasonReset()), після закриття аукціону. До того оператори ще можуть витратити Point.

   КАБІНЕТ КЕРІВНИКА
   • Ролі: admin (адмін відділу) · manager (керівник команди) · deputy (заступник, можна «до дати»).
     Colony.can('enter' | 'requests' | 'team' | 'points' | 'roster' | 'progress' | 'settings' | 'roles' | 'season').
     У демо «Керівник» у демо-панелі = адмін; роль, видана «Олені Коваль», відкриває кабінет з її правами (щит у шапці).
   • Налаштування: модулі описують їх через Colony.defineSettings(...), значення — Colony.cfg(key).
   • Журнал усіх ручних змін (Colony.journal…) зі скасуванням. Склад команди (Colony.addOperator…).
   • Point ± оператору (ліміт для ТМ), прогрес ± команді (лише адмін), подарунки між операторами.

   ДЕМО-ЧАС
   • state.date — поточна демо-дата (YYYY-MM-DD). state.phase:
       'morning'  — дані за вчора ще не внесено;
       'entered'  — керівник уже вніс дані за вчора.
   • Colony.nextDay() — завершити день (о 18:30 закриваються лоти аукціону) і перейти на ранок наступного.
     nextDay({ skip: true }) — пропустити внесення (день можна внести пізніше); свята вносити не треба.

   ПОДІЇ (Colony.on(name, fn)):
     'day:entered'  {date, record, mine, summary}  — внесено дані за date. Слухачі можуть
                     синхронно викликати Colony.addSummaryLine(...) та Colony.addTeamPoints(...).
     'checkpoint'   {teamId, cp, reward}           — команда досягла чекпоінта.
     'day:end'      {date}                          — кінець демо-дня (18:30), перед переходом.
     'day:changed'  {date}                          — новий ранок.
     'season:end'   {season, results}               — сезон (місяць) завершено; слухачі можуть дописати поля в season
                     (напр. season.city). Одразу після — обнулення всього прогресу.
     'config'       {keys}                          — адмін змінив налаштування (значення вже застосовано).
     'roster'       {}                              — змінився склад команд (додали / звільнили / перевели / відпустка).
     'roles'        {}                              — видано або забрано роль.
     'gift'         {from, to, amount}              — оператор подарував Point.
     'day:late'     {date, record}                  — внесено пропущений день (без «Підсумку дня»).
     'coins'        {opId, delta, reason}           — змінився баланс оператора.
     'requests'     {}                              — змінився список запитів на призи.
     'day:amended'  {date, record, old}             — керівник виправив останній внесений день (Colony.amendDay).
     'season:start' {season}                        — почався новий сезон.
     'summary:closed' {date}                        — оператор закрив «Денний підсумок».
     'role'         {role}                          — переключено роль (operator | manager).
     'change'       {}                              — будь-яка зміна стану (для оновлення топбару/бейджів).
   ========================================================== */
(function () {
  'use strict';
  const V = window.VPDK;

  /* ---------- Дати (рядки YYYY-MM-DD, UTC) ---------- */
  function parseISO(s) { const p = s.split('-').map(Number); return new Date(Date.UTC(p[0], p[1] - 1, p[2])); }
  function toISO(d) { return d.toISOString().slice(0, 10); }
  function addDays(s, n) { const d = parseISO(s); d.setUTCDate(d.getUTCDate() + n); return toISO(d); }
  function diffDays(a, b) { return Math.round((parseISO(b) - parseISO(a)) / 86400000); }
  function monthKey(s) { return s.slice(0, 7); }
  function monthStart(s) { return s.slice(0, 8) + '01'; }
  function monthEnd(s) { const d = parseISO(monthStart(s)); d.setUTCMonth(d.getUTCMonth() + 1); d.setUTCDate(0); return toISO(d); }
  const WD = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  const WD_FULL = ['неділя', 'понеділок', 'вівторок', 'середа', 'четвер', 'пʼятниця', 'субота'];
  const M_GEN = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
  const M_NOM = ['Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень', 'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'];
  // fmtDate('2026-11-16') -> 'пн, 16 листопада'; {weekday:'full'} -> 'понеділок, 16 листопада'; {weekday:false} -> '16 листопада'
  function fmtDate(s, opts) {
    const d = parseISO(s);
    const base = d.getUTCDate() + ' ' + M_GEN[d.getUTCMonth()];
    const w = opts && opts.weekday;
    if (w === false) return base;
    return (w === 'full' ? WD_FULL : WD)[d.getUTCDay()] + ', ' + base;
  }
  function seasonName(s) { const d = parseISO(s); return M_NOM[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function weekday(s) { return parseISO(s).getUTCDay(); } // 0 = неділя

  /* ---------- Числа ---------- */
  const nf1 = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 1 });
  function fmt1(n) { return nf1.format(n || 0); }                // 3,4
  function pct(eff) { return Math.round((eff || 0) * 100) + '%'; } // 0.874 -> '87%'
  function round1(n) { return Math.round(n * 10) / 10; }
  function round3(n) { return Math.round(n * 1000) / 1000; }
  function sum(a) { return a.reduce(function (x, y) { return x + y; }, 0); }

  /* ---------- Константи економіки ---------- */
  const SLOT_WD = [1, 3, 5];   // дні нарахувань: понеділок, середа, пʼятниця
  const ECON = {
    ENTRY_MAX: 5000,         // найбільше балів за одне нарахування одній людині (захист від описки)
    POINTS_PER_100: 100,     // 100% ефективності = 100 поінтів
    POINTS_CAP: 250,         // максимум поінтів за день
    STREAK: [{ days: 5, mult: 1.2 }, { days: 3, mult: 1.1 }], // множник монет за серію
    ACCESS_EFF: 1.0,         // допуск до аукціону: середня ефективність за останні робочі дні ≥ 100%
    ACCESS_DAYS: 5,          // ...рахуємо за останні 5 робочих днів (мінімум 3)
    ELITE_TOP: 10,           // еліта = топ-10 сезону (доступ до елітних лотів)
    GOAL_PER_MEMBER: 1700,   // місячна мета команди = учасники × 1700 (Сатурн — коли вся команда на рівні топ-операторів)
    DEPT_GOAL_PER_MEMBER: 1300, // спільна мета відділу (космічна станція) — середній місяць оператора
    WORK_PROB: 0.72,         // демо: ймовірність, що оператор працює в конкретний день (графік змін)
  };

  /* ---------- Команди ---------- */
  // color — CSS-змінна (визначена в style.css для обох тем), hex — для SVG/canvas, якщо треба
  const TEAMS = [
    { id: 'sokoly',  name: 'ТМ6', icon: '🦅', color: 'var(--team-sokoly)',  hex: '#f59e0b', mod: 1.03 },
    { id: 'vovky',   name: 'ТМ1', icon: '🐺', color: 'var(--team-vovky)',   hex: '#38bdf8', mod: 1.07 },
    { id: 'vedmedi', name: 'ТМ3', icon: '🐻', color: 'var(--team-vedmedi)', hex: '#22c55e', mod: 0.94 },
    { id: 'tyhry',   name: 'ТМ7', icon: '🐯', color: 'var(--team-tyhry)',   hex: '#ec4899', mod: 0.98 },
  ];
  let MY_TEAM = 'sokoly';          // у спільному відділі — команда того, хто увійшов (Colony.useDept)
  const TEAM_SIZES = { sokoly: 14, vovky: 13, vedmedi: 15, tyhry: 12 };

  /* ---------- Оператори (54, генеруються детерміновано) ---------- */
  const FIRST = ['Ірина', 'Андрій', 'Наталія', 'Максим', 'Юлія', 'Дмитро', 'Марія', 'Сергій', 'Катерина', 'Олег', 'Оксана', 'Віталій',
    'Тетяна', 'Іван', 'Світлана', 'Богдан', 'Анна', 'Тарас', 'Вікторія', 'Роман', 'Дарина', 'Юрій', 'Софія', 'Артем', 'Христина',
    'Назар', 'Людмила', 'Олександр', 'Галина', 'Микола', 'Яна', 'Володимир', 'Аліна', 'Ігор', 'Вероніка', 'Павло', 'Ольга', 'Денис',
    'Інна', 'Євген', 'Леся', 'Василь', 'Мирослава', 'Остап', 'Соломія', 'Ярослав', 'Валентина', 'Степан', 'Алла', 'Лука', 'Зоряна', 'Марко', 'Ніна'];
  const LAST = ['Мельник', 'Шевчук', 'Бондар', 'Ткаченко', 'Кравець', 'Олійник', 'Поліщук', 'Лисенко', 'Мороз', 'Савчук', 'Гончар',
    'Коваленко', 'Бойко', 'Кравченко', 'Ковальчук', 'Шевченко', 'Руденко', 'Марченко', 'Петренко', 'Клименко', 'Павленко', 'Савченко',
    'Левченко', 'Карпенко', 'Захарченко', 'Гуменюк', 'Остапчук', 'Дячук', 'Романюк', 'Пономар', 'Козак', 'Яковенко', 'Литвин',
    'Сидоренко', 'Тимошенко', 'Гаврилюк', 'Білик', 'Демченко', 'Мартинюк', 'Федорук', 'Приходько', 'Онищенко', 'Зінченко', 'Куліш',
    'Вовк', 'Нестеренко', 'Ярема', 'Гайдай', 'Дорош', 'Стасюк', 'Хомич', 'Панченко', 'Лук’яненко'];
  const AVATARS = ['🐯', '🦉', '🐼', '🦄', '🐺', '🐰', '🦁', '🐨', '🐻', '🐱', '🐸', '🐧', '🐵', '🦋', '🐙', '🦔', '🐶', '🐹', '🐮',
    '🐷', '🐲', '🦒', '🦓', '🦩', '🐳', '🐬', '🦜', '🐞', '🐝', '🦕', '🦖', '🐢', '🦀', '🦦', '🦥', '🦘', '🐿️', '🦌', '🐴', '🦭'];

  const OPERATORS = (function () {
    const r = V.rng('koloniya-operators-v1');
    const list = [{ id: 'me', name: 'Олена Коваль', avatar: '🦊', team: MY_TEAM, skill: 1.38, isMe: true }];
    let fi = 0, li = 0, ai = 0, n = 2;
    TEAMS.forEach(function (t) {
      const size = TEAM_SIZES[t.id] - (t.id === MY_TEAM ? 1 : 0);
      for (let k = 0; k < size; k++) {
        const skill = Math.round((0.68 + r() * 0.66) * t.mod * 100) / 100;
        list.push({ id: 'o' + n++, name: FIRST[fi++ % FIRST.length] + ' ' + LAST[li++ % LAST.length], avatar: AVATARS[ai++ % AVATARS.length], team: t.id, skill: skill });
      }
    });
    return list.map(function (o) {
      const p = o.name.split(' ');
      return Object.assign(o, { first: p[0], short: p[0] + ' ' + p[1][0] + '.' });
    });
  })();
  const OP_BY_ID = {};
  OPERATORS.forEach(function (o) { OP_BY_ID[o.id] = o; });

  /* ---------- Спільний відділ (онлайн, див. cloud.js) ----------
     У демо оператори генеруються. У спільному відділі склад, команди і «я» приходять із сервера.
     Мій оператор завжди має id 'me' (cloud.js міняє справжній id ↔ 'me' на межі з сервером).
     Керівник/адмін без операторського запису — «фантом» 'me': є в OP_BY_ID і S.ops, але не в OPERATORS.
     Дії операторів, що змінюють спільні Point (покупки, подарунки, ставки, дохід міста), сервер перевіряє
     сам (Colony.setOpHook), а повний спільний стан записують лише керівники й адміни. */
  let DEPT = null;
  let opHook = null;
  function hashStr(x) { let h = 0; x = String(x); for (let i = 0; i < x.length; i++) h = (h * 31 + x.charCodeAt(i)) | 0; return Math.abs(h); }
  function setMyTeam(t) { if (t && TEAMS.some(function (x) { return x.id === t; })) MY_TEAM = t; }
  function shortOf(name) { const p = String(name || '').trim().split(/\s+/); return p[1] ? p[0] + ' ' + p[1][0] + '.' : p[0]; }
  function useDept(d) {
    DEPT = d;
    const keep = d.teams.map(function (t) { return t.slot; });
    for (let i = TEAMS.length - 1; i >= 0; i--) if (keep.indexOf(TEAMS[i].id) < 0) TEAMS.splice(i, 1);
    TEAMS.forEach(function (t) { const x = d.teams.find(function (y) { return y.slot === t.id; }); if (x && x.name) t.name = x.name; });
    if (d.me && d.me.team) setMyTeam(d.me.team);
    if (!TEAMS.some(function (t) { return t.id === MY_TEAM; }) && TEAMS[0]) MY_TEAM = TEAMS[0].id;
    OPERATORS.length = 0;
    Object.keys(OP_BY_ID).forEach(function (k) { delete OP_BY_ID[k]; });
    d.roster.forEach(function (r) {
      const name = String(r.name || '').trim() || 'Оператор';
      const o = { id: r.id, name: name, first: name.split(/\s+/)[0], short: shortOf(name), avatar: AVATARS[hashStr(r.uid || r.id) % AVATARS.length],
        team: r.team, baseTeam: r.team, skill: 1, isMe: r.id === 'me', staff: !!r.staff, activator: !!r.activator };
      OPERATORS.push(o);
      OP_BY_ID[o.id] = o;
    });
    if (!OP_BY_ID.me) {
      const nm = (d.me && d.me.name) || 'Керівник';
      OP_BY_ID.me = { id: 'me', name: nm, first: nm.split(/\s+/)[0], short: shortOf(nm), avatar: '🧑‍💼', team: MY_TEAM, skill: 1, isMe: true, phantom: true };
    }
  }
  function isDept() { return !!DEPT; }
  function isPhantom() { return !!(OP_BY_ID.me && OP_BY_ID.me.phantom); }
  // cloud.js: fn(type, args) — надіслати дію оператора на сервер (локально зміна вже застосована, сервер — головний)
  function setOpHook(fn) { opHook = fn; }

  /* ---------- Призи (лише нематеріальні, бюджету немає) ---------- */
  const PRIZES = {
    break10:      { id: 'break10', icon: '☕', title: '+10 хв до перерви', kind: 'break', minutes: 10 },
    break15:      { id: 'break15', icon: '🍵', title: '+15 хв до перерви', kind: 'break', minutes: 15 },
    break20:      { id: 'break20', icon: '🧃', title: '+20 хв до перерви', kind: 'break', minutes: 20 },
    break30:      { id: 'break30', icon: '🛋️', title: '+30 хв до перерви', kind: 'break', minutes: 30 },
    break45:      { id: 'break45', icon: '🌤️', title: '+45 хв до перерви', kind: 'break', minutes: 45 },
    break60:      { id: 'break60', icon: '🏝️', title: '+60 хв до перерви', kind: 'break', minutes: 60 },
    exchange:     { id: 'exchange', icon: '🤝', title: 'Обмін досвідом з іншим оператором', kind: 'exchange', desc: 'Пів зміни поруч з оператором, якого ви оберете (зокрема з іншої команди).' },
    fixed_dayoff: { id: 'fixed_dayoff', icon: '📅', title: 'Місяць без змін вихідного дня', kind: 'schedule', desc: 'Увесь наступний місяць ваш вихідний не переносять.' },
    no_late:      { id: 'no_late', icon: '🌙', title: 'Місяць без змін до 20:00', kind: 'schedule', desc: 'Увесь наступний місяць — без пізніх змін до 20:00.' },
    title:        { id: 'title', icon: '🏆', title: 'Звання «Команда місяця»', kind: 'status' },
    meeting:      { id: 'meeting', icon: '🎉', title: 'Зустріч групи', kind: 'team', desc: 'Зустріч усієї команди — час і формат погоджує керівник.' },
    points:       { id: 'points', icon: '💰', title: 'Бали (Point)', kind: 'points' },   // нагорода експедиції: Point одразу, без запиту
  };

  /* ---------- Маршрут експедиції (спільний для всіх команд) ----------
     pct — відсоток місячної мети команди.
     reward — нагорода команди (за замовчуванням; модуль експедиції може змінити через Colony.setCheckpointRewardResolver).
       scope: 'all' — кожному учаснику команди; 'top3' — трьом найкращим команди за сезон.
     unlocks — id будівель, які відкриваються в МІСТАХ усіх учасників команди, щойно вона досягне чекпоінта.
       (модуль міста зобов'язаний мати будівлі з цими id) */
  const CHECKPOINTS = [
    { id: 'orbit',   name: 'Орбіта',          icon: '🌍', pct: 0,   reward: null, unlocks: ['house', 'garden', 'cafe'] },
    { id: 'moon',    name: 'Місяць',          icon: '🌙', pct: 15,  reward: { prize: 'points', amount: 50, scope: 'all', text: '+50 Point кожному' }, unlocks: ['workshop', 'park'] },
    { id: 'alpha',   name: 'Станція Альфа',   icon: '🛰️', pct: 30,  reward: { prize: 'points', amount: 100, scope: 'all', text: '+100 Point кожному' }, unlocks: ['market', 'greenhouse'] },
    { id: 'mars',    name: 'Марс',            icon: '🔴', pct: 45,  reward: { prize: 'points', amount: 150, scope: 'all', text: '+150 Point кожному' }, unlocks: ['mine', 'observatory'] },
    { id: 'belt',    name: 'Пояс астероїдів', icon: '☄️', pct: 65,  reward: { prize: 'break15', scope: 'all', text: '+15 хв до перерви кожному' }, unlocks: [] },
    { id: 'jupiter', name: 'Юпітер',          icon: '🪐', pct: 85,  reward: { prize: 'points', amount: 300, scope: 'all', text: '+300 Point кожному' }, unlocks: [] },
    { id: 'saturn',  name: 'Сатурн',          icon: '💫', pct: 100, reward: { prize: 'meeting', scope: 'team', text: 'Зустріч групи' }, unlocks: ['monument'] },
  ];

  /* ---------- Події ---------- */
  const listeners = {};
  function on(name, fn) { (listeners[name] = listeners[name] || []).push(fn); }
  function emit(name, payload) {
    (listeners[name] || []).forEach(function (fn) {
      try { fn(payload || {}); } catch (e) { console.error('[Colony] listener error', name, e); }
    });
  }

  /* ---------- Стан ---------- */
  const START_DATE = '2026-11-17'; // вівторок; дані по 15.11 включно вже внесені, за 16.11 — чекають керівника
  const STORE = V.state('koloniya-v1', null);
  let S = null;

  function freshState() {
    return {
      v: 1,
      date: DEPT ? DEPT.today : START_DATE,
      phase: 'morning',
      role: DEPT && isPhantom() ? 'manager' : 'operator',
      season: monthKey(DEPT ? DEPT.today : START_DATE),
      days: {},        // date -> { date, norm, normAuto, by, at, entries: { opId: {i, eff, pts, coins, mult} | null } }
      ops: {},         // opId -> { coins, reserved, pts, allPts, issues, worked, streak, best, hist: [{d, eff, pts}] }
      teams: {},       // teamId -> { pts, bonus, passed: [cpId] }
      seasons: [],     // архів: { season, name, teams: [{id, pts, pct, place}], top: [opId] }
      requests: [],    // запити на призи
      feed: [],        // стрічка
      pendingSummary: null,
      modules: {},     // стан модулів: modules.city / auction / expedition / manager
      seq: 1,
    };
  }
  // Поля кабінету керівника (є і в старих збереженнях)
  function ensureFields(st) {
    if (!st.cfg || typeof st.cfg !== 'object') st.cfg = {};                 // змінені налаштування { key: value }
    if (!st.roles || typeof st.roles !== 'object') st.roles = DEPT ? {} : seedRoles();  // { opId: { role, team, until, since } }
    if (!st.actor) st.actor = 'admin';                                       // хто в кабінеті: 'admin' (демо) | 'me'
    if (!Array.isArray(st.journal)) st.journal = [];                         // журнал ручних змін
    if (!st.roster || typeof st.roster !== 'object') st.roster = {};
    if (!Array.isArray(st.roster.add)) st.roster.add = [];                   // нові оператори
    if (!st.roster.gone || typeof st.roster.gone !== 'object') st.roster.gone = {};   // { opId: { date, team } }
    if (!st.roster.moved || typeof st.roster.moved !== 'object') st.roster.moved = {}; // { opId: teamId }
    if (!Array.isArray(st.roster.absent)) st.roster.absent = [];             // [{ id, opId, from, to, kind }]
    if (!Array.isArray(st.gifts)) st.gifts = [];                             // [{ id, from, to, amount, note, date }]
    if (!Array.isArray(st.thanks)) st.thanks = [];                           // подяки за місто: [{ id, from, to, amount, date }]
    if (!st.manual || typeof st.manual !== 'object') st.manual = {};         // { season: { opId: сума ручних змін } }
    if (!Array.isArray(st.notices)) st.notices = [];                         // повідомлення для «мене» (тости)
    if (!Array.isArray(st.inbox)) st.inbox = [];                             // особисті сповіщення «мені» (дзвіночок)
    // Стара стрічка активності (текст з іменем усередині) — перебудовуємо у новий формат
    if (Array.isArray(st.feed)) st.feed = st.feed.filter(function (f) { return !(f && f.kind === 'activity' && !f.act); });
    if (!Array.isArray(st.trophies)) st.trophies = [];                       // трофеї сезонів
    if (!Array.isArray(st.missed)) st.missed = [];                           // пропущені (не внесені) дні
    if (st.seasonEndPending === undefined) st.seasonEndPending = null;       // дата останнього дня, якщо скидання сьогодні
    if (st.pendingRecap === undefined) st.pendingRecap = null;               // «Твій сезон» — показати оператору
    if (!st.mail || typeof st.mail !== 'object') st.mail = {};               // спільний відділ: сповіщення іншим { opId: [..] }
    if (!st.personal || typeof st.personal !== 'object') st.personal = {};   // спільний відділ: мої позначки (що вже бачив)
    if (!st.teamDays || typeof st.teamDays !== 'object') st.teamDays = {};   // спільний відділ: внесене командами { date: { team: {...} } }
    if (!st.legacy || typeof st.legacy !== 'object') st.legacy = {};         // перенесення балів зі старої версії { opId: {from, to} }
    if (!Array.isArray(st.imports)) st.imports = [];                         // завантаження з Excel [{ id, at, by, teams, dates, ops: {opId: бали} }]
    if (!st.nameMap || typeof st.nameMap !== 'object') st.nameMap = {};      // ПІБ з Excel → opId (коли керівник обрав людину вручну)
  }
  // Демо: одна колега вже має роль заступника в ТМ6
  function seedRoles() {
    const mate = OPERATORS.find(function (o) { return o.team === MY_TEAM && !o.isMe; });
    const r = {};
    if (mate) r[mate.id] = { role: 'deputy', team: MY_TEAM, until: null, since: START_DATE };
    return r;
  }
  function initOps(st) {
    OPERATORS.forEach(function (o) {
      if (!st.ops[o.id]) st.ops[o.id] = { coins: 0, reserved: 0, pts: 0, allPts: 0, earned: 0, issues: 0, worked: 0, streak: 0, best: 0, hist: [] };
      if (st.ops[o.id].earned == null) st.ops[o.id].earned = st.ops[o.id].allPts || 0;
    });
    TEAMS.forEach(function (t) { if (!st.teams[t.id]) st.teams[t.id] = { pts: 0, bonus: 0, passed: ['orbit'] }; });
    if (DEPT && isPhantom() && !st.ops.me) st.ops.me = { coins: 0, reserved: 0, pts: 0, allPts: 0, earned: 0, issues: 0, worked: 0, streak: 0, best: 0, hist: [], phantom: true };
  }
  let resetting = false; // після «Скинути демо» нічого більше не зберігаємо (модулі можуть зберігати на pagehide)
  const saveHooks = [], resetHooks = [];
  function save() {
    if (resetting) return;
    STORE.data = S; STORE.save();
    saveHooks.forEach(function (fn) { try { fn(); } catch (e) { console.error('[Colony] save hook', e); } });
  }
  // Онлайн-режим (cloud.js): гра стартує після входу, прогрес приходить із сервера і туди ж зберігається
  let gate = null;
  function setGate(p) { gate = p; }
  function ready(fn) { if (gate) gate.then(fn).catch(function (e) { console.error('[Colony] start error', e); }); else fn(); }
  function preload(data) { STORE.data = data && typeof data === 'object' ? data : null; }
  function onSave(fn) { saveHooks.push(fn); }
  function onReset(fn) { resetHooks.push(fn); }
  // Імʼя гравця з акаунта замість демо-«Олени Коваль»
  function setMeName(name) {
    const n = String(name || '').trim();
    if (!n) return;
    const p = n.split(/\s+/);
    Object.assign(OP_BY_ID.me, { name: n, first: p[0], short: p[1] ? p[0] + ' ' + p[1][0] + '.' : p[0] });
  }

  /* ---------- Генерація видач (демо) ---------- */
  // Середній обсяг дня «плаває» 2–5,6 видачі на оператора — так видно, що абсолютне число нічого не каже.
  function dayVolume(date) { return 2 + V.rng('vol-' + date)() * 3.6; }
  function works(op, date) { return V.rng('work-' + op.id + '-' + date)() < (op.isMe ? 0.8 : ECON.WORK_PROB); }
  // null = вихідний; число = кількість видач
  function genIssues(op, date) {
    if (DEPT) return null;
    const o = typeof op === 'string' ? OP_BY_ID[op] : op;
    if (!works(o, date) || absenceOf(o.id, date)) return null;
    if (o.since && date < o.since) return null;
    const r = V.rng('iss-' + o.id + '-' + date);
    // «Ви» — стабільно сильний оператор (щоб демо стартувало біля топ-10 і з допуском до аукціону)
    if (!isSlot(date)) return null;
    const spread = o.isMe ? 1.05 + r() * 0.5 : 0.55 + r() * 0.9;
    return Math.max(10, Math.round(80 * o.skill * spread / 10) * 10);   // демо: 40–200 балів, круглі десятки
  }

  /* ---------- Розрахунок дня ---------- */
  // Серій більше немає: Point = внесені бали 1:1
  function streakMult() { return 1; }
  // Бали вносить керівник напряму — без норми й відсотків
  function calcPoints(points) { return { eff: null, pts: Math.max(0, Math.min(ECON.ENTRY_MAX, Math.round(Number(points) || 0))) }; }
  function rawForDay(date, overrides) {
    const raw = {};
    const has = Object.prototype.hasOwnProperty;
    const rec = S.days[date], td = DEPT ? S.teamDays[date] : null;
    OPERATORS.forEach(function (o) {
      if (overrides && has.call(overrides, o.id)) { raw[o.id] = overrides[o.id]; return; }
      if (!DEPT) { raw[o.id] = genIssues(o, date); return; }
      // Спільний відділ: інші команди — те, що вже внесли їхні керівники (або збережений день при виправленні)
      const t = td && td[o.team];
      if (t && t.values && has.call(t.values, o.id)) raw[o.id] = t.values[o.id];
      else if (rec && rec.entries && rec.entries[o.id]) raw[o.id] = rec.entries[o.id].i;
      else raw[o.id] = null;
    });
    return raw;
  }
  /* ---------- Спільний відділ: кожен керівник вносить свою команду ----------
     Норма дня — середнє по всіх, тож Point нараховуються, коли внесли всі команди
     (або адмін зарахував день без решти — «Зарахувати зараз»). */
  function expectedTeams() { return TEAMS.filter(function (t) { return teamMembers(t.id).length > 0; }).map(function (t) { return t.id; }); }
  function teamDay(date, teamId) { return ((S.teamDays || {})[date] || {})[teamId] || null; }
  function teamDayStatus(date) {
    const td = (S.teamDays || {})[date] || {}, rec = S.days[date];
    return expectedTeams().map(function (id) {
      return { team: id, done: !!td[id] || !!rec, at: td[id] ? td[id].at : rec ? rec.at : null, by: td[id] ? td[id].by : null };
    });
  }
  function submitTeamDay(date, teamId, values, proj, opts) {
    if (S.days[date]) return { error: 'Дані за цей день уже внесено' };
    if (!can('enter')) return { error: 'Немає прав на внесення' };
    const td = S.teamDays[date] || (S.teamDays[date] = {});
    const v = {};
    teamMembers(teamId).forEach(function (o) { v[o.id] = values && Object.prototype.hasOwnProperty.call(values, o.id) ? values[o.id] : null; });
    td[teamId] = { values: v, proj: proj > 0 ? proj : 0, by: actorName(), at: Date.now() };
    const waiting = expectedTeams().filter(function (id) { return !td[id]; });
    if (waiting.length) {
      journal({ kind: 'entry', icon: '📥', text: (TEAMS.find(function (t) { return t.id === teamId; }) || {}).name + ': внесено ' + fmtDate(date) + ' · чекаємо ще ' + waiting.length });
      save(); emit('change');
      return { waiting: waiting };
    }
    return applyTeamDays(date, opts);
  }
  function applyTeamDays(date, opts) {
    const o = opts || {};
    const td = S.teamDays[date] || {};
    const all = {};
    let proj = 0;
    Object.keys(td).forEach(function (id) { Object.assign(all, td[id].values); if (td[id].proj > 0) proj = td[id].proj; });
    OPERATORS.forEach(function (op) { if (!Object.prototype.hasOwnProperty.call(all, op.id)) all[op.id] = null; });
    const late = date !== yesterday();
    const res = enterDay(date, all, proj, { by: o.by || 'manager', late: late });
    if (!res) return { error: late ? 'Цей день уже не можна внести (інший сезон)' : 'Дані за цей день уже внесено' };
    delete S.teamDays[date];
    save(); emit('change');
    return { applied: true, summary: late ? null : res, late: late };
  }
  // Адмін: зарахувати день, не чекаючи решти команд (вони — «не працювали»)
  function forceTeamDay(date) {
    if (!can('settings')) return { error: 'Лише адмін' };
    if (!S.teamDays[date] || !Object.keys(S.teamDays[date]).length) return { error: 'Ще жодна команда не внесла дані' };
    return applyTeamDays(date, {});
  }
  function normOf() { return 0; }
  // Попередній перегляд нарахування: overrides { opId: бали | null }; інші — з уже внесеного (або демо-генерація)
  function previewDay(date, overrides) {
    const raw = rawForDay(date, overrides);
    const entries = {};
    Object.keys(raw).forEach(function (id) {
      const v = raw[id];
      if (v == null || !(Number(v) > 0)) { entries[id] = null; return; }
      const c = calcPoints(v);
      entries[id] = { i: c.pts, eff: null, pts: c.pts };
    });
    return { date: date, norm: 0, normAuto: 0, entries: entries };
  }
  let currentSummary = null;

  function byDate(a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }
  // Нарахувати розрахований день (оператори, команди) і записати його в S.days.
  // late — пропущений день, внесений пізніше: серія не змінюється, множник ×1.
  function applyDay(date, pv, by, teamId) {
    const rec = S.days[date] || (S.days[date] = { date: date, norm: 0, normAuto: 0, by: by, at: Date.now(), entries: {}, teams: {} });
    if (!rec.teams) rec.teams = {};
    const list = teamId ? teamMembers(teamId) : OPERATORS;
    list.forEach(function (op) {
      const st = S.ops[op.id];
      if (!st) return;
      const old = rec.entries[op.id];
      if (old) { // повторне внесення — спершу відкочуємо попереднє
        st.coins = Math.max(st.reserved || 0, st.coins - old.coins);
        st.earned = Math.max(0, (st.earned || 0) - old.coins);
        st.pts -= old.pts; st.allPts -= old.pts; st.issues -= old.i; st.worked -= 1;
        if (S.teams[op.team]) S.teams[op.team].pts -= old.pts;
        st.hist = st.hist.filter(function (h) { return h.d !== date; });
      }
      const e = pv.entries[op.id];
      if (!e) { rec.entries[op.id] = null; return; }
      st.coins += e.pts; st.earned = (st.earned || 0) + e.pts; st.pts += e.pts; st.allPts += e.pts; st.issues += e.pts; st.worked += 1;
      st.best = Math.max(st.best || 0, e.pts);
      st.hist.push({ d: date, eff: null, pts: e.pts });
      st.hist.sort(byDate);
      if (st.hist.length > 12) st.hist.shift();
      if (S.teams[op.team]) S.teams[op.team].pts += e.pts;
      rec.entries[op.id] = { i: e.pts, eff: null, pts: e.pts, coins: e.pts, mult: 1 };
    });
    const now = Date.now();
    rec.teams[teamId || 'all'] = { by: by, at: now };
    rec.at = now; rec.by = by;
    return rec;
  }
  /* ---------- Бали з Excel ----------
     Таблиця: ПІБ × дні (сирі бали, напр. 4,94). Бали = сирі × importMult (10); активатору спершу × activatorMult (0,65).
     День, який людині вже нараховано, пропускаємо (amend: true — виправити, якщо в таблиці інше число).
     Лише поточний сезон і не пізніше сьогодні. Одне завантаження = один запис S.imports (для «Нарахування балів» у операторів). */
  function rawToPts(raw, op) {
    const v = Number(raw);
    if (!(v > 0)) return 0;
    const m = (cfg('points.importMult') || 10) * (op && op.activator ? (cfg('points.activatorMult') || 0.65) : 1);
    return Math.max(0, Math.min(ECON.ENTRY_MAX, Math.round(v * m)));
  }
  function revertEntry(op, date, rec) {
    const st = S.ops[op.id], old = rec.entries[op.id];
    if (!st || !old) return;
    st.coins = Math.max(st.reserved || 0, st.coins - old.coins);
    st.earned = Math.max(0, (st.earned || 0) - old.coins);
    st.pts -= old.pts; st.allPts -= old.pts; st.issues -= old.i; st.worked -= 1;
    if (S.teams[op.team]) S.teams[op.team].pts -= old.pts;
    st.hist = st.hist.filter(function (h) { return h.d !== date; });
    delete rec.entries[op.id];
  }
  function creditEntry(op, date, rec, pts) {
    const st = S.ops[op.id];
    st.coins += pts; st.earned = (st.earned || 0) + pts; st.pts += pts; st.allPts += pts; st.issues += pts; st.worked += 1;
    st.best = Math.max(st.best || 0, pts);
    st.hist.push({ d: date, eff: null, pts: pts });
    st.hist.sort(byDate);
    if (st.hist.length > 12) st.hist.shift();
    if (S.teams[op.team]) S.teams[op.team].pts += pts;
    rec.entries[op.id] = { i: pts, eff: null, pts: pts, coins: pts, mult: 1 };
  }
  // Попередній перегляд (нічого не змінює). rows: [{ opId, days: { 'YYYY-MM-DD': сирі бали } }]
  // → { rows: [{ opId, add, newDays, skipDays, changed }], dates, newDates, total, changedN, outside }
  function previewImport(rows, amend) {
    const out = { rows: [], dates: {}, newDates: {}, oldDates: {}, total: 0, changedN: 0, outside: {} };
    (rows || []).forEach(function (r) {
      const op = OP_BY_ID[r.opId];
      const row = { opId: r.opId, add: 0, newDays: 0, skipDays: 0, changed: 0 };
      if (op) Object.keys(r.days || {}).forEach(function (d) {
        const pts = rawToPts(r.days[d], op);
        if (!pts) return;
        if (monthKey(d) !== S.season || d > S.date) { out.outside[d] = true; return; }
        out.dates[d] = true;
        const old = S.days[d] && S.days[d].entries ? S.days[d].entries[op.id] : null;
        if (old) {
          if (old.pts !== pts) { row.changed++; out.changedN++; if (amend) { row.add += pts - old.pts; out.newDates[d] = true; return; } }
          row.skipDays++; out.oldDates[d] = true;
          return;
        }
        row.add += pts; row.newDays++; out.newDates[d] = true;
      });
      out.total += row.add;
      out.rows.push(row);
    });
    out.dates = Object.keys(out.dates).sort();
    out.newDates = Object.keys(out.newDates).sort();
    out.oldDates = Object.keys(out.oldDates).sort();
    out.outside = Object.keys(out.outside).sort();
    return out;
  }
  function rangeText(dates) {
    if (!dates || !dates.length) return '';
    const sd = function (d) { return Number(d.slice(8)) + '.' + d.slice(5, 7); };
    return dates.length === 1 ? sd(dates[0]) : sd(dates[0]) + '–' + sd(dates[dates.length - 1]);
  }
  function importPoints(rows, opts) {
    const o = opts || {};
    if (!can('enter')) return { error: 'Немає прав на нарахування' };
    const byName = o.by === 'auto' ? 'Демо' : actorName();
    const now = Date.now();
    const before = { rank: rankOf('me'), teamPct: teamPct(MY_TEAM), coins: S.ops.me.coins, act: actBefore() };
    const perOp = {}, dayN = {}, dates = {}, teams = {};
    let n = 0;
    (rows || []).forEach(function (r) {
      const op = OP_BY_ID[r.opId];
      if (!op || !S.ops[op.id]) return;
      if (o.team && rights() !== 'admin' && op.team !== o.team) return;   // керівник — лише своя команда
      Object.keys(r.days || {}).forEach(function (d) {
        const pts = rawToPts(r.days[d], op);
        if (!pts || monthKey(d) !== S.season || d > S.date) return;
        const rec = S.days[d] || (S.days[d] = { date: d, norm: 0, normAuto: 0, by: byName, at: now, entries: {}, teams: {} });
        if (!rec.teams) rec.teams = {};
        const old = rec.entries[op.id];
        if (old && (!o.amend || old.pts === pts)) return;
        if (old) revertEntry(op, d, rec);
        creditEntry(op, d, rec, pts);
        perOp[op.id] = (perOp[op.id] || 0) + pts - (old ? old.pts : 0);
        if (!old) dayN[op.id] = (dayN[op.id] || 0) + 1;
        rec.teams[op.team] = { by: byName, at: now };
        rec.at = now;
        dates[d] = true; teams[op.team] = true; n++;
      });
    });
    if (!n) return { applied: 0, total: 0 };
    const dl = Object.keys(dates).sort();
    const tl = Object.keys(teams);
    let total = 0;
    Object.keys(perOp).forEach(function (id) { total += perOp[id]; });
    const imp = { id: 'i' + S.seq++ + '-' + now.toString(36), at: now, by: byName, teams: tl, dates: dl, ops: perOp, days: dayN, total: total };
    S.imports.unshift(imp);
    if (S.imports.length > 60) S.imports.length = 60;
    // Запис-«нарахування» для модулів (місто, експедиція, підсумок): сума кожного за це завантаження
    const rec = importRecord(imp);
    const mine = perOp.me > 0 ? rec.entries.me : (OP_BY_ID.me && tl.indexOf(OP_BY_ID.me.team) >= 0 ? null : undefined);
    S.phase = 'entered';
    currentSummary = {
      date: rec.date, range: rangeText(dl), norm: 0, mine: mine || null, importId: imp.id,
      rankBefore: before.rank, rankAfter: null, teamBefore: before.teamPct, teamAfter: null, lines: [], checkpoints: [],
    };
    TEAMS.forEach(function (t) { checkCheckpoints(t.id, false); });
    botRequests(rec.date);
    const tn = tl.map(function (id) { return (TEAMS.find(function (t) { return t.id === id; }) || {}).name; }).join(', ');
    addFeed('📥', tn + ': нараховано бали за ' + rangeText(dl) + ' (+' + V.fmt(total) + ')', { kind: 'system' });
    activityFeed(rec, before.act, tl.length === 1 ? tl[0] : null);
    emit('day:entered', { date: rec.date, record: rec, mine: mine, summary: currentSummary, team: tl.length === 1 ? tl[0] : null, notMine: mine === undefined, importId: imp.id });
    currentSummary.rankAfter = rankOf('me');
    currentSummary.teamAfter = teamPct(MY_TEAM);
    currentSummary.coinsTotal = S.ops.me.coins - before.coins;
    const summary = currentSummary;
    currentSummary = null;
    journal({ kind: 'entry', icon: '📥', text: tn + ': бали з Excel за ' + rangeText(dl) + ' · ' + Object.keys(perOp).length + ' ' + V.plural(Object.keys(perOp).length, 'людина', 'людини', 'людей') + ' · +' + V.fmt(total) });
    if (mine !== undefined && !(DEPT && isPhantom())) {
      if (DEPT) S.personal.seenAt = Math.max(S.personal.seenAt || 0, now);
      inboxAdd(mine ? '📈' : '🌴', mine ? 'Нараховано за ' + rangeText(dl) + ': +' + V.fmt(mine.pts) + ' ' + V.plural(mine.pts, 'бал', 'бали', 'балів') : 'За ' + rangeText(dl) + ' балів не нараховано', { title: 'Нарахування балів' });
      S.pendingSummary = mine ? summary : null;
    }
    save(); emit('change');
    return { applied: n, total: total, imp: imp, summary: summary };
  }
  // Для модулів: одне завантаження як «день» — сума кожного (дата = останній день у таблиці)
  function importRecord(imp) {
    const entries = {};
    Object.keys(imp.ops).forEach(function (id) {
      const v = imp.ops[id];
      entries[id] = v > 0 ? { i: v, eff: null, pts: v, coins: v, mult: 1, days: imp.days ? imp.days[id] || 0 : 1 } : null;
    });
    return { date: imp.dates[imp.dates.length - 1], norm: 0, normAuto: 0, by: imp.by, at: imp.at, entries: entries, importId: imp.id };
  }
  function lastImport(teamId) { return (S.imports || []).find(function (i) { return !teamId || i.teams.indexOf(teamId) >= 0; }) || null; }
  function imports(teamId) { return (S.imports || []).filter(function (i) { return !teamId || i.teams.indexOf(teamId) >= 0; }); }
  // ПІБ з Excel → оператор. «Прізвище Імʼя По батькові» проти «Імʼя Прізвище» в акаунті — порядок слів не важливий
  function normName(x) {
    return String(x || '').toLowerCase().replace(/[ʼ'’`ʹ‘]/g, '').replace(/ё/g, 'е').replace(/[^a-zа-яіїєґ\s-]/gi, ' ').replace(/\s+/g, ' ').trim();
  }
  function matchName(name) {
    const n = normName(name);
    if (!n) return null;
    if (S.nameMap[n] && OP_BY_ID[S.nameMap[n]]) return { op: OP_BY_ID[S.nameMap[n]], how: 'map' };
    const words = n.split(' ');
    const pool = OPERATORS;
    const exact = pool.filter(function (o) { return normName(o.name) === n; });
    if (exact.length === 1) return { op: exact[0], how: 'exact' };
    const all = pool.filter(function (o) { const w = normName(o.name).split(' ').filter(Boolean); return w.length >= 2 && w.every(function (x) { return words.indexOf(x) >= 0; }); });
    if (all.length === 1) return { op: all[0], how: 'words' };
    const sur = pool.filter(function (o) { return normName(o.name).split(' ').indexOf(words[0]) >= 0; });
    if (sur.length === 1) return { op: sur[0], how: 'surname' };
    return null;
  }
  function rememberName(name, opId) {
    const n = normName(name);
    if (!n) return;
    if (opId) S.nameMap[n] = opId; else delete S.nameMap[n];
  }
  // Спільний відділ: нові завантаження моєї команди → «Нарахування балів» (не більше 3)
  function observeImport(imp) {
    const p = S.personal;
    const rec = importRecord(imp);
    const mine = rec.entries.me || null;
    currentSummary = {
      date: rec.date, range: rangeText(imp.dates), norm: 0, mine: mine, team: MY_TEAM, importId: imp.id,
      rankBefore: p.rank || rankOf('me'), rankAfter: null, teamBefore: typeof p.teamPct === 'number' ? p.teamPct : teamPct(MY_TEAM), teamAfter: null,
      lines: [], checkpoints: [],
    };
    emit('day:entered', { date: rec.date, record: rec, mine: mine, summary: currentSummary, observed: true, team: MY_TEAM, importId: imp.id });
    currentSummary.rankAfter = rankOf('me');
    currentSummary.teamAfter = teamPct(MY_TEAM);
    currentSummary.coinsTotal = mine ? mine.coins : 0;
    const summary = currentSummary;
    currentSummary = null;
    p.seenAt = Math.max(p.seenAt || 0, imp.at); p.rank = summary.rankAfter; p.teamPct = summary.teamAfter;
    if (mine) {
      inboxAdd('📈', 'Нараховано за ' + rangeText(imp.dates) + ': +' + V.fmt(mine.pts) + ' ' + V.plural(mine.pts, 'бал', 'бали', 'балів'), { title: 'Нарахування балів' });
      S.pendingSummary = summary;
    }
    save(); emit('change');
    return summary;
  }

  /* ---------- Дні нарахувань: Пн / Ср / Пт поточного сезону ---------- */
  function isSlot(d) { return SLOT_WD.indexOf(weekday(d)) >= 0 && !isHoliday(d); }
  function slots() {
    const out = [];
    for (let d = S.season + '-01'; d <= S.date && monthKey(d) === S.season; d = addDays(d, 1)) if (isSlot(d)) out.push(d);
    return out;
  }
  function slotDone(date, teamId) {
    const r = S.days[date];
    if (!r) return false;
    if (!r.teams) return true; // старі записи (до нової схеми) — внесено для всіх
    return !!(r.teams.all || (teamId && r.teams[teamId]));
  }
  function slotInfo(date, teamId) { const r = S.days[date]; return r && r.teams ? (r.teams[teamId] || r.teams.all || null) : null; }
  function pendingSlots(teamId) { return slots().filter(function (d) { return !slotDone(d, teamId); }); }
  function slotStatus(date) {
    return TEAMS.filter(function (t) { return teamMembers(t.id).length > 0; }).map(function (t) {
      const x = slotInfo(date, t.id);
      return { team: t.id, done: slotDone(date, t.id), at: x ? x.at : null, by: x ? x.by : null };
    });
  }
  function canEnterSlot(date) { return !!date && monthKey(date) === S.season && date <= S.date && isSlot(date); }

  // Виправити будь-який внесений день  // Виправити будь-який внесений день ПОТОЧНОГО сезону (керівник помилився). Відкочує нарахування і рахує заново.
  // Останній день — повністю (з серіями); старіші — з тим самим множником серії, серії не перераховуються.
  // Бонуси, які модулі нарахували під час 'day:entered' (дохід міста, події експедиції), не перераховуються.
  // Повертає { date, record, old } або null, якщо виправлення неможливе (немає даних / інший сезон).
  function lastEnteredDate() { const k = Object.keys(S.days).sort(); return k.length ? k[k.length - 1] : null; }
  function canAmend(date) { return !!date && !!S.days[date] && monthKey(date) === S.season; }
  // Дні сезону, які можна виправити (від нових до старих)
  function amendableDays() { return Object.keys(S.days).filter(canAmend).sort().reverse(); }
  function amendOlder(date, overrides, normOverride) {
    const old = S.days[date];
    const pv = previewDay(date, overrides, normOverride);
    const entries = {};
    OPERATORS.forEach(function (op) {
      const e0 = old.entries[op.id], e1 = pv.entries[op.id], st = S.ops[op.id];
      if (e0) {
        st.coins = Math.max(st.reserved || 0, st.coins - e0.coins);
        st.pts -= e0.pts; st.allPts -= e0.pts; st.issues -= e0.i; st.worked -= 1; st.earned = Math.max(0, (st.earned || 0) - e0.coins);
        S.teams[op.team].pts -= e0.pts;
      }
      st.hist = st.hist.filter(function (h) { return h.d !== date; });
      if (!e1) { entries[op.id] = null; return; }
      const mult = e0 && e0.mult ? e0.mult : 1;
      const coins = Math.round(e1.pts * mult);
      st.coins += coins; st.earned = (st.earned || 0) + coins; st.pts += e1.pts; st.allPts += e1.pts; st.issues += e1.i; st.worked += 1;
      st.best = Math.max(st.best, e1.pts);
      st.hist.push({ d: date, eff: e1.eff, pts: e1.pts });
      st.hist.sort(byDate);
      while (st.hist.length > 12) st.hist.shift();
      S.teams[op.team].pts += e1.pts;
      entries[op.id] = { i: e1.i, eff: e1.eff, pts: e1.pts, coins: coins, mult: mult };
    });
    const record = { date: date, norm: pv.norm, normAuto: pv.normAuto, by: old.by === 'seed' || old.by === 'holiday' ? 'manager' : old.by, at: old.at, entries: entries, amended: (old.amended || 0) + 1 };
    if (old.late) record.late = true;
    S.days[date] = record;
    return record;
  }
  function amendDay(date, overrides, normOverride) {
    if (!canAmend(date)) return null;
    const old = S.days[date];
    if (date !== lastEnteredDate()) {
      const rec = amendOlder(date, overrides, normOverride);
      TEAMS.forEach(function (t) { checkCheckpoints(t.id, false); });
      addFeed('✏️', 'Керівник виправив дані за ' + fmtDate(date) + ' · норма дня ' + fmt1(rec.norm), { kind: 'system' });
      journal({ kind: 'entry', icon: '✏️', text: 'Виправлено дані за ' + fmtDate(date) + ' · норма ' + fmt1(rec.norm) });
      if (rec.entries.me || old.entries.me) notice('✏️', 'Керівник виправив дані за ' + fmtDate(date) + ' — Point перераховано.');
      save();
      emit('day:amended', { date: date, record: rec, old: old });
      emit('change');
      return { date: date, record: rec, old: old };
    }
    OPERATORS.forEach(function (op) {
      const e = old.entries[op.id];
      if (!e) return;
      const st = S.ops[op.id];
      st.coins = Math.max(st.reserved || 0, st.coins - e.coins); // не нижче суми активних ставок
      st.pts -= e.pts; st.allPts -= e.pts; st.issues -= e.i; st.worked -= 1; st.earned = Math.max(0, (st.earned || 0) - e.coins);
      S.teams[op.team].pts -= e.pts;
      st.hist = st.hist.filter(function (h) { return h.d !== date; });
      let k = 0;
      for (let i = st.hist.length - 1; i >= 0 && st.hist[i].eff >= 1; i--) k++;
      st.streak = k;
    });
    delete S.days[date];
    const record = applyDay(date, previewDay(date, overrides, normOverride), old.by === 'seed' || old.by === 'holiday' ? 'manager' : old.by);
    record.amended = (old.amended || 0) + 1;
    TEAMS.forEach(function (t) { checkCheckpoints(t.id, false); });
    addFeed('✏️', 'Керівник виправив дані за ' + fmtDate(date) + ' · норма дня ' + fmt1(record.norm), { kind: 'system' });
    journal({ kind: 'entry', icon: '✏️', text: 'Виправлено дані за ' + fmtDate(date) + ' · норма ' + fmt1(record.norm) });
    const ps = S.pendingSummary;
    if (ps && ps.date === date) {
      ps.mine = record.entries.me; ps.norm = record.norm; ps.rankAfter = rankOf('me'); ps.teamAfter = teamPct(MY_TEAM);
      ps.lines = (ps.lines || []).concat([{ icon: '✏️', html: 'Керівник виправив дані за цей день — цифри оновлено.' }]);
      ps.seen = false;
    }
    save();
    emit('day:amended', { date: date, record: record, old: old });
    emit('change');
    return { date: date, record: record, old: old };
  }

  // Внести дані за date. Повертає summary (або null, якщо день уже внесено).
  // opts: { by: 'manager' | 'auto', silent: bool }  (silent — генерація історії, без подій)
  function enterDay(date, overrides, _unused, opts) {
    const o = opts || {};
    const team = o.team || null;            // null — усі команди (демо «автоматично», історія)
    if (!o.silent && !canEnterSlot(date)) return null;
    const amend = slotDone(date, team) && !!(S.days[date] && S.days[date].teams);
    const meIn = !team || (OP_BY_ID.me && OP_BY_ID.me.team === team);
    const before = { rank: rankOf('me'), teamPct: teamPct(MY_TEAM), coins: S.ops.me.coins, act: actBefore() };
    const pv = previewDay(date, overrides);
    const record = applyDay(date, pv, o.silent ? 'seed' : (o.by === 'auto' ? 'Демо' : actorName()), team);
    if (o.silent) { TEAMS.forEach(function (t) { checkCheckpoints(t.id, true); }); return null; }

    S.phase = 'entered';
    const mine = meIn ? (record.entries.me || null) : undefined;
    currentSummary = {
      date: date, norm: 0, mine: mine || null, team: team, amend: amend,
      rankBefore: before.rank, rankAfter: null, teamBefore: before.teamPct, teamAfter: null,
      lines: [], checkpoints: [],
    };
    TEAMS.forEach(function (t) { checkCheckpoints(t.id, false); });
    botRequests(date);
    botGifts(date);
    const tn = team ? (TEAMS.find(function (t) { return t.id === team; }) || {}).name : 'Усі команди';
    addFeed('📥', tn + ': ' + (amend ? 'виправлено' : 'нараховано') + ' бали за ' + fmtDate(date), { kind: 'system' });
    if (!amend) activityFeed(record, before.act, team);
    emit('day:entered', { date: date, record: record, mine: mine, summary: currentSummary, team: team, notMine: !meIn, amend: amend });
    currentSummary.rankAfter = rankOf('me');
    currentSummary.teamAfter = teamPct(MY_TEAM);
    currentSummary.coinsTotal = S.ops.me.coins - before.coins; // з урахуванням доходу міста тощо
    const summary = currentSummary;
    currentSummary = null;
    journal({ kind: 'entry', icon: '📥', text: tn + ': ' + (amend ? 'виправлено' : 'внесено') + ' бали за ' + fmtDate(date) });
    if (meIn && !(DEPT && isPhantom())) {
      if (DEPT) S.personal.seenAt = Math.max(S.personal.seenAt || 0, record.at);
      inboxAdd(mine ? '📈' : '🌴', mine ? 'Нараховано за ' + fmtDate(date) + ': +' + V.fmt(mine.pts) + ' ' + V.plural(mine.pts, 'бал', 'бали', 'балів') : 'За ' + fmtDate(date) + ' балів не нараховано', { title: 'Нарахування балів' });
      S.pendingSummary = mine ? summary : null;
    }
    save();
    emit('change');
    return summary;
  }
  function addSummaryLine(line) { if (currentSummary) currentSummary.lines.push(line); }

  // Пропущений день, внесений пізніше: Point за видачі нараховуються (×1, серії не змінюються),
  // «Підсумку дня» й доходу міста немає. Лише дні поточного сезону.
  function missedDays() {
    return (S.missed || []).filter(function (d) { return !S.days[d] && monthKey(d) === S.season; }).sort();
  }
  function enterLate(date, overrides, normOverride) {
    if (S.days[date] || monthKey(date) !== S.season || date >= S.date) return null;
    const rec = applyDay(date, previewDay(date, overrides, normOverride), 'manager', true);
    rec.late = true;
    S.missed = (S.missed || []).filter(function (d) { return d !== date; });
    TEAMS.forEach(function (t) { checkCheckpoints(t.id, false); });
    addFeed('📥', 'Керівник вніс пропущений день ' + fmtDate(date) + ' · норма ' + fmt1(rec.norm), { kind: 'system' });
    journal({ kind: 'entry', icon: '📥', text: 'Внесено пропущений день ' + fmtDate(date) });
    if (rec.entries.me) notice('📥', 'Внесено пропущений день ' + fmtDate(date) + ': +' + V.fmt(rec.entries.me.coins) + ' Point');
    if (date === monthEnd(date)) S.seasonEndPending = date;
    save();
    emit('day:late', { date: date, record: rec });
    emit('change');
    return { late: true, record: rec };
  }
  // Свято: вносити не потрібно, серії не згорають (усі — «вихідний»)
  function isHoliday(date) { const h = cfg('schedule.holidays'); return Array.isArray(h) && h.indexOf(date) >= 0; }
  function enterHoliday(date) {
    if (S.days[date]) return null;
    const entries = {};
    OPERATORS.forEach(function (o) { entries[o.id] = null; });
    S.days[date] = { date: date, norm: 0, normAuto: 0, by: 'holiday', holiday: true, at: Date.now(), entries: entries };
    addFeed('🎉', 'Святковий день ' + fmtDate(date) + ' — без внесення, серії не згорають', { kind: 'system' });
    if (date === monthEnd(date) && monthKey(date) === S.season) S.seasonEndPending = date;
    save();
    return S.days[date];
  }

  /* ---------- Команди: прогрес і чекпоінти ---------- */
  function teamMembers(teamId) { return OPERATORS.filter(function (o) { return o.team === teamId; }); }
  // Мета пропорційна довжині місяця (лютий коротший — мета менша)
  function seasonDays() { return S ? Number(monthEnd(S.season + '-01').slice(8)) : 30; }
  // Частка місяця, яку людина була в команді (новачок посеред місяця — менша частка мети)
  function memberWeight(o) {
    if (!S || !o) return 1;
    const start = S.season + '-01', end = monthEnd(start);
    let from = start, to = end;
    if (o.since && o.since > from) from = o.since;
    if (o.gone && o.gone <= to) to = addDays(o.gone, -1);
    if (to < from) return 0;
    return Math.min(1, (diffDays(from, to) + 1) / seasonDays());
  }
  // Мета = сума часток учасників × мета на людину. Звільнені цього місяця теж мали свою частку.
  function teamGoal(teamId) {
    let w = 0;
    OPERATORS.forEach(function (o) { if (o.team === teamId && !o.staff) w += memberWeight(o); }); // керівник у мету не рахується
    if (S && S.roster) Object.keys(S.roster.gone).forEach(function (id) {
      const g = S.roster.gone[id];
      if (g && g.team === teamId && monthKey(g.date) === S.season && OP_BY_ID[id]) w += memberWeight(OP_BY_ID[id]);
    });
    return Math.max(1, Math.round(w * ECON.GOAL_PER_MEMBER * seasonDays() / 30));
  }
  function teamPoints(teamId) { return S.teams[teamId].pts; }
  function teamPct(teamId) { return S ? (S.teams[teamId].pts / teamGoal(teamId)) * 100 : 0; }
  function passed(teamId) { return S.teams[teamId].passed.slice(); }
  function nextCheckpoint(teamId) {
    const p = S.teams[teamId].passed;
    return CHECKPOINTS.find(function (c) { return p.indexOf(c.id) < 0; }) || null;
  }
  function teamRanking() {
    return TEAMS.slice().sort(function (a, b) { return teamPct(b.id) - teamPct(a.id); })
      .map(function (t, i) { return { team: t, place: i + 1, pct: teamPct(t.id), pts: teamPoints(t.id), goal: teamGoal(t.id) }; });
  }
  function departmentPct() {
    const pts = sum(TEAMS.map(function (t) { return teamPoints(t.id); }));
    return (pts / (OPERATORS.length * ECON.DEPT_GOAL_PER_MEMBER * seasonDays() / 30)) * 100;
  }
  let rewardResolver = null;
  function setCheckpointRewardResolver(fn) { rewardResolver = fn; }
  function rewardFor(teamId, cp) { return (rewardResolver && rewardResolver(teamId, cp)) || cp.reward; }

  function checkCheckpoints(teamId, silent) {
    const t = S.teams[teamId];
    const p = teamPct(teamId);
    CHECKPOINTS.forEach(function (cp) {
      if (t.passed.indexOf(cp.id) >= 0 || cp.pct > p) return;
      t.passed.push(cp.id);
      if (silent) return;
      const team = TEAMS.find(function (x) { return x.id === teamId; });
      const reward = rewardFor(teamId, cp);
      addFeed(cp.icon, team.icon + ' ' + team.name + ' досягли: ' + cp.name + (reward ? ' → ' + reward.text : ''), { team: teamId, kind: 'checkpoint', act: 'Команда долетіла до «' + cp.name + '»', val: cp.pct + '%' });
      if (teamId === MY_TEAM) inboxAdd(cp.icon, 'Команда долетіла до «' + cp.name + '»' + (reward ? ': ' + reward.text : ''), { title: 'Експедиція', go: 'expedition' });
      if (reward && (teamId === MY_TEAM || DEPT)) grantTeamReward(cp, reward, teamId);
      if (currentSummary && teamId === MY_TEAM) currentSummary.checkpoints.push({ cp: cp, reward: reward });
      emit('checkpoint', { teamId: teamId, cp: cp, reward: reward, date: S.date, season: S.season });
    });
  }
  function grantTeamReward(cp, reward, teamId) {
    teamId = teamId || MY_TEAM;
    const prize = PRIZES[reward.prize];
    if (!prize || prize.kind === 'status') return;
    const team = TEAMS.find(function (t) { return t.id === teamId; }) || { name: '' };
    let members = teamMembers(teamId);
    if (reward.scope === 'top3') members = teamRankingOps(teamId).slice(0, 3).map(function (r) { return r.op; });
    // Бали — одразу на рахунок (у рейтинг сезону не йдуть, як і бонус керівника)
    if (prize.kind === 'points') {
      const n = Math.max(0, Math.round(reward.amount || 0));
      if (!n) return;
      members.forEach(function (op) {
        const st = S.ops[op.id];
        if (!st) return;
        st.coins += n;
        st.earned = (st.earned || 0) + n;
        if (op.id !== 'me') notifyOp(op.id, cp.icon, 'Команда долетіла до «' + cp.name + '»: +' + V.fmt(n) + ' Point', { title: 'Нагорода експедиції', go: 'wallet' });
        if (op.id === 'me') emit('coins', { opId: 'me', delta: n, reason: 'Нагорода експедиції: ' + cp.name });
      });
      journal({ kind: 'coins', icon: cp.icon, text: team.name + ': нагорода «' + cp.name + '» +' + V.fmt(n) + ' Point × ' + members.length, reason: 'Експедиція' });
      emit('change');
      return;
    }
    // Зустріч групи — один запит на всю команду (погоджує керівник)
    if (prize.kind === 'team') {
      const lead = teamRankingOps(teamId)[0];
      const op = lead ? lead.op : members[0];
      if (op) requestPrize(op.id, reward.prize, { source: 'team', note: team.name + ': ' + cp.name + ' — для всієї команди', silent: true });
      members.forEach(function (m) { if (m.id !== 'me') notifyOp(m.id, cp.icon, 'Команда долетіла до «' + cp.name + '»: ' + prize.title + '! Запит — у керівника.', { title: 'Нагорода експедиції', go: 'expedition' }); });
      emit('requests');
      return;
    }
    members.forEach(function (op) {
      requestPrize(op.id, reward.prize, { source: 'team', note: 'Нагорода команди: ' + cp.name, silent: true });
      if (op.id !== 'me') notifyOp(op.id, cp.icon, 'Команда долетіла до «' + cp.name + '»: ' + (reward.text || prize.title) + '. Запит — у керівника.', { title: 'Нагорода експедиції', go: 'prizes' });
    });
    emit('requests');
  }
  // Додатковий бонус команді (події експедиції тощо). Перевіряє чекпоінти.
  function addTeamPoints(teamId, n, reason) {
    S.teams[teamId].pts += n;
    S.teams[teamId].bonus += n;
    const team = TEAMS.find(function (x) { return x.id === teamId; });
    if (reason) addFeed('⛽', team.icon + ' ' + team.name + ': +' + V.fmt(n) + ' палива · ' + reason, { team: teamId, kind: 'bonus', act: 'Паливо · ' + reason, val: '+' + V.fmt(n) });
    checkCheckpoints(teamId, false);
    save(); emit('change');
  }

  /* ---------- Оператори: монети, рейтинг, допуск ---------- */
  function opState(id) { return S.ops[id]; }
  function coins(id) { return S.ops[id].coins; }
  function available(id) { const s = S.ops[id]; return s.coins - s.reserved; }
  function addCoins(id, n, reason) {
    S.ops[id].coins += n;
    if (n > 0) S.ops[id].earned = (S.ops[id].earned || 0) + n;
    save(); emit('coins', { opId: id, delta: n, reason: reason }); emit('change');
  }
  // Куди витрачено Point цього місяця: city / auction / buy / gift / thanks / other (сервер рахує те саме)
  const SPEND_CATS = { city: 'Місто', auction: 'Аукціон', buy: 'Купити зараз', gift: 'Подарунки', thanks: 'Подяки за місто', other: 'Інше' };
  function spendCat(reason) {
    const r = String(reason || '');
    return /^Місто/.test(r) ? 'city' : /^Купити зараз/.test(r) ? 'buy' : /^Аукціон/.test(r) ? 'auction' : 'other';
  }
  function addSpent(id, cat, n) {
    const st = S.ops[id];
    if (!st || !(n > 0)) return;
    if (!st.spent || typeof st.spent !== 'object') st.spent = {};
    st.spent[cat] = (st.spent[cat] || 0) + n;
  }
  // Списати монети. false — якщо недостатньо доступних (з урахуванням резерву).
  function spendCoins(id, n, reason) {
    if (available(id) < n) return false;
    if (opHook && id === 'me') opHook('spend', { amount: n, reason: reason || '' });
    S.ops[id].coins -= n;
    addSpent(id, spendCat(reason), n);
    save(); emit('coins', { opId: id, delta: -n, reason: reason }); emit('change');
    return true;
  }
  // Зарезервувати монети (ставки аукціону). Модуль аукціону сам рахує суму і передає її сюди.
  function setReserved(id, n) { S.ops[id].reserved = Math.max(0, n); save(); emit('change'); }
  // Дохід міста за день (сервер перевіряє ліміт і що за цей день ще не платили)
  function cityIncome(date, n) {
    if (opHook) opHook('income', { date: date, amount: n });
    addCoins('me', n, 'Дохід міста');
  }

  /* ---------- Статистика заходів ----------
     app.js кличе trackView(id) при кожному переході між розділами. Рахуємо заходи й час (поки вкладка видима,
     не більше 10 хв за раз). Спільний відділ: cloud.js раз на хвилину забирає takeVisits() і шле на сервер.
     Демо: усе складається в S.personal.visits[місяць] (адмін бачить лише цей пристрій). */
  const VIS = { cur: null, t0: 0, hiddenAt: 0, buf: { v: {}, ms: {}, s: 0 } };
  function visFlush() {
    if (VIS.cur && VIS.t0) {
      const d = Math.min(Date.now() - VIS.t0, 10 * 60000);
      if (d > 500) VIS.buf.ms[VIS.cur] = (VIS.buf.ms[VIS.cur] || 0) + d;
    }
    VIS.t0 = VIS.cur && !document.hidden ? Date.now() : 0;
  }
  function trackView(id) {
    if (!id || id === VIS.cur) return;
    visFlush();
    if (!VIS.cur) VIS.buf.s += 1;          // перший розділ після запуску — нова сесія
    VIS.cur = id;
    VIS.t0 = document.hidden ? 0 : Date.now();
    VIS.buf.v[id] = (VIS.buf.v[id] || 0) + 1;
    if (!DEPT) visKeepLocal();
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { visFlush(); VIS.t0 = 0; VIS.hiddenAt = Date.now(); if (!DEPT) visKeepLocal(); return; }
    if (VIS.hiddenAt && Date.now() - VIS.hiddenAt > 30 * 60000 && VIS.cur) { VIS.buf.s += 1; VIS.buf.v[VIS.cur] = (VIS.buf.v[VIS.cur] || 0) + 1; }
    VIS.hiddenAt = 0;
    VIS.t0 = VIS.cur ? Date.now() : 0;
  });
  function takeVisits() {
    visFlush();
    const b = VIS.buf;
    VIS.buf = { v: {}, ms: {}, s: 0 };
    return b;
  }
  // Повернути назад, якщо відправити не вдалося
  function putBackVisits(b) {
    if (!b) return;
    ['v', 'ms'].forEach(function (k) { Object.keys(b[k] || {}).forEach(function (id) { VIS.buf[k][id] = (VIS.buf[k][id] || 0) + b[k][id]; }); });
    VIS.buf.s += b.s || 0;
  }
  function visKeepLocal() {
    if (!S) return;
    const b = takeVisits();
    const m = monthKey(todayReal());
    const p = S.personal || (S.personal = {});
    const box = p.visits && typeof p.visits === 'object' ? p.visits : (p.visits = {});
    const cur = box[m] || (box[m] = { views: {}, ms: {}, sessions: 0 });
    Object.keys(b.v).forEach(function (k) { cur.views[k] = (cur.views[k] || 0) + b.v[k]; });
    Object.keys(b.ms).forEach(function (k) { cur.ms[k] = (cur.ms[k] || 0) + b.ms[k]; });
    cur.sessions += b.s;
    cur.last = Date.now();
    Object.keys(box).sort().slice(0, -3).forEach(function (k) { delete box[k]; });
  }
  function todayReal() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function localVisits(month) { const p = S && S.personal; return p && p.visits ? p.visits[month || monthKey(todayReal())] || null : null; }

  /* ---------- Ручні зміни керівника ---------- */
  // Скільки Point керівник уже нарахував/списав цій людині цього місяця (сума за модулем)
  function manualUsed(opId) { const m = S.manual[S.season]; return (m && m[opId]) || 0; }
  function manualLeft(opId) { return rights() === 'admin' ? Infinity : Math.max(0, cfg('points.manual') - manualUsed(opId)); }
  // Нарахувати (delta > 0) або списати (delta < 0) Point. Не впливає на рейтинг («зароблено»).
  function adjustCoins(opId, delta, reason) {
    const op = OP_BY_ID[opId];
    if (!op || !S.ops[opId]) return { ok: false, error: 'Немає такого оператора' };
    if (!can('points')) return { ok: false, error: 'Немає прав на зміну Point' };
    delta = Math.round(Number(delta) || 0);
    reason = String(reason || '').trim().slice(0, 80);
    if (!delta) return { ok: false, error: 'Вкажіть суму' };
    if (!reason) return { ok: false, error: 'Вкажіть причину — оператор її побачить' };
    const left = manualLeft(opId);
    if (Math.abs(delta) > left) return { ok: false, error: left ? 'Ваш ліміт для цієї людини цього місяця — ще ' + V.fmt(left) + ' Point. Більше — через адміна.' : 'Ліміт керівника на цю людину вичерпано. Більше — через адміна.' };
    if (delta < 0 && available(opId) < -delta) {
      if (available(opId) <= 0) return { ok: false, error: 'Немає вільних Point для списання' };
      delta = -available(opId);
    }
    S.ops[opId].coins += delta;
    const m = S.manual[S.season] || (S.manual[S.season] = {});
    m[opId] = (m[opId] || 0) + Math.abs(delta);
    const abs = V.fmt(Math.abs(delta));
    journal({ kind: 'coins', icon: delta > 0 ? '➕' : '➖', text: (delta > 0 ? 'Нараховано ' : 'Списано ') + abs + ' Point · ' + op.name, reason: reason, opId: opId, undo: { type: 'coins', opId: opId, delta: delta } });
    if (delta > 0) addFeed('🎁', op.short + ' — бонус від керівника +' + abs + ' Point · ' + reason, { team: op.team, kind: 'manual', opId: opId, act: 'Бонус від керівника · ' + reason, val: '+' + abs }); // списання не оголошуємо всім
    if (opId === 'me') notice(delta > 0 ? '🎁' : '➖', 'Керівник ' + (delta > 0 ? 'нарахував вам +' : 'списав ') + abs + ' Point: ' + reason, { title: delta > 0 ? 'Бонус від керівника' : 'Списання Point', go: 'wallet' });
    else mailTo(opId, delta > 0 ? '🎁' : '➖', 'Керівник ' + (delta > 0 ? 'нарахував вам +' : 'списав ') + abs + ' Point: ' + reason, { title: delta > 0 ? 'Бонус від керівника' : 'Списання Point', go: 'wallet' });
    save(); emit('coins', { opId: opId, delta: delta, reason: 'Керівник: ' + reason }); emit('change');
    return { ok: true, delta: delta };
  }
  // Прогрес команди ± (лише адмін). n — Point палива; відкриті планети не закриваються.
  function adjustTeam(teamId, n, reason) {
    const team = TEAMS.find(function (x) { return x.id === teamId; });
    if (!team) return { ok: false, error: 'Немає такої команди' };
    if (!can('progress')) return { ok: false, error: 'Змінювати прогрес може лише адмін' };
    n = Math.round(Number(n) || 0);
    reason = String(reason || '').trim().slice(0, 80);
    if (!n) return { ok: false, error: 'Вкажіть зміну' };
    if (!reason) return { ok: false, error: 'Вкажіть причину' };
    if (n < 0) n = -Math.min(-n, S.teams[teamId].pts);
    if (!n) return { ok: false, error: 'Прогрес команди вже 0' };
    S.teams[teamId].pts += n;
    S.teams[teamId].bonus += n;
    const pctTxt = (n > 0 ? '+' : '−') + fmt1(Math.abs(n) / teamGoal(teamId) * 100) + '%';
    journal({ kind: 'team', icon: '🚀', text: team.name + ': ' + pctTxt + ' прогресу (' + (n > 0 ? '+' : '−') + V.fmt(Math.abs(n)) + ' Point)', reason: reason, undo: { type: 'team', teamId: teamId, n: n } });
    addFeed('🚀', team.icon + ' ' + team.name + ': ' + pctTxt + ' прогресу від адміна · ' + reason, { team: teamId, kind: 'bonus', act: 'Прогрес експедиції · ' + reason, val: pctTxt });
    if (n > 0) checkCheckpoints(teamId, false);
    save(); emit('change');
    return { ok: true, n: n };
  }

  /* ---------- Подарунки між операторами ---------- */
  function giftRules() {
    return { on: !!cfg('gifts.on'), min: cfg('gifts.min'), day: cfg('gifts.day'), month: cfg('gifts.month'), team: !!cfg('gifts.team') };
  }
  // Ліміти: скільки ще можна подарувати сьогодні (from) і скільки ще може отримати цього місяця (to)
  function giftStats(fromId, toId) {
    const r = giftRules();
    let sent = 0, got = 0;
    S.gifts.forEach(function (g) {
      if (g.undone) return;
      if (g.from === fromId && g.date === S.date) sent += g.amount;
      if (toId && g.to === toId && monthKey(g.date) === S.season) got += g.amount;
    });
    return { sentToday: sent, dayLeft: Math.max(0, r.day - sent), gotMonth: got, inLeft: Math.max(0, r.month - got), rules: r };
  }
  function canGiftTo(fromId, toId) {
    const r = giftRules();
    const to = OP_BY_ID[toId];
    if (!r.on) return 'Подарунки вимкнено';
    if (!to || to.gone || !S.ops[toId]) return 'Немає такого оператора';
    if (fromId === toId) return 'Собі дарувати не можна';
    if (r.team && to.team !== OP_BY_ID[fromId].team) return 'Дарувати можна лише своїй команді';
    return '';
  }
  function giftCoins(fromId, toId, amount, note, opts) {
    const o = opts || {};
    const from = OP_BY_ID[fromId], to = OP_BY_ID[toId];
    const why = canGiftTo(fromId, toId);
    if (why) return { ok: false, error: why };
    amount = Math.round(Number(amount) || 0);
    note = String(note || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    const st = giftStats(fromId, toId);
    if (amount < st.rules.min) return { ok: false, error: 'Мінімум — ' + st.rules.min + ' Point' };
    if (amount > st.dayLeft) return { ok: false, error: st.dayLeft ? 'Сьогодні можна подарувати ще ' + st.dayLeft + ' Point' : 'Ліміт на сьогодні вичерпано — ' + st.rules.day + ' Point на день' };
    if (amount > st.inLeft) return { ok: false, error: st.inLeft ? to.short + ' може отримати цього місяця ще ' + st.inLeft + ' Point' : to.short + ': ліміт подарунків цього місяця вичерпано' };
    if (available(fromId) < amount) return { ok: false, error: 'Не вистачає вільних Point' };
    if (opHook && fromId === 'me') opHook('gift', { to: toId, amount: amount, note: note });
    S.ops[fromId].coins -= amount;
    addSpent(fromId, 'gift', amount);
    S.ops[toId].coins += amount;
    const g = { id: 'g' + S.seq++, from: fromId, to: toId, amount: amount, note: note, date: S.date, at: Date.now() };
    S.gifts.unshift(g);
    if (S.gifts.length > 300) S.gifts.length = 300;
    journal({ kind: 'gift', icon: '🎁', by: from.name, byRole: 'operator', text: from.name + ' → ' + to.name + ': ' + V.fmt(amount) + ' Point', reason: note, undo: { type: 'gift', gid: g.id } });
    addFeed('🎁', from.short + ' → ' + to.short + ': подарунок ' + V.fmt(amount) + ' Point' + (note ? ' · «' + note + '»' : ''),
      { team: from.team, kind: 'gift', opId: fromId, act: 'Подарунок для ' + to.short + (note ? ' · «' + note + '»' : ''), val: '+' + V.fmt(amount) });
    if (toId === 'me') notice('🎁', from.short + ' дарує вам ' + V.fmt(amount) + ' Point' + (note ? ': «' + note + '»' : ''), { title: 'Подарунок', go: 'wallet' });
    else mailTo(toId, '🎁', from.short + ' дарує вам ' + V.fmt(amount) + ' Point' + (note ? ': «' + note + '»' : ''), { title: 'Подарунок', go: 'wallet' });
    emit('coins', { opId: fromId, delta: -amount, reason: 'Подарунок для ' + to.short });
    emit('coins', { opId: toId, delta: amount, reason: 'Подарунок від ' + from.short });
    emit('gift', g);
    if (!o.silent) { save(); emit('change'); }
    return { ok: true, gift: g };
  }
  /* ---------- Подяка за місто ----------
     N Point (city.thanks, 20) з балансу того, хто дякує, — власнику міста. Кожному раз на день, до 5 подяк на день.
     Хто подякував — видно (стрічка, сповіщення); лайки й дизлайки — анонімні (сервер, Colony.cloud.react). */
  const THANKS_DAY = 5;
  function thanksAmount() { return Math.max(0, Number(cfg('city.thanks')) || 0); }
  function thanksOf(filter) {
    const f = filter || {};
    return S.thanks.filter(function (x) { return (!f.to || x.to === f.to) && (!f.from || x.from === f.from) && (!f.date || x.date === f.date) && (!f.season || monthKey(x.date) === f.season); });
  }
  function thankCheck(fromId, toId) {
    const n = thanksAmount();
    if (!n) return 'Подяки вимкнено';
    if (!OP_BY_ID[toId] || !S.ops[toId] || OP_BY_ID[toId].phantom) return 'Немає такого гравця';
    if (toId === fromId) return 'Собі дякувати не можна';
    const mine = thanksOf({ from: fromId, date: S.date });
    if (mine.some(function (x) { return x.to === toId; })) return 'Сьогодні ви вже дякували ' + OP_BY_ID[toId].short;
    if (mine.length >= THANKS_DAY) return 'Подякувати можна до ' + THANKS_DAY + ' разів на день';
    if (available(fromId) < n) return 'Не вистачає вільних Point: потрібно ' + n;
    return null;
  }
  function thankCity(toId, opts) {
    const o = opts || {}, fromId = o.from || 'me';
    const why = thankCheck(fromId, toId);
    if (why) return { ok: false, error: why };
    const n = thanksAmount(), from = OP_BY_ID[fromId], to = OP_BY_ID[toId];
    if (opHook && fromId === 'me') opHook('thanks', { to: toId });
    S.ops[fromId].coins -= n;
    addSpent(fromId, 'thanks', n);
    S.ops[toId].coins += n;
    const t = { id: 't' + S.seq++, from: fromId, to: toId, amount: n, date: S.date, at: Date.now() };
    S.thanks.unshift(t);
    if (S.thanks.length > 400) S.thanks.length = 400;
    addFeed('🙏', from.short + ' дякує ' + to.short + ' за місто (+' + n + ' Point)', { team: from.team, kind: 'gift', opId: fromId, act: 'Подяка за місто — ' + to.short, val: '+' + n });
    if (toId === 'me') notice('🙏', from.short + ' дякує за ваше місто: +' + n + ' Point', { title: 'Подяка за місто', go: 'city' });
    else mailTo(toId, '🙏', from.short + ' дякує за ваше місто: +' + n + ' Point', { title: 'Подяка за місто', go: 'city' });
    emit('coins', { opId: fromId, delta: -n, reason: 'Подяка за місто: ' + to.short });
    emit('coins', { opId: toId, delta: n, reason: 'Подяка за місто від ' + from.short });
    save(); emit('change');
    return { ok: true, amount: n };
  }

  function gifts(filter) {
    const f = filter || {};
    return S.gifts.filter(function (g) { return (!f.opId || g.from === f.opId || g.to === f.opId) && (!f.season || monthKey(g.date) === f.season); });
  }
  // Демо: колеги іноді дарують Point одне одному (і «мені»)
  const GIFT_NOTES = ['Дякую за допомогу!', 'Ти молодець 💪', 'За підказку з клієнтом', 'На каву ☕', 'Так тримати!'];
  function botGifts(date) {
    if (DEPT || !giftRules().on) return;
    const r = V.rng('gifts-' + date);
    const mates = teamMembers(MY_TEAM).filter(function (o) { return !o.isMe; });
    if (!mates.length) return;
    const n = Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const a = mates[Math.floor(r() * mates.length)];
      const b = r() < 0.4 ? OP_BY_ID.me : mates[Math.floor(r() * mates.length)];
      const amt = Math.max(giftRules().min, Math.round((10 + r() * 30) / 5) * 5);
      if (a && b && a.id !== b.id) giftCoins(a.id, b.id, amt, GIFT_NOTES[Math.floor(r() * GIFT_NOTES.length)], { silent: true });
    }
  }

  /* ---------- Повідомлення для «мене» (показуються тостами в режимі оператора) ---------- */
  function notice(icon, text, opts) {
    S.notices.push({ icon: icon, text: text, at: Date.now() });
    if (S.notices.length > 12) S.notices.shift();
    inboxAdd(icon, text, opts);
  }
  /* ---------- Особисті сповіщення (дзвіночок): лише те, що важливо саме цьому гравцеві ----------
     opts: { title, go: 'auction' | 'city' | 'prizes' | 'wallet' | 'expedition' | 'rating', toast: false } */
  function inboxAdd(icon, text, opts) {
    const o = opts || {};
    S.inbox.unshift({ id: 'n' + S.seq++, icon: icon, title: o.title || '', text: text, date: S.date, at: Date.now(), read: false, go: o.go || null });
    if (S.inbox.length > 60) S.inbox.length = 60;
  }
  // Сповіщення конкретному операторові: собі — одразу, іншим — у спільну «пошту» (прочитає на своєму пристрої)
  function mailTo(opId, icon, text, opts) {
    if (!DEPT || !opId || opId === 'me') return;   // і керівникам (їх немає серед операторів)
    const o = opts || {};
    const box = S.mail[opId] || (S.mail[opId] = []);
    box.unshift({ id: 'm' + S.seq++, icon: icon, text: text, title: o.title || '', go: o.go || null, date: S.date, at: Date.now() });
    if (box.length > 30) box.length = 30;
  }
  function notifyOp(opId, icon, text, opts) {
    if (opId === 'me') { if (!isPhantom()) notifyMe(icon, text, opts); return; }
    mailTo(opId, icon, text, opts);
  }
  // Нові листи мені (з іншого пристрою керівника чи сервера) → у дзвіночок і тости
  function takeMail() {
    const box = (S.mail && S.mail.me) || [];
    const seen = S.personal.mailAt || 0;
    const fresh = box.filter(function (m) { return (m.at || 0) > seen; }).reverse();
    if (!fresh.length) return 0;
    (S.personal.mailAt ? fresh : fresh.slice(-5)).forEach(function (m) { notice(m.icon, m.text, { title: m.title, go: m.go }); });
    S.personal.mailAt = Math.max.apply(null, box.map(function (m) { return m.at || 0; }));
    save(); emit('inbox'); emit('change');
    return fresh.length;
  }
  function notifyMe(icon, text, opts) {
    const o = opts || {};
    if (o.toast === false) inboxAdd(icon, text, o); else notice(icon, text, o);
    save(); emit('inbox'); emit('change');
  }
  function inboxList() { return S.inbox.slice(); }
  function inboxUnread() { return S.inbox.filter(function (n) { return !n.read; }).length; }
  function inboxReadAll() { let n = 0; S.inbox.forEach(function (x) { if (!x.read) { x.read = true; n++; } }); if (n) save(); return n; }
  function takeNotices() { const n = S.notices.slice(); if (n.length) { S.notices = []; save(); } return n; }

  // Рейтинг сезону серед усіх операторів (за поінтами сезону)
  // Рейтинг — лише оператори (керівники й адміни грають, але в топах їх немає)
  function ranking() {
    return OPERATORS.filter(function (o) { return !o.staff; }).sort(function (a, b) {
      return S.ops[b.id].pts - S.ops[a.id].pts || a.id.localeCompare(b.id);
    }).map(function (op, i) { return { op: op, place: i + 1, pts: S.ops[op.id].pts }; });
  }
  function rankOf(id) { if (!S) return 0; const r = ranking(); for (let i = 0; i < r.length; i++) if (r[i].op.id === id) return i + 1; return 0; }
  function teamRankingOps(teamId) {
    return teamMembers(teamId).filter(function (o) { return !o.staff; }).sort(function (a, b) { return S.ops[b.id].pts - S.ops[a.id].pts; })
      .map(function (op, i) { return { op: op, place: i + 1, pts: S.ops[op.id].pts }; });
  }
  function seasonDaysEntered() { return Object.keys(S.days).filter(function (d) { return monthKey(d) === S.season; }).length; }
  // Еліта = топ-10 сезону. На початку сезону (< 3 днів даних) — топ-10 минулого сезону.
  function eliteIds() {
    if (seasonDaysEntered() < 3 && S.seasons.length) return S.seasons[S.seasons.length - 1].top.slice(0, ECON.ELITE_TOP);
    return ranking().slice(0, ECON.ELITE_TOP).map(function (r) { return r.op.id; });
  }
  function isElite(id) { return eliteIds().indexOf(id) >= 0; }
  // Скільки поінтів сезону бракує до топ-10 (0 — уже в еліті)
  function eliteGap(id) {
    if (isElite(id)) return 0;
    const r = ranking();
    const last = r[ECON.ELITE_TOP - 1];
    return Math.max(1, last.pts - S.ops[id].pts + 1);
  }
  // Допуск до аукціону: середня ефективність за останні 5 робочих днів ≥ 100% (потрібно ≥ 3 робочих дні)
  // Ставки — усім (без відсотків від норми); елітні лоти — топ-10 сезону (isElite)
  function access(id) {
    return { ok: true, always: true, avgEff: 0, days: 0, needEff: 0, needDays: 0 };
  }
  function accessOld(id) {
    const h = S.ops[id].hist.slice(-ECON.ACCESS_DAYS);
    const avg = h.length ? sum(h.map(function (x) { return x.eff; })) / h.length : 0;
    return { ok: h.length >= 3 && avg >= ECON.ACCESS_EFF, avgEff: avg, days: h.length, needEff: ECON.ACCESS_EFF, needDays: 3 };
  }
  function avgEff(id, n) {
    const h = S.ops[id].hist.slice(-(n || 5));
    return h.length ? sum(h.map(function (x) { return x.eff; })) / h.length : 0;
  }


  /* ---------- Рейтинг за період (як LeaderBoard у VPDK BONUS) ----------
     period: 'day' (останній внесений день) | 'week' (7 днів) | 'month' (поточний сезон) | 'all' (усього зароблено)
     Результат = зароблені Point (покупки не зменшують рейтинг). teamId — фільтр групи (необов'язково). */
  function leaderboard(period, teamId) {
    const last = lastEnteredDate();
    let from = null, to = last;
    if (period === 'day') from = last;
    else if (period === 'week') from = last ? addDays(last, -6) : null;
    else if (period === 'month') from = S.season + '-01';
    const list = OPERATORS.filter(function (o) { return !o.staff && (!teamId || o.team === teamId); }).map(function (o) {
      let v = 0;
      if (period === 'all') v = S.ops[o.id].earned || 0;
      else if (from && to) Object.keys(S.days).forEach(function (d) { if (d >= from && d <= to) { const e = S.days[d].entries[o.id]; if (e) v += e.coins; } });
      return { op: o, value: v };
    });
    list.sort(function (a, b) { return b.value - a.value || a.op.id.localeCompare(b.op.id); });
    list.forEach(function (r, i) { r.place = i + 1; });
    return list;
  }
  // Рівень оператора за всіма заробленими поінтами (XP = allPts)
  function level(id) { return V.levelInfo(S.ops[id].allPts || 0); }

  /* ---------- Запити на призи (погоджує керівник) ---------- */
  // source: 'team' | 'city' | 'auction' | 'shop' | 'department'
  function requestPrize(opId, prizeId, opts) {
    const o = opts || {};
    const p = PRIZES[prizeId];
    const req = {
      id: 'r' + S.seq++, opId: opId, prizeId: prizeId, title: (p && p.title) || prizeId, icon: (p && p.icon) || '🎁',
      source: o.source || 'shop', note: o.note || '', status: 'pending', date: S.date, at: Date.now(),
    };
    // Запити операторів ІНШИХ команд погоджують їхні керівники (у демо — одразу), тож вони не засмічують чергу
    if (!DEPT && OP_BY_ID[opId] && OP_BY_ID[opId].team !== MY_TEAM) { req.status = 'approved'; req.resolvedDate = S.date; req.auto = true; }
    if (opHook && opId === 'me') opHook('request', { prize: prizeId, source: req.source, note: req.note });
    S.requests.unshift(req);
    if (S.requests.length > 200) S.requests.length = 200;
    if (!o.silent) { save(); emit('requests'); emit('change'); }
    return req;
  }
  // filter: { opId, team, status }
  function requests(filter) {
    const f = filter || {};
    return S.requests.filter(function (r) {
      if (f.opId && r.opId !== f.opId) return false;
      if (f.status && r.status !== f.status) return false;
      if (f.source && r.source !== f.source) return false;
      if (f.team && OP_BY_ID[r.opId].team !== f.team) return false;
      return true;
    });
  }
  // opts: { useDate } — день, коли оператор використає перерву (керівник обирає при погодженні)
  function resolveRequest(id, approve, comment, opts) {
    const r = S.requests.find(function (x) { return x.id === id; });
    if (!r || r.status !== 'pending') return false;
    r.status = approve ? 'approved' : 'declined';
    r.resolvedAt = Date.now(); r.resolvedDate = S.date; r.comment = comment || '';
    if (approve && opts && opts.useDate) r.useDate = opts.useDate;
    if (r.opId === 'me') {
      V.toast((approve ? '✅ Керівник погодив: ' : '❌ Керівник відхилив: ') + V.esc(r.title) + (r.useDate ? ' · ' + V.esc(fmtDate(r.useDate)) : ''), approve ? 'success' : 'danger');
      inboxAdd(approve ? '✅' : '❌', r.title + (approve ? (r.useDate ? ' — використати ' + fmtDate(r.useDate) : '') : (r.comment ? ' — ' + r.comment : '')), { title: approve ? 'Приз погоджено' : 'Приз відхилено', go: 'prizes' });
    } else mailTo(r.opId, approve ? '✅' : '❌', r.title + (approve ? (r.useDate ? ' — використати ' + fmtDate(r.useDate) : '') : (r.comment ? ' — ' + r.comment : '')), { title: approve ? 'Приз погоджено' : 'Приз відхилено', go: 'prizes' });
    save(); emit('requests'); emit('change');
    return true;
  }
  // Позначити приз використаним (або зняти позначку)
  function markUsed(id, used) {
    const r = S.requests.find(function (x) { return x.id === id; });
    if (!r || r.status !== 'approved') return false;
    r.used = used === false ? null : S.date;
    save(); emit('requests'); emit('change');
    return true;
  }
  function setUseDate(id, date) {
    const r = S.requests.find(function (x) { return x.id === id; });
    if (!r || r.status !== 'approved') return false;
    r.useDate = date || null;
    save(); emit('requests'); emit('change');
    return true;
  }
  // pending | approved | used | expired | declined
  function reqState(r) {
    if (!r || r.status !== 'approved') return r ? r.status : 'pending';
    if (r.used) return 'used';
    const v = cfg('prizes.valid');
    const base = r.useDate || r.resolvedDate || r.date;
    if (v > 0 && base && !r.auto && diffDays(base, S.date) > v) return 'expired';
    return 'approved';
  }
  // Хвилин перерв-призів команди на день (погоджені з цією датою використання)
  function breakLoad(teamId, date) {
    let m = 0;
    S.requests.forEach(function (r) {
      const p = PRIZES[r.prizeId];
      if (r.status !== 'approved' || r.useDate !== date || !p || !p.minutes) return;
      const op = OP_BY_ID[r.opId];
      if (op && op.team === teamId) m += p.minutes;
    });
    return m;
  }
  // Демо: колеги з моєї команди іноді теж подають запити (щоб керівнику було що погоджувати)
  function botRequests(date) {
    if (DEPT) return;
    const r = V.rng('botreq-' + date);
    const mates = teamMembers(MY_TEAM).filter(function (o) { return !o.isMe; });
    const n = Math.floor(r() * 3);
    const pool = [['break10', 'city', 'Кавʼярня в місті'], ['break15', 'city', 'Парк у місті'], ['break20', 'auction', 'Виграний лот'], ['exchange', 'auction', 'Виграний лот']];
    for (let i = 0; i < n; i++) {
      const op = mates[Math.floor(r() * mates.length)];
      const p = pool[Math.floor(r() * pool.length)];
      requestPrize(op.id, p[0], { source: p[1], note: p[2], silent: true });
    }
  }

  /* ---------- Активність операторів (стрічка на головній) ----------
     Після внесення дня: найкращий результат дня, вхід у топ-10, особисті рекорди, серії, нові рівні.
     Не більше 7 подій на день, щоб стрічка не перетворилась на спам. kind: 'activity'. */
  function actBefore() {
    const best = {}, lvl = {};
    OPERATORS.forEach(function (o) { const s = S.ops[o.id]; best[o.id] = s.best || 0; lvl[o.id] = V.levelInfo(s.allPts || 0).level; });
    return { best: best, lvl: lvl, elite: eliteIds() };
  }
  function tname(o) { const t = TEAMS.find(function (x) { return x.id === o.team; }); return t ? t.name : ''; }
  function activityFeed(record, b, team) {
    const ent = record.entries;
    const worked = OPERATORS.filter(function (o) { return ent[o.id] && !o.staff && (!team || o.team === team); });
    if (!worked.length || !b) return;
    const r = V.rng('act-' + record.date + '-' + (team || 'all'));
    const pick = function (list, n) { return list.map(function (x) { return [r(), x]; }).sort(function (a, c) { return a[0] - c[0]; }).slice(0, n).map(function (x) { return x[1]; }); };
    const items = [];
    const top = worked.slice().sort(function (a, c) { return ent[c.id].pts - ent[a.id].pts; })[0];
    items.push(['🏆', top, 'Найбільше балів у нарахуванні', '+' + V.fmt(ent[top.id].pts)]);
    const now = eliteIds();
    pick(now.filter(function (id) { return b.elite.indexOf(id) < 0 && OP_BY_ID[id] && (!team || OP_BY_ID[id].team === team); }), 2).forEach(function (id) { items.push(['👑', OP_BY_ID[id], 'Тепер у топ-' + ECON.ELITE_TOP + ' сезону', '#' + rankOf(id)]); });
    pick(worked.filter(function (o) { return o !== top && b.best[o.id] > 0 && ent[o.id].pts > b.best[o.id]; }), 2)
      .forEach(function (o) { items.push(['💯', o, 'Особистий рекорд', '+' + V.fmt(ent[o.id].pts)]); });
    pick(worked.filter(function (o) { return V.levelInfo(S.ops[o.id].allPts || 0).level > b.lvl[o.id]; }), 2)
      .forEach(function (o) { items.push(['⭐', o, 'Новий рівень', 'LVL ' + V.levelInfo(S.ops[o.id].allPts).level]); });
    // найважливіше — зверху стрічки (addFeed додає на початок)
    items.slice(0, 6).reverse().forEach(function (it) {
      addFeed(it[0], it[1].short + ' — ' + it[2].toLowerCase() + ': ' + it[3], { kind: 'activity', team: it[1].team, opId: it[1].id, act: it[2], val: it[3] });
    });
  }
  // Для старих збережень і нового демо: найкращі результати останніх днів і поточні серії
  function seedActivity() {
    const days = Object.keys(S.days).filter(function (d) { return !S.days[d].holiday; }).sort().slice(-3);
    const add = [];
    days.forEach(function (d) {
      const ent = S.days[d].entries;
      const top = OPERATORS.filter(function (o) { return ent[o.id] && !o.staff; }).sort(function (a, c) { return ent[c.id].pts - ent[a.id].pts; })[0];
      if (top) add.push({ icon: '🏆', op: top, act: 'Найбільше балів у нарахуванні', val: '+' + V.fmt(ent[top.id].pts), date: d });
    });
    const last = days[days.length - 1];
    if (last) OPERATORS.filter(function (o) { return S.ops[o.id].streak >= ECON.STREAK[1].days; })
      .sort(function (a, c) { return S.ops[c.id].streak - S.ops[a.id].streak; }).slice(0, 3)
      .forEach(function (o) { const s = S.ops[o.id].streak; add.push({ icon: '🔥', op: o, act: s + ' ' + V.plural(s, 'зміна', 'зміни', 'змін') + ' поспіль ≥ 100%', val: '×' + fmt1(streakMult(s)), date: last }); });
    add.forEach(function (a, i) {
      S.feed.push({ id: 'f' + S.seq++, icon: a.icon, text: a.op.short + ' — ' + a.act.toLowerCase() + ': ' + a.val, date: a.date, at: Date.now() - (add.length - i) * 60000,
        team: a.op.team, kind: 'activity', opId: a.op.id, act: a.act, val: a.val, title: null });
    });
    S.feed.sort(function (a, c) { return a.date < c.date ? 1 : a.date > c.date ? -1 : (c.at || 0) - (a.at || 0); });
    if (S.feed.length > 80) S.feed.length = 80;
  }

  /* ---------- Стрічка ---------- */
  // opts: { team, kind, opId }
  function addFeed(icon, text, opts) {
    const o = opts || {};
    // Спільний відділ, оператор: подію міста про себе записує сервер (локальна зміна спільного стану загубилася б)
    if (opHook && o.opId === 'me' && o.kind === 'city') opHook('feed', { icon: icon, act: o.act || text, val: o.val || '' });
    // act — що сталося (без імені), val — коротке значення праворуч, title — заголовок, якщо це не людина
    S.feed.unshift({ id: 'f' + S.seq++, icon: icon, text: text, date: S.date, at: Date.now(), team: o.team || null, kind: o.kind || 'info', opId: o.opId || null,
      act: o.act || null, val: o.val || null, title: o.title || null });
    if (S.feed.length > 80) S.feed.length = 80;
  }
  function feed(filter) {
    const f = filter || {};
    return S.feed.filter(function (x) { return (!f.team || x.team === f.team) && (!f.kind || x.kind === f.kind); });
  }

  /* ---------- Сезон ---------- */
  // Коли скидається поточний сезон: 1-го числа наступного місяця о schedule.close (18:30)
  function seasonReset() {
    const date = addDays(monthEnd(S.season + '-01'), 1);
    const days = Math.max(0, diffDays(S.date, date));
    return { date: date, time: cfg('schedule.close') || '18:30', days: days, pending: monthKey(S.date) > S.season, name: seasonName(S.season + '-01') };
  }
  // Підсумок сезону → архів; потім ВСЕ з нуля (Point, бали, серії, експедиція; місто й аукціон — у своїх слухачах)
  function finishSeason(lastDate) {
    const results = teamRanking().map(function (r) { return { id: r.team.id, pts: r.pts, pct: r.pct, place: r.place }; });
    const seasonPlaces = ranking();
    const top = ranking().slice(0, ECON.ELITE_TOP).map(function (r) { return r.op.id; });
    const lbMe = leaderboard('month').find(function (r) { return r.op.id === 'me'; });
    const mine = results.find(function (r) { return r.id === MY_TEAM; });
    const season = {
      season: S.season, name: seasonName(lastDate), teams: results, top: top,
      myPlace: rankOf('me'), myPts: S.ops.me.pts, myEarned: lbMe ? lbMe.value : 0, myBurned: S.ops.me.coins,
      myTeamPlace: mine ? mine.place : 0, myTeamPct: mine ? mine.pct : 0, endedOn: S.date,
    };
    // Трофеї (лишаються назавжди)
    const tr = [];
    if (mine && mine.place === 1) tr.push({ icon: '🏆', title: 'Команда-переможець' });
    if (mine && mine.pct >= 100) tr.push({ icon: '💫', title: 'Сатурн · Команда місяця' });
    if (season.myPlace && season.myPlace <= 3) tr.push({ icon: '🥇', title: 'Топ-3 сезону · #' + season.myPlace });
    else if (season.myPlace && season.myPlace <= ECON.ELITE_TOP) tr.push({ icon: '👑', title: 'Топ-' + ECON.ELITE_TOP + ' сезону · #' + season.myPlace });
    tr.forEach(function (t) { S.trophies.push({ season: S.season, name: season.name, icon: t.icon, title: t.title }); });
    season.trophies = tr;
    S.seasons.push(season);
    if (S.seasons.length > 24) S.seasons.shift();
    const winT = TEAMS.find(function (t) { return t.id === results[0].id; });
    addFeed('🏁', 'Сезон «' + season.name + '» завершено. Переможці: ' + winT.name + '. Новий сезон — з нуля!', { kind: 'season', team: winT.id, title: 'Сезон «' + season.name + '»', act: 'Переможці сезону: ' + winT.icon + ' ' + winT.name, val: '🏆' });
    emit('season:end', { season: season, results: results });
    // Новий сезон: усе з нуля
    S.season = monthKey(addDays(lastDate, 1));
    S.seasonEndPending = null;
    TEAMS.forEach(function (t) { S.teams[t.id] = { pts: 0, bonus: 0, passed: ['orbit'] }; });
    // Разовий виняток (нова версія гри): наприкінці сезону S.keepCoinsFor Point не обнуляються
    const keepCoins = !!S.keepCoinsFor && S.keepCoinsFor === season.season;
    season.keptCoins = keepCoins;
    const spent = {};
    Object.keys(S.ops).forEach(function (id) { const sp = S.ops[id].spent || {}; Object.keys(sp).forEach(function (k) { spent[k] = (spent[k] || 0) + sp[k]; }); });
    season.spent = spent;
    Object.keys(S.ops).forEach(function (id) { const s = S.ops[id]; if (!keepCoins) s.coins = 0; s.reserved = 0; s.pts = 0; s.issues = 0; s.worked = 0; s.streak = 0; s.spent = {}; });
    if (keepCoins) S.keepCoinsFor = null;
    S.missed = [];
    // Спільний відділ: кожен оператор дізнається про своє місце на своєму пристрої
    if (DEPT) seasonPlaces.forEach(function (r) {
      mailTo(r.op.id, '🏁', 'Сезон «' + season.name + '» завершено: ваше місце #' + r.place + ' · ' + V.fmt(r.pts) + ' балів. ' +
        (keepCoins ? 'Point збережено — у новому сезоні вони ваші.' : 'Новий сезон — з нуля!'), { title: 'Новий сезон' });
    });
    S.pendingRecap = season;
    inboxAdd('🏁', 'Сезон «' + season.name + '» завершено: ваше місце #' + season.myPlace + '. Новий сезон — з нуля!', { title: 'Новий сезон' });
    journal({ kind: 'season', icon: '🏁', text: 'Сезон «' + season.name + '» завершено: Point, бали, серії, експедицію й міста обнулено' });
    emit('season:start', { season: S.season });
  }
  // Адмін: завершити сезон зараз (лише після внесення останнього дня місяця)
  function finishSeasonNow() {
    if (!(monthKey(S.date) > S.season) || !can('season')) return false;
    finishSeason(monthEnd(S.season + '-01'));
    save(); emit('change');
    return true;
  }

  /* ---------- Демо-час ---------- */
  function today() { return S.date; }
  function yesterday() { return addDays(S.date, -1); }
  function isEntered(date) { return !!S.days[date || yesterday()]; }
  function day(date) { return S.days[date] || null; }
  // Останні n внесених днів (від нових до старих)
  function lastDays(n) {
    return Object.keys(S.days).sort().reverse().slice(0, n || 7).map(function (d) { return S.days[d]; });
  }
  // Завершити день і перейти на наступний ранок. Якщо дані за вчора не внесено — повертає { needEntry: true }.
  // opts: { skip: true } — керівник не встиг: день лишається «пропущеним», його можна внести пізніше
  function nextDay() {
    const ended = closeDay();
    S.date = addDays(S.date, 1);
    S.phase = 'morning';
    S.pendingSummary = null;
    // За N днів до кінця сезону — попередження (один раз)
    const rsw = seasonReset(), warn = cfg('season.warn');
    if (warn > 0 && !rsw.pending && rsw.days === warn) inboxAdd('🔥', 'Через ' + warn + ' ' + V.plural(warn, 'день', 'дні', 'днів') + ' сезон завершиться (' + fmtDate(rsw.date, { weekday: false }) + ' о ' + rsw.time + '). ' + (S.keepCoinsFor === S.season ? 'Point цього разу збережуться.' : 'Встигніть витратити Point.'), { title: 'Кінець сезону', go: 'auction' });
    // Роль «до дати» скінчилася — виходимо з кабінету
    if (S.role === 'manager' && S.actor === 'me' && !roleOf('me')) { S.role = 'operator'; S.actor = 'admin'; emit('role', { role: 'operator' }); }
    save();
    emit('day:changed', { date: S.date });
    emit('change');
    return { ok: true, seasonEnded: !!ended };
  }
  // 18:30: аукціон закриває лоти ('day:end'), далі — кінець сезону, якщо останній день місяця вже внесено
  function closeDay() {
    if (S.closedDate === S.date) return null;
    emit('day:end', { date: S.date });
    let ended = null;
    if (monthKey(S.date) > S.season) { ended = monthEnd(S.season + '-01'); finishSeason(ended); }
    S.closedDate = S.date;
    return ended;
  }
  // Спільний відділ (керівник / адмін): наздогнати справжній календар. nowDate — сьогодні (Київ), nowHM — 'HH:MM'
  function catchUp(nowDate, nowHM) {
    let changed = false, n = 0;
    while (S.date < nowDate && n++ < 400) { nextDay({ skip: true }); changed = true; }
    if (S.date === nowDate && nowHM >= (cfg('schedule.close') || '18:30') && S.closedDate !== S.date) {
      closeDay(); changed = true; save(); emit('change');
    }
    return changed;
  }
  // Спільний відділ: день внесли на іншому пристрої — показати мені «Результат зміни», дохід міста тощо.
  // Слухачі 'day:entered' отримують observed: true і не змінюють спільних даних (це вже зробив той, хто вносив).
  function myBatchAt(rec) {
    if (!rec) return 0;
    if (!rec.teams) return rec.at || 0;
    const x = rec.teams[MY_TEAM] || rec.teams.all;
    return x ? x.at || 0 : 0;
  }
  function observeDay(date) {
    const rec = S.days[date];
    const p = S.personal;
    if (!rec || rec.holiday) return null;
    const mine = rec.entries.me || null;
    currentSummary = {
      date: date, norm: 0, mine: mine, team: MY_TEAM,
      rankBefore: p.rank || rankOf('me'), rankAfter: null, teamBefore: typeof p.teamPct === 'number' ? p.teamPct : teamPct(MY_TEAM), teamAfter: null,
      lines: [], checkpoints: [],
    };
    emit('day:entered', { date: date, record: rec, mine: mine, summary: currentSummary, observed: true, team: MY_TEAM });
    currentSummary.rankAfter = rankOf('me');
    currentSummary.teamAfter = teamPct(MY_TEAM);
    currentSummary.coinsTotal = mine ? mine.coins : 0;
    const summary = currentSummary;
    currentSummary = null;
    p.seenAt = Math.max(p.seenAt || 0, myBatchAt(rec)); p.rank = summary.rankAfter; p.teamPct = summary.teamAfter;
    inboxAdd(mine ? '📈' : '🌴', mine ? 'Нараховано за ' + fmtDate(date) + ': +' + V.fmt(mine.pts) + ' ' + V.plural(mine.pts, 'бал', 'бали', 'балів') : 'За ' + fmtDate(date) + ' балів не нараховано', { title: 'Нарахування балів' });
    S.pendingSummary = mine ? summary : null;
    save(); emit('change');
    return summary;
  }
  // Нові (чи виправлені) нарахування моєї команди після мого останнього візиту — не більше 3
  function observeNew() {
    if (!DEPT || isPhantom()) return 0;
    const p = S.personal;
    const days = Object.keys(S.days);
    if (!p.seenAt) {   // уперше — старе не показуємо
      p.seenAt = Math.max.apply(null, [1].concat(days.map(function (d) { return myBatchAt(S.days[d]); }), (S.imports || []).map(function (i) { return i.at; })));
      p.rank = rankOf('me'); p.teamPct = teamPct(MY_TEAM); save();
      return 0;
    }
    const imps = (S.imports || []).filter(function (i) { return i.at > p.seenAt && (i.ops.me !== undefined || i.teams.indexOf(MY_TEAM) >= 0); })
      .sort(function (a, b) { return a.at - b.at; }).slice(-3);
    if (imps.length) { imps.forEach(observeImport); return imps.length; }
    const fresh = days.filter(function (d) { return myBatchAt(S.days[d]) > p.seenAt; })
      .sort(function (a, b) { return myBatchAt(S.days[a]) - myBatchAt(S.days[b]); }).slice(-3);
    fresh.forEach(observeDay);
    return fresh.length;
  }
  // Перенесення балів зі старої версії: 7563 → 756 (останню цифру прибрано), один раз на людину
  function migrateLegacy(list) {
    if (!DEPT || !can('settings')) return 0;
    let n = 0;
    (list || []).forEach(function (r) {
      const op = OP_BY_ID[r.id], st = S.ops[r.id];
      if (!op || !st || S.legacy[r.uid || r.id] || !(r.legacy > 0)) return;
      const to = Math.floor(r.legacy / 10);
      S.legacy[r.uid || r.id] = { from: r.legacy, to: to, date: S.date };
      if (to <= 0) return;
      st.coins += to;
      n++;
      journal({ kind: 'coins', icon: '🎉', text: 'Перенесено зі старої версії: ' + op.name + ' ' + V.fmt(r.legacy) + ' → ' + V.fmt(to) + ' Point', reason: 'Нова версія гри', opId: r.id });
      notifyOp(r.id, '🎉', 'Нова версія гри! Ваші ' + V.fmt(r.legacy) + ' балів перенесено як ' + V.fmt(to) + ' Point. Заробляйте далі у звичайному темпі.', { title: 'Бали перенесено', go: 'wallet' });
    });
    if (n) { save(); emit('change'); }
    return n;
  }

  // Демо: внести дані за вчора автоматично (як «керівник»)
  function autoEnter() { const d = pendingSlots(MY_TEAM).pop(); return d ? enterDay(d, null, 0, { by: 'auto' }) : null; }

  /* ---------- Роль ---------- */
  function role() { return S.role; }
  // actor: 'admin' (демо: керівник ТМ6 і адмін відділу) | 'me' (Олена Коваль із виданою роллю)
  function setRole(r, actor) {
    if (DEPT && r === 'operator' && isPhantom()) return false;            // керівник без операторського запису
    if (DEPT && r === 'manager' && !roleOf('me')) return false;
    if (r === 'manager' && actor === 'me' && !roleOf('me')) return false;
    S.role = r;
    S.actor = DEPT ? 'me' : (r === 'manager' ? (actor || 'admin') : 'admin');
    save(); emit('role', { role: r }); emit('change');
    return true;
  }

  /* ---------- Ролі й права ---------- */
  const ROLE_NAMES = { admin: 'Адмін відділу', manager: 'Керівник команди', deputy: 'Заступник' };
  const PERMS = {
    enter: ['deputy', 'manager', 'admin'],      // внесення й виправлення видач
    requests: ['deputy', 'manager', 'admin'],   // погодження призів
    team: ['manager', 'admin'],                 // вкладка «Команда»: подяки, оголошення, звіт
    points: ['manager', 'admin'],               // Point ± оператору (керівник — у межах ліміту)
    roster: ['manager', 'admin'],               // склад команди
    progress: ['admin'],                        // прогрес експедиції ±
    settings: ['admin'], roles: ['admin'], season: ['admin'],
  };
  function roleRec(opId) {
    const r = S.roles[opId];
    if (!r || !ROLE_NAMES[r.role]) return null;
    if (r.until && r.until < S.date) return null;
    return r;
  }
  function roleOf(opId) { const r = roleRec(opId); return r ? r.role : null; }
  function rolesList() {
    return Object.keys(S.roles).filter(function (id) { return OP_BY_ID[id] && S.roles[id] && ROLE_NAMES[S.roles[id].role]; })
      .map(function (id) { const r = S.roles[id]; return { op: OP_BY_ID[id], role: r.role, team: r.team, until: r.until, active: !!roleRec(id) }; });
  }
  // role: null — забрати. opts: { team, until }
  function setRoleOf(opId, newRole, opts, silent) {
    const o = opts || {};
    const op = OP_BY_ID[opId];
    if (!op) return false;
    if (!silent && !can('roles')) return false;
    const prev = S.roles[opId] ? JSON.parse(JSON.stringify(S.roles[opId])) : null;
    if (!newRole) delete S.roles[opId];
    else S.roles[opId] = { role: newRole, team: o.team || op.team, until: o.until || null, since: S.date };
    if (!silent) {
      const t = TEAMS.find(function (x) { return x.id === (o.team || op.team); });
      journal({
        kind: 'role', icon: '🛡️',
        text: newRole ? op.name + ': ' + ROLE_NAMES[newRole] + (newRole !== 'admin' && t ? ' · ' + t.name : '') + (o.until ? ' · до ' + fmtDate(o.until, { weekday: false }) : '') : op.name + ': роль забрано (' + (prev ? ROLE_NAMES[prev.role] : '—') + ')',
        undo: { type: 'role', opId: opId, prev: prev },
      });
      if (opId === 'me') notice('🛡️', newRole ? 'Вам видано роль «' + ROLE_NAMES[newRole] + '». Кабінет — щит у шапці.' : 'Вашу роль у кабінеті керівника забрано.');
      else mailTo(opId, '🛡️', newRole ? 'Вам видано роль «' + ROLE_NAMES[newRole] + '». Кабінет — щит у шапці.' : 'Вашу роль у кабінеті керівника забрано.');
    }
    if (opId === 'me' && S.role === 'manager' && S.actor === 'me' && !roleOf('me')) { S.role = 'operator'; S.actor = 'admin'; emit('role', { role: 'operator' }); }
    save(); emit('roles'); emit('change');
    return true;
  }
  // Права того, хто зараз у кабінеті (null — режим оператора)
  function rights() {
    if (!S || S.role !== 'manager') return null;
    return S.actor === 'me' ? roleOf('me') : 'admin';
  }
  function can(perm) { const r = rights(); return !!r && (PERMS[perm] || []).indexOf(r) >= 0; }
  function actorName() {
    if (!S || S.role !== 'manager') return OP_BY_ID.me.name;
    return S.actor === 'me' ? OP_BY_ID.me.name : 'Ви (демо-адмін)';
  }

  /* ---------- Журнал ручних змін ---------- */
  // e: { kind: cfg|coins|team|role|roster|gift|entry|season|undo, icon, text, reason, undo: {...} }
  function journal(e) {
    const rec = Object.assign({ id: 'j' + S.seq++, at: Date.now(), date: S.date, by: actorName(), byRole: rights() || 'operator' }, e);
    S.journal.unshift(rec);
    if (S.journal.length > 300) S.journal.length = 300;
    return rec;
  }
  function journalList(kind) { return S.journal.filter(function (j) { return !kind || j.kind === kind || (kind === 'coins' && j.kind === 'gift'); }); }
  function canUndo(j) { return !!(j && j.undo && !j.undone && can('settings')); }
  // Скасувати запис журналу. Повертає { ok, error, note }
  function undoJournal(id) {
    const j = S.journal.find(function (x) { return x.id === id; });
    if (!canUndo(j)) return { ok: false, error: 'Цю зміну не можна скасувати' };
    const u = j.undo;
    let note = '';
    if (u.type === 'cfg') {
      const back = {};
      Object.keys(u.diff).forEach(function (k) { back[k] = u.diff[k][0]; });
      const res = setCfg(back, { silent: true });
      if (!res.ok) return res;
    } else if (u.type === 'coins') {
      const st = S.ops[u.opId];
      if (!st) return { ok: false, error: 'Оператора вже немає' };
      let d = -u.delta;
      if (d < 0 && available(u.opId) < -d) { d = -Math.max(0, available(u.opId)); note = 'частково: вільних Point менше'; }
      st.coins += d;
      const m = S.manual[S.season];
      if (m && m[u.opId]) m[u.opId] = Math.max(0, m[u.opId] - Math.abs(u.delta));
      emit('coins', { opId: u.opId, delta: d, reason: 'Скасовано керівником' });
    } else if (u.type === 'gift') {
      const g = S.gifts.find(function (x) { return x.id === u.gid; });
      if (!g || !S.ops[g.to] || !S.ops[g.from]) return { ok: false, error: 'Подарунок не знайдено' };
      const back = Math.min(g.amount, Math.max(0, available(g.to)));
      S.ops[g.to].coins -= back; S.ops[g.from].coins += back;
      g.undone = true;
      if (back < g.amount) note = 'повернуто ' + back + ' з ' + g.amount + ' Point';
      emit('coins', { opId: g.to, delta: -back, reason: 'Подарунок скасовано' });
      emit('coins', { opId: g.from, delta: back, reason: 'Подарунок повернуто' });
    } else if (u.type === 'team') {
      const t = S.teams[u.teamId];
      const d = Math.max(-t.pts, -u.n);
      t.pts += d; t.bonus -= u.n;
    } else if (u.type === 'role') {
      if (u.prev) S.roles[u.opId] = u.prev; else delete S.roles[u.opId];
      if (u.opId === 'me' && S.role === 'manager' && S.actor === 'me' && !roleOf('me')) { S.role = 'operator'; S.actor = 'admin'; emit('role', { role: 'operator' }); }
      emit('roles');
    } else if (u.type === 'roster') {
      const ok = rosterUndo(u);
      if (!ok) return { ok: false, error: 'Не вдалося скасувати зміну складу' };
    } else return { ok: false, error: 'Невідома зміна' };
    j.undone = true;
    journal({ kind: 'undo', icon: '↩️', text: 'Скасовано: ' + j.text + (note ? ' (' + note + ')' : '') });
    save(); emit('config', { keys: [] }); emit('change');
    return { ok: true, note: note };
  }

  /* ---------- Налаштування (кабінет адміна) ----------
     Colony.defineSettings({ id, title, icon, order, sub, groups: [{ title, note, fold, fields: [
       { key, label, hint, type: 'int'|'mult'|'time'|'prize'|'bool'|'select'|'dates', def, min, max, step, unit, options: [[v, label]] } ] }],
       apply(cfg), validate(get) -> текст помилки | null })
     Значення: Colony.cfg(key). S.cfg зберігає лише відмінні від стандартних. */
  const SETTINGS = [];
  const CFG_DEF = {};
  function clone(v) { return v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v; }
  function sameVal(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function defineSettings(sec) {
    SETTINGS.push(sec);
    SETTINGS.sort(function (a, b) { return (a.order || 50) - (b.order || 50); });
    sec.groups.forEach(function (g) { g.fields.forEach(function (f) { f.sec = sec.id; CFG_DEF[f.key] = f; }); });
    if (S) runApply(sec);
  }
  function cfg(key) {
    if (S && S.cfg && Object.prototype.hasOwnProperty.call(S.cfg, key)) return clone(S.cfg[key]);
    const f = CFG_DEF[key];
    return f ? clone(f.def) : undefined;
  }
  function cfgField(key) { return CFG_DEF[key] || null; }
  function isDefault(key) { return !(S && S.cfg && Object.prototype.hasOwnProperty.call(S.cfg, key)); }
  function runApply(sec) { try { if (sec.apply) sec.apply(cfg); } catch (e) { console.error('[Colony] settings apply', sec.id, e); } }
  function applySettings() { SETTINGS.forEach(runApply); }
  function fmtCfg(f, v) {
    if (!f) return String(v);
    if (f.type === 'bool') return v ? 'так' : 'ні';
    if (f.type === 'mult') return '×' + fmt1(v);
    if (f.type === 'prize') return v === 'none' || !PRIZES[v] ? 'без нагороди' : PRIZES[v].title;
    if (f.type === 'select') { const o = (f.options || []).find(function (x) { return x[0] === v; }); return o ? o[1] : String(v); }
    if (f.type === 'dates') return (v && v.length) ? v.map(function (d) { return d.slice(8) + '.' + d.slice(5, 7); }).join(', ') : 'немає';
    if (f.type === 'time') return String(v);
    return V.fmt(v) + (f.unit ? (f.unit === '%' ? '%' : ' ' + f.unit) : '');
  }
  function describeCfg(diff) {
    const keys = Object.keys(diff);
    const sec = SETTINGS.find(function (s) { return CFG_DEF[keys[0]] && s.id === CFG_DEF[keys[0]].sec; });
    const parts = keys.slice(0, 3).map(function (k) { const f = CFG_DEF[k]; return (f.short || f.label) + ': ' + fmtCfg(f, diff[k][0]) + ' → ' + fmtCfg(f, diff[k][1]); });
    return (sec ? sec.title + ' · ' : '') + parts.join('; ') + (keys.length > 3 ? '; і ще ' + (keys.length - 3) : '');
  }
  // changes: { key: value }. Повертає { ok, error, diff }
  function setCfg(changes, opts) {
    const o = opts || {};
    if (!o.silent && !can('settings')) return { ok: false, error: 'Налаштування змінює лише адмін' };
    const diff = {};
    Object.keys(changes).forEach(function (k) { if (CFG_DEF[k] && !sameVal(cfg(k), changes[k])) diff[k] = [cfg(k), clone(changes[k])]; });
    const keys = Object.keys(diff);
    if (!keys.length) return { ok: true, none: true, diff: diff };
    const secIds = [];
    keys.forEach(function (k) { if (secIds.indexOf(CFG_DEF[k].sec) < 0) secIds.push(CFG_DEF[k].sec); });
    const get = function (k) { return Object.prototype.hasOwnProperty.call(changes, k) ? changes[k] : cfg(k); };
    for (let i = 0; i < secIds.length; i++) {
      const sec = SETTINGS.find(function (s) { return s.id === secIds[i]; });
      const err = sec && sec.validate ? sec.validate(get) : null;
      if (err) return { ok: false, error: err };
    }
    keys.forEach(function (k) { if (sameVal(diff[k][1], CFG_DEF[k].def)) delete S.cfg[k]; else S.cfg[k] = clone(diff[k][1]); });
    secIds.forEach(function (id) { const sec = SETTINGS.find(function (s) { return s.id === id; }); if (sec) runApply(sec); });
    if (!o.silent) journal({ kind: 'cfg', icon: '⚙️', text: describeCfg(diff), undo: { type: 'cfg', diff: diff } });
    save(); emit('config', { keys: keys }); emit('change');
    return { ok: true, diff: diff };
  }

  /* ---------- Склад команд ----------
     S.roster: add — нові оператори; gone — звільнені { date, team }; moved — переведені { opId: team };
     absent — відпустки й лікарняні [{ id, opId, from, to, kind }]. Оператор «Олена Коваль» (me) — лише відпустка. */
  const ABSENCE = { vacation: 'Відпустка', sick: 'Лікарняний' };
  function makeOp(a) {
    const p = String(a.name).split(' ');
    return { id: a.id, name: a.name, avatar: AVATARS[Number(String(a.id).replace(/\D/g, '')) % AVATARS.length], team: a.team, baseTeam: a.team, skill: 1, since: a.since, isNew: true, first: p[0], short: p[0] + ' ' + (p[1] || '').charAt(0) + '.' };
  }
  function applyRoster() {
    if (DEPT) return; // у спільному відділі склад і команди — з акаунтів (Адмін → Акаунти)
    OPERATORS.forEach(function (o) { if (!o.baseTeam) o.baseTeam = o.team; });
    S.roster.add.forEach(function (a) { if (!OP_BY_ID[a.id]) { const o = makeOp(a); OPERATORS.push(o); OP_BY_ID[o.id] = o; } });
    Object.keys(S.roster.moved).forEach(function (id) { if (OP_BY_ID[id]) OP_BY_ID[id].team = S.roster.moved[id]; });
    Object.keys(S.roster.gone).forEach(function (id) {
      const i = OPERATORS.findIndex(function (o) { return o.id === id; });
      if (i >= 0) OPERATORS.splice(i, 1);
      if (OP_BY_ID[id]) OP_BY_ID[id].gone = S.roster.gone[id].date;
    });
  }
  function absenceOf(opId, date) {
    if (!S || !S.roster) return null;
    return S.roster.absent.find(function (a) { return a.opId === opId && a.from <= date && a.to >= date; }) || null;
  }
  function absences(teamId) {
    return S.roster.absent.filter(function (a) { const o = OP_BY_ID[a.opId]; return a.to >= S.date && o && !o.gone && (!teamId || o.team === teamId); })
      .sort(function (a, b) { return a.from < b.from ? -1 : 1; });
  }
  function rosterDone(text, undo) {
    journal({ kind: 'roster', icon: '👥', text: text, undo: undo });
    initOps(S);
    save(); emit('roster'); emit('change');
  }
  function addOperator(name, teamId, since) {
    if (DEPT) return { ok: false, error: 'У спільному відділі склад змінюється в «Адмін → Акаунти»' };
    if (!can('roster')) return { ok: false, error: 'Немає прав' };
    name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (name.split(' ').length < 2) return { ok: false, error: 'Вкажіть імʼя і прізвище' };
    if (!TEAMS.some(function (t) { return t.id === teamId; })) return { ok: false, error: 'Оберіть команду' };
    const a = { id: 'n' + S.seq++, name: name, team: teamId, since: since || S.date };
    S.roster.add.push(a);
    const o = makeOp(a);
    OPERATORS.push(o); OP_BY_ID[o.id] = o;
    initOps(S);
    rosterDone('Новий оператор: ' + name + ' · ' + TEAMS.find(function (t) { return t.id === teamId; }).name + ' з ' + fmtDate(a.since, { weekday: false }), { type: 'roster', op: 'add', opId: a.id });
    return { ok: true, op: o };
  }
  function removeOperator(opId, silent) {
    if (DEPT) return { ok: false, error: 'У спільному відділі склад змінюється в «Адмін → Акаунти»' };
    const o = OP_BY_ID[opId];
    if (!o || o.isMe || o.gone) return { ok: false, error: 'Цього оператора не можна звільнити' };
    if (!silent && !can('roster')) return { ok: false, error: 'Немає прав' };
    S.roster.gone[opId] = { date: S.date, team: o.team };
    o.gone = S.date;
    const i = OPERATORS.indexOf(o);
    if (i >= 0) OPERATORS.splice(i, 1);
    delete S.roles[opId];
    if (!silent) rosterDone(o.name + ': звільнено з ' + fmtDate(S.date, { weekday: false }), { type: 'roster', op: 'gone', opId: opId });
    return { ok: true };
  }
  function restoreOperator(opId) {
    if (DEPT) return { ok: false, error: 'У спільному відділі склад змінюється в «Адмін → Акаунти»' };
    const o = OP_BY_ID[opId];
    if (!o || !S.roster.gone[opId]) return false;
    delete S.roster.gone[opId];
    delete o.gone;
    if (OPERATORS.indexOf(o) < 0) OPERATORS.push(o);
    return true;
  }
  // Переведення: бали сезону переходять разом із людиною
  function moveOperator(opId, teamId, silent) {
    if (DEPT) return { ok: false, error: 'У спільному відділі склад змінюється в «Адмін → Акаунти»' };
    const o = OP_BY_ID[opId];
    if (!o || o.isMe || o.gone || o.team === teamId || !S.teams[teamId]) return { ok: false, error: 'Перевести не можна' };
    if (!silent && !can('roster')) return { ok: false, error: 'Немає прав' };
    const from = o.team, pts = S.ops[opId].pts;
    S.teams[from].pts -= pts; S.teams[teamId].pts += pts;
    o.team = teamId;
    if (teamId === o.baseTeam) delete S.roster.moved[opId]; else S.roster.moved[opId] = teamId;
    if (!silent) {
      checkCheckpoints(teamId, false);
      rosterDone(o.name + ': ' + TEAMS.find(function (t) { return t.id === from; }).name + ' → ' + TEAMS.find(function (t) { return t.id === teamId; }).name + ' (бали сезону переходять разом)', { type: 'roster', op: 'move', opId: opId, from: from });
    }
    return { ok: true };
  }
  function setAbsence(opId, from, to, kind) {
    const o = OP_BY_ID[opId];
    if (!o || o.gone) return { ok: false, error: 'Немає такого оператора' };
    if (!can('roster')) return { ok: false, error: 'Немає прав' };
    if (!from || !to || to < from) return { ok: false, error: 'Перевірте дати' };
    const a = { id: 'a' + S.seq++, opId: opId, from: from, to: to, kind: ABSENCE[kind] ? kind : 'vacation' };
    S.roster.absent.push(a);
    if (S.roster.absent.length > 200) S.roster.absent.shift();
    rosterDone(o.name + ': ' + ABSENCE[a.kind].toLowerCase() + ' ' + fmtDate(from, { weekday: false }) + ' – ' + fmtDate(to, { weekday: false }), { type: 'roster', op: 'absent', aid: a.id });
    return { ok: true, absence: a };
  }
  function removeAbsence(aid) {
    const i = S.roster.absent.findIndex(function (a) { return a.id === aid; });
    if (i < 0 || !can('roster')) return false;
    const a = S.roster.absent[i];
    S.roster.absent.splice(i, 1);
    const o = OP_BY_ID[a.opId];
    rosterDone((o ? o.name : '') + ': ' + ABSENCE[a.kind].toLowerCase() + ' скасовано', null);
    return true;
  }
  function rosterUndo(u) {
    if (u.op === 'add') {
      const o = OP_BY_ID[u.opId];
      if (!o) return false;
      if (S.ops[u.opId] && S.ops[u.opId].worked > 0) return removeOperator(u.opId, true).ok; // уже працював — звільняємо
      S.roster.add = S.roster.add.filter(function (a) { return a.id !== u.opId; });
      const i = OPERATORS.indexOf(o);
      if (i >= 0) OPERATORS.splice(i, 1);
      delete OP_BY_ID[u.opId]; delete S.ops[u.opId];
    } else if (u.op === 'gone') {
      if (!restoreOperator(u.opId)) return false;
    } else if (u.op === 'move') {
      if (!moveOperator(u.opId, u.from, true).ok) return false;
    } else if (u.op === 'absent') {
      S.roster.absent = S.roster.absent.filter(function (a) { return a.id !== u.aid; });
    } else return false;
    emit('roster');
    return true;
  }

  /* ---------- Налаштування ядра ---------- */
  // У звичайних списках призів «бали» не показуємо — вони лише для нагород експедиції
  const PRIZE_OPTS = ['none'].concat(Object.keys(PRIZES).filter(function (id) { return id !== 'points'; }));
  const EXP_REWARD_OPTS = ['none', 'points', 'meeting'].concat(Object.keys(PRIZES).filter(function (id) { return id !== 'points' && id !== 'meeting'; }));
  function prizeOpts(list) { return list.map(function (id) { return [id, id === 'none' ? 'Без нагороди' : PRIZES[id].title]; }); }
  const BREAK_OPTS = prizeOpts(['none', 'break10', 'break15', 'break20', 'break30', 'break45', 'break60']);
  const TIME_OPTS = (function () {
    const out = [];
    for (let h = 8; h <= 22; h++) ['00', '30'].forEach(function (m) { const t = (h < 10 ? '0' : '') + h + ':' + m; out.push([t, t]); });
    return out;
  })();
  const DEF_CP = CHECKPOINTS.map(function (c) { return { id: c.id, pct: c.pct, reward: c.reward ? Object.assign({}, c.reward) : null }; });
  function rewardText(prizeId, scope, cpId, amount) {
    const p = PRIZES[prizeId];
    if (!p) return '';
    const who = scope === 'top3' ? '3 найкращим команди' : 'кожному';
    if (p.kind === 'points') return '+' + V.fmt(amount || 0) + ' Point ' + who;
    if (p.kind === 'team') return p.title;
    if (p.minutes) return '+' + p.minutes + ' хв до перерви ' + who;
    if (p.kind === 'status') return p.title + (cpId === 'saturn' ? ' і Монумент сезону в кожному місті' : '');
    return p.title + ' — ' + who;
  }
  defineSettings({
    id: 'points', title: 'Бали', icon: 'coins', order: 10, sub: 'Множники з Excel, подяки, ліміти, подарунки',
    groups: [
      { title: 'Бали з Excel', note: 'Бали з таблиці множаться на це число. Активаторам (вони технічно отримують більше) — спершу на свій множник.', fields: [
        { key: 'points.importMult', label: 'Множник балів', hint: '4,94 у таблиці × 10 = 49 балів', type: 'mult', def: 10, min: 1, max: 100, step: 1 },
        { key: 'points.activatorMult', label: 'Множник активатора', hint: 'спершу × це, потім × множник балів', type: 'mult', def: 0.65, min: 0.1, max: 2, step: 0.05 },
      ] },
      { title: 'Подяки керівника', fields: [
        { key: 'kudos.max', label: 'Подяк на день', type: 'int', def: 3, min: 0, max: 15, step: 1 },
        { key: 'kudos.point', label: 'Point за подяку', type: 'int', def: 10, min: 0, max: 200, step: 5, unit: 'Point' },
      ] },
      { title: 'Ручні нарахування', note: 'Керівник команди може нарахувати чи списати людині не більше за місяць. Адмін — без ліміту.', fields: [
        { key: 'points.manual', label: 'Ліміт керівника на людину', type: 'int', def: 300, min: 0, max: 5000, step: 50, unit: 'Point' },
      ] },
      { title: 'Подарунки між операторами', note: 'Подаровані Point не рахуються в рейтинг — лише в баланс.', fields: [
        { key: 'gifts.on', label: 'Дозволити подарунки', type: 'bool', def: true },
        { key: 'gifts.min', label: 'Мінімальний подарунок', type: 'int', def: 10, min: 1, max: 100, step: 5, unit: 'Point' },
        { key: 'gifts.day', label: 'Подарувати за день — до', type: 'int', def: 100, min: 10, max: 1000, step: 10, unit: 'Point' },
        { key: 'gifts.month', label: 'Отримати за місяць — до', type: 'int', def: 300, min: 10, max: 5000, step: 50, unit: 'Point' },
        { key: 'gifts.team', label: 'Лише своїй команді', type: 'bool', def: false },
      ] },
    ],
    validate: function (get) {

      if (get('gifts.day') < get('gifts.min') || get('gifts.month') < get('gifts.min')) return 'Ліміти подарунків мають бути не менші за мінімальний подарунок';
      return null;
    },
    apply: function (c) {

    },
  });
  defineSettings({
    id: 'expedition', title: 'Експедиція', icon: 'rocket', order: 40, sub: 'Мета команд, планети, нагороди, квест дня',
    groups: [
      { title: 'Мета', fields: [
        { key: 'exp.goal', label: 'Мета команди на людину', hint: 'за місяць; новачкам — пропорційно дням', type: 'int', def: ECON.GOAL_PER_MEMBER, min: 500, max: 10000, step: 50, unit: 'Point' },
        { key: 'exp.dept', label: 'Мета відділу на людину', type: 'int', def: ECON.DEPT_GOAL_PER_MEMBER, min: 500, max: 10000, step: 50, unit: 'Point' },
        { key: 'exp.quest', label: 'Квест дня', hint: 'бонус команді за виконане завдання дня', type: 'int', def: 1, min: 0, max: 5, step: 1, unit: '%' },
      ] },
      { title: 'Планети — % мети', fields: CHECKPOINTS.filter(function (c) { return c.pct > 0; }).map(function (c) {
        return { key: 'exp.cp.' + c.id, label: c.icon + ' ' + c.name, short: c.name, type: 'int', def: c.pct, min: 1, max: 150, step: 1, unit: '%' };
      }) },
      { title: 'Нагороди планет', fold: true, fields: CHECKPOINTS.filter(function (c) { return c.pct > 0; }).reduce(function (a, c) {
        a.push({ key: 'exp.rw.' + c.id, label: c.icon + ' ' + c.name, short: 'Нагорода «' + c.name + '»', type: 'prize', def: c.reward ? c.reward.prize : 'none', options: prizeOpts(EXP_REWARD_OPTS) });
        a.push({ key: 'exp.pts.' + c.id, label: 'Скільки балів', short: 'Бали («' + c.name + '»)', hint: 'якщо нагорода — «Бали (Point)»', type: 'int', def: c.reward && c.reward.amount ? c.reward.amount : 100, min: 5, max: 5000, step: 5, unit: 'Point' });
        a.push({ key: 'exp.sc.' + c.id, label: 'Кому', short: 'Кому («' + c.name + '»)', hint: 'для «Зустріч групи» — уся команда', type: 'select', def: c.reward && c.reward.scope !== 'team' ? c.reward.scope : 'all', options: [['all', 'Кожному'], ['top3', 'Топ-3 команди']] });
        return a;
      }, []) },
    ],
    validate: function (get) {
      let prev = 0;
      const cps = CHECKPOINTS.filter(function (c) { return c.pct > 0; });
      for (let i = 0; i < cps.length; i++) {
        const v = get('exp.cp.' + cps[i].id);
        if (v <= prev) return 'Планети мають іти по зростанню: «' + cps[i].name + '» має бути більше ' + prev + '%';
        prev = v;
      }
      return null;
    },
    apply: function (c) {
      ECON.GOAL_PER_MEMBER = c('exp.goal');
      ECON.DEPT_GOAL_PER_MEMBER = c('exp.dept');
      CHECKPOINTS.forEach(function (cp) {
        if (cp.pct === 0 && cp.id === 'orbit') return;
        const d = DEF_CP.find(function (x) { return x.id === cp.id; });
        cp.pct = c('exp.cp.' + cp.id);
        const pr = c('exp.rw.' + cp.id), sc = c('exp.sc.' + cp.id), amt = c('exp.pts.' + cp.id);
        const kind = PRIZES[pr] ? PRIZES[pr].kind : '';
        if (pr === 'none' || !PRIZES[pr]) cp.reward = null;
        else cp.reward = { prize: pr, scope: kind === 'team' ? 'team' : sc, amount: kind === 'points' ? amt : undefined, text: rewardText(pr, sc, cp.id, amt) };
      });
    },
  });
  defineSettings({
    id: 'prizes', title: 'Призи', icon: 'gift', order: 50, sub: 'Ліміт перерв на день, строк дії',
    groups: [
      { title: 'Перерви-призи', note: 'Щоб лінія не просідала: керівник обирає день використання, і на день є ліміт хвилин.', fields: [
        { key: 'prizes.breakCap', label: 'На день для команди — до', hint: '0 — без ліміту', type: 'int', def: 60, min: 0, max: 600, step: 15, unit: 'хв' },
        { key: 'prizes.valid', label: 'Строк дії погодженого призу', hint: '0 — безстроково', type: 'int', def: 14, min: 0, max: 60, step: 1, unit: 'днів' },
      ] },
    ],
  });
  defineSettings({
    id: 'schedule', title: 'Розклад', icon: 'clock', order: 60, sub: 'Вікно внесення, нагадування, свята',
    groups: [
      { title: 'Внесення даних', fields: [
        { key: 'schedule.from', label: 'Внесення з', type: 'time', def: '14:00', options: TIME_OPTS },
        { key: 'schedule.to', label: 'Внесення до', type: 'time', def: '18:00', options: TIME_OPTS },
        { key: 'schedule.remind', label: 'Нагадати керівнику о', type: 'time', def: '17:00', options: TIME_OPTS },
        { key: 'schedule.close', label: 'День і сезон закриваються о', hint: 'лоти аукціону — у свій час (Аукціон → Завершення лотів)', type: 'time', def: '18:30', options: TIME_OPTS },
      ] },
      { title: 'Святкові дні', note: 'У свято дані не вносять, серії не згорають.', fields: [
        { key: 'schedule.holidays', label: 'Свята', type: 'dates', def: [] },
      ] },
    ],
    validate: function (get) {
      if (get('schedule.from') >= get('schedule.to')) return 'Початок внесення має бути раніше за кінець';
      if (get('schedule.remind') < get('schedule.from') || get('schedule.remind') > get('schedule.to')) return 'Нагадування — у межах вікна внесення';
      if (get('schedule.close') < get('schedule.to')) return 'День має закриватися не раніше, ніж закінчується внесення';
      return null;
    },
  });
  defineSettings({
    id: 'season', title: 'Сезон', icon: 'flag', order: 70, sub: 'Скидання 1-го числа, нагороди міста, тема',
    groups: [
      { title: 'Кінець місяця', fields: [
        { key: 'season.warn', label: 'Попереджати операторів за', hint: 'що Point згорять', type: 'int', def: 3, min: 0, max: 10, step: 1, unit: 'днів' },
      ] },
      { title: 'Нагорода за стадію міста', note: 'Дається в кінці місяця — тож будувати є сенс до останнього дня.', fields: [
        { key: 'season.stage1', label: '🏘️ Містечко', short: 'Нагорода: Містечко', type: 'prize', def: 'break10', options: BREAK_OPTS },
        { key: 'season.stage2', label: '🏙️ Місто', short: 'Нагорода: Місто', type: 'prize', def: 'break15', options: BREAK_OPTS },
        { key: 'season.stage3', label: '🌆 Мегаполіс', short: 'Нагорода: Мегаполіс', type: 'prize', def: 'break20', options: BREAK_OPTS },
      ] },
      { title: 'Оформлення', fields: [
        { key: 'season.theme', label: 'Тема для всіх', type: 'select', def: window.VPDK_DEFAULT_THEME === 'classic' ? 'classic' : 'newyear', options: [['newyear', '🎄 Новорічна'], ['classic', 'Звичайна']] },
      ] },
    ],
  });

  /* ---------- Стан модулів ---------- */
  // const st = Colony.mod('city', () => ({ ...початковий стан... }));  — повертає S.modules.city (створює, якщо нема)
  function mod(name, defaults) {
    if (!S.modules[name]) S.modules[name] = typeof defaults === 'function' ? defaults() : (defaults || {});
    return S.modules[name];
  }

  /* ---------- Реєстр розділів (вкладок) ----------
     Мобільна оболонка (app.js) показує розділи в нижньому меню (максимум 5 на роль).
     Colony.registerView({
       id: 'city', title: 'Місто', icon: '🏙️', order: 30,
       svg: 'city',                    // назва SVG-іконки з Colony.ui.icon() для нижнього меню (інакше — emoji icon)
       tab: 'Місто',                   // коротка підпис у нижньому меню (≤ 10 символів), за замовчуванням title
       roles: ['operator'],            // у яких ролях розділ доступний (Colony.openTab)
       tabRoles: ['operator'],         // у яких ролях розділ є в нижньому меню (за замовчуванням = roles)
       init(ctx) {},                   // один раз після завантаження стану; ctx.fresh — новий демо-стан
       mount(el) {},                   // один раз, коли вкладку вперше відкрито; el — контейнер <section>
       show() {}, hide() {},           // при кожному відкритті / закритті вкладки
       badge() { return 3 | '!' | null } // бейдж на вкладці (необов'язково)
     }) */
  const views = [];
  function registerView(v) { views.push(v); views.sort(function (a, b) { return (a.order || 50) - (b.order || 50); }); }

  /* ---------- Старт ---------- */
  function boot() {
    let fresh = false;
    const saved = STORE.data;
    if (saved && saved.v === 1 && saved.ops && saved.date) {
      S = saved;
      ensureFields(S);
      applyRoster();
      initOps(S);
      applySettings();
      if (!DEPT && !S.feed.some(function (f) { return f.kind === 'activity'; })) seedActivity();
    } else {
      fresh = true;
      S = freshState();
      ensureFields(S);
      applyRoster();
      initOps(S);
      applySettings();
      if (DEPT) {
        // Новий спільний відділ: перша «нова версія» — Point не згорають у найближче скидання (листопад 2026)
        S.keepCoinsFor = '2026-11';
        S.actor = 'me';
      } else {
        // Історія сезону: дані з 1 листопада по 15 листопада вже внесені
        for (let d = monthStart(START_DATE); d <= addDays(START_DATE, -2); d = addDays(d, 1)) if (isSlot(d)) enterDay(d, null, 0, { silent: true });
        seedFeed();
        seedActivity();
        seedRequests();
      }
    }
    STORE.data = S;
    views.forEach(function (v) { if (v.init) { try { v.init({ fresh: fresh }); } catch (e) { console.error('[Colony] init error', v.id, e); } } });
    save();
    return { fresh: fresh };
  }
  function seedFeed() {
    const r = V.rng('seed-feed');
    const cp = function (id) { return CHECKPOINTS.find(function (c) { return c.id === id; }); };
    const items = [
      ['🌙', '🦅 ТМ6 досягли: Місяць → +10 хв до перерви кожному', 'sokoly', 'checkpoint', null, 'Команда долетіла до «Місяць»', cp('moon').pct + '%'],
      ['🛰️', '🐺 ТМ1 досягли: Станція Альфа', 'vovky', 'checkpoint', null, 'Команда долетіла до «Станція Альфа»', cp('alpha').pct + '%'],
      ['🛰️', '🦅 ТМ6 досягли: Станція Альфа → +15 хв до перерви кожному', 'sokoly', 'checkpoint', null, 'Команда долетіла до «Станція Альфа»', cp('alpha').pct + '%'],
    ];
    items.forEach(function (it, i) {
      S.feed.push({ id: 'f' + S.seq++, icon: it[0], text: it[1], date: addDays(START_DATE, -3 - i * 2), at: Date.now() - (i + 1) * 3600e3 * (2 + r() * 6), team: it[2], kind: it[3], opId: it[4], act: it[5], val: it[6], title: null });
    });
  }
  // Нагороди за чекпоінти, пройдені в історії: перша вже погоджена, друга чекає керівника
  function seedRequests() {
    const done = S.teams[MY_TEAM].passed.filter(function (id) { return id !== 'orbit'; });
    done.forEach(function (id, i) {
      const cp = CHECKPOINTS.find(function (c) { return c.id === id; });
      if (!cp.reward || ['status', 'points', 'team'].indexOf(PRIZES[cp.reward.prize].kind) >= 0 || cp.reward.scope !== 'all') return;
      const req = requestPrize('me', cp.reward.prize, { source: 'team', note: 'Нагорода команди: ' + cp.name, silent: true });
      req.date = addDays(START_DATE, -6 + i * 3);
      if (i < done.length - 1) { req.status = 'approved'; req.resolvedDate = addDays(req.date, 1); }
    });
    botRequests('seed-' + START_DATE);
  }
  function reset() {
    resetting = true; STORE.clear();
    Promise.all(resetHooks.map(function (fn) { try { return fn(); } catch (e) { return null; } }))
      .catch(function () { /* ignore */ }).then(function () { location.reload(); });
  }

  /* ---------- Публічний API ---------- */
  window.Colony = {
    // дані
    ECON: ECON, TEAMS: TEAMS, get MY_TEAM() { return MY_TEAM; }, OPERATORS: OPERATORS, PRIZES: PRIZES, CHECKPOINTS: CHECKPOINTS,
    // спільний відділ
    useDept: useDept, isDept: isDept, isPhantom: isPhantom, setMyTeam: setMyTeam, isStaff: function (id) { const o = OP_BY_ID[id || 'me']; return !!(o && o.staff); }, setOpHook: setOpHook, catchUp: catchUp, closeDay: closeDay,
    observeNew: observeNew, notifyOp: notifyOp, importPoints: importPoints, previewImport: previewImport, matchName: matchName, rememberName: rememberName,
    normName: normName, lastImport: lastImport, imports: imports, rangeText: rangeText, rawToPts: rawToPts, importRecord: importRecord, slots: slots, slotDone: slotDone, slotInfo: slotInfo, pendingSlots: pendingSlots, slotStatus: slotStatus, isSlot: isSlot, canEnterSlot: canEnterSlot, SLOT_WD: SLOT_WD, teamDay: teamDay, teamDayStatus: teamDayStatus, submitTeamDay: submitTeamDay, forceTeamDay: forceTeamDay, takeMail: takeMail, migrateLegacy: migrateLegacy, cityIncome: cityIncome,
    dept: function () { return DEPT; },
    op: function (id) { return OP_BY_ID[id]; }, me: function () { return OP_BY_ID.me; },
    team: function (id) { return TEAMS.find(function (t) { return t.id === id; }); },
    myTeam: function () { return TEAMS.find(function (t) { return t.id === MY_TEAM; }); },
    teamMembers: teamMembers,
    // стан
    get state() { return S; },
    save: save, reset: reset, boot: boot, mod: mod,
    ready: ready, setGate: setGate, preload: preload, onSave: onSave, onReset: onReset, setMeName: setMeName,
    // події
    on: on, emit: emit,
    // дати
    today: today, yesterday: yesterday, fmtDate: fmtDate, addDays: addDays, diffDays: diffDays, weekday: weekday,
    monthKey: monthKey, monthEnd: monthEnd, seasonName: seasonName,
    // день
    isEntered: isEntered, day: day, lastDays: lastDays, previewDay: previewDay, enterDay: enterDay, autoEnter: autoEnter,
    amendDay: amendDay, canAmend: canAmend, lastEnteredDate: lastEnteredDate,
    nextDay: nextDay, genIssues: genIssues, calcPoints: calcPoints, streakMult: streakMult, addSummaryLine: addSummaryLine,
    // команди
    teamGoal: teamGoal, teamPoints: teamPoints, teamPct: teamPct, passed: passed, nextCheckpoint: nextCheckpoint,
    teamRanking: teamRanking, teamRankingOps: teamRankingOps, departmentPct: departmentPct, addTeamPoints: addTeamPoints,
    setCheckpointRewardResolver: setCheckpointRewardResolver, rewardFor: rewardFor,
    // оператори
    opState: opState, coins: coins, available: available, addCoins: addCoins, spendCoins: spendCoins, setReserved: setReserved,
    ranking: ranking, rankOf: rankOf, leaderboard: leaderboard, level: level, isElite: isElite, eliteIds: eliteIds, eliteGap: eliteGap, access: access, avgEff: avgEff,
    // призи
    requestPrize: requestPrize, requests: requests, resolveRequest: resolveRequest,
    markUsed: markUsed, setUseDate: setUseDate, reqState: reqState, breakLoad: breakLoad,
    // стрічка
    addFeed: addFeed, feed: feed,
    // роль і розділи
    role: role, setRole: setRole, registerView: registerView, views: views,
    // кабінет: ролі, права, журнал
    ROLE_NAMES: ROLE_NAMES, roleOf: roleOf, rolesList: rolesList, setRoleOf: setRoleOf, rights: rights, can: can,
    journal: journalList, undoJournal: undoJournal, canUndo: canUndo,
    // налаштування
    defineSettings: defineSettings, settings: function () { return SETTINGS.slice(); }, cfg: cfg, cfgField: cfgField,
    isDefault: isDefault, setCfg: setCfg, fmtCfg: fmtCfg,
    // склад команд
    ABSENCE: ABSENCE, addOperator: addOperator, removeOperator: removeOperator, moveOperator: moveOperator,
    setAbsence: setAbsence, removeAbsence: removeAbsence, absenceOf: absenceOf, absences: absences, memberWeight: memberWeight,
    // ручні зміни, подарунки, повідомлення
    adjustCoins: adjustCoins, adjustTeam: adjustTeam, manualUsed: manualUsed, manualLeft: manualLeft,
    giftCoins: giftCoins, giftStats: giftStats, giftRules: giftRules, canGiftTo: canGiftTo, gifts: gifts, takeNotices: takeNotices,
    thankCity: thankCity, thankCheck: thankCheck, thanksOf: thanksOf, thanksAmount: thanksAmount, THANKS_DAY: THANKS_DAY,
    SPEND_CATS: SPEND_CATS, trackView: trackView, takeVisits: takeVisits, putBackVisits: putBackVisits, localVisits: localVisits,
    notifyMe: notifyMe, inbox: inboxList, inboxUnread: inboxUnread, inboxReadAll: inboxReadAll,
    // сезон, свята, пропущені дні
    seasonReset: seasonReset, finishSeasonNow: finishSeasonNow, isHoliday: isHoliday, missedDays: missedDays, amendableDays: amendableDays,
    takeRecap: function () { const r = S.pendingRecap; if (r) { S.pendingRecap = null; save(); } return r; },
    trophies: function () { return S.trophies.slice(); },
    // формат
    fmt1: fmt1, pct: pct,
  };
})();
