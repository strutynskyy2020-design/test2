/* ==========================================================
   VPDK BONUS 2.0 («Колонія») — кабінет керівника (роль manager). Три вкладки:
     manager       «Внесення» — видачі команди за вчора: рядок у 2 поверхи ([портрет · ПІБ · %] над
                   [Вихідний · − N +]), живий %, «Демо-дані», «З Excel», панель «Заповнено N з 14 · Зберегти»,
                   після збереження — «Готово ✅» і «Виправити» (останній внесений день).
     mgr-requests  «Запити»   — погодження призів: фільтри, картки «Погодити» / «✕», «Погодити всі», історія.
     mgr-team      «Команда»  — результат команди, список як LeaderBoard, картка оператора з подякою і «Point ±»,
                   склад команди (новачки, звільнення, переведення, відпустки), «Прогрес ±» (адмін),
                   оголошення команді, звіт CSV.
   Права: Colony.can('enter' | 'requests' | 'team' | 'points' | 'roster' | 'progress'). Заступник бачить лише
   «Внесення» і «Запити». Табло «Внесення команд», нагадування, пропущені дні, виправлення будь-якого дня сезону.
   Перерви-призи погоджуються з датою використання (ліміт хвилин на день — налаштування «Призи»).
   Портрети людей — Colony.art.framed (рамка за рівнем); картинки призів — Colony.art.prize, якщо є (інакше емодзі).
   Префікс класів: mg-.
   Стан: Colony.mod('manager') = {
     v: 2,
     drafts: { date: { n: {opId: число}, off: {opId: true}, proj: '' } },  — чернетка (лише «вчора»)
     amend:  { date, n, off, proj } | null,                                  — чернетка виправлення
     log:    { date: { at, proj, amendedAt } },                              — коли вносив керівник
     kudos:  { d: демо-дата, n: подяк сьогодні, ids: [opId] },
     reqFilter: 'all' | 'break' | 'exchange' | 'schedule' }
   Форму внесення НЕ перемальовуємо на 'change' — лише % у рядках, норму й лічильник.
   ========================================================== */
(function () {
  'use strict';
  const V = window.VPDK;
  const C = window.Colony;
  const esc = V.esc;
  function I(name, size) { return C.ui && C.ui.icon ? C.ui.icon(name, size) : ''; }
  function haptic(p) { try { if (C.ui && C.ui.haptic) C.ui.haptic(p); } catch (e) { /* ignore */ } }
  function coin() { return C.ui && C.ui.coin ? C.ui.coin(true) : ''; }

  /* ---------- Константи ---------- */
  function kudosMax() { return C.cfg('kudos.max'); }      // подяк на день (налаштування «Бали»)
  function kudosPoint() { return C.cfg('kudos.point'); }  // Point за подяку
  const LOW_EFF = 0.8;      // нижче — «Підтримати»
  const SOURCES = { team: 'Команда', city: 'Місто', auction: 'Аукціон', shop: 'Магазин', department: 'Відділ' };
  const KINDS = [
    { id: 'all', label: 'Всі' },
    { id: 'break', label: 'Перерви' },
    { id: 'exchange', label: 'Обмін' },
    { id: 'schedule', label: 'Графік' },
  ];
  const TIPS = [
    'Послухайте разом 2–3 дзвінки й знайдіть одну річ, яку можна покращити вже завтра.',
    'Запропонуйте обмін досвідом — пів зміни поруч із сильним колегою.',
    'Почніть із похвали за вдалий дзвінок — впевненість повертає темп.',
    'Запитайте, що заважає: графік, техніка чи складні клієнти.',
    'Домовтеся про маленьку ціль на завтра: +1 видача.',
  ];
  const ANN_TEMPLATES = [
    'Завтра пік дзвінків з 10:00 — тримаймося разом 💪',
    'Дякую всім за тиждень! Ми ближче до мети 🚀',
    'Графік перерв на завтра оновлено — перевірте свої слоти',
  ];
  const DECLINE_REASONS = ['Пік дзвінків — перенесемо', 'Графік цього тижня щільний', 'Обговоримо особисто'];
  // латиниця, схожа на кирилицю (часта помилка при копіюванні з Excel)
  const LAT = { a: 'а', e: 'е', o: 'о', p: 'р', c: 'с', x: 'х', i: 'і', y: 'у', k: 'к' };
  const OFF_RE = /^(в|в\.|вих|вих\.|вихідн|вихідний|вихідна|відпустка|лікарняний|off|x|х|-|—|–)$/;

  /* ---------- Стан модуля (сумісний зі старими збереженнями) ---------- */
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function M() {
    const m = C.mod('manager', function () { return { v: 2, drafts: {}, log: {}, kudos: null, amend: null, late: null, reqFilter: 'all' }; });
    if (m.late && (!isObj(m.late) || typeof m.late.date !== 'string')) m.late = null;
    if (!isObj(m.drafts)) m.drafts = {};
    if (!isObj(m.log)) m.log = {};
    if (!isObj(m.kudos)) m.kudos = { d: '', n: 0, ids: [] };
    if (!Array.isArray(m.kudos.ids)) m.kudos.ids = [];
    if (typeof m.kudos.n !== 'number' || !isFinite(m.kudos.n)) m.kudos.n = 0;
    if (m.amend && (!isObj(m.amend) || typeof m.amend.date !== 'string')) m.amend = null;
    if (!KINDS.some(function (k) { return k.id === m.reqFilter; })) m.reqFilter = 'all';
    if (m.v !== 2) m.v = 2;
    return m;
  }
  function normDraft(d) {
    if (!isObj(d.n)) d.n = {};
    if (!isObj(d.off)) d.off = {};
    d.proj = d.proj == null ? '' : String(d.proj).slice(0, 6);
    return d;
  }
  // Змінити вже внесене (спільний відділ): форма з тими самими числами
  function draftFromTeamDay(date) {
    const t = C.teamDay(date, entryTeam());
    const d = { n: {}, off: {}, proj: t && t.proj ? String(t.proj) : '' };
    if (t) Object.keys(t.values).forEach(function (id) { if (t.values[id] == null) d.off[id] = true; else d.n[id] = t.values[id]; });
    M().drafts[date] = d;
    return d;
  }
  function draftFor(date) {
    const m = M();
    if (!isObj(m.drafts[date])) {
      const off = {};
      members().forEach(function (op) { if (C.absenceOf(op.id, date) || op.staff) off[op.id] = true; }); // відпустка / лікарняний; керівник — зазвичай без видач
      m.drafts[date] = { n: {}, off: off, proj: '' };
    }
    return normDraft(m.drafts[date]);
  }
  // Чернетка потрібна лише для ще не внесеного «вчора»
  function pruneDrafts() {
    const m = M();
    const y = C.yesterday();
    Object.keys(m.drafts).forEach(function (d) { if (d !== y || C.isEntered(d)) delete m.drafts[d]; });
    const keys = Object.keys(m.log).sort();
    while (keys.length > 60) delete m.log[keys.shift()];
  }
  let saveTimer = null;
  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () { saveTimer = null; C.save(); }, 400);
  }
  function flushSave() { if (!saveTimer) return; clearTimeout(saveTimer); saveTimer = null; C.save(); }
  function cancelSave() { if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; } }

  /* ---------- Допоміжне ---------- */
  function lastName(op) { return op.name.split(' ').slice(1).join(' '); }
  let membersCache = null, membersTeam = null;
  // Спільний відділ: адмін може вносити за будь-яку команду (вибір над формою)
  function entryTeam() { return C.isDept() && E.team && C.rights() === 'admin' && C.team(E.team) ? E.team : C.MY_TEAM; }
  function members() {
    if (membersTeam !== entryTeam()) { membersCache = null; membersTeam = entryTeam(); }
    if (!membersCache) {
      membersCache = C.teamMembers(entryTeam()).slice().sort(function (a, b) {
        return lastName(a).localeCompare(lastName(b), 'uk') || a.first.localeCompare(b.first, 'uk');
      });
    }
    return membersCache;
  }
  function fullLF(op) { return lastName(op) + ' ' + op.first; }
  function shortLF(op) { return lastName(op) + ' ' + op.first.charAt(0) + '.'; }
  function pl(n, a, b, c) { return V.plural(n, a, b, c); }
  function vid(n) { return pl(n, 'видача', 'видачі', 'видач'); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(ts) { const d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function shortDate(d) { return d.slice(8) + '.' + d.slice(5, 7); }
  function tone(eff) { return eff >= 1 ? 'ok' : 'low'; }
  function pctChip(eff) { return '<span class="mg-pct is-' + tone(eff) + '">' + C.pct(eff) + '</span>'; }
  function opHist(id) { const s = C.opState(id); return s && Array.isArray(s.hist) ? s.hist : []; }
  function setHtml(host, html) {
    if (!host || host._mgHtml === html) return;
    host.innerHTML = html;
    host._mgHtml = html;
  }
  // Портрет у рамці за рівнем (Colony.art.framed); запасний варіант — емодзі в колі
  function frame(op, size, opts) {
    try { if (op && C.art && typeof C.art.framed === 'function') { const h = C.art.framed(op, size, opts); if (h) return h; } } catch (e) { /* fallback */ }
    return '<span class="mg-ava-fb" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.5) + 'px" aria-hidden="true">' + (op ? op.avatar : '👤') + '</span>';
  }
  // Картинка призу (Colony.art.prize, якщо є), інакше — емодзі призу
  function prizePic(r, size) {
    try {
      if (r && C.art && typeof C.art.prize === 'function') {
        const h = C.art.prize(r.prizeId, size);
        if (h && typeof h === 'string') return '<span class="mg-prize-art" style="width:' + size + 'px;height:' + size + 'px" aria-hidden="true">' + h + '</span>';
      }
    } catch (e) { /* fallback */ }
    return '<span class="mg-prize-emo" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.5) + 'px" aria-hidden="true">' + ((r && r.icon) || '🎁') + '</span>';
  }
  // Три колонки як «Мої проекційні»: [{ lbl, val (HTML), sub, tone }]
  function cols(items) {
    return '<div class="mg-cols">' + items.map(function (it) {
      return '<div class="mg-col"><div class="mg-col-lbl">' + esc(it.lbl) + '</div>' +
        '<div class="mg-col-val' + (it.tone ? ' is-' + it.tone : '') + '">' + it.val + '</div>' +
        '<div class="mg-col-sub">' + esc(it.sub || '') + '</div></div>';
    }).join('') + '</div>';
  }
  function sourceLabel(r) { return SOURCES[r.source] || 'Інше'; }
  function go(id) { if (typeof C.openTab === 'function') C.openTab(id); }

  // Значення в чернетці: число | null (вихідний) | undefined (не заповнено)
  function valueOf(d, id) {
    if (d.off[id]) return null;
    const n = d.n[id];
    return typeof n === 'number' && isFinite(n) ? n : undefined;
  }
  // overrides для Colony.previewDay / enterDay. preview: незаповнених не рахуємо в норму (null).
  function overridesOf(d, preview) {
    const o = {};
    members().forEach(function (op) {
      const v = valueOf(d, op.id);
      if (v !== undefined) o[op.id] = v;
      else if (preview) o[op.id] = null;
    });
    return o;
  }
  function parseProj(s) {
    const t = String(s == null ? '' : s).trim().replace(',', '.');
    if (!/^\d{0,2}(\.\d*)?$/.test(t)) return 0;
    const x = parseFloat(t);
    return x > 0 && x < 100 ? Math.round(x * 10) / 10 : 0;
  }
  function fmtProj(n) { return String(Math.round(n * 10) / 10).replace('.', ','); }
  // Підсумки дня для МОЄЇ команди (запис дня або previewDay)
  function dayStats(rec) {
    const s = { total: 0, worked: 0, off: 0, issues: 0, effSum: 0, pts: 0, coins: 0, avgEff: 0 };
    const en = (rec && rec.entries) || {};
    members().forEach(function (op) {
      s.total++;
      const e = en[op.id];
      if (!e) { s.off++; return; }
      s.worked++; s.issues += e.i || 0; s.effSum += e.eff || 0; s.pts += e.pts || 0; s.coins += e.coins || 0;
    });
    s.avgEff = s.worked ? s.effSum / s.worked : 0;
    return s;
  }
  function statusText(rec) {
    const log = M().log[rec.date];
    if (rec.by === 'auto') return 'Внесено (демо)';
    if (rec.by === 'seed') return 'Архів (демо)';
    if (log && log.at) return 'Внесено о ' + hhmm(log.at);
    return 'Внесено';
  }
  function normSub(rec) {
    return rec.norm !== rec.normAuto ? 'проекція · середнє ' + C.fmt1(rec.normAuto) : 'середнє по всіх';
  }
  function teamInfo() {
    const rk = C.teamRanking();
    const mine = rk.find(function (r) { return r.team.id === C.MY_TEAM; });
    return { pct: C.teamPct(C.MY_TEAM), place: mine ? mine.place : 0, teams: rk.length };
  }
  function pendingReqs() {
    return C.requests({ team: C.MY_TEAM, status: 'pending' });
  }

  /* ---------- Реєстр вкладок модуля і відкладені перемальовування ---------- */
  const VW = {};
  function viewDef(id, render) { VW[id] = { id: id, el: null, vis: false, dirty: false, render: render }; }
  let flushTimer = null;
  function queue(id) {
    const v = VW[id];
    if (!v || !v.el) return;
    v.dirty = true;
    if (v.vis && !flushTimer) flushTimer = setTimeout(flush, 0);
  }
  function queueAll() { Object.keys(VW).forEach(queue); }
  function flush() {
    flushTimer = null;
    Object.keys(VW).forEach(function (k) {
      const v = VW[k];
      if (!v.el || !v.vis || !v.dirty) return;
      renderView(k);
    });
  }
  function renderView(id) {
    const v = VW[id];
    if (!v || !v.el) return;
    v.dirty = false;
    try { v.render(v.el); } catch (e) { console.error('[manager] render', id, e); }
  }
  function mountView(id, el) { const v = VW[id]; v.el = el; el.classList.add('mg-view'); v.vis = true; renderView(id); }
  function showView(id) { VW[id].vis = true; renderView(id); }
  function hideView(id) { VW[id].vis = false; }

  /* ==========================================================
     1. ВНЕСЕННЯ ВИДАЧ ЗА ВЧОРА
     ========================================================== */
  const E = { form: null, showErrors: false, justSaved: null };


  /* ==========================================================
     1. НАРАХУВАННЯ БАЛІВ — понеділок, середа, пʼятниця
     Керівник пише готове число балів кожному (без норми, відсотків і проекції).
     Не встиг у свій день — вносить пізніше, поки триває сезон. Кожна команда — окремо, одразу.
     Внести ще раз = виправити (Point перераховуються).
     ========================================================== */
  const PE = { slot: null, edit: null, key: null, vals: {}, showErr: false };
  const WD_SHORT = ['нд', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
  function peSlot() {
    const all = C.slots(), pend = C.pendingSlots(entryTeam());
    if (PE.slot && all.indexOf(PE.slot) >= 0) return PE.slot;
    return pend.length ? pend[pend.length - 1] : (all[all.length - 1] || null);
  }
  function peInit(slot) {
    const key = slot + '|' + entryTeam();
    if (PE.key === key) return;
    PE.key = key; PE.vals = {}; PE.showErr = false;
    const rec = C.day(slot);
    members().forEach(function (op) {
      const e = rec && rec.entries ? rec.entries[op.id] : undefined;
      if (e) PE.vals[op.id] = e.pts;
      else if (e === null && C.slotDone(slot, entryTeam())) PE.vals[op.id] = null;     // уже вносили — «без балів»
      else if (op.staff || C.absenceOf(op.id, slot)) PE.vals[op.id] = null;           // керівник / відпустка
    });
  }
  function peSum() {
    let sum = 0, n = 0, filled = 0;
    members().forEach(function (op) {
      const v = PE.vals[op.id];
      if (v !== undefined) filled++;
      if (v > 0) { sum += v; n++; }
    });
    return { sum: sum, n: n, filled: filled, total: members().length };
  }
  function slotsHtml(slot) {
    const all = C.slots();
    const pend = C.pendingSlots(entryTeam());
    const rs = C.seasonReset();
    return '<div class="k-section"><div class="k-card mg-slots"><div class="mg-board-head"><b>Дні нарахувань</b><span>' +
        (pend.length ? 'не внесено: ' + pend.length : 'усе внесено') + '</span></div>' +
      (all.length ? '<div class="mg-slot-row">' + all.map(function (d) {
        const done = C.slotDone(d, entryTeam());
        return '<button class="mg-slot' + (done ? ' is-done' : ' is-wait') + (d === slot ? ' is-on' : '') + '" type="button" data-pslot="' + d + '" aria-pressed="' + (d === slot) + '">' +
          '<b>' + WD_SHORT[C.weekday(d)] + '</b><small>' + shortDate(d) + '</small><i aria-hidden="true">' + (done ? '✓' : '•') + '</i></button>';
      }).join('') + '</div>' : '') +
      '<div class="mg-board-note">Бали вносяться в понеділок, середу й пʼятницю. Не встигли — внесіть пізніше, до кінця сезону (' +
        esc(C.fmtDate(rs.date, { weekday: false })) + ' о ' + esc(rs.time) + ').</div></div></div>';
  }
  function peBoardHtml(slot) {
    const st = C.slotStatus(slot);
    if (st.length < 2) return '';
    const n = st.filter(function (x) { return x.done; }).length;
    return '<div class="k-section"><div class="k-card mg-board"><div class="mg-board-head"><b>Команди за ' + esc(shortDate(slot)) + '</b><span>' + n + ' з ' + st.length + '</span></div>' +
      '<div class="mg-board-row">' + st.map(function (x) {
        return '<span class="mg-bchip' + (x.done ? ' is-done' : '') + (x.team === entryTeam() ? ' is-mine' : '') + '"><b>' + esc(C.team(x.team).name) + '</b><small>' + (x.done ? (x.at ? hhmm(x.at) : '✓') : 'чекаємо') + '</small></span>';
      }).join('') + '</div>' +
      '<div class="mg-board-note">Кожна команда вносить свої бали — чекати інших не треба, Point нараховуються одразу.</div>' +
      (C.rights() === 'admin' && n < st.length ? '<button class="k-btn k-btn-ghost k-btn-sm mg-board-btn" type="button" data-act="remind" data-teams="' +
        esc(st.filter(function (x) { return !x.done; }).map(function (x) { return C.team(x.team).name; }).join(', ')) + '">' + I('bell', 16) + 'Нагадати</button>' : '') +
    '</div></div>';
  }
  function peRowHtml(op) {
    const v = PE.vals[op.id];
    const off = v === null;
    const err = PE.showErr && v === undefined;
    return '<div class="mg-row' + (off ? ' is-off' : '') + (err ? ' is-err' : '') + '" role="listitem" data-prow="' + op.id + '">' +
      '<div class="mg-row-l1">' + frame(op, 40) +
        '<div class="mg-row-name"><b>' + esc(lastName(op)) + '</b> ' + esc(op.first) + (op.staff ? ' <small class="mg-tag">керівник</small>' : '') + absTag(op) + '</div>' +
        '<span class="mg-pct' + (v > 0 ? ' is-ok' : ' is-empty') + '" data-ppts>' + (v > 0 ? '+' + V.fmt(v) : off ? '—' : '') + '</span></div>' +
      '<div class="mg-row-l2">' +
        '<button class="mg-off" type="button" data-poff="' + op.id + '" aria-pressed="' + off + '" aria-label="Без балів: ' + esc(op.name) + '">Без балів</button>' +
        '<div class="mg-step">' +
          '<button class="mg-step-btn" type="button" data-pstep="-10" data-id="' + op.id + '" aria-label="−10: ' + esc(op.name) + '"' + (off ? ' disabled' : '') + '>' + I('minus', 22) + '</button>' +
          '<input class="mg-inp mg-pinp" data-pid="' + op.id + '" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" enterkeyhint="next" ' +
            'aria-label="Бали: ' + esc(op.name) + '" value="' + (v > 0 ? v : '') + '"' + (off ? ' disabled' : '') + '>' +
          '<button class="mg-step-btn is-plus" type="button" data-pstep="10" data-id="' + op.id + '" aria-label="+10: ' + esc(op.name) + '"' + (off ? ' disabled' : '') + '>' + I('plus', 22) + '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }
  function peBarText() {
    const t = peSum();
    return 'Заповнено ' + t.filled + ' з ' + t.total + ' · разом <b>' + V.fmt(t.sum) + '</b> ' + pl(t.sum, 'бал', 'бали', 'балів');
  }
  function peDoneHtml(slot) {
    const rec = C.day(slot);
    const info = C.slotInfo(slot, entryTeam());
    const rows = members().map(function (op) { const e = rec && rec.entries ? rec.entries[op.id] : null; return { op: op, pts: e ? e.pts : 0 }; })
      .sort(function (a, b) { return b.pts - a.pts; });
    let sum = 0, n = 0;
    rows.forEach(function (r) { if (r.pts > 0) { sum += r.pts; n++; } });
    const pend = pendingReqs().length;
    return '<div class="k-section"><div class="k-card k-card-violet mg-pc mg-done">' +
        '<div class="mg-pc-head"><span class="mg-pc-ico">' + I('check', 28) + '</span>' +
          '<div class="mg-pc-txt"><div class="mg-pc-title">Нараховано</div><div class="mg-pc-sub">' + esc(C.team(entryTeam()).name) + ' · ' + V.fmt(sum) + ' ' + pl(sum, 'бал', 'бали', 'балів') + ' · ' + n + ' ' + pl(n, 'людина', 'людини', 'людей') +
            (info && info.by ? ' · ' + esc(info.by) + (info.at ? ', ' + hhmm(info.at) : '') : '') + '</div></div></div>' +
      '</div></div>' +
      '<div class="k-section"><div class="k-card k-card-tight"><div class="k-list">' + rows.map(function (r) {
        return '<div class="k-row">' + frame(r.op, 34) + '<div class="k-row-main"><div class="k-row-title">' + esc(r.op.name) + '</div></div>' +
          '<b class="mg-pts' + (r.pts ? '' : ' is-zero') + '">' + (r.pts ? '+' + V.fmt(r.pts) : '—') + '</b></div>';
      }).join('') + '</div></div></div>' +
      '<div class="k-section mg-actions">' +
        (pend ? '<button class="k-btn k-btn-primary k-btn-block" type="button" data-act="go-req">' + I('check', 20) + 'Погодити запити · ' + pend + '</button>' : '') +
        '<button class="k-btn k-btn-ghost k-btn-block" type="button" data-pact="edit">' + I('edit', 18) + 'Змінити бали за ' + esc(shortDate(slot)) + '</button>' +
      '</div>';
  }
  function renderPoints() {
    const v = VW.manager, el = v.el;
    if (!el) return;
    v.dirty = false;
    E.form = null;
    const team = C.team(entryTeam());
    const slot = peSlot();
    let html = teamPick() +
      '<div class="k-section mg-head"><div class="k-eyebrow">Нарахування балів · ' + esc(team ? team.name : '') + '</div>' +
      '<h1 class="k-page-title mg-title">' + (slot ? esc(C.fmtDate(slot)) : 'Днів ще не було') + '</h1></div>' + slotsHtml(slot);
    if (!slot) { el.innerHTML = html + '<div class="k-section"><div class="k-empty">У цьому сезоні ще не було понеділка, середи чи пʼятниці.</div></div>'; el._mgHtml = null; return; }
    if (C.slotDone(slot, entryTeam()) && PE.edit !== slot) { el.innerHTML = html + peBoardHtml(slot) + peDoneHtml(slot); el._mgHtml = null; return; }
    peInit(slot);
    E.rowDate = slot;
    const amend = C.slotDone(slot, entryTeam());
    html += peBoardHtml(slot) +
      '<div class="k-section mg-quick">' +
        (amend ? '<button class="k-btn k-btn-ghost k-btn-sm" type="button" data-pact="cancel">' + I('x', 16) + 'Скасувати</button>' : '') +
        (C.isDept() ? '' : '<button class="k-btn k-btn-ghost k-btn-sm" type="button" data-pact="demo">' + I('sparkle', 16) + 'Демо-бали</button>') +
        '<button class="k-btn k-btn-ghost k-btn-sm" type="button" data-pact="zero">Решті — без балів</button>' +
      '</div>' +
      '<div class="mg-list" role="list" aria-label="Бали за ' + esc(C.fmtDate(slot)) + '">' + members().map(peRowHtml).join('') + '</div>' +
      '<div class="mg-bar" id="mg-bar"><div class="mg-bar-info"><div class="mg-bar-count" data-pbar>' + peBarText() + '</div></div>' +
        '<button class="k-btn k-btn-primary mg-bar-btn" type="button" data-pact="save">' + (amend ? 'Зберегти' : 'Нарахувати') + '</button></div>';
    el.innerHTML = html;
    el._mgHtml = null;
  }
  function peSetRow(id) {
    const el = VW.manager.el;
    const row = el && el.querySelector('[data-prow="' + id + '"]');
    if (!row) return;
    const v = PE.vals[id], off = v === null;
    row.classList.toggle('is-off', off);
    row.classList.toggle('is-err', PE.showErr && v === undefined);
    const inp = row.querySelector('.mg-pinp');
    if (inp && document.activeElement !== inp) inp.value = v > 0 ? v : '';
    row.querySelectorAll('.mg-step-btn, .mg-pinp').forEach(function (b) { b.disabled = off; });
    const offb = row.querySelector('[data-poff]');
    if (offb) offb.setAttribute('aria-pressed', String(off));
    const pp = row.querySelector('[data-ppts]');
    if (pp) { pp.textContent = v > 0 ? '+' + V.fmt(v) : off ? '—' : ''; pp.className = 'mg-pct' + (v > 0 ? ' is-ok' : ' is-empty'); }
    const bar = el.querySelector('[data-pbar]');
    if (bar) bar.innerHTML = peBarText();
  }
  function peSubmit() {
    const slot = peSlot();
    if (!slot) return;
    const list = members();
    const empty = list.filter(function (op) { return PE.vals[op.id] === undefined; });
    if (empty.length) {
      PE.showErr = true;
      list.forEach(function (op) { peSetRow(op.id); });
      V.toast('Впишіть бали або «Без балів» для ' + empty.length + ' ' + pl(empty.length, 'людини', 'людей', 'людей') + ' (кнопка «Решті — без балів»)', 'danger', 4000);
      return;
    }
    const t = peSum();
    const big = list.filter(function (op) { return PE.vals[op.id] > 500; }).map(function (op) { return shortLF(op) + ' — ' + V.fmt(PE.vals[op.id]); });
    const amend = C.slotDone(slot, entryTeam());
    V.modal({
      title: (amend ? 'Змінити бали за ' : 'Нарахувати за ') + C.fmtDate(slot, { weekday: false }) + '?',
      body: '<div class="mg-sheet"><div class="mg-sheet-line">' + esc(C.team(entryTeam()).name) + ': <b>' + V.fmt(t.sum) + '</b> ' + pl(t.sum, 'бал', 'бали', 'балів') + ' · ' + t.n + ' ' + pl(t.n, 'людина', 'людини', 'людей') + '</div>' +
        (big.length ? '<div class="mg-warn">⚠️ Перевірте великі числа: ' + esc(big.join('; ')) + '</div>' : '') +
        '<p class="mg-lead">' + (amend ? 'Point перерахуються за новими числами.' : 'Оператори одразу отримають Point.') + '</p></div>',
      actions: [{ label: 'Назад', kind: 'ghost', value: false }, { label: amend ? 'Зберегти' : 'Нарахувати', kind: 'primary', value: true }],
      onClose: function (ok) {
        if (ok !== true) return;
        const vals = {};
        list.forEach(function (op) { vals[op.id] = PE.vals[op.id] > 0 ? PE.vals[op.id] : null; });
        const res = C.enterDay(slot, vals, 0, { team: entryTeam(), by: 'manager' });
        if (!res) { V.toast('Не вдалося зберегти — цей день уже не в поточному сезоні', 'danger'); renderEntry(); return; }
        PE.edit = null; PE.key = null; PE.slot = null;
        C.save();
        haptic([12, 40, 12]);
        V.toast('📥 ' + esc(C.team(entryTeam()).name) + ': ' + (amend ? 'бали змінено' : 'нараховано ' + V.fmt(t.sum) + ' ' + pl(t.sum, 'бал', 'бали', 'балів')), 'success', 3600);
        if (!amend) setTimeout(function () { try { V.confetti(50); } catch (e) { /* ignore */ } }, 250);
        renderEntry();
        try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* ignore */ }
      },
    });
  }
  function bindPoints(el) {
    el.addEventListener('click', function (e) {
      const t = e.target && e.target.closest ? e.target.closest('[data-pslot],[data-poff],[data-pstep],[data-pact]') : null;
      if (!t || !el.contains(t)) return;
      if (t.hasAttribute('data-pslot')) { PE.slot = t.getAttribute('data-pslot'); PE.edit = null; haptic(6); renderEntry(); return; }
      if (t.hasAttribute('data-poff')) { const id = t.getAttribute('data-poff'); PE.vals[id] = PE.vals[id] === null ? undefined : null; peSetRow(id); haptic(5); return; }
      if (t.hasAttribute('data-pstep')) {
        const id = t.getAttribute('data-id');
        const cur = PE.vals[id] > 0 ? PE.vals[id] : 0;
        const nv = Math.max(0, Math.min(C.ECON.ENTRY_MAX, cur + Number(t.getAttribute('data-pstep'))));
        PE.vals[id] = nv > 0 ? nv : undefined;
        peSetRow(id); haptic(4);
        return;
      }
      switch (t.getAttribute('data-pact')) {
        case 'save': haptic(10); peSubmit(); break;
        case 'edit': PE.edit = peSlot(); PE.key = null; haptic(6); renderEntry(); break;
        case 'cancel': PE.edit = null; PE.key = null; renderEntry(); break;
        case 'zero': members().forEach(function (op) { if (PE.vals[op.id] === undefined) { PE.vals[op.id] = null; peSetRow(op.id); } }); break;
        case 'demo': {
          const r = V.rng('demo-pts-' + peSlot() + Date.now());
          members().forEach(function (op) { if (!op.staff) PE.vals[op.id] = Math.round((40 + r() * 160) / 10) * 10; peSetRow(op.id); });
          break;
        }
        default: break;
      }
    });
    el.addEventListener('keydown', function (e) {
      const t = e.target;
      if (!t || !t.classList || !t.classList.contains('mg-pinp') || e.key !== 'Enter') return;
      e.preventDefault();
      const all = Array.prototype.slice.call(el.querySelectorAll('.mg-pinp:not([disabled])'));
      const nx = all[all.indexOf(t) + 1];
      if (nx) nx.focus(); else t.blur();
    });
    el.addEventListener('input', function (e) {
      const t = e.target;
      if (!t || !t.classList || !t.classList.contains('mg-pinp')) return;
      const id = t.getAttribute('data-pid');
      const digits = String(t.value || '').replace(/\D/g, '').slice(0, 4);
      if (digits !== t.value) t.value = digits;
      const n = digits === '' ? undefined : Math.min(C.ECON.ENTRY_MAX, Number(digits));
      PE.vals[id] = n > 0 ? n : (digits === '' ? undefined : null);
      peSetRow(id);
    });
  }


  /* ==========================================================
     1. БАЛИ З EXCEL
     Таблиця: перший рядок — дати, перший стовпчик — ПІБ, у клітинках — бали за день (4,94).
     Файл .xlsx (читаємо самі, без бібліотек) або «Вставити з Excel» (копіювати → вставити).
     Нараховуються лише дні, яких людині ще не було; бали × 10, активаторам × 0,65 × 10 (Адмін → Бали).
     ========================================================== */
  const IM = { parsed: null, picks: {}, amend: false, file: '' };
  function imIso(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }
  function imSerial(n) { return new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 86400000).toISOString().slice(0, 10); }
  function imYear(month) { const t = C.today(); let y = Number(t.slice(0, 4)); if (month > Number(t.slice(5, 7))) y -= 1; return y; }
  function imDate(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return v > 20000 && v < 80000 ? imSerial(v) : null;
    const t = String(v).trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
    if (m) return imIso(+m[1], +m[2], +m[3]);
    m = /^(\d{1,2})[.\/](\d{1,2})(?:[.\/](\d{2,4}))?\.?$/.exec(t);
    if (m) { let y = m[3] ? +m[3] : imYear(+m[2]); if (y < 100) y += 2000; if (+m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) return imIso(y, +m[2], +m[1]); }
    if (/^\d{5}(\.\d+)?$/.test(t)) return imSerial(parseFloat(t));
    return null;
  }
  function imNum(v) {
    if (v == null || v === '') return null;
    if (typeof v === 'number') return isFinite(v) ? v : null;
    const n = parseFloat(String(v).replace(/[\s ]/g, '').replace(',', '.'));
    return isFinite(n) ? n : null;
  }
  // Сітка (рядки × клітинки) → { dates, rows: [{ name, days: { date: бали } }] }
  function imTable(grid) {
    let hi = -1, cols = [];
    for (let r = 0; r < Math.min(grid.length, 8) && hi < 0; r++) {
      const row = grid[r] || [];
      const found = [];
      for (let c = 1; c < row.length; c++) { const d = imDate(row[c]); if (d) found.push({ c: c, d: d }); }
      if (found.length) { hi = r; cols = found; }
    }
    if (hi < 0) throw new Error('Не знайшли рядок з датами. Перший рядок — дати (1.11, 2.11…), перший стовпчик — ПІБ.');
    const rows = [];
    for (let r = hi + 1; r < grid.length; r++) {
      const row = grid[r] || [];
      const name = String(row[0] == null ? '' : row[0]).replace(/\s+/g, ' ').trim();
      if (!name || /^(разом|всього|итого|усього|total|сума)/i.test(name)) continue;
      const days = {};
      cols.forEach(function (x) { const n = imNum(row[x.c]); if (n != null && n > 0) days[x.d] = n; });
      rows.push({ name: name, days: days });
    }
    if (!rows.length) throw new Error('У таблиці немає рядків з ПІБ під датами');
    const dates = cols.map(function (x) { return x.d; }).filter(function (d, i, a) { return a.indexOf(d) === i; }).sort();
    return { dates: dates, rows: rows };
  }
  function imColIndex(ref) { let n = 0; for (let i = 0; i < ref.length; i++) n = n * 26 + (ref.charCodeAt(i) - 64); return n - 1; }
  // Мінімальне читання .xlsx: ZIP (центральний каталог) + XML першого аркуша
  async function readXlsx(file) {
    const buf = new Uint8Array(await file.arrayBuffer());
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
    if (eocd < 0) throw new Error('Це не файл .xlsx. У Excel: «Зберегти як» → «Книга Excel (.xlsx)».');
    const count = dv.getUint16(eocd + 10, true);
    let off = dv.getUint32(eocd + 16, true);
    const td = new TextDecoder();
    const files = {};
    for (let k = 0; k < count; k++) {
      if (dv.getUint32(off, true) !== 0x02014b50) break;
      const nlen = dv.getUint16(off + 28, true), xlen = dv.getUint16(off + 30, true), clen = dv.getUint16(off + 32, true);
      files[td.decode(buf.subarray(off + 46, off + 46 + nlen))] = { method: dv.getUint16(off + 10, true), csize: dv.getUint32(off + 20, true), local: dv.getUint32(off + 42, true) };
      off += 46 + nlen + xlen + clen;
    }
    async function text(name) {
      const f = files[name];
      if (!f) return null;
      const start = f.local + 30 + dv.getUint16(f.local + 26, true) + dv.getUint16(f.local + 28, true);
      const data = buf.subarray(start, start + f.csize);
      if (f.method === 0) return td.decode(data);
      if (f.method !== 8 || !window.DecompressionStream) throw new Error('Цей браузер не відкриває .xlsx — скористайтеся «Вставити з Excel».');
      return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    }
    const xml = function (x) { return new DOMParser().parseFromString(x, 'application/xml'); };
    const tags = function (node, tag) { return Array.prototype.slice.call(node.getElementsByTagName(tag)); };
    let sheetPath = 'xl/worksheets/sheet1.xml';
    try {
      const wb = xml(await text('xl/workbook.xml'));
      const sh = tags(wb, 'sheet')[0];
      const rid = sh && sh.getAttribute('r:id');
      const rels = xml(await text('xl/_rels/workbook.xml.rels'));
      tags(rels, 'Relationship').forEach(function (r) {
        if (r.getAttribute('Id') !== rid) return;
        const t = r.getAttribute('Target') || '';
        sheetPath = t.charAt(0) === '/' ? t.slice(1) : 'xl/' + t.replace(/^\.\//, '');
      });
    } catch (e) { /* перший аркуш за замовчуванням */ }
    const shared = [];
    const ss = await text('xl/sharedStrings.xml');
    if (ss) tags(xml(ss), 'si').forEach(function (si) { shared.push(tags(si, 't').map(function (t) { return t.textContent; }).join('')); });
    const sx = await text(sheetPath);
    if (!sx) throw new Error('У файлі не знайшли аркуша з даними');
    const grid = [];
    tags(xml(sx), 'row').forEach(function (row) {
      const ri = (Number(row.getAttribute('r')) || grid.length + 1) - 1;
      const arr = grid[ri] = [];
      tags(row, 'c').forEach(function (c, k) {
        const ref = (c.getAttribute('r') || '').replace(/\d+/g, '');
        const col = ref ? imColIndex(ref) : k;
        const t = c.getAttribute('t'), v = tags(c, 'v')[0];
        let val = null;
        if (t === 's') val = v ? shared[Number(v.textContent)] : null;
        else if (t === 'inlineStr') val = tags(c, 't').map(function (x) { return x.textContent; }).join('');
        else if (t === 'str' || t === 'e') val = v ? v.textContent : null;
        else if (t === 'b') val = v ? v.textContent === '1' : null;
        else val = v ? parseFloat(v.textContent) : null;
        arr[col] = val;
      });
    });
    for (let i = 0; i < grid.length; i++) if (!grid[i]) grid[i] = [];
    return grid;
  }
  function imAllowed(op) { return !!op && (C.rights() === 'admin' || op.team === entryTeam()); }
  // Хто в якому рядку: вибір вручну → збіг за ПІБ
  // Збіг лише за прізвищем не підставляємо сам — лише пропонуємо (у відділі бувають однофамільці)
  function imPick(i) {
    if (Object.prototype.hasOwnProperty.call(IM.picks, i)) return IM.picks[i] || '';
    const m = C.matchName(IM.parsed.rows[i].name);
    return m && m.how !== 'surname' ? m.op.id : '';
  }
  function imRows() {
    return IM.parsed.rows.map(function (r, i) {
      const id = imPick(i), op = id ? C.op(id) : null;
      const m = !op && !Object.prototype.hasOwnProperty.call(IM.picks, i) ? C.matchName(r.name) : null;
      return { i: i, name: r.name, days: r.days, op: op, ok: imAllowed(op), suggest: m && m.how === 'surname' ? m.op : null,
        how: !op ? 'none' : Object.prototype.hasOwnProperty.call(IM.picks, i) ? 'pick' : 'auto' };
    });
  }
  function imLoad(grid, label) {
    try {
      IM.parsed = imTable(grid);
      IM.picks = {}; IM.amend = false; IM.file = label || '';
      haptic(8);
    } catch (e) { V.toast('⚠️ ' + esc(e.message), 'danger', 5000); IM.parsed = null; }
    renderEntry();
  }
  function imPaste() {
    const m = V.modal({
      title: 'Вставити з Excel',
      body: '<p class="mg-lead">Виділіть у Excel таблицю разом із рядком дат і стовпчиком ПІБ, скопіюйте (Ctrl+C) і вставте сюди.</p>' +
        '<textarea class="mg-input mg-paste" rows="8" placeholder="Группа	01.11.2026	02.11.2026…&#10;Прізвище Імʼя	4,94	3,1…"></textarea>',
      actions: [{ label: 'Скасувати', kind: 'ghost' }, { label: 'Далі', kind: 'primary', value: 'ok', onClick: function (ov) {
        const t = ov.querySelector('textarea').value;
        if (!t.trim()) { V.toast('Вставте таблицю', 'danger'); return false; }
        setTimeout(function () { imLoad(t.replace(/\r/g, '').split('\n').map(function (l) { return l.split('\t'); }), 'вставлено з Excel'); }, 50);
        return true;
      } }],
    });
    setTimeout(function () { const ta = m.el.querySelector('textarea'); if (ta) ta.focus(); }, 250);
  }
  function imHistoryHtml() {
    const list = C.imports(C.rights() === 'admin' && !E.team ? null : entryTeam()).slice(0, 8);
    if (!list.length) return '';
    return '<div class="k-section"><div class="k-section-head"><h2>Останні нарахування</h2></div><div class="k-card k-card-tight"><div class="k-list">' + list.map(function (im) {
      const n = Object.keys(im.ops).length;
      const d = new Date(im.at);
      return '<div class="k-row"><span class="mg-req-ico is-sm" aria-hidden="true">📥</span><div class="k-row-main"><div class="k-row-title">За ' + esc(C.rangeText(im.dates)) +
        ' · ' + n + ' ' + pl(n, 'людина', 'людини', 'людей') + '</div><div class="k-row-sub">' + esc(im.teams.map(function (t) { return (C.team(t) || {}).name; }).join(', ')) + ' · ' + esc(im.by || '') +
        ' · ' + d.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' }) + ', ' + hhmm(im.at) + '</div></div><b class="mg-pts">+' + V.fmt(im.total) + '</b></div>';
    }).join('') + '</div></div></div>';
  }
  function imPreviewHtml() {
    const rows = imRows();
    const pv = C.previewImport(rows.filter(function (r) { return r.ok; }).map(function (r) { return { opId: r.op.id, days: r.days }; }), IM.amend);
    const byOp = {};
    pv.rows.forEach(function (r) { byOp[r.opId] = r; });
    const old = pv.oldDates;
    const anyOk = rows.some(function (r) { return r.ok; });
    const people = C.OPERATORS.filter(imAllowed).slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'uk'); });
    const unmatched = rows.filter(function (r) { return !r.op; }).length;
    const mult = C.cfg('points.importMult') || 10, am = C.cfg('points.activatorMult') || 0.65;
    return '<div class="k-section"><div class="k-card mg-imp">' +
      '<div class="mg-board-head"><b>' + esc(IM.file || 'Таблиця') + '</b><span>' + rows.length + ' ' + pl(rows.length, 'рядок', 'рядки', 'рядків') + '</span></div>' +
      '<div class="mg-imp-info">' +
        '<div>📅 У таблиці: <b>' + esc(C.rangeText(IM.parsed.dates)) + '</b></div>' +
        (!anyOk ? '<div>👆 Оберіть нижче, хто є хто — тоді покажемо, що нарахується</div>' :
          pv.newDates.length ? '<div>✅ Нараховуємо: <b>' + esc(C.rangeText(pv.newDates)) + '</b></div>' : '<div>✅ Нових днів немає — усе вже нараховано</div>') +
        (old.length ? '<div class="k-muted">⏭ Частину днів уже нараховано — їх пропускаємо (' + esc(C.rangeText(old)) + ')</div>' : '') +
        (pv.outside.length ? '<div class="k-muted">⏭ Інший сезон або майбутнє, пропускаємо: ' + esc(C.rangeText(pv.outside)) + '</div>' : '') +
        '<div class="k-muted">× ' + C.fmt1(mult) + ' · активаторам × ' + String(am).replace('.', ',') + ' × ' + C.fmt1(mult) + '</div>' +
      '</div>' +
      (unmatched ? '<div class="mg-warn">⚠️ Не впізнали ' + unmatched + ' ' + pl(unmatched, 'людину', 'людей', 'людей') + ' — оберіть зі списку (гра запамʼятає) або лишіть «не нараховувати».</div>' : '') +
      (pv.changedN ? '<label class="mg-imp-amend"><input type="checkbox" data-imamend' + (IM.amend ? ' checked' : '') + '> Виправити ' + pv.changedN + ' ' + pl(pv.changedN, 'значення', 'значення', 'значень') + ', які в таблиці відрізняються від нарахованого</label>' : '') +
      '</div></div>' +
      '<div class="k-section"><div class="k-card k-card-tight"><div class="k-list">' + rows.map(function (r) {
        const x = r.op ? byOp[r.op.id] : null;
        const sug = r.suggest && imAllowed(r.suggest) ? r.suggest : null;
        const sel = '<select class="mg-input mg-imp-sel" data-impick="' + r.i + '" aria-label="Хто це: ' + esc(r.name) + '"><option value="">— не нараховувати —</option>' +
          (sug ? '<option value="' + esc(sug.id) + '">Схоже: ' + esc(sug.name) + '</option>' : '') +
          people.map(function (o) { return '<option value="' + esc(o.id) + '"' + (r.op && r.op.id === o.id ? ' selected' : '') + '>' + esc(o.name) + (o.activator ? ' (активатор)' : '') + '</option>'; }).join('') + '</select>';
        const sub = !r.op ? (sug ? 'схоже на «' + esc(sug.name) + '» — підтвердіть у списку' : 'не впізнали') : !r.ok ? 'інша команда (' + esc((C.team(r.op.team) || {}).name || '') + ') — пропускаємо' :
          (x && x.newDays ? 'нових днів: ' + x.newDays : 'нових днів немає') + (x && x.skipDays ? ' · уже нараховано: ' + x.skipDays : '') +
          (x && x.changed && !IM.amend ? ' (у ' + x.changed + ' — в таблиці інші числа)' : x && x.changed ? ' · виправляємо: ' + x.changed : '');
        return '<div class="k-row mg-imp-row' + (!r.op ? ' is-warn' : !r.ok ? ' is-off' : '') + '">' + (r.op ? frame(r.op, 36) : '<span class="mg-imp-q" aria-hidden="true">?</span>') +
          '<div class="k-row-main"><div class="k-row-title">' + esc(r.name) + (r.op && r.op.activator ? ' <small class="mg-tag">активатор</small>' : '') + '</div>' +
          '<div class="k-row-sub">' + (r.op && r.how !== 'pick' && normEq(r.op.name, r.name) ? '' : r.op ? '→ ' + esc(r.op.name) + ' · ' : '') + sub + '</div>' +
          (!r.op || r.how === 'pick' ? sel : '') + '</div>' +
          '<b class="mg-pts' + (x && x.add ? '' : ' is-zero') + '">' + (x && x.add ? '+' + V.fmt(x.add) : '—') + '</b></div>';
      }).join('') + '</div></div></div>' +
      '<div class="mg-bar" id="mg-bar"><div class="mg-bar-info"><div class="mg-bar-count">Разом: <b>+' + V.fmt(pv.total) + '</b> ' + pl(pv.total, 'бал', 'бали', 'балів') + '</div></div>' +
        '<button class="k-btn k-btn-ghost mg-bar-btn" type="button" data-imact="cancel">Скасувати</button>' +
        '<button class="k-btn k-btn-primary mg-bar-btn" type="button" data-imact="apply"' + (pv.total ? '' : ' disabled') + '>Нарахувати</button></div>';
  }
  function normEq(a, b) { return C.normName(a) === C.normName(b); }
  function renderImport() {
    const v = VW.manager, el = v.el;
    if (!el) return;
    v.dirty = false;
    E.form = null;
    const team = C.team(entryTeam());
    const mult = C.cfg('points.importMult') || 10, am = C.cfg('points.activatorMult') || 0.65;
    let html = teamPick() +
      '<div class="k-section mg-head"><div class="k-eyebrow">Нарахування балів · ' + esc(team ? team.name : '') + '</div><h1 class="k-page-title mg-title">Бали з Excel</h1></div>';
    if (IM.parsed) html += imPreviewHtml();
    else {
      const li = C.lastImport(entryTeam());
      html += '<div class="k-section"><div class="k-card mg-imp">' +
        (li ? '<div class="mg-status is-done">' + I('check', 15) + '<span>Останнє: за ' + esc(C.rangeText(li.dates)) + '</span><small>' + esc(new Date(li.at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })) + ', ' + hhmm(li.at) + '</small></div>' :
          '<div class="mg-status is-wait"><i></i><span>Ще не нараховували</span></div>') +
        '<label class="k-btn k-btn-primary k-btn-block mg-imp-file">' + I('download', 18) + 'Завантажити таблицю (.xlsx)<input type="file" accept=".xlsx" data-imfile hidden></label>' +
        '<button class="k-btn k-btn-ghost k-btn-block" type="button" data-imact="paste">' + I('grid', 18) + 'Вставити з Excel</button>' +
        (C.isDept() ? '' : '<button class="k-btn k-btn-ghost k-btn-block" type="button" data-imact="demo">' + I('sparkle', 18) + 'Демо-таблиця</button>') +
        '<ul class="mg-imp-help"><li>Перший рядок — дати, перший стовпчик — ПІБ, у клітинках — бали за день.</li>' +
          '<li>Нараховуються лише дні, яких ще не було: таблицю з 1.11 по 9.11 після 1–7.11 гра порахує тільки за 8.11 і 9.11.</li>' +
          '<li>Бали × ' + C.fmt1(mult) + '; активаторам × ' + String(am).replace('.', ',') + ' × ' + C.fmt1(mult) + '. Вносьте в понеділок, середу й пʼятницю.</li></ul>' +
      '</div></div>' + imHistoryHtml();
    }
    el.innerHTML = html;
    el._mgHtml = null;
  }
  function imApply() {
    const rows = imRows().filter(function (r) { return r.op && r.ok; });
    // запамʼятати вручну обрані ПІБ
    Object.keys(IM.picks).forEach(function (i) { C.rememberName(IM.parsed.rows[i].name, IM.picks[i] || null); });
    const res = C.importPoints(rows.map(function (r) { return { opId: r.op.id, days: r.days }; }), { team: entryTeam(), amend: IM.amend });
    if (res.error) { V.toast('⚠️ ' + esc(res.error), 'danger'); return; }
    if (!res.applied) { V.toast('Нових балів немає — усе вже нараховано'); C.save(); return; }
    const n = Object.keys(res.imp.ops).length;
    IM.parsed = null; IM.picks = {}; IM.amend = false;
    C.save();
    haptic([12, 40, 12]);
    V.toast('📥 Нараховано +' + V.fmt(res.total) + ' ' + pl(res.total, 'бал', 'бали', 'балів') + ' за ' + esc(C.rangeText(res.imp.dates)) + ' · ' + n + ' ' + pl(n, 'людина', 'людини', 'людей'), 'success', 4500);
    setTimeout(function () { try { V.confetti(50); } catch (e) { /* ignore */ } }, 250);
    renderEntry();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* ignore */ }
  }
  // Демо: таблиця для своєї команди з 1-го числа по вчора (частина днів уже нарахована)
  function imDemo() {
    const r = V.rng('demo-xlsx-' + C.today());
    const start = C.today().slice(0, 8) + '01', end = C.yesterday();
    const dates = [];
    for (let d = start; d <= end; d = C.addDays(d, 1)) dates.push(d);
    const grid = [['Группа'].concat(dates.map(function (d) { return Number(d.slice(8)) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4); }))];
    members().forEach(function (op) {
      if (op.staff) return;
      const p = op.name.split(' ');
      grid.push([(p[1] || '') + ' ' + p[0] + ' Іванович'].concat(dates.map(function () { return r() < 0.2 ? '' : String(Math.round(r() * 900) / 100).replace('.', ','); })));
    });
    imLoad(grid, 'демо-таблиця');
  }
  function bindImport(el) {
    el.addEventListener('click', function (e) {
      const t = e.target && e.target.closest ? e.target.closest('[data-imact]') : null;
      if (!t || !el.contains(t) || t.disabled) return;
      switch (t.getAttribute('data-imact')) {
        case 'paste': imPaste(); break;
        case 'demo': imDemo(); break;
        case 'cancel': IM.parsed = null; IM.picks = {}; renderEntry(); break;
        case 'apply': {
          const rows = imRows();
          const pv = C.previewImport(rows.filter(function (r) { return r.ok; }).map(function (r) { return { opId: r.op.id, days: r.days }; }), IM.amend);
          const big = pv.rows.filter(function (x) { return x.add > 2000; }).length;
          V.confirm('Нарахувати +' + V.fmt(pv.total) + ' ' + pl(pv.total, 'бал', 'бали', 'балів') + '?',
            'За ' + esc(C.rangeText(pv.newDates)) + ' · ' + pv.rows.filter(function (x) { return x.add; }).length + ' ' + pl(pv.rows.length, 'людина', 'людини', 'людей') +
            (big ? '. ⚠️ У ' + big + ' — понад 2 000 за раз, перевірте таблицю.' : '. Оператори одразу отримають Point.'), 'Нарахувати').then(function (ok) { if (ok) imApply(); });
          break;
        }
        default: break;
      }
    });
    el.addEventListener('change', function (e) {
      const t = e.target;
      if (!t) return;
      if (t.hasAttribute && t.hasAttribute('data-imfile')) {
        const f = t.files && t.files[0];
        t.value = '';
        if (!f) return;
        if (!/\.xlsx$/i.test(f.name)) { V.toast('Потрібен файл .xlsx (у Excel: «Зберегти як» → «Книга Excel»)', 'danger', 5000); return; }
        readXlsx(f).then(function (grid) { imLoad(grid, f.name); }).catch(function (err) { V.toast('⚠️ ' + esc(err.message || 'Не вдалося прочитати файл'), 'danger', 5000); });
        return;
      }
      if (t.hasAttribute && t.hasAttribute('data-impick')) { IM.picks[t.getAttribute('data-impick')] = t.value; renderEntry(); return; }
      if (t.hasAttribute && t.hasAttribute('data-imamend')) { IM.amend = !!t.checked; renderEntry(); }
    });
  }

  function renderEntry() { renderImport(); }
  // Стара форма «видачі за вчора» (норма дня, проекція, відсотки) — більше не використовується
  function renderEntryOld() {
    const v = VW.manager, el = v.el;
    if (!el) return;
    v.dirty = false;
    const m = M();
    pruneDrafts();
    const y = C.yesterday();
    if (m.amend && !C.canAmend(m.amend.date)) m.amend = null;
    if (m.late && (C.day(m.late.date) || C.missedDays().indexOf(m.late.date) < 0)) m.late = null;
    E.form = null;
    if (m.amend) {
      normDraft(m.amend);
      el.innerHTML = formHtml('amend', m.amend.date, m.amend);
      el._mgHtml = null;
      attachForm(el, 'amend', m.amend.date, m.amend);
    } else if (m.late) {
      normDraft(m.late);
      el.innerHTML = formHtml('late', m.late.date, m.late);
      el._mgHtml = null;
      attachForm(el, 'late', m.late.date, m.late);
    } else if (!C.isEntered(y) && C.isHoliday(y) && E.holiday !== y) {
      setHtml(el, holidayHtml(y));
    } else if (!C.isEntered(y) && C.isDept() && C.teamDay(y, entryTeam()) && E.edit !== y) {
      setHtml(el, waitHtml(y));
    } else if (!C.isEntered(y)) {
      const d = C.isDept() && E.edit === y && !m.drafts[y] ? draftFromTeamDay(y) : draftFor(y);
      el.innerHTML = teamPick() + formHtml('entry', y, d);
      el._mgHtml = null;
      attachForm(el, 'entry', y, d);
    } else {
      setHtml(el, doneHtml(y));
    }
    if (E.form) updatePreview();
  }

  function headHtml(eyebrow, date) {
    return '<div class="k-section mg-head"><div class="k-eyebrow">' + esc(eyebrow) + '</div>' +
      '<h1 class="k-page-title mg-title">' + esc(C.fmtDate(date)) + '</h1></div>';
  }
  function formHtml(mode, date, d) {
    const amend = mode === 'amend', late = mode === 'late';
    E.rowDate = date;
    const list = members();
    return headHtml(amend ? 'Виправлення видач' : late ? 'Пропущений день' : 'Видачі за вчора', date) +
      (mode === 'entry' ? remindHtml() + boardHtml(date) + missedHtml() : '') +
      '<div class="k-section"><div class="k-card mg-norm">' +
        (amend
          ? '<div class="mg-status is-amend">' + I('edit', 14) + '<span>Виправлення</span></div>'
          : late ? '<div class="mg-status is-amend">' + I('calendar', 14) + '<span>Пропущений день</span><small>серії не змінюються</small></div>'
          : '<div class="mg-status is-wait"><i></i><span>Не внесено</span><small>' + esc(C.cfg('schedule.from') + '–' + C.cfg('schedule.to')) + '</small></div>') +
        '<div class="mg-norm-row">' +
          '<div class="mg-norm-txt"><div class="mg-norm-lbl">Норма дня <b id="mg-norm">—</b></div><div class="mg-norm-sub" id="mg-norm-sub">середнє по всіх</div></div>' +
          '<button class="k-btn k-btn-ghost k-btn-sm mg-norm-btn" type="button" data-act="norm">Змінити</button>' +
        '</div>' +
      '</div></div>' +
      '<div class="k-section mg-quick">' +
        (amend || late
          ? '<button class="k-btn k-btn-ghost k-btn-sm" type="button" data-act="' + (amend ? 'amend-cancel' : 'late-cancel') + '">' + I('x', 16) + 'Скасувати</button>' : '') +
        (amend || C.isDept() ? '' : '<button class="k-btn k-btn-ghost k-btn-sm" type="button" data-act="demo" aria-label="Заповнити демо-даними">' + I('sparkle', 16) + 'Демо-дані</button>') +
        '<button class="k-btn k-btn-ghost k-btn-sm" type="button" data-act="paste" aria-label="Вставити з Excel">' + I('grid', 16) + 'З Excel</button>' +
      '</div>' +
      '<div class="mg-list" role="list" aria-label="Видачі за ' + esc(C.fmtDate(date)) + '">' +
        list.map(function (op) { return rowHtml(op, d); }).join('') +
      '</div>' +
      '<div class="mg-bar" id="mg-bar">' +
        '<div class="mg-bar-info"><div class="mg-bar-count" id="mg-bar-count"></div><div class="k-progress"><i id="mg-bar-prog"></i></div></div>' +
        '<button class="k-btn k-btn-primary mg-bar-btn" type="button" data-act="save" id="mg-bar-btn">Зберегти</button>' +
      '</div>';
  }
  function rowHtml(op, d) {
    const v = valueOf(d, op.id);
    const off = v === null;
    // Два рядки: [аватар · Прізвище Імʼя · %] над [Вихідний · − N +] — вміщується й на 320 px
    return '<div class="mg-row' + (off ? ' is-off' : '') + '" role="listitem" data-row="' + op.id + '">' +
      '<div class="mg-row-l1">' + frame(op, 40) +
        '<div class="mg-row-name"><b>' + esc(lastName(op)) + '</b> ' + esc(op.first) + absTag(op) + '</div><span class="mg-pct is-empty" data-pct>—</span></div>' +
      '<div class="mg-row-l2">' +
        '<button class="mg-off" type="button" data-off="' + op.id + '" aria-pressed="' + off + '" aria-label="Вихідний: ' + esc(op.name) + '">Вихідний</button>' +
        '<div class="mg-step">' +
          '<button class="mg-step-btn" type="button" data-step="-1" data-id="' + op.id + '" aria-label="Менше: ' + esc(op.name) + '"' + (off ? ' disabled' : '') + '>' + I('minus', 22) + '</button>' +
          '<input class="mg-inp" id="mg-in-' + op.id + '" data-id="' + op.id + '" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="3" autocomplete="off" enterkeyhint="next" ' +
            'aria-label="Видачі: ' + esc(op.name) + '" placeholder="" value="' + (!off && v !== undefined ? v : '') + '"' + (off ? ' disabled' : '') + '>' +
          '<button class="mg-step-btn is-plus" type="button" data-step="1" data-id="' + op.id + '" aria-label="Більше: ' + esc(op.name) + '"' + (off ? ' disabled' : '') + '>' + I('plus', 22) + '</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  }
  function attachForm(el, mode, date, d) {
    const f = { mode: mode, date: date, d: d, rows: {}, el: {}, orig: null };
    if (mode === 'amend') {
      const rec = C.day(date);
      f.orig = {};
      members().forEach(function (op) { const e = rec && rec.entries[op.id]; f.orig[op.id] = e ? e.i : null; });
      f.origProj = rec && rec.norm !== rec.normAuto ? fmtProj(rec.norm) : '';
    }
    members().forEach(function (op) {
      const row = el.querySelector('[data-row="' + op.id + '"]');
      if (!row) return;
      f.rows[op.id] = {
        row: row, inp: row.querySelector('.mg-inp'), off: row.querySelector('.mg-off'), pct: row.querySelector('[data-pct]'),
        steps: Array.prototype.slice.call(row.querySelectorAll('.mg-step-btn')),
      };
    });
    f.el.norm = el.querySelector('#mg-norm');
    f.el.normSub = el.querySelector('#mg-norm-sub');
    f.el.bar = el.querySelector('#mg-bar');
    f.el.count = el.querySelector('#mg-bar-count');
    f.el.prog = el.querySelector('#mg-bar-prog');
    E.form = f;
  }

  /* ----- живий перерахунок: лише %, норма, лічильник ----- */
  function updatePreview() {
    const f = E.form;
    if (!f) return;
    const d = f.d;
    const proj = parseProj(d.proj);
    const pv = C.previewDay(f.date, overridesOf(d, true), proj);
    const list = members();
    let filled = 0, changed = 0;
    list.forEach(function (op) {
      const r = f.rows[op.id];
      if (!r) return;
      const v = valueOf(d, op.id);
      const isChanged = !!f.orig && v !== undefined && v !== f.orig[op.id];
      const miss = E.showErrors && v === undefined;
      if (isChanged) changed++;
      r.row.classList.toggle('is-off', v === null);
      r.row.classList.toggle('is-missing', miss);
      r.row.classList.toggle('is-changed', isChanged);
      let cls = miss ? 'is-miss' : 'is-empty', txt = miss ? '?' : '—', title = '';
      if (v === null) { filled++; cls = 'is-off'; txt = '🌴'; title = 'Вихідний'; }
      else if (v !== undefined) {
        filled++;
        const e = pv.entries[op.id];
        if (e) { cls = 'is-' + tone(e.eff); txt = C.pct(e.eff); title = e.i + ' ' + vid(e.i) + ' ÷ норма ' + C.fmt1(pv.norm); }
      }
      r.pct.className = 'mg-pct ' + cls;
      r.pct.textContent = txt;
      r.pct.title = title;
    });
    const total = list.length;
    let allWorked = 0;
    Object.keys(pv.entries).forEach(function (k) { if (pv.entries[k]) allWorked++; });
    f.el.norm.textContent = C.fmt1(pv.norm);
    f.el.normSub.textContent = proj ? 'проекція · середнє ' + C.fmt1(pv.normAuto) : 'середнє по всіх';
    f.el.normSub.title = 'Працювали ' + allWorked + ' з ' + C.OPERATORS.length + ' операторів відділу';
    if (f.mode === 'amend') {
      f.el.count.innerHTML = changed ? 'Змінено <b>' + changed + '</b> ' + pl(changed, 'рядок', 'рядки', 'рядків') : 'Змін поки немає';
    } else {
      f.el.count.innerHTML = filled === total ? '✓ Готово · ' + total + ' з ' + total : 'Заповнено <b>' + filled + '</b> з ' + total;
    }
    f.el.prog.style.width = Math.round(filled / total * 100) + '%';
    f.el.bar.classList.toggle('is-ready', filled === total && (f.mode !== 'amend' || changed > 0));
  }
  function pulseBar(cls) {
    const b = E.form && E.form.el.bar;
    if (!b) return;
    b.classList.remove('is-shake', 'is-flash');
    void b.offsetWidth;
    b.classList.add(cls);
  }

  /* ----- введення ----- */
  function onInput(inp) {
    const f = E.form;
    if (!f) return;
    const id = inp.dataset.id;
    if (!f.rows[id]) return;
    const raw = inp.value;
    // «-» або «в» у полі (Android, де keydown не знає клавішу) — позначити вихідний
    if (/[-–—вВ]/.test(raw)) { inp.value = raw.replace(/[^\d]/g, ''); setOff(id, true); focusStep(id, 1); return; }
    const clean = raw.replace(/\D/g, '').slice(0, 3);
    if (clean !== raw) inp.value = clean;
    if (clean === '') delete f.d.n[id];
    else f.d.n[id] = parseInt(clean, 10);
    updatePreview();
    scheduleSave();
  }
  function step(id, dir) {
    const f = E.form;
    if (!f || !f.rows[id] || f.d.off[id]) return;
    const cur = f.d.n[id];
    const next = Math.max(0, Math.min(999, typeof cur === 'number' ? cur + dir : (dir > 0 ? 1 : 0)));
    f.d.n[id] = next;
    const inp = f.rows[id].inp;
    inp.value = String(next);
    inp.classList.remove('is-bump'); void inp.offsetWidth; inp.classList.add('is-bump');
    haptic(6);
    updatePreview();
    scheduleSave();
  }
  function applyRow(id) {
    const f = E.form;
    const r = f && f.rows[id];
    if (!r) return;
    const off = !!f.d.off[id];
    r.off.setAttribute('aria-pressed', String(off));
    r.inp.disabled = off;
    r.steps.forEach(function (b) { b.disabled = off; });
    const val = !off && typeof f.d.n[id] === 'number' ? String(f.d.n[id]) : '';
    if (r.inp.value !== val) r.inp.value = val;
  }
  function syncInputs() { members().forEach(function (op) { applyRow(op.id); }); }
  function setOff(id, on) {
    const f = E.form;
    if (!f || !f.rows[id]) return;
    if (on) f.d.off[id] = true; else delete f.d.off[id];
    applyRow(id);
    updatePreview();
    scheduleSave();
  }
  function toggleOff(id) {
    const f = E.form;
    if (!f || !f.rows[id]) return;
    haptic(8);
    setOff(id, !f.d.off[id]);
  }
  function focusStep(id, dir) {
    const f = E.form;
    if (!f) return;
    const list = members();
    let i = list.findIndex(function (op) { return op.id === id; });
    for (i += dir; i >= 0 && i < list.length; i += dir) {
      const r = f.rows[list[i].id];
      if (r && !r.inp.disabled) {
        try { r.inp.focus({ preventScroll: true }); } catch (e) { r.inp.focus(); }
        ensureVisible(r.row);
        return;
      }
    }
    if (dir > 0) {
      const cur = f.rows[id];
      if (cur && cur.inp) cur.inp.blur();
    }
  }
  // Рядок у фокусі не ховається під шапку, панель «Зберегти» чи клавіатуру
  function ensureVisible(row) {
    if (!row || !row.getBoundingClientRect) return;
    const r = row.getBoundingClientRect();
    const vv = window.visualViewport;
    const kb = vv && vv.height < window.innerHeight - 120;
    const bar = E.form && E.form.el.bar;
    let bottom = kb ? vv.height + (vv.offsetTop || 0) - 12 : window.innerHeight - 170;
    if (!kb && bar) { const b = bar.getBoundingClientRect(); if (b.top > 0 && b.top < window.innerHeight) bottom = Math.min(bottom, b.top - 8); }
    const header = document.getElementById('k-header');
    const top = (header ? header.getBoundingClientRect().bottom : 70) + 8;
    try {
      if (r.bottom > bottom) window.scrollBy({ top: r.bottom - bottom, behavior: 'smooth' });
      else if (r.top < top) window.scrollBy({ top: r.top - top, behavior: 'smooth' });
    } catch (e) { /* ignore */ }
  }
  function selectAll(inp) {
    function sel() { try { inp.select(); if (inp.setSelectionRange) inp.setSelectionRange(0, inp.value.length); } catch (e) { /* ignore */ } }
    sel();
    setTimeout(sel, 0);
  }
  function filledCount(d) { return members().filter(function (op) { return valueOf(d, op.id) !== undefined; }).length; }

  /* ----- заповнити демо ----- */
  function fillDemo() {
    const f = E.form;
    if (!f || f.mode === 'amend') return;
    const list = members();
    function apply(all) {
      if (E.form !== f) return;
      let n = 0;
      list.forEach(function (op) {
        if (!all && valueOf(f.d, op.id) !== undefined) return;
        const g = C.genIssues(op, f.date);
        if (g == null) { f.d.off[op.id] = true; delete f.d.n[op.id]; } else { delete f.d.off[op.id]; f.d.n[op.id] = g; }
        n++;
      });
      E.showErrors = false;
      syncInputs(); updatePreview(); cancelSave(); C.save();
      haptic(10);
      pulseBar('is-flash');
      V.toast('✨ Заповнено ' + n + ' ' + pl(n, 'рядок', 'рядки', 'рядків'));
    }
    if (filledCount(f.d) === list.length) {
      V.confirm('Перезаписати всі?', 'Усі ' + list.length + ' рядків уже заповнено. Замінити їх демо-даними?', 'Перезаписати')
        .then(function (ok) { if (ok) apply(true); });
      return;
    }
    apply(false); // лише порожні рядки
  }

  /* ----- норма дня: проекція ----- */
  function openNorm() {
    const f = E.form;
    if (!f) return;
    const auto = C.previewDay(f.date, overridesOf(f.d, true), 0).normAuto;
    const m = V.modal({
      title: 'Норма дня',
      body:
        '<div class="mg-sheet">' +
          '<p class="mg-lead">Середнє по всіх — <b>' + C.fmt1(auto) + '</b>. Є проекція? Впишіть її.</p>' +
          '<input id="mg-proj" class="mg-proj" type="text" inputmode="decimal" autocomplete="off" maxlength="5" placeholder="напр. ' + esc(fmtProj(auto)) + '" aria-label="Проекція норми дня" value="' + esc(f.d.proj || '') + '">' +
          '<div class="mg-err" id="mg-proj-err" hidden>Потрібне число більше 0, напр. 4,5</div>' +
        '</div>',
      actions: [
        { label: 'Середнє', kind: 'ghost', onClick: function () { setProj(f, ''); } },
        {
          label: 'Готово', kind: 'primary',
          onClick: function (ov) {
            const inp = ov.querySelector('#mg-proj');
            const raw = inp ? inp.value.trim() : '';
            if (raw && !parseProj(raw)) { const er = ov.querySelector('#mg-proj-err'); if (er) er.hidden = false; return false; }
            setProj(f, raw ? fmtProj(parseProj(raw)) : '');
          },
        },
      ],
    });
    const inp = m.el.querySelector('#mg-proj');
    if (inp) {
      inp.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        const b = m.el.querySelector('.modal-actions .btn-primary');
        if (b) b.click();
      });
      inp.addEventListener('input', function () { const er = m.el.querySelector('#mg-proj-err'); if (er) er.hidden = true; });
      setTimeout(function () { try { inp.focus(); } catch (e) { /* ignore */ } }, 250);
    }
  }
  function setProj(f, val) {
    if (E.form !== f) return;
    f.d.proj = val;
    updatePreview();
    cancelSave(); C.save();
    pulseBar('is-flash');
  }

  /* ----- вставка з Excel ----- */
  function normTxt(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[ʼ’'`´‘]/g, '')
      .replace(/[aeopcxiyk]/g, function (c) { return LAT[c]; })
      .replace(/ё/g, 'е')
      .replace(/[^\p{L}\d\s-]/gu, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function parseVal(raw) {
    const s = String(raw == null ? '' : raw).trim().toLowerCase().replace(/\s+/g, '');
    if (!s) return null;
    if (OFF_RE.test(s)) return { off: true };
    if (/^\d{1,3}([.,]0+)?$/.test(s)) return { n: parseInt(s, 10) };
    return null;
  }
  function splitLine(line) {
    let cells;
    if (/[\t;]/.test(line)) cells = line.split(/[\t;]/);
    else if (line.indexOf(',') >= 0) cells = line.split(',');
    else {
      const m = line.trim().match(/^(.*\S)\s+(\S+)$/);
      cells = m ? [m[1], m[2]] : [line];
    }
    return cells.map(function (c) { return c.trim(); }).filter(function (c) { return c !== ''; });
  }
  function matchOp(name, idx) {
    const toks = normTxt(name).split(' ').filter(Boolean);
    if (!toks.length) return null;
    const has = function (t) { return toks.indexOf(t) >= 0; };
    let hits = idx.filter(function (x) { return has(x.l) && has(x.f); });
    if (hits.length === 1) return hits[0].op;
    hits = idx.filter(function (x) { return has(x.l); });
    if (hits.length > 1) {
      const byInit = hits.filter(function (x) { return toks.some(function (t) { return t.length === 1 && x.f.charAt(0) === t; }); });
      if (byInit.length === 1) return byInit[0].op;
    }
    if (hits.length === 1) return hits[0].op;
    hits = idx.filter(function (x) { return has(x.f); });
    if (hits.length === 1) return hits[0].op;
    return null;
  }
  // { mode: 'names'|'order', assign: {opId: число|null}, count, bad: [{line, why}], missing: [op], lines }
  function parsePaste(text, list) {
    const idx = list.map(function (op) { return { op: op, f: normTxt(op.first), l: normTxt(lastName(op)) }; });
    const lines = String(text || '').replace(/ /g, ' ').split(/\r?\n/).filter(function (s) { return s.trim() !== ''; });
    let items = lines.map(function (line) {
      const cells = splitLine(line);
      let vi = -1;
      for (let k = cells.length - 1; k >= 0; k--) { if (parseVal(cells[k])) { vi = k; break; } }
      const name = cells.filter(function (c, k) { return k !== vi; }).join(' ');
      return { line: line.trim(), val: vi >= 0 ? parseVal(cells[vi]) : null, name: /\p{L}/u.test(name) ? name : '' };
    });
    // перший рядок схожий на заголовок («ПІБ  Видачі») — пропускаємо
    if (items.length && items[0].name && !items[0].val && !matchOp(items[0].name, idx)) items = items.slice(1);
    const mode = items.some(function (it) { return it.name; }) ? 'names' : 'order';
    const assign = {};
    const bad = [];
    items.forEach(function (it, k) {
      if (mode === 'order') {
        if (!it.val) { bad.push({ line: it.line, why: 'не число' }); return; }
        if (k >= list.length) { bad.push({ line: it.line, why: 'зайвий рядок' }); return; }
        assign[list[k].id] = it.val.off ? null : it.val.n;
        return;
      }
      if (!it.name) { bad.push({ line: it.line, why: 'немає імені' }); return; }
      const op = matchOp(it.name, idx);
      if (!op) { bad.push({ line: it.line, why: 'немає в команді' }); return; }
      if (!it.val) { bad.push({ line: it.line, why: 'немає числа' }); return; }
      assign[op.id] = it.val.off ? null : it.val.n;
    });
    const missing = list.filter(function (op) { return !Object.prototype.hasOwnProperty.call(assign, op.id); });
    return { mode: mode, assign: assign, count: Object.keys(assign).length, bad: bad, missing: missing, lines: items.length };
  }
  function pasteReport(p, list) {
    if (!p.lines) return '';
    let html = '<div class="mg-pr ' + (p.count ? 'is-ok' : 'is-bad') + '">' + (p.count ? '✅' : '⚠️') + ' Розпізнано <b>' + p.count + '</b> з ' + list.length +
      (p.mode === 'order' ? ' · за порядком у списку' : '') + '</div>';
    if (p.bad.length) {
      html += '<div class="mg-pr is-warn">⚠️ Не розпізнано: ' + p.bad.slice(0, 5).map(function (b) { return '«' + esc(b.line.slice(0, 32)) + '» — ' + esc(b.why); }).join('; ') +
        (p.bad.length > 5 ? '; … ще ' + (p.bad.length - 5) : '') + '</div>';
    }
    if (p.count && p.missing.length) html += '<div class="mg-pr">Без змін: ' + p.missing.length + ' ' + pl(p.missing.length, 'рядок', 'рядки', 'рядків') + '</div>';
    return html;
  }
  function openPaste() {
    if (!E.form) return;
    const f = E.form;
    const list = members();
    const ex = list.slice(0, 3).map(function (op, i) { return fullLF(op) + '\t' + (i === 2 ? 'вихідний' : String(4 + i * 3)); }).join('\n');
    const canRead = !!(navigator.clipboard && navigator.clipboard.readText);
    let parsed = null;
    const m = V.modal({
      title: 'Вставити з Excel',
      body:
        '<div class="mg-sheet">' +
          '<p class="mg-lead">Стовпці <b>ПІБ</b> і <b>видачі</b>. «в» або «-» — вихідний.</p>' +
          '<textarea id="mg-paste-ta" class="mg-ta" rows="6" spellcheck="false" autocapitalize="off" aria-label="Дані з Excel" placeholder="' + esc(ex) + '"></textarea>' +
          (canRead ? '<button type="button" class="k-btn k-btn-ghost k-btn-sm mg-paste-read" id="mg-paste-read">' + I('download', 16) + 'Вставити з буфера</button>' : '') +
          '<div id="mg-paste-res" aria-live="polite"></div>' +
        '</div>',
      actions: [
        { label: 'Скасувати', kind: 'ghost' },
        {
          label: 'Застосувати', kind: 'primary',
          onClick: function () {
            if (!parsed || !parsed.count) { V.toast('Немає розпізнаних рядків', 'danger'); return false; }
            applyPaste(f, parsed);
          },
        },
      ],
    });
    const ta = m.el.querySelector('#mg-paste-ta');
    const res = m.el.querySelector('#mg-paste-res');
    function upd() { parsed = parsePaste(ta.value, list); res.innerHTML = pasteReport(parsed, list); }
    ta.addEventListener('input', upd);
    upd();
    const rd = m.el.querySelector('#mg-paste-read');
    if (rd) rd.onclick = function () {
      navigator.clipboard.readText().then(function (t) { ta.value = t || ''; upd(); }, function () { V.toast('Немає доступу до буфера — вставте вручну', 'danger'); });
    };
  }
  function applyPaste(f, p) {
    if (E.form !== f) { V.toast('Форма вже закрита', 'danger'); return; }
    let n = 0;
    Object.keys(p.assign).forEach(function (id) {
      if (!f.rows[id]) return;
      const v = p.assign[id];
      if (v === null) f.d.off[id] = true;
      else { delete f.d.off[id]; f.d.n[id] = v; }
      n++;
    });
    syncInputs(); updatePreview(); cancelSave(); C.save();
    haptic(10);
    pulseBar('is-flash');
    V.toast('📋 Вставлено ' + n + ' ' + pl(n, 'рядок', 'рядки', 'рядків'), 'success');
  }

  /* ----- збереження ----- */
  function validate(f) {
    const miss = members().filter(function (op) { return valueOf(f.d, op.id) === undefined; });
    if (miss.length) {
      E.showErrors = true;
      updatePreview();
      const r = f.rows[miss[0].id];
      if (r && typeof r.row.scrollIntoView === 'function') { try { r.row.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { /* ignore */ } }
      haptic([10, 40, 10]);
      pulseBar('is-shake');
      V.toast('Заповніть ще ' + miss.length + ' або позначте «Вихідний»', 'danger');
      return null;
    }
    return { ov: overridesOf(f.d, false), proj: parseProj(f.d.proj) };
  }
  function summaryCols(st) {
    return cols([
      { lbl: 'Працювали', val: st.worked + '<small>/' + st.total + '</small>', sub: st.off ? 'вихідних ' + st.off : 'без вихідних' },
      { lbl: 'Видач', val: V.fmt(st.issues), sub: st.worked ? 'сер. ' + C.fmt1(st.issues / st.worked) : '' },
      { lbl: 'Результат', val: st.worked ? C.pct(st.avgEff) : '—', sub: 'ціль 100%', tone: st.worked ? tone(st.avgEff) : '' },
    ]);
  }
  function submit() {
    const f = E.form;
    if (!f) return;
    if (f.mode === 'amend') { submitAmend(); return; }
    if (f.mode === 'late') { submitLate(); return; }
    const date = f.date;
    if (C.isEntered(date)) { V.toast('Дані за цей день уже внесено'); renderEntry(); return; }
    const v = validate(f);
    if (!v) return;
    const pv = C.previewDay(date, v.ov, v.proj);
    const st = dayStats(pv);
    const warn = [];
    members().forEach(function (op) {
      const e = pv.entries[op.id];
      if (!e) return;
      if (e.i === 0) warn.push(shortLF(op) + ' — 0 видач');
      else if (e.eff > 2.5) warn.push(shortLF(op) + ' — ' + e.i + ' ' + vid(e.i));
    });
    V.modal({
      title: 'Зберегти за ' + C.fmtDate(date, { weekday: false }) + '?',
      body:
        '<div class="mg-sheet">' + summaryCols(st) +
          '<div class="mg-sheet-line">Норма дня <b>' + C.fmt1(pv.norm) + '</b> · ' + esc(normSub(pv)) + '</div>' +
          (warn.length ? '<div class="mg-warn">⚠️ Перевірте: ' + esc(warn.join('; ')) + '</div>' : '') +
          '<p class="mg-lead">Оператори одразу отримають свої Point.</p>' +
        '</div>',
      actions: [{ label: 'Назад', kind: 'ghost', value: false }, { label: 'Зберегти', kind: 'primary', value: true }],
      onClose: function (val) { if (val === true) doEnter(date, v.ov, v.proj); },
    });
  }
  function doEnter(date, ov, proj) {
    if (C.isEntered(date) || date !== C.yesterday()) {
      V.toast('Дані вже внесено або демо-день змінився', 'danger');
      renderEntry();
      return;
    }
    const m = M();
    if (C.isDept()) { deptSubmit(date, ov, proj); return; }
    m.log[date] = { at: Date.now(), proj: proj > 0 };
    E.justSaved = date;
    E.showErrors = false;
    const s = C.enterDay(date, ov, proj, { by: 'manager' });
    if (!s) {
      delete m.log[date];
      E.justSaved = null;
      V.toast('Не вдалося зберегти — дані за цей день уже є', 'danger');
      renderEntry();
      return;
    }
    delete m.drafts[date];
    cancelSave();
    C.save();
    try { if (typeof C.notifyEntered === 'function') C.notifyEntered(s); } catch (e) { console.error(e); }
    haptic([12, 40, 12]);
    renderEntry();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* ignore */ }
    setTimeout(function () { try { V.confetti(50); } catch (e) { /* ignore */ } }, 250);
  }

  // Спільний відділ: зберегти дані своєї команди; коли внесли всі — Point нараховуються всім
  function deptSubmit(date, ov, proj) {
    const m = M();
    const team = C.team(entryTeam());
    const res = C.submitTeamDay(date, entryTeam(), ov, proj, { by: 'manager' });
    if (res.error) { V.toast('⚠️ ' + esc(res.error), 'danger'); renderEntry(); return; }
    m.log[date] = { at: Date.now(), proj: proj > 0 };
    delete m.drafts[date];
    E.edit = null;
    E.showErrors = false;
    cancelSave();
    C.save();
    if (res.applied) {
      E.justSaved = date;
      haptic([12, 40, 12]);
      V.toast('📥 Усі команди внесли — Point нараховано всім операторам', 'success', 4200);
      setTimeout(function () { try { V.confetti(50); } catch (e) { /* ignore */ } }, 250);
    } else {
      haptic(10);
      V.toast('✅ ' + esc(team.name) + ' внесено. Чекаємо: ' + esc(res.waiting.map(function (id) { return C.team(id).name; }).join(', ')), 'success', 4200);
    }
    renderEntry();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* ignore */ }
  }
  // Нагадати керівникам команд, які ще не внесли (спільний відділ — їм у дзвіночок)
  function remindTeams(names) {
    if (C.isDept() && C.cloud && C.cloud.dept) {
      const dep = C.cloud.dept();
      const d = peSlot();
      const wait = C.slotStatus(d).filter(function (x) { return !x.done; }).map(function (x) { return x.team; });
      (dep.staff || []).forEach(function (s) { if (s.kind === 'manager' && wait.indexOf(s.team) >= 0) C.notifyOp(s.uid, '⏰', 'Внесіть бали за ' + C.fmtDate(d) + ' — день нарахувань.', { title: 'Нагадування', go: 'manager' }); });
      C.save();
    }
    V.toast('🔔 Нагадування надіслано: ' + esc(names), 'success');
  }
  // Внесено моєю командою, чекаємо інших
  function waitHtml(date) {
    const st = C.teamDayStatus(date);
    const mine = C.teamDay(date, entryTeam());
    const wait = st.filter(function (x) { return !x.done; });
    return teamPick() + headHtml('Видачі за вчора', date) +
      '<div class="k-section"><div class="k-card mg-wait"><div class="mg-wait-ico" aria-hidden="true">✅</div>' +
        '<b>' + esc(C.team(entryTeam()).name) + ' внесено' + (mine && mine.at ? ' о ' + hhmm(mine.at) : '') + '</b>' +
        '<p>Point нарахуються, щойно внесуть ' + (wait.length ? esc(wait.map(function (x) { return C.team(x.team).name; }).join(', ')) : 'всі') +
          ' — норма дня рахується по всьому відділу.</p>' +
        '<div class="mg-wait-btns"><button class="k-btn k-btn-ghost" type="button" data-act="dept-edit">' + I('edit', 18) + 'Змінити</button>' +
        (C.rights() === 'admin' && wait.length ? '<button class="k-btn k-btn-soft" type="button" data-act="dept-force">Зарахувати зараз</button>' : '') + '</div>' +
      '</div></div>' + boardHtml(date);
  }
  // Адмін у спільному відділі: за яку команду вносити
  function teamPick() {
    if (!C.isDept() || C.rights() !== 'admin') return '';
    return '<div class="k-section"><div class="k-filters mg-team-pick" role="group" aria-label="Команда">' + C.TEAMS.map(function (t) {
      return '<button class="k-filter" type="button" data-pick-team="' + t.id + '" aria-pressed="' + (t.id === entryTeam()) + '">' + esc(t.name) + '</button>';
    }).join('') + '</div></div>';
  }

  /* ----- виправлення останнього внесеного дня ----- */
  function startAmend(date) {
    if (!C.canAmend(date)) { V.toast('Виправити можна лише дні поточного сезону', 'danger'); return; }
    M().late = null;
    const rec = C.day(date);
    if (!rec) return;
    const d = { date: date, n: {}, off: {}, proj: rec.norm !== rec.normAuto ? fmtProj(rec.norm) : '' };
    members().forEach(function (op) { const e = rec.entries[op.id]; if (e) d.n[op.id] = e.i; else d.off[op.id] = true; });
    M().amend = d;
    E.showErrors = false; E.justSaved = null;
    C.save();
    haptic(8);
    renderEntry();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* ignore */ }
  }
  function cancelAmend() {
    M().amend = null;
    E.showErrors = false;
    cancelSave(); C.save();
    renderEntry();
  }
  function submitAmend() {
    const f = E.form;
    if (!f || f.mode !== 'amend') return;
    if (!C.canAmend(f.date)) { V.toast('Цей день уже не можна виправити', 'danger'); M().amend = null; renderEntry(); return; }
    const v = validate(f);
    if (!v) return;
    const rec = C.day(f.date);
    const pv = C.previewDay(f.date, v.ov, v.proj);
    const diffs = [];
    members().forEach(function (op) {
      const to = v.ov[op.id] == null ? null : v.ov[op.id];
      if (to !== f.orig[op.id]) diffs.push({ op: op, from: f.orig[op.id], to: to });
    });
    const normChanged = Math.abs(pv.norm - rec.norm) > 0.001;
    if (!diffs.length && !normChanged) { V.toast('Змін немає'); return; }
    function val(x) { return x == null ? '🌴' : String(x); }
    V.modal({
      title: 'Виправити ' + C.fmtDate(f.date, { weekday: false }) + '?',
      body:
        '<div class="mg-sheet">' +
          (diffs.length ? '<div class="k-list">' + diffs.map(function (x) {
            return '<div class="k-row">' + frame(x.op, 36) + '<div class="k-row-main"><div class="k-row-title">' + esc(fullLF(x.op)) + '</div></div>' +
              '<span class="mg-diff"><s>' + val(x.from) + '</s>' + I('chevronR', 14) + '<b>' + val(x.to) + '</b></span></div>';
          }).join('') + '</div>' : '') +
          (normChanged ? '<div class="mg-sheet-line">Норма дня: <s>' + C.fmt1(rec.norm) + '</s> → <b>' + C.fmt1(pv.norm) + '</b></div>' : '') +
          '<p class="mg-lead">Point і результат команди перерахуються.</p>' +
        '</div>',
      actions: [{ label: 'Назад', kind: 'ghost', value: false }, { label: 'Зберегти', kind: 'primary', value: true }],
      onClose: function (x) { if (x === true) doAmend(f.date, v.ov, v.proj); },
    });
  }
  function doAmend(date, ov, proj) {
    const m = M();
    const res = C.amendDay(date, ov, proj);
    m.amend = null;
    if (!res) {
      V.toast('Не вдалося виправити — цей день уже в минулому сезоні', 'danger');
      renderEntry();
      return;
    }
    const lg = m.log[date] || (m.log[date] = {});
    lg.amendedAt = Date.now();
    lg.proj = proj > 0;
    E.justSaved = date; E.showErrors = false;
    cancelSave(); C.save();
    haptic([12, 40, 12]);
    V.toast('✏️ Дані за ' + esc(C.fmtDate(date)) + ' виправлено', 'success');
    renderEntry();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* ignore */ }
  }

  /* ----- «Готово ✅» ----- */
  function doneHtml(date) {
    const rec = C.day(date);
    const st = dayStats(rec);
    const pend = pendingReqs().length;
    const can = C.canAmend(date) && !rec.holiday;
    const just = E.justSaved === date;
    return headHtml('Видачі за вчора', date) +
      '<div class="k-section"><div class="k-card mg-norm">' +
        '<div class="mg-status is-done">' + I('check', 15) + '<span>' + esc(statusText(rec)) + '</span>' + (rec.amended ? '<small>виправлено</small>' : '') + '</div>' +
        '<div class="mg-norm-row"><div class="mg-norm-txt"><div class="mg-norm-lbl">Норма дня <b>' + C.fmt1(rec.norm) + '</b></div><div class="mg-norm-sub">' + esc(normSub(rec)) + '</div></div></div>' +
      '</div></div>' +
      '<div class="k-section"><div class="k-card k-card-violet mg-pc mg-done' + (just ? ' is-new' : '') + '">' +
        '<div class="mg-pc-head"><span class="mg-pc-ico">' + I('check', 28) + '</span>' +
          '<div class="mg-pc-txt"><div class="mg-pc-title">Готово</div><div class="mg-pc-sub">Оператори бачать свої Point</div></div></div>' +
        summaryCols(st) +
      '</div></div>' +
      '<div class="k-section mg-actions">' +
        (pend ? '<button class="k-btn k-btn-primary k-btn-block" type="button" data-act="go-req">' + I('check', 20) + 'Погодити запити · ' + pend + '</button>' : '') +
        (can ? '<button class="k-btn k-btn-ghost k-btn-block" type="button" data-act="amend">' + I('edit', 18) + 'Виправити</button>' : '') +
        '<p class="mg-hint">Наступне — завтра з ' + esc(C.cfg('schedule.from')) + '</p>' +
      '</div>' +
      missedHtml() + otherDaysHtml(date);
  }

  function bindEntry(el) {
    el.addEventListener('click', function (e) {
      const t = e.target && e.target.closest ? e.target.closest('[data-act],[data-off],[data-step],[data-late],[data-amend-date],[data-pick-team]') : null;
      if (!t || !el.contains(t)) return;
      if (t.hasAttribute('data-pick-team')) { flushSave(); E.team = t.getAttribute('data-pick-team'); E.edit = null; haptic(6); renderEntry(); return; }
      if (t.hasAttribute('data-step')) { step(t.getAttribute('data-id'), Number(t.getAttribute('data-step'))); return; }
      if (t.hasAttribute('data-late')) { startLate(t.getAttribute('data-late')); return; }
      if (t.hasAttribute('data-amend-date')) { startAmend(t.getAttribute('data-amend-date')); return; }
      const off = t.getAttribute('data-off');
      if (off) { toggleOff(off); return; }
      switch (t.getAttribute('data-act')) {
        case 'demo': fillDemo(); break;
        case 'dept-edit': E.edit = C.yesterday(); haptic(6); renderEntry(); break;
        case 'dept-force':
          V.confirm('Зарахувати день зараз?', 'Команди, які ще не внесли дані, вважатимуться вихідними цього дня: їм не нарахуються Point, але серії не згорять.', 'Зарахувати').then(function (ok) {
            if (!ok) return;
            const r = C.forceTeamDay(C.yesterday());
            if (r.error) { V.toast('⚠️ ' + esc(r.error), 'danger'); return; }
            V.toast('📥 День зараховано — Point нараховано', 'success');
            renderEntry();
          });
          break;
        case 'paste': openPaste(); break;
        case 'norm': openNorm(); break;
        case 'save': haptic(10); submit(); break;
        case 'amend': startAmend(C.yesterday()); break;
        case 'amend-cancel': cancelAmend(); break;
        case 'late-cancel': M().late = null; cancelSave(); C.save(); renderEntry(); break;
        case 'holiday-enter': E.holiday = C.yesterday(); renderEntry(); break;
        case 'remind': haptic(8); remindTeams(t.getAttribute('data-teams') || ''); break;
        case 'go-req': go('mgr-requests'); break;
        default: break;
      }
    });
    el.addEventListener('input', function (e) {
      const t = e.target;
      if (t && t.classList && t.classList.contains('mg-inp')) onInput(t);
    });
    el.addEventListener('keydown', function (e) {
      const t = e.target;
      if (!t || !t.classList || !t.classList.contains('mg-inp')) return;
      const k = e.key, id = t.dataset.id;
      if (k === 'Enter' || k === 'ArrowDown') { e.preventDefault(); focusStep(id, 1); }
      else if (k === 'ArrowUp') { e.preventDefault(); focusStep(id, -1); }
      else if (k === '-' || k === 'Subtract' || k === 'в' || k === 'В') { e.preventDefault(); setOff(id, true); focusStep(id, 1); }
    });
    // Фокус на числі — виділити його, щоб нове значення перезаписало старе
    el.addEventListener('focusin', function (e) {
      const t = e.target;
      if (!t || !t.classList || !t.classList.contains('mg-inp')) return;
      t._mgJust = true;
      setTimeout(function () { t._mgJust = false; }, 350);
      selectAll(t);
      const row = t.closest ? t.closest('.mg-row') : null;
      if (row) setTimeout(function () { ensureVisible(row); }, 300);
    });
    // iOS/desktop: mouseup одразу після фокусу скидає виділення — не даємо
    el.addEventListener('mouseup', function (e) { const t = e.target; if (t && t._mgJust) e.preventDefault(); });
  }

  /* ==========================================================
     2. ЗАПИТИ НА ПРИЗИ
     ========================================================== */
  const R = { histOpen: false };
  function prizeKind(r) {
    const p = C.PRIZES[r.prizeId];
    if (p && p.kind) return p.kind;
    const t = String(r.title || '');
    if (/перерв/i.test(t)) return 'break';
    if (/без змін/i.test(t)) return 'schedule';
    if (/обмін/i.test(t)) return 'exchange';
    return 'other';
  }
  function noteOf(r) {
    let n = String(r.note || '');
    if (n.indexOf('Нагорода команди: ') === 0) n = n.slice(18);
    return n === sourceLabel(r) ? '' : n;
  }
  function findReq(id) { return C.requests({}).find(function (x) { return x.id === id; }) || null; }
  function waitText(r) {
    const n = r.date ? Math.max(0, C.diffDays(r.date, C.today())) : 0;
    return n ? 'чекає ' + n + ' ' + pl(n, 'день', 'дні', 'днів') : 'сьогодні';
  }
  // Статус — кольорове слово на початку підрядка (без окремої колонки праворуч: на 320 px не вміщується)
  function statusTag(st) {
    return st === 'approved' ? '<b class="mg-st is-ok">Погоджено</b>'
      : st === 'used' ? '<b class="mg-st is-used">Використано</b>'
      : st === 'expired' ? '<b class="mg-st is-no">Прострочено</b>'
      : st === 'declined' ? '<b class="mg-st is-no">Відхилено</b>'
      : '<b class="mg-st is-wait">Чекає</b>';
  }
  function shownReqs() {
    const f = M().reqFilter;
    const pend = pendingReqs().slice().sort(function (a, b) {
      return String(a.date || '').localeCompare(String(b.date || '')) || (a.at || 0) - (b.at || 0);
    });
    return { all: pend, shown: f === 'all' ? pend : pend.filter(function (r) { return prizeKind(r) === f; }), filter: f };
  }
  function reqCard(r) {
    const op = C.op(r.opId);
    const note = noteOf(r);
    return '<article class="k-card mg-req" data-req="' + esc(r.id) + '">' +
      '<div class="mg-req-top">' + frame(op, 46) +
        '<div class="mg-req-who"><b>' + esc(op ? fullLF(op) : r.opId) + '</b><span>' + esc(shortDate(r.date || C.today())) + ' · ' + esc(waitText(r)) + '</span></div>' +
      '</div>' +
      '<div class="mg-req-prize"><span class="mg-req-ico">' + prizePic(r, 44) + '</span>' +
        '<div class="mg-req-txt"><div class="mg-req-title">' + esc(r.title) + '</div>' +
          '<div class="mg-req-src"><span class="k-chip k-chip-info">' + esc(sourceLabel(r)) + '</span>' + (note ? '<span class="mg-req-note">' + esc(note) + '</span>' : '') + '</div></div></div>' +
      '<div class="mg-req-act">' +
        '<button class="k-btn k-btn-success" type="button" data-act="approve" data-id="' + esc(r.id) + '">✓ Погодити</button>' +
        '<button class="k-btn k-btn-danger mg-req-no" type="button" data-act="decline" data-id="' + esc(r.id) + '" aria-label="Відхилити">✕</button>' +
      '</div>' +
    '</article>';
  }
  function renderRequests(el) {
    if (!el) return;
    const s = shownReqs();
    const counts = { all: s.all.length };
    s.all.forEach(function (r) { const k = prizeKind(r); counts[k] = (counts[k] || 0) + 1; });
    const resolved = C.requests({ team: C.MY_TEAM }).filter(function (r) { return r.status !== 'pending'; }).sort(function (a, b) {
      return (b.resolvedAt || 0) - (a.resolvedAt || 0) || String(b.resolvedDate || '').localeCompare(String(a.resolvedDate || ''));
    }).slice(0, 20);

    const chips = '<div class="k-filters mg-filters" role="group" aria-label="Тип призу">' + KINDS.map(function (k) {
      const n = counts[k.id] || 0;
      return '<button class="k-filter" type="button" data-filter="' + k.id + '" aria-pressed="' + (s.filter === k.id) + '">' + esc(k.label) + (n ? '<span class="mg-fcount">' + n + '</span>' : '') + '</button>';
    }).join('') + '</div>';
    const cards = s.shown.length
      ? '<div class="mg-reqs">' + s.shown.map(reqCard).join('') + '</div>'
      : '<div class="k-card k-empty mg-empty"><div class="k-empty-ico">✨</div><b>Усе погоджено</b><div class="small">' + (s.all.length ? 'У цьому фільтрі запитів немає.' : 'Нові запити зʼявляться після внесення даних.') + '</div></div>';
    const hist = resolved.length ? resolved.map(function (r) {
      const op = C.op(r.opId);
      return '<div class="k-row mg-hist-row">' + frame(op, 36) +
        '<div class="k-row-main"><div class="k-row-title">' + esc(r.title) + '</div>' +
          '<div class="k-row-sub">' + statusTag(C.reqState(r)) + ' · ' + esc(op ? shortLF(op) : r.opId) + (r.useDate ? ' · на ' + esc(shortDate(r.useDate)) : r.resolvedDate ? ' · ' + esc(shortDate(r.resolvedDate)) : '') + (r.comment ? ' · «' + esc(r.comment) + '»' : '') + '</div></div>' +
          (C.reqState(r) === 'approved' && !r.auto ? '<button class="mg-used-btn" type="button" data-act="used" data-id="' + esc(r.id) + '" aria-label="Позначити використаним">' + I('check', 16) + '</button>' : '') + '</div>';
    }).join('') : '<div class="k-empty">Рішень ще не було.</div>';

    setHtml(el,
      '<div class="k-section mg-head"><div class="k-eyebrow">Призи</div><h1 class="k-page-title">Запити</h1></div>' +
      loadHtml() +
      chips +
      (s.shown.length >= 2 ? '<button class="k-btn k-btn-ghost k-btn-block mg-bulk" type="button" data-act="bulk">' + I('check', 20) + 'Погодити всі · ' + s.shown.length + '</button>' : '') +
      cards +
      '<details class="k-card mg-hist"' + (R.histOpen ? ' open' : '') + '><summary><span>Історія</span><span class="mg-hist-n">' + resolved.length + '</span>' + I('chevronD', 20) + '</summary>' +
        '<div class="k-list">' + hist + '</div></details>');
  }
  function bindRequests(el) {
    el.addEventListener('click', function (e) {
      const t = e.target && e.target.closest ? e.target.closest('[data-act],[data-filter]') : null;
      if (!t || !el.contains(t)) return;
      const f = t.getAttribute('data-filter');
      if (f) { M().reqFilter = f; C.save(); haptic(6); renderRequests(el); return; }
      const id = t.getAttribute('data-id');
      switch (t.getAttribute('data-act')) {
        case 'approve': approveReq(id, t); break;
        case 'decline': declineReq(id); break;
        case 'bulk': approveAll(); break;
        case 'used': if (C.markUsed(id)) { haptic(8); V.toast('✓ Позначено використаним'); } break;
        default: break;
      }
    });
    // <details> не спливає 'toggle' — ловимо на фазі перехоплення
    el.addEventListener('toggle', function (e) { if (e.target && e.target.classList && e.target.classList.contains('mg-hist')) R.histOpen = e.target.open; }, true);
  }
  function approveReq(id, btn) {
    const r = findReq(id);
    if (!r || r.status !== 'pending') return;
    const op = C.op(r.opId);
    const card = btn && btn.closest ? btn.closest('.mg-req') : null;
    haptic(14);
    pickUseDate(r, function (useDate) {
      function done() {
        const ok = C.resolveRequest(id, true, '', { useDate: useDate });
        if (ok && r.opId !== 'me') V.toast('✅ Погоджено: ' + esc(r.title) + ' — ' + esc(op ? shortLF(op) : '') + (useDate ? ' · ' + esc(shortDate(useDate)) : ''), 'success');
      }
      if (card) { card.classList.add('is-out'); setTimeout(done, 220); } else done();
    });
  }
  function declineReq(id) {
    const r = findReq(id);
    if (!r || r.status !== 'pending') return;
    const op = C.op(r.opId);
    const m = V.modal({
      title: 'Відхилити запит?',
      body:
        '<div class="mg-sheet">' +
          '<div class="mg-req-prize"><span class="mg-req-ico">' + prizePic(r, 44) + '</span><div class="mg-req-txt"><div class="mg-req-title">' + esc(r.title) + '</div><div class="mg-req-src">' + esc(op ? fullLF(op) : '') + '</div></div></div>' +
          '<div class="mg-sec">Причина · оператор побачить</div>' +
          '<div class="mg-chips">' + DECLINE_REASONS.map(function (x) { return '<button type="button" class="mg-chip-btn" data-reason="' + esc(x) + '" aria-pressed="false">' + esc(x) + '</button>'; }).join('') + '</div>' +
        '</div>',
      actions: [
        { label: 'Назад', kind: 'ghost' },
        {
          label: 'Відхилити', kind: 'danger',
          onClick: function (ov) {
            const sel = ov.querySelector('[data-reason][aria-pressed="true"]');
            const ok = C.resolveRequest(id, false, sel ? sel.getAttribute('data-reason') : '');
            haptic(10);
            if (ok && r.opId !== 'me') V.toast('Запит відхилено');
          },
        },
      ],
    });
    m.el.querySelectorAll('[data-reason]').forEach(function (b) {
      b.onclick = function () {
        const on = b.getAttribute('aria-pressed') !== 'true';
        m.el.querySelectorAll('[data-reason]').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
        b.setAttribute('aria-pressed', String(on));
      };
    });
  }
  function approveAll() {
    const list = shownReqs().shown;
    if (!list.length) return;
    const kinds = {};
    list.forEach(function (r) { kinds[r.title] = (kinds[r.title] || 0) + 1; });
    const what = Object.keys(kinds).map(function (t) { return '<li>' + esc(t) + (kinds[t] > 1 ? ' × ' + kinds[t] : '') + '</li>'; }).join('');
    V.confirm('Погодити всі · ' + list.length + '?', '<ul class="mg-ul">' + what + '</ul>' + (list.some(function (r) { const p = C.PRIZES[r.prizeId]; return p && p.minutes; }) ? '<p class="mg-lead">Дати перерв — перші вільні дні з урахуванням ліміту.</p>' : ''), 'Погодити всі').then(function (ok) {
      if (!ok) return;
      let n = 0;
      list.forEach(function (r) { if (C.resolveRequest(r.id, true, '', { useDate: autoUseDate(r) })) n++; });
      haptic([12, 40, 12]);
      V.toast('✅ Погоджено ' + n + ' ' + pl(n, 'запит', 'запити', 'запитів'), 'success');
    });
  }

  /* ==========================================================
     3. КОМАНДА
     ========================================================== */
  // 7 останніх нарахувань: стовпчик = бали (200 — повна висота, лінія — 100), риска — без балів
  function avgPts(id, n) { const h = opHist(id).slice(-(n || 5)); return h.length ? Math.round(h.reduce(function (a, x) { return a + (x.pts || 0); }, 0) / h.length) : 0; }
  function spark(id, days) {
    const bw = 4, gap = 2, H = 16, W = 7 * bw + 6 * gap, max = 2;
    const pad = 7 - days.length;
    let s = '<svg class="mg-spark" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true">' +
      '<line class="mg-spark-ref" x1="0" x2="' + W + '" y1="' + (H - H / max).toFixed(1) + '" y2="' + (H - H / max).toFixed(1) + '"/>';
    for (let i = 0; i < 7; i++) {
      const x = i * (bw + gap);
      const rec = days[i - pad];
      const e = rec && rec.entries[id];
      if (!e) { s += '<rect class="mg-spark-off" x="' + x + '" y="' + (H - 2) + '" width="' + bw + '" height="2" rx="1"/>'; continue; }
      const h = Math.max(2, Math.min(1, (e.pts || 0) / 200) * H);
      s += '<rect class="mg-spark-' + ((e.pts || 0) > 0 ? 'ok' : 'low') + '" x="' + x + '" y="' + (H - h).toFixed(1) + '" width="' + bw + '" height="' + h.toFixed(1) + '" rx="1.5"/>';
    }
    return s + '</svg>';
  }
  function expeditionOpen() {
    return C.views.some(function (v) { return v.id === 'expedition' && (!v.roles || v.roles.indexOf('manager') >= 0); });
  }
  function isLow() { return false; }   // без норми «відстає» не визначаємо
  function renderTeam(el) {
    if (!el) return;
    const t = C.myTeam();
    const ti = teamInfo();
    const last = C.lastEnteredDate();
    const rec = last ? C.day(last) : null;
    const st = rec ? dayStats(rec) : null;
    const lb = C.leaderboard('month', C.MY_TEAM);
    const days = C.lastDays(7).slice().reverse();
    const medal = ['👑', '🥈', '🥉'];

    const card =
      '<div class="k-card k-card-violet mg-pc">' +
        '<div class="mg-pc-head"><span class="mg-pc-ico">' + I('target', 28) + '</span>' +
          '<div class="mg-pc-txt"><div class="mg-pc-title">Бали команди</div><div class="mg-pc-sub">нарахування в пн, ср, пт</div></div>' +
          (expeditionOpen() ? '<button class="mg-pc-go" type="button" data-act="go-exp" aria-label="Експедиція команди">' + I('chevronR', 24) + '</button>' : '') +
        '</div>' +
        cols([
          { lbl: last ? shortDate(last) : 'Останнє', val: st && st.worked ? V.fmt(st.pts) : '—', sub: st && st.worked ? 'балів · ' + st.worked + ' ' + pl(st.worked, 'людина', 'людини', 'людей') : 'ще не було' },
          { lbl: 'Мета', val: Math.floor(ti.pct) + '%', sub: 'місяця' },
          { lbl: 'Місце', val: ti.place + '<small>/' + ti.teams + '</small>', sub: 'команд' },
        ]) +
      '</div>';

    // Рядок як у LeaderBoard: місце · портрет · [імʼя (+ «Підтримати») / % і 7 днів] · Point (на вузькому — під імʼям праворуч)
    const rows = lb.map(function (r) {
      const op = r.op;
      const h = opHist(op.id);
      const avg = avgPts(op.id, 5);
      const low = isLow(op.id);
      return '<button class="mg-op' + (r.place === 1 && r.value > 0 ? ' is-top' : '') + (low ? ' is-low' : '') + '" type="button" data-op="' + op.id + '">' +
        (r.place <= 3 && r.value > 0 ? '<span class="mg-place is-medal">' + medal[r.place - 1] + '</span>' : '<span class="mg-place">' + r.place + '</span>') +
        frame(op, 44) +
        '<span class="mg-op-main">' +
          '<span class="mg-op-l1"><span class="mg-op-name">' + esc(fullLF(op)) + '</span>' +
            (low ? '<span class="mg-support" title="Підтримати">' + I('heart', 12) + '<span>Підтримати</span></span>' : '') + '</span>' +
          '<span class="mg-op-l2"><span class="mg-op-pct is-' + (h.length ? 'ok' : 'none') + '" title="Середнє за нарахування">' + (h.length ? '~' + V.fmt(avg) : '—') + '</span>' + spark(op.id, days) + '</span>' +
          '<span class="mg-op-pts">' + coin() + V.fmt(r.value) + '</span>' +
        '</span>' +
      '</button>';
    }).join('');

    setHtml(el,
      '<div class="k-section mg-head"><div class="k-eyebrow">' + esc(t.name) + '</div><h1 class="k-page-title">Команда</h1></div>' +
      '<div class="k-section">' + card + '</div>' +
      '<div class="k-section"><div class="k-section-head"><h2>Оператори</h2><button class="k-link mg-link" type="button" data-act="rating">' + I('trophy', 16) + 'LeaderBoard</button></div>' +
        '<div class="mg-ops-cap"><span>5 днів · тиждень</span><span>Point · місяць</span></div>' +
        '<div class="mg-ops">' + rows + '</div></div>' +
      '<div class="k-section mg-team-act">' +
        (C.can('roster') ? '<button class="k-btn k-btn-ghost k-btn-sm" type="button" data-act="roster">' + I('users', 18) + 'Склад' + (C.absences(C.MY_TEAM).length ? ' · ' + C.absences(C.MY_TEAM).length + '🌴' : '') + '</button>' : '') +
        (C.can('progress') ? '<button class="k-btn k-btn-ghost k-btn-sm" type="button" data-act="progress">' + I('rocket', 18) + 'Прогрес ±</button>' : '') +
        '<button class="k-btn k-btn-ghost k-btn-sm" type="button" data-act="ann" aria-label="Оголошення команді">' + I('megaphone', 18) + 'Оголошення</button>' +
        '<button class="k-btn k-btn-ghost k-btn-sm" type="button" data-act="csv">' + I('download', 18) + 'Звіт CSV</button>' +
      '</div>');
  }
  function bindTeam(el) {
    el.addEventListener('click', function (e) {
      const t = e.target && e.target.closest ? e.target.closest('[data-act],[data-op]') : null;
      if (!t || !el.contains(t)) return;
      const op = t.getAttribute('data-op');
      if (op) { haptic(6); openOp(op); return; }
      switch (t.getAttribute('data-act')) {
        case 'ann': openAnn(); break;
        case 'csv': exportCsv(); break;
        case 'roster': openRoster(); break;
        case 'progress': openProgress(); break;
        case 'rating': go('rating'); break;
        case 'go-exp': go('expedition'); break;
        default: break;
      }
    });
  }

  /* ----- картка оператора (шторка) ----- */
  function kudosState() {
    const m = M();
    const today = C.today();
    if (m.kudos.d !== today) m.kudos = { d: today, n: 0, ids: [] };
    return m.kudos;
  }
  function kudosHtml(op) {
    const k = kudosState();
    const left = Math.max(0, kudosMax() - k.n);
    if (k.ids.indexOf(op.id) >= 0) return '<button class="k-btn k-btn-block" type="button" disabled>💐 Ви вже подякували сьогодні</button>';
    if (!left) return '<button class="k-btn k-btn-block" type="button" disabled>Ліміт: ' + kudosMax() + ' подяки на день</button>';
    return '<button class="k-btn k-btn-primary k-btn-block" type="button" data-kudos="' + op.id + '">' + I('heart', 20) + 'Подякувати +' + kudosPoint() + ' Point</button>' +
      '<div class="mg-note">Сьогодні ще ' + left + ' з ' + kudosMax() + '</div>';
  }
  function giveKudos(id) {
    const k = kudosState();
    const op = C.op(id);
    if (!op) return false;
    if (k.n >= kudosMax()) { V.toast('Ліміт: ' + kudosMax() + ' подяки на день', 'danger'); return false; }
    if (k.ids.indexOf(id) >= 0) { V.toast('Цьому оператору ви вже подякували сьогодні'); return false; }
    k.n++;
    k.ids.push(id);
    C.addFeed('💐', 'Подяка від керівника: ' + op.short + ' (+' + kudosPoint() + ' Point)', { team: op.team, kind: 'kudos', opId: id, act: 'Подяка від керівника', val: '+' + kudosPoint() });
    if (id === 'me') C.notifyMe('💐', 'Керівник дякує вам: +' + kudosPoint() + ' Point', { title: 'Подяка', go: 'wallet', toast: false });
    C.addCoins(id, kudosPoint(), 'Подяка керівника'); // зберігає стан і шле 'change'
    haptic([10, 30, 10]);
    V.toast('💐 Подяку надіслано: ' + esc(op.short) + ' +' + kudosPoint() + ' Point', 'success');
    return true;
  }
  function openOp(id) {
    const op = C.op(id);
    if (!op) return;
    const s = C.opState(id);
    const hist = opHist(id);
    const lb = C.leaderboard('month', C.MY_TEAM);
    const me = lb.find(function (r) { return r.op.id === id; });
    const avg = avgPts(id, 5);
    const reqs = C.requests({ opId: id }).slice(0, 5);
    const pendN = reqs.filter(function (r) { return r.status === 'pending'; }).length;
    const days = hist.slice(-7).reverse().map(function (h) {
      const rec = C.day(h.d);
      const e = rec && rec.entries[id];
      return '<div class="k-row"><div class="k-row-main"><div class="k-row-title">' + esc(C.fmtDate(h.d)) + '</div>' +
        '<div class="k-row-sub">' + (e ? 'нарахування' : 'без балів') + '</div></div><b class="mg-pts' + (e ? '' : ' is-zero') + '">' + (e ? '+' + V.fmt(e.pts) : '—') + '</b></div>';
    }).join('');
    const prizes = reqs.map(function (r) {
      return '<div class="k-row mg-hist-row"><span class="mg-req-ico is-sm">' + prizePic(r, 36) + '</span><div class="k-row-main"><div class="k-row-title">' + esc(r.title) + '</div>' +
        '<div class="k-row-sub">' + statusTag(C.reqState(r)) + ' · ' + esc(sourceLabel(r)) + ' · ' + esc(shortDate(r.date || C.today())) + '</div></div></div>';
    }).join('');
    const low = isLow(id);
    const tip = TIPS[(id.length + Number(id.replace(/\D/g, '') || 0)) % TIPS.length];
    const m = V.modal({
      title: fullLF(op),
      body:
        '<div class="mg-sheet">' +
          '<div class="mg-sheet-top">' + frame(op, 72, { lvl: true }) + '<div class="mg-sheet-sub"><b>' + (me ? me.place : '—') + ' місце</b><span>' + esc(C.myTeam().name) + (op.isMe ? ' · демо-гравець' : '') + '</span></div></div>' +
          cols([
            { lbl: 'Середнє', val: hist.length ? V.fmt(avg) : '—', sub: 'балів за раз' },
            { lbl: 'Бали', val: V.fmt(me ? me.value : 0), sub: 'цей місяць' },
            { lbl: 'Point', val: V.fmt(C.available(id)), sub: 'вільні' },
          ]) +
          (low ? '<div class="mg-tip">💬 ' + esc(tip) + '</div>' : '') +
          '<div id="mg-kudos">' + kudosHtml(op) + '</div>' +
          (C.can('points') ? '<button class="k-btn k-btn-ghost k-btn-block mg-adj-btn" type="button" data-act="adj">' + I('coins', 18) + 'Point ± · баланс ' + V.fmt(C.available(id)) + '</button>' : '') +
          '<div class="mg-sec">Останні нарахування</div>' +
          (days ? '<div class="k-list">' + days + '</div>' : '<div class="k-empty">Ще не було нарахувань.</div>') +
          '<div class="mg-sec">Призи</div>' +
          (prizes ? '<div class="k-list">' + prizes + '</div>' : '<div class="k-empty">Запитів ще не було.</div>') +
        '</div>',
      actions: pendN ? [{ label: 'До запитів · ' + pendN, kind: 'ghost', onClick: function () { go('mgr-requests'); } }] : [],
    });
    const adj = m.el.querySelector('[data-act="adj"]');
    if (adj) adj.onclick = function () { m.close(); setTimeout(function () { openPoints(id); }, 220); };
    const box = m.el.querySelector('#mg-kudos');
    if (box) box.addEventListener('click', function (e) {
      const kb = e.target.closest ? e.target.closest('[data-kudos]') : null;
      if (!kb) return;
      if (giveKudos(id)) {
        box.innerHTML = kudosHtml(op);
        try { V.confetti(30); } catch (x) { /* ignore */ }
      }
    });
  }

  /* ----- оголошення команді ----- */
  function openAnn() {
    const m = V.modal({
      title: 'Оголошення команді',
      body:
        '<div class="mg-sheet">' +
          '<textarea id="mg-ann-ta" class="mg-ta" rows="4" maxlength="200" placeholder="Напр.: завтра пік дзвінків з 10:00" aria-label="Текст оголошення"></textarea>' +
          '<div class="mg-ann-cnt" id="mg-ann-cnt">0 / 200</div>' +
          '<div class="mg-chips">' + ANN_TEMPLATES.map(function (x, i) { return '<button class="mg-chip-btn" type="button" data-tpl="' + i + '">' + esc(x) + '</button>'; }).join('') + '</div>' +
        '</div>',
      actions: [
        { label: 'Скасувати', kind: 'ghost' },
        {
          label: 'Опублікувати', kind: 'primary',
          onClick: function (ov) {
            const ta = ov.querySelector('#mg-ann-ta');
            const text = (ta ? ta.value : '').replace(/\s+/g, ' ').trim().slice(0, 200);
            if (text.length < 3) { V.toast('Напишіть хоча б кілька слів', 'danger'); try { ta.focus(); } catch (e) { /* ignore */ } return false; }
            C.addFeed('📣', text, { team: C.MY_TEAM, kind: 'announce' });
            C.notifyMe('📣', text, { title: 'Оголошення керівника', toast: false }); // «я» — у команді ТМ6
            C.save();
            C.emit('change');
            haptic([10, 30, 10]);
            V.toast('📣 Опубліковано — команда побачить у сповіщеннях', 'success');
          },
        },
      ],
    });
    const ta = m.el.querySelector('#mg-ann-ta'), cnt = m.el.querySelector('#mg-ann-cnt');
    function upd() { if (ta && cnt) cnt.textContent = ta.value.length + ' / 200'; }
    if (ta) ta.addEventListener('input', upd);
    m.el.querySelectorAll('[data-tpl]').forEach(function (b) {
      b.onclick = function () { if (ta) { ta.value = ANN_TEMPLATES[Number(b.getAttribute('data-tpl'))] || ''; upd(); } };
    });
  }

  /* ----- звіт CSV (останні 14 днів) ----- */
  function csvCell(v) {
    const s = v == null ? '' : String(v);
    return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function exportCsv() {
    const days = C.lastDays(14).slice().reverse();
    if (!days.length) { V.toast('Ще немає даних для звіту', 'danger'); return; }
    const t = C.myTeam();
    const lines = [['Дата', 'Норма дня', 'Прізвище', 'Імʼя', 'Видачі', 'Результат, %', 'Point']];
    days.forEach(function (rec) {
      members().forEach(function (op) {
        const e = rec.entries[op.id];
        lines.push([rec.date, fmtProj(rec.norm), lastName(op), op.first, e ? e.i : 'вихідний', e ? Math.round(e.eff * 100) : '', e && e.coins != null ? e.coins : '']);
      });
    });
    const csv = '﻿' + lines.map(function (r) { return r.map(csvCell).join(';'); }).join('\r\n');
    const name = 'vpdk-' + t.name.toLowerCase() + '-' + days[0].date + '_' + days[days.length - 1].date + '.csv';
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = name; a.rel = 'noopener'; a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 2000);
      haptic(10);
      V.toast('⬇️ ' + esc(name), 'success');
    } catch (e) {
      console.error(e);
      V.toast('Не вдалося сформувати файл у цьому браузері', 'danger');
    }
  }

  /* ==========================================================
     4. ВНЕСЕННЯ: табло команд, нагадування, свята, пропущені дні, інші дні
     ========================================================== */
  function minutesOf(t) { const p = String(t || '0:0').split(':'); return Number(p[0]) * 60 + Number(p[1]); }
  function dayLabel(d) {
    if (d === C.today()) return 'Сьогодні';
    if (d === C.addDays(C.today(), 1)) return 'Завтра';
    return C.fmtDate(d).split(',')[0] + ' ' + shortDate(d);
  }
  // Вікно внесення за реальним годинником (у демо — лише підказка, вносити можна будь-коли)
  function remindHtml() {
    const now = new Date();
    const m = now.getHours() * 60 + now.getMinutes();
    const from = C.cfg('schedule.from'), to = C.cfg('schedule.to'), rem = C.cfg('schedule.remind');
    if (m >= minutesOf(to)) return '<div class="k-section"><div class="mg-remind is-late">⌛ Час внесення минув о ' + esc(to) + '. Внесіть якнайшвидше — інакше адмін внесе замість вас.</div></div>';
    if (m >= minutesOf(rem)) {
      const left = minutesOf(to) - m;
      return '<div class="k-section"><div class="mg-remind">⏰ До ' + esc(to) + ' лишилось ' + (left >= 60 ? Math.floor(left / 60) + ' год ' : '') + (left % 60) + ' хв — внесіть дані за вчора.</div></div>';
    }
    if (m < minutesOf(from)) return '<div class="k-section"><div class="mg-remind is-info">🕑 Внесення — з ' + esc(from) + ' до ' + esc(to) + '. У демо можна вносити будь-коли.</div></div>';
    return '';
  }
  // Демо: інші ТМ вносять свої команди в різний час (у реальній версії — дані сервера)
  function teamBoard(date) {
    const rec = C.day(date);
    if (C.isDept()) {
      const st = C.teamDayStatus(date);
      return st.map(function (x) { return { team: C.team(x.team), mine: x.team === entryTeam(), done: x.done, at: x.at ? hhmm(x.at) : (x.done ? '✓' : '') }; });
    }
    return C.TEAMS.map(function (t) {
      if (t.id === C.MY_TEAM) { const lg = M().log[date]; return { team: t, mine: true, done: !!rec, at: rec ? (lg && lg.at ? hhmm(lg.at) : '✓') : '' }; }
      const r = V.rng('board-' + date + '-' + t.id);
      const early = r() < 0.6, mins = 14 * 60 + 5 + Math.floor(r() * 170);
      const done = !!rec || early;
      return { team: t, done: done, at: done ? pad2(Math.floor(mins / 60)) + ':' + pad2(mins % 60) : '' };
    });
  }
  function boardHtml(date) {
    const b = teamBoard(date);
    const n = b.filter(function (x) { return x.done; }).length;
    const wait = b.filter(function (x) { return !x.done && !x.mine; }).map(function (x) { return x.team.name; });
    return '<div class="k-section"><div class="k-card mg-board">' +
      '<div class="mg-board-head"><b>Внесення команд</b><span>' + n + ' з ' + b.length + '</span></div>' +
      '<div class="mg-board-row">' + b.map(function (x) {
        return '<span class="mg-bchip' + (x.done ? ' is-done' : '') + (x.mine ? ' is-mine' : '') + '"><b>' + esc(x.team.name) + '</b><small>' + (x.done ? esc(x.at) : 'чекаємо') + '</small></span>';
      }).join('') + '</div>' +
      '<div class="mg-board-note">Норма дня — середнє по всіх командах, тож поки внесли не всі, вона попередня. Не внесли до ' + esc(C.cfg('schedule.to')) +
        ' — адмін вносить замість ТМ до ' + esc(C.cfg('schedule.close')) + ', інакше день команди не зараховується (серії не згорають).</div>' +
      (wait.length && C.rights() === 'admin' ? '<button class="k-btn k-btn-ghost k-btn-sm mg-board-btn" type="button" data-act="remind" data-teams="' + esc(wait.join(', ')) + '">' + I('bell', 16) + 'Нагадати: ' + esc(wait.join(', ')) + '</button>' : '') +
    '</div></div>';
  }
  function missedHtml() {
    const list = C.missedDays();
    if (!list.length) return '';
    return '<div class="k-section"><div class="k-card mg-missed"><div class="mg-board-head"><b>Пропущені дні</b><span>' + list.length + '</span></div>' +
      '<div class="mg-chips">' + list.map(function (d) { return '<button class="mg-chip-btn" type="button" data-late="' + d + '">' + I('plus', 14) + ' ' + esc(C.fmtDate(d)) + '</button>'; }).join('') + '</div>' +
      '<div class="mg-board-note">Point за видачі нарахуються, серії не зміняться.</div></div></div>';
  }
  function otherDaysHtml(cur) {
    const list = C.amendableDays().filter(function (d) { return d !== cur && !C.day(d).holiday; }).slice(0, 12);
    if (!list.length) return '';
    return '<div class="k-section"><details class="k-card mg-hist mg-other"><summary><span>Виправити інший день</span><span class="mg-hist-n">' + list.length + '</span>' + I('chevronD', 20) + '</summary>' +
      '<div class="mg-chips">' + list.map(function (d) { return '<button class="mg-chip-btn" type="button" data-amend-date="' + d + '">' + esc(C.fmtDate(d).split(',')[0] + ' ' + shortDate(d)) + '</button>'; }).join('') + '</div>' +
      '<div class="mg-board-note">Point і результат команди перерахуються; серії старих днів не змінюються.</div></details></div>';
  }
  function holidayHtml(date) {
    return headHtml('Видачі за вчора', date) +
      '<div class="k-section"><div class="k-card mg-pc mg-holiday"><div class="mg-pc-head"><span class="mg-pc-ico">🎉</span>' +
        '<div class="mg-pc-txt"><div class="mg-pc-title">Святковий день</div><div class="mg-pc-sub">Вносити не потрібно — серії не згорають</div></div></div>' +
        '<button class="k-btn k-btn-ghost k-btn-block" type="button" data-act="holiday-enter">' + I('edit', 18) + 'Хтось працював — внести дані</button></div></div>' +
      missedHtml();
  }
  function absTag(op) {
    const a = E.rowDate ? C.absenceOf(op.id, E.rowDate) : null;
    return a ? ' <span class="mg-abs">' + esc(C.ABSENCE[a.kind]) + '</span>' : (op.isNew && op.since && C.diffDays(op.since, C.today()) <= 14 ? ' <span class="mg-abs is-new">новий</span>' : '');
  }

  /* ----- пропущений день ----- */
  function startLate(date) {
    if (C.missedDays().indexOf(date) < 0) return;
    const off = {};
    members().forEach(function (op) { if (C.absenceOf(op.id, date)) off[op.id] = true; });
    const m = M();
    m.late = { date: date, n: {}, off: off, proj: '' };
    m.amend = null;
    E.showErrors = false; E.justSaved = null;
    C.save(); haptic(8);
    renderEntry();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* ignore */ }
  }
  function submitLate() {
    const f = E.form;
    if (!f || f.mode !== 'late') return;
    const v = validate(f);
    if (!v) return;
    const pv = C.previewDay(f.date, v.ov, v.proj);
    V.modal({
      title: 'Внести ' + C.fmtDate(f.date, { weekday: false }) + '?',
      body: '<div class="mg-sheet">' + summaryCols(dayStats(pv)) +
        '<div class="mg-sheet-line">Норма дня <b>' + C.fmt1(pv.norm) + '</b> · ' + esc(normSub(pv)) + '</div>' +
        '<p class="mg-lead">Пропущений день: Point нарахуються з множником ×1, серії не зміняться, дохід міста за цей день не нараховується.</p></div>',
      actions: [{ label: 'Назад', kind: 'ghost', value: false }, { label: 'Внести', kind: 'primary', value: true }],
      onClose: function (x) { if (x === true) doLate(f.date, v.ov, v.proj); },
    });
  }
  function doLate(date, ov, proj) {
    const m = M();
    if (C.isDept()) { M().late = null; deptSubmit(date, ov, proj); return; }
    const res = C.enterDay(date, ov, proj, { by: 'manager', late: true });
    m.late = null;
    cancelSave();
    if (!res) { V.toast('Не вдалося внести — день уже є або він з минулого сезону', 'danger'); renderEntry(); return; }
    m.log[date] = { at: Date.now(), proj: proj > 0, late: true };
    C.save();
    haptic([12, 40, 12]);
    V.toast('📥 Пропущений день ' + esc(C.fmtDate(date)) + ' внесено', 'success');
    renderEntry();
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (e) { /* ignore */ }
  }

  /* ==========================================================
     5. ДАТА ВИКОРИСТАННЯ ПЕРЕРВ (ліміт хвилин на день — налаштування «Призи»)
     ========================================================== */
  function useDays() {
    const out = [];
    let d = C.today();
    for (let i = 0; out.length < 7 && i < 21; i++) { if (!C.isHoliday(d)) out.push(d); d = C.addDays(d, 1); }
    return out;
  }
  function fitsDay(minutes, date) { const cap = C.cfg('prizes.breakCap'); return !cap || C.breakLoad(C.MY_TEAM, date) + minutes <= cap; }
  function autoUseDate(r) {
    const p = C.PRIZES[r.prizeId];
    if (!p || !p.minutes) return null;
    const ds = useDays();
    return ds.find(function (d) { return fitsDay(p.minutes, d); }) || ds[ds.length - 1];
  }
  function pickUseDate(r, cb) {
    const p = C.PRIZES[r.prizeId];
    if (!p || !p.minutes) { cb(null); return; }
    const cap = C.cfg('prizes.breakCap');
    const days = useDays();
    let sel = autoUseDate(r);
    const op = C.op(r.opId);
    const m = V.modal({
      title: 'Коли використати?',
      body: '<div class="mg-sheet">' +
        '<div class="mg-req-prize"><span class="mg-req-ico">' + prizePic(r, 44) + '</span><div class="mg-req-txt"><div class="mg-req-title">' + esc(r.title) + '</div><div class="mg-req-src">' + esc(op ? fullLF(op) : '') + '</div></div></div>' +
        '<div class="mg-sec">День перерви' + (cap ? ' · ліміт команди ' + cap + ' хв на день' : '') + '</div>' +
        '<div class="mg-days" id="mg-days"></div>' +
        '<p class="mg-lead" id="mg-days-note"></p></div>',
      actions: [{ label: 'Назад', kind: 'ghost' }, { label: 'Погодити', kind: 'primary', onClick: function () { cb(sel); } }],
    });
    function draw() {
      const box = m.el.querySelector('#mg-days');
      box.innerHTML = days.map(function (d) {
        const load = C.breakLoad(C.MY_TEAM, d), ok = fitsDay(p.minutes, d);
        return '<button class="mg-day' + (d === sel ? ' is-on' : '') + (ok ? '' : ' is-full') + '" type="button" data-day="' + d + '" aria-pressed="' + (d === sel) + '">' +
          '<b>' + esc(dayLabel(d)) + '</b><small>' + (cap ? load + ' / ' + cap + ' хв' : load ? load + ' хв' : 'вільно') + '</small></button>';
      }).join('');
      const full = !fitsDay(p.minutes, sel);
      m.el.querySelector('#mg-days-note').textContent = full ? '⚠️ Цього дня ліміт перерв уже вичерпано — погодите понад ліміт.' : 'Оператор побачить дату в «Моїх призах».';
      box.querySelectorAll('[data-day]').forEach(function (b) { b.onclick = function () { sel = b.getAttribute('data-day'); haptic(5); draw(); }; });
    }
    draw();
  }
  function loadHtml() {
    const cap = C.cfg('prizes.breakCap');
    const days = useDays().slice(0, 4);
    return '<div class="k-section"><div class="mg-load">' + days.map(function (d) {
      const l = C.breakLoad(C.MY_TEAM, d);
      return '<div class="mg-load-d' + (cap && l >= cap ? ' is-full' : '') + '"><span>' + esc(dayLabel(d)) + '</span><b>' + l + (cap ? '<small>/' + cap + '</small>' : '') + '</b></div>';
    }).join('') + '</div><div class="mg-board-note">Хвилин перерв-призів команди за днями' + (cap ? ' · ліміт ' + cap + ' хв' : '') + '</div></div>';
  }

  /* ==========================================================
     6. POINT ± ОПЕРАТОРУ · ПРОГРЕС ± КОМАНДІ
     ========================================================== */
  const ADJ_REASONS = ['Допомога колегам', 'Якість дзвінків', 'Наставництво новачка', 'Помилка в даних', 'Порушення правил'];
  const PROG_REASONS = ['Квест відділу', 'Виправлення помилки', 'Бонус за якість', 'Порушення правил'];
  function amountBox(sign, val) {
    return '<div class="kl-gift-amt"><button class="mg-step-btn" type="button" data-d="-1" aria-label="Менше">' + I('minus', 22) + '</button>' +
      '<b class="kl-gift-val">' + (sign > 0 ? '+' : '−') + val + '</b>' +
      '<button class="mg-step-btn is-plus" type="button" data-d="1" aria-label="Більше">' + I('plus', 22) + '</button></div>';
  }
  function chipsHtml(list, attr, cur, fmt) {
    return '<div class="mg-chips">' + list.map(function (x) {
      return '<button class="mg-chip-btn" type="button" data-' + attr + '="' + esc(String(x)) + '" aria-pressed="' + (String(cur) === String(x)) + '">' + esc(fmt ? fmt(x) : String(x)) + '</button>';
    }).join('') + '</div>';
  }
  function openPoints(id) {
    const op = C.op(id);
    if (!op) return;
    const a = { sign: 1, amount: 50, reason: '' };
    const m = V.modal({
      title: 'Point ± · ' + fullLF(op),
      body: '<div class="mg-sheet" id="mg-adj"></div>',
      actions: [
        { label: 'Скасувати', kind: 'ghost' },
        {
          label: 'Застосувати', kind: 'primary',
          onClick: function () {
            const res = C.adjustCoins(id, a.sign * a.amount, a.reason);
            if (!res.ok) { V.toast(esc(res.error), 'danger'); return false; }
            haptic([10, 30, 10]);
            V.toast((res.delta > 0 ? '➕ Нараховано ' : '➖ Списано ') + V.fmt(Math.abs(res.delta)) + ' Point · ' + esc(op.short), 'success');
          },
        },
      ],
    });
    const host = m.el.querySelector('#mg-adj');
    function draw() {
      const left = C.manualLeft(id);
      host.innerHTML =
        '<div class="mg-sheet-top">' + frame(op, 56) + '<div class="mg-sheet-sub"><b>Баланс ' + V.fmt(C.available(id)) + ' Point</b><span>' +
          (left === Infinity ? 'Адмін — без ліміту' : 'Ваш ліміт на людину цього місяця: ще ' + V.fmt(left) + ' Point') + '</span></div></div>' +
        '<div class="k-seg mg-adj-seg"><button type="button" data-sign="1" aria-pressed="' + (a.sign > 0) + '">+ Нарахувати</button><button type="button" data-sign="-1" aria-pressed="' + (a.sign < 0) + '">− Списати</button></div>' +
        amountBox(a.sign, V.fmt(a.amount)) +
        chipsHtml([20, 50, 100, 200], 'amt', a.amount) +
        '<div class="mg-sec">Причина · оператор побачить</div>' +
        chipsHtml(ADJ_REASONS, 'reason', a.reason) +
        '<input class="mg-input" id="mg-adj-r" type="text" maxlength="80" placeholder="Або напишіть свою причину" value="' + esc(ADJ_REASONS.indexOf(a.reason) < 0 ? a.reason : '') + '">' +
        '<p class="mg-lead">Не впливає на рейтинг — лише на баланс. Зміна потрапить у журнал адміна.</p>';
      host.querySelectorAll('[data-sign]').forEach(function (b) { b.onclick = function () { a.sign = Number(b.getAttribute('data-sign')); draw(); }; });
      host.querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { a.amount = Math.max(10, Math.min(5000, a.amount + Number(b.getAttribute('data-d')) * 10)); haptic(5); draw(); }; });
      host.querySelectorAll('[data-amt]').forEach(function (b) { b.onclick = function () { a.amount = Number(b.getAttribute('data-amt')); draw(); }; });
      host.querySelectorAll('[data-reason]').forEach(function (b) { b.onclick = function () { a.reason = a.reason === b.getAttribute('data-reason') ? '' : b.getAttribute('data-reason'); draw(); }; });
      const inp = host.querySelector('#mg-adj-r');
      inp.oninput = function () { a.reason = inp.value.trim(); host.querySelectorAll('[data-reason]').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); };
    }
    draw();
  }
  function openProgress() {
    const a = { team: C.MY_TEAM, sign: 1, pct: 2, reason: '' };
    const m = V.modal({
      title: 'Прогрес експедиції ±',
      body: '<div class="mg-sheet" id="mg-prog"></div>',
      actions: [
        { label: 'Скасувати', kind: 'ghost' },
        {
          label: 'Застосувати', kind: 'primary',
          onClick: function () {
            const n = a.sign * Math.max(1, Math.round(C.teamGoal(a.team) * a.pct / 100));
            const res = C.adjustTeam(a.team, n, a.reason);
            if (!res.ok) { V.toast(esc(res.error), 'danger'); return false; }
            haptic([10, 30, 10]);
            V.toast('🚀 ' + esc(C.team(a.team).name) + ': ' + (res.n > 0 ? '+' : '−') + C.fmt1(Math.abs(res.n) / C.teamGoal(a.team) * 100) + '% прогресу', 'success');
          },
        },
      ],
    });
    const host = m.el.querySelector('#mg-prog');
    function draw() {
      const goal = C.teamGoal(a.team), cur = C.teamPct(a.team);
      const n = Math.max(1, Math.round(goal * a.pct / 100));
      const next = Math.max(0, cur + a.sign * a.pct);
      host.innerHTML =
        '<div class="k-filters mg-prog-teams">' + C.TEAMS.map(function (t) { return '<button class="k-filter" type="button" data-team="' + t.id + '" aria-pressed="' + (a.team === t.id) + '">' + esc(t.name) + '</button>'; }).join('') + '</div>' +
        '<div class="mg-prog-now"><span>Зараз <b>' + C.fmt1(cur) + '%</b></span>' + I('chevronR', 16) + '<span>буде <b>' + C.fmt1(next) + '%</b></span></div>' +
        '<div class="k-seg mg-adj-seg"><button type="button" data-sign="1" aria-pressed="' + (a.sign > 0) + '">+ Додати</button><button type="button" data-sign="-1" aria-pressed="' + (a.sign < 0) + '">− Зняти</button></div>' +
        amountBox(a.sign, a.pct + '%') +
        '<div class="mg-note">= ' + (a.sign > 0 ? '+' : '−') + V.fmt(n) + ' Point палива (мета ' + V.fmt(goal) + ')</div>' +
        chipsHtml([1, 2, 5, 10], 'pct', a.pct, function (x) { return x + '%'; }) +
        '<div class="mg-sec">Причина · побачить уся команда</div>' +
        chipsHtml(PROG_REASONS, 'reason', a.reason) +
        '<input class="mg-input" id="mg-prog-r" type="text" maxlength="80" placeholder="Або напишіть свою причину" value="' + esc(PROG_REASONS.indexOf(a.reason) < 0 ? a.reason : '') + '">' +
        '<p class="mg-lead">Відкриті планети не закриваються. Зміна потрапить у журнал і стрічку.</p>';
      host.querySelectorAll('[data-team]').forEach(function (b) { b.onclick = function () { a.team = b.getAttribute('data-team'); draw(); }; });
      host.querySelectorAll('[data-sign]').forEach(function (b) { b.onclick = function () { a.sign = Number(b.getAttribute('data-sign')); draw(); }; });
      host.querySelectorAll('[data-d]').forEach(function (b) { b.onclick = function () { a.pct = Math.max(1, Math.min(50, a.pct + Number(b.getAttribute('data-d')))); haptic(5); draw(); }; });
      host.querySelectorAll('[data-pct]').forEach(function (b) { b.onclick = function () { a.pct = Number(b.getAttribute('data-pct')); draw(); }; });
      host.querySelectorAll('[data-reason]').forEach(function (b) { b.onclick = function () { a.reason = a.reason === b.getAttribute('data-reason') ? '' : b.getAttribute('data-reason'); draw(); }; });
      const inp = host.querySelector('#mg-prog-r');
      inp.oninput = function () { a.reason = inp.value.trim(); host.querySelectorAll('[data-reason]').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); }); };
    }
    draw();
  }

  /* ==========================================================
     7. СКЛАД КОМАНДИ: новачки, відпустки, переведення, звільнення
     ========================================================== */
  function byLast(a, b) { return lastName(a).localeCompare(lastName(b), 'uk') || a.first.localeCompare(b.first, 'uk'); }
  function openRoster() {
    const m = V.modal({ title: 'Склад · ' + C.myTeam().name, body: '<div class="mg-sheet" id="mg-ros"></div>', actions: [] });
    const host = m.el.querySelector('#mg-ros');
    function draw() {
      const list = C.teamMembers(C.MY_TEAM).slice().sort(byLast);
      const abs = C.absences(C.MY_TEAM);
      const today = C.today();
      host.innerHTML =
        '<div class="mg-ros-sum">' + list.length + ' ' + pl(list.length, 'людина', 'людини', 'людей') + ' · мета команди ' + V.fmt(C.teamGoal(C.MY_TEAM)) + ' Point</div>' +
        '<button class="k-btn k-btn-soft k-btn-block" type="button" data-act="add">' + I('plus', 18) + 'Додати оператора</button>' +
        (abs.length ? '<div class="mg-sec">Відпустки й лікарняні</div><div class="k-list">' + abs.map(function (a) {
          const op = C.op(a.opId);
          return '<div class="k-row">' + frame(op, 34) + '<div class="k-row-main"><div class="k-row-title">' + esc(shortLF(op)) + '</div><div class="k-row-sub">' + esc(C.ABSENCE[a.kind]) + ' · ' + esc(shortDate(a.from)) + ' – ' + esc(shortDate(a.to)) + '</div></div>' +
            '<button class="mg-used-btn is-x" type="button" data-unabs="' + a.id + '" aria-label="Скасувати">' + I('x', 16) + '</button></div>';
        }).join('') + '</div>' : '') +
        '<div class="mg-sec">Люди</div><div class="k-list">' + list.map(function (op) {
          const tags = [];
          const r = C.roleOf(op.id);
          if (r) tags.push(C.ROLE_NAMES[r]);
          const a = C.absenceOf(op.id, today);
          if (a) tags.push(C.ABSENCE[a.kind] + ' до ' + shortDate(a.to));
          if (op.since) tags.push('з ' + shortDate(op.since));
          const w = C.memberWeight(op);
          if (w < 0.999) tags.push('мета ' + Math.round(w * 100) + '%');
          return '<button class="k-row mg-ros-row" type="button" data-ros="' + op.id + '">' + frame(op, 36) +
            '<div class="k-row-main"><div class="k-row-title">' + esc(fullLF(op)) + '</div><div class="k-row-sub">' + esc(tags.join(' · ') || 'у команді') + '</div></div>' + I('chevronR', 18) + '</button>';
        }).join('') + '</div>';
      host.querySelector('[data-act="add"]').onclick = function () { openAddOp(draw); };
      host.querySelectorAll('[data-ros]').forEach(function (b) { b.onclick = function () { openRosterOp(b.getAttribute('data-ros'), draw); }; });
      host.querySelectorAll('[data-unabs]').forEach(function (b) { b.onclick = function () { if (C.removeAbsence(b.getAttribute('data-unabs'))) { V.toast('Скасовано'); draw(); } }; });
    }
    draw();
  }
  function openRosterOp(id, after) {
    const op = C.op(id);
    if (!op) return;
    const a = { kind: 'vacation', start: C.today(), len: 7 };
    const others = C.TEAMS.filter(function (t) { return t.id !== op.team; });
    const m = V.modal({ title: fullLF(op), body: '<div class="mg-sheet" id="mg-rop"></div>', actions: [] });
    const host = m.el.querySelector('#mg-rop');
    function done(msg) { V.toast(msg, 'success'); m.close(); if (after) setTimeout(after, 60); }
    function draw() {
      const end = C.addDays(a.start, a.len - 1);
      const starts = [[C.today(), 'Сьогодні'], [C.addDays(C.today(), 1), 'Завтра'], [C.addDays(C.today(), 7), 'Через тиждень']];
      host.innerHTML =
        '<div class="mg-sec">Відпустка або лікарняний</div>' +
        '<div class="k-seg"><button type="button" data-kind="vacation" aria-pressed="' + (a.kind === 'vacation') + '">Відпустка</button><button type="button" data-kind="sick" aria-pressed="' + (a.kind === 'sick') + '">Лікарняний</button></div>' +
        '<div class="mg-sec">З якого дня</div>' +
        '<div class="mg-chips">' + starts.map(function (s) { return '<button class="mg-chip-btn" type="button" data-start="' + s[0] + '" aria-pressed="' + (a.start === s[0]) + '">' + esc(s[1]) + '</button>'; }).join('') + '</div>' +
        '<div class="mg-sec">Скільки днів</div>' + chipsHtml([1, 3, 5, 7, 14], 'len', a.len) +
        '<button class="k-btn k-btn-primary k-btn-block" type="button" data-act="abs">' + I('calendar', 18) + esc(shortDate(a.start) + ' – ' + shortDate(end)) + ' · зберегти</button>' +
        '<p class="mg-lead">У ці дні рядок у «Внесенні» вже буде позначено як вихідний.</p>' +
        (op.isMe ? '<p class="mg-lead">Демо-гравця не можна перевести чи звільнити.</p>' :
          '<div class="mg-sec">Перевести в іншу команду</div>' +
          '<div class="mg-chips">' + others.map(function (t) { return '<button class="mg-chip-btn" type="button" data-move="' + t.id + '">' + esc(t.icon + ' ' + t.name) + '</button>'; }).join('') + '</div>' +
          '<p class="mg-lead">Бали сезону переходять разом із людиною.</p>' +
          '<button class="k-btn k-btn-danger k-btn-block mg-gone-btn" type="button" data-act="gone">Звільнити</button>');
      host.querySelectorAll('[data-kind]').forEach(function (b) { b.onclick = function () { a.kind = b.getAttribute('data-kind'); draw(); }; });
      host.querySelectorAll('[data-start]').forEach(function (b) { b.onclick = function () { a.start = b.getAttribute('data-start'); draw(); }; });
      host.querySelectorAll('[data-len]').forEach(function (b) { b.onclick = function () { a.len = Number(b.getAttribute('data-len')); draw(); }; });
      host.querySelector('[data-act="abs"]').onclick = function () {
        const res = C.setAbsence(id, a.start, C.addDays(a.start, a.len - 1), a.kind);
        if (!res.ok) { V.toast(esc(res.error), 'danger'); return; }
        done('🌴 ' + esc(op.short) + ': ' + esc(C.ABSENCE[a.kind].toLowerCase()) + ' збережено');
      };
      host.querySelectorAll('[data-move]').forEach(function (b) {
        b.onclick = function () {
          const t = C.team(b.getAttribute('data-move'));
          V.confirm('Перевести в ' + t.name + '?', esc(op.name) + ' переходить у ' + esc(t.name) + ' разом із балами сезону.', 'Перевести').then(function (ok) {
            if (!ok) return;
            const res = C.moveOperator(id, t.id);
            if (!res.ok) { V.toast(esc(res.error), 'danger'); return; }
            done('🔁 ' + esc(op.short) + ' → ' + esc(t.name));
          });
        };
      });
      const gone = host.querySelector('[data-act="gone"]');
      if (gone) gone.onclick = function () {
        V.confirm('Звільнити ' + op.name + '?', 'Людина зникне зі списків і рейтингу. Її бали лишаються в команді, а мета зменшиться пропорційно невідпрацьованим дням. Скасувати можна в журналі адміна.', 'Звільнити').then(function (ok) {
          if (!ok) return;
          const res = C.removeOperator(id);
          if (!res.ok) { V.toast(esc(res.error), 'danger'); return; }
          done('👋 ' + esc(op.short) + ' — звільнено');
        });
      };
    }
    draw();
  }
  function openAddOp(after) {
    const admin = C.rights() === 'admin';
    let team = C.MY_TEAM;
    const m = V.modal({
      title: 'Новий оператор',
      body: '<div class="mg-sheet">' +
        '<input class="mg-input" id="mg-new-name" type="text" maxlength="40" placeholder="Імʼя Прізвище" autocomplete="off" aria-label="Імʼя і прізвище">' +
        (admin ? '<div class="mg-sec">Команда</div><div class="k-filters" id="mg-new-team">' + C.TEAMS.map(function (t) { return '<button class="k-filter" type="button" data-team="' + t.id + '" aria-pressed="' + (t.id === team) + '">' + esc(t.name) + '</button>'; }).join('') + '</div>' : '') +
        '<p class="mg-lead">Починає з сьогодні. Мета команди зросте пропорційно дням, що лишилися до кінця місяця.</p></div>',
      actions: [
        { label: 'Скасувати', kind: 'ghost' },
        {
          label: 'Додати', kind: 'primary',
          onClick: function (ov) {
            const res = C.addOperator(ov.querySelector('#mg-new-name').value, team);
            if (!res.ok) { V.toast(esc(res.error), 'danger'); return false; }
            V.toast('👋 ' + esc(res.op.name) + ' — у команді ' + esc(C.team(team).name), 'success');
            if (after) setTimeout(after, 60);
          },
        },
      ],
    });
    m.el.querySelectorAll('#mg-new-team [data-team]').forEach(function (b) {
      b.onclick = function () { team = b.getAttribute('data-team'); m.el.querySelectorAll('#mg-new-team [data-team]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); };
    });
    setTimeout(function () { const i = m.el.querySelector('#mg-new-name'); if (i) i.focus(); }, 250);
  }
  // Для кабінету адміна (admin.js)
  C.mgr = { openPoints: openPoints, openProgress: openProgress, openRosterOp: openRosterOp, openAddOp: openAddOp };


  /* ==========================================================
     Реєстрація вкладок
     ========================================================== */
  let inited = false;
  function init() {
    if (inited) return;
    inited = true;
    M();
    pruneDrafts();
    C.on('day:entered', function (e) { if (e && e.date) delete M().drafts[e.date]; queueAll(); });
    C.on('day:amended', function () { queueAll(); });
    C.on('day:late', function () { queueAll(); });
    C.on('roster', function () { membersCache = null; queueAll(); if (VW.manager.el && VW.manager.vis) renderView('manager'); });
    C.on('config', function () { queueAll(); });
    C.on('day:changed', function () { E.showErrors = false; E.justSaved = null; M().amend = null; pruneDrafts(); queueAll(); });
    // 'change' приходить часто: форму внесення НЕ чіпаємо, поки вона відкрита
    C.on('change', function () { Object.keys(VW).forEach(function (k) { if (k === 'manager' && E.form) return; queue(k); }); });
    document.addEventListener('visibilitychange', function () { if (document.hidden) flushSave(); });
    window.addEventListener('pagehide', flushSave);
  }

  viewDef('manager', renderEntry);
  viewDef('mgr-requests', renderRequests);
  viewDef('mgr-team', renderTeam);

  C.registerView({
    id: 'manager', title: 'Внесення видач', tab: 'Внесення', svg: 'inbox', icon: '📥', order: 5, roles: ['manager'], need: 'enter',
    init: init,
    mount: function (el) { bindEntry(el); bindPoints(el); bindImport(el); mountView('manager', el); },
    show: function () { showView('manager'); },
    hide: function () { hideView('manager'); flushSave(); },
    // У день нарахувань (пн, ср, пт), поки команда сьогодні ще не вносила таблицю
    badge: function () {
      try {
        const t = C.today();
        if (C.SLOT_WD.indexOf(C.weekday(t)) < 0) return null;
        const li = C.lastImport(C.MY_TEAM);
        return li && new Date(li.at).toLocaleDateString('sv-SE') >= t ? null : '!';
      } catch (e) { return null; }
    },
  });
  C.registerView({
    id: 'mgr-requests', title: 'Запити', tab: 'Запити', svg: 'check', icon: '✅', order: 6, roles: ['manager'], need: 'requests',
    init: init,
    mount: function (el) { bindRequests(el); mountView('mgr-requests', el); },
    show: function () { showView('mgr-requests'); },
    hide: function () { hideView('mgr-requests'); },
    badge: function () { try { return pendingReqs().length || null; } catch (e) { return null; } },
  });
  C.registerView({
    id: 'mgr-team', title: 'Команда', tab: 'Команда', svg: 'users', icon: '👥', order: 7, roles: ['manager'], need: 'team',
    init: init,
    mount: function (el) { bindTeam(el); mountView('mgr-team', el); },
    show: function () { showView('mgr-team'); },
    hide: function () { hideView('mgr-team'); },
  });
})();
