/* ==========================================================
   VPDK BONUS 2.0 («Колонія») — модуль «Місто». Один простий екран.
   Префікс класів: ct-   Стан: Colony.mod('city')  (щомісяця — з нуля, див. 'season:end')

   ДЛЯ ОПЕРАТОРА — ТРИ ПРАВИЛА
   1. Будуєте будівлі за Point (кнопка «БУДУВАТИ» або «+» на мапі).
   2. Дохідні будівлі платять за кожен робочий день з балами (дні з таблиці Excel).
      Дохід нараховується, коли керівник завантажує таблицю ('day:entered').
   3. Кавʼярня й Парк дають додаткову перерву: запит погоджує керівник, повтор — через N днів (30 / 20 / 15).

   БАЛАНС (грудень 2026): середній оператор — 1300 балів за місяць (поганий — 900, топ — 1700).
   • Усе місто (усі будівлі на макс. рівні) ≈ 1315 Point — такий гравець збудує його до ~20 числа.
   • Дохід міста — до 40% власних балів (city.cap): разом з експедицією ≈ 2000 Point за місяць, не більше.

   ЗАПОБІЖНИКИ ІНФЛЯЦІЇ
   • дохід міста за нарахування ≤ 40% Point, які оператор заробив сам (INCOME_CAP);
   • кожна наступна копія дохідної будівлі дорожча на 30% (COPY_MARKUP); ліміти копій;
   • кулдауни бонусних будівель.

   ЗВʼЯЗКИ
   • Нові будівлі відкриває командна експедиція: CHECKPOINTS[].unlocks (у кожному сезоні знову).
   • «Сатурн» → Монумент сезону: зʼявляється в каталозі як безкоштовний подарунок.
   • Стадії: Село → Містечко → Місто → Мегаполіс (12 → 24 → 36 → 48 ділянок, дохід +0/5/10/15%).
   • Наприкінці місяця (сезону) — нагорода за стадію міста (налаштування «Сезон»), потім місто з нуля.
   • Ціни, дохід, ліміти, перерви, стадії й відкриття будівель змінює адмін (Colony.defineSettings нижче).

   МАПА (v5): живе ізометричне містечко (SCENE) — вулиці, тротуари, переходи, кільце з фонтаном,
   площа, сквер біля річки; авто, автобус, трамвай, люди, пес, човен; день / вечір / ніч за годинником.
   48 ділянок стоять уздовж вулиць (різний розмір, двері — до вулиці); по 12 на район стадії.
   Ділянки відкриваються по порядку індексу (0…47) — v4 (сітка 4×12) переходить «слот → ділянка» без змін,
   старші мапи (6×8 «від центру», 6×5) — спершу у порядок v4.

   ІЛЮСТРАЦІЇ: власні SVG (мʼяка ізометрія) для кожної будівлі й рівня — ART(type, lvl, ctx).
   Colony.city.art(type, lvl) — та сама ілюстрація для інших модулів.

   Старі поля збереженого стану (щастя, фестивалі, колекції, сусіди, замовлення, інвентар,
   вкладки) ігноруються; старий «інвентар» стає безкоштовними подарунками в каталозі.
   ========================================================== */
(function () {
  'use strict';
  const V = window.VPDK;
  const C = window.Colony;
  if (!V || !C) return;
  const esc = V.esc, fmt = V.fmt, plural = V.plural;

  function ui() { return C.ui || {}; }
  function I(name, size) { const u = ui(); return u.icon ? u.icon(name, size) : ''; }
  function coinIco() { const u = ui(); return u.coin ? u.coin(true) : ''; }
  function haptic(p) { const u = ui(); if (u.haptic) u.haptic(p); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function num(v, d) { const n = Number(v); return isFinite(n) ? n : d; }
  function reducedMotion() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function P(n) { return fmt(n) + ' Point'; }
  function daysWord(n) { return n + ' ' + plural(n, 'день', 'дні', 'днів'); }

  /* ==========================================================
     МАПА: 48 ділянок; кожна стадія відкриває 12 нових (район сцени).
     ========================================================== */
  const PLOTS = 48;

  /* ---------- Стадії ---------- */
  const STAGES = [
    { name: 'Село',      icon: '🛖', dev: 0,   plots: 12, bonus: 0,    perks: ['12 ділянок біля перехрестя'] },
    { name: 'Містечко',  icon: '🏘️', dev: 30,  plots: 24, bonus: 0.05, perks: ['+12 ділянок і кільце з фонтаном', 'Дохід міста +5%', 'Більше авто й людей'] },
    { name: 'Місто',     icon: '🏙️', dev: 75,  plots: 36, bonus: 0.10, perks: ['+12 ділянок', 'Дохід міста +10%', 'Можна будувати Хмарочос', 'Автобус'] },
    { name: 'Мегаполіс', icon: '🌆', dev: 160, plots: 48, bonus: 0.15, perks: ['Уся мапа — 48 ділянок', 'Дохід міста +15%', 'Трамвай', 'Разово: +15 хв до перерви'] },
  ];
  function stageOfDev(dev) { let s = 0; STAGES.forEach(function (x, i) { if (dev >= x.dev) s = i; }); return s; }
  function stageMult(stage) { return 1 + STAGES[stage].bonus; }
  function plotOpen(idx, stage) { return idx < STAGES[stage].plots; }
  function stageForPlot(idx) { const i = STAGES.findIndex(function (s) { return idx < s.plots; }); return STAGES[i < 0 ? 3 : i]; }

  /* ==========================================================
     БУДІВЛІ.  kind: income (ДОХІД) | bonus (ПЕРЕРВИ) | decor (ПРИКРАСИ)
     cost[i] — будівництво (i=0) і покращення до рівня i+1; inc / dev — на рівні i+1.
     dev — «розвиток»: рахується в стадію міста.  ids збігаються з CHECKPOINTS[].unlocks.
     gift — лише подарунок (не купується); legacy — лише для старих міст (не в каталозі).
     icons — емодзі лише для тексту (тости, підсумок дня); на екрані — SVG-ілюстрації.
     ========================================================== */
  const B = {
    house:       { name: 'Будинок',      kind: 'income', icons: ['🏠', '🏡', '🏘️'], max: 2, cost: [15, 15, 20], inc: [1, 2, 3], dev: [2, 3, 4],  ground: 'yard', lit: true },
    garden:      { name: 'Сад',          kind: 'income', icons: ['🌱', '🌻', '🍎'], max: 2, cost: [20, 20, 25], inc: [1, 2, 3], dev: [2, 3, 5],  ground: 'soil' },
    workshop:    { name: 'Майстерня',    kind: 'income', icons: ['🛠️', '🏭', '🏭'], max: 1, cost: [30, 25, 35], inc: [1, 2, 3], dev: [3, 5, 6],  ground: 'yard', lit: true },
    market:      { name: 'Ринок',        kind: 'income', icons: ['🏪', '🛍️', '🏬'], max: 1, cost: [40, 30, 40], inc: [2, 3, 4], dev: [4, 6, 8],  ground: 'plaza', lit: true },
    greenhouse:  { name: 'Теплиця',      kind: 'income', icons: ['🌿', '🍅', '🍓'], max: 1, cost: [45, 35, 50], inc: [2, 3, 5], dev: [5, 7, 9],  ground: 'soil' },
    mine:        { name: 'Шахта',        kind: 'income', icons: ['⛏️', '⛰️', '💎'], max: 1, cost: [50, 40, 55], inc: [2, 4, 5], dev: [5, 8, 10], ground: 'rock' },
    cafe:        { name: 'Кавʼярня',     kind: 'bonus', icons: ['☕', '🥐', '🍰'], max: 1, cost: [25, 25, 35], dev: [3, 6, 9], ground: 'plaza', lit: true,
                   bonus: [{ prize: 'break10', cd: 30 }, { prize: 'break10', cd: 20 }, { prize: 'break10', cd: 15 }] },
    park:        { name: 'Парк',         kind: 'bonus', icons: ['🏕️', '🏞️', '🎡'], max: 1, cost: [35, 35, 45], dev: [4, 7, 10], ground: 'park',
                   bonus: [{ prize: 'break15', cd: 30 }, { prize: 'break15', cd: 20 }, { prize: 'break15', cd: 15 }] },
    oak:         { name: 'Дерево',       kind: 'decor', icons: ['🌳'], max: 6, cost: [5],  dev: [3], ground: 'grass' },
    flowers:     { name: 'Клумба',       kind: 'decor', icons: ['🌷'], max: 4, cost: [5],  dev: [3], ground: 'grass' },
    bench:       { name: 'Лавка',        kind: 'decor', icons: ['🪑'], max: 3, cost: [10], dev: [3], ground: 'grass' },
    lantern:     { name: 'Ліхтар',       kind: 'decor', icons: ['🏮'], max: 3, cost: [10], dev: [4], ground: 'grass', lit: true },
    sakura:      { name: 'Сакура',       kind: 'decor', icons: ['🌸'], max: 2, cost: [15], dev: [5], ground: 'grass' },
    windmill:    { name: 'Вітряк',       kind: 'decor', icons: ['🌾'], max: 1, cost: [20], dev: [6], ground: 'grass' },
    fountain:    { name: 'Фонтан',       kind: 'decor', icons: ['⛲'], max: 1, cost: [30], dev: [8], ground: 'plaza' },
    tree:        { name: 'Новорічна ялинка', kind: 'decor', icons: ['🎄'], max: 1, cost: [20], dev: [6], seasonal: [11, 12], ground: 'plaza', lit: true },
    observatory: { name: 'Обсерваторія', kind: 'decor', icons: ['🔭', '📡', '🛰️'], max: 1, cost: [30, 25, 30], dev: [8, 12, 16], ground: 'plaza', lit: true },
    skyscraper:  { name: 'Хмарочос',     kind: 'decor', icons: ['🏢', '🏨', '🏙️'], max: 1, cost: [45, 35, 45], dev: [10, 16, 22], needStage: 2, ground: 'plaza', lit: true },
    monument:    { name: 'Монумент сезону', kind: 'decor', icons: ['🏆'], max: 99, cost: [0], dev: [10], gift: true, ground: 'plaza', lit: true },
    // лише для старих міст (у каталозі їх немає)
    pond:        { name: 'Ставок',       kind: 'decor', icons: ['🦆'], max: 2, cost: [10], dev: [3], ground: 'water', legacy: true },
    statue:      { name: 'Статуя',       kind: 'decor', icons: ['🗿'], max: 2, cost: [15], dev: [4], ground: 'plaza', legacy: true },
    carousel:    { name: 'Карусель',     kind: 'decor', icons: ['🎠'], max: 1, cost: [15], dev: [4], ground: 'plaza', lit: true, legacy: true },
  };
  // Порядок у каталозі
  const ORDER = ['house', 'garden', 'workshop', 'market', 'greenhouse', 'mine', 'cafe', 'park',
    'oak', 'flowers', 'bench', 'lantern', 'sakura', 'windmill', 'fountain', 'tree', 'observatory', 'skyscraper'];
  const FILTERS = [['all', 'Все'], ['income', 'Дохід'], ['bonus', 'Перерви'], ['decor', 'Прикраси']];
  const BONUS_TYPES = ['cafe', 'park'];
  const NAME_IDEAS = ['Затишне', 'Сонячне', 'Нова Колонія', 'Зоряне', 'Калинове'];

  let COPY_MARKUP = 0.3;   // кожна наступна копія дохідної будівлі дорожча на 30%
  let INCOME_CAP = 0.4;    // дохід міста за нарахування ≤ 40% Point, які оператор заробив сам

  function levels(type) { return B[type].cost.length; }
  function glyph(type, lvl) { const ic = B[type].icons; return ic[Math.min(ic.length, lvl || 1) - 1]; }

  /* ==========================================================
     ІЛЮСТРАЦІЇ БУДІВЕЛЬ — власні SVG в одному стилі.
     Мʼяка ізометрія 2:1, світло зліва: ліва стіна світліша, права — темніша,
     пласкі кольори з мʼякими градієнтами, тінь на землі. viewBox 0 0 100 100.
     Рівні 2/3 додають поверх, деталі, вогні, прапорець тощо.
     ART(type, lvl, ctx): ctx — коротка мітка місця (m12 — ділянка, c — каталог, d — шторка…),
     щоб id градієнтів були унікальні в документі. Рядки кешуються (шаблон із «§»).
     Класи всередині SVG: ct-win (вікна, вночі світяться), ct-glo (сяйво), ct-spin (крутиться),
     ct-smk (дим), ct-steam (пара), ct-blink (вогник).
     ========================================================== */
  /* ---------- Час доби: відтінок кольорів сцени ----------
     Кольори сцени пишемо малими літерами (#a1b2c3) — увечері й уночі їх «притемнює» tintStr.
     ВЕЛИКИМИ (#FFD36B) — світло (ліхтарі, фари, сяйво): воно не темніє. */
  const TINT = {
    evening: [0.8, 0.66, 0.74, 22, 8, 40],
    night:   [0.36, 0.42, 0.6, 6, 10, 36],
  };
  function tintRGB(r, g, b, t) {
    const m = TINT[t];
    return [clamp(Math.round(r * m[0] + m[3]), 0, 255), clamp(Math.round(g * m[1] + m[4]), 0, 255), clamp(Math.round(b * m[2] + m[5]), 0, 255)];
  }
  function hx2(n) { return (n < 16 ? '0' : '') + n.toString(16); }
  function tintHex(h, t) {
    let s = h.slice(1);
    if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    const c = tintRGB(parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16), t);
    return '#' + hx2(c[0]) + hx2(c[1]) + hx2(c[2]);
  }
  // Новорічна тема: зелена земля, газони й далекі дерева → сніг (будівлі, люди й авто не змінюються)
  function isWinter() { return !!(C.game && C.game.isNY && C.game.isNY()); }
  function snowStr(str) {
    return str.replace(/#([0-9a-f]{6})(?![0-9a-zA-Z_-])/gi, function (m, h) {
      const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
      if (!(g > r + 10 && g > b + 10)) return m;
      const k = Math.max(0, Math.min(1, ((0.3 * r + 0.59 * g + 0.11 * b) / 255 - 0.25) / 0.55));
      const mix = function (a, c) { return Math.round(a + (c - a) * k); };
      return '#' + hx2(mix(0x9d, 0xf4)) + hx2(mix(0xb3, 0xf8)) + hx2(mix(0xd2, 0xff));
    });
  }
  function tintStr(str, t) {
    if (!TINT[t]) return str;
    return str.replace(/#([0-9a-f]{6}|[0-9a-f]{3})(?![0-9a-zA-Z_-])/g, function (m) { return tintHex(m, t); })
      .replace(/rgba\((\d+),\s*(\d+),\s*(\d+),/g, function (m, r, g, b) { return 'rgba(' + tintRGB(+r, +g, +b, t).join(',') + ','; });
  }

  const ART = (function () {
    const tpl = {};
    // Режим малювання: 'full' — уся ілюстрація; 'occ' — «перекриття» для сцени (без тіней, сяйва й анімованих деталей)
    let MODE = 'full';
    const OCC_SKIP = /\bct-(glo|blink|spin|smk|steam|water|shd)\b/;
    function skip(cls) { return MODE === 'occ' && !!cls && OCC_SKIP.test(cls); }
    function n1(v) { return Math.round(v * 10) / 10; }
    function pp(p) { return n1(p[0]) + ' ' + n1(p[1]); }
    function add(p, d) { return [p[0] + d[0], p[1] + d[1]]; }
    function lift(p, h) { return [p[0], p[1] - h]; }
    function lerp(p, q, t) { return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
    function at2(fill, cls, extra) { return ' fill="' + fill + '"' + (cls ? ' class="' + cls + '"' : '') + (extra || ''); }
    function poly(ps, fill, cls, extra) { return skip(cls) ? '' : '<path d="M' + ps.map(pp).join('L') + 'Z"' + at2(fill, cls, extra) + '/>'; }
    function pathd(d, fill, cls, extra) { return skip(cls) ? '' : '<path d="' + d + '"' + at2(fill, cls, extra) + '/>'; }
    function circ(x, y, r, fill, cls, extra) { return skip(cls) ? '<circle r="0"/>' : '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(r) + '"' + at2(fill, cls, extra) + '/>'; }
    function ell(x, y, rx, ry, fill, cls, extra) { return skip(cls) ? '' : '<ellipse cx="' + n1(x) + '" cy="' + n1(y) + '" rx="' + n1(rx) + '" ry="' + n1(ry) + '"' + at2(fill, cls, extra) + '/>'; }
    function seg(p, q, stroke, w, cls) { return skip(cls) ? '' : '<path d="M' + pp(p) + 'L' + pp(q) + '" fill="none" stroke="' + stroke + '" stroke-width="' + w + '" stroke-linecap="round"' + (cls ? ' class="' + cls + '"' : '') + '/>'; }
    function strokePath(d, stroke, w, cls, extra) { return skip(cls) ? '' : '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"' + (cls ? ' class="' + cls + '"' : '') + (extra || '') + '/>'; }
    function grp(cls, inner) { return skip(cls) ? '' : '<g class="' + cls + '">' + inner + '</g>'; }
    function star(x, y, r, fill, cls) {
      const pts = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
      return poly(pts, fill, cls);
    }

    /* ---------- «Пензель»: збирає градієнти для одного SVG ---------- */
    function Pen(key) { this.key = key; this.defs = ''; this.n = 0; this.memo = {}; }
    Pen.prototype.g = function (kind, c) {
      if (!Array.isArray(c)) return c;
      const k = kind + c.join();
      if (this.memo[k]) return this.memo[k];
      const id = 'ctg-' + this.key + '-' + (this.n++) + '-§';
      const stops = c.map(function (col, i) { return '<stop offset="' + (c.length > 1 ? n1(i / (c.length - 1)) : 0) + '" stop-color="' + col + '"/>'; }).join('');
      this.defs += kind === 'r'
        ? '<radialGradient id="' + id + '" cx=".36" cy=".3" r=".78">' + stops + '</radialGradient>'
        : '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (kind === 'h' ? 1 : 0) + '" y2="' + (kind === 'h' ? 0 : 1) + '">' + stops + '</linearGradient>';
      return (this.memo[k] = 'url(#' + id + ')');
    };
    Pen.prototype.v = function (c) { return this.g('v', c); };
    Pen.prototype.h = function (c) { return this.g('h', c); };
    Pen.prototype.r = function (c) { return this.g('r', c); };
    Pen.prototype.shadow = function (x, y, rx, ry) {
      if (!this.sh) {
        this.sh = 'ctg-' + this.key + '-sh-§';
        this.defs += '<radialGradient id="' + this.sh + '"><stop offset=".5" stop-color="#000" stop-opacity=".45"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>';
      }
      return ell(x, y, rx, ry, 'url(#' + this.sh + ')', 'ct-shd');
    };
    Pen.prototype.glow = function (x, y, r, col) {
      const k = 'glow' + col;
      const C2 = col.toUpperCase();   // світло не притемнюється вночі
      if (!this.memo[k]) {
        const id = 'ctg-' + this.key + '-' + (this.n++) + '-§';
        this.defs += '<radialGradient id="' + id + '"><stop offset="0" stop-color="' + C2 + '" stop-opacity=".95"/><stop offset=".4" stop-color="' + C2 + '" stop-opacity=".4"/><stop offset="1" stop-color="' + C2 + '" stop-opacity="0"/></radialGradient>';
        this.memo[k] = 'url(#' + id + ')';
      }
      return circ(x, y, r, this.memo[k], 'ct-glo');
    };

    /* ---------- Ізометрія ----------
       o = { x, y, a, b, z, h }: (x, y) — центр сліду на землі; a — довжина вздовж «↘», b — вздовж «↙»;
       z — висота основи, h — висота. Видимі стіни: ліва (площина b = max) і права (a = max). */
    function fp(o, z) {
      const bx = o.x - (o.a - o.b) / 2, by = o.y - (o.a + o.b) / 4 - z;
      return { B: [bx, by], R: [bx + o.a, by + o.a / 2], L: [bx - o.b, by + o.b / 2], F: [bx + o.a - o.b, by + (o.a + o.b) / 2] };
    }
    function at(o, ua, ub, z) { const f = fp(o, z || 0); return [f.B[0] + ua - ub, f.B[1] + (ua + ub) / 2]; }
    function onL(o, u, v) { const f = fp(o, o.z || 0); return [f.L[0] + u, f.L[1] + u / 2 - v]; }
    function onR(o, u, v) { const f = fp(o, o.z || 0); return [f.F[0] + u, f.F[1] - u / 2 - v]; }
    function quad(side, o, u0, v0, u1, v1, fill, cls) {
      const f = side === 'L' ? onL : onR;
      return poly([f(o, u0, v0), f(o, u1, v0), f(o, u1, v1), f(o, u0, v1)], fill, cls);
    }
    function box(Pn, o, w, top) {
      const z = o.z || 0, g = fp(o, z), t = fp(o, z + o.h);
      return poly([g.L, g.F, t.F, t.L], Pn.v(w[0])) + poly([g.F, g.R, t.R, t.F], Pn.v(w[1])) +
        (top ? poly([t.B, t.R, t.F, t.L], Pn.v(top)) : '');
    }
    // Двосхилий дах, гребінь уздовж b — фронтон на лівій (освітленій) стіні
    function roofB(Pn, o, rh, rf, w, ov) {
      ov = ov === undefined ? 2.4 : ov;
      const t = fp(o, (o.z || 0) + o.h);
      const ea = [ov, ov / 2 + 1], eb = [-ov, -ov / 2 + 1];
      const N1 = lift(lerp(t.B, t.R, .5), rh), N2 = lift(lerp(t.L, t.F, .5), rh);
      return poly([add(t.B, eb), add(t.L, eb), N2, N1], Pn.v(rf[0])) +
        poly([add(t.L, eb), add(t.F, ea), N2], rf[2]) +
        poly([t.L, t.F, N2], Pn.v(w[0])) +
        poly([add(t.R, ea), add(t.F, ea), N2, N1], Pn.v(rf[1]));
    }
    // Двосхилий дах, гребінь уздовж a — фронтон на правій стіні
    function roofA(Pn, o, rh, rf, w, ov) {
      ov = ov === undefined ? 2.4 : ov;
      const t = fp(o, (o.z || 0) + o.h);
      const ef = [-ov, ov / 2 + 1], ek = [ov, -ov / 2 + 1];
      const M1 = lift(lerp(t.B, t.L, .5), rh), M2 = lift(lerp(t.R, t.F, .5), rh);
      return poly([add(t.B, ek), add(t.R, ek), M2, M1], Pn.v(rf[1])) +
        poly([add(t.F, ef), add(t.R, ek), M2], rf[2]) +
        (w ? poly([t.F, t.R, M2], Pn.v(w[1])) : '') +
        poly([add(t.L, ef), add(t.F, ef), M2, M1], Pn.v(rf[0]));
    }
    // Смугастий навіс-шатро (гребінь уздовж a)
    function tentA(Pn, o, rh, c1, c2, n, ov) {
      ov = ov === undefined ? 2 : ov;
      const t = fp(o, (o.z || 0) + o.h);
      const ef = [-ov, ov / 2 + 1.5], ek = [ov, -ov / 2 + 1.5];
      const M1 = lift(lerp(t.B, t.L, .5), rh), M2 = lift(lerp(t.R, t.F, .5), rh);
      const E1 = add(t.L, ef), E2 = add(t.F, ef), K1 = add(t.B, ek), K2 = add(t.R, ek);
      let s = poly([K1, K2, M2, M1], c2[1]) + poly([E2, K2, M2], c2[1]);
      for (let i = 0; i < n; i++) {
        s += poly([lerp(E1, E2, i / n), lerp(E1, E2, (i + 1) / n), lerp(M1, M2, (i + 1) / n), lerp(M1, M2, i / n)], i % 2 ? c2[0] : c1);
        s += circ(lerp(E1, E2, (i + .5) / n)[0], lerp(E1, E2, (i + .5) / n)[1] + .3, (E2[0] - E1[0]) / n / 2.1, i % 2 ? c2[0] : c1);
      }
      return s;
    }
    // Вальмовий (чотирисхилий) дах
    function roofHip(Pn, o, rh, rf, ov) {
      ov = ov === undefined ? 2 : ov;
      const z = (o.z || 0) + o.h;
      const t = fp({ x: o.x, y: o.y + 1, a: o.a + ov * 2, b: o.b + ov * 2 }, z);
      const A = [o.x, o.y - z - rh];
      return poly([t.B, t.L, A], Pn.v(rf[0])) + poly([t.B, t.R, A], Pn.v(rf[1])) +
        poly([t.L, t.F, A], Pn.v(rf[0])) + poly([t.F, t.R, A], Pn.v(rf[1]));
    }
    // Пласкій дах із парапетом
    function roofFlat(Pn, o, top, inner, k) {
      k = k || 2.6;
      const z = (o.z || 0) + o.h, t = fp(o, z);
      const i = fp({ x: o.x, y: o.y, a: o.a - k * 2, b: o.b - k * 2 }, z - .8);
      return poly([t.B, t.R, t.F, t.L], Pn.v(top)) + poly([i.B, i.R, i.F, i.L], inner);
    }
    // Циліндр і купол (вісь вертикальна; ry = rx / 2)
    function cyl(Pn, x, y, rx, z, h, side, top) {
      const ry = rx / 2, y0 = y - z, y1 = y - z - h;
      return pathd('M' + n1(x - rx) + ' ' + n1(y1) + 'V' + n1(y0) + 'A' + n1(rx) + ' ' + n1(ry) + ' 0 0 0 ' + n1(x + rx) + ' ' + n1(y0) + 'V' + n1(y1) + 'Z', Pn.h(side)) +
        (top ? ell(x, y1, rx, ry, Pn.v(top)) : '');
    }
    function dome(Pn, x, y, rx, z, hd, col) {
      const ry = rx / 2, yb = y - z;
      return pathd('M' + n1(x - rx) + ' ' + n1(yb) + 'A' + n1(rx) + ' ' + n1(hd) + ' 0 0 1 ' + n1(x + rx) + ' ' + n1(yb) + 'A' + n1(rx) + ' ' + n1(ry) + ' 0 0 1 ' + n1(x - rx) + ' ' + n1(yb) + 'Z', Pn.r(col));
    }

    /* ---------- Палітра ---------- */
    const WALL = {
      cream: [['#fff3dc', '#f0d8ae'], ['#d8bb8e', '#c19f72']],
      white: [['#fbfaf7', '#e6e1d8'], ['#c8c1b5', '#aea698']],
      brick: [['#f2946a', '#dc6f48'], ['#bd583c', '#a0452d']],
      wood:  [['#e3a96c', '#c8864a'], ['#a46b3c', '#88552d']],
      stone: [['#ddd8e5', '#c1bbcd'], ['#9d96b0', '#857d98']],
      pink:  [['#ffd0e0', '#ffadc8'], ['#e084a3', '#c86b8a']],
      glass: [['#b2e2ff', '#74b8ec'], ['#4d8fca', '#3b74ab']],
      lilac: [['#d8cbff', '#b6a3f6'], ['#8f7ad8', '#7762be']],
      soil:  [['#94643a', '#7d532f'], ['#61401f', '#50341a']],
      grass: [['#5fae58', '#4c9549'], ['#3d7e3b', '#326a31']],
      metal: [['#dfe5ee', '#b9c2d0'], ['#8d97a9', '#747e91']],
    };
    const ROOF = {
      red:   [['#ff9670', '#f06c48'], ['#d2513a', '#b23e27'], '#5a1f14'],
      teal:  [['#6fe0e4', '#3fbcc6'], ['#2d93a1', '#227785'], '#12464e'],
      slate: [['#9aa0c3', '#787da3'], ['#5c6188', '#4b5071'], '#25273f'],
      brown: [['#c88d60', '#a96d43'], ['#86532f', '#6c4124'], '#38200f'],
      green: [['#8de377', '#62c552'], ['#43a046', '#337f37'], '#1a4a1e'],
      glass: [['rgba(225,250,255,.78)', 'rgba(170,230,255,.6)'], ['rgba(150,210,240,.7)', 'rgba(110,180,225,.6)'], 'rgba(60,110,140,.6)'],
    };
    const GLASS = ['#e6f8ff', '#8fd0f5'];
    const FRAME = 'rgba(38,22,30,.34)';
    const DOOR = ['#97603d', '#6f4228'];
    const LEAF = ['#a8ef8c', '#55b85a', '#2f8a3f'];
    const PINK = ['#ffe2ee', '#ffa6c9', '#e0679a'];
    const TRUNK = ['#a46b45', '#6f4428'];
    const GOLD = ['#fff3b0', '#ffc928', '#d08a00'];
    const SILVER = ['#ffffff', '#cdd5e3', '#7d88a2'];
    const STONE_T = ['#eeebf3', '#d3cddd'];
    const WATER = ['#a8ecff', '#49b1e6', '#2a7fc0'];

    /* ---------- Деталі ---------- */
    function win(Pn, side, o, u, v, w, h) {
      return quad(side, o, u - .9, v - .9, u + w + .9, v + h + .9, FRAME) + quad(side, o, u, v, u + w, v + h, Pn.v(GLASS), 'ct-win');
    }
    function door(Pn, side, o, u, w, h, col) {
      return quad(side, o, u - .9, 0, u + w + .9, h + .9, FRAME) + quad(side, o, u, 0, u + w, h, Pn.v(col || DOOR));
    }
    function garage(Pn, side, o, u, w, h) {
      let s = quad(side, o, u - .9, 0, u + w + .9, h + .9, FRAME) + quad(side, o, u, 0, u + w, h, Pn.v(['#a9b1c2', '#7b8497']));
      for (let k = 1; k < 4; k++) s += quad(side, o, u, h * k / 4 - .35, u + w, h * k / 4 + .35, 'rgba(40,40,60,.35)');
      return s;
    }
    function roundWin(Pn, p, r) { return circ(p[0], p[1], r + .9, FRAME) + circ(p[0], p[1], r, Pn.v(GLASS), 'ct-win'); }
    function gableTop(o, rh, k) { const t = fp(o, (o.z || 0) + o.h); return lift(lerp(t.L, t.F, .5), rh * (k === undefined ? .42 : k)); }
    function gableTopA(o, rh, k) { const t = fp(o, (o.z || 0) + o.h); return lift(lerp(t.R, t.F, .5), rh * (k === undefined ? .42 : k)); }
    // Навіс-маркіза на лівій стіні (смуги)
    function awningL(Pn, o, u0, u1, v, d, drop, c1, c2, n) {
      const ext = [-d, d / 2 + drop];
      let s = '';
      for (let i = 0; i < n; i++) {
        const a = u0 + (u1 - u0) * i / n, b = u0 + (u1 - u0) * (i + 1) / n;
        const p0 = onL(o, a, v), p1 = onL(o, b, v);
        s += poly([p0, p1, add(p1, ext), add(p0, ext)], i % 2 ? c2 : c1);
        const m = add(lerp(p0, p1, .5), ext);
        s += circ(m[0], m[1] + .2, (b - a) / 2.05, i % 2 ? c2 : c1);
      }
      const e = onL(o, u1, v);
      s += poly([e, add(e, ext), [e[0], e[1] + drop + 1.5]], 'rgba(0,0,0,.18)');
      return s;
    }
    function chimney(Pn, o, ua, ub, z, h, w) {
      const g = at(o, ua, ub, 0);
      const c = { x: g[0], y: g[1], a: 5, b: 5, z: z, h: h };
      return box(Pn, c, w || WALL.brick, '#6a3a2a');
    }
    function smoke(x, y) {
      return grp('ct-smk', circ(x, y, 2.6, 'rgba(225,228,240,.75)') + circ(x + 2.5, y - 5, 3.4, 'rgba(225,228,240,.55)') + circ(x + 5.5, y - 11, 4, 'rgba(225,228,240,.35)'));
    }
    function canopy(Pn, x, cy, r, col) {
      return circ(x, cy - r * .1, r, Pn.r(col)) +
        circ(x - r * .55, cy + r * .3, r * .66, Pn.r(col)) +
        circ(x + r * .57, cy + r * .34, r * .6, Pn.r(col));
    }
    function treeAt(Pn, x, y, r, th, col, extra) {
      const tw = Math.max(2.4, r * .3);
      const cy = y - th - r * .45;
      return poly([[x - tw / 2, y], [x - tw * .32, y - th - r * .2], [x + tw * .32, y - th - r * .2], [x + tw / 2, y]], Pn.h(TRUNK)) +
        canopy(Pn, x, cy, r, col || LEAF) + (extra ? extra(x, cy, r) : '');
    }
    function apples(x, cy, r) {
      return circ(x - r * .4, cy - r * .2, r * .13, '#ff4d4d') + circ(x + r * .35, cy - r * .45, r * .13, '#ff4d4d') +
        circ(x + r * .1, cy + r * .25, r * .13, '#ff3b3b') + circ(x - r * .75, cy + r * .45, r * .12, '#ff5a3b') + circ(x + r * .8, cy + r * .5, r * .12, '#ff4d4d');
    }
    function bush(Pn, x, y, r, col) {
      return circ(x, y - r * .7, r, Pn.r(col || LEAF)) + circ(x - r * .8, y - r * .35, r * .7, Pn.r(col || LEAF)) + circ(x + r * .8, y - r * .3, r * .66, Pn.r(col || LEAF));
    }
    function flag(Pn, p, h, col) {
      const top = lift(p, h);
      return seg(p, top, '#5b5f73', 1.2) + poly([top, [top[0] + 9, top[1] + 3], [top[0], top[1] + 6.2]], Pn.v(col || ['#ffd24d', '#ffa000']));
    }
    function gear(p, r) {
      return circ(p[0], p[1], r, '#ffc21f', '', ' stroke="#ffc21f" stroke-width="2.2" stroke-dasharray="1.5 1.3"') + circ(p[0], p[1], r * .38, '#5a3a10');
    }
    function cupSign(Pn, x, y, s) {
      // y — низ блюдця; s — масштаб
      const k = s || 1;
      return seg([x, y], [x, y + 5 * k], '#5b5f73', 1.4) +
        ell(x, y, 9 * k, 2.4 * k, Pn.v(['#ffffff', '#d9dbe6'])) +
        pathd('M' + n1(x - 7 * k) + ' ' + n1(y - 11 * k) + 'h' + n1(14 * k) + 'v' + n1(3 * k) + 'a' + n1(7 * k) + ' ' + n1(8 * k) + ' 0 0 1 -' + n1(14 * k) + ' 0Z', Pn.h(['#ffffff', '#e7e3ee', '#b9b4c6'])) +
        strokePath('M' + n1(x + 6.4 * k) + ' ' + n1(y - 8.6 * k) + 'c' + n1(4.4 * k) + ' 0 ' + n1(4.4 * k) + ' ' + n1(5 * k) + ' 0 ' + n1(5 * k), '#e7e3ee', 1.8 * k) +
        ell(x, y - 11 * k, 7 * k, 1.8 * k, '#6b3a1c') +
        grp('ct-steam', strokePath('M' + n1(x - 2.4 * k) + ' ' + n1(y - 14 * k) + 'c-2 -2.5 2 -4 0 -7', 'rgba(255,255,255,.75)', 1.3 * k) +
          strokePath('M' + n1(x + 2.2 * k) + ' ' + n1(y - 14.5 * k) + 'c-2 -2.5 2 -4 0 -7', 'rgba(255,255,255,.6)', 1.3 * k));
    }
    function umbrella(Pn, x, y, h, c1, c2) {
      return ell(x, y + .6, 7, 2.6, 'rgba(0,0,0,.22)') + seg([x, y], [x, y - h], '#5b5f73', 1.3) +
        ell(x, y - 6, 5, 2, Pn.v(['#ffffff', '#d9d3c6'])) + seg([x, y - 6], [x, y], '#8b8f9f', 1) +
        pathd('M' + n1(x - 12) + ' ' + n1(y - h + 5) + 'Q' + n1(x) + ' ' + n1(y - h - 6) + ' ' + n1(x + 12) + ' ' + n1(y - h + 5) + 'Z', c1) +
        pathd('M' + n1(x - 4) + ' ' + n1(y - h + 3.4) + 'Q' + n1(x) + ' ' + n1(y - h - 6) + ' ' + n1(x + 4) + ' ' + n1(y - h + 3.4) + 'Z', c2);
    }
    function benchAt(Pn, x, y, s) {
      const k = s || 1;
      const seat = { x: x, y: y, a: 22 * k, b: 6 * k, z: 6 * k, h: 1.8 * k };
      const back = { x: x + 2.4 * k, y: y - 1.2 * k, a: 22 * k, b: 1.4 * k, z: 7.8 * k, h: 6.5 * k };
      const W2 = WALL.wood;
      let s2 = '';
      [[2, 1], [20, 1]].forEach(function (u) { s2 += seg(at(seat, u[0] * k, u[1] * k, 0), at(seat, u[0] * k, u[1] * k, 6.4 * k), '#3d3f4f', 1.4 * k); });
      s2 += box(Pn, back, W2, '#f0b77a') + box(Pn, seat, W2, '#f0b77a');
      [[2, 5], [20, 5]].forEach(function (u) { s2 += seg(at(seat, u[0] * k, u[1] * k, 0), at(seat, u[0] * k, u[1] * k, 6 * k), '#3d3f4f', 1.4 * k); });
      return s2;
    }
    function lampPost(Pn, x, y, h) {
      return ell(x, y + .4, 4, 1.6, 'rgba(0,0,0,.25)') + seg([x, y], [x, y - h], '#454a5e', 1.6) +
        Pn.glow(x, y - h - 2, 7, '#ffd36b') + circ(x, y - h - 2, 2.2, '#ffe9a3', 'ct-lampglass') + poly([[x - 2.6, y - h - 3.6], [x + 2.6, y - h - 3.6], [x, y - h - 6.4]], '#454a5e');
    }

    /* ---------- Будівлі ---------- */
    const D = {};
    D.house = function (Pn, l) {
      const w = WALL.cream, rf = ROOF.red;
      let s = Pn.shadow(50, 83, 42, 14);
      if (l === 1) {
        const o = { x: 50, y: 78, a: 30, b: 26, h: 19 };
        s += box(Pn, o, w) + roofB(Pn, o, 17, rf, w) +
          door(Pn, 'L', o, 5, 7, 12) + win(Pn, 'L', o, 18, 6, 7, 7) +
          win(Pn, 'R', o, 5, 7, 6, 6) + win(Pn, 'R', o, 15, 7, 6, 6) + roundWin(Pn, gableTop(o, 17), 2.4) +
          bush(Pn, 19, 87, 3.4);
      } else if (l === 2) {
        const o = { x: 50, y: 78, a: 32, b: 28, h: 31 };
        s += box(Pn, o, w) + roofB(Pn, o, 18, rf, w) + chimney(Pn, o, 24, 8, 38, 12) +
          door(Pn, 'L', o, 4, 7, 13) + win(Pn, 'L', o, 19, 5, 7, 7) + win(Pn, 'L', o, 4, 19, 7, 7) + win(Pn, 'L', o, 19, 19, 7, 7) +
          win(Pn, 'R', o, 5, 6, 6, 6) + win(Pn, 'R', o, 16, 6, 6, 6) + win(Pn, 'R', o, 5, 19, 6, 6) + win(Pn, 'R', o, 16, 19, 6, 6) +
          roundWin(Pn, gableTop(o, 18), 2.6) +
          bush(Pn, 17, 88, 3.6) + bush(Pn, 81, 82, 3);
      } else {
        const m = { x: 41, y: 75, a: 28, b: 26, h: 30 };
        const wg = { x: 63, y: 86, a: 16, b: 20, h: 15 };
        s += box(Pn, m, w) + roofB(Pn, m, 17, rf, w) + chimney(Pn, m, 21, 7, 36, 12) +
          door(Pn, 'L', m, 4, 7, 13) + win(Pn, 'L', m, 17, 5, 7, 7) + win(Pn, 'L', m, 4, 18, 7, 7) + win(Pn, 'L', m, 17, 18, 7, 7) +
          win(Pn, 'R', m, 4, 18, 6, 6) + win(Pn, 'R', m, 15, 18, 6, 6) +
          roundWin(Pn, gableTop(m, 17), 2.5) + flag(Pn, lift(lerp(fp(m, 30).L, fp(m, 30).F, .5), 17), 13) +
          box(Pn, wg, WALL.white) + roofFlat(Pn, wg, ['#8fe07a', '#62c552'], '#4aa548', 1.6) +
          garage(Pn, 'L', wg, 3, 10, 9.5) + win(Pn, 'R', wg, 6, 5, 8, 6) +
          bush(Pn, 13, 85, 3.4) + bush(Pn, 86, 85, 3);
        // перила тераси на даху крила
        const t = fp(wg, 15);
        s += strokePath('M' + pp(lift(t.L, 3)) + 'L' + pp(lift(t.F, 3)) + 'L' + pp(lift(t.R, 3)), '#fbfaf7', 1);
        [0, .33, .66, 1].forEach(function (k) { const q = lerp(t.L, t.F, k); s += seg(q, lift(q, 3), '#fbfaf7', .8); });
      }
      return s;
    };
    D.garden = function (Pn, l) {
      let s = Pn.shadow(50, 82, 44, 14);
      const bed = { x: 50, y: 77, a: 44, b: 38, h: 4 };
      s += box(Pn, bed, WALL.soil, l === 3 ? ['#86d46a', '#62b956'] : ['#a8743f', '#91622f']);
      if (l < 3) [6, 13, 20, 27, 34].forEach(function (ub) { s += seg(at(bed, 3, ub, 4), at(bed, 41, ub, 4), 'rgba(70,38,16,.5)', 2.6); });
      const pts = [];
      if (l === 1) {
        [6, 13, 20, 27, 34].forEach(function (ub) { [7, 15, 23, 31, 38].forEach(function (ua) { pts.push([ua, ub]); }); });
        pts.sort(function (p, q) { return (p[0] + p[1]) - (q[0] + q[1]); }).forEach(function (u) {
          const g = at(bed, u[0], u[1], 4);
          s += seg(g, [g[0], g[1] - 3.4], '#3f8f3a', 1.1) + circ(g[0] - 2, g[1] - 3.8, 2.4, '#8be26c') + circ(g[0] + 2, g[1] - 4.3, 2.4, '#5fc24c');
        });
      } else if (l === 2) {
        [[8, 8], [23, 6], [37, 10], [9, 22], [23, 20], [36, 26], [12, 34], [26, 33]].sort(function (p, q) { return (p[0] + p[1]) - (q[0] + q[1]); }).forEach(function (u) {
          const g = at(bed, u[0], u[1], 4), top = lift(g, 15);
          s += seg(g, top, '#3c8c38', 1.6) + ell(g[0] + 2.4, g[1] - 7, 2.6, 1.2, '#5fc24c') + ell(g[0] - 2.4, g[1] - 9.5, 2.6, 1.2, '#4fae45') +
            circ(top[0], top[1], 4.6, Pn.r(['#fff27a', '#ffc21f', '#f08a00'])) + circ(top[0], top[1], 1.9, '#6b3a14');
        });
      } else {
        s += treeAt(Pn, at(bed, 10, 9, 4)[0], at(bed, 10, 9, 4)[1], 10, 8, LEAF, apples) +
          treeAt(Pn, at(bed, 34, 9, 4)[0], at(bed, 34, 9, 4)[1], 10, 8, LEAF, apples) +
          treeAt(Pn, at(bed, 21, 26, 4)[0], at(bed, 21, 26, 4)[1], 11, 8, LEAF, apples);
        const cg = at(bed, 37, 32, 0), cr = { x: cg[0], y: cg[1], a: 9, b: 7, z: 4, h: 4 };
        s += box(Pn, cr, WALL.wood, '#c8864a') + circ(cr.x - 2, cr.y - 9.4, 1.8, '#ff4d4d') + circ(cr.x + 1.2, cr.y - 9.9, 1.8, '#ff3b3b') + circ(cr.x + .2, cr.y - 8.4, 1.8, '#ff5a3b') + circ(cr.x + 3.2, cr.y - 8.7, 1.7, '#ffcf3d');
        // штахетник по передніх краях
        const f = fp(bed, 4);
        for (let k = 0; k <= 8; k++) { const q = lerp(f.L, f.F, k / 8); s += seg(q, lift(q, 4), '#fbfaf7', 1); }
        for (let k = 1; k <= 8; k++) { const q = lerp(f.F, f.R, k / 8); s += seg(q, lift(q, 4), '#e2ddd3', 1); }
        s += seg(lift(f.L, 2.6), lift(f.F, 2.6), '#fbfaf7', .8) + seg(lift(f.F, 2.6), lift(f.R, 2.6), '#e2ddd3', .8);
      }
      return s;
    };
    D.workshop = function (Pn, l) {
      let s = Pn.shadow(50, 83, 43, 14);
      if (l === 1) {
        const o = { x: 50, y: 78, a: 34, b: 24, h: 17 };
        s += box(Pn, o, WALL.wood) + roofA(Pn, o, 11, ROOF.slate, WALL.wood) +
          garage(Pn, 'L', o, 4, 14, 12) + win(Pn, 'L', o, 23, 6, 6, 6) + win(Pn, 'R', o, 8, 6, 8, 6) +
          gear(gableTopA(o, 11, .45), 2.8);
        const bx = { x: 22, y: 90, a: 6, b: 6, h: 5 };
        s += box(Pn, bx, WALL.wood, '#f0b77a') + seg([18, 85], [26, 82], '#454a5e', 1.2);
      } else if (l === 2) {
        const o = { x: 52, y: 78, a: 38, b: 26, h: 22 };
        const cp = at(o, 5, 4, 0);
        s += cyl(Pn, cp[0], cp[1], 3.4, 0, 46, ['#c9674a', '#8e3f2a'], ['#5a2a1a', '#3a1a10']) + smoke(cp[0], cp[1] - 50) +
          box(Pn, o, WALL.brick) + roofA(Pn, o, 12, ROOF.slate, WALL.brick) +
          garage(Pn, 'L', o, 4, 11, 14) + win(Pn, 'L', o, 19, 7, 6, 7) + win(Pn, 'L', o, 29, 7, 6, 7) +
          win(Pn, 'R', o, 5, 7, 6, 7) + win(Pn, 'R', o, 15, 7, 6, 7) + gear(gableTopA(o, 12, .45), 3);
      } else {
        const o = { x: 45, y: 77, a: 36, b: 30, h: 20 };
        const cp = at(o, 31, 3, 0);
        s += cyl(Pn, cp[0], cp[1], 3.6, 0, 50, ['#f4f1ec', '#b9b2a8'], ['#5a2a1a', '#3a1a10']);
        [14, 28, 42].forEach(function (z) { s += cyl(Pn, cp[0], cp[1], 3.65, z, 5, ['#ff7b5a', '#c4402a']); });
        s += smoke(cp[0] - 1, cp[1] - 53) + box(Pn, o, WALL.brick);
        [5, 15, 25].forEach(function (ub) {
          const c = at(o, 18, ub, 0);
          s += roofA(Pn, { x: c[0], y: c[1], a: 36, b: 10, h: 20 }, 7, ROOF.slate, WALL.brick, .8);
        });
        s += garage(Pn, 'L', o, 4, 10, 13) + win(Pn, 'L', o, 18, 6, 6, 8) + win(Pn, 'L', o, 27, 6, 6, 8) +
          win(Pn, 'R', o, 3, 7, 5, 7) + win(Pn, 'R', o, 13, 7, 5, 7) + win(Pn, 'R', o, 23, 7, 5, 7);
        s += cyl(Pn, 80, 90, 8, 0, 14, ['#ffffff', '#c7cfdc', '#7f8aa2'], STONE_T) + dome(Pn, 80, 90, 8, 14, 5, SILVER) + seg([74, 85], [86, 85], 'rgba(60,70,90,.35)', .8);
      }
      return s;
    };
    D.market = function (Pn, l) {
      let s = Pn.shadow(50, 83, 42, 14);
      const RW = ['#ff5a4f', ['#ffffff', '#f4f0ea']], RWd = ['#d63d33', ['#e8e2d8', '#d5cfc4']];
      if (l === 1) {
        // ятка: задня стінка, прилавок із ящиками фруктів, смугастий навіс на двох стовпчиках
        const o = { x: 50, y: 80, a: 36, b: 18, h: 11 };
        const bk = at(o, 18, 1.2, 0);
        s += box(Pn, { x: bk[0], y: bk[1], a: 36, b: 2.4, h: 27 }, WALL.wood, '#e3a96c') +
          box(Pn, o, WALL.wood, ['#f2c08a', '#dca46a']) + quad('L', o, 3, 3.5, 33, 7.5, '#fff3dc');
        [[4, '#ff5a4f'], [14.5, '#ffb21f'], [25, '#7fd35a']].forEach(function (c) {
          const g = at(o, c[0] + 3.5, 9, 0);
          s += box(Pn, { x: g[0], y: g[1], a: 8, b: 11, z: 11, h: 2.6 }, WALL.wood, '#7a4a26');
          [[1.6, 4], [5, 3], [3, 7.5], [6.4, 7]].forEach(function (d) { const q = at(o, c[0] + d[0], 4 + d[1], 14.4); s += circ(q[0], q[1], 1.9, c[1]) + circ(q[0] - .6, q[1] - .6, .6, 'rgba(255,255,255,.6)'); });
        });
        s += seg(at(o, 1, 17, 11), at(o, 1, 17, 26), '#6a4426', 1.6) + seg(at(o, 35, 17, 11), at(o, 35, 17, 26), '#6a4426', 1.6);
        const n = 7;
        for (let i = 0; i < n; i++) {
          const u0 = -1 + 38 * i / n, u1 = -1 + 38 * (i + 1) / n;
          s += poly([at(o, u0, -.5, 32), at(o, u1, -.5, 32), at(o, u1, 20, 25), at(o, u0, 20, 25)], i % 2 ? '#fbf6ee' : '#ff5a4f');
          const m = at(o, (u0 + u1) / 2, 20, 25);
          s += circ(m[0], m[1] + .3, (u1 - u0) * .52, i % 2 ? '#fbf6ee' : '#ff5a4f');
        }
        s += poly([at(o, 37, -.5, 32), at(o, 37, 20, 25), at(o, 37, 20, 23)], 'rgba(0,0,0,.18)');
      } else if (l === 2) {
        const o = { x: 50, y: 78, a: 34, b: 28, h: 24 };
        s += box(Pn, o, WALL.white) + roofFlat(Pn, o, STONE_T, '#aaa3b9') +
          win(Pn, 'L', o, 3, 1.5, 15, 9) + door(Pn, 'L', o, 22, 7, 11, ['#7fd1f2', '#4a9cc9']) +
          awningL(Pn, o, 1, 32, 16, 6, 1.4, '#ff5a4f', '#ffffff', 8) +
          win(Pn, 'R', o, 4, 5, 8, 8) + win(Pn, 'R', o, 16, 5, 8, 8) + quad('R', o, 3, 16, 25, 21, '#ff5a4f');
        const sg = at(o, 17, 26, 0);
        s += box(Pn, { x: sg[0], y: sg[1], a: 24, b: 2, z: 24, h: 8 }, [['#ffe27f', '#ffc21f'], ['#dc9c00', '#ba8200']], '#fff0a6') +
          star(onL({ x: sg[0], y: sg[1], a: 24, b: 2, z: 24, h: 8 }, 12, 4)[0], onL({ x: sg[0], y: sg[1], a: 24, b: 2, z: 24, h: 8 }, 12, 4)[1], 2.8, '#ffffff');
      } else {
        const o = { x: 50, y: 79, a: 36, b: 32, h: 36 };
        s += box(Pn, o, WALL.white) + roofFlat(Pn, o, STONE_T, '#aaa3b9');
        [16, 26].forEach(function (v) {
          [3, 12, 21, 29].forEach(function (u) { s += win(Pn, 'L', o, u, v, 5, 6); });
          [3, 12, 21].forEach(function (u) { s += win(Pn, 'R', o, u + 1, v, 5, 6); });
        });
        s += win(Pn, 'L', o, 3, 1.5, 15, 8) + door(Pn, 'L', o, 22, 9, 10, ['#7fd1f2', '#4a9cc9']) +
          awningL(Pn, o, 1, 34, 13.5, 6, 1.4, '#ff5a4f', '#ffffff', 9) +
          win(Pn, 'R', o, 4, 3, 9, 7) + win(Pn, 'R', o, 17, 3, 9, 7);
        const sg = at(o, 18, 30, 0), so = { x: sg[0], y: sg[1], a: 28, b: 2, z: 36, h: 8 };
        s += box(Pn, so, [['#ffe27f', '#ffc21f'], ['#dc9c00', '#ba8200']], '#fff0a6') + star(onL(so, 14, 4.5)[0], onL(so, 14, 4.5)[1], 3.2, '#ffffff');
        const t = fp(o, 36);
        s += flag(Pn, lerp(t.B, t.R, .2), 14, ['#ff5a4f', '#d63d33']) + flag(Pn, lerp(t.B, t.R, .85), 12, ['#7fd1f2', '#3fa7d6']);
      }
      return s;
    };
    D.greenhouse = function (Pn, l) {
      let s = Pn.shadow(50, 83, 44, 14);
      function glassHouse(o, rh, fruit) {
        const base = { x: o.x, y: o.y, a: o.a, b: o.b, h: 3 };
        const g = { x: o.x, y: o.y, a: o.a, b: o.b, z: 3, h: o.h };
        let r = box(Pn, base, WALL.stone, '#5e4128');
        const rows = [o.b * .3, o.b * .72];
        rows.forEach(function (ub) {
          for (let ua = 4; ua < o.a - 2; ua += 5.5) {
            const p = at(g, ua, ub, 3);
            r += circ(p[0], p[1] - 3.4, 3.4, Pn.r(LEAF));
            if (fruit) r += circ(p[0] - 1.2, p[1] - 3.2, 1.05, fruit) + circ(p[0] + 1.5, p[1] - 4.6, 1.05, fruit);
          }
        });
        const f0 = fp(g, 3), f1 = fp(g, 3 + o.h);
        r += poly([f0.L, f0.F, f1.F, f1.L], 'rgba(205,242,255,.34)') + poly([f0.F, f0.R, f1.R, f1.F], 'rgba(150,205,235,.42)');
        for (let k = 0; k <= 5; k++) { const q = lerp(f0.L, f0.F, k / 5); r += seg(q, lift(q, o.h), 'rgba(255,255,255,.8)', .9); }
        for (let k = 1; k <= 3; k++) { const q = lerp(f0.F, f0.R, k / 3); r += seg(q, lift(q, o.h), 'rgba(235,245,255,.65)', .9); }
        r += seg(f1.L, f1.F, 'rgba(255,255,255,.85)', 1) + seg(f1.F, f1.R, 'rgba(235,245,255,.7)', 1);
        r += roofA(Pn, g, rh, ROOF.glass, null, 1.2);
        const t = fp(g, 3 + o.h), M1 = lift(lerp(t.B, t.L, .5), rh), M2 = lift(lerp(t.R, t.F, .5), rh);
        for (let k = 0; k <= 5; k++) r += seg(lerp(t.L, t.F, k / 5), lerp(M1, M2, k / 5), 'rgba(255,255,255,.75)', .8);
        r += seg(M1, M2, 'rgba(255,255,255,.9)', 1.1) + poly([t.F, t.R, M2], 'rgba(150,205,235,.45)') + seg(t.F, M2, 'rgba(255,255,255,.7)', .8) + seg(t.R, M2, 'rgba(255,255,255,.7)', .8);
        return r;
      }
      if (l === 1) s += glassHouse({ x: 50, y: 79, a: 32, b: 24, h: 13 }, 9, null);
      else if (l === 2) s += glassHouse({ x: 50, y: 79, a: 42, b: 26, h: 14 }, 10, '#ff4d3b');
      else {
        s += glassHouse({ x: 46, y: 75, a: 40, b: 28, h: 16 }, 11, '#ff4d3b');
        const bed = { x: 22, y: 89, a: 14, b: 12, h: 3 };
        s += box(Pn, bed, WALL.soil, ['#8a5a33', '#74492a']);
        [[3, 3], [9, 3], [4, 9], [10, 9]].forEach(function (u) { const p = at(bed, u[0], u[1], 3); s += circ(p[0], p[1] - 1.8, 2.2, '#4fae45') + circ(p[0] + .6, p[1] - 1.4, 1, '#ff3b5c'); });
        s += cyl(Pn, 82, 88, 6, 0, 12, ['#9fdcff', '#4a8fca'], ['#c9ecff', '#8fc8ea']) + ell(82, 76, 6, 3, 'rgba(255,255,255,.25)');
        const t = fp({ x: 46, y: 75, a: 40, b: 28, z: 3, h: 16 }, 19);
        s += seg(lift(lerp(t.R, t.F, .5), 11), lift(lerp(t.R, t.F, .5), 18), '#5b5f73', 1) + star(lift(lerp(t.R, t.F, .5), 19)[0], lift(lerp(t.R, t.F, .5), 19)[1], 2.6, '#ffc21f');
      }
      return s;
    };
    D.mine = function (Pn, l) {
      let s = Pn.shadow(50, 85, 45, 13);
      if (l >= 2) {
        // копер — дерев'яна вежа з колесом
        s += seg([66, 50], [72, 22], '#7a4a26', 2) + seg([80, 54], [72, 22], '#5f3a1d', 2) + seg([68, 42], [78, 44], '#7a4a26', 1.4) + seg([70, 33], [76, 34], '#7a4a26', 1.4) +
          circ(72, 22, 5.4, 'none', '', ' stroke="#3d3f4f" stroke-width="1.6"') + seg([72, 22], [72, 22], '#3d3f4f', 3) + seg([67, 22], [77, 22], '#3d3f4f', .8) + seg([72, 17], [72, 27], '#3d3f4f', .8);
      }
      s += pathd('M8 87C9 72 18 61 31 56C38 44 50 37 61 42C72 44 83 53 88 65C92 73 93 81 91 87Z', Pn.r(['#d8bf9c', '#9c7e60', '#6a5444'])) +
        pathd('M8 87C9 72 18 61 31 56C35 64 36 76 33 87Z', 'rgba(255,240,220,.16)') +
        pathd('M61 42C72 44 83 53 88 65C92 73 93 81 91 87H76C78 72 72 56 61 42Z', 'rgba(40,20,10,.18)') +
        ell(24, 70, 5, 2.6, 'rgba(255,255,255,.12)') + ell(70, 62, 4, 2, 'rgba(0,0,0,.12)') +
        circ(16, 84, 3.4, Pn.r(['#c9b9a8', '#7d6d60'])) + circ(85, 84, 2.8, Pn.r(['#c9b9a8', '#7d6d60']));
      // вхід у штольню
      s += pathd('M39 88V74a8.5 8.5 0 0 1 17 0V88Z', '#1c130d') +
        poly([[36.5, 88], [39.5, 88], [39.5, 70], [36.5, 70]], Pn.h(['#b07a48', '#7a4a26'])) +
        poly([[55.5, 88], [58.5, 88], [58.5, 70], [55.5, 70]], Pn.h(['#b07a48', '#7a4a26'])) +
        poly([[34.5, 72.5], [60.5, 72.5], [60.5, 68.5], [34.5, 68.5]], Pn.v(['#c98d58', '#8a5630'])) +
        Pn.glow(47.5, 80, 7, '#ffcf6b');
      // рейки
      s += seg([43, 88], [36, 98], '#8d93a6', 1.1) + seg([52, 88], [47, 98], '#8d93a6', 1.1);
      [90, 93.5, 97].forEach(function (y) { const k = (y - 88) / 10; s += seg([43 - 7 * k - 1, y], [52 - 5 * k + 1, y], '#7a4a26', 1.4); });
      if (l >= 2) {
        const cart = { x: 40, y: 94, a: 9, b: 7, z: 1.5, h: 5 };
        s += box(Pn, cart, WALL.metal, '#3a3d4a');
        const c = [cart.x, cart.y - 7];
        s += l === 3 ? circ(c[0] - 1.6, c[1], 2, '#ffd23f') + circ(c[0] + 1.6, c[1] - .4, 2, '#ffc21f') + circ(c[0], c[1] - 1.8, 2, '#fff07a')
          : circ(c[0] - 1.6, c[1], 2, '#3b3530') + circ(c[0] + 1.6, c[1] - .4, 2, '#4a423b') + circ(c[0], c[1] - 1.8, 2, '#2e2925');
      }
      if (l === 3) {
        [[22, 66, 6.5, ['#c8fbff', '#3fd6f0', '#1883b0']], [33, 52, 5, ['#efe4ff', '#a98bff', '#5b3fd0']], [78, 70, 5.5, ['#efe4ff', '#a98bff', '#5b3fd0']]].forEach(function (g) {
          const x = g[0], y = g[1], r = g[2];
          s += Pn.glow(x, y - r * .6, r * 2.4, '#8fe7ff') +
            poly([[x - r * .6, y], [x - r * .7, y - r], [x, y - r * 2], [x, y]], Pn.v([g[3][0], g[3][1]])) +
            poly([[x, y], [x, y - r * 2], [x + r * .7, y - r], [x + r * .6, y]], Pn.v([g[3][1], g[3][2]]));
        });
        s += star(60, 46, 2.2, '#fff6c8') + star(18, 58, 1.6, '#fff6c8');
      }
      return s;
    };
    D.cafe = function (Pn, l) {
      let s = Pn.shadow(50, 83, 42, 14);
      const AW = ['#8a4b2b', '#fff1dc'];
      if (l === 1) {
        const o = { x: 50, y: 79, a: 26, b: 22, h: 18 };
        s += box(Pn, o, WALL.pink) + roofFlat(Pn, o, ['#fff2f7', '#f2d4df'], '#c999ab', 2) +
          win(Pn, 'L', o, 3, 5, 20, 7) + quad('L', o, 2, 4, 24, 5, '#c86b8a') +
          awningL(Pn, o, 1, 25, 13.5, 6, 2, AW[0], AW[1], 6) + win(Pn, 'R', o, 5, 6, 11, 7) +
          cupSign(Pn, 50, 58, .95);
      } else if (l === 2) {
        const o = { x: 55, y: 77, a: 30, b: 26, h: 21 };
        s += box(Pn, o, WALL.pink) + roofB(Pn, o, 14, ROOF.brown, WALL.pink) +
          door(Pn, 'L', o, 3, 7, 12) + win(Pn, 'L', o, 14, 3, 12, 8) +
          awningL(Pn, o, 1, 29, 13.5, 6, 2, AW[0], AW[1], 7) + win(Pn, 'R', o, 5, 6, 7, 7) + win(Pn, 'R', o, 15, 6, 7, 7) +
          roundWin(Pn, gableTop(o, 14, .45), 2.3) +
          umbrella(Pn, 20, 89, 18, '#ff6b5a', '#fff1dc');
      } else {
        const o = { x: 55, y: 77, a: 30, b: 28, h: 30 };
        s += box(Pn, o, WALL.pink) + roofB(Pn, o, 13, ROOF.brown, WALL.pink) +
          door(Pn, 'L', o, 3, 7, 12) + win(Pn, 'L', o, 14, 3, 12, 8) + win(Pn, 'L', o, 3, 18.5, 7, 7) + win(Pn, 'L', o, 17, 18.5, 7, 7) +
          awningL(Pn, o, 1, 29, 13.5, 6, 2, AW[0], AW[1], 7) +
          win(Pn, 'R', o, 5, 6, 7, 7) + win(Pn, 'R', o, 16, 6, 7, 7) + win(Pn, 'R', o, 5, 18.5, 7, 7) + win(Pn, 'R', o, 16, 18.5, 7, 7);
        const t = fp(o, 30), N2 = lift(lerp(t.L, t.F, .5), 13);
        s += cupSign(Pn, N2[0], N2[1] - 3, .7);
        // гірлянда
        const a0 = onL(o, 0, 25), a1 = onL(o, 30, 25);
        s += strokePath('M' + pp(a0) + 'Q' + pp([(a0[0] + a1[0]) / 2 - 1, (a0[1] + a1[1]) / 2 + 5]) + ' ' + pp(a1), '#3d3f4f', .6);
        for (let k = 1; k < 7; k++) { const q = lerp(a0, a1, k / 7); const dy = 5 * (1 - Math.pow(2 * k / 7 - 1, 2)); s += circ(q[0] - .3, q[1] + dy * .95, 1, '#ffd36b', 'ct-bulb'); }
        s += umbrella(Pn, 18, 90, 17, '#ff6b5a', '#fff1dc') + umbrella(Pn, 84, 92, 14, '#3fbcc6', '#e6fbff');
      }
      return s;
    };
    D.park = function (Pn, l) {
      let s = Pn.shadow(50, 83, 45, 14);
      const pad = { x: 50, y: 78, a: 44, b: 40, h: 3 };
      s += box(Pn, pad, WALL.grass, ['#8bd873', '#69c05c']) +
        poly([at(pad, 0, 17, 3), at(pad, 44, 17, 3), at(pad, 44, 24, 3), at(pad, 0, 24, 3)], '#ead6a8') +
        poly([at(pad, 18, 24, 3), at(pad, 24, 24, 3), at(pad, 24, 40, 3), at(pad, 18, 40, 3)], '#ead6a8');
      function P2(ua, ub) { return at(pad, ua, ub, 3); }
      if (l === 1) {
        s += treeAt(Pn, P2(32, 6)[0], P2(32, 6)[1], 10, 8) + treeAt(Pn, P2(8, 8)[0], P2(8, 8)[1], 7.5, 6) +
          benchAt(Pn, P2(30, 30)[0], P2(30, 30)[1], .8) + bush(Pn, P2(6, 32)[0], P2(6, 32)[1], 3.6) + bush(Pn, P2(40, 30)[0], P2(40, 30)[1], 3);
      } else if (l === 2) {
        const pd = P2(8, 32);
        s += treeAt(Pn, P2(32, 6)[0], P2(32, 6)[1], 10, 8) + treeAt(Pn, P2(8, 8)[0], P2(8, 8)[1], 8.5, 7) +
          lampPost(Pn, P2(26, 15)[0], P2(26, 15)[1], 15) +
          ell(pd[0], pd[1], 11, 5.4, '#8f8a9e') + ell(pd[0], pd[1] - .4, 9.6, 4.6, Pn.r(WATER)) + ell(pd[0] - 3, pd[1] - 1.4, 2.4, 1, 'rgba(255,255,255,.55)') +
          benchAt(Pn, P2(32, 30)[0], P2(32, 30)[1], .8) +
          circ(P2(40, 38)[0], P2(40, 38)[1] - 2, 1.6, '#ff6b9a') + circ(P2(38, 40)[0], P2(38, 40)[1] - 2, 1.6, '#ffd23f') + circ(P2(42, 41)[0], P2(42, 41)[1] - 2, 1.6, '#c58bff');
      } else {
        const hub = [50, 37], R = 23;
        s += treeAt(Pn, P2(6, 6)[0], P2(6, 6)[1], 8, 6) +
          seg([hub[0] + 4, hub[1]], [66, 72], '#b8bfd0', 2.2) + seg([hub[0] - 4, hub[1]], [36, 72], '#b8bfd0', 2.2);
        let wheel = circ(hub[0], hub[1], R, 'none', '', ' stroke="#ffffff" stroke-width="1.8"') + circ(hub[0], hub[1], R * .62, 'none', '', ' stroke="#ffd4e6" stroke-width="1"');
        const cols = ['#ff5a7a', '#ffc21f', '#3fbcc6', '#8b6cff', '#7fd35a', '#ff8a3d', '#4a8fe8', '#ff4fa3'];
        for (let k = 0; k < 8; k++) {
          const a = k * Math.PI / 4, q = [hub[0] + Math.cos(a) * R, hub[1] + Math.sin(a) * R];
          wheel += seg(hub, q, 'rgba(255,255,255,.8)', .9) + circ(q[0], q[1], 3.2, cols[k]) + circ(q[0], q[1] - .8, 1.2, 'rgba(255,255,255,.55)');
        }
        s += grp('ct-spin', wheel) + circ(hub[0], hub[1], 3, '#ffc21f') +
          seg([hub[0] - 4, hub[1]], [34, 74], '#e6e9f2', 2.4) + seg([hub[0] + 4, hub[1]], [64, 74], '#e6e9f2', 2.4) + seg([39, 62], [61, 62], '#e6e9f2', 1.4) +
          poly([[30, 75], [70, 75], [67, 79], [33, 79]], Pn.v(['#ff7a9a', '#d94c74'])) +
          treeAt(Pn, P2(40, 6)[0], P2(40, 6)[1], 8, 6) + bush(Pn, P2(6, 36)[0], P2(6, 36)[1], 3.6) + bush(Pn, P2(40, 36)[0], P2(40, 36)[1], 3.2);
      }
      return s;
    };
    D.observatory = function (Pn, l) {
      let s = Pn.shadow(50, 85, 40, 13);
      const side = ['#f4f1f8', '#c7c0d4', '#8a829c'], top = STONE_T;
      if (l === 3) {
        // антена-щогла з вогником
        s += seg([22, 82], [22, 26], '#9aa3b8', 1.6) + seg([18, 82], [22, 40], '#9aa3b8', .9) + seg([26, 82], [22, 40], '#9aa3b8', .9) +
          seg([19.4, 66], [24.6, 66], '#9aa3b8', .8) + seg([20.2, 54], [23.8, 54], '#9aa3b8', .8) +
          Pn.glow(22, 25, 6, '#ff4d5e') + circ(22, 25, 1.8, '#ff4d5e', 'ct-blink');
      }
      const rx = l === 1 ? 19 : 21, h = l === 1 ? 20 : 22, hd = l === 1 ? 18 : 20;
      s += cyl(Pn, 50, 82, rx + 3, 0, 4, side, top) + cyl(Pn, 50, 82, rx, 4, h, side, top);
      const yd = 82 - 4 + rx / 2;
      s += pathd('M46 ' + n1(yd) + 'V' + n1(yd - 10) + 'a4 4 0 0 1 8 0V' + n1(yd) + 'Z', Pn.v(['#5b6078', '#3a3d52'])) + roundWin(Pn, [50 + rx * .62, 82 - 4 - h * .45], 1.8);
      if (l === 3) s += cyl(Pn, 50, 82, rx + .3, 4 + h - 3, 3, GOLD);
      s += dome(Pn, 50, 82, rx - 1, 4 + h, hd, SILVER);
      const yb = 82 - 4 - h, ytop = yb - hd;
      if (l === 1) s += poly([[48, ytop + 1.4], [52, ytop + 1.4], [53.2, yb + (rx - 1) / 2 - .6], [46.8, yb + (rx - 1) / 2 - .6]], '#3a3f58');
      else {
        s += poly([[47, ytop + 1.6], [53, ytop + 1.6], [54.4, yb + (rx - 1) / 2 - .6], [45.6, yb + (rx - 1) / 2 - .6]], '#1d2134') +
          seg([50, yb - 2], [66, ytop - 6], '#e6e9f2', 5.4) + seg([50, yb - 2], [66, ytop - 6], '#9aa3b8', 3) + ell(66.5, ytop - 6.5, 3, 2, '#7fd1f2', '', ' transform="rotate(-48 66.5 ' + n1(ytop - 6.5) + ')"');
        const dx = l === 3 ? 82 : 80, dy = l === 3 ? 76 : 80, dr = l === 3 ? 8 : 6;
        s += seg([dx, dy + 6], [dx, dy - 2], '#8d93a6', 1.4) +
          pathd('M' + (dx - dr) + ' ' + (dy - 6) + 'a' + dr + ' ' + (dr * .55) + ' 30 0 0 ' + (dr * 2) + ' ' + 2 + 'z', Pn.v(['#ffffff', '#b9c2d0']), '', ' transform="rotate(-20 ' + dx + ' ' + dy + ')"') +
          seg([dx, dy - 3], [dx + 2, dy - 8], '#5b5f73', .9);
      }
      s += star(30, 34, 1.8, '#fff6c8') + star(74, 28, 1.4, '#fff6c8');
      return s;
    };
    D.skyscraper = function (Pn, l) {
      let s = Pn.shadow(50, 86, 34, 11);
      function tower(o, wall, fh, glassFill) {
        let r = box(Pn, o, wall);
        for (let v = 3; v < o.h - 3; v += fh) {
          r += quad('L', o, 1.6, v, o.a - 1.6, v + fh * .52, Pn.v(glassFill), 'ct-win') + quad('R', o, 1.6, v, o.b - 1.6, v + fh * .52, 'rgba(160,215,250,.55)', 'ct-win');
        }
        for (let u = o.a / 4; u < o.a - 1; u += o.a / 4) r += quad('L', o, u - .35, 0, u + .35, o.h, 'rgba(30,50,90,.22)');
        return r;
      }
      if (l === 1) {
        const o = { x: 50, y: 82, a: 22, b: 22, h: 46 };
        s += tower(o, WALL.glass, 5, ['#e6f8ff', '#a6dcff']) + roofFlat(Pn, o, ['#cfe9ff', '#a9cdec'], '#6f8fb0', 1.8) +
          door(Pn, 'L', o, 7.5, 7, 4.5, ['#3b4f6e', '#2a3a55']);
      } else if (l === 2) {
        const o = { x: 50, y: 82, a: 22, b: 22, h: 54 };
        const c = { x: 50, y: 82, a: 14, b: 14, z: 54, h: 6 };
        s += tower(o, WALL.glass, 5, ['#e6f8ff', '#a6dcff']) + roofFlat(Pn, o, ['#cfe9ff', '#a9cdec'], '#6f8fb0', 1.8) +
          box(Pn, c, WALL.stone, '#d9e4f2') + seg([50, 82 - 60 - 2], [50, 82 - 60 - 16], '#cfd6e4', 1.2) +
          Pn.glow(50, 82 - 60 - 17, 4.5, '#ff4d5e') + circ(50, 82 - 60 - 17, 1.4, '#ff4d5e', 'ct-blink') +
          door(Pn, 'L', o, 7.5, 7, 4.5, ['#3b4f6e', '#2a3a55']);
      } else {
        const o = { x: 44, y: 80, a: 22, b: 22, h: 58 };
        const an = { x: 63, y: 89, a: 14, b: 16, h: 22 };
        const c = { x: 44, y: 80, a: 14, b: 14, z: 58, h: 5 };
        s += tower(o, WALL.glass, 5, ['#e6f8ff', '#a6dcff']) + roofFlat(Pn, o, ['#cfe9ff', '#a9cdec'], '#6f8fb0', 1.8) +
          box(Pn, c, [['#ffe27f', '#ffc21f'], ['#dc9c00', '#ba8200']], '#fff0a6') +
          poly([[44 - 7, 80 - 63 - 3.5], [44, 80 - 63 - 16], [44 + 7, 80 - 63 - 3.5], [44, 80 - 63]], Pn.h(GOLD)) +
          seg([44, 80 - 63 - 15], [44, 1.5], '#fff0a6', 1.1) + Pn.glow(44, 3, 4, '#ffd36b') +
          door(Pn, 'L', o, 7.5, 7, 4.5, ['#3b4f6e', '#2a3a55']) +
          tower(an, WALL.lilac, 4.6, ['#f1ebff', '#c9b9ff']) + roofFlat(Pn, an, ['#efe9ff', '#d3c7fb'], '#8f7ad8', 1.5);
      }
      return s;
    };
    D.monument = function (Pn) {
      let s = Pn.shadow(50, 85, 36, 12);
      const p1 = { x: 50, y: 82, a: 30, b: 30, h: 7 }, p2 = { x: 50, y: 82, a: 22, b: 22, z: 7, h: 9 };
      s += box(Pn, p1, WALL.stone, STONE_T) + box(Pn, p2, WALL.stone, STONE_T) + quad('L', p2, 6, 2.5, 16, 6.5, Pn.v(['#ffe27f', '#d99a00']));
      s += Pn.glow(50, 40, 26, '#ffd36b') +
        poly([[41, 66], [59, 66], [56, 60], [44, 60]], Pn.h(GOLD)) + poly([[47.6, 60], [52.4, 60], [51.6, 50], [48.4, 50]], Pn.h(GOLD)) +
        strokePath('M37 28C27 28 27 42 39 43', '#e8a400', 2.6) + strokePath('M63 28C73 28 73 42 61 43', '#c98a00', 2.6) +
        pathd('M35 24H65C65 41 59 51 50 51C41 51 35 41 35 24Z', Pn.h(GOLD)) + ell(50, 24, 15, 3.4, Pn.v(['#fff6c8', '#ffd24d'])) +
        star(50, 36, 5, '#fff8d6') + pathd('M39 28C39 38 42 45 46 48', 'none', '', ' stroke="rgba(255,255,255,.55)" stroke-width="1.6" stroke-linecap="round"');
      return s;
    };
    D.tree = function (Pn) {
      let s = Pn.shadow(50, 85, 30, 10);
      s += poly([[47, 84], [53, 84], [52.4, 72], [47.6, 72]], Pn.h(TRUNK));
      [[76, 26, 46], [60, 20, 31], [45, 14, 16]].forEach(function (t) {
        s += poly([[50, t[2]], [50 - t[1], t[0]], [50, t[0] + 3.4]], Pn.v(['#4fc464', '#2a8a45'])) + poly([[50, t[2]], [50, t[0] + 3.4], [50 + t[1], t[0]]], Pn.v(['#2f9a4a', '#1d6634']));
      });
      s += strokePath('M30 70Q50 78 68 66', '#ffd24d', 1, 'ct-bulb', ' stroke-dasharray="1.6 2.2"') + strokePath('M36 54Q50 61 63 52', '#ffd24d', 1, 'ct-bulb', ' stroke-dasharray="1.6 2.2"');
      [[38, 66, '#ff4d5e'], [58, 70, '#5ad7ff'], [46, 73, '#ffc21f'], [64, 63, '#ff4fa3'], [44, 55, '#5ad7ff'], [56, 50, '#ff4d5e'], [50, 40, '#ffc21f'], [33, 72, '#ffc21f'], [52, 60, '#ff4fa3']].forEach(function (o) {
        s += circ(o[0], o[1], 2, o[2]) + circ(o[0] - .6, o[1] - .6, .6, 'rgba(255,255,255,.7)');
      });
      s += Pn.glow(50, 13, 9, '#ffe27a') + star(50, 13, 6, '#ffd24d');
      const g1 = { x: 30, y: 89, a: 9, b: 9, h: 7 }, g2 = { x: 70, y: 88, a: 8, b: 10, h: 6 };
      s += box(Pn, g1, [['#ff6b6b', '#e04848'], ['#c03636', '#a12a2a']], '#ff8f8f') + seg(lift(lerp(fp(g1, 7).L, fp(g1, 7).F, .5), 0), lerp(fp(g1, 0).L, fp(g1, 0).F, .5), '#ffd24d', 1.2) +
        box(Pn, g2, [['#6fb6ff', '#4a8fe8'], ['#3a6fc0', '#2d58a0']], '#9fd0ff') + seg(lerp(fp(g2, 6).F, fp(g2, 6).R, .5), lerp(fp(g2, 0).F, fp(g2, 0).R, .5), '#ffd24d', 1.2);
      return s;
    };
    D.oak = function (Pn) {
      return Pn.shadow(50, 85, 30, 10) + treeAt(Pn, 50, 85, 20, 19, LEAF) + circ(42, 38, 2.4, 'rgba(255,255,255,.18)');
    };
    D.sakura = function (Pn) {
      let s = Pn.shadow(50, 84, 30, 10);
      s += pathd('M47 85C47.5 76 46 70 43 64L46 63C49 69 51 72 53 64L56 65C54 72 53 78 53.5 85Z', Pn.h(['#8a5a48', '#5a3a2e'])) +
        canopy(Pn, 50, 46, 21, PINK) + circ(43, 37, 2.2, 'rgba(255,255,255,.35)');
      [[30, 80], [70, 82], [64, 88], [36, 88], [24, 70], [76, 66]].forEach(function (p) { s += ell(p[0], p[1], 1.5, .9, '#ffb3d1'); });
      return s;
    };
    D.flowers = function (Pn) {
      let s = Pn.shadow(50, 85, 36, 12);
      s += cyl(Pn, 50, 84, 29, 0, 5, ['#e7e2ee', '#a69fb6'], ['#a06a3c', '#7d532f']);
      const fl = [[36, 74, '#ff4d6d'], [50, 70, '#ffc21f'], [64, 74, '#c58bff'], [29, 80, '#ffc21f'], [43, 80, '#ff8fb8'], [57, 79, '#ff4d6d'], [71, 80, '#ff8fb8'], [37, 86, '#c58bff'], [50, 86, '#ff4d6d'], [63, 86, '#ffc21f']];
      fl.forEach(function (f) {
        const x = f[0], y = f[1];
        s += seg([x, y], [x, y - 10], '#3c8c38', 1.3) + ell(x - 2, y - 4, 2.4, 1, '#5fc24c') +
          pathd('M' + (x - 3.2) + ' ' + (y - 11) + 'Q' + (x - 3.6) + ' ' + (y - 17) + ' ' + (x - 1.4) + ' ' + (y - 17.4) + 'L' + x + ' ' + (y - 15) + 'L' + (x + 1.4) + ' ' + (y - 17.4) + 'Q' + (x + 3.6) + ' ' + (y - 17) + ' ' + (x + 3.2) + ' ' + (y - 11) + 'Q' + x + ' ' + (y - 8.6) + ' ' + (x - 3.2) + ' ' + (y - 11) + 'Z', f[2]) +
          pathd('M' + (x - 1.8) + ' ' + (y - 15.5) + 'Q' + (x - 2.2) + ' ' + (y - 12) + ' ' + x + ' ' + (y - 10.6), 'none', '', ' stroke="rgba(255,255,255,.45)" stroke-width=".8"');
      });
      return s;
    };
    D.bench = function (Pn) {
      let s = Pn.shadow(50, 84, 38, 11);
      s += bush(Pn, 80, 70, 6.4) + benchAt(Pn, 47, 82, 1.7) + bush(Pn, 18, 88, 4.6, ['#ffd0e6', '#ff8fb8', '#d9548a']);
      return s;
    };
    D.lantern = function (Pn) {
      let s = Pn.shadow(50, 86, 22, 7);
      s += cyl(Pn, 50, 86, 6, 0, 5, ['#6b7088', '#2f3245'], ['#5b6078', '#3d4156']) +
        poly([[48.4, 82], [51.6, 82], [51, 34], [49, 34]], Pn.h(['#7b8098', '#353849'])) +
        seg([45, 40], [55, 40], '#4a4e63', 1.6) +
        Pn.glow(50, 26, 22, '#ffd36b') +
        poly([[42, 18], [58, 18], [50, 10]], Pn.v(['#5b6078', '#2f3245'])) + circ(50, 9, 1.8, '#ffc21f') +
        poly([[43.5, 18], [56.5, 18], [55, 31], [45, 31]], Pn.v(['#fff8d6', '#ffd36b', '#ffb21f']), 'ct-lampglass') +
        seg([50, 18], [50, 31], 'rgba(60,50,40,.4)', .8) +
        poly([[44, 31], [56, 31], [54.5, 34], [45.5, 34]], '#3d4156');
      return s;
    };
    D.windmill = function (Pn) {
      let s = Pn.shadow(50, 86, 34, 11);
      const g = fp({ x: 50, y: 82, a: 24, b: 24 }, 0), t = fp({ x: 50, y: 82, a: 13, b: 13 }, 40);
      s += poly([g.L, g.F, t.F, t.L], Pn.v(WALL.cream[0])) + poly([g.F, g.R, t.R, t.F], Pn.v(WALL.cream[1])) +
        poly([lerp(g.L, g.F, .3), lerp(g.L, g.F, .58), lift(lerp(g.L, g.F, .56), 11), lift(lerp(g.L, g.F, .32), 11)], Pn.v(DOOR)) +
        roundWin(Pn, lift(lerp(lerp(g.L, g.F, .45), lerp(t.L, t.F, .45), .55), 0), 2);
      s += roofHip(Pn, { x: 50, y: 82, a: 13, b: 13, z: 40, h: 0 }, 11, ROOF.red, 1.5);
      const hub = [43, 41];
      let bl = '';
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + k * Math.PI / 2, c = Math.cos(a), si = Math.sin(a), nx = -si, ny = c;
        const p0 = [hub[0] + c * 4, hub[1] + si * 4], p1 = [hub[0] + c * 27, hub[1] + si * 27];
        bl += seg(hub, p1, '#7a4a26', 1.6) + poly([add(p0, [nx * .7, ny * .7]), add(p1, [nx * .7, ny * .7]), add(p1, [nx * 7.4, ny * 7.4]), add(p0, [nx * 5.4, ny * 5.4])], 'rgba(250,244,230,.95)', '', ' stroke="#8a6a48" stroke-width=".8"') +
          seg(add(p0, [nx * 3, ny * 3]), add(p1, [nx * 4, ny * 4]), '#b49a78', .7);
      }
      s += grp('ct-spin ct-slow', bl + circ(hub[0], hub[1], 28, 'none')) + circ(hub[0], hub[1], 2.8, '#5e3d22');
      return s;
    };
    D.fountain = function (Pn) {
      let s = Pn.shadow(50, 86, 40, 12);
      s += cyl(Pn, 50, 85, 31, 0, 8, ['#eeeaf4', '#b3acc4', '#8a829c'], STONE_T) + ell(50, 77, 26, 12.6, Pn.v(['#7fd8ff', '#2f8fd0'])) +
        ell(50, 77, 18, 8.4, 'none', '', ' stroke="rgba(255,255,255,.35)" stroke-width=".8"') +
        cyl(Pn, 50, 80, 3.8, 0, 19, ['#eeeaf4', '#8a829c']) + ell(50, 61, 12, 4.4, Pn.v(['#eeeaf4', '#b3acc4'])) + ell(50, 60.6, 10, 3.2, '#8fe0ff') +
        cyl(Pn, 50, 61, 1.8, 0, 6, ['#eeeaf4', '#8a829c']);
      s += grp('ct-water', strokePath('M50 53C44 48 39 52 37 59', 'rgba(200,240,255,.9)', 1.6) + strokePath('M50 53C56 48 61 52 63 59', 'rgba(200,240,255,.9)', 1.6) +
        strokePath('M39 62C33 63 30 67 29 74', 'rgba(200,240,255,.75)', 1.4) + strokePath('M61 62C67 63 70 67 71 74', 'rgba(200,240,255,.75)', 1.4) +
        circ(50, 50, 1.6, '#e6f8ff') + circ(46, 49, 1, '#e6f8ff') + circ(54, 49, 1, '#e6f8ff'));
      return s;
    };
    D.pond = function (Pn) {
      let s = Pn.shadow(50, 84, 42, 13);
      s += ell(50, 76, 38, 17, '#7d7790') + ell(50, 75, 34, 14.6, Pn.r(WATER)) + ell(40, 71, 7, 2, 'rgba(255,255,255,.35)');
      [[18, 78], [26, 87], [40, 91], [58, 91], [74, 87], [83, 78], [80, 68], [22, 68]].forEach(function (p, i) { s += ell(p[0], p[1], 4.4 - (i % 3) * .6, 2.6, Pn.r(['#e6e2ee', '#8f88a0'])); });
      s += ell(64, 80, 5, 2.2, '#4fae45') + ell(30, 76, 4, 1.8, '#5fc24c') + circ(31, 75, 1.2, '#ff8fb8') +
        ell(54, 70, 6, 3.4, Pn.v(['#fff07a', '#ffc21f'])) + circ(58.5, 65.5, 3, '#ffd23f') + poly([[61, 65], [64.5, 66], [61, 67]], '#ff8a1f') + circ(59.2, 64.6, .7, '#2a1a10') +
        ell(54, 73.4, 7, 1.2, 'rgba(255,255,255,.3)');
      return s;
    };
    D.statue = function (Pn) {
      let s = Pn.shadow(50, 85, 30, 10);
      const pl = { x: 50, y: 82, a: 22, b: 22, h: 16 };
      s += box(Pn, pl, WALL.stone, STONE_T) + quad('L', pl, 5, 5, 17, 9, Pn.v(['#ffe27f', '#d99a00']));
      s += pathd('M40 62C40 50 44 44 50 44C56 44 60 50 60 62Z', Pn.h(['#e6e2ee', '#a69fb6', '#7d7690'])) +
        circ(50, 37, 6.4, Pn.r(['#f2eff6', '#a69fb6'])) +
        strokePath('M57 50L64 34', '#c1bbcd', 3.2) + circ(64.5, 32.5, 2.6, '#c1bbcd') + Pn.glow(64.5, 28, 8, '#ffd36b') + pathd('M64.5 24c-2 2.6-2 4.4 0 5.6c2-1.2 2-3 0-5.6Z', '#ffc21f');
      return s;
    };
    D.carousel = function (Pn) {
      let s = Pn.shadow(50, 86, 40, 12);
      s += cyl(Pn, 50, 84, 32, 0, 5, ['#ffd1dc', '#d9668a'], ['#fff2f6', '#f4cdd9']);
      [-24, -12, 0, 12, 24].forEach(function (dx, i) {
        const y = 79 + Math.sqrt(Math.max(0, 1 - dx * dx / (28 * 28))) * 11;
        s += seg([50 + dx, y], [50 + dx, 44 + Math.abs(dx) * .1], '#ffc21f', 1.2) + ell(50 + dx, y - 9 - (i % 2) * 3, 4, 2.6, '#ffffff') + circ(50 + dx + 3, y - 11 - (i % 2) * 3, 1.6, '#ffffff');
      });
      const n = 8;
      for (let k = 0; k < n; k++) {
        const a0 = Math.PI * k / n, a1 = Math.PI * (k + 1) / n;
        s += poly([[50, 18], [50 + Math.cos(a0) * 34, 44 + Math.sin(a0) * 9], [50 + Math.cos(a1) * 34, 44 + Math.sin(a1) * 9]], k % 2 ? '#ffffff' : '#ff4d6d');
      }
      for (let k = 0; k < n; k++) { const a = Math.PI * (k + .5) / n; s += circ(50 + Math.cos(a) * 34, 44 + Math.sin(a) * 9 + 1.6, 2, k % 2 ? '#ff4d6d' : '#ffffff'); }
      s += flag(Pn, [50, 18], 10, ['#ffd24d', '#ffa000']);
      return s;
    };

    // Масштаб (навколо точки землі 50,84) і зсув угору — щоб будівлі займали ≈80% ділянки й стояли по центру
    const FIT = {
      house: [1.16, -2], garden: [1.06, -7], workshop: [1.12, -3], market: [1.1, -3], greenhouse: [1.08, -7], mine: [1, -4],
      cafe: [1.1, -3], park: [1, -5], observatory: [1.1, -1], skyscraper: [1.04, 0], monument: [1.08, -1], tree: [1.06, -1],
      oak: [1.08, -1], flowers: [1.06, -6], bench: [1.1, -6], lantern: [1.04, 0], sakura: [1.06, -1], windmill: [1.06, -1],
      fountain: [1.04, -4], pond: [1.02, -8], statue: [1.1, -2], carousel: [1, -1],
    };
    /* ---------- Картинки замість SVG: assets/buildings/<тип>-<рівень> (промти — assets/prompts.js) ----------
       [ширина, низ, верх] — рамка картинки в координатах 0…100; масив — окреме значення для кожного рівня.
       Картинка вписується в рамку й стає по центру на її нижній край. Немає файлу — малюємо SVG. */
    const PIC = {
      house: [[68, 74, 86], 92, [17, 1, -11]], garden: [86, 92, [54, 41, 32]], workshop: [[66, 74, 82], 92, [32, 12, 7]],
      market: [[62, 70, 78], 92, [33, 26, 8]], greenhouse: [[62, 74, 86], 92, [42, 40, 32]], mine: [84, 92, [32, 14, 14]],
      cafe: [[60, 74, 84], 92, [33, 33, 22]], park: [86, 94, [37, 35, 7]], observatory: [[52, 66, 70], 93, [19, 10, 10]],
      skyscraper: [[48, 50, 64], 93, [11, 3, -1]], monument: [66, 95, 7], tree: [58, 91, 2], oak: [52, 87, 16], flowers: [62, 86, 48],
      bench: [70, 87, 52], lantern: [28, 89, 5], sakura: [56, 87, 19], windmill: [60, 92, 7], fountain: [66, 95, 43],
    };
    function picUrl(type, lvl) { return PIC[type] && C.game && C.game.url ? C.game.url('buildings/' + type + '-' + lvl) : ''; }
    function picture(pen, type, lvl, src) {
      function of(v) { return Array.isArray(v) ? v[lvl - 1] : v; }
      const p = PIC[type], w = of(p[0]), bottom = p[1], h = n1(Math.max((bottom - of(p[2])) * 1.1, w * 0.62));
      return {
        w: w, bottom: bottom,
        g: pen.shadow(50, bottom - w * .2, w * .6, w * .2) +
          '<image href="' + esc(src) + '" x="' + n1(50 - w / 2) + '" y="' + n1(bottom - h) + '" width="' + w + '" height="' + h + '" preserveAspectRatio="xMidYMax meet"/>',
      };
    }
    // Тіло ілюстрації без обгортки: { defs, g, pic? }. mode: 'full' | 'occ'
    function body(type, lvl, mode) {
      MODE = mode || 'full';
      const pen = new Pen(type + lvl);
      const src = picUrl(type, lvl);
      if (src) {
        try { const pic = picture(pen, type, lvl, src); return { defs: pen.defs, g: pic.g, pic: pic }; } finally { MODE = 'full'; }
      }
      let b = '';
      try { b = (D[type] || D.oak)(pen, lvl); } finally { MODE = 'full'; }
      const f = FIT[type] || [1, 0], k = f[0];
      const tf = k !== 1 || f[1] ? '<g transform="matrix(' + k + ' 0 0 ' + k + ' ' + n1(50 * (1 - k)) + ' ' + n1(84 * (1 - k) + f[1]) + ')">' + b + '</g>' : b;
      return { defs: pen.defs, g: tf };
    }
    function build(type, lvl) {
      const r = body(type, lvl);
      return '<svg class="ct-svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">' + (r.defs ? '<defs>' + r.defs + '</defs>' : '') + r.g + '</svg>';
    }
    function ctxId(ctx) { return String(ctx || 'x').replace(/[^\w-]/g, ''); }
    function art(type, lvl, ctx) {
      const l = clamp(lvl || 1, 1, B[type] ? levels(type) : 1);
      const k = type + l;
      if (!tpl[k]) tpl[k] = build(type, l);
      return tpl[k].split('§').join(ctxId(ctx));
    }
    /* Для сцени: вміст без <svg> (у координатах 0…100), з відтінком часу доби.
       mode 'occ' — без defs: посилається на градієнти повної копії з тим самим ctx. */
    art.g = function (type, lvl, ctx, time, mode) {
      const l = clamp(lvl || 1, 1, B[type] ? levels(type) : 1);
      const k = type + l + '|' + (time || 'day') + '|' + (mode || 'full');
      if (!tpl[k]) {
        const r = body(type, l, mode);
        let s = tintStr((mode !== 'occ' && r.defs ? '<defs>' + r.defs + '</defs>' : '') + r.g, time);
        if (r.pic && TINT[time]) {
          // картинку не перефарбувати по кольорах — темнимо фільтром сцени; під освітленими будівлями — тепле світло
          s = s.replace('<image ', '<image filter="url(#cts-tint)" ');
          if (mode !== 'occ' && B[type] && B[type].lit) {
            const w = r.pic.w;
            s = '<ellipse class="ct-glo" cx="50" cy="' + n1(r.pic.bottom - w * .18) + '" rx="' + n1(w * .7) + '" ry="' + n1(w * .3) + '" fill="url(#cts-pool)"/>' + s;
          }
        }
        tpl[k] = s;
      }
      return tpl[k].split('§').join(ctxId(ctx));
    };
    // Зʼявилися/зникли картинки — зібрати ілюстрації заново
    art.rev = 0;
    art.clear = function () { Object.keys(tpl).forEach(function (k) { delete tpl[k]; }); art.rev++; };
    art.fit = FIT;
    return art;
  })();

  /* ==========================================================
     СТАН
     ========================================================== */
  let st = null;          // Colony.mod('city')
  let root = null;        // контейнер вкладки
  let visible = false;
  let renderTimer = null;
  let placing = null;     // { type } — купівля; { gift: k } — подарунок st.free[k]
  let clockTimer = null;
  let lastTime = null;

  function newPlot(type, lvl, spent) { return { t: type, l: lvl || 1, at: C.today(), earned: 0, spent: spent || 0 }; }
  function defaults() {
    const plots = new Array(PLOTS).fill(null);
    plots[0] = newPlot('house', 2);
    plots[1] = newPlot('cafe', 1);
    plots[2] = newPlot('garden', 1);
    plots[5] = newPlot('house', 1);
    plots[7] = newPlot('oak', 1);
    return {
      v: 5, name: 'Затишне', plots: plots,
      free: [],                        // [{ t, name, season }] — безкоштовні подарунки (Монумент сезону)
      bonus: {},                       // type -> { at, prize, reqId } — останній запит бонусу
      incomeLog: [], incomeTotal: 0, lastIncome: null, lastPayDate: null,
      stageBest: 0, megaPrize: false, everUnlocked: [], newTypes: [], monuments: 0, seasons: [],
    };
  }
  /* ---------- Перенесення старих мап ----------
     v3 і раніше: 48 ділянок 6×8, місто росло «від центру» (порядок OLD48) → нова ділянка k = стара з рангом k.
     Ще старіші: 30 ділянок 6×5 (від перехрестя) → будівлі по черзі на ділянки 0, 1, 2… */
  function oldOrder48() {
    const OC = 6, OR = 8, U = 0.4;
    function pos(i) { const r = Math.floor(i / OC), c = i % OC; return { x: c + 0.5 + U * Math.floor(c / 2), y: r + 0.5 + U * Math.floor(r / 2) }; }
    const cx = (OC + U * 2) / 2, cy = (OR + U * 3) / 2;
    function d(i) { const p = pos(i); return Math.round(Math.sqrt((p.x - cx) * (p.x - cx) + (p.y - cy) * (p.y - cy)) * 1e4) / 1e4; }
    return Array.from({ length: OC * OR }, function (_, k) { return k; }).sort(function (a, b) { return d(a) - d(b) || a - b; });
  }
  function oldOrder30() {
    const OC = 6, OR = 5, RR = 2, RC = 3;
    function d(idx) { const pr = Math.floor(idx / OC), pc = idx % OC; const r = pr < RR ? pr : pr + 1, c = pc < RC ? pc : pc + 1; return Math.abs(r - RR) + Math.abs(c - RC); }
    return Array.from({ length: OC * OR }, function (_, k) { return k; }).sort(function (a, b) { return d(a) - d(b) || a - b; });
  }
  // Повертає { plots, map: старий індекс → новий }
  function migratePlots(old, v) {
    const plots = new Array(PLOTS).fill(null);
    const map = {};
    if (old.length === PLOTS && v < 4) {
      oldOrder48().forEach(function (oi, k) { plots[k] = old[oi] || null; map[oi] = k; });
      return { plots: plots, map: map };
    }
    const order = old.length === 30 ? oldOrder30() : old.map(function (_, i) { return i; });
    let k = 0;
    order.forEach(function (i) { if (old[i] && k < PLOTS) { plots[k] = old[i]; map[i] = k; k++; } });
    return { plots: plots, map: map };
  }
  function normalize(x) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) x = {};
    const ver = num(x.v, 0);
    if (!Array.isArray(x.plots)) x.plots = defaults().plots;
    else if (x.plots.length !== PLOTS || ver < 4) {
      const m = migratePlots(x.plots, ver);
      x.plots = m.plots.map(function (p) { return p && typeof p === 'object' && B[p.t] ? p : null; });
      // будівлі за межами відкритих ділянок (старі мапи) — на перші вільні відкриті ділянки
      const open = STAGES[clamp(Math.max(num(x.stageBest, 0) | 0, cityInfo(x.plots, 0).stage), 0, STAGES.length - 1)].plots;
      const moved = {};
      for (let i = open; i < PLOTS; i++) {
        if (!x.plots[i]) continue;
        const j = x.plots.findIndex(function (p, k) { return !p && k < open; });
        if (j < 0) break;
        x.plots[j] = x.plots[i]; x.plots[i] = null; moved[i] = j;
      }
      Object.keys(m.map).forEach(function (oi) { if (moved[m.map[oi]] !== undefined) m.map[oi] = moved[m.map[oi]]; });
      // «+N» над будівлями після переносу — на нових місцях
      if (x.lastIncome && x.lastIncome.per && typeof x.lastIncome.per === 'object') {
        const per = {};
        Object.keys(x.lastIncome.per).forEach(function (i) { if (m.map[i] !== undefined) per[m.map[i]] = x.lastIncome.per[i]; });
        x.lastIncome.per = per;
      }
    }
    x.plots = x.plots.map(function (p) {
      if (!p || typeof p !== 'object' || !B[p.t]) return null;
      p.l = clamp(num(p.l, 1) | 0, 1, levels(p.t));
      p.earned = Math.max(0, num(p.earned, 0));
      if (typeof p.spent !== 'number' || !isFinite(p.spent)) {
        let s = typeof p.paid === 'number' && isFinite(p.paid) ? p.paid : 0;
        if (s) for (let i = 1; i < p.l; i++) s += B[p.t].cost[i] || 0;
        p.spent = s;
      }
      if (typeof p.at !== 'string') p.at = C.today();
      return p;
    });
    // Колишній «інвентар» (монументи, сховані прикраси) → безкоштовні подарунки в каталозі
    if (!Array.isArray(x.free)) x.free = Array.isArray(x.inv) ? x.inv.slice() : [];
    x.free = x.free.filter(function (it) { return it && typeof it === 'object' && B[it.t]; }).map(function (it) {
      return { t: it.t, name: typeof it.name === 'string' ? it.name.slice(0, 40) : '', season: typeof it.season === 'string' ? it.season : '' };
    });
    ['incomeLog', 'everUnlocked', 'newTypes', 'seasons'].forEach(function (k) { if (!Array.isArray(x[k])) x[k] = []; });
    x.incomeLog = x.incomeLog.filter(function (e) { return e && typeof e === 'object' && typeof e.d === 'string'; }).slice(-14);
    x.everUnlocked = x.everUnlocked.filter(function (t) { return typeof t === 'string' && !!B[t]; });
    x.newTypes = x.newTypes.filter(function (t) { return typeof t === 'string' && B[t] && !B[t].gift && !B[t].legacy; });
    if (!x.bonus || typeof x.bonus !== 'object' || Array.isArray(x.bonus)) x.bonus = {};
    if (x.lastIncome && (typeof x.lastIncome !== 'object' || !x.lastIncome.per || typeof x.lastIncome.per !== 'object')) x.lastIncome = null;
    if (x.lastIncome === undefined) x.lastIncome = null;
    if (typeof x.lastPayDate !== 'string') x.lastPayDate = null;
    x.incomeTotal = Math.max(0, num(x.incomeTotal, 0));
    x.monuments = Math.max(0, num(x.monuments, 0) | 0);
    x.megaPrize = !!x.megaPrize;
    if (typeof x.name !== 'string' || !x.name.trim()) x.name = 'Затишне';
    x.name = x.name.trim().slice(0, 24);
    x.v = 5;
    x.stageBest = clamp(Math.max(num(x.stageBest, 0) | 0, cityInfo(x.plots, 0).stage), 0, STAGES.length - 1);
    return x;
  }
  function save() { C.save(); }

  /* ==========================================================
     ОБЧИСЛЕННЯ
     ========================================================== */
  // Дохід кожної будівлі (з бонусом стадії) — саме стільки й буде нараховано
  function plotIncome(p, mult) { const b = B[p.t]; return b.inc ? Math.round((b.inc[p.l - 1] || 0) * mult) : 0; }
  function cityInfo(plots, best) {
    let dev = 0, count = 0;
    plots.forEach(function (p) { if (!p) return; dev += B[p.t].dev[p.l - 1] || 0; count++; });
    const stage = clamp(Math.max(stageOfDev(dev), best || 0), 0, STAGES.length - 1);
    const mult = stageMult(stage);
    let income = 0;
    plots.forEach(function (p) { if (p) income += plotIncome(p, mult); });
    return { dev: dev, stage: stage, mult: mult, income: income, count: count };
  }
  function myInfo() { return cityInfo(st.plots, st.stageBest); }   // стадія власного міста не падає
  function incOf(type, lvl, info) { const b = B[type]; return b.inc ? Math.round(b.inc[lvl - 1] * info.mult) : 0; }
  function countType(plots, type) { let n = 0; plots.forEach(function (p) { if (p && p.t === type) n++; }); return n; }
  function plotIdxOf(type) { for (let i = 0; i < PLOTS; i++) if (st.plots[i] && st.plots[i].t === type) return i; return -1; }
  function firstFree(plots, stage) {
    for (let i = 0; i < PLOTS; i++) if (!plots[i] && plotOpen(i, stage)) return i;
    return -1;
  }
  function buildCost(type) {
    const b = B[type];
    const n = countType(st.plots, type);
    return b.kind === 'income' && n ? Math.round(b.cost[0] * (1 + COPY_MARKUP * n) / 5) * 5 : b.cost[0];
  }
  function spentOf(p) { return Math.max(0, num(p.spent, 0)); }
  // Ліміт доходу міста за робочий день: INCOME_CAP (40%) від балів, які оператор зазвичай заробляє сам за день
  function ownDaily() {
    const s = C.opState('me');
    const h = s.hist.slice(-5);
    if (!h.length) return 25;
    const avg = h.reduce(function (a, x) { return a + x.pts; }, 0) / h.length;
    return Math.max(5, Math.round(avg * INCOME_CAP));
  }
  function inSeason(b) { return !b.seasonal || b.seasonal.indexOf(Number(C.today().slice(5, 7))) >= 0; }

  /* ---------- Звʼязок з експедицією ---------- */
  function unlockCp(type) { return C.CHECKPOINTS.find(function (c) { return c.unlocks.indexOf(type) >= 0; }) || null; }
  function passedList() { return C.passed(C.MY_TEAM); }

  // Чи можна купити будівлю (без урахування вільної ділянки). why — повний текст (тост), short — для картки
  function buildCheck(type, info) {
    const b = B[type];
    const cp = unlockCp(type);
    if (b.gift) return { ok: false, code: 'lock', short: cp ? cp.name : 'Експедиція', why: cp ? 'Подарунок, коли команда долетить до «' + cp.name + '»' : 'Подарунок експедиції' };
    if (cp && passedList().indexOf(cp.id) < 0) return { ok: false, code: 'lock', short: cp.name, why: 'Відкриється, коли команда долетить до «' + cp.name + '»' };
    if (b.needStage && info.stage < b.needStage) return { ok: false, code: 'stage', short: 'Стадія «' + STAGES[b.needStage].name + '»', why: 'Відкриється на стадії «' + STAGES[b.needStage].name + '»' };
    if (!inSeason(b)) return { ok: false, code: 'season', short: 'Не сезон', why: 'Лише в листопаді–грудні' };
    if (countType(st.plots, type) >= b.max) return { ok: false, code: 'max', short: b.max === 1 ? 'Уже є' : 'Ліміт ' + b.max, why: b.max === 1 ? 'Уже є у вашому місті' : 'Максимум ' + b.max + ' на місто' };
    const have = C.available('me'), cost = buildCost(type);
    if (have < cost) return { ok: false, code: 'poor', miss: cost - have, short: '', why: 'Бракує ' + P(cost - have) };
    return { ok: true, code: 'ok', short: '', why: '' };
  }
  // Що дає будівля: { big, note } — великий рядок і одна коротка примітка
  function givesParts(type, lvl, info, p) {
    const b = B[type];
    if (b.kind === 'income') return { big: '+' + incOf(type, lvl, info) + ' Point/день', note: 'за кожен робочий день з балами' };
    if (b.kind === 'bonus') { const bn = b.bonus[lvl - 1]; return { big: '+' + C.PRIZES[bn.prize].minutes + ' хв перерви', note: 'раз на ' + daysWord(bn.cd) + ' · погоджує керівник' }; }
    if (b.gift) return { big: '+' + b.dev[lvl - 1] + ' до розвитку', note: p && p.name ? '«' + p.name + '»' : 'подарунок експедиції' };
    return { big: '+' + b.dev[lvl - 1] + ' до розвитку', note: 'прикраса міста' };
  }
  function gives(type, lvl, info, p) { const g = givesParts(type, lvl, info, p); return g.big + ' ' + g.note; }
  // Один короткий рядок для каталогу
  function perkShort(type, info) {
    const b = B[type];
    if (b.kind === 'income') return '+' + incOf(type, 1, info) + ' Point/день';
    if (b.kind === 'bonus') { const bn = b.bonus[0]; return '+' + C.PRIZES[bn.prize].minutes + ' хв раз на ' + daysWord(bn.cd); }
    if (b.gift) return 'Подарунок експедиції';
    return '+' + b.dev[0] + ' до розвитку';
  }

  /* ---------- Бонусні будівлі ---------- */
  function bonusState(type) {
    const idx = plotIdxOf(type);
    if (idx < 0) return { built: false };
    const p = st.plots[idx];
    const lv = B[type].bonus[p.l - 1];
    const rec = st.bonus[type];
    if (!rec || typeof rec !== 'object' || typeof rec.at !== 'string') return { built: true, ready: true, lv: lv, p: p, idx: idx };
    const req = rec.reqId ? C.requests({ opId: 'me' }).find(function (r) { return r.id === rec.reqId; }) : null;
    const status = req ? req.status : 'approved';
    const left = lv.cd - C.diffDays(rec.at, C.today());
    if (status === 'declined') return { built: true, ready: true, declined: true, lv: lv, p: p, idx: idx };
    if (status === 'pending') return { built: true, ready: false, pending: true, lv: lv, p: p, idx: idx };
    if (left <= 0) return { built: true, ready: true, lv: lv, p: p, idx: idx };
    return { built: true, ready: false, cooldown: true, left: left, lv: lv, p: p, idx: idx };
  }
  function readyBonuses() { return BONUS_TYPES.filter(function (t) { const s = bonusState(t); return s.built && s.ready; }).length; }
  function bonusStatusText(bs) {
    if (bs.ready) return bs.declined ? 'Минулий запит відхилено — можна знову' : 'Можна забрати зараз';
    if (bs.pending) return 'Чекає погодження керівника';
    return 'Наступний раз — через ' + daysWord(bs.left);
  }

  /* ---------- Час доби — за годинником ---------- */
  function timeOfDay() { const h = new Date().getHours(); return h >= 6 && h < 17 ? 'day' : h >= 17 && h < 21 ? 'evening' : 'night'; }

  /* ==========================================================
     РЕНДЕР
     ========================================================== */
  function setHTML(node, html) {
    if (!node || node.__ctHtml === html) return false;
    node.innerHTML = html;
    node.__ctHtml = html;
    return true;
  }
  function q(sel) { return root ? root.querySelector(sel) : null; }
  // Ілюстрація на «ділянці»-підкладці (каталог, шторки, бонуси)
  function artHTML(type, lvl, size, ctx) {
    return '<span class="ct-art ct-g-' + B[type].ground + (size ? ' ct-art-' + size : '') + '" aria-hidden="true">' + ART(type, lvl || 1, ctx) + '</span>';
  }

  /* ==========================================================
     СЦЕНА МІСТА (v5): живе ізометричне містечко замість сітки
     Світ — координати (u, v): u іде «↘», v — «↙». Екран (одиниці сцени): X = u − v, Y = (u + v) / 2.
     • Вулиці — уздовж осей (лінії GL, крок 150); на (150,150) — кільце з фонтаном; угорі — небо,
       пагорби, річка з мостами й пішохідним місточком, біля річки — сквер.
     • 48 ділянок LOTS різного розміру вздовж вулиць; двері будівлі — до ближчої вулиці (дзеркало).
       По 12 ділянок на район стадії: Село → Містечко → Місто → Мегаполіс. Кожна стадія «віддаляє
       камеру» (VIEWS) і відкриває район нижче; наступний район — під хмарою туману з підписом.
     • Шари: статичний SVG (небо, земля, вулиці, будівлі й дерева за глибиною) →
       SVG руху (авто, автобус, трамвай, люди, пес, човен, хмари, птахи) →
       SVG перекриття (верхні частини будівель і крони поверх руху; туман; підсвітка вільних ділянок) →
       HTML-кнопки ділянок (≥ 44 px) і підпис туману.
     • Рух — один requestAnimationFrame ≈30 к/с; пауза, коли вкладку сховано, сцена поза екраном
       або ввімкнено «менше руху» (тоді люди й авто стоять на місцях).
     ========================================================== */
  const SCENE = (function () {
    const SVGNS = 'http://www.w3.org/2000/svg';
    const RH = 9, RO = 14, LANE = 4.5, WALK = 11.5;          // пів-асфальту, край тротуару, смуга авто, лінія тротуару
    const GL = [0, 150, 300, 450, 600];                       // вулиці: v = c (уздовж u) і u = c (уздовж v)
    const RB = { u: 150, v: 150, r0: 14, r1: 30, r2: 35, rl: 22 };   // кільце
    const TOP = -165, HZ = -128, RIV = 7;                     // верх сцени, горизонт, пів-ширини річки
    const VIEWS = [
      { x: 150, y1: 138, fog: 100 },
      { x: 180, y1: 264, fog: 226 },
      { x: 210, y1: 398, fog: 360 },
      { x: 240, y1: 522, fog: 0 },
    ];
    const PSC = [1, 1.1, 1.22, 1.32];                         // люди трохи більші, коли камера далі
    // Ділянки: [u, v, розмір]. 0–11 Село, 12–23 Містечко, 24–35 Місто, 36–47 Мегаполіс
    const LOT_RAW = [
      [-38, -38, 42], [-88, -37, 40], [-37, -88, 40], [38, 38, 42], [-38, 38, 38], [38, -38, 38],
      [88, 37, 38], [37, 88, 38], [-128, -36, 34], [-36, -128, 34], [-36, 74, 30], [74, -36, 30],
      [110, 110, 26], [118, 74, 30], [74, 118, 30], [36, -82, 34], [-82, 36, 34], [184, 40, 32],
      [188, 76, 30], [192, 108, 30], [40, 184, 32], [76, 188, 30], [108, 192, 30], [196, 196, 36],
      [256, 256, 40], [262, 206, 36], [206, 262, 36], [262, 112, 38], [112, 262, 38], [336, 186, 36],
      [186, 336, 36], [340, 262, 38], [262, 340, 38], [338, 338, 38], [338, 224, 30], [224, 338, 30],
      [414, 414, 34], [414, 352, 34], [352, 414, 34], [412, 262, 38], [262, 412, 38], [486, 336, 36],
      [336, 486, 36], [490, 412, 38], [412, 490, 38], [530, 372, 32], [372, 530, 32], [488, 488, 40],
    ];
    const PARK = { u1: -112, v1: -112, u2: -62, v2: -62 };    // сквер біля річки
    const SQ = { u1: 62, v1: 62, u2: 95, v2: 95, u: 78.5, v: 78.5 };   // площа з фонтаном біля перехрестя

    /* ---------- геометрія ---------- */
    function P(u, v) { return [u - v, (u + v) / 2]; }
    function P3(u, v, z) { return [u - v, (u + v) / 2 - z]; }
    function S2W(x, y) { return [y + x / 2, y - x / 2]; }
    function n1(x) { return Math.round(x * 10) / 10; }
    function ps(p) { return n1(p[0]) + ' ' + n1(p[1]); }
    function dp(pts) { return 'M' + pts.map(ps).join('L') + 'Z'; }
    function poly(pts, fill, ex) { return '<path d="' + dp(pts) + '" fill="' + fill + '"' + (ex || '') + '/>'; }
    function quadW(u1, v1, u2, v2) { return [P(u1, v1), P(u2, v1), P(u2, v2), P(u1, v2)]; }
    function ellW(u, v, r, fill, ex) { const c = P(u, v); return '<ellipse cx="' + n1(c[0]) + '" cy="' + n1(c[1]) + '" rx="' + n1(r * 1.4142) + '" ry="' + n1(r * 0.7071) + '" fill="' + fill + '"' + (ex || '') + '/>'; }
    function ln(p, q, stroke, w, ex) { return '<path d="M' + ps(p) + 'L' + ps(q) + '" stroke="' + stroke + '" stroke-width="' + w + '" fill="none"' + (ex || '') + '/>'; }
    function circ(x, y, r, fill, ex) { return '<circle cx="' + n1(x) + '" cy="' + n1(y) + '" r="' + n1(r) + '" fill="' + fill + '"' + (ex || '') + '/>'; }
    function ell(x, y, rx, ry, fill, ex) { return '<ellipse cx="' + n1(x) + '" cy="' + n1(y) + '" rx="' + n1(rx) + '" ry="' + n1(ry) + '" fill="' + fill + '"' + (ex || '') + '/>'; }
    function riverY(x) { return -108 + 3.2 * Math.sin((x + 40) / 38) + 1.4 * Math.sin(x / 17); }
    function shadeHex(hex, k) {
      const s = hex.slice(1), c = [0, 2, 4].map(function (i) { return parseInt(s.slice(i, i + 2), 16); });
      return '#' + c.map(function (x) { return hx2(clamp(Math.round(k <= 1 ? x * k : x + (255 - x) * (k - 1)), 0, 255)); }).join('');
    }

    /* ---------- вулиці ---------- */
    const STREETS = [];
    GL.forEach(function (c) {
      const a = Math.max(-262 + c, -254 - c), b = Math.min(262 + c, 1084 - c);
      if (b > a) { STREETS.push({ ax: 'u', c: c, a: a, b: b }); STREETS.push({ ax: 'v', c: c, a: a, b: b }); }
    });
    STREETS.forEach(function (st) {
      st.x = STREETS.filter(function (o) { return o.ax !== st.ax && o.c >= st.a && o.c <= st.b && st.c >= o.a && st.c <= o.b; })
        .map(function (o) { return o.c; });
    });
    function W(st, t, off) { return st.ax === 'u' ? [t, st.c + off] : [st.c + off, t]; }
    function WP(st, t, off) { const w = W(st, t, off); return P(w[0], w[1]); }
    function band(st, t1, t2, o1, o2) { return [WP(st, t1, o1), WP(st, t2, o1), WP(st, t2, o2), WP(st, t1, o2)]; }
    function isRB(st, x) { return st.c === RB.u && x === RB.v; }
    function gapOf(st, x) { return isRB(st, x) ? RB.r2 : RO; }
    // відкриті відрізки вулиці між перехрестями
    function openSegs(st, pad) {
      const g = st.x.map(function (x) { return [x - gapOf(st, x) - pad, x + gapOf(st, x) + pad]; }).sort(function (a, b) { return a[0] - b[0]; });
      const out = []; let t = st.a;
      g.forEach(function (q) { if (q[0] > t) out.push([t, q[0]]); t = Math.max(t, q[1]); });
      if (st.b > t) out.push([t, st.b]);
      return out;
    }
    function inStreet(u, v, pad) {
      for (let i = 0; i < STREETS.length; i++) {
        const st = STREETS[i], t = st.ax === 'u' ? u : v, o = st.ax === 'u' ? v - st.c : u - st.c;
        if (t >= st.a - pad && t <= st.b + pad && Math.abs(o) < RO + pad) return true;
      }
      const du = u - RB.u, dv = v - RB.v;
      return du * du + dv * dv < (RB.r2 + pad) * (RB.r2 + pad);
    }

    /* ---------- ділянки ---------- */
    const LOTS = LOT_RAW.map(function (a, i) {
      const u = a[0], v = a[1], s = a[2], h = s / 2;
      const nv = GL.filter(function (c) { return c > v + h; })[0], nu = GL.filter(function (c) { return c > u + h; })[0];
      const dv = nv === undefined ? 1e9 : nv - (v + h), du = nu === undefined ? 1e9 : nu - (u + h);
      const c = P(u, v);
      return { i: i, u: u, v: v, s: s, u1: u - h, u2: u + h, v1: v - h, v2: v + h, x: c[0], y: c[1], d: Math.floor(i / 12), flip: du + 2 < dv };
    });
    function inLot(u, v, pad) {
      for (let i = 0; i < LOTS.length; i++) { const l = LOTS[i]; if (u > l.u1 - pad && u < l.u2 + pad && v > l.v1 - pad && v < l.v2 + pad) return true; }
      return false;
    }
    function inPark(u, v, pad) {
      return (u > PARK.u1 - pad && u < PARK.u2 + pad && v > PARK.v1 - pad && v < PARK.v2 + pad) || (u > SQ.u1 - pad && u < SQ.u2 + pad && v > SQ.v1 - pad && v < SQ.v2 + pad);
    }

    /* ---------- дерева й ліхтарі (детерміновано, один раз) ---------- */
    const TREES = (function () {
      const rnd = V.rng('ct-town-v5');
      const out = [];
      for (let gu = -290; gu <= 830; gu += 17) {
        for (let gv = -290; gv <= 830; gv += 17) {
          const u = gu + (rnd() - 0.5) * 12, v = gv + (rnd() - 0.5) * 12;
          const roll = rnd(), kr = rnd(), rr = rnd(), tone = Math.floor(rnd() * 3);
          const p = P(u, v);
          if (p[0] < -266 || p[0] > 266 || p[1] > 545 || p[1] < riverY(p[0]) + RIV + 5) continue;
          const kind = kr < 0.52 ? 0 : kr < 0.76 ? 1 : 2;
          const r = kind === 2 ? 3 + rr * 1.6 : 4.6 + rr * 2.6;
          if (inStreet(u, v, r + 1.5) || inLot(u, v, r + 3.5) || inPark(u, v, 3)) continue;
          const near = inLot(u, v, 26);
          if (roll > (near ? 0.34 : 0.66)) continue;
          out.push({ u: u, v: v, r: r, kind: kind, tone: tone });
        }
      }
      // сквер біля річки
      [[-104, -70, 6.4, 0, 1], [-70, -104, 6, 0, 0], [-100, -96, 5.4, 1, 0], [-74, -84, 3.6, 2, 2], [-84, -74, 3.4, 2, 1], [-106, -82, 3.4, 2, 0]].forEach(function (t) {
        out.push({ u: t[0], v: t[1], r: t[2], kind: t[3], tone: t[4] });
      });
      return out;
    })();
    const LAMPS = (function () {
      const out = [];
      STREETS.forEach(function (st, si) {
        let side = si % 2 ? 1 : -1;
        for (let t = st.a + 18; t < st.b - 10; t += 50) {
          side = -side;
          if (st.x.some(function (x) { return Math.abs(t - x) < gapOf(st, x) + 10; })) continue;
          const w = W(st, t, side * (RO - 1.2)), p = P(w[0], w[1]);
          if (p[1] < riverY(p[0]) + RIV + 3 || Math.abs(p[0]) > 258 || p[1] > 538) continue;
          out.push({ u: w[0], v: w[1] });
        }
      });
      return out;
    })();

    /* ---------- палітра сцени (день; увечері/вночі — через tintStr) ---------- */
    const SKY = {
      day: ['#4F9DE6', '#BFE3FF', '#FFF4B8'],
      evening: ['#2B2466', '#F59A6B', '#FFB067'],
      night: ['#050820', '#1A2462', '#F4F1FF'],
    };
    const GROUND = { grass: '#78bf5c', yard: '#d9cdb5', plaza: '#d7d2ca', soil: '#9a6c45', park: '#7ec65f', rock: '#aaa49a', water: '#78bf5c' };
    const LEAF = [['#b4ec86', '#62b24c', '#3a7d33'], ['#9fdc78', '#4e9c41', '#2d6a2c'], ['#e2e785', '#a8c34a', '#6f8f2d']];
    const CARS = ['#e8473c', '#2f7fe0', '#f2c230', '#f1f1ec', '#3c4252', '#33b07a', '#ff8a2a', '#8b6cff', '#e85d9a'];
    const SKIN = ['#f6d5bd', '#e3aa82', '#cf9068', '#b5754e', '#8f5638', '#f0c3a2'];
    const HAIR = ['#1f1612', '#3b261b', '#8a4f2a', '#e0b061', '#2a2a33', '#c9c9d1', '#6e2b33'];
    const SHIRT = ['#8b6cff', '#00b8d9', '#ff7a1a', '#2fbf71', '#ff4fa3', '#ffb800', '#4a6cf7', '#e5484d', '#14b8a6', '#f4f4f4'];
    const PANTS = ['#2b3550', '#3d3d48', '#5a4632', '#1f2a44', '#6b7280', '#2f4f3f'];
    function tc(col, time) { return /^#[0-9a-f]{6}$/.test(col) && TINT[time] ? tintHex(col, time) : col; }

    /* ---------- виміри будівель на ділянці ---------- */
    const ANCH = { house: 79, garden: 77, workshop: 78, market: 79, greenhouse: 78, mine: 80, cafe: 78, park: 78, observatory: 82, skyscraper: 82,
      monument: 82, tree: 85, oak: 85, flowers: 84, bench: 82, lantern: 86, sakura: 84, windmill: 82, fountain: 84, pond: 76, statue: 82, carousel: 84 };
    const TOPS = { house: [28, 14, 4], garden: [62, 50, 42], workshop: [40, 22, 18], market: [40, 34, 18], greenhouse: [52, 50, 42], mine: [36, 18, 18],
      cafe: [40, 40, 30], park: [42, 40, 12], observatory: [26, 18, 18], skyscraper: [14, 6, 2], monument: 14, tree: 8, oak: 22, flowers: 56,
      bench: 60, lantern: 8, sakura: 24, windmill: 12, fountain: 48, pond: 60, statue: 22, carousel: 16 };
    const ADJ = { garden: 0.9, park: 0.92, greenhouse: 0.95, fountain: 0.82, pond: 0.86, mine: 0.94, oak: 0.8, sakura: 0.78, tree: 0.85, lantern: 0.5, flowers: 0.72, bench: 0.6, statue: 0.8, windmill: 0.92 };
    function fitOf(t) { return ART.fit[t] || [1, 0]; }
    function place(l, p) {
      const f = fitOf(p.t);
      const K = l.s / 44 * (ADJ[p.t] || 1);
      const ay = 84 + ((ANCH[p.t] || 80) - 84) * f[0] + f[1];
      const tp = TOPS[p.t], top = Array.isArray(tp) ? tp[clamp(p.l, 1, tp.length) - 1] : (tp || 20);
      const yt = 84 + (top - 84) * f[0] + f[1];
      const tr = l.flip
        ? 'matrix(' + n1(-K * 1000) / 1000 + ' 0 0 ' + n1(K * 1000) / 1000 + ' ' + n1(l.x + 50 * K) + ' ' + n1(l.y - ay * K) + ')'
        : 'matrix(' + n1(K * 1000) / 1000 + ' 0 0 ' + n1(K * 1000) / 1000 + ' ' + n1(l.x - 50 * K) + ' ' + n1(l.y - ay * K) + ')';
      return { K: K, tr: tr, h: Math.max(l.s * 0.5, (ay - yt) * K) };
    }

    /* ---------- дрібні об'єкти ---------- */
    function treeSVG(x, y, r, kind, tone, occ) {
      const g = 'url(#cts-l' + tone + ')';
      if (kind === 1) {          // ялинка
        let s = occ ? '' : ell(x + r * 0.4, y + 0.4, r * 0.95, r * 0.4, 'rgba(20,40,20,.26)') + poly([[x - 0.8, y], [x + 0.8, y], [x + 0.8, y - 4], [x - 0.8, y - 4]], '#6b4630');
        for (let k = 0; k < 3; k++) {
          const yb = y - 3 - k * r * 0.72, w = r * (1 - k * 0.24), h = r * 1.25;
          if (occ && yb > y - 10.5) continue;
          s += poly([[x - w, yb], [x, yb - h], [x, yb + 0.6]], '#4f9a52') + poly([[x, yb - h], [x + w, yb], [x, yb + 0.6]], '#357a40');
        }
        return s;
      }
      if (kind === 2) {          // кущ
        if (occ) return '';
        return ell(x + 1, y + 0.3, r * 1.2, r * 0.45, 'rgba(20,40,20,.24)') + circ(x - r * 0.6, y - r * 0.5, r * 0.7, g) + circ(x + r * 0.6, y - r * 0.45, r * 0.66, g) + circ(x, y - r * 0.8, r * 0.8, g);
      }
      const th = r + 6, cy = y - th - r * 0.62;
      if (occ) return circ(x, cy, r * 0.8, g);
      return ell(x + r * 0.5, y + 0.4, r * 1.05, r * 0.42, 'rgba(20,40,20,.28)') +
        poly([[x - 0.9, y], [x + 0.9, y], [x + 0.6, y - th - r * 0.3], [x - 0.6, y - th - r * 0.3]], '#7a5236') +
        circ(x - r * 0.55, y - th - r * 0.25, r * 0.62, g) + circ(x + r * 0.55, y - th - r * 0.2, r * 0.58, g) +
        circ(x, cy, r * 0.95, g) + circ(x - r * 0.32, cy - r * 0.32, r * 0.3, 'rgba(255,255,255,.16)');
    }
    function lampSVG(x, y) {
      return ell(x, y + 0.3, 1.8, 0.7, 'rgba(0,0,0,.25)') + ln([x, y], [x, y - 19], '#4a4f63', 1.1) +
        '<path d="M' + ps([x, y - 19]) + 'q0 -2 2.6 -2" stroke="#4a4f63" stroke-width=".9" fill="none"/>' +
        circ(x + 2.8, y - 20.4, 7.5, 'url(#cts-glow)', ' class="ct-glo"') +
        poly([[x + 1.4, y - 21.6], [x + 4.2, y - 21.6], [x + 3.6, y - 20.2], [x + 2, y - 20.2]], '#3d4156') +
        ell(x + 2.8, y - 19.9, 1.1, 0.6, '#ffe9a3', ' class="ct-lampglass"');
    }
    function benchSVG(x, y, flip) {
      const k = flip ? -1 : 1;
      return poly([[x - 3 * k, y - 2.5], [x + 1 * k, y - 0.5], [x + 1 * k, y - 1.3], [x - 3 * k, y - 3.3]], '#a56c3c') +
        poly([[x - 3 * k, y - 3.3], [x + 1 * k, y - 1.3], [x + 1 * k, y - 4.4], [x - 3 * k, y - 6.4]], '#c88a52') +
        ln([x - 2.6 * k, y - 2.4], [x - 2.6 * k, y - 0.6], '#3d3f4f', 0.6) + ln([x + 0.6 * k, y - 0.6], [x + 0.6 * k, y + 1], '#3d3f4f', 0.6);
    }

    /* ---------- порядок малювання (глибина) ---------- */
    function depthSort(objs) {
      const n = objs.length;
      objs.forEach(function (o) {
        o.bx0 = o.u1 - o.v2; o.bx1 = o.u2 - o.v1; o.by1 = (o.u2 + o.v2) / 2; o.by0 = (o.u1 + o.v1) / 2 - o.h;
        o.key = o.u1 + o.u2 + o.v1 + o.v2; o.inn = 0; o.out = [];
      });
      function behind(a, b) { return a.u2 <= b.u1 + 0.01 || a.v2 <= b.v1 + 0.01; }
      for (let i = 0; i < n; i++) {
        const a = objs[i];
        for (let j = i + 1; j < n; j++) {
          const b = objs[j];
          if (a.bx1 <= b.bx0 || b.bx1 <= a.bx0 || a.by1 <= b.by0 || b.by1 <= a.by0) continue;
          const ab = behind(a, b), ba = behind(b, a);
          if (ab && !ba) { a.out.push(b); b.inn++; } else if (ba && !ab) { b.out.push(a); a.inn++; }
        }
      }
      const ready = objs.filter(function (o) { return !o.inn; });
      const res = [];
      while (res.length < n) {
        if (!ready.length) {   // цикл (не мав би траплятися) — беремо найближчий до «заду»
          const rest = objs.filter(function (o) { return res.indexOf(o) < 0; }).sort(function (a, b) { return a.key - b.key; });
          ready.push(rest[0]); rest[0].inn = 0;
        }
        let bi = 0;
        for (let k = 1; k < ready.length; k++) if (ready[k].key < ready[bi].key) bi = k;
        const o = ready.splice(bi, 1)[0];
        if (res.indexOf(o) >= 0) continue;
        res.push(o);
        o.out.forEach(function (b) { b.inn--; if (b.inn === 0) ready.push(b); });
      }
      return res;
    }

    /* ==========================================================
       ПОБУДОВА СТАТИЧНИХ ШАРІВ
       m = { stage, time, plots, placing, view }
       ========================================================== */
    function viewOf(stage) { const vw = VIEWS[clamp(stage, 0, 3)]; return { x0: -vw.x, x1: vw.x, y0: TOP, y1: vw.y1, w: vw.x * 2, h: vw.y1 - TOP, fog: vw.fog }; }
    function inView(vw, x0, y0, x1, y1, pad) { pad = pad || 0; return x1 > vw.x0 - pad && x0 < vw.x1 + pad && y1 > vw.y0 - pad && y0 < vw.y1 + pad; }
    function lotOpen(l, m) { return l.d <= m.stage; }

    function defsSVG(time) {
      const sky = SKY[time] || SKY.day;
      let s = '<linearGradient id="cts-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + sky[0] + '"/><stop offset="1" stop-color="' + sky[1] + '"/></linearGradient>' +
        '<linearGradient id="cts-wat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6fcdf3"/><stop offset="1" stop-color="#3a90cc"/></linearGradient>' +
        '<radialGradient id="cts-glow"><stop offset="0" stop-color="#FFE6A0" stop-opacity=".95"/><stop offset=".4" stop-color="#FFD36B" stop-opacity=".4"/><stop offset="1" stop-color="#FFD36B" stop-opacity="0"/></radialGradient>' +
        '<radialGradient id="cts-pool"><stop offset="0" stop-color="#FFD98A" stop-opacity=".5"/><stop offset="1" stop-color="#FFD98A" stop-opacity="0"/></radialGradient>';
      LEAF.forEach(function (c, i) { s += '<radialGradient id="cts-l' + i + '" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="' + c[0] + '"/><stop offset=".55" stop-color="' + c[1] + '"/><stop offset="1" stop-color="' + c[2] + '"/></radialGradient>'; });
      // той самий відтінок часу доби для будівель-картинок
      const t = TINT[time];
      const flt = t ? '<filter id="cts-tint" color-interpolation-filters="sRGB"><feComponentTransfer>' +
        ['R', 'G', 'B'].map(function (ch, i) { return '<feFunc' + ch + ' type="linear" slope="' + t[i] + '" intercept="' + (t[i + 3] / 255).toFixed(3) + '"/>'; }).join('') +
        '</feComponentTransfer></filter>' : '';
      return tintStr(s, time) + flt;
    }

    function skySVG(m, vw) {
      const t = m.time, sky = SKY[t] || SKY.day;
      let s = '<rect x="' + (vw.x0 - 2) + '" y="' + (TOP - 2) + '" width="' + (vw.w + 4) + '" height="' + (HZ - TOP + 8) + '" fill="url(#cts-sky)"/>';
      if (t === 'night' || t === 'evening') {
        const rnd = V.rng('ct-stars');
        for (let i = 0; i < 46; i++) {
          const x = vw.x0 + rnd() * vw.w, y = TOP + 2 + rnd() * (HZ - TOP - 12), r = 0.35 + rnd() * 0.65, o = 0.35 + rnd() * 0.6;
          if (t === 'evening' && (i % 3 || y > TOP + 18)) continue;
          s += circ(x, y, r, '#FFFFFF', ' opacity="' + n1(o * 10) / 10 + '"' + (i % 5 === 0 ? ' class="ct-twk"' : ''));
        }
      }
      if (t === 'day') s += circ(vw.x1 - 92, TOP + 15, 15, '#FFE88A', ' opacity=".28"') + circ(vw.x1 - 92, TOP + 15, 8, sky[2]);
      else if (t === 'evening') s += circ(vw.x1 - 70, HZ - 3, 18, '#FFB067', ' opacity=".3"') + circ(vw.x1 - 70, HZ - 3, 10, sky[2]);
      else s += circ(vw.x0 + 38, TOP + 16, 13, '#C8CCFF', ' opacity=".14"') + circ(vw.x0 + 38, TOP + 16, 7, sky[2]) + circ(vw.x0 + 41, TOP + 14, 6, sky[0], ' opacity=".85"');
      return s;
    }

    function groundSVG(m, vw) {
      const X0 = vw.x0 - 4, X1 = vw.x1 + 4;
      let g = '';
      // пагорби на обрії й дальній берег
      const rh = V.rng('ct-hills');
      for (let x = X0 - 20; x < X1 + 30; x += 30 + rh() * 14) {
        g += ell(x, HZ + 3, 26 + rh() * 18, 8 + rh() * 9, ['#5a9a58', '#4b8a4e', '#62a35c'][Math.floor(rh() * 3)]);
      }
      let far = 'M' + n1(X0) + ' ' + n1(HZ);
      for (let x = X0; x <= X1 + 8; x += 8) far += 'L' + n1(x) + ' ' + n1(riverY(x) - RIV + 1);
      far += 'L' + n1(X1 + 8) + ' ' + n1(HZ) + 'Z';
      g += '<path d="' + far + '" fill="#6eae58"/>';
      const rf = V.rng('ct-far');
      for (let x = X0 + 4; x < X1; x += 7 + rf() * 9) {
        const y = HZ + 2.5 + rf() * Math.max(1, riverY(x) - RIV - HZ - 6), r = 1.8 + rf() * 1.6;
        if (rf() < 0.12) {   // далекий будиночок
          g += poly([[x - 3, y], [x + 3, y], [x + 3, y - 3], [x - 3, y - 3]], '#efe2c8') + poly([[x - 3.6, y - 3], [x + 3.6, y - 3], [x, y - 6]], '#d0644a');
        } else g += ln([x, y], [x, y - 2], '#6b4630', 0.6) + circ(x, y - 2 - r * 0.6, r, ['#4f9a48', '#5aa64f', '#3f8840'][Math.floor(rf() * 3)]);
      }
      // земля нижче річки
      g += '<rect x="' + n1(X0) + '" y="' + n1(-118) + '" width="' + n1(X1 - X0) + '" height="' + n1(vw.y1 + 125) + '" fill="' + GROUND.grass + '"/>';
      const rg = V.rng('ct-grass');
      for (let i = 0; i < 120; i++) {
        const x = -260 + rg() * 520, y = -100 + rg() * 640, k = rg();
        if (!inView(vw, x - 30, y - 10, x + 30, y + 10)) continue;
        g += k < 0.5 ? ell(x, y, 14 + rg() * 22, 6 + rg() * 8, k < 0.25 ? '#6aaf50' : '#86c967', ' opacity=".55"')
          : '<path d="M' + ps([x, y]) + 'l-.8 -2.2M' + ps([x + 1.2, y]) + 'l.4 -2.6M' + ps([x + 2.4, y]) + 'l1 -2" stroke="#5c9d45" stroke-width=".55" fill="none"/>';
      }
      // сквер біля річки
      g += poly(quadW(PARK.u1, PARK.v1, PARK.u2, PARK.v2), '#86cb66') +
        poly(quadW(PARK.u1 + 2, PARK.v1 + 2, PARK.u2 - 2, PARK.v2 - 2), '#7cc35e') +
        poly(quadW(PARK.u1, -89, PARK.u2, -85), '#e2d2a6') + poly(quadW(-89, PARK.v1, -85, PARK.v2), '#e2d2a6') +
        ellW(-87, -87, 9, '#e2d2a6') + ellW(-87, -87, 6.4, '#8fd06c');
      // річка
      let bank = 'M' + n1(X0) + ' ' + n1(riverY(X0) - RIV - 1.6), wat = 'M' + n1(X0) + ' ' + n1(riverY(X0) - RIV);
      for (let x = X0 + 6; x <= X1 + 6; x += 6) { bank += 'L' + n1(x) + ' ' + n1(riverY(x) - RIV - 1.6); wat += 'L' + n1(x) + ' ' + n1(riverY(x) - RIV); }
      for (let x = X1 + 6; x >= X0; x -= 6) { bank += 'L' + n1(x) + ' ' + n1(riverY(x) + RIV + 2.2); wat += 'L' + n1(x) + ' ' + n1(riverY(x) + RIV); }
      g += '<path d="' + bank + 'Z" fill="#dcc893"/><path d="' + wat + 'Z" fill="url(#cts-wat)"/>';
      const rw = V.rng('ct-wave');
      for (let i = 0; i < 18; i++) {
        const x = X0 + rw() * (X1 - X0), y = riverY(x) + (rw() - 0.5) * RIV * 1.2;
        g += '<path d="M' + ps([x - 3, y]) + 'q1.5 -1 3 0t3 0" stroke="#e8f8ff" stroke-width=".5" fill="none" opacity=".7"/>';
      }
      // вулиці: тротуари → асфальт → бордюри, розмітка, переходи
      let walks = '', asph = '', marks = '', zebra = '';
      STREETS.forEach(function (st) {
        walks += poly(band(st, st.a, st.b, -RO, RO), '#cfc8bb');
        asph += poly(band(st, st.a, st.b, -RH, RH), '#4c4f5d');
        openSegs(st, 0).forEach(function (sg) {
          [-1, 1].forEach(function (sd) {
            marks += ln(WP(st, sg[0], sd * RH), WP(st, sg[1], sd * RH), '#ebe6dc', 0.7) + ln(WP(st, sg[0], sd * RO), WP(st, sg[1], sd * RO), '#a99f8f', 0.5);
          });
          if (sg[1] - sg[0] > 10) marks += ln(WP(st, sg[0] + 3, 0), WP(st, sg[1] - 3, 0), '#f3f0e6', 0.75, ' stroke-dasharray="5 5"');
        });
        st.x.forEach(function (x) {
          const g0 = isRB(st, x) ? RB.r2 + 1 : RH + 0.8, g1 = isRB(st, x) ? RB.r2 + 5.5 : RO - 0.8;
          [-1, 1].forEach(function (sd) {
            const t0 = x + sd * g0, t1 = x + sd * g1;
            for (let o = -RH + 1.2; o < RH - 1; o += 2.9) zebra += poly(band(st, Math.min(t0, t1), Math.max(t0, t1), o, o + 1.5), '#f2f0ea');
          });
        });
      });
      g += walks + ellW(RB.u, RB.v, RB.r2, '#cfc8bb') + asph + ellW(RB.u, RB.v, RB.r1, '#4c4f5d') + marks + zebra +
        ellW(RB.u, RB.v, RB.rl, 'none', ' stroke="#f3f0e6" stroke-width=".6" stroke-dasharray="4 4"') +
        ellW(RB.u, RB.v, RB.r0 + 1.4, '#e7e2d6') + ellW(RB.u, RB.v, RB.r0, '#84c865');
      // трамвайні рейки (Мегаполіс)
      if (m.stage >= 3) {
        const st = STREETS.find(function (s) { return s.ax === 'v' && s.c === 300; });
        [-LANE, LANE].forEach(function (o) { [-1.6, 1.6].forEach(function (d) { g += ln(WP(st, st.a, o + d), WP(st, st.b, o + d), '#8e93a6', 0.55); }); });
      }
      // мости через річку (вулиці на краях)
      STREETS.forEach(function (st) {
        if (st.c !== 0) return;
        let tc0 = null;
        for (let t = st.a; t < 0; t += 1) { const p = WP(st, t, 0); if (p[1] >= riverY(p[0]) + RIV + 2) { tc0 = t; break; } }
        if (tc0 === null || tc0 <= st.a + 1) return;
        const t1 = st.a, t2 = tc0 + 1;
        const sideO = st.ax === 'u' ? RO : RO;
        g += poly([WP(st, t1, sideO), WP(st, t2, sideO), [WP(st, t2, sideO)[0], WP(st, t2, sideO)[1] + 3.4], [WP(st, t1, sideO)[0], WP(st, t1, sideO)[1] + 3.4]], st.ax === 'u' ? '#8a8f9f' : '#9aa0b0');
        [-RO, RO].forEach(function (o) {
          g += ln([WP(st, t1, o)[0], WP(st, t1, o)[1] - 2.4], [WP(st, t2, o)[0], WP(st, t2, o)[1] - 2.4], '#e7e2d6', 0.8);
          for (let t = t1; t <= t2; t += 4) { const q = WP(st, t, o); g += ln(q, [q[0], q[1] - 2.4], '#e7e2d6', 0.5); }
        });
      });
      // пішохідний місточок у сквері
      const by0 = riverY(0) + RIV + 2.5, by1 = riverY(0) - RIV - 2.2;
      g += poly([[-3.4, by0], [3.4, by0], [3.4, by1], [-3.4, by1]], '#b98a5a') + poly([[-3.4, by0], [3.4, by0], [3.4, by0 + 1.6], [-3.4, by0 + 1.6]], '#8a5f3a');
      [-3.4, 3.4].forEach(function (x) { g += ln([x, by0 - 2.6], [x, by1 - 2.6], '#7a5236', 0.6); for (let y = by1; y <= by0; y += 3) g += ln([x, y], [x, y - 2.6], '#7a5236', 0.45); });
      // ділянки
      m.lots.forEach(function (l) {
        const p = m.plots[l.i];
        if (!p && !lotOpen(l, m)) return;
        if (!inView(vw, l.x - l.s, l.y - l.s / 2, l.x + l.s, l.y + l.s / 2, 4)) return;
        const gcol = p ? (GROUND[B[p.t].ground] || GROUND.grass) : '#86c868';
        g += poly([P(l.u1, l.v2), P(l.u2, l.v2), P(l.u2, l.v1)].map(function (q) { return [q[0], q[1] + 1.2]; }).concat([P(l.u2, l.v1), P(l.u2, l.v2), P(l.u1, l.v2)]), shadeHex(p ? gcol : '#83c766', 0.72));
        g += poly(quadW(l.u1, l.v1, l.u2, l.v2), p ? gcol : '#8acb6b');
        if (!p) {
          // ділянка під забудову: газон, мотузка на кілочках, табличка «+»
          const rr = V.rng('ct-lot' + l.i);
          for (let k = 0; k < 5; k++) { const q = P(l.u1 + 4 + rr() * (l.s - 8), l.v1 + 4 + rr() * (l.s - 8)); g += ell(q[0], q[1], 3 + rr() * 4, 1.4 + rr() * 1.6, k % 2 ? '#7fbf62' : '#97d478', ' opacity=".8"'); }
          g += poly(quadW(l.u1 + 1.5, l.v1 + 1.5, l.u2 - 1.5, l.v2 - 1.5), 'none', ' stroke="#e9dcc0" stroke-width=".45" opacity=".8"');
          [[l.u1 + 1.5, l.v1 + 1.5], [l.u2 - 1.5, l.v1 + 1.5], [l.u2 - 1.5, l.v2 - 1.5], [l.u1 + 1.5, l.v2 - 1.5]].forEach(function (c) { const q = P(c[0], c[1]); g += ln(q, [q[0], q[1] - 2.4], '#b88a5a', 0.9); });
          const sx = l.x + l.s * 0.18, sy = l.y + l.s * 0.18;
          g += ln([sx, sy], [sx, sy - 7], '#7a5236', 0.9) + poly([[sx - 4.2, sy - 9.8], [sx + 4.2, sy - 7.7], [sx + 4.2, sy - 4.2], [sx - 4.2, sy - 6.3]], '#f6ead2') +
            poly([[sx - 4.2, sy - 6.3], [sx + 4.2, sy - 4.2], [sx + 4.2, sy - 3.6], [sx - 4.2, sy - 5.7]], '#c9b490') +
            ln([sx - 1.7, sy - 6.4], [sx + 1.7, sy - 5.6], '#2fa24e', 1) + ln([sx, sy - 7.9], [sx, sy - 4.2], '#2fa24e', 1);
        } else if (B[p.t].ground === 'yard' || B[p.t].ground === 'plaza') {
          g += poly(quadW(l.u1 + 2, l.v1 + 2, l.u2 - 2, l.v2 - 2), 'none', ' stroke="' + shadeHex(gcol, 0.86) + '" stroke-width=".5"');
        }
      });
      // площа: бруківка, візерунок навколо фонтана, клумби
      g += poly(quadW(SQ.u1, SQ.v1, SQ.u2, SQ.v2).map(function (q) { return [q[0], q[1] + 1]; }), '#b7ad99') + poly(quadW(SQ.u1, SQ.v1, SQ.u2, SQ.v2), '#e4dccb') +
        poly(quadW(SQ.u1 + 2, SQ.v1 + 2, SQ.u2 - 2, SQ.v2 - 2), 'none', ' stroke="#cfc4ae" stroke-width=".6"') +
        ellW(SQ.u, SQ.v, 12.5, '#d5c9b1') + ellW(SQ.u, SQ.v, 10.5, '#e9e2d3') + ellW(SQ.u, SQ.v, 12.5, 'none', ' stroke="#c4b79c" stroke-width=".5" stroke-dasharray="1.5 1.5"');
      [[SQ.u1 + 2, SQ.v1 + 2], [SQ.u2 - 8, SQ.v1 + 2], [SQ.u1 + 2, SQ.v2 - 8], [SQ.u2 - 8, SQ.v2 - 8]].forEach(function (c, i) {
        g += poly(quadW(c[0], c[1], c[0] + 6, c[1] + 6), '#6fb653');
        const rf = V.rng('ct-bed' + i);
        for (let k = 0; k < 6; k++) { const q = P(c[0] + 1 + rf() * 4, c[1] + 1 + rf() * 4); g += circ(q[0], q[1] - 0.6, 0.75, ['#ff5d7a', '#ffd23f', '#c58bff', '#ff9a3d'][k % 4]); }
      });
      // світлові плями від ліхтарів
      if (m.time !== 'day') {
        m.lamps.concat([{ u: SQ.u1 + 2.5, v: SQ.v1 + 2.5 }, { u: SQ.u2 - 2.5, v: SQ.v2 - 2.5 }]).forEach(function (o) { const p = P(o.u, o.v); g += ell(p[0] + 2.8, p[1] + 1, 13, 6, 'url(#cts-pool)'); });
      }
      return g;
    }

    // Об'єкти з глибиною: будівлі, дерева, ліхтарі, лавки, фонтани
    function objectsOf(m, vw) {
      const objs = [];
      m.lots.forEach(function (l) {
        const p = m.plots[l.i];
        if (!p || !inView(vw, l.x - l.s * 1.4, l.y - 120, l.x + l.s * 1.4, l.y + l.s, 0)) return;
        const pl = place(l, p), ctx = 'm' + l.i;
        const t = m.time;
        const HB = 10;
        const L = P(l.u1, l.v2), F = P(l.u2, l.v2), R = P(l.u2, l.v1);
        const xl = Math.min(L[0], l.x - 50 * pl.K) - 2, xr = Math.max(R[0], l.x + 50 * pl.K) + 2, yt = l.y - pl.h - 12;
        const clip = [[xl, yt], [xr, yt], [xr, R[1] - HB], [R[0], R[1] - HB], [F[0], F[1] - HB], [L[0], L[1] - HB], [xl, L[1] - HB]];
        objs.push({
          u1: l.u1, u2: l.u2, v1: l.v1, v2: l.v2, h: pl.h + 6,
          svg: '<g class="ct-bg" id="cts-b' + l.i + '"><g transform="' + pl.tr + '">' + ART.g(p.t, p.l, ctx, t) + '</g></g>',
          occ: '<clipPath id="cts-c' + l.i + '"><path d="' + dp(clip) + '"/></clipPath><g id="cts-o' + l.i + '" clip-path="url(#cts-c' + l.i + ')"><g transform="' + pl.tr + '">' + ART.g(p.t, p.l, ctx, t, 'occ') + '</g></g>',
        });
      });
      m.trees.forEach(function (tr) {
        const p = P(tr.u, tr.v);
        if (!inView(vw, p[0] - 12, p[1] - 30, p[0] + 12, p[1] + 4, 2)) return;
        const r = tr.r * 0.5;
        objs.push({ u1: tr.u - r, u2: tr.u + r, v1: tr.v - r, v2: tr.v + r, h: tr.r * 2.8 + 8,
          svg: tintStr(treeSVG(p[0], p[1], tr.r, tr.kind, tr.tone), m.time), occ: tintStr(treeSVG(p[0], p[1], tr.r, tr.kind, tr.tone, true), m.time) });
      });
      m.lamps.forEach(function (o) {
        const p = P(o.u, o.v);
        if (!inView(vw, p[0] - 8, p[1] - 26, p[0] + 8, p[1] + 2, 2)) return;
        objs.push({ u1: o.u - 0.6, u2: o.u + 0.6, v1: o.v - 0.6, v2: o.v + 0.6, h: 22, svg: tintStr(lampSVG(p[0], p[1]), m.time), occ: '' });
      });
      // площа: фонтан, лавки, дерева, ліхтарі
      if (inView(vw, -40, 40, 40, 100)) {
        const sp = P(SQ.u, SQ.v);
        objs.push({ u1: SQ.u - 7, u2: SQ.u + 7, v1: SQ.v - 7, v2: SQ.v + 7, h: 18,
          svg: '<g transform="matrix(.3 0 0 .3 ' + n1(sp[0] - 15) + ' ' + n1(sp[1] - 25.3) + ')">' + ART.g('fountain', 1, 'sq', m.time) + '</g>', occ: '' });
        [[SQ.u - 1, SQ.v - 14.5, 1], [SQ.u - 14.5, SQ.v - 1, 0], [SQ.u + 13, SQ.v + 1.5, 1], [SQ.u + 1.5, SQ.v + 13, 0]].forEach(function (b) {
          const p = P(b[0], b[1]);
          objs.push({ u1: b[0] - 1.5, u2: b[0] + 1.5, v1: b[1] - 1.5, v2: b[1] + 1.5, h: 7, svg: tintStr(benchSVG(p[0], p[1], b[2]), m.time), occ: '' });
        });
        [[SQ.u1 + 4, SQ.v2 - 4, 5.4, 0], [SQ.u2 - 4, SQ.v1 + 4, 5, 1]].forEach(function (tr) {
          const p = P(tr[0], tr[1]);
          objs.push({ u1: tr[0] - 2.5, u2: tr[0] + 2.5, v1: tr[1] - 2.5, v2: tr[1] + 2.5, h: tr[2] * 2.8 + 8,
            svg: tintStr(treeSVG(p[0], p[1], tr[2], 0, tr[3]), m.time), occ: tintStr(treeSVG(p[0], p[1], tr[2], 0, tr[3], true), m.time) });
        });
        [[SQ.u1 + 2.5, SQ.v1 + 2.5], [SQ.u2 - 2.5, SQ.v2 - 2.5]].forEach(function (o) {
          const p = P(o[0], o[1]);
          objs.push({ u1: o[0] - 0.6, u2: o[0] + 0.6, v1: o[1] - 0.6, v2: o[1] + 0.6, h: 22, svg: tintStr(lampSVG(p[0], p[1]), m.time), occ: '' });
        });
      }
      // сквер біля річки: фонтанчик, лавки, клумби; кільце: фонтан
      const fp = P(-87, -87);
      objs.push({ u1: -91, u2: -83, v1: -91, v2: -83, h: 12, svg: '<g transform="matrix(.26 0 0 .26 ' + n1(fp[0] - 13) + ' ' + n1(fp[1] - 21.6) + ')">' + ART.g('flowers', 1, 'pk', m.time) + '</g>', occ: '' });
      [[-97, -70, 0], [-70, -97, 1], [-104, -88, 0], [-88, -104, 1]].forEach(function (b) {
        const p = P(b[0], b[1]);
        objs.push({ u1: b[0] - 1.5, u2: b[0] + 1.5, v1: b[1] - 1.5, v2: b[1] + 1.5, h: 7, svg: tintStr(benchSVG(p[0], p[1], b[2]), m.time), occ: '' });
      });
      if (inView(vw, -40, 100, 40, 200)) {
        const rp = P(RB.u, RB.v);
        objs.push({ u1: RB.u - 9, u2: RB.u + 9, v1: RB.v - 9, v2: RB.v + 9, h: 26,
          svg: '<g transform="matrix(.42 0 0 .42 ' + n1(rp[0] - 21) + ' ' + n1(rp[1] - 35.3) + ')">' + ART.g('fountain', 1, 'rb', m.time) + '</g>', occ: '' });
      }
      return depthSort(objs);
    }

    function staticSVG(m, vw, objs) {
      return '<svg class="ct-sl ct-sl-st" viewBox="' + [vw.x0, vw.y0, vw.w, vw.h].join(' ') + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' +
        '<defs>' + defsSVG(m.time) + '</defs>' + skySVG(m, vw) + tintStr(isWinter() ? snowStr(groundSVG(m, vw)) : groundSVG(m, vw), m.time) +
        '<g class="ct-objs">' + objs.map(function (o) { return o.svg; }).join('') + '</g></svg>';
    }
    function occSVG(m, vw, objs) {
      let s = objs.map(function (o) { return o.occ; }).join('');
      // туман над наступним районом
      if (vw.fog) {
        const fc = m.time === 'night' ? '#283063' : m.time === 'evening' ? '#B9A6DA' : '#E9EEFA';
        const rnd = V.rng('ct-fog' + m.stage);
        s += '<linearGradient id="cts-fg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + fc + '" stop-opacity="0"/><stop offset=".35" stop-color="' + fc + '" stop-opacity=".9"/><stop offset="1" stop-color="' + fc + '" stop-opacity=".97"/></linearGradient>' +
          '<radialGradient id="cts-fp"><stop offset=".45" stop-color="' + fc + '" stop-opacity=".92"/><stop offset="1" stop-color="' + fc + '" stop-opacity="0"/></radialGradient>' +
          '<rect x="' + (vw.x0 - 4) + '" y="' + (vw.fog - 6) + '" width="' + (vw.w + 8) + '" height="' + (vw.y1 - vw.fog + 12) + '" fill="url(#cts-fg)"/>';
        for (let x = vw.x0 - 10; x < vw.x1 + 20; x += 18 + rnd() * 10) s += circ(x, vw.fog + 4 + rnd() * 10, 15 + rnd() * 12, 'url(#cts-fp)');
      }
      // вибір ділянки: решту міста притемнено, вільні ділянки — золоті
      if (m.placing) {
        let holes = '', marks = '';
        m.lots.forEach(function (l) {
          if (m.plots[l.i] || !lotOpen(l, m)) return;
          const q = quadW(l.u1 - 2, l.v1 - 2, l.u2 + 2, l.v2 + 2);
          holes += dp(q);
          marks += poly(quadW(l.u1, l.v1, l.u2, l.v2), 'rgba(255,184,0,.2)', ' stroke="#FFB800" stroke-width="1.6" stroke-linejoin="round" class="ct-gold"');
        });
        s += '<path d="M' + (vw.x0 - 5) + ' ' + (vw.y0 - 5) + 'h' + (vw.w + 10) + 'v' + (vw.h + 10) + 'h' + (-vw.w - 10) + 'Z' + holes + '" fill="rgba(6,6,12,.46)" fill-rule="evenodd"/>' + marks;
      }
      return '<svg class="ct-sl ct-sl-oc" viewBox="' + [vw.x0, vw.y0, vw.w, vw.h].join(' ') + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' + s + '</svg>';
    }

    /* ---------- HTML-кнопки ділянок ---------- */
    function pct(v, a, w) { return n1((v - a) / w * 1000) / 10; }
    function hitsHTML(m, vw) {
      let h = '';
      m.lots.forEach(function (l) {
        const p = m.plots[l.i];
        if (!p && !lotOpen(l, m)) return;
        const hh = p ? place(l, p).h + l.s / 2 + 2 : l.s;
        const style = 'left:' + pct(l.x, vw.x0, vw.w) + '%;top:' + pct(l.y + l.s / 2, vw.y0, vw.h) + '%;width:' + pct(vw.x0 + l.s * 1.84, vw.x0, vw.w) + '%;height:' + pct(vw.y0 + hh, vw.y0, vw.h) + '%;z-index:' + (10 + Math.round(l.y / 4 + 60));
        if (!p) {
          h += '<button type="button" class="ct-lot ct-free' + (m.placing ? ' ct-target' : '') + '" data-plot="' + l.i + '" style="' + style + '" aria-label="Вільна ділянка — будувати">' +
            (m.placing ? '<span class="ct-pin" aria-hidden="true">' + I('plus', 16) + '</span>' : '') + '</button>';
          return;
        }
        const b = B[p.t];
        let mark = '', ready = false;
        if (b.kind === 'bonus') {
          const bs = bonusState(p.t);
          ready = bs.ready;
          if (bs.ready) mark = '<span class="ct-mark ct-mark-gift" aria-hidden="true">' + I('gift', 13) + '</span>';
          else if (bs.pending) mark = '<span class="ct-mark ct-mark-wait" aria-hidden="true">' + I('clock', 13) + '</span>';
        }
        const label = b.name + (levels(p.t) > 1 ? ', рівень ' + p.l : '') + (ready ? '. Бонус можна забрати' : '');
        h += '<button type="button" class="ct-lot ct-b ct-t-' + p.t + '" data-plot="' + l.i + '" style="' + style + '" aria-label="' + esc(label) + '">' + mark + '</button>';
      });
      if (vw.fog) {
        const ns = STAGES[m.stage + 1];
        h += '<button type="button" class="ct-fogtag" data-act="stage" style="top:' + pct(vw.fog + (vw.y1 - vw.fog) * 0.56, vw.y0, vw.h) + '%" aria-label="' + esc('Наступний район відкриється на стадії «' + ns.name + '»') + '">' +
          I('lock', 14) + '<span>Відкриється на стадії «' + esc(ns.name) + '»</span></button>';
      }
      return h;
    }

    /* ==========================================================
       ЖИТТЯ: авто, люди, хмари (один rAF, ≈30 к/с)
       ========================================================== */
    const VEH = {
      car: { a: 12.5, b: 6.2, h: 3.1, cab: [6.6, 5.4, 2.5] },
      bus: { a: 23, b: 7.2, h: 6.6 },
      tram: { a: 32, b: 6.8, h: 7 },
    };
    function vehSprite(kind, col, dir, time) {
      const sp = VEH[kind], ax = dir[0], fwd = dir[1] === '+';
      const T = function (c) { return tc(c, time); };
      function ext(a, b, off) { return ax === 'u' ? [-a / 2 + off, -b / 2, a / 2 + off, b / 2] : [-b / 2, -a / 2 + off, b / 2, a / 2 + off]; }
      function box(e, z, h, cL, cR, cT) {
        const L0 = P3(e[0], e[3], z), F0 = P3(e[2], e[3], z), R0 = P3(e[2], e[1], z);
        const L1 = P3(e[0], e[3], z + h), F1 = P3(e[2], e[3], z + h), R1 = P3(e[2], e[1], z + h), B1 = P3(e[0], e[1], z + h);
        return poly([L0, F0, F1, L1], cL) + poly([F0, R0, R1, F1], cR) + (cT ? poly([B1, R1, F1, L1], cT) : '');
      }
      // точка на видимій грані: side 'L' (v = max) або 'R' (u = max), t — уздовж грані від −0.5 до 0.5, z — висота
      function onFace(e, side, t, z) {
        return side === 'L' ? P3(e[0] + (e[2] - e[0]) * (t + 0.5), e[3], z) : P3(e[2], e[1] + (e[3] - e[1]) * (t + 0.5), z);
      }
      const e = ext(sp.a, sp.b, 0);
      const sideFace = ax === 'u' ? 'L' : 'R', endFace = ax === 'u' ? 'R' : 'L';
      const c0 = T(col), cL = T(shadeHex(col, 1.06)), cR = T(shadeHex(col, 0.74)), cT = T(shadeHex(col, 1.22));
      let s = '';
      // світло фар на землі
      if (time !== 'day') {
        const d = ax === 'u' ? [fwd ? 1 : -1, 0] : [0, fwd ? 1 : -1], n = [-d[1], d[0]];
        const f0 = sp.a / 2;
        const q = [[f0, -sp.b * 0.35], [f0, sp.b * 0.35], [f0 + 18, 6.5], [f0 + 18, -6.5]].map(function (k) { return P(d[0] * k[0] + n[0] * k[1], d[1] * k[0] + n[1] * k[1]); });
        s += poly(q, 'rgba(255,236,170,.26)');
      }
      s += ell(0, 0.6, sp.a * 0.62, sp.a * 0.28, 'rgba(0,0,0,.28)');
      // колеса
      [-0.32, 0.32].forEach(function (t) { const w = onFace(e, sideFace, t, 0.9); s += circ(w[0], w[1], kind === 'car' ? 0.95 : 1.15, '#1d1f27'); });
      if (kind === 'car') {
        s += box(e, 0.9, sp.h, cL, cR, c0);
        const ce = ext(sp.cab[0], sp.cab[1], (fwd ? -0.9 : 0.9));
        s += box(ce, 0.9 + sp.h, sp.cab[2], T('#3d5677'), T('#2b3f5c'), cT);
      } else if (kind === 'bus') {
        s += box(e, 1, sp.h, cL, cR, T('#e9eef6'));
        const a0 = onFace(e, sideFace, -0.46, 3.6), a1 = onFace(e, sideFace, 0.46, 3.6), b1 = onFace(e, sideFace, 0.46, 5.9), b0 = onFace(e, sideFace, -0.46, 5.9);
        s += poly([a0, a1, b1, b0], T('#2d4466'));
      } else {
        s += box(e, 1, sp.h, cL, cR, T('#e9e2cf'));
        const a0 = onFace(e, sideFace, -0.47, 3.4), a1 = onFace(e, sideFace, 0.47, 3.4), b1 = onFace(e, sideFace, 0.47, 5.8), b0 = onFace(e, sideFace, -0.47, 5.8);
        s += poly([a0, a1, b1, b0], T('#f1e6c8')) + poly([onFace(e, sideFace, -0.44, 3.8), onFace(e, sideFace, 0.44, 3.8), onFace(e, sideFace, 0.44, 5.4), onFace(e, sideFace, -0.44, 5.4)], T('#34496a'));
        const top = P3(0, 0, 1 + sp.h);
        s += '<path d="M' + ps(top) + 'l-2 -3.6h4" stroke="#3d3f4f" stroke-width=".5" fill="none"/>';
      }
      // фари / задні ліхтарі на торці
      const lc = fwd ? '#FFF6CF' : '#FF4A4A', lz = kind === 'car' ? 2.2 : 2.4;
      [-0.3, 0.3].forEach(function (t) {
        const a = onFace(e, endFace, t - 0.09, lz), b = onFace(e, endFace, t + 0.09, lz), c = onFace(e, endFace, t + 0.09, lz + 0.9), d = onFace(e, endFace, t - 0.09, lz + 0.9);
        s += poly([a, b, c, d], lc);
      });
      return s;
    }
    function pedSprite(o, time) {
      const T = function (c) { return tc(c, time); };
      return ell(0, 0, 1.9, 0.75, 'rgba(0,0,0,.28)') +
        '<path class="ct-lg" d="M-.6 -3.3V-.15" stroke="' + T(o.pants) + '" stroke-width="1" stroke-linecap="round"/>' +
        '<path class="ct-lg ct-lg2" d="M.6 -3.3V-.15" stroke="' + T(shadeHex(o.pants, 0.8)) + '" stroke-width="1" stroke-linecap="round"/>' +
        '<rect x="-1.35" y="-7" width="2.7" height="4.1" rx="1.1" fill="' + T(o.shirt) + '"/>' +
        (o.bag ? '<rect x=".9" y="-5.2" width="1.4" height="1.9" rx=".4" fill="' + T(o.bag) + '"/>' : '') +
        circ(0, -8.25, 1.3, T(o.skin)) + '<path d="M-1.32 -8.3a1.32 1.32 0 0 1 2.64 0Z" fill="' + T(o.hair) + '"/>';
    }
    function dogSprite(time) {
      const c = tc('#a8743f', time);
      return ell(0, 0, 1.8, 0.6, 'rgba(0,0,0,.25)') + ln([-1, -1.4], [-1, 0], c, 0.55) + ln([1, -1.4], [1, 0], c, 0.55) +
        ell(0, -1.9, 1.8, 0.95, c) + circ(1.9, -2.6, 0.95, c) + ln([-1.7, -2.2], [-2.6, -3.2], c, 0.5);
    }
    function cloudSprite(time) {
      const c = time === 'night' ? '#3C4580' : time === 'evening' ? '#F6C7D2' : '#FFFFFF', o = time === 'night' ? 0.45 : 0.88;
      return '<g opacity="' + o + '">' + ell(0, 0, 13, 4.6, c) + ell(-8, 1.5, 8, 3.4, c) + ell(9, 1.6, 9, 3.4, c) + ell(1.5, -3.2, 8, 4.6, c) + '</g>';
    }
    function boatSprite(time) {
      return ell(0, 0.6, 6, 1.2, 'rgba(0,40,80,.25)') + '<path d="M-5 -1.2h10l-2 2.4h-6Z" fill="' + tc('#8a5a34', time) + '"/>' +
        ln([0, -1.2], [0, -9], tc('#5b4632', time), 0.5) + '<path d="M.4 -8.6l4.2 6.8h-4.2Z" fill="' + tc('#f4f1ea', time) + '"/>';
    }
    function birdSprite() { return '<path class="ct-wing" d="M-2.2 0q1.1 -1.3 2.2 0q1.1 -1.3 2.2 0" stroke="#2b2b38" stroke-width=".55" fill="none" stroke-linecap="round"/>'; }

    /* ---------- маршрути ---------- */
    const FLIP = { 'u+': 'u-', 'u-': 'u+', 'v+': 'v-', 'v-': 'v+' };
    function mkRoute(pts, mode, extra) {
      if (mode === 'loop') pts = pts.concat([pts[0]]);
      const seg = []; let Lsum = 0;
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i], b = pts[i + 1], du = b[0] - a[0], dv = b[1] - a[1], l = Math.sqrt(du * du + dv * dv);
        if (l < 0.01) continue;
        seg.push({ a: a, du: du, dv: dv, l: l, s: Lsum, dir: Math.abs(du) >= Math.abs(dv) ? (du > 0 ? 'u+' : 'u-') : (dv > 0 ? 'v+' : 'v-') });
        Lsum += l;
      }
      const r = { seg: seg, len: Math.max(1, Lsum), mode: mode, stops: [] };
      if (extra) Object.keys(extra).forEach(function (k) { r[k] = extra[k]; });
      return r;
    }
    function posAt(r, d, it) {
      let dd, back = false;
      if (r.mode === 'pp') { dd = ((d % (2 * r.len)) + 2 * r.len) % (2 * r.len); if (dd > r.len) { dd = 2 * r.len - dd; back = true; } }
      else dd = ((d % r.len) + r.len) % r.len;
      let k = it.k || 0;
      if (k >= r.seg.length) k = 0;
      while (k > 0 && r.seg[k].s > dd) k--;
      while (k < r.seg.length - 1 && r.seg[k].s + r.seg[k].l < dd) k++;
      it.k = k;
      const sg = r.seg[k], t = clamp((dd - sg.s) / sg.l, 0, 1);
      return [sg.a[0] + sg.du * t, sg.a[1] + sg.dv * t, back ? FLIP[sg.dir] : sg.dir];
    }
    // Квадрати перехресть (без кільця) — для черги авто
    const CROSS = [];
    STREETS.forEach(function (st) { if (st.ax === 'u') st.x.forEach(function (x) { if (!isRB(st, x)) CROSS.push([x, st.c]); }); });
    function boxOf(p) {
      for (let i = 0; i < CROSS.length; i++) if (Math.abs(p[0] - CROSS[i][0]) < RH + 8 && Math.abs(p[1] - CROSS[i][1]) < RH + 8) return i;
      return -1;
    }
    function streetOf(ax, c) { return STREETS.find(function (s) { return s.ax === ax && s.c === c; }); }
    // Наскрізний маршрут авто вулицею (права смуга), з проїздом кільця; межі — трохи за краєм кадру
    function thru(ax, c, dir, vw, margin) {
      const st = streetOf(ax, c);
      if (!st) return null;
      const off = ax === 'u' ? dir * LANE : -dir * LANE;
      const mg = margin === undefined ? 30 : margin;
      let ta = null, tb = null;
      for (let t = st.a; t <= st.b; t += 2) {
        const p = WP(st, t, off);
        const ok = p[0] > vw.x0 - mg && p[0] < vw.x1 + mg && p[1] > HZ + 3 && p[1] < vw.y1 + mg;
        if (ok) { if (ta === null) ta = t; tb = t; }
      }
      if (ta === null || tb - ta < 40) return null;
      const t0 = dir > 0 ? ta : tb, t1 = dir > 0 ? tb : ta;
      let pts = [W(st, t0, off)];
      const rbIn = c === RB.u && RB.v > Math.min(ta, tb) && RB.v < Math.max(ta, tb);
      const stops = [];
      if (rbIn) {
        const q = Math.sqrt(RB.rl * RB.rl - LANE * LANE);
        const pin = W(st, RB.v - dir * q, off), pout = W(st, RB.v + dir * q, off);
        pts.push(pin); pts = pts.concat(arc(pin, pout).slice(1)); pts.push(W(st, t1, off));
      } else pts.push(W(st, t1, off));
      st.x.forEach(function (x) { if (!isRB(st, x) && (x - t0) * dir > 30 && (t1 - x) * dir > 0) stops.push(Math.abs(x - dir * (RO + 7.5) - t0)); });
      return mkRoute(pts, 'tp', { stops: stops });
    }
    function arc(pin, pout) {
      let a0 = Math.atan2(pin[1] - RB.v, pin[0] - RB.u), a1 = Math.atan2(pout[1] - RB.v, pout[0] - RB.u);
      if (a1 > a0) a1 -= Math.PI * 2;
      const n = Math.max(2, Math.ceil((a0 - a1) / 0.2)), out = [];
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; out.push([RB.u + Math.cos(a) * RB.rl, RB.v + Math.sin(a) * RB.rl]); }
      return out;
    }
    function sw(x, y) { return S2W(x, y); }
    const W5 = WALK;
    // Маршрути людей: тротуари (лінії ±11.5 від осі), переходи — на «зебрах»
    const PEDS = [
      { s: 0, pts: [[-120, -W5], [-W5, -W5], [-W5, -118]] },
      { s: 0, pts: [[118, W5], [W5, W5], [W5, -W5], [W5, -100]] },
      { s: 0, pts: [[-W5, 104], [-W5, W5], [W5, W5], [W5, 96]], dog: true },
      { s: 0, pts: [[-104, W5], [-W5, W5], [-W5, -W5], [W5, -W5], [106, -W5]] },
      { s: 0, pts: [sw(-44, -87), sw(-15, -87), sw(-6, -80.5), sw(6, -80.5), sw(15, -87), sw(44, -87)] },
      { s: 0, pts: [sw(0, -66), sw(0, -115), sw(-30, -120), sw(-200, -122)] },
      { s: 0, pts: [[W5, 100], [W5, W5], [100, W5]] },
      { s: 0, pts: [[-W5, -30], [-W5, -W5], [-118, -W5]] },
      { s: 0, loop: true, pts: ring(SQ.u, SQ.v, 10.6, 10, 0) },
      { s: 0, loop: true, pts: ring(SQ.u, SQ.v, 10.6, 10, 1).reverse(), dog: true },
      { s: 1, pts: [[SQ.u1 + 3, SQ.v2 - 3], [SQ.u, SQ.v2 - 3], [SQ.u, SQ.v + 11], [SQ.u2 - 3, SQ.v + 11]] },
      { s: 1, pts: [[150 - W5, 20], [150 - W5, 150 - RB.r2 - 2], [150 - RB.r2 - 2, 150 - W5], [20, 150 - W5]] },
      { s: 1, pts: [[150 + W5, -40], [150 + W5, 112], [150 + RB.r2 + 2, 150 - W5], [260, 150 - W5]] },
      { s: 1, pts: [[-40, 150 + W5], [112, 150 + W5], [150 - W5, 150 + RB.r2 + 2], [150 - W5, 260]] },
      { s: 1, pts: [[W5, 40], [W5, 150 - W5], [-60, 150 - W5]], dog: true },
      { s: 2, pts: [[300 - W5, 150 + RB.r2 + 30], [300 - W5, 300 - W5], [150 + RB.r2 + 4, 300 - W5]] },
      { s: 2, pts: [[300 + W5, 120], [300 + W5, 300 + W5], [380, 300 + W5]] },
      { s: 2, pts: [[150 + W5, 380], [150 + W5, 300 + W5], [300 - W5, 300 + W5], [300 - W5, 420]] },
      { s: 3, pts: [[450 - W5, 300 - W5], [450 - W5, 450 - W5], [300 + W5, 450 - W5], [300 + W5, 520]] },
      { s: 3, pts: [[300 + W5, 450 + W5], [450 + W5, 450 + W5], [450 + W5, 300 + W5], [540, 300 + W5]] },
      { s: 3, pts: [[450 - W5, 520], [450 - W5, 450 + W5], [300 - W5, 450 + W5]] },
    ];
    const IDLE = [{ s: 0, at: [-94, -W5 - 0.6] }, { s: 0, at: [-90.6, -W5 + 0.6], face: -1 }, { s: 0, at: [SQ.u + 12.4, SQ.v - 3.4], face: -1 }, { s: 1, at: [W5 + 0.4, 160 - 6] }];
    function ring(cu, cv, r, n, ph) { const o = []; for (let k = 0; k < n; k++) { const a = (k + ph * 0.5) / n * Math.PI * 2; o.push([cu + Math.cos(a) * r, cv + Math.sin(a) * r]); } return o; }

    const life = { svg: null, items: [], raf: 0, run: false, last: 0, frame: 0, onScreen: true, io: null, key: '', mem: {}, frameEl: null, hooked: false };

    function mkEl(html, cls) {
      const g = document.createElementNS(SVGNS, 'g');
      if (cls) g.setAttribute('class', cls);
      g.innerHTML = html;
      return g;
    }
    function setup(svg, m, vw) {
      lifeStop();
      life.svg = svg;
      life.items = [];
      const mvs = svg.querySelector('.ct-mvs'), sky = svg.querySelector('.ct-skyl');
      if (!mvs || !sky) return;
      mvs.textContent = ''; sky.textContent = '';
      life.mvs = mvs;
      const t = m.time, st = m.stage, rnd = V.rng('ct-life-' + st);
      const sc = PSC[st];
      // авто
      const plan = [['u', 0, 1, 2], ['u', 0, -1, 1], ['v', 0, 1, 1], ['v', 0, -1, 1]];
      if (st >= 1) plan.push(['u', 150, -1, 1], ['v', 150, 1, 1], ['L', 0, 0, 1]);
      if (st >= 2) plan.push(['u', 150, 1, 1, 'bus'], ['v', 300, -1, 1], ['u', 300, 1, 1]);
      if (st >= 3) plan.push(['v', 300, 1, 1, 'tram'], ['u', 450, -1, 1], ['v', 450, 1, 1]);
      let ci = 0;
      plan.forEach(function (pl, pi) {
        let r;
        if (pl[0] === 'L') {
          // з головної вулиці праворуч на кільце: U0 «↘» → V1 «↙»
          const a = thru('u', 0, 1, vw), b = thru('v', 150, 1, vw);
          if (!a || !b) return;
          const corner = [150 - LANE, LANE];
          const pts = [a.seg[0].a, corner].concat(b.seg.map(function (sg) { return [sg.a[0] + sg.du, sg.a[1] + sg.dv]; }).filter(function (q) { return q[1] > corner[1] + 1; }));
          r = mkRoute(pts, 'tp', { stops: [] });
        } else r = thru(pl[0], pl[1], pl[2], vw);
        if (!r) return;
        const kind = pl[4] || 'car';
        for (let k = 0; k < pl[3]; k++) {
          const id = 'v' + pi + '-' + k;
          const col = kind === 'bus' ? '#2f7fe0' : kind === 'tram' ? '#d8453a' : CARS[(ci++ + st * 2) % CARS.length];
          const it = { id: id, kind: kind, r: r, d: life.mem[id] !== undefined ? life.mem[id] : r.len * (k / pl[3] + rnd() * 0.3),
            sp: kind === 'car' ? 24 + rnd() * 7 : kind === 'bus' ? 17 : 15, col: col, dir: '', wait: 0, k: 0, sc: 1 + st * 0.05 };
          it.el = mkEl('', 'ct-veh');
          mvs.appendChild(it.el);
          life.items.push(it);
        }
      });
      // люди
      PEDS.forEach(function (pd, pi) {
        if (pd.s > st) return;
        const r = mkRoute(pd.pts, pd.loop ? 'loop' : 'pp');
        const o = { shirt: SHIRT[Math.floor(rnd() * SHIRT.length)], pants: PANTS[Math.floor(rnd() * PANTS.length)], skin: SKIN[Math.floor(rnd() * SKIN.length)], hair: HAIR[Math.floor(rnd() * HAIR.length)], bag: rnd() < 0.3 ? SHIRT[Math.floor(rnd() * SHIRT.length)] : '' };
        const id = 'p' + pi;
        const it = { id: id, kind: 'ped', r: r, d: life.mem[id] !== undefined ? life.mem[id] : rnd() * r.len * 2, sp: 5 + rnd() * 2.4, wait: 0, k: 0, sc: sc, face: 1, ph: rnd() };
        it.el = mkEl(pedSprite(o, t), 'ct-ped');
        mvs.appendChild(it.el);
        life.items.push(it);
        if (pd.dog) {
          const dg = { id: id + 'd', kind: 'dog', r: r, lead: it, k: 0, sc: sc, face: 1 };
          dg.el = mkEl(dogSprite(t), 'ct-dog');
          mvs.appendChild(dg.el);
          life.items.push(dg);
        }
      });
      IDLE.forEach(function (pd, pi) {
        if (pd.s > st) return;
        const o = { shirt: SHIRT[Math.floor(rnd() * SHIRT.length)], pants: PANTS[Math.floor(rnd() * PANTS.length)], skin: SKIN[Math.floor(rnd() * SKIN.length)], hair: HAIR[Math.floor(rnd() * HAIR.length)] };
        const it = { id: 'i' + pi, kind: 'idle', at: pd.at, sc: sc, face: pd.face || 1, ph: rnd() * 6 };
        it.el = mkEl(pedSprite(o, t), 'ct-ped ct-still');
        mvs.appendChild(it.el);
        life.items.push(it);
      });
      // небо: хмари, птахи; річка: човен
      for (let k = 0; k < 3; k++) {
        const it = { id: 'c' + k, kind: 'cloud', x: vw.x0 + (k + 0.3 + rnd() * 0.4) * vw.w / 3, y: TOP + 9 + k * 9 + rnd() * 4, sp: 1.6 + rnd() * 1.4, sc: 0.8 + rnd() * 0.5 };
        it.el = mkEl(cloudSprite(t), 'ct-cloud');
        sky.appendChild(it.el);
        life.items.push(it);
      }
      if (t !== 'night') {
        const it = { id: 'birds', kind: 'birds', x: vw.x0 - 30, y: TOP + 22, sp: 11, t: rnd() * 10 };
        it.el = mkEl('<g transform="translate(0 0)">' + birdSprite() + '</g><g transform="translate(5 -2.4) scale(.85)">' + birdSprite() + '</g><g transform="translate(9 1.2) scale(.75)">' + birdSprite() + '</g>', 'ct-birds');
        sky.appendChild(it.el);
        life.items.push(it);
      }
      const boat = { id: 'boat', kind: 'boat', r: mkRoute([[vw.x0 - 20, 0], [vw.x1 + 20, 0]], 'pp'), d: life.mem.boat !== undefined ? life.mem.boat : rnd() * 200, sp: 5, k: 0 };
      boat.el = mkEl(boatSprite(t), 'ct-boat');
      mvs.insertBefore(boat.el, mvs.firstChild);
      life.items.push(boat);
      draw(0, true);
    }

    function draw(dt, force) {
      const items = life.items;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.kind === 'car' || it.kind === 'bus' || it.kind === 'tram') {
          if (dt) {
            if (it.wait > 0) it.wait -= dt;
            else {
              let blocked = false;
              for (let j = 0; j < items.length; j++) {
                const o = items[j];
                if (o === it || o.r !== it.r) continue;
                const gap = ((o.d - it.d) % it.r.len + it.r.len) % it.r.len;
                if (gap > 0 && gap < (VEH[it.kind].a + VEH[o.kind].a) / 2 + 6) { blocked = true; break; }
              }
              if (!blocked) {
                const nd = it.d + it.sp * dt;
                // перехрестя: не заїжджаємо, поки там інше авто
                const nb = boxOf(posAt(it.r, nd, { k: it.k }));
                if (nb >= 0 && nb !== it.box) for (let j = 0; j < items.length; j++) { const o = items[j]; if (o !== it && o.box === nb && o.dir && it.dir && o.dir[0] !== it.dir[0]) { blocked = true; break; } }
              }
              if (!blocked) {
                const nd = it.d + it.sp * dt;
                const a = ((it.d % it.r.len) + it.r.len) % it.r.len, b = a + it.sp * dt;
                it.r.stops.forEach(function (sd) { if (a < sd && b >= sd && Math.random() < 0.45) it.wait = 1.1 + Math.random() * 1.6; });
                it.d = nd;
              }
            }
          }
          const p = posAt(it.r, it.d, it);
          it.box = boxOf(p);
          if (p[2] !== it.dir) { it.dir = p[2]; it.el.innerHTML = vehSprite(it.kind, it.col, it.dir, life.time); }
          const s = P(p[0], p[1]);
          it.y = s[1];
          it.el.setAttribute('transform', 'translate(' + n1(s[0]) + ' ' + n1(s[1]) + ')' + (it.sc !== 1 ? ' scale(' + it.sc + ')' : ''));
        } else if (it.kind === 'ped') {
          if (dt) {
            if (it.wait > 0) it.wait -= dt;
            else { it.d += it.sp * dt; if (Math.random() < dt * 0.05) it.wait = 0.8 + Math.random() * 2.2; }
          }
          const p = posAt(it.r, it.d, it);
          const s = P(p[0], p[1]);
          const dx = (p[2] === 'u+' || p[2] === 'v-') ? 1 : -1;
          it.face = dx;
          it.pos = p;
          const bob = it.wait > 0 ? 0 : -Math.abs(Math.sin(it.d * 0.9)) * 0.35;
          it.y = s[1];
          // крок: дві пози ніг, перемикаємо за пройденою відстанню (без CSS-анімацій)
          const stp = it.wait > 0 ? -1 : Math.floor(it.d * 0.6) & 1;
          if (stp !== it.stp) { it.stp = stp; it.el.setAttribute('class', 'ct-ped' + (stp < 0 ? ' is-stop' : stp ? ' is-b' : '')); }
          it.el.setAttribute('transform', 'translate(' + n1(s[0]) + ' ' + n1(s[1] + bob) + ') scale(' + (dx * it.sc) + ' ' + it.sc + ')');
        } else if (it.kind === 'dog') {
          const ld = it.lead;
          const p = posAt(it.r, ld.d - 4.5, it);
          const s = P(p[0] + 1.2, p[1] - 1.2);
          const dx = (p[2] === 'u+' || p[2] === 'v-') ? 1 : -1;
          it.y = s[1];
          it.el.setAttribute('transform', 'translate(' + n1(s[0]) + ' ' + n1(s[1] - (ld.wait > 0 ? 0 : Math.abs(Math.sin(ld.d * 1.6)) * 0.4)) + ') scale(' + (dx * it.sc) + ' ' + it.sc + ')');
        } else if (it.kind === 'idle') {
          const s = P(it.at[0], it.at[1]);
          it.y = s[1];
          if (dt || force) { it.ph += dt; it.el.setAttribute('transform', 'translate(' + n1(s[0]) + ' ' + n1(s[1] - (Math.sin(it.ph * 2.2) > 0.6 ? 0.25 : 0)) + ') scale(' + (it.face * it.sc) + ' ' + it.sc + ')'); }
        } else if (it.kind === 'cloud') {
          it.x += it.sp * dt;
          const vw = life.vw;
          if (it.x > vw.x1 + 30) it.x = vw.x0 - 30;
          it.el.setAttribute('transform', 'translate(' + n1(it.x) + ' ' + n1(it.y) + ') scale(' + it.sc + ')');
        } else if (it.kind === 'birds') {
          const vw = life.vw;
          it.t += dt;
          const cyc = (vw.w + 80) / it.sp + 14;
          const tt = it.t % cyc;
          const x = vw.x0 - 30 + tt * it.sp;
          it.el.setAttribute('transform', 'translate(' + n1(x) + ' ' + n1(it.y + Math.sin(tt * 0.8) * 3) + ')');
          it.el.style.display = x > vw.x1 + 30 ? 'none' : '';
        } else if (it.kind === 'boat') {
          if (dt) it.d += it.sp * dt;
          const p = posAt(it.r, it.d, it);
          const x = p[0], y = riverY(x) + 1.5;
          it.el.setAttribute('transform', 'translate(' + n1(x) + ' ' + n1(y) + ') scale(' + (p[2] === 'u+' ? 1 : -1) + ' 1)');
          it.y = -999;
        }
      }
      // глибина серед рухомих (раз на кілька кадрів)
      life.frame++;
      if (force || life.frame % 6 === 0) {
        const par = life.mvs;
        if (par) {
          const mv = items.filter(function (x) { return x.el && x.el.parentNode === par; });
          mv.sort(function (a, b) { return (a.y || 0) - (b.y || 0); });
          const kids = par.children;
          let same = kids.length === mv.length;
          for (let i = 0; same && i < mv.length; i++) if (kids[i] !== mv[i].el) same = false;
          if (!same) mv.forEach(function (x) { par.appendChild(x.el); });
        }
      }
    }
    function remember() { life.items.forEach(function (it) { if (it.d !== undefined) life.mem[it.id] = it.d; }); }

    function canRun() {
      return !!(life.svg && life.svg.isConnected && visible && !document.hidden && life.onScreen && life.items.length && !reducedMotion());
    }
    function tick(ts) {
      if (!life.run) return;
      life.raf = requestAnimationFrame(tick);
      if (!life.svg || !life.svg.isConnected) { lifeStop(); return; }
      if (!life.last) { life.last = ts; return; }
      const dt = (ts - life.last) / 1000;
      if (dt < 0.03) return;              // ≈30 кадрів/с
      life.last = ts;
      draw(Math.min(dt, 0.1));
    }
    function lifeKick() {
      if (canRun()) {
        if (!life.run) { life.run = true; life.last = 0; life.raf = requestAnimationFrame(tick); }
      } else lifeStop();
      if (life.frameEl) life.frameEl.classList.toggle('is-paused', !life.run);
    }
    function lifeStop() {
      life.run = false;
      if (life.raf) cancelAnimationFrame(life.raf);
      life.raf = 0;
      if (life.frameEl) life.frameEl.classList.add('is-paused');
    }

    /* ==========================================================
       ОНОВЛЕННЯ СЦЕНИ В DOM
       host — контейнер [data-r="scene"]
       ========================================================== */
    let lastKey = '';
    function frameHTML(vw, stage) {
      const ar = n1(vw.h / vw.w * 10000) / 100;
      return '<div class="ct-scene" data-stage="' + stage + '">' +
        '<div class="ct-view"><div class="ct-vsz" style="padding-bottom:' + ar + '%"></div>' +
          '<div class="ct-box" style="--ct-ar:' + ar + '">' +
            '<div class="ct-l" data-r="sv"></div>' +
            '<svg class="ct-sl ct-sl-mv" viewBox="' + [vw.x0, vw.y0, vw.w, vw.h].join(' ') + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' +
              '<defs><clipPath id="cts-gclip"><rect x="' + (vw.x0 - 10) + '" y="' + (HZ + 1) + '" width="' + (vw.w + 20) + '" height="' + (vw.h + 20) + '"/></clipPath></defs>' +
              '<g class="ct-skyl"></g><g class="ct-mvs" clip-path="url(#cts-gclip)"></g></svg>' +
            '<div class="ct-l" data-r="oc"></div>' +
            '<div class="ct-hits" data-r="hit"></div>' +
          '</div></div>' +
        (stage >= 1 ? '<button type="button" class="ct-zoom" data-act="zoom" aria-label="Наблизити мапу" aria-pressed="false">' + zoomIco(false) + '</button>' : '') +
      '</div>';
    }
    function zoomIco(on) {
      return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 20 20"/><path d="M8 10.5h5"/>' + (on ? '' : '<path d="M10.5 8v5"/>') + '</svg>';
    }
    function sig(m) {
      const pl = m.plots.map(function (p, i) { return p ? i + ':' + p.t + p.l : ''; }).join(',');
      const bon = BONUS_TYPES.map(function (t) { const s = bonusState(t); return s.built ? (s.ready ? 'r' : s.pending ? 'p' : 'c') : '-'; }).join('');
      return [m.stage, m.time, m.placing ? 1 : 0, pl, bon, isWinter() ? 'ny' : '', ART.rev].join('|');
    }
    function update(host, o) {
      if (!host) return;
      const stage = clamp(o.stage, 0, 3);
      const vw = viewOf(stage);
      const m = { stage: stage, time: o.time, plots: o.plots, placing: o.placing, lots: LOTS, trees: TREES, lamps: LAMPS };
      let frame = host.querySelector('.ct-scene');
      let fresh = false;
      if (!frame || frame.dataset.stage !== String(stage)) {
        remember();
        lifeStop();
        host.innerHTML = frameHTML(vw, stage);
        host.__ctHtml = null;
        frame = host.querySelector('.ct-scene');
        fresh = true;
        lastKey = '';
        if (life.io) { life.io.disconnect(); life.io = null; }
        if ('IntersectionObserver' in window) {
          life.io = new IntersectionObserver(function (en) { life.onScreen = en.some(function (e) { return e.isIntersecting; }); lifeKick(); }, { rootMargin: '40px' });
          life.io.observe(frame);
        }
        if (!life.hooked) { life.hooked = true; document.addEventListener('visibilitychange', lifeKick); }
      }
      life.frameEl = frame;
      frame.dataset.time = o.time;
      frame.classList.toggle('ct-placing', !!o.placing);
      const key = sig(m);
      if (key !== lastKey) {
        lastKey = key;
        const objs = objectsOf(m, vw);
        setHTML(frame.querySelector('[data-r="sv"]'), staticSVG(m, vw, objs));
        setHTML(frame.querySelector('[data-r="oc"]'), occSVG(m, vw, objs));
        setHTML(frame.querySelector('[data-r="hit"]'), hitsHTML(m, vw));
      }
      if (fresh || life.time !== o.time) {
        if (!fresh) remember();
        life.time = o.time;
        life.vw = vw;
        setup(frame.querySelector('.ct-sl-mv'), m, vw);
      }
      lifeKick();
    }
    function zoom(frame) {
      if (!frame) return;
      const on = !frame.classList.contains('is-zoom');
      const view = frame.querySelector('.ct-view');
      const fx = view.scrollLeft + view.clientWidth / 2, fy = view.scrollTop + view.clientHeight / 2;
      const rx = fx / (view.scrollWidth || 1), ry = fy / (view.scrollHeight || 1);
      frame.classList.toggle('is-zoom', on);
      const b = frame.querySelector('.ct-zoom');
      if (b) { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Віддалити мапу' : 'Наблизити мапу'); b.innerHTML = zoomIco(on); }
      if (on) { view.scrollLeft = rx * view.scrollWidth - view.clientWidth / 2; view.scrollTop = Math.max(0, ry * view.scrollHeight - view.clientHeight / 2); }
      else { view.scrollLeft = 0; view.scrollTop = 0; }
    }
    function els(idx) {
      return { b: document.getElementById('cts-b' + idx), o: document.getElementById('cts-o' + idx) };
    }
    // Чуже місто: лише статична картинка (без анімації, кнопок ділянок і туману-кнопки).
    // id у SVG — з префіксом gv-, щоб не перетиналися з моїм містом на тій самій сторінці
    function snapshot(host, o) {
      if (!host) return;
      const stage = clamp(o.stage, 0, 3);
      const vw = viewOf(stage);
      const m = { stage: stage, time: o.time, plots: o.plots, placing: false, lots: LOTS, trees: TREES, lamps: LAMPS };
      const objs = objectsOf(m, vw);
      const ar = n1(vw.h / vw.w * 10000) / 100;
      const html = '<div class="ct-scene ct-scene-guest" data-stage="' + stage + '" data-time="' + o.time + '"><div class="ct-view"><div class="ct-vsz" style="padding-bottom:' + ar + '%"></div>' +
        '<div class="ct-box" style="--ct-ar:' + ar + '"><div class="ct-l">' + staticSVG(m, vw, objs) + '</div><div class="ct-l">' + occSVG(m, vw, objs) + '</div></div></div></div>';
      host.innerHTML = html.replace(/\bid="/g, 'id="gv-').replace(/url\(#/g, 'url(#gv-').replace(/href="#/g, 'href="#gv-');
    }
    return {
      update: update, stop: lifeStop, kick: lifeKick, zoom: zoom, els: els, lots: LOTS, views: VIEWS, snapshot: snapshot,
      // для перевірок
      _debug: function () { return { lots: LOTS, streets: STREETS, trees: TREES.length, lamps: LAMPS.length, rb: RB, items: life.items.length, run: life.run, riverY: riverY, park: PARK, sq: SQ }; },
    };
  })();

  /* ---------- Каркас екрана ---------- */
  function skeleton() {
    return '<div class="ct-root">' +
      '<div data-r="head"></div>' +
      '<div data-r="income"></div>' +
      '<div class="ct-mapwrap">' +
        '<div class="ct-placehost" data-r="placebar"></div>' +
        '<div data-r="scene"></div>' +
        '<div class="ct-cta" data-r="cta"></div>' +
      '</div>' +
      '<div data-r="bonus"></div>' +
      '<div data-r="peers"></div>' +
    '</div>';
  }
  function render() {
    if (!root || !st) return;
    if (!q('.ct-root')) root.innerHTML = skeleton();
    const info = myInfo();
    const t = timeOfDay();
    lastTime = t;
    if (placing && placing.gift !== undefined && !st.free[placing.gift]) placing = null;
    setHTML(q('[data-r="head"]'), headHTML());
    setHTML(q('[data-r="income"]'), incomeHTML(info));
    setHTML(q('[data-r="placebar"]'), placebarHTML(info));
    SCENE.update(q('[data-r="scene"]'), { stage: sceneStage(info), time: t, plots: st.plots, placing: !!placing });
    setHTML(q('[data-r="cta"]'), placing ? '' : ctaHTML());
    setHTML(q('[data-r="bonus"]'), bonusCardHTML());
    setHTML(q('[data-r="peers"]'), peersCardHTML());
    playIncomePops();
  }
  // Стадія для камери: не менша за район, де вже стоїть будівля (старі збереження)
  function sceneStage(info) {
    let s = info.stage;
    st.plots.forEach(function (p, i) { if (p) s = Math.max(s, Math.floor(i / 12)); });
    return clamp(s, 0, STAGES.length - 1);
  }
  function scheduleRender() {
    if (!root || !visible || renderTimer) return;
    renderTimer = setTimeout(function () { renderTimer = null; render(); }, 0);
  }

  /* ---------- Шапка: МОЄ / Місто / назва ✎ · баланс ---------- */
  function headHTML() {
    const have = C.available('me');
    return '<header class="ct-head">' +
      '<div class="ct-head-l"><div class="k-eyebrow">Моє</div><h1 class="k-page-title ct-title">Місто</h1>' +
        '<button type="button" class="ct-name" data-act="rename" aria-label="' + esc('Назва міста: ' + st.name + '. Змінити') + '"><span>' + esc(st.name) + '</span>' + I('edit', 16) + '</button></div>' +
      '<button type="button" class="k-coin-pill ct-pill" data-act="wallet" aria-label="' + esc('Баланс: ' + P(have)) + '">' + coinIco() + fmt(have) + '</button>' +
    '</header>';
  }

  /* ---------- Картка доходу: число, один рядок статусу, стадія ---------- */
  // Статус останнього нарахування балів моєї команди (дні нарахувань: пн, ср, пт)
  function yesterdayLine() {
    const li = C.lastImport ? C.lastImport(C.MY_TEAM) : null;
    const d = li ? li.dates[li.dates.length - 1] : C.slots().filter(function (x) { return C.slotDone(x, C.MY_TEAM); }).pop();
    const sd = function (x) { return li && x === d ? 'за ' + C.rangeText(li.dates) : C.fmtDate(x, { weekday: false }); };
    if (!d) return { tone: 'wait', ico: '⏳', text: 'Нарахувань ще не було — керівник вносить таблицю в пн, ср, пт' };
    const e = st.incomeLog.slice().reverse().find(function (x) { return x.d === d; });
    if (e && e.st === 'paid' && e.amt > 0) return { tone: 'ok', ico: '✅', text: sd(d) + ' · +' + P(e.amt) };
    if (e && e.st === 'paid') return { tone: 'none', ico: '🏗️', text: sd(d) + ' · ще немає доходу' };
    const rec = li ? C.importRecord(li) : C.day(d);
    const mine = rec && rec.entries ? rec.entries.me : null;
    if (!mine) return { tone: 'none', ico: '🌴', text: sd(d) + ' · без балів' };
    return { tone: 'ok', ico: '✅', text: sd(d) + ' · +' + fmt(mine.pts) + ' балів' };
  }
  function incomeHTML(info) {
    const y = yesterdayLine();
    const has = info.income > 0;
    const own = ownDaily();
    const capped = has && info.income > own;   // запобіжник: не більше 40% від того, що оператор заробляє сам
    const capText = 'Ліміт: будівлі могли б дати +' + P(info.income) + ', але місто платить до ' + Math.round(INCOME_CAP * 100) + '% від ваших власних балів';
    return '<section class="k-card k-card-gold ct-inc" aria-label="Дохід міста">' +
      '<div class="k-eyebrow">Дохід міста · за робочий день</div>' +
      '<div class="ct-inc-big"><b class="k-stat-val' + (has ? ' gold' : '') + '">' + (capped ? '≈+' : has ? '+' : '') + fmt(capped ? own : info.income) + '</b><span>Point/день</span>' +
        (capped ? '<span class="k-chip k-chip-warn ct-cap" title="' + esc(capText) + '" aria-label="' + esc(capText) + '">ліміт</span>' : '') + '</div>' +
      '<div class="ct-inc-y is-' + y.tone + '"><span class="ct-inc-y-ico" aria-hidden="true">' + y.ico + '</span><span>' + esc(y.text) + '</span></div>' +
      stageRowHTML(info) +
    '</section>';
  }

  /* ---------- Стадія ---------- */
  function stagePct(info) {
    const next = STAGES[info.stage + 1];
    return next ? clamp((info.dev - STAGES[info.stage].dev) / (next.dev - STAGES[info.stage].dev) * 100, 0, 100) : 100;
  }
  function stageRowHTML(info) {
    const s = STAGES[info.stage], next = STAGES[info.stage + 1];
    const label = 'Стадія міста: ' + s.name + (next ? '. Розвиток ' + info.dev + ' з ' + next.dev + ' до стадії «' + next.name + '»' : '. Найвища стадія');
    return '<button type="button" class="ct-stage" data-act="stage" aria-label="' + esc(label) + '">' +
      '<span class="k-chip k-chip-primary ct-stage-chip">' + s.icon + ' ' + esc(s.name) + '</span>' +
      '<span class="k-progress k-progress-sm ct-stage-bar"><i style="width:' + stagePct(info).toFixed(1) + '%"></i></span>' +
      '<span class="ct-stage-next" aria-hidden="true">' + (next ? next.icon : '🏆') + '</span>' +
    '</button>';
  }

  /* ---------- Плашка вибору ділянки ---------- */
  function placingType() { return placing ? (placing.type || (st.free[placing.gift] && st.free[placing.gift].t)) : null; }
  function placebarHTML() {
    const t = placingType();
    if (!t) return '';
    const price = placing.type ? P(buildCost(t)) : 'безкоштовно';
    return '<div class="ct-placebar" role="status">' + artHTML(t, 1, 'xs', 'p') +
      '<div class="ct-grow ct-min0"><b class="ct-placebar-t">' + esc(B[t].name) + ' · ' + price + '</b><span class="ct-placebar-sub">Торкніться ділянки з «+»</span></div>' +
      '<button type="button" class="k-icon-btn ct-x" data-act="place-cancel" aria-label="Скасувати">' + I('x', 20) + '</button></div>';
  }

  /* ---------- Головна кнопка ---------- */
  function ctaHTML() {
    const n = st.newTypes.length + st.free.length;
    return '<button type="button" class="k-btn k-btn-primary k-btn-lg k-btn-block ct-build" data-act="build">' + I('plus', 22) + 'Будувати' +
      (n ? '<span class="ct-build-new">' + n + ' ' + plural(n, 'нова', 'нові', 'нових') + '</span>' : '') + '</button>';
  }

  /* ---------- Мої бонуси ---------- */
  function bonusCardHTML() {
    const built = BONUS_TYPES.filter(function (t) { return bonusState(t).built; });
    if (!built.length) return '';
    const rows = built.map(function (t) {
      const bs = bonusState(t);
      const prize = C.PRIZES[bs.lv.prize];
      const right = bs.ready
        ? '<button type="button" class="k-btn k-btn-primary k-btn-sm ct-claim" data-claim="' + t + '">Забрати</button>'
        : bs.pending ? '<span class="k-chip k-chip-warn" title="Чекає погодження керівника">Чекає</span>'
          : '<span class="k-chip ct-cd" title="' + esc('Наступний раз — через ' + daysWord(bs.left)) + '">' + I('clock', 13) + daysWord(bs.left) + '</span>';
      return '<div class="k-row ct-bon-row">' +
        '<button type="button" class="ct-bon-art" data-plot="' + bs.idx + '" aria-label="' + esc(B[t].name) + '">' + artHTML(t, bs.p.l, 'sm', 'b' + t) + '</button>' +
        '<div class="k-row-main"><div class="k-row-title">+' + prize.minutes + ' хв перерви</div>' +
          '<div class="ct-bon-sub">' + esc(B[t].name) + ' · раз на ' + daysWord(bs.lv.cd) + '</div></div>' + right + '</div>';
    }).join('');
    const reqs = C.requests({ opId: 'me', source: 'city' }).slice(0, 3);
    const chip = { pending: '<span class="k-chip k-chip-warn">Чекає</span>', approved: '<span class="k-chip k-chip-success">Так</span>', declined: '<span class="k-chip k-chip-danger">Ні</span>' };
    const reqHtml = reqs.length ? '<div class="k-eyebrow ct-req-h">Мої запити</div><div class="k-list">' + reqs.map(function (r) {
      return '<div class="k-row ct-req"><span class="ct-req-ico" aria-hidden="true">' + r.icon + '</span><div class="k-row-main"><div class="k-row-title">' + esc(r.title) + '</div>' +
        '<div class="k-row-sub">' + esc(C.fmtDate(r.date)) + '</div></div>' + (chip[r.status] || '') + '</div>';
    }).join('') + '</div>' : '';
    return '<section class="k-card ct-bon" aria-label="Мої бонуси">' +
      '<h2 class="ct-card-h">Мої бонуси</h2>' +
      '<div class="k-list">' + rows + '</div>' + reqHtml +
    '</section>';
  }

  /* ==========================================================
     ЕФЕКТИ
     ========================================================== */
  // Кнопка ділянки на мапі (HTML) і будівля в SVG-сцені
  function tileEl(idx) { return root ? root.querySelector('[data-r="scene"] [data-plot="' + idx + '"]') : null; }
  function pill() { return root ? root.querySelector('.ct-pill') : null; }
  function hideBld(idx, on) {
    const e = SCENE.els(idx);
    [e.b, e.o].forEach(function (x) { if (x) x.classList.toggle('ct-hide', on); });
  }
  function popTile(idx, cls) {
    const k = cls || 'ct-pop';
    const el = tileEl(idx), e = SCENE.els(idx);
    hideBld(idx, false);
    if (e.b) { e.b.classList.remove('ct-pop', 'ct-upg'); e.b.getBoundingClientRect(); e.b.classList.add(k); }
    if (e.o) e.o.classList.add('ct-hide');   // копія-перекриття не «стрибає» — ховаємо на час анімації
    let poof = null;
    if (el) {
      poof = document.createElement('span');
      poof.className = 'ct-poof' + (k === 'ct-upg' ? ' is-upg' : '');
      poof.setAttribute('aria-hidden', 'true');
      poof.innerHTML = '<i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i>';
      el.appendChild(poof);
    }
    haptic(k === 'ct-pop' ? [10, 30, 14] : [8, 24, 10]);
    setTimeout(function () {
      const e2 = SCENE.els(idx);
      if (e2.b) e2.b.classList.remove(k);
      if (e2.o) e2.o.classList.remove('ct-hide');
      if (poof) poof.remove();
    }, 950);
  }
  // Point летять із балансу на ділянку, потім будівля «вистрибує» з пилом
  function spendFx(idx, cost, cls) {
    const el = tileEl(idx);
    if (!el) return;
    const p = pill();
    if (cost > 0 && p && ui().flyCoins && !reducedMotion()) {
      hideBld(idx, true);
      ui().flyCoins(p, el, Math.round(cost / 30));
      setTimeout(function () { popTile(idx, cls); }, 560);
    } else popTile(idx, cls);
  }
  // Після нарахування доходу: «+N» над будівлями, що заробили
  function playIncomePops() {
    const li = st.lastIncome;
    if (!li || li.seen || !visible || !root) return;
    li.seen = true;
    save();
    Object.keys(li.per || {}).forEach(function (idx, k) {
      setTimeout(function () {
        const tile = tileEl(idx);
        if (!tile) return;
        const s = document.createElement('span');
        s.className = 'ct-coinpop';
        s.setAttribute('aria-hidden', 'true');
        s.textContent = '+' + li.per[idx];
        tile.appendChild(s);
        setTimeout(function () { s.remove(); }, 1800);
      }, 300 + k * 140);
    });
  }
  function headerH() {
    try { return parseInt(getComputedStyle(document.documentElement).getPropertyValue('--k-header-h'), 10) || 70; } catch (e) { return 70; }
  }
  function scrollToMap() {
    setTimeout(function () {
      const s = q('.ct-mapwrap');
      if (!s) return;
      const y = s.getBoundingClientRect().top + window.scrollY - headerH() - 8;
      if (Math.abs(window.scrollY - y) > 40) window.scrollTo({ top: Math.max(0, y), behavior: reducedMotion() ? 'auto' : 'smooth' });
    }, 30);
  }
  function shake(el) { if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

  /* ==========================================================
     ДІЇ
     ========================================================== */
  function startPlacing(p) {
    const info = myInfo();
    if (firstFree(st.plots, info.stage) < 0) { V.toast('Вільних ділянок немає — покращуйте будівлі, щоб місто виросло'); return; }
    if (p.type) { const chk = buildCheck(p.type, info); if (!chk.ok) { V.toast(esc(chk.why), 'danger'); return; } }
    if (p.gift !== undefined && !st.free[p.gift]) return;
    placing = p;
    render();
    scrollToMap();
    haptic(8);
  }
  function cancelPlacing() { placing = null; render(); }
  function placeAt(idx) {
    const p = placing;
    if (!p) return;
    if (p.type) doBuild(idx, p.type);
    else placeGift(idx, p.gift);
  }
  function clearNewTypes() { if (st && st.newTypes.length) { st.newTypes = []; save(); scheduleRender(); } }

  function doBuild(idx, type) {
    const b = B[type];
    const info = myInfo();
    if (!b || b.gift || st.plots[idx] || !plotOpen(idx, info.stage)) return false;
    const chk = buildCheck(type, info);
    if (!chk.ok) { V.toast(esc(chk.why), 'danger'); return false; }
    const cost = buildCost(type);
    if (!C.spendCoins('me', cost, 'Місто: ' + b.name)) { V.toast('Недостатньо Point', 'danger'); return false; }
    st.plots[idx] = newPlot(type, 1, cost);
    st.newTypes = st.newTypes.filter(function (t) { return t !== type; });
    if (st.everUnlocked.indexOf(type) < 0) st.everUnlocked.push(type);
    placing = null;
    const up = checkStage();
    checkFull();
    save();
    render();
    spendFx(idx, cost, 'ct-pop');
    if (C.game) C.game.sfx('build');
    V.toast('✅ ' + glyph(type) + ' ' + esc(b.name) + ': ' + esc(givesParts(type, 1, myInfo()).big), 'success', 3200);
    if (up) showStageUp(up);
    C.emit('change');
    return true;
  }
  function placeGift(idx, k) {
    const info = myInfo();
    const it = st.free[k];
    if (!it || idx < 0 || st.plots[idx] || !plotOpen(idx, info.stage)) return;
    st.free.splice(k, 1);
    const p = newPlot(it.t, 1, 0);
    if (it.name) { p.name = it.name; p.season = it.season; }
    st.plots[idx] = p;
    placing = null;
    const up = checkStage();
    checkFull();
    save();
    render();
    spendFx(idx, 0, 'ct-pop');
    V.toast(glyph(it.t) + ' ' + esc(B[it.t].name) + ' — на своєму місці!', 'success');
    if (up) showStageUp(up);
    C.emit('change');
  }
  function doUpgrade(idx) {
    const p = st.plots[idx];
    if (!p || p.l >= levels(p.t)) return;
    const b = B[p.t];
    const cost = b.cost[p.l];
    if (!C.spendCoins('me', cost, 'Місто: покращення ' + b.name)) { V.toast('Бракує ' + P(cost - C.available('me')), 'danger'); return; }
    p.l++;
    p.spent = spentOf(p) + cost;
    const up = checkStage();
    checkFull();
    save();
    render();
    spendFx(idx, cost, 'ct-upg');
    if (C.game) C.game.sfx('unlock');
    V.toast('⬆️ ' + glyph(p.t, p.l) + ' ' + esc(b.name) + ', рівень ' + p.l + ': ' + esc(givesParts(p.t, p.l, myInfo(), p).big), 'success', 3200);
    if (up) showStageUp(up);
    C.emit('change');
  }
  function claimBonus(type) {
    const bs = bonusState(type);
    if (!bs.built) return;
    if (!bs.ready) { V.toast(esc(bonusStatusText(bs))); return; }
    const prize = C.PRIZES[bs.lv.prize];
    const rec = { at: C.today(), prize: bs.lv.prize, reqId: null };
    st.bonus[type] = rec;   // спершу запис — щоб кулдаун одразу був видно
    const req = C.requestPrize('me', bs.lv.prize, { source: 'city', note: B[type].name + ', рівень ' + bs.p.l });
    rec.reqId = req.id;
    save();
    render();
    haptic([12, 40, 12]);
    if (C.game) C.game.sfx('reward');
    V.toast('📨 Запит «' + esc(prize.title) + '» надіслано керівнику', 'success');
  }
  // Повертає { stage, mega }, якщо місто виросло до нової стадії
  function checkStage() {
    const info = cityInfo(st.plots, 0);
    if (info.stage <= st.stageBest) return null;
    st.stageBest = info.stage;
    const stg = STAGES[info.stage];
    let mega = false;
    if (info.stage >= 3 && !st.megaPrize) {
      st.megaPrize = true; mega = true;
      C.requestPrize('me', 'break15', { source: 'city', note: 'Місто стало Мегаполісом (разово)' });
    }
    C.addFeed(stg.icon, C.me().short + ': місто «' + st.name + '» виросло до стадії «' + stg.name + '»', { team: C.MY_TEAM, kind: 'city', opId: 'me', act: 'Місто «' + st.name + '» — стадія «' + stg.name + '»', val: stg.icon });
    return { stage: info.stage, mega: mega };
  }
  function showStageUp(up) {
    const stg = STAGES[up.stage];
    if (C.game && C.game.reveal) {
      setTimeout(function () {
        C.game.reveal({
          eyebrow: 'Місто виросло', art: '<div class="ct-stageup-ico ct-stageup-big" aria-hidden="true">' + stg.icon + '</div>',
          title: stg.name, sub: stg.perks.join(' · ') + (up.mega ? ' · запит «+15 хв» надіслано керівнику' : ''),
          rarity: up.stage >= 3 ? 'legendary' : up.stage >= 2 ? 'epic' : 'rare', gender: 'f', sound: 'levelup', confetti: true, button: 'Чудово!',
        });
      }, 650);
      return;
    }
    setTimeout(function () {
      if (!reducedMotion()) V.confetti(110);
      haptic([20, 60, 20, 60, 30]);
      V.modal({
        title: 'Нова стадія: ' + stg.name,
        body: '<div class="ct-stageup"><div class="ct-stageup-ico" aria-hidden="true">' + stg.icon + '</div>' +
          '<p>Ваше місто «' + esc(st.name) + '» тепер — <b>' + esc(stg.name) + '</b>!</p>' +
          '<ul class="ct-perks">' + stg.perks.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' +
          (up.mega ? '<p class="ct-note ct-ok">Запит «+15 хв до перерви» надіслано керівнику.</p>' : '') + '</div>',
        actions: [{ label: 'Чудово!', kind: 'primary' }],
      });
    }, 650);
  }

  /* ==========================================================
     ШТОРКИ
     ========================================================== */
  // Каталог: idx — ділянка, на яку будуємо одразу (або -1 → далі вибір ділянки на мапі)
  function giftGroups(filter) {
    const g = [];
    st.free.forEach(function (it, k) {
      if (filter !== 'all' && B[it.t].kind !== filter) return;
      const ex = g.find(function (x) { return x.t === it.t && x.name === it.name; });
      if (ex) ex.n++; else g.push({ t: it.t, k: k, name: it.name || '', n: 1 });
    });
    return g;
  }
  function catalogItems(filter, info) {
    const rank = { ok: 0, poor: 1, stage: 2, max: 3, lock: 4 };
    const list = ORDER.filter(function (t) { return filter === 'all' || B[t].kind === filter; })
      .map(function (t, i) { return { t: t, i: i, chk: buildCheck(t, info) }; })
      .filter(function (x) { return x.chk.code !== 'season'; });
    // Монумент — замок, поки команда цього сезону не долетіла до «Сатурн»
    if ((filter === 'all' || filter === 'decor') && !st.free.some(function (f) { return f.t === 'monument'; }) && passedList().indexOf('saturn') < 0) {
      list.push({ t: 'monument', i: 99, chk: buildCheck('monument', info) });
    }
    list.sort(function (a, b) { return rank[a.chk.code] - rank[b.chk.code] || a.i - b.i; });
    return list;
  }
  function optHTML(x, info, noRoom) {
    const type = x.t, chk = x.chk, b = B[type];
    const ok = chk.ok && !noRoom;
    const isNew = st.newTypes.indexOf(type) >= 0 && chk.code !== 'lock';
    const cost = buildCost(type);
    let foot;
    if (chk.code === 'lock' || chk.code === 'stage') foot = '<span class="ct-opt-foot is-lock">' + I('lock', 14) + '<span>' + esc(chk.short) + '</span></span>';
    else if (chk.code === 'max') foot = '<span class="ct-opt-foot is-max">' + I('check', 14) + '<span>' + esc(chk.short) + '</span></span>';
    else foot = '<span class="ct-price' + (chk.code === 'poor' ? ' is-short' : '') + '">' + coinIco() + '<span>' + fmt(cost) + '</span></span>';
    const why = noRoom && chk.ok ? 'Вільних ділянок немає' : chk.why;
    return '<button type="button" class="ct-opt' + (ok ? ' is-ok' : ' is-off') + ' is-' + chk.code + '" data-bopt="' + type + '"' + (ok ? '' : ' aria-disabled="true" data-why="' + esc(why) + '"') +
      ' aria-label="' + esc(b.name + '. ' + perkShort(type, info) + (chk.ok ? '. Ціна ' + P(cost) : '. ' + chk.why)) + '">' +
      '<span class="ct-opt-art ct-g-' + b.ground + '" aria-hidden="true">' + ART(type, 1, 'c') + '</span>' +
      (isNew ? '<span class="ct-opt-tag is-new">Нова</span>' : '') +
      '<span class="ct-opt-body"><span class="ct-opt-name">' + esc(b.name) + '</span>' +
        '<span class="ct-opt-perk">' + esc(perkShort(type, info)) + '</span>' + foot + '</span></button>';
  }
  function giftHTML(g, noRoom) {
    const b = B[g.t];
    return '<button type="button" class="ct-opt is-ok is-gift" data-gift="' + g.k + '"' + (noRoom ? ' aria-disabled="true" data-why="Вільних ділянок немає"' : '') +
      ' aria-label="' + esc(b.name + (g.name ? ' «' + g.name + '»' : '') + '. Подарунок, безкоштовно') + '">' +
      '<span class="ct-opt-art ct-g-' + b.ground + '" aria-hidden="true">' + ART(g.t, 1, 'c') + '</span>' +
      '<span class="ct-opt-tag is-gift">Подарунок' + (g.n > 1 ? ' ×' + g.n : '') + '</span>' +
      '<span class="ct-opt-body"><span class="ct-opt-name">' + esc(b.name) + '</span>' +
        '<span class="ct-opt-perk">' + esc(g.name ? '«' + g.name + '»' : perkShort(g.t, myInfo())) + '</span>' +
        '<span class="ct-price is-free">Безкоштовно</span></span></button>';
  }
  function openCatalog(idx) {
    const target = typeof idx === 'number' && idx >= 0 ? idx : -1;
    const info = myInfo();
    const noRoom = target < 0 && firstFree(st.plots, info.stage) < 0;
    let filter = 'all';
    function listHTML() {
      const gifts = giftGroups(filter);
      const items = catalogItems(filter, info);
      return gifts.map(function (g) { return giftHTML(g, noRoom); }).join('') +
        items.map(function (x) { return optHTML(x, info, noRoom); }).join('') ||
        '<div class="k-empty ct-span">Тут поки порожньо</div>';
    }
    const body = '<div class="ct-sheet">' +
      '<div class="ct-have">' + coinIco() + '<span>У вас <b>' + fmt(C.available('me')) + '</b> Point</span></div>' +
      (noRoom ? '<p class="ct-note ct-noroom">Вільних ділянок немає — покращуйте будівлі.</p>' : '') +
      '<div class="k-filters ct-sheet-filters" role="toolbar" aria-label="Категорії">' +
        FILTERS.map(function (f) { return '<button type="button" class="k-filter" data-sf="' + f[0] + '" aria-pressed="' + (f[0] === filter) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<div class="ct-opts" data-r="opts">' + listHTML() + '</div>' +
    '</div>';
    const m = V.modal({ title: target >= 0 ? 'Що збудуємо тут?' : 'Будувати', body: body, actions: [], onClose: clearNewTypes });
    m.el.addEventListener('click', function (e) {
      const sf = e.target.closest('[data-sf]');
      if (sf) {
        filter = sf.dataset.sf;
        m.el.querySelectorAll('[data-sf]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === sf)); });
        const host = m.el.querySelector('[data-r="opts"]');
        if (host) host.innerHTML = listHTML();
        haptic(6);
        return;
      }
      const off = e.target.closest('.ct-opt[aria-disabled="true"]');
      if (off) { V.toast(esc(off.dataset.why || 'Поки недоступно')); haptic(6); shake(off); return; }
      const g = e.target.closest('[data-gift]');
      if (g) {
        const k = Number(g.dataset.gift);
        m.close();
        setTimeout(function () { if (target >= 0) placeGift(target, k); else startPlacing({ gift: k }); }, 200);
        return;
      }
      const bo = e.target.closest('[data-bopt]');
      if (bo) {
        const t = bo.dataset.bopt;
        m.close();
        setTimeout(function () { if (target >= 0) doBuild(target, t); else startPlacing({ type: t }); }, 200);
      }
    });
  }

  // Будівля: що дає, наступний рівень, покращення, бонус
  function openBuilding(idx) {
    const p = st.plots[idx];
    if (!p) return;
    const b = B[p.t];
    const info = myInfo();
    const lvl = p.l, maxL = levels(p.t), maxed = lvl >= maxL;
    const next = maxed ? 0 : b.cost[lvl];
    const have = C.available('me');
    const can = !maxed && have >= next;
    const bs = b.kind === 'bonus' ? bonusState(p.t) : null;
    const g = givesParts(p.t, lvl, info, p);
    let pips = '';
    if (maxL > 1) { for (let i = 1; i <= maxL; i++) pips += '<i' + (i <= lvl ? ' class="on"' : '') + '></i>'; pips = '<span class="ct-bigpips" aria-hidden="true">' + pips + '</span>'; }
    const sub = maxL > 1 ? 'Рівень ' + lvl + ' з ' + maxL : b.gift ? 'Подарунок' : 'Прикраса';
    let body = '<div class="ct-det">' +
      '<div class="ct-det-hero">' + artHTML(p.t, lvl, 'lg', 'd') +
        '<div class="ct-min0 ct-grow"><div class="ct-det-lvl">' + esc(sub) + '</div>' + pips +
          '<div class="ct-det-gives">' + esc(g.big) + '</div><div class="ct-det-note">' + esc(g.note) + '</div></div></div>';
    if (bs) body += '<div class="ct-bstate' + (bs.ready ? ' is-ready' : '') + '">' + (bs.ready ? '🎁 ' : bs.pending ? '⏳ ' : '🕒 ') + esc(bonusStatusText(bs)) + '</div>';
    if (!maxed) {
      body += '<div class="ct-next">' + artHTML(p.t, lvl + 1, 'sm', 'n') +
        '<div class="ct-min0 ct-grow"><div class="ct-next-l">Рівень ' + (lvl + 1) + '</div><b>' + esc(givesParts(p.t, lvl + 1, info, p).big) + '</b></div></div>';
    }
    body += '<div class="ct-det-acts">';
    if (bs && bs.ready) body += '<button type="button" class="k-btn k-btn-primary k-btn-lg k-btn-block" data-dact="claim">Забрати +' + C.PRIZES[bs.lv.prize].minutes + ' хв</button>';
    if (!maxed) {
      body += '<button type="button" class="k-btn ' + (bs && bs.ready ? 'k-btn-ghost' : 'k-btn-primary') + ' k-btn-lg k-btn-block" data-dact="upgrade"' + (can ? '' : ' disabled') + '>Покращити за ' + fmt(next) + ' Point</button>' +
        (can ? '' : '<p class="ct-note is-bad ct-center">Бракує ' + P(next - have) + '</p>');
    } else if (maxL > 1) body += '<div class="ct-maxed">🏆 Максимальний рівень</div>';
    body += '</div></div>';
    const m = V.modal({ title: b.name + (p.name ? ' «' + p.name + '»' : ''), body: body, actions: [] });
    m.el.addEventListener('click', function (e) {
      const a = e.target.closest('[data-dact]');
      if (!a || a.disabled) return;
      const act = a.dataset.dact;
      m.close();
      setTimeout(function () {
        if (st.plots[idx] !== p) return;
        if (act === 'claim') claimBonus(p.t);
        else if (act === 'upgrade') doUpgrade(idx);
      }, 200);
    });
  }

  function openStage() {
    const info = myInfo();
    const s = info.stage, next = STAGES[s + 1];
    const steps = STAGES.map(function (x, i) {
      return '<div class="ct-st' + (i < s ? ' is-past' : i === s ? ' is-now' : '') + '"><span class="ct-st-ico" aria-hidden="true">' + x.icon + '</span>' +
        '<span class="ct-min0 ct-grow"><b>' + esc(x.name) + '</b><span>' + x.plots + ' ділянок' + (x.bonus ? ' · дохід +' + Math.round(x.bonus * 100) + '%' : '') + '</span></span>' +
        (i === s ? '<span class="k-chip k-chip-primary">Зараз</span>' : i < s ? '<span class="ct-st-ok" aria-label="пройдено">✓</span>' : '') + '</div>';
    }).join('');
    const body = '<div class="ct-sheet">' +
      (next
        ? '<div class="ct-st-prog"><div class="ct-st-prog-t"><span>Будуйте й покращуйте</span><b>' + fmt(info.dev) + ' / ' + fmt(next.dev) + '</b></div><div class="k-progress k-progress-sm"><i style="width:' + stagePct(info).toFixed(1) + '%"></i></div></div>'
        : '<p class="ct-note ct-ok">Найвища стадія — Мегаполіс!</p>') +
      '<div class="ct-sts">' + steps + '</div></div>';
    V.modal({ title: 'Стадії міста', body: body, actions: [{ label: 'Зрозуміло', kind: 'primary' }] });
  }

  function openRename() {
    const m = V.modal({
      title: 'Назва міста',
      body: '<label class="ct-note" for="ct-name-in">Як назвемо ваше місто?</label>' +
        '<input id="ct-name-in" class="ct-input" maxlength="24" autocomplete="off" enterkeyhint="done" value="' + esc(st.name) + '">' +
        '<div class="ct-ideas">' + NAME_IDEAS.map(function (n) { return '<button type="button" class="k-filter" data-nm="' + esc(n) + '">' + esc(n) + '</button>'; }).join('') + '</div>',
      actions: [
        { label: 'Скасувати', kind: 'ghost' },
        {
          label: 'Зберегти', kind: 'primary',
          onClick: function (ov) {
            const inp = ov.querySelector('#ct-name-in');
            const v = inp ? inp.value.trim() : '';
            if (!v) { shake(inp); return false; }
            st.name = v.slice(0, 24);
            save();
            render();
            haptic(10);
            V.toast('🏙️ Тепер ваше місто — «' + esc(st.name) + '»', 'success');
          },
        },
      ],
    });
    const inp = m.el.querySelector('#ct-name-in');
    if (!inp) return;
    m.el.querySelectorAll('[data-nm]').forEach(function (b) { b.addEventListener('click', function () { inp.value = b.dataset.nm; inp.focus(); }); });
    setTimeout(function () { try { inp.focus(); inp.select(); } catch (e) { /* ignore */ } }, 80);
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { const ok = m.el.querySelector('.btn-primary'); if (ok) ok.click(); } });
  }

  function onTileClick(idx) {
    const info = myInfo();
    const p = st.plots[idx];
    const open = plotOpen(idx, info.stage);
    if (placing) {
      if (!p && open) { placeAt(idx); return; }
      V.toast(!p ? 'Ця ділянка відкриється на стадії «' + esc(stageForPlot(idx).name) + '»' : 'Оберіть вільну ділянку з «+»');
      shake(tileEl(idx));
      return;
    }
    if (p) { haptic(8); openBuilding(idx); return; }
    if (!open) {
      V.toast('Ця ділянка відкриється на стадії «' + esc(stageForPlot(idx).name) + '»');
      shake(tileEl(idx));
      return;
    }
    haptic(8);
    openCatalog(idx);
  }
  function onClick(e) {
    const t = e.target.closest('[data-plot],[data-act],[data-claim]');
    if (!t || !root.contains(t)) return;
    const ds = t.dataset;
    if (ds.plot !== undefined) { onTileClick(Number(ds.plot)); return; }
    if (ds.claim) { claimBonus(ds.claim); return; }
    if (ds.act === 'build') { haptic(8); openCatalog(-1); }
    else if (ds.act === 'rename') openRename();
    else if (ds.act === 'stage') openStage();
    else if (ds.act === 'wallet') { if (C.openWallet) C.openWallet(); }
    else if (ds.act === 'place-cancel') cancelPlacing();
    else if (ds.act === 'zoom') { haptic(6); SCENE.zoom(t.closest('.ct-scene')); }
    else if (ds.act === 'peers') { haptic(6); openPeers(); }
  }

  /* ==========================================================
     МІСТА КОЛЕГ: переглянути, 👍 / 👎 (анонімно — хто поставив, бачить лише адмін), 🙏 подяка (city.thanks Point)
     Спільний відділ: міста й лайки — із сервера (Colony.cloud.cities / react); подяка — Colony.thankCity (перевіряє сервер).
     Демо: міста колег генеруються з їхніх балів сезону; мої реакції — у стані модуля (st.reacts).
     ========================================================== */
  function peersCardHTML() {
    return '<button type="button" class="k-card ct-peers-card" data-act="peers"><span class="ct-peers-ico" aria-hidden="true">👀</span>' +
      '<span class="ct-peers-txt"><b>Міста колег</b><small>Подивитися, поставити 👍 чи 👎 і подякувати</small></span>' + I('chevronR', 18) + '</button>';
  }
  function deptOn() { return !!(C.isDept && C.isDept() && C.cloud && C.cloud.cities); }
  function myReacts() {
    const season = C.state.season;
    if (!st.reacts || st.reacts.season !== season || !st.reacts.map) st.reacts = { season: season, map: {} };
    return st.reacts.map;
  }
  // [['house', 2], null, …] або [{ t, l }, …] → 48 ділянок
  function plotsOf(arr) {
    const plots = new Array(PLOTS).fill(null);
    (Array.isArray(arr) ? arr : []).slice(0, PLOTS).forEach(function (p, i) {
      const t = Array.isArray(p) ? p[0] : p && p.t, l = Array.isArray(p) ? p[1] : p && p.l;
      if (t && B[t]) plots[i] = { t: t, l: clamp(Math.round(num(l, 1)), 1, levels(t)) };
    });
    return plots;
  }
  // Демо: місто колеги — з його балів сезону (детерміновано, щоб не мінялося між відкриттями)
  function demoCity(o) {
    const season = C.state.season;
    const r = V.rng('peer-' + season + '-' + o.id);
    const s = C.opState(o.id) || {};
    const passed = C.passed(o.team);
    const n = clamp(Math.round((s.pts || 0) / 45 + r() * 5), 2, 30);
    const plots = new Array(PLOTS).fill(null);
    plots[0] = { t: 'house', l: 1 };
    const pool = ORDER.filter(function (t) { const b = B[t]; const cp = unlockCp(t); return !b.gift && inSeason(b) && (!cp || passed.indexOf(cp.id) >= 0); });
    let k = 1;
    for (let i = 0; i < n * 4 && k <= n && pool.length; i++) {
      const t = pool[Math.floor(r() * pool.length)];
      if ((B[t].needStage && k < 24) || countType(plots, t) >= B[t].max) continue;
      plots[k++] = { t: t, l: 1 + Math.floor(r() * levels(t)) };
    }
    return { name: NAME_IDEAS[Math.floor(r() * NAME_IDEAS.length)], plots: plots, best: 0 };
  }
  function demoPeers() {
    const season = C.state.season, map = myReacts();
    return C.OPERATORS.filter(function (o) { return !o.isMe && !o.gone; }).map(function (o) {
      const r = V.rng('peer-r-' + season + '-' + o.id);
      const mine = map[o.id] || null;
      return { id: o.id, city: demoCity(o), likes: Math.floor(r() * 9) + (mine === 'like' ? 1 : 0), dislikes: Math.floor(r() * 3) + (mine === 'dislike' ? 1 : 0), mine: mine,
        thanks: C.thanksOf({ to: o.id, season: season }).length, thankedToday: C.thanksOf({ from: 'me', to: o.id, date: C.today() }).length > 0 };
    });
  }
  function peerView(x) {
    const op = C.op(x.id);
    if (!op || x.id === 'me' || op.phantom) return null;
    const c = x.city;
    const plots = c ? plotsOf(c.plots) : plotsOf([['house', 1]]);
    const info = cityInfo(plots, c ? num(c.best, 0) : 0);
    let stage = info.stage;
    plots.forEach(function (p, i) { if (p) stage = Math.max(stage, Math.floor(i / 12)); });
    return { id: x.id, op: op, fresh: !c, name: c && c.name ? c.name : 'Затишне', plots: plots, info: info, stage: clamp(stage, 0, STAGES.length - 1),
      likes: x.likes || 0, dislikes: x.dislikes || 0, mine: x.mine || null, thanks: x.thanks || 0, thankedToday: !!x.thankedToday };
  }
  let peers = null;   // { at, thanks, left, list }
  async function loadPeers() {
    let raw;
    if (deptOn()) { const r = await C.cloud.cities(); raw = { thanks: r.thanks, left: r.thanksLeft, list: r.list }; }
    else raw = { thanks: C.thanksAmount(), left: Math.max(0, C.THANKS_DAY - C.thanksOf({ from: 'me', date: C.today() }).length), list: demoPeers() };
    peers = { at: Date.now(), thanks: raw.thanks, left: raw.left, list: raw.list.map(peerView).filter(Boolean) };
    return peers;
  }
  function peerRowHTML(p, showTeam) {
    const s = STAGES[p.info.stage];
    return '<button type="button" class="ct-peer" data-peer="' + esc(p.id) + '">' + C.art.framed(p.op, 42) +
      '<span class="ct-peer-main"><b>' + esc(p.op.name) + '</b>' +
        '<small>' + s.icon + ' «' + esc(p.name) + '» · ' + (p.fresh ? 'ще не будував(ла)' : p.info.count + ' ' + plural(p.info.count, 'будівля', 'будівлі', 'будівель')) +
        (showTeam ? ' · ' + esc(C.team(p.op.team).name) : '') + '</small></span>' +
      '<span class="ct-peer-rx"><span>👍 ' + p.likes + '</span><span>👎 ' + p.dislikes + '</span>' + (p.thanks ? '<span>🙏 ' + p.thanks + '</span>' : '') + '</span></button>';
  }
  function openPeers() {
    const m = V.modal({ title: 'Міста колег', body: '<div class="ct-peers"><div class="ct-peers-wait"><span class="cl-spin" aria-hidden="true"></span>Завантажуємо міста…</div></div>', actions: [], wide: true });
    const host = m.el.querySelector('.ct-peers');
    const f = { all: false };
    function draw() {
      const list = peers.list.filter(function (p) { return f.all || p.op.team === C.MY_TEAM; })
        .sort(function (a, b) { return (b.likes - b.dislikes) - (a.likes - a.dislikes) || b.info.dev - a.info.dev || a.op.name.localeCompare(b.op.name, 'uk'); });
      host.innerHTML =
        '<div class="k-filters ct-peers-f"><button class="k-filter" type="button" data-pf="team" aria-pressed="' + !f.all + '">Моя команда</button>' +
          '<button class="k-filter" type="button" data-pf="all" aria-pressed="' + f.all + '">Усі</button></div>' +
        (list.length ? '<div class="ct-peers-list">' + list.map(function (p) { return peerRowHTML(p, f.all); }).join('') + '</div>'
          : '<div class="k-empty">Тут поки нікого немає</div>') +
        '<p class="ct-peers-note">👍 і 👎 анонімні. Подяка — ' + P(peers.thanks) + ' з вашого балансу власнику міста.</p>';
      host.querySelectorAll('[data-pf]').forEach(function (b) { b.onclick = function () { f.all = b.dataset.pf === 'all'; haptic(5); draw(); }; });
      host.querySelectorAll('[data-peer]').forEach(function (b) { b.onclick = function () { haptic(6); openPeer(b.dataset.peer, draw); }; });
    }
    loadPeers().then(draw).catch(function (e) {
      host.innerHTML = '<div class="k-empty">Не вдалося завантажити міста' + (e && e.message ? ': ' + esc(e.message) : '') + '</div>';
    });
  }
  function openPeer(id, onChange) {
    const p = peers && peers.list.find(function (x) { return x.id === id; });
    if (!p) return;
    const m = V.modal({ title: '«' + p.name + '»', body: '<div class="ct-guest"></div>', actions: [], wide: true });
    const host = m.el.querySelector('.ct-guest');
    let busy = false;
    function thankBlock() {
      if (!peers.thanks) return 'Подяки вимкнено';
      if (C.isPhantom && C.isPhantom()) return 'Подякувати можуть гравці відділу';
      if (p.thankedToday) return 'Сьогодні ви вже дякували';
      if (peers.left <= 0) return 'Сьогодні подяк більше немає';
      if (C.available('me') < peers.thanks) return 'Потрібно ' + P(peers.thanks);
      return '';
    }
    function draw() {
      const s = STAGES[p.info.stage];
      const tb = thankBlock();
      host.innerHTML =
        '<div class="ct-guest-head">' + C.art.framed(p.op, 46) +
          '<div class="ct-guest-who"><b>' + esc(p.op.name) + '</b><small>' + esc(C.team(p.op.team).name) + ' · ' + s.icon + ' ' + esc(s.name) + '</small></div></div>' +
        '<div class="ct-guest-map" data-r="gscene"></div>' +
        (p.fresh ? '<p class="ct-guest-fresh">Цього місяця ще не будував(ла) — місто тільки починається.</p>' : '') +
        '<div class="ct-guest-stats"><div><b>' + p.info.count + '</b><span>' + plural(p.info.count, 'будівля', 'будівлі', 'будівель') + '</span></div>' +
          '<div><b>+' + fmt(p.info.income) + '</b><span>Point/день</span></div><div><b>' + fmt(p.info.dev) + '</b><span>розвиток</span></div></div>' +
        '<div class="ct-guest-rx">' +
          '<button type="button" class="ct-rx' + (p.mine === 'like' ? ' is-on' : '') + '" data-rx="like" aria-pressed="' + (p.mine === 'like') + '" aria-label="Подобається">👍<b>' + p.likes + '</b></button>' +
          '<button type="button" class="ct-rx is-down' + (p.mine === 'dislike' ? ' is-on' : '') + '" data-rx="dislike" aria-pressed="' + (p.mine === 'dislike') + '" aria-label="Не подобається">👎<b>' + p.dislikes + '</b></button>' +
          '<button type="button" class="k-btn k-btn-primary ct-thank" data-thank' + (tb ? ' disabled title="' + esc(tb) + '"' : '') + '>🙏 ' +
            (p.thankedToday ? 'Подякували' : 'Подякувати · ' + P(peers.thanks)) + '</button>' +
        '</div>' +
        (tb && !p.thankedToday ? '<p class="ct-guest-why">' + esc(tb) + '</p>' : '') +
        '<p class="ct-guest-note">👍 і 👎 анонімні — хто поставив, бачить лише адмін. Подяка — ' + P(peers.thanks) + ' з вашого балансу власнику міста (одній людині — раз на день)' +
          (p.thanks ? '. Подяк цього місяця: ' + p.thanks : '') + '.</p>';
      SCENE.snapshot(host.querySelector('[data-r="gscene"]'), { stage: p.stage, time: timeOfDay(), plots: p.plots });
      host.querySelectorAll('[data-rx]').forEach(function (b) { b.onclick = function () { setReact(b.dataset.rx); }; });
      const tbtn = host.querySelector('[data-thank]');
      if (tbtn) tbtn.onclick = doThank;
    }
    async function setReact(kind) {
      if (busy) return;
      const next = p.mine === kind ? null : kind;
      const prev = { mine: p.mine, likes: p.likes, dislikes: p.dislikes };
      if (p.mine === 'like') p.likes--;
      if (p.mine === 'dislike') p.dislikes--;
      if (next === 'like') p.likes++;
      if (next === 'dislike') p.dislikes++;
      p.mine = next;
      haptic(8);
      draw();
      if (deptOn()) {
        busy = true;
        try { const r = await C.cloud.react(p.id, next || 'none'); p.likes = r.likes; p.dislikes = r.dislikes; p.mine = r.mine || null; }
        catch (e) { Object.assign(p, prev); V.toast('⚠️ ' + esc(e && e.message ? e.message : 'Не вдалося'), 'danger', 3500); }
        busy = false;
        draw();
      } else {
        const map = myReacts();
        if (next) map[p.id] = next; else delete map[p.id];
        save();
      }
      if (onChange) onChange();
    }
    function doThank() {
      const r = C.thankCity(p.id);
      if (!r.ok) { V.toast(esc(r.error), 'danger', 3500); return; }
      p.thanks++; p.thankedToday = true; peers.left = Math.max(0, peers.left - 1);
      haptic([10, 30, 10]);
      V.toast('🙏 Подяку надіслано: ' + esc(p.op.short) + ' отримає ' + P(r.amount), 'success');
      draw();
      if (onChange) onChange();
    }
    draw();
  }

  // Усе місто збудовано (усі будівлі каталогу на максимумі) — один раз за сезон у стрічку активності
  function isFull() {
    return ORDER.every(function (t) {
      const b = B[t];
      if (b.gift || b.legacy || !inSeason(b)) return true;
      const list = st.plots.filter(function (p) { return p && p.t === t; });
      return list.length >= b.max && list.every(function (p) { return p.l >= levels(t); });
    });
  }
  function checkFull() {
    if (!st || st.fullDone || !isFull()) return;
    st.fullDone = true;
    C.addFeed('🏆', C.me().short + ': місто «' + st.name + '» збудовано повністю', { team: C.MY_TEAM, kind: 'city', opId: 'me', act: 'Усе місто «' + st.name + '» збудовано' });
    V.toast('🏆 Усе місто збудовано! Далі — аукціон', 'success', 4200);
  }

  /* ==========================================================
     ПОДІЇ ЯДРА
     ========================================================== */
  // Дохід — коли керівник вніс дані за вчора
  C.on('day:entered', function (e) {
    if (!st) return;
    const date = e.date;
    const rec = e.record || C.day(date);
    const mine = e.mine !== undefined ? e.mine : (rec && rec.entries ? rec.entries.me : null);
    const info = myInfo();
    st.lastPayDate = C.today();
    let entry;
    if (e.notMine) return;                 // нарахування іншої команди
    const nd = mine && typeof mine.days === 'number' ? mine.days : 1;   // робочих днів з балами в цьому нарахуванні
    if (mine && mine.pts > 0 && nd > 0) {
      const per = {};
      let pot = 0;
      st.plots.forEach(function (p, i) { if (!p) return; const v = plotIncome(p, info.mult) * nd; if (v > 0) { per[i] = v; pot += v; } });
      // Запобіжник: місто дає не більше INCOME_CAP (40%) від балів, які оператор заробив сам за ці дні
      const cap = Math.max(0, Math.round((mine.coins || 0) * INCOME_CAP));
      let amt = pot;
      if (pot > cap) {
        amt = 0;
        Object.keys(per).forEach(function (i) { per[i] = Math.floor(per[i] * cap / pot); amt += per[i]; });
        const top = Object.keys(per).sort(function (a, b) { return per[b] - per[a]; })[0];
        if (top !== undefined) { per[top] += cap - amt; amt = cap; }
      }
      Object.keys(per).forEach(function (i) { if (!per[i]) delete per[i]; else st.plots[i].earned = (st.plots[i].earned || 0) + per[i]; });
      entry = { d: date, st: 'paid', amt: amt, pts: mine.pts, pot: pot, capped: pot > amt, days: nd };
      if (amt > 0) {
        st.incomeTotal += amt;
        st.lastIncome = { date: date, amt: amt, per: per, seen: false };
        if (C.cityIncome) C.cityIncome(e.importId || date, amt); else C.addCoins('me', amt, 'Дохід міста');
        C.addSummaryLine({ icon: '🏙️', html: 'Місто «' + esc(st.name) + '» принесло <b>+' + fmt(amt) + ' Point</b> — за ' + nd + ' ' + plural(nd, 'робочий день', 'робочі дні', 'робочих днів') + '.' +
          (entry.capped ? ' Це ліміт: місто дає до ' + Math.round(INCOME_CAP * 100) + '% від ваших власних балів.' : '') });
      } else {
        C.addSummaryLine({ icon: '🏙️', html: 'У місті ще немає дохідних будівель — збудуйте Будинок або Сад, і кожне нарахування балів приноситиме ще й дохід.' });
      }
    } else {
      entry = { d: date, st: 'off', amt: 0 };
      C.addSummaryLine({ icon: '🌴', html: 'Цього разу без балів — місто не принесло Point.' });
    }
    st.incomeLog.push(entry);
    if (st.incomeLog.length > 14) st.incomeLog.splice(0, st.incomeLog.length - 14);
    save();
    scheduleRender();
  });

  // Команда досягла чекпоінта → нові будівлі; «Сатурн» → Монумент сезону в подарунок
  C.on('checkpoint', function (e) {
    if (!st || !e || e.teamId !== C.MY_TEAM || !e.cp) return;
    const cp = e.cp;
    (cp.unlocks || []).forEach(function (t) {
      if (!B[t] || B[t].gift) return;
      const first = st.everUnlocked.indexOf(t) < 0;
      if (first) st.everUnlocked.push(t);
      if (!first && countType(st.plots, t) >= B[t].max) return; // уже на максимумі — нічого нового
      if (st.newTypes.indexOf(t) < 0) st.newTypes.push(t);
      C.addSummaryLine({ icon: '🏗️', html: (first ? 'Нова будівля в місті: <b>' : 'Знову можна будувати: <b>') + glyph(t) + ' ' + esc(B[t].name) + '</b> — команда долетіла до «' + esc(cp.name) + '».' });
      V.toast('🏗️ ' + (first ? 'Нова будівля в місті: ' : 'Знову можна будувати: ') + esc(B[t].name), 'success', 3600);
    });
    if (cp.id === 'saturn') {
      const season = typeof e.season === 'string' ? e.season : C.state.season;
      const name = C.seasonName(season + '-01');
      st.free.push({ t: 'monument', season: season, name: name });
      st.monuments++;
      C.addSummaryLine({ icon: '🏆', html: '<b>Монумент сезону «' + esc(name) + '»</b> — подарунок для вашого міста. Він у «Будувати», безкоштовно.' });
      V.toast('🏆 Монумент сезону — подарунок у «Будувати»', 'success', 4000);
    }
    save();
    scheduleRender();
  });

  C.on('day:changed', function () { if (!st) return; placing = null; scheduleRender(); });

  // Кінець сезону: нагорода за стадію міста → місто з нуля (назва й архів лишаються)
  C.on('season:end', onSeasonEnd);
  C.on('season:start', function () { if (st) st.seasonKey = C.state.season; });
  // Спільний відділ: сезон завершили на пристрої керівника — моє місто скидається, щойно я це побачу
  function checkSeason() {
    if (!st || !C.state || !C.isDept || !C.isDept() || (C.cloud && C.cloud.isWriter && C.cloud.isWriter())) return;
    if (!st.seasonKey) { st.seasonKey = C.state.season; return; }
    if (st.seasonKey !== C.state.season) { onSeasonEnd({ season: { season: st.seasonKey } }); st.seasonKey = C.state.season; save(); }
  }
  C.on('change', checkSeason);
  function onSeasonEnd(e) {
    if (!st) return;
    const info = myInfo();
    const season = e && e.season;
    let reward = null;
    if (info.stage > 0) {
      const pid = C.cfg('season.stage' + info.stage);
      if (pid && pid !== 'none' && C.PRIZES[pid]) {
        C.requestPrize('me', pid, { source: 'city', note: 'Стадія «' + STAGES[info.stage].name + '» на кінець місяця', silent: true });
        reward = pid;
      }
    }
    st.seasons.push({ season: season ? season.season : C.state.season, dev: info.dev, income: st.incomeTotal, stage: info.stage });
    if (st.seasons.length > 24) st.seasons.shift();
    if (season) season.city = { name: st.name, stage: info.stage, stageName: STAGES[info.stage].name, icon: STAGES[info.stage].icon, income: st.incomeTotal, buildings: info.count, reward: reward };
    const keep = { name: st.name, seasons: st.seasons, monuments: st.monuments };
    const fresh = defaults();
    fresh.plots = new Array(PLOTS).fill(null);
    fresh.plots[0] = newPlot('house', 1);   // стартовий будинок, щоб мапа не була порожньою
    Object.keys(st).forEach(function (k) { delete st[k]; });
    Object.assign(st, fresh, keep);
    placing = null;
    save();
    scheduleRender();
  }

  /* ==========================================================
     НАЛАШТУВАННЯ АДМІНА: ціни, дохід, ліміти, перерви, стадії, відкриття будівель
     ========================================================== */
  const DEF_B = JSON.parse(JSON.stringify(B));
  const UNLOCKABLE = ORDER.filter(function (t) { return C.CHECKPOINTS.some(function (c) { return c.unlocks.indexOf(t) >= 0; }); });
  const PLANET_OPTS = C.CHECKPOINTS.filter(function (c) { return c.id !== 'saturn'; }).map(function (c) { return [c.id, c.icon + ' ' + c.name]; });
  const BREAK_OPTS = ['break10', 'break15', 'break20', 'break30'].map(function (id) { return [id, C.PRIZES[id].title]; });
  const LVL = ['будівництво', 'рівень 2', 'рівень 3'];
  function buildingFields(type) {
    const b = DEF_B[type], n = b.cost.length, out = [];
    for (let i = 0; i < n; i++) {
      const what = n === 1 ? 'покупка' : LVL[i];
      out.push({ key: 'city.b.' + type + '.cost.' + i, label: 'Ціна: ' + what, short: b.name + ' · ціна (' + what + ')', type: 'int', def: b.cost[i], min: 0, max: 5000, step: 5, unit: 'Point' });
    }
    if (b.inc) for (let i = 0; i < n; i++) out.push({ key: 'city.b.' + type + '.inc.' + i, label: 'Дохід/день: рівень ' + (i + 1), short: b.name + ' · дохід рівня ' + (i + 1), type: 'int', def: b.inc[i], min: 0, max: 1000, step: 1, unit: 'Point' });
    if (b.bonus) for (let i = 0; i < n; i++) {
      out.push({ key: 'city.b.' + type + '.prize.' + i, label: 'Перерва: рівень ' + (i + 1), short: b.name + ' · перерва рівня ' + (i + 1), type: 'prize', def: b.bonus[i].prize, options: BREAK_OPTS });
      out.push({ key: 'city.b.' + type + '.cd.' + i, label: 'Повтор: рівень ' + (i + 1), short: b.name + ' · повтор рівня ' + (i + 1), type: 'int', def: b.bonus[i].cd, min: 1, max: 60, step: 1, unit: 'днів' });
    }
    out.push({ key: 'city.b.' + type + '.max', label: 'Максимум у місті', short: b.name + ' · максимум', type: 'int', def: b.max, min: 1, max: 20, step: 1 });
    return out;
  }
  C.defineSettings({
    id: 'city', title: 'Місто', icon: 'city', order: 30, sub: 'Ціни будівель, дохід, перерви, стадії',
    groups: [
      { title: 'Загальне', fields: [
        { key: 'city.markup', label: 'Кожна наступна копія дорожча на', short: 'Націнка за копію', type: 'int', def: 30, min: 0, max: 200, step: 5, unit: '%' },
        { key: 'city.thanks', label: 'Подяка за місто', short: 'Подяка за місто', hint: 'Point з балансу того, хто дякує, — власнику міста; 0 — вимкнено', type: 'int', def: 20, min: 0, max: 200, step: 5, unit: 'Point' },
        { key: 'city.cap', label: 'Дохід міста — до', short: 'Ліміт доходу міста', hint: '% від балів, які людина заробила сама (40% — разом з експедицією ≈ 2000 за місяць при 1300 балах)', type: 'int', def: 40, min: 10, max: 300, step: 5, unit: '%' },
      ] },
      { title: 'Стадії міста', fields: [1, 2, 3].reduce(function (a, i) {
        a.push({ key: 'city.stage.' + i + '.dev', label: STAGES[i].icon + ' ' + STAGES[i].name + ': розвиток від', short: STAGES[i].name + ' · поріг', type: 'int', def: STAGES[i].dev, min: 10, max: 5000, step: 10 });
        a.push({ key: 'city.stage.' + i + '.bonus', label: STAGES[i].name + ': бонус до доходу', short: STAGES[i].name + ' · бонус', type: 'int', def: Math.round(STAGES[i].bonus * 100), min: 0, max: 100, step: 1, unit: '%' });
        return a;
      }, []) },
    ].concat(ORDER.map(function (type) {
      return { title: DEF_B[type].icons[0] + ' ' + DEF_B[type].name, fold: true, fields: buildingFields(type) };
    })).concat([
      { title: 'Яка планета відкриває будівлю', fold: true, fields: UNLOCKABLE.map(function (t) {
        const cp = C.CHECKPOINTS.find(function (c) { return c.unlocks.indexOf(t) >= 0; });
        return { key: 'city.unlock.' + t, label: DEF_B[t].icons[0] + ' ' + DEF_B[t].name, short: 'Відкриває «' + DEF_B[t].name + '»', type: 'select', def: cp.id, options: PLANET_OPTS };
      }) },
    ]),
    validate: function (get) {
      if (!(get('city.stage.1.dev') < get('city.stage.2.dev') && get('city.stage.2.dev') < get('city.stage.3.dev'))) return 'Пороги стадій мають іти по зростанню';
      return null;
    },
    apply: function (c) {
      COPY_MARKUP = c('city.markup') / 100;
      INCOME_CAP = c('city.cap') / 100;
      [1, 2, 3].forEach(function (i) { STAGES[i].dev = c('city.stage.' + i + '.dev'); STAGES[i].bonus = c('city.stage.' + i + '.bonus') / 100; });
      ORDER.forEach(function (type) {
        const b = B[type], d = DEF_B[type];
        b.cost = d.cost.map(function (_, i) { return c('city.b.' + type + '.cost.' + i); });
        if (d.inc) b.inc = d.inc.map(function (_, i) { return c('city.b.' + type + '.inc.' + i); });
        if (d.bonus) b.bonus = d.bonus.map(function (_, i) { return { prize: c('city.b.' + type + '.prize.' + i), cd: c('city.b.' + type + '.cd.' + i) }; });
        b.max = c('city.b.' + type + '.max');
      });
      C.CHECKPOINTS.forEach(function (cp) { cp.unlocks = cp.unlocks.filter(function (t) { return UNLOCKABLE.indexOf(t) < 0; }); });
      UNLOCKABLE.forEach(function (t) {
        const cp = C.CHECKPOINTS.find(function (x) { return x.id === c('city.unlock.' + t); }) || C.CHECKPOINTS[0];
        cp.unlocks.push(t);
      });
    },
  });
  C.on('config', function () { if (st) scheduleRender(); });

  C.on('change', function () { if (st) scheduleRender(); });
  C.on('assets', function () { ART.clear(); if (st) scheduleRender(); });

  /* ==========================================================
     РЕЄСТРАЦІЯ ВКЛАДКИ
     ========================================================== */
  function startClock() {
    if (clockTimer) return;
    clockTimer = setInterval(function () { if (visible && st && timeOfDay() !== lastTime) render(); }, 60000);
  }
  C.registerView({
    id: 'city', title: 'Місто', tab: 'Місто', svg: 'city', icon: '🏙️', order: 30, roles: ['operator'],
    init: function (ctx) {
      st = normalize(C.mod('city', defaults));
      C.state.modules.city = st;
      checkSeason();
      // будівлі, які експедиція вже відкрила
      passedList().forEach(function (id) {
        const cp = C.CHECKPOINTS.find(function (c) { return c.id === id; });
        if (cp) cp.unlocks.forEach(function (t) { if (B[t] && !B[t].gift && st.everUnlocked.indexOf(t) < 0) st.everUnlocked.push(t); });
      });
      if (ctx && ctx.fresh) {
        // будівлі останнього пройденого чекпоінта — з позначкою «Нова»
        const lastCp = C.CHECKPOINTS.filter(function (c) { return passedList().indexOf(c.id) >= 0 && c.id !== 'orbit'; }).pop();
        if (lastCp) st.newTypes = lastCp.unlocks.filter(function (t) { return B[t] && !B[t].gift && !countType(st.plots, t); });
      }
      C.save();
    },
    mount: function (el) {
      root = el;
      el.innerHTML = skeleton();
      el.addEventListener('click', onClick);
      visible = true;
      render();
      startClock();
    },
    show: function () { visible = true; render(); startClock(); SCENE.kick(); },
    hide: function () {
      visible = false;
      placing = null;
      SCENE.stop();
      if (clockTimer) { clearInterval(clockTimer); clockTimer = null; }
    },
    badge: function () {
      if (!st) return null;
      try { return (readyBonuses() + st.free.length) || null; } catch (e) { return null; }
    },
  });

  // Невеликий публічний API (для інших модулів / налагодження)
  C.city = {
    info: function () {
      if (!st) return null;
      const i = myInfo();
      return { income: i.income, stage: i.stage, stageName: STAGES[i.stage].name, dev: i.dev, buildings: i.count, name: st.name, readyBonuses: readyBonuses() };
    },
    festivalActive: function () { return false; },
    // SVG-ілюстрація будівлі (ctx — унікальна мітка місця, щоб id градієнтів не повторювались)
    art: function (type, lvl, ctx) { return B[type] ? ART(type, lvl || 1, ctx || 'ext') : ''; },
    types: function () { return Object.keys(B); },
    infoOf: function (plots, best) { const i = cityInfo(plotsOf(plots), best || 0); return { income: i.income, stage: i.stage, stageName: STAGES[i.stage].name, dev: i.dev, buildings: i.count }; },
    myReacts: function () { return st ? Object.assign({}, myReacts()) : {}; },
    openPeers: function () { openPeers(); },
    // для перевірок: геометрія сцени (ділянки, вулиці, кількість рухомих)
    scene: function () { return SCENE._debug(); },
  };
})();
