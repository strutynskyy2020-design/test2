/* ==========================================================
   VPDK BONUS 2.0 — ілюстрації: аватарки-портрети в рамках (Colony.art)
   Підключається після core.js і ui.js.

   Colony.art.avatar(opOrId, size?)            -> SVG-портрет (людина, генерується детерміновано з id)
   Colony.art.framed(opOrId, size, opts?)      -> аватар у рамці за рівнем (як рамки аватарок у VPDK BONUS)
        opts: { lvl: true — показати бейдж «LVL N», tier: 'gold'|'violet'|'emerald'|'steel' — примусово }
   Colony.art.tier(opOrId)                     -> назва рамки за рівнем оператора

   Портрет: форма обличчя з тінню, вуха, ніс, очі з райдужкою й відблиском, брови, кілька видів усмішки,
   11 зачісок із відблиском, 5 типів одягу (футболка, сорочка, худі, піджак, светр) і аксесуари —
   гарнітура оператора, окуляри, сережки, веснянки, борода.
   ========================================================== */
(function () {
  'use strict';
  const V = window.VPDK;
  const C = window.Colony;

  // [основний, тінь]
  const SKIN = [['#f8dcc4', '#e8bc9b'], ['#f1c7a6', '#dba882'], ['#e2a97f', '#c78b61'], ['#c98a5f', '#aa6e47'], ['#a96c45', '#8a5334'], ['#7d4b2e', '#633920']];
  // [основний, відблиск]
  const HAIR = [['#1d1714', '#3d2f27'], ['#3b2618', '#5e402b'], ['#5b3420', '#86522f'], ['#8b4a24', '#b66b3b'], ['#c7893e', '#e6b066'], ['#e5c07a', '#f7e0aa'], ['#2c2c36', '#4b4b5a'], ['#7a2531', '#a63c4b'], ['#cfcfd8', '#f2f2f7'], ['#c2502e', '#e47a52']];
  const EYES = ['#4a2e1a', '#6b4423', '#3a6ea5', '#3f7d4f', '#5d6b78', '#7a5a2a'];
  // [основний, тінь]
  const CLOTH = [['#8b6cff', '#6549de'], ['#00b8d9', '#008faa'], ['#ff7a1a', '#d65f06'], ['#2fbf71', '#1f9455'], ['#ff4fa3', '#d73583'], ['#ffb800', '#d69800'], ['#4a6cf7', '#3350d1'], ['#e5484d', '#bf3338'], ['#14b8a6', '#0d8e80'], ['#3a4559', '#232b3a']];
  const BG = [['#3d3184', '#14102e'], ['#125a76', '#0a1c26'], ['#6a3d14', '#1d1209'], ['#1d6440', '#0b1e14'], ['#6a2353', '#1e0b18'], ['#40405a', '#14141b'], ['#7a5510', '#1d1608'], ['#203e86', '#0b1430']];
  const STYLES = ['short', 'side', 'long', 'bun', 'curly', 'bob', 'buzz', 'pony', 'wave', 'afro', 'quiff'];
  const CLOTHES = ['tee', 'collar', 'hoodie', 'blazer', 'sweater'];
  const MOUTHS = ['smile', 'grin', 'soft', 'smile'];

  function opOf(x) { return typeof x === 'string' ? C.op(x) : x; }
  function pick(r, a) { return a[Math.floor(r() * a.length)]; }
  const cache = {};

  /* ---------- Зачіски: back — за головою, front — поверх обличчя ---------- */
  const CAP = 'M30.5 43C29.5 27 39 18.5 50.5 18.5S70.5 27 69.5 43C67.5 36 63 31.5 57 30C52 33 43 34 36 33C33.5 35.5 31.5 39 30.5 43Z';
  function hair(style, col, hi) {
    const f = function (d, extra) { return '<path d="' + d + '" fill="' + col + '"' + (extra || '') + '/>'; };
    const shine = '<path d="M40 23C46 19.8 55 19.8 61 23.5" stroke="' + hi + '" stroke-width="2.2" fill="none" stroke-linecap="round" opacity=".6"/>';
    switch (style) {
      case 'short': return { back: '', front: f(CAP) + shine };
      case 'side': return { back: '', front: f('M30.5 44C29 27 39 18 51 18.5S71 27 69.5 43C67 34 61 29 53 28.5C47 31 40 33 35 31C33 35 31.5 39 30.5 44Z') + '<path d="M35 31C42 24 54 23 61 27C53 27 45 29 35 31Z" fill="' + hi + '" opacity=".55"/>' };
      case 'long': return {
        back: f('M28.5 44C27.5 24 38 16 50 16S72.5 24 71.5 44L73 80C66 76 59 74 50 74S34 76 27 80Z'),
        front: f(CAP) + f('M31 40C29.5 50 30 60 33 68L36.5 66C35 57 35 48 36 40Z') + f('M69 40C70.5 50 70 60 67 68L63.5 66C65 57 65 48 64 40Z') + shine,
      };
      case 'bun': return { back: '<circle cx="50" cy="14.5" r="8.5" fill="' + col + '"/><path d="M44 19.5C47 21 53 21 56 19.5" stroke="' + hi + '" stroke-width="1.6" fill="none" opacity=".7"/>', front: f(CAP) + shine };
      case 'curly': return {
        back: '',
        front: [[33, 38, 6], [36, 29, 7], [43, 23, 7.5], [51, 21, 8], [59, 23, 7.5], [65, 29, 7], [68, 37, 6], [31, 46, 4.5], [69, 46, 4.5]].map(function (c) { return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="' + col + '"/>'; }).join('') +
          [[41, 22], [52, 19], [61, 23], [36, 30]].map(function (c) { return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="1.6" fill="' + hi + '" opacity=".6"/>'; }).join(''),
      };
      case 'bob': return {
        back: f('M28.5 44C27.5 24 38 17 50 17S72.5 24 71.5 44L72 62C69 64 66 63 65 60L65 46H35L35 60C34 63 31 64 28 62Z'),
        front: f('M31.5 40C32 27 40 20.5 50 20.5S68 27 68.5 40C64 35 58 33 50 33S36 35 31.5 40Z') + shine,
      };
      case 'buzz': return { back: '', front: f('M31.5 40C32 27 40 21 50 21S68 27 68.5 40C64 32 57 29 50 29S36 32 31.5 40Z', ' opacity=".92"') };
      case 'pony': return { back: f('M66 30C77 33 79 48 73 62C72 52 69 45 63 41Z'), front: f(CAP) + shine };
      case 'wave': return {
        back: f('M28 46C26 25 38 16 50 16S74 25 72 46C75 54 71 60 74 68C66 70 64 62 64 54H36C36 62 34 70 26 68C29 60 25 54 28 46Z'),
        front: f('M30.5 44C29 27 39 18 51 18.5S71 27 69.5 43C67 34 61 29 53 28.5C47 31 40 33 35 31C33 35 31.5 39 30.5 44Z') + shine,
      };
      case 'afro': return {
        back: '<circle cx="50" cy="35" r="25" fill="' + col + '"/>' + [[30, 24], [38, 15], [50, 11], [62, 15], [70, 24], [74, 36], [26, 36]].map(function (c) { return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="7" fill="' + col + '"/>'; }).join(''),
        front: f('M32 40C34 31 41 27 50 27S66 31 68 40C64 35 57 33 50 33S36 35 32 40Z') + [[40, 16], [55, 13], [66, 22]].map(function (c) { return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="2" fill="' + hi + '" opacity=".45"/>'; }).join(''),
      };
      case 'quiff': return { back: '', front: f('M31 42C30.5 30 38 24 46 23C44 18 50 13 58 15C64 17 67 22 66 27C69 31 70 36 69 42C66 35 60 31 52 31C44 31 36 35 31 42Z') + '<path d="M48 21C51 16 57 15.5 61 18" stroke="' + hi + '" stroke-width="2" fill="none" stroke-linecap="round" opacity=".6"/>' };
      default: return { back: '', front: f(CAP) + shine };
    }
  }

  /* ---------- Одяг ---------- */
  function clothes(kind, c, skin, r) {
    const base = '<path d="M14 104C14 84 27 74 50 74S86 84 86 104Z" fill="' + c[0] + '"/>' +
      '<path d="M60 74.5C74 77 84 86 86 104H70C70 92 66 82 60 74.5Z" fill="' + c[1] + '" opacity=".55"/>';
    switch (kind) {
      case 'collar': return base +
        '<path d="M43 72L50 81 41 83 38.5 76Z" fill="#f4f4f7"/><path d="M57 72L50 81 59 83 61.5 76Z" fill="#e6e6ee"/>' +
        '<circle cx="50" cy="87" r="1" fill="' + c[1] + '"/><circle cx="50" cy="94" r="1" fill="' + c[1] + '"/>';
      case 'hoodie': return base +
        '<path d="M33 76C38 70 62 70 67 76C61 80.5 39 80.5 33 76Z" fill="' + c[1] + '"/>' +
        '<path d="M46 79L45 91M54 79L55 91" stroke="#f4f4f7" stroke-width="1.4" stroke-linecap="round"/>' +
        '<circle cx="45" cy="91.5" r="1.2" fill="#f4f4f7"/><circle cx="55" cy="91.5" r="1.2" fill="#f4f4f7"/>';
      case 'blazer': return base +
        '<path d="M43.5 73L50 93 56.5 73Z" fill="#f4f4f7"/>' +
        (r() < 0.5 ? '<path d="M50 77.5L47.8 80.5 50 91 52.2 80.5Z" fill="#ffb800"/>' : '') +
        '<path d="M43.5 73L38.5 80.5 46 86.5 50 93Z" fill="' + c[1] + '"/><path d="M56.5 73L61.5 80.5 54 86.5 50 93Z" fill="' + c[1] + '"/>';
      case 'sweater': return base +
        '<path d="M41 73.5C44 79 56 79 59 73.5" stroke="' + c[1] + '" stroke-width="3.4" fill="none" stroke-linecap="round"/>' +
        '<path d="M18 93C34 89 66 89 82 93" stroke="#fff" stroke-width="2.6" fill="none" opacity=".16"/>';
      default: return base +
        '<path d="M42 73.5C45 79 55 79 58 73.5C55 75 45 75 42 73.5Z" fill="' + skin + '"/>' +
        '<path d="M41.5 73.5C45 80 55 80 58.5 73.5" stroke="' + c[1] + '" stroke-width="2.2" fill="none" stroke-linecap="round"/>';
    }
  }

  /* ---------- Обличчя ---------- */
  function eye(cx, cy, iris, lashes, left) {
    const k = left ? -1 : 1;
    return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="4.2" ry="3.4" fill="#fff"/>' +
      '<circle cx="' + cx + '" cy="' + (cy + 0.2) + '" r="2.55" fill="' + iris + '"/>' +
      '<circle cx="' + cx + '" cy="' + (cy + 0.2) + '" r="1.25" fill="#111"/>' +
      '<circle cx="' + (cx + 0.9) + '" cy="' + (cy - 0.8) + '" r=".85" fill="#fff"/>' +
      '<path d="M' + (cx - 4.5) + ' ' + (cy - 0.4) + 'C' + (cx - 3) + ' ' + (cy - 3.3) + ' ' + (cx + 3) + ' ' + (cy - 3.3) + ' ' + (cx + 4.5) + ' ' + (cy - 0.4) + '" stroke="#2a1d18" stroke-width="1.35" fill="none" stroke-linecap="round"/>' +
      (lashes ? '<path d="M' + (cx + 4.4 * k) + ' ' + (cy - 0.8) + 'l' + (1.5 * k) + ' -1.1" stroke="#2a1d18" stroke-width="1.1" stroke-linecap="round"/>' : '');
  }
  function mouth(kind) {
    if (kind === 'grin') return '<path d="M44.3 56.6C47 62.5 53 62.5 55.7 56.6Z" fill="#6f2a22"/><path d="M45.3 57C48 58.4 52 58.4 54.7 57L54.4 58.1C51.5 59.1 48.5 59.1 45.6 58.1Z" fill="#fff"/>';
    if (kind === 'soft') return '<path d="M46 57.8C48.5 59.5 51.5 59.5 54 57.8" stroke="#8a3b2e" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
    return '<path d="M44.5 57.2C47.5 60.8 52.5 60.8 55.5 57.2" stroke="#8a3b2e" stroke-width="1.9" fill="none" stroke-linecap="round"/>';
  }

  function headset() {
    const d = '#23232b';
    return '<path d="M30 46C29 21 71 21 70 46" stroke="' + d + '" stroke-width="3.2" fill="none"/>' +
      '<path d="M31.5 40C33 26 67 26 68.5 40" stroke="#454554" stroke-width=".9" fill="none" opacity=".8"/>' +
      '<rect x="26" y="40" width="8" height="13" rx="3.6" fill="' + d + '"/><rect x="66" y="40" width="8" height="13" rx="3.6" fill="' + d + '"/>' +
      '<rect x="27.4" y="42.2" width="2" height="8.6" rx="1" fill="#ffb800"/><rect x="70.6" y="42.2" width="2" height="8.6" rx="1" fill="#ffb800"/>' +
      '<path d="M30.5 51.5C31.5 58.5 37 61.5 44 61.2" stroke="' + d + '" stroke-width="2" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="45.3" cy="61.1" rx="2.5" ry="2" fill="' + d + '"/><circle cx="45.9" cy="60.7" r=".7" fill="#ffb800"/>';
  }

  // Аватар оператора: картинка з assets/avatars/ (якщо є) або SVG-портрет
  function avatar(x, size) {
    const op = opOf(x);
    if (!op) return '';
    const a = C.game ? C.game.avatarOf(op.id) : { seed: op.id };
    return byKey(a.img ? 'img:' + a.img : 'svg:' + (a.seed || op.id), size, true);
  }
  // key: 'svg:<seed>' — SVG-портрет; 'img:<slot або шлях>' — картинка
  function byKey(key, size, resolved) {
    const s = size || 48;
    if (key.indexOf('img:') === 0) {
      const src = resolved ? key.slice(4) : (C.game ? C.game.url(key.slice(4)) : '');
      if (src) return '<span class="k-av-img" style="width:' + s + 'px;height:' + s + 'px"><img src="' + V.esc(src) + '" alt="" decoding="async" draggable="false"></span>';
      key = 'svg:me';
    }
    return portrait(key.slice(4), s);
  }
  function portrait(seed, s) {
    const key = seed;
    if (!cache[key]) {
      const r = V.rng('ava-' + seed + '-v2');
      const sk = pick(r, SKIN), hc = pick(r, HAIR), cl = pick(r, CLOTH), bg = pick(r, BG);
      const style = pick(r, STYLES), kind = pick(r, CLOTHES), mouthKind = pick(r, MOUTHS);
      const iris = pick(r, EYES);
      const lashes = r() < 0.45;
      const glasses = r() < 0.2 ? (r() < 0.5 ? 'round' : 'rect') : '';
      const earrings = r() < 0.25;
      const freckles = r() < 0.15;
      const beard = ['short', 'side', 'buzz', 'quiff', 'curly'].indexOf(style) >= 0 && r() < 0.3 ? (r() < 0.5 ? 'full' : 'stubble') : '';
      const hasHeadset = r() < 0.35 && style !== 'afro';
      const brow = hc[0] === '#e5c07a' || hc[0] === '#cfcfd8' ? '#8a6a4a' : hc[0];
      const h = hair(style, hc[0], hc[1]);
      const id = 'av' + seed.replace(/[^a-z0-9]/gi, '_');
      cache[key] =
        '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
          '<defs>' +
            '<radialGradient id="' + id + 'b" cx="50%" cy="28%" r="85%"><stop offset="0" stop-color="' + bg[0] + '"/><stop offset="1" stop-color="' + bg[1] + '"/></radialGradient>' +
            '<radialGradient id="' + id + 's" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
            '<linearGradient id="' + id + 'v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>' +
            '<clipPath id="' + id + 'c"><circle cx="50" cy="50" r="50"/></clipPath>' +
          '</defs>' +
          '<g clip-path="url(#' + id + 'c)">' +
            '<rect width="100" height="100" fill="url(#' + id + 'b)"/>' +
            '<circle cx="50" cy="44" r="36" fill="url(#' + id + 's)"/>' +
            '<circle cx="17" cy="22" r="1.3" fill="#fff" opacity=".4"/><circle cx="84" cy="30" r="1" fill="#fff" opacity=".35"/><circle cx="78" cy="13" r="1.2" fill="#fff" opacity=".3"/>' +
            '<g transform="translate(50 55) scale(1.09) translate(-50 -50)">' +
              h.back +
              clothes(kind, cl, sk[0], r) +
              '<path d="M43.5 58V72C46 75 54 75 56.5 72V58Z" fill="' + sk[0] + '"/>' +
              '<path d="M43.5 62C47 66 53 66 56.5 62V66.5C53 69 47 69 43.5 66.5Z" fill="#000" opacity=".13"/>' +
              '<ellipse cx="31.6" cy="46" rx="3.6" ry="5.2" fill="' + sk[0] + '"/><ellipse cx="68.4" cy="46" rx="3.6" ry="5.2" fill="' + sk[0] + '"/>' +
              '<ellipse cx="31.9" cy="46.2" rx="1.6" ry="2.8" fill="' + sk[1] + '"/><ellipse cx="68.1" cy="46.2" rx="1.6" ry="2.8" fill="' + sk[1] + '"/>' +
              (earrings ? '<circle cx="31.8" cy="51.8" r="1.4" fill="#ffd24d"/><circle cx="68.2" cy="51.8" r="1.4" fill="#ffd24d"/>' : '') +
              '<path d="M31.5 42C31.5 28.5 39.5 21.5 50 21.5S68.5 28.5 68.5 42C68.5 54.5 61.5 64.5 50 66C38.5 64.5 31.5 54.5 31.5 42Z" fill="' + sk[0] + '"/>' +
              '<path d="M57 23.5C65 27 68.5 34 68.5 42C68.5 54 62 63.5 51 66C59 58 62.5 49 61.5 40C61 33 59.5 27.5 57 23.5Z" fill="' + sk[1] + '" opacity=".6"/>' +
              '<path d="M33 36C40 33 60 33 67 36V38.2C60 35.6 40 35.6 33 38.2Z" fill="#000" opacity=".07"/>' +
              (beard === 'full' ? '<path d="M33.5 50C34 60 41 66.5 50 66.8S66 60 66.5 50C64 56 60 59.5 56.5 59.5C54 62.8 46 62.8 43.5 59.5C40 59.5 36 56 33.5 50Z" fill="' + hc[0] + '"/><path d="M44 55.2C47 53.6 53 53.6 56 55.2C53 56.4 47 56.4 44 55.2Z" fill="' + hc[0] + '"/>' : '') +
              (beard === 'stubble' ? '<path d="M33.5 50C34 60 41 66.5 50 66.8S66 60 66.5 50C64 56 60 60 50 61S36 56 33.5 50Z" fill="' + hc[0] + '" opacity=".22"/>' : '') +
              eye(42.5, 46.5, iris, lashes, true) + eye(57.5, 46.5, iris, lashes, false) +
              '<path d="M37.5 40.6C40 38.6 44.5 38.4 47 39.7M53 39.7C55.5 38.4 60 38.6 62.5 40.6" stroke="' + brow + '" stroke-width="2.3" fill="none" stroke-linecap="round"/>' +
              '<path d="M50.6 47.2C49.6 51 48.7 53.2 50.7 54.2" stroke="' + sk[1] + '" stroke-width="1.5" fill="none" stroke-linecap="round"/>' +
              '<circle cx="38.6" cy="53.6" r="3.4" fill="#ff7f8f" opacity=".22"/><circle cx="61.4" cy="53.6" r="3.4" fill="#ff7f8f" opacity=".22"/>' +
              (freckles ? [[44, 51], [46.2, 52.3], [42.6, 52.7], [56, 51], [53.8, 52.3], [57.4, 52.7]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r=".55" fill="' + sk[1] + '"/>'; }).join('') : '') +
              mouth(beard === 'full' ? 'soft' : mouthKind) +
              h.front +
              (glasses === 'round' ? '<g fill="rgba(170,200,255,.14)" stroke="#1d1d24" stroke-width="1.6"><circle cx="42.5" cy="46.5" r="5.5"/><circle cx="57.5" cy="46.5" r="5.5"/></g><path d="M48 46.3C49.2 45.3 50.8 45.3 52 46.3M37 46L32.5 45M63 46L67.5 45" stroke="#1d1d24" stroke-width="1.5" fill="none"/>' : '') +
              (glasses === 'rect' ? '<g fill="rgba(170,200,255,.14)" stroke="#1d1d24" stroke-width="1.6"><rect x="36.8" y="42.3" width="11.4" height="8.6" rx="2.6"/><rect x="51.8" y="42.3" width="11.4" height="8.6" rx="2.6"/></g><path d="M48.2 46C49.3 45.2 50.7 45.2 51.8 46M36.8 45.5L32.5 44.8M63.2 45.5L67.5 44.8" stroke="#1d1d24" stroke-width="1.5" fill="none"/>' : '') +
              (hasHeadset ? headset() : '') +
            '</g>' +
            '<rect y="70" width="100" height="30" fill="url(#' + id + 'v)"/>' +
          '</g>' +
        '</svg>';
    }
    return '<span class="k-av-img" style="width:' + s + 'px;height:' + s + 'px">' + cache[key] + '</span>';
  }

  function tier(x) {
    const op = opOf(x);
    if (!op) return 'steel';
    let lvl = 1;
    try { lvl = C.level(op.id).level; } catch (e) { lvl = 1; }
    return lvl >= 10 ? 'gold' : lvl >= 7 ? 'violet' : lvl >= 4 ? 'emerald' : 'steel';
  }

  // Аватар у рамці. size — загальний розмір із рамкою.
  function framed(x, size, opts) {
    const op = opOf(x);
    if (!op) return '';
    const o = opts || {};
    const s = size || 48;
    const G = C.game;
    const t = o.frame || o.tier || (G ? G.frameOf(op.id) : tier(op));
    const fimg = G && G.has('frames/frame-' + t);
    const inner = Math.round(s * (fimg ? 0.8 : 0.84));
    let lvl = '';
    if (o.lvl) { try { lvl = '<b class="k-av-lvl">LVL ' + C.level(op.id).level + '</b>'; } catch (e) { lvl = ''; } }
    const face = o.avatarKey ? byKey(o.avatarKey, inner) : avatar(op, inner);
    return '<span class="k-av k-av-' + t + (fimg ? ' has-frame-img' : '') + '" style="--s:' + s + 'px">' + face +
      (fimg ? '<span class="k-av-frameimg">' + G.img('frames/frame-' + t) + '</span>' :
        '<i class="k-av-gem k-av-gem-t"></i><i class="k-av-gem k-av-gem-r"></i><i class="k-av-gem k-av-gem-b"></i><i class="k-av-gem k-av-gem-l"></i>') + lvl + '</span>';
  }
  function clearCache() { Object.keys(cache).forEach(function (k) { delete cache[k]; }); }

  C.art = Object.assign(C.art || {}, { avatar: avatar, avatarByKey: byKey, framed: framed, tier: tier, clearCache: clearCache });
})();
