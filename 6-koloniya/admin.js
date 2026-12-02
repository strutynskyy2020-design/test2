/* ==========================================================
   VPDK BONUS 2.0 («Колонія») — кабінет адміна відділу (вкладка «Адмін», роль manager + права settings).
   Префікс класів: ad-

   ЕКРАНИ
   • Головна: «Економіка» (Point в обігу, середній баланс, аукціон, подарунки, ручні зміни, призи),
     картка сезону (коли скидання), список розділів.
   • Люди і ролі — видати / забрати роль (заступник «до дати», керівник команди, адмін), таблиця прав.
   • Бали · Аукціон · Місто · Експедиція · Призи · Розклад — налаштування з Colony.settings():
     рядок «назва — значення — − +», панель «Стандартні · Зберегти». Зміна діє на нові нарахування / покупки.
   • Сезон — що скидається / лишається, звіт CSV за місяць, «Завершити сезон», демо-перемотка, налаштування сезону.
   • Журнал — усі ручні зміни (Point, прогрес, налаштування, ролі, склад, подарунки) зі скасуванням.
   ========================================================== */
(function () {
  'use strict';
  const V = window.VPDK;
  const C = window.Colony;
  if (!V || !C) return;
  const esc = V.esc;
  function I(name, size) { return C.ui && C.ui.icon ? C.ui.icon(name, size) : ''; }
  function haptic(p) { try { if (C.ui && C.ui.haptic) C.ui.haptic(p); } catch (e) { /* ignore */ } }
  function pl(n, a, b, c) { return V.plural(n, a, b, c); }
  function shortDate(d) { return d.slice(8) + '.' + d.slice(5, 7); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function hhmm(ts) { const d = new Date(ts); return pad2(d.getHours()) + ':' + pad2(d.getMinutes()); }
  function frame(op, size) { return C.art && C.art.framed ? C.art.framed(op, size) : '<span class="k-ava">' + esc(op.avatar || '🙂') + '</span>'; }

  const A = { el: null, vis: false, page: 'home', draft: {}, open: {}, jf: '', team: C.MY_TEAM };
  const PAGES = [
    { id: 'people', title: 'Люди і ролі', icon: 'users', sub: 'Видати керівника чи заступника, права' },
    { id: 'balances', title: 'Бали учасників', icon: 'coins', sub: 'Point кожного, бали сезону, перенесене зі старої версії' },
    { id: 'stats', title: 'Статистика', icon: 'chart', sub: 'Хто куди заходить, куди йдуть Point, лайки й подяки міст' },
    { id: 'points' }, { id: 'auction' }, { id: 'city' }, { id: 'expedition' }, { id: 'prizes' }, { id: 'schedule' },
    { id: 'season' },
    { id: 'journal', title: 'Журнал', icon: 'edit', sub: 'Усі ручні зміни зі скасуванням' },
  ];
  function sec(id) { return C.settings().find(function (s) { return s.id === id; }) || null; }
  function changedIn(s) { let n = 0; s.groups.forEach(function (g) { g.fields.forEach(function (f) { if (!C.isDefault(f.key)) n++; }); }); return n; }

  /* ---------- Економіка ---------- */
  function econ() {
    const season = C.state.season;
    let coins = 0, n = 0;
    C.OPERATORS.forEach(function (o) { const s = C.opState(o.id); if (s) { coins += s.coins; n++; } });
    const au = C.auctionStats ? C.auctionStats() : { avg: 0, wins: 0 };
    let gifted = 0, giftN = 0;
    C.gifts({ season: season }).forEach(function (g) { if (!g.undone) { gifted += g.amount; giftN++; } });
    let manual = 0, manualN = 0;
    C.journal('coins').forEach(function (j) { if (j.kind === 'coins' && !j.undone && C.monthKey(j.date) === season && j.undo) { manual += Math.abs(j.undo.delta); manualN++; } });
    let prizes = 0, mins = 0;
    C.requests({ team: C.MY_TEAM, status: 'approved' }).forEach(function (r) {
      if (!r.resolvedDate || C.monthKey(r.resolvedDate) !== season) return;
      prizes++;
      const p = C.PRIZES[r.prizeId];
      if (p && p.minutes) mins += p.minutes;
    });
    return { coins: coins, avg: n ? Math.round(coins / n) : 0, au: au, gifted: gifted, giftN: giftN, manual: manual, manualN: manualN, prizes: prizes, mins: mins };
  }
  function stat(lbl, val, sub) { return '<div class="ad-stat"><span>' + esc(lbl) + '</span><b>' + val + '</b><small>' + esc(sub) + '</small></div>'; }
  function seasonCard() {
    const rs = C.seasonReset();
    const when = rs.pending ? 'Сьогодні о ' + rs.time + ' — останній день уже внесено' : C.fmtDate(rs.date, { weekday: false }) + ' о ' + rs.time + ' · через ' + rs.days + ' ' + pl(rs.days, 'день', 'дні', 'днів');
    return '<button class="k-card ad-season' + (rs.pending ? ' is-hot' : '') + '" type="button" data-page="season">' +
      '<span class="ad-season-ico">' + I('flag', 24) + '</span>' +
      '<span class="ad-season-txt"><small>Сезон «' + esc(rs.name) + '»</small><b>Скидання: ' + esc(when) + '</b><em>Point, бали, серії, міста й експедиція — з нуля</em></span>' + I('chevronR', 20) + '</button>';
  }
  function renderHome() {
    const e = econ();
    const rows = PAGES.map(function (p) {
      const s = sec(p.id);
      const title = p.title || (s && s.title), icon = p.icon || (s && s.icon), sub = p.sub || (s && s.sub) || '';
      const n = s ? changedIn(s) : 0;
      return '<button class="ad-row" type="button" data-page="' + p.id + '"><span class="ad-row-ico">' + I(icon, 22) + '</span>' +
        '<span class="ad-row-main"><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>' +
        (n ? '<span class="ad-row-n" title="Змінено">' + n + '</span>' : '') + I('chevronR', 18) + '</button>';
    }).join('');
    A.el.innerHTML =
      '<div class="k-section mg-head"><div class="k-eyebrow">Адмін відділу</div><h1 class="k-page-title">Налаштування</h1></div>' +
      '<div class="k-section"><div class="k-card ad-econ"><div class="ad-econ-head"><b>Економіка</b><small>цей місяць · ' + esc(C.seasonName(C.state.season + '-01')) + '</small></div>' +
        '<div class="ad-stats">' +
          stat('Point в обігу', V.fmt(e.coins), 'у всіх операторів') +
          stat('Середній баланс', V.fmt(e.avg), 'Point на людину') +
          stat('Аукціон', e.au.wins ? V.fmt(e.au.avg) : '—', e.au.wins ? 'середня ціна · ' + e.au.wins + ' ' + pl(e.au.wins, 'лот', 'лоти', 'лотів') : 'ще немає') +
          stat('Подаровано', V.fmt(e.gifted), e.giftN + ' ' + pl(e.giftN, 'подарунок', 'подарунки', 'подарунків')) +
          stat('Вручну ±', V.fmt(e.manual), e.manualN + ' ' + pl(e.manualN, 'зміна', 'зміни', 'змін')) +
          stat('Призи ' + C.myTeam().name, String(e.prizes), e.mins ? e.mins + ' хв перерв' : 'погоджено') +
        '</div>' +
        '<p class="ad-hint">Багато Point в обігу і дорогі виграші — підніміть ціни; мало — знизьте.</p></div></div>' +
      '<div class="k-section">' + seasonCard() + '</div>' +
      '<div class="k-section"><div class="ad-rows">' + rows +
        // Онлайн-режим: адмін бачить акаунти (тимчасовий пароль, блокування, видалення)
        (C.auctionAdmin ? '<button class="ad-row" type="button" data-act="au-lots"><span class="ad-row-ico">' + I('gavel', 22) + '</span>' +
          '<span class="ad-row-main"><b>Лоти аукціону</b><small>Коли закривається кожен відкритий лот — дата й час</small></span>' + I('chevronR', 18) + '</button>' : '') +
        (C.cloud && C.cloud.isAdmin() ? '<button class="ad-row" type="button" data-act="accounts"><span class="ad-row-ico">' + I('user', 22) + '</span>' +
          '<span class="ad-row-main"><b>Акаунти</b><small>Хто зареєструвався, тимчасовий пароль, блокування</small></span>' + I('chevronR', 18) + '</button>' : '') +
      '</div></div>' +
      '<div class="k-section"><button class="k-link kl-danger ad-reset-all" type="button" data-act="reset-all">' + I('refresh', 16) + ' Повернути всі налаштування до стандартних</button></div>';
  }

  /* ---------- Поле налаштування ---------- */
  function val(f) { return Object.prototype.hasOwnProperty.call(A.draft, f.key) ? A.draft[f.key] : C.cfg(f.key); }
  function isChanged(f) { return JSON.stringify(val(f)) !== JSON.stringify(f.def); }
  function fieldHtml(f) {
    const v = val(f);
    const dirty = Object.prototype.hasOwnProperty.call(A.draft, f.key);
    let ctl;
    if (f.type === 'bool') {
      ctl = '<button class="ad-switch' + (v ? ' is-on' : '') + '" type="button" data-bool="' + f.key + '" role="switch" aria-checked="' + !!v + '" aria-label="' + esc(f.label) + '"><i></i></button>';
    } else if (f.type === 'time' || f.type === 'select' || f.type === 'prize') {
      ctl = '<select class="ad-select" data-sel="' + f.key + '" aria-label="' + esc(f.label) + '">' + (f.options || []).map(function (o) {
        return '<option value="' + esc(o[0]) + '"' + (o[0] === v ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('') + '</select>';
    } else if (f.type === 'dates') {
      const list = Array.isArray(v) ? v.slice().sort() : [];
      return '<div class="ad-field is-wide' + (dirty ? ' is-dirty' : '') + '"><div class="ad-field-txt"><b>' + esc(f.label) + '</b>' + (f.hint ? '<small>' + esc(f.hint) + '</small>' : '') + '</div>' +
        '<div class="ad-dates">' + (list.length ? list.map(function (d) {
          return '<span class="ad-date">' + esc(C.fmtDate(d, { weekday: false })) + '<button type="button" data-undate="' + f.key + '|' + d + '" aria-label="Прибрати">' + I('x', 14) + '</button></span>';
        }).join('') : '<span class="ad-empty">Свят немає</span>') + '</div>' +
        '<div class="ad-date-add"><input class="mg-input" type="date" data-dateinp="' + f.key + '" aria-label="Нове свято"><button class="k-btn k-btn-ghost k-btn-sm" type="button" data-adddate="' + f.key + '">' + I('plus', 16) + 'Додати</button></div></div>';
    } else {
      const shown = f.type === 'mult' ? '×' + String(Math.round(v * 100) / 100).replace('.', ',') : V.fmt(v);
      ctl = '<div class="ad-step"><button class="ad-step-btn" type="button" data-step="' + f.key + '" data-d="-1" aria-label="Менше"' + (v <= f.min ? ' disabled' : '') + '>' + I('minus', 18) + '</button>' +
        '<input class="ad-num" type="text" inputmode="decimal" data-num="' + f.key + '" value="' + esc(shown) + '" aria-label="' + esc(f.label) + '">' +
        '<button class="ad-step-btn is-plus" type="button" data-step="' + f.key + '" data-d="1" aria-label="Більше"' + (v >= f.max ? ' disabled' : '') + '>' + I('plus', 18) + '</button></div>' +
        (f.unit ? '<span class="ad-unit">' + esc(f.unit) + '</span>' : '');
    }
    return '<div class="ad-field' + (dirty ? ' is-dirty' : '') + (isChanged(f) ? ' is-changed' : '') + '">' +
      '<div class="ad-field-txt"><b>' + esc(f.label) + '</b>' +
        (f.hint ? '<small>' + esc(f.hint) + '</small>' : '') +
        (isChanged(f) ? '<small class="ad-def">стандарт: ' + esc(C.fmtCfg(f, f.def)) + '</small>' : '') + '</div>' +
      '<div class="ad-field-ctl">' + ctl + '</div></div>';
  }
  function setDraft(key, v) {
    const f = C.cfgField(key);
    if (!f) return;
    if (JSON.stringify(v) === JSON.stringify(C.cfg(key))) delete A.draft[key]; else A.draft[key] = v;
  }
  function clampNum(f, x) {
    let v = Math.max(f.min, Math.min(f.max, x));
    if (f.type === 'mult') v = Math.round(v * 100) / 100;
    else v = Math.round(v / (f.step || 1)) * (f.step || 1);
    return Math.max(f.min, Math.min(f.max, v));
  }
  function sectionHtml(s) {
    return s.groups.map(function (g, gi) {
      const body = '<div class="ad-fields">' + g.fields.map(fieldHtml).join('') + '</div>' + (g.note ? '<p class="ad-note">' + esc(g.note) + '</p>' : '');
      const n = g.fields.filter(isChanged).length;
      const key = s.id + ':' + gi;
      if (g.fold) {
        const open = A.open[key] || g.fields.some(function (f) { return Object.prototype.hasOwnProperty.call(A.draft, f.key); });
        return '<details class="k-card ad-group is-fold" data-gk="' + key + '"' + (open ? ' open' : '') + '><summary><b>' + esc(g.title) + '</b>' + (n ? '<span class="ad-row-n">' + n + '</span>' : '') + I('chevronD', 18) + '</summary>' + body + '</details>';
      }
      return '<div class="k-card ad-group"><div class="ad-group-head"><b>' + esc(g.title) + '</b>' + (n ? '<span class="ad-row-n">' + n + '</span>' : '') + '</div>' + body + '</div>';
    }).join('');
  }
  function barHtml(s) {
    const n = Object.keys(A.draft).length;
    return '<div class="mg-bar ad-bar' + (n ? ' is-ready' : '') + '">' +
      '<div class="mg-bar-info"><div class="mg-bar-count">' + (n ? 'Не збережено: <b>' + n + '</b>' : 'Змін немає') + '</div>' +
        '<div class="ad-bar-sub">' + (n ? 'Діє на нові нарахування й покупки' : changedIn(s) ? 'Змінено ' + changedIn(s) + ' з ' + countFields(s) : 'Усе стандартне') + '</div></div>' +
      '<button class="k-btn k-btn-ghost ad-bar-def" type="button" data-act="defaults">Стандартні</button>' +
      '<button class="k-btn k-btn-primary mg-bar-btn" type="button" data-act="save"' + (n ? '' : ' disabled') + '>Зберегти</button></div>';
  }
  function countFields(s) { let n = 0; s.groups.forEach(function (g) { n += g.fields.length; }); return n; }
  function backHtml(title, eyebrow) {
    return '<div class="k-section ad-top"><button class="ad-back" type="button" data-act="back" aria-label="Назад до налаштувань">' + I('chevronL', 22) + '</button>' +
      '<div><div class="k-eyebrow">' + esc(eyebrow || 'Налаштування') + '</div><h1 class="k-page-title">' + esc(title) + '</h1></div></div>';
  }
  function renderSection(id) {
    const s = sec(id);
    if (!s) { A.page = 'home'; render(); return; }
    A.el.innerHTML = backHtml(s.title) + (id === 'season' ? seasonTop() : '') + '<div class="k-section ad-sec">' + sectionHtml(s) + '</div>' + '<div class="k-section">' + barHtml(s) + '</div>';
  }

  /* ---------- Сезон ---------- */
  function seasonTop() {
    const rs = C.seasonReset();
    const li = function (t) { return '<li>' + esc(t) + '</li>'; };
    return '<div class="k-section">' + seasonCard().replace('data-page="season"', 'data-noop') + '</div>' +
      '<div class="k-section"><div class="ad-two">' +
        '<div class="k-card ad-list is-reset"><b>Скидається</b><ul>' + ['Point (баланс і ставки)', 'Бали сезону й рейтинг', 'Серії', 'Експедиція — знову з Орбіти', 'Міста (стартовий будинок)', 'Лоти аукціону', 'Ліміти подарунків'].map(li).join('') + '</ul></div>' +
        '<div class="k-card ad-list is-keep"><b>Лишається</b><ul>' + ['Рівень і досвід', 'Рамки й аватар', 'Трофеї та зала слави', 'Погоджені призи', 'Назва міста'].map(li).join('') + '</ul></div>' +
      '</div></div>' +
      '<div class="k-section ad-acts">' +
        '<button class="k-btn k-btn-ghost k-btn-block" type="button" data-act="csv-month">' + I('download', 18) + 'Звіт за місяць · CSV</button>' +
        (rs.pending
          ? '<button class="k-btn k-btn-danger k-btn-block" type="button" data-act="finish">' + I('flag', 18) + 'Завершити сезон зараз</button>'
          : '<button class="k-btn k-btn-ghost k-btn-block" type="button" data-act="ff">' + I('play', 18) + 'Демо: перемотати до кінця місяця</button>') +
        '<p class="ad-note">' + (rs.pending ? 'Інакше сезон завершиться автоматично о ' + esc(rs.time) + ', після закриття аукціону.' : 'Сезон завершиться сам ' + esc(C.fmtDate(rs.date, { weekday: false })) + ' о ' + esc(rs.time) + ' — коли буде внесено останній день місяця. Демо-перемотка внесе всі дні автоматично.') + '</p>' +
      '</div>';
  }
  function finishNow() {
    V.confirm('Завершити сезон зараз?', 'Point, бали, серії, міста й експедиція всіх операторів почнуться з нуля. Відкриті лоти аукціону скасуються. Це не можна скасувати. Перед цим варто зберегти звіт CSV.', 'Завершити').then(function (ok) {
      if (!ok) return;
      if (C.finishSeasonNow()) { haptic([12, 40, 12]); V.toast('🏁 Сезон завершено — новий сезон стартував', 'success', 4000); try { V.confetti(80); } catch (e) { /* ignore */ } }
      else V.toast('Сезон ще не можна завершити', 'danger');
    });
  }
  function fastForward() {
    const rs = C.seasonReset();
    V.confirm('Перемотати до кінця місяця?', 'Демо: дані за кожен день до ' + esc(C.fmtDate(C.addDays(rs.date, -1), { weekday: false })) + ' буде внесено автоматично. Потім натисніть «Завершити сезон» або «Наступний день».', 'Перемотати').then(function (ok) {
      if (!ok) return;
      let guard = 0;
      // Демо: кожен день нарахувань до кінця місяця — бали всім командам
      while (C.monthKey(C.addDays(C.today(), 1)) === C.state.season && guard++ < 40) {
        while (C.pendingSlots(C.MY_TEAM).length) { if (!C.autoEnter()) break; }
        C.nextDay();
      }
      while (C.pendingSlots(C.MY_TEAM).length) { if (!C.autoEnter()) break; }
      if (C.state.pendingSummary) C.state.pendingSummary.seen = true;
      C.save(); C.emit('change');
      V.toast('⏩ ' + esc(C.fmtDate(C.today(), { weekday: 'full' })) + ': останній день місяця внесено', 'success', 4000);
      render();
    });
  }
  function csvCell(v) { const s = v == null ? '' : String(v); return /[";\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
  function exportMonth() {
    const season = C.state.season;
    const days = Object.keys(C.state.days).filter(function (d) { return C.monthKey(d) === season; }).sort();
    if (!days.length) { V.toast('Цього місяця ще немає даних', 'danger'); return; }
    const lines = [['День нарахування', 'Команда', 'Прізвище', 'Імʼя', 'Бали', 'Point']];
    days.forEach(function (d) {
      const rec = C.day(d);
      C.OPERATORS.forEach(function (op) {
        const e = rec.entries[op.id];
        const p = op.name.split(' ');
        lines.push([d, C.team(op.team).name, p.slice(1).join(' '), p[0], e ? e.pts : (rec.holiday ? 'свято' : ''), e ? e.coins : '']);
      });
    });
    lines.push([]);
    lines.push(['Підсумок', 'Команда', 'Бали сезону', '% мети', 'Місце']);
    C.teamRanking().forEach(function (r) { lines.push(['', r.team.name, r.pts, Math.round(r.pct), r.place]); });
    const csv = '﻿' + lines.map(function (r) { return r.map(csvCell).join(';'); }).join('\r\n');
    const name = 'vpdk-sezon-' + season + '.csv';
    try {
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) { /* ignore */ } }, 2000);
      V.toast('⬇️ ' + esc(name), 'success');
    } catch (e) { V.toast('Не вдалося сформувати файл у цьому браузері', 'danger'); }
  }

  /* ---------- Люди і ролі ---------- */
  const PERM_ROWS = [
    ['Внесення й виправлення видач', ['deputy', 'manager', 'admin']],
    ['Погодження призів', ['deputy', 'manager', 'admin']],
    ['Команда: подяки, оголошення, звіт', ['manager', 'admin']],
    ['Склад: новачки, відпустки, переведення', ['manager', 'admin']],
    ['Point ± оператору', ['manager', 'admin'], 'ТМ — до ліміту'],
    ['Прогрес експедиції ±', ['admin']],
    ['Налаштування, ролі, сезон, журнал', ['admin']],
  ];
  function roleChip(r) { return r ? '<span class="ad-role is-' + r + '">' + esc(C.ROLE_NAMES[r]) + '</span>' : ''; }
  function renderPeople() {
    const me = C.rights();
    const list = C.rolesList();
    const team = A.team;
    const ops = C.teamMembers(team).slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'uk'); });
    A.el.innerHTML = backHtml('Люди і ролі') +
      '<div class="k-section"><div class="k-card ad-me">Ви зараз: ' + roleChip(me) + (C.state.actor === 'me' ? ' · ' + esc(C.me().name) : ' · демо') + '</div></div>' +
      '<div class="k-section"><div class="k-card ad-perm"><table><thead><tr><th></th><th>Заст.</th><th>ТМ</th><th>Адмін</th></tr></thead><tbody>' +
        PERM_ROWS.map(function (r) {
          return '<tr><td>' + esc(r[0]) + (r[2] ? '<small>' + esc(r[2]) + '</small>' : '') + '</td>' + ['deputy', 'manager', 'admin'].map(function (k) { return '<td>' + (r[1].indexOf(k) >= 0 ? '<span class="ad-yes">✓</span>' : '<span class="ad-no">—</span>') + '</td>'; }).join('') + '</tr>';
        }).join('') + '</tbody></table></div></div>' +
      '<div class="k-section"><div class="k-section-head"><h2>Ролі зараз</h2></div>' +
        (list.length ? '<div class="k-card k-card-tight"><div class="k-list">' + list.map(function (r) {
          return '<button class="k-row ad-person" type="button" data-person="' + r.op.id + '">' + frame(r.op, 38) +
            '<div class="k-row-main"><div class="k-row-title">' + esc(r.op.name) + '</div><div class="k-row-sub">' + roleChip(r.role) + ' ' + esc(r.role === 'admin' ? 'увесь відділ' : C.team(r.team).name) + (r.until ? ' · до ' + esc(shortDate(r.until)) : '') + (r.active ? '' : ' · <b class="mg-st is-no">строк минув</b>') + '</div></div>' + I('chevronR', 18) + '</button>';
        }).join('') + '</div></div>' : '<div class="k-empty">Ролей ще немає — оберіть людину нижче.</div>') +
      '</div>' +
      '<div class="k-section"><div class="k-section-head"><h2>Команди</h2></div>' +
        '<div class="k-filters">' + C.TEAMS.map(function (t) { return '<button class="k-filter" type="button" data-team="' + t.id + '" aria-pressed="' + (t.id === team) + '">' + esc(t.name) + '</button>'; }).join('') + '</div>' +
        '<div class="k-card k-card-tight"><div class="k-list">' + ops.map(function (op) {
          const r = C.roleOf(op.id);
          const a = C.absenceOf(op.id, C.today());
          return '<button class="k-row ad-person" type="button" data-person="' + op.id + '">' + frame(op, 38) +
            '<div class="k-row-main"><div class="k-row-title">' + esc(op.name) + (op.isMe ? ' <small class="ad-me-tag">демо-гравець</small>' : '') + '</div><div class="k-row-sub">' + (r ? roleChip(r) : 'Оператор') + (a ? ' · ' + esc(C.ABSENCE[a.kind]) : '') + '</div></div>' + I('chevronR', 18) + '</button>';
        }).join('') + '</div></div>' +
        '<button class="k-btn k-btn-soft k-btn-block ad-add" type="button" data-act="add-op">' + I('plus', 18) + 'Додати оператора в ' + esc(C.team(team).name) + '</button>' +
        '<p class="ad-note">Демо: видайте роль «' + esc(C.me().name) + '», перейдіть у режим оператора — у шапці зʼявиться щит, і кабінет відкриється з її правами.</p>' +
      '</div>';
  }
  /* ---------- Бали учасників ---------- */
  // Усі гравці: Point (вільні й у резерві аукціону), бали сезону, скільки перенесено зі старої версії ÷10
  function balRows() {
    const q = String(A.bq || '').trim().toLowerCase();
    const rows = C.OPERATORS.filter(function (o) { return (!A.bteam || o.team === A.bteam) && (!q || o.name.toLowerCase().indexOf(q) >= 0); })
      .map(function (o) { const s = C.opState(o.id) || {}; return { op: o, coins: s.coins || 0, res: s.reserved || 0, free: (s.coins || 0) - (s.reserved || 0), pts: s.pts || 0, lg: (C.state.legacy || {})[o.id] || null }; });
    const by = (A.bsort || 'coins') === 'coins' ? 'free' : A.bsort;
    rows.sort(function (a, b) {
      if (by === 'name') return a.op.name.localeCompare(b.op.name, 'uk');
      return (b[by] - a[by]) || a.op.name.localeCompare(b.op.name, 'uk');
    });
    return rows;
  }
  function balListHtml() {
    const rows = balRows();
    if (!rows.length) return '<div class="k-empty">Нікого не знайдено</div>';
    return '<div class="k-card k-card-tight"><div class="k-list">' + rows.map(function (r) {
      const t = C.team(r.op.team);
      const sub = [t ? t.name : '', 'сезон: ' + V.fmt(r.pts) + ' ' + pl(r.pts, 'бал', 'бали', 'балів')];
      if (r.res) sub.push('ще ' + V.fmt(r.res) + ' у ставках');
      if (r.lg && r.lg.from) sub.push('перенесено ' + V.fmt(r.lg.from) + ' → ' + V.fmt(r.lg.to));
      return '<button class="k-row ad-person ad-bal" type="button" data-bal="' + esc(r.op.id) + '">' + frame(r.op, 38) +
        '<div class="k-row-main"><div class="k-row-title">' + esc(r.op.name) + (r.op.staff ? ' <small class="ad-me-tag">керівник</small>' : '') + (r.op.activator ? ' <small class="ad-me-tag">активатор</small>' : '') + '</div>' +
          '<div class="k-row-sub">' + esc(sub.join(' · ')) + '</div></div>' +
        '<div class="ad-bal-side"><b>' + V.fmt(r.coins - r.res) + '</b><small>Point</small></div></button>';
    }).join('') + '</div></div>';
  }
  function renderBalances() {
    const all = C.OPERATORS.map(function (o) { return C.opState(o.id) || {}; });
    let total = 0, res = 0;
    all.forEach(function (s) { total += s.coins || 0; res += s.reserved || 0; });
    const n = all.length;
    const moved = Object.keys(C.state.legacy || {}).filter(function (k) { return C.state.legacy[k].to > 0; }).length;
    const chip = function (attr, v, label, on) { return '<button class="k-filter" type="button" ' + attr + '="' + v + '" aria-pressed="' + on + '">' + esc(label) + '</button>'; };
    A.el.innerHTML = backHtml('Бали учасників', 'Адмін відділу') +
      '<div class="k-section"><div class="k-card ad-econ"><div class="ad-stats">' +
        stat('Point в обігу', V.fmt(total), n + ' ' + pl(n, 'гравець', 'гравці', 'гравців')) +
        stat('Середній баланс', V.fmt(n ? Math.round(total / n) : 0), 'Point на людину') +
        stat('У резерві', V.fmt(res), 'ставки на аукціоні') +
        stat('Перенесено', String(moved), 'зі старої версії ÷10') +
      '</div></div></div>' +
      '<div class="k-section"><div class="k-filters">' + chip('data-bteam', '', 'Усі', !A.bteam) +
        C.TEAMS.map(function (t) { return chip('data-bteam', t.id, t.name, A.bteam === t.id); }).join('') + '</div>' +
        '<input class="mg-input ad-bal-q" type="search" data-bq placeholder="Пошук за імʼям" value="' + esc(A.bq || '') + '" autocomplete="off">' +
        '<div class="k-filters ad-bal-sort">' + chip('data-bsort', 'coins', 'За Point', (A.bsort || 'coins') === 'coins') + chip('data-bsort', 'pts', 'За балами сезону', A.bsort === 'pts') + chip('data-bsort', 'name', 'За імʼям', A.bsort === 'name') + '</div>' +
        '<div class="ad-bal-list">' + balListHtml() + '</div>' +
        '<p class="ad-note">Point — вільний баланс (те, що людина бачить у себе); «у ставках» — зарезервовано на аукціоні. Бали сезону — за видачі, з них рейтинг. Натисніть людину, щоб нарахувати чи списати Point.</p>' +
      '</div>';
    const q = A.el.querySelector('[data-bq]');
    if (q) q.oninput = function () { A.bq = q.value; const box = A.el.querySelector('.ad-bal-list'); if (box) box.innerHTML = balListHtml(); };
  }
  /* ---------- Статистика: заходи, витрати Point, лайки й подяки міст ----------
     Спільний відділ — із сервера (Colony.cloud.stats, лише адмін). Демо — лише цей пристрій. */
  const VIEW_NAMES = { home: 'Головна', expedition: 'Експедиція', city: 'Місто', auction: 'Аукціон', rating: 'Рейтинг', profile: 'Профіль',
    activity: 'Активність', manager: 'Кабінет керівника', admin: 'Адмін', prizes: 'Призи' };
  function viewName(id) { const v = C.views.find(function (x) { return x.id === id; }); return VIEW_NAMES[id] || (v && (v.title || v.tab)) || id; }
  function dur(ms) {
    const m = Math.round((ms || 0) / 60000);
    if (m < 1) return ms > 0 ? '<1 хв' : '0 хв';
    const h = Math.floor(m / 60);
    return h ? h + ' г ' + (m % 60) + ' хв' : m + ' хв';
  }
  function sumObj(o) { let s = 0; Object.keys(o || {}).forEach(function (k) { s += Number(o[k]) || 0; }); return s; }
  function topKey(o) { let best = null; Object.keys(o || {}).forEach(function (k) { if (!best || o[k] > o[best]) best = k; }); return best; }
  function monthsBack(n) {
    const out = [], s = C.state.season;
    let y = Number(s.slice(0, 4)), m = Number(s.slice(5, 7));
    for (let i = 0; i < n; i++) { out.push(y + '-' + pad2(m)); m--; if (!m) { m = 12; y--; } }
    return out;
  }
  function isOnline() { return !!(C.isDept && C.isDept() && C.cloud && C.cloud.stats); }
  function teamNameOf(slot) { const t = slot ? C.TEAMS.find(function (x) { return x.id === slot; }) : null; return t ? t.name : ''; }
  // Демо: лише цей пристрій (мої заходи, витрати всіх гравців демо, мої реакції й подяки)
  function demoStats(month) {
    const me = C.me();
    const v = C.localVisits ? C.localVisits(month) : null;
    const who = function (id) { const o = C.op(id) || { name: '—' }; return { uid: id, name: o.name, team: o.team, staff: !!o.staff }; };
    const rx = C.city && C.city.myReacts ? C.city.myReacts() : {};
    return {
      month: month, demo: true,
      visits: v ? [{ uid: 'me', name: me.name, team: me.team, views: v.views, ms: v.ms, sessions: v.sessions, last: v.last ? new Date(v.last).toISOString() : null }] : [],
      spent: month === C.state.season ? C.OPERATORS.map(function (o) { const s = C.opState(o.id) || {}; return Object.assign(who(o.id), { spent: s.spent || {}, coins: s.coins || 0, pts: s.pts || 0 }); }) : [],
      spentTotal: (C.state.seasons.find(function (s) { return s.season === month; }) || {}).spent || null,
      reactions: Object.keys(rx).map(function (id) { return { from: who('me'), to: who(id), kind: rx[id] }; }),
      thanks: C.thanksOf({ season: month }).map(function (t) { return { from: who(t.from), to: who(t.to), amount: t.amount, date: t.date }; }),
    };
  }
  function loadStats() {
    const s = A.st;
    s.err = '';
    if (!isOnline()) { s.data = demoStats(s.month); s.for = s.month; return; }
    s.loading = true;
    const month = s.month;
    C.cloud.stats(month).then(function (d) {
      if (s.month !== month) return;
      s.data = d; s.for = month; s.loading = false;
      if (A.vis && A.page === 'stats') rerender();
    }).catch(function (e) {
      s.loading = false; s.err = e && e.message ? e.message : 'Не вдалося завантажити';
      if (A.vis && A.page === 'stats') rerender();
    });
  }
  function barRow(label, val, max, right) {
    const w = max > 0 ? Math.max(2, Math.round(val / max * 100)) : 0;
    return '<div class="ad-bar"><div class="ad-bar-top"><span>' + esc(label) + '</span><b>' + right + '</b></div><div class="ad-bar-track"><i style="width:' + w + '%"></i></div></div>';
  }
  function personHead(p, extra) {
    const t = teamNameOf(p.team);
    return '<div class="ad-st-who"><b>' + esc(p.name) + (p.staff ? ' <small class="ad-me-tag">керівник</small>' : '') + '</b><small>' + esc([t, extra].filter(Boolean).join(' · ')) + '</small></div>';
  }
  function statsVisitsHtml(d) {
    const rows = (d.visits || []).map(function (r) { return Object.assign({}, r, { total: sumObj(r.views), time: sumObj(r.ms) }); })
      .sort(function (a, b) { return b.total - a.total || b.time - a.time; });
    if (!rows.length) return '<div class="k-card ad-st-empty">Цього місяця заходів ще немає' + (d.demo ? ' (у демо рахується лише цей пристрій)' : '') + '.</div>';
    const per = {}, perMs = {};
    rows.forEach(function (r) { Object.keys(r.views || {}).forEach(function (k) { per[k] = (per[k] || 0) + r.views[k]; }); Object.keys(r.ms || {}).forEach(function (k) { perMs[k] = (perMs[k] || 0) + r.ms[k]; }); });
    const keys = Object.keys(per).sort(function (a, b) { return per[b] - per[a]; });
    const maxV = keys.length ? per[keys[0]] : 0;
    const sessions = rows.reduce(function (a, r) { return a + (r.sessions || 0); }, 0);
    const time = rows.reduce(function (a, r) { return a + r.time; }, 0);
    return '<div class="k-card ad-econ"><div class="ad-stats">' +
        stat('Людей заходило', String(rows.length), d.demo ? 'лише цей пристрій' : 'цього місяця') +
        stat('Сесій', V.fmt(sessions), 'відкриттів гри') +
        stat('Заходів у розділи', V.fmt(sumObj(per)), 'переходів') +
        stat('Час у грі', dur(time), rows.length ? '≈ ' + dur(time / rows.length) + ' на людину' : '') +
      '</div></div>' +
      '<div class="k-card ad-st-card"><h3 class="ad-st-h">Куди заходять</h3>' +
        keys.map(function (k) { return barRow(viewName(k), per[k], maxV, V.fmt(per[k]) + ' · ' + dur(perMs[k])); }).join('') + '</div>' +
      '<div class="k-card ad-st-card"><h3 class="ad-st-h">Хто заходить</h3><div class="ad-st-list">' +
        rows.map(function (r) {
          const fav = topKey(r.views);
          const last = r.last ? new Date(r.last) : null;
          return '<div class="ad-st-row">' + personHead(r, last ? 'був(ла) ' + last.toLocaleString('uk-UA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '') +
            '<div class="ad-st-num"><b>' + V.fmt(r.total) + '</b><small>' + V.fmt(r.sessions || 0) + ' ' + pl(r.sessions || 0, 'сесія', 'сесії', 'сесій') + ' · ' + dur(r.time) + '</small></div>' +
            (fav ? '<div class="ad-st-chips">' + Object.keys(r.views).sort(function (a, b) { return r.views[b] - r.views[a]; }).slice(0, 4).map(function (k) {
              return '<span class="ad-st-chip' + (k === fav ? ' is-top' : '') + '">' + esc(viewName(k)) + ' ' + r.views[k] + '</span>';
            }).join('') + '</div>' : '') + '</div>';
        }).join('') + '</div></div>';
  }
  function statsSpendHtml(d) {
    const cats = C.SPEND_CATS || {};
    const rows = (d.spent || []).map(function (r) { return Object.assign({}, r, { total: sumObj(r.spent) }); });
    let tot = {};
    if (rows.length) rows.forEach(function (r) { Object.keys(r.spent || {}).forEach(function (k) { tot[k] = (tot[k] || 0) + r.spent[k]; }); });
    else if (d.spentTotal) tot = d.spentTotal;
    const all = sumObj(tot);
    if (!all) return '<div class="k-card ad-st-empty">' + (rows.length || d.month === C.state.season ? 'Цього місяця Point ще ніхто не витрачав.' : 'Немає даних за цей місяць.') + '</div>';
    const keys = Object.keys(tot).sort(function (a, b) { return tot[b] - tot[a]; });
    const balance = rows.reduce(function (a, r) { return a + (r.coins || 0); }, 0);
    const spenders = rows.filter(function (r) { return r.total > 0; }).sort(function (a, b) { return b.total - a.total; });
    return '<div class="k-card ad-econ"><div class="ad-stats">' +
        stat('Витрачено', V.fmt(all), 'Point за місяць') +
        stat('Найбільше', esc(cats[keys[0]] || keys[0]), V.fmt(tot[keys[0]]) + ' Point · ' + Math.round(tot[keys[0]] / all * 100) + '%') +
        (rows.length ? stat('Витрачали', String(spenders.length), 'з ' + rows.length + ' гравців') + stat('Лишилось на балансах', V.fmt(balance), 'Point зараз') : '') +
      '</div></div>' +
      '<div class="k-card ad-st-card"><h3 class="ad-st-h">Куди йдуть Point</h3>' +
        keys.map(function (k) { return barRow(cats[k] || k, tot[k], tot[keys[0]], V.fmt(tot[k]) + ' · ' + Math.round(tot[k] / all * 100) + '%'); }).join('') + '</div>' +
      (spenders.length ? '<div class="k-card ad-st-card"><h3 class="ad-st-h">Хто скільки витратив</h3><div class="ad-st-list">' +
        spenders.map(function (r) {
          return '<div class="ad-st-row">' + personHead(r, 'на балансі ' + V.fmt(r.coins || 0)) +
            '<div class="ad-st-num"><b>' + V.fmt(r.total) + '</b><small>Point</small></div>' +
            '<div class="ad-st-chips">' + Object.keys(r.spent).filter(function (k) { return r.spent[k] > 0; }).sort(function (a, b) { return r.spent[b] - r.spent[a]; }).map(function (k) {
              return '<span class="ad-st-chip">' + esc(cats[k] || k) + ' ' + V.fmt(r.spent[k]) + '</span>';
            }).join('') + '</div></div>';
        }).join('') + '</div></div>' : '');
  }
  function statsLikesHtml(d) {
    const by = {};
    const get = function (p) { return by[p.uid] || (by[p.uid] = { p: p, like: [], dislike: [], thanks: [] }); };
    (d.reactions || []).forEach(function (x) { if (x.kind === 'like' || x.kind === 'dislike') get(x.to)[x.kind].push(x.from); });
    (d.thanks || []).forEach(function (x) { get(x.to).thanks.push(x); });
    const list = Object.keys(by).map(function (k) { return by[k]; })
      .sort(function (a, b) { return (b.like.length - b.dislike.length) - (a.like.length - a.dislike.length) || b.thanks.length - a.thanks.length; });
    if (!list.length) return '<div class="k-card ad-st-empty">Цього місяця ще ніхто не ставив 👍 / 👎 і не дякував за місто.</div>';
    const names = function (arr) { return arr.map(function (p) { return esc(p.name); }).join(', '); };
    const nl = (d.reactions || []).filter(function (x) { return x.kind === 'like'; }).length, nd = (d.reactions || []).length - nl;
    return '<div class="k-card ad-econ"><div class="ad-stats">' +
        stat('👍 Лайків', V.fmt(nl), 'за місяць') + stat('👎 Дизлайків', V.fmt(nd), 'за місяць') +
        stat('🙏 Подяк', V.fmt((d.thanks || []).length), V.fmt(sumObj((d.thanks || []).map(function (t) { return t.amount || 0; }))) + ' Point') +
        stat('Міст оцінили', String(list.length), 'гравців') +
      '</div><p class="ad-hint">Гравці бачать лише кількість. Хто саме поставив 👍 чи 👎 — бачите тільки ви.' + (d.demo ? ' У демо — лише реакції з цього пристрою.' : '') + '</p></div>' +
      '<div class="ad-st-list">' + list.map(function (x) {
        return '<div class="k-card ad-st-like">' + personHead(x.p, '') +
          '<div class="ad-st-rx"><span>👍 ' + x.like.length + '</span><span>👎 ' + x.dislike.length + '</span><span>🙏 ' + x.thanks.length + '</span></div>' +
          (x.like.length ? '<p><b>👍</b> ' + names(x.like) + '</p>' : '') +
          (x.dislike.length ? '<p><b>👎</b> ' + names(x.dislike) + '</p>' : '') +
          (x.thanks.length ? '<p><b>🙏</b> ' + x.thanks.map(function (t) { return esc(t.from.name) + ' (' + esc(String(t.date || '').slice(8) + '.' + String(t.date || '').slice(5, 7)) + ')'; }).join(', ') + '</p>' : '') +
        '</div>';
      }).join('') + '</div>';
  }
  function renderStats() {
    if (!A.st) A.st = { month: C.state.season, tab: 'visits', data: null, for: null, loading: false, err: '' };
    const s = A.st;
    if (s.for !== s.month && !s.loading) loadStats();
    const chip = function (attr, v, label, on) { return '<button class="k-filter" type="button" ' + attr + '="' + v + '" aria-pressed="' + on + '">' + esc(label) + '</button>'; };
    const d = s.data && s.for === s.month ? s.data : null;
    let body;
    if (s.err) body = '<div class="k-card ad-st-empty">⚠️ ' + esc(s.err) + ' <button class="k-btn k-btn-soft k-btn-sm" type="button" data-st-reload>Ще раз</button></div>';
    else if (!d) body = '<div class="k-card ad-st-empty"><span class="cl-spin" aria-hidden="true"></span> Завантаження…</div>';
    else body = s.tab === 'spend' ? statsSpendHtml(d) : s.tab === 'likes' ? statsLikesHtml(d) : statsVisitsHtml(d);
    A.el.innerHTML = backHtml('Статистика', 'Адмін відділу') +
      '<div class="k-section"><div class="k-filters">' + monthsBack(3).map(function (m) { return chip('data-st-month', m, C.seasonName(m + '-01'), s.month === m); }).join('') + '</div>' +
        '<div class="k-filters ad-st-tabs">' + chip('data-st-tab', 'visits', 'Заходи', s.tab === 'visits') + chip('data-st-tab', 'spend', 'Витрати Point', s.tab === 'spend') +
          chip('data-st-tab', 'likes', 'Лайки й подяки', s.tab === 'likes') + '</div>' +
        body +
        (isOnline() ? '<button class="k-link ad-st-refresh" type="button" data-st-reload>' + I('refresh', 15) + ' Оновити</button>' : '') +
      '</div>';
    A.el.querySelectorAll('[data-st-tab]').forEach(function (b) { b.onclick = function () { s.tab = b.dataset.stTab; haptic(5); rerender(); }; });
    A.el.querySelectorAll('[data-st-month]').forEach(function (b) { b.onclick = function () { if (s.month === b.dataset.stMonth) return; s.month = b.dataset.stMonth; s.data = null; s.for = null; haptic(5); rerender(); }; });
    A.el.querySelectorAll('[data-st-reload]').forEach(function (b) { b.onclick = function () { s.for = null; s.data = null; haptic(5); rerender(); }; });
  }

  function openRole(id) {
    const op = C.op(id);
    if (!op) return;
    const cur = C.state.roles[id] || null;
    const s = { role: cur ? cur.role : '', team: cur ? cur.team : op.team, until: cur ? cur.until : null };
    const DESC = { '': 'Звичайний оператор — без доступу до кабінету.', deputy: 'Вносить видачі й погоджує призи. Зручно на час відпустки ТМ.', manager: 'Веде свою команду: внесення, призи, склад, подяки, Point ± у межах ліміту.', admin: 'Усе, включно з налаштуваннями, ролями, сезоном і журналом.' };
    const rs = C.seasonReset();
    const UNTIL = [[null, 'Без строку'], [C.addDays(C.today(), 2), '3 дні'], [C.addDays(C.today(), 6), '7 днів'], [C.addDays(C.today(), 13), '14 днів'], [C.addDays(rs.date, -1), 'До кінця місяця']];
    const m = V.modal({
      title: op.name,
      body: '<div class="mg-sheet" id="ad-role"></div>',
      actions: [
        { label: 'Скасувати', kind: 'ghost' },
        {
          label: 'Зберегти', kind: 'primary',
          onClick: function () {
            const same = cur ? cur.role === s.role && cur.team === s.team && cur.until === s.until : !s.role;
            if (same) return;
            if (id === 'me' && C.state.actor === 'me' && s.role !== 'admin') { V.toast('Свою роль змінює інший адмін', 'danger'); return false; }
            if (!C.setRoleOf(id, s.role || null, { team: s.team, until: s.role === 'deputy' ? s.until : null })) { V.toast('Немає прав', 'danger'); return false; }
            haptic([10, 30, 10]);
            V.toast(s.role ? '🛡️ ' + esc(op.short) + ' — ' + esc(C.ROLE_NAMES[s.role]) : 'Роль забрано: ' + esc(op.short), 'success');
          },
        },
      ],
    });
    const host = m.el.querySelector('#ad-role');
    function draw() {
      host.innerHTML =
        '<div class="mg-sheet-top">' + frame(op, 56) + '<div class="mg-sheet-sub"><b>' + esc(C.team(op.team).name) + '</b><span>' + esc(cur ? 'Зараз: ' + C.ROLE_NAMES[cur.role] : 'Зараз: оператор') + '</span></div></div>' +
        '<div class="mg-sec">Роль</div>' +
        '<div class="mg-chips">' + [['', 'Без ролі'], ['deputy', 'Заступник'], ['manager', 'Керівник команди'], ['admin', 'Адмін']].map(function (r) {
          return '<button class="mg-chip-btn" type="button" data-role="' + r[0] + '" aria-pressed="' + (s.role === r[0]) + '">' + esc(r[1]) + '</button>';
        }).join('') + '</div>' +
        '<p class="mg-lead">' + esc(DESC[s.role]) + '</p>' +
        (s.role === 'deputy' || s.role === 'manager' ? '<div class="mg-sec">Команда</div><div class="k-filters">' + C.TEAMS.map(function (t) { return '<button class="k-filter" type="button" data-rteam="' + t.id + '" aria-pressed="' + (s.team === t.id) + '">' + esc(t.name) + '</button>'; }).join('') + '</div>' : '') +
        (s.role === 'deputy' ? '<div class="mg-sec">Строк</div><div class="mg-chips">' + UNTIL.map(function (u) {
          return '<button class="mg-chip-btn" type="button" data-until="' + (u[0] || '') + '" aria-pressed="' + ((s.until || '') === (u[0] || '')) + '">' + esc(u[1]) + (u[0] ? ' · ' + esc(shortDate(u[0])) : '') + '</button>';
        }).join('') + '</div>' : '') +
        (C.mgr && !op.isMe ? '<button class="k-link ad-link" type="button" data-act="roster">' + I('calendar', 16) + ' Відпустка, переведення, звільнення</button>' : '');
      host.querySelectorAll('[data-role]').forEach(function (b) { b.onclick = function () { s.role = b.getAttribute('data-role'); draw(); }; });
      host.querySelectorAll('[data-rteam]').forEach(function (b) { b.onclick = function () { s.team = b.getAttribute('data-rteam'); draw(); }; });
      host.querySelectorAll('[data-until]').forEach(function (b) { b.onclick = function () { s.until = b.getAttribute('data-until') || null; draw(); }; });
      const ros = host.querySelector('[data-act="roster"]');
      if (ros) ros.onclick = function () { m.close(); setTimeout(function () { C.mgr.openRosterOp(id, render); }, 220); };
    }
    draw();
  }

  /* ---------- Журнал ---------- */
  const JF = [['', 'Усе'], ['coins', 'Point'], ['team', 'Прогрес'], ['cfg', 'Налаштування'], ['role', 'Ролі'], ['roster', 'Склад'], ['gift', 'Подарунки'], ['entry', 'Дані'], ['season', 'Сезон']];
  function renderJournal() {
    const list = C.journal('').filter(function (j) { return !A.jf || j.kind === A.jf; }).slice(0, 120);
    let last = null;
    A.el.innerHTML = backHtml('Журнал') +
      '<div class="k-section"><div class="k-filters ad-jf">' + JF.map(function (f) { return '<button class="k-filter" type="button" data-jf="' + f[0] + '" aria-pressed="' + (A.jf === f[0]) + '">' + esc(f[1]) + '</button>'; }).join('') + '</div></div>' +
      '<div class="k-section">' + (list.length ? '<div class="ad-journal">' + list.map(function (j) {
        let head = '';
        if (j.date !== last) { last = j.date; head = '<div class="ad-jdate">' + esc(C.fmtDate(j.date)) + '</div>'; }
        return head + '<div class="ad-jrow' + (j.undone ? ' is-undone' : '') + '"><span class="ad-jico">' + j.icon + '</span>' +
          '<div class="ad-jmain"><div class="ad-jtxt">' + esc(j.text) + '</div>' + (j.reason ? '<div class="ad-jreason">«' + esc(j.reason) + '»</div>' : '') +
            '<div class="ad-jby">' + esc(j.by) + (j.byRole && j.byRole !== 'operator' && C.ROLE_NAMES[j.byRole] ? ' · ' + esc(C.ROLE_NAMES[j.byRole]) : '') + ' · ' + hhmm(j.at) + (j.undone ? ' · <b>скасовано</b>' : '') + '</div></div>' +
          (C.canUndo(j) ? '<button class="ad-undo" type="button" data-undo="' + j.id + '">' + I('refresh', 14) + 'Скасувати</button>' : '') + '</div>';
      }).join('') + '</div>' : '<div class="k-empty"><div class="k-empty-ico">📒</div>Тут зʼявляться всі ручні зміни: Point, прогрес, налаштування, ролі, склад і подарунки.</div>') + '</div>';
  }

  /* ---------- Рендер і події ---------- */
  function render() {
    if (!A.el) return;
    const y = window.scrollY;
    const p = A.page;
    if (p === 'home') renderHome();
    else if (p === 'people') renderPeople();
    else if (p === 'balances') renderBalances();
    else if (p === 'stats') renderStats();
    else if (p === 'journal') renderJournal();
    else renderSection(p);
    if (A.keepScroll) { window.scrollTo(0, y); A.keepScroll = false; }
  }
  function go(page) {
    const leave = function () { A.page = page; A.draft = {}; render(); window.scrollTo(0, 0); };
    if (Object.keys(A.draft).length && page !== A.page) {
      V.confirm('Не зберегли зміни', 'Вийти без збереження?', 'Вийти').then(function (ok) { if (ok) leave(); });
      return;
    }
    leave();
  }
  function rerender() { A.keepScroll = true; render(); }
  function save() {
    const s = sec(A.page);
    const res = C.setCfg(A.draft);
    if (!res.ok) { V.toast('⚠️ ' + esc(res.error), 'danger', 4200); haptic([10, 40, 10]); return; }
    const n = Object.keys(res.diff || {}).length;
    A.draft = {};
    haptic([10, 30, 10]);
    V.toast('✅ ' + esc(s ? s.title : 'Налаштування') + ': збережено ' + n + ' ' + pl(n, 'зміну', 'зміни', 'змін') + ' · запис у журналі', 'success');
    rerender();
  }
  function defaults() {
    const s = sec(A.page);
    if (!s) return;
    s.groups.forEach(function (g) { g.fields.forEach(function (f) { setDraft(f.key, JSON.parse(JSON.stringify(f.def))); }); });
    if (!Object.keys(A.draft).length) { V.toast('Тут уже все стандартне'); return; }
    V.toast('Стандартні значення підставлено — натисніть «Зберегти»');
    rerender();
  }
  function resetAll() {
    const all = {};
    C.settings().forEach(function (s) { s.groups.forEach(function (g) { g.fields.forEach(function (f) { if (!C.isDefault(f.key)) all[f.key] = JSON.parse(JSON.stringify(f.def)); }); }); });
    const n = Object.keys(all).length;
    if (!n) { V.toast('Усі налаштування й так стандартні'); return; }
    V.confirm('Повернути ' + n + ' ' + pl(n, 'налаштування', 'налаштування', 'налаштувань') + '?', 'Усі змінені значення стануть стандартними. Скасувати можна в журналі.', 'Повернути').then(function (ok) {
      if (!ok) return;
      const res = C.setCfg(all);
      if (!res.ok) { V.toast(esc(res.error), 'danger'); return; }
      V.toast('Налаштування стандартні', 'success');
      rerender();
    });
  }
  function onClick(e) {
    const t = e.target && e.target.closest ? e.target.closest('button[data-page],button[data-act],[data-step],[data-bool],[data-team],[data-person],[data-jf],[data-undo],[data-undate],[data-adddate],[data-bal],[data-bteam],[data-bsort]') : null;
    if (!t || !A.el.contains(t) || t.disabled) return;
    if (t.hasAttribute('data-page')) { haptic(6); go(t.getAttribute('data-page')); return; }
    if (t.hasAttribute('data-step')) {
      const f = C.cfgField(t.getAttribute('data-step'));
      const st = f.type === 'mult' ? (f.step || 0.05) : (f.step || 1);
      setDraft(f.key, clampNum(f, val(f) + Number(t.getAttribute('data-d')) * st));
      haptic(5); rerender(); return;
    }
    if (t.hasAttribute('data-bool')) { const k = t.getAttribute('data-bool'); setDraft(k, !val(C.cfgField(k))); haptic(6); rerender(); return; }
    if (t.hasAttribute('data-team')) { A.team = t.getAttribute('data-team'); rerender(); return; }
    if (t.hasAttribute('data-bteam')) { A.bteam = t.getAttribute('data-bteam'); haptic(5); rerender(); return; }
    if (t.hasAttribute('data-bsort')) { A.bsort = t.getAttribute('data-bsort'); haptic(5); rerender(); return; }
    if (t.hasAttribute('data-bal')) { haptic(6); if (C.mgr && C.can('points')) C.mgr.openPoints(t.getAttribute('data-bal')); return; }
    if (t.hasAttribute('data-person')) { openRole(t.getAttribute('data-person')); return; }
    if (t.hasAttribute('data-jf')) { A.jf = t.getAttribute('data-jf'); rerender(); return; }
    if (t.hasAttribute('data-undo')) {
      const id = t.getAttribute('data-undo');
      V.confirm('Скасувати зміну?', 'Значення повернуться як було. Запис про скасування теж буде в журналі.', 'Скасувати зміну').then(function (ok) {
        if (!ok) return;
        const res = C.undoJournal(id);
        if (!res.ok) { V.toast(esc(res.error), 'danger'); return; }
        V.toast('↩️ Скасовано' + (res.note ? ' (' + esc(res.note) + ')' : ''), 'success');
        rerender();
      });
      return;
    }
    if (t.hasAttribute('data-undate')) {
      const p = t.getAttribute('data-undate').split('|');
      setDraft(p[0], (val(C.cfgField(p[0])) || []).filter(function (d) { return d !== p[1]; }));
      rerender(); return;
    }
    if (t.hasAttribute('data-adddate')) {
      const k = t.getAttribute('data-adddate');
      const inp = A.el.querySelector('[data-dateinp="' + k + '"]');
      const d = inp && inp.value;
      if (!d || !/^\d{4}-\d\d-\d\d$/.test(d)) { V.toast('Оберіть дату', 'danger'); return; }
      const cur = (val(C.cfgField(k)) || []).slice();
      if (cur.indexOf(d) < 0) cur.push(d);
      setDraft(k, cur.sort());
      rerender(); return;
    }
    switch (t.getAttribute('data-act')) {
      case 'back': haptic(6); go('home'); break;
      case 'save': save(); break;
      case 'defaults': defaults(); break;
      case 'reset-all': resetAll(); break;
      case 'csv-month': exportMonth(); break;
      case 'finish': finishNow(); break;
      case 'ff': fastForward(); break;
      case 'add-op': if (C.mgr) C.mgr.openAddOp(rerender); break;
      case 'accounts': if (C.cloud) { haptic(6); C.cloud.openAccounts(); } break;
      case 'au-lots': if (C.auctionAdmin) { haptic(6); C.auctionAdmin.open(); } break;
      default: break;
    }
  }
  function onChange(e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    const sel = t.getAttribute('data-sel');
    if (sel) { setDraft(sel, t.value); rerender(); return; }
    const num = t.getAttribute('data-num');
    if (num) {
      const f = C.cfgField(num);
      const x = parseFloat(String(t.value).replace(/[^\d,.\-]/g, '').replace(',', '.'));
      if (isFinite(x)) setDraft(num, clampNum(f, x));
      rerender();
    }
  }

  /* ---------- Реєстрація ---------- */
  C.registerView({
    id: 'admin', title: 'Налаштування', tab: 'Адмін', svg: 'settings', icon: '⚙️', order: 8, roles: ['manager'], need: 'settings',
    mount: function (el) {
      A.el = el; A.vis = true;
      el.classList.add('ad-view');
      el.addEventListener('click', onClick);
      el.addEventListener('change', onChange);
      el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.getAttribute && e.target.getAttribute('data-num')) { e.preventDefault(); e.target.blur(); } });
      el.addEventListener('toggle', function (e) { const g = e.target && e.target.getAttribute && e.target.getAttribute('data-gk'); if (g) A.open[g] = e.target.open; }, true);
      render();
    },
    show: function () { A.vis = true; render(); },
    hide: function () { A.vis = false; },
    badge: function () { try { return C.seasonReset().pending ? '!' : null; } catch (e) { return null; } },
  });
  // Оновлюємо огляд, журнал і людей; сторінку налаштувань — ні (щоб не збивати введення)
  ['change', 'roles', 'roster', 'config'].forEach(function (ev) {
    C.on(ev, function () {
      if (!A.el || !A.vis) return;
      if (A.page === 'home' || A.page === 'people' || A.page === 'balances' || A.page === 'journal' || (A.page === 'season' && !Object.keys(A.draft).length)) {
        clearTimeout(A.t); A.t = setTimeout(rerender, 30);
      }
    });
  });
})();
