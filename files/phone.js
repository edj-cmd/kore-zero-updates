/* Kore Zero on the iPhone: bottom tab bar, a "Today" screen to open every day, and a "More" menu.
   Used by the Kore Zero iPhone app and by the Home Screen web app; only active on phone-sized screens.
   Reuses the data and helpers from app.js and smart.js. */
const PHONE = matchMedia('(max-width:760px)');
// 12/20: the premium screens run in Kore Zero Mobile and on Eddie's own iPhone (the Mac's desktop page is unchanged)
const PLUS = !!KZP.mine || PHONE.matches;
const NATIVE = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.kz);
const toNative = msg => { try { if (NATIVE) window.webkit.messageHandlers.kz.postMessage(msg); } catch (e) {} };
if (NATIVE) document.documentElement.classList.add('native');
if (PHONE.matches) history.scrollRestoration = 'manual';

const ICON = {
  today: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/><path d="M10 19.5v-5h4v5"/>',
  map: '<path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4z"/><path d="M9 4v14M15 6v14"/>',
  cyber: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  supplies: '<path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9z"/><path d="M3.5 7.5 12 12l8.5-4.5M12 12v9"/>',
  more: '<circle cx="5.5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="18.5" cy="12" r="1.6"/>',
  watch: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><path d="M12 12 18 6"/>',
  library: '<path d="M4 5.5C6.5 4.5 9.5 4.5 12 6c2.5-1.5 5.5-1.5 8-.5v13c-2.5-1-5.5-1-8 .5-2.5-1.5-5.5-1.5-8-.5v-13z"/><path d="M12 6v13"/>',
  plan: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2.8h6V4M8.5 10l1.5 1.5L13 8.5M8.5 15.5l1.5 1.5 3-3"/>',
  power: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6l1-8z"/>',
  trends: '<path d="M3.5 19.5h17"/><path d="m4.5 15 5-5 3.5 3.5 6.5-7"/><path d="M15.5 6.5h4v4"/>',
  ask: '<path d="M4 5.5h16v10.5H9.5L5 20v-4H4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  binder: '<path d="M6 3h9l4 4v14H6z"/><path d="M15 3v4h4M9 12h7M9 15.5h7M9 8.5h3"/>',
  system: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  chev: '<path d="m9.5 6 6 6-6 6"/>',
  back: '<path d="m14.5 6-6 6 6 6"/>',
};
const svg = (k, c) => `<svg viewBox="0 0 24 24" class="${c || ''}" aria-hidden="true">${ICON[k]}</svg>`;

const BAR = PLUS ? [['today', 'Today'], ['map', 'Map'], ['supplies', 'Supplies'], ['power', 'Power'], ['more', 'More']]
  : [['today', 'Today'], ['map', 'Map'], ['cyber', 'Cyber'], ['supplies', 'Supplies'], ['more', 'More']];
const MORE = [
  ['watch', PLUS ? 'Live feed' : 'Live feed and map layers', PLUS ? 'Near you, grid, cyber and weather at a glance' : 'Every event Kore is watching, newest first', '#4fc3f7'],
  ['library', 'Library', 'Survival and medical manuals, encyclopedias', '#3ddc97'],
  ['plan', 'Plan', 'Home systems, outage clock, radios, family plan', '#ffb547'],
  ['power', 'Power', 'Batteries, solar and how long they last', '#ffd34d'],
  ['trends', 'Trends', 'Charts of everything Kore measures', '#c084fc'],
  ['ask', 'Ask Kore', 'Questions to the AI on your Mac', '#2ee6d6'],
  ['binder', 'Emergency binder', 'The printable PDF with your plan', '#ff8a9a'],
  ['system', 'System', 'Data sources, phones, settings', '#9fb3c8'],
];
// Kore Zero Mobile: Power is a tab of its own, so Cyber takes its place in More
if (PLUS) { const i = MORE.findIndex(m => m[0] === 'power'); MORE.splice(i, 1); }   // 12/19: Cyber lives in the Live feed now (Full cyber report)
const TITLES = {watch: 'Live feed', library: 'Library', plan: 'Plan', power: 'Power', trends: 'Trends', ask: 'Ask Kore', system: 'System',
  today: 'Today', map: 'Map', cyber: 'Cyber', supplies: 'Supplies', more: 'More'};
let PCUR = 'today';

/* ---------- chrome: top bar title / back button, bottom tab bar ---------- */
function phoneChrome() {
  if (!$('#tabbar')) {
    const bar = document.createElement('nav'); bar.id = 'tabbar'; bar.className = 'tabbar';
    bar.innerHTML = BAR.map(([v, n]) => `<button data-go="${v}">${svg(v)}<span>${n}</span></button>`).join('');
    document.body.appendChild(bar);
    bar.onclick = e => { const b = e.target.closest('[data-go]'); if (!b) return;
      if (b.dataset.go === PCUR) { window.scrollTo({top: 0, behavior: 'smooth'}); return; }
      pgo(b.dataset.go); };
    const tb = document.createElement('div'); tb.id = 'ptop'; tb.className = 'ptop';
    tb.innerHTML = `<button class="pback" id="pback">${svg('back')}<span>More</span></button>
      <div class="pbrand"><svg viewBox="0 0 32 32" class="plogo"><path d="M16 2 29 9.5v13L16 30 3 22.5v-13z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8 23 12v8l-7 4-7-4v-8z" fill="currentColor" opacity=".25"/><circle cx="16" cy="16" r="2.8" fill="currentColor"/></svg><b>Kore Zero</b></div>
      <b class="ptitle" id="ptitle"></b><button class="pstatus" id="pstatus"><i></i><span>Checking</span></button>
      <button class="ptheme" id="ptheme" aria-label="Hold to switch light or dark mode"><svg viewBox="0 0 24 24" class="sun"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg><svg viewBox="0 0 24 24" class="moon"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg><i class="ring"></i></button>
      <div class="ptoast" id="ptoast" hidden></div>`;
    $('.top').appendChild(tb);
    $('#pback').onclick = () => (window.pBack ? pBack() : pgo('more'));
    $('#pstatus').onclick = () => pgo('today');
    themeButton();
  }
  const inMore = MORE.some(m => m[0] === PCUR) || (PLUS && PCUR === 'cyber');
  if ($('#pback span')) $('#pback span').textContent = PLUS && PCUR === 'cyber' ? 'Live feed' : 'More';
  $$('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.go === PCUR || (inMore && b.dataset.go === 'more')));
  document.body.classList.toggle('psub', inMore);
  // on the Map tab the page itself stays put: only the map pans and zooms
  const lock = PCUR === 'map' || PCUR === 'ask'; document.documentElement.classList.toggle('pmaplock', lock);
  document.documentElement.classList.toggle('pask', PCUR === 'ask');
  if (lock) window.scrollTo(0, 0);
  toNative({type: 'lock', on: PCUR === 'map'});
  if (PCUR === 'ask') phoneAsk();
  $('#ptitle').textContent = TITLES[PCUR] || '';
  if (typeof ntSend === 'function') setTimeout(ntSend, 0);
  const t = $('#threat'), lvl = t && /l(\d)/.exec(t.className);
  const ps = $('#pstatus'); ps.className = 'pstatus l' + (lvl ? lvl[1] : 0);
  ps.querySelector('span').textContent = ['All clear', 'Advisories', 'Warning'][lvl ? +lvl[1] : 0];
  if (PLUS && typeof clockStart === 'function' && clockStart()) { ps.className = 'pstatus l2'; ps.querySelector('span').textContent = 'Power out'; }
}
/* ---------- light / dark: hold the sun-moon button (a quick tap only explains) ---------- */
function toast(msg) {
  const t = $('#ptoast'); t.textContent = msg; t.hidden = false; t.classList.add('show');
  clearTimeout(toast.t); toast.t = setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.hidden = true, 250); }, 1800);
}
function themeSync() {
  const light = document.body.classList.contains('light');
  $('#ptheme').classList.toggle('isl', light);
  document.querySelector('meta[name=theme-color]').content = light ? '#ffffff' : '#05080d';
  toNative({type: 'theme', light});
}
function themeButton() {
  const b = $('#ptheme'); let timer = null, done = false;
  const start = e => { e.preventDefault(); done = false; b.classList.add('hold');
    timer = setTimeout(() => { done = true; b.classList.remove('hold'); $('#tg-light').click(); themeSync();
      if (navigator.vibrate) navigator.vibrate(15); toNative({type: 'tick'});
      toast(document.body.classList.contains('light') ? 'Light mode' : 'Dark mode'); }, 550); };
  const end = () => { clearTimeout(timer); b.classList.remove('hold');
    if (!done) toast('Hold to switch to ' + (document.body.classList.contains('light') ? 'dark' : 'light') + ' mode'); done = true; };
  b.addEventListener('touchstart', start, {passive: false}); b.addEventListener('mousedown', start);
  b.addEventListener('touchend', end); b.addEventListener('mouseup', end);
  b.addEventListener('touchcancel', () => { clearTimeout(timer); b.classList.remove('hold'); done = true; });
  b.addEventListener('contextmenu', e => e.preventDefault());
  themeSync();
}

function pgo(v) {
  if (v === 'binder') { if (KZP.mine && window.kzMakeBinder) { kzMakeBinder(); return; } toNative({type: 'binder'}); if (!NATIVE) window.open('/binder.pdf', '_blank'); return; }
  PCUR = v;
  const b = $(`#tabs button[data-v="${v}"]`); if (b) b.click();
  if (v === 'today') drawToday();
  if (v === 'more') drawMore();
  window.scrollTo(0, 0);
  phoneChrome();
}
// keep the phone chrome in step when another part of the app switches tabs (for example "Hey Kore" opening Ask)
$('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b && PHONE.matches) { PCUR = b.dataset.v; setTimeout(phoneChrome, 0); } });

/* ---------- More ---------- */
function drawMore() {
  $('#more').innerHTML = `<h1 class="ph1">More</h1><div class="plist">${MORE.map(([v, n, d, c]) =>
    `<button class="prow" data-go="${v}"><span class="pic" style="--c:${c}">${svg(v)}</span><span class="ptx"><b>${n}</b><small>${d}</small></span>${svg('chev', 'pchev')}</button>`).join('')}</div>
    <p class="pfoot">${window.KZ_EDDIE && window.KZ_SOLO ? 'Kore Zero · running on this phone' : location.port === '8897' ? 'Kore Zero Mobile · working on its own' : (NATIVE ? 'Kore Zero app' : 'Kore Zero') + ' · connected to ' + esc(location.host)}</p>`;
}
$('#more').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) pgo(b.dataset.go); });

// phone wording for the photo boxes on the add-item forms
if (PHONE.matches) document.querySelectorAll('.photo-pick small').forEach(x => x.textContent = 'Tap to take a photo or pick one from your library.');

// add/edit forms on the phone: while one is open it IS the page (everything else hidden), so the keyboard scrolls it
// like any normal page. Floating it over the page broke when the iPhone shifted the view for the keyboard.
if (PHONE.matches) {
  const home = new WeakMap(), root = document.documentElement;
  new MutationObserver(ms => ms.forEach(m => { const d = m.target; if (!d.classList || !d.classList.contains('drawer')) return;
    if (!d.hidden && !home.has(d)) {
      home.set(d, {parent: d.parentNode, next: d.nextSibling, y: window.scrollY});
      document.body.appendChild(d); root.classList.add('pform'); window.scrollTo(0, 0);
    } else if (d.hidden && home.has(d)) {
      const h = home.get(d); home.delete(d);
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      h.parent.insertBefore(d, h.next); root.classList.remove('pform');
      setTimeout(() => window.scrollTo(0, h.y), 30);
    }
    if (typeof ntSend === 'function') { ntSend(); setTimeout(ntSend, 150); setTimeout(ntSend, 500); }
  })).observe(document.body, {subtree: true, attributes: true, attributeFilter: ['hidden']});
}
// while the keyboard is up, give the open form room underneath so Save can scroll above the keyboard bar
if (PHONE.matches && window.visualViewport) {
  const kb = () => document.documentElement.classList.toggle('pkbd', window.innerHeight - visualViewport.height > 120);
  visualViewport.addEventListener('resize', kb); window.addEventListener('focusout', () => setTimeout(kb, 300));
}

/* ---------- Today ---------- */
const OPEN = new Set();
function hello() { const h = new Date().getHours(); return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; }
function todayData() {
  const loc = localAlerts(), vol = loc.filter(KZP.isHomeAlert);
  const warns = vol.filter(i => /Warning/i.test(i.title)), adv = vol.filter(i => !/Warning/i.test(i.title));
  const lvl = warns.length ? 2 : vol.length ? 1 : 0;
  const names = [...new Set((warns.length ? warns : adv).map(i => i.title))];
  const line = lvl ? names.slice(0, 3).join(' · ') : KZP.us || !KZP.mine ? `No weather warnings for ${KZP.area}.` : /^(GB|IE|FR|DE|ES|PT|IT|NL|BE|LU|CH|AT|PL|CZ|SK|HU|SI|HR|RO|BG|GR|DK|NO|SE|FI|EE|LV|LT|RS|CY|MT|IS)$/.test(KZP.cc) ? `No weather warnings for ${KZP.town}.` : 'Earthquakes and big disasters near you show here. Local weather warnings for your country are not connected yet.';
  const comp = (INTEL && INTEL.compound) || [], an = (INTEL && INTEL.anomalies) || {};
  const attention = [...comp.map(c => ({lvl: c.level, t: c.title, d: c.why})), ...(an.items || []).map(a => ({lvl: 1, t: 'Unusual spike', d: a.text}))]
    .sort((a, b) => b.lvl - a.lvl);
  let systems = []; try { systems = sysData(); } catch (e) {}
  const sd = supDays(), core = ['water', 'food'].map(k => sd[k]).filter(v => v != null);
  const core3 = ['water', 'food', 'fuel'].map(k => sd[k]).filter(v => v != null);
  const sup = {has: INV.items.length > 0, water: sd.water, food: sd.food, fuel: sd.fuel, lim: core3.length ? Math.min(...core3) : null};
  let pm = null; try { pm = powerMath(); } catch (e) {}
  const A = SNAP.items, wk = Date.now() - 7 * 864e5;
  const cy = {attacks: A.filter(i => i.layer === 'attacks' && i.cc === 'US' && new Date(i.time) > wk).length,
    infra: A.filter(i => i.layer === 'ransomus' && i.infra && new Date(i.time) > wk).length,
    claims: A.filter(i => i.layer === 'ransomus' && new Date(i.time) > Date.now() - 864e5).length,
    ddos: (A.find(i => i.id === 'ddos:US') || {}).pct};
  return {lvl, line, warns, vol, attention, systems, sup, pm, cy};
}
const DOT = {ok: 'ok', warn: 'warn', bad: 'bad', na: 'na'};

/* ---------- Kore Zero Mobile: Today gives one answer and the next 3 things to do ---------- */
const TIPS = [['Test your flashlights and swap any dead batteries.', 'flashlight.on.fill'], ['Check that your water containers are full and dated.', 'drop.fill'],
  ['Charge your power banks and battery.', 'battery.100.bolt'], ['Make sure everyone knows the family meeting place.', 'person.3.fill'],
  ['Take photos of each room for insurance.', 'camera.fill'], ['Check your medicines and refill anything running low.', 'cross.case.fill'],
  ['Keep copies of IDs and insurance in a waterproof bag.', 'doc.text.fill']];
const HAZ = [[/tornado/i, 'tornado'], [/hurricane|tropical|storm surge|typhoon|cyclone/i, 'hurricane'], [/winter|blizzard|ice|freez|frost|wind chill|snow|cold/i, 'winter'],
  [/fire|red flag/i, 'wildfire'], [/flood/i, 'flood'], [/heat/i, 'heat'], [/earthquake/i, 'earthquake']];
const STEP_ICON = [[/flashlight|lantern|candle/i, 'flashlight.on.fill'], [/unplug|electronics|surge/i, 'powerplug.fill'], [/water|faucet|drink/i, 'drop.fill'], [/charge|battery|power bank/i, 'battery.100.bolt'], [/generator/i, 'exclamationmark.triangle.fill'],
  [/fridge|freezer|food/i, 'refrigerator.fill'], [/basement|room|safe spot|shelter|lowest floor/i, 'house.fill'], [/leave|evacuat|route|drive|car/i, 'car.fill'],
  [/neighbor|family|check on/i, 'person.2.fill'], [/radio|news|official|alert/i, 'antenna.radiowaves.left.and.right'], [/photo|insurance/i, 'camera.fill'],
  [/flashlight|light|candle/i, 'flashlight.on.fill'], [/medic/i, 'cross.case.fill'], [/boil/i, 'flame.fill']];
const sIcon = t => (STEP_ICON.find(([r]) => r.test(t)) || [0, 'checkmark.circle.fill'])[1];
let HP = null;
fetch('assets/home_plan.json').then(r => r.json()).then(d => { HP = d; if (PLUS && PCUR === 'today') drawToday(); if (window.deskDraw) deskDraw(); }).catch(() => {});
const first = s => { const t = typeof s === 'string' ? s : (s && (s.text || s.t)) || ''; return (t.match(/^.+?[.!?](?=\s|$)/) || [t])[0]; };
function planSteps(test) { const p = ((HP && HP.plans) || []).find(test); return p ? p.steps.map(first).filter(t => t && !/outage clock/i.test(t)).slice(0, 3) : []; }
function nowCard(D) {
  const step = (t, go) => ({text: t, icon: sIcon(t), go: go || ''});
  if (clockStart()) {
    const near = SNAP.items.filter(KZP.isNearPower).reduce((s, i) => s + (i.out || 0), 0);
    const pd = D.pm && D.pm.usable ? D.pm.days : null;
    const st = planSteps(p => /power is out/i.test(p.title));
    return {level: 2, title: 'Power is out', line: (clockHrs() < 1 / 60 ? 'Just went out.' : `Out for ${fmtDur(clockHrs())}.`) + (near ? ` ${near.toLocaleString()} homes out nearby.` : '')
      + (pd != null ? ` Your battery lasts about ${pd === Infinity ? 'as long as the sun shines' : Math.max(1, Math.round(pd)) + ' day' + (Math.round(pd) > 1 ? 's' : '')}.` : ''),
      head: 'Do these next', steps: (st.length ? st : ['Keep the fridge and freezer closed.', 'Unplug electronics so a power surge can’t hurt them.', 'Run a generator only outside, 20 feet from the house.']).map(t => step(t)),
      act: {label: 'Full plan', go: 'plan'}};
  }
  if (D.lvl) {
    const names = D.vol.map(i => i.title), joined = names.join(' ');
    const hz = (HAZ.find(([r]) => r.test(joined)) || [])[1], st = hz ? planSteps(p => p.hazard === hz) : [];
    const top = (D.warns[0] || D.vol[0] || {}).title || 'Weather alert';
    return {level: D.lvl, title: top.replace(/ (issued|in effect).*$/i, ''), line: D.lvl >= 2 ? 'In effect for your area. Do these now:' : 'For your area. Get ready:',
      head: 'Do these now', steps: (st.length ? st : ['Follow official instructions for your area.', 'Charge phones and your battery.', 'Check on family and neighbors.']).map(t => step(t)),
      act: {label: 'Full plan', go: 'plan'}};
  }
  const boil = SNAP.items.filter(i => i.layer === 'boilwater' && new Date(i.time) > Date.now() - 7 * 864e5);
  if (boil.length) return {level: 1, title: 'Boil water notice', line: 'Reported in the news near you. Check with your water company.',
    head: 'Until it’s lifted', steps: ['Boil water for 1 full minute before drinking or cooking.', 'Use bottled water for baby formula and medicine.', 'Wait for the official all-clear before drinking tap water.'].map(t => step(t)),
    act: {label: 'Learn more', go: 'library'}};
  const G = typeof sgoal === 'function' ? sgoal() : 30, steps = [];
  if (!D.sup.has) steps.push({text: 'Add your water and food to see how long they last.', icon: 'shippingbox.fill', go: 'supplies'});
  else if (D.sup.water != null && D.sup.water < G) steps.push({text: `Water lasts ${Math.floor(D.sup.water)} of your ${G} days. Add a little more.`, icon: 'drop.fill', go: 'supplies'});
  if (D.pm && D.pm.due && D.pm.due.length) steps.push({text: 'Charge: ' + D.pm.due.map(d => d.name).join(', ') + '.', icon: 'battery.25', go: 'power'});
  const day = Math.floor(Date.now() / 864e5); let tip = TIPS[day % TIPS.length];
  if (steps.some(x => x.icon === tip[1])) tip = TIPS[(day + 1) % TIPS.length];
  steps.push({text: tip[0], icon: tip[1], go: ''});
  return {level: 0, title: 'All clear', line: KZP.us ? 'No warnings near home. Power and internet are normal.' : 'No warnings near home right now.',
    head: 'Good to do today', steps: steps.slice(0, 3), act: null};
}
function drawToday() {
  if (!PHONE.matches || !$('#today')) return;
  if (PLUS && window.KZ_PT_READY && typeof todayPrem === 'function') { try { return todayPrem(); } catch (e) { console.error(e); } }   // Mobile: the premium Today (below)
  let D; try { D = todayData(); } catch (e) { console.error(e); return; }
  let N = null; if (PLUS) { try { N = nowCard(D); D.lvl = N.level; D.line = N.line; } catch (e) { console.error(e); } }
  const hero = N ? N.title : ['All clear at home', 'Advisories for your area', 'Warning in effect'][D.lvl];
  const hIcon = ['<path d="m6 12.5 4 4 8-9"/>', '<path d="M12 7.5v6M12 16.8v.2"/>', '<path d="M12 4 2.8 20h18.4L12 4z"/><path d="M12 10v4.5M12 17.3v.2"/>'][D.lvl];
  const morn = (typeof MORN !== 'undefined' && MORN && MORN.text && MORN.date === MORN.today) ? MORN : null;
  const days = v => v == null ? '—' : v === Infinity ? '∞' : v < 1 ? '<1' : v >= 100 ? '99+' : Math.floor(v);
  const pd = D.pm && D.pm.usable ? D.pm.days : null;
  const brief = INTEL && INTEL.briefing && INTEL.briefing.text ? INTEL.briefing : null;
  const age = SNAP.generated ? ago(SNAP.generated) : '';
  const sysRow = x => `<button class="srow ${OPEN.has('s' + x.n) ? 'open' : ''}" data-open="s${esc(x.n)}"><i class="pdot ${DOT[x.st]}"></i>
      <span class="sn">${esc(x.n)}</span><span class="sv ${x.st}">${SYSW[x.st]}</span>
      <span class="sd"><b>${esc(x.v)}</b>${esc(x.d)}<small>${x.est ? 'Estimate · ' : ''}${esc(x.src)}</small></span></button>`;
  const sorted = D.systems.slice().sort((a, b) => ({bad: 0, warn: 1, ok: 2, na: 3}[a.st] - {bad: 0, warn: 1, ok: 2, na: 3}[b.st]));
  $('#today').innerHTML = `
    <header class="thead"><h1>${hello()}</h1><p>${new Date().toLocaleDateString([], {weekday: 'long', month: 'long', day: 'numeric'})}</p></header>

    <section class="hero l${D.lvl}"><div class="phi"><svg viewBox="0 0 24 24">${hIcon}</svg></div>
      <div class="htx"><small>Home · ${esc(KZP.town)}</small><b>${hero}</b><p>${esc(D.line)}</p></div></section>

    ${morn ? `<section class="pcard morn ${OPEN.has('morn') ? 'open' : ''}"><div class="ch"><b>Morning summary</b><small>${new Date(MORN.ts * 1000).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})}</small></div>
      <p data-open="morn">${esc(morn.text.replace(/^good morning[.!,]?\s*/i, ''))}</p>
      <div class="pbtns"><button class="pbtn ghost" data-open="morn">${OPEN.has('morn') ? 'Show less' : 'Show all'}</button></div></section>` : ''}

    <h2 class="ph2">Needs attention <span>${D.attention.length || ''}</span></h2>
    ${D.attention.length ? `<div class="pcard list">${D.attention.slice(0, OPEN.has('attall') ? 12 : 3).map((a, k) => `<button class="arow l${a.lvl} ${OPEN.has('a' + k) ? 'open' : ''}" data-open="a${k}">
        <i class="pdot ${a.lvl >= 2 ? 'bad' : 'warn'}"></i><span><b>${esc(a.t)}</b><em>${esc(a.d)}</em></span></button>`).join('')}${D.attention.length > 3 ? `<button class="pmore" data-open="attall">${OPEN.has('attall') ? 'Show fewer' : 'Show all ' + Math.min(12, D.attention.length)}</button>` : ''}</div>`
      : `<div class="pcard calm"><b>Nothing unusual right now.</b><p>Kore checks every 5 minutes and will flag anything that lines up.</p></div>`}

    <h2 class="ph2">Ready at home</h2>
    <div class="ready">
      <button class="rtile" data-go="supplies"><small>Supplies</small>${D.sup.has && D.sup.lim != null ? `<b>${days(D.sup.lim)}<em> days</em></b><p>Water ${days(D.sup.water)} d · Fuel ${D.sup.fuel != null ? days(D.sup.fuel) + ' d' : '—'}${D.sup.food == null ? ' · food not counted' : ' · Food ' + days(D.sup.food) + ' d'}</p>` : `<b class="padd">Add</b><p>Enter your water and food to see how long they last</p>`}</button>
      <button class="rtile" data-go="power"><small>Battery power</small>${D.pm && D.pm.src.filter(d => STORE.includes(d.type) && d.type !== 'bank').every(planned) && D.pm.src.some(d => STORE.includes(d.type) && d.type !== 'bank') ? `<b class="padd">Planned</b><p>Battery not bought yet. With it, your gear ${D.pm.solar >= D.pm.need ? 'runs on sun' : 'lasts ' + days(D.pm.usable / D.pm.need) + ' days'}</p>` : pd != null ? `<b>${days(pd)}<em> ${pd === Infinity ? '' : 'days'}</em></b><p>${D.pm.due.length ? 'Needs charging: ' + esc(D.pm.due.map(d => d.name).join(', ')) : 'Charged and ready'}</p>` : `<b class="padd">Add</b><p>Enter your battery to see how long it lasts</p>`}</button>
    </div>

    <h2 class="ph2">Home systems</h2>
    <div class="pcard list">${sorted.filter(x => OPEN.has('sysall') || x.st !== 'na').map(sysRow).join('')}${sorted.some(x => x.st === 'na') ? `<button class="pmore" data-open="sysall">${OPEN.has('sysall') ? 'Hide ones with no data' : sorted.filter(x => x.st === 'na').length + ' more with no live data'}</button>` : ''}</div>

    <h2 class="ph2">Cyber this week <button class="plink" data-go="cyber">See all</button></h2>
    <div class="cygrid">
      <div class="pcy"><b>${D.cy.attacks}</b><span>confirmed attacks on US targets</span></div>
      <div class="pcy"><b>${D.cy.infra}</b><span>ransomware claims on power, water, transport or government</span></div>
      <div class="pcy"><b>${D.cy.claims}</b><span>new US ransomware claims today</span></div>
      <div class="pcy"><b>${D.cy.ddos != null ? Math.round(D.cy.ddos) + '%' : '—'}</b><span>of the world's DDoS traffic aimed at the US</span></div>
    </div>

    ${brief ? `<h2 class="ph2">AI briefing <span class="pmuted">${esc(ago(new Date(brief.ts * 1000)))}</span></h2>
      <section class="pcard pbrief b3 ${OPEN.has('brief') ? 'open' : ''}"><div class="bbody" data-open="brief">${briefHTML(brief.text)}</div>
      <div class="pbtns"><button class="pbtn ghost" data-open="brief">${OPEN.has('brief') ? 'Show less' : 'Show all'}</button></div></section>` : ''}

    <p class="pfoot"><i class="pdot ${ST.online ? 'ok' : 'warn'}"></i>${ST.online ? 'Online' : 'Mac is offline, showing saved data'}${age ? ' · updated ' + age : ''}${ST.llm ? ' · local AI ready' : ''}</p>`;
  // Native Today (iPhone app): the same numbers, drawn by SwiftUI. This page still does all the math.
  NT.data = {hello: hello(), date: new Date().toLocaleDateString([], {weekday: 'long', month: 'long', day: 'numeric'}),
    level: D.lvl, hero, line: D.line,
    simple: !!N, head: N ? N.head : null, steps: N ? N.steps : null, act: N ? N.act : null,
    morning: morn ? {text: morn.text.replace(/^good morning[.!,]?\s*/i, ''), time: new Date(MORN.ts * 1000).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})} : null,
    attention: D.attention.slice(0, 12).map(a => ({level: a.lvl, title: a.t, text: a.d})),
    supplies: D.sup.has && D.sup.lim != null ? {big: String(days(D.sup.lim)), unit: 'days',
      sub: `Water ${days(D.sup.water)} d · Fuel ${D.sup.fuel != null ? days(D.sup.fuel) + ' d' : '—'}${D.sup.food == null ? ' · food not counted' : ' · Food ' + days(D.sup.food) + ' d'}`}
      : {big: 'Add', unit: '', sub: 'Enter your water and food to see how long they last', add: true},
    power: D.pm && D.pm.src.filter(d => STORE.includes(d.type) && d.type !== 'bank').every(planned) && D.pm.src.some(d => STORE.includes(d.type) && d.type !== 'bank')
      ? {big: 'Planned', unit: '', sub: `Battery not bought yet. With it, your gear lasts ${D.pm.need ? days(D.pm.usable / D.pm.need) + ' days with no sun' : 'as long as what you add to it'}`, add: true}
      : pd != null ? {big: String(days(pd)), unit: pd === Infinity ? '' : 'days', sub: D.pm.due.length ? 'Needs charging: ' + D.pm.due.map(d => d.name).join(', ') : 'Charged and ready'}
      : {big: 'Add', unit: '', sub: 'Enter your battery to see how long it lasts', add: true},
    systems: sorted.map(x => ({name: x.n, state: x.st, label: SYSW[x.st], value: String(x.v ?? ''), detail: String(x.d ?? ''), source: (x.est ? 'Estimate · ' : '') + (x.src || '')})),
    cyber: [[D.cy.attacks, 'confirmed attacks on US targets'], [D.cy.infra, 'ransomware claims on power, water, transport or government'],
      [D.cy.claims, 'new US ransomware claims today'], [D.cy.ddos != null ? Math.round(D.cy.ddos) + '%' : '—', "of the world's DDoS traffic aimed at the US"]].map(([n, t]) => ({value: String(n), text: t})),
    briefing: brief ? {text: brief.text, ago: ago(new Date(brief.ts * 1000))} : null,
    footer: (ST.online ? 'Online' : 'Mac is offline, showing saved data') + (age ? ' · updated ' + age : '') + (ST.llm ? ' · local AI ready' : ''), online: !!ST.online};
  ntSend();
  // hand the essentials to the iPhone app, so it can show them when the Mac can't be reached
  toNative({type: 'today', data: {at: Date.now(), level: D.lvl, hero, line: D.line, updated: SNAP.generated,
    attention: D.attention.slice(0, 6).map(a => ({level: a.lvl, title: a.t, text: a.d})),
    systems: sorted.map(x => ({name: x.n, state: x.st, label: SYSW[x.st], value: x.v})),
    supplies: D.sup.has && D.sup.lim != null ? `${days(D.sup.lim)} days (water ${days(D.sup.water)}, food ${days(D.sup.food)})` : null,
    power: pd != null ? `${days(pd)} days on battery` : null, morning: morn ? morn.text : null}});
}
$('#today').addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) { pgo(g.dataset.go); return; }
  const o = e.target.closest('[data-open]'); if (!o) return;
  const k = o.dataset.open; OPEN.has(k) ? OPEN.delete(k) : OPEN.add(k); drawToday();
});


/* ---------- Native Today: the iPhone app draws Today itself; this page tells it what to show and where ---------- */
const NT = {data: null, last: ''};
const ntOn = () => NATIVE && PHONE.matches && localStorage.kzWebToday !== '1';
const NT_SCREENS = new Set(['today', 'supplies', 'more', 'cyber', 'power', 'system', 'plan']);
function ntSend() {
  if (!NATIVE) return;
  if (PCUR === 'supplies' && typeof supNative === 'function') { try { NT.sup = supNative(); } catch (e) { console.error(e); NT.sup = null; } }
  let data = PCUR === 'today' ? NT.data : PCUR === 'supplies' ? NT.sup : null;
  if (!data && ND[PCUR]) { try { data = {doc: ND[PCUR]()}; } catch (e) { console.error(e); data = null; } }
  const drawer = [...document.querySelectorAll('.drawer, .modal, .sheet-modal')].some(d => !d.hidden && getComputedStyle(d).display !== 'none' && d.getBoundingClientRect().height > 0);
  const show = ntOn() && NT_SCREENS.has(PCUR) && !!data && !drawer;
  const top = ($('.top') || $('#ptop')).getBoundingClientRect().bottom;
  const tb = $('#tabbar'), qs = $('#qsheet'), qm = $('#qmic');
  const vis = e => e && !e.hidden && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().height > 0;
  let bottom = vis(tb) ? tb.getBoundingClientRect().top : innerHeight;
  const sheet = vis(qs) && getComputedStyle(qs).opacity > .1;
  if (sheet) bottom = Math.min(bottom, qs.getBoundingClientRect().top - 8);
  const msg = {type: 'todayView', screen: PCUR, show, top, bottom, height: innerHeight, sheet, live: !!(qm && qm.classList.contains('live')), data: show ? data : null};
  const key = JSON.stringify(msg); if (key === NT.last) return; NT.last = key;
  document.documentElement.classList.toggle('ntoday', show);
  toNative(msg);
}

/* ---------- Native Supplies (iPhone app): data + actions; the math is the same as drawSupplies() in app.js ---------- */
function supNative() {
  const P = people(), G = sgoal(), days = supDays(), items = INV.items;
  const K = [['water', 'Water'], ['food', 'Food'], ['fuel', 'Fuel']], counted = K.filter(([k]) => days[k] != null);
  const lim = counted.length ? Math.min(...counted.map(([k]) => days[k])) : null, first = counted.find(([k]) => days[k] === lim);
  const st = d => d == null ? 'none' : d < G / 3 ? 'bad' : d < G ? 'warn' : 'ok';
  const missingK = K.filter(([k]) => days[k] == null).map(([, n]) => n.toLowerCase());
  const why = lim == null ? 'Add water, food or fuel with “used per day” to count days.'
    : (lim >= G ? `Every counted supply meets your ${G}-day goal.` : `${first[1]} runs out first.`) + (missingK.length ? ` ${missingK.join(' and ').replace(/^./, c => c.toUpperCase())} ${missingK.length > 1 ? "aren't" : "isn't"} counted yet.` : '');
  const have = CHECK.map(([n, c, u, re]) => items.some(i => re.test(i.name) && +i.qty > 0));
  const shop = items.filter(i => i.min_qty != null && i.min_qty !== '' && +i.qty < +i.min_qty);
  const missing = CHECK.map((c, j) => ({c, j})).filter(x => !have[x.j] && !shop.some(i => x.c[3].test(i.name)));
  const exp = items.filter(i => (expIn(i) ?? 999) <= 90).sort((a, b) => a.expires.localeCompare(b.expires));
  const shortNote = i => (i.notes || '').split(/(?<=[.;])\s/)[0].replace(/\.$/, '');
  const col = k => (CATS[k] || CATS.other)[3];
  const out = {sub: `${P === 2 ? '2 people' : P + (P === 1 ? ' person' : ' people')} · goal ${G === 14 ? '2 weeks' : G === 30 ? '1 month' : '3 months'}`,
    people: P, goal: G, tab: STAB, cat: SCAT,
    hero: {big: lim == null ? '—' : dayStr(lim), state: st(lim), why,
      bars: K.map(([k, n]) => ({key: k, name: n, color: col(k), text: days[k] == null ? 'Not counted' : dayStr(days[k]) + ' days', dim: days[k] == null,
        pct: days[k] == null ? 0 : Math.min(1, days[k] / G / 1.4)}))},
    tabs: [{key: 'have', name: 'Have', n: 0}, {key: 'buy', name: 'To buy', n: shop.length + missing.length}, {key: 'exp', name: 'Expiring', n: exp.length}],
    chips: [], groups: [], buy: [], exp: [], empty: ''};
  if (STAB === 'buy') {
    const MC = ['medical', 'hygiene', 'water', 'food'];
    const line = i => ({id: String(i.id), name: i.name, sub: +i.qty > 0 ? `Have ${+i.qty} · need ${+i.min_qty}` : +i.min_qty > 1 ? `Need ${+i.min_qty}${i.unit ? ' ' + i.unit : ''}` : shortNote(i), must: MC.includes(i.category)});
    const f = shop.filter(i => MC.includes(i.category)), l = shop.filter(i => !MC.includes(i.category));
    if (f.length) out.buy.push({title: 'Get first', note: 'tap the box when bought', rows: f.map(line)});
    if (l.length) out.buy.push({title: 'Gear and power', note: `${l.length} item${l.length === 1 ? '' : 's'}`, rows: l.map(line)});
    if (missing.length) out.buy.push({title: "Basics you don't have yet", note: String(missing.length), rows: missing.map(({c, j}) => ({id: 'j' + j, name: c[0], sub: CATS[c[1]][0], must: MC.includes(c[1])}))});
    out.copy = 'Kore Zero shopping list\n' + [...shop.map(i => `${i.name} (have ${+i.qty}, need ${+i.min_qty})`), ...missing.map(({c}) => c[0])].map(t => '- ' + t).join('\n');
    if (!out.buy.length) out.empty = 'Nothing to buy right now. You are stocked.';
  } else if (STAB === 'exp') {
    out.exp = exp.map(i => { const e = expIn(i); return {id: String(i.id), name: i.name, sub: 'Expires ' + i.expires, cat: i.category, color: col(i.category),
      tag: e < 0 ? 'Expired' : e === 0 ? 'Today' : 'In ' + e + ' d', must: e < 0}; });
    if (!exp.length) out.empty = 'Nothing expires in the next 90 days.\nAdd dates to food, medicine and batteries to track them.';
  } else {
    const owned = items.filter(i => +i.qty > 0), cats = Object.keys(CATS).filter(k => owned.some(i => i.category === k));
    out.chips = [{key: '', name: 'All ' + owned.length, color: ''}, ...cats.map(k => ({key: k, name: CATS[k][0], color: col(k)}))];
    out.groups = cats.filter(k => !SCAT || k === SCAT).map(k => { const list = owned.filter(i => i.category === k).sort((a, b) => a.name.localeCompare(b.name)), d = days[k];
      const low = list.filter(i => i.min_qty != null && i.min_qty !== '' && +i.qty < +i.min_qty).length;
      return {title: CATS[k][0], right: d != null ? (d >= G ? 'Goal met' : `${dayStr(G - d)} days short`) : low ? `${low} low` : 'All good',
        ok: d != null ? d >= G : !low, items: list.map(i => ({id: String(i.id), name: i.name, cat: k, color: col(k), photo: i.photo || '',
          sub: [ipd(i) > 0 ? 'Lasts ' + dayStr(i.qty / ipd(i)) + ' days' : '', shortNote(i), i.location].filter(Boolean).join(' · '),
          qty: +i.qty, unit: i.unit || ''}))}; });
    if (!out.groups.length) out.empty = 'Nothing added yet. Tap + Add item, or say it.';
  }
  return out;
}
// what the native Supplies buttons do: the same calls the web buttons make
window.kzAct = async (a, x) => {
  const item = id => INV.items.find(i => String(i.id) === String(id));
  if (a === 'tab') { STAB = x; drawSupplies(); }
  else if (a === 'cat') { SCAT = x; drawSupplies(); }
  else if (a === 'people') await setPeople(people() + (+x));
  else if (a === 'goal') { await api('/api/inventory', {kv: {supply_goal: +x}}); await loadSupplies(); }
  else if (a === 'add') editItem(null);
  else if (a === 'say') $('#ssay').click();
  else if (a === 'edit') { if (String(x).startsWith('j')) { const [n, c, u] = CHECK[+String(x).slice(1)]; editItem(null, c, n, u); } else editItem(item(x)); }
  else if (a === 'qty') { const [id, n] = x; const i = item(id); if (i) { await api('/api/inventory', {row: {...i, qty: Math.max(0, +n)}}); await loadSupplies(); } }
  else if (a === 'bought') {
    if (String(x).startsWith('j')) { const [n, c, u] = CHECK[+String(x).slice(1)]; await api('/api/inventory', {row: {name: n, category: c, unit: u || null, qty: 1}}); }
    else { const i = item(x); if (i) await api('/api/inventory', {row: {...i, qty: Math.max(+i.qty, +i.min_qty)}}); }
    await loadSupplies();
  }
  NT.last = ''; ntSend(); return true;
};

/* ---------- Native screens from what the page shows (More, Cyber, Power, System) ----------
   Each adapter reads the screen the web code already drew and turns it into simple blocks
   (header, hero, tiles, cards of rows, chips, search). The app draws them natively; a tap clicks the same web element. */
let NDID = 0;
const ndId = el => { if (!el) return ''; if (!el.dataset.ntid) el.dataset.ntid = 'n' + (++NDID); return el.dataset.ntid; };
const ndTx = el => el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
const ndOwn = el => el ? [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join(' ').replace(/\s+/g, ' ').trim() : '';
const ndShown = el => el && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
const ndSt = el => { const c = el ? el.className + '' : ''; return /\bbad\b|\boff\b|\bmust\b|\blk\b/.test(c) ? 'bad' : /\bwarn\b|\bsoon\b|\binf\b|\bfl\b/.test(c) ? 'warn' : /\bok\b|\bon\b|\bown\b/.test(c) ? 'ok' : ''; };
const ndTags = el => [...el.querySelectorAll('.tag')].map(t => ({t: ndTx(t), st: ndSt(t)}));
const ndHead = m => { const h = m.querySelector('.s2-head'); return {k: 'head', t: ndTx(h && h.querySelector('h2')), sub: ndTx(h && h.querySelector('.sub'))}; };
const ndBtns = (root, sel) => [...root.querySelectorAll(sel)].filter(shown).map(b => ({t: ndTx(b), id: ndId(b), primary: !b.classList.contains('ghost')}));
function ndCyRow(r) {
  const a = r.querySelector('.cyt a'), d = r.querySelector('.d'), xd = r.querySelector('.xd');
  const tt = r.querySelector('.cyt'); const title = a ? ndTx(a) : ndTx(tt && (tt.querySelector('b') || tt));
  return {date: ndTx(d && d.querySelector('b')), ago: d ? ndOwn(d) : '', t: title, sub: ndTx(r.querySelector('.m')),
    detail: xd && ndShown(xd) ? ndTx(xd) : '', tags: ndTags(r), st: ndSt(r), id: ndId(a || r), link: !!a, more: !!xd && !ndShown(xd)};
}
const ND = {
  more() {
    return [{k: 'head', t: 'More', sub: ''}, {k: 'section', t: '', small: '', rows: MORE.map(([v, n, d, c]) => ({t: n, sub: d, color: c, icon: v, go: v, chev: true}))},
      {k: 'text', t: window.KZ_EDDIE && window.KZ_SOLO ? 'Kore Zero · running on this phone' : location.port === '8897' ? 'Kore Zero Mobile · working on its own' : (NATIVE ? 'Kore Zero app' : 'Kore Zero') + ' · connected to ' + location.host, center: true}];
  },
  cyber() {
    const m = $('#v-cyber main'), B = [ndHead(m)];
    B.push({k: 'seg', items: [...m.querySelectorAll('#cyreg button')].map(b => ({t: ndTx(b), on: b.classList.contains('on'), id: ndId(b)}))});
    B.push({k: 'kpis', items: [...m.querySelectorAll('#cykpi .kpi')].map(k => ({v: ndTx(k.querySelector('b')), t: ndTx(k.querySelector('span')), st: ndSt(k)}))});
    for (const c of m.querySelectorAll('.cy-card')) {
      const h = c.querySelector('h3'), sec = {k: 'section', t: h ? ndOwn(h) : '', small: ndTx(h && h.querySelector('small')), rows: [], items: []};
      const q = c.querySelector('.cy-filt input'); if (q) B.push(sec, {k: 'search', ph: q.placeholder, value: q.value, id: ndId(q)});
      const ch = c.querySelector('.cy-chips'); if (ch) B.push({k: 'chips', items: [...ch.querySelectorAll('button')].map(b => ({t: ndOwn(b), n: ndTx(b.querySelector('em')), on: b.classList.contains('on'), id: ndId(b)}))});
      if (q) { const list = {k: 'section', t: '', small: '', rows: []}; c.querySelectorAll('.cylist > .cy').forEach(r => list.rows.push(ndCyRow(r)));
        list.buttons = ndBtns(c, '.cylist > button, .cy-more, button.more'); B.push(list); continue; }
      c.querySelectorAll('.cylist > .cy').forEach(r => sec.rows.push(ndCyRow(r)));
      c.querySelectorAll('.gang').forEach(g => sec.items.push({t: ndTx(g.querySelector('span')), v: ndTx(g.querySelector('b')), pct: (parseFloat(g.querySelector('.bar div')?.style.width) || 0) / 100}));
      const lead = c.querySelector('.dd-lead'); if (lead) sec.lead = ndTx(lead);
      c.querySelectorAll('.dd-row').forEach(r => { const v = r.querySelectorAll('b'); sec.rows.push({t: ndTx(r.querySelector('span')), side: ndTx(v[0]) + ' · ' + ndTx(v[1]), sideSub: 'network · website', st: r.classList.contains('us') ? 'warn' : ''}); });
      const empty = c.querySelector('.cylist:empty, .empty'); if (!sec.rows.length && !sec.items.length && !sec.lead) sec.empty = ndTx(c.querySelector('.cylist')) || 'Nothing right now.';
      sec.buttons = ndBtns(c, '.cylist > button, .cy-more, button.more');
      B.push(sec);
    }
    return B;
  },
  power() {
    const m = $('#v-power main'), B = [ndHead(m)], h = $('#phero');
    if (h) B.push({k: 'hero', kick: ndTx(h.querySelector('.k')), big: ndTx(h.querySelector('.big')), why: ndTx(h.querySelector('.why')), st: ndSt(h.querySelector('.big')),
      flow: [...h.querySelectorAll('.p2-flow > div')].map(d => ({v: ndTx(d.querySelector('b')), t: ndTx(d.querySelector('small'))}))});
    for (const c of m.querySelectorAll('#pcards > .p2-card')) {
      const sh = c.querySelector('.p2-sh'), ic = c.querySelector('.p2-ic');
      const sec = {k: 'section', t: ndTx(sh && sh.querySelector('.nm b')), small: ndTx(sh && sh.querySelector('.nm small')), tags: sh ? ndTags(sh) : [],
        color: ic ? getComputedStyle(ic).getPropertyValue('--c').trim() : '', tap: sh ? ndId(sh) : '',
        meter: [...c.querySelectorAll('.p2-meter i')].map(i => ({f: parseFloat(i.style.flex) || 0, c: i.style.background || 'transparent'})),
        ml: [...c.querySelectorAll('.p2-ml span')].map(x => ndTx(x)), rows: []};
      c.querySelectorAll('.s2-row').forEach(r => { const b = r.querySelector('button.pri'), dot = r.querySelector('.p2-dot');
        sec.rows.push({t: ndTx(r.querySelector('.nm b')), sub: ndTx(r.querySelector('.nm small')), side: ndTx(r.querySelector('.p2-wh b')), sideSub: ndTx(r.querySelector('.p2-wh small')),
          color: dot ? dot.style.background : '', id: ndId(r), btn: b ? {t: ndTx(b), id: ndId(b), st: ndSt(b)} : null}); });
      c.querySelectorAll(':scope > p, .s2-empty').forEach(p => { if (ndTx(p)) sec.note = ndTx(p); });
      B.push(sec);
    }
    B.push({k: 'buttons', items: ndBtns(m, '.p2-addrow button')});
    const hw = $('#hw'); if (hw && !KZP.mine) { const sec = {k: 'section', t: ndTx(m.querySelector('h3.p2-h')), small: '', rows: []};
      hw.querySelectorAll('.s2-row').forEach(r => sec.rows.push({t: ndTx(r.querySelector('.nm b')), sub: ndTx(r.querySelector('.nm small')), tags: ndTags(r), id: ndId(r)}));
      if (!sec.rows.length) sec.empty = ndTx(hw); B.push(sec); }
    return B;
  },
  system() {
    const m = $('#v-system main'), B = [ndHead(m)];
    B.push({k: 'buttons', items: ndBtns(m, '.sy-btns button')});
    const h = $('#syhero'); if (h) B.push({k: 'hero', kick: '', big: ndTx(h.querySelector('b')), why: ndTx(h.querySelector('span')), st: ndSt(h), flow: []});
    const home = $('#kz-mode'); if (home) { const h3 = home.querySelector('h3'); B.push({k: 'section', t: h3 ? ndOwn(h3) : 'Your home', small: ndTx(h3 && h3.querySelector('small')), rows: [], lead: ndTx(home.querySelector('div')), buttons: ndBtns(home, 'button')}); }
    const checks = {k: 'section', t: 'Checks', small: '', rows: []};
    $$('#health .hc').forEach(c => checks.rows.push({t: ndTx(c.querySelector('.hc-t b')), sub: ndTx(c.querySelector('.hc-t span')), side: ndTx(c.querySelector('em')),
      detail: ndTx(c.querySelector('p')), st: ndSt(c), dot: true, id: ndId(c)}));
    B.push(checks);
    for (const c of m.querySelectorAll('.cy-card:not(#kz-mode)')) {
      const h3 = c.querySelector('h3'), sec = {k: 'section', t: h3 ? ndOwn(h3) : '', small: ndTx(h3 && h3.querySelector('small')), rows: []};
      c.querySelectorAll('.src2').forEach(r => sec.rows.push({t: ndTx(r.querySelector('b')), sub: ndTx(r.querySelector('small')), side: ndTx(r.querySelector(':scope > span')), st: ndSt(r) || 'ok', dot: true}));
      if (!sec.rows.length) { const body = c.querySelector('div:not(.v3-h)'); sec.lead = ndTx(body);
        sec.buttons = ndBtns(c, 'button'); if (c.querySelector('input')) sec.note = KZP.mine ? '' : 'Change this setting on the Mac.'; }
      B.push(sec);
    }
    const cr = m.querySelector('.sy-credits'); if (cr) B.push({k: 'section', t: ndTx(cr.querySelector('summary')), small: '', lead: ndTx(cr.querySelector('.credits')), fold: true});
    return B;
  },
  plan() {
    const m = $('#v-plan main'), B = [ndHead(m)];
    // outage clock
    const oc = $('#oclock');
    if (oc) {
      const run = oc.classList.contains('running'), big = oc.querySelector('.oc-big');
      B.push({k: 'clock', run, big: ndTx(big && big.querySelector('b')), why: ndTx(big && big.querySelector('span')),
        t: ndTx(oc.querySelector('.oc-tx b')) || 'Outage clock', sub: ndTx(oc.querySelector('.oc-tx p')), small: ndTx(oc.querySelector('.oc-tx small')),
        note: ndTx(oc.querySelector('.oc-hint')), id: ndId(oc.querySelector('#oc-start') || oc.querySelector('#oc-end')),
        flow: [...oc.querySelectorAll('.oc-st')].map(x => ({t: ndTx(x.querySelector('b')), n: ndTx(x.querySelector('small')), st: x.classList.contains('now') ? 'now' : x.classList.contains('past') ? 'past' : ''})),
        items: [...oc.querySelectorAll('.oc-f')].map(f => ({t: ndTx(f.querySelector('small')), v: ndTx(f.querySelector('b')), n: ndTx(f.querySelector('span')), st: f.classList.contains('low') ? 'warn' : f.classList.contains('na') ? 'na' : ''}))});
      const ck = l => ({k: 'checks', t: ndOwn(l.querySelector('h5')), small: ndTx(l.querySelector('h5 small')), n: ndTx(l.querySelector('h5 u')), open: l.classList.contains('now'),
        st: l.classList.contains('now') ? 'now' : l.classList.contains('past') ? 'past' : '',
        items: [...l.querySelectorAll('label.tk')].map(t => ({t: ndTx(t.querySelector('span')), on: t.querySelector('input').checked, id: ndId(t.querySelector('input')), n: ndTx(t.querySelector('em'))}))});
      if (run) { const now = oc.querySelector(':scope > .oc-list'); if (now) B.push({k: 'section', t: 'Do now', small: '', rows: []}, ck(now)); }
      B.push({k: 'section', t: run ? 'Every step, start to finish' : 'Outage checklist', small: 'by how long the power has been out', rows: []});
      oc.querySelectorAll('.oc-more .oc-list').forEach(l => B.push(ck(l)));
    }
    // home systems
    const sy = {k: 'section', t: ndOwn(m.querySelector('#pl-systems h3')), small: ndTx(m.querySelector('#sys-age')), rows: []};
    $$('#systems .sys').forEach(x => sy.rows.push({t: ndTx(x.querySelector('.sys-h b')), side: ndTx(x.querySelector('.sys-h em')), sub: ndTx(x.querySelector('.sys-v')),
      detail: [ndTx(x.querySelector('p')), ndTx(x.querySelector(':scope > small'))].filter(Boolean).join(' · Source: '), st: ndSt(x) || 'na', dot: true}));
    B.push(sy);
    // home plans: the floor plan picture and each plan's steps
    const hp = m.querySelector('#pl-plans');
    B.push({k: 'section', t: ndOwn(hp.querySelector('h3')), small: ndTx(hp.querySelector('h3 small')), rows: []});
    const hm = hp.querySelector('#hmap'), img = hm && hm.querySelector('img'), skt = hm && hm.classList.contains('hsketch');
    if (skt) B.push({k: 'image', src: img ? img.src : '', t: img ? 'Your house map · tap to change it' : 'Draw your house map: rooms, exits, shut-offs', tap: ndId(hm)});
    else if (img) B.push({k: 'image', src: img.src, t: 'House map · tap to open it big'});
    hp.querySelectorAll('.hsteps details').forEach(dd => B.push({k: 'checks', t: ndTx(dd.querySelector('summary b')), small: ndTx(dd.querySelector('summary small')),
      n: ndTx(dd.querySelector('.hp-n')), open: dd.dataset.p === '0', numbered: true,
      items: [...dd.querySelectorAll('label.tk')].map(t => ({t: ndTx(t.querySelector('span')), on: t.querySelector('input').checked, id: ndId(t.querySelector('input')), n: ndTx(t.querySelector('em'))})),
      id: ndId(dd.querySelector('[data-clear]'))}));
    // notes and log
    const nt = m.querySelector('#pl-notes'), list = {k: 'section', t: '', small: '', rows: []};
    B.push({k: 'section', t: ndOwn(nt.querySelector('h3')), small: ndTx(nt.querySelector('h3 small')), rows: []});
    const fi = nt.querySelector('#fntext'), fb = nt.querySelector('#fnform button');
    if (fi) B.push({k: 'compose', ph: 'Write a note', value: '', id: ndId(fi), tap: ndId(fb)});
    nt.querySelectorAll('.fn').forEach(r => list.rows.push({t: ndTx(r.querySelector('.fn-tx b')), sub: ndTx(r.querySelector('.fn-tx small')), st: r.classList.contains('done') ? 'ok' : '',
      acts: [...r.querySelectorAll('.fn-b')].map(b => ({t: b.dataset.act === 'map' ? 'Map' : b.dataset.act === 'done' ? (r.classList.contains('done') ? 'Undo' : 'Done') : 'Delete', id: ndId(b), st: b.dataset.act === 'del' ? 'bad' : ''}))}));
    if (!list.rows.length) list.empty = ndTx(nt.querySelector('.fn-empty'));
    list.buttons = ndBtns(nt, '#fnall'); B.push(list);
    // radios
    B.push({k: 'section', t: 'Radio channels', small: 'write these down too', rows: []});
    $$('#radios .rgrp').forEach(g => B.push({k: 'section', t: '', small: '', lead: '', rows: [], kick: ndTx(g.querySelector('h5')),
      ...{rows: [...g.querySelectorAll('.rad')].map(r => { const f = ndTx(r.querySelector('.f')); return f.length <= 16
        ? {t: ndTx(r.querySelector('b')), sub: ndTx(r.querySelector('small')), side: f} : {t: ndTx(r.querySelector('b')), sub: f, detail: ndTx(r.querySelector('small'))}; })}}));
    // family plan: editable fields
    const fam = $('#fam');
    if (fam) {
      B.push({k: 'section', t: ndOwn(m.querySelector('#pl-family h3')), small: ndTx(m.querySelector('#pl-family h3 small')), rows: []});
      fam.querySelectorAll('.fc').forEach((c, j) => B.push({k: 'fields', t: 'Person ' + (j + 1), tap: ndId(c.querySelector('.x')),
        items: [...c.querySelectorAll('input')].map(i => ({ph: i.placeholder, v: i.value, id: ndId(i), kb: i.dataset.f === 'phone' ? 'phone' : ''}))}));
      const add = fam.querySelector('#fam-add'); if (add) B.push({k: 'buttons', items: [{t: ndTx(add), id: ndId(add), on: false}]});
      const fine = fam.querySelector('.fine'); if (fine) B.push({k: 'text', t: ndTx(fine)});
      B.push({k: 'fields', t: '', items: [...fam.querySelectorAll('label.field')].map(l => { const i = l.querySelector('input'); return {t: ndTx(l.querySelector('span')), v: i.value, ph: i.placeholder, id: ndId(i)}; })});
    }
    return B;
  }
};
// native taps and typing land on the same web elements
window.kzTap = id => { const el = document.querySelector(`[data-ntid="${id}"]`); if (el) el.click(); setTimeout(() => { NT.last = ''; ntSend(); }, 60); return !!el; };
window.kzSet = (id, v) => { const el = document.querySelector(`[data-ntid="${id}"]`); if (!el) return false; el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); el.dispatchEvent(new Event('change', {bubbles: true})); return true; };
window.kzInput = (id, v) => { const el = document.querySelector(`[data-ntid="${id}"]`); if (!el) return false; el.value = v; el.dispatchEvent(new Event('input', {bubbles: true}));
  setTimeout(() => { NT.last = ''; ntSend(); }, 60); return true; };
window.kzNativeToday = on => { localStorage.kzWebToday = on ? '0' : '1'; NT.last = ''; drawToday(); ntSend(); return on; };
let ntT = 0; const ntSoon = () => { clearTimeout(ntT); ntT = setTimeout(ntSend, 120); };
new MutationObserver(ntSoon).observe(document.body, {subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'], childList: true});
addEventListener('resize', () => ntSend());
/* ---------- keep Today fresh: redraw whenever the data it uses changes ---------- */
for (const fn of ['render', 'intelCards', 'drawSupplies', 'drawPower']) {
  const orig = window[fn]; if (typeof orig !== 'function') continue;
  window[fn] = function () { const r = orig.apply(this, arguments); if (PHONE.matches && PCUR === 'today') drawToday(); if (PHONE.matches) phoneChrome(); if (fn === 'drawSupplies') { NT.last = ''; setTimeout(ntSend, 0); } return r; };
}
setInterval(() => { if (PHONE.matches && PCUR === 'today') drawToday(); }, 30000);
window.kzRefresh = async () => {   // pull down to refresh in the iPhone app
  await Promise.all([pollStatus(), loadSnap(), loadIntel(), loadSupplies(), loadPower(), typeof loadMorning === 'function' ? loadMorning() : null]);
  drawToday(); return true;
};
window.kzGo = v => pgo(v);           // the iPhone app opens a tab (for example from a notification)

function phoneStart() {
  if (!PHONE.matches) return;
  phoneChrome();
  const want = (location.hash.match(/#go=(\w+)/) || [])[1];
  pgo(want || 'today');
  setTimeout(drawToday, 1500); setTimeout(drawToday, 5000);
}
PHONE.addEventListener('change', () => { if (PHONE.matches) phoneStart(); else { $('#tabs button[data-v=watch]').click(); } });
phoneStart();

/* ---------- Ask Kore on the phone: a chat like the Kore AI app; the head button starts a face call ---------- */
const HEAD_SVG = '<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="6" stroke-dasharray="3.2 2.6"/><path d="M9.3 9.5v1.4M14.7 9.5v1.4M9 15c1.7 1.3 4.3 1.3 6 0"/></svg>';
let CALL = null;
function phoneAsk() {
  const v = $('#v-ask'); if (!v || $('#askmic') || v.querySelector('.askhead')) return;
  const chat = v.querySelector('.chat');
  const head = document.createElement('div'); head.className = 'askhead';
  head.innerHTML = `<span class="askname"><i></i>Kore <small>· AI on your Mac</small></span>
    <button class="askgear" id="askgear" aria-label="Ask Kore settings"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button>`;
  chat.prepend(head);
  $('#askgear').onclick = () => v.classList.toggle('askset');
  if (KZP.mine) {   // Kore Zero Mobile: no Mac, so no voice or face call; checked cards + Apple's on-phone AI note (KoreAsk.swift)
    document.documentElement.classList.add('kzmob');
    head.querySelector('small').textContent = '· on this iPhone';
    const aw = $('#awel'); if (aw) { aw.querySelector('h3').textContent = 'Ask Kore in an emergency';
      aw.querySelector('p').textContent = 'Type what\'s happening. Checked steps from the Red Cross, CDC, FEMA and others show first, right on this iPhone, no internet needed.';
      const w = document.createElement('p'); w.className = 'askwarn'; w.textContent = 'Kore is a guide, not a doctor or 911. In an emergency, call 911 first.'; aw.querySelector('p').after(w); }
    const MS = [['✚', 'How do I stop heavy bleeding?'], ['🔥', 'I smell gas in the house'], ['🍗', 'Power was out 6 hours, is the fridge food safe?'], ['💧', 'How do I make water safe to drink?'], ['🌪', 'Tornado warning, what do we do?'], ['🫁', 'Someone is choking']];
    $('#awgrid').innerHTML = MS.map(([i, q]) => `<button class="aw-c" data-q="${esc(q)}"><span>${i}</span>${esc(q)}</button>`).join('');
    $('#sugs').innerHTML = '';
    $('#speak').checked = false;
    const side = v.querySelector('.askside'), box = document.createElement('div'); box.className = 'aiset';
    box.innerHTML = `<label class="check"><input type="checkbox" id="askai"> AI note under the checked steps (Apple Intelligence, on this iPhone)</label>
      <p class="fine" id="askaiinfo">Checked steps from the Red Cross, CDC, FEMA and others always come first. The AI note is extra and can be imperfect.</p>`;
    side.append(box);
    $('#askai').checked = localStorage.getItem('kzAskAI') !== '0';
    $('#askai').onchange = e => localStorage.setItem('kzAskAI', e.target.checked ? '1' : '0');
    const send = document.createElement('button'); send.type = 'submit'; send.className = 'asksend'; send.setAttribute('aria-label', 'Send');
    send.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>'; $('#ask').append(send);
    fetch('/kz/askinfo').then(r => r.json()).then(j => { if (!j.ai) { $('#askai').disabled = true; $('#askaiinfo').textContent = 'This iPhone doesn\'t have Apple Intelligence (iPhone 15 Pro or newer, turned on in Settings), so Ask shows the checked steps only.'; } }).catch(() => {});
    mobileCall(v);
    return;
  }
  // head button (face call) on the left of the message bar, round send arrow on the right
  const mic = document.createElement('button');
  mic.type = 'button'; mic.className = 'askmic'; mic.id = 'askmic'; mic.setAttribute('aria-label', 'Face call with Kore');
  mic.innerHTML = HEAD_SVG; mic.onclick = startCall;
  $('#ask').prepend(mic);
  const send = document.createElement('button');
  send.type = 'submit'; send.className = 'asksend'; send.setAttribute('aria-label', 'Send');
  send.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>';
  $('#ask').append(send);
  // the call screen sits over the face
  const ui = document.createElement('div'); ui.className = 'pcallui';
  ui.innerHTML = `<div class="pctop"><b>KORE</b><span id="pctime">0:00</span></div><div class="pcgap"></div>
    <div class="pcstate"><i></i><span id="pcstate">Connecting</span></div><div class="pccap" id="pccap"></div>
    <div class="pcbar"><button id="pccapbtn" class="on" aria-label="Captions"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 10.5a2 2 0 1 0 0 3M16 10.5a2 2 0 1 0 0 3"/></svg></button>
    <button class="end" id="pcend" aria-label="End call"><svg viewBox="0 0 24 24"><path d="M3.5 14.5c4.8-4.4 12.2-4.4 17 0l-1.9 2.3-3.4-1.4v-2.3a10 10 0 0 0-6.4 0v2.3l-3.4 1.4z" fill="currentColor" stroke="none"/></svg></button></div>`;
  v.querySelector('.askside').append(ui);
  $('#pcend').onclick = endCall;
  $('#pccapbtn').onclick = () => { const off = document.documentElement.classList.toggle('nocap'); $('#pccapbtn').classList.toggle('on', !off); };
  // the call ends by itself if the conversation stops (say "goodbye", or the microphone is refused)
  new MutationObserver(() => { if (CALL && CALL.live && !$('#talk').classList.contains('live')) endCall(); else if (CALL && $('#talk').classList.contains('live')) CALL.live = true; })
    .observe($('#talk'), {attributes: true});
  // live captions: the newest thing you said and Kore's newest answer (the chat keeps all of it)
  new MutationObserver(callCaptions).observe($('#msgs'), {childList: true, subtree: true});
  new MutationObserver(() => { if (CALL) $('#pcstate').textContent = $('#facestate').textContent || 'Listening'; }).observe($('#facestate'), {childList: true, characterData: true, subtree: true});
}
function startCall() {
  if (CALL) return;
  CALL = {t0: Date.now(), from: $$('#msgs .msg').length, live: false};
  document.documentElement.classList.add('pcall'); toNative({type: 'call', on: true}); $('#pccap').innerHTML = ''; $('#pcstate').textContent = 'Connecting';
  $('#q').blur(); toNative({type: 'tick'});
  CALL.timer = setInterval(() => { const s = Math.floor((Date.now() - CALL.t0) / 1000); $('#pctime').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }, 1000);
  if (!$('#talk').classList.contains('live')) $('#talk').click();
  setTimeout(() => { if (CALL && !CALL.live && !$('#talk').classList.contains('live')) endCall(); }, 6000);
}
function endCall() {
  if (!CALL) return;
  clearInterval(CALL.timer); const c = CALL; CALL = null;
  if ($('#talk').classList.contains('live')) $('#talk').click();
  document.documentElement.classList.remove('pcall'); toNative({type: 'call', on: false});
  const box = $('#msgs'); box.scrollTop = 1e9;
}
function callCaptions() {
  if (!CALL) return;
  const msgs = $$('#msgs .msg').slice(CALL.from).filter(m => !m.classList.contains('wait') && m.querySelector('p'));
  const u = msgs.filter(m => m.classList.contains('u')).pop(), k = msgs.filter(m => m.classList.contains('k')).pop();
  const ut = u ? u.querySelector('p').textContent : '', kt = k && (!u || msgs.indexOf(k) > msgs.indexOf(u)) ? k.querySelector('p').textContent : '';
  $('#pccap').innerHTML = (ut ? `<div class="u">${esc(ut)}</div>` : '') + (kt ? `<div class="k">${esc(kt)}</div>` : '');
}
/* ---------- Kore Zero Mobile: face call with no Mac. The iPhone hears you (on-device speech recognition),
   Kore answers with checked cards + Apple's on-phone AI, and speaks with the iPhone's own voice while the face talks. ---------- */
const SY = window.speechSynthesis;
// iOS loads its voice list late: ask for it early and again when it changes, so a downloaded Premium voice (Ava) is used
let mVoices = [];
if (SY) { const load = () => { const v = SY.getVoices(); if (v.length) mVoices = v; }; load(); SY.addEventListener && SY.addEventListener('voiceschanged', load); setTimeout(load, 1500); }
function mVoice() {
  if (SY && !mVoices.length) mVoices = SY.getVoices();
  const vs = mVoices.filter(v => /^en[-_]US/i.test(v.lang)), p = v => /premium/i.test(v.name + v.voiceURI);
  return vs.find(v => p(v) && /ava/i.test(v.name)) || vs.find(p) || vs.find(v => /enhanced/i.test(v.name + v.voiceURI))
    || vs.find(v => /^(Ava|Zoe|Evan|Nathan|Samantha)/i.test(v.name)) || vs[0] || null;
}
function mSpeak(text) {
  return new Promise(done => {
    text = String(text || '').replace(/[*#•]/g, '').replace(/\b911\b/g, '9 1 1').trim();
    if (!SY || !text) return done();
    SY.cancel();
    const u = new SpeechSynthesisUtterance(text), vo = mVoice(); if (vo) u.voice = vo;
    let on = true, kick = performance.now();
    faceState('speaking');
    u.onboundary = () => { kick = performance.now(); };
    const loop = () => { if (!on) return; const f = F(), t = performance.now();
      if (f) { const e = Math.max(0.12, Math.exp(-(t - kick) / 320)) * (0.5 + 0.5 * Math.abs(Math.sin(t / 65)));
        f.setMouth(e); f.setShape(0.35 * Math.abs(Math.sin(t / 170)) * e, 0, 0, 0.25 * Math.abs(Math.sin(t / 105)) * e); }
      requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    const fin = () => { if (!on) return; on = false; const f = F(); if (f) { f.setMouth(0); f.setShape(0, 0, 0, 0); } faceState('listening'); done(); };
    u.onend = fin; u.onerror = fin; setTimeout(fin, 5000 + text.length * 110);
    SY.speak(u);
  });
}
function mobileCall(v) {
  const mic = document.createElement('button');
  mic.type = 'button'; mic.className = 'askmic'; mic.id = 'askmic'; mic.setAttribute('aria-label', 'Face call with Kore');
  mic.innerHTML = HEAD_SVG; mic.onclick = mStart; $('#ask').prepend(mic);
  const ui = document.createElement('div'); ui.className = 'pcallui';
  ui.innerHTML = `<div class="pctop"><b>KORE</b><span id="pctime">0:00</span></div><div class="pcgap"></div>
    <div class="pcstate"><i></i><span id="pcstate">Connecting</span></div><div class="pccap" id="pccap"></div>
    <div class="pcbar"><button id="pccapbtn" class="on" aria-label="Captions"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 10.5a2 2 0 1 0 0 3M16 10.5a2 2 0 1 0 0 3"/></svg></button>
    <button class="end" id="pcend" aria-label="End call"><svg viewBox="0 0 24 24"><path d="M3.5 14.5c4.8-4.4 12.2-4.4 17 0l-1.9 2.3-3.4-1.4v-2.3a10 10 0 0 0-6.4 0v2.3l-3.4 1.4z" fill="currentColor" stroke="none"/></svg></button></div>`;
  v.querySelector('.askside').append(ui);
  $('#pcend').onclick = mEnd;
  $('#pccapbtn').onclick = () => { const off = document.documentElement.classList.toggle('nocap'); $('#pccapbtn').classList.toggle('on', !off); };
  new MutationObserver(callCaptions).observe($('#msgs'), {childList: true, subtree: true});
  new MutationObserver(() => { if (CALL) $('#pcstate').textContent = $('#facestate').textContent || 'Listening'; }).observe($('#facestate'), {childList: true, characterData: true, subtree: true});
}
function mStart() {
  if (CALL) return;
  const c = CALL = {t0: Date.now(), from: $$('#msgs .msg').length, live: true, miss: 0, old: {kzHearing: window.kzHearing, kzHeard: window.kzHeard, kzHearFail: window.kzHearFail}};
  document.documentElement.classList.add('pcall'); toNative({type: 'call', on: true}); $('#pccap').innerHTML = ''; $('#q').blur(); toNative({type: 'tick'});
  c.timer = setInterval(() => { const s = Math.floor((Date.now() - c.t0) / 1000); $('#pctime').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }, 1000);
  mSpeak("Hi, I'm Kore. What's going on?").then(() => { if (CALL === c) mListen(); });   // speaking inside the tap also unlocks the voice
}
function mListen() {
  const c = CALL; if (!c) return;
  faceState('listening');
  window.kzHearing = t => { if (CALL === c && t) $('#pccap').innerHTML = `<div class="u">${esc(t)}</div>`; };
  window.kzHearFail = m => { if (CALL !== c) return; c.listening = false; addMsg('Kore', String(m || 'The microphone could not start.'), 'k err'); mEnd(); };
  window.kzHeard = async t => {
    if (CALL !== c) return; c.listening = false; t = String(t || '').trim();
    if (!t || /^[\W_]*$/.test(t)) { if (++c.miss >= 3) { await mSpeak("I'll hang up for now. Tap the head to call me again."); return mEnd(); } return mListen(); }
    c.miss = 0;
    if (/^(goodbye|good bye|bye|bye bye|end (the )?call|hang up|stop|that's all)[.!]?$/i.test(t)) { addMsg('You', t, 'u'); await mSpeak('Okay, talk soon.'); return mEnd(); }
    await mAsk(t, c); if (CALL === c) mListen();
  };
  c.listening = true; toNative({type: 'hear'});
}
async function mAsk(q, c) {
  addMsg('You', q, 'u'); CHAT.push({role: 'user', content: q}); faceState('thinking');
  const r = await fetch('/api/ask', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({messages: CHAT, voice: true})}).then(x => x.json()).catch(() => null);
  if (CALL !== c) return;
  if (!r || r.error) { const m = (r && r.error) || 'Something went wrong. Try again.'; addMsg('Kore', m, 'k err'); CHAT.pop(); return mSpeak(m); }
  const card = r.cards && r.cards[0];
  if (card) addCards([card]);
  let say = r.reply || '';
  if (!say && card) say = card.title + '. ' + card.steps.join(' ');
  else if (say && card) say += ' The checked steps are in the chat.';
  if (!say) say = "I don't have checked steps for that. If anyone could be in danger, call 911.";
  CHAT.push({role: 'assistant', content: say}); addMsg('Kore', say, 'k');
  if (r.source && r.source.doc) $$('#msgs .msg.k').pop().querySelector('p').insertAdjacentHTML('afterend', srcLink(r.source));
  await mSpeak(say);
}
function mEnd() {
  const c = CALL; if (!c) return; CALL = null; clearInterval(c.timer);
  if (SY) SY.cancel();
  window.kzHeard = window.kzHearing = window.kzHearFail = () => {};
  if (c.listening) toNative({type: 'hear'});          // a second "hear" stops the listening
  setTimeout(() => Object.assign(window, c.old), 500);
  document.documentElement.classList.remove('pcall'); toNative({type: 'call', on: false}); $('#msgs').scrollTop = 1e9;
}

/* Inside the iPhone app the page can't open the mic itself (that needs https), so the app records it and sends
   16 kHz pieces here; the rest of the voice code (hearing you, Whisper, Kore's voice, talking over Kore) is unchanged. */
if (NATIVE) {
  window.startVoice = async function () {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') await AC.resume();
    Object.assign(VOICE, {on: true, rate: 16000, talking: false, buf: [], pre: [], loud: 0, quiet: 0, busy: false});
    voiceUI('Listening. Just start talking.'); faceState('listening');
    toNative({type: 'mic', on: true});
  };
  window.stopVoice = function () { VOICE.on = false; toNative({type: 'mic', on: false}); voiceUI(); faceState('listening'); };
  window.kzMic = b64 => {
    if (!VOICE.on) return;
    const s = atob(b64), n = s.length >> 1, x = new Float32Array(n);
    for (let i = 0; i < n; i++) { let v = s.charCodeAt(2 * i) | (s.charCodeAt(2 * i + 1) << 8); if (v > 32767) v -= 65536; x[i] = v / 32768; }
    onMic(x);
  };
  window.kzMicFail = msg => { window.stopVoice(); addMsg('Kore', msg, 'k err'); };
}
// keyboard open on Ask: the screen shrinks to the space above the keyboard so the message bar stays in view
if (window.visualViewport) {
  const vv = window.visualViewport, root = document.documentElement;
  let typing = false;
  const fit = () => {
    const kb = typing && root.classList.contains('pask');
    root.classList.toggle('pkb', kb);
    if (kb) { root.style.setProperty('--vvh', vv.height + 'px'); window.scrollTo(0, 0); }
  };
  document.addEventListener('focusin', e => { if (e.target.id === 'q') { typing = true; fit(); setTimeout(fit, 350); setTimeout(fit, 700); } });
  document.addEventListener('focusout', e => { if (e.target.id === 'q') { typing = false; setTimeout(fit, 50); } });
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', () => { if (typing) fit(); });
}

/* ---------- 2026-12-16: smooth screen changes + taps you can feel ---------- */
(() => {
  if (!PHONE.matches) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ORDER = ['today', 'map', 'cyber', 'supplies', 'more'];
  let last = PCUR || 'today';
  const _pgo = pgo;
  window.PHIST = [];
  pgo = function (v, isBack) {
    const from = last; _pgo(v); last = v;
    if (!isBack && v !== from && v !== 'binder') { PHIST.push(from); if (PHIST.length > 30) PHIST.shift(); }
    if (reduce || v === 'binder' || v === from) return;
    const el = document.querySelector('.view.on'); if (!el) return;
    const tab = ORDER.includes(v) && ORDER.includes(from);
    const cls = tab ? 'pfade' : (ORDER.includes(v) ? 'pback-in' : 'ppush');
    el.classList.remove('pfade', 'ppush', 'pback-in'); void el.offsetWidth; el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), 400);
  };
  // a light tap on every button press
  document.addEventListener('click', e => { if (e.target.closest('button, .prow, .rtile, [data-go]')) toNative({type: 'tick'}); }, true);
})();

/* ---------- 2026-12-16: talk to Kore from any screen ---------- */
// One tap: say a command ("add 2 cases of water", "open the map") or a question (Kore answers out loud on the Ask screen).
(() => {
  if (!PHONE.matches) return;
  const btn = document.createElement('button');
  btn.id = 'qmic'; btn.type = 'button'; btn.setAttribute('aria-label', 'Talk to Kore');
  btn.innerHTML = '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
  const sheet = document.createElement('div'); sheet.id = 'qsheet'; sheet.hidden = true;
  sheet.innerHTML = '<div class="qwave"><i></i><i></i><i></i><i></i><i></i></div><b id="qtitle">Listening</b><p id="qtext">Say a command or ask a question</p><button id="qcancel" type="button">Cancel</button>';
  document.body.append(btn, sheet);
  const NAV = {today:'today', home:'today', map:'map', globe:'map', cyber:'cyber', hack:'cyber', supplies:'supplies', supply:'supplies', inventory:'supplies',
    power:'power', battery:'power', batteries:'power', plan:'plan', library:'library', book:'library', trends:'trends', chart:'trends', ask:'ask', chat:'ask', feed:'watch', more:'more'};
  const NUM = {a:1, an:1, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10, twelve:12, twenty:20, dozen:12};
  const CAT = [[/water|gallon/i, 'water'], [/can|rice|bean|food|meal|soup|tuna|pasta|oat|peanut|snack|mre/i, 'food'], [/aid|bandage|medic|pill|tylenol|advil|ibuprofen/i, 'medical'],
    [/gas|propane|fuel|butane/i, 'fuel'], [/batter|charger|power bank|lantern|flashlight/i, 'power'], [/soap|toilet|paper towel|wipes|bleach|sanitizer|trash bag/i, 'hygiene'],
    [/cash|document|passport/i, 'docs'], [/tool|tape|tarp|rope|knife|radio|opener/i, 'tools']];
  const show = (t, m) => { $('#qtitle').textContent = t; $('#qtext').textContent = m; };
  const close = (ms) => setTimeout(() => { sheet.hidden = true; document.documentElement.classList.remove('qon'); }, ms || 0);
  function stop() { window.QUICK = null; if (VOICE.on) stopVoice(); }
  async function addSupply(text) {
    const m = text.match(/\badd\s+(\d+|an?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|dozen)?\s*(.+?)(?:\s+to\s+(?:my\s+)?(?:supplies|supply|inventory|the list))?[.!]?$/i);
    if (!m) return false;
    const qty = m[1] ? (+m[1] || NUM[m[1].toLowerCase()] || 1) : 1;
    let rest = m[2].trim(), unit = '';
    const u = rest.match(/^(cases?|packs?|boxes|box|bags?|cans?|bottles?|jugs?|gallons?|rolls?|pounds?|lbs?)\s+(?:of\s+)?(.+)$/i);
    if (u) { unit = u[1].toLowerCase(); rest = u[2]; }
    const name = rest.replace(/^(of|some)\s+/i, '').replace(/\b(the|my)\b\s*/gi, '').trim();
    if (!name) return false;
    const inv = await api('/api/inventory');
    const hit = inv && inv.items && inv.items.find(i => i.name.toLowerCase() === name.toLowerCase() || i.name.toLowerCase().includes(name.toLowerCase()));
    if (hit) await api('/api/inventory', {row:{...hit, qty:(+hit.qty || 0) + qty}});
    else await api('/api/inventory', {row:{name:name[0].toUpperCase() + name.slice(1), category:(CAT.find(([r]) => r.test(name)) || [0, 'other'])[1], qty, unit}});
    if (typeof loadSupplies === 'function') loadSupplies();
    show('Added', hit ? `${hit.name}: now ${(+hit.qty || 0) + qty}${hit.unit ? ' ' + hit.unit : ''}` : `${qty}${unit ? ' ' + unit : ''} ${name} added to Supplies`);
    toNative({type: 'tick'}); return true;
  }
  // Grok-style: tap the Kore logo once and Kore keeps listening while you move around the app; tap it again (or say "stop") to end.
  let SESSION = false, idle = null;
  const LOGO = '<svg viewBox="0 0 32 32"><path d="M16 2 29 9.5v13L16 30 3 22.5v-13z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M16 8 23 12v8l-7 4-7-4v-8z" fill="currentColor" opacity=".28"/><circle cx="16" cy="16" r="3" fill="currentColor"/></svg>';
  btn.innerHTML = LOGO; btn.setAttribute('aria-label', 'Kore voice: tap to start or stop');
  const busy = () => {};                      // swallow speech while a command is being handled
  const armIdle = () => { clearTimeout(idle); idle = setTimeout(() => SESSION && !VOICE.talking && !VOICE.busy && endSession('Stopped listening'), 60000); };
  function listening() { if (!SESSION) return; window.QUICK = handle; sheet.classList.remove('qans', 'big'); show('Listening', 'Say “stop” when done'); armIdle(); }
  async function startSession() {
    SESSION = true; btn.classList.add('live'); sheet.hidden = false; document.documentElement.classList.add('qon'); $('#qcancel').textContent = 'Stop';
    listening();
    try { await startVoice(); } catch (e) { endSession('Mic not available. Allow it in Settings, Kore Zero.'); }
    sync();
  }
  function endSession(msg) {
    SESSION = false; clearTimeout(idle); window.QUICK = null; if (VOICE.on) stopVoice();
    try { playing && playing.stop(); } catch (e) {}
    btn.classList.remove('live'); sheet.classList.remove('qans');
    if (msg) { show(msg, ''); close(1200); } else close(); sync(); toNative({type: 'tick'});
  }
  async function handle(text) {
    window.QUICK = busy; clearTimeout(idle); show('Heard', '“' + text + '”');
    const t = text.toLowerCase().replace(/^(hey |ok |okay )?kore[, ]*/i, '').replace(/[.!?]+$/, '');
    if (/^(stop|stop listening|that'?s all|that'?s it|goodbye|bye|never ?mind|cancel|i'?m done)$/.test(t)) return endSession('Okay');
    const nav = t.match(/^(?:open|show|go to|take me to|switch to|go back to)\s+(?:me\s+)?(?:the\s+|my\s+)?(\w+)/);
    if (nav && NAV[nav[1]]) { show('Opening', nav[1][0].toUpperCase() + nav[1].slice(1)); pgo(NAV[nav[1]]); sync(); return setTimeout(listening, 900); }
    if (ADDISH.test(t)) { show('Adding', '“' + text + '”'); const said = await intentAdd(text); if (said) { show('Added', said); speakText(said); return setTimeout(listening, 2500); } }
    // questions: answer right here (and out loud), without leaving the screen you're on
    show('Thinking', '“' + text + '”'); sheet.classList.add('qans');
    const box = $('#msgs'), n0 = box.querySelectorAll('.msg').length;
    const watch = new MutationObserver(() => {
      const k = [...box.querySelectorAll('.msg')].slice(n0).filter(m => m.classList.contains('k') && !m.classList.contains('wait')).pop();
      const p = k && k.querySelector('p'); if (p && p.textContent.trim() && !/^Thinking/i.test(p.textContent)) show('Kore', p.textContent.trim());
    });
    watch.observe(box, {childList: true, subtree: true, characterData: true});
    await askKore(text, true);
    setTimeout(() => watch.disconnect(), 1000);
    if (SESSION) { window.QUICK = handle; armIdle(); }   // keep the answer on screen; talking again asks the next thing
  }
  btn.onclick = () => SESSION ? endSession() : startSession();
  $('#qcancel').onclick = () => endSession();
  $('#qtext').onclick = () => sheet.classList.toggle('big');

  // hidden on Ask (own mic) and during calls; on the Map only while Kore is listening, so you can stop it
  const sync = () => { const v = PCUR; btn.hidden = v === 'ask' || (v === 'map' && !SESSION) || document.documentElement.classList.contains('pcall'); };
  new MutationObserver(sync).observe(document.documentElement, {attributes: true, attributeFilter: ['class']});
  document.addEventListener('click', () => setTimeout(sync, 0)); sync();
})();

/* ---------- 2026-12-16: swipe back from the left edge (like iPhone apps); never on the map ---------- */
(() => {
  if (!PHONE.matches) return;
  window.pBack = () => {
    let to; while (PHIST.length && (to = PHIST.pop()) === PCUR) to = null;
    if (!to) to = ['today', 'map', 'cyber', 'supplies', 'more'].includes(PCUR) ? null : 'more';
    if (to) { toNative({type: 'tick'}); pgo(to, true); }
    return !!to;
  };
  let sx = 0, sy = 0, drag = false, el = null;
  const blocked = () => PCUR === 'map' || document.documentElement.classList.contains('pcall');
  addEventListener('touchstart', e => {
    const t = e.touches[0]; drag = false; el = null;
    if (e.touches.length !== 1 || t.clientX > 28 || blocked() || !PHIST.length && ['today', 'map', 'cyber', 'supplies', 'more'].includes(PCUR)) return;
    sx = t.clientX; sy = t.clientY; el = document.querySelector('.view.on');
  }, {passive: true});
  addEventListener('touchmove', e => {
    if (!el) return; const t = e.touches[0], dx = t.clientX - sx, dy = t.clientY - sy;
    if (!drag && Math.abs(dy) > 14 && Math.abs(dy) > dx) { el = null; return; }   // it's a scroll, let it be
    if (dx > 10) { drag = true; el.style.transition = 'none'; el.style.transform = `translateX(${Math.min(dx, innerWidth) * 0.9}px)`; el.style.opacity = String(1 - Math.min(dx / innerWidth, 1) * 0.35); }
  }, {passive: true});
  addEventListener('touchend', e => {
    if (!el) return; const v = el; el = null; const dx = (e.changedTouches[0].clientX - sx);
    v.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1), opacity .22s'; 
    if (drag && dx > Math.min(110, innerWidth * 0.28)) {
      v.style.transform = `translateX(${innerWidth}px)`; v.style.opacity = '0';
      setTimeout(() => { v.style.transition = v.style.transform = v.style.opacity = ''; pBack(); }, 200);
    } else { v.style.transform = ''; v.style.opacity = ''; setTimeout(() => { v.style.transition = ''; }, 240); }
    drag = false;
  });
})();

/* ========== 2026-12-19: premium Today + Live feed (Kore Zero Mobile only; the regular app is unchanged) ========== */
const PREM = PLUS;
const PI = {   // small line icons for these two screens
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 11 3.5 3.5 0 0 0 7 18z"/>',
  rain: '<path d="M7 15h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 8 3.5 3.5 0 0 0 7 15z"/><path d="M8 18l-1 2.5M12 18l-1 2.5M16 18l-1 2.5"/>',
  storm: '<path d="M7 14h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 7 3.5 3.5 0 0 0 7 14z"/><path d="M12.5 14l-2 4h3l-2 4"/>',
  snow: '<path d="M7 14h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 7 3.5 3.5 0 0 0 7 14z"/><path d="M8 18v.1M12 19v.1M16 18v.1M10 21v.1M14 21v.1"/>',
  fog: '<path d="M4 10h16M3 14h18M6 18h12"/>',
  sunrise: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 4v5M9 6.5l3-2.5 3 2.5M4.5 12.5l1.3.8M19.5 12.5l-1.3.8"/>',
  sunset: '<path d="M3 18h18M7 18a5 5 0 0 1 10 0M12 9V4M9 6.5l3 2.5 3-2.5M4.5 12.5l1.3.8M19.5 12.5l-1.3.8"/>',
  solar: '<path d="M4 15h16l-2-8H6l-2 8zM12 7v8M5 11h14M10 15l-1 4h6l-1-4"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3z"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0M12 19.5v.1"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  alert: '<path d="M12 4 2.8 20h18.4L12 4z"/><path d="M12 10v4.5M12 17.3v.2"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
  chev: '<path d="m9 6 6 6-6 6"/>', down: '<path d="m6 9 6 6 6-6"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19c.6-3.3 3-5 6-5s5.4 1.7 6 5"/><circle cx="17" cy="9" r="2.5"/><path d="M16.5 14c2.4.1 4 1.6 4.5 4.5"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23"/><path d="M8 7h8"/>',
  home: '<path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5"/><path d="M10 20v-5h4v5"/>',
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12 18.5 5.5"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  world: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8.3 7.5 9.5 4.3-1.2 7.5-5 7.5-9.5V6L12 3z"/><path d="M9.5 12.5h5M12 10v5"/>',
  doc: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M12 11v4M12 17.5v.1"/>',
  tornado: '<path d="M3 5h18M5 9h14M7 13h10M9 17h6M11 21h2"/>',
  quake: '<path d="M2 12h4l2-5 3 10 3-14 3 12 2-3h3"/>',
  flame: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 2.5-5 .3 1.8 1.2 2.8 2.5 3-.6-2.7 0-5.3 0-8z"/>',
  air: '<path d="M3 9h11a3 3 0 1 0-3-3M3 13h15a3 3 0 1 1-3 3M3 17h7"/>'};
const pi = (k, c) => `<svg viewBox="0 0 24 24" class="pi ${c || ''}" aria-hidden="true">${PI[k] || ''}</svg>`;
const pfN = n => Math.round(n).toLocaleString();

/* ---------- weather for the sky header and the next 24 hours (Open-Meteo, no key; only the rounded home area is sent) ---------- */
const WX = {d: null, busy: false};
try { WX.d = JSON.parse(localStorage.kzWx || 'null'); } catch (e) {}
async function wxLoad(force) {
  if (KZP.lat == null || isNaN(KZP.lat) || WX.busy) return;   // phone Today and the Mac's Today (desk.js)
  if (!force && WX.d && Date.now() - WX.d.at < 20 * 60e3) return;
  WX.busy = true;
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${(+KZP.lat).toFixed(1)}&longitude=${(+KZP.lon).toFixed(1)}` +
    '&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code,precipitation_probability,shortwave_radiation,is_day' +
    '&daily=sunrise,sunset&timezone=auto&forecast_days=2' + (KZP.us ? '&temperature_unit=fahrenheit' : '');
  try { const r = await fetch(u); if (r.ok) { WX.d = {at: Date.now(), j: await r.json()}; localStorage.kzWx = JSON.stringify(WX.d); if (PLUS && PCUR === 'today') drawToday(); if (window.deskDraw) deskDraw(); } }
  catch (e) {} finally { WX.busy = false; }
}
const wxKind = c => c >= 95 ? 'storm' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) ? 'rain' : c === 45 || c === 48 ? 'fog' : c >= 2 ? 'cloud' : 'clear';
const WXWORD = {storm: 'Thunderstorms', snow: 'Snow', rain: 'Rain', fog: 'Fog', cloud: 'Cloudy', clear: 'Clear'};
const wxWord = c => c === 1 ? 'Mostly clear' : c === 2 ? 'Partly cloudy' : (c >= 51 && c <= 57) ? 'Drizzle' : c === 65 || c === 82 ? 'Heavy rain' : (c === 61 || c === 80) ? 'Light rain' : WXWORD[wxKind(c)];
const hr = t => new Date(t).toLocaleTimeString([], {hour: 'numeric', minute: new Date(t).getMinutes() ? '2-digit' : undefined}).replace(':00', '');
function wxNow() {
  const j = WX.d && WX.d.j; if (!j || !j.current) return null;
  const now = Date.now(), H = j.hourly || {}, times = (H.time || []).map(t => new Date(t).getTime());
  let i0 = times.findIndex(t => t > now - 3600e3); if (i0 < 0) i0 = 0;
  const hours = times.map((t, i) => ({t, temp: Math.round(H.temperature_2m[i]), code: H.weather_code[i], pop: (H.precipitation_probability || [])[i] || 0,
    sun: (H.shortwave_radiation || [])[i] || 0, day: (H.is_day || [])[i]})).slice(i0, i0 + 25);
  const ev = [];
  for (const k of ['sunrise', 'sunset']) for (const t of (j.daily && j.daily[k]) || []) { const ms = new Date(t).getTime(); if (ms > now && ms < now + 24 * 3600e3) ev.push({t: ms, k}); }
  return {temp: Math.round(j.current.temperature_2m), code: j.current.weather_code, day: !!j.current.is_day, hours, ev, stale: now - WX.d.at > 3 * 3600e3};
}

/* ---------- Today ---------- */
const PT = {shownAt: 0};
function todayPrem() {
  const D = todayData(); let N = null; try { N = nowCard(D); } catch (e) { console.error(e); }
  const W = wxNow(), G = sgoal(), sd = supDays(), lvl = N ? N.level : D.lvl;
  const fresh = Date.now() - PT.shownAt < 1500;   // animate only right after opening Today, not on every refresh
  const kind = W ? wxKind(W.code) : 'clear', day = W ? W.day : (new Date().getHours() > 6 && new Date().getHours() < 18);
  const skyKey = kind + (day ? 'd' : 'n');
  if (PT.skyKey !== skyKey) { PT.skyKey = skyKey; PT.fx = null; }
  const drops = PT.fx ? '' : kind === 'rain' || kind === 'storm' ? Array.from({length: kind === 'storm' ? 55 : 40}, () =>
    `<i class="drop" style="left:${(Math.random() * 100).toFixed(1)}%;animation-duration:${(0.7 + Math.random() * 0.6).toFixed(2)}s;animation-delay:${(-Math.random() * 2).toFixed(2)}s"></i>`).join('')
    : kind === 'snow' ? Array.from({length: 35}, () => `<i class="flake" style="left:${(Math.random() * 100).toFixed(1)}%;animation-duration:${(4 + Math.random() * 4).toFixed(1)}s;animation-delay:${(-Math.random() * 6).toFixed(1)}s"></i>`).join('') : '';
  const stars = PT.fx ? '' : !day && (kind === 'clear' || kind === 'cloud') ? Array.from({length: 28}, () => `<i class="star" style="left:${(Math.random() * 100).toFixed(1)}%;top:${(Math.random() * 60).toFixed(1)}%;animation-delay:${(-Math.random() * 3).toFixed(1)}s"></i>`).join('') : '';
  const clouds = kind !== 'clear' ? '<i class="cloudp" style="width:220px;height:70px;top:30px;left:-40px"></i><i class="cloudp" style="width:180px;height:60px;top:70px;left:170px;animation-duration:24s"></i>' : '';
  const orb = kind === 'clear' || (kind === 'cloud' && W && W.code <= 2) ? `<i class="orb ${day ? 'sun' : 'moonb'}"></i>` : '';
  const near = SNAP.items.filter(KZP.isNearPower).reduce((s, i) => s + (i.out || 0), 0);
  const net = SNAP.items.filter(i => i.layer === 'outages' && (KZP.us ? KZP.stateRx.test(i.title) : i.cc === KZP.cc)).length;
  const pOut = clockStart();
  const stat = `<span>${pi('bolt', pOut || near ? 'pkY' : 'pkG')} ${pOut ? 'Power out' : near ? pfN(near) + ' out nearby' : KZP.us ? 'Power on' : 'Power'}</span>
    <span>${pi('wifi', !ST.online || net ? 'pkY' : 'pkG')} ${!ST.online ? 'Offline' : net ? 'Internet issues' : 'Online'}</span>`;
  if (!PT.fx) PT.fx = stars + drops;
  const sky = `<section class="psky k-${kind} ${day ? 'day' : 'night'}">${PT.fx}${orb}${clouds}
    <div class="sk-top"><span>${esc(KZP.town)}</span><span>${new Date().toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'})}</span></div>
    ${W ? `<div class="sk-temp">${W.temp}°</div><div class="sk-cond">${wxWord(W.code)} · ${hello()}</div>`
      : `<div class="sk-temp sk-hi">${hello()}</div><div class="sk-cond">${ST.online ? 'Getting the weather…' : 'Weather shows when you’re online'}</div>`}
    <div class="sk-stat">${stat}</div></section>`;

  // the one-line alert (tap for the steps), or a small all-clear line
  const alert = lvl > 0 && N ? `<button class="pt-card pt-alert l${lvl} ${OPEN.has('palert') ? 'open' : ''}" data-open="palert">
      <span class="pa-ic">${pi('alert')}</span><span class="pa-tx"><b>${esc(N.title)}</b><em>${esc(lvl >= 2 ? 'In effect for your area' : 'For your area')} · ${N.steps.length} steps</em></span>${pi('down', 'pa-ch')}
      <span class="pa-steps">${N.steps.map((s, k) => `<span><i>${k + 1}</i>${esc(s.text)}</span>`).join('')}${N.act ? `<span class="pa-go" data-go="${esc(N.act.go)}">${esc(N.act.label)} ›</span>` : ''}</span></button>`
    : `<div class="pt-clear">${pi('check')}<span><b>All clear near home</b><em>${!ST.online ? 'No internet right now. Showing the last update; your supplies, plan, maps and manuals still work.' : KZP.us ? 'No warnings. Power and internet are normal.' : 'No warnings near home right now.'}</em></span></div>`;

  // readiness rings: water, food, power against the goal
  const pm = D.pm, pd = pm && pm.usable ? pm.days : null;
  const plannedOnly = pm && pm.src.filter(d => STORE.includes(d.type) && d.type !== 'bank').every(planned) && pm.src.some(d => STORE.includes(d.type) && d.type !== 'bank');
  const frac = v => v == null ? 0 : v === Infinity ? 1 : Math.max(0, Math.min(1, v / G));
  const dtxt = v => v == null ? 'Add' : v === Infinity ? 'Solar ∞' : v < 1 ? '<1 d' : Math.floor(v) + ' d';
  const R = [['water', 'Water', sd.water, '#59b8ff', 35, ''], ['food', 'Food', sd.food, '#5fd38d', 47.5, ''], ['power', 'Power', plannedOnly ? null : pd, '#f0b84a', 60, '']];
  const ring = ([, , v, col, r, trk]) => { const L2 = 2 * Math.PI * r, f = frac(v);
    return `<circle cx="66" cy="66" r="${r}" stroke="${col}" opacity=".16"/><circle class="rg" cx="66" cy="66" r="${r}" stroke="${col}" ${f <= 0 ? 'opacity="0"' : ''} style="stroke-dasharray:${L2.toFixed(1)};stroke-dashoffset:${fresh ? L2.toFixed(1) : (L2 * (1 - f)).toFixed(1)}" data-o="${(L2 * (1 - f)).toFixed(1)}"/>`; };
  const coreV = [sd.water, sd.food].filter(v => v != null), lim = coreV.length ? Math.min(...coreV) : null, big = lim == null ? '—' : lim >= 100 ? '99+' : lim < 1 ? '<1' : String(Math.floor(lim));
  const low = [['Water', sd.water, 'water'], ['Food', sd.food, 'food']].filter(x => x[1] != null).sort((a, b) => a[1] - b[1])[0];
  let lowLine;
  if (!D.sup.has) lowLine = `${pi('drop', 'pkB')} Add your water and food to see how long they last. <b>Add ›</b>`;
  else if (low && low[1] < G) {
    const its = INV.items.filter(i => i.category === low[2] && ipd(i) > 0), per = its.reduce((s, i) => s + ipd(i), 0), unit = (its[0] && its[0].unit) || '';
    const need = Math.ceil((G - low[1]) * per);
    lowLine = `${pi(low[2] === 'water' ? 'drop' : 'check', low[2] === 'water' ? 'pkB' : 'pkG')} ${low[0]} runs out first. <b>Add ${need && unit ? pfN(need) + ' ' + esc(unit) : 'more'} ›</b>`;
  } else lowLine = `${pi('check', 'pkG')} You’re set for your ${G}-day goal.`;
  const ready = `<section class="pt-card pt-ready"><div class="pt-h"><b>Ready at home</b><small>${people()} ${people() === 1 ? 'person' : 'people'} · goal ${G >= 28 && G <= 31 ? '1 month' : G + ' days'}</small></div>
    <div class="pr-row"><svg class="rings" viewBox="0 0 132 132"><g transform="rotate(-90 66 66)" fill="none" stroke-linecap="round" stroke-width="10.5">${R.slice().reverse().map(ring).join('')}</g>
      ${lim == null ? '<text x="66" y="66" text-anchor="middle" class="rn rn-add">Add</text><text x="66" y="83" text-anchor="middle" class="ru">supplies</text>'
        : `<text x="66" y="69" text-anchor="middle" class="rn${big.length > 2 ? ' rn-s' : ''}" data-n="${lim < 100 ? Math.floor(lim) : ''}">${fresh && lim >= 1 && lim < 100 ? '0' : big}</text><text x="66" y="84" text-anchor="middle" class="ru">days</text>`}</svg>
      <div class="pr-leg">${R.map(([k, n, v, col]) => `<button data-go="${k === 'power' ? 'power' : 'supplies'}"><span><i style="background:${col}"></i>${n}</span><b>${k === 'power' && plannedOnly ? 'Planned' : dtxt(v)}</b></button>`).join('')}</div></div>
    <button class="pr-low" data-go="supplies">${lowLine}</button></section>`;

  // next 24 hours
  let tl = '';
  if (W && W.hours.length) {
    const slots = [], best = W.hours.slice(1, 25).filter(h => h.day).sort((a, b) => b.sun - a.sun)[0];
    W.hours.forEach((h, i) => { if (i % 3 === 0 && i < 24) slots.push({t: h.t, lab: i === 0 ? 'Now' : hr(h.t), ic: wxKind(h.code) === 'clear' ? (h.day ? 'sun' : 'moon') : wxKind(h.code), v: wxKind(h.code) === 'storm' ? 'Storm' : h.temp + '°', c: wxKind(h.code)}); });
    if (best && best.sun > 150) slots.push({t: best.t, lab: hr(best.t), ic: 'solar', v: 'Best sun', c: 'solar'});
    for (const e of W.ev) slots.push({t: e.t, lab: hr(e.t), ic: e.k, v: e.k === 'sunrise' ? 'Sunrise' : 'Sunset', c: e.k});
    slots.sort((a, b) => a.t - b.t);
    tl = `<section class="pt-card"><div class="pt-h"><b>Next 24 hours</b>${W.stale ? '<small>saved forecast</small>' : ''}</div>
      <div class="ptl">${slots.map(s => `<div class="c-${s.c}"><small>${s.lab}</small>${pi(s.ic)}<span>${s.v}</span></div>`).join('')}</div></section>`;
  }

  // one smart tip
  let tip = null;
  if (W) {
    const nx = W.hours.slice(0, 24), storm = nx.find(h => wxKind(h.code) === 'storm'), heavy = nx.find(h => h.code === 65 || h.code === 82);
    const hot = nx.some(h => h.temp >= (KZP.us ? 95 : 35)), cold = nx.some(h => h.temp <= (KZP.us ? 32 : 0));
    if (storm) tip = `Storms around ${hr(storm.t)}. Charge phones and the battery now, and fill a few water jugs.`;
    else if (heavy) tip = `Heavy rain around ${hr(heavy.t)}. Clear drains and move things off the ground.`;
    else if (hot) tip = 'Hot day ahead. Drink water, and keep pets and older people cool.';
    else if (cold) tip = 'Freezing temps ahead. Bring pets in, and cover pipes and plants.';
  }
  if (!tip && N && N.steps && N.steps.length) tip = (lvl ? N.steps[0] : N.steps[N.steps.length - 1]).text;
  const tipCard = tip ? `<section class="pt-card pt-tip">${pi('bulb', 'pkY')}<div><b>Tip for ${new Date().getHours() >= 17 ? 'tonight' : 'today'}</b><p>${esc(tip)}</p></div></section>` : '';

  const quick = `<div class="pt-quick">
    <button data-go="plan" class="qb-b">${pi('users')}Family plan</button><button data-go="library" class="qb-g">${pi('book')}Library</button>
    <button data-pshelter="1" class="qb-y">${pi('home')}Shelters</button><button data-go="watch" class="qb-p">${pi('radar')}Live feed</button></div>`;
  const age = SNAP.generated ? ago(SNAP.generated) : '';
  const alone = window.KZ_EDDIE && window.KZ_SOLO;   // the regular app with no Mac: running on the phone
  const foot = `<p class="pfoot"><i class="pdot ${ST.online && !alone ? 'ok' : 'warn'}"></i>${alone ? 'Running on this phone · your Mac isn’t reachable' + (ST.online ? '' : ' · offline') : ST.online ? 'Online' : 'Offline, showing saved data'}${age ? ' · updated ' + age : ''}</p>`;

  const el = $('#today'), html = sky + `<div class="pt-body">${alert}${ready}${tl}${tipCard}${quick}${foot}</div>`;
  if (!fresh && html === PT.html && el.classList.contains('ptoday')) return;   // nothing changed: don't redraw (keeps the 24-hour strip where you left it)
  PT.html = html;
  const tlx = el.querySelector('.ptl'), keepX = tlx ? tlx.scrollLeft : 0;
  el.className = 'ptoday' + (fresh ? ' anim' : '');
  el.innerHTML = html;
  if (keepX) { const n = el.querySelector('.ptl'); if (n) n.scrollLeft = keepX; }
  if (fresh) requestAnimationFrame(() => requestAnimationFrame(() => {
    el.querySelectorAll('.rg').forEach((c, i) => { c.style.transition = `stroke-dashoffset 1.4s cubic-bezier(.2,.8,.2,1) ${(0.3 + i * 0.12).toFixed(2)}s`; c.style.strokeDashoffset = c.dataset.o; });
    const t = el.querySelector('.rn[data-n]'), n = t ? +t.dataset.n : 0;
    if (t && t.dataset.n !== '' && n > 0) { const t0 = performance.now(); const f = now => { const p = Math.min(1, (now - t0 - 300) / 1100); if (p > 0) t.textContent = Math.round(n * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); }
  }));
  NT.data = null; ntSend();   // Mobile draws this Today as a page, not the older native screen
  toNative({type: 'today', data: {at: Date.now(), level: lvl, hero: N ? N.title : '', line: N ? N.line : D.line, updated: SNAP.generated,
    attention: D.attention.slice(0, 6).map(a => ({level: a.lvl, title: a.t, text: a.d})), systems: [],
    supplies: D.sup.has && lim != null ? `${big} days (water ${dtxt(sd.water)}, food ${dtxt(sd.food)})` : null, power: pd != null ? `${dtxt(pd)} on battery` : null, morning: null}});
}
if (PREM) {
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.v === 'today') PT.shownAt = Date.now(); });
  PT.shownAt = Date.now();
  $('#today').addEventListener('click', e => {
    if (e.target.closest('[data-pshelter]')) { pgo('map'); if (L.shelter) { L.shelter.on = 1; render(); } }
  });
  wxLoad(); setInterval(() => wxLoad(), 10 * 60e3);
  window.KZ_PT_READY = 1; if (PCUR === 'today') try { drawToday(); } catch (e) { console.error(e); }   // the premium Today is ready once this file has loaded
}

/* ---------- Live feed: one short screen; near you first, the rest rolled up into one line each ---------- */
const PLV = {scope: localStorage.kzLiveScope || 'near', shownAt: 0};
function pSpark(items, col) {
  const now = Date.now(), b = [0, 0, 0, 0, 0, 0, 0];
  for (const i of items) { const a = (now - new Date(i.time)) / 3600e3; if (a >= 0 && a < 24) b[6 - Math.min(6, Math.floor(a / (24 / 7)))]++; }
  if (b.filter(Boolean).length < 2) return '';
  const m = Math.max(...b);
  return `<svg class="spark" viewBox="0 0 56 16"><polyline fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" points="${b.map((v, k) => `${(k * 56 / 6).toFixed(1)},${(14 - 12 * v / m).toFixed(1)}`).join(' ')}"/></svg>`;
}
const pKm = (la, lo) => { const r = Math.PI / 180, dla = (la - KZP.lat) * r, dlo = (lo - KZP.lon) * r;
  return 12742 * Math.asin(Math.sqrt(Math.sin(dla / 2) ** 2 + Math.cos(KZP.lat * r) * Math.cos(la * r) * Math.sin(dlo / 2) ** 2)); };
function liveData() {
  const S = PLV.scope, A = SNAP.items, wk = Date.now() - 7 * 864e5, inState = i => KZP.stateRx.test((i.title || '') + ' ' + (i.detail || ''));
  const recent = i => new Date(i.time) > wk;
  // near you
  const home = localAlerts().filter(KZP.isHomeAlert), warn = home.filter(i => /Warning/i.test(i.title));
  const pNear = A.filter(KZP.isNearPower), pOut = pNear.reduce((s, i) => s + (i.out || 0), 0);
  const netNear = A.filter(i => i.layer === 'outages' && (KZP.us ? KZP.stateRx.test(i.title) : i.cc === KZP.cc));
  const boil = A.filter(i => i.layer === 'boilwater' && recent(i));
  const cy = cyLive(S);
  const airs = A.filter(i => i.layer === 'air' && i.lat != null).map(i => ({i, km: pKm(i.lat, i.lon)})).filter(x => x.km < 150).sort((a, b) => a.km - b.km);
  const aqi = airs.length ? airs[0].i.aqi : null;
  const short = t => t.replace(/ (issued|in effect|until).*$/i, '').replace(/ for .*$/i, '');
  const pills = [
    home.length ? {t: short((warn[0] || home[0]).title), st: warn.length ? 'r' : 'y'} : {t: 'Weather', st: 'g'},
    !KZP.us ? {t: 'Power', st: 'n'} : clockStart() ? {t: 'Power out', st: 'r'} : pOut ? {t: pfN(pOut) + ' without power', st: 'y'} : {t: 'Power', st: 'g'},
    !ST.online ? {t: 'Offline', st: 'y'} : netNear.length ? {t: 'Internet issues', st: 'y'} : {t: 'Internet', st: 'g'},
    boil.length ? {t: 'Boil water', st: 'y'} : {t: 'Water', st: KZP.us ? 'g' : 'n'},
    cy.verdict.local ? {t: 'Cyber', st: cy.verdict.st} : {t: 'Cyber', st: cy.none ? 'n' : 'g'},
    aqi == null ? {t: 'Air', st: 'n'} : aqi > 100 ? {t: 'Air ' + Math.round(aqi), st: 'y'} : {t: 'Air', st: 'g'}];
  const bad = pills.filter(p => p.st === 'y' || p.st === 'r');
  pills.sort((a, b) => ({r: 0, y: 1, g: 2, n: 3}[a.st] - {r: 0, y: 1, g: 2, n: 3}[b.st]));
  const head = bad.some(p => p.st === 'r') ? (warn.length ? 'Warning near you' : 'Power is out') : bad.length === 0 ? 'All calm near you' : bad.length === 1 ? 'Mostly calm near you' : `${bad.length} things to watch near you`;
  const sub = bad.length === 0 ? 'Nothing to watch · everything normal' : bad.length === 1 ? '1 thing to watch · everything else normal' : bad.map(p => p.t).slice(0, 3).join(' · ');
  // grid & cyber
  const pw = A.filter(i => i.layer === 'power' && (S === 'near' ? KZP.isNearPower(i) : true));
  const byKey = {}; for (const i of pw) { const k = S === 'near' ? (i.county || i.title) : (KZP.ST[i.st] || i.st); byKey[k] = (byKey[k] || 0) + (i.out || 0); }
  const pwTop = Object.entries(byKey).sort((a, b) => b[1] - a[1]), pwSum = pw.reduce((s, i) => s + (i.out || 0), 0);
  const nt = A.filter(i => i.layer === 'outages' && (S === 'near' ? (KZP.us ? KZP.stateRx.test(i.title) : i.cc === KZP.cc) : S === 'us' ? i.cc === 'US' : true));
  const ntUS = A.filter(i => i.layer === 'outages' && i.cc === 'US').length;
  const grid = [
    {ic: 'bolt', bg: 'y', title: 'Power outages', n: pwSum, sub: !KZP.us && S === 'near' ? 'Not connected for your country yet' : S === 'near' ? (pwSum ? `${pwTop.length} ${pwTop.length === 1 ? 'area' : 'areas'} near you` : 'None near you') : `${pwTop.length} states${pOut ? '' : ' · none near you'}`,
      spark: '', det: pwTop.length ? pwTop.slice(0, 5).map(([k, v]) => [k, pfN(v)]).concat(pwTop.length > 5 ? [['+ ' + (pwTop.length - 5) + ' more', '']] : []) : 'No outages reported.'},
    {ic: 'world', bg: 'p', title: 'Internet outages', n: nt.length, sub: S === 'near' ? (nt.length ? 'In your state' : 'None near you') : S === 'us' ? (nt.length ? 'US states' : 'None in the US') : `Places · ${ntUS ? ntUS + ' in US' : 'none in US'}`,
      spark: '', html: netHtml(nt)}];
  // weather & hazards
  const wa = S === 'near' ? home : A.filter(i => (S === 'us' ? ['usalerts', 'alerts'] : ['usalerts', 'alerts', 'euwarn', 'ukflood']).includes(i.layer));
  const cyc = A.filter(i => i.layer === 'cyclones');
  const qk = A.filter(i => i.layer === 'quakes').map(i => ({i, m: +((i.title.match(/^M(\d+(\.\d)?)/) || [])[1] || 0)})).filter(x => x.m >= 5.5).sort((a, b) => b.m - a.m);
  const qNear = qk.filter(x => x.i.lat != null && pKm(x.i.lat, x.i.lon) < 500);
  const fires = A.filter(i => i.layer === 'fires' && i.lat != null && pKm(i.lat, i.lon) < 50);
  const wxRows = [
    {ic: wa.length ? 'storm' : 'cloud', bg: wa.length ? 'y' : 'g', title: S === 'near' ? (home.length ? short((warn[0] || home[0]).title) : 'Weather alerts') : 'Weather alerts', sub: S === 'near' ? (home.length ? 'Your area' : 'None for your area') : `${S === 'us' ? 'US' : 'US and Europe'}`,
      tag: S === 'near' ? (warn.length ? ['Warning', 'r'] : home.length ? ['Watch', 'y'] : ['None', 'g']) : null, n: S === 'near' ? null : wa.length,
      det: wa.length ? [...new Set(wa.map(i => i.title))].slice(0, 5).map(t => [t, '']) : 'No alerts right now.'},
    {ic: 'tornado', bg: cyc.length ? 'y' : 'g', title: 'Tropical storms', sub: 'Atlantic · Pacific', tag: cyc.length ? [String(cyc.length) + ' active', 'y'] : ['None', 'g'], n: null,
      det: cyc.length ? cyc.map(i => [i.title, '']) : 'No active tropical storms.'},
    {ic: 'quake', bg: qNear.length ? 'y' : 'n', title: 'Big earthquakes', sub: `Last day · ${qNear.length ? qNear.length + ' near you' : 'none near you'}`, n: qk.length, tag: null,
      det: qk.length ? qk.slice(0, 4).map(x => [x.i.title.replace(/^M\S+\s*/, ''), 'M' + x.m.toFixed(1)]) : 'No big earthquakes in the last day.'}];
  if (fires.length) wxRows.push({ic: 'flame', bg: 'y', title: 'Fires nearby', sub: 'Within 50 km · satellite', n: fires.length, tag: null, det: 'Seen by NASA satellites in the last 2 days. Follow local officials.'});
  return {pills, head, sub, grid, wxRows, alarm: bad.length, cy};
}
function drawLive() {
  if (!PREM || !PHONE.matches || PCUR !== 'watch') return;
  const side = $('.side.panel'); if (!side) return;
  let el = $('#plive'); if (!el) { el = document.createElement('div'); el.id = 'plive'; side.prepend(el); }
  document.documentElement.classList.add('plive');
  let V; try { V = liveData(); } catch (e) { console.error(e); return; }
  if (!PLV.cyInit) { PLV.cyInit = 1; OPEN.add('lvc0'); }   // "Near you & utilities" starts open
  const fresh = Date.now() - PLV.shownAt < 1500;
  const age = SNAP.generated ? ago(SNAP.generated) : '';
  const row = (r, k) => {
    const id = 'lv' + k, open = OPEN.has(id), det = r.html != null ? r.html : Array.isArray(r.det) ? r.det.map(([a, b]) => `<div class="it"><span>${esc(a)}</span><span>${esc(b)}</span></div>`).join('') : `<p>${esc(r.det)}</p>`;
    return `<button class="lv-row ${open ? 'open' : ''}" data-open="${id}"><span class="lv-ic b-${r.bg}">${pi(r.ic)}</span>
      <span class="lv-t"><b>${esc(r.title)}</b><em>${esc(r.sub)}</em></span>
      ${r.tag ? `<span class="lv-tag t-${r.tag[1]}">${esc(r.tag[0])}</span>` : r.n != null ? `<span class="lv-n"><b class="cnt" data-n="${r.n}">${fresh ? 0 : pfN(r.n)}</b>${r.spark || ''}</span>` : ''}${pi('down', 'lv-ch')}</button>
      <div class="lv-det ${open ? 'open' : ''}"><div>${det}</div></div>`;
  };
  const pl = el.querySelector('.lv-pills'), keepP = pl ? pl.scrollLeft : 0;
  el.className = fresh ? 'anim' : '';
  el.innerHTML = `<section class="lv-hero"><i class="rd r1"></i><i class="rd r2"></i><i class="rd r3"></i><i class="sweep"></i>
      <i class="blip" style="background:#f0b84a;left:30%;top:78%"></i><i class="blip" style="background:#e58bf0;left:70%;top:86%;animation-delay:.8s"></i><i class="blip" style="background:#5fd38d;left:55%;top:72%;animation-delay:1.5s"></i>
      <div class="lv-live"><i class="ldot ${ST.online ? '' : 'off'}"></i>${ST.online ? 'Live' : 'Offline · saved'}${age ? ' · ' + age : ''}</div>
      <div class="lv-big">${esc(V.head)}</div><div class="lv-sub">${esc(V.sub)}</div></section>
    <div class="lv-body">
      <div class="lv-seg">${[['near', 'Near me'], ['us', 'US'], ['world', 'World']].map(([k, n]) => `<button data-lscope="${k}" class="${PLV.scope === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="lv-pills">${V.pills.map(p => `<span class="lv-pill"><i class="d-${p.st}"></i>${esc(p.t)}</span>`).join('')}</div>
      <h3 class="lv-h">Power and internet <small>last 24 h</small></h3>
      <div class="lv-card">${V.grid.map((r, k) => row(r, 'g' + k)).join('')}</div>
      <h3 class="lv-h">Cyber <small>${esc(V.cy.scopeLbl)} · 30 days</small></h3>
      <div class="lv-card cyc">${cyVerdict(V.cy.verdict)}${V.cy.rows.map((r, k) => cyCRow(r, 'lvc' + k)).join('')}
        <button class="cy-full" data-cyall="1">${pi('doc')}Full cyber report${pi('chev')}</button></div>
      <h3 class="lv-h">Weather and hazards</h3>
      <div class="lv-card">${V.wxRows.map((r, k) => row(r, 'w' + k)).join('')}</div>
      <p class="lv-src">NWS · utility outage maps · IODA · CISA · ransomware trackers · USGS · news reports</p>
      <button class="lv-map" data-lmap="1">${pi('radar')}Map layers</button>
    </div>`;
  if (keepP) { const n = el.querySelector('.lv-pills'); if (n) n.scrollLeft = keepP; }
  if (fresh) el.querySelectorAll('.cnt').forEach(e => { const N = +e.dataset.n, t0 = performance.now(); if (!N) return;
    const f = t => { const p = Math.min(1, (t - t0 - 300) / 1100); if (p > 0) e.textContent = pfN(N * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });
}
if (PREM) {
  document.addEventListener('click', e => {
    const p = e.target.closest('#plive'); if (!p) return;
    const s = e.target.closest('[data-lscope]'); if (s) { PLV.scope = localStorage.kzLiveScope = s.dataset.lscope; drawLive(); return; }
    if (e.target.closest('[data-lmap]')) { pgo('map'); setTimeout(() => { const b = $('#laytog'); if (b) b.click(); }, 400); return; }
    const o = e.target.closest('[data-open]'); if (o) { const k = o.dataset.open; OPEN.has(k) ? OPEN.delete(k) : OPEN.add(k);
      o.classList.toggle('open'); const d = o.nextElementSibling; if (d) d.classList.toggle('open'); }
  });
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v === 'watch') { PLV.shownAt = Date.now(); setTimeout(drawLive, 0); } else document.documentElement.classList.remove('plive'); });
  const _r = window.render;
  if (typeof _r === 'function') window.render = function () { const r = _r.apply(this, arguments); if (PHONE.matches && PCUR === 'watch') drawLive(); return r; };
}

/* ========== 2026-12-19: Cyber folded into the Live feed (Kore Zero Mobile only) ==========
   Live feed shows a short Cyber card (answer first + 4 rows). "Full cyber report" opens the Cyber screen,
   redrawn in the same style with everything the old Cyber page had. Sections with no data stay hidden
   (Mobile on its own has claims, confirmed attacks and CISA; headlines, state hackers, DDoS and outage causes come from the Mac). */
const PCY = {open: '', more: 0, f: 'all', q: ''};
const pcT = i => new Date(i.time).getTime() || 0;
const pcCap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
const pcInfra = i => { const s = (i.sector || '') + ' ' + (i.title || '');
  return /water|wastewater/i.test(s) ? 'Water' : /energy|power|electric|utilit|gas|oil/i.test(s) ? 'Power' : /gov|public|municip|county|city|state/i.test(s) ? 'Gov' : /health|hospital|medic/i.test(s) ? 'Health' : /transport|port|airport|rail|transit/i.test(s) ? 'Transport' : 'Public'; };
function pcItem(x) {
  const t = x.url ? `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.a)}</a>` : esc(x.a);
  return `<div class="cy-it${x.x ? ' cy-tap' : ''}"${x.x ? ' data-cyx="1"' : ''}><b>${t}</b>${x.b ? `<em>${esc(x.b)}</em>` : ''}${x.tag ? `<i class="lv-tag t-${x.tag[1]}">${esc(x.tag[0])}</i>` : ''}${x.x ? `<p class="cy-x">${esc(x.x)}</p>` : ''}</div>`;
}
function netHtml(nt) {
  const now = Date.now(), no = SNAP.items.filter(i => i.layer === 'netoutages' && pcT(i) > now - 28 * 864e5), c = {};
  no.forEach(i => { const k = pcCap(i.cause || 'unknown'); c[k] = (c[k] || 0) + 1; });
  const cur = nt.slice(0, 5).map(i => pcItem({a: i.title.replace(/^Internet disruption:\s*/, '').replace(/ \((\d+) events? in 24 h\)/, ''), tag: [((i.title.match(/\((\d+) events?/) || [])[1] || '') + ' events', 'n']})).join('');
  const why = Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="it"><span>${esc(k)}</span><span>${v}</span></div>`).join('');
  return `<div class="cy-lbl">Right now</div>${cur || '<p>Nothing unusual.</p>'}${nt.length > 5 ? `<div class="it"><span>+ ${nt.length - 5} more</span><span></span></div>` : ''}` +
    (why ? `<div class="cy-lbl">What caused them, last 4 weeks</div>${why}` : '');
}
function cyLive(S) {
  const A = SNAP.items, now = Date.now(), d30 = now - 30 * 864e5, d7 = now - 7 * 864e5;
  const place = KZP.stName || KZP.country || 'your area';
  const usC = A.filter(i => i.layer === 'ransomus'), seen = new Set(usC.map(i => (i.victim || '').toLowerCase()));
  const allC = [...usC, ...A.filter(i => i.layer === 'ransom' && !seen.has((i.victim || '').toLowerCase()))];
  const claims = S === 'world' ? allC : usC;
  const atk = A.filter(i => i.layer === 'attacks' && (S === 'world' || i.cc === 'US')).sort(byNew);
  const news = A.filter(i => ((i.layer === 'cybernews' && !i.upcoming) || i.layer === 'gridnews') && pcT(i) > now - 3 * 864e5 && (S === 'world' || i.cc === 'US' || !i.cc));
  const claimIt = i => ({a: i.victim || i.title, b: `Ransomware claim${i.group ? ' · ' + i.group : ''} · ${ago(i.time)}`, t: pcT(i), x: i.detail || '',
    tag: i.fl ? [place, 'y'] : i.infra ? [pcInfra(i), 'y'] : null});
  // near you & utilities: anything naming your state, or aimed at power, water, government
  const near = [...claims.filter(i => (i.fl || i.infra) && pcT(i) > d30).map(claimIt),
    ...atk.filter(i => (i.fl || i.infra) && pcT(i) > d30).map(i => ({a: i.title, b: `Confirmed · ${ago(i.time)}`, url: i.url, t: pcT(i), x: i.detail || '', tag: [i.fl ? place : pcInfra(i), 'r']}))]
    .sort((a, b) => b.t - a.t);
  const conf = [...atk.filter(i => pcT(i) > d30).map(i => ({a: i.title, b: `${i.victim ? i.victim + ' · ' : ''}${ago(i.time)}`, url: i.url, t: pcT(i), x: i.detail || '',
      tag: i.fl ? [place, 'r'] : i.infra ? [pcInfra(i), 'r'] : null})),
    ...news.map(i => ({a: i.title, b: `Headline · ${i.source || ''} · ${ago(i.time)}`, url: i.url, t: pcT(i), tag: i.fl ? [place, 'y'] : null}))].sort((a, b) => b.t - a.t);
  const U = cyUpcoming(claims);
  const up = [...U.fut.map(x => x.kind === 'claim'
      ? {a: x.i.victim || x.i.title, b: `${x.i.group || 'The gang'} says it will post stolen data`, tag: [until(x.k), new Date(x.k) - now < 7 * 864e5 ? 'y' : 'n'], x: x.i.detail || '', k: x.k}
      : {a: x.i.title, b: x.i.source || '', url: x.i.url, tag: [until(x.k), 'n'], k: x.k}),
    ...U.undated.slice(0, 12).map(x => ({a: x.i.title, b: `${x.i.source || ''} · ${ago(x.i.time)}`, url: x.i.url, tag: ['in the news', 'n'], t: pcT(x.i)}))];
  const soon = U.fut.filter(x => new Date(x.k) - now < 7 * 864e5).length;
  const gov = A.filter(i => i.layer === 'cyber').sort(byNew);
  const warn = gov.filter(i => pcT(i) > d30).map(i => ({a: i.title, b: `${i.source || 'CISA'} · ${dshort(i.time)}`, url: i.url, t: pcT(i),
    tag: /known exploited|actively exploited|\bKEV\b/i.test(i.title + ' ' + (i.detail || '')) ? ['Exploited', 'r'] : i.ics ? ['Industrial', 'b'] : null}));
  const router = gov.find(i => pcT(i) > now - 14 * 864e5 && /\b(router|SOHO|small office|home office)\b/i.test(i.title + ' ' + (i.detail || '')));
  // the one-line answer. Yellow/red only for your state, or for utilities; far-away companies never raise it.
  const fl7 = [...usC, ...atk].filter(i => i.fl && pcT(i) > d7), confFl = atk.filter(i => i.fl && pcT(i) > d7);
  const inf7 = [...claims, ...atk].filter(i => i.infra && pcT(i) > d7);
  const fl30 = usC.filter(i => i.fl && pcT(i) > d30).length, inf30 = claims.filter(i => i.infra && pcT(i) > d30).length;
  const none = !usC.length && !atk.length && !gov.length;
  const verdict = none ? {st: 'n', t: 'No cyber data yet', s: 'It loads the next time you are online'}
    : confFl.length ? {st: 'r', local: 1, t: `Confirmed attack in ${place}`, s: confFl[0].title}
    : fl7.length ? {st: 'y', local: 1, t: `Hackers named ${fl7.length} ${place} ${fl7.length === 1 ? 'company' : 'companies'}`, s: 'This week · their word, not proof'}
    : inf7.length ? {st: 'y', t: `Hackers named ${inf7.length} ${inf7.length === 1 ? 'utility or agency' : 'utilities or agencies'}`, s: `This week · nothing in ${place}`}
    : {st: 'g', t: 'Nothing aimed at your area', s: `${fl30} ${place} ${fl30 === 1 ? 'name' : 'names'} this month · ${inf30} ${inf30 === 1 ? 'utility' : 'utilities'}`};
  const list = (items, key, empty) => items.length ? items.slice(0, 3).map(pcLine).join('') + `<button class="cy-more" data-cyall="${key}">${items.length > 3 ? `See all ${items.length}` : 'Open in the report'} ›</button>` : `<p>${empty}</p>`;
  const rows = [
    {ic: 'home', bg: near.length ? 'y' : 'g', title: KZP.us ? 'Your state & utilities' : 'Your country & utilities', sub: `${KZP.us ? 'Your state' : 'Your country'} · power, water, government`, n: near.length, html: list(near, 'near', 'Nothing aimed at your area or at utilities.')},
    {ic: 'shield', bg: 'r', title: 'Hacks in the news', sub: `${S === 'world' ? 'Worldwide' : 'US'} · confirmed in the news`, n: conf.length, html: list(conf, 'atk', 'None reported.')},
    {ic: 'alert', bg: soon ? 'y' : 'n', title: 'Data about to leak', sub: 'Dates hackers say they’ll post stolen data', dot: !!soon, n: up.length,
      html: list(up, 'up', 'No deadlines posted right now.') + (up.length ? '<p class="cy-note">A deadline is when the gang says it will post stolen data.</p>' : '')},
    {ic: 'doc', bg: 'b', title: 'Security alerts', sub: 'From CISA, the US cyber agency', n: warn.length,
      html: (router ? '<div class="cy-do"><b>Do this:</b> CISA warns about a flaw in home or small-office routers. Update your router’s software.</div>' : '') +
        list(warn, 'warn', 'No warnings this month.') + '<p class="cy-note">Mostly fixes for companies that run this equipment.</p>'}];
  return {verdict, rows, none, place, claims, near, conf, up, warn, atk, soon, scopeLbl: S === 'world' ? 'World' : 'US',
    stats: [[atk.filter(i => pcT(i) > d30).length, 'confirmed'], [claims.length, 'claims'], [claims.filter(i => pcT(i) > d7).length, 'this week'], [U.fut.length, 'deadlines']]};
}
const cyVerdict = v => `<div class="cy-v"><span class="lv-ic b-${v.st === 'r' ? 'r' : v.st === 'y' ? 'y' : v.st === 'n' ? 'n' : 'g'}">${pi(v.st === 'g' ? 'check' : v.st === 'n' ? 'shield' : 'alert')}</span><span class="lv-t"><b>${esc(v.t)}</b><em>${esc(v.s)}</em></span></div>`;

function drawCyRep() {
  if (!PREM || !PHONE.matches) return;
  const main = $('#v-cyber .cyber'); if (!main) return;
  let el = $('#pcyber'); if (!el) { el = document.createElement('div'); el.id = 'pcyber'; main.prepend(el); }
  const S = CYREG === 'world' ? 'world' : 'us', C = cyLive(S), A = SNAP.items;
  const F = {all: () => 1, infra: i => i.infra, gov: i => /government|defen/i.test(i.sector || ''), health: i => /health/i.test(i.sector || ''), fl: i => i.fl, dl: i => i.deadline, leaked: i => i.leaked};
  const g = {}; C.claims.forEach(i => { if (i.group) g[i.group] = (g[i.group] || 0) + 1; });
  const gs = Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 10), mx = gs.length ? gs[0][1] : 1;
  const st = A.filter(i => i.layer === 'statenews').sort(byNew);
  const dd = A.filter(i => i.layer === 'ddos' && i.kind !== 'week').sort((a, b) => (b.pct + b.pct7) - (a.pct + a.pct7)), usd = dd.find(i => i.cc === 'US');
  const no = A.filter(i => i.layer === 'netoutages' && (S === 'world' || i.cc === 'US' || !i.cc)).sort(byNew);
  const sec = (key, ic, bg, title, sub, right, html) => { const id = 'rc' + key, open = OPEN.has(id) || PCY.open === key;
    if (PCY.open === key) OPEN.add(id);
    return `<button class="lv-row ${open ? 'open' : ''}" data-open="${id}" id="pcs-${key}"><span class="lv-ic b-${bg}">${pi(ic)}</span><span class="lv-t"><b>${esc(title)}</b><em>${esc(sub)}</em></span>${right}${pi('down', 'lv-ch')}</button>
      <div class="lv-det ${open ? 'open' : ''}"><div>${html}</div></div>`; };
  const N = n => `<span class="lv-n"><b>${pfN(n)}</b></span>`, T = (t, c) => `<span class="lv-tag t-${c}">${esc(t)}</span>`;
  const all = (items, empty) => items.length ? items.slice(0, 60).map(pcItem).join('') : `<p>${empty}</p>`;
  const more = [
    sec('near', 'home', C.near.length ? 'y' : 'g', KZP.us ? 'Your state & utilities' : 'Your country & utilities', `${KZP.us ? 'Your state' : 'Your country'} · power, water, government`, N(C.near.length), all(C.near, 'Nothing aimed at your area or at utilities.')),
    sec('atk', 'shield', 'r', 'Hacks in the news', `Confirmed attacks and headlines · ${S === 'world' ? 'worldwide' : 'US'}`, N(C.conf.length), all(C.conf, 'None reported.')),
    sec('up', 'alert', C.soon ? 'y' : 'n', 'Data about to leak', 'Dates hackers say they’ll post stolen data', C.soon ? T(C.soon + ' soon', 'y') : N(C.up.length), all(C.up, 'No deadlines posted right now.')),
    sec('warn', 'doc', 'b', 'Security alerts', 'From CISA, the US cyber agency', N(C.warn.length), all(C.warn, 'No warnings this month.')),
    sec('gangs', 'users', 'p', 'Most active hacker gangs', ` ${S === 'world' ? 'US 30 days + latest worldwide' : 'US victims, 30 days'}`, gs.length ? T('Top ' + gs.length, 'n') : '',
      gs.length ? gs.map(([n, c]) => `<div class="cy-gang"><span>${esc(n)}</span><b>${c}</b><i style="width:${(100 * c / mx).toFixed(0)}%"></i></div>`).join('') : '<p>No data yet.</p>'),
    st.length ? sec('state', 'world', 'p', 'Foreign government hackers', 'And breaches at software makers · 30 days', N(st.length),
      all(st.map(i => ({a: i.title, b: `${i.source || ''} · ${ago(i.time)}`, url: i.url, tag: i.actor ? [i.actor, 'p'] : null})), '')) : '',
    dd.length ? sec('ddos', 'bolt', 'y', 'Websites being flooded', 'DDoS attacks · last 24 hours', usd ? T(usd.pct.toFixed(0) + '% at US', 'n') : '',
      (usd ? `<p><b>${usd.pct.toFixed(0)}%</b> of network floods and <b>${usd.pct7.toFixed(0)}%</b> of website floods were aimed at the US.</p>` : '') +
      dd.slice(0, 6).map(i => `<div class="it"><span>${esc(i.title.split(':')[0])}</span><span>${i.pct.toFixed(0)}% · ${i.pct7.toFixed(0)}%</span></div>`).join('') +
      '<p class="cy-note">Cloudflare Radar. These slow websites down for a while. They don’t touch the power grid or steal data.</p>') : '',
    no.length ? sec('net', 'wifi', 'n', 'Internet outages', 'And their causes · 4 weeks', N(no.length),
      all(no.map(i => ({a: pcCap(i.cause || 'unknown') + (i.cc ? ' · ' + i.cc : ''), b: i.detail || '', tag: i.end ? [ago(i.time), 'n'] : ['ongoing', 'y']})), '')) : ''].join('');
  const fl = CYCHIPS.map(([k, n]) => `<button class="${k === PCY.f ? 'on' : ''}" data-cyf="${k}">${esc(n)} <em>${C.claims.filter(F[k]).length}</em></button>`).join('');
  if (document.activeElement && document.activeElement.id === 'pcyq') return;   // don't redraw under someone typing a search
  const html = `<div class="cyr-head"><div class="cyr-t">Cyber report</div><p>Everything Kore tracks. When hackers say they broke in, that’s their word, not proof.</p></div>
    <div class="lv-seg">${[['us', 'US'], ['world', 'World']].map(([k, n]) => `<button data-cyreg="${k}" class="${S === k ? 'on' : ''}">${n}</button>`).join('')}</div>
    <div class="lv-card cy-v2">${cyVerdict(C.verdict)}<div class="cy-st">${C.stats.map(([n, l], k) => `<div><b class="${k === 3 && n ? 'w' : ''}">${pfN(n)}</b><span>${l}</span></div>`).join('')}</div></div>
    <h3 class="lv-h">Hackers say they broke in <small id="pcyn"></small></h3>
    <div class="lv-card cy-claims"><label class="cy-q"><svg class="pi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg><input id="pcyq" type="search" placeholder="Search a company, city or gang" value="${esc(PCY.q)}" autocomplete="off"></label>
      <div class="cy-chips">${fl}</div><div id="pcyl"></div></div>
    <h3 class="lv-h">More</h3><div class="lv-card">${more}</div>
    <p class="lv-src">CISA · ransomware trackers · news reports${dd.length ? ' · Cloudflare Radar' : ''}${no.length ? ' · IODA' : ''}</p>`;
  if (html === PCY.html && !PCY.open && el.firstChild) return;   // nothing changed: keep the page as it is
  PCY.html = html; el.innerHTML = html;
  pcClaims(C.claims, F);
  if (PCY.open) { const t = $('#pcs-' + PCY.open); PCY.open = ''; if (t) setTimeout(() => t.scrollIntoView({block: 'start', behavior: 'smooth'}), 60); }
}
function pcClaims(claims, F) {
  const q = PCY.q.toLowerCase(), list = claims.filter(F[PCY.f] || (() => 1)).filter(i => !q || ((i.title || '') + ' ' + (i.victim || '') + ' ' + (i.group || '') + ' ' + (i.detail || '')).toLowerCase().includes(q)).sort(byNew);
  const n = 12 + PCY.more * 20, place = KZP.stName || KZP.country || 'your area';
  const L = $('#pcyl'); if (!L) return;
  $('#pcyn').textContent = `${pfN(list.length)}${PCY.f === 'all' && !q ? ' · 30 days' : ' match'}`;
  L.innerHTML = list.length ? list.slice(0, n).map(i => pcItem({a: i.victim || i.title, b: `${i.group || ''}${i.sector ? ' · ' + i.sector : ''} · ${ago(i.time)}${i.deadline ? ' · deadline ' + dshort(i.deadline) : ''}`,
      tag: i.fl ? [place, 'y'] : i.infra ? [pcInfra(i), 'y'] : i.leaked ? ['Leaked', 'r'] : i.cc && i.cc !== 'US' ? [i.cc, 'n'] : null, x: i.detail || ''})).join('') +
    (list.length > n ? `<button class="cy-more" data-cymore="1">Show more (${pfN(list.length - n)} left) ›</button>` : '') : '<p class="cy-empty">No claims match.</p>';
}
if (PREM) {
  document.documentElement.classList.add('kzmine');
  if (!KZP.mine) document.documentElement.classList.add('kzeddie');
  TITLES.cyber = 'Cyber';
  if (typeof ND === 'object' && ND) delete ND.cyber;   // the web report replaces the native Cyber screen here
  const _dc = drawCyber;
  drawCyber = function () { try { _dc.apply(this, arguments); } catch (e) { console.error(e); } try { drawCyRep(); } catch (e) { console.error(e); } };
  const reF = () => drawCyRep();
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-cyall]');
    if (a && e.target.closest('#plive')) { e.stopPropagation(); PCY.open = a.dataset.cyall === '1' ? '' : a.dataset.cyall; PCY.more = 0; pgo('cyber'); setTimeout(reF, 30); return; }
    const p = e.target.closest('#pcyber'); if (!p) return;
    if (e.target.closest('a')) return;
    const r = e.target.closest('[data-cyreg]'); if (r) { CYREG = localStorage.kzCyReg = r.dataset.cyreg; reF(); return; }
    const f = e.target.closest('[data-cyf]'); if (f) { PCY.f = f.dataset.cyf; PCY.more = 0; reF(); return; }
    if (e.target.closest('[data-cymore]')) { PCY.more++; PCY.html = ''; reF(); return; }
    const o = e.target.closest('[data-open]'); if (o) { const k = o.dataset.open; OPEN.has(k) ? OPEN.delete(k) : OPEN.add(k);
      o.classList.toggle('open'); const d = o.nextElementSibling; if (d) d.classList.toggle('open'); return; }
  }, true);
  // tap a claim or attack to see its details (Live feed and report)
  document.addEventListener('click', e => { const x = e.target.closest('[data-cyx]'); if (!x || e.target.closest('a')) return; x.classList.toggle('show'); });
  document.addEventListener('input', e => { if (e.target.id !== 'pcyq') return; PCY.q = e.target.value; PCY.more = 0;
    const S = CYREG === 'world' ? 'world' : 'us', C = cyLive(S);
    pcClaims(C.claims, {all: () => 1, infra: i => i.infra, gov: i => /government|defen/i.test(i.sector || ''), health: i => /health/i.test(i.sector || ''), fl: i => i.fl, dl: i => i.deadline, leaked: i => i.leaked}); });
}

/* 12/19: compact Cyber rows in the Live feed: one line per row, one line per item */
const pcShort = t => { if (!t) return ''; const m = (Date.now() - t) / 6e4; return m < 60 ? Math.max(1, Math.round(m)) + 'm' : m < 2880 ? Math.round(m / 60) + 'h' : Math.round(m / 1440) + 'd'; };
const pcIn = k => { const h = (new Date(k) - Date.now()) / 36e5; return h < 0 ? 'passed' : h < 48 ? 'in ' + Math.max(1, Math.round(h)) + 'h' : 'in ' + Math.round(h / 24) + 'd'; };
function pcLine(x) {
  const c = x.tag ? x.tag[1] : 'n', when = x.k ? pcIn(x.k) : pcShort(x.t);
  const label = x.a + (x.tag && x.tag[1] !== 'n' && !/^(in |passed)/.test(x.tag[0]) && x.tag[0] !== (KZP.stName || KZP.country) ? ` (${x.tag[0].toLowerCase()})` : '');
  const more = [x.b, x.x].filter(Boolean).map(esc).join('<br>') + (x.url ? `<br><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Read the story ›</a>` : '');
  return `<div class="cy-ln" data-cyx="1"><i class="cd-${c}"></i><span>${esc(label)}</span><time>${esc(when)}</time>${more ? `<p class="cy-x">${more}</p>` : ''}</div>`;
}
function cyCRow(r, id) {
  const open = OPEN.has(id);
  return `<button class="cy-r ${open ? 'open' : ''}" data-open="${id}"><span class="lv-ic b-${r.bg}">${pi(r.ic)}</span><b>${esc(r.title)}</b>
    <span class="cy-rn">${r.dot ? '<i class="cd-y"></i>' : ''}${r.n != null ? pfN(r.n) : ''}</span>${pi('down', 'lv-ch')}</button>
    <div class="lv-det ${open ? 'open' : ''}"><div>${r.html}</div></div>`;
}

/* ========== 2026-12-19: premium Supplies + Power (Kore Zero Mobile only) ==========
   The web screens keep all their logic (add/edit drawers, To buy, Expiring, battery/generator/off);
   Mobile gets a new header on each and a restyle (phone.css "premium Supplies + Power"). Native screens are off here. */
if (PREM) {
  NT_SCREENS.delete('supplies'); NT_SCREENS.delete('power'); NT_SCREENS.delete('plan'); NT_SCREENS.delete('system'); NT_SCREENS.delete('more');
  const goalName = g => g === 14 ? '2 weeks' : g === 30 ? '1 month' : '3 months';
  const svgI = p => `<svg class="pi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${p}</svg>`;
  const FOOD = svgI('<path d="M7 3v8a2 2 0 0 0 4 0V3M9 11v10M17 3c-2 2-2 6 0 8v10"/>');
  const FUEL = svgI('<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M14 10h2a2 2 0 0 1 2 2v4a2 2 0 0 0 4 0V8l-3-3M7 7h4"/>');
  window.supPrem = function () {
    const main = $('#v-supplies main'); if (!main) return;
    let h = $('#psh'); if (!h) { h = document.createElement('section'); h.id = 'psh'; main.prepend(h); }
    const P = people(), G = sgoal(), days = supDays();
    const K = [['water', 'Water', pi('drop'), '#59b8ff'], ['food', 'Food', FOOD, '#5fd38d'], ['fuel', 'Fuel', FUEL, '#f0b84a']], counted = K.filter(([k]) => days[k] != null);
    const lim = counted.length ? Math.min(...counted.map(([k]) => days[k])) : null, first = counted.find(([k]) => days[k] === lim);
    const fill = lim == null ? 0 : Math.max(.04, Math.min(1, lim / G)), pct = Math.round(fill * 100);
    const st = lim == null ? 'n' : lim < G / 3 ? 'r' : lim < G ? 'y' : 'g';
    const none = !(INV && INV.items && INV.items.length);
    const why = lim == null ? (none ? `Add the water and food you have. Kore Zero works out how many days they last for ${P} ${P === 1 ? 'person' : 'people'}.`
        : 'Open a water or food item and fill in how much you use per day to count days.')
      : lim >= G ? `Every counted supply meets your ${goalName(G)} goal` : `${first[1]} runs out first · ${dayStr(G - lim)} more days to reach your goal`;
    const fresh = Date.now() - (PT.supAt || 0) < 1500;
    h.className = 'psh s-' + st + (fresh ? ' anim' : '');
    h.innerHTML = `<div class="psh-top"><div class="psh-k">${lim == null ? 'Ready at home' : 'Your home can last'}</div>
        <div class="psh-big">${lim == null ? `<div class="psh-n psh-n0"><b>${none ? 'Let’s count your days' : 'Almost there'}</b></div>` : `<div class="psh-n"><b>${dayStr(lim)}</b><span>days</span></div>`}
          <div class="psh-tank" style="--f:${pct}%"><i></i><i></i><b>${lim == null ? 'Add' : pct + '%'}</b></div></div>
        <div class="psh-why">${esc(why)}</div>
        <div class="psh-who"><span class="psh-chip"><button data-pp="-1" aria-label="Fewer people">−</button><b>${P} ${P === 1 ? 'person' : 'people'}</b><button data-pp="1" aria-label="More people">+</button></span>
          <button class="psh-chip psh-goal" data-pgoal="1">Goal ${goalName(G)}${svgI('<path d="m6 9 6 6 6-6"/>')}</button></div></div>
      <div class="psh-bars">${K.map(([k, n, ic, col], j) => { const d = days[k];
        return `<div class="psh-bar"><div class="h"><b><i style="color:${col}">${ic}</i>${n}</b><span>${d == null ? 'Not counted' : dayStr(d) + ' days'}</span></div>
          <div class="trk"><i style="width:${d == null ? 0 : Math.min(100, d / G / 1.25 * 100)}%;background:${col};animation-delay:${j * .12}s"></i><u style="left:${100 / 1.25}%"></u></div></div>`; }).join('')}
        <div class="psh-gl">The line is your ${goalName(G)} goal</div></div>`;
    // a brand-new list: no lone "All 0" chip above the "Nothing added yet" note
    if (none) $$('#spane .s2-chips').forEach(c => c.remove());
    // − and + right on each item (Have list)
    $$('#spane .s2-row[data-id]').forEach(el => { const q = el.querySelector('.q'); if (!q || el.querySelector('.pm')) return;
      const i = INV.items.find(x => x.id == el.dataset.id); if (!i) return;
      let n = +i.qty, t = null;
      const step = d => { n = Math.max(0, n + d); q.querySelector('b').textContent = n.toLocaleString(); clearTimeout(t);
        t = setTimeout(async () => { await api('/api/inventory', {row:{...i, qty:n}}); loadSupplies(); }, 900); };
      const mk = (txt, d) => { const b = document.createElement('button'); b.className = 'pm'; b.type = 'button'; b.textContent = txt;
        b.setAttribute('aria-label', d < 0 ? 'Used one' : 'Added one'); b.onclick = ev => { ev.stopPropagation(); step(d); }; return b; };
      q.before(mk('−', -1)); q.after(mk('+', 1)); q.onclick = ev => ev.stopPropagation(); });
  };
  const _ds = drawSupplies;
  drawSupplies = function () { _ds.apply(this, arguments); try { supPrem(); } catch (e) { console.error(e); } };
  document.addEventListener('click', e => {
    const h = e.target.closest('#psh'); if (!h) return;
    const p = e.target.closest('[data-pp]'); if (p) { $(+p.dataset.pp < 0 ? '#ppl-dn' : '#ppl-up').click(); return; }
    if (e.target.closest('[data-pgoal]')) { const g = sgoal(), nx = g === 14 ? 30 : g === 30 ? 90 : 14; const b = $(`#sgoal button[data-g="${nx}"]`); if (b) b.click(); }
  });

  window.powPrem = function () {
    const main = $('#v-power main'); if (!main) return;
    let h = $('#pph'); if (!h) { h = document.createElement('section'); h.id = 'pph'; main.prepend(h); }
    const m = powerMath(), noSun = m.usable && m.need ? m.usable / m.need : null;
    const d = !m.cap ? null : noSun;   // the ring shows the no-sun days: never more than the battery alone gives
    const hrs = d != null && d !== Infinity && d < 1, dTxt = d == null ? '—' : d === Infinity ? '∞' : hrs ? String(Math.max(1, Math.round(d * 24))) : d >= 10 ? String(Math.round(d)) : String(Math.round(d * 10) / 10);
    const frac = (m.cap && !m.need) ? 1 : d == null ? 0 : d === Infinity ? 1 : Math.min(1, d / 7), C = 2 * Math.PI * 64;
    const ph = $('#phero'); let big = ph && ph.querySelector('.big') ? ph.querySelector('.big').textContent : '', why = ph && ph.querySelector('.why') ? ph.querySelector('.why').textContent : '';
    big = big.replace(/(\d+ hours) days?/g, '$1'); why = why.replace(/(\d+ hours) days?/g, '$1');
    if (m.cap && !m.need) { big = 'Now add what it runs'; why = 'Add the things you would keep on, like the fridge, lights and phones, to see how long it lasts.'; }
    const ready = m.cap && !m.need;
    const fresh = Date.now() - (PT.powAt || 0) < 1500, n = v => Math.round(v).toLocaleString();
    const grid = clockStart() ? ['Power out', 'r'] : ['Grid on', 'g'];
    h.className = 'pph' + (fresh ? ' anim' : '');
    h.innerHTML = `<span class="pph-grid t-${grid[1]}">${grid[0]}</span>
      <div class="pph-ring"><svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="64" class="tr"/><circle cx="75" cy="75" r="64" class="v" style="stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C * (1 - frac)).toFixed(1)}"/></svg>
        <div class="c"><b${ready ? ' class="sm"' : ''}>${ready ? fmtWh(m.cap) : dTxt}</b><span>${ready ? 'stored' : d == null ? 'add a battery' : hrs ? 'hours, no sun' : 'days, no sun'}</span></div></div>
      <div class="pph-msg">${esc(big)}<small>${esc(why)}</small></div>
      <div class="pph-flow"><div><i class="s">${pi('sun')}</i><b>${n(m.solar)}</b><small>Wh sun a day</small></div><span class="ln"></span>
        <div><i class="b">${pi('bolt')}</i><b>${n(m.cap)}</b><small>Wh stored</small></div><span class="ln"></span>
        <div><i class="h">${pi('home')}</i><b>${n(m.need)}</b><small>Wh used a day</small></div></div>`;
    // nothing yet: the battery comes first, so its button leads; no row of zeros
    const empty = !m.cap && !m.need && !m.solar;
    h.classList.toggle('pph-empty', empty);
    if (!m.cap) { const c = h.querySelector('.pph-ring .c b'); if (c) c.innerHTML = pi('bolt'); }
    const ar = $('#v-power .p2-addrow'), sb = ar && ar.querySelector('[data-add="source"]');
    if (ar && sb) { ar.classList.toggle('nobat', !m.cap); sb.textContent = m.cap ? '+ Power source' : '+ Add your battery'; }
  };
  const _dp = drawPower;
  drawPower = function () { _dp.apply(this, arguments); try { powPrem(); } catch (e) { console.error(e); } };
  $('#tabs').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v === 'supplies') { PT.supAt = Date.now(); setTimeout(() => { try { supPrem(); } catch (e) {} }, 0); }
    if (b.dataset.v === 'power') { PT.powAt = Date.now(); setTimeout(() => { try { powPrem(); } catch (e) {} }, 0); } });
}

/* ========== 2026-12-19: premium Plan, Library, Trends, System, More (Kore Zero Mobile only) ==========
   Same data and buttons as before; each screen gets a new top section and a restyle (phone.css "premium rest"). */
if (PREM) {
  const heroIn = (view, id) => { const m = $('#v-' + view + ' main'); if (!m) return null;
    let h = $('#' + id); if (!h) { h = document.createElement('section'); h.id = id; m.prepend(h); } return h; };
  const ringSvg = (frac, cls) => { const C = 2 * Math.PI * 52;
    return `<svg viewBox="0 0 120 120" class="pxr ${cls || ''}"><circle cx="60" cy="60" r="52" class="tr"/><circle cx="60" cy="60" r="52" class="v" style="stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C * (1 - Math.max(0, Math.min(1, frac)))).toFixed(1)}"/></svg>`; };

  /* ---- More: big tiles, the binder as a paper card, System as a row ---- */
  drawMore = function () {
    const get = k => MORE.find(m => m[0] === k), tiles = ['watch', 'library', 'plan', 'trends'].map(get).filter(Boolean);
    const sys = get('system'), bind = (!KZP.mine || NATIVE) && get('binder'), ask = (!KZP.mine || NATIVE) && get('ask');
    const T = {watch: 'Live feed', library: 'Library', plan: 'Plan', trends: 'Trends'};
    const S = {watch: 'What’s happening near you', library: 'Manuals that work offline', plan: 'Outage clock and family plan', trends: 'Is anything unusual?'};
    $('#more').innerHTML = `<h1 class="ph1">More</h1>
      <div class="pmt">${tiles.map(([v, n, d, c]) => `<button class="pmt-t" data-go="${v}" style="--c:${c}"><span class="pic">${svg(v)}</span><b>${T[v] || n}</b><small>${S[v] || d}</small></button>`).join('')}</div>
      ${bind ? `<button class="pmb" data-go="binder"><span class="pmb-pg"><i></i><i></i><i></i><i></i><i></i></span><span class="ptx"><b>Emergency binder</b><small>Your plan on paper. Print it now and keep it with your supplies.</small></span>${svg('chev', 'pchev')}</button>` : ''}
      ${ask ? `<div class="plist"><button class="prow" data-go="ask"><span class="pic" style="--c:${ask[3]}">${svg('ask')}</span><span class="ptx"><b>Ask Kore</b><small>${KZP.mine ? 'Checked emergency steps, right on this phone' : 'Questions to the AI on your Mac'}</small></span>${svg('chev', 'pchev')}</button></div>` : ''}
      ${sys ? `<div class="plist"><button class="prow" data-go="system"><span class="pic" style="--c:${sys[3]}">${svg('system')}</span><span class="ptx"><b>System</b><small>Your home, data sources, credits</small></span>${svg('chev', 'pchev')}</button></div>` : ''}
      <p class="pfoot">${KZP.mine ? 'Kore Zero Mobile · working on its own' : 'Kore Zero · connected to your Mac'}</p>`;
  };
  if (PCUR === 'more') try { drawMore(); } catch (e) {}

  /* ---- Plan: the outage clock becomes the top section ---- */
  const planPrem = () => {
    const m = $('#v-plan main'), clk = $('#pl-clock'); if (!m || !clk) return;
    if (m.firstElementChild !== clk) m.prepend(clk);
  };
  const _dpl = drawPlan;
  drawPlan = function () { _dpl.apply(this, arguments); try { planPrem(); } catch (e) {} };
  planPrem();
  // a quick test of the clock reads "under a minute", not "0 min"
  const oc = $('#oclock'); if (oc) new MutationObserver(() => { const w = document.createTreeWalker(oc, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) if (/(^|\s)0 min\b/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/(^|\s)0 min\b/, '$1under a minute'); }).observe(oc, {childList: true, subtree: true});

  /* ---- Library: green top section with what is saved ---- */
  const libPrem = () => {
    const h = heroIn('library', 'plib'); if (!h || !LIB.cat || LIB.cat.missing) return;
    const c = LIB.cat, pages = c.docs.reduce((a, d) => a + (d.pages || 0), 0), z = c.zims.length;
    h.className = 'pxh pxh-lib';
    h.innerHTML = `<div class="pxh-badge">${pi('check')}<span>${KZP.mine ? 'Saved on this phone' : 'Saved on your Mac'}</span></div>
      <div class="pxh-t">Your survival library</div>
      <div class="pxh-s">${c.docs.length} manuals · ${pages.toLocaleString()} pages${z ? ` · ${z} encyclopedias` : ''}. Works with no internet.</div>`;
    document.documentElement.classList.toggle('kz-nozim', !z);
  };
  const _dl = drawLibrary;
  drawLibrary = async function () { const r = await _dl.apply(this, arguments); try { libPrem(); } catch (e) {} return r; };

  /* ---- Trends: a summary on top ---- */
  const trPrem = () => {
    const h = heroIn('trends', 'ptrh'); if (!h) return;
    const all = $$('#trgrid .trc'), hot = $$('#trgrid .trc.hi');
    const hn = hot.length, n = all.length;
    h.className = 'pxh pxh-tr ' + (hn ? 'hot' : 'calm');
    h.innerHTML = `<div class="pxh-t">${!n ? 'Building history' : hn ? `${hn} above normal` : 'Everything is normal'}</div>
      <div class="pxh-s">${!n ? 'Kore records the numbers it watches every few minutes. Charts fill in over a day or two.' : hn ? `${hn} of ${n} ${hn === 1 ? 'is' : 'are'} well above the usual level. The rest look normal.` : `All ${n} measures are near their usual level.`}</div>
      <svg class="pxh-spark" viewBox="0 0 300 60" preserveAspectRatio="none"><path class="nl" d="M0 38H300"/><path class="ln" d="M0 42 L30 40 L60 44 L90 36 L120 39 L150 34 L180 41 L210 37 L240 ${hn ? 14 : 36} L270 ${hn ? 20 : 39} L300 ${hn ? 10 : 37}"/></svg>`;
    const seg = $('#trdays'); if (seg && seg.parentElement !== h) h.appendChild(seg);
  };
  if (typeof drawTrends === 'function') { const _dt = drawTrends;
    drawTrends = async function () { const r = await _dt.apply(this, arguments); try { trPrem(); } catch (e) {} return r; }; }

  /* ---- System: a health ring on top ---- */
  const sysPrem = () => {
    const h = heroIn('system', 'psyh'); if (!h || !HEALTH) return;
    const C = HEALTH.checks, ok = C.filter(x => x.st !== 'bad' && x.st !== 'warn').length, bad = C.filter(x => x.st === 'bad').length, warn = C.filter(x => x.st === 'warn').length;
    const lvl = bad ? 'r' : warn ? 'y' : 'g', sh = $('#syhero');
    h.className = 'pxh pxh-sys s-' + lvl;
    h.innerHTML = `<div class="pxh-ring">${ringSvg(C.length ? ok / C.length : 0)}<div class="c"><b>${ok}</b><span>of ${C.length}</span></div></div>
      <div class="pxh-t">${esc(sh && sh.querySelector('b') ? sh.querySelector('b').textContent : '')}</div>
      <div class="pxh-s">${esc(sh && sh.querySelector('span') ? sh.querySelector('span').textContent : '')}</div>`;
    const btns = $('#v-system .sy-btns'); if (btns && btns.parentElement !== h) h.appendChild(btns);
  };
  const _sv = systemView;
  systemView = async function () { const r = await _sv.apply(this, arguments); try { sysPrem(); } catch (e) {} return r; };
}
if (PREM) document.addEventListener('click', e => { const s = e.target.closest('#systems .sys'); if (s) s.classList.toggle('open'); });

/* ---------- Mobile: back up and restore your data (System screen) ---------- */
if (PREM && NATIVE && KZP.mine) {
  const bkCard = () => {
    const h = $('#psyh'); if (!h) return;
    let c = $('#pbk');
    if (!c) {
      c = document.createElement('section'); c.id = 'pbk'; c.className = 'pbk';
      c.innerHTML = `<h3>Your data</h3>
        <p>Your supplies, power, plan and house map are kept on this phone and go into your iPhone's iCloud Backup when it's on.</p>
        <p>To move them to a new phone without iCloud, save a backup file and open it there.</p>
        <div class="pbk-b"><button type="button" data-bk="backup">Save a backup file</button><button type="button" data-bk="restore">Restore from a file</button></div>`;
    }
    if (c.previousElementSibling !== h) h.after(c);
  };
  const _sv2 = systemView;
  systemView = async function () { const r = await _sv2.apply(this, arguments); try { bkCard(); } catch (e) {} return r; };
  document.addEventListener('click', e => { const b = e.target.closest('[data-bk]'); if (b) toNative({type: b.dataset.bk}); });
}

/* ---------- Mobile: when the internet drops or comes back, Today says so right away ---------- */
if (PREM) { const _ps = pollStatus;
  pollStatus = async function () { const was = ST.online; const r = await _ps.apply(this, arguments);
    if (was !== ST.online) { try { drawToday(); } catch (e) {} } return r; }; }

// photo boxes: in the iPhone app, the app opens Take Photo / Choose from Library itself (KorePhoto.swift) — the page's
// own file picker opened slowly or not at all on some taps. The box answers the tap right away either way.
if (PHONE.matches) {
  const boxes = [...document.querySelectorAll('.photo-pick')];
  let cur = null, t = 0;
  const back = () => { clearTimeout(t); boxes.forEach(lb => { lb.classList.remove('opening'); const sm = lb.querySelector('small'); if (sm && sm.dataset.hint) sm.textContent = sm.dataset.hint; }); };
  boxes.forEach(lb => {
    const sm = lb.querySelector('small'), inp = lb.querySelector('input[type=file]'); sm.dataset.hint = sm.textContent;
    lb.addEventListener('click', e => {
      const nat = window.KZ_PHOTO && typeof toNative === 'function';
      if (nat || lb.classList.contains('opening')) e.preventDefault();   // the app's picker, or already opening: no second picker
      if (lb.classList.contains('opening')) return;
      cur = lb; lb.classList.add('opening'); sm.textContent = 'Opening your photos…'; t = setTimeout(back, nat ? 60000 : 6000);
      if (nat) toNative({type: 'photo'});
    });
    inp.addEventListener('change', back); inp.addEventListener('cancel', back);
  });
  if (!window.KZ_PHOTO) window.addEventListener('focus', () => setTimeout(back, 400));
  // the picture from the app: base64 JPEG, or null when cancelled
  window.kzPhoto = async b64 => {
    const lb = cur; back(); cur = null; if (!b64 || !lb) return;
    const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    const file = new File([u], 'photo.jpg', {type: 'image/jpeg'});
    if (lb.querySelector('#pphoto-in')) takePhoto(file);
    else if (lb.querySelector('#iphoto-in')) { iPhoto = await shrink(file); $('#iphoto').innerHTML = `<img src="${URL.createObjectURL(iPhoto)}">`; }
  };
}
