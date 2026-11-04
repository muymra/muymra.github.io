// Demo controls for reviewers: a small menu in the bottom-right corner that live-edits the mockup.
// It is styled as tooling, not product UI, and talks to app.js only through window.App.
(function () {
  // Footer links can be set on the script tag: data-home and data-phones.
  const links = Object.assign({ home: 'index.html', phones: 'b2-mobile.html' }, document.currentScript?.dataset || {});
  const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } },
                  set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
  const html = document.documentElement;
  const settings = { motion: store.get('dev.motion') || 'auto', contrast: store.get('dev.contrast') || 'standard' };
  const apply = () => { html.dataset.motion = settings.motion; html.dataset.contrast = settings.contrast; };
  apply();

  const BREAKPOINTS = [[1600, 'Extra-large'], [1200, 'Large'], [840, 'Expanded'], [600, 'Medium'], [0, 'Compact']];
  const breakpoint = () => `${BREAKPOINTS.find(([min]) => innerWidth >= min)[1]} · ${innerWidth}px`;

  const radios = (name, label, options, current) => `<fieldset class="dm-group"><legend>${label}</legend><div class="dm-seg">${
    options.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${v === current ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></fieldset>`;

  const wrap = document.createElement('div');
  wrap.className = 'devmenu';
  wrap.innerHTML = `
    <div class="dm-panel" id="dm-panel" role="dialog" aria-label="Demo controls" hidden>
      <p class="dm-title">Demo controls <span>not part of the design</span></p>
      <fieldset class="dm-group"><legend>Quick links</legend>
        <div class="dm-row"><button type="button" data-dm="edit">Edit quick links</button><button type="button" data-dm="newcustomer">New customer</button><button type="button" data-dm="reset">Lena's pins</button></div>
      </fieldset>
      <div data-dm-pins></div>
      <div data-dm-accts></div>
      ${radios('motion', 'Hero motion', [['auto', 'System'], ['on', 'On'], ['off', 'Off']], settings.motion)}
      ${radios('contrast', 'Contrast (M3 levels)', [['standard', 'Standard'], ['medium', 'Medium'], ['high', 'High']], settings.contrast)}
      <fieldset class="dm-group"><legend>Simulate</legend>
        <div class="dm-row"><button type="button" data-dm="pay">New card payment</button></div>
      </fieldset>
      <p class="dm-foot"><span data-dm-bp></span><span><a href="${links.home}">Overview</a> · <a href="${links.phones}">Phones</a></span></p>
    </div>
    <button class="devmenu-toggle" type="button" aria-expanded="false" aria-controls="dm-panel" aria-label="Demo controls">
      <span class="icon" aria-hidden="true">tune</span></button>`;
  document.body.appendChild(wrap);

  const panel = wrap.querySelector('.dm-panel');
  const toggle = wrap.querySelector('.devmenu-toggle');
  const pinsSlot = wrap.querySelector('[data-dm-pins]');
  const bp = wrap.querySelector('[data-dm-bp]');
  const acctSlot = wrap.querySelector('[data-dm-accts]');
  const renderPins = () => {
    pinsSlot.innerHTML = radios('pins', 'Pinned features', [0, 1, 2, 3].map(n => [String(n), String(n)]), String(App.pinned.length));
    acctSlot.innerHTML = radios('accounts', 'Accounts', [['3', '3 accounts'], ['6', '6 accounts']], String(App.accountCount));
  };
  const open = v => {
    panel.hidden = !v; toggle.setAttribute('aria-expanded', String(v));
    if (v) { renderPins(); bp.textContent = breakpoint(); panel.querySelector('button, input')?.focus(); }
  };

  toggle.addEventListener('click', () => open(panel.hidden));
  if (location.hash === '#dev') setTimeout(() => open(true), 50);
  addEventListener('resize', () => { bp.textContent = breakpoint(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { open(false); toggle.focus(); } });
  document.addEventListener('pointerdown', e => { if (!panel.hidden && !wrap.contains(e.target)) open(false); });

  panel.addEventListener('click', e => {
    const a = e.target.closest('[data-dm]')?.dataset.dm;
    if (a === 'edit') { open(false); App.openEditPins(); }
    if (a === 'reset') { App.resetPins(); renderPins(); }
    if (a === 'newcustomer') { App.newCustomerPins(); renderPins(); }
    if (a === 'pay') App.addPayment();
  });
  panel.addEventListener('change', e => {
    const { name, value } = e.target;
    if (name === 'pins') { const keep = App.pinned; const pool = [...keep, ...App.features.map(f => f.id).filter(id => !keep.includes(id))]; App.setPins(pool.slice(0, Number(value))); }
    if (name === 'accounts') App.setAccountCount(Number(value));
    if (name === 'motion' || name === 'contrast') { settings[name] = value; store.set('dev.' + name, value); apply(); App.rerender(); }
  });
})();
