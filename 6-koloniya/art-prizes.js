/* ==========================================================
   VPDK BONUS 2.0 — ілюстрації призів (Colony.art.prize)
   Підключається після core.js (і art.js — порядок неважливий).

   Colony.art.prize(prizeId, size?, opts?) -> '<svg …>' картинка призу
        size: число (px, за замовчуванням 64) або CSS-розмір рядком ('100%')
        opts: { label: 'текст' } — зробити картинку доступною (role="img"); інакше aria-hidden
   Невідомий prizeId -> подарунок (безпечний запасний варіант).

   Стиль: «глянцеві» об'ємні плоскі іконки на мʼякому сяйві, читаються від 40 до 120 px,
   розраховані на темний фон. Хвилини перерв — частина картинки (бейдж-секундомір).
   Рядки кешуються; id градієнтів унікальні для кожного виклику (§ -> pzN).
   ========================================================== */
(function () {
  'use strict';
  const C = window.Colony = window.Colony || {};

  const FONT = "Unbounded, Onest, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
  const tpl = {};
  let seq = 0;

  /* ---------- Будівельні блоки ---------- */
  function stops(list) {
    return list.map(function (s) {
      return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] != null ? ' stop-opacity="' + s[2] + '"' : '') + '/>';
    }).join('');
  }
  // Лінійний градієнт: dir 'v' — згори вниз, 'h' — зліва направо
  function lg(id, dir, list) {
    const xy = dir === 'h' ? 'x1="0" y1="0" x2="1" y2="0"' : 'x1="0" y1="0" x2="0" y2="1"';
    return '<linearGradient id="§' + id + '" ' + xy + '>' + stops(list) + '</linearGradient>';
  }
  function rg(id, cx, cy, r, list) {
    return '<radialGradient id="§' + id + '" cx="' + cx + '" cy="' + cy + '" r="' + r + '">' + stops(list) + '</radialGradient>';
  }
  function f1(n) { return Math.round(n * 10) / 10; }
  function starPath(cx, cy, R, r) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const k = i % 2 ? r : R;
      d += (i ? 'L' : 'M') + f1(cx + k * Math.cos(a)) + ' ' + f1(cy + k * Math.sin(a));
    }
    return d + 'Z';
  }
  // Чотирипроменева іскра
  function sparkle(cx, cy, s, op) {
    return '<path d="M' + cx + ' ' + f1(cy - s) + 'Q' + cx + ' ' + cy + ' ' + f1(cx + s) + ' ' + cy + 'Q' + cx + ' ' + cy + ' ' + cx + ' ' + f1(cy + s) +
      'Q' + cx + ' ' + cy + ' ' + f1(cx - s) + ' ' + cy + 'Q' + cx + ' ' + cy + ' ' + cx + ' ' + f1(cy - s) + 'Z" fill="#fff" opacity="' + (op || 0.8) + '"/>';
  }
  function shadow(cx, cy, rx) {
    return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + f1(rx * 0.16) + '" fill="#000" opacity=".45"/>';
  }
  // Загальна рамка: сяйво + об'єкт + (бейдж)
  function scene(glow, defs, body, badge) {
    return '<defs>' + rg('glow', '50%', '50%', '50%', [[0, glow, 0.55], [0.5, glow, 0.2], [1, glow, 0]]) + defs + '</defs>' +
      '<circle cx="60" cy="62" r="58" fill="url(#§glow)"/>' + body + (badge || '');
  }
  const GOLD_V = [[0, '#fff0b8'], [0.45, '#ffc21a'], [1, '#c98400']];
  // Бейдж-секундомір із хвилинами (праворуч угорі)
  function timer(n) {
    const cx = 93, cy = 29, r = 21;
    return lg('tg', 'v', GOLD_V) +
      '<g>' +
        '<rect x="' + (cx - 4.5) + '" y="' + (cy - r - 7) + '" width="9" height="8" rx="2.5" fill="#ffc21a" stroke="#0b0b0d" stroke-width="2"/>' +
        '<path d="M' + (cx + 14) + ' ' + (cy - 17) + 'l4-4" stroke="#0b0b0d" stroke-width="6" stroke-linecap="round"/>' +
        '<path d="M' + (cx + 14) + ' ' + (cy - 17) + 'l4-4" stroke="#ffc21a" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r + 2) + '" fill="#0b0b0d"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="url(#§tg)"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="' + (r - 4) + '" fill="#17171c"/>' +
        '<path d="M' + (cx - 11) + ' ' + (cy - 11) + 'A' + (r - 6.5) + ' ' + (r - 6.5) + ' 0 0 1 ' + (cx + 11) + ' ' + (cy - 11) + '" fill="none" stroke="#ffc21a" stroke-width="1.6" stroke-linecap="round" opacity=".55"/>' +
        '<text x="' + cx + '" y="' + f1(cy + 7) + '" text-anchor="middle" font-family="' + FONT + '" font-weight="900" font-size="19.5" letter-spacing="-0.6" fill="#fff">' + n + '</text>' +
      '</g>';
  }
  // Бейдж-таймер має свої градієнти — виносимо defs окремо, щоб не дублювати в тілі
  function withTimer(glow, defs, body, n) {
    const t = timer(n);
    const cut = t.indexOf('<g>');
    return scene(glow, defs + t.slice(0, cut), body, t.slice(cut));
  }

  /* ---------- Малюнки ---------- */
  const DRAW = {
    // +10 хв — кава
    break10: function () {
      return withTimer('#ff8a3d',
        lg('cup', 'h', [[0, '#ff9a3d'], [0.3, '#ffbe7a'], [0.7, '#ff7a1a'], [1, '#c4400c']]) +
        lg('sau', 'v', [[0, '#ffffff'], [1, '#c3c8d4']]) +
        rg('cof', '45%', '40%', '60%', [[0, '#a8622f'], [1, '#4a230f']]),
        shadow(56, 101, 38) +
        '<ellipse cx="56" cy="95" rx="36" ry="9" fill="url(#§sau)"/>' +
        '<ellipse cx="56" cy="93.5" rx="23" ry="5" fill="#000" opacity=".13"/>' +
        '<path d="M82 63c11-1 16 4 16 10s-6 12-17 12" fill="none" stroke="#e0581a" stroke-width="7" stroke-linecap="round"/>' +
        '<path d="M28 58h56v8c0 16-12.5 27-28 27S28 82 28 66Z" fill="url(#§cup)"/>' +
        '<ellipse cx="56" cy="58" rx="28" ry="7" fill="#ffd2a8"/>' +
        '<ellipse cx="56" cy="58.6" rx="24.5" ry="5.2" fill="url(#§cof)"/>' +
        '<path d="M47 58c3-2 13-2.6 18 0" stroke="#e0ad85" stroke-width="2" fill="none" stroke-linecap="round" opacity=".85"/>' +
        '<path d="M34 67c0 9 4 16 10 20" stroke="#fff" stroke-opacity=".5" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<g fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3.5" stroke-linecap="round">' +
          '<path d="M45 47c-4-4 4-7 0-11s4-7 0-11"/><path d="M57 45c-4-4 4-7 0-11"/><path d="M67 48c-3-3 3-6 0-10"/></g>',
        10);
    },
    // +15 хв — чай (чайник)
    break15: function () {
      return withTimer('#2fd08a',
        lg('pot', 'h', [[0, '#1c9c62'], [0.35, '#6af5b2'], [0.7, '#22b86f'], [1, '#0b6b3e']]),
        shadow(56, 102, 34) +
        '<path d="M34 76C24 76 18 68 13 58c-2-1-5 0-5 2 3 12 10 26 24 30Z" fill="#1fa463"/>' +
        '<path d="M80 64c14-2 18 10 14 18s-10 10-14 10" fill="none" stroke="#0e8a52" stroke-width="7" stroke-linecap="round"/>' +
        '<ellipse cx="56" cy="98.5" rx="16" ry="4" fill="#0b6b3e"/>' +
        '<ellipse cx="56" cy="77" rx="27" ry="22" fill="url(#§pot)"/>' +
        '<path d="M30.5 83c16 7 35 7 51 0" stroke="#ffd24d" stroke-width="3" fill="none" stroke-linecap="round" opacity=".95"/>' +
        '<path d="M48 76c4-7 12-8 16-6-2 7-10 10-16 6Z" fill="#eafff3" opacity=".95"/>' +
        '<path d="M49 75.5c5-2 9-3.5 14-5.5" stroke="#25b673" stroke-width="1.3" fill="none"/>' +
        '<ellipse cx="56" cy="58" rx="20" ry="4.2" fill="#0e8a52"/>' +
        '<path d="M38 58c2-9 9-13 18-13s16 4 18 13Z" fill="url(#§pot)"/>' +
        '<circle cx="56" cy="43" r="5" fill="#ffd24d"/><circle cx="54.4" cy="41.4" r="1.7" fill="#fff" opacity=".75"/>' +
        '<path d="M36 70c-3 6-3 13 1 19" stroke="#fff" stroke-opacity=".5" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<path d="M10 50c-3-4 3-6 0-10" stroke="#fff" stroke-opacity=".6" stroke-width="3" fill="none" stroke-linecap="round"/>',
        15);
    },
    // +20 хв — сік
    break20: function () {
      let seg = '';
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        seg += '<path d="M34 45L' + f1(34 + 9 * Math.cos(a)) + ' ' + f1(45 + 9 * Math.sin(a)) + '"/>';
      }
      return withTimer('#ffa31a',
        lg('jui', 'v', [[0, '#ffd24d'], [1, '#ff7a00']]),
        shadow(56, 103, 22) +
        '<path d="M60 76L54 26L44 20" stroke="#ff4fa3" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M58.4 64L53.2 27" stroke="#ffc2df" stroke-width="1.4" stroke-linecap="round"/>' +
        '<path d="M34 42h44l-6 54a6 6 0 0 1-6 5.5H46a6 6 0 0 1-6-5.5Z" fill="#fff" fill-opacity=".14" stroke="#fff" stroke-opacity=".55" stroke-width="2"/>' +
        '<path d="M36.6 56h38.8l-4.6 40a5 5 0 0 1-5 4.4H46.2a5 5 0 0 1-5-4.4Z" fill="url(#§jui)"/>' +
        '<path d="M59.7 75L57.6 57" stroke="#ff4fa3" stroke-width="5" stroke-linecap="round" opacity=".45"/>' +
        '<ellipse cx="56" cy="56" rx="19.4" ry="3.2" fill="#ffe7a0"/>' +
        '<circle cx="48" cy="72" r="2.2" fill="#fff" opacity=".6"/><circle cx="63" cy="83" r="1.7" fill="#fff" opacity=".55"/><circle cx="53" cy="91" r="1.4" fill="#fff" opacity=".5"/>' +
        '<path d="M40.5 48l3.4 42" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round"/>' +
        '<ellipse cx="56" cy="42" rx="22" ry="3.4" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2"/>' +
        '<circle cx="34" cy="45" r="12.5" fill="#ff9d1a"/><circle cx="34" cy="45" r="10" fill="#ffd98a"/>' +
        '<g stroke="#ffad33" stroke-width="1.7" stroke-linecap="round">' + seg + '</g>' +
        '<circle cx="34" cy="45" r="1.8" fill="#fff4d6"/>' +
        '<path d="M26 38a11 11 0 0 1 9-4.5" stroke="#fff" stroke-opacity=".7" stroke-width="2" fill="none" stroke-linecap="round"/>',
        20);
    },
    // +30 хв — диван
    break30: function () {
      return withTimer('#8b6cff',
        lg('bk', 'v', [[0, '#c0aeff'], [1, '#7252ef']]) +
        lg('st', 'v', [[0, '#d2c5ff'], [1, '#8b6cff']]) +
        lg('ar', 'v', [[0, '#a48dff'], [1, '#5236c9']]),
        shadow(56, 103, 44) +
        '<rect x="21" y="92" width="6" height="10" rx="2" fill="#2e1c78"/><rect x="85" y="92" width="6" height="10" rx="2" fill="#2e1c78"/>' +
        '<rect x="24" y="48" width="64" height="38" rx="13" fill="url(#§bk)"/>' +
        '<path d="M33 55h46" stroke="#fff" stroke-opacity=".38" stroke-width="3" stroke-linecap="round"/>' +
        '<circle cx="42" cy="66" r="2" fill="#5a3fd1" opacity=".75"/><circle cx="56" cy="66" r="2" fill="#5a3fd1" opacity=".75"/><circle cx="70" cy="66" r="2" fill="#5a3fd1" opacity=".75"/>' +
        '<rect x="22" y="76" width="68" height="17" rx="7" fill="url(#§st)"/>' +
        '<path d="M56 78v13" stroke="#6a4dff" stroke-width="2" stroke-linecap="round" opacity=".6"/>' +
        '<path d="M28 79h22M62 79h22" stroke="#fff" stroke-opacity=".4" stroke-width="2" stroke-linecap="round"/>' +
        '<g transform="rotate(-14 39 70)"><rect x="29" y="60" width="21" height="17" rx="6" fill="#ffb800"/><path d="M32 64h15" stroke="#fff" stroke-opacity=".55" stroke-width="2" stroke-linecap="round"/></g>' +
        '<rect x="12" y="63" width="18" height="32" rx="9" fill="url(#§ar)"/><rect x="82" y="63" width="18" height="32" rx="9" fill="url(#§ar)"/>' +
        '<path d="M16.5 69h9M86.5 69h9" stroke="#fff" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/>',
        30);
    },
    // +45 хв — сонце й шезлонг
    break45: function () {
      let rays = '';
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        rays += '<path d="M' + f1(44 + 19 * Math.cos(a)) + ' ' + f1(36 + 19 * Math.sin(a)) + 'L' + f1(44 + 25 * Math.cos(a)) + ' ' + f1(36 + 25 * Math.sin(a)) + '"/>';
      }
      return withTimer('#ffb800',
        rg('sun', '40%', '35%', '70%', [[0, '#fff6c2'], [0.6, '#ffd24d'], [1, '#ff9d00']]),
        '<g stroke="#ffd24d" stroke-width="4" stroke-linecap="round">' + rays + '</g>' +
        '<circle cx="44" cy="36" r="15" fill="url(#§sun)"/>' +
        '<path d="M36 30a9 9 0 0 1 7-5" stroke="#fff" stroke-opacity=".8" stroke-width="2.5" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="64" cy="102" rx="44" ry="6" fill="#00b8d9" opacity=".5"/>' +
        shadow(64, 100, 36) +
        '<path d="M54 87l-5 12M90 87l5 12" stroke="#8a4f2a" stroke-width="4.5" stroke-linecap="round"/>' +
        '<path d="M33 62L47 87H98" stroke="#c98a4a" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M28 54L44 80H96" stroke="#ff4d5e" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M28 54L44 80H96" stroke="#fff" stroke-width="10" fill="none" stroke-dasharray="6 6" stroke-dashoffset="-3" stroke-linejoin="round"/>' +
        '<path d="M28 50.5L42.5 74" stroke="#fff" stroke-opacity=".55" stroke-width="1.6" stroke-linecap="round"/>',
        45);
    },
    // +60 хв — пальма й пляж
    break60: function () {
      return withTimer('#00e5ff',
        lg('sea', 'v', [[0, '#5ff4ff'], [1, '#0086b3']]) +
        lg('snd', 'v', [[0, '#ffe7a6'], [1, '#e0a84a']]) +
        lg('trk', 'h', [[0, '#7a4520'], [0.45, '#c98a4a'], [1, '#6b3a17']]) +
        lg('lf', 'v', [[0, '#8dff73'], [1, '#169a2e']]),
        '<ellipse cx="58" cy="99" rx="47" ry="11" fill="url(#§sea)"/>' +
        '<path d="M16 100c4-3 8-3 12 0s8 3 12 0M80 103c4-3 8-3 12 0" stroke="#fff" stroke-opacity=".65" stroke-width="2" fill="none" stroke-linecap="round"/>' +
        '<ellipse cx="54" cy="93" rx="31" ry="8.5" fill="url(#§snd)"/>' +
        '<path d="M46 92C47 72 45 56 38 42L44 39C51 54 54 72 54 92Z" fill="url(#§trk)"/>' +
        '<path d="M46.5 82h7M46 72h7.5M44.5 62h7M42 52h6.5" stroke="#5a2f12" stroke-width="1.6" opacity=".55" stroke-linecap="round"/>' +
        '<g fill="url(#§lf)">' +
          '<path d="M41 41C31 31 15 31 6 44C18 38 30 38 41 41Z"/>' +
          '<path d="M41 41C38 27 27 18 14 20C25 25 34 31 41 41Z"/>' +
          '<path d="M41 41C45 26 57 17 70 21C58 26 49 31 41 41Z"/>' +
          '<path d="M41 41C53 31 70 33 79 45C67 40 54 39 41 41Z"/>' +
          '<path d="M41 41C54 42 64 50 66 63C58 53 50 47 41 41Z"/>' +
          '<path d="M41 41C29 42 21 50 19 61C27 52 33 47 41 41Z"/>' +
        '</g>' +
        '<g stroke="#0f6b1f" stroke-width="1.2" fill="none" opacity=".5" stroke-linecap="round"><path d="M41 41C30 36 18 37 9 43"/><path d="M41 41C52 36 66 37 76 44"/><path d="M41 41C44 30 54 23 66 22"/></g>' +
        '<circle cx="38" cy="45" r="4.2" fill="#6b3a17"/><circle cx="45" cy="46" r="4.2" fill="#7a4520"/><circle cx="36.8" cy="43.8" r="1.2" fill="#fff" opacity=".45"/>',
        60);
    },
    // Обмін досвідом — двоє людей і стрілки
    exchange: function () {
      return scene('#8b6cff',
        lg('pa', 'v', [[0, '#6ff3ff'], [1, '#0090b0']]) +
        lg('pb', 'v', [[0, '#ff8cc8'], [1, '#b8306f']]) +
        lg('gd', 'v', GOLD_V),
        shadow(60, 104, 46) +
        '<path d="M14 101c0-17 10-28 24-28s24 11 24 28Z" fill="url(#§pa)"/>' +
        '<path d="M31 73c2 5 5 7 7 7s5-2 7-7" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="3"/>' +
        '<circle cx="38" cy="57" r="12.5" fill="#f6c9a3"/>' +
        '<path d="M25.5 56c0-9 5.5-14 12.5-14s12.5 5 12.5 14c-3-4.5-7-6.5-12.5-6.5S28.5 51.5 25.5 56Z" fill="#3b261b"/>' +
        '<path d="M68 101c0-17 10-28 24-28s24 11 24 28Z" transform="translate(-10 0)" fill="url(#§pb)"/>' +
        '<path d="M75 73c2 5 5 7 7 7s5-2 7-7" fill="none" stroke="#000" stroke-opacity=".18" stroke-width="3"/>' +
        '<path d="M68 60c-1-11 5-18 14-18s15 7 14 18l1 9c-3-2-5-3-6-3l-1-9H74l-1 9c-1 0-3 1-6 3Z" fill="#7a2f3a"/>' +
        '<circle cx="82" cy="57" r="12.5" fill="#e3aa82"/>' +
        '<path d="M69.5 56c0-9 5.5-14 12.5-14s12.5 5 12.5 14c-3-4.5-7-6.5-12.5-6.5S72.5 51.5 69.5 56Z" fill="#7a2f3a"/>' +
        '<g fill="#1b1b22"><circle cx="34" cy="58.5" r="1.6"/><circle cx="42" cy="58.5" r="1.6"/><circle cx="78" cy="58.5" r="1.6"/><circle cx="86" cy="58.5" r="1.6"/></g>' +
        '<path d="M35 63q3 2.4 6 0M79 63q3 2.4 6 0" stroke="#7a3b2e" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
        '<circle cx="60" cy="27" r="17" fill="#0b0b0d"/><circle cx="60" cy="27" r="15" fill="url(#§gd)"/>' +
        '<path d="M51 22.5h16.5l-4.5-4.5M69 31.5H52.5l4.5 4.5" stroke="#121212" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>');
    },
    // Місяць без змін вихідного дня — календар із замком і зіркою
    fixed_dayoff: function () {
      let dots = '';
      [[30, 56], [30, 68], [30, 80], [74, 56], [74, 68]].forEach(function (p) {
        dots += '<rect x="' + p[0] + '" y="' + p[1] + '" width="8" height="6" rx="2"/>';
      });
      return scene('#ffb800',
        lg('pg', 'v', [[0, '#ffffff'], [1, '#d3d8e3']]) +
        lg('rd', 'v', [[0, '#ff7a88'], [1, '#d9213b']]) +
        lg('gd', 'v', GOLD_V) +
        lg('lk', 'v', [[0, '#ffe08a'], [1, '#e09a00']]),
        shadow(56, 103, 36) +
        '<rect x="20" y="30" width="70" height="68" rx="12" fill="url(#§pg)"/>' +
        '<path d="M20 42a12 12 0 0 1 12-12h46a12 12 0 0 1 12 12v8H20Z" fill="url(#§rd)"/>' +
        '<path d="M27 37h40" stroke="#fff" stroke-opacity=".4" stroke-width="2.5" stroke-linecap="round"/>' +
        '<g fill="#3a3f4c"><rect x="34" y="22" width="7" height="16" rx="3.5"/><rect x="69" y="22" width="7" height="16" rx="3.5"/></g>' +
        '<g fill="#c3c8d4">' + dots + '</g>' +
        '<path d="' + starPath(55, 72, 15, 6.6) + '" fill="url(#§gd)" stroke="#c98400" stroke-width="1.5" stroke-linejoin="round"/>' +
        '<path d="M50 64l3-4" stroke="#fff" stroke-opacity=".8" stroke-width="2" stroke-linecap="round"/>' +
        '<path d="M73 82v-6a9 9 0 0 1 18 0v6" fill="none" stroke="#0b0b0d" stroke-width="9"/>' +
        '<path d="M73 82v-6a9 9 0 0 1 18 0v6" fill="none" stroke="#c9ced9" stroke-width="5"/>' +
        '<rect x="66" y="80" width="32" height="24" rx="7" fill="url(#§lk)" stroke="#0b0b0d" stroke-width="2.5"/>' +
        '<circle cx="82" cy="89.5" r="3.4" fill="#6b4500"/><rect x="80.6" y="90" width="2.8" height="7" rx="1.4" fill="#6b4500"/>' +
        '<path d="M70 85v6" stroke="#fff" stroke-opacity=".6" stroke-width="2.4" stroke-linecap="round"/>');
    },
    // Місяць без змін до 20:00 — місяць, годинник 20:00 і знак «ні»
    no_late: function () {
      const cx = 74, cy = 77;
      let ticks = '';
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const big = i % 3 === 0;
        const r1 = big ? 14.5 : 16, r2 = 18.5;
        ticks += '<path d="M' + f1(cx + r1 * Math.sin(a)) + ' ' + f1(cy - r1 * Math.cos(a)) + 'L' + f1(cx + r2 * Math.sin(a)) + ' ' + f1(cy - r2 * Math.cos(a)) + '" stroke-width="' + (big ? 2.4 : 1.3) + '"/>';
      }
      const ha = (240 * Math.PI) / 180; // 8 година = 20:00
      return scene('#6a4dff',
        rg('mn', '35%', '40%', '75%', [[0, '#fff7cc'], [0.6, '#ffd24d'], [1, '#e8a400']]) +
        lg('fc', 'v', [[0, '#ffffff'], [1, '#d6dae6']]) +
        '<mask id="§cut"><rect width="120" height="120" fill="#fff"/><circle cx="57" cy="34" r="19" fill="#000"/></mask>',
        sparkle(18, 24, 4) + sparkle(30, 12, 2.6, 0.6) + sparkle(104, 60, 3, 0.6) + sparkle(14, 74, 2.6, 0.5) +
        '<circle cx="42" cy="46" r="24" fill="url(#§mn)" mask="url(#§cut)"/>' +
        '<path d="M24 50a19 19 0 0 0 10 16" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" fill="none" stroke-linecap="round" mask="url(#§cut)"/>' +
        shadow(cx, 106, 26) +
        '<circle cx="' + cx + '" cy="' + cy + '" r="25" fill="#0b0b0d"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="22.5" fill="url(#§fc)"/>' +
        '<g stroke="#3a3f4c" stroke-linecap="round">' + ticks + '</g>' +
        '<path d="M' + cx + ' ' + cy + 'L' + f1(cx + 10 * Math.sin(ha)) + ' ' + f1(cy - 10 * Math.cos(ha)) + '" stroke="#1b1b22" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M' + cx + ' ' + cy + 'V' + (cy - 15) + '" stroke="#1b1b22" stroke-width="2.8" stroke-linecap="round"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="2.6" fill="#1b1b22"/>' +
        '<circle cx="' + cx + '" cy="' + cy + '" r="23.5" fill="none" stroke="#ff4d5e" stroke-width="4.5"/>' +
        '<path d="M' + f1(cx - 16.6) + ' ' + f1(cy - 16.6) + 'L' + f1(cx + 16.6) + ' ' + f1(cy + 16.6) + '" stroke="#ff4d5e" stroke-width="4.5" stroke-linecap="round"/>' +
        '<rect x="74" y="13" width="40" height="19" rx="9.5" fill="#16161a" stroke="#ff4d5e" stroke-width="2"/>' +
        '<text x="94" y="26.6" text-anchor="middle" font-family="' + FONT + '" font-weight="900" font-size="11" letter-spacing="-0.3" fill="#fff">20:00</text>');
    },
    // Звання «Команда місяця» — кубок
    title: function () {
      return scene('#ffb800',
        lg('cp', 'h', [[0, '#c98400'], [0.28, '#ffe9a3'], [0.55, '#ffc21a'], [1, '#a86a00']]) +
        lg('gd', 'v', GOLD_V) +
        lg('bs', 'v', [[0, '#6b4618'], [1, '#2d1c08']]),
        sparkle(20, 24, 5) + sparkle(102, 70, 4, 0.7) + sparkle(98, 20, 3, 0.6) +
        shadow(60, 104, 30) +
        '<path d="M36 34H26a4 4 0 0 0-4 4c0 12 8 20 18 21M84 34h10a4 4 0 0 1 4 4c0 12-8 20-18 21" stroke="#e6a100" stroke-width="6" fill="none" stroke-linecap="round"/>' +
        '<rect x="38" y="88" width="44" height="13" rx="3.5" fill="url(#§bs)"/>' +
        '<rect x="48" y="91.5" width="24" height="6" rx="1.5" fill="#ffd24d"/>' +
        '<path d="M54 72h12l3 16H51Z" fill="url(#§gd)"/>' +
        '<rect x="50" y="69" width="20" height="6" rx="3" fill="#c98400"/>' +
        '<path d="M34 24h52v18c0 17-11.6 30-26 30S34 59 34 42Z" fill="url(#§cp)"/>' +
        '<ellipse cx="60" cy="24" rx="26" ry="4.5" fill="#fff0b8"/>' +
        '<ellipse cx="60" cy="24.6" rx="22" ry="2.6" fill="#c98400" opacity=".55"/>' +
        '<path d="' + starPath(60, 46, 10.5, 4.6) + '" fill="#fff" opacity=".95"/>' +
        '<path d="M40.5 31v11c0 8 3 15 8 19" stroke="#fff" stroke-opacity=".6" stroke-width="3.5" fill="none" stroke-linecap="round"/>');
    },
    // Запасний варіант — подарунок
    _gift: function () {
      return scene('#8b6cff',
        lg('bx', 'h', [[0, '#7252ef'], [0.35, '#b7a2ff'], [1, '#4a2fc0']]) +
        lg('ld', 'v', [[0, '#cbbcff'], [1, '#8b6cff']]) +
        lg('gd', 'v', GOLD_V),
        shadow(58, 103, 34) +
        '<rect x="28" y="56" width="60" height="42" rx="7" fill="url(#§bx)"/>' +
        '<rect x="53" y="56" width="10" height="42" fill="url(#§gd)"/>' +
        '<path d="M58 44c-7-11-20-13-20-4 0 5 11 5 20 4ZM58 44c7-11 20-13 20-4 0 5-11 5-20 4Z" fill="url(#§gd)" stroke="#b87700" stroke-width="1.5"/>' +
        '<rect x="23" y="43" width="70" height="16" rx="6" fill="url(#§ld)"/>' +
        '<rect x="52.5" y="43" width="11" height="16" fill="url(#§gd)"/>' +
        '<circle cx="58" cy="44" r="4.5" fill="#ffc21a" stroke="#b87700" stroke-width="1.5"/>' +
        '<path d="M29 48h18" stroke="#fff" stroke-opacity=".5" stroke-width="2.5" stroke-linecap="round"/>' +
        '<path d="M33 64v24" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-linecap="round"/>' +
        sparkle(22, 30, 4) + sparkle(98, 34, 3, 0.6));
    },
  };

  function source(id) {
    const key = Object.prototype.hasOwnProperty.call(DRAW, id) && id.charAt(0) !== '_' ? id : '_gift';
    if (!tpl[key]) {
      try { tpl[key] = DRAW[key](); } catch (e) { tpl[key] = ''; }
    }
    return tpl[key];
  }

  function prize(prizeId, size, opts) {
    const o = opts || {};
    const s = size == null ? 64 : size;
    const dim = typeof s === 'number' && isFinite(s) ? String(Math.max(1, s)) : String(s).replace(/[^\w.%-]/g, '') || '64';
    const uid = 'pz' + (++seq) + '-';
    const body = source(String(prizeId == null ? '' : prizeId)).split('§').join(uid);
    const a11y = o.label
      ? ' role="img" aria-label="' + String(o.label).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }) + '"'
      : ' aria-hidden="true"';
    return '<svg class="k-prize-art" viewBox="0 0 120 120" width="' + dim + '" height="' + dim + '" xmlns="http://www.w3.org/2000/svg" focusable="false"' + a11y + '>' + body + '</svg>';
  }

  C.art = Object.assign(C.art || {}, { prize: prize });
})();
