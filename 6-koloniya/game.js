/* ==========================================================
   VPDK BONUS 2.0 — ігровий шар (Colony.game). Підключається після art-prizes.js, до модулів.

   1. Картинки:  Colony.game.img(slot, fallbackHtml, cls?)  — <img> з assets/, якщо файл є, інакше запасна SVG.
                 Colony.game.has(slot) / url(slot). Слоти: 'avatars/av-01', 'frames/frame-gold', 'ranks/rank-gold',
                 'prizes/break10', 'planets/mars', 'tiles/city', 'ui/chest-closed'… (список і промти — assets/prompts.js)
                 Список наявних файлів — assets/manifest.json (serve.py створює його сам).
   2. Звуки:     Colony.game.sfx('tap'|'tab'|'coin'|'coins'|'reward'|'levelup'|'open'|'whoosh'|'bid'|'build'|'error'|'unlock')
                 Colony.game.sound() — увімкнено?  Colony.game.sound(false) — вимкнути.
   3. Ліги:      Colony.game.league(opId) -> { id, name, place, … };  Colony.game.emblem(leagueId|opId, size)
   4. Рідкість:  Colony.game.RARITY, rarityOfPrize(prizeId), rarityLabel(r, 'f'|'m'|'n')
   5. Колекція:  FRAMES, frameOf(opId), unlocked(), setFrame(id), avatarOf(opId), setAvatar(key), avatarChoices()
   6. Нагороди:  Colony.game.reveal({ eyebrow, title, sub, rarity, art, amount, button, chest, sound, confetti }) -> Promise
                 Colony.game.chestArt(open?) — SVG скрині;  Colony.game.checkProgress() — нові рамки / рівень / ліга
   7. Інше:      seasonLeft() -> { days, hours, text };  splash() — заставка під час запуску
   ========================================================== */
(function () {
  'use strict';
  const V = window.VPDK;
  const C = window.Colony;
  if (!V || !C) return;
  const esc = V.esc;
  function reduced() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }

  /* ==========================================================
     1. КАРТИНКИ (assets/)
     ========================================================== */
  const DIR = 'assets/';
  const RANK_EXT = { webp: 4, png: 3, jpg: 2, jpeg: 2, svg: 1 };
  let files = {};
  let manifestSig = '';
  function setFiles(list) {
    const next = {};
    (list || []).forEach(function (f) {
      const m = /^(.+)\.(webp|png|jpe?g|svg)$/i.exec(String(f).replace(/\\/g, '/'));
      if (!m) return;
      const slot = m[1].toLowerCase(), ext = m[2].toLowerCase();
      if (!next[slot] || RANK_EXT[ext] > RANK_EXT[next[slot].split('.').pop().toLowerCase()]) next[slot] = f;
    });
    files = next;
    paintCoin();
  }
  // Монетка Point: картинка icons/coin замінює намальовану «К» усюди (стилі — game.css)
  function paintCoin() {
    const root = document.documentElement, u = url('icons/coin');
    root.classList.toggle('has-coin-pic', !!u);
    if (u) root.style.setProperty('--coin-pic', 'url("' + new URL(u, document.baseURI).href + '")');
    else root.style.removeProperty('--coin-pic');
  }
  try { const cached = JSON.parse(lsGet('vpdk:assets') || 'null'); if (cached && cached.files) { setFiles(cached.files); manifestSig = cached.files.join('|'); } } catch (e) { /* ignore */ }
  function loadManifest() {
    if (!window.fetch) return;
    fetch(DIR + 'manifest.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        const list = j && Array.isArray(j.files) ? j.files : [];
        const sig = list.join('|');
        if (sig === manifestSig) return;
        manifestSig = sig;
        setFiles(list);
        lsSet('vpdk:assets', JSON.stringify({ files: list }));
        avatarPool = null;
        if (C.art && C.art.clearCache) C.art.clearCache();
        C.emit('assets', { files: list });
        C.emit('change');
      })
      .catch(function () { /* офлайн — лишаємо кеш */ });
  }
  function has(slot) { return !!files[String(slot).toLowerCase()]; }
  function url(slot) { const f = files[String(slot).toLowerCase()]; return f ? DIR + f : ''; }
  function img(slot, fallback, cls) {
    const u = url(slot);
    if (!u) return fallback || '';
    return '<img class="g-img' + (cls ? ' ' + cls : '') + '" src="' + esc(u) + '" alt="" draggable="false" decoding="async">';
  }
  function slots(prefix) { return Object.keys(files).filter(function (k) { return k.indexOf(prefix) === 0; }).sort(); }

  /* ==========================================================
     1б. СЕЗОННА ТЕМА. Основна тема задається в index.html: window.VPDK_DEFAULT_THEME
         ('newyear' — новорічна, 'classic' — звичайна). Там же клас html.theme-ny ставиться ще в <head>.
         Оператор може перемкнути тему в «Профіль → налаштування» (зберігається на пристрої;
         якщо обрано основну — запис прибирається, і після зміни основної теми пристрій піде за нею).
     ========================================================== */
  // Тему для всіх задає адмін (налаштування «Сезон → Тема для всіх»); на пристрої — копія в vpdk:theme-def,
  // щоб index.html поставив клас ще до завантаження скриптів.
  function defTheme() { const d = (C.state && C.cfg ? C.cfg('season.theme') : null) || lsGet('vpdk:theme-def') || window.VPDK_DEFAULT_THEME; return d === 'classic' ? 'classic' : 'newyear'; }
  function theme(v) {
    if (v === undefined) { const t = lsGet('vpdk:theme'); return t === 'classic' || t === 'newyear' ? t : defTheme(); }
    const next = v === 'classic' ? 'classic' : 'newyear';
    if (next === defTheme()) { try { localStorage.removeItem('vpdk:theme'); } catch (e) { /* ignore */ } } else lsSet('vpdk:theme', next);
    applyTheme();
    if (C.art && C.art.clearCache) C.art.clearCache();
    C.emit('theme', { theme: theme() });
    C.emit('change');
    return theme();
  }
  function isNY() { return theme() === 'newyear'; }
  C.on('config', function (e) {
    if (!e || !e.keys || e.keys.indexOf('season.theme') < 0) return;
    lsSet('vpdk:theme-def', defTheme());
    try { localStorage.removeItem('vpdk:theme'); } catch (x) { /* ignore */ }
    applyTheme();
    if (C.art && C.art.clearCache) C.art.clearCache();
    C.emit('theme', { theme: theme() });
  });
  function applyTheme() {
    const ny = isNY();
    document.documentElement.classList.toggle('theme-ny', ny);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', ny ? '#081028' : '#0b0b0d');
    let snow = document.querySelector('.ny-snow');
    if (ny && !snow && document.body) {
      snow = document.createElement('div');
      snow.className = 'ny-snow';
      snow.setAttribute('aria-hidden', 'true');
      snow.innerHTML = '<i></i><i></i><i></i>';
      document.body.appendChild(snow);
    }
    if (!ny && snow) snow.remove();
  }
  // Відлік до Нового року за датою гри (C.today(): 'YYYY-MM-DD')
  function nyCountdown() {
    const t = C.today();
    const y = +t.slice(0, 4), m = +t.slice(5, 7);
    if (m === 1) return { days: 0, text: 'З Новим роком!' };
    const days = Math.max(0, C.diffDays(t, (y + 1) + '-01-01'));
    const word = days % 10 === 1 && days % 100 !== 11 ? 'день' : (days % 10 >= 2 && days % 10 <= 4 && (days % 100 < 10 || days % 100 >= 20) ? 'дні' : 'днів');
    return { days: days, text: days <= 1 ? 'Новий рік уже завтра!' : 'до Нового року ' + days + ' ' + word };
  }

  /* ==========================================================
     2. ЗВУКИ — синтез Web Audio, без файлів
     ========================================================== */
  let soundOn = lsGet('vpdk:sound') !== '0';
  let actx = null, master = null, noiseBuf = null;
  function audio() {
    if (!soundOn) return null;
    if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return null; // браузер дозволяє звук лише після дотику
    if (!actx) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return null;
      try { actx = new A(); } catch (e) { return null; }
      master = actx.createGain();
      master.gain.value = 0.55;
      const comp = actx.createDynamicsCompressor();
      master.connect(comp); comp.connect(actx.destination);
    }
    if (actx.state === 'suspended') { try { actx.resume(); } catch (e) { /* ignore */ } }
    return actx;
  }
  function tone(a, f, t, dur, type, vol, f2) {
    const o = a.createOscillator(), g = a.createGain();
    const t0 = a.currentTime + t;
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.1, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.03);
  }
  function noise(a, t, dur, vol, from, to) {
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate * 0.6, a.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    const t0 = a.currentTime + t;
    s.buffer = noiseBuf;
    f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(from || 400, t0);
    f.frequency.exponentialRampToValueAtTime(to || 2400, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t0); s.stop(t0 + dur + 0.05);
  }
  const NOTES = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568, A6: 1760, C7: 2093 };
  const SFX = {
    tap: function (a) { tone(a, 1250, 0, 0.045, 'triangle', 0.05, 900); },
    tab: function (a) { tone(a, 660, 0, 0.07, 'sine', 0.07, 990); },
    coin: function (a) { tone(a, NOTES.E6, 0, 0.07, 'square', 0.035); tone(a, NOTES.A6, 0.06, 0.16, 'square', 0.035); },
    coins: function (a) { for (let i = 0; i < 7; i++) { const p = 1 + Math.random() * 0.25; tone(a, NOTES.E6 * p, i * 0.055, 0.06, 'square', 0.025); tone(a, NOTES.A6 * p, i * 0.055 + 0.035, 0.08, 'square', 0.022); } },
    reward: function (a) { ['C5', 'E5', 'G5', 'C6'].forEach(function (n, i) { tone(a, NOTES[n], i * 0.085, 0.22, 'triangle', 0.09); }); tone(a, NOTES.C7, 0.36, 0.5, 'sine', 0.04); noise(a, 0.3, 0.6, 0.03, 3000, 9000); },
    levelup: function (a) { ['C5', 'E5', 'G5', 'C6', 'E6'].forEach(function (n, i) { tone(a, NOTES[n], i * 0.07, 0.3, 'square', 0.04); }); ['C6', 'E6', 'G6'].forEach(function (n) { tone(a, NOTES[n], 0.4, 0.7, 'triangle', 0.06); }); noise(a, 0.38, 0.7, 0.035, 4000, 10000); },
    unlock: function (a) { tone(a, NOTES.G5, 0, 0.12, 'triangle', 0.08); tone(a, NOTES.C6, 0.1, 0.12, 'triangle', 0.08); tone(a, NOTES.G6, 0.2, 0.45, 'sine', 0.07); noise(a, 0.18, 0.5, 0.03, 5000, 11000); },
    open: function (a) { tone(a, 130, 0, 0.25, 'sine', 0.22, 60); noise(a, 0, 0.35, 0.09, 300, 3000); tone(a, NOTES.C6, 0.18, 0.4, 'triangle', 0.06); tone(a, NOTES.G6, 0.26, 0.5, 'sine', 0.05); },
    whoosh: function (a) { noise(a, 0, 0.32, 0.08, 300, 3500); },
    bid: function (a) { tone(a, 520, 0, 0.06, 'square', 0.05, 780); tone(a, 1040, 0.05, 0.09, 'triangle', 0.05); },
    build: function (a) { tone(a, 160, 0, 0.18, 'sine', 0.2, 80); noise(a, 0, 0.22, 0.07, 200, 900); tone(a, NOTES.E6, 0.12, 0.12, 'triangle', 0.05); },
    error: function (a) { tone(a, 240, 0, 0.12, 'square', 0.045, 180); tone(a, 180, 0.11, 0.16, 'square', 0.04, 140); },
  };
  // Новорічні дзвіночки поверх звуків нагород
  function bells(a, t) {
    [2637, 3136, 2637, 3520, 3136, 3951].forEach(function (f, i) {
      tone(a, f, t + i * 0.05, 0.2, 'triangle', 0.02);
      tone(a, f * 2.01, t + i * 0.05, 0.12, 'sine', 0.008);
    });
    noise(a, t, 0.4, 0.02, 6000, 12000);
  }
  const BELLS_AT = { reward: 0.32, levelup: 0.38, unlock: 0.16, open: 0.2 };
  function sfx(name) {
    const fn = SFX[name];
    if (!fn) return;
    const a = audio();
    if (!a) return;
    try { fn(a); if (BELLS_AT[name] !== undefined && isNY()) bells(a, BELLS_AT[name]); } catch (e) { /* ignore */ }
  }
  function sound(on) {
    if (on === undefined) return soundOn;
    soundOn = !!on;
    lsSet('vpdk:sound', soundOn ? '1' : '0');
    if (soundOn) sfx('tap');
    return soundOn;
  }
  // Тихий «клік» на кнопках по всьому застосунку
  let lastTap = 0;
  document.addEventListener('pointerdown', function (e) {
    if (!soundOn) return;
    const b = e.target.closest && e.target.closest('button, .k-tile, .k-filter, [role="button"], summary, a.k-link');
    if (!b || b.disabled || b.hasAttribute('data-nosfx')) return;
    const now = Date.now();
    if (now - lastTap < 60) return;
    lastTap = now;
    sfx(b.classList.contains('k-tab') ? 'tab' : 'tap');
  }, true);

  /* ==========================================================
     3. ЛІГИ — місце в сезоні → ліга
     ========================================================== */
  const LEAGUES = [
    { id: 'legend',   name: 'Легенда',  c1: '#ff3d9a', c2: '#ffe27a', c3: '#5c0f3f', sym: 'crown',   wings: true },
    { id: 'diamond',  name: 'Діамант',  c1: '#4d8dff', c2: '#dff1ff', c3: '#1b2f86', sym: 'gem',     wings: true },
    { id: 'platinum', name: 'Платина',  c1: '#1fc8b3', c2: '#c9fff6', c3: '#0b5a52', sym: 'star3' },
    { id: 'gold',     name: 'Золото',   c1: '#f0a800', c2: '#fff0a6', c3: '#7a4f00', sym: 'star' },
    { id: 'silver',   name: 'Срібло',   c1: '#98a5ba', c2: '#f4f7fc', c3: '#434c5c', sym: 'chev2' },
    { id: 'bronze',   name: 'Бронза',   c1: '#c47a3c', c2: '#ffcf9e', c3: '#5a3115', sym: 'chev1' },
  ];
  const LEAGUE_BY_ID = {};
  LEAGUES.forEach(function (l, i) { l.tier = LEAGUES.length - i; LEAGUE_BY_ID[l.id] = l; });
  function leagueForPlace(place) {
    const n = C.OPERATORS.length;
    const elite = (C.ECON && C.ECON.ELITE_TOP) || 10;
    if (place <= 3) return LEAGUE_BY_ID.legend;
    if (place <= elite) return LEAGUE_BY_ID.diamond;
    if (place <= Math.round(n * 0.37)) return LEAGUE_BY_ID.platinum;
    if (place <= Math.round(n * 0.6)) return LEAGUE_BY_ID.gold;
    if (place <= Math.round(n * 0.8)) return LEAGUE_BY_ID.silver;
    return LEAGUE_BY_ID.bronze;
  }
  function league(opId) {
    // Керівник / адмін у спільному відділі грає, але поза рейтингом
    if (C.isStaff && C.isStaff(opId || 'me')) return Object.assign({ place: 0, off: true }, LEAGUE_BY_ID.bronze);
    // Новий сезон: поки балів 0 — ще без місця (найнижча ліга), а не «#1» за алфавітом
    const st = C.opState(opId || 'me');
    const place = (st && st.pts > 0 && C.rankOf(opId || 'me')) || C.OPERATORS.length;
    return Object.assign({ place: place }, leagueForPlace(place));
  }
  // Наступна ліга і скільки місць до неї
  function nextLeague(opId) {
    const cur = league(opId);
    if (cur.off) return null;
    const idx = LEAGUES.findIndex(function (l) { return l.id === cur.id; });
    if (idx <= 0) return null;
    const target = LEAGUES[idx - 1];
    let need = 1;
    for (let p = cur.place - 1; p >= 1; p--) { if (leagueForPlace(p).id === target.id) { need = cur.place - p; break; } }
    return { league: target, places: need };
  }
  const SYM = {
    chev1: '<path d="M44 58L60 68L76 58V66L60 76L44 66Z" fill="#fff" opacity=".92"/>',
    chev2: '<path d="M44 50L60 60L76 50V58L60 68L44 58Z M44 64L60 74L76 64V72L60 82L44 72Z" fill="#fff" opacity=".92"/>',
    star: '<path d="M60 44L65.3 55.2L77.5 56.6L68.4 65L70.9 77.1L60 71L49.1 77.1L51.6 65L42.5 56.6L54.7 55.2Z" fill="#fff"/>',
    star3: '<path d="M60 46L64.6 55.7L75.2 56.9L67.3 64.1L69.5 74.6L60 69.3L50.5 74.6L52.7 64.1L44.8 56.9L55.4 55.7Z" fill="#fff"/><circle cx="43" cy="76" r="3.2" fill="#fff"/><circle cx="77" cy="76" r="3.2" fill="#fff"/>',
    gem: '<path d="M48 54H72L78 61L60 82L42 61Z" fill="#fff"/><path d="M48 54L54 61H66L72 54M42 61H78M54 61L60 82L66 61" stroke="#9cc8ff" stroke-width="1.4" fill="none"/>',
    crown: '<path d="M43 74L40 52L51 61L60 46L69 61L80 52L77 74Z" fill="#fff"/><rect x="43" y="76" width="34" height="5" rx="2" fill="#fff"/><circle cx="60" cy="64" r="3.4" fill="#ff3d9a"/>',
  };
  let emblemSeq = 0;
  function emblemSvg(l) {
    const id = 'ge' + (emblemSeq++);
    const wings = l.wings
      ? '<g fill="url(#' + id + 'a)" stroke="' + l.c3 + '" stroke-width="1.5" stroke-linejoin="round">' +
          '<path d="M28 34C14 30 6 20 6 10C16 18 24 20 32 22Z"/><path d="M27 48C12 47 3 39 1 29C12 36 21 37 30 37Z"/><path d="M29 62C15 64 5 58 2 49C13 54 22 54 31 52Z"/>' +
          '<path d="M92 34C106 30 114 20 114 10C104 18 96 20 88 22Z"/><path d="M93 48C108 47 117 39 119 29C108 36 99 37 90 37Z"/><path d="M91 62C105 64 115 58 118 49C107 54 98 54 89 52Z"/>' +
        '</g>'
      : '';
    return '<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs>' +
        '<linearGradient id="' + id + 'a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + l.c2 + '"/><stop offset=".5" stop-color="' + l.c1 + '"/><stop offset="1" stop-color="' + l.c3 + '"/></linearGradient>' +
        '<linearGradient id="' + id + 'b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + l.c1 + '"/><stop offset="1" stop-color="#0d0b18"/></linearGradient>' +
        '<radialGradient id="' + id + 'g" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="' + l.c1 + '" stop-opacity=".55"/><stop offset="1" stop-color="' + l.c1 + '" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      '<circle cx="60" cy="60" r="58" fill="url(#' + id + 'g)"/>' +
      wings +
      '<path d="M60 8L98 22V58C98 84 80 102 60 112C40 102 22 84 22 58V22Z" fill="url(#' + id + 'a)" stroke="' + l.c3 + '" stroke-width="2.5"/>' +
      '<path d="M60 17L89 28V58C89 79 75 93 60 101C45 93 31 79 31 58V28Z" fill="url(#' + id + 'b)" stroke="' + l.c2 + '" stroke-opacity=".55" stroke-width="1.5"/>' +
      '<path d="M60 17L89 28V44C78 38 42 38 31 44V28Z" fill="#fff" opacity=".14"/>' +
      SYM[l.sym] +
      '<path d="M60 2L66 9L60 16L54 9Z" fill="' + l.c2 + '" stroke="' + l.c3 + '" stroke-width="1.5"/>' +
    '</svg>';
  }
  // emblem('gold' | 'me' | op, size, { label: true })
  function emblem(x, size, opts) {
    const o = opts || {};
    let l = LEAGUE_BY_ID[x];
    if (!l) l = league(typeof x === 'object' ? x.id : x);
    const s = size || 40;
    return '<span class="g-emblem g-lg-' + l.id + '" style="--s:' + s + 'px" title="Ліга: ' + esc(l.name) + '">' +
      img('ranks/rank-' + l.id, emblemSvg(l)) +
      (o.label ? '<b class="g-emblem-lbl">' + esc(l.name) + '</b>' : '') +
    '</span>';
  }

  /* ==========================================================
     4. РІДКІСТЬ
     ========================================================== */
  const RARITY = {
    common:    { id: 'common',    c: '#a3adbf', c2: '#e8edf5', f: 'Звичайна',    m: 'Звичайний',    n: 'Звичайне' },
    rare:      { id: 'rare',      c: '#3d8bff', c2: '#a9d0ff', f: 'Рідкісна',    m: 'Рідкісний',    n: 'Рідкісне' },
    epic:      { id: 'epic',      c: '#a855f7', c2: '#e2c2ff', f: 'Епічна',      m: 'Епічний',      n: 'Епічне' },
    legendary: { id: 'legendary', c: '#ffb800', c2: '#fff0a6', f: 'Легендарна',  m: 'Легендарний',  n: 'Легендарне' },
    mythic:    { id: 'mythic',    c: '#ff3d81', c2: '#ffc2d8', f: 'Міфічна',     m: 'Міфічний',     n: 'Міфічне' },
  };
  const PRIZE_RARITY = { break10: 'common', break15: 'common', break20: 'rare', break30: 'rare', break45: 'epic', break60: 'legendary', exchange: 'epic', no_late: 'legendary', fixed_dayoff: 'legendary', title: 'mythic' };
  function rarityOfPrize(id) { return PRIZE_RARITY[id] || 'common'; }
  function rarityLabel(r, g) { const x = RARITY[r] || RARITY.common; return x[g || 'f']; }

  /* ==========================================================
     5. КОЛЕКЦІЯ: рамки й аватари
     ========================================================== */
  function gs() {
    const s = C.mod('game', function () { return { frame: 'auto', avatar: '', unlocked: {}, newFrames: [], lastLevel: 0, lastLeague: '', primed: false }; });
    if (!s.unlocked) s.unlocked = {};
    if (!s.newFrames) s.newFrames = [];
    return s;
  }
  function stats() {
    const st = C.opState('me');
    let saturn = false;
    try { saturn = C.passed(C.MY_TEAM).indexOf('saturn') >= 0 || C.state.seasons.some(function (s) { return s.teams.some(function (x) { return x.id === C.MY_TEAM && x.pct >= 100; }); }); } catch (e) { saturn = false; }
    return { level: C.level('me').level, streak: st.streak || 0, best: st.best || 0, elite: C.isElite('me'), place: C.rankOf('me'), saturn: saturn };
  }
  const FRAMES = [
    { id: 'steel',    name: 'Сталева',     rarity: 'common',    need: 'Є в усіх',                       test: function () { return true; } },
    { id: 'emerald',  name: 'Смарагдова',  rarity: 'rare',      need: 'Рівень 4',                       test: function (s) { return s.level >= 4; } },
    { id: 'violet',   name: 'Аметистова',  rarity: 'epic',      need: 'Рівень 7',                       test: function (s) { return s.level >= 7; } },
    { id: 'gold',     name: 'Золота',      rarity: 'epic',      need: 'Рівень 10',                      test: function (s) { return s.level >= 10; } },
    { id: 'fire',     name: 'Вогняна',     rarity: 'epic',      need: '200+ балів за одне нарахування', test: function (s) { return s.best >= 200; } },
    { id: 'diamond',  name: 'Діамантова',  rarity: 'legendary', need: 'Увійти в топ-10 сезону',         test: function (s) { return s.elite; } },
    { id: 'champion', name: 'Чемпіонська', rarity: 'legendary', need: 'Команда долетіла до Сатурна',    test: function (s) { return s.saturn; } },
    { id: 'legend',   name: 'Легендарна',  rarity: 'mythic',    need: 'Топ-3 сезону',                   test: function (s) { return s.place > 0 && s.place <= 3; } },
    // Сезонна: лише подарунком у новорічну тему (див. maybeGift)
    { id: 'winter',   name: 'Новорічна',   rarity: 'legendary', need: 'Новорічний подарунок',           test: function () { return false; }, seasonal: true },
  ];
  const FRAME_BY_ID = {};
  FRAMES.forEach(function (f) { FRAME_BY_ID[f.id] = f; });
  function levelFrame(lvl) { return lvl >= 10 ? 'gold' : lvl >= 7 ? 'violet' : lvl >= 4 ? 'emerald' : 'steel'; }
  // Рамка інших операторів (і «авто» для себе): топ-3 — легендарна, топ-10 — діамантова, далі — за рівнем
  function autoFrame(opId) {
    const place = C.rankOf(opId);
    if (place && place <= 3) return 'legend';
    if (C.isElite(opId)) return 'diamond';
    let lvl = 1;
    try { lvl = C.level(opId).level; } catch (e) { lvl = 1; }
    return levelFrame(lvl);
  }
  function frameOf(opId) {
    if (opId === 'me') {
      const s = gs();
      if (s.frame && s.frame !== 'auto' && s.unlocked[s.frame]) return s.frame;
    }
    return autoFrame(opId);
  }
  function unlocked() { const s = gs(); return FRAMES.filter(function (f) { return f.id === 'steel' || s.unlocked[f.id]; }).map(function (f) { return f.id; }); }
  function setFrame(id) { const s = gs(); s.frame = id; s.newFrames = s.newFrames.filter(function (x) { return x !== id; }); if (C.art && C.art.clearCache) C.art.clearCache(); C.save(); C.emit('change'); }
  // Аватар: { img: 'assets/…' } або { seed: '…' } для SVG-портрета
  let avatarPool = null;
  function pool() { if (!avatarPool) avatarPool = slots('avatars/'); return avatarPool; }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  // Стать — за імʼям: жіночі українські імена закінчуються на «а/я» (крім винятків нижче).
  // Аватарки в assets/prompts.js чергуються: непарні (av-01, av-03…) — жінки, парні — чоловіки.
  const MALE_ON_A = /^(микола|лука|ілля|микита|кузьма|сава|савва|хома|фома|данила|гаврила|яким[аи]?)$/i;
  const FEMALE_OTHER = /^(любов|нінель|ассоль|руф)$/i;
  function genderOf(opId) {
    let op = null;
    try { op = C.op(opId); } catch (e) { op = null; }
    const first = String(op && (op.first || op.name) || '').trim().split(/\s+/)[0].toLowerCase();
    if (!first) return '';
    if (FEMALE_OTHER.test(first)) return 'f';
    if (MALE_ON_A.test(first)) return 'm';
    return /[ая]$/.test(first) ? 'f' : 'm';
  }
  function slotGender(slot) { const m = /av-(\d+)$/.exec(slot); return m ? (parseInt(m[1], 10) % 2 ? 'f' : 'm') : ''; }
  function poolFor(g) {
    const p = pool();
    const mine = g ? p.filter(function (s) { const sg = slotGender(s); return !sg || sg === g; }) : p;
    return mine.length ? mine : p;
  }
  function avatarOf(opId) {
    if (opId === 'me') {
      const k = S0() ? gs().avatar : '';
      if (k && k.indexOf('img:') === 0 && has(k.slice(4))) return { img: url(k.slice(4)), key: k };
      if (k && k.indexOf('svg:') === 0) return { seed: k.slice(4), key: k };
    }
    const p = poolFor(genderOf(opId));
    if (p.length) { const slot = p[hash(opId) % p.length]; return { img: url(slot), key: 'img:' + slot }; }
    return { seed: opId, key: 'svg:' + opId };
  }
  function S0() { try { return !!C.state; } catch (e) { return false; } }
  function avatarChoices() {
    const p = pool();
    // Спершу аватарки своєї статі, далі решта
    const g = genderOf('me');
    if (p.length) return poolFor(g).concat(p.filter(function (s) { return poolFor(g).indexOf(s) < 0; })).map(function (slot) { return 'img:' + slot; });
    const list = ['svg:me'];
    for (let i = 1; i <= 11; i++) list.push('svg:me~' + i);
    return list;
  }
  function setAvatar(key) { gs().avatar = key; if (C.art && C.art.clearCache) C.art.clearCache(); C.save(); C.emit('change'); }

  /* ==========================================================
     6. ЕКРАН НАГОРОДИ (як у великих іграх: промені, рідкість, лічильник)
     ========================================================== */
  function chestArt(open) {
    const wood = '<linearGradient id="gcw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8662a"/><stop offset="1" stop-color="#6b3410"/></linearGradient>' +
      '<linearGradient id="gcl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d27a35"/><stop offset="1" stop-color="#8a4516"/></linearGradient>' +
      '<linearGradient id="gcg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#ffc21a"/><stop offset="1" stop-color="#a86a00"/></linearGradient>' +
      '<radialGradient id="gcj" cx="40%" cy="35%" r="65%"><stop offset="0" stop-color="#f4e8ff"/><stop offset=".4" stop-color="#b57bff"/><stop offset="1" stop-color="#4b1d9e"/></radialGradient>' +
      '<linearGradient id="gcb" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></linearGradient>';
    const body =
      '<ellipse cx="60" cy="104" rx="44" ry="6" fill="#000" opacity=".35"/>' +
      '<rect x="16" y="56" width="88" height="44" rx="7" fill="url(#gcw)" stroke="#3a1a06" stroke-width="2.5"/>' +
      '<path d="M18 70H102M18 84H102" stroke="#4a2208" stroke-width="1.5" opacity=".55"/>' +
      '<rect x="26" y="56" width="10" height="44" fill="url(#gcg)" stroke="#6b4300" stroke-width="1.2"/><rect x="84" y="56" width="10" height="44" fill="url(#gcg)" stroke="#6b4300" stroke-width="1.2"/>' +
      '<rect x="14" y="94" width="92" height="8" rx="3" fill="url(#gcg)" stroke="#6b4300" stroke-width="1.2"/>';
    if (!open) {
      return '<svg class="g-chest" viewBox="0 0 120 112" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' + wood + '</defs>' + body +
        '<path d="M16 58V42C16 24 36 14 60 14S104 24 104 42V58Z" fill="url(#gcl)" stroke="#3a1a06" stroke-width="2.5"/>' +
        '<path d="M26 58V36C30 24 36 19 36 19V58ZM84 58V19C84 19 90 24 94 36V58Z" fill="url(#gcg)" stroke="#6b4300" stroke-width="1.2"/>' +
        '<path d="M22 30C30 20 44 16 60 16" stroke="#fff" stroke-opacity=".35" stroke-width="3" fill="none" stroke-linecap="round"/>' +
        '<rect x="13" y="52" width="94" height="9" rx="3" fill="url(#gcg)" stroke="#6b4300" stroke-width="1.2"/>' +
        '<rect x="48" y="48" width="24" height="28" rx="5" fill="url(#gcg)" stroke="#6b4300" stroke-width="1.5"/>' +
        '<circle cx="60" cy="60" r="7.5" fill="url(#gcj)" stroke="#2b0f63" stroke-width="1.2"/><circle cx="57.5" cy="57.5" r="2" fill="#fff" opacity=".85"/>' +
        '<path d="M58 66H62L61 72H59Z" fill="#6b4300"/>' +
      '</svg>';
    }
    return '<svg class="g-chest is-open" viewBox="0 0 120 112" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' + wood + '</defs>' +
      '<path d="M30 58L6 -4H114L90 58Z" fill="url(#gcb)" opacity=".9"/>' +
      '<path d="M18 50L24 14C32 6 88 6 96 14L102 50Z" fill="#5a2a0b" stroke="#3a1a06" stroke-width="2.5"/>' +
      '<path d="M24 14C32 6 88 6 96 14L94 22C84 16 36 16 26 22Z" fill="url(#gcg)" stroke="#6b4300" stroke-width="1.2"/>' +
      '<ellipse cx="60" cy="58" rx="42" ry="9" fill="#2a1204"/>' +
      '<g stroke="#8a5a00" stroke-width="1">' +
        '<ellipse cx="44" cy="56" rx="9" ry="4" fill="url(#gcg)"/><ellipse cx="60" cy="53" rx="9" ry="4" fill="url(#gcg)"/><ellipse cx="76" cy="56" rx="9" ry="4" fill="url(#gcg)"/>' +
        '<ellipse cx="52" cy="50" rx="9" ry="4" fill="url(#gcg)"/><ellipse cx="68" cy="49" rx="9" ry="4" fill="url(#gcg)"/><ellipse cx="60" cy="45" rx="9" ry="4" fill="url(#gcg)"/>' +
      '</g>' +
      '<path d="M40 40L42 34L44 40L50 42L44 44L42 50L40 44L34 42Z M78 34L79.5 30L81 34L85 35.5L81 37L79.5 41L78 37L74 35.5Z" fill="#fff"/>' +
      body +
      '<rect x="13" y="54" width="94" height="7" rx="3" fill="url(#gcg)" stroke="#6b4300" stroke-width="1.2"/>' +
      '<rect x="49" y="60" width="22" height="18" rx="4" fill="url(#gcg)" stroke="#6b4300" stroke-width="1.5"/>' +
      '<circle cx="60" cy="69" r="5.5" fill="url(#gcj)" stroke="#2b0f63" stroke-width="1"/>' +
    '</svg>';
  }
  // Новорічна тема: замість скрині — подарунок (картинки ui/gift-closed, ui/gift-open або SVG)
  function chestImg(open) {
    if (isNY()) return img(open ? 'ui/gift-open' : 'ui/gift-closed', giftArt(open), 'g-chest-img');
    return img(open ? 'ui/chest-open' : 'ui/chest-closed', chestArt(open), 'g-chest-img');
  }
  function giftArt(open) {
    const defs = '<defs>' +
      '<linearGradient id="ngr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff5468"/><stop offset="1" stop-color="#a50f26"/></linearGradient>' +
      '<linearGradient id="ngl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7d8c"/><stop offset="1" stop-color="#c8162f"/></linearGradient>' +
      '<linearGradient id="ngg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff3b0"/><stop offset=".45" stop-color="#ffc21a"/><stop offset="1" stop-color="#a86a00"/></linearGradient>' +
      '<linearGradient id="ngb" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff6c8" stop-opacity=".95"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></linearGradient>' +
      '</defs>';
    const box =
      '<ellipse cx="60" cy="104" rx="42" ry="6" fill="#000" opacity=".35"/>' +
      '<rect x="22" y="54" width="76" height="47" rx="6" fill="url(#ngr)" stroke="#5c0716" stroke-width="2.5"/>' +
      '<g fill="#fff" opacity=".55"><circle cx="32" cy="66" r="1.7"/><circle cx="43" cy="90" r="1.7"/><circle cx="81" cy="70" r="1.7"/><circle cx="88" cy="92" r="1.7"/><circle cx="33" cy="94" r="1.2"/><circle cx="87" cy="59" r="1.2"/><circle cx="75" cy="85" r="1.1"/></g>' +
      '<path d="M27 62V93" stroke="#fff" stroke-opacity=".25" stroke-width="3" stroke-linecap="round"/>' +
      '<rect x="53" y="54" width="14" height="47" fill="url(#ngg)" stroke="#6b4300" stroke-width="1.2"/>';
    const lid = function (x, y) {
      return '<rect x="' + x + '" y="' + y + '" width="88" height="17" rx="5" fill="url(#ngl)" stroke="#5c0716" stroke-width="2.5"/>' +
        '<path d="M' + (x + 2) + ' ' + (y + 3) + 'C' + (x + 2) + ' ' + (y - 2) + ' ' + (x + 6) + ' ' + (y - 3) + ' ' + (x + 14) + ' ' + (y - 3) + 'H' + (x + 74) + 'C' + (x + 82) + ' ' + (y - 3) + ' ' + (x + 86) + ' ' + (y - 2) + ' ' + (x + 86) + ' ' + (y + 3) +
          'C' + (x + 84) + ' ' + (y + 6) + ' ' + (x + 80) + ' ' + (y + 4) + ' ' + (x + 78) + ' ' + (y + 7) + 'C' + (x + 76) + ' ' + (y + 10) + ' ' + (x + 72) + ' ' + (y + 6) + ' ' + (x + 70) + ' ' + (y + 8) +
          'H' + (x + 20) + 'C' + (x + 16) + ' ' + (y + 10) + ' ' + (x + 13) + ' ' + (y + 5) + ' ' + (x + 10) + ' ' + (y + 7) + 'C' + (x + 7) + ' ' + (y + 9) + ' ' + (x + 4) + ' ' + (y + 6) + ' ' + (x + 2) + ' ' + (y + 3) + 'Z" fill="#f4f8ff" stroke="#b9cdea" stroke-width="1"/>' +
        '<rect x="' + (x + 36) + '" y="' + y + '" width="16" height="17" fill="url(#ngg)" stroke="#6b4300" stroke-width="1.2"/>';
    };
    const bow = function (cx, cy) {
      return '<path d="M' + cx + ' ' + cy + 'C' + (cx - 10) + ' ' + (cy - 16) + ' ' + (cx - 26) + ' ' + (cy - 18) + ' ' + (cx - 24) + ' ' + (cy - 6) + 'C' + (cx - 23) + ' ' + (cy + 1) + ' ' + (cx - 10) + ' ' + (cy + 2) + ' ' + cx + ' ' + cy + 'Z" fill="url(#ngg)" stroke="#6b4300" stroke-width="1.5"/>' +
        '<path d="M' + cx + ' ' + cy + 'C' + (cx + 10) + ' ' + (cy - 16) + ' ' + (cx + 26) + ' ' + (cy - 18) + ' ' + (cx + 24) + ' ' + (cy - 6) + 'C' + (cx + 23) + ' ' + (cy + 1) + ' ' + (cx + 10) + ' ' + (cy + 2) + ' ' + cx + ' ' + cy + 'Z" fill="url(#ngg)" stroke="#6b4300" stroke-width="1.5"/>' +
        '<path d="M' + (cx - 4) + ' ' + (cy + 2) + 'L' + (cx - 14) + ' ' + (cy + 14) + 'H' + (cx - 8) + 'L' + (cx - 2) + ' ' + (cy + 6) + 'Z M' + (cx + 4) + ' ' + (cy + 2) + 'L' + (cx + 14) + ' ' + (cy + 14) + 'H' + (cx + 8) + 'L' + (cx + 2) + ' ' + (cy + 6) + 'Z" fill="url(#ngg)" stroke="#6b4300" stroke-width="1"/>' +
        '<circle cx="' + cx + '" cy="' + (cy + 0.5) + '" r="5.5" fill="url(#ngg)" stroke="#6b4300" stroke-width="1.5"/>' +
        '<path d="M' + (cx - 20) + ' ' + (cy - 10) + 'C' + (cx - 16) + ' ' + (cy - 12) + ' ' + (cx - 10) + ' ' + (cy - 10) + ' ' + (cx - 6) + ' ' + (cy - 5) + '" stroke="#fff" stroke-opacity=".6" stroke-width="2" fill="none" stroke-linecap="round"/>';
    };
    if (!open) {
      return '<svg class="g-chest g-gift" viewBox="0 0 120 112" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + defs + box + lid(16, 40) + bow(60, 38) + '</svg>';
    }
    return '<svg class="g-chest g-gift is-open" viewBox="0 0 120 112" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + defs +
      '<path d="M30 58L6 -4H114L90 58Z" fill="url(#ngb)" opacity=".9"/>' +
      box +
      '<path d="M22 55H98V60H22Z" fill="#4a0512"/><ellipse cx="60" cy="56" rx="34" ry="4" fill="#ffe27a" opacity=".9"/>' +
      '<g transform="rotate(-18 34 26)">' + lid(4, 14) + bow(48, 12) + '</g>' +
      '<path d="M44 40L46 34L48 40L54 42L48 44L46 50L44 44L38 42Z M80 30L81.5 26L83 30L87 31.5L83 33L81.5 37L80 33L76 31.5Z M66 20L67 17L68 20L71 21L68 22L67 25L66 22L63 21Z" fill="#fff"/>' +
    '</svg>';
  }
  // Ялинка для сцени на Головній (картинка theme/ny-tree або SVG)
  function treeArt() {
    const balls = [[78, 196, '#ff4d5e'], [122, 204, '#ffd24d'], [100, 178, '#4fc3ff'], [56, 206, '#ffd24d'], [146, 196, '#ff4d5e'], [86, 144, '#ffd24d'],
      [118, 150, '#ff4d5e'], [100, 122, '#ff9ad2'], [70, 158, '#4fc3ff'], [132, 166, '#4fc3ff'], [92, 92, '#ff4d5e'], [110, 98, '#4fc3ff'], [100, 62, '#ffd24d']];
    let orn = '';
    balls.forEach(function (b, i) {
      orn += '<g class="ny-tw" style="animation-delay:-' + (i * 0.37).toFixed(2) + 's"><circle cx="' + b[0] + '" cy="' + b[1] + '" r="5.2" fill="' + b[2] + '" stroke="rgba(0,0,0,.35)" stroke-width="1"/>' +
        '<circle cx="' + (b[0] - 1.6) + '" cy="' + (b[1] - 1.8) + '" r="1.6" fill="#fff" opacity=".85"/></g>';
    });
    // гірлянда на ялинці — дуги з вогників
    let lights = '';
    [[40, 186, 160, 196, 18], [56, 140, 144, 150, 14], [70, 98, 130, 104, 10]].forEach(function (a, k) {
      for (let i = 0; i <= a[4]; i++) {
        const t = i / a[4];
        const x = a[0] + (a[2] - a[0]) * t, y = a[1] + (a[3] - a[1]) * t + Math.sin(t * Math.PI) * 10;
        lights += '<circle class="ny-bl" style="animation-delay:-' + ((i + k) * 0.23).toFixed(2) + 's" cx="' + x.toFixed(1) + '" cy="' + y.toFixed(1) + '" r="1.9" fill="#fff3b0"/>';
      }
    });
    const tier = function (d, rim) { return '<path d="' + d + '" fill="url(#nytg)" stroke="#06301b" stroke-width="2"/><path d="' + rim + '" stroke="#eaf3ff" stroke-width="4.5" fill="none" stroke-linecap="round" opacity=".92"/>'; };
    return '<svg class="ny-tree-svg" viewBox="0 0 200 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' +
        '<linearGradient id="nytg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#36b86c"/><stop offset=".55" stop-color="#17703f"/><stop offset="1" stop-color="#0b3f24"/></linearGradient>' +
        '<radialGradient id="nyst" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#fffbe0"/><stop offset=".5" stop-color="#ffd24d"/><stop offset="1" stop-color="#e08a00"/></radialGradient>' +
        '<radialGradient id="nyglow" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#ffe9a0" stop-opacity=".9"/><stop offset="1" stop-color="#ffe9a0" stop-opacity="0"/></radialGradient>' +
      '</defs>' +
      '<rect x="90" y="214" width="20" height="26" rx="3" fill="#6b3f1f" stroke="#3a1f0c" stroke-width="2"/>' +
      tier('M100 112L190 214Q175 224 160 216Q145 226 130 218Q115 228 100 219Q85 228 70 218Q55 226 40 216Q25 224 10 214Z', 'M12 214Q25 224 40 216Q55 226 70 218Q85 228 100 219Q115 228 130 218Q145 226 160 216Q175 224 188 214') +
      tier('M100 72L170 160Q157 169 144 162Q130 171 116 164Q100 172 84 164Q70 171 56 162Q43 169 30 160Z', 'M32 160Q43 169 56 162Q70 171 84 164Q100 172 116 164Q130 171 144 162Q157 169 168 160') +
      tier('M100 34L148 106Q137 114 126 108Q113 116 100 109Q87 116 74 108Q63 114 52 106Z', 'M54 106Q63 114 74 108Q87 116 100 109Q113 116 126 108Q137 114 146 106') +
      tier('M100 10L126 56Q113 63 100 58Q87 63 74 56Z', 'M76 56Q87 63 100 58Q113 63 124 56') +
      lights + orn +
      '<circle class="ny-star-glow" cx="100" cy="12" r="22" fill="url(#nyglow)"/>' +
      '<path class="ny-star" d="M100 -2L104.4 7.6L114.8 8.6L107 15.6L109.2 25.8L100 20.6L90.8 25.8L93 15.6L85.2 8.6L95.6 7.6Z" fill="url(#nyst)" stroke="#a86a00" stroke-width="1.5"/>' +
    '</svg>';
  }
  // Декор сцени героя: ялинка, сніговий пагорб, гірлянда
  function nyStage() {
    if (!isNY()) return '';
    const cols = ['#ff4d5e', '#ffd24d', '#3cff8a', '#4fc3ff', '#ff9ad2'];
    const N = 17;
    let pts = '', bulbs = '';
    const y = function (x) { return 3 + 11 * Math.sin(Math.PI * ((x % 50) / 50)); };
    for (let x = 0; x <= 100; x += 2) pts += (x ? ' L' : 'M') + x + ' ' + y(x).toFixed(1);
    for (let i = 0; i < N; i++) {
      const x = (i + 0.5) / N * 100;
      bulbs += '<i style="left:' + x.toFixed(2) + '%;top:' + (y(x) + 1).toFixed(1) + 'px;--c:' + cols[i % cols.length] + ';animation-delay:-' + (i * 0.29).toFixed(2) + 's"></i>';
    }
    return '<div class="ny-stage" aria-hidden="true">' +
      '<div class="ny-tree">' + img('theme/ny-tree', treeArt(), 'ny-tree-img') + '</div>' +
      '<svg class="ny-ground" viewBox="0 0 340 60" preserveAspectRatio="none"><path d="M0 26Q60 8 120 20T240 16T340 22V60H0Z" fill="#203159"/>' +
        '<path d="M0 38Q80 22 170 33T340 31V60H0Z" fill="#2b4275"/><path d="M0 38Q80 22 170 33T340 31" stroke="#a9c4ee" stroke-opacity=".55" stroke-width="2" fill="none"/></svg>' +
      '<div class="ny-lights"><svg viewBox="0 0 100 24" preserveAspectRatio="none"><path d="' + pts + '" stroke="#1d2a22" stroke-width="1.4" fill="none" vector-effect="non-scaling-stroke"/></svg>' + bulbs + '</div>' +
    '</div>';
  }

  const queue = [];
  let revealing = false;
  function reveal(opts) {
    return new Promise(function (resolve) { queue.push({ o: opts || {}, done: resolve }); pump(); });
  }
  function pump() {
    if (revealing || !queue.length) return;
    revealing = true;
    const job = queue.shift();
    showReveal(job.o, function (v) { revealing = false; job.done(v); setTimeout(pump, 160); });
  }
  function showReveal(o, done) {
    const r = RARITY[o.rarity] || RARITY.legendary;
    const el = document.createElement('div');
    el.className = 'g-rv g-r-' + r.id + (o.chest ? ' is-chest' : '');
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', o.title || 'Нагорода');
    el.style.setProperty('--rc', r.c);
    el.style.setProperty('--rc2', r.c2);
    const amount = o.amount ? '<div class="g-rv-amount"><span class="k-coin" aria-hidden="true">К</span>+<span data-n>0</span><small> Point</small></div>' : '';
    el.innerHTML =
      '<div class="g-rv-bg"></div><div class="g-rv-rays"></div><div class="g-rv-sparks">' + new Array(14).join('<i></i>') + '</div>' +
      '<div class="g-rv-body">' +
        (o.eyebrow ? '<div class="g-rv-eyebrow">' + esc(o.eyebrow) + '</div>' : '') +
        '<div class="g-rv-art">' + (o.chest ? chestImg(false) : (o.art || chestImg(true))) + '</div>' +
        '<div class="g-rv-info">' +
          (o.rarity ? '<div class="g-rv-rarity">' + esc(rarityLabel(r.id, o.gender || 'f')) + '</div>' : '') +
          (o.title ? '<div class="g-rv-title">' + esc(o.title) + '</div>' : '') +
          (o.sub ? '<div class="g-rv-sub">' + esc(o.sub) + '</div>' : '') +
          amount +
        '</div>' +
        '<div class="g-rv-tap">Торкніться, щоб відкрити</div>' +
        '<button class="k-btn k-btn-primary k-btn-lg g-rv-btn" type="button" data-nosfx>' + esc(o.button || 'Забрати') + '</button>' +
      '</div>';
    document.body.appendChild(el);
    void el.offsetWidth;
    el.classList.add('is-in');
    const btn = el.querySelector('.g-rv-btn');
    let opened = !o.chest;
    function burst() {
      el.classList.add('is-open');
      sfx(o.sound || (o.amount ? 'reward' : 'unlock'));
      if (C.ui && C.ui.haptic) C.ui.haptic([16, 40, 24]);
      const n = el.querySelector('[data-n]');
      if (n) {
        const to = Number(o.amount) || 0;
        if (reduced()) n.textContent = V.fmt(to);
        else {
          const t0 = performance.now(), dur = Math.min(1400, 500 + to * 4);
          let lastTick = 0;
          (function step(t) {
            const k = Math.min(1, (t - t0) / dur);
            const val = Math.round(to * (1 - Math.pow(1 - k, 3)));
            n.textContent = V.fmt(val);
            if (t - lastTick > 90 && k < 1) { lastTick = t; sfx('tap'); }
            if (k < 1) requestAnimationFrame(step);
          })(t0);
        }
      }
      if (o.confetti && !reduced() && V.confetti) setTimeout(function () { V.confetti(90); }, 250);
      setTimeout(function () { btn.focus({ preventScroll: true }); }, 400);
    }
    if (o.chest) {
      el.querySelector('.g-rv-art').addEventListener('click', openChest);
      el.addEventListener('keydown', function (e) { if (!opened && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openChest(); } });
      el.tabIndex = -1; el.focus({ preventScroll: true });
      sfx('whoosh');
    } else setTimeout(burst, 120);
    function openChest() {
      if (opened) return;
      opened = true;
      el.classList.add('is-flash');
      sfx('open');
      setTimeout(function () {
        el.querySelector('.g-rv-art').innerHTML = o.art || chestImg(true);
        burst();
      }, reduced() ? 0 : 260);
    }
    let closed = false;
    btn.onclick = function () {
      if (closed) return;
      if (!opened) { openChest(); return; }
      closed = true;
      if (o.amount) sfx('coins');
      el.classList.remove('is-in');
      el.classList.add('is-out');
      const from = btn.getBoundingClientRect();
      setTimeout(function () { el.remove(); done(true); }, reduced() ? 0 : 260);
      if (o.onClaim) { try { o.onClaim(from); } catch (e) { console.error(e); } }
    };
    el.addEventListener('keydown', function (e) { if (e.key === 'Escape' && opened) btn.click(); });
  }

  // Нові рамки, рівень, ліга → черга екранів нагороди. silent — лише запамʼятати без показу.
  function checkProgress(opts) {
    if (!S0()) return [];
    const silent = opts && opts.silent;
    const s = gs();
    const st = stats();
    const out = [];
    FRAMES.forEach(function (f) {
      if (f.id === 'steel' || s.unlocked[f.id] || !f.test(st)) return;
      s.unlocked[f.id] = C.today();
      if (!silent && s.primed) { s.newFrames.push(f.id); out.push({ type: 'frame', frame: f }); }
    });
    const lvl = st.level;
    if (s.primed && !silent && s.lastLevel && lvl > s.lastLevel) out.unshift({ type: 'level', level: lvl });
    // Ліга: святкуємо лише новий найкращий результат у цьому сезоні (без повторів після падіння)
    const lg = league('me');
    const season = C.state.season;
    if (s.bestSeason !== season) { s.bestSeason = season; s.bestTier = (LEAGUE_BY_ID[s.lastLeague] && s.lastLeague && s.primed) ? 0 : lg.tier; }
    if (s.primed && !silent && s.bestTier && lg.tier > s.bestTier) out.unshift({ type: 'league', league: lg });
    s.bestTier = Math.max(s.bestTier || 0, lg.tier);
    s.lastLevel = lvl;
    s.lastLeague = lg.id;
    s.primed = true;
    C.save();
    out.forEach(function (x) {
      if (x.type === 'level') reveal({ eyebrow: 'Новий рівень', art: '<div class="g-lvl-badge"><small>LVL</small>' + x.level + '</div>', title: 'Рівень ' + x.level, sub: 'Продовжуйте — нові рамки вже близько', rarity: 'epic', sound: 'levelup', button: 'Чудово' });
      if (x.type === 'league') reveal({ eyebrow: 'Нова ліга', art: emblem(x.league.id, 150), title: x.league.name, sub: '#' + x.league.place + ' у сезоні', rarity: x.league.tier >= 5 ? 'legendary' : 'epic', sound: 'levelup', confetti: x.league.tier >= 5, button: 'Ура!' });
      if (x.type === 'frame') reveal({ eyebrow: 'Нова рамка', art: framePreview(x.frame.id, 150), title: x.frame.name, sub: x.frame.need, rarity: x.frame.rarity, button: 'Одягнути', onClaim: function () { setFrame(x.frame.id); } });
    });
    return out;
  }
  function framePreview(frameId, size) {
    return C.art && C.art.framed ? C.art.framed('me', size || 120, { frame: frameId }) : '';
  }
  // Новорічний подарунок: один раз — коробка → рамка «Новорічна»
  function maybeGift() {
    if (!isNY() || !S0() || C.role() !== 'operator') return;
    const s = gs();
    if (s.nyGift) return;
    if (document.querySelector('[aria-modal="true"]')) return;   // спершу закриється інше вікно (summary:closed)
    s.nyGift = C.today();
    s.unlocked.winter = C.today();
    C.save();
    reveal({
      chest: true, eyebrow: 'Новорічний подарунок', art: framePreview('winter', 150),
      title: 'Рамка «Новорічна»', sub: 'Лімітована: є лише в новорічний сезон', rarity: 'legendary', gender: 'f',
      button: 'Одягнути', confetti: true, onClaim: function () { setFrame('winter'); },
    });
  }

  /* ==========================================================
     7. СЕЗОН, ЗАСТАВКА
     ========================================================== */
  // До скидання сезону: 1-го числа о 18:30 (Colony.seasonReset)
  function seasonLeft() {
    const r = C.seasonReset();
    const now = new Date();
    const t = r.time.split(':');
    const days = r.days;
    if (days > 0) { const hours = Math.max(0, 23 - now.getHours()); return { days: days, hours: hours, text: days + 'д ' + hours + 'г' }; }
    const left = Math.max(0, (Number(t[0]) * 60 + Number(t[1])) - (now.getHours() * 60 + now.getMinutes()));
    return { days: 0, hours: Math.floor(left / 60), text: Math.floor(left / 60) + 'г ' + (left % 60) + 'хв' };
  }
  const TIPS = [
    'Серія з 5 змін ≥ 100% множить Point на 1,2',
    'Норма дня — середнє всіх операторів. Цілься в 100%',
    'Топ-10 сезону відкриває всі лоти аукціону',
    'Кожен ваш Point рухає корабель команди',
    'Місто платить щодня, коли ваш результат ≥ 100%',
  ];
  const TIPS_NY = [
    'З наступаючим! У вашій колекції — новорічна рамка',
    'Святкова серія: 5 змін ≥ 100% — ×1,2 до Point',
    'Новорічна ялинка вже продається в Місті',
    'Зустріньте Новий рік у топ-10 — відкриються всі лоти',
  ];
  function splash() {
    let shown = false;
    try { shown = sessionStorage.getItem('vpdk:splash') === '1'; sessionStorage.setItem('vpdk:splash', '1'); } catch (e) { shown = false; }
    if (shown || /[?&]nosplash/.test(location.search)) return;
    const el = document.createElement('div');
    el.className = 'g-splash';
    el.setAttribute('aria-hidden', 'true');
    const tips = isNY() ? TIPS_NY : TIPS;
    el.innerHTML =
      '<div class="g-splash-rays"></div>' +
      (isNY() ? '<div class="g-splash-ny">❄ Новорічний сезон ❄</div>' : '') +
      '<div class="g-splash-logo">' + img('ui/logo', '<span>VPDK</span> <b>BONUS</b><small>2.0</small>', 'g-splash-logoimg') + '</div>' +
      '<div class="g-splash-bar"><i></i></div>' +
      '<div class="g-splash-tip">' + esc(tips[Math.floor(Math.random() * tips.length)]) + '</div>';
    document.body.appendChild(el);
    void el.offsetWidth;
    el.classList.add('is-run');
    setTimeout(function () { el.classList.add('is-out'); }, reduced() ? 300 : 1100);
    setTimeout(function () { el.remove(); }, reduced() ? 500 : 1500);
  }

  /* ---------- Події ---------- */
  // Поки відкритий «Результат зміни» або підсумок ще не переглянуто — нагороди чекають
  let progTimer = 0, held = false;
  function hold(v) { held = !!v; }
  C.on('summary:closed', function () { held = false; clearTimeout(progTimer); progTimer = setTimeout(function () { checkProgress(); maybeGift(); }, 450); });
  C.on('role', function () { setTimeout(maybeGift, 700); });
  C.on('theme', function () { setTimeout(maybeGift, 300); });
  C.ready(function () { setTimeout(maybeGift, 1800); });   // після заставки (в онлайн-режимі — після входу)
  C.on('change', function () {
    if (!S0() || held) return;
    const ps = C.state.pendingSummary;
    if (C.role() === 'operator' && !(ps && !ps.seen)) { clearTimeout(progTimer); progTimer = setTimeout(function () { if (!held) checkProgress(); }, 600); }
  });

  C.game = {
    has: has, url: url, img: img, slots: slots, loadManifest: loadManifest,
    sfx: sfx, sound: sound,
    LEAGUES: LEAGUES, league: league, nextLeague: nextLeague, leagueForPlace: leagueForPlace, emblem: emblem,
    RARITY: RARITY, rarityOfPrize: rarityOfPrize, rarityLabel: rarityLabel,
    FRAMES: FRAMES, frameOf: frameOf, autoFrame: autoFrame, unlocked: unlocked, setFrame: setFrame, newFrames: function () { return gs().newFrames.slice(); },
    currentFrameSetting: function () { return gs().frame || 'auto'; },
    avatarOf: avatarOf, setAvatar: setAvatar, avatarChoices: avatarChoices, currentAvatar: function () { return gs().avatar || ''; },
    reveal: reveal, chestArt: chestArt, chestImg: chestImg, checkProgress: checkProgress, hold: hold,
    seasonLeft: seasonLeft, splash: splash,
    theme: theme, isNY: isNY, nyCountdown: nyCountdown, nyStage: nyStage, giftArt: giftArt, maybeGift: maybeGift,
  };
  applyTheme();
  loadManifest();
})();
