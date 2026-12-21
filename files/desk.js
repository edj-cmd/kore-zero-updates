/* 2026-12-20: the Mac's new Today screen (desktop only; the phone has its own Today in phone.js).
   Today = the Watch map in the middle, with "you, right now" on the left (sky, the alert and its steps, ready at home)
   and "what's happening" on the right (live feed, next 24 hours, power). The Map tab is the old Watch screen, unchanged.
   Also: an "Ask Kore anything" box with a mic in the top bar. Uses the helpers in app.js and phone.js. */
(() => {
if (PHONE.matches) return;
const H = document.documentElement, DK = {scope: localStorage.kzDeskScope || 'near'};
H.classList.add('kzdesk');

/* ---------- top bar: Today first, Watch is now "Map", and the Ask box ---------- */
const tabs = $('#tabs'), tToday = tabs.querySelector('[data-v=today]'), tWatch = tabs.querySelector('[data-v=watch]');
tToday.classList.remove('phone-only'); tWatch.textContent = 'Map';
const box = document.createElement('form'); box.id = 'dask'; box.className = 'dask'; box.autocomplete = 'off';
box.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z"/></svg>
  <input id="daskq" placeholder="Ask Kore anything…" aria-label="Ask Kore anything" spellcheck="false">
  <button type="button" id="daskmic" title="Talk to Kore" aria-label="Talk to Kore"><svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/></svg></button>`;
$('.top .status').before(box);
const toAsk = () => tabs.querySelector('[data-v=ask]').click();
box.onsubmit = e => { e.preventDefault(); const q = $('#daskq').value.trim(); if (!q) return; $('#daskq').value = '';
  toAsk(); setTimeout(() => { $('#q').value = q; $('#ask').requestSubmit(); }, 80); };
$('#daskmic').onclick = () => { toAsk(); setTimeout(() => { const t = $('#talk'); if (t) t.click(); }, 150); };

/* ---------- Today on/off: the Watch view with new side columns ---------- */
const rail = $('#v-watch .rail'), side = $('#v-watch .side');
const L = document.createElement('div'); L.id = 'dleft'; rail.prepend(L);
const R = document.createElement('div'); R.id = 'dright'; side.prepend(R);
function setToday(on) {
  H.classList.toggle('dtoday', on);
  if (on) { $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-watch')); document.body.classList.remove('mapview'); draw(); }
  if (typeof map !== 'undefined' && map) setTimeout(() => map.resize(), 60);
}
tabs.addEventListener('click', e => { const b = e.target.closest('button[data-v]'); if (b) setToday(b.dataset.v === 'today'); });

/* ---------- drawing ---------- */
const E = s => esc(String(s == null ? '' : s));
function sky(W) {
  const kind = W ? wxKind(W.code) : 'clear', day = W ? W.day : (new Date().getHours() > 6 && new Date().getHours() < 18);
  const near = SNAP.items.filter(KZP.isNearPower).reduce((s, i) => s + (i.out || 0), 0), pOut = clockStart();
  const stars = !day && kind !== 'rain' && kind !== 'storm' ? [12, 30, 48, 62, 20, 55, 72, 38, 84].map((x, k) => `<i class="st" style="left:${x}%;top:${[20, 12, 28, 10, 45, 50, 62, 40, 22][k]}%"></i>`).join('') : '';
  const orb = kind === 'clear' || (kind === 'cloud' && W && W.code <= 2) ? `<i class="orb ${day ? 'sun' : 'moon'}"></i>` : '';
  return `<section class="dsky k-${kind} ${day ? 'day' : 'night'}">${stars}${orb}
    <div class="r1"><span>${E(KZP.town)}</span><span>${new Date().toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'})}</span></div>
    ${W ? `<div class="t">${W.temp}°</div><div class="c">${wxWord(W.code)} · ${hello()}</div>` : `<div class="t sm">${hello()}</div><div class="c">${ST.online ? 'Getting the weather…' : 'Weather shows when you’re online'}</div>`}
    <div class="s"><span class="${pOut || near ? 'y' : 'g'}">${pi('bolt')} ${pOut ? 'Power out' : near ? pfN(near) + ' out nearby' : 'Power on'}</span>
      <span class="${ST.online ? 'g' : 'y'}">${pi('wifi')} ${ST.online ? 'Online' : 'Offline'}</span></div></section>`;
}
function alertCard(N, lvl) {
  if (!(lvl > 0 && N)) return `<div class="dcard dclear">${pi('check')}<span><b>All clear near home</b><em>${ST.online ? 'No warnings. Power and internet are normal.' : 'No internet right now. Showing the last update.'}</em></span></div>`;
  return `<div class="dalert l${lvl}"><div class="ic">${pi('alert')}</div><div class="tx"><b>${E(N.title)}</b><em>${lvl >= 2 ? 'In effect for your area' : 'For your area'}</em></div>
    <div class="steps">${N.steps.map((s, k) => `<span><i>${k + 1}</i>${E(s.text)}</span>`).join('')}</div>
    ${N.act ? `<button class="go" data-dgo="${E(N.act.go)}">${E(N.act.label)} ›</button>` : ''}</div>`;
}
function ready(D) {
  const G = sgoal(), sd = supDays(), pm = D.pm, pd = pm && pm.usable ? pm.days : null;
  const plannedOnly = pm && pm.src.filter(d => STORE.includes(d.type) && d.type !== 'bank').every(planned) && pm.src.some(d => STORE.includes(d.type) && d.type !== 'bank');
  const frac = v => v == null ? 0 : Math.max(0, Math.min(1, v / G)), dtxt = v => v == null ? 'Add' : v < 1 ? '<1 d' : Math.floor(v) + ' d';
  const Rg = [['Water', sd.water, '#59b8ff', 35, 'supplies'], ['Food', sd.food, '#5fd38d', 47.5, 'supplies'], ['Power', plannedOnly ? null : pd, '#f0b84a', 60, 'power']];
  const ring = ([, v, col, r]) => { const C = 2 * Math.PI * r, f = frac(v);
    return `<circle cx="66" cy="66" r="${r}" stroke="${col}" opacity=".16"/><circle cx="66" cy="66" r="${r}" stroke="${col}" ${f <= 0 ? 'opacity="0"' : ''} stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - f)).toFixed(1)}"/>`; };
  const coreV = [sd.water, sd.food].filter(v => v != null), lim = coreV.length ? Math.min(...coreV) : null, big = lim == null ? '—' : lim >= 100 ? '99+' : lim < 1 ? '<1' : String(Math.floor(lim));
  const low = [['Water', sd.water, 'water'], ['Food', sd.food, 'food']].filter(x => x[1] != null).sort((a, b) => a[1] - b[1])[0];
  let lowLine;
  if (!INV.items.length) lowLine = `Add your water and food to see how long they last. <b>Add ›</b>`;
  else if (low && low[1] < G) { const its = INV.items.filter(i => i.category === low[2] && ipd(i) > 0), per = its.reduce((s, i) => s + ipd(i), 0), unit = (its[0] && its[0].unit) || '';
    const need = Math.ceil((G - low[1]) * per); lowLine = `${low[0]} runs out first. <b>Add ${need && unit ? pfN(need) + ' ' + E(unit) : 'more'} ›</b>`; }
  else lowLine = `You’re set for your ${G}-day goal.`;
  return `<div class="dcard"><div class="dh"><b>Ready at home</b><small>${people()} ${people() === 1 ? 'person' : 'people'} · goal ${G >= 28 && G <= 31 ? '1 month' : G + ' days'}</small></div>
    <div class="dready"><svg viewBox="0 0 132 132"><g transform="rotate(-90 66 66)" fill="none" stroke-linecap="round" stroke-width="10.5">${Rg.slice().reverse().map(ring).join('')}</g>
      <text x="66" y="70" text-anchor="middle" class="rn">${lim == null ? 'Add' : big}</text><text x="66" y="88" text-anchor="middle" class="ru">${lim == null ? 'supplies' : 'days'}</text></svg>
      <div class="leg">${Rg.map(([n, v, col, , go]) => `<button data-dgo="${go}"><span><i style="background:${col}"></i>${n}</span><b class="${v == null ? 'add' : ''}">${n === 'Power' && plannedOnly ? 'Planned' : dtxt(v)}</b></button>`).join('')}</div></div>
    <button class="dlow" data-dgo="supplies">${lowLine}</button></div>`;
}
function live() {
  const S = PLV.scope; PLV.scope = DK.scope;
  let d = null; try { d = liveData(); } catch (e) { console.error(e); }
  PLV.scope = S; if (!d) return '';
  const BG = {y: '#3a2b10', p: '#1e1838', g: '#123322', r: '#3a1418', n: '#1d222b', b: '#10283d'};
  const rows = [...d.grid, d.wxRows[0]].map(r => `<div class="drow"><span class="ri" style="background:${BG[r.bg] || BG.n}">${pi(r.ic)}</span><span class="rt"><b>${E(r.title)}</b><small>${E(r.sub)}</small></span>
    ${r.n != null ? `<span class="n">${pfN(r.n)}</span>` : r.tag ? `<span class="tag t-${r.tag[1]}">${E(r.tag[0])}</span>` : ''}</div>`);
  const v = d.cy && d.cy.verdict; if (v) rows.push(`<div class="drow" data-dgo="cyber"><span class="ri" style="background:${BG[v.st === 'r' ? 'r' : v.st === 'y' ? 'y' : 'g']}">${pi(v.st === 'g' ? 'check' : 'shield')}</span><span class="rt"><b>${E(v.t)}</b><small>${E(v.s)}</small></span><span class="chev">›</span></div>`);
  return `<div class="dcard"><div class="dh"><b>${E(d.head)}</b><small>${SNAP.generated ? 'updated ' + ago(SNAP.generated) : ''}</small></div>
    <div class="dseg">${[['near', 'Near me'], ['us', 'US'], ['world', 'World']].map(([k, n]) => `<button data-dscope="${k}" class="${DK.scope === k ? 'on' : ''}">${n}</button>`).join('')}</div>${rows.join('')}</div>`;
}
function next24(W) {
  if (!W || !W.hours.length) return '';
  const slots = [], best = W.hours.slice(1, 25).filter(h => h.day).sort((a, b) => b.sun - a.sun)[0];
  W.hours.forEach((h, i) => { if (i % 4 === 0 && i < 24) slots.push({t: h.t, lab: i === 0 ? 'Now' : hr(h.t), ic: wxKind(h.code) === 'clear' ? (h.day ? 'sun' : 'moon') : wxKind(h.code), v: wxKind(h.code) === 'storm' ? 'Storm' : h.temp + '°'}); });
  if (best && best.sun > 150) slots.push({t: best.t, lab: hr(best.t), ic: 'solar', v: 'Best sun', c: 'solar'});
  for (const e of W.ev) slots.push({t: e.t, lab: hr(e.t), ic: e.k, v: e.k === 'sunrise' ? 'Sunrise' : 'Sunset'});
  slots.sort((a, b) => a.t - b.t);
  return `<div class="dcard"><div class="dh"><b>Next 24 hours</b><small>${W.stale ? 'saved forecast' : E(KZP.town)}</small></div>
    <div class="dtl">${slots.map(s => `<div class="${s.c ? 'c-' + s.c : ''}"><small>${s.lab}</small>${pi(s.ic)}<span>${s.v}</span></div>`).join('')}</div></div>`;
}
function power(D) {
  const m = D.pm; if (!m || !m.cap) return `<div class="dcard" data-dgo="power"><div class="dh"><b>Power</b></div><p class="dp">Add your battery or generator to see how long your power lasts.</p></div>`;
  const store = m.src.filter(d => STORE.includes(d.type) && d.type !== 'bank'), name = store.length ? store[0].name : 'Battery';
  const noSun = m.days, dd = v => v == null ? '—' : v < 1 ? Math.max(1, Math.round(v * 24)) + ' hours' : (Math.round(v * 10) / 10) + ' days';
  const cover = m.need ? Math.min(100, Math.round(m.solar / m.need * 100)) : 0;
  return `<div class="dcard" data-dgo="power"><div class="dh"><b>Power</b><small>${E(name)}${m.solarW ? ' + ' + pfN(m.solarW) + ' W solar' : ''}</small></div>
    <div class="dpw"><b>${noSun == null ? 'Add loads' : dd(noSun)}</b><span>${noSun == null ? 'to see how long it lasts' : 'with no sun'}${m.sunDays != null ? `<small>About ${dd(m.sunDays)} with full sun</small>` : m.solar >= m.need && m.need ? '<small>Full sun can refill it each day</small>' : ''}</span></div>
    ${m.solar ? `<div class="dbar"><i style="width:${cover}%"></i></div><small class="dfine">Solar covers about ${cover}% of a day’s use on a clear day</small>` : ''}</div>`;
}
let last = '';
function draw() {
  if (!H.classList.contains('dtoday')) return;
  let D, N = null; try { D = todayData(); } catch (e) { console.error(e); return; }
  try { N = nowCard(D); } catch (e) {}
  const W = wxNow(), lvl = N ? N.level : D.lvl;
  const l = sky(W) + alertCard(N, lvl) + ready(D), r = live() + next24(W) + power(D);
  if (l + r === last) return; last = l + r;
  L.innerHTML = l; R.innerHTML = r;
}
window.deskDraw = draw;
document.addEventListener('click', e => {
  const s = e.target.closest('[data-dscope]'); if (s) { DK.scope = localStorage.kzDeskScope = s.dataset.dscope; last = ''; draw(); return; }
  const g = e.target.closest('#dleft [data-dgo], #dright [data-dgo]'); if (g) { const b = tabs.querySelector(`[data-v="${g.dataset.dgo}"]`); if (b) b.click(); }
});
const _r = window.render;
if (typeof _r === 'function') window.render = function () { const x = _r.apply(this, arguments); try { draw(); } catch (e) {} return x; };
// start on Today
$$('#tabs button').forEach(x => x.classList.toggle('on', x === tToday));
setToday(true);
wxLoad(); setInterval(() => wxLoad(), 10 * 60e3);
setInterval(draw, 20000); setTimeout(draw, 1500); setTimeout(draw, 5000);
})();

/* ========== 12/20: Live feed tab on the Mac (like the phone): what's happening near you, power and internet,
   cyber, weather and hazards, and the newest events. Cyber's full report stays one click away. ========== */
(() => {
if (PHONE.matches) return;
const tabs = $('#tabs'), tCy = tabs.querySelector('[data-v=cyber]');
const LV = {scope: localStorage.kzDeskLive || 'near'};
// the tab, after Map; Cyber leaves the bar (it opens from the Live feed)
const tLive = document.createElement('button'); tLive.dataset.v = 'live'; tLive.textContent = 'Live feed';
tabs.querySelector('[data-v=watch]').after(tLive);
tCy.classList.add('desk-hide');
const view = document.createElement('section'); view.className = 'view'; view.id = 'v-live';
view.innerHTML = '<main class="dlive" id="dlive"></main>';
$('#v-watch').after(view);
// app.js wires its tab buttons once at load: this one switches views itself
tLive.onclick = () => {
  $$('#tabs button').forEach(x => x.classList.toggle('on', x === tLive));
  $$('.view').forEach(v => v.classList.toggle('on', v === view));
  document.documentElement.classList.toggle('dtoday', false);
  draw(true);
};
// a "back to Live feed" link on the Cyber screen
const cyMain = $('#v-cyber main');
if (cyMain) { const b = document.createElement('button'); b.className = 'dback'; b.textContent = '‹ Live feed'; b.onclick = () => tLive.click(); cyMain.prepend(b); }

const E = s => esc(String(s == null ? '' : s));
const BG = {y: '#3a2b10', p: '#1e1838', g: '#123322', r: '#3a1418', n: '#1d222b', b: '#10283d'};
const LAYER = {usalerts: 'Weather', alerts: 'Weather', euwarn: 'Weather', ukflood: 'Flood', power: 'Power', outages: 'Internet', quakes: 'Earthquake',
  cyclones: 'Tropical storm', fires: 'Fire', attacks: 'Cyber attack', ransomus: 'Ransomware', ransom: 'Ransomware', boilwater: 'Water',
  airports_live: 'Airports', air: 'Air quality', news: 'News'};
function rowsHtml(list) {
  return list.map(r => {
    const det = Array.isArray(r.det) ? r.det.slice(0, 3).map(([a, b]) => `<li><span>${E(a)}</span><b>${E(b)}</b></li>`).join('') : '';
    return `<div class="lrow"><span class="ri" style="background:${BG[r.bg] || BG.n}">${pi(r.ic)}</span><div class="lt"><b>${E(r.title)}</b><small>${E(r.sub)}</small>${det ? `<ul>${det}</ul>` : ''}</div>
      ${r.tag ? `<span class="tag t-${r.tag[1]}">${E(r.tag[0])}</span>` : r.n != null ? `<span class="n">${pfN(r.n)}</span>` : ''}</div>`;
  }).join('');
}
function events() {
  const S = LV.scope, A = (SNAP.items || []).filter(i => i.title && i.time);
  const keep = S === 'near' ? (i => KZP.isNearAlert(i) || KZP.isNearPower(i) || KZP.stateRx.test(i.title + ' ' + (i.detail || '')))
    : S === 'us' ? (i => i.cc === 'US' || i.layer === 'usalerts' || i.layer === 'power' || KZP.stateRx.test(i.title)) : (() => true);
  const seen = new Set();   // the same alert issued again shows once (the newest)
  return A.filter(keep).sort((a, b) => new Date(b.time) - new Date(a.time)).filter(i => { const k = (LAYER[i.layer] || i.layer) + '|' + i.title.trim().toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 40);
}
let last = '';
function draw(force) {
  if (!view.classList.contains('on')) return;
  const S = PLV.scope; PLV.scope = LV.scope;
  let V = null; try { V = liveData(); } catch (e) { console.error(e); }
  PLV.scope = S; if (!V) return;
  const cy = V.cy, ev = events(), vst = cy.verdict.st;
  const html = `<section class="lhero ${V.alarm ? 'warn' : ''}"><div><div class="llive"><i class="${ST.online ? 'on' : ''}"></i>${ST.online ? 'Live' : 'Offline · saved'}${SNAP.generated ? ' · updated ' + ago(SNAP.generated) : ''}</div>
      <h2>${E(V.head)}</h2><p>${E(V.sub)}</p></div>
      <div class="dseg">${[['near', 'Near me'], ['us', 'US'], ['world', 'World']].map(([k, n]) => `<button data-lv="${k}" class="${LV.scope === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="lpills">${V.pills.map(p => `<span><i class="d-${p.st}"></i>${E(p.t)}</span>`).join('')}</div></section>
    <div class="lgrid">
      <section class="dcard"><div class="dh"><b>Power and internet</b><small>last 24 h</small></div>${rowsHtml(V.grid)}</section>
      <section class="dcard"><div class="dh"><b>Cyber</b><small>${E(cy.scopeLbl)} · 30 days</small></div>
        <div class="lrow"><span class="ri" style="background:${BG[vst === 'r' ? 'r' : vst === 'y' ? 'y' : vst === 'n' ? 'n' : 'g']}">${pi(vst === 'g' ? 'check' : 'shield')}</span><div class="lt"><b>${E(cy.verdict.t)}</b><small>${E(cy.verdict.s)}</small></div></div>
        ${cy.rows.map(r => `<div class="lrow"><span class="ri" style="background:${BG[r.bg] || BG.n}">${pi(r.ic)}</span><div class="lt"><b>${E(r.title)}</b></div>${r.n != null ? `<span class="n">${pfN(r.n)}</span>` : ''}</div>`).join('')}
        <button class="lfull" data-cyfull="1">${pi('doc')} Full cyber report ›</button></section>
      <section class="dcard"><div class="dh"><b>Weather and hazards</b></div>${rowsHtml(V.wxRows)}</section>
    </div>
    <section class="dcard lev"><div class="dh"><b>Newest events</b><small>${ev.length ? ev.length + ' shown · ' + (LV.scope === 'near' ? 'near you' : LV.scope === 'us' ? 'United States' : 'world') : ''}</small></div>
      ${ev.length ? `<div class="evs">${ev.map(i => `<div class="ev"><span class="evk">${E(LAYER[i.layer] || i.layer)}</span><span class="evt">${E(i.title)}</span><span class="eva">${E(ago(i.time))}</span></div>`).join('')}</div>`
        : '<p class="dp">Nothing new here right now.</p>'}
      <button class="lfull" data-lvmap="1">${pi('radar')} See it on the map ›</button></section>
    <p class="lsrc">NWS · utility outage maps · IODA · CISA · ransomware trackers · USGS · news reports</p>`;
  if (!force && html === last) return; last = html;
  $('#dlive').innerHTML = html;
}
document.addEventListener('click', e => {
  if (!e.target.closest('#dlive')) return;
  const s = e.target.closest('[data-lv]'); if (s) { LV.scope = localStorage.kzDeskLive = s.dataset.lv; draw(true); return; }
  if (e.target.closest('[data-cyfull]')) { tCy.click(); return; }
  if (e.target.closest('[data-lvmap]')) tabs.querySelector('[data-v=watch]').click();
});
// the Today column's cyber row opens the Live feed now
document.addEventListener('click', e => { const g = e.target.closest('#dright [data-dgo="cyber"]'); if (g) { e.stopImmediatePropagation(); tLive.click(); } }, true);
const _r = window.render;
if (typeof _r === 'function') window.render = function () { const x = _r.apply(this, arguments); try { draw(); } catch (e) {} return x; };
setInterval(draw, 30000);
})();
