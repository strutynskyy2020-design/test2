/* ==========================================================
   VPDK BONUS 2.0 («Колонія») — мобільна оболонка в ігровому стилі:
   HUD-шапка (аватар + рівень + Point), лобі з героєм і режимами, екран «Результат зміни»,
   рейтинг із подіумом і лігами, профіль гравця з колекцією рамок і аватарів.
   Ігровий шар (ліги, рамки, звуки, екран нагороди, картинки) — game.js (Colony.game).
   Стартує через Colony.ready(...): одразу в демо, після входу — в онлайн-режимі (cloud.js).
   ========================================================== */
window.Colony.ready(function () {
  'use strict';
  const V = window.VPDK;
  const C = window.Colony;
  const U = C.ui;
  const G = C.game;
  const esc = V.esc;
  const I = U.icon;
  // Іконка-картинка з assets/icons/ (промти — assets/prompts.js); поки файлу немає — запасний значок
  function pic(name, fallback, cls) { return G.img('icons/' + name, fallback, cls); }
  const params = new URLSearchParams(location.search);
  function shortDate(d) { return d.slice(8) + '.' + d.slice(5, 7); }
  function firstName(n) { return String(n || '').split(' ')[0]; }
  // «Усі прототипи» — лише коли гра відкрита з папки прототипів (на Netlify її немає)
  function protoLink() { return /\/6-koloniya\//.test(location.pathname) ? '<a class="k-link k-link-muted" href="../index.html">' + I('grid', 16) + ' Усі прототипи</a>' : ''; }

  /* ---------- Розділи оболонки ---------- */
  C.registerView({
    id: 'home', title: 'Головна', tab: 'Головна', svg: 'home', icon: '🏠', order: 10, roles: ['operator'],
    mount: function (el) { this.el = el; renderHome(); },
    show: function () { renderHome(); },
    badge: function () { return C.state.pendingSummary && !C.state.pendingSummary.seen ? '!' : null; },
  });
  C.registerView({
    id: 'rating', title: 'Рейтинг', tab: 'Рейтинг', svg: 'trophy', icon: '🏆', order: 50, roles: ['operator', 'manager'], tabRoles: ['operator'],
    mount: function (el) { this.el = el; renderRating(); },
    show: function () { renderRating(); },
  });
  C.registerView({
    id: 'activity', title: 'Активність', tab: 'Активність', svg: 'flame', icon: '🔥', order: 60, roles: ['operator', 'manager'], tabRoles: [],
    mount: function (el) { this.el = el; el.addEventListener('click', onActivityClick); renderActivity(); },
    show: function () { renderActivity(); },
  });
  C.registerView({
    id: 'profile', title: 'Профіль гравця', tab: 'Профіль', svg: 'user', icon: '👤', order: 90, roles: ['operator'], tabRoles: [],
    mount: function (el) { this.el = el; renderProfile(); },
    show: function () { renderProfile(); },
  });

  const boot = C.boot();
  if (params.get('role') === 'manager' && C.role() !== 'manager') { C.state.role = 'manager'; C.save(); }
  const shell = C.mod('shell', function () { return { seenFeed: null, wallet: [], scroll: {}, lb: { period: 'week', team: '' }, ptab: 'collection' }; });
  if (!shell.lb) shell.lb = { period: 'week', team: '' };
  if (!shell.ptab) shell.ptab = 'collection';
  G.checkProgress({ silent: true });

  /* ---------- Історія Point (гаманець) ---------- */
  C.on('coins', function (e) {
    if (e.opId !== 'me' || !e.delta) return;
    shell.wallet.unshift({ d: C.today(), delta: e.delta, reason: e.reason || '' });
    if (shell.wallet.length > 40) shell.wallet.length = 40;
  });
  C.on('day:entered', function (e) {
    if (e.mine) shell.wallet.unshift({ d: C.today(), delta: e.mine.coins, reason: 'Видачі за ' + C.fmtDate(e.date) });
    if (shell.wallet.length > 40) shell.wallet.length = 40;
  });

  /* ---------- Шапка: HUD гравця (оператор) або логотип (керівник) ---------- */
  const header = V.$('#k-header');
  function unreadCount() { return C.inboxUnread(); }
  let headerSig = '';
  function renderHeader(force) {
    const isMgr = C.role() === 'manager';
    const n = unreadCount();
    const lv = C.level('me');
    const bal = C.available('me');
    const myRole = C.roleOf('me');
    const sig = [isMgr, n, lv.level, Math.round(lv.pct), bal, G.frameOf('me'), G.currentAvatar(), G.newFrames().length, myRole, C.rights()].join('|');
    if (!force && sig === headerSig) return;
    headerSig = sig;
    // Оператор: дзвіночок — лише особисті сповіщення. Керівник: кнопка «Активність відділу».
    const bell = isMgr
      ? '<button class="k-icon-btn" type="button" data-act="activity" aria-label="Активність відділу">' + pic('fire', I('flame')) + '</button>'
      : '<button class="k-icon-btn" type="button" data-act="feed" aria-label="Мої сповіщення' + (n ? ': ' + n + ' нових' : '') + '">' + pic('bell', I('bell')) + (n ? '<span class="k-badge-n">' + (n > 9 ? '9+' : n) + '</span>' : '') + '</button>';
    // Щит в операторському режимі — лише якщо «мені» видано роль (заступник / керівник / адмін)
    const role = isMgr || myRole ? '<button class="k-icon-btn' + (isMgr ? ' is-hot' : '') + '" type="button" data-act="role" aria-label="' + (isMgr ? 'Вийти з кабінету керівника' : 'Кабінет: ' + C.ROLE_NAMES[myRole]) + '">' + pic('shield', I('shield')) + '</button>' : '';
    if (isMgr) {
      const r = C.rights();
      header.className = 'k-header';
      header.innerHTML = '<div class="k-logo-box"><div class="k-logo">VPDK <b>BONUS</b><small>2.0</small></div>' +
        '<span class="k-actor" title="Ваші права в кабінеті">' + esc(r ? C.ROLE_NAMES[r] : '') + '</span></div>' + bell +
        (C.isDept() ? '' : '<button class="k-icon-btn" type="button" data-act="demo" aria-label="Демо: дата і наступний день">' + pic('calendar', I('calendar')) + '</button>') + role;
    } else {
      const me = C.me();
      header.className = 'k-header kl-hud';
      header.innerHTML =
        '<button class="kl-hud-me" type="button" data-act="me" aria-label="Профіль гравця: ' + esc(me.name) + ', рівень ' + lv.level + '">' +
          C.art.framed('me', 42) +
          '<span class="kl-hud-lvl">' + lv.level + '</span>' +
          '<span class="kl-hud-id"><b>' + esc(firstName(me.name)) + '</b><span class="kl-hud-xp"><i style="width:' + lv.pct.toFixed(1) + '%"></i></span></span>' +
          (G.newFrames().length ? '<span class="g-pip">!</span>' : '') +
        '</button>' +
        '<button class="kl-hud-pts" type="button" data-act="wallet" aria-label="Баланс: ' + V.fmt(bal) + ' Point">' +
          '<span class="k-coin" aria-hidden="true">К</span><b>' + V.fmt(bal) + '</b><span class="kl-hud-plus" aria-hidden="true">+</span>' +
        '</button>' + bell + role;
    }
    const on = function (act, fn) { const b = header.querySelector('[data-act="' + act + '"]'); if (b) b.onclick = fn; };
    on('feed', openFeed);
    on('activity', function () { openTab('activity'); });
    on('demo', openDemo);
    on('wallet', openWallet);
    on('me', function () { openProfile('collection'); });
    on('role', function () {
      const to = isMgr ? 'operator' : 'manager';
      U.haptic(10);
      C.setRole(to, isMgr ? undefined : 'me');
      V.toast(to === 'manager' ? '🛡️ Кабінет керівника' : '👩‍💻 Режим оператора');
    });
  }
  function hudPts() { return header.querySelector('.kl-hud-pts') || header.querySelector('.k-logo') || header; }

  /* ---------- Демо-рядок ---------- */
  const demoBtn = V.$('#k-demo');
  function renderDemo() {
    const y = C.yesterday();
    const entered = C.isEntered(y);
    demoBtn.innerHTML =
      '<span class="k-demo-tag">ДЕМО</span>' +
      '<span class="k-demo-state"><b>' + esc(C.fmtDate(C.today()).split(',')[0] + ', ' + shortDate(C.today())) + '</b> · ' +
        (entered ? '<span class="k-demo-ok">✅ ' + shortDate(y) + ' внесено</span>' : '<span class="k-demo-wait">⏳ ' + shortDate(y) + ' не внесено</span>') + '</span>' +
      '<span class="k-chip">' + (entered ? 'Далі ▶' : 'Керувати') + '</span>';
  }
  demoBtn.onclick = openDemo;
  function openDemo() {
    const y = C.yesterday();
    const entered = C.isEntered(y);
    const isMgr = C.role() === 'manager';
    const m = V.modal({
      title: 'Демо-керування',
      body:
        '<div class="kl-demo">' +
          '<div class="k-card k-card-soft"><div class="k-eyebrow">Демо-дата</div><div class="kl-demo-day">' + esc(C.fmtDate(C.today(), { weekday: 'full' })) + '</div>' +
            '<div class="small ' + (entered ? 'kl-ok' : 'kl-wait') + '">' + (entered ? '✅ Дані за ' + esc(C.fmtDate(y)) + ' внесено' : '⏳ Керівник ще не вніс дані за ' + esc(C.fmtDate(y))) + '</div></div>' +
          '<div class="kl-demo-label">Роль</div>' +
          '<div class="k-seg" data-seg="role"><button type="button" data-v="operator" aria-pressed="' + !isMgr + '">Оператор</button><button type="button" data-v="manager" aria-pressed="' + isMgr + '">Керівник</button></div>' +
          '<div class="kl-demo-actions">' +
            (entered ? '' : '<button class="k-btn k-btn-soft k-btn-block" type="button" data-act="auto">⚡ Внести дані автоматично</button>') +
            '<button class="k-btn ' + (entered ? 'k-btn-primary' : '') + ' k-btn-block" type="button" data-act="next">' + I('play') + ' Наступний день</button>' +
          '</div>' +
          '<div class="kl-demo-links">' + protoLink() + '<button class="k-link kl-danger" type="button" data-act="reset">' + I('refresh', 16) + ' Скинути демо</button></div>' +
        '</div>',
      actions: [],
    });
    const el = m.el;
    el.querySelectorAll('[data-seg="role"] button').forEach(function (b) { b.onclick = function () { m.close(); if (C.role() !== b.dataset.v) C.setRole(b.dataset.v); }; });
    const auto = el.querySelector('[data-act="auto"]');
    if (auto) auto.onclick = function () { m.close(); setTimeout(function () { afterEntered(C.autoEnter()); }, 250); };
    el.querySelector('[data-act="next"]').onclick = function () { m.close(); setTimeout(onNextDay, 250); };
    el.querySelector('[data-act="reset"]').onclick = function () {
      m.close();
      setTimeout(function () { V.confirm('Скинути демо?', 'Увесь прогрес буде видалено.', 'Скинути').then(function (ok) { if (ok) C.reset(); }); }, 250);
    };
  }
  function onNextDay() {
    const res = C.nextDay();
    if (res.needEntry) {
      V.modal({
        title: 'Спершу дані за вчора',
        body: '<p class="muted">Новий день почнеться, коли керівник внесе видачі за ' + esc(C.fmtDate(C.yesterday())) + '.</p>',
        actions: [
          { label: 'Пропустити', kind: 'ghost', onClick: function () { const r = C.nextDay({ skip: true }); if (r.ok) V.toast('⏭️ День пропущено — керівник внесе його пізніше', 'info', 3600); } },
          { label: 'Внести як керівник', kind: 'ghost', onClick: function () { C.setRole('manager'); } },
          { label: '⚡ Автоматично', kind: 'primary', onClick: function () { setTimeout(function () { afterEntered(C.autoEnter()); }, 250); } },
        ],
      });
      return;
    }
    U.haptic(10);
    V.toast((res.seasonEnded ? '🏁 Новий сезон! ' : '🌅 ') + esc(C.fmtDate(C.today(), { weekday: 'full' })));
    if (res.seasonEnded && C.role() === 'operator') setTimeout(maybeShowPending, 600);
  }
  function afterEntered(summary) {
    if (!summary) return;
    if (C.role() === 'operator') showSummary(summary);
    else V.toast('📥 Дані внесено. Оператори побачать підсумок дня.', 'success');
  }

  /* ---------- Нижнє меню і розділи ---------- */
  const tabbar = V.$('#k-tabbar');
  const viewsHost = V.$('#views');
  const sections = {};
  const mounted = {};
  let active = null;
  function canOpen(v) { return (!v.roles || v.roles.indexOf(C.role()) >= 0) && (!v.need || C.role() !== 'manager' || C.can(v.need)); }
  function inTabbar(v) { const r = v.tabRoles || v.roles; return !r || r.indexOf(C.role()) >= 0; }
  function renderTabbar() {
    const list = C.views.filter(function (v) { return canOpen(v) && inTabbar(v); }).slice(0, 6);
    tabbar.innerHTML = list.map(function (v) {
      let b = null;
      try { b = v.badge ? v.badge() : null; } catch (e) { b = null; }
      const ico = pic('nav-' + v.id, v.svg ? I(v.svg) : '<span class="k-emoji">' + (v.icon || '•') + '</span>');
      return '<button class="k-tab" type="button" data-tab="' + v.id + '" aria-label="' + esc(v.title) + '"' + (v.id === active ? ' aria-current="page"' : '') + '>' +
        '<span class="k-tab-ico">' + ico + '</span><span class="k-tab-lbl">' + esc(v.tab || v.title) + '</span>' +
        (b ? '<span class="k-tab-badge">' + esc(String(b)) + '</span>' : '') + '</button>';
    }).join('');
    tabbar.querySelectorAll('[data-tab]').forEach(function (b) {
      b.onclick = function () { if (b.dataset.tab === active) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; } U.haptic(8); openTab(b.dataset.tab); };
    });
  }
  function openTab(id) {
    const list = C.views.filter(canOpen);
    const v = list.find(function (x) { return x.id === id; }) || list.find(inTabbar) || list[0];
    if (!v) return;
    if (active && active !== v.id) {
      shell.scroll[active] = window.scrollY;
      const prev = C.views.find(function (x) { return x.id === active; });
      if (prev && prev.hide) { try { prev.hide(); } catch (e) { console.error(e); } }
      if (sections[active]) sections[active].hidden = true;
    }
    if (v.id === 'activity' && active && active !== 'activity') actBack = active;
    active = v.id;
    if (C.trackView) C.trackView(v.id);
    if (!sections[v.id]) {
      const s = document.createElement('section');
      s.className = 'k-view kl-view kl-view-' + v.id;
      s.dataset.view = v.id;
      viewsHost.appendChild(s);
      sections[v.id] = s;
    }
    sections[v.id].hidden = false;
    if (!mounted[v.id]) { mounted[v.id] = true; try { v.mount && v.mount(sections[v.id]); } catch (e) { console.error('[Colony] mount', v.id, e); } }
    else if (v.show) { try { v.show(); } catch (e) { console.error('[Colony] show', v.id, e); } }
    window.scrollTo(0, shell.scroll[v.id] || 0);
    if (location.hash !== '#' + v.id) history.replaceState(null, '', location.pathname + location.search + '#' + v.id);
    renderTabbar();
  }
  function openProfile(tab) { if (tab) { shell.ptab = tab; C.save(); } if (active === 'profile') renderProfile(); else { shell.scroll.profile = 0; openTab('profile'); } }
  window.addEventListener('hashchange', function () { const id = location.hash.slice(1); if (id && id !== active) openTab(id); });

  /* ---------- Події ---------- */
  C.on('change', function () {
    renderDemo(); renderTabbar(); renderHeader();
    if (C.role() === 'operator') showNotices();
    if (active === 'home') renderHome();
    if (active === 'profile') renderProfile();
    if (active === 'rating') renderRating();
    if (active === 'activity') renderActivity();
  });
  // Зʼявилися/зникли картинки в assets/ — шапку перемалювати (її підпис не залежить від файлів)
  C.on('assets', function () { renderHeader(true); renderTabbar(); });
  C.on('theme', function () { renderHeader(true); });
  C.on('role', function (e) {
    renderHeader(true); renderDemo();
    openTab(e.role === 'manager' ? 'manager' : 'home');
    if (e.role === 'operator') maybeShowPending();
  });
  C.on('day:entered', function () { setTimeout(function () { if (C.role() === 'operator') maybeShowPending(); }, 0); });
  C.on('day:amended', function () { setTimeout(function () { if (C.role() === 'operator') maybeShowPending(); }, 0); });
  C.on('day:changed', function () { if (active === 'home') renderHome(); });
  function maybeShowPending() {
    const s = C.state.pendingSummary;
    if (s && !s.seen) { showSummary(s); return; }
    if (C.state.pendingRecap && !summaryOpen) showRecap(C.takeRecap());
    showNotices();
  }
  // Повідомлення від керівника / колег (нарахування, подарунки, ролі) — тостами, по одному
  let noticeBusy = false;
  function showNotices() {
    if (noticeBusy || summaryOpen) return;
    const list = C.takeNotices();
    if (!list.length) return;
    noticeBusy = true;
    list.forEach(function (n, i) { setTimeout(function () { V.toast(n.icon + ' ' + esc(n.text), 'info', 4600); }, 300 + i * 900); });
    setTimeout(function () { noticeBusy = false; }, 300 + list.length * 900);
  }

  /* ==========================================================
     Результат зміни — повноекранний екран «як після матчу»
     ========================================================== */
  let summaryOpen = false;
  // Без норми й відсотків: оцінка — за кількістю нарахованих балів
  function verdictPts(p) {
    if (p >= 200) return { tone: 'legend', title: 'Легендарно!', text: 'Дуже багато балів за раз', rarity: 'mythic' };
    if (p >= 120) return { tone: 'great', title: 'Відмінно!', text: 'Сильне нарахування', rarity: 'legendary' };
    if (p >= 60) return { tone: 'good', title: 'Нараховано!', text: 'Так тримати', rarity: 'epic' };
    return { tone: 'ok', title: 'Є бали', text: 'Наступного разу — більше', rarity: 'rare' };
  }
  function verdictOf(eff) {
    if (eff >= 1.5) return { tone: 'legend', title: 'Легендарно!', text: 'Неймовірний день', rarity: 'mythic' };
    if (eff >= 1.2) return { tone: 'great', title: 'Відмінно!', text: 'Значно вище норми', rarity: 'legendary' };
    if (eff >= 1) return { tone: 'good', title: 'Перемога!', text: 'Норму виконано', rarity: 'epic' };
    if (eff >= 0.8) return { tone: 'ok', title: 'Майже!', text: 'Трохи нижче норми', rarity: 'rare' };
    return { tone: 'low', title: 'Реванш завтра', text: 'Наступна зміна — ваша', rarity: 'common' };
  }
  function ringSvg(pct) {
    const R = 52, L = 2 * Math.PI * R;
    const k = Math.min(1, pct / 100);
    return '<svg viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="klrg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--rc2)"/><stop offset="1" stop-color="var(--rc)"/></linearGradient></defs>' +
      '<circle cx="60" cy="60" r="' + R + '" fill="none" stroke="rgba(255,255,255,.1)" stroke-width="10"/>' +
      '<circle class="kl-rs-arc" cx="60" cy="60" r="' + R + '" fill="none" stroke="url(#klrg)" stroke-width="10" stroke-linecap="round" transform="rotate(-90 60 60)" stroke-dasharray="' + L.toFixed(1) + '" stroke-dashoffset="' + L.toFixed(1) + '" data-to="' + (L * (1 - k)).toFixed(1) + '"/>' +
    '</svg>';
  }
  function showSummary(s) {
    if (!s || summaryOpen) return;
    summaryOpen = true;
    G.hold(true);
    s.seen = true; C.save();
    const m = s.mine;
    const v = m ? verdictPts(m.pts) : { tone: 'off', title: 'Без балів', text: 'Цього разу балів не нараховано', rarity: 'rare' };
    const pct = m ? m.pts : 0;   // лічильник у кільці — бали
    const xpNow = C.opState('me').allPts || 0;
    const lvA = C.level('me');
    const lvB = V.levelInfo(Math.max(0, xpNow - (m ? m.pts || 0 : 0)));
    const lvUp = lvA.level > lvB.level;
    const rankDelta = (s.rankBefore || 0) - (s.rankAfter || 0);
    const lg = G.league('me');
    const nl = G.nextLeague('me');

    const lines = [];
    (s.checkpoints || []).forEach(function (c) { lines.push({ icon: c.cp.icon, html: '<b>Команда долетіла до «' + esc(c.cp.name) + '»!</b>' + (c.reward ? ' ' + esc(c.reward.text) : ''), hl: true }); });
    (s.lines || []).slice().sort(function (a, b) { return (a.order == null ? 50 : a.order) - (b.order == null ? 50 : b.order); }).forEach(function (l) { lines.push(l); });
    if (s.seasonEnding) {
      lines.unshift({ icon: '🏁', html: '<b>Останній день сезону внесено.</b> Сьогодні о ' + esc(s.seasonEnding.time) + ' сезон завершиться: Point, бали, місто й експедиція почнуться з нуля. Витратьте Point на аукціоні чи в місті!', hl: true });
    }
    const lineHtml = function (l) { return '<div class="kl-sum-line' + (l.hl ? ' is-hl' : '') + '"><span class="kl-sum-line-ico">' + l.icon + '</span><div>' + l.html + '</div></div>'; };
    const first = lines.slice(0, 3), rest = lines.slice(3);

    const rows = m
      ? '<div class="kl-rs-row" style="--d:0"><span class="kl-rs-ico"><span class="k-coin">К</span></span><div class="kl-rs-row-main"><b>Point</b><small>' + V.fmt(m.pts) + ' ' + V.plural(m.pts, 'бал', 'бали', 'балів') + ' → Point 1:1</small></div><span class="kl-rs-val gold">+<span data-cu="' + m.coins + '">0</span></span></div>' +
        '<div class="kl-rs-row" style="--d:1"><span class="kl-rs-ico kl-rs-lvl"><small>LVL</small><b data-lvl>' + lvB.level + '</b></span><div class="kl-rs-row-main"><b>Досвід' + (lvUp ? ' <em class="kl-rs-up">Новий рівень!</em>' : '') + '</b><span class="kl-rs-xp"><i data-xp style="width:' + lvB.pct.toFixed(1) + '%"></i></span></div><span class="kl-rs-val">+' + V.fmt(m.pts || 0) + ' XP</span></div>' +
        '<div class="kl-rs-row" style="--d:2"><span class="kl-rs-ico">' + G.emblem(lg.id, 38) + '</span><div class="kl-rs-row-main"><b>Ліга «' + esc(lg.name) + '»</b><small>' + (nl ? 'до «' + esc(nl.league.name) + '» — ' + nl.places + ' ' + V.plural(nl.places, 'місце', 'місця', 'місць') : 'найвища ліга') + '</small></div><span class="kl-rs-val">#' + s.rankAfter + (rankDelta ? ' <small class="' + (rankDelta > 0 ? 'up' : 'down') + '">' + (rankDelta > 0 ? '▲' : '▼') + Math.abs(rankDelta) + '</small>' : '') + '</span></div>'
      : '<div class="kl-rs-row" style="--d:0"><span class="kl-rs-ico">🌴</span><div class="kl-rs-row-main"><b>Цього разу без балів</b><small>Наступне нарахування — пн, ср чи пт</small></div></div>';

    const el = document.createElement('div');
    el.className = 'kl-rs kl-rs-' + v.tone + ' g-r-' + v.rarity;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Нарахування балів');
    el.innerHTML =
      '<div class="kl-rs-bg"></div><div class="kl-rs-raysbox"><div class="g-rays"></div></div>' +
      '<div class="kl-rs-scroll">' +
        '<div class="kl-rs-top"><span class="kl-rs-eyebrow">Нарахування балів</span><span class="kl-rs-date">' + esc(C.fmtDate(s.date)) + '</span></div>' +
        '<div class="kl-rs-verdict">' + esc(v.title) + '</div>' +
        '<div class="kl-rs-sub">' + esc(v.text) + '</div>' +
        (m
          ? '<div class="kl-rs-ring">' + ringSvg(Math.min(100, pct / 2)) + '<div class="kl-rs-pct"><span class="kl-rs-num"><b data-pct="' + pct + '">0</b></span><span class="kl-rs-of">' + V.plural(pct, 'бал', 'бали', 'балів') + '</span></div></div>' +
            '<div class="kl-rs-norm">Нараховано за ' + esc(s.range || C.fmtDate(s.date, { weekday: false })) + ' · 1 бал = 1 Point</div>'
          : '<div class="kl-rs-ring kl-rs-off"><div class="kl-rs-pct"><b>🌴</b></div></div>') +
        '<div class="kl-rs-rows">' + rows + '</div>' +
        (lines.length ? '<div class="kl-rs-events">' + first.map(lineHtml).join('') +
          (rest.length ? '<details class="kl-more"><summary>Ще ' + rest.length + ' ' + V.plural(rest.length, 'подія', 'події', 'подій') + '</summary>' + rest.map(lineHtml).join('') + '</details>' : '') + '</div>' : '') +
      '</div>' +
      '<div class="kl-rs-foot"><button class="g-play' + (m && m.coins ? ' g-play-pulse' : '') + '" type="button" data-act="claim" data-nosfx>' + (m && m.coins ? 'Забрати +' + V.fmt(m.coins) + ' Point' : 'Продовжити') + '</button></div>';
    document.body.appendChild(el);
    document.body.classList.add('kl-noscroll');
    void el.offsetWidth;
    el.classList.add('is-in');
    G.sfx(m && m.pts > 0 ? 'reward' : 'whoosh');
    U.haptic([12, 40, 12]);

    const reducedM = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // кільце і відсоток
    const arc = el.querySelector('.kl-rs-arc');
    if (arc) setTimeout(function () { arc.style.strokeDashoffset = arc.dataset.to; }, reducedM ? 0 : 250);
    const pctEl = el.querySelector('[data-pct]');
    if (pctEl) setTimeout(function () { U.countUp(pctEl, 0, pct, reducedM ? 1 : 1000); }, 250);
    const cu = el.querySelector('[data-cu]');
    if (cu) setTimeout(function () { U.countUp(cu, 0, Number(cu.dataset.cu), reducedM ? 1 : 900); G.sfx('coins'); }, reducedM ? 0 : 900);
    const xp = el.querySelector('[data-xp]');
    if (xp) setTimeout(function () {
      xp.style.width = (lvUp ? 100 : lvA.pct).toFixed(1) + '%';
      if (lvUp) setTimeout(function () {
        xp.style.transition = 'none'; xp.style.width = '0%'; void xp.offsetWidth;
        xp.style.transition = ''; xp.style.width = lvA.pct.toFixed(1) + '%';
        const lb = el.querySelector('[data-lvl]'); if (lb) { lb.textContent = lvA.level; V.bump && V.bump(lb); }
        G.sfx('unlock');
      }, 700);
    }, reducedM ? 0 : 1250);

    const btn = el.querySelector('[data-act="claim"]');
    setTimeout(function () { btn.focus({ preventScroll: true }); }, 400);
    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      summaryOpen = false;
      if (m && m.coins) { U.flyCoins(btn, hudPts(), Math.round(m.coins / 20)); G.sfx('coins'); }
      if ((m && m.pts >= 150) || (s.checkpoints && s.checkpoints.length)) setTimeout(V.confetti, 300);
      el.classList.remove('is-in');
      el.classList.add('is-out');
      document.body.classList.remove('kl-noscroll');
      setTimeout(function () { el.remove(); }, 260);
      C.emit('summary:closed', { date: s.date });
      setTimeout(function () { if (C.state.pendingRecap) showRecap(C.takeRecap()); showNotices(); }, 1600);
      renderTabbar();
      renderHeader(true);
      if (active === 'home') renderHome();
    }
    btn.onclick = close;
    el.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
  }

  /* ---------- Гаманець ---------- */
  // «Point згорять …» — за N днів до кінця сезону (налаштування адміна)
  // Разовий виняток: наприкінці цього сезону Point не згорають (Colony.state.keepCoinsFor)
  function keepCoins() { return !!C.state.keepCoinsFor && C.state.keepCoinsFor === C.state.season; }
  function burnInfo() {
    const rs = C.seasonReset();
    const warn = C.cfg('season.warn');
    if (!warn || (!rs.pending && rs.days > warn)) return null;
    const when = rs.pending || rs.days === 0 ? 'сьогодні о ' + rs.time : rs.days === 1 ? 'завтра о ' + rs.time : 'через ' + rs.days + ' ' + V.plural(rs.days, 'день', 'дні', 'днів') + ' · ' + C.fmtDate(rs.date, { weekday: false }) + ' о ' + rs.time;
    return { when: when, rs: rs };
  }
  function burnNote() {
    const b = burnInfo();
    return b ? '<div class="kl-burn-note">🔥 Сезон завершиться <b>' + esc(b.when) + '</b>. ' + (keepCoins() ? 'Point цього разу збережуться (виняток на честь нової версії гри); бали сезону, місто й експедиція почнуться з нуля.' : 'Невитрачені Point згорять, місто й експедиція почнуться з нуля.') + '</div>' : '';
  }
  function openWallet() {
    const st = C.opState('me');
    const rows = shell.wallet.slice(0, 20).map(function (w) {
      return '<div class="k-row"><div class="k-row-main"><div class="k-row-title">' + esc(w.reason || (w.delta > 0 ? 'Нарахування' : 'Витрата')) + '</div><div class="k-row-sub">' + esc(C.fmtDate(w.d)) + '</div></div><b class="' + (w.delta > 0 ? 'kl-plus' : 'kl-minus') + '">' + (w.delta > 0 ? '+' : '−') + V.fmt(Math.abs(w.delta)) + '</b></div>';
    }).join('');
    const wm = V.modal({
      title: 'Мій баланс',
      body:
        '<div class="kl-wallet">' +
          '<div class="k-bento">' +
            '<div class="k-card k-card-gold"><div class="k-eyebrow">Доступно</div><div class="k-stat-val gold">' + V.fmt(C.available('me')) + '</div><div class="k-stat-lbl">Point</div></div>' +
            '<div class="k-card"><div class="k-eyebrow">У ставках</div><div class="k-stat-val">' + V.fmt(st.reserved) + '</div><div class="k-stat-lbl">Point на аукціоні</div></div>' +
          '</div>' +
          burnNote() +
          (C.giftRules().on ? '<button class="k-btn k-btn-soft k-btn-block kl-wallet-gift" type="button" data-act="gift">' + I('gift', 18) + 'Подарувати Point колезі</button>' : '') +
          '<div class="kl-demo-label">Останні операції</div>' +
          (rows ? '<div class="k-list">' + rows + '</div>' : '<div class="k-empty">Операції зʼявляться після першого внесення даних.</div>') +
        '</div>',
      actions: [
        { label: 'До міста', kind: 'ghost', onClick: function () { openTab('city'); } },
        { label: 'До аукціону', kind: 'primary', onClick: function () { openTab('auction'); } },
      ],
    });
    const gb = wm.el.querySelector('[data-act="gift"]');
    if (gb) gb.onclick = function () { wm.close(); setTimeout(function () { openGift(); }, 220); };
  }

  /* ---------- Сповіщення ---------- */
  // Лише особисте: результат зміни, призи, подарунки й бонуси вам, оголошення керівника, ваша команда, кінець сезону
  function openFeed() {
    const items = C.inbox().slice(0, 40);
    const fresh = {};
    items.forEach(function (n) { if (!n.read) fresh[n.id] = true; });
    C.inboxReadAll();
    let lastDate = null;
    const html = items.map(function (n) {
      let head = '';
      if (n.date !== lastDate) { lastDate = n.date; head = '<div class="kl-nt-date">' + esc(whenLabel(n.date, true)) + '</div>'; }
      return head + '<button class="kl-nt' + (fresh[n.id] ? ' is-new' : '') + (n.go ? '' : ' is-static') + '" type="button"' + (n.go ? ' data-ngo="' + esc(n.go) + '"' : ' tabindex="-1"') + '>' +
        '<span class="kl-nt-ico" aria-hidden="true">' + n.icon + '</span>' +
        '<span class="kl-nt-main">' + (n.title ? '<b>' + esc(n.title) + '</b>' : '') + '<span>' + esc(n.text) + '</span></span>' +
        (n.go ? I('chevronR', 18) : '') + '</button>';
    }).join('');
    const m = V.modal({
      title: 'Сповіщення',
      body: '<div class="kl-nts">' + (html || '<div class="k-empty"><div class="k-empty-ico">🔔</div>Тут будуть ваші результати, призи, подарунки й оголошення керівника.</div>') + '</div>' +
        '<button class="k-btn k-btn-ghost k-btn-block kl-nts-act" type="button" data-act="to-activity">' + I('flame', 18) + 'Активність відділу — хто що робить</button>',
      actions: [],
    });
    m.el.querySelectorAll('[data-ngo]').forEach(function (b) {
      b.onclick = function () {
        const go = b.getAttribute('data-ngo');
        m.close();
        setTimeout(function () {
          if (go === 'wallet') openWallet();
          else if (go === 'prizes') openProfile('prizes');
          else openTab(go);
        }, 220);
      };
    });
    m.el.querySelector('[data-act="to-activity"]').onclick = function () { m.close(); setTimeout(function () { openTab('activity'); }, 200); };
    renderHeader(true);
  }

  /* ==========================================================
     Лобі (Головна)
     ========================================================== */
  // Запасні ілюстрації режимів (замінюються картинками assets/tiles/*.png)
  function expArt() {
    return '<svg viewBox="0 0 120 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>' +
      '<radialGradient id="klp1" cx="35%" cy="30%" r="75%"><stop offset="0" stop-color="#ffc08a"/><stop offset=".55" stop-color="#e5582b"/><stop offset="1" stop-color="#6e1a0c"/></radialGradient>' +
      '<linearGradient id="klp2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffe08a" stop-opacity=".2"/><stop offset=".5" stop-color="#ffe08a"/><stop offset="1" stop-color="#ffe08a" stop-opacity=".2"/></linearGradient>' +
      '<linearGradient id="klp3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#c9d3e6"/></linearGradient>' +
      '<linearGradient id="klp4" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3b0"/><stop offset=".5" stop-color="#ffb800"/><stop offset="1" stop-color="#ff5a00" stop-opacity="0"/></linearGradient></defs>' +
      '<g fill="#fff"><circle cx="12" cy="14" r="1.2"/><circle cx="40" cy="8" r=".9"/><circle cx="104" cy="12" r="1.3"/><circle cx="20" cy="70" r="1"/><circle cx="60" cy="88" r=".9"/></g>' +
      '<circle cx="80" cy="56" r="27" fill="url(#klp1)"/>' +
      '<path d="M62 46C70 50 80 50 92 46M58 60C70 64 86 64 102 58" stroke="#8a2a12" stroke-width="3" opacity=".35" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="80" cy="58" rx="44" ry="9" fill="none" stroke="url(#klp2)" stroke-width="3.5" transform="rotate(-14 80 58)"/>' +
      '<g transform="translate(30 40) rotate(-38)">' +
        '<path d="M-26 0L-6 -4V4Z" fill="url(#klp4)"/>' +
        '<path d="M-6 -7H14C22 -7 28 -3 31 0C28 3 22 7 14 7H-6Z" fill="url(#klp3)" stroke="#1d2340" stroke-width="1.4"/>' +
        '<path d="M-2 -7L-8 -14H2L6 -7ZM-2 7L-8 14H2L6 7Z" fill="#ff4d5e" stroke="#1d2340" stroke-width="1.2"/>' +
        '<circle cx="14" cy="0" r="3.6" fill="#00e5ff" stroke="#1d2340" stroke-width="1.4"/>' +
      '</g>' +
    '</svg>';
  }
  function modeArt(slot, fallback) { return G.img('tiles/' + slot, fallback, 'kl-mode-img'); }
  function renderHome() {
    const view = C.views.find(function (v) { return v.id === 'home'; });
    const el = view && view.el;
    if (!el) return;
    const me = C.me(), st = C.opState('me');
    const lv = C.level('me');
    const y = C.yesterday();
    // Останнє нарахування моєї команди (таблиця з Excel; раніше — день нарахувань)
    const li = C.lastImport(C.MY_TEAM);
    const lastD = li ? li.dates[li.dates.length - 1] : (C.slots().filter(function (d) { return C.slotDone(d, C.MY_TEAM); }).pop() || null);
    const lastTxt = li ? C.rangeText(li.dates) : (lastD ? shortDate(lastD) : '');
    const waitD = null;
    const rec = li ? C.importRecord(li) : (lastD ? C.day(lastD) : null);
    const mine = rec ? rec.entries.me : null;
    const ps = C.state.pendingSummary;
    const t = C.myTeam();
    const tp = C.teamPct(C.MY_TEAM);
    const next = C.nextCheckpoint(C.MY_TEAM);
    const acc = C.access('me');
    const pending = C.requests({ opId: 'me', status: 'pending' }).length;
    const lg = G.league('me');
    const nl = G.nextLeague('me');
    const left = G.seasonLeft();
    const newFr = G.newFrames().length;
    const city = C.city && C.city.info ? C.city.info() : null;

    // Головна кнопка
    let cta;
    if (ps && !ps.seen && ps.mine) {
      cta = '<button class="g-play g-play-pulse kl-cta" type="button" data-act="summary">' + I('gift') + '<span>Забрати нагороду<small>+' + V.fmt(ps.mine.coins) + ' Point · результат за ' + shortDate(ps.date) + '</small></span></button>';
    } else if (waitD) {
      cta = '<div class="kl-wait-card"><span class="kl-wait-ico">' + pic('hourglass', '⏳') + '</span><div><b>Чекаємо бали за ' + shortDate(waitD) + '</b>' +
        '<small>Керівник вносить бали в понеділок, середу й пʼятницю</small></div>' +
        (C.isDept() ? '' : '<button class="k-btn k-btn-soft k-btn-sm" type="button" data-act="auto">⚡ Демо</button>') + '</div>';
    } else cta = '';

    // Смуга статистики
    const eff = mine ? Math.round(mine.eff * 100) : null;
    const stat = function (label, val, sub, tone, act) {
      return '<' + (act ? 'button type="button" data-act="' + act + '"' : 'div') + ' class="kl-stat' + (tone ? ' is-' + tone : '') + '"><span class="kl-stat-lbl">' + label + '</span><b class="kl-stat-val">' + val + '</b><span class="kl-stat-sub">' + sub + '</span></' + (act ? 'button' : 'div') + '>';
    };
    const stats = '<div class="kl-stats">' +
      stat('Останнє', mine ? '+' + V.fmt(mine.pts) : (rec ? pic('dayoff', '🌴', 'g-inline') : '—'), rec ? (mine ? V.plural(mine.pts, 'бал', 'бали', 'балів') + ' · ' + lastTxt : 'без балів') : 'ще не було', mine ? 'ok' : '') +
      stat('Сезон', V.fmt(st.pts || 0), V.plural(st.pts || 0, 'бал', 'бали', 'балів') + ' у рейтингу') +
      stat('Баланс', V.fmt(C.available('me')), 'Point', 'gold', 'wallet') +
    '</div>';

    // Режими
    const nextTxt = next ? 'далі ' + esc(next.name) : 'маршрут пройдено';
    const aucSub = acc.ok ? '<span class="g-timer">' + I('clock') + 'до ' + esc(C.cfg('auc.close') || '16:00') + '</span>' : '<span class="kl-mode-lock">' + I('lock', 14) + ' 100% за 5 змін</span>';
    const modes =
      '<div class="kl-modes">' +
        '<button class="kl-mode kl-mode-wide kl-mode-exp" type="button" data-go="expedition">' +
          '<span class="kl-mode-art">' + modeArt('expedition', expArt()) + '</span>' +
          '<span class="kl-mode-txt"><span class="kl-mode-tag">Командний режим</span><b class="kl-mode-name">Експедиція</b>' +
            '<span class="kl-mode-sub">' + esc(t.name) + ' · ' + Math.floor(tp) + '% · ' + nextTxt + '</span>' +
            '<span class="kl-mode-bar"><i style="width:' + Math.min(100, tp).toFixed(1) + '%"></i></span></span>' +
        '</button>' +
        '<button class="kl-mode kl-mode-city" type="button" data-go="city">' +
          '<span class="kl-mode-art">' + modeArt('city', C.city && C.city.art ? C.city.art('market', 2, 'lobby') : '') + '</span>' +
          '<b class="kl-mode-name">Місто</b><span class="kl-mode-sub">' + (city ? '+' + V.fmt(city.income) + ' Point/день' : 'Будуй і заробляй') + '</span>' +
          (city && city.readyBonuses ? '<span class="g-pip">' + city.readyBonuses + '</span>' : '') +
        '</button>' +
        '<button class="kl-mode kl-mode-auc' + (acc.ok ? '' : ' is-locked') + '" type="button" data-go="auction">' +
          '<span class="kl-mode-art">' + modeArt('auction', C.art.prize ? C.art.prize('break60', 96) : '') + '</span>' +
          '<b class="kl-mode-name">Аукціон</b><span class="kl-mode-sub">' + aucSub + '</span>' +
        '</button>' +
      '</div>';

    el.innerHTML =
      '<div class="kl-lobby">' +
        // Ліга + таймер сезону
        '<div class="kl-season">' +
          '<button class="kl-league" type="button" data-go="rating">' + G.emblem(lg.id, 46) +
            '<span class="kl-league-txt"><small>Ліга</small><b>' + esc(lg.off ? 'Поза рейтингом' : lg.name) + '</b><em>' + (lg.off ? 'керівник' : '#' + lg.place) + (nl ? ' · до «' + esc(nl.league.name) + '» ' + nl.places : '') + '</em></span></button>' +
          '<span class="g-timer kl-season-timer" title="До кінця сезону">' + I('clock') + esc(left.text) + '</span>' +
        '</div>' +
        // Новорічна подія (поки ввімкнена новорічна тема)
        (G.isNY() ? '<button class="ny-banner" type="button" data-ptab="collection"><span class="ny-banner-ico" aria-hidden="true">🎄</span>' +
          '<span class="ny-banner-txt"><b>Новорічна подія</b><small>' + esc(G.nyCountdown().text) + '</small></span>' +
          '<span class="ny-banner-go">' + I('gift', 15) + 'Подарунок</span></button>' : '') +
        // Кінець сезону: Point згорять
        burnBanner() +
        // Сцена з героєм
        '<div class="kl-stage">' +
          '<div class="kl-stage-fx"><div class="g-rays"></div>' + G.nyStage() + '</div>' +
          '<div class="kl-side kl-side-l">' +
            sideBtn('collection', 'frame', 'Колекція', newFr ? '!' : '') +
            sideBtn('ach', 'medal', 'Нагороди', '') +
          '</div>' +
          '<button class="kl-hero" type="button" data-ptab="collection" aria-label="Мій профіль">' + C.art.framed('me', 136, { lvl: true }) + '</button>' +
          '<div class="kl-side kl-side-r">' +
            '<button class="kl-side-btn" type="button" data-go="rating"><span class="kl-side-ico">' + pic('nav-rating', I('trophy')) + '</span><span class="kl-side-lbl">Рейтинг</span></button>' +
            sideBtn('prizes', 'gift', 'Призи', pending ? String(pending) : '') +
          '</div>' +
          '<div class="kl-hero-name">' + esc(me.name) + '</div>' +
          '<div class="kl-hero-meta"><span class="kl-team-dot" style="background:var(--team-' + C.MY_TEAM + ')"></span>' + esc(t.name) + ' · ' + V.fmt(lv.xpInLevel) + ' / ' + V.fmt(lv.xpForNext) + ' XP</div>' +
        '</div>' +
        (cta ? '<div class="kl-cta-wrap">' + cta + '</div>' : '') +
        stats +
        activityWidget() +
        '<div class="kl-h">Режими</div>' +
        modes +
      '</div>';

    const auto = el.querySelector('[data-act="auto"]');
    if (auto) auto.onclick = function () { afterEntered(C.autoEnter()); };
    const sum = el.querySelector('[data-act="summary"]');
    if (sum) sum.onclick = function () { if (ps) { ps.seen = false; showSummary(ps); } };
    const w = el.querySelector('[data-act="wallet"]');
    if (w) w.onclick = openWallet;
    el.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { openTab(b.dataset.go); }; });
    el.querySelectorAll('[data-ptab]').forEach(function (b) { b.onclick = function () { openProfile(b.dataset.ptab); }; });
  }
  /* ==========================================================
     Активність відділу: хто що робить і чого досягнув.
     Головна — віджет на 3 події над «Режимами»; «Усі» — окрема сторінка з фільтрами.
     Особисте (результат, призи, подарунки вам, оголошення) — у дзвіночку, не тут.
     ========================================================== */
  const ACT_KINDS = ['activity', 'gift', 'kudos', 'manual', 'auction', 'city', 'checkpoint', 'expedition', 'bonus', 'season', 'info'];
  const ACT_F = [['all', 'Усі'], ['team', 'Моя команда'], ['ach', 'Досягнення'], ['gift', 'Подарунки'], ['auction', 'Аукціон'], ['teams', 'Команди']];
  var actBack = null;        // куди повертає «‹» зі сторінки активності
  let actFilter = 'all';
  // Активність — лише про операторів: керівники й адміни теж грають, але в стрічці їх немає
  function actItems() {
    return C.feed().filter(function (f) {
      if (ACT_KINDS.indexOf(f.kind) < 0 || f.icon === '➖') return false;
      const op = f.opId ? C.op(f.opId) : null;
      return !(op && op.staff);
    });
  }
  function actMatch(f, k) {
    if (k === 'all') return true;
    if (k === 'team') { const op = f.opId ? C.op(f.opId) : null; return (op ? op.team : f.team) === C.MY_TEAM; }
    if (k === 'ach') return f.kind === 'activity' || f.kind === 'city';
    if (k === 'gift') return f.kind === 'gift' || f.kind === 'kudos' || f.kind === 'manual';
    if (k === 'auction') return f.kind === 'auction';
    if (k === 'teams') return f.kind === 'checkpoint' || f.kind === 'expedition' || f.kind === 'bonus' || f.kind === 'season';
    return true;
  }
  function whenLabel(d, long) {
    const t = C.today();
    if (d === t) return long ? 'Сьогодні · ' + C.fmtDate(d) : 'сьогодні';
    if (d === C.addDays(t, -1)) return long ? 'Вчора · ' + C.fmtDate(d) : 'вчора';
    return long ? C.fmtDate(d, { weekday: 'full' }) : shortDate(d);
  }
  // Один рядок: аватар (або герб команди) · імʼя + команда · що сталося · значення
  function actRow(f, compact) {
    const op = f.opId ? C.op(f.opId) : null;
    const t = op ? C.team(op.team) : (f.team ? C.team(f.team) : null);
    const me = f.opId === 'me';
    const title = op ? op.name : (f.title || (t ? t.name : 'Відділ'));
    const ava = op
      ? '<span class="kl-ar-ava">' + C.art.framed(op, compact ? 40 : 44) + '<span class="kl-ar-ico" aria-hidden="true">' + f.icon + '</span></span>'
      : '<span class="kl-ar-ava is-team" style="--tc:' + (t ? t.hex : '#8b6cff') + '" aria-hidden="true"><span class="kl-ar-emo">' + f.icon + '</span></span>';
    return '<div class="kl-ar' + (me ? ' is-me' : '') + '">' + ava +
      '<div class="kl-ar-main">' +
        '<div class="kl-ar-top"><b>' + esc(title) + '</b>' +
          (me ? '<span class="kl-ar-you">ви</span>' : '') +
          (op && t ? '<span class="kl-ar-team" style="--tc:' + t.hex + '">' + esc(t.name) + '</span>' : '') + '</div>' +
        '<div class="kl-ar-act">' + esc(f.act || f.text) + '</div>' +
      '</div>' +
      '<div class="kl-ar-side">' + (f.val ? '<b class="kl-ar-val">' + esc(f.val) + '</b>' : '') + (compact ? '<small>' + esc(whenLabel(f.date)) + '</small>' : '') + '</div>' +
    '</div>';
  }
  function activityWidget() {
    const list = actItems().slice(0, 3);
    return '<section class="kl-actw" aria-label="Активність відділу">' +
      '<div class="kl-actw-head"><span class="kl-actw-title"><i class="kl-live" aria-hidden="true"></i>Активність</span>' +
        '<button class="kl-actw-all" type="button" data-go="activity">Усі' + I('chevronR', 16) + '</button></div>' +
      (list.length ? '<div class="kl-actw-list">' + list.map(function (f) { return actRow(f, true); }).join('') + '</div>'
        : '<div class="kl-actw-empty"><span aria-hidden="true">✨</span><span>Тут зʼявиться, хто що робить: нараховані бали, нові стадії міст, виграші на аукціоні, подарунки й подяки.</span></div>') +
    '</section>';
  }
  function renderActivity() {
    const view = C.views.find(function (v) { return v.id === 'activity'; });
    const el = view && view.el;
    if (!el) return;
    const all = actItems();
    const list = all.filter(function (f) { return actMatch(f, actFilter); }).slice(0, 80);
    // Підсумок останнього дня з подіями
    const lastD = all.length ? all[0].date : null;
    const day = all.filter(function (f) { return f.date === lastD; });
    const cnt = function (fn) { return day.filter(fn).length; };
    const stat = function (ico, n, lbl) { return '<div class="kl-acts-stat"><span>' + ico + '</span><b>' + n + '</b><small>' + lbl + '</small></div>'; };
    let last = null, groups = '', buf = '';
    list.forEach(function (f) {
      if (f.date !== last) {
        if (buf) groups += '<div class="kl-acts-card">' + buf + '</div>';
        buf = '';
        last = f.date;
        groups += '<div class="kl-acts-day">' + esc(whenLabel(f.date, true)) + '</div>';
      }
      buf += actRow(f, false);
    });
    if (buf) groups += '<div class="kl-acts-card">' + buf + '</div>';
    el.innerHTML =
      '<div class="k-section kl-acts-top">' +
        '<button class="ad-back" type="button" data-act="back" aria-label="Назад">' + I('chevronL', 22) + '</button>' +
        '<div><div class="k-eyebrow">Відділ · ' + C.OPERATORS.length + ' операторів</div><h1 class="k-page-title">Активність</h1></div>' +
        '<i class="kl-live kl-acts-live" aria-hidden="true"></i>' +
      '</div>' +
      (lastD ? '<div class="k-section"><div class="kl-acts-sum"><div class="kl-acts-sum-lbl">' + esc(whenLabel(lastD, true)) + '</div><div class="kl-acts-stats">' +
        stat('🏆', cnt(function (f) { return f.kind === 'activity' || f.kind === 'city'; }), 'досягнень') +
        stat('🎁', cnt(function (f) { return f.kind === 'gift' || f.kind === 'kudos' || f.kind === 'manual'; }), 'подарунків') +
        stat('🔨', cnt(function (f) { return f.kind === 'auction'; }), 'виграшів') +
        stat('🚀', cnt(function (f) { return f.kind === 'checkpoint' || f.kind === 'expedition' || f.kind === 'bonus'; }), 'командних') +
      '</div></div></div>' : '') +
      '<div class="k-section"><div class="k-filters kl-acts-f" role="group" aria-label="Фільтр">' + ACT_F.map(function (x) {
        return '<button class="k-filter" type="button" data-af="' + x[0] + '" aria-pressed="' + (actFilter === x[0]) + '">' + esc(x[1]) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="k-section kl-acts-list">' + (groups || '<div class="k-empty"><div class="k-empty-ico">✨</div>Тут поки тихо. Події зʼявляться після внесення даних.</div>') + '</div>' +
      '<p class="small k-muted kl-acts-note">Тут — усе, що роблять і чого досягають оператори й команди відділу. Особисте (ваш результат, призи, подарунки вам, оголошення) — у дзвіночку.</p>';
  }
  function onActivityClick(e) {
    const t = e.target && e.target.closest ? e.target.closest('[data-af],[data-act="back"]') : null;
    if (!t) return;
    if (t.hasAttribute('data-af')) { actFilter = t.getAttribute('data-af'); U.haptic(5); renderActivity(); return; }
    U.haptic(6);
    const back = actBack && C.views.some(function (v) { return v.id === actBack && canOpen(v); }) ? actBack : (C.role() === 'manager' ? 'manager' : 'home');
    openTab(back);
  }
  function burnBanner() {
    const b = burnInfo();
    if (!b) return '';
    const bal = C.available('me');
    return '<button class="kl-burn" type="button" data-go="auction"><span class="kl-burn-ico" aria-hidden="true">' + pic('fire', '🔥') + '</span>' +
      '<span class="kl-burn-txt"><b>Сезон завершиться ' + esc(b.when) + '</b><small>' + (keepCoins() ? 'Point збережуться — виняток на честь нової версії гри' : bal > 0 ? 'Витратьте ' + V.fmt(bal) + ' Point — потім усе з нуля' : 'Point, місто й експедиція почнуться з нуля') + '</small></span>' +
      '<span class="kl-burn-go">' + (bal > 0 ? 'Витратити' : 'Аукціон') + '</span></button>';
  }
  function sideBtn(tab, icon, label, pip) {
    return '<button class="kl-side-btn" type="button" data-ptab="' + tab + '"><span class="kl-side-ico">' + pic(tab === 'ach' ? 'awards' : tab, I(icon)) + '</span><span class="kl-side-lbl">' + label + '</span>' + (pip ? '<span class="g-pip">' + esc(pip) + '</span>' : '') + '</button>';
  }

  /* ==========================================================
     Рейтинг: подіум топ-3 + ліги
     ========================================================== */
  function renderRating() {
    const view = C.views.find(function (v) { return v.id === 'rating'; });
    const el = view && view.el;
    if (!el) return;
    const lb = shell.lb;
    const list = C.leaderboard(lb.period, lb.team || null);
    const meRow = list.find(function (r) { return r.op.id === 'me'; });
    const podium = list.slice(0, 3);
    const rest = list.slice(3, 20);
    const periods = [['day', 'День'], ['week', 'Тиждень'], ['month', 'Місяць'], ['all', 'Всього']];
    const lg = G.league('me');
    const nl = G.nextLeague('me');
    const row = function (r) {
      const t = C.team(r.op.team);
      const giftable = r.op.id !== 'me' && !C.canGiftTo('me', r.op.id);
      return '<div class="kl-lb-row' + (r.op.id === 'me' ? ' is-me' : '') + (giftable ? ' is-tap' : '') + '"' + (giftable ? ' data-gift="' + r.op.id + '" role="button" tabindex="0" aria-label="Подарувати Point: ' + esc(r.op.name) + '"' : '') + '><span class="kl-lb-place">' + r.place + '</span>' +
        C.art.framed(r.op, 46) +
        '<div class="kl-lb-name"><b>' + esc(r.op.name) + '</b><span>' + esc(t.name) + (r.op.id === 'me' ? ' · це ви' : '') + '</span></div>' +
        G.emblem(r.op.id, 26) +
        '<div class="kl-lb-val">' + V.fmt(r.value) + '</div></div>';
    };
    const pod = function (r, cls) {
      if (!r) return '<div class="kl-pod ' + cls + ' is-empty"></div>';
      const big = cls === 'is-1';
      return '<div class="kl-pod ' + cls + (r.op.id === 'me' ? ' is-me' : '') + '">' +
        (big ? '<span class="kl-pod-crown" aria-hidden="true">' + pic('crown', '👑') + '</span>' : '') +
        C.art.framed(r.op, big ? 78 : 62) +
        '<b class="kl-pod-name">' + esc(firstName(r.op.name)) + '</b>' +
        '<span class="kl-pod-val"><span class="k-coin k-coin-sm">К</span>' + V.fmt(r.value) + '</span>' +
        '<div class="kl-pod-base"><span>' + r.place + '</span></div>' +
      '</div>';
    };
    el.innerHTML =
      '<div class="k-section">' +
        '<div class="kl-page-head"><div class="g-title kl-page-title">Рейтинг</div><span class="g-timer">' + I('clock') + esc(G.seasonLeft().text) + '</span></div>' +
        '<button class="kl-myleague g-r-' + (lg.tier >= 5 ? 'legendary' : lg.tier >= 4 ? 'epic' : 'rare') + '" type="button" data-ptab="ach">' + G.emblem(lg.id, 58) +
          '<span class="kl-myleague-txt"><small>Моя ліга</small><b>' + esc(lg.off ? 'Поза рейтингом' : lg.name) + '</b><em>' + (lg.off ? 'керівника не видно в топах' : '#' + lg.place + ' з ' + C.ranking().length) + (nl ? ' · до «' + esc(nl.league.name) + '» ' + nl.places + ' ' + V.plural(nl.places, 'місце', 'місця', 'місць') : lg.off ? '' : ' · вершина сезону') + '</em></span>' +
        '</button>' +
        '<div class="k-filters" data-f="period">' + periods.map(function (p) { return '<button class="k-filter" type="button" data-v="' + p[0] + '" aria-pressed="' + (lb.period === p[0]) + '">' + p[1] + '</button>'; }).join('') + '</div>' +
        '<div class="k-filters kl-lb-teams" data-f="team"><button class="k-filter k-filter-cyan" type="button" data-v="" aria-pressed="' + !lb.team + '">Усі</button>' +
          C.TEAMS.map(function (t) { return '<button class="k-filter k-filter-cyan" type="button" data-v="' + t.id + '" aria-pressed="' + (lb.team === t.id) + '">' + esc(t.name) + '</button>'; }).join('') + '</div>' +
      '</div>' +
      (list.length && list[0].value > 0
        ? '<div class="kl-podium"><div class="g-rays"></div>' + pod(podium[1], 'is-2') + pod(podium[0], 'is-1') + pod(podium[2], 'is-3') + '</div>'
        : '<div class="k-empty">Ще немає даних за цей період</div>') +
      '<div class="kl-lb">' + rest.map(row).join('') + '</div>' +
      (meRow && meRow.place > 20 ? '<div class="kl-lb-sticky">' + row(meRow) + '</div>' : '') +
      '<p class="small k-muted kl-lb-note">Рахуються зароблені Point — покупки й подарунки рейтинг не змінюють. Ліга — за місцем у сезоні.' + (C.giftRules().on ? ' Торкніться колеги, щоб подарувати Point.' : '') + '</p>';
    el.querySelectorAll('[data-gift]').forEach(function (b) {
      b.onclick = function () { U.haptic(6); openGift(b.dataset.gift); };
      b.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openGift(b.dataset.gift); } };
    });
    el.querySelectorAll('[data-f="period"] button').forEach(function (b) { b.onclick = function () { lb.period = b.dataset.v; C.save(); renderRating(); }; });
    el.querySelectorAll('[data-f="team"] button').forEach(function (b) { b.onclick = function () { lb.team = b.dataset.v; C.save(); renderRating(); }; });
    el.querySelectorAll('[data-ptab]').forEach(function (b) { b.onclick = function () { openProfile(b.dataset.ptab); }; });
  }

  /* ==========================================================
     Профіль гравця: колекція (рамки, аватар), нагороди, призи, налаштування
     ========================================================== */
  function achievements(st) {
    const passed = C.passed(C.MY_TEAM);
    const acc = C.access('me');
    return [
      { pic: 'icons/fire', ico: '🔥', name: 'Сімдесят', need: '70+ балів за один день', ok: (st.best || 0) >= 70, r: 'common' },
      { pic: 'icons/bolt', ico: '⚡', name: 'Сотня', need: '100+ балів за один день', ok: (st.best || 0) >= 100, r: 'rare' },
      { pic: 'icons/superstar', ico: '🚀', name: 'Півтори сотні', need: '150+ балів за один день', ok: (st.best || 0) >= 150, r: 'epic' },
      { pic: 'icons/ticket', ico: '🎟️', name: 'Допуск', need: 'Доступ до аукціону', ok: acc.ok, r: 'common' },
      { pic: 'icons/crown', ico: '👑', name: 'Топ-10', need: 'Увійти в топ-10 сезону', ok: C.isElite('me'), r: 'legendary' },
      { pic: 'planets/mars', ico: '🔴', name: 'Марс', need: 'Команда на Марсі', ok: passed.indexOf('mars') >= 0, r: 'rare' },
      { pic: 'planets/saturn', ico: '💫', name: 'Сатурн', need: 'Команда на Сатурні', ok: passed.indexOf('saturn') >= 0 || C.state.seasons.some(function (s) { return s.teams.some(function (x) { return x.id === C.MY_TEAM && x.pct >= 100; }); }), r: 'mythic' },
    ];
  }
  function renderProfile() {
    const view = C.views.find(function (v) { return v.id === 'profile'; });
    const el = view && view.el;
    if (!el) return;
    const me = C.me(), st = C.opState('me');
    const t = C.myTeam();
    const lv = C.level('me');
    const lg = G.league('me');
    const tab = shell.ptab === 'ach' || shell.ptab === 'prizes' ? shell.ptab : 'collection';
    const ach = achievements(st);
    const pendingN = C.requests({ opId: 'me', status: 'pending' }).length;

    let body = '';
    if (tab === 'collection') {
      const un = G.unlocked();
      const cur = G.currentFrameSetting();
      const eq = G.frameOf('me');
      const fresh = G.newFrames();
      const frames = '<button class="kl-fr' + (cur === 'auto' ? ' is-on' : '') + '" type="button" data-frame="auto">' +
          '<span class="kl-fr-pic">' + C.art.framed('me', 62, { frame: G.autoFrame('me') }) + '</span><b>Авто</b><span class="kl-fr-need">за рангом</span>' +
          (cur === 'auto' ? '<span class="kl-fr-on">' + I('check', 12) + '</span>' : '') + '</button>' +
        G.FRAMES.map(function (f) {
          const ok = un.indexOf(f.id) >= 0;
          const on = cur !== 'auto' && eq === f.id;
          return '<button class="kl-fr g-r-' + f.rarity + (ok ? '' : ' is-locked') + (on ? ' is-on' : '') + '" type="button" data-frame="' + f.id + '"' + (ok ? '' : ' data-need="' + esc(f.need) + '"') + '>' +
            '<span class="kl-fr-pic">' + C.art.framed('me', 62, { frame: f.id }) + (ok ? '' : '<span class="kl-fr-lock">' + I('lock', 18) + '</span>') + '</span>' +
            '<b>' + esc(f.name) + '</b><span class="kl-fr-need">' + (ok ? esc(G.rarityLabel(f.rarity, 'f')) : esc(f.need)) + '</span>' +
            (on ? '<span class="kl-fr-on">' + I('check', 12) + '</span>' : '') +
            (fresh.indexOf(f.id) >= 0 ? '<span class="g-pip">!</span>' : '') +
          '</button>';
        }).join('');
      const curAv = G.currentAvatar() || G.avatarOf('me').key;
      const avs = G.avatarChoices().map(function (k) {
        return '<button class="kl-avpick' + (k === curAv ? ' is-on' : '') + '" type="button" data-av="' + esc(k) + '" aria-label="Обрати аватар">' + C.art.avatarByKey(k, 58) + '</button>';
      }).join('');
      body =
        '<div class="kl-h">Рамки <span>' + un.length + ' з ' + G.FRAMES.length + '</span></div>' +
        '<div class="kl-frames">' + frames + '</div>' +
        '<div class="kl-h">Аватар</div>' +
        '<div class="kl-avs">' + avs + '</div>';
    } else if (tab === 'ach') {
      body =
        '<div class="kl-h">Нагороди <span>' + ach.filter(function (a) { return a.ok; }).length + ' з ' + ach.length + '</span></div>' +
        '<div class="kl-ach">' + ach.map(function (a) {
          return '<div class="kl-ach-item g-r-' + a.r + (a.ok ? ' ok' : '') + '"><div class="kl-ach-ico">' + G.img(a.pic, a.ico) + '</div><div class="kl-ach-name">' + esc(a.name) + '</div><div class="kl-ach-need">' + esc(a.need) + '</div></div>';
        }).join('') + '</div>' +
        '<div class="kl-h">Ліги сезону</div>' +
        '<div class="kl-leagues">' + G.LEAGUES.slice().reverse().map(function (l) {
          return '<div class="kl-lgi' + (l.id === lg.id ? ' is-on' : '') + '">' + G.emblem(l.id, 44) + '<b>' + esc(l.name) + '</b></div>';
        }).join('') + '</div>' +
        '<p class="small k-muted">Ліга залежить від місця в сезоні: топ-3 — Легенда, топ-10 — Діамант, далі Платина, Золото, Срібло, Бронза.</p>' +
        hallHtml();
    } else {
      const reqs = C.requests({ opId: 'me' }).slice(0, 12);
      body = '<div class="kl-h">Мої призи</div><div class="k-card k-card-tight"><div class="k-list">' + (reqs.length ? reqs.map(function (r) {
        const s = { pending: '<span class="k-chip k-chip-warn">Чекає</span>', approved: '<span class="k-chip k-chip-success">Погоджено</span>', used: '<span class="k-chip">Використано</span>', expired: '<span class="k-chip k-chip-danger">Прострочено</span>', declined: '<span class="k-chip k-chip-danger">Відхилено</span>' }[C.reqState(r)];
        const pic = G.img('prizes/' + r.prizeId, C.art.prize ? C.art.prize(r.prizeId, 40) : r.icon);
        return '<div class="k-row"><span class="k-ava kl-prize-pic">' + pic + '</span><div class="k-row-main"><div class="k-row-title">' + esc(shortPrize(r)) + '</div><div class="k-row-sub">' + esc(srcShort(r.source)) + ' · ' + shortDate(r.date) + (r.useDate && C.reqState(r) === 'approved' ? ' · використати ' + shortDate(r.useDate) : '') + '</div></div>' + s + '</div>';
      }).join('') : '<div class="k-empty"><div class="k-empty-ico">🎁</div>Призи дають команда, місто та аукціон.</div>') + '</div></div>';
    }

    const installed = U.isStandalone();
    const snd = G.sound();
    el.innerHTML =
      '<div class="kl-pcard">' +
        '<div class="kl-pcard-fx"><div class="g-rays"></div></div>' +
        '<div class="kl-pcard-top">' +
          C.art.framed('me', 104, { lvl: true }) +
          '<div class="kl-pcard-info">' +
            '<div class="kl-pcard-name">' + esc(me.name) + '</div>' +
            '<div class="kl-pcard-team"><span class="kl-team-dot" style="background:var(--team-' + C.MY_TEAM + ')"></span>' + esc(t.name) + ' · оператор</div>' +
            '<div class="kl-pcard-league">' + G.emblem(lg.id, 30) + '<b>' + esc(lg.off ? 'Поза рейтингом' : lg.name) + '</b><span>' + (lg.off ? '' : '#' + lg.place) + '</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="kl-pcard-xp"><span>LVL ' + lv.level + '</span><span class="kl-rs-xp"><i style="width:' + lv.pct.toFixed(1) + '%"></i></span><span>' + V.fmt(lv.xpInLevel) + '/' + V.fmt(lv.xpForNext) + '</span></div>' +
      '</div>' +
      '<div class="kl-pstats">' +
        '<div><b class="gold">' + V.fmt(C.available('me')) + '</b><span>Баланс</span></div>' +
        '<div><b>' + V.fmt(st.earned || 0) + '</b><span>Зароблено</span></div>' +
        '<div><b>' + V.fmt(st.pts || 0) + '</b><span>Балів за місяць</span></div>' +
        '<div><b>' + V.fmt(st.best || 0) + '</b><span>Рекорд дня</span></div>' +
      '</div>' +
      '<div class="k-seg kl-ptabs" role="tablist">' +
        '<button type="button" data-tab="collection" aria-pressed="' + (tab === 'collection') + '">Колекція</button>' +
        '<button type="button" data-tab="ach" aria-pressed="' + (tab === 'ach') + '">Нагороди</button>' +
        '<button type="button" data-tab="prizes" aria-pressed="' + (tab === 'prizes') + '">Призи' + (pendingN ? ' · ' + pendingN : '') + '</button>' +
      '</div>' +
      '<div class="kl-pbody">' + body + '</div>' +
      '<div class="k-section"><div class="k-card kl-settings">' +
        '<button class="kl-set-row" type="button" data-act="sound"><span>' + I(snd ? 'volume' : 'mute', 20) + ' Звуки гри</span><span class="kl-switch' + (snd ? ' is-on' : '') + '" aria-hidden="true"><i></i></span></button>' +
        '<button class="kl-set-row" type="button" data-act="theme" aria-pressed="' + G.isNY() + '"><span>' + I('snow', 20) + ' Новорічна тема</span><span class="kl-switch' + (G.isNY() ? ' is-on' : '') + '" aria-hidden="true"><i></i></span></button>' +
        (installed ? '' : '<button class="kl-set-row" type="button" data-act="install"><span>' + I('download', 20) + ' Додати на головний екран</span>' + I('chevronR', 18) + '</button>') +
        '<details class="kl-how"><summary>Як рахуються Point</summary><ul>' +
          '<li><b>Бали</b> вносить керівник команди в понеділок, середу й пʼятницю (не встиг — пізніше, до кінця місяця).</li>' +
          '<li><b>1 бал = 1 Point</b>, і ті самі бали йдуть у рейтинг сезону, досвід і паливо команди в Експедиції.</li>' +
          '<li><b>Аукціон</b> — ставки може робити кожен, у кого є Point. Перерви й обмін досвідом — щодня до ' + esc(C.cfg('auc.close') || '16:00') +
            '; «Місяць без змін вихідного» і «без змін до 20:00» — окремий лот у кожної команди, до ' + esc(String(C.cfg('auc.teamDay') || 28)) + '-го о ' + esc(C.cfg('auc.teamTime') || '16:00') + '.</li>' +
          '<li><b>Місто</b> приносить Point за кожен робочий день з балами — до ' + esc(String(C.cfg('city.cap') || 40)) + '% від ваших власних балів.</li>' +
          '<li><b>Сезон = місяць.</b> 1-го числа о ' + esc(C.cfg('schedule.close')) + ' усе починається з нуля: Point, бали, серії, місто й експедиція. Рівень, рамки й трофеї лишаються.</li>' +
          (C.giftRules().on ? '<li><b>Подарунки</b>: можна дарувати колегам до ' + C.cfg('gifts.day') + ' Point на день (у рейтинг не рахуються).</li>' : '') +
          '<li><b>Досвід (XP)</b> = зароблені бали. Рівні відкривають нові рамки.</li>' +
          '<li>Ті самі бали рухають корабель вашої команди в Експедиції.</li>' +
          '<li>Дані за вчора керівник вносить щодня з ' + esc(C.cfg('schedule.from')) + ' до ' + esc(C.cfg('schedule.to')) + '.</li>' +
        '</ul></details>' +
        (C.cloud ? C.cloud.profileHtml() : '') +
        '<div class="kl-set-links">' + protoLink() + '<a class="k-link k-link-muted" href="assets/index.html">' + I('sparkle', 16) + ' Картинки гри</a>' + (C.isDept() ? '' : '<button class="k-link kl-danger" type="button" data-act="reset">' + I('refresh', 16) + ' Скинути демо</button>') + '</div>' +
      '</div></div>';

    el.querySelectorAll('.kl-ptabs [data-tab]').forEach(function (b) { b.onclick = function () { shell.ptab = b.dataset.tab; C.save(); renderProfile(); }; });
    el.querySelectorAll('[data-frame]').forEach(function (b) {
      b.onclick = function () {
        if (b.dataset.need) { V.toast('🔒 ' + b.dataset.need); G.sfx('error'); return; }
        G.setFrame(b.dataset.frame);
        G.sfx('unlock');
        U.haptic(10);
      };
    });
    el.querySelectorAll('[data-av]').forEach(function (b) { b.onclick = function () { G.setAvatar(b.dataset.av); U.haptic(8); }; });
    el.querySelector('[data-act="sound"]').onclick = function () { G.sound(!G.sound()); renderProfile(); };
    el.querySelector('[data-act="theme"]').onclick = function () {
      const ny = G.theme(G.isNY() ? 'classic' : 'newyear') === 'newyear';
      V.toast(ny ? '🎄 Новорічна тема ввімкнена' : 'Звичайна тема');
    };
    const ins = el.querySelector('[data-act="install"]');
    if (ins) ins.onclick = function () { U.install(); };
    const rs = el.querySelector('[data-act="reset"]');
    if (rs) rs.onclick = function () { V.confirm('Скинути демо?', 'Увесь прогрес буде видалено.', 'Скинути').then(function (ok) { if (ok) C.reset(); }); };
    if (C.cloud) C.cloud.bindProfile(el);
  }

  // Трофеї сезонів і зала слави — лишаються після щомісячного скидання
  function hallHtml() {
    const tr = C.trophies().slice().reverse();
    const seasons = C.state.seasons.slice().reverse().slice(0, 12);
    return '<div class="kl-h">Трофеї сезонів <span>' + tr.length + '</span></div>' +
      (tr.length ? '<div class="kl-trophies">' + tr.map(function (t) { return '<div class="kl-trophy"><span>' + t.icon + '</span><b>' + esc(t.title) + '</b><small>' + esc(t.name) + '</small></div>'; }).join('') + '</div>'
        : '<div class="k-empty small">Трофеї дають у кінці сезону: перемога команди, Сатурн, топ-10.</div>') +
      '<div class="kl-h">Зала слави</div>' +
      (seasons.length ? '<div class="k-card k-card-tight"><div class="k-list">' + seasons.map(function (se) {
        const w = C.team(se.teams[0].id);
        return '<div class="k-row"><div class="k-row-main"><div class="k-row-title">' + esc(se.name) + '</div><div class="k-row-sub">Переможці: ' + esc(w ? w.name : '—') + (se.city ? ' · місто: ' + esc(se.city.stageName) : '') + '</div></div><b>#' + (se.myPlace || '—') + '</b></div>';
      }).join('') + '</div></div>' : '<div class="k-empty small">Перший сезон ще триває.</div>');
  }
  function shortPrize(r) {
    const p = C.PRIZES[r.prizeId];
    if (p && p.minutes) return '+' + p.minutes + ' хв перерви';
    return { exchange: 'Обмін досвідом', fixed_dayoff: 'Вихідний без змін', no_late: 'Без змін до 20:00', title: 'Команда місяця' }[r.prizeId] || r.title;
  }
  function srcShort(s) { return { team: 'Команда', city: 'Місто', auction: 'Аукціон', shop: 'Аукціон', department: 'Відділ' }[s] || 'Приз'; }


  /* ==========================================================
     Подарувати Point колезі (ліміти — Colony.giftRules, задає адмін)
     ========================================================== */
  const GIFT_AMOUNTS = [10, 20, 50, 100];
  const GIFT_NOTES = ['Дякую за допомогу!', 'Ти молодець 💪', 'На каву ☕', 'Так тримати!'];
  function openGift(toId) {
    const rules = C.giftRules();
    if (!rules.on) { V.toast('Подарунки зараз вимкнено'); return; }
    const me = C.me();
    const g = { to: toId && toId !== 'me' && !C.canGiftTo('me', toId) ? toId : null, amount: 0, note: '', q: '', team: rules.team ? me.team : me.team, all: false };
    const m = V.modal({ title: 'Подарувати Point', body: '<div class="kl-gift" id="kl-gift"></div>', actions: [] });
    const host = m.el.querySelector('#kl-gift');
    function stats() { return C.giftStats('me', g.to); }
    function maxAmount() { const st = stats(); return Math.max(0, Math.min(st.dayLeft, st.inLeft, C.available('me'))); }
    function people() {
      const q = g.q.trim().toLowerCase();
      return C.OPERATORS.filter(function (o) {
        if (o.id === 'me' || o.gone) return false;
        if ((rules.team || !g.all) && o.team !== me.team) return false;
        return !q || o.name.toLowerCase().indexOf(q) >= 0;
      }).sort(function (a, b) { return a.name.localeCompare(b.name, 'uk'); });
    }
    function renderPick() {
      const list = people();
      host.innerHTML =
        '<input class="kl-gift-q" type="search" placeholder="Пошук за імʼям" aria-label="Пошук колеги" value="' + esc(g.q) + '">' +
        (rules.team ? '<div class="small k-muted">Дарувати можна лише своїй команді.</div>' :
          '<div class="k-filters kl-gift-scope"><button class="k-filter" type="button" data-scope="team" aria-pressed="' + !g.all + '">Моя команда</button><button class="k-filter" type="button" data-scope="all" aria-pressed="' + g.all + '">Усі команди</button></div>') +
        '<div class="kl-gift-list">' + (list.length ? list.map(function (o) {
          return '<button class="kl-gift-op" type="button" data-to="' + o.id + '">' + C.art.framed(o, 40) +
            '<span class="kl-gift-op-main"><b>' + esc(o.name) + '</b><small>' + esc(C.team(o.team).name) + '</small></span>' + I('chevronR', 18) + '</button>';
        }).join('') : '<div class="k-empty">Нікого не знайдено</div>') + '</div>';
      const q = host.querySelector('.kl-gift-q');
      q.oninput = function () { g.q = q.value; const pos = q.selectionStart; renderPick(); const n = host.querySelector('.kl-gift-q'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { /* ignore */ } };
      host.querySelectorAll('[data-scope]').forEach(function (b) { b.onclick = function () { g.all = b.dataset.scope === 'all'; renderPick(); }; });
      host.querySelectorAll('[data-to]').forEach(function (b) { b.onclick = function () { g.to = b.dataset.to; g.amount = 0; U.haptic(6); render(); }; });
    }
    function renderAmount() {
      const to = C.op(g.to);
      const st = stats();
      const max = maxAmount();
      if (!g.amount) g.amount = Math.min(max, Math.max(rules.min, 20));
      const can = max >= rules.min;
      host.innerHTML =
        '<div class="kl-gift-to">' + C.art.framed(to, 56) + '<div><b>' + esc(to.name) + '</b><small>' + esc(C.team(to.team).name) + '</small></div>' +
          (toId ? '' : '<button class="k-link" type="button" data-act="back">Змінити</button>') + '</div>' +
        (can
          ? '<div class="kl-gift-amt"><button class="mg-step-btn" type="button" data-d="-10" aria-label="Менше">' + I('minus', 22) + '</button>' +
              '<b class="kl-gift-val"><span class="k-coin">К</span><span data-val>' + V.fmt(g.amount) + '</span></b>' +
              '<button class="mg-step-btn is-plus" type="button" data-d="10" aria-label="Більше">' + I('plus', 22) + '</button></div>' +
            '<div class="mg-chips kl-gift-chips">' + GIFT_AMOUNTS.filter(function (a) { return a >= rules.min && a <= max; }).map(function (a) {
              return '<button class="mg-chip-btn" type="button" data-amt="' + a + '" aria-pressed="' + (g.amount === a) + '">' + a + '</button>';
            }).join('') + '</div>' +
            '<div class="mg-sec">Побажання · необовʼязково</div>' +
            '<div class="mg-chips">' + GIFT_NOTES.map(function (n) { return '<button class="mg-chip-btn" type="button" data-note="' + esc(n) + '" aria-pressed="' + (g.note === n) + '">' + esc(n) + '</button>'; }).join('') + '</div>'
          : '<div class="k-empty">' + esc(C.available('me') < rules.min ? 'Не вистачає вільних Point' : st.dayLeft < rules.min ? 'Ліміт на сьогодні вичерпано' : 'Цій людині вже досить подарунків цього місяця') + '</div>') +
        '<div class="kl-gift-lim small">Сьогодні можна подарувати ще <b>' + V.fmt(st.dayLeft) + '</b> · ' + esc(to.first) + ' може отримати ще <b>' + V.fmt(st.inLeft) + '</b> цього місяця · у вас <b>' + V.fmt(C.available('me')) + '</b></div>' +
        '<div class="kl-gift-acts"><button class="k-btn k-btn-ghost" type="button" data-act="cancel">Скасувати</button>' +
          '<button class="k-btn k-btn-primary" type="button" data-act="send"' + (can ? '' : ' disabled') + '>' + I('gift', 18) + 'Подарувати</button></div>';
      const back = host.querySelector('[data-act="back"]');
      if (back) back.onclick = function () { g.to = null; render(); };
      host.querySelectorAll('[data-d]').forEach(function (b) {
        b.onclick = function () { g.amount = Math.max(rules.min, Math.min(max, g.amount + Number(b.dataset.d))); U.haptic(5); renderAmount(); };
      });
      host.querySelectorAll('[data-amt]').forEach(function (b) { b.onclick = function () { g.amount = Number(b.dataset.amt); renderAmount(); }; });
      host.querySelectorAll('[data-note]').forEach(function (b) { b.onclick = function () { g.note = g.note === b.dataset.note ? '' : b.dataset.note; renderAmount(); }; });
      host.querySelector('[data-act="cancel"]').onclick = function () { m.close(); };
      host.querySelector('[data-act="send"]').onclick = function () {
        const res = C.giftCoins('me', g.to, g.amount, g.note);
        if (!res.ok) { V.toast(esc(res.error), 'danger'); G.sfx('error'); return; }
        m.close();
        G.sfx('coins'); U.haptic([10, 30, 10]);
        V.toast('🎁 ' + esc(to.first) + ' отримає ' + V.fmt(res.gift.amount) + ' Point', 'success');
        try { V.confetti(40); } catch (e) { /* ignore */ }
      };
    }
    function render() { if (g.to) renderAmount(); else renderPick(); }
    render();
  }

  /* ==========================================================
     «Твій сезон» — підсумок після скидання (1-го числа о 18:30)
     ========================================================== */
  function showRecap(se) {
    if (!se) return;
    const team = se.teams.find(function (x) { return x.id === C.MY_TEAM; });
    const cell = function (lbl, val, sub) { return '<div class="kl-recap-cell"><span>' + lbl + '</span><b>' + val + '</b><small>' + sub + '</small></div>'; };
    const tr = (se.trophies || []).map(function (t) { return '<div class="kl-trophy"><span>' + t.icon + '</span><b>' + esc(t.title) + '</b></div>'; }).join('');
    V.modal({
      title: 'Твій сезон',
      body:
        '<div class="kl-recap">' +
          '<div class="kl-recap-head"><div class="g-rays"></div><span class="kl-recap-ico">🏁</span><b>' + esc(se.name) + '</b><small>сезон завершено</small></div>' +
          '<div class="kl-recap-grid">' +
            cell('Місце', '#' + se.myPlace, 'у сезоні') +
            cell('Зароблено', V.fmt(se.myEarned || 0), 'Point') +
            cell('Команда', team ? '#' + team.place : '—', team ? Math.floor(team.pct) + '% мети' : '') +
            cell('Місто ' + (se.city ? se.city.icon : ''), se.city ? esc(se.city.stageName) : '—', se.city && se.city.reward ? 'нагорода: ' + esc(C.PRIZES[se.city.reward].title.replace(' до перерви', '')) : 'стадія') +
          '</div>' +
          (tr ? '<div class="kl-h">Трофеї</div><div class="kl-trophies">' + tr + '</div>' : '') +
          '<p class="small k-muted">' + (se.myBurned ? 'Невитрачені ' + V.fmt(se.myBurned) + ' Point згоріли. ' : '') +
            'Новий сезон: усі починають з нуля — Point, бали, серії, місто й експедиція. Рівень, рамки й трофеї лишаються з вами.</p>' +
        '</div>',
      actions: [{ label: 'Почати новий сезон 🚀', kind: 'primary' }],
    });
    G.sfx('levelup');
    try { V.confetti(80); } catch (e) { /* ignore */ }
  }

  /* ---------- Висота шапки для липких елементів модулів: var(--k-header-h) ---------- */
  function syncHeaderH() { document.documentElement.style.setProperty('--k-header-h', Math.round(header.getBoundingClientRect().height) + 'px'); }
  if (window.ResizeObserver) new ResizeObserver(syncHeaderH).observe(header);
  window.addEventListener('resize', syncHeaderH);

  /* ---------- Старт ---------- */
  G.splash();
  renderHeader(true);
  syncHeaderH();
  renderDemo();
  const initial = location.hash.slice(1) || (C.role() === 'manager' ? 'manager' : 'home');
  openTab(initial);
  if (C.role() === 'operator') setTimeout(maybeShowPending, 300);
  if (boot.fresh && !C.isDept()) setTimeout(function () { V.toast('👋 Демо: ранок вівторка. Керівник ще не вніс дані за понеділок.'); }, 1600);

  // Публічні хелпери оболонки для модулів
  C.openTab = openTab;
  C.maybeShowPending = maybeShowPending;
  // Спільний відділ: дані оновились з сервера — перемалювати шапку, меню й відкритий розділ
  C.refreshView = function () {
    renderHeader(true);
    renderTabbar();
    const v = C.views.find(function (x) { return x.id === active; });
    if (v && !canOpen(v)) { openTab(C.role() === 'manager' ? 'manager' : 'home'); return; }
    if (v && v.show) { try { v.show(); } catch (e) { console.error(e); } }
  };
  C.notifyEntered = afterEntered;
  C.openWallet = openWallet;
  C.openFeed = openFeed;
  C.openDemo = openDemo;
  C.openProfile = openProfile;
  C.openGift = openGift;
  C.hudTarget = hudPts;

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const regSW = function () { navigator.serviceWorker.register('sw.js').catch(function () { /* ignore */ }); };
    if (document.readyState === 'complete') regSW(); else window.addEventListener('load', regSW); // після входу 'load' уже міг минути
  }
});
