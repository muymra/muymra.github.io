// Renders the retail-banking overview for one design direction.
// Each page sets window.DIRECTION before loading this script; see the three HTML files.
(function () {
  const D = window.BANK_DATA;
  const C = Object.assign({
    railMode: 'collapsed',   // collapsed | expanded
    fab: 'fab',              // fab | extended
    quickLinks: 'cards',     // cards | tiles | list
    filters: 'chips',        // chips | group
    txLayout: 'list',        // list | columns
    pinShape: null,          // null, or a function (size) => { rest, hover } of CSS path() strings
    layout: 'detail',        // detail: list-detail panes | support: quick links join the supporting pane
    tileStyle: 'shape',      // shape: icon in a library shape | slot: numbered slot, corner morph on hover
    brandName: 'Bank',
    heroMotion: false,       // true: slowly drifting hero gradient with a pause toggle (WCAG 2.2.2)
  }, window.DIRECTION || {});

  const MAX_PINS = 3;
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } },
                  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
  const savedPins = (() => { try { return JSON.parse(store.get('pins')); } catch { return null; } })();
  const state = { rules: [], openCat: null, dialog: null, view: 'home', popover: null, moreMenu: false, account: 'private', accountDialog: false, accountDialogEntering: false, pinned: Array.isArray(savedPins) ? savedPins : [...D.pinned], filter: 'all', selected: D.transactions.find(t => t.account === 'private')?.id || null /* newest transaction opens by default */, sheet: null, detailOpen: false,
                  motionPaused: store.get('heroMotion') === 'paused' };
  const compact = () => matchMedia('(max-width: 839px)').matches;
  const NAV = [['home', 'home', 'Home'], ['accounts', 'account_balance', 'Accounts'], ['payments', 'payments', 'Payments'],
               ['cards', 'credit_card', 'Cards'], ['spending', 'pie_chart', 'Spending']];

  // ---------- formatting ----------
  const nf = new Intl.NumberFormat('en-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmt = n => nf.format(Math.abs(n));
  const sign = n => (n < 0 ? '−' : '+');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Masked numbers: four bullets on screen, "ending in 4821" for screen readers.
  const masked = str => esc(str).replace(/•••• (\d{4})/g, '<span aria-hidden="true">••••\u00a0</span><span class="vh">ending in </span>$1');
  const spoken = str => str.replace(/•••• (\d{4})/g, 'ending in $1');
  const icon = (name, cls = '') => `<span class="icon ${cls}" aria-hidden="true">${name}</span>`;
  // Visible amount with a true minus; screen readers get words, so a sign can't be skipped.
  // Screen readers get amounts without the Swiss apostrophe grouping and with the currency in words,
  // e.g. "minus 38.65 Swiss francs"; the screen keeps the Swiss format "−38.65".
  const CURRENCY_WORDS = { CHF: 'Swiss francs', EUR: 'euros', USD: 'US dollars', GBP: 'pounds' };
  const say = (n, cur = 'CHF', signed = true) =>
    `${signed ? (n < 0 ? 'minus ' : 'plus ') : ''}${Math.abs(n).toFixed(2)} ${CURRENCY_WORDS[cur] || cur}`;
  const amount = (n, { currency = '', signed = true } = {}) =>
    `<span aria-hidden="true">${signed ? sign(n) : ''}${currency ? currency + '\u00a0' : ''}${fmt(n)}</span>` +
    `<span class="vh">${say(n, currency || 'CHF', signed)}</span>`;
  const money = (n, cur = 'CHF') => `<span class="num" aria-hidden="true">${cur}\u00a0${fmt(n)}</span><span class="vh">${say(n, cur, false)}</span>`;
  // Hero balances mute the minor units; tables never do.
  const heroAmount = (n, currency = 'CHF') => {
    const [major, minor] = fmt(n).split('.');
    return `<span aria-hidden="true"><span class="cur">${currency}</span>\u00a0${major}<span class="minor">.${minor}</span></span><span class="vh">${say(n, currency, false)}</span>`;
  };

  const today = new Date(D.today + 'T12:00:00');
  const dayName = iso => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  const relDay = iso => {
    const diff = Math.round((today - new Date(iso + 'T12:00:00')) / 864e5);
    return diff === 0 ? 'Today' : diff === 1 ? 'Yesterday' : null;
  };
  const groupLabel = iso => relDay(iso) || dayName(iso);
  const feature = id => D.features.find(f => f.id === id);
  const recentVisible = () => D.recent.filter(r => !state.pinned.includes(r.id)).slice(0, 4);
  const STATUS = {
    pending: { label: 'Pending', icon: 'schedule' },
    declined: { label: 'Declined', icon: 'block' },
    booked: { label: 'Booked', icon: 'check' },
  };

  // ---------- regions ----------
  function rail() {
    const items = NAV;
    const fab = C.fab === 'extended'
      ? `<button class="fab extended interactive label-large" type="button">${icon('add')}Move money</button>`
      : `<button class="fab interactive" type="button" aria-label="Move money">${icon('add')}</button>`;
    return `<nav class="rail ${C.railMode}" aria-label="Main">
      <div class="rail-top">${C.railMode === 'expanded' && C.brandName ? `<span class="rail-brand title-medium">${esc(C.brandName)}</span>` : ''}${fab}</div>
      <ul class="rail-items">${items.map(([id, ic, label]) => `
        <li><a class="rail-item" href="#" data-nav="${id}" ${state.view === id ? 'aria-current="page"' : ''}>
          <span class="indicator interactive">${icon(ic)}</span><span class="label-medium rail-label">${label}</span></a></li>`).join('')}
      </ul></nav>`;
  }

  // Compact windows (<600) swap the rail for a navigation bar and float the FAB above it.
  function navBar() {
    return `<nav class="navbar" aria-label="Main">${NAV.map(([id, ic, label]) => `
      <a class="nav-item" href="#" data-nav="${id}" ${state.view === id ? 'aria-current="page"' : ''}><span class="indicator interactive">${icon(ic)}</span><span class="label-medium">${label}</span></a>`).join('')}</nav>
      <button class="fab extended fab-compact interactive label-large" type="button">${icon('add')}Move money</button>`;
  }

  function topbar() {
    return `<header class="topbar">
      <label class="search body-large">${icon('search')}
        <input type="search" aria-label="Search transactions, people or features" placeholder="${matchMedia('(max-width: 599px)').matches ? 'Search' : 'Search transactions, people or features'}"></label>
      <div class="topbar-actions">
        <div class="pop-anchor">
          <button class="icon-btn interactive" type="button" data-action="pop-notifications" aria-haspopup="menu" aria-expanded="${state.popover === 'notifications'}" aria-controls="pop-notifications" aria-label="Notifications, 3">${icon('notifications')}</button>
          ${state.popover === 'notifications' ? notificationsMenu() : ''}
        </div>
        <div class="pop-anchor">
          <button class="avatar interactive label-large" type="button" data-action="pop-profile" aria-haspopup="menu" aria-expanded="${state.popover === 'profile'}" aria-controls="pop-profile" aria-label="Profile and settings, ${esc(D.customer.fullName)}">${D.customer.initials}</button>
          ${state.popover === 'profile' ? profileMenu() : ''}
        </div>
      </div></header>`;
  }

  // Popout menus from the top bar (M3 menus with a short header). Items are role="menuitem" buttons.
  function notificationsMenu() {
    const item = (ic, title, sub, when, attr) => `<li role="none"><button class="pop-item interactive" type="button" role="menuitem" ${attr}>
        <span class="lead">${icon(ic)}</span><span class="text"><span class="body-large">${title}</span><span class="body-medium muted">${sub}</span></span>
        <span class="label-medium muted when">${when}</span></button></li>`;
    return `<div class="popover" id="pop-notifications"><p class="pop-title title-small">Notifications</p>
      <ul role="menu" aria-label="Notifications">
        ${item('schedule', 'Card payment pending', `Migros Zürich HB, ${money(38.65)}`, '12:41', 'data-open-tx="t1"')}
        ${item('undo', 'Fuel hold released', `Shell Hardbrücke: ${money(77.60)} is back in your account`, 'Yesterday', 'data-open-tx="t4"')}
        ${item('description', 'Your October statement is ready', 'Private account', 'Mon', 'data-nav="documents"')}
      </ul></div>`;
  }
  function profileMenu() {
    const item = (ic, label, nav) => `<li role="none"><button class="pop-item simple interactive body-large" type="button" role="menuitem" data-nav="${nav}">${icon(ic)}${label}</button></li>`;
    return `<div class="popover narrow" id="pop-profile">
      <div class="pop-profile"><span class="avatar label-large" aria-hidden="true">${D.customer.initials}</span>
        <span><span class="title-medium">${esc(D.customer.fullName)}</span><span class="body-small muted">lena.meier@example.ch</span></span></div>
      <ul role="menu" aria-label="Profile and settings">
        ${item('person', 'Profile and settings', 'settings')}${item('language', 'Language: English', 'settings')}
        ${item('accessibility_new', 'Accessibility', 'settings')}${item('logout', 'Log out', 'logout')}
      </ul></div>`;
  }

  // Destinations outside the brief get a playful in-page note from the designer instead of a dead end.
  const HIRE = {
    accounts:  ['account_balance', 'Accounts is still being designed.', 'Ideally by someone like me.'],
    payments:  ['payments', 'Payments aren\u2019t wired up yet.', 'Moving money works better with a designer on the payroll.'],
    cards:     ['credit_card', 'No cards in here yet.', 'Except a business card. Mine.'],
    documents: ['folder_open', 'The only document here is my CV.', 'Statements come later. Contract first?'],
    settings:  ['settings', 'Settings: not designed yet, very adjustable.', 'Much like my start date.'],
    logout:    ['logout', 'Leaving already?', 'Before you go, here\u2019s how to reach me.'],
  };
  function hirePage() {
    const [ic, title, sub] = HIRE[state.view] || HIRE.accounts;
    return `<main class="pane-main hire" id="main">
      <div class="hire-card">
        <span class="hire-icon">${icon(ic, 'filled')}</span>
        <p class="label-large hire-kicker">Not part of this prototype</p>
        <h1 id="hire-h" class="display-small" tabindex="-1">${title}</h1>
        <p class="title-large hire-sub">${sub}</p>
        <p class="body-large">I'm Carlo Roderos, a product designer in Manila with twenty years across UI/UX, design systems and accessibility. I design by building: this dashboard went from the brief to working code by directing AI coding agents. The rest of the bank is the part I'd like to design with you.</p>
        <div class="hire-actions">
          <a class="btn hire-primary interactive label-large has-icon" href="mailto:croderos@gmail.com">${icon('mail', 'sm')}croderos@gmail.com</a>
          <a class="btn hire-ghost interactive label-large has-icon" href="https://carloroderos.pages.dev">${icon('work', 'sm')}Portfolio</a>
          <a class="btn hire-ghost interactive label-large has-icon" href="https://www.linkedin.com/in/rcroderos">${icon('badge', 'sm')}LinkedIn</a>
        </div>
      </div>
      <button class="btn btn-text has-icon interactive label-large hire-back" type="button" data-nav="home">${icon('arrow_back', 'sm')}Back to Home</button>
    </main>`;
  }

  // Hero = the selected account; the list beside it switches accounts and scopes the transactions.
  const accountRows = () => (matchMedia('(max-width: 599px)').matches ? 3 : 4);
  const accounts = () => D.accounts.slice(0, D.accountCount);
  const account = () => accounts().find(a => a.id === state.account) || accounts()[0];
  const accountTx = () => D.transactions.filter(t => t.account === account().id);
  const acctFigure = a => a.kind === 'credit' ? a.spent : a.kind === 'current' ? a.available : a.balance;

  function heroBody(a) {
    const cur = a.currency;
    const line = parts => (parts.filter(Boolean).length ? `<p class="body-medium hero-sub">${parts.filter(Boolean).join(' · ')}</p>` : '');
    if (a.kind === 'credit') return `<p class="label-large hero-label">Spent this month</p>
        <p class="display-medium figure hero-figure">${heroAmount(a.spent, cur)}</p>
        ${line([`Limit ${money(a.limit, cur)}`, `due ${a.due}`])}`;
    if (a.kind === 'savings') return `<p class="label-large hero-label">Balance</p>
        <p class="display-medium figure hero-figure">${heroAmount(a.balance, cur)}</p>${line([esc(a.note || '')])}`;
    const held = Math.round((a.booked - a.available) * 100) / 100;
    return `<p class="label-large hero-label">Available</p>
        <p class="display-medium figure hero-figure">${heroAmount(a.available, cur)}</p>
        ${line([held > 0 ? `${money(held, cur)} pending` : '', esc(a.note || '')])}`;
  }

  // Account picker: a modal dialog (bottom sheet on compact) opened from the hero's account switch.
  const last4Of = a => (a.name.match(/•••• (\d{4})$/) || [])[1] || (a.number ? a.number.replace(/\s/g, '').slice(-4) : '');
  const plainName = a => a.name.replace(/ •••• \d{4}$/, '');
  function accountDialog() {
    if (!state.accountDialog) return '';
    const groups = [['Accounts', accounts().filter(a => a.kind !== 'credit')], ['Cards', accounts().filter(a => a.kind === 'credit')]];
    const row = a => {
      const sel = a.id === account().id;
      return `<li><button class="list-item acct-option interactive" type="button" data-pick="${a.id}" ${sel ? 'aria-current="true"' : ''}>
        <span class="lead">${icon(a.icon)}</span>
        <span class="text"><span class="body-large">${esc(plainName(a))}</span><span class="vh">, </span>
          <span class="body-small muted num">${masked(`•••• ${last4Of(a)}`)}</span></span><span class="vh">, </span>
        <span class="trail"><span class="body-large num">${amount(acctFigure(a), { currency: a.currency, signed: false })}</span>
          ${a.kind === 'credit' ? '<span class="body-small muted">spent</span>' : ''}</span>
        <span class="check">${sel ? icon('check_circle', 'filled') : ''}</span>${sel ? '<span class="vh">, selected</span>' : ''}
      </button></li>`;
    };
    return `<div class="scrim scrim-fade" data-action="close-accounts"></div>
    <section class="dialog ${state.accountDialogEntering ? 'enter' : ''}" role="dialog" aria-modal="true" aria-labelledby="acct-h">
      <span class="drag-handle" aria-hidden="true"></span>
      <div class="dialog-head"><h2 id="acct-h" class="headline-small">Your accounts</h2>
        <button class="icon-btn interactive" type="button" data-action="close-accounts" aria-label="Close">${icon('close')}</button></div>
      <div class="dialog-body">${groups.filter(([, list]) => list.length).map(([title, list]) => `
        <h3 class="list-subheader title-small">${title}</h3><ul class="acct-options">${list.map(row).join('')}</ul>`).join('')}</div>
    </section>`;
  }

  function balances() {
    const a = account();
    return `<section class="balances" aria-labelledby="bal-h">
      <div class="hero card ${C.heroMotion ? 'moving' : ''} ${state.motionPaused ? 'paused' : ''}">
        <div class="hero-head">
          <h2 id="bal-h" class="hero-title"><button class="acct-switch interactive" type="button" data-action="open-accounts" aria-haspopup="dialog" aria-expanded="${state.accountDialog}">
            <span class="acct-switch-icon">${icon(a.icon, 'sm')}</span>
            <span class="acct-switch-text"><span class="title-medium">${esc(plainName(a))}</span><span class="body-small num">${masked(`•••• ${last4Of(a)}`)}</span></span>
            <span class="vh">, switch account</span>${icon('expand_more', 'chev')}</button></h2>
          <div class="hero-meta"><p class="body-small hero-asof">${icon('update', 'xs')}<span class="asof-word">Updated </span>13:05</p>
            ${C.heroMotion ? `<button class="icon-btn hero-motion interactive" type="button" data-action="toggle-motion" aria-pressed="${state.motionPaused}" aria-label="Pause background animation">${icon(state.motionPaused ? 'play_arrow' : 'pause', 'sm')}</button>` : ''}</div>
        </div>
        ${heroBody(a)}
      </div>
      </section>`;
  }

  function quickLinks() {
    const pinned = state.pinned.map(feature);
    const recent = recentVisible();
    const head = `<div class="section-head">
        <h2 id="ql-h" class="title-large">Quick links</h2>
        <button class="btn btn-text has-icon interactive label-large" type="button" data-action="edit-pins" aria-label="Edit quick links">${icon('edit', 'sm')}Edit</button>
      </div>`;
    const pinTitle = C.quickLinks === 'tiles' ? '<h3 class="vh">Pinned</h3>' : `<h3 class="title-small group-title">Pinned</h3>`;
    const recentTitle = `<h3 class="title-small group-title">Recently used</h3>`;
    const empty = MAX_PINS - pinned.length;
    const emptySlots = Array.from({ length: empty }, () => `<li><button class="pin empty interactive" type="button" data-action="edit-pins">
        <span class="pin-icon">${icon('add')}</span><span class="label-large">Pin a feature</span></button></li>`).join('');
    const pinBtn = f => `<button class="icon-btn interactive" type="button" data-action="pin" data-id="${f.id}" aria-label="Pin ${esc(f.label)}">${icon('keep')}</button>`;

    if (C.quickLinks === 'list') {
      return `<section class="ql ql-list card" aria-labelledby="ql-h">${head}
        ${pinTitle}<ol class="ql-rows">${pinned.map((f, i) => `<li><a class="list-item compact interactive" href="#">
            <span class="ordinal label-large" aria-hidden="true">${i + 1}</span>
            <span class="lead">${icon(f.icon)}</span>
            <span class="text"><span class="body-large">${f.label}</span><span class="body-medium muted">${f.hint}</span></span>
            ${icon('chevron_right', 'muted')}</a></li>`).join('')}${emptySlots}</ol>
        <hr class="divider">
        ${recentTitle}<ul class="ql-rows">${recent.map(r => { const f = feature(r.id); return `<li class="row-with-action">
            <a class="list-item compact interactive" href="#"><span class="lead quiet">${icon(f.icon)}</span>
            <span class="text"><span class="body-large">${f.label}</span><span class="body-medium muted">Used ${r.at.toLowerCase().startsWith('today') || r.at === 'Yesterday' ? r.at.toLowerCase() : r.at}</span></span></a>
            ${pinBtn(f)}</li>`; }).join('')}</ul>
      </section>`;
    }

    if (C.quickLinks === 'tiles') {
      return `<section class="ql ql-tiles" aria-labelledby="ql-h">${head}
        ${pinTitle}<ul class="tiles">${pinned.map((f, i) => `<li><a class="tile tone-primary ${C.tileStyle} interactive" href="#">
            ${C.tileStyle === 'slot'
              ? `<span class="tile-top"><span class="tile-icon">${icon(f.icon, 'filled')}</span></span>`
              : `<span class="shape-icon" data-shape>${icon(f.icon, 'filled')}</span>`}
            <span class="title-medium">${f.label}</span></a></li>`).join('')}
            ${Array.from({ length: empty }, () => `<li><button class="tile empty ${C.tileStyle} interactive" type="button" data-action="edit-pins"><span class="tile-top"><span class="tile-icon">${icon('add')}</span></span><span class="title-medium">Pin a feature</span></button></li>`).join('')}</ul>
        ${recent.length ? `<div class="recent-row">${recentTitle}<ul class="chip-row recent-chips" data-drag-scroll>${recent.map(r => { const f = feature(r.id);
          return `<li><a class="chip has-icon interactive label-large" href="#">${icon(f.icon)}${f.label}</a></li>`; }).join('')}</ul></div>` : ''}
      </section>`;
    }

    // cards (default): pinned as outlined cards, recent as assist chips
    return `<section class="ql ql-cards" aria-labelledby="ql-h">${head}
      ${pinTitle}<ul class="pins">${pinned.map(f => `<li><a class="pin card interactive" href="#">
          <span class="pin-icon">${icon(f.icon)}</span>
          <span class="pin-text"><span class="title-medium">${f.label}</span><span class="body-small muted">${f.hint}</span></span></a></li>`).join('')}${emptySlots}</ul>
      ${recentTitle}<ul class="chip-row">${recent.map(r => { const f = feature(r.id); return `<li><a class="chip has-icon interactive label-large" href="#" title="Used ${esc(r.at)}">${icon(f.icon)}${f.label}</a></li>`; }).join('')}</ul>
    </section>`;
  }

  function filters() {
    const opts = [['all', 'All'], ['out', 'Money out'], ['in', 'Money in']];
    if (C.filters === 'group') {
      return `<div class="btn-group" role="group" aria-label="Filter transactions">${opts.map(([k, l]) =>
        `<button class="seg interactive label-large" type="button" data-filter="${k}" aria-pressed="${state.filter === k}">${state.filter === k ? icon('check', 'xs') : ''}${l}</button>`).join('')}</div>`;
    }
    return `<div class="chip-row" role="group" aria-label="Filter transactions">${opts.map(([k, l]) =>
      `<button class="chip interactive label-large" type="button" data-filter="${k}" aria-pressed="${state.filter === k}">${state.filter === k ? icon('check') : ''}${l}</button>`).join('')}</div>`;
  }

  function txRow(t) {
    const st = STATUS[t.status];
    const cls = t.status === 'declined' ? 'declined' : t.amount > 0 ? 'credit' : '';
    const statusChip = t.status !== 'booked' ? `<span class="status ${t.status} label-medium">${icon(st.icon)}${st.label}</span>` : '';
    const sub = esc([t.category, t.time].join(' · ')); // card shown in the detail pane, keeping row text short
    const fx = t.foreign ? `<span class="body-small muted"><span class="vh">paid </span>${money(Math.abs(t.foreign.amount), t.foreign.currency)}</span>` : '';
    const cur = state.selected === t.id ? 'aria-current="true"' : '';
    if (C.txLayout === 'columns') {
      return `<li><button class="tx-row interactive" type="button" data-tx="${t.id}" ${cur}>
        <span class="body-medium muted num c-time">${t.time}</span>
        <span class="lead">${icon(t.icon)}</span>
        <span class="c-main"><span class="body-large">${esc(t.merchant)}</span><span class="body-medium muted">${t.category}</span></span>
        <span class="body-medium muted c-method">${masked(t.method)}</span>
        <span class="c-status">${statusChip}</span>
        <span class="c-amount"><span class="body-large num amount ${cls}">${amount(t.amount)}</span>${fx}</span>
      </button></li>`;
    }
    return `<li><button class="list-item tx interactive" type="button" data-tx="${t.id}" ${cur}>
      <span class="lead">${icon(t.icon)}</span>
      <span class="text"><span class="body-large">${esc(t.merchant)}</span><span class="vh">, </span><span class="body-medium muted">${sub}</span></span><span class="vh">, </span>
      <span class="trail"><span class="body-large num amount ${cls}">${amount(t.amount)}</span>${statusChip || fx ? '<span class="vh">, </span>' : ''}${statusChip || fx}</span>
    </button></li>`;
  }

  function transactions() {
    const f = state.filter;
    const rows = accountTx().filter(t => f === 'all' || (f === 'in' && t.amount > 0) ||
      (f === 'out' && t.amount < 0) || (f === 'pending' && t.status === 'pending'));
    const groups = [];
    for (const t of rows) {
      const g = groups.find(x => x.date === t.date);
      g ? g.items.push(t) : groups.push({ date: t.date, items: [t] });
    }
    const body = groups.length ? groups.map(g => `<h3 class="list-subheader title-small">${groupLabel(g.date)}</h3>
        <ul class="tx-list">${g.items.map(txRow).join('')}</ul>`).join('')
      : `<p class="empty-state body-medium muted">${accountTx().length ? 'No transactions match this filter in the last 7 days.' : `No transactions on ${masked(account().name)} in the last 7 days.`}</p>`;
    return `<section class="txs card" aria-labelledby="tx-h">
      <div class="section-head">
        <div><h2 id="tx-h" class="title-large">Recent transactions</h2><p class="body-medium muted">Last 7 days</p></div>
        <a class="btn btn-text has-icon interactive label-large" href="#" aria-label="See all transactions">See all${icon('arrow_forward', 'sm')}</a>
      </div>
      ${filters()}
      <div class="tx-groups">${body}</div>
    </section>`;
  }

  function detail() {
    const t = accountTx().find(x => x.id === state.selected);
    if (!t) return `<div class="detail card detail-empty"><span class="lead big">${icon('receipt_long')}</span>
      <p class="title-medium">No transaction selected</p><p class="body-medium muted">Choose a transaction to see its details, receipt and actions.</p></div>`;
    const st = STATUS[t.status];
    const rows = [
      ['Date and time', `${dayName(t.date)} 2026, ${t.time}`],
      ['Paid with', masked(t.method)],
      ['Statement text', `<span class="mono">${esc(t.raw)}</span>`],
    ];
    if (t.note) rows.push(['Note', esc(t.note)]);
    if (t.foreign) rows.splice(1, 0, ['Original amount', `${money(Math.abs(t.foreign.amount), t.foreign.currency)} at ${t.foreign.rate}, ${t.foreign.fee ? `fee ${money(t.foreign.fee)}` : 'no fee'}`]);
    const cls = t.status === 'declined' ? 'declined' : t.amount > 0 ? 'credit' : '';
    return `<div class="detail-appbar"><button class="icon-btn interactive" type="button" data-action="close-detail" aria-label="Back to transactions">${icon('arrow_back')}</button>
        <h2 class="title-large">Transaction</h2></div>
      <div class="detail card">
      <div class="detail-head">
        <span class="lead big">${icon(t.icon)}</span>
        <div><h2 class="headline-small">${esc(t.merchant)}</h2><p class="body-medium muted">${t.category}</p></div>
      </div>
      <p class="display-small figure amount ${cls}">${amount(t.amount, { currency: 'CHF' })}</p>
      ${t.status !== 'booked' ? `<div class="status-line"><span class="status ${t.status} label-medium">${icon(st.icon)}${st.label}</span>${t.status === 'pending' ? '<span class="body-small muted">Can change until it’s booked</span>' : ''}</div>` : ''}
      ${t.edge ? `<div class="explain"><p class="title-small">${icon('info', 'sm')}About this amount</p><p class="body-medium">${esc(t.edge)}</p></div>` : ''}
      <dl class="facts">${rows.map(([k, v]) => `<div><dt class="body-small muted">${k}</dt><dd class="body-medium">${v}</dd></div>`).join('')}</dl>
      ${t.receipt ? `<div class="receipt">
        <span class="thumb">${t.receipt.image ? `<img src="${t.receipt.url}" alt="">` : icon('picture_as_pdf')}</span>
        <span class="text"><span class="body-medium">${esc(t.receipt.name)}</span><span class="body-small muted">Receipt, kept in this browser only</span></span>
        <button class="icon-btn interactive" type="button" data-action="remove-receipt" aria-label="Remove receipt ${esc(t.receipt.name)}">${icon('close')}</button></div>` : ''}
      <div class="chip-row detail-actions">
        <button class="chip has-icon interactive label-large" type="button" data-action="add-receipt">${icon('attach_file')}${t.receipt ? 'Replace receipt' : 'Add receipt'}</button>
        <button class="chip has-icon interactive label-large" type="button" data-action="change-category">${icon('sell')}Change category</button>
        <div class="menu-anchor">
          <button class="icon-btn interactive" type="button" data-action="more-menu" aria-haspopup="menu" aria-expanded="${state.moreMenu}" aria-controls="more-menu" aria-label="More actions">${icon('more_horiz')}</button>
          ${state.moreMenu ? `<ul class="menu" id="more-menu" role="menu" aria-label="More actions">
            <li role="none"><button class="menu-item interactive body-large" type="button" role="menuitem" data-action="split">${icon('call_split')}Split payment</button></li>
            <li role="none"><button class="menu-item interactive body-large" type="button" role="menuitem" data-action="copy-details">${icon('content_copy')}Copy details</button></li>
          </ul>` : ''}
        </div>
      </div>
      <button class="btn btn-text has-icon interactive label-large report" type="button" data-action="report">${icon('flag', 'sm')}Report a problem with this payment</button>
    </div>`;
  }

  // ---------- Spending: where categories live (totals, payments per category, rules, custom categories) ----------
  function spendingPage() {
    const a = account(), cur = a.currency;
    const tx = accountTx().filter(t => t.status !== 'declined');
    const out = tx.filter(t => t.amount < 0), inn = tx.filter(t => t.amount > 0);
    const sum = list => Math.round(list.reduce((n, t) => n + Math.abs(t.amount), 0) * 100) / 100;
    const cats = Object.values(out.reduce((m, t) => { (m[t.category] ||= { name: t.category, icon: t.icon, items: [] }).items.push(t); return m; }, {}))
      .map(c => ({ ...c, total: sum(c.items) })).sort((x, y) => y.total - x.total);
    const max = cats[0]?.total || 1;
    const catRow = c => {
      const open = state.openCat === c.name;
      return `<li><button class="list-item cat-row interactive" type="button" data-cat="${esc(c.name)}" aria-expanded="${open}">
          <span class="lead">${icon(c.icon)}</span>
          <span class="text"><span class="body-large">${esc(c.name)}</span><span class="body-small muted">${c.items.length} payment${c.items.length > 1 ? 's' : ''}</span>
            <span class="bar" aria-hidden="true"><span style="width:${Math.max(4, (c.total / max) * 100)}%"></span></span></span>
          <span class="body-large num">${amount(c.total, { currency: cur, signed: false })}</span>${icon(open ? 'expand_less' : 'expand_more', 'muted')}
        </button>
        ${open ? `<ul class="cat-items">${c.items.map(t => `<li><button class="cat-item interactive" type="button" data-open-tx="${t.id}">
          <span class="body-medium">${esc(t.merchant)}</span><span class="body-small muted">${groupLabel(t.date)}</span>
          <span class="body-medium num">${amount(t.amount)}</span></button></li>`).join('')}</ul>` : ''}</li>`;
    };
    return `<main class="pane-main spending" id="main">
      <div class="spend-head"><h1 id="spend-h" class="headline-medium" tabindex="-1">Spending</h1>
        <p class="body-medium muted">${masked(a.name)}, last 7 days</p></div>
      <div class="spend-summary">
        <div class="card"><span class="label-large muted">Money out</span><span class="headline-small figure">${amount(sum(out), { currency: cur, signed: false })}</span></div>
        <div class="card"><span class="label-large muted">Money in</span><span class="headline-small figure amount credit">${amount(sum(inn), { currency: cur, signed: false })}</span></div>
        <div class="card"><span class="label-large muted">Payments</span><span class="headline-small figure">${tx.length}</span></div>
      </div>
      <section class="card spend-card" aria-labelledby="cats-h">
        <div class="section-head"><h2 id="cats-h" class="title-large">Categories</h2>
          <button class="btn btn-text has-icon interactive label-large" type="button" data-action="add-category">${icon('add', 'sm')}Add category</button></div>
        ${cats.length ? `<ul class="cat-list">${cats.map(catRow).join('')}</ul>` : `<p class="empty-state body-medium muted">No spending on this account in the last 7 days.</p>`}
      </section>
      <section class="card spend-card" aria-labelledby="rules-h">
        <div class="section-head"><h2 id="rules-h" class="title-large">Category rules</h2></div>
        ${state.rules.length ? `<ul class="rule-list">${state.rules.map((r, i) => `<li class="rule-row"><span class="lead quiet">${icon('rule')}</span>
          <span class="text"><span class="body-large">${esc(r.merchant)}</span><span class="body-small muted">Always ${esc(r.category)}</span></span>
          <button class="icon-btn interactive" type="button" data-rule="${i}" aria-label="Remove rule for ${esc(r.merchant)}">${icon('delete')}</button></li>`).join('')}</ul>`
          : `<p class="empty-state body-medium muted">No rules yet. When you change a payment's category, you can apply it to future payments at the same merchant, and the rule shows up here.</p>`}
      </section>
    </main>`;
  }

  // ---------- action dialogs (surface level: they change local state or confirm) ----------
  const CATEGORIES = [['Groceries', 'shopping_basket'], ['Eating out', 'local_cafe'], ['Transport', 'train'], ['Fuel', 'local_gas_station'],
    ['Shopping', 'checkroom'], ['Rent', 'home'], ['Phone and internet', 'wifi'], ['Energy', 'bolt'], ['Leisure', 'theaters'],
    ['Travel', 'flight'], ['Other', 'category']];
  const PEOPLE = ['Marta Keller', 'Jonas Brunner'];
  const REASONS = ['I don\u2019t recognise this payment', 'The amount is wrong', 'I was charged twice', 'I didn\u2019t get the goods or a refund', 'Something else'];
  function actionDialog() {
    const g = state.dialog; if (!g) return '';
    const t = D.transactions.find(x => x.id === g.tx) || {};
    const radio = (name, value, label, ic, checked) => `<label class="radio-row interactive"><input type="radio" name="${name}" value="${esc(value)}" ${checked ? 'checked' : ''}>
      ${ic ? icon(ic, 'muted') : ''}<span class="body-large">${esc(label)}</span></label>`;
    let title, body, primary;
    if (g.type === 'category') {
      title = 'Change category';
      body = `<p class="body-medium muted dlg-sub">${esc(t.merchant)}, ${dayName(t.date)}</p>
        <div class="radio-list" role="radiogroup" aria-labelledby="dlg-h">${CATEGORIES.map(([c, ic]) => radio('cat', c, c, ic, c === g.choice)).join('')}</div>
        <label class="switch-row"><span class="body-large">Also for future payments at ${esc(t.merchant)}</span>
          <input type="checkbox" role="switch" name="future" ${g.future ? 'checked' : ''}><span class="switch" aria-hidden="true"></span></label>`;
      body += `<button class="btn btn-text has-icon interactive label-large dlg-link" type="button" data-nav="spending">${icon('pie_chart', 'sm')}Manage categories</button>`;
      primary = ['save-category', 'Save'];
    } else if (g.type === 'newcat') {
      title = 'Add category';
      body = `<label class="text-field"><span class="body-small">Category name</span><input type="text" name="newcat" maxlength="28" autocomplete="off" value="${esc(g.choice || '')}" aria-describedby="newcat-hint"></label>
        <p class="body-small muted dlg-sub" id="newcat-hint">It appears in Change category for every payment.</p>`;
      primary = ['save-newcat', 'Add'];
    } else if (g.type === 'split') {
      const n = g.with.length + 1, total = Math.abs(t.amount), each = Math.round((total / n) * 100) / 100;
      title = 'Split payment';
      body = `<p class="body-medium muted dlg-sub">${esc(t.merchant)}, ${money(total)}</p>
        <fieldset class="check-list"><legend class="title-small">Split equally with</legend>${PEOPLE.map(p => `<label class="radio-row interactive">
          <input type="checkbox" name="with" value="${esc(p)}" ${g.with.includes(p) ? 'checked' : ''}><span class="body-large">${esc(p)}</span></label>`).join('')}</fieldset>
        <p class="body-large split-sum" aria-live="polite">${g.with.length ? `Each of you pays ${money(each)}` : 'Choose at least one person'}</p>`;
      primary = ['send-split', 'Send requests', !g.with.length];
    } else {
      title = 'Report a problem';
      body = `<p class="body-medium muted dlg-sub">${esc(t.merchant)}, ${money(Math.abs(t.amount))}</p>
        <div class="radio-list" role="radiogroup" aria-labelledby="dlg-h">${REASONS.map(r => radio('reason', r, r, '', r === g.choice)).join('')}</div>`;
      primary = ['send-report', 'Continue', !g.choice];
    }
    return `<div class="scrim scrim-fade" data-action="close-dialog"></div>
    <section class="dialog action-dialog ${g.entering ? 'enter' : ''}" role="dialog" aria-modal="true" aria-labelledby="dlg-h">
      <span class="drag-handle" aria-hidden="true"></span>
      <div class="dialog-head"><h2 id="dlg-h" class="headline-small" tabindex="-1">${title}</h2>
        <button class="icon-btn interactive" type="button" data-action="close-dialog" aria-label="Close">${icon('close')}</button></div>
      <div class="dialog-body">${body}</div>
      <div class="dialog-foot">
        <button class="btn btn-text interactive label-large" type="button" data-action="close-dialog">Cancel</button>
        <button class="btn btn-filled interactive label-large" type="button" data-action="${primary[0]}" ${primary[2] ? 'disabled' : ''}>${primary[1]}</button>
      </div>
    </section>`;
  }

  // ---------- edit sheet ----------
  function sheet() {
    if (!state.sheet) return '';
    const { pins: p, replacing } = state.sheet;
    const others = D.features.filter(f => !p.includes(f.id));
    const pinRow = (id, i) => { const f = feature(id); return `<li class="edit-row">
        <span class="ordinal label-large" aria-hidden="true">${i + 1}</span><span class="lead">${icon(f.icon)}</span>
        <span class="text body-large">${f.label}</span>
        ${replacing
          ? `<button class="btn btn-tonal interactive label-large" type="button" data-replace="${id}" aria-label="Replace ${esc(f.label)} with ${esc(feature(replacing).label)}">Replace</button>`
          : `<button class="icon-btn interactive" type="button" data-move="up" data-id="${id}" aria-label="Move ${esc(f.label)} up" ${i === 0 ? 'disabled' : ''}>${icon('arrow_upward')}</button>
        <button class="icon-btn interactive" type="button" data-move="down" data-id="${id}" aria-label="Move ${esc(f.label)} down" ${i === p.length - 1 ? 'disabled' : ''}>${icon('arrow_downward')}</button>
        <button class="icon-btn interactive" type="button" data-unpin="${id}" aria-label="Unpin ${esc(f.label)}">${icon('keep_off')}</button>`}
      </li>`; };
    return `<div class="scrim" data-action="close-sheet"></div>
    <section class="sheet ${state.sheet.entering ? 'enter' : ''}" role="dialog" aria-modal="true" aria-labelledby="sheet-h"><span class="drag-handle" aria-hidden="true"></span>
      <div class="sheet-head"><h2 id="sheet-h" class="title-large" tabindex="-1">Edit quick links</h2>
        <button class="icon-btn interactive" type="button" data-action="close-sheet" aria-label="Close without saving">${icon('close')}</button></div>
      <div class="sheet-body">
        <p class="body-medium muted sheet-intro">Pin up to ${MAX_PINS} features. Recently used ones appear below your pins.</p>
        <h3 class="list-subheader title-small">Pinned · ${p.length} of ${MAX_PINS}</h3>
        ${replacing ? `<div class="replace-banner" id="replace-h"><p class="body-medium">Choose a pin to replace with <strong>${esc(feature(replacing).label)}</strong>.</p>
          <button class="btn btn-text interactive label-large" type="button" data-action="cancel-replace">Cancel</button></div>` : ''}
        <ol>${p.map(pinRow).join('') || '<li class="body-medium muted sheet-intro">Nothing pinned yet.</li>'}</ol>
        <h3 class="list-subheader title-small">All features</h3>
        <ul>${others.map(f => `<li class="edit-row">
            <span class="lead quiet">${icon(f.icon)}</span>
            <span class="text"><span class="body-large">${f.label}</span><span class="body-small muted">${f.hint}</span></span>
            <button class="btn btn-outlined has-icon interactive label-large" type="button" data-pin="${f.id}" aria-label="Pin ${esc(f.label)}" ${replacing === f.id ? 'aria-pressed="true"' : ''}>${icon('keep')}Pin</button>
          </li>`).join('')}</ul>
      </div>
      <div class="sheet-foot">
        <button class="btn btn-text interactive label-large" type="button" data-action="close-sheet">Cancel</button>
        <button class="btn btn-filled interactive label-large" type="button" data-action="save-sheet">Save</button>
      </div>
    </section>`;
  }

  // ---------- render + behaviour ----------
  const root = document.getElementById('app');
  const live = document.getElementById('live');
  const announce = msg => { live.textContent = ''; setTimeout(() => (live.textContent = msg), 30); };

  function applyShapes() {
    if (!C.pinShape) return;
    root.querySelectorAll('[data-shape]').forEach(el => {
      const size = el.getBoundingClientRect().width || 56;
      const { rest, hover } = C.pinShape(size);
      el.style.setProperty('--shape-rest', `path('${rest}')`);
      el.style.setProperty('--shape-hover', `path('${hover}')`);
    });
  }

  function render(focusSel) {
    root.innerHTML = `${rail()}<div class="content">${topbar()}
      <div class="panes layout-${C.layout} ${state.view !== 'home' ? 'hire-view' : ''}">${state.view === 'spending' ? spendingPage() : state.view !== 'home' ? hirePage() : C.layout === 'support'
        ? `<main class="pane-main" id="main"><h1 class="vh">Overview</h1>${balances()}${transactions()}</main>
           <aside class="pane-support" aria-label="Quick links and transaction details">${quickLinks()}${detail()}</aside>`
        : `<main class="pane-main" id="main"><h1 class="vh">Overview</h1>${balances()}${quickLinks()}${transactions()}</main>
           <aside class="pane-support ${state.detailOpen ? 'open' : ''}" aria-label="Transaction details">${detail()}</aside>`}</div></div>${navBar()}${sheet()}${accountDialog()}${actionDialog()}`;
    applyShapes();
    if (state.sheet || state.accountDialog || state.dialog) root.querySelectorAll('.rail, .content, .navbar, .fab-compact').forEach(el => (el.inert = true));
    else if (state.detailOpen && compact()) root.querySelectorAll('.rail, .topbar, .pane-main, .navbar, .fab-compact').forEach(el => (el.inert = true));
    if (focusSel) {
      const el = root.querySelector(focusSel);
      if (el && !el.disabled) el.focus(); else root.querySelector('#sheet-h')?.focus();
    }
  }

  let returnFocus = null;
  function openSheet(trigger, candidate) {
    returnFocus = trigger;
    state.sheet = { pins: [...state.pinned], entering: true };
    render('#sheet-h');
    state.sheet.entering = false; // later re-renders inside the sheet must not replay the slide-in
    if (candidate) { state.sheet.replacing = candidate; render('[data-replace]'); announce(`All ${MAX_PINS} slots are in use. Choose which pin to replace with ${feature(candidate).label}.`); }
  }
  const savePins = () => store.set('pins', JSON.stringify(state.pinned));
  function closeSheet(save) {
    const before = [...state.pinned];
    if (save) { state.pinned = [...state.sheet.pins]; savePins(); }
    state.sheet = null;
    render();
    const key = returnFocus?.dataset?.action ? `[data-action="${returnFocus.dataset.action}"]` : null;
    const target = key ? root.querySelector(key) : returnFocus;
    target?.focus?.();
    if (save && before.join() !== state.pinned.join()) showSnack('Quick links updated', () => { state.pinned = before; savePins(); render(); announce('Quick links restored'); });
  }

  let snackTimer;
  function showSnack(msg, undo) {
    const s = document.getElementById('snackbar');
    s.innerHTML = `<span class="body-medium">${msg}</span>${undo ? '<button class="btn btn-text interactive label-large" type="button">Undo</button>' : ''}`;
    s.hidden = false;
    announce(msg);
    s.querySelector('button')?.addEventListener('click', () => { s.hidden = true; undo(); });
    clearTimeout(snackTimer);
    snackTimer = setTimeout(() => (s.hidden = true), 6000);
  }

  root.addEventListener('click', e => {
    const el = e.target.closest('button, a, [data-action]');
    if (!el || !root.contains(el)) return;
    if (el.tagName === 'A') e.preventDefault();
    const d = el.dataset;
    if (d.tx) {
      state.selected = d.tx;
      if (compact()) { state.detailOpen = true; render('[data-action="close-detail"]'); } else render(`[data-tx="${d.tx}"]`);
      return;
    }
    if (d.action === 'pop-notifications' || d.action === 'pop-profile') {
      const which = d.action.slice(4);
      state.popover = state.popover === which ? null : which;
      render(state.popover ? `#pop-${which} [role="menuitem"]` : `[data-action="${d.action}"]`); return;
    }
    if (d.openTx) {
      state.popover = null; state.view = 'home'; state.account = 'private'; state.filter = 'all'; state.selected = d.openTx;
      state.detailOpen = compact(); render(compact() ? '[data-action="close-detail"]' : `[data-tx="${d.openTx}"]`); return;
    }
    if (d.nav) {
      state.popover = null; state.detailOpen = false; state.view = d.nav;
      state.dialog = null;
      render(d.nav === 'home' ? '[data-nav="home"]' : d.nav === 'spending' ? '#spend-h' : '#hire-h'); scrollTo({ top: 0 }); return;
    }
    if (['change-category', 'split', 'report'].includes(d.action)) {
      const t = accountTx().find(x => x.id === state.selected);
      const type = d.action === 'change-category' ? 'category' : d.action;
      state.moreMenu = false;
      state.dialog = { type, tx: t.id, entering: true, choice: type === 'category' ? t.category : null, future: false, with: [], from: d.action === 'report' ? 'report' : d.action === 'change-category' ? 'change-category' : 'more-menu' };
      render(); state.dialog.entering = false;
      (root.querySelector('.action-dialog input:checked') || root.querySelector('.action-dialog input'))?.focus();
      return;
    }
    if (d.cat) { state.openCat = state.openCat === d.cat ? null : d.cat; render(`[data-cat="${d.cat}"]`); return; }
    if (d.rule) { const r = state.rules[+d.rule]; state.rules.splice(+d.rule, 1); render('#rules-h'); showSnack(`Rule for ${r.merchant} removed. Past payments keep their category.`); return; }
    if (d.action === 'add-category') {
      state.dialog = { type: 'newcat', entering: true, choice: '', from: 'add-category' };
      render('.action-dialog input[name="newcat"]'); state.dialog.entering = false; return;
    }
    if (d.action === 'save-newcat') {
      const name = (root.querySelector('.action-dialog input[name="newcat"]').value || '').trim();
      if (!name || CATEGORIES.some(([c]) => c.toLowerCase() === name.toLowerCase())) {
        const hint = root.querySelector('#newcat-hint'); hint.textContent = name ? 'That category already exists.' : 'Enter a name first.'; hint.classList.add('error');
        root.querySelector('.action-dialog input[name="newcat"]').focus(); return;
      }
      CATEGORIES.push([name, 'label']); state.dialog = null; render('[data-action="add-category"]');
      showSnack(`${name} added. You can now pick it in Change category.`); return;
    }
    if (d.action === 'close-dialog') { const from = state.dialog?.from; state.dialog = null; render(`[data-action="${from}"]`); return; }
    if (d.action === 'save-category') {
      const g = state.dialog, t = D.transactions.find(x => x.id === g.tx);
      const targets = g.future ? D.transactions.filter(x => x.merchant === t.merchant) : [t];
      const before = targets.map(x => [x, x.category, x.icon]);
      const ic = (CATEGORIES.find(([c]) => c === g.choice) || [])[1];
      targets.forEach(x => { x.category = g.choice; if (ic) x.icon = ic; });
      if (g.future) state.rules = [...state.rules.filter(r => r.merchant !== t.merchant), { merchant: t.merchant, category: g.choice }];
      state.dialog = null; render('[data-action="change-category"]');
      showSnack(`Category changed to ${g.choice}${g.future ? ` for all payments at ${t.merchant}` : ''}`, () => { before.forEach(([x, c, i]) => { x.category = c; x.icon = i; }); render(); });
      return;
    }
    if (d.action === 'send-split') {
      const g = state.dialog; state.dialog = null; render('[data-action="more-menu"]');
      showSnack(`Split requests sent to ${g.with.join(' and ')}`); return;
    }
    if (d.action === 'send-report') {
      state.dialog = null; render('[data-action="report"]');
      showSnack('Thanks. Here a real bank would open a dispute and tell you what happens next.'); return;
    }
    if (d.action === 'copy-details') {
      const t = accountTx().find(x => x.id === state.selected);
      const text = `${t.merchant}\n${dayName(t.date)} 2026, ${t.time}\n${sign(t.amount)}CHF ${fmt(t.amount)}\n${STATUS[t.status].label}\n${t.method}\n${t.raw}`;
      const done = () => showSnack('Payment details copied');
      state.moreMenu = false; render('[data-action="more-menu"]');
      (navigator.clipboard?.writeText(text) || Promise.reject()).then(done, () => {
        const ta = Object.assign(document.createElement('textarea'), { value: text }); document.body.append(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch { showSnack('Copy isn\u2019t available in this browser'); } ta.remove();
      });
      return;
    }
    if (d.action === 'add-receipt') {
      const t = accountTx().find(x => x.id === state.selected);
      const input = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*,application/pdf' });
      input.addEventListener('change', () => {
        const f = input.files[0]; if (!f) return;
        if (t.receipt) URL.revokeObjectURL(t.receipt.url);
        t.receipt = { name: f.name, url: URL.createObjectURL(f), image: f.type.startsWith('image/') }; // stays in this browser tab
        render('[data-action="add-receipt"]'); showSnack('Receipt added');
      });
      input.click(); return;
    }
    if (d.action === 'remove-receipt') {
      const t = accountTx().find(x => x.id === state.selected);
      URL.revokeObjectURL(t.receipt.url); delete t.receipt; render('[data-action="add-receipt"]'); showSnack('Receipt removed'); return;
    }
    if (d.action === 'more-menu') { state.moreMenu = !state.moreMenu; render(state.moreMenu ? '#more-menu [role="menuitem"]' : '[data-action="more-menu"]'); return; }
    if (d.action === 'menu-close') { state.moreMenu = false; render('[data-action="more-menu"]'); return; }
    if (state.moreMenu) state.moreMenu = false; // any other click closes the menu
    if (d.action === 'open-accounts') {
      state.accountDialog = true; state.accountDialogEntering = true;
      render(`[data-pick="${account().id}"]`); state.accountDialogEntering = false; return;
    }
    if (d.action === 'close-accounts') { state.accountDialog = false; render('[data-action="open-accounts"]'); return; }
    if (d.pick) {
      const changed = d.pick !== account().id;
      state.account = d.pick; state.accountDialog = false;
      if (changed) { state.filter = 'all'; state.selected = accountTx()[0]?.id || null; }
      render('[data-action="open-accounts"]');
      if (changed) { const n = accountTx().length; announce(`${spoken(account().name)} selected. ${n ? n : 'No'} transaction${n === 1 ? '' : 's'} in the last 7 days.`); }
      return;
    }
    if (d.action === 'close-detail') { state.detailOpen = false; render(`[data-tx="${state.selected}"]`); return; }
    if (d.action === 'toggle-motion') {
      state.motionPaused = !state.motionPaused; store.set('heroMotion', state.motionPaused ? 'paused' : 'playing');
      render('[data-action="toggle-motion"]'); announce(state.motionPaused ? 'Background animation paused' : 'Background animation playing'); return;
    }
    if (d.filter) { state.filter = d.filter; render(`[data-filter="${d.filter}"]`); announce(`${el.textContent.trim()}: showing ${root.querySelectorAll('[data-tx]').length} transactions`); return; }
    if (d.action === 'edit-pins') { openSheet(el); return; }
    if (d.action === 'pin') {
      if (state.pinned.length < MAX_PINS) {
        state.pinned.push(d.id); savePins(); render('[data-action="edit-pins"]');
        showSnack(`${feature(d.id).label} pinned`, () => { state.pinned = state.pinned.filter(x => x !== d.id); savePins(); render(); });
      } else openSheet(el, d.id);
      return;
    }
    if (d.action === 'close-sheet') { closeSheet(false); return; }
    if (d.action === 'save-sheet') { closeSheet(true); return; }
    if (state.sheet) {
      const p = state.sheet.pins;
      if (d.move) {
        const i = p.indexOf(d.id), j = d.move === 'up' ? i - 1 : i + 1;
        [p[i], p[j]] = [p[j], p[i]];
        render(`[data-move="${d.move}"][data-id="${d.id}"]`);
        announce(`${feature(d.id).label} moved to position ${j + 1} of ${p.length}`);
      } else if (d.unpin) {
        state.sheet.pins = p.filter(x => x !== d.unpin);
        render('[data-pin]');
        announce(`${feature(d.unpin).label} unpinned. ${state.sheet.pins.length} of ${MAX_PINS} slots used.`);
      } else if (d.pin) {
        if (p.length < MAX_PINS) {
          p.push(d.pin); state.sheet.replacing = null;
          render(`[data-unpin="${d.pin}"]`);
          announce(`${feature(d.pin).label} pinned at position ${p.length} of ${MAX_PINS}`);
        } else {
          state.sheet.replacing = d.pin;
          render('[data-replace]');
          announce(`All ${MAX_PINS} slots are in use. Choose which pin to replace with ${feature(d.pin).label}.`);
        }
      } else if (d.replace) {
        const i = p.indexOf(d.replace), incoming = state.sheet.replacing;
        p[i] = incoming; state.sheet.replacing = null;
        render(`[data-unpin="${incoming}"]`);
        announce(`${feature(incoming).label} replaced ${feature(d.replace).label} at position ${i + 1} of ${MAX_PINS}`);
      } else if (d.action === 'cancel-replace') {
        const id = state.sheet.replacing; state.sheet.replacing = null;
        render(`[data-pin="${id}"]`);
      }
    }
  });
  root.addEventListener('change', e => {
    const g = state.dialog; if (!g) return;
    const el = e.target;
    if (el.name === 'cat' || el.name === 'reason') { g.choice = el.value; if (el.name === 'reason') { const b = root.querySelector('[data-action="send-report"]'); b.disabled = false; } }
    if (el.name === 'future') g.future = el.checked;
    if (el.name === 'with') {
      g.with = [...root.querySelectorAll('.action-dialog input[name="with"]:checked')].map(i => i.value);
      render(`.action-dialog input[value="${el.value}"]`);
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && state.dialog?.type === 'newcat' && e.target.name === 'newcat') { e.preventDefault(); root.querySelector('[data-action="save-newcat"]').click(); return; }
    if ((state.accountDialog || state.moreMenu || state.popover) && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      const sel = state.popover ? `#pop-${state.popover} [role="menuitem"]` : state.moreMenu ? '#more-menu [role="menuitem"]' : '[data-pick]';
      const opts = [...root.querySelectorAll(sel)], i = opts.indexOf(document.activeElement);
      opts[(i + (e.key === 'ArrowDown' ? 1 : -1) + opts.length) % opts.length]?.focus(); e.preventDefault(); return;
    }
    if (e.key !== 'Escape') return;
    if (state.dialog) { const from = state.dialog.from; state.dialog = null; render(`[data-action="${from}"]`); }
    else if (state.popover) { const p = state.popover; state.popover = null; render(`[data-action="pop-${p}"]`); }
    else if (state.moreMenu) { state.moreMenu = false; render('[data-action="more-menu"]'); }
    else if (state.accountDialog) { state.accountDialog = false; render('[data-action="open-accounts"]'); }
    else if (state.sheet) closeSheet(false);
    else if (state.detailOpen) { state.detailOpen = false; render(`[data-tx="${state.selected}"]`); }
  });
  addEventListener('resize', applyShapes);
  // Clicking anywhere outside an open top-bar menu closes it.
  document.addEventListener('pointerdown', e => {
    if (state.popover && !e.target.closest('.pop-anchor')) { state.popover = null; render(); }
  });

  // Mouse users can drag horizontal rows; touch and trackpads scroll natively. Snapping is off while the
  // pointer moves, a short momentum glide follows the release, then the row eases onto an item edge if it is close.
  let drag = null;
  const settle = row => {
    const pad = parseFloat(getComputedStyle(row).scrollPaddingInlineStart) || 0;
    const base = row.getBoundingClientRect().left - row.scrollLeft;
    const stops = [...row.children].map(li => li.getBoundingClientRect().left - base - pad);
    const target = stops.reduce((best, x) => (Math.abs(x - row.scrollLeft) < Math.abs(best - row.scrollLeft) ? x : best), 0);
    const restore = () => { row.style.scrollSnapType = ''; row.classList.remove('dragging'); };
    const gap = Math.abs(target - row.scrollLeft);
    if (gap < 1 || gap > 48) return restore(); // settle only when the row stops close to an item edge
    row.addEventListener('scrollend', restore, { once: true });
    row.scrollTo({ left: target, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  root.addEventListener('pointerdown', e => {
    const row = e.target.closest('[data-drag-scroll]');
    if (!row || e.pointerType !== 'mouse' || e.button !== 0 || row.scrollWidth <= row.clientWidth) return;
    drag = { row, x: e.clientX, left: row.scrollLeft, moved: false, v: 0, lastX: e.clientX, lastT: performance.now() };
  });
  addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 4) { drag.moved = true; drag.row.classList.add('dragging'); drag.row.style.scrollSnapType = 'none'; }
    if (!drag.moved) return;
    e.preventDefault();
    const now = performance.now();
    drag.v = 0.8 * ((e.clientX - drag.lastX) / Math.max(now - drag.lastT, 1)) + 0.2 * drag.v; // px per ms, smoothed
    drag.lastX = e.clientX; drag.lastT = now;
    drag.row.scrollLeft = drag.left - dx;
  });
  addEventListener('pointerup', () => {
    if (!drag) return;
    const { row, moved } = drag; let v = drag.v; drag = null;
    if (!moved) return;
    row.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); }, { capture: true, once: true });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return settle(row);
    let last = performance.now();
    const glide = now => {
      const dt = now - last; last = now;
      row.scrollLeft -= v * dt;
      v *= Math.pow(0.994, dt); // friction
      if (Math.abs(v) > 0.05) requestAnimationFrame(glide); else settle(row);
    };
    requestAnimationFrame(glide);
  });

  // Hooks for the demo menu (devmenu.js). Not part of the product UI.
  const NEW_PAYMENTS = [
    ['Coop Pronto Stauffacher', 'Groceries', 'shopping_basket', -8.9], ['ZVV Ticket', 'Transport', 'tram', -4.4],
    ['Sprüngli Paradeplatz', 'Eating out', 'bakery_dining', -12.5], ['Orell Füssli', 'Shopping', 'menu_book', -32.0],
  ];
  let nextPayment = 0;
  window.App = {
    features: D.features, maxPins: MAX_PINS, get pinned() { return [...state.pinned]; },
    openEditPins() { openSheet(document.querySelector('.devmenu-toggle') || root.querySelector('[data-action="edit-pins"]')); },
    setPins(ids, msg) {
      state.pinned = ids.slice(0, MAX_PINS); savePins(); state.view = 'home'; render();
      showSnack(msg || `${state.pinned.length} of ${MAX_PINS} quick links pinned`);
    },
    resetPins() { this.setPins(D.pinned, 'Back to Lena\u2019s pins: Pay a QR-bill, Send money, Card settings'); },
    newCustomerPins() { this.setPins(D.defaultPins, 'New-customer defaults: Send money, Standing orders, Card settings'); },
    addPayment() {
      const [merchant, category, ic, amt] = NEW_PAYMENTS[nextPayment++ % NEW_PAYMENTS.length];
      const now = new Date(); const time = now.toTimeString().slice(0, 5);
      const priv = D.accounts[0];
      D.transactions.unshift({ id: 'n' + nextPayment, account: 'private', date: D.today, time, merchant, raw: merchant.toUpperCase(), category, icon: ic,
        amount: amt, status: 'pending', method: 'Debit Mastercard •••• 4821' });
      priv.available = Math.round((priv.available + amt) * 100) / 100;
      state.account = 'private';
      render();
      announce(`New card payment, pending: ${merchant}, ${say(amt)}. Available balance ${say(priv.available, 'CHF', false)}.`);
    },
    rerender: () => render(),
    get accountCount() { return D.accountCount; },
    setAccountCount(n) {
      D.accountCount = n;
      if (!accounts().some(a => a.id === state.account)) { state.account = 'private'; state.selected = D.transactions.find(t => t.account === 'private')?.id || null; }
      render(); announce(`Showing ${n} accounts`);
    },
  };

  // #edit opens the quick-links sheet and #tx=<id> opens a transaction, for reviewing those states directly.
  if (new URLSearchParams(location.search).has('embed')) document.documentElement.classList.add('embed');
  if (new URLSearchParams(location.search).has('clean')) document.documentElement.classList.add('embed', 'clean'); // screenshots without demo controls
  const tx = location.hash.match(/^#tx=(\w+)/);
  if (tx) { state.selected = tx[1]; state.detailOpen = compact(); }
  document.fonts.ready.then(() => { render(); if (location.hash === '#edit') openSheet(root.querySelector('[data-action="edit-pins"]')); });
  render();
})();
