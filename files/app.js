/* Kore Zero command center. Offline first: everything degrades quietly when the internet is down. */
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const api = async (p, body) => { try { const r = await fetch(p, body ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)} : {cache:'no-store'}); return await r.json(); } catch (e) { return null; } };
const ago = t => { if (!t) return ''; const m = Math.round((Date.now() - new Date(t)) / 60000); if (isNaN(m)) return ''; if (m < 1) return 'just now'; if (m < 60) return m + ' min ago'; const h = Math.round(m / 60); return h < 48 ? h + ' h ago' : Math.round(h / 24) + ' d ago'; };
const HOME = {lon: KZP.lon, lat: KZP.lat};           // replaced by the spot you pick with "Set home"; stored on this Mac only, never sent anywhere
let homeMarker = null, pickingHome = false;
const FL = [-87.7, 24.3, -79.8, 31.1], FLPOLY = {type:'Polygon', coordinates:[[[FL[0],FL[1]],[FL[2],FL[1]],[FL[2],FL[3]],[FL[0],FL[3]],[FL[0],FL[1]]]]};
const LOCAL = /Volusia|Deltona|Lake, FL|Seminole|Orange, FL|Brevard|Flagler/i;
let ST = {online: true, tiles: {}}, SNAP = {items: [], sources: {}, risk: {}}, INFRA = null, AIR = {ac: []}, COUNTRIES = null, PLACES = null;
let region = KZP.mine && !KZP.us ? 'world' : 'us', period = 0, map, mapReady = false, base = 'night', mode = 'globe';
let LIGHT = localStorage.kzLight === '1';
document.body.classList.toggle('light', LIGHT);
if (LIGHT) base = 'map';

/* ---------------- layer catalogue ---------------- */
const GROUPS = [['local','Near home (offline)'],['cyber','Cyber & internet'],['infra','Infrastructure'],['haz','Weather & hazards'],['intel','Intelligence'],['live','Live imagery (online)']];
const L = {
  alerts:   {g:'haz', t:'e', name:KZP.us ? KZP.stName + ' weather alerts' : 'Weather warnings near home', sub:'NOAA / NWS', col:'#ffd34d', on:1},
  usalerts: {g:'haz', t:'e', name:'Severe weather, US', sub:'NOAA / NWS', col:'#ffb547', on:1},
  cyclones: {g:'haz', t:'e', name:'Tropical cyclones', sub:'NOAA NHC', col:'#ff5c7a', on:1},
  tsunami:  {g:'haz', t:'e', name:'Tsunami alerts', sub:'NOAA / NWS', col:'#35c9ff', on:1},
  quakes:   {g:'haz', t:'e', name:'Earthquakes', sub:'USGS, M4.5+', col:'#7ab8ff', on:1},
  fires:    {g:'haz', t:'e', name:'Active fires', sub:'NASA satellites, 2 days', col:'#ff7a45', on:1},
  hazards:  {g:'haz', t:'e', name:'Natural disasters', sub:'NASA EONET', col:'#f5a623', on:1},
  space:    {g:'haz', t:'e', name:'Space weather', sub:'NOAA SWPC (list only)', col:'#c77dff', on:1},
  outages:  {g:'cyber', t:'e', name:'Internet disruptions', sub:'IODA, countries and US states', col:'#e879f9', on:1},
  cyber:    {g:'cyber', t:'e', name:'Government cyber advisories', sub:'CISA, incl. industrial control (list)', col:'#a78bfa', on:1},
  ransom:   {g:'cyber', t:'e', name:'Ransomware claims', sub:'Unverified claims (list)', col:'#ff8a9a', on:1},
  ainews:   {g:'cyber', t:'e', name:'AI-driven attack news', sub:'Headlines, unverified (list)', col:'#f0abfc', on:1},
  gridnews: {g:'cyber', t:'e', name:'Attacks on utilities, news', sub:'Grid, water, pipelines; unverified (list)', col:'#fb923c', on:1},
  attacks:  {g:'cyber', t:'e', name:'Confirmed cyberattacks', sub:'Reported in the press (list)', col:'#f472b6', on:1},
  cybernews:{g:'cyber', t:'e', name:'Public systems hit, news', sub:'State, county, 911, payments (list)', col:'#c084fc', on:1},
  ransomus: {g:'cyber', t:'e', name:'US ransomware claims, 30 days', sub:'Full list on the Cyber tab', col:'#ff6b81', on:1, nofeed:1},
  ddos:     {g:'cyber', t:'e', name:'DDoS attack targets', sub:'Cloudflare Radar, share of attacks', col:'#f87171', on:1, nofeed:1},
  netoutages:{g:'cyber', t:'e', name:'Internet outages with causes', sub:'Cloudflare Radar, verified, 4 weeks', col:'#d946ef', on:1},
  statenews:{g:'cyber', t:'e', name:'State-backed hackers, news', sub:'Volt / Salt Typhoon, vendors (list)', col:'#ef4444', on:1},
  telecom:  {g:'infra', t:'e', name:'Phone and 911 outages, news', sub:'Carriers and 911 (list)', col:'#60a5fa', on:1},
  boilwater:{g:'infra', t:'e', name:'Boil-water notices near home', sub:'News, ' + KZP.area + ' (list)', col:'#22d3ee', on:1},
  power:    {g:'infra', t:'e', name:'Power outages', sub:'Yellow: weather nearby · Orange: no weather (no Duke)', col:'#fde047', on:1},
  airports_live:{g:'infra', t:'e', name:'Airport disruptions', sub:'FAA ground stops, delays', col:'#38bdf8', on:1},
  euwarn:   {g:'haz', t:'e', name:'Europe & UK warnings', sub:'MeteoAlarm, Environment Agency', col:'#fbbf24', on:1},
  air:      {g:'haz', t:'e', name:'Air quality', sub:'Modeled, major US cities', col:'#86efac', on:1},
  health:   {g:'intel', t:'e', name:'Disease outbreaks', sub:'World Health Organization', col:'#fb7185', on:1},
  news:     {g:'intel', t:'e', name:'News headlines', sub:'Google News, BBC (list only)', col:'#9fb3c8', on:1},
  risk:     {g:'intel', t:'x', name:'Country activity shading', sub:'From the events above', col:'#ff5c7a', on:0},
  cables:   {g:'infra', t:'i', name:'Submarine cables', sub:'TeleGeography', col:'#2ee6d6', on:1},
  plants:   {g:'infra', t:'i', name:'Power stations', sub:'WRI, colored by fuel', col:'#ffe066', on:0},
  pipelines:{g:'infra', t:'i', name:'Oil & gas pipelines', sub:'OpenStreetMap', col:'#ff9f43', on:0},
  refineries:{g:'infra', t:'i', name:'Oil refineries', sub:'OpenStreetMap', col:'#ff7043', on:0},
  airports: {g:'infra', t:'i', name:'Airports', sub:'OurAirports', col:'#7fdbca', on:0},
  aircraft: {g:'infra', t:'i', name:'Aircraft, live', sub:'OpenSky (online)', col:'#e8f6ff', on:0, online:1},
  hospital: {g:'local', t:'p', name:'Hospitals and ERs', sub:'OpenStreetMap, ' + (KZP.mine ? 'near home' : 'Central Florida'), col:'#ff5c7a', on:1},
  clinic:   {g:'local', t:'p', name:'Clinics and urgent care', sub:'OpenStreetMap', col:'#fb7185', on:0},
  pharmacy: {g:'local', t:'p', name:'Pharmacies', sub:'OpenStreetMap', col:'#4cc38a', on:1},
  fire:     {g:'local', t:'p', name:'Fire stations', sub:'OpenStreetMap', col:'#f97316', on:1},
  police:   {g:'local', t:'p', name:'Police', sub:'OpenStreetMap', col:'#60a5fa', on:0},
  shelter:  {g:'local', t:'p', name:'Shelters', sub:'OpenStreetMap; check county list before a storm', col:'#e8a33d', on:1},
  school:   {g:'local', t:'p', name:'Schools (often hurricane shelters)', sub:'OpenStreetMap', col:'#c4b5fd', on:0},
  water:    {g:'local', t:'p', name:'Drinking water taps', sub:'OpenStreetMap', col:'#38bdf8', on:1},
  gas:      {g:'local', t:'p', name:'Gas stations', sub:'OpenStreetMap', col:'#facc15', on:0},
  grocery:  {g:'local', t:'p', name:'Grocery and warehouse stores', sub:'OpenStreetMap', col:'#86efac', on:0},
  hardware: {g:'local', t:'p', name:'Hardware stores', sub:'OpenStreetMap', col:'#a3a3a3', on:0},
  radar:    {g:'live', t:'r', name:'Weather radar', sub:'NOAA NEXRAD, US', col:'#3ddc97', on:1, online:1},
  clouds:   {g:'live', t:'r', name:"Today's satellite view", sub:'NASA, yesterday\'s pass', col:'#cfe8ff', on:0, online:1},
};
const FUEL = {Nuclear:'#3ddc97', Coal:'#a1887f', Gas:'#ffb74d', Hydro:'#4fc3f7', Wind:'#b2ff59', Solar:'#fff176', Oil:'#ff7043', Biomass:'#c5e1a5', Geothermal:'#f48fb1'};

/* ---------------- filters ---------------- */
const inRegion = i => region === 'world' || (i.cc ? i.cc === 'US' : (i.lat == null || (i.lat >= 17 && i.lat <= 72 && i.lon >= -170 && i.lon <= -64)));
const inPeriod = i => !period || (i.time && new Date(i.time) >= Date.now() - period * 864e5);
const items = () => SNAP.items.filter(i => inRegion(i) && inPeriod(i));
const shown = () => items().filter(i => L[i.layer] && L[i.layer].on);

/* ---------------- top bar ---------------- */
function tickClock() {
  const d = new Date();
  $('#clk').textContent = d.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
  $('#utc').textContent = 'UTC ' + d.toISOString().slice(11, 16) + ' · ' + d.toLocaleDateString([], {month:'short', day:'numeric'});
}
setInterval(tickClock, 1000); tickClock();
function chip(id, cls, txt, title) { const c = $(id); c.className = 'chip ' + cls; c.querySelector('span').textContent = txt; if (title) c.title = title; }
async function pollStatus() {
  const s = await api('/api/status');
  if (!s) { ST.online = false; chip('#net', 'warn', 'Server not running'); return; }
  const was = ST.online; ST = s;
  const age = SNAP.generated ? ago(SNAP.generated) : 'none yet';
  chip('#net', s.online ? 'ok' : 'warn', s.online ? (s.starlink ? 'Online · Starlink' : 'Online') : 'Offline · saved data ' + age,
       s.online ? 'Live feeds update every 5 minutes.' : 'No internet. Everything shown is from the last update; maps, supplies, power and local AI still work.');
  chip('#llm', s.llm ? 'ok' : 'warn', s.llm ? 'Local AI ready' : 'Local AI off', s.llm ? 'LM Studio is running on this Mac.' : 'Open LM Studio and load a model to use Ask.');
  const p = s.power_source === 'battery' || s.power_source === 'UPS';
  chip('#pwr', p ? 'warn' : 'ok', p ? `On ${s.power_source} ${s.battery_pct ?? ''}%` : 'Wall power', s.ups ? 'Battery backup (UPS) detected over USB.' : 'No battery backup detected over USB.');
  if (was !== s.online && mapReady) setOnlineLayers();
  drawLayerList();
}

/* ---------------- left rail ---------------- */
const PERIODS = [['All',0],['24 h',1],['3 d',3],['7 d',7],['30 d',30]];
$('#period').innerHTML = PERIODS.map(([n, d]) => `<button data-d="${d}" class="${d === period ? 'on' : ''}">${n}</button>`).join('');
$$('#period button').forEach(b => b.onclick = () => { period = +b.dataset.d; $$('#period button').forEach(x => x.classList.toggle('on', x === b)); render(); });
$$('#region button').forEach(b => b.onclick = () => { region = b.dataset.r; $$('#region button').forEach(x => x.classList.toggle('on', x === b)); render(); fly(region === 'us' ? 'us' : 'world'); });
function count(k) {
  const v = L[k];
  if (v.t === 'e') return items().filter(i => i.layer === k).length;
  if (k === 'aircraft') return AIR.ac.length;
  if (v.t === 'p') return PLACES ? PLACES.filter(p => p[2] === k).length : 0;
  if (v.t === 'i') return INFRA ? (INFRA[k] || []).length : 0;
  if (k === 'risk') return Object.keys(SNAP.risk || {}).length;
  return null;
}
function drawLayerList() {
  $('#layers').innerHTML = GROUPS.map(([g, name]) => `<div class="grp"><h4>${name}<a data-g="${g}" data-v="1">all</a><a data-g="${g}" data-v="0">none</a></h4>` +
    Object.entries(L).filter(([, v]) => v.g === g).map(([k, v]) => {
      const off = v.online && !ST.online, n = count(k);
      return `<div class="lyr ${v.on ? 'on' : ''} ${off ? 'dis' : ''}" data-k="${k}" title="${off ? 'Needs internet. It comes back on its own when you are online.' : ''}">
        <span class="sw" style="background:${v.col};color:${v.col}"></span><div class="nm">${v.name}<small>${off ? 'Needs internet' : v.sub}</small></div>
        ${n != null ? `<span class="ct">${n.toLocaleString()}</span>` : ''}<span class="tg"></span></div>`; }).join('') + '</div>').join('');
  const pt = $('#planetog'); if (pt) pt.classList.toggle('on', !!L.aircraft.on);
  $$('#layers .lyr').forEach(r => r.onclick = () => { if (r.classList.contains('dis')) return; const v = L[r.dataset.k]; v.on = v.on ? 0 : 1; if (r.dataset.k === 'aircraft' && v.on) loadAir(); render(); });
  $$('#layers h4 a').forEach(a => a.onclick = () => { Object.entries(L).forEach(([k, v]) => { if (v.g === a.dataset.g && !(v.online && !ST.online)) v.on = +a.dataset.v; }); if (L.aircraft.on) loadAir(); render(); });
}

/* ---------------- right panel ---------------- */
// right sidebar: one switch at the top flips every section between infrastructure/cyber and weather
let FEEDMODE = localStorage.kzFeed === 'wx' ? 'wx' : 'infra';
const FEED_OK = {infra: i => ['cyber', 'infra'].includes(L[i.layer].g), wx: i => L[i.layer].g === 'haz'};
const WX_RULE = /storm|weather|tropical|hurricane|flood|tornado/i;
function sideMode() {
  $$('#sidesw button').forEach(b => b.classList.toggle('on', b.dataset.f === FEEDMODE));
  $$('.side [data-side]').forEach(el => el.hidden = el.dataset.side !== FEEDMODE);
}
$$('#sidesw button').forEach(b => b.onclick = () => { FEEDMODE = localStorage.kzFeed = b.dataset.f; sideMode(); kpis(); hereCard(); feed(); intelCards(); });
function render() {
  sideMode();
  drawLayerList(); kpis(); hereCard(); riskCard(); feed(); ticker(); threat(); intelCards();
  if ($('#v-cyber').classList.contains('on')) drawCyber();
  if ($('#tg-wx')) syncToggles();
  if (mapReady) updateMap();
  ctxView();
}
function kpis() {
  const a = items(), n = f => a.filter(f).length;
  const sev = n(i => ['alerts','usalerts','tsunami','cyclones'].includes(i.layer) && i.severity >= 2);
  const q = n(i => i.layer === 'quakes' && parseFloat(i.title.slice(1)) >= 5.5);
  const net = n(i => i.layer === 'outages'), crit = n(i => i.layer === 'ransom' && i.critical), ics = n(i => i.layer === 'cyber' && i.ics);
  const pw = a.filter(i => i.layer === 'power' && i.st === KZP.st).reduce((s, i) => s + (i.out || 0), 0);
  const g = (INTEL && INTEL.grid) || {}, un = g.ok ? g.unexplained || 0 : null, gn = n(i => i.layer === 'gridnews');
  const loc = localAlerts(), vol = loc.filter(KZP.isHomeAlert).length, cyc = n(i => i.layer === 'cyclones');
  const flw = n(i => i.layer === 'alerts' && /Warning/.test(i.title)), badAir = n(i => i.aqi != null && i.aqi > 100);
  const K = FEEDMODE === 'wx'
    ? [[vol, 'alerts for ' + KZP.area, vol ? 'warn' : ''], [flw, 'warnings in ' + (KZP.stName || 'your region'), flw ? 'warn' : ''], [sev, 'severe weather alerts', sev ? 'warn' : ''],
       [cyc, 'tropical storms active', cyc ? 'warn' : ''], [q, 'earthquakes M5.5+', q ? 'warn' : ''], [badAir, 'cities with unhealthy air', badAir ? 'warn' : '']]
    : KZP.mine && !KZP.us ? [[n(i => ['euwarn', 'ukflood'].includes(i.layer) && KZP.isNearAlert(i)), 'warnings near home', ''], [q, 'earthquakes M5.5+', q ? 'warn' : ''],
       [net, 'internet disruptions', net ? 'warn' : ''], [ics, 'industrial-control advisories', ''], [cyc, 'tropical storms active', cyc ? 'warn' : ''], [badAir, 'cities with unhealthy air', badAir ? 'warn' : '']]
    : [[pw.toLocaleString(), KZP.mine ? (KZP.stName || 'Local') + ' customers out' : 'Florida customers out (no Duke)', pw >= 1000 ? 'warn' : ''], [un == null ? '—' : un.toLocaleString(), 'US out with no weather (normal 10–20K)', g.level ? 'warn' : ''],
       [net, region === 'us' ? 'US internet disruptions' : 'internet disruptions', net ? 'warn' : ''], [crit, 'ransomware on critical sectors', crit ? 'warn' : ''],
       [ics, 'industrial-control advisories', ''], [gn, 'attack-on-utility headlines', '']];
  $('#kpis').innerHTML = K
    .map(([b, s, c]) => `<div class="kpi ${c}"><b>${b}</b><span>${s}</span></div>`).join('');
}
function localAlerts() {
  const hits = SNAP.items.filter(i => ['alerts', 'usalerts', 'euwarn', 'ukflood'].includes(i.layer) && KZP.isNearAlert(i));
  return [...new Map(hits.map(i => [i.title + i.detail, i])).values()];
}
function hereCard() {
  const u = localAlerts(), vol = u.filter(KZP.isHomeAlert);
  if (FEEDMODE !== 'wx') {
    const near = SNAP.items.filter(KZP.isNearPower);
    const flNet = SNAP.items.filter(i => i.layer === 'outages' && KZP.stateRx.test(i.title));
    $('#here').innerHTML = `<div class="card"><b>Power near you</b><ul>${near.length ? near.sort((a, b) => b.out - a.out).map(i => `<li>${esc(i.county)} County <span>· ${i.out.toLocaleString()} out${i.unexplained ? ', no weather nearby' : ''}</span></li>`).join('') : '<li>No outages reported nearby.</li>'}</ul>
      <div class="m">${KZP.mine ? 'From utility outage maps. Some power companies do not share their data; check yours too.' : 'FPL and city utilities. Duke Energy does not publish open outage data. <a href="https://outagemap.duke-energy.com/#/current-outages/fl" target="_blank" rel="noopener noreferrer">Open Duke\'s outage map</a>'}</div></div>
      <div class="card" style="margin-top:8px"><b>Internet in ${esc(KZP.stName || KZP.country || 'your area')}</b><div class="m">${flNet.length ? esc(flNet[0].title) : 'No disruption detected.'}</div></div>`;
    return;
  }
  $('#here').innerHTML = u.length ? `<div class="card alert"><b>${vol.length} alert${vol.length === 1 ? '' : 's'} for ${esc(KZP.area)}</b><div class="m">${u.length} ${KZP.mine ? 'nearby' : 'across Central Florida'} · ${KZP.us ? 'NOAA / NWS' : 'national weather service'}</div><ul>` +
    u.slice(0, 6).map(i => `<li>${esc(i.title)} <span>· ${esc((i.detail || '').replace(/^[A-Za-z]+\. /, '').slice(0, 46))}</span></li>`).join('') + `</ul></div>`
    : `<div class="card"><b>All clear</b><div class="m">No active weather alerts name your area.</div></div>`;
}
function threat() {
  const u = localAlerts(), t = $('#threat');
  const hard = u.some(i => /Warning/i.test(i.title) && KZP.isHomeAlert(i));
  const lvl = hard ? 2 : u.length ? 1 : 0;
  t.className = 'threat l' + lvl; t.querySelector('span').textContent = ['Home: all clear', 'Home: advisories', 'Home: warning in effect'][lvl];
}
function riskCard() {
  const col = v => v >= 70 ? '#ff5c7a' : v >= 40 ? '#ff9f43' : v >= 15 ? '#ffd34d' : '#4fc3f7';
  const r = Object.entries(SNAP.risk || {}).filter(([cc]) => region === 'world' || cc === 'US').sort((a, b) => b[1].score - a[1].score).slice(0, 8);
  $('#risk').innerHTML = r.length ? r.map(([cc, v]) => `<div class="rk" data-cc="${cc}" title="${esc(Object.entries(v.parts).map(([k, p]) => `${k}: ${p.score} (${p.events} events)`).join('\n'))}">
      <div class="t"><span>${esc(v.name)}</span><b style="color:${col(v.score)}">${v.score}</b></div><div class="bar"><div style="width:${v.score}%;background:${col(v.score)}"></div></div></div>`).join('') +
    `<p class="fine" style="margin-top:8px">How busy each country is right now with weather, quakes and ransomware claims. Not a forecast or a danger rating.</p>`
    : '<div class="empty">No scored activity.</div>';
  $$('#risk .rk').forEach(el => el.onclick = () => { const c = COUNTRIES && COUNTRIES.find(x => x.cc === el.dataset.cc); if (c && map) map.flyTo({center: c.c, zoom: el.dataset.cc === 'US' ? 3.2 : 4.5, duration: 1600}); });
}
let FEEDN = 40;
function feed() {
  const v = shown().filter(i => i.layer !== 'fires' && !L[i.layer].nofeed && FEED_OK[FEEDMODE](i)).sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));
  $('#feedn').textContent = v.length + ' items';
  const CONF = {measured: 'measured', official: 'official', reported: 'in the news', claimed: 'unverified claim', modeled: 'estimate', verified: 'verified'};
  $('#feed').innerHTML = v.length ? v.slice(0, FEEDN).map(i => `<div class="ev" data-id="${esc(i.id)}"><i style="background:${L[i.layer].col};color:${L[i.layer].col}"></i><div><div class="tt">${esc(i.title)}</div>
    <div class="m">${esc(i.source)} · ${ago(i.time)}<span class="bd ${i.confidence}">${CONF[i.confidence] || esc(i.confidence || '')}</span></div></div></div>`).join('') +
    (v.length > FEEDN ? `<button class="feedmore" id="feedmore">Show ${Math.min(40, v.length - FEEDN)} more <small>${v.length - FEEDN} left</small></button>` : '') : '<div class="empty">Nothing in this period.</div>';
  $$('#feed .ev').forEach(el => el.onclick = () => { const i = SNAP.items.find(x => x.id === el.dataset.id); if (i) openItem(i, true); });
  if ($('#feedmore')) $('#feedmore').onclick = () => { FEEDN += 40; feed(); };
}
function ticker() {
  const v = shown().filter(i => i.layer !== 'fires' && !L[i.layer].nofeed && (i.severity >= 2 || ['quakes','cyclones','tsunami','news'].includes(i.layer))).sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0)).slice(0, 30);
  $('#ticker span').innerHTML = v.map(i => `<em><i style="background:${L[i.layer].col}"></i><b>${esc(i.title)}</b> · ${esc(i.source)} · ${ago(i.time)}</em>`).join('') || '<em>No major events right now.</em>';
}

/* ---------------- map ---------------- */
function popupHTML(i) {
  return `<div class="pop"><b>${esc(i.title)}</b>${i.detail ? `<p>${esc(i.detail)}</p>` : ''}<div class="m">${esc(i.source)}${i.time ? ' · ' + ago(i.time) : ''}<span class="bd ${i.confidence}">${i.confidence || ''}</span>${i.url ? `<br><a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">Open source page</a>` : ''}</div></div>`;
}
let popup;
function openItem(i, fly) {
  if (!map) return;
  if (i.lat == null) { popup && popup.remove(); popup = new maplibregl.Popup({maxWidth:'340px'}).setLngLat(map.getCenter()).setHTML(popupHTML(i)).addTo(map); return; }
  if (fly) map.flyTo({center: [i.lon, i.lat], zoom: Math.max(map.getZoom(), 5.5), duration: 1400});
  popup && popup.remove(); popup = new maplibregl.Popup({maxWidth:'340px'}).setLngLat([i.lon, i.lat]).setHTML(popupHTML(i)).addTo(map);
}
function fly(where) {
  if (!map) return;
  const v = {us: {center: [-96, 38], zoom: 3.1}, world: {center: [-30, 25], zoom: 1.6}, fl: KZP.mine ? {center: [KZP.lon, KZP.lat], zoom: 6} : {center: [-82.6, 27.9], zoom: 6}, home: {center: [HOME.lon, HOME.lat], zoom: 10.5}}[where];
  map.flyTo({...v, pitch: mode === '3d' ? 55 : 0, speed: 1.6, curve: 1.3, maxDuration: 1800, essential: true});
}
$('#go-home').onclick = () => fly('home');
$('#set-home').onclick = () => { pickingHome = true; if (map) { map.getCanvas().style.cursor = 'crosshair'; if (map.getZoom() < 12) map.flyTo({center:[HOME.lon, HOME.lat], zoom:15, duration:1500}); } $('#set-home').textContent = 'Click your house on the map'; }; $('#go-fl').onclick = () => fly('fl'); $('#go-us').onclick = () => fly('us'); $('#go-world').onclick = () => fly('world');

function buildStyle() {
  const T = p => location.origin + p;
  const sources = {
    world: {type:'vector', tiles:[T('/tiles/streets/{z}/{x}/{y}.pbf')], maxzoom:6, attribution:'© OpenStreetMap'},
    fl:    {type:'vector', tiles:[T('/tiles/streets/{z}/{x}/{y}.pbf')], minzoom:7, maxzoom:15, bounds:FL},
  };
  let pm = [];
  try {
    const flav = basemaps.namedFlavor(LIGHT ? 'light' : 'dark');
    if (LIGHT) Object.assign(flav, {background:'#f5f3f0', earth:'#f5f3f0', water:'#a8cff0', park_a:'#cfe9cf', park_b:'#cfe9cf', wood_a:'#d5ead2', wood_b:'#d5ead2', buildings:'#e6e3df'});
    else Object.assign(flav, {background:'#03070c', earth:'#0a121b', water:'#02060b', park_a:'#0c1a17', park_b:'#0c1a17', wood_a:'#0b1814', wood_b:'#0b1814',
      buildings:'#16222f', boundaries:'#3a5168', country_label:'#8fb3cc', state_label:'#5f7d96', city_label:'#c9dcea', roads_label_major:'#8aa3b8'});
    const lw = basemaps.layers('world', flav, {lang:'en'}), lf = basemaps.layers('fl', flav, {lang:'en'});
    // inside Florida both sources draw labels; label collision keeps only one of each
    lf.forEach(l => { l.id = 'fl-' + l.id; if (l.type === 'background') l._drop = 1; });
    pm = [...lw, ...lf.filter(l => !l._drop)];
  } catch (e) { pm = [{id:'background', type:'background', paint:{'background-color':'#03070c'}}]; }
  const fills = pm.filter(l => l.type === 'fill' || l.type === 'background'), rest = pm.filter(l => !(l.type === 'fill' || l.type === 'background'));
  const layers = [...fills];
  const imgOpacity = ['interpolate', ['linear'], ['zoom'], 5, 1, 9, 0.35, 12, 0];
  for (const n of ['night', 'day']) if (ST.tiles && ST.tiles[n]) {
    const ext = n === 'night' ? 'png' : 'jpg';
    sources[n] = {type:'raster', tiles:[T(`/tiles/${n}/{z}/{x}/{y}.${ext}`)], tileSize:256, maxzoom:5};
    sources[n + 'fl'] = {type:'raster', tiles:[T(`/tiles/${n}/{z}/{x}/{y}.${ext}`)], tileSize:256, minzoom:6, maxzoom:8, bounds:FL};
    layers.push({id:'img-' + n, type:'raster', source:n, layout:{visibility: base === n ? 'visible' : 'none'}, paint:{'raster-opacity':imgOpacity, 'raster-fade-duration':0}});
    layers.push({id:'img-' + n + 'fl', type:'raster', source:n + 'fl', layout:{visibility: base === n ? 'visible' : 'none'}, paint:{'raster-opacity':imgOpacity, 'raster-fade-duration':0}});
  }
  if (ST.tiles && ST.tiles.terrain) {
    sources.dem = {type:'raster-dem', tiles:[T('/tiles/terrain/{z}/{x}/{y}.png')], encoding:'terrarium', tileSize:256, maxzoom:10};
    sources.dem3d = {type:'raster-dem', tiles:[T('/tiles/terrain/{z}/{x}/{y}.png')], encoding:'terrarium', tileSize:256, maxzoom:10};
    layers.push({id:'hillshade', type:'hillshade', source:'dem', minzoom:4.5, paint:LIGHT ? {'hillshade-exaggeration':0.18, 'hillshade-shadow-color':'#8a8f96', 'hillshade-highlight-color':'#ffffff', 'hillshade-accent-color':'#9aa0a6'}
      : {'hillshade-exaggeration':0.35, 'hillshade-shadow-color':'#000', 'hillshade-highlight-color':'rgba(120,200,255,.18)', 'hillshade-accent-color':'#000'}});
  }
  // online live imagery (added hidden; switched on only when online)
  const ymd = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
  sources.radar = {type:'raster', tiles:['https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913/{z}/{x}/{y}.png'], tileSize:256, maxzoom:12};
  sources.clouds = {type:'raster', tiles:[`https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${ymd}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`], tileSize:256, maxzoom:9};
  layers.push({id:'live-clouds', type:'raster', source:'clouds', layout:{visibility:'none'}, paint:{'raster-opacity':0.75}});
  layers.push({id:'risk-fill', type:'fill', source:'countries', layout:{visibility:'none'}, paint:{'fill-color':['interpolate',['linear'],['get','score'],0,'rgba(79,195,247,0)',15,'rgba(255,211,77,.10)',40,'rgba(255,159,67,.16)',70,'rgba(255,92,122,.22)'], 'fill-opacity':['interpolate',['linear'],['zoom'],2,1,6,0.3]}});
  sources.countries = {type:'geojson', data:{type:'FeatureCollection', features:[]}};
  layers.push(...rest);
  layers.push({id:'live-radar', type:'raster', source:'radar', layout:{visibility:'none'}, paint:{'raster-opacity':['interpolate',['linear'],['zoom'],5,0.7,9,0.4,12,0.18], 'raster-fade-duration':0}});
  const st = {version:8, glyphs: T('/fonts/{fontstack}/{range}.pbf'), sprite: T('/assets/sprites/dark'), projection:{type: mode === 'flat' ? 'mercator' : 'globe'},
    sky: LIGHT ? {'sky-color':'#cfe3f5', 'horizon-color':'#eef4fa', 'fog-color':'#eef1f4', 'sky-horizon-blend':0.5, 'horizon-fog-blend':0.5, 'fog-ground-blend':0.9, 'atmosphere-blend':['interpolate',['linear'],['zoom'],0,0.6,5,0.6,7,0]}
      : {'sky-color':'#02060c', 'horizon-color':'#0b2a44', 'fog-color':'#05080d', 'sky-horizon-blend':0.6, 'horizon-fog-blend':0.6, 'fog-ground-blend':0.9, 'atmosphere-blend':['interpolate',['linear'],['zoom'],0,1,5,1,7,0]},
    sources, layers};
  if (mode === '3d' && sources.dem3d) st.terrain = {source:'dem3d', exaggeration:1.6};
  return st;
}

const fc = f => ({type:'FeatureCollection', features:f});
const pt = (lon, lat, p) => ({type:'Feature', geometry:{type:'Point', coordinates:[lon, lat]}, properties:p});
function addDataLayers() {
  const s = (id, d, o = {}) => map.addSource(id, {type:'geojson', data:d || fc([]), ...o});
  s('housenums'); s('cables'); s('pipelines'); s('plants', null, {cluster:true, clusterRadius:42, clusterMaxZoom:7}); s('refineries'); s('airports'); s('aircraft'); s('fires'); s('events'); s('places');
  const before = map.getLayer('live-radar') ? undefined : undefined;
  map.addLayer({id:'housenums', type:'symbol', source:'housenums', minzoom:16, layout:{'text-field':['get','n'], 'text-font':['Noto Sans Regular'], 'text-size':['interpolate',['linear'],['zoom'],16,9,19,12], 'text-padding':1},
    paint:{'text-color':LIGHT ? '#70757a' : '#8fa6ba', 'text-halo-color':LIGHT ? '#ffffff' : '#05080d', 'text-halo-width':1.2}});
  map.on('click', 'housenums', e => { const f = e.features[0]; if (!f) return; const [x, y] = f.geometry.coordinates;
    goRes({name:f.properties.a, kind:'address', layer:'address', lon:x, lat:y}, true); });
  map.on('mouseenter', 'housenums', () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', 'housenums', () => map.getCanvas().style.cursor = '');
  let hnT = 0; const loadNums = () => { clearTimeout(hnT); hnT = setTimeout(async () => {
    if (map.getZoom() < 16) return; const b = map.getBounds();
    try { const d = await (await fetch(`/api/addr?w=${b.getWest().toFixed(5)}&s=${b.getSouth().toFixed(5)}&e=${b.getEast().toFixed(5)}&n=${b.getNorth().toFixed(5)}`)).json(); map.getSource('housenums') && map.getSource('housenums').setData(d); } catch (e) {}
  }, 150); };
  map.on('moveend', loadNums); loadNums();
  map.addLayer({id:'cables', type:'line', source:'cables', paint:{'line-color':['get','col'], 'line-opacity':['interpolate',['linear'],['zoom'],1,0.22,6,0.45], 'line-width':['interpolate',['linear'],['zoom'],1,0.5,6,1.4]}});
  map.addLayer({id:'pipelines', type:'line', source:'pipelines', paint:{'line-color':'#ff9f43', 'line-opacity':0.55, 'line-width':['interpolate',['linear'],['zoom'],3,0.5,9,2]}});
  map.addLayer({id:'plants-cl', type:'circle', source:'plants', filter:['has','point_count'], paint:{'circle-color':'rgba(255,224,102,.18)', 'circle-stroke-color':'#ffe066', 'circle-stroke-width':1, 'circle-radius':['step',['get','point_count'],12,50,16,300,21,1500,27]}});
  map.addLayer({id:'plants-n', type:'symbol', source:'plants', filter:['has','point_count'], layout:{'text-field':['get','point_count_abbreviated'], 'text-font':['Noto Sans Medium'], 'text-size':11}, paint:{'text-color':'#ffe9a3'}});
  map.addLayer({id:'plants', type:'circle', source:'plants', filter:['!',['has','point_count']], paint:{'circle-color':['get','col'], 'circle-radius':['interpolate',['linear'],['get','mw'],0,2.5,1000,5,5000,8], 'circle-stroke-color':'#05080d', 'circle-stroke-width':0.8}});
  map.addLayer({id:'refineries', type:'circle', source:'refineries', paint:{'circle-color':'#ff7043', 'circle-radius':4, 'circle-stroke-color':'#05080d', 'circle-stroke-width':1}});
  map.addLayer({id:'airports', type:'circle', source:'airports', filter:['any',['==',['get','major'],1],['>=',['zoom'],5]], paint:{'circle-color':'#7fdbca', 'circle-radius':['case',['==',['get','major'],1],4,2.5], 'circle-stroke-color':'#05080d', 'circle-stroke-width':1}});
  map.addLayer({id:'fires-heat', type:'heatmap', source:'fires', maxzoom:8, paint:{'heatmap-weight':['interpolate',['linear'],['get','n'],1,0.3,20,1], 'heatmap-intensity':['interpolate',['linear'],['zoom'],0,0.6,7,1.6],
    'heatmap-radius':['interpolate',['linear'],['zoom'],0,4,7,18], 'heatmap-opacity':['interpolate',['linear'],['zoom'],6,0.85,8,0],
    'heatmap-color':['interpolate',['linear'],['heatmap-density'],0,'rgba(0,0,0,0)',0.2,'rgba(140,30,10,.5)',0.5,'#ff5a1f',0.8,'#ffb347',1,'#fff1c1']}});
  map.addLayer({id:'fires', type:'circle', source:'fires', minzoom:6, paint:{'circle-color':'#ff7a45', 'circle-radius':['interpolate',['linear'],['zoom'],6,2.5,12,6], 'circle-blur':0.4, 'circle-opacity':['interpolate',['linear'],['zoom'],6,0,7,0.9]}});
  map.addLayer({id:'events-glow', type:'circle', source:'events', paint:{'circle-color':['get','col'], 'circle-radius':['*',['get','r'],2.6], 'circle-opacity':0.18, 'circle-blur':1}});
  map.addLayer({id:'events', type:'circle', source:'events', paint:{'circle-color':['get','col'], 'circle-radius':['get','r'], 'circle-opacity':0.9, 'circle-stroke-color':'rgba(255,255,255,.75)', 'circle-stroke-width':0.8}});
  // aircraft icon
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.beginPath(); g.moveTo(16, 2); g.lineTo(19, 13); g.lineTo(30, 19); g.lineTo(30, 22); g.lineTo(19, 19); g.lineTo(18, 26); g.lineTo(22, 29); g.lineTo(22, 31); g.lineTo(16, 29.5); g.lineTo(10, 31); g.lineTo(10, 29); g.lineTo(14, 26); g.lineTo(13, 19); g.lineTo(2, 22); g.lineTo(2, 19); g.lineTo(13, 13); g.closePath(); g.fill();
  map.addImage('plane', {width:32, height:32, data:g.getImageData(0, 0, 32, 32).data}, {sdf:true});
  map.addLayer({id:'aircraft', type:'symbol', source:'aircraft', layout:{'icon-image':'plane', 'icon-size':['interpolate',['linear'],['zoom'],2,0.28,8,0.6], 'icon-rotate':['get','hdg'], 'icon-rotation-alignment':'map', 'icon-allow-overlap':true, 'icon-ignore-placement':true},
    paint:{'icon-color':['case',['get','em'],'#ff2d55','#dff3ff'], 'icon-opacity':0.85}});
  // places near home: dots from zoom 8, names from zoom 12
  map.addLayer({id:'places', type:'circle', source:'places', minzoom:8, paint:{'circle-color':['get','col'], 'circle-radius':['interpolate',['linear'],['zoom'],8,3,13,6,16,8],
    'circle-stroke-color':'#0a0b0d', 'circle-stroke-width':1.5}});
  map.addLayer({id:'places-n', type:'symbol', source:'places', minzoom:12, layout:{'text-field':['get','name'], 'text-font':['Noto Sans Regular'], 'text-size':12,
    'text-offset':[0, 1.1], 'text-anchor':'top', 'text-optional':true}, paint:{'text-color':LIGHT ? '#202124' : '#e6e8eb', 'text-halo-color':LIGHT ? '#fff' : '#0a0b0d', 'text-halo-width':1.4}});
  // clicks
  const pick = id => map.on('click', id, e => { if (PINNING) return; const f = e.features[0], p = f.properties; let i;
    if (id === 'events' || id === 'fires') i = SNAP.items.find(x => x.id === p.id);
    else if (id === 'plants') i = {title:p.name, detail:`${p.fuel} power station, ${Number(p.mw).toLocaleString()} MW capacity (not current output). ${p.cty}.`, source:'WRI Global Power Plant Database', confidence:'reference'};
    else if (id === 'refineries') i = {title:p.name, detail:'Oil refinery. Operating status is not known.', source:'OpenStreetMap', confidence:'reference'};
    else if (id === 'airports') i = {title:p.name + (p.code ? ` (${p.code})` : ''), detail:'Airport. Closures and ground stops are not shown yet.', source:'OurAirports', confidence:'reference'};
    else if (id === 'aircraft') i = {title:(p.cs || 'Aircraft') + (p.em ? ' · EMERGENCY SQUAWK ' + p.sq : ''), detail:`Altitude ${KZP.us ? Math.round(Number(p.alt) * 3.281).toLocaleString() + ' ft' : Number(p.alt).toLocaleString() + ' m'}. Position can lag a minute or two.`, source:'OpenSky Network', confidence:'measured'};
    else if (id === 'places') i = {title:p.name || L[p.kind].name.replace(/s$/, ''), detail:[L[p.kind].name.replace(/ \(.*\)/, ''), p.addr, p.phone, p.er ? 'Has an emergency room' : ''].filter(Boolean).join(' · '), source:'OpenStreetMap (saved offline)', confidence:'reference'};
    else if (id === 'cables') i = {title:p.n, detail:'Submarine internet cable route (approximate).', source:'TeleGeography', confidence:'reference'};
    if (i) { popup && popup.remove(); popup = new maplibregl.Popup({maxWidth:'340px'}).setLngLat(e.lngLat).setHTML(popupHTML(i)).addTo(map); } });
  ['events','fires','plants','refineries','airports','aircraft','cables','places'].forEach(id => { pick(id); map.on('mouseenter', id, () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', id, () => map.getCanvas().style.cursor = ''); });
  map.on('click', 'plants-cl', e => { const f = e.features[0]; map.getSource('plants').getClusterExpansionZoom(f.properties.cluster_id).then(z => map.easeTo({center:f.geometry.coordinates, zoom:z})); });
  // home marker
  const el = document.createElement('div'); el.className = 'mk-home'; el.title = 'Home';
  homeMarker = new maplibregl.Marker({element:el}).setLngLat([HOME.lon, HOME.lat]).addTo(map);
  map.on('click', e => { if (!pickingHome) return; pickingHome = false; map.getCanvas().style.cursor = '';
    HOME.lon = +e.lngLat.lng.toFixed(5); HOME.lat = +e.lngLat.lat.toFixed(5); homeMarker.setLngLat([HOME.lon, HOME.lat]);
    api('/api/power', {kv:{home_lon:HOME.lon, home_lat:HOME.lat}}); $('#set-home').textContent = 'Home saved'; setTimeout(() => $('#set-home').textContent = 'Set home', 2500); updateMap(); });
}
/* ---------------- your pins: notes dropped on the map ("tree down here"), from the Mac or the iPhone, also offline ---------------- */
let PINNING = false, PINMK = [];
const PIN_SVG = '<svg viewBox="0 0 24 30"><path d="M12 29s10-9.2 10-17A10 10 0 0 0 2 12c0 7.8 10 17 10 17z"/><circle cx="12" cy="12" r="4"/></svg>';
const PIN_QUICK = ['Tree down', 'Power line down', 'Flooding', 'Road blocked', 'Needs help', 'Water here', 'Gas station open', 'Store open'];
function drawPins() {
  if (!mapReady) return;
  PINMK.forEach(m => m.remove()); PINMK = [];
  ((FIELD && FIELD.log) || []).filter(x => x.kind === 'pin' && x.lat != null).forEach(x => {
    const el = document.createElement('div'); el.className = 'upin' + (x.done ? ' done' : ''); el.innerHTML = PIN_SVG; el.title = x.text || 'Pin';
    const d = new Date(x.at);
    const pop = new maplibregl.Popup({offset: 30, maxWidth: '280px'}).setHTML(`<div class="pinpop"><b>${esc(x.text || 'Pin')}</b>
      <small>${d.toLocaleString([], {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'})}${x.src === 'phone' ? ' · from the iPhone' : ''}</small>
      <button class="btn ghost" data-pdel="${esc(x.id)}">Delete pin</button></div>`);
    pop.on('open', () => { const b = pop.getElement().querySelector('[data-pdel]'); if (b) b.onclick = async () => { pop.remove(); await fieldOp({kind: 'note-del', id: x.id}); drawPins(); if ($('#v-plan').classList.contains('on')) drawNotes(); }; });
    PINMK.push(new maplibregl.Marker({element: el, anchor: 'bottom'}).setLngLat([x.lon, x.lat]).setPopup(pop).addTo(map));
  });
}
function pinMode(on) {
  PINNING = on; const b = $('#pinbtn'); if (!b) return;
  b.classList.toggle('on', on); b.textContent = on ? 'Tap the spot… (cancel)' : 'Drop a pin';
  if (map) map.getCanvas().style.cursor = on ? 'crosshair' : '';
}
$('#pinbtn').onclick = () => pinMode(!PINNING);
function pinAsk(ll) {
  popup && popup.remove();
  popup = new maplibregl.Popup({maxWidth: '300px', closeOnClick: false}).setLngLat(ll).setHTML(`<form class="pinform"><b>What's here?</b>
    <div class="pinq">${PIN_QUICK.map(q => `<button type="button" data-q="${q}">${q}</button>`).join('')}</div>
    <input name="t" maxlength="300" placeholder="Or type a note" autocomplete="off"><div class="pinbtns"><button class="btn">Save pin</button><button type="button" class="btn ghost" data-x>Cancel</button></div></form>`).addTo(map);
  const f = popup.getElement().querySelector('form');
  f.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { f.t.value = b.dataset.q; f.t.focus(); });
  f.querySelector('[data-x]').onclick = () => popup.remove();
  f.onsubmit = async e => { e.preventDefault(); const t = f.t.value.trim() || 'Pin';
    popup.remove();
    await fieldOp({kind: 'note', id: 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: t, lat: +ll.lat.toFixed(6), lon: +ll.lng.toFixed(6)});
    drawPins(); };
  setTimeout(() => f.t.focus(), 50);
}
function pinClicks() { map.on('click', e => { if (!PINNING) return; pinMode(false); pinAsk(e.lngLat); }); }
let infraLoaded = false, alertMarkers = [];
function updateMap() {
  const vis = (id, on) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  const ev = shown().filter(i => i.lat != null && i.layer !== 'fires').map(i => {
    const mag = i.layer === 'quakes' ? parseFloat(i.title.slice(1)) || 4.5 : 0;
    const col = i.aqi != null ? (i.aqi <= 50 ? '#3ddc97' : i.aqi <= 100 ? '#ffd34d' : i.aqi <= 150 ? '#ff9f43' : i.aqi <= 200 ? '#ff5c7a' : '#c026d3') : i.unexplained ? '#ff7a45' : L[i.layer].col;
    return pt(i.lon, i.lat, {id:i.id, col, r: mag ? 3 + (mag - 4.5) * 2.6 : i.layer === 'power' ? Math.min(14, 4 + Math.log10((i.out || 1)) * 2.5) : (i.severity >= 2 ? 6 : 4.5)});
  });
  map.getSource('events').setData(fc(ev));
  map.getSource('fires').setData(fc(L.fires.on ? items().filter(i => i.layer === 'fires').map(i => pt(i.lon, i.lat, {id:i.id, n:parseInt((i.title.match(/\((\d+)/) || [0, 1])[1]) || 1})) : []));
  if (INFRA && !infraLoaded) {
    infraLoaded = true;
    map.getSource('cables').setData(fc(INFRA.cables.map(c => ({type:'Feature', geometry:{type:'MultiLineString', coordinates:c.s}, properties:{n:c.n, col:'#2ee6d6'}}))));
    map.getSource('pipelines').setData(fc(INFRA.pipelines.map(([o, p]) => ({type:'Feature', geometry:{type:'LineString', coordinates:p}, properties:{}}))));
    map.getSource('plants').setData(fc(INFRA.plants.map(p => pt(p[0], p[1], {mw:p[2], fuel:p[3], name:p[4], cty:p[5], col:FUEL[p[3]] || '#cfd8dc'}))));
    map.getSource('refineries').setData(fc(INFRA.refineries.map(r => pt(r[0], r[1], {name:r[2]}))));
    map.getSource('airports').setData(fc(INFRA.airports.map(a => pt(a[0], a[1], {code:a[2], name:a[3], major:a[4] ? 1 : 0}))));
  }
  vis('cables', L.cables.on); vis('pipelines', L.pipelines.on); ['plants','plants-cl','plants-n'].forEach(id => vis(id, L.plants.on));
  vis('refineries', L.refineries.on); vis('airports', L.airports.on); vis('fires', L.fires.on); vis('fires-heat', L.fires.on);
  vis('aircraft', L.aircraft.on && ST.online);
  if (PLACES) map.getSource('places').setData(fc(PLACES.filter(p => L[p[2]] && L[p[2]].on).map(p => pt(p[0], p[1], {kind:p[2], name:p[3], addr:p[4], phone:p[5], er:p[6], col:L[p[2]].col}))));
  map.getSource('aircraft').setData(fc(L.aircraft.on ? AIR.ac.map(a => pt(a[0], a[1], {alt:a[2], hdg:a[3], cs:a[4], sq:a[5], em:/^(7500|7600|7700)$/.test(a[5])})) : []));
  if (COUNTRIES) {
    map.getSource('countries').setData(fc(COUNTRIES.filter(c => SNAP.risk && SNAP.risk[c.cc] && (region === 'world' || c.cc === 'US'))
      .map(c => ({type:'Feature', geometry:{type:'MultiPolygon', coordinates:c.r.map(r => [r])}, properties:{score:SNAP.risk[c.cc].score}}))));
  }
  vis('risk-fill', L.risk.on);
  setOnlineLayers();
  // pulsing markers for warnings that name the home county
  alertMarkers.forEach(m => m.remove()); alertMarkers = [];
  localAlerts().filter(i => /Warning/i.test(i.title) && KZP.isHomeAlert(i)).slice(0, 1).forEach(i => {
    const el = document.createElement('div'); el.className = 'mk-alert'; el.title = i.title; el.onclick = () => openItem(i, false);
    alertMarkers.push(new maplibregl.Marker({element:el, offset:[18, -14]}).setLngLat([HOME.lon, HOME.lat]).addTo(map));
  });
}
function setOnlineLayers() {
  const vis = (id, on) => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none');
  vis('live-radar', ST.online && L.radar.on); vis('live-clouds', ST.online && L.clouds.on);
}
function setBase(b) {
  base = b; $$('#base button').forEach(x => x.classList.toggle('on', x.dataset.b === b));
  ['night','day'].forEach(n => ['img-' + n, 'img-' + n + 'fl'].forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', b === n ? 'visible' : 'none')));
  $('#credit').textContent = (b === 'night' ? 'Night lights NASA Black Marble · ' : b === 'day' ? 'Imagery NASA Blue Marble · ' : '') + 'Map © OpenStreetMap';
}
function setMode(m) {
  mode = m; $$('#mode button').forEach(x => x.classList.toggle('on', x.dataset.m === m));
  map.setProjection({type: m === 'flat' ? 'mercator' : 'globe'});
  if (m === '3d' && map.getSource('dem3d')) { map.setTerrain({source:'dem3d', exaggeration:1.6}); map.easeTo({pitch:60, zoom:Math.max(map.getZoom(), 6), duration:1500}); }
  else { map.setTerrain(null); map.easeTo({pitch:0, duration:800}); }
}
$$('#base button').forEach(b => b.onclick = () => setBase(b.dataset.b));

/* ---------- Weather switch and Light theme ---------- */
function syncToggles() { $('#tg-wx').classList.toggle('on', !!L.radar.on); $('#tg-wx').textContent = L.radar.on ? 'Weather on' : 'Weather off'; $('#tg-light').classList.toggle('on', LIGHT); }
if (localStorage.kzWx === '0') L.radar.on = 0;
// hide / show the side panels (remembered); [ and ] on the keyboard do the same
function sides() {
  const v = $('#v-watch'); v.classList.toggle('nol', localStorage.kzNoL === '1'); v.classList.toggle('nor', localStorage.kzNoR === '1');
  $('#hide-l').textContent = localStorage.kzNoL === '1' ? '›' : '‹'; $('#hide-r').textContent = localStorage.kzNoR === '1' ? '‹' : '›';
  if (map) setTimeout(() => map.resize(), 30);
}
$('#hide-l').onclick = () => { localStorage.kzNoL = localStorage.kzNoL === '1' ? '0' : '1'; sides(); };
$('#hide-r').onclick = () => { localStorage.kzNoR = localStorage.kzNoR === '1' ? '0' : '1'; sides(); };
addEventListener('keydown', e => { const t = document.activeElement.tagName; if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT' || !$('#v-watch').classList.contains('on')) return;
  if (e.key === '[') $('#hide-l').click(); if (e.key === ']') $('#hide-r').click(); });
sides();
$('#tg-wx').onclick = () => { const on = L.radar.on ? 0 : 1; L.radar.on = on; localStorage.kzWx = String(on); if (!on) L.clouds.on = 0; render(); syncToggles(); };
$('#tg-light').onclick = () => {
  LIGHT = !LIGHT; localStorage.kzLight = LIGHT ? '1' : '0'; document.body.classList.toggle('light', LIGHT);
  if (LIGHT && base === 'night') base = 'map'; if (!LIGHT && base === 'map') base = 'night';
  syncToggles();
  if (!mapReady) return;
  // swap only the basemap colors; keep every data layer, the view, and the icons
  map.setStyle(buildStyle(), {transformStyle: (prev, next) => {
    const ids = new Set(next.layers.map(l => l.id)), sources = {...next.sources};
    for (const [k, v] of Object.entries(prev.sources)) if (!sources[k] || v.type === 'geojson') sources[k] = v;
    return {...next, sources, layers:[...next.layers, ...prev.layers.filter(l => !ids.has(l.id))]};
  }});
  map.once('styledata', () => { setBase(base); updateMap(); if (map.getLayer('housenums')) { map.setPaintProperty('housenums', 'text-color', LIGHT ? '#70757a' : '#8fa6ba'); map.setPaintProperty('housenums', 'text-halo-color', LIGHT ? '#ffffff' : '#05080d'); } });
};
syncToggles();

/* ---------- Search (offline: towns worldwide, Florida streets and businesses, infrastructure) ---------- */
let sRes = [], sIdx = 0, sTimer = 0, sMarker = null, sPopup = null;
const ZOOM = {address:18, country:4, region:6, county:9, locality:12, administrative:11, macrohood:13, neighbourhood:14, airport:12, aerodrome:13, coordinates:15};
function hideRes() { $('#sres').hidden = true; }
function drawRes() {
  const box = $('#sres'); box.hidden = false;
  if (!sRes.length) { box.innerHTML = '<div class="none">Nothing found on the offline map</div>'; return; }
  box.innerHTML = sRes.map((r, i) => `<div data-i="${i}" class="${i === sIdx ? 'on' : ''}"><b>${esc(r.name)}</b><small>${esc(r.kind)}${r.km != null ? ' · ' + (r.km < 10 ? r.km : Math.round(r.km)).toLocaleString() + ' km' : ''}</small></div>`).join('');
  $$('#sres div[data-i]').forEach(d => d.onmousedown = e => { e.preventDefault(); goRes(sRes[+d.dataset.i]); });
}
async function doSearch() {
  const q = $('#search').value.trim(); if (q.length < 2) { hideRes(); return; }
  const m = q.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
  if (m) { sRes = [{name:`${m[1]}, ${m[2]}`, kind:'coordinates', lat:+m[1], lon:+m[2], km:null}]; sIdx = 0; return drawRes(); }
  const near = map && map.getZoom() > 6 ? map.getCenter() : {lat:HOME.lat, lng:HOME.lon};
  try { sRes = (await (await fetch(`/api/search?q=${encodeURIComponent(q)}&lat=${near.lat.toFixed(3)}&lon=${near.lng.toFixed(3)}`)).json()).results || []; } catch (e) { sRes = []; }
  if ($('#search').value.trim() !== q) return; sIdx = 0; drawRes();
}
function goRes(r, stay) {
  if (!r || !map) return; hideRes(); $('#search').blur();
  const z = ZOOM[r.kind] || (r.layer === 'roads' ? 15.5 : 16);
  if (!stay) map.flyTo({center:[r.lon, r.lat], zoom:z, duration:1800, essential:true});
  if (!sMarker) { const el = document.createElement('div'); el.className = 'mk-search'; sMarker = new maplibregl.Marker({element:el, anchor:'bottom'}); }
  sMarker.setLngLat([r.lon, r.lat]).addTo(map);
  sPopup && sPopup.remove();
  sPopup = new maplibregl.Popup({maxWidth:'300px', offset:[0, -22]}).setLngLat([r.lon, r.lat])
    .setHTML(`<b>${esc(r.name)}</b><div style="color:var(--dim);font-size:12px;text-transform:capitalize">${esc(r.kind)} · ${r.lat.toFixed(4)}, ${r.lon.toFixed(4)}</div><button class="btn pop-btn" id="pop-sethome">Set as my home</button>`).addTo(map);
  const b = sPopup.getElement().querySelector('#pop-sethome');
  b.onclick = () => { HOME.lat = +r.lat.toFixed(5); HOME.lon = +r.lon.toFixed(5); homeMarker && homeMarker.setLngLat([HOME.lon, HOME.lat]); api('/api/power', {kv:{home_lat:HOME.lat, home_lon:HOME.lon}}); b.textContent = 'Home saved'; b.disabled = true; updateMap(); };
}
$('#search').oninput = () => { clearTimeout(sTimer); sTimer = setTimeout(doSearch, 140); };
$('#search').onfocus = () => { if (sRes.length && $('#search').value.trim().length > 1) drawRes(); };
$('#search').onblur = () => setTimeout(hideRes, 120);
$('#search').onkeydown = e => {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!sRes.length) return; sIdx = (sIdx + (e.key === 'ArrowDown' ? 1 : -1) + sRes.length) % sRes.length; drawRes(); }
  else if (e.key === 'Enter') { e.preventDefault(); clearTimeout(sTimer);
    const q = $('#search').value.trim();
    if (ASKISH.test(q) || q.split(/\s+/).length > 4) return mapAsk(q);     // a sentence or a camera ask: Kore handles it
    if (sRes.length) goRes(sRes[sIdx]); else doSearch().then(() => sRes.length ? goRes(sRes[0]) : q && mapAsk(q)); }
  else if (e.key === 'Escape') { hideRes(); $('#search').blur(); }
};
/* ---------- Ask Kore on the map: the hexagon in the search box. Tap and talk, or type a sentence and press Enter.
   "pull up the camera at I-4 and 434", "nearest hospital", "take me to Disney Springs". Everything is looked up on this Mac. ---------- */
const ASKISH = /\b(cam|cams|camera|cameras|webcam|traffic|nearest|closest|near me|close to me|pull up|show me|take me|bring up|where'?s|where is|zoom to|go to|find)\b/i;
let KASK = {rec: null, kt: 0};
function kres(html) { const b = $('#kres'); b.hidden = !html; b.innerHTML = html || ''; }
function kgo(r, open) {
  if (!r || !map) return;
  hideRes(); sPopup && sPopup.remove(); map.stop();
  if (r.type === 'cam') {
    const phone = innerWidth < 761;   // keep the camera clear of the result card (card is top-left on the Mac, top on the phone)
    map.flyTo({center: [r.lon, r.lat], zoom: 13.5, duration: 1600, essential: true, offset: phone ? [0, 90] : [150, 60]});
    if (open) map.once('moveend', () => openCam({id: r.id, n: r.name, city: r.sub, st: r.st}, [r.lon, r.lat]));
  } else goRes({name: r.name, kind: r.sub || 'place', lat: r.lat, lon: r.lon, layer: ''});
}
async function mapAsk(text) {
  text = (text || '').trim(); if (!text || !map) return;
  hideRes(); $('#search').blur(); $('#kask').classList.add('busy');
  kres(`<div class="kr-say"><span class="kr-dot"></span>Looking for “${esc(text)}”…</div>`);
  let me = null;
  if (/\b(me|here|nearest|closest|where i am)\b/i.test(text) && 'ontouchstart' in window && navigator.geolocation)
    me = await new Promise(ok => navigator.geolocation.getCurrentPosition(p => ok({lat: p.coords.latitude, lon: p.coords.longitude}), () => ok(null), {timeout: 6000, maximumAge: 120000}));
  const c = map.getCenter();
  const d = await api('/api/mapask', {text, lat: +c.lat.toFixed(4), lon: +c.lng.toFixed(4), me}).catch(() => null);
  $('#kask').classList.remove('busy');
  if (!d) return kres('<div class="kr-say">Kore couldn’t answer. Is Kore Zero running?</div>');
  const mi = km => km == null ? '' : (km * 0.621 < 0.1 ? 'here' : (km * 0.621 < 10 ? (km * 0.621).toFixed(1) : Math.round(km * 0.621).toLocaleString()) + ' mi');
  const rows = (d.results || []).slice(0, 5).map((r, i) => `<button class="kr-row${i ? '' : ' on'}" data-i="${i}"><span class="kr-ic ${r.type}">${r.type === 'cam' ? '◉' : '⌖'}</span>`
    + `<span class="kr-t"><b>${esc(r.name)}</b><small>${esc(r.sub || '')}</small></span><em>${mi(r.km)}</em></button>`).join('');
  kres(`<div class="kr-say">${esc(d.say)}<button class="kr-x" aria-label="Close">✕</button></div>${rows}`);
  const box = $('#kres');
  box.querySelector('.kr-x').onclick = () => kres('');
  box.querySelectorAll('.kr-row').forEach(b => b.onclick = () => {
    box.querySelectorAll('.kr-row').forEach(x => x.classList.toggle('on', x === b)); box.classList.add('fold'); kgo(d.results[+b.dataset.i], true); });
  const more = Math.min((d.results || []).length, 5) - 1;
  if (more > 0) {      // after the first one opens, fold the list to one line so it doesn't cover the camera
    box.insertAdjacentHTML('beforeend', `<button class="kr-more">Show ${more} more</button>`);
    box.classList.add('fold');
    box.querySelector('.kr-more').onclick = () => box.classList.toggle('fold');
    box.querySelector('.kr-more').textContent = `Show ${more} more`;
  }
  if (d.results && d.results[0]) kgo(d.results[0], true);
  if (typeof toNative === 'function') toNative({type: 'tick'});
}
// Tap the hexagon: if something is typed, ask about it; if not, listen once (stops by itself when you stop talking).
async function kListen() {
  if (KASK.rec) return KASK.rec.stop();
  // In the iPhone app the page can't open the mic (needs https): the app records and hands 16 kHz pieces to window.kzMic.
  const native = typeof NATIVE !== 'undefined' && NATIVE && typeof toNative === 'function';
  let stream = null, ctx = null, node = null, rate = 16000;
  if (!native) {
    try { stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, channelCount: 1}}); }
    catch (e) { return kres('<div class="kr-say">The microphone isn’t available. Type it instead and press Enter.</div>'); }
    ctx = new AudioContext(); rate = ctx.sampleRate;
  }
  const buf = [], t0 = Date.now();
  let floor = 0.006, heard = 0, quiet = 0, done = false;
  const oldMic = window.kzMic, oldFail = window.kzMicFail;
  const stop = async () => {
    if (done) return; done = true; KASK.rec = null;
    if (native) { toNative({type: 'mic', on: false}); window.kzMic = oldMic; window.kzMicFail = oldFail; }
    else try { node.disconnect(); stream.getTracks().forEach(t => t.stop()); ctx.close(); } catch (e) {}
    $('#kask').classList.remove('rec'); $('#search').placeholder = 'Search, or ask Kore: “camera at I-4 and 434”';
    if (heard < 250) return kres('');
    kres('<div class="kr-say"><span class="kr-dot"></span>Got it…</div>');
    let text = '';
    try { text = ((await (await fetch('/api/stt', {method: 'POST', headers: {'Content-Type': 'audio/wav'}, body: wav16k(buf, rate)})).json()).text || '').trim(); } catch (e) {}
    text = text.replace(/^(hey |ok |okay )?(kore|core|cora|corey)( zero)?[,.!]?\s*/i, '').replace(/[.!?]+$/, '');
    if (!text || /^(thank you|you)$/i.test(text)) return kres('<div class="kr-say">I didn’t catch that. Tap the hexagon and try again.</div>');
    $('#search').value = text; mapAsk(text);
  };
  const feed = x => {
    if (done) return;
    let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i];
    const rms = Math.sqrt(s / x.length), ms = 1000 * x.length / rate;
    if (!heard && rms < floor * 2) floor = floor * 0.9 + rms * 0.1;
    buf.push(new Float32Array(x));
    if (rms > Math.max(0.012, floor * 3)) { heard += ms; quiet = 0; } else if (heard) quiet += ms;
    if ((heard > 250 && quiet > 900) || Date.now() - t0 > 12000 || (!heard && Date.now() - t0 > 6000)) stop();
  };
  if (native) {
    window.kzMic = b64 => { const s = atob(b64), n = s.length >> 1, x = new Float32Array(n);
      for (let i = 0; i < n; i++) { let v = s.charCodeAt(2 * i) | (s.charCodeAt(2 * i + 1) << 8); if (v > 32767) v -= 65536; x[i] = v / 32768; } feed(x); };
    window.kzMicFail = msg => { stop(); kres(`<div class="kr-say">${esc(msg)}</div>`); };
    toNative({type: 'mic', on: true});
    setTimeout(() => { if (!done && !buf.length) stop(); }, 7000);   // the app never started sending sound
  } else {
    const src = ctx.createMediaStreamSource(stream); node = ctx.createScriptProcessor(2048, 1, 1);
    node.onaudioprocess = e => feed(e.inputBuffer.getChannelData(0));
    src.connect(node); node.connect(ctx.destination);
  }
  KASK.rec = {stop}; $('#kask').classList.add('rec'); kres('');
  $('#search').value = ''; $('#search').placeholder = 'Listening… say a place or a camera';
}
$('#kask').onclick = e => { e.preventDefault(); const q = $('#search').value.trim(); q ? mapAsk(q) : kListen(); };
addEventListener('keydown', e => { if (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA' && $('#v-watch').classList.contains('on')) { e.preventDefault(); $('#search').focus(); } });
$$('#mode button').forEach(b => b.onclick = () => setMode(b.dataset.m));

function initMap() {
  map = new maplibregl.Map({container:'map', style:buildStyle(), center:[HOME.lon, HOME.lat], zoom:9, attributionControl:false, maxPitch:75, fadeDuration:100,
    pixelRatio:Math.min(devicePixelRatio || 1, 2), maxTileCacheSize:1500, refreshExpiredTiles:false, clickTolerance:4});
  /* smoother feel: glide after a flick, gentle wheel/pinch zoom */
  map.dragPan.enable({linearity:0.22, easing:t => 1 - Math.pow(1 - t, 3), deceleration:2200, maxSpeed:1600});
  map.scrollZoom.setWheelZoomRate(1 / 350); map.scrollZoom.setZoomRate(1 / 90);
  map.touchZoomRotate.enableRotation();
  map.on('error', e => { /* missing tiles offline are expected; keep the console quiet */ });
  pinClicks();
  map.once('style.load', () => {
    mapReady = true; $('#mapveil') && $('#mapveil').classList.add('gone'); addDataLayers(); setBase(base); render(); drawPins();
    setTimeout(() => fly('home'), 300);
  });
  let mmQ = null; map.on('mousemove', e => { if (mmQ) { mmQ = e; return; } mmQ = e; requestAnimationFrame(() => { const v = mmQ; mmQ = null; $('#coords').textContent = `${v.lngLat.lat.toFixed(3)}°, ${v.lngLat.lng.toFixed(3)}°  ·  zoom ${map.getZoom().toFixed(1)}`; }); });
}

/* ---------------- briefing, watch list, spikes ---------------- */
let INTEL = null;
async function loadIntel() { const d = await api('/api/intel'); if (d) { INTEL = d; intelCards(); } }
// The briefing as the AI wrote it is one long block. Show it as a lead sentence and short labelled points instead.
function briefHTML(text) {
  const lines = (text || '').replace(/\*\*/g, '').replace(/\r/g, '').split(/\n+/).map(l => l.trim()).filter(Boolean);
  let lead = ''; const items = [];
  for (const l of lines) {
    const bullet = /^([*\-•]|\d+[.)])\s+/.test(l), m = l.replace(/^([*\-•]|\d+[.)])\s+/, '').replace(/^#+\s*/, '');
    if (!lead && /^bottom line\s*[:.\-]/i.test(m)) { lead = m.replace(/^bottom line\s*[:.\-]\s*/i, ''); continue; }
    if (!lead && !bullet) { lead = m; continue; }
    items.push(m);
  }
  const li = items.map(x => { const k = x.match(/^([^:.]{3,42}):\s*(.+)$/); return k ? `<li><b>${esc(k[1])}</b>${esc(k[2])}</li>` : `<li>${esc(x)}</li>`; });
  return `${lead ? `<p class="bl">${esc(lead)}</p>` : ''}${li.length ? `<ul class="bli">${li.join('')}</ul>` : ''}`;
}
let BRIEF_OPEN = false;
function intelCards() {
  if (!INTEL) return;
  const b = INTEL.briefing || {};
  if (KZP.mine && !b.text) { const bb = $('#brief-block'); if (bb) bb.style.display = 'none'; }
  $('#brief-age').textContent = b.ts ? 'written ' + ago(new Date(b.ts * 1000)) + ' by Kore\'s local AI' : '';
  $('#brief').className = 'brief b3' + (BRIEF_OPEN ? ' open' : '');
  $('#brief').innerHTML = (b.text ? `<div class="bbody">${briefHTML(b.text)}</div>` : (KZP.mine ? '<p class="empty">Warnings and news for your area are in the live feed. Kore checks them every few minutes.</p>' : '<p class="empty">No briefing yet. Kore writes one every 6 hours with the local AI on this Mac.</p>')) +
    `<div class="act">${b.text ? `<button id="brief-open">${BRIEF_OPEN ? 'Show less' : 'Read the whole briefing'}</button><button id="brief-say">Read it to me</button>` : ''}<button id="brief-new">Write a new one</button></div>`;
  if ($('#brief-open')) $('#brief-open').onclick = () => { BRIEF_OPEN = !BRIEF_OPEN; intelCards(); };
  $('#brief-new').onclick = async () => { $('#brief-new').textContent = 'Writing… (about a minute)'; $('#brief-new').disabled = true; const r = await api('/api/briefing', {}); if (r && r.error) $('#brief-new').textContent = r.error; else loadIntel(); };
  if ($('#brief-say')) $('#brief-say').onclick = () => say(b.text);
  const an = INTEL.anomalies || {}, comp = INTEL.compound || [];
  const mine = c => FEEDMODE === 'wx' ? WX_RULE.test(c.title) : (!WX_RULE.test(c.title) || /power/i.test(c.title));
  const rows = [...comp.filter(mine).map(c => `<div class="wl l${c.level}"><i></i><div><b>${esc(c.title)}</b><span>${esc(c.why)}</span></div></div>`),
    ...(an.items || []).filter(a => FEEDMODE === 'wx' ? /alert|weather|quake/i.test(a.label) : !/weather alert|quake/i.test(a.label)).map(a => `<div class="wl"><i></i><div><b>Unusual spike</b><span>${esc(a.text)}</span></div></div>`)];
  $('#watch').innerHTML = rows.join('') || `<div class="empty">Nothing unusual. ${an.learning ? `Still learning what is normal (${an.hours_of_history} h of history so far; spike alerts start after a day).` : ''}</div>`;
}
function say(text) { speakText(text); }

/* ---------------- data loading ---------------- */
async function loadSnap() { const s = await api('/api/snapshot'); if (s && s.items) { SNAP = s; render(); } }
async function loadAir() { if (!L.aircraft.on || !ST.online) return; const a = await api('/api/aircraft'); if (a && a.ac) { AIR = a; if (mapReady) updateMap(); drawLayerList(); } }
(async () => {
  await pollStatus();
  initMap();
  fetch('assets/local_places.json').then(r => r.json()).then(j => { PLACES = j.places; render(); }).catch(() => {});
  fetch('/worldmonitor/data/infra.json').then(r => r.json()).then(j => { INFRA = j; render(); }).catch(() => {});
  fetch('/worldmonitor/data/countries.json').then(r => r.json()).then(j => { COUNTRIES = j; render(); }).catch(() => {});
  loadSnap();
  setInterval(loadSnap, 60000); setInterval(pollStatus, 20000); setInterval(loadAir, 90000);
  loadSupplies(); loadPower(); loadModels(); loadIntel(); setInterval(loadIntel, 60000);
})();

/* ---------------- tabs ---------------- */
$$('#tabs button').forEach(b => b.onclick = () => {
  b.scrollIntoView({inline: 'center', block: 'nearest', behavior: 'smooth'});
  const view = b.dataset.v === 'map' ? 'watch' : b.dataset.v;   // phone: the Map tab is the Watch map on its own
  document.body.classList.toggle('mapview', b.dataset.v === 'map');
  $$('#tabs button').forEach(x => x.classList.toggle('on', x === b)); $$('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + view));
  if (view === 'watch' && map) setTimeout(() => map.resize(), 50);
  if (b.dataset.v === 'system') { systemView(); drawPhone(); }
  if (b.dataset.v === 'ask') ctxView();
  if (b.dataset.v === 'plan') { drawPlan(); drawRadios(); drawFam(); loadField().then(() => { drawPlan(); homePlan(); }); }
  if (b.dataset.v === 'cyber') drawCyber();
  if (b.dataset.v === 'library') { drawLibrary(); setTimeout(() => $('#libq').focus(), 60); }
});

/* ---------------- supplies ---------------- */
// key: [label, default unit, per-person use a day, color, icon path]
const CATS = {
  water:['Water','gallons',1,'#4fc3f7','<path d="M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z"/>'],
  food:['Food','meals',3,'#3ddc97','<path d="M4 11h16a8 8 0 0 1-16 0zM7 11V8M12 11V6M17 11V8M9 21h6"/>'],
  medical:['Medical','',0,'#ff5c7a','<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M9 6V4h6v2M12 10v6M9 13h6"/>'],
  fuel:['Fuel','gallons',0,'#ffb547','<path d="M4 21V5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v16M3 21h13M15 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3M7 7h5"/>'],
  power:['Batteries & power','',0,'#ffe066','<rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 11v2M11.5 9l-2 3h3l-2 3"/>'],
  hygiene:['Hygiene','',0,'#a78bfa','<path d="M8 3h5v4H8zM7 7h7l1 3v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V10z"/><path d="M13 5h3"/>'],
  tools:['Tools & gear','',0,'#2ee6d6','<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>'],
  docs:['Documents & cash','',0,'#9fd36b','<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 9v.01M18 15v.01"/>'],
  other:['Other','',0,'#7f93a8','<circle cx="12" cy="12" r="9"/><path d="M8 12h.01M12 12h.01M16 12h.01"/>']};
const sicon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${(CATS[k] || CATS.other)[4]}</svg>`;
// must-have list (FEMA / Red Cross basics, Florida hurricane focus): [name, category, unit, pattern that counts as "have it"]
const CHECK = [['Drinking water','water','gallons',/water(?!.*filter)/i], ['Water filter','water','',/filter|lifestraw|sawyer|berkey/i],
  ['Shelf-stable food','food','meals',/can|rice|bean|meal|soup|pasta|oat|food|tuna|peanut/i], ['Manual can opener','tools','',/opener/i],
  ['First-aid kit','medical','',/first.?aid/i], ['Prescription meds, 30 days','medical','days',/prescri|meds|medication|insulin/i],
  ['Pain and fever medicine','medical','',/ibuprofen|tylenol|acetaminophen|advil|aspirin|motrin/i],
  ['Flashlights or headlamps','tools','',/flashlight|headlamp|lantern/i], ['AA and AAA batteries','power','',/batter|\baaa?\b/i],
  ['NOAA weather radio','tools','',/radio/i], ['Propane or stove fuel','fuel','',/propane|butane|stove fuel|camp fuel/i],
  ['Generator fuel, if you have one','fuel','gallons',/gas(oline)?\b|generator fuel/i], ['Unscented bleach','hygiene','',/bleach/i], ['Toilet paper','hygiene','rolls',/toilet|\btp\b/i],
  ['Trash bags','hygiene','',/trash|garbage|contractor bag/i], ['Wipes and sanitizer','hygiene','',/wipe|sanitiz/i],
  ['Fire extinguisher','tools','',/extinguish/i], ['Duct tape and tarp','tools','',/duct|tarp/i],
  ['Cash in small bills','docs','dollars',/cash/i], ['Copies of IDs and papers','docs','',/\bid\b|document|copies|passport|insurance|papers/i]];
let INV = {items:[], kv:{}}, SQ = '', SLOC = '';
async function loadSupplies() { const d = await api('/api/inventory'); if (d) { INV = d;
  if (!INV.kv.ppl_base) { INV.kv.ppl_base = String(people()); api('/api/inventory', {kv:{ppl_base:INV.kv.ppl_base}}); }
  drawSupplies(); } }
function people() { return Math.max(1, parseInt(INV.kv.people || 2)); }
const sgoal = () => +INV.kv.supply_goal || 30;
const dayStr = d => d === Infinity ? '∞' : d < 1 ? '<1' : Math.floor(d).toLocaleString();
const expIn = i => i.expires ? Math.round((new Date(i.expires + 'T12:00') - new Date(today() + 'T12:00')) / 864e5) : null;
// water and food per-day numbers grow with the household: stored for kv.ppl_base people, shown and counted for people() now
const PSCALE = new Set(['water', 'food']);
const pbase = () => +INV.kv.ppl_base || people();
const ipd = i => +i.per_day > 0 ? (PSCALE.has(i.category) ? +i.per_day * people() / pbase() : +i.per_day) : 0;
function supDays() { const days = {}; for (const it of INV.items) if (ipd(it) > 0) days[it.category] = (days[it.category] || 0) + it.qty / ipd(it); return days; }

let STAB = 'have', SCAT = '';
const MUSTC = ['medical', 'hygiene', 'water', 'food'];
function drawSupplies() {
  const P = people(), G = sgoal(), days = supDays(), items = INV.items;
  $('#people').textContent = P;
  $$('#sgoal button').forEach(b => b.classList.toggle('on', +b.dataset.g === G));
  $('#sup-sub').textContent = `${P === 2 ? '2 people' : P + (P === 1 ? ' person' : ' people')} · goal ${G === 14 ? '2 weeks' : G === 30 ? '1 month' : '3 months'}`;
  // hero: how long the home lasts = the shortest of water, food and fuel that are counted
  const K = [['water', 'Water'], ['food', 'Food'], ['fuel', 'Fuel']], counted = K.filter(([k]) => days[k] != null);
  const lim = counted.length ? Math.min(...counted.map(([k]) => days[k])) : null, first = counted.find(([k]) => days[k] === lim);
  const st = d => d == null ? 'none' : d < G / 3 ? 'bad' : d < G ? 'warn' : 'ok';
  const missingK = K.filter(([k]) => days[k] == null).map(([, n]) => n.toLowerCase());
  const why = lim == null ? 'Add water, food or fuel with “used per day” to count days.'
    : (lim >= G ? `Every counted supply meets your ${G}-day goal.` : `${first[1]} runs out first.`) + (missingK.length ? ` ${missingK.join(' and ').replace(/^./, c => c.toUpperCase())} ${missingK.length > 1 ? "aren't" : "isn't"} counted yet.` : '');
  $('#shero').innerHTML = `<div class="k">Your home can last</div>
    <div class="big s-${st(lim)}">${lim == null ? '—' : dayStr(lim)} <span>days</span></div><div class="why">${esc(why)}</div>
    <div class="s2-bars">${K.map(([k, n]) => { const d = days[k];
      return `<div class="s2-bar"><div class="bt"><b><i style="color:${CATS[k][3]}">${sicon(k)}</i>${n}</b><span class="${d == null ? 'dim' : ''}">${d == null ? 'Not counted' : dayStr(d) + ' days'}</span></div>
        <div class="trk"><i style="width:${d == null ? 0 : Math.min(100, d / G / 1.4 * 100)}%;background:${CATS[k][3]}"></i><u style="left:${100 / 1.4}%" title="Goal"></u></div></div>`; }).join('')}</div>`;
  // what's on the buy list: items under their minimum, plus must-have basics not in Supplies at all
  const have = CHECK.map(([n, c, u, re]) => items.some(i => re.test(i.name) && +i.qty > 0));
  const shop = items.filter(i => i.min_qty != null && i.min_qty !== '' && +i.qty < +i.min_qty);
  const missing = CHECK.map((c, j) => ({c, j})).filter(x => !have[x.j] && !shop.some(i => x.c[3].test(i.name)));
  const exp = items.filter(i => (expIn(i) ?? 999) <= 90).sort((a, b) => a.expires.localeCompare(b.expires));
  const nBuy = shop.length + missing.length;
  $('#stabs').innerHTML = [['have', 'Have', 0], ['buy', 'To buy', nBuy], ['exp', 'Expiring', exp.length]]
    .map(([k, n, c]) => `<button data-t="${k}" class="${STAB === k ? 'on' : ''}">${n}${c ? `<em class="${k}">${c}</em>` : ''}</button>`).join('');
  $$('#stabs button').forEach(b => b.onclick = () => { STAB = b.dataset.t; drawSupplies(); });
  const row = (i, right) => `<div class="s2-row" data-id="${i.id}"><div class="ic" style="--c:${(CATS[i.category] || CATS.other)[3]}">${i.photo ? `<img src="${esc(i.photo)}" alt="">` : sicon(i.category)}</div>
    <div class="nm"><b>${esc(i.name)}</b><small>${esc(i.sub || '')}</small></div>${right}</div>`;
  const shortNote = i => (i.notes || '').split(/(?<=[.;])\s/)[0].replace(/\.$/, '');
  const pane = $('#spane');
  if (STAB === 'buy') {
    const tag = c => MUSTC.includes(c) ? '<span class="tag must">Must</span>' : '<span class="tag soon">Soon</span>';
    const line = i => `<div class="s2-row buy" data-id="${i.id}"><button class="ck" aria-label="Bought it"></button>
      <div class="nm"><b>${esc(i.name)}</b><small>${+i.qty > 0 ? `Have ${+i.qty} · need ${+i.min_qty}` : +i.min_qty > 1 ? `Need ${+i.min_qty}${i.unit ? ' ' + esc(i.unit) : ''}` : esc(shortNote(i))}</small></div>${tag(i.category)}</div>`;
    const first = shop.filter(i => MUSTC.includes(i.category)), later = shop.filter(i => !MUSTC.includes(i.category));
    pane.innerHTML = (nBuy ? '' : '<div class="s2-empty">Nothing to buy right now. You are stocked.</div>')
      + (first.length ? `<h3><span>Get first</span><span>tap the box when bought</span></h3><div class="s2-card">${first.map(line).join('')}</div>` : '')
      + (later.length ? `<h3><span>Gear and power</span><span>${later.length} item${later.length === 1 ? '' : 's'}</span></h3><div class="s2-card">${later.map(line).join('')}</div>` : '')
      + (missing.length ? `<h3><span>Basics you don't have yet</span><span>${missing.length}</span></h3><div class="s2-card">${missing.map(({c, j}) =>
          `<div class="s2-row buy" data-j="${j}"><button class="ck" aria-label="Got it"></button><div class="nm"><b>${esc(c[0])}</b><small>${CATS[c[1]][0]}</small></div>${tag(c[1])}</div>`).join('')}</div>` : '')
      + (nBuy ? `<button class="s2-copy" id="shopcopy">Copy shopping list</button>` : '');
    $$('#spane .s2-row[data-id]').forEach(el => { const i = items.find(x => x.id == el.dataset.id);
      el.onclick = ev => { if (ev.target.closest('.ck')) return; editItem(i); };
      el.querySelector('.ck').onclick = async () => { el.classList.add('done'); await api('/api/inventory', {row:{...i, qty:Math.max(+i.qty, +i.min_qty)}}); setTimeout(loadSupplies, 350); }; });
    $$('#spane .s2-row[data-j]').forEach(el => { const [n, c, u] = CHECK[el.dataset.j];
      el.onclick = ev => { if (ev.target.closest('.ck')) return; editItem(null, c, n, u); };
      el.querySelector('.ck').onclick = async () => { el.classList.add('done'); await api('/api/inventory', {row:{name:n, category:c, unit:u || null, qty:1}}); setTimeout(loadSupplies, 350); }; });
    const lines = [...shop.map(i => `${i.name} (have ${+i.qty}, need ${+i.min_qty})`), ...missing.map(({c}) => c[0])];
    if ($('#shopcopy')) $('#shopcopy').onclick = async () => { await navigator.clipboard.writeText('Kore Zero shopping list\n' + lines.map(t => '- ' + t).join('\n')); $('#shopcopy').textContent = 'Copied'; setTimeout(() => $('#shopcopy').textContent = 'Copy shopping list', 1500); };
  } else if (STAB === 'exp') {
    pane.innerHTML = exp.length ? `<div class="s2-card">${exp.map(i => { const e = expIn(i);
      return row({...i, sub:'Expires ' + i.expires}, `<span class="tag ${e < 0 ? 'must' : 'soon'}">${e < 0 ? 'Expired' : e === 0 ? 'Today' : 'In ' + e + ' d'}</span>`); }).join('')}</div>`
      : '<div class="s2-empty">Nothing expires in the next 90 days.<br>Add dates to food, medicine and batteries to track them.</div>';
    $$('#spane .s2-row').forEach(el => el.onclick = () => editItem(items.find(x => x.id == el.dataset.id)));
  } else {
    const owned = items.filter(i => +i.qty > 0), cats = Object.keys(CATS).filter(k => owned.some(i => i.category === k));
    if (SCAT && !cats.includes(SCAT)) SCAT = '';
    pane.innerHTML = `<div class="s2-chips"><button data-c="" class="${SCAT ? '' : 'on'}">All ${owned.length}</button>${cats.map(k =>
        `<button data-c="${k}" class="${SCAT === k ? 'on' : ''}"><i style="color:${CATS[k][3]}">${sicon(k)}</i>${CATS[k][0].replace(' & ', ' & ')}</button>`).join('')}</div>`
      + (cats.filter(k => !SCAT || k === SCAT).map(k => { const list = owned.filter(i => i.category === k).sort((a, b) => a.name.localeCompare(b.name)), d = days[k];
        const low = list.filter(i => i.min_qty != null && i.min_qty !== '' && +i.qty < +i.min_qty).length;
        const right = d != null ? (d >= G ? '<span class="ok">Goal met</span>' : `<span class="warn">${dayStr(G - d)} days short</span>`) : low ? `<span class="warn">${low} low</span>` : '<span class="ok">All good</span>';
        return `<h3><span>${CATS[k][0]}</span>${right}</h3><div class="s2-card">${list.map(i => row({...i, sub:[ipd(i) > 0 ? 'Lasts ' + dayStr(i.qty / ipd(i)) + ' days' : '', shortNote(i), i.location].filter(Boolean).join(' · ')},
          `<button class="q" aria-label="Change amount"><b>${(+i.qty).toLocaleString()}</b><small>${esc(i.unit || '')}</small></button>`)).join('')}</div>`; }).join('')
        || '<div class="s2-empty">Nothing added yet. Tap + Add item, or say it.</div>');
    $$('#spane .s2-chips button').forEach(b => b.onclick = () => { SCAT = b.dataset.c; drawSupplies(); });
    $$('#spane .s2-row').forEach(el => { const i = items.find(x => x.id == el.dataset.id);
      el.onclick = ev => { if (ev.target.closest('.q, .qs')) return; editItem(i); };
      el.querySelector('.q').onclick = () => { $$('#spane .qs').forEach(x => x.remove());
        const qs = document.createElement('div'); qs.className = 'qs';
        qs.innerHTML = `<button aria-label="Used one">−</button><b>${(+i.qty).toLocaleString()}</b><button aria-label="Added one">+</button>`;
        el.appendChild(qs); let n = +i.qty, t = null;
        const step = dlt => { n = Math.max(0, n + dlt); qs.querySelector('b').textContent = n.toLocaleString(); clearTimeout(t);
          t = setTimeout(async () => { await api('/api/inventory', {row:{...i, qty:n}}); loadSupplies(); }, 900); };
        const [m, p] = qs.querySelectorAll('button'); m.onclick = () => step(-1); p.onclick = () => step(1); }; });
  }
}
let iPhoto = null;
function perDayHint() { const f = $('#itemform'), c = CATS[f.category.value];
  $('#perday-hint').textContent = c && c[2] ? `Tip: ${people()} people use about ${c[2] * people()} ${c[1]} of ${c[0].toLowerCase()} a day. Fill "Used per day" to see how many days this lasts.` : ''; }
function editItem(i, cat, name, unit) {
  const f = $('#itemform'); f.reset(); iPhoto = null;
  f.category.innerHTML = Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('');
  f.id.value = '';
  if (i) { for (const k of ['id','name','category','qty','unit','location','expires','per_day','min_qty','notes']) if (f[k]) f[k].value = i[k] ?? ''; if (ipd(i) > 0) f.per_day.value = +ipd(i).toFixed(2); }
  else { f.category.value = cat || 'water'; const c = CATS[f.category.value]; f.name.value = name || ''; f.unit.value = unit ?? c[1]; if (c[2] && f.unit.value === c[1]) f.per_day.value = c[2] * people(); }
  $('#formtitle').textContent = i ? 'Edit item' : 'Add an item'; $('#itemdel').hidden = !i;
  $('#iphoto').innerHTML = i && i.photo ? `<img src="${esc(i.photo)}">` : sicon(f.category.value);
  perDayHint(); $('#sdrawer').hidden = false; setTimeout(() => (name ? f.qty : f.name).focus(), 50);
}
$('#itemform').category.onchange = e => { const c = CATS[e.target.value], f = $('#itemform');
  if (c && !f.unit.value) f.unit.value = c[1]; if (c && c[2] && !f.per_day.value) f.per_day.value = c[2] * people();
  if (!iPhoto && !(f.id.value && INV.items.find(i => i.id == f.id.value)?.photo)) $('#iphoto').innerHTML = sicon(e.target.value); perDayHint(); };
$('#itemform').onsubmit = async e => { e.preventDefault(); const f = e.target, r = {};
  for (const k of ['id','name','category','qty','unit','location','expires','per_day','min_qty','notes']) r[k] = f[k].value === '' ? null : String(f[k].value).trim();
  for (const k of ['qty','per_day','min_qty']) if (r[k] != null) r[k] = +r[k];
  if (r.per_day > 0 && PSCALE.has(r.category)) r.per_day = r.per_day * pbase() / people();
  const res = await api('/api/inventory', {row:r}), id = r.id || (res && res.id);
  if (iPhoto && id) await fetch('/api/photo?kind=item&id=' + id, {method:'POST', headers:{'Content-Type':'image/jpeg'}, body:iPhoto});
  $('#sdrawer').hidden = true; loadSupplies(); };
$('#itemclear').onclick = () => $('#sdrawer').hidden = true;
$('#sdrawer').onclick = e => { if (e.target.id === 'sdrawer') $('#sdrawer').hidden = true; };
$('#itemdel').onclick = async () => { const id = $('#itemform').id.value; if (id && confirm('Delete this item?')) { await api('/api/inventory', {delete:id}); $('#sdrawer').hidden = true; loadSupplies(); } };
$('#sadd').onclick = () => editItem(null);
$('#ssay').onclick = () => { const v = document.querySelector('[aria-label^="Kore voice"]'); if (v) v.click(); else editItem(null); };
$('#sq').oninput = e => { SQ = e.target.value; drawSupplies(); };
const setPeople = async n => { if (!INV.kv.ppl_base) await api('/api/inventory', {kv:{ppl_base:String(people())}}); await api('/api/inventory', {kv:{people:Math.max(1, Math.min(20, n))}}); loadSupplies(); loadPower(); };
$('#ppl-dn').onclick = () => setPeople(people() - 1); $('#ppl-up').onclick = () => setPeople(people() + 1);
$$('#sgoal button').forEach(b => b.onclick = async () => { await api('/api/inventory', {kv:{supply_goal:+b.dataset.g}}); loadSupplies(); });
$('#iphoto-in').onchange = async e => { const fl = e.target.files[0]; if (!fl) return; iPhoto = await shrink(fl); $('#iphoto').innerHTML = `<img src="${URL.createObjectURL(iPhoto)}">`; };
$('#iphoto').ondragover = e => e.preventDefault();
$('#iphoto').ondrop = async e => { e.preventDefault(); const fl = e.dataTransfer.files[0]; if (fl && fl.type.startsWith('image/')) { iPhoto = await shrink(fl); $('#iphoto').innerHTML = `<img src="${URL.createObjectURL(iPhoto)}">`; } };

/* ---------------- power ---------------- */
/* ---------------- power: sources, devices, runtime ---------------- */
let PWR = {devices:[], kv:{}};
const IC = {
  station:'<rect x="3" y="7" width="16" height="10" rx="2"/><path d="M21 11v2M11.5 9l-2 3h3l-2 3"/>',
  bank:'<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M10 6h4M12.5 9l-2 3h3l-2 3"/>',
  ups:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8"/><circle cx="12" cy="17" r="1"/>',
  battery:'<rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 11v2M6 10v4M10 10v4"/>',
  generator:'<rect x="3" y="8" width="18" height="11" rx="2"/><path d="M7 8V5h10v3M12.5 11l-2 3h3l-2 3"/>',
  solar:'<path d="M3 18 6 8h12l3 10z"/><path d="M4.5 13h15M10 8l-1 10M14 8l1 10"/>',
  kitchen:'<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M6 10h12M9 5v2M9 13v3"/>',
  medical:'<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/><path d="M12 10v4M10 12h4"/>',
  comms:'<path d="M2 9a15 15 0 0 1 20 0M5 12.5a10 10 0 0 1 14 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1"/>',
  lighting:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',
  comfort:'<circle cx="12" cy="12" r="2"/><path d="M12 10c0-4 1-7 4-7 2 0 2 3 0 5zM14 12c4 0 7 1 7 4 0 2-3 2-5 0zM12 14c0 4-1 7-4 7-2 0-2-3 0-5zM10 12c-4 0-7-1-7-4 0-2 3-2 5 0z"/>',
  computers:'<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4"/>',
  tools:'<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  other:'<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>'};
const icon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${IC[k] || IC.other}</svg>`;
const SRC_T = {station:'Power station', bank:'Power bank', ups:'UPS battery backup', battery:'Battery (12 V, deep-cycle)', generator:'Generator', solar:'Solar panels'};
const LOAD_T = {medical:'Medical', comms:'Communications', kitchen:'Kitchen & food', lighting:'Lighting', comfort:'Heating & cooling', computers:'Computers & TV', tools:'Tools & pumps', other:'Other'};
const CAT_COL = {medical:'#ff5c7a', comms:'#4fc3f7', kitchen:'#3ddc97', lighting:'#ffe066', comfort:'#a78bfa', computers:'#2ee6d6', tools:'#ffb547', other:'#7f93a8'};
const STORE = ['station', 'bank', 'ups', 'battery'];
const QUICK = [['Refrigerator','kitchen',60,24], ['Chest freezer','kitchen',40,24], ['Microwave','kitchen',1000,0.25], ['Coffee maker','kitchen',800,0.2],
  ['CPAP','medical',40,8], ['Oxygen concentrator','medical',300,24], ['Wi-Fi router','comms',12,24], ['Starlink','comms',50,12], ['Phone charging','comms',10,3],
  ['Weather radio','comms',5,6], ['LED bulb','lighting',9,5], ['Lantern','lighting',5,6], ['Box fan','comfort',50,8], ['Window AC','comfort',600,8],
  ['Space heater','comfort',1500,3], ['Laptop','computers',60,6], ['TV','computers',80,4], ['Well pump','tools',1000,1]];
const PRI = {2:['Battery','must'], 1:['Generator','nice'], 0:['Off','off']};
const pmode = () => PWR.kv.plan_mode || 'must';
const counts = d => d.priority == 2;   // 2 = on the battery, 1 = on the generator, 0 = not on backup
const planned = d => /planned|not bought/i.test(`${d.name} ${d.notes || ''}`);
const fmtWh = w => w >= 10000 ? (w / 1000).toFixed(1) + ' kWh' : Math.round(w).toLocaleString() + ' Wh';
const today = () => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; };
const daysAgo = d => d ? Math.max(0, Math.round((new Date(today() + 'T12:00') - new Date(d + 'T12:00')) / 864e5)) : null;

async function loadPower() { const d = await api('/api/power'); if (d) { PWR = d; drawPower();
  if (d.kv.home_lat && d.kv.home_lon) { HOME.lat = +d.kv.home_lat; HOME.lon = +d.kv.home_lon; if (homeMarker) homeMarker.setLngLat([HOME.lon, HOME.lat]); } } }

function powerMath() {
  const src = PWR.devices.filter(d => d.kind === 'source'), loads = PWR.devices.filter(d => d.kind === 'load'), sh = +PWR.kv.sun_hours || 5;
  const store = src.filter(d => STORE.includes(d.type));
  const cap = store.reduce((s, d) => s + (+d.wh || 0) * (d.qty || 1), 0);
  const usable = store.reduce((s, d) => s + (+d.wh || 0) * (d.qty || 1) * (d.charge == null || planned(d) ? 100 : +d.charge) / 100 * 0.85, 0);
  const out = src.filter(d => d.type !== 'solar' && d.type !== 'bank').reduce((s, d) => s + (+d.watts || 0) * (d.qty || 1), 0);
  // solar: the panels, held to what the battery can take in. A station's "solar input" is a limit, not more panels
  // (it only counts as panels when no panels are entered).
  const panels = src.reduce((s, d) => s + (d.type === 'solar' ? (+d.watts || 0) * (d.qty || 1) : 0), 0);
  const inputs = src.reduce((s, d) => s + (+d.solar_w || 0) * (d.qty || 1), 0);
  const solarW = panels && inputs ? Math.min(panels, inputs) : panels || inputs, solar = solarW * sh * 0.75;
  const inc = loads.filter(counts), need = inc.reduce((s, d) => s + (+d.watts || 0) * (d.qty || 1) * (+d.hours || 0), 0);
  const peak = inc.filter(d => +d.hours > 0).reduce((s, d) => s + (+d.watts || 0) * (d.qty || 1), 0);
  // days = with no sun: the number shown everywhere, so nobody plans on more than they have. Never "forever":
  // clouds, storms, winter and night all cut solar. sunDays = clear days (null when the sun covers a clear day's use).
  const net = need - solar, days = usable > 0 && need > 0 ? usable / need : null, sunDays = days == null || net <= 0 ? null : usable / net;
  const due = store.filter(d => !planned(d) && ((d.charge != null && +d.charge < 50) || (daysAgo(d.charged) ?? 0) > 90));
  const gen = src.filter(d => d.type === 'generator');
  return {src, loads, inc, cap, usable, out, solar, solarW, need, peak, days, sunDays, due, gen, sh};
}
function powerSummary() {   // what Kore's AI is told
  const m = powerMath();
  return `Power plan: ${m.src.map(d => d.name + (planned(d) ? ' (planned, not bought yet)' : '')).join(', ')}. On the battery: ${m.inc.map(d => d.name).join(', ')} = ${fmtWh(m.need)} a day. On the generator: ${m.loads.filter(d => d.priority == 1).map(d => d.name).join(', ') || 'nothing'}` +
    (m.solar ? `, solar adds about ${fmtWh(m.solar)} a day` : '') + `, a full battery lasts ${m.days != null ? m.days.toFixed(1) + ' days with no sun' + (m.sunDays ? `, about ${m.sunDays.toFixed(1)} days with full sun` : m.solar ? ' (clear days can refill it, but clouds and storms cut solar a lot)' : '') : 'n/a (no batteries or devices entered)'}.` +
    (m.due.length ? ` Needs charging: ${m.due.map(d => d.name).join(', ')}.` : '');
}

function drawPower() {
  const m = powerMath(), L = m.loads, wh = x => (+x.watts || 0) * (x.qty || 1) * (+x.hours || 0);
  const bat = m.src.filter(x => x.type !== 'generator'), gen = m.gen;
  const onBat = L.filter(x => x.priority == 2).sort((a, b) => wh(b) - wh(a)), onGen = L.filter(x => x.priority == 1).sort((a, b) => wh(b) - wh(a));
  const off = L.filter(x => x.priority == 0), banks = bat.filter(x => x.type === 'bank');
  const mainBat = bat.filter(x => x.type !== 'bank'), noSun = m.usable && m.need ? m.usable / m.need : null;
  const dstr = d => d >= 10 ? Math.round(d) : d >= 1.75 ? Math.round(d * 2) / 2 : d >= 1 ? '1' : Math.round(d * 24) + ' hours';
  // hero
  const dd = d => { const s = String(dstr(d)); return /hours/.test(s) ? s : s + (s === '1' ? ' day' : ' days'); };
  const head = !m.cap ? 'Add your battery' : noSun ? `Lasts about ${dd(noSun)} with no sun` : 'Add the devices you need';
  const why = !m.cap ? 'Add a power station or battery to see how long your gear runs.'
    : !noSun ? 'Add the things you would keep on to see how long the battery lasts.'
    : m.solar >= m.need ? 'On a clear day your solar can refill what you use, so it stretches much longer. Clouds, storms and winter cut solar a lot, so plan on the no-sun number.'
    : m.solar ? `With full sun, about ${dd(m.sunDays)}. Your solar covers about ${Math.round(100 * m.solar / m.need)}% of a day's use on a clear day.`
    : 'Cut hours on the biggest devices to make it last longer, or add solar panels.';
  const pl = mainBat.some(planned);
  $('#phero').innerHTML = `<div class="k">When the power goes out${pl ? ' · once you have the battery' : ''}</div><div class="big">${head}</div><div class="why">${why}</div>
    <div class="p2-flow"><div><b>${Math.round(m.solar).toLocaleString()}</b><small>Wh sun a day</small></div><span>→</span>
    <div><b>${Math.round(m.cap).toLocaleString()}</b><small>Wh battery</small></div><span>→</span>
    <div><b>${Math.round(m.need).toLocaleString()}</b><small>Wh used a day</small></div></div>`;
  // device row
  const thumb = (x, col) => x.photo ? `<img class="p2-thumb" src="${esc(x.photo)}" alt="" style="--c:${col}">` : `<i class="p2-dot" style="background:${col}"></i>`;
  const row = (x, col) => `<div class="s2-row p2-dev" data-id="${x.id}">${thumb(x, col)}
    <div class="nm"><b>${esc(x.name.replace(/\s*\(planned\)/i, ''))}${x.qty > 1 ? ` ×${x.qty}` : ''}</b><small>${(+x.watts).toLocaleString()} W · ${+x.hours >= 24 ? 'all day' : x.hours + ' h a day'}${x.location ? ' · ' + esc(x.location) : ''}</small></div>
    <div class="p2-wh"><b>${Math.round(wh(x)).toLocaleString()}</b><small>Wh</small></div><button class="pri ${PRI[x.priority][1]}" title="Tap to move it">${PRI[x.priority][0]}</button></div>`;
  const COLS = ['#7da7ff', '#4fc3f7', '#9fd36b', '#ffe066', '#a78bfa', '#2ee6d6', '#ff8a65'];
  const pill = xs => xs.length && xs.every(planned) ? '<span class="tag p2-plan">Not bought yet</span>' : xs.some(planned) ? '<span class="tag p2-plan">Partly bought</span>' : xs.length ? '<span class="tag p2-own">Have it</span>' : '';
  const sname = xs => xs.map(x => x.type === 'solar' ? `${(+x.watts).toLocaleString()} W solar` : esc(x.name.replace(/\s*\(.*?\)/g, '').replace(/^Anker SOLIX /, 'Anker ').replace(/ dual fuel generator$/i, ' generator'))).join(' + ');
  const frac = m.solar ? Math.min(1, m.need / m.solar) : m.usable ? Math.min(1, m.need / m.usable) : 0;
  const fuelD = typeof supDays === 'function' && INV.items.length ? supDays().fuel : null;
  if (!INV.items.length && !drawPower.waited) { drawPower.waited = 1; loadSupplies().then(drawPower); }
  const srcPic = xs => { const p = xs.find(x => x.photo); return p ? `<img src="${esc(p.photo)}" alt="">` : ''; };
  let html = '';
  if (mainBat.length || onBat.length) html += `<div class="p2-card" data-src="${mainBat.map(x => x.id).join(',')}"><div class="p2-sh"><div class="p2-ic" style="--c:#4fc3f7">${srcPic(mainBat) || icon('station')}</div>
      <div class="nm"><b>${mainBat.length ? sname(mainBat) : 'Battery'}</b><small>${mainBat.find(x => x.location)?.location ? esc(mainBat.find(x => x.location).location) + ' · ' : ''}runs your gear</small></div>${pill(mainBat)}</div>
    <div class="p2-meter">${onBat.map((x, i) => `<i style="flex:${wh(x)};background:${COLS[i % COLS.length]}"></i>`).join('')}<i style="flex:${Math.max(0, (m.solar || m.usable) - m.need)};background:transparent"></i></div>
    <div class="p2-ml"><span>${Math.round(m.need).toLocaleString()} of ${Math.round(m.solar || m.usable).toLocaleString()} Wh ${m.solar ? 'solar' : 'battery'} a day</span><span class="${frac >= 1 ? 'warn' : ''}">${Math.round(100 * (m.solar || m.usable ? m.need / (m.solar || m.usable) : 0))}%</span></div>
    ${onBat.map((x, i) => row(x, COLS[i % COLS.length])).join('') || '<div class="s2-empty">Nothing on the battery yet. Add a device and pick “The battery.”</div>'}</div>`;
  if (gen.length || onGen.length) html += `<div class="p2-card" data-src="${gen.map(x => x.id).join(',')}"><div class="p2-sh"><div class="p2-ic" style="--c:#f5a623">${srcPic(gen) || icon('generator')}</div>
      <div class="nm"><b>${gen.length ? sname(gen) : 'Generator'}</b><small>${gen[0]?.location ? esc(gen[0].location) + ' · ' : ''}fridge and big things</small></div>${pill(gen)}</div>
    ${fuelD != null ? `<div class="p2-meter"><i style="flex:${Math.min(fuelD, 14)};background:#f5a623"></i><i style="flex:${Math.max(0, 14 - fuelD)};background:transparent"></i></div>
    <div class="p2-ml"><span>Fuel on hand (from Supplies)</span><span class="${fuelD < 7 ? 'warn' : 'fuel'}">${dayStr(fuelD)} days</span></div>` : ''}
    ${onGen.map(x => row(x, '#f5a623')).join('') || '<div class="s2-empty">Nothing on the generator yet.</div>'}
    ${mainBat.length && gen.length ? `<div class="s2-row"><i class="p2-dot" style="background:#f5a623"></i><div class="nm"><b>Charges the ${esc(mainBat[0].name.split(' ').slice(-1)[0])}</b><small>Cloudy days · while it runs</small></div><div class="p2-wh"><b>—</b></div></div>` : ''}</div>`;
  if (off.length || banks.length) html += `<h3 class="p2-h">Own battery or not on backup</h3><div class="s2-card">${[...off.map(x => `<div class="s2-row p2-dev" data-id="${x.id}">${x.photo ? thumb(x, '#8a94a6') : ''}
      <div class="nm"><b>${esc(x.name)}${x.qty > 1 ? ` ×${x.qty}` : ''}</b><small>${+x.watts ? 'Not on backup' : 'Charges itself in the sun'}</small></div><button class="pri off" title="Tap to move it">Off</button></div>`),
    ...banks.map(x => `<div class="s2-row p2-src" data-id="${x.id}">${x.photo ? thumb(x, '#4fc3f7') : ''}<div class="nm"><b>${esc(x.name)}</b><small>${fmtWh(x.wh || 0)} · keep it charged</small></div></div>`)].join('')}</div>`;
  $('#pcards').innerHTML = html;
  $$('#pcards .p2-dev').forEach(el => { const x = PWR.devices.find(v => v.id == el.dataset.id);
    el.onclick = e => { if (e.target.closest('.pri')) return; editDev(x); };
    el.querySelector('.pri').onclick = async () => { await api('/api/power', {dev:{...x, priority:x.priority == 2 ? 1 : x.priority == 1 ? 0 : 2}}); loadPower(); }; });
  $$('#pcards .p2-src').forEach(el => el.onclick = () => editDev(PWR.devices.find(v => v.id == el.dataset.id)));
  $$('#pcards .p2-sh').forEach(el => el.onclick = () => { const ids = el.parentNode.dataset.src.split(',').filter(Boolean);
    if (ids.length) editDev(PWR.devices.find(v => v.id == ids[0])); else editDev(null, 'source'); });
  // connected hardware
  const hw = [['This Mac', ST.power_source ? (ST.power_source === 'wall' ? 'On wall power' : `On ${ST.power_source}, ${ST.battery_pct}%`) : 'Unknown'],
    ['Battery backup (UPS)', ST.ups ? 'Connected over USB' : 'Shows up once plugged in'], ['Starlink', ST.starlink ? 'Found on the home network' : 'Shows up once installed']];
  if (KZP.mine) { const hh = $('#hw').previousElementSibling; if (hh && hh.matches('h3')) hh.style.display = 'none'; $('#hw').innerHTML = ''; } else $('#hw').innerHTML = hw.map(([a, b]) => `<div class="s2-row"><div class="nm"><b>${a}</b></div><small class="p2-hw">${b}</small></div>`).join('');
}

// add / edit drawer
let pPhoto = null;
function editDev(x, kind) {
  const f = $('#pform'), k = x ? x.kind : kind; pPhoto = null;
  f.reset(); f.kind.value = k; f.id.value = x ? x.id : '';
  f.type.innerHTML = Object.entries(k === 'source' ? SRC_T : LOAD_T).map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  $('#pform-title').textContent = (x ? 'Edit ' : 'Add ') + (k === 'source' ? 'power source' : 'device');
  f.name.placeholder = k === 'source' ? 'Power station, solar panels, generator' : 'Fridge, CPAP, lamp, Starlink';
  if (!x && k === 'load') f.type.value = 'other';
  $$('#pform .f-src').forEach(e => e.hidden = k !== 'source'); $$('#pform .f-load').forEach(e => e.hidden = k !== 'load');
  if (x) { for (const n of ['name', 'type', 'hours', 'qty', 'priority', 'wh', 'charge', 'solar_w', 'charged', 'location', 'notes']) if (f[n] && x[n] != null) f[n].value = x[n];
    if (k === 'source') f.watts_src.value = x.watts ?? ''; else f.watts.value = x.watts ?? ''; }
  else if (k === 'source') { f.charge.value = 100; f.charged.value = today(); }
  $('#pdel').hidden = !x; $('#pphoto').innerHTML = x && x.photo ? `<img src="${esc(x.photo)}">` : icon(x ? x.type : k === 'source' ? 'station' : 'other');
  const bank = () => $$('#pform .f-bank').forEach(e => e.hidden = !(k === 'source' && f.type.value === 'bank'));
  f.type.onchange = () => { bank(); if (!(x && x.photo) && !pPhoto) $('#pphoto').innerHTML = icon(f.type.value); }; bank();
  $('#pdrawer').hidden = false; setTimeout(() => f.name.focus(), 50);
}
$$('#v-power [data-add]').forEach(a => a.onclick = () => editDev(null, a.dataset.add));
$('#pcancel').onclick = () => $('#pdrawer').hidden = true;
$('#pdrawer').onclick = e => { if (e.target.id === 'pdrawer') $('#pdrawer').hidden = true; };
$('#pdel').onclick = async () => { const id = $('#pform').id.value; if (id && confirm('Delete this from your power plan?')) { await api('/api/power', {devdel:+id}); $('#pdrawer').hidden = true; loadPower(); } };
$('#pform').onsubmit = async e => {
  e.preventDefault(); const f = e.target, k = f.kind.value, num = v => v === '' ? null : +v;
  const dev = {id:f.id.value ? +f.id.value : undefined, kind:k, type:f.type.value, name:f.name.value.trim(), location:f.location.value.trim(), notes:f.notes.value.trim(), qty:Math.max(1, +f.qty.value || 1)};
  if (k === 'source') Object.assign(dev, {watts:num(f.watts_src.value), wh:num(f.wh.value), charge:num(f.charge.value), solar_w:num(f.solar_w.value), charged:f.charged.value || null, priority:2, hours:0});
  else Object.assign(dev, {watts:num(f.watts.value) || 0, hours:num(f.hours.value) || 0, priority:+f.priority.value});
  const old = dev.id && PWR.devices.find(v => v.id === dev.id); if (old) { dev.photo = old.photo; dev.sort = old.sort; }
  const r = await api('/api/power', {dev}); const id = dev.id || (r && r.id);
  if (pPhoto && id) await fetch('/api/photo?id=' + id, {method:'POST', headers:{'Content-Type':'image/jpeg'}, body:pPhoto});
  $('#pdrawer').hidden = true; loadPower();
};
// photos: pick or drop a picture; shrunk to 640 px on this Mac before saving
async function shrink(file) {
  const img = await createImageBitmap(file), sc = Math.min(1, 640 / Math.max(img.width, img.height)), c = document.createElement('canvas');
  c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, 'image/jpeg', 0.82));
}
const takePhoto = async file => { if (!file || !file.type.startsWith('image/')) return; pPhoto = await shrink(file); $('#pphoto').innerHTML = `<img src="${URL.createObjectURL(pPhoto)}">`; };
$('#pphoto-in').onchange = e => takePhoto(e.target.files[0]);
$('#pphoto').ondragover = e => e.preventDefault();
$('#pphoto').ondrop = e => { e.preventDefault(); takePhoto(e.dataTransfer.files[0]); };

/* ---------------- plan: home systems, outage clock, comms ---------------- */
const NEAR = /^(Volusia|Seminole|Flagler|Lake|Orange|Brevard)$/;
let FIELD = null;      // shared field data: outage clock, ticks, notes, pins (see loadField)
const pkv = () => PWR.kv || {};
const clockStart = () => (FIELD ? +FIELD.clock_start : +pkv().clock_start) || 0;
const clockHrs = () => clockStart() ? (Date.now() - clockStart()) / 36e5 : 0;
function sysData() {
  const it = SNAP.items, g = (INTEL && INTEL.grid) || {}, run = !!clockStart(), h = clockHrs();
  const near = it.filter(KZP.isNearPower);
  const vol = near.filter(i => KZP.mine ? i.fips === KZP.fips : i.county === 'Volusia').reduce((s, i) => s + (i.out || 0), 0), nearOut = near.reduce((s, i) => s + (i.out || 0), 0);
  const warns = localAlerts().filter(i => /Warning/.test(i.title)), watches = localAlerts().filter(i => /Watch|Advisory/.test(i.title) && !/Rip Current|Small Craft|Beach/.test(i.title));
  const flNet = it.filter(i => i.layer === 'outages' && KZP.stateRx.test(i.title)), usNet = it.filter(i => i.layer === 'outages' && i.cc === 'US');
  const onUPS = ST.power_source && ST.power_source !== 'wall';
  const S = [];
  S.push({n:'Power at home', st: run || onUPS ? 'bad' : nearOut >= 1000 ? 'warn' : 'ok',
    v: run ? `Out for ${fmtDur(h)} (outage clock running)` : KZP.mine ? (nearOut >= 1000 ? 'Outages reported nearby' : 'No big outages reported nearby') : onUPS ? 'This Mac is on backup power' : 'On. This Mac has wall power',
    d: KZP.mine ? (KZP.us ? `${vol.toLocaleString()} customers out in ${KZP.area}, ${nearOut.toLocaleString()} in nearby counties (utility outage maps; some companies do not share data).` : 'Live outage counts are only available in the US. Start the outage clock when your power goes out.')
      : `${vol.toLocaleString()} customers out in Volusia, ${nearOut.toLocaleString()} in nearby counties (FPL and city utilities; Duke does not share its data).`,
    src: KZP.mine ? 'Utility outage maps + the outage clock' : 'This Mac + FPL + utility maps'});
  if (!KZP.mine || KZP.us) S.push({n:'Power grid, nationwide', st: !g.ok ? 'na' : g.level >= 2 ? 'bad' : g.level ? 'warn' : 'ok',
    v: !g.ok ? 'Weather check unavailable' : g.level >= 2 ? 'Unusual: large outages with no weather' : g.level ? 'Worth watching' : 'Normal',
    d: g.ok ? `${(g.unexplained || 0).toLocaleString()} customers out where there is no storm (normal is about 10 to 20 thousand).` + (g.news_us && g.news_us.length ? ` ${g.news_us.length} news report(s) of attacks on US utilities.` : '') : 'Outages are not being judged until weather data comes back.',
    src: 'Utility outage maps + NWS alerts + news'});
  const boil = SNAP.items.filter(i => i.layer === 'boilwater' && new Date(i.time) > Date.now() - 7 * 864e5);
  S.push({n:'Water', st: boil.length ? 'warn' : run && h >= 6 || nearOut >= 5000 ? 'warn' : 'na', est: !boil.length,
    v: boil.length ? 'Boil-water notice in the news nearby' : run && h >= 6 ? 'Pressure may drop if pumps lose power' : 'No boil-water notices in the news',
    d: boil.length ? boil.slice(0, 2).map(i => i.title).join(' · ') : (KZP.mine ? 'Most water utilities do not publish a live status' : 'Deltona Water does not publish a live status') + '; Kore watches local news for boil-water notices. Fill containers early in any outage.',
    src: boil.length ? 'Local news (check the city or county to confirm)' : 'Local news watch + the outage clock'});
  S.push({n:'Internet', st: !ST.online ? 'bad' : flNet.length ? 'warn' : 'ok',
    v: !ST.online ? (KZP.mine ? 'This phone is offline' : 'This Mac is offline') : flNet.length ? 'Disruption reported in ' + (KZP.stName || 'your area') : 'Working',
    d: KZP.mine && !KZP.us ? 'Watching internet outages reported for your country.' : `${usNet.length} US state(s) with internet disruptions right now.`, src: (KZP.mine ? 'This phone' : 'This Mac') + ' + IODA (Georgia Tech)'});
  const tel = SNAP.items.filter(i => i.layer === 'telecom' && new Date(i.time) > Date.now() - 2 * 864e5), telFL = tel.filter(i => i.fl);
  S.push({n:'Cell phones', st: telFL.length ? 'warn' : run ? (h >= 4 ? 'warn' : 'ok') : 'na', est: !telFL.length,
    v: telFL.length ? 'Phone or 911 outage reported in ' + (KZP.stName || 'your area') : run ? (h >= 4 ? 'Tower backup batteries may be running low' : 'Usually still working early on') : tel.length ? `${tel.length} carrier outage headline(s) elsewhere in the US` : 'No outages in the news',
    d: telFL.length ? telFL.slice(0, 2).map(i => i.title).join(' · ') : 'Cell towers run on backup batteries for hours to about a day. Texts get through when calls do not.',
    src: 'Carrier and 911 outage news + the outage clock'});
  S.push({n:'Fuel and stores', st: run || warns.some(i => /Hurricane|Tropical/.test(i.title)) ? 'warn' : 'na', est: 1,
    v: run ? 'Most gas pumps and registers need power' : 'No live feed',
    d: 'Keep cars above half a tank. Stores hold a few days of stock without deliveries.', src: 'general guidance'});
  S.push({n:'Cash and cards', st: run ? 'warn' : 'na', est: 1,
    v: run ? 'Card readers and ATMs may be down' : 'No live feed',
    d: 'Card payments need power and network at the store and the bank. Keep small bills at home.', src: 'general guidance'});
  S.push({n:'Weather here', st: warns.length ? 'bad' : watches.length ? 'warn' : 'ok',
    v: warns.length ? [...new Set(warns.map(i => i.title))].slice(0, 2).join(', ') : watches.length ? [...new Set(watches.map(i => i.title))].slice(0, 2).join(', ') : 'No warnings',
    d: 'Alerts from the National Weather Service for your area.', src: 'NOAA / NWS'});
  return S;
}
const SYSW = {ok:'Normal', warn:'Watch', bad:'Problem', na:'No live data'};
function sysBoard() {
  const S = sysData(), W = SYSW, rank = {bad: 0, warn: 1, ok: 2, na: 3};
  const sorted = S.slice().sort((a, b) => rank[a.st] - rank[b.st]);
  $('#systems').innerHTML = sorted.map(x => `<div class="sys ${x.st}"><div class="sys-h"><i></i><b>${x.n}</b><em>${W[x.st]}</em></div>
    <div class="sys-v">${esc(x.v)}</div><p>${esc(x.d)}</p><small>${x.est ? 'Estimate · ' : ''}${esc(x.src)}</small></div>`).join('');
  $('#sys-age').textContent = SNAP.generated ? 'updated ' + ago(SNAP.generated) : '';
}
function fmtDur(h) { const m = Math.floor(h * 60); return m < 60 ? m + ' min' : h < 48 ? Math.floor(h) + ' h ' + (m % 60) + ' min' : Math.floor(h / 24) + ' days ' + Math.floor(h % 24) + ' h'; }
/* The outage clock and its checklist live in the shared field data (assets/outage_stages.json + /api/field), so the
   iPhone can run the same clock and tick the same steps with the Mac off, and both end up with the same record. */
const STAGES = () => (FIELD && FIELD.stages || []).map(x => ({...x, a: x.from_h, b: x.to_h == null ? 1e9 : x.to_h}));
async function loadField() { const f = await api('/api/field'); if (f && f.stages) { FIELD = f; if (PWR.kv) { PWR.kv.clock_start = f.clock_start; PWR.kv.clock_checks = JSON.stringify(f.clock_checks); } } return FIELD; }
async function fieldOp(o) {
  const f = await api('/api/field', {op: {t: Date.now(), ...o}});
  if (f && f.stages) { FIELD = f; if (PWR.kv) { PWR.kv.clock_start = f.clock_start; PWR.kv.clock_checks = JSON.stringify(f.clock_checks); } }
  return f;
}
setTimeout(loadField, 1500); setInterval(() => { if (!document.hidden) loadField().then(() => typeof drawPins === 'function' && drawPins()); }, 120000);
const stageSpan = x => x.b > 1e8 ? `day ${x.a / 24 + 1} on` : x.a < 24 ? `${x.a}–${x.b} h` : `days ${x.a / 24 + 1}–${x.b / 24}`;
const ckBox = (list, id, text, on, num) => `<label class="tk ${on ? 'on' : ''}"><input type="checkbox" data-list="${list}" data-c="${id}" ${on ? 'checked' : ''}><i></i>${num != null ? `<em>${num}</em>` : ''}<span>${esc(text)}</span></label>`;
function drawClock() {
  const box = $('#oclock'); if (!box) return;
  const ST_ = STAGES(); if (!ST_.length) { box.innerHTML = '<p class="muted">Loading the outage checklist…</p>'; return; }
  const run = !!clockStart(), h = clockHrs(), done = new Set((FIELD && FIELD.clock_checks) || []);
  const cur = Math.max(0, ST_.findIndex(x => h >= x.a && h < x.b));
  const pm = typeof powerMath === 'function' ? powerMath() : null, days = typeof supDays === 'function' ? supDays() : {};
  const fact = (k, v, sub, cls) => `<div class="oc-f ${cls || ''}"><small>${k}</small><b>${v}</b><span>${sub}</span></div>`;
  const facts = [
    pm && pm.usable && pm.days != null ? fact('Stored power', pm.days < 1 ? Math.round(pm.days * 24) + ' h' : pm.days.toFixed(1) + ' days', 'with no sun') : fact('Stored power', '—', 'add it on the Power tab', 'na'),
    days.water != null ? fact('Water', Math.floor(days.water) + ' days', `for ${people()} people`, days.water < 3 ? 'low' : '') : fact('Water', '—', 'add it on Supplies', 'na'),
    days.food != null ? fact('Food', Math.floor(days.food) + ' days', `for ${people()} people`, days.food < 3 ? 'low' : '') : fact('Food', '—', 'add it on Supplies', 'na')];
  const g = (INTEL && INTEL.grid) || {}, nearOut = SNAP.items.filter(KZP.isNearPower).reduce((s, i) => s + (i.out || 0), 0);
  const hint = !run && ((ST.power_source && ST.power_source !== 'wall') || g.local >= 1000 || nearOut >= 2000);
  const list = (x, j) => `<div class="oc-list ${run && j === cur ? 'now' : ''} ${run && j < cur ? 'past' : ''}"><h5>${x.title}<small>${stageSpan(x)}</small><u>${x.steps.filter(t => done.has(t.id)).length}/${x.steps.length}</u></h5>
      ${x.steps.map(t => ckBox('clock', t.id, t.text, done.has(t.id))).join('')}</div>`;
  const last = FIELD && FIELD.clock_last ? (() => { const [d, rest] = FIELD.clock_last.split(' for '); const dt = new Date(d); return `Last outage: ${isNaN(dt) ? '' : dt.toLocaleDateString([], {month: 'short', day: 'numeric'}) + ', '}${esc(rest || '')}`; })() : '';
  box.className = 'oclock ' + (run ? 'running' : 'idle');
  box.innerHTML = run ? `
    <div class="oc-run"><div class="oc-big"><small>Power out for</small><b>${fmtDur(h)}</b>
        <span>Since ${new Date(clockStart()).toLocaleString([], {weekday: 'short', hour: 'numeric', minute: '2-digit'})} · now: <strong>${ST_[cur].title}</strong></span></div>
      <button class="btn ghost" id="oc-end">Power is back</button></div>
    <div class="oc-line">${ST_.map((x, j) => `<div class="oc-st ${j < cur ? 'past' : j === cur ? 'now' : ''}"><i></i><b>${x.title}</b><small>${stageSpan(x)}</small></div>`).join('')}</div>
    <div class="oc-facts">${facts.join('')}</div>
    <h4 class="oc-doh">Do now</h4>${list(ST_[cur], cur)}
    <details class="oc-more"><summary>Every step, start to finish</summary><div class="oc-cols">${ST_.map(list).join('')}</div></details>`
  : `
    <div class="oc-idle"><span class="oc-ic"><svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9.5 2.5h5"/></svg></span>
      <div class="oc-tx"><b>Outage clock</b><p>When the power goes out at home, start the clock. It shows what to do next, hour by hour, before the next thing fails. ${KZP.mine ? 'Works with no signal.' : 'Works on the iPhone with the Mac off.'}</p>${last ? `<small>${last}</small>` : ''}</div>
      <button class="btn oc-go" id="oc-start">Power is out</button></div>
    ${hint ? `<div class="oc-hint">${ST.power_source && ST.power_source !== 'wall' ? 'This Mac just switched to backup power.' : 'Large outages are reported near you.'} Is your power out? Start the clock.</div>` : ''}
    <div class="oc-facts">${facts.join('')}</div>
    <details class="oc-more"><summary>See the checklist</summary><div class="oc-cols">${ST_.map(list).join('')}</div></details>`;
  const keep = box.querySelector('.oc-more'); if (keep && drawClock.open) keep.open = true;
  if (keep) keep.ontoggle = () => drawClock.open = keep.open;
  if ($('#oc-start')) $('#oc-start').onclick = async () => { await fieldOp({kind: 'clock', on: true}); drawPlan(); };
  if ($('#oc-end')) $('#oc-end').onclick = async () => { if (!confirm('Power is back? This stops the clock and clears the checklist.')) return;
    await fieldOp({kind: 'clock', on: false}); drawPlan(); };
}
// tick a step anywhere on the Plan screen (outage checklist or a home plan)
$('#v-plan').addEventListener('change', async e => {
  const c = e.target.closest('input[data-list]'); if (!c) return;
  c.closest('.tk').classList.toggle('on', c.checked);
  const L = c.dataset.list === 'clock' ? 'clock_checks' : 'plan_checks';
  if (FIELD) { const st = new Set(FIELD[L]); c.checked ? st.add(c.dataset.c) : st.delete(c.dataset.c); FIELD[L] = [...st]; }
  await fieldOp({kind: 'check', list: c.dataset.list, id: c.dataset.c, on: c.checked});
  if (c.dataset.list === 'plan') homePlanCounts(); else { const h5 = c.closest('.oc-list'); if (h5) { const all = h5.querySelectorAll('input'), on = h5.querySelectorAll('input:checked'); h5.querySelector('h5 u').textContent = `${on.length}/${all.length}`; } }
});
$('#pljump').addEventListener('click', e => { const b = e.target.closest('[data-j]'); if (!b) return; const t = $('#' + b.dataset.j); if (t) t.scrollIntoView({behavior: 'smooth', block: 'start'}); });

/* Notes and log: quick notes, map pins ("tree down here") and what happened (outage started, power back), from the Mac or the phone */
const FN = {all: false};
function drawNotes() {
  const box = $('#fnotes'); if (!box) return;
  const log = (FIELD && FIELD.log) || [];
  const icon = k => k === 'pin' ? '<svg viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>'
    : k === 'event' ? '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>' : '<svg viewBox="0 0 24 24"><path d="M5 4h14v12l-4 4H5z"/><path d="M15 20v-4h4M8.5 9h7M8.5 12.5h5"/></svg>';
  const when = t => { const d = new Date(t); return (Date.now() - t < 864e5 ? '' : d.toLocaleDateString([], {month: 'short', day: 'numeric'}) + ', ') + d.toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'}); };
  const shown = FN.all ? log : log.slice(0, 8);
  box.innerHTML = `<form class="fn-add" id="fnform" autocomplete="off"><input id="fntext" maxlength="500" placeholder="Write a note: tree down on our street, neighbor needs ice…"><button class="btn">Add note</button></form>
    <div class="fn-list">${shown.map(x => `<div class="fn ${x.kind} ${x.done ? 'done' : ''}" data-id="${esc(x.id)}">
        <span class="fn-ic">${icon(x.kind)}</span>
        <div class="fn-tx"><b>${esc(x.text || (x.kind === 'pin' ? 'Pin on the map' : ''))}</b><small>${when(x.at)}${x.src === 'phone' ? ' · from the iPhone' : ''}${x.kind === 'pin' ? ' · map pin' : ''}</small></div>
        ${x.kind === 'pin' ? `<button class="fn-b" data-act="map">Show on map</button>` : ''}
        ${x.kind !== 'event' ? `<button class="fn-b ic" data-act="done" title="${x.done ? 'Mark as not done' : 'Mark as done'}" aria-label="Done">✓</button>` : ''}
        <button class="fn-b ic" data-act="del" title="Delete" aria-label="Delete">×</button></div>`).join('') ||
      (KZP.mine ? '<p class="fn-empty">No notes yet. Notes and map pins you add show up here, with the time.</p>' : '<p class="fn-empty">No notes yet. Notes and map pins you add on the iPhone with the Mac off show up here the next time it connects.</p>')}</div>
    ${log.length > 8 ? `<button class="linkish fn-all" id="fnall">${FN.all ? 'Show fewer' : `Show all ${log.length}`}</button>` : ''}`;
  $('#fnform').onsubmit = async e => { e.preventDefault(); const t = $('#fntext').value.trim(); if (!t) return;
    await fieldOp({kind: 'note', id: 'm-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), text: t}); drawNotes(); };
  if ($('#fnall')) $('#fnall').onclick = () => { FN.all = !FN.all; drawNotes(); };
  $$('#fnotes .fn-b').forEach(b => b.onclick = async () => {
    const row = b.closest('.fn'), id = row.dataset.id, x = log.find(l => l.id === id); if (!x) return;
    if (b.dataset.act === 'map') return showPin(x);
    if (b.dataset.act === 'del') { if (!confirm('Delete this ' + (x.kind === 'pin' ? 'pin' : x.kind === 'event' ? 'log entry' : 'note') + '?')) return; await fieldOp({kind: 'note-del', id}); }
    if (b.dataset.act === 'done') await fieldOp({kind: 'note-done', id, on: !x.done});
    drawNotes(); if (typeof drawPins === 'function') drawPins();
  });
}
function showPin(x) {
  const tab = $('#tabs button[data-v=map]'), phone = tab && getComputedStyle(tab).display !== 'none';
  if (typeof pgo === 'function' && PHONE && PHONE.matches) pgo('map'); else $('#tabs button[data-v=watch]').click();
  setTimeout(() => { if (typeof drawPins === 'function') drawPins(); map.flyTo({center: [x.lon, x.lat], zoom: 15, speed: 1.4}); }, phone ? 350 : 150);
}
const RADIOS_HOME = [
  ['Weather', 'NOAA Weather Radio, Daytona Beach (KIH26)', '162.400 MHz', 'Covers Volusia. Set the radio\'s county code to 012127 so it only alarms for Volusia.'],
  ['Weather', 'NOAA Weather Radio, Orlando (KIH63)', '162.475 MHz', 'Backup if Daytona Beach is off the air.'],
  ['Broadcast', 'Volusia County emergency updates', 'WNDB 1150 AM · 93.1 · 93.5 · 95.7 · 99.5 · 103.3 FM', 'Southern Stone stations carry county updates during disasters.'],
  ['Broadcast', 'WUCF BEACON emergency service', '89.9 FM', 'Central Florida public radio emergency information.'],
  ['Two-way', 'GMRS channel 20', '462.675 MHz', 'Commonly used for emergency and travel calls (needs a GMRS license, no test).'],
  ['Two-way', 'FRS / GMRS channel 1', '462.5625 MHz', 'Common default on walkie-talkies; good family channel, no license for FRS.'],
  ['Two-way', 'CB channel 9', '27.065 MHz', 'Emergency channel on CB radio.'],
  ['Two-way', 'Ham 2-meter calling', '146.520 MHz', 'National simplex calling frequency (needs a ham license to talk).'],
  ['Mesh', 'Meshtastic (US)', '906.875 MHz, LongFast', 'Text messages between small radios with no towers. Default channel.']];
// Kore Zero Mobile: the same radio kinds for any home (the weather radio's county code comes from the setup screen)
const RADIOS = !KZP.mine ? RADIOS_HOME : [
  ...(KZP.us ? [['Weather', 'NOAA Weather Radio, the station nearest you', '162.400 to 162.550 MHz', (KZP.fips ? `Set the radio's county code to 0${KZP.fips} so it only alarms for ${KZP.area}. ` : '') + 'Find your station at weather.gov/nwr (Station Listing, by county).']] : []),
  ['Broadcast', 'Your local news radio station', 'AM / FM', 'Local AM news and big FM stations carry county emergency updates during disasters. Write yours down here before you need it.'],
  ...RADIOS_HOME.filter(r => r[0] === 'Two-way' || (KZP.us && r[0] === 'Mesh'))];
function drawRadios() {
  const groups = [...new Set(RADIOS.map(r => r[0]))];
  const G = {Weather: 'Weather radio', Broadcast: 'AM / FM news', 'Two-way': 'Talk to family', Mesh: 'Text with no towers'};
  $('#radios').innerHTML = groups.map(g => `<div class="rgrp"><h5>${G[g] || g}</h5>${RADIOS.filter(r => r[0] === g).map(([k, n, f, d]) =>
    `<div class="rad"><div><b>${esc(n)}</b><small>${esc(d)}</small></div><span class="f">${esc(f)}</span></div>`).join('')}</div>`).join('');
}
function drawFam() {
  const kv = pkv(), C = JSON.parse(kv.plan_contacts || '[]');
  const fld = (k, label, ph) => `<label class="field"><span>${label}</span><input data-k="${k}" value="${esc(kv[k] || '')}" placeholder="${esc(ph)}"></label>`;
  $('#fam').innerHTML = `<div class="fam-c">${C.map((c, j) => `<div class="fc" data-j="${j}"><input data-f="name" value="${esc(c.name || '')}" placeholder="Name"><input data-f="phone" value="${esc(c.phone || '')}" placeholder="Phone"><input data-f="note" value="${esc(c.note || '')}" placeholder="Who (e.g. out-of-state contact)"><button class="x" title="Remove">×</button></div>`).join('')}
    <a class="add" id="fam-add">+ Add a person</a></div>
    <p class="fine">Pick one person who lives out of state: long-distance calls and texts often get through when local ones do not, so everyone checks in with them.</p>
    ${fld('plan_meet_near', 'Meeting place near home', 'The big oak at the end of the street')}
    ${fld('plan_meet_far', 'Meeting place outside the neighborhood', KZP.mine ? 'A library or school parking lot' : 'Deltona library parking lot')}
    ${fld('plan_checkin', 'Check-in plan when phones are down', 'Radio on GMRS channel 20 at the top of every hour for 5 minutes')}
    ${fld('plan_notes', 'Other notes', 'Water shutoff is by the front curb; breaker panel in the garage')}`;
  const saveC = async () => { const rows = $$('#fam .fc').map(r => ({name:r.querySelector('[data-f=name]').value.trim(), phone:r.querySelector('[data-f=phone]').value.trim(), note:r.querySelector('[data-f=note]').value.trim()}));
    PWR.kv.plan_contacts = JSON.stringify(rows); await api('/api/power', {kv:{plan_contacts:PWR.kv.plan_contacts}}); };
  $$('#fam .fc input').forEach(i => i.onchange = saveC);
  $$('#fam .fc .x').forEach(b => b.onclick = async () => { b.parentElement.remove(); await saveC(); drawFam(); });
  $('#fam-add').onclick = async () => { const rows = JSON.parse(pkv().plan_contacts || '[]'); rows.push({name:'', phone:'', note:''}); PWR.kv.plan_contacts = JSON.stringify(rows);
    await api('/api/power', {kv:{plan_contacts:PWR.kv.plan_contacts}}); drawFam(); $$('#fam .fc input[data-f=name]').pop().focus(); };
  $$('#fam input[data-k]').forEach(i => i.onchange = async () => { PWR.kv[i.dataset.k] = i.value.trim(); await api('/api/power', {kv:{[i.dataset.k]:i.value.trim()}}); });
}
function drawPlan() { try { sysBoard(); drawClock(); drawNotes(); homePlanCounts(); } catch (e) { console.error(e); } }
let famDrawn = false;
setInterval(async () => { if ($('#v-plan').classList.contains('on')) { await loadField(); drawPlan(); } }, 30000);
function planSummary() { const g = (INTEL && INTEL.grid) || {};
  return `Outage clock: ${clockStart() ? 'RUNNING, power out at home for ' + fmtDur(clockHrs()) : 'not running'}. Grid check: ${!g.ok ? 'unavailable' : g.level >= 2 ? 'UNUSUAL large outages with no weather' : g.level ? 'some outages with no weather, worth watching' : 'normal'}` +
    (g.ok ? ` (${(g.unexplained || 0).toLocaleString()} customers out with no weather nearby; normal 10-20 thousand).` : '.'); }

/* ---------------- ask ---------------- */
let CHAT = [];
async function loadModels() {
  const d = await api('/api/models'), ms = (d && d.models) || [];
  const pref = ms.find(m => /qwen.*9b/i.test(m)) || ms.find(m => /qwen/i.test(m)) || ms[0];
  const NAME = m => /14b/i.test(m) ? 'Qwen 14B: smartest, slow (1–3 min, pauses voice)' : /9b/i.test(m) ? 'Qwen 9B: everyday (recommended)'
    : /4b/i.test(m) ? 'Qwen 4B: fastest, simplest' : /abliterated/i.test(m) ? 'Qwen 8B uncensored: no refusals, less careful' : m;
  const ord = m => [/9b/i, /14b/i, /4b/i, /abliterated/i].findIndex(r => r.test(m)) + 1 || 9;
  $('#model').innerHTML = ms.length ? ms.slice().sort((a, b) => ord(a) - ord(b)).map(m => `<option value="${esc(m)}" ${m === pref ? 'selected' : ''}>${esc(NAME(m))}</option>`).join('') : '<option value="">No local model running</option>';
}
function context(q) {
  const u = localAlerts(), days = {};
  Object.assign(days, supDays());
  const top = Object.values(SNAP.risk || {}).sort((a, b) => b.score - a.score).slice(0, 3).map(v => `${v.name} ${v.score}`).join(', ');
  // nearest emergency places to the saved home spot, worked out on this device from the offline places list
  let near = '';
  if (PLACES && HOME && HOME.lat) {
    const km = (a, b) => { const r = Math.PI / 180, x = (b[0] - HOME.lon) * r * Math.cos(HOME.lat * r), y = (b[1] - HOME.lat) * r; return Math.sqrt(x * x + y * y) * 6371; };
    near = ['hospital', 'clinic', 'pharmacy', 'fire', 'police', 'shelter', 'water', 'gas', 'grocery', 'hardware'].map(k => {
      const best = PLACES.filter(p => p[2] === k && p[3]).map(p => [km(HOME, p), p]).sort((a, b) => a[0] - b[0]).slice(0, k === 'hospital' ? 3 : 2);
      return best.length ? `${L[k].name}: ` + best.map(([d, p]) => `${p[3]}${p[4] ? ' (' + p[4] + ')' : ''} ${(d * 0.621).toFixed(1)} mi${p[5] ? ' tel ' + p[5] : ''}${k === 'hospital' && p[6] ? ' ER' : ''}`).join('; ') : '';
    }).filter(Boolean).join('\n');
  }
  // Only hand Kore the live data the question is about, so it can't wander into alerts, supplies or power when you didn't ask.
  // With no question (the "what Kore sees" panel) everything is shown.
  const all = q == null, t = (q || '') + ' ' + CHAT.slice(-3).map(m => m.content).join(' ');
  const about = re => all || re.test(t);
  const W = {
    alerts: /alert|warning|watch|weather|storm|flood|rain|hurricane|tropical|tornado|wind|heat|cold|fire|smoke|quake|safe|danger|going on|happening|news|today|tonight|outside|evacuat|shelter|brief|update/i,
    near: /near|close|closest|nearest|where|hospital|\ber\b|emergency room|urgent|clinic|pharmac|drug ?store|fire ?station|police|shelter|gas station|grocery|store|water (tap|fountain)|hardware/i,
    sup: /suppl|stock|water|food|eat|meal|last|enough|ration|inventory|have|run out|can(ned)?\b|gigi|dog/i,
    power: /power|battery|batteries|outage|generator|solar|charg|watt|\bwh\b|run|electric|fridge|ac\b|s2000|blackout|grid|fpl/i,
    plan: /plan|evacuat|leave|go bag|checklist|family|meet|binder|ready/i,
    cyber: /cyber|hack|ransom|attack|breach|internet|scam|malware|outage|china|russia|iran/i,
    world: /world|countr|global|war|abroad|international/i,
  };
  return [`Time: ${new Date().toLocaleString()}`, `Internet: ${ST.online ? 'online' : 'OFFLINE'}`, `Home: ${KZP.mine ? KZP.town + (KZP.stName ? ', ' + KZP.stName : '') : 'Central Florida'}, ${people()} people`,
    about(W.near) && near ? 'Nearest places to home (straight-line distance, from the offline map):\n' + near : '',
    about(W.alerts) ? `Local alerts: ${u.length ? u.map(i => i.title + ' (' + (i.detail || '').slice(0, 60) + ')').join('; ') : 'none'}` : '',
    about(W.sup) ? `Supplies (days): ${Object.entries(days).map(([k, v]) => `${CATS[k]?.[0] || k} ${Math.floor(v)}`).join(', ') || 'not entered yet'}` : '',
    about(W.power) ? powerSummary() : '', about(W.plan) ? planSummary() : '', about(W.cyber) ? cyberSummary() : '',
    about(W.world) ? `Most active countries now: ${top || 'none'}` : '', all ? `Data last updated: ${SNAP.generated ? ago(SNAP.generated) : 'unknown'}` : ''].filter(Boolean).join('\n');
}
const SUGS = [['⚠', 'What do the alerts near me mean for us?', 'Alerts'], ['💧', 'How long will our water last?', 'Water'], ['🔋', 'What should we run on battery first in an outage?', 'Battery'],
  ['🌀', 'Make a checklist for a hurricane watch', 'Hurricane'], ['✚', 'How do I treat a deep cut?', 'First aid'], ['🛡', 'Is there any cyberattack I should worry about today?', 'Cyber']];
$('#awgrid').innerHTML = SUGS.map(([i, q]) => `<button class="aw-c" data-q="${esc(q)}"><span>${i}</span>${esc(q)}</button>`).join('');
$('#sugs').innerHTML = SUGS.map(([i, q, k]) => `<button data-q="${esc(q)}">${esc(k)}</button>`).join('');
$('#v-ask').addEventListener('click', e => { const b = e.target.closest('.aw-c[data-q], #sugs button[data-q]'); if (!b) return; $('#q').value = b.dataset.q; $('#ask').requestSubmit(); });
// "What Kore knows": the same text the AI gets, laid out as labelled lines instead of one raw block
function ctxView() {
  const t = context(); $('#ctx').textContent = t;
  const box = $('#ctxv'); if (!box) return;
  const out = []; let cur = null;
  for (const line of t.split('\n')) {
    const m = line.match(/^([A-Z][^:]{2,40}):\s*(.*)$/);
    if (m && !/^\s/.test(line)) { cur = {k: m[1], v: m[2] ? [m[2]] : []}; out.push(cur); } else if (cur) cur.v.push(line.trim()); else out.push({k: '', v: [line]});
  }
  box.innerHTML = out.map(x => `<div class="cx"><b>${esc(x.k)}</b><span>${x.v.map(esc).join('<br>')}</span></div>`).join('');
}
// **bold** shows as bold and "* " / "- " list marks as bullets, instead of the raw stars the AI writes
const chatFmt = t => esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/^[ \t]*[*-][ \t]+/gm, '• ');
function addMsg(who, text, cls) {
  $('#v-ask').classList.add('started');
  const d = document.createElement('div'), box = $('#msgs'); d.className = 'msg ' + cls; d.innerHTML = `<b>${who}</b><p>${chatFmt(text)}</p>`; box.appendChild(d);
  // a long answer opens at its first line, not its last
  if (cls === 'k') box.scrollTop += d.getBoundingClientRect().top - box.getBoundingClientRect().top - 12; else box.scrollTop = 1e9;
}
$('#ask').onsubmit = e => { e.preventDefault(); const q = $('#q').value.trim(); if (!q) return; $('#q').value = ''; askKore(q, $('#speak').checked || VOICE.on); };
async function askKore(q, speak) {
  addMsg('You', q, 'u'); CHAT.push({role:'user', content:q}); $('#orb').classList.add('busy'); addMsg('Kore', 'Thinking...', 'k wait'); faceState('thinking');
  if (ADDISH.test(q)) {   // "add it to supplies": really save it instead of letting the chat model talk about it
    const said = await intentAdd(q, CHAT.slice(0, -1));
    if (said) { $$('.msg.wait').forEach(m => m.remove()); $('#orb').classList.remove('busy'); addMsg('Kore', said, 'k'); CHAT.push({role:'assistant', content:said}); if (speak) await speakText(said); faceState('listening'); return; }
  }
  if (!speak && !VOICE.on) return askStream(q);
  const r = await api('/api/ask', {model:$('#model').value, messages:CHAT, voice:VOICE.on, context:context(q)});
  $('#orb').classList.remove('busy'); $$('.msg.wait').forEach(m => m.remove());
  if (r && r.cards && r.cards.length) addCards(r.cards);
  if (!r || r.error) { addMsg('Kore', (r && r.error) || 'The server is not running.', 'k err'); CHAT.pop(); faceState('listening'); if (VOICE.on) await speakText((r && r.error) || 'The server is not running.'); return; }
  CHAT.push({role:'assistant', content:r.reply}); addMsg('Kore', r.reply, 'k');
  if (speak) await speakText(r.reply); else faceState('listening');
}

// 12/20: checked emergency cards (word for word, with their official source) show first, then Kore's words stream in under them
function cardsHtml(cards) {
  return cards.map(c => `<div class="kcard"><div class="kc-h"><b>${esc(c.title)}</b>${c.call ? `<span>${esc(/^\d/.test(c.call) ? 'Call ' + c.call : c.call)}</span>` : ''}</div>
    <ol>${c.steps.map(t => `<li>${esc(t)}</li>`).join('')}</ol><small>Checked steps · ${esc(c.source)}</small></div>`).join('');
}
function addCards(cards) {
  const d = document.createElement('div'); d.className = 'msg k kcards'; d.innerHTML = `<b>Kore</b>${cardsHtml(cards)}`; $('#msgs').appendChild(d);
}
// 12/20: an answer drawn from the library names its book and page; tap to open that page
const srcLink = s => `<button type="button" class="asrc" data-doc="${esc(s.doc)}" data-p="${+s.page || 1}"><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5zM4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/></svg><span>From <b>${esc(s.title)}</b>, page ${+s.page || 1}</span></button>`;
document.addEventListener('click', e => {
  const b = e.target.closest('.asrc'); if (!b) return;
  const go = () => libOpenDoc(b.dataset.doc, +b.dataset.p);
  if (typeof pgo === 'function' && typeof PHONE !== 'undefined' && PHONE.matches) pgo('library');
  else { const t = document.querySelector('#tabs button[data-v=library]'); if (t) t.click(); }
  setTimeout(go, 350);
});
async function askStream(q) {
  const box = $('#msgs');
  let d = null, p = null, txt = '', done = null, cards = null, ai = false, src = null;
  const ensure = () => {
    if (d) return; $$('.msg.wait').forEach(m => m.remove()); $('#orb').classList.remove('busy');
    d = document.createElement('div'); d.className = 'msg k'; const ch = cards && cards.length ? cardsHtml(cards) : '';
    d.innerHTML = document.documentElement.classList.contains('kzmob') ? `<b>Kore</b><p></p>${ch}` : `<b>Kore</b>${ch}<p></p>`;
    box.appendChild(d); p = d.querySelector('p'); p.classList.toggle('ainote', ai); box.scrollTop += d.getBoundingClientRect().top - box.getBoundingClientRect().top - 12;
  };
  try {
    const res = await fetch('/api/ask', {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({model: $('#model').value, messages: CHAT, context: context(q), stream: true})});
    if (!res.ok || !res.body) { const j = await res.json().catch(() => null); throw new Error((j && j.error) || 'The server is not running.'); }
    const rd = res.body.getReader(), dec = new TextDecoder(); let buf = '';
    for (;;) {
      const {value, done: end} = await rd.read(); if (end) break;
      buf += dec.decode(value, {stream: true}); let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i); buf = buf.slice(i + 1); if (!line.trim()) continue;
        const o = JSON.parse(line);
        if (o.error) throw new Error(o.error);
        if (o.cards) { cards = o.cards; ai = !!o.ai; if (cards.length) ensure(); }
        if (o.t) { ensure(); txt += o.t; p.innerHTML = chatFmt(txt); }
        if (o.done) { done = o.reply; src = o.source || null; }
      }
    }
    ensure(); const final = done != null ? done : txt; p.innerHTML = chatFmt(final);
    if (src && src.doc) p.insertAdjacentHTML('afterend', srcLink(src));
    CHAT.push({role: 'assistant', content: final}); faceState('listening');
  } catch (e) {
    $$('.msg.wait').forEach(m => m.remove()); $('#orb').classList.remove('busy');
    addMsg('Kore', e.message || 'The server is not running.', 'k err'); CHAT.pop(); faceState('listening');
  }
}

/* ---------------- voice conversation: talk to Kore, it answers out loud, talk over it to interrupt ---------------- */
// Same idea as the Kore AI app: the mic stays open with echo cancellation; a loudness detector decides when you start
// and stop talking; local Whisper turns your words into text; Kore answers with the Kokoro voice. All on this Mac.
const VOICE = {on:false, stream:null, ctx:null, node:null, floor:0.004, talking:false, buf:[], pre:[], loud:0, quiet:0, busy:false, rate:48000};
function voiceUI(txt) {
  $('#talk').classList.toggle('live', VOICE.on); $('#talk').textContent = VOICE.on ? 'End conversation' : 'Talk to Kore';
  $('#voicecap').textContent = txt || ''; $('#voicecap').hidden = !VOICE.on;
}
async function startVoice() {
  try {
    VOICE.stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true, noiseSuppression:true, autoGainControl:true, channelCount:1}});
  } catch (e) { addMsg('Kore', 'I could not use the microphone. Allow microphone access for this page in the browser, then try again.', 'k err'); return; }
  VOICE.ctx = new AudioContext(); VOICE.rate = VOICE.ctx.sampleRate;
  AC = AC || new AudioContext(); if (AC.state === 'suspended') await AC.resume();
  const src = VOICE.ctx.createMediaStreamSource(VOICE.stream), node = VOICE.ctx.createScriptProcessor(2048, 1, 1);
  node.onaudioprocess = e => onMic(new Float32Array(e.inputBuffer.getChannelData(0)));
  src.connect(node); node.connect(VOICE.ctx.destination); VOICE.node = node;
  Object.assign(VOICE, {on:true, talking:false, buf:[], pre:[], loud:0, quiet:0, busy:false});
  voiceUI('Listening. Just start talking.'); faceState('listening');
}
$('#talk').onclick = () => VOICE.on ? stopVoice() : startVoice();
function stopVoice() {
  VOICE.on = false; try { VOICE.node && VOICE.node.disconnect(); VOICE.stream && VOICE.stream.getTracks().forEach(t => t.stop()); VOICE.ctx && VOICE.ctx.close(); } catch (e) {}
  VOICE.node = VOICE.stream = VOICE.ctx = null; voiceUI(); faceState('listening');
}
function onMic(x) {
  if (!VOICE.on) return;
  let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; const rms = Math.sqrt(s / x.length), chunkMs = 1000 * x.length / VOICE.rate;
  const speaking = !!playing;
  if (!VOICE.talking && rms < VOICE.floor * 2) VOICE.floor = VOICE.floor * 0.95 + rms * 0.05;           // follow the room's background noise
  VOICE.floor = Math.min(Math.max(VOICE.floor, 0.002), 0.05);
  const thr = Math.max(speaking ? 0.04 : 0.012, VOICE.floor * (speaking ? 6 : 3));                      // stricter while Kore talks (echo)
  const f = F(); if (f && !speaking && !VOICE.busy) f.setLevel(Math.min(1, rms * 12));
  if (VOICE.busy && !speaking && !VOICE.talking) return;                                                  // waiting for Whisper or the model
  if (!VOICE.talking) {
    VOICE.pre.push(x); if (VOICE.pre.length > 8) VOICE.pre.shift();                                      // keep ~0.3 s before speech starts
    VOICE.loud = rms > thr ? VOICE.loud + chunkMs : 0;
    if (VOICE.loud >= (speaking ? 260 : 120)) {
      if (speaking) { try { playing.stop(); } catch (e) {} playing = null; const ff = F(); if (ff) { ff.setMouth(0); ff.setShape(0, 0, 0, 0); } }   // barge-in
      VOICE.talking = true; VOICE.buf = [...VOICE.pre]; VOICE.quiet = 0; voiceUI('Hearing you...'); faceState('listening');
    }
    return;
  }
  VOICE.buf.push(x);
  VOICE.quiet = rms > thr * 0.7 ? 0 : VOICE.quiet + chunkMs;
  const total = VOICE.buf.length * chunkMs;
  if (VOICE.quiet >= 850 || total > 30000) { VOICE.talking = false; const pcm = VOICE.buf; VOICE.buf = []; heard(pcm); }
}
function wav16k(chunks, rate) {
  const n = chunks.reduce((a, c) => a + c.length, 0), all = new Float32Array(n); let o = 0; for (const c of chunks) { all.set(c, o); o += c.length; }
  const ratio = rate / 16000, m = Math.floor(n / ratio), pcm = new Int16Array(m);
  for (let i = 0; i < m; i++) { const a = Math.floor(i * ratio), b = Math.min(n, Math.floor((i + 1) * ratio)); let s = 0; for (let k = a; k < b; k++) s += all[k]; pcm[i] = Math.max(-1, Math.min(1, s / Math.max(1, b - a))) * 32767; }
  const buf = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(buf), w = (p, s) => [...s].forEach((ch, i) => v.setUint8(p + i, ch.charCodeAt(0)));
  w(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true); v.setUint32(28, 32000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, pcm.length * 2, true);
  new Int16Array(buf, 44).set(pcm); return buf;
}
// "add 2 cases of water", "add it to the supply list": the local AI reads the request (with the chat so far) and the page saves it
const ADDISH = /\b(add|added|adding|save|put|log|record|supply|supplies|inventory)\b|^(to|had|at)\s/i;
async function intentAdd(text, prior) {
  const recent = (prior || CHAT).slice(-6).map(m => ({role:m.role, content:m.content}));
  const d = await api('/api/intent', {text, recent});
  if (!d || d.action !== 'add') return '';
  const inv = await api('/api/inventory'), nm = d.name.toLowerCase();
  const hit = inv && inv.items && inv.items.find(i => i.name.toLowerCase() === nm);
  const qty = d.qty > 0 ? d.qty : 1;
  if (hit) await api('/api/inventory', {row:{...hit, qty:(+hit.qty || 0) + qty}});
  else await api('/api/inventory', {row:{name:d.name[0].toUpperCase() + d.name.slice(1), category:d.category, qty, unit:d.unit}});
  loadSupplies(); if (typeof toNative === 'function') toNative({type:'tick'});
  const cat = (CATS[d.category] || CATS.other)[0];
  return hit ? `Added. ${hit.name} is now ${(+hit.qty || 0) + qty}${hit.unit ? ' ' + hit.unit : ''}.` : `Added ${qty} ${d.unit ? d.unit + ' ' : ''}${d.name} to Supplies, under ${cat}.`;
}
async function heard(chunks) {
  const turn = VOICE.turn = (VOICE.turn || 0) + 1;
  VOICE.busy = true; voiceUI('Got it...'); faceState('thinking');
  let text = '';
  try { const r = await fetch('/api/stt', {method:'POST', headers:{'Content-Type':'audio/wav'}, body:wav16k(chunks, VOICE.rate)}); text = ((await r.json()).text || '').trim(); } catch (e) {}
  text = text.replace(/\b(Core|Cora|Corey|Kori)\b(?= zero|,|\.|\?|!|$)/gi, 'Kore').replace(/^(hey |ok |okay )?(core|cora|corey)\b/i, (m, a) => (a || '') + 'Kore');
  if (!VOICE.on) { VOICE.busy = false; return; }
  if (!text || /^[\W_]*$/.test(text) || /^(thank you\.?|you)$/i.test(text)) { VOICE.busy = false; voiceUI('Listening. Just start talking.'); faceState('listening'); return; }  // noise / Whisper filler
  if (window.QUICK) { VOICE.busy = false; return window.QUICK(text); }
  if (/^(goodbye|bye|end (the )?(call|conversation)|stop listening)[.!]?$/i.test(text)) { addMsg('You', text, 'u'); await speakText('Okay, talk soon.'); stopVoice(); VOICE.busy = false; return; }
  voiceUI('Thinking...');
  await askKore(text, true);
  if (turn !== VOICE.turn) return;   // you talked over Kore and a newer turn took over
  VOICE.busy = false; if (VOICE.on) { voiceUI('Listening. Just start talking.'); faceState('listening'); }
}

/* ---------------- Kore's face (the same 3D head as the Kore AI app) ---------------- */
let faceMode = localStorage.kzFace || 'holo', faceReady = false;
const F = () => { try { return faceReady ? $('#faceframe').contentWindow.face : null; } catch (e) { return null; } };
function faceState(s) { const f = F(); if (f) f.setState(s); $('#facestate').textContent = {listening:'Listening', thinking:'Thinking', speaking:'Speaking'}[s] || s; $('#orb').classList.toggle('busy', s !== 'listening'); }
function applyFace() {
  $$('#facemode button').forEach(b => b.classList.toggle('on', b.dataset.f === faceMode));
  $('#facebox').hidden = faceMode === 'orb'; $('#orb').hidden = faceMode !== 'orb';
  if (faceMode !== 'orb' && $('#faceframe').getAttribute('src') !== 'face/face.html') $('#faceframe').src = 'face/face.html';
  const f = F(); if (f) { f.setMode(faceMode === 'real' ? 'real' : 'holo'); f.setTheme('blue'); f.setHud('full'); f.setLift(0.04); }
}
addEventListener('message', e => { if (e.data === 'face:ready') { faceReady = true; applyFace(); faceState('listening'); } });
$$('#facemode button').forEach(b => b.onclick = () => { faceMode = localStorage.kzFace = b.dataset.f; applyFace(); });
applyFace();

// Lip-sync worked out from the speech audio itself, the same way the Kore AI app does it (Visemes.swift):
// loudness every 20 ms opens the jaw; where the energy sits in five frequency bands rounds or stretches the lips.
const BANDS = [[250, 350, 450], [600, 700, 800], [1000, 1200, 1400], [1800, 2300, 2800], [4000, 5000, 6000]];
function visemes(ch, sr) {
  const step = Math.max(1, Math.round(sr / 50)), frames = Math.ceil(ch.length / step), env = new Float32Array(frames);
  let peak = 1e-6;
  for (let f = 0; f < frames; f++) { let s = 0; const a = f * step, b = Math.min(ch.length, a + step); for (let k = a; k < b; k++) s += ch[k] * ch[k]; env[f] = Math.sqrt(s / Math.max(1, b - a)); peak = Math.max(peak, env[f]); }
  for (let f = 0; f < frames; f++) env[f] = Math.min(1, env[f] / (peak * 0.75));
  const usable = BANDS.map(b => b.filter(x => x < sr * 0.45)), cl = x => Math.min(1, Math.max(0, x)), shapes = [];
  for (let f = 0; f < frames; f++) {
    const a = f * step, len = Math.min(ch.length, a + step) - a, e = env[f];
    if (e < 0.06 || len < 32) { shapes.push([0, 0, 0, 0]); continue; }
    const pw = usable.map(freqs => { let sum = 0; for (const fr of freqs) { const c = 2 * Math.cos(2 * Math.PI * fr / sr); let s1 = 0, s2 = 0;
      for (let k = 0; k < len; k++) { const w = 0.5 - 0.5 * Math.cos(2 * Math.PI * k / Math.max(1, len - 1)); const s0 = ch[a + k] * w + c * s1 - s2; s2 = s1; s1 = s0; }
      sum += s1 * s1 + s2 * s2 - c * s1 * s2; } return Math.max(0, sum); });
    const tot = pw.reduce((x, y) => x + y, 0); if (tot <= 1e-9) { shapes.push([0, 0, 0, 0]); continue; }
    const [n0, n1, n2, n3, n4] = pw.map(p => p / tot), open = cl(n1 + n2 * 0.9);
    shapes.push([e * (0.3 + 0.7 * open) * (1 - 0.7 * cl(n4 * 2)), cl((n0 * 0.9 + n1 * 0.7 - n2 * 0.6 - n3 * 1.2 - 0.3) * 1.8) * Math.min(1, e * 1.6),
      cl((n0 - 0.5) * 2.4 - n3 * 2) * Math.min(1, e * 1.6), cl((n3 * 2.6 + n4 * 1.3) - 0.2) * 0.9]);
  }
  return {env, shapes};
}
let AC = null, playing = null;
async function speakText(text) {
  if (!text) return;
  try {
    AC = AC || new AudioContext(); if (AC.state === 'suspended') await AC.resume();
    const r = await fetch('/api/tts', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({text})});
    if (!r.ok) throw new Error('tts');
    const buf = await AC.decodeAudioData(await r.arrayBuffer()), vz = visemes(buf.getChannelData(0), buf.sampleRate);
    if (playing) try { playing.stop(); } catch (e) {}
    const src = AC.createBufferSource(); src.buffer = buf; src.connect(AC.destination); playing = src;
    const t0 = AC.currentTime + 0.05; src.start(t0); faceState('speaking'); if (VOICE.on) voiceUI('Speaking. Talk to interrupt.');
    const loop = () => { if (playing !== src) return; const i = Math.floor((AC.currentTime - t0) / 0.02), f = F();
      if (i >= vz.env.length) return; if (f && i >= 0) { f.setMouth(vz.env[i]); f.setShape(...vz.shapes[i]); } requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    await new Promise(done => { src.onended = () => { if (playing === src) { playing = null; const f = F(); if (f) { f.setMouth(0); f.setShape(0, 0, 0, 0); } faceState('listening'); } done(); }; });
  } catch (e) { faceState('listening'); }
}

/* ---------------- system: health checks in plain words ---------------- */
let HEALTH = null;
async function loadHealth(fresh) { const h = await api('/api/health' + (fresh ? '?fresh=1' : '')); if (h && h.checks) { HEALTH = h; if (typeof healthChip === 'function') healthChip(); } return HEALTH; }
const HW = {ok: 'Working', warn: 'Check', bad: 'Not working', na: 'Not yet'};
async function systemView(fresh) {
  const [s, h] = await Promise.all([api('/api/status'), loadHealth(fresh)]);
  if (h) {
    const bad = h.checks.filter(x => x.st === 'bad'), warn = h.checks.filter(x => x.st === 'warn');
    const lvl = bad.length ? 'bad' : warn.length ? 'warn' : 'ok';
    $('#syhero').className = 'sy-hero ' + lvl;
    $('#syhero').innerHTML = `<b>${lvl === 'ok' ? 'Everything is working' : bad.length ? `${bad.length} part${bad.length > 1 ? 's' : ''} not working` : `${warn.length} thing${warn.length > 1 ? 's' : ''} to check`}</b>
      <span>${lvl === 'ok' ? `All ${h.checks.length} checks passed` : [...bad, ...warn].map(x => x.name).join(', ')} · checked ${ago(new Date(h.time * 1000))}</span>`;
    const order = {bad: 0, warn: 1, ok: 2, na: 3};
    $('#health').innerHTML = h.checks.slice().sort((a, b) => order[a.st] - order[b.st]).map(x => `<div class="hc ${x.st}"><i></i><div class="hc-t"><b>${esc(x.name)}</b><span>${esc(x.v)}</span></div><em>${/^Checking/.test(x.v) ? 'Checking' : HW[x.st]}</em>
      <p>${esc(x.d)}${x.fix ? `<strong>${esc(x.fix)}</strong>` : ''}</p></div>`).join('');
    const F = h.feeds || [], off = F.filter(f => !f.ok);
    $('#srcn').textContent = off.length ? `${F.length - off.length} of ${F.length} working` : `all ${F.length} working`;
    $('#sources').innerHTML = F.map(f => `<div class="src2 ${f.ok ? '' : 'off'}"><i></i><div><b>${esc(f.name)}</b><small>${esc(f.by)}</small></div>
      <span>${f.ok ? `${(f.count ?? 0).toLocaleString()} item${f.count === 1 ? '' : 's'} · ${ago(f.time)}` : 'not answering, using its saved copy'}</span></div>`).join('') || '<div class="empty">No data yet.</div>';
  }
  const P = {streets: KZP.mine ? 'Street map of the world, with the area around home saved for no signal' : 'Street map: world, Florida in detail, Central Florida buildings', night: 'Night lights imagery (NASA)', day: 'Satellite imagery (NASA)', terrain: 'Terrain and 3D elevation'};
  const st = s || ST;
  if ($('#packs')) $('#packs').innerHTML = Object.entries(P).map(([k, v]) => `<div class="src2 ${st.tiles && st.tiles[k] ? '' : 'off'}"><i></i><div><b>${v}</b></div><span>${st.tiles && st.tiles[k] ? 'installed' : 'not installed'}</span></div>`).join('') +
    `<div class="src2"><i class="nd"></i><div><b>Free disk space</b></div><span>${st.disk_free_gb ?? '?'} GB</span></div>`;
}
// one chip in the top bar sums up the health checks; click it for the System tab
function healthChip() {
  const h = HEALTH, c = $('#hchip'); if (!c || !h) return;
  const bad = h.checks.filter(x => x.st === 'bad'), warn = h.checks.filter(x => x.st === 'warn');
  c.className = 'chip hchip ' + (bad.length ? 'bad' : warn.length ? 'warn' : 'ok');
  c.querySelector('span').textContent = bad.length ? `${bad[0].name}: ${bad[0].v.toLowerCase()}` : warn.length ? `${warn.length} to check` : 'All systems OK';
  c.title = [...bad, ...warn].map(x => `${x.name}: ${x.v}`).join('\n') || 'Every check passed. Click for details.';
}
$('#hchip').onclick = () => $('#tabs button[data-v=system]').click();
loadHealth().then(healthChip); setInterval(() => { if (!document.hidden) loadHealth().then(healthChip); }, 120000);
$('#hcheck').onclick = async () => { const b = $('#hcheck'); b.textContent = 'Checking…'; b.disabled = true; await systemView(true); b.textContent = 'Check again'; b.disabled = false; };
$('#refresh').onclick = async () => { $('#refresh').textContent = 'Refreshing…'; const r = await api('/api/refresh', {}); $('#refresh').textContent = r && r.ok ? 'Refreshed' : 'Offline: using saved data'; await loadSnap(); systemView(true); setTimeout(() => $('#refresh').textContent = 'Refresh feeds now', 3000); };

/* ---------------- cyber tab: confirmed attacks, ransomware claims, leak deadlines ---------------- */
let CYREG = localStorage.kzCyReg === 'world' ? 'world' : 'us', CYF = 'all', CYQ = '';
const CYCHIPS = [['all', 'All'], ['infra', 'Utilities and government'], ['gov', 'Government'], ['health', 'Health care'], ['fl', KZP.stName || KZP.country || 'Near home'], ['dl', 'Has a deadline'], ['leaked', 'Data leaked']];
const dshort = t => { const d = new Date(t); return isNaN(d) ? '' : d.toLocaleDateString([], {month:'short', day:'numeric'}); };
const until = t => { const h = (new Date(t) - Date.now()) / 36e5; if (h < 0) return 'passed ' + (h > -48 ? Math.round(-h) + ' h ago' : Math.round(-h / 24) + ' days ago'); return h < 48 ? 'in ' + Math.max(1, Math.round(h)) + ' h' : 'in ' + Math.round(h / 24) + ' days'; };
const cyTags = i => (i.fl ? `<span class="tag fl">${esc(KZP.stName || KZP.country)}</span>` : '') + (i.infra ? '<span class="tag inf">infrastructure</span>' : '') + (i.leaked ? '<span class="tag lk">data leaked</span>' : '');
const cyRow = (d1, d2, title, meta, cls, extra) => `<div class="cy ${cls || ''}"><div class="d"><b>${d1}</b>${d2 || ''}</div><div><div class="cyt">${title}</div>${meta ? `<div class="m">${meta}</div>` : ''}${extra ? `<div class="xd">${extra}</div>` : ''}</div></div>`;
const cyLink = i => i.url ? `<a href="${esc(i.url)}" target="_blank" rel="noopener noreferrer">${esc(i.title)}</a>` : esc(i.title);
const byNew = (a, b) => new Date(b.time || 0) - new Date(a.time || 0);
function cyClaims() {
  const us = SNAP.items.filter(i => i.layer === 'ransomus');
  if (CYREG === 'us') return us;
  const seen = new Set(us.map(i => (i.victim || '').toLowerCase()));
  return [...us, ...SNAP.items.filter(i => i.layer === 'ransom' && !seen.has((i.victim || '').toLowerCase()))];
}
function cyUpcoming(claims) {
  const now = Date.now(), A = SNAP.items;
  const dated = claims.filter(i => i.deadline && new Date(i.deadline) > now - 3 * 864e5 && new Date(i.deadline) < now + 45 * 864e5)
    .map(i => ({k: i.deadline, i, kind: 'claim'}));
  const news = A.filter(i => i.layer === 'cybernews' && i.upcoming && (!i.deadline || new Date(i.deadline) > now - 3 * 864e5))
    .map(i => ({k: i.deadline || '', i, kind: 'news'}));
  const fut = [...dated, ...news.filter(x => x.k)].filter(x => new Date(x.k) >= now).sort((a, b) => a.k < b.k ? -1 : 1);
  const past = [...dated, ...news.filter(x => x.k)].filter(x => new Date(x.k) < now).sort((a, b) => a.k > b.k ? -1 : 1);
  return {fut, undated: news.filter(x => !x.k).sort((a, b) => byNew(a.i, b.i)), past};
}
function drawCyber() {
  $$('#cyreg button').forEach(b => b.classList.toggle('on', b.dataset.r === CYREG));
  const A = SNAP.items, us = CYREG === 'us', now = Date.now(), inR = i => !us || i.cc === 'US' || !i.cc;
  const claims = cyClaims(), conf = A.filter(i => i.layer === 'attacks' && (!us || i.cc === 'US')).sort(byNew);
  const up = cyUpcoming(claims), wk = claims.filter(i => new Date(i.time) > now - 7 * 864e5).length;
  const conf30 = conf.filter(i => new Date(i.time) > now - 30 * 864e5).length;
  const K = [[conf30, us ? 'confirmed attacks on US targets, 30 days' : 'confirmed attacks, 30 days', ''], [claims.length, us ? 'US ransomware claims, 30 days' : 'ransomware claims (US 30 days + latest worldwide)', ''],
    [wk, 'new claims in the last 7 days', ''], [claims.filter(i => i.infra).length, 'on power, water, transport or government', claims.some(i => i.infra && new Date(i.time) > now - 7 * 864e5) ? 'warn' : ''],
    [claims.filter(i => i.fl).length, 'mention ' + (KZP.stName || KZP.country || 'your area'), claims.some(i => i.fl && new Date(i.time) > now - 7 * 864e5) ? 'warn' : ''], [up.fut.length, 'leak deadlines coming up', up.fut.length ? 'warn' : '']];
  $('#cykpi').innerHTML = K.map(([b, s, c]) => `<div class="kpi ${c}"><b>${b}</b><span>${s}</span></div>`).join('');

  const upRow = (x, cls) => { const i = x.i;
    if (x.kind === 'claim') return cyRow(dshort(x.k), until(x.k), `<b>${esc(i.victim || i.title)}</b>${i.cc && i.cc !== 'US' ? ` <span class="tag">${esc(i.cc)}</span>` : ''}${cyTags(i)}`,
      `${esc(i.group || '')} says it will publish the stolen data${i.sector ? ' · ' + esc(i.sector) : ''}`, cls);
    return cyRow(x.k ? dshort(x.k) : dshort(i.time), x.k ? until(x.k) : 'in the news', cyLink(i), `${esc(i.source)} · ${ago(i.time)}`, cls); };
  $('#cyup').innerHTML = (up.fut.map(x => upRow(x, new Date(x.k) - now < 3 * 864e5 ? 'soon' : '')).join('') +
    up.undated.slice(0, 12).map(x => upRow(x, '')).join('') + up.past.slice(0, 10).map(x => upRow(x, 'past')).join('')) ||
    '<div class="empty">No deadlines posted right now.</div>';

  $('#cyconf').innerHTML = conf.length ? conf.slice(0, 80).map(i => cyRow(dshort(i.time), ago(i.time), cyLink(i) + (i.fl ? `<span class="tag fl">${esc(KZP.stName || KZP.country)}</span>` : '') + (i.infra ? '<span class="tag inf">public system</span>' : ''),
      `${esc(i.victim || '')}${!us && i.cc ? ' · ' + esc(i.cc) : ''}${i.gang ? ' · claimed by a gang' : ''}`, '', esc(i.detail || ''))).join('') : '<div class="empty">None reported.</div>';

  const F = {all: () => 1, infra: i => i.infra, gov: i => /government|defen/i.test(i.sector || ''), health: i => /health/i.test(i.sector || ''), fl: i => i.fl, dl: i => i.deadline, leaked: i => i.leaked};
  $('#cychips').innerHTML = CYCHIPS.map(([k, n]) => `<button class="${k === CYF ? 'on' : ''}" data-f="${k}">${n}<em>${claims.filter(F[k]).length}</em></button>`).join('');
  $$('#cychips button').forEach(b => b.onclick = () => { CYF = b.dataset.f; delete CYN['#cyclaims']; drawCyber(); });
  const q = CYQ.toLowerCase(), list = claims.filter(F[CYF]).filter(i => !q || (i.title + ' ' + (i.detail || '')).toLowerCase().includes(q)).sort(byNew);
  $('#cyclaimn').textContent = `${list.length} ${CYF === 'all' && !q ? 'in total' : 'match'} · tap one for details`;
  $('#cyclaims').innerHTML = list.length ? list.slice(0, 300).map(i => cyRow(dshort(i.time), ago(i.time),
      `<b>${esc(i.victim || i.title)}</b>${i.cc && i.cc !== 'US' ? ` <span class="tag">${esc(i.cc)}</span>` : ''}${cyTags(i)}`,
      `${esc(i.group || '')}${i.sector ? ' · ' + esc(i.sector) : ''}${i.deadline ? ' · deadline ' + dshort(i.deadline) + ' (' + until(i.deadline) + ')' : ''}`, 'click', esc(i.detail || ''))).join('')
    : '<div class="empty">No claims match.</div>';
  $$('#cyconf .cy, #cyclaims .cy').forEach(el => el.onclick = e => { if (e.target.closest('a')) return; el.classList.toggle('open'); });

  const nw = A.filter(i => (i.layer === 'cybernews' && !i.upcoming) || i.layer === 'gridnews').filter(inR).sort(byNew);
  $('#cynews').innerHTML = nw.length ? nw.slice(0, 60).map(i => cyRow(dshort(i.time), ago(i.time), cyLink(i) + (i.fl ? `<span class="tag fl">${esc(KZP.stName || KZP.country)}</span>` : ''), esc(i.source))).join('') : '<div class="empty">No headlines.</div>';

  const g = {}; claims.forEach(i => { if (i.group) g[i.group] = (g[i.group] || 0) + 1; });
  const gs = Object.entries(g).sort((a, b) => b[1] - a[1]).slice(0, 12), mx = gs.length ? gs[0][1] : 1;
  $('#cygangn').textContent = us ? 'US victims, 30 days' : 'US 30 days + latest worldwide';
  $('#cygangs').innerHTML = gs.map(([n, c]) => `<div class="gang"><span>${esc(n)}</span><div class="bar"><div style="width:${100 * c / mx}%"></div></div><b>${c}</b></div>`).join('') || '<div class="empty">No data.</div>';
  const gov = A.filter(i => i.layer === 'cyber').sort(byNew);
  $('#cygov').innerHTML = gov.slice(0, 30).map(i => cyRow(dshort(i.time), '', cyLink(i) + (i.ics ? '<span class="tag inf">industrial control</span>' : ''), esc(i.source))).join('') || '<div class="empty">None.</div>';
}
$$('#cyreg button').forEach(b => b.onclick = () => { CYREG = localStorage.kzCyReg = b.dataset.r; drawCyber(); });
$('#cyq').oninput = e => { CYQ = e.target.value; delete CYN['#cyclaims']; drawCyber(); };
function cyberSummary() {
  const c = SNAP.items.filter(i => i.layer === 'ransomus'), now = Date.now();
  if (!c.length) return 'Cyber: no data yet';
  const conf = SNAP.items.filter(i => i.layer === 'attacks' && i.cc === 'US' && new Date(i.time) > now - 14 * 864e5);
  const up = cyUpcoming(cyClaims()).fut.slice(0, 5).map(x => `${dshort(x.k)} ${x.i.victim || x.i.title}`);
  const infra = c.filter(i => i.infra && new Date(i.time) > now - 14 * 864e5).map(i => i.victim).slice(0, 8);
  return `Cyber: ${c.length} US ransomware claims in 30 days (claims, unverified; ${c.filter(i => i.fl).length} mention ${KZP.stName || KZP.country || 'your area'}). ` +
    `Infrastructure/government claims, 14 days: ${infra.join('; ') || 'none'}. Confirmed US attacks in the press, 14 days: ${conf.slice(0, 6).map(i => i.title).join('; ') || 'none'}. ` +
    `Upcoming leak deadlines: ${up.join('; ') || 'none'}`;
}

/* ---------------- Library: offline manuals + encyclopedias ---------------- */
const LIB = { cat: null, shelf: null, kind: localStorage.kzLibKind || '', q: '', seq: 0, timer: 0 };
const LIBQUICK = ['Stop bleeding', 'Purify water', 'Burns', 'Snake bite', 'Broken bone', 'Dehydration', 'Canning', 'Generator safety',
  'Fallout shelter', 'Edible plants', 'Water filter', 'Snares', 'Bowline knot', 'Solar oven', 'Fever in children', 'Fix a leak'];
// "Start here": the few things you'd look up first in an emergency. Opens the best manual, or searches every page.
const LIBSTART = [
  ['✚', 'Someone is hurt', 'First aid: bleeding, burns, broken bones', '5e6cd892c0', 'bleeding', '#ef5b5b'],
  ['💧', 'Make water safe', 'Boil, bleach or filter it', '43f8a11a69', 'purify water', '#4fc3f7'],
  ['🔌', 'Power is out', 'Food safety, generators, staying cool', '', 'power outage', '#ffd34d'],
  ['🌀', 'Hurricane', 'Before, during and after', '', 'hurricane', '#a78bfa'],
  ['🌡', 'Fever or sick child', 'When to worry, what to give', '', 'fever in children', '#ff8a9a'],
  ['📋', 'Family emergency list', 'Who to call, what to grab', 'adc77d736e', 'emergency list', '#4cc38a']];
const SHELF_ICON = { medical: '✚', water: '💧', food: '🥫', forage: '🌿', hunt: '🎣', shelter: '⛺', nuclear: '☢', skills: '🌾', knots: '🪢', prep: '📋', repair: '🔧' };
const libShelf = id => (LIB.cat?.shelves || []).find(s => s.id === id) || { name: id, color: '#4fc3f7' };
const libMark = s => esc(s || '').replace(/\[\[(.*?)\]\]/g, '<mark>$1</mark>');
const libNum = n => n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1) + 'K' : String(n);

async function libLoad() {
  if (LIB.cat) return LIB.cat;
  LIB.cat = (await api('/api/library')) || { docs: [], zims: [], shelves: [], missing: true };
  if (LIB.cat.missing) { const c = LIB.cat; LIB.cat = null; return c; }
  return LIB.cat;
}

async function drawLibrary() {
  const c = await libLoad();
  if (c.missing) { $('#libhome').innerHTML = '<p class="muted">No library found. Expected it in Documents/Kore/library.</p>'; return; }
  const pages = c.docs.reduce((a, d) => a + (d.pages || 0), 0), arts = c.zims.reduce((a, z) => a + (z.articles || 0), 0);
  $('#libsub').textContent = `${c.docs.length} manuals (${pages.toLocaleString()} pages) and ${c.zims.length} encyclopedias (${libNum(arts)} articles), all saved on this ${KZP.mine ? 'phone' : 'Mac'}. Works with no internet.`;
  $('#libcount').textContent = `${c.docs.length} manuals`;
  $('#libquick').innerHTML = LIBQUICK.map(q => `<button type="button" data-q="${esc(q)}">${esc(q)}</button>`).join('');
  const has = id => c.docs.some(d => d.id === id);
  $('#libstart').innerHTML = LIBSTART.map(([ic, t, sub, doc, q, col]) => `<button type="button" class="lstart" style="--c:${col}" ${doc && has(doc) ? `data-doc="${doc}" data-p="1"` : `data-q="${esc(q)}"`}>
      <span class="ic">${ic}</span><b>${t}</b><small>${sub}</small></button>`).join('');
  $$('#libkind button').forEach(b => b.classList.toggle('on', b.dataset.k === LIB.kind));
  const count = {}; c.docs.forEach(d => count[d.shelf] = (count[d.shelf] || 0) + 1);
  const zcount = {}; c.zims.forEach(z => zcount[z.shelf] = (zcount[z.shelf] || 0) + 1);
  $('#libshelves').innerHTML = c.shelves.filter(s => count[s.id]).map(s => {
    const top = c.docs.filter(d => d.shelf === s.id).sort((a, b) => b.pages - a.pages).slice(0, 3).map(d => esc(d.title)).join(' · ');
    return `<button class="shelf" data-s="${s.id}" style="--c:${s.color}"><span class="ic">${SHELF_ICON[s.id] || '📘'}</span>
      <span class="nm">${esc(s.name)}</span><span class="n">${count[s.id]} manual${count[s.id] > 1 ? 's' : ''}${zcount[s.id] ? ` · ${zcount[s.id]} encyclopedia${zcount[s.id] > 1 ? 's' : ''}` : ''}</span>
      <span class="ds">${esc(s.desc)}</span><span class="tp">${top}</span></button>`;
  }).join('');
  $('#libencs').innerHTML = c.zim_ok ? c.zims.slice().sort((a, b) => b.articles - a.articles).map(z => `<div class="enc" style="--c:${libShelf(z.shelf).color}">
      <div><b>${esc(z.name)}</b><p>${esc(z.desc)}</p><small>${libNum(z.articles)} articles · ${z.size_gb} GB${z.date ? ' · ' + esc(z.date.slice(0, 7)) : ''}</small></div>
      <div class="btns"><button class="btn" data-open="${z.id}">Browse</button><button class="btn ghost" data-rand="${z.id}" title="Open a random article">Random</button></div></div>`).join('')
    : '<p class="muted">The encyclopedias need the helper Python with libzim (~/qwen-chat/server/.venv). Manuals still work.</p>';
  if (!LIB.q && !LIB.shelf) libShow('home');
}

function libShow(which) {
  $('#libhome').hidden = which !== 'home'; $('#libshelf').hidden = which !== 'shelf'; $('#libres').hidden = which !== 'res';
}

function libDocRow(d) {
  return `<button class="doc" data-doc="${d.id}" data-p="1"><span class="bar" style="background:${libShelf(d.shelf).color}"></span>
    <span class="t">${esc(d.title)}</span><span class="m">${d.pages} page${d.pages > 1 ? 's' : ''}${d.category ? ' · ' + esc(d.category) : ''}${d.scanned ? ' · <i>scanned, not searchable</i>' : ''}</span></button>`;
}

function libOpenShelf(id) {
  LIB.shelf = id;
  const c = LIB.cat, s = libShelf(id);
  const docs = c.docs.filter(d => d.shelf === id).sort((a, b) => a.title.localeCompare(b.title));
  const zs = c.zim_ok ? c.zims.filter(z => z.shelf === id) : [];
  $('#libshelf').innerHTML = `<div class="crumb"><button class="btn ghost" id="libback">&larr; All shelves</button>
      <h3 style="--c:${s.color}"><span>${SHELF_ICON[id] || '📘'}</span> ${esc(s.name)}</h3><small>${esc(s.desc)}</small></div>
    <input class="lib-filter" id="libsf" placeholder="Filter ${docs.length} titles on this shelf…" autocomplete="off">
    ${zs.length ? `<div class="encs mini">${zs.map(z => `<div class="enc" style="--c:${s.color}"><div><b>${esc(z.name)}</b><small>${libNum(z.articles)} articles</small></div><div class="btns"><button class="btn" data-open="${z.id}">Browse</button></div></div>`).join('')}</div>` : ''}
    <div class="docs" id="libdocs">${docs.map(libDocRow).join('')}</div>
    <p class="hint">Tip: type in the big search box above to search inside every page of this shelf.</p>`;
  libShow('shelf');
  $('#libback').onclick = () => { LIB.shelf = null; if (LIB.q) libSearch(); else libShow('home'); };
  $('#libsf').oninput = e => { const f = e.target.value.toLowerCase(); $$('#libdocs .doc').forEach(b => b.hidden = f && !b.textContent.toLowerCase().includes(f)); };
}

async function libSearch() {
  const q = LIB.q.trim();
  $('#libclear').hidden = !q;
  if (!q) { LIB.shelf ? libOpenShelf(LIB.shelf) : libShow('home'); return; }
  const seq = ++LIB.seq;
  libShow('res');
  const shelfNote = LIB.shelf ? ` on <b>${esc(libShelf(LIB.shelf).name)}</b> <button class="linkish" id="libunshelf">search all shelves</button>` : '';
  $('#libres').innerHTML = `<p class="muted">Searching for “${esc(q)}”…</p>`;
  const u = `/api/library/search?q=${encodeURIComponent(q)}${LIB.shelf ? '&shelf=' + LIB.shelf : ''}${LIB.kind ? '&kind=' + LIB.kind : ''}`;
  const r = (await api(u)) || { pdf: [], zim: [] };
  if (seq !== LIB.seq) return;
  LIB.lastPdf = r.pdf;
  const pdfHtml = r.pdf.map(h => `<article class="hit" style="--c:${libShelf(h.shelf).color}">
      <header><button class="doc-t" data-doc="${h.doc}" data-p="${h.pages[0]?.page || 1}">${esc(h.title)}</button>
        <span class="tag">${esc(libShelf(h.shelf).name)}</span><span class="m">${h.pages_total} pages</span></header>
      ${h.pages.slice(0, 3).map(p => `<button class="pg" data-doc="${h.doc}" data-p="${p.page}"><b>Page ${p.page}</b><span>${libMark(p.snippet)}</span></button>`).join('')}
      ${h.pages.length > 3 ? `<div class="more">Also on page${h.pages.length > 4 ? 's' : ''} ${h.pages.slice(3).map(p => `<button class="linkish" data-doc="${h.doc}" data-p="${p.page}">${p.page}</button>`).join(', ')}</div>` : ''}
    </article>`).join('');
  const byZ = {}; r.zim.forEach(h => (byZ[h.source] = byZ[h.source] || []).push(h));
  const zimHtml = Object.entries(byZ).map(([src, hs]) => `<div class="zgrp"><h5>${esc(src)}</h5>${hs.map(h => `<button class="zhit" data-z="${h.zim}" data-path="${esc(h.path)}">
      <b>${esc(h.title)}</b><span>${esc(h.snippet)}</span></button>`).join('')}</div>`).join('');
  const nP = r.pdf.length, nZ = r.zim.length;
  $('#libres').innerHTML = `<div class="res-head"><b>${nP + nZ ? `${nP} manual${nP === 1 ? '' : 's'} and ${nZ} encyclopedia article${nZ === 1 ? '' : 's'}` : 'Nothing found'}</b> for “${esc(q)}”${shelfNote}</div>
    <div class="res-cols ${!nP || !nZ ? 'one' : ''}">
      ${LIB.kind !== 'zim' ? `<section><h4>In your manuals <small>exact page shown</small></h4>${pdfHtml || '<p class="muted">No manual pages match. Try fewer or simpler words.</p>'}</section>` : ''}
      ${LIB.kind !== 'pdf' ? `<section><h4>In the encyclopedias</h4>${zimHtml || '<p class="muted">No encyclopedia articles match.</p>'}</section>` : ''}
    </div>`;
  const un = $('#libunshelf'); if (un) un.onclick = () => { LIB.shelf = null; libSearch(); };
}

function libRead(url, title, page) {
  $('#rdtitle').textContent = title || ''; $('#rdpage').textContent = page ? `page ${page}` : '';
  $('#pv').hidden = true; $('#rdframe').hidden = false;
  $('#rdframe').src = url; $('#rdnew').href = url; $('#reader').hidden = false;
}
/* Manuals open in Kore's own page viewer: each page is drawn on the Mac as a picture with the search words
   highlighted, so it opens on the right page in the Mac app and on the iPhone (Apple's browser ignores #page=). */
const PV = {id: null, page: 1, pages: 1, hits: [], q: ''};
function libOpenDoc(id, page) {
  const d = (LIB.cat?.docs || []).find(x => x.id === id);
  const hit = (LIB.lastPdf || []).find(h => h.doc === id);
  Object.assign(PV, {id, pages: d?.pages || hit?.pages_total || 9999, q: hit ? LIB.q : '',
    hits: hit ? hit.pages.map(p => p.page).sort((a, b) => a - b) : []});
  $('#rdtitle').textContent = d ? d.title : (hit ? hit.title : '');
  $('#rdframe').hidden = true; $('#rdframe').src = 'about:blank'; $('#pv').hidden = false; $('#reader').hidden = false;
  $('#rdnew').href = `/lib/doc/${id}.pdf`;
  $('#pvof').textContent = PV.pages < 9999 ? PV.pages : '?';
  pvGo(page || 1);
}
function pvUrl(n) {
  const z = $('#pv').classList.contains('zoom') ? 2.2 : 1;
  const w = Math.min(2200, Math.round(Math.min(window.innerWidth * z, 1100 * z) * (window.devicePixelRatio || 1) / 100) * 100);
  return `/lib/page/${PV.id}/${n}.jpg?w=${w}${PV.q ? '&q=' + encodeURIComponent(PV.q) : ''}`;
}
function pvGo(n) {
  n = Math.max(1, Math.min(PV.pages, n | 0)); PV.page = n;
  $('#pvnum').value = n; $('#rdpage').textContent = PV.hits.includes(n) ? 'mentions your search' : '';
  $('#pvload').hidden = false; $('#pvimg').style.opacity = .35;
  const img = $('#pvimg'); img.onload = () => { $('#pvload').hidden = true; img.style.opacity = 1; };
  img.onerror = () => { $('#pvload').textContent = 'This page could not be shown.'; };
  img.src = pvUrl(n); $('#pvscroll').scrollTop = 0;
  ['#pvprev', '#pvprev2'].forEach(s => $(s).disabled = n <= 1); ['#pvnext', '#pvnext2'].forEach(s => $(s).disabled = n >= PV.pages);
  $('#pvhits').innerHTML = PV.hits.length ? `<span>Your search is on page${PV.hits.length > 1 ? 's' : ''}</span>` +
    PV.hits.map(p => `<button class="${p === n ? 'on' : ''}" data-pg="${p}">${p}</button>`).join('') : '';
  if (n < PV.pages) new Image().src = pvUrl(n + 1);   // have the next page ready
}

(function libWire() {
  const go = () => { clearTimeout(LIB.timer); LIB.timer = setTimeout(libSearch, 350); };
  $('#libq').addEventListener('input', e => { LIB.q = e.target.value; go(); });
  $('#libform').addEventListener('submit', e => { e.preventDefault(); LIB.q = $('#libq').value; libSearch(); });
  $('#libclear').onclick = () => { $('#libq').value = LIB.q = ''; libSearch(); $('#libq').focus(); };
  $$('#libkind button').forEach(b => b.onclick = () => { LIB.kind = localStorage.kzLibKind = b.dataset.k; $$('#libkind button').forEach(x => x.classList.toggle('on', x === b)); if (LIB.q) libSearch(); });
  $('#v-library').addEventListener('click', e => {
    const t = e.target.closest('button,[data-doc]'); if (!t) return;
    if (t.dataset.q) { $('#libq').value = LIB.q = t.dataset.q; libSearch(); return; }
    if (t.dataset.s) { libOpenShelf(t.dataset.s); return; }
    if (t.dataset.doc) { libOpenDoc(t.dataset.doc, +t.dataset.p || 1); return; }
    if (t.dataset.open) { libRead(`/lib/zim/${t.dataset.open}/`, (LIB.cat.zims.find(z => z.id === t.dataset.open) || {}).name); return; }
    if (t.dataset.rand) { libRead(`/lib/zim/${t.dataset.rand}/-random`, (LIB.cat.zims.find(z => z.id === t.dataset.rand) || {}).name); return; }
    if (t.dataset.z) { libRead(`/lib/zim/${t.dataset.z}/${t.dataset.path.split('/').map(encodeURIComponent).join('/')}`, t.querySelector('b')?.textContent); }
  });
  $('#rdclose').onclick = () => { $('#reader').hidden = true; $('#rdframe').src = 'about:blank'; $('#pvimg').removeAttribute('src'); };
  $('#pvprev').onclick = $('#pvprev2').onclick = () => pvGo(PV.page - 1);
  $('#pvnext').onclick = $('#pvnext2').onclick = () => pvGo(PV.page + 1);
  $('#pvnum').onchange = e => pvGo(+e.target.value);
  $('#pvzoom').onclick = $('#pvimg').onclick = () => {   // tap the page (or Zoom) to make the words bigger
    const z = $('#pv').classList.toggle('zoom'); $('#pvzoom').textContent = z ? 'Fit' : 'Zoom';
    $('#pvimg').src = pvUrl(PV.page);
  };
  $('#pvhits').onclick = e => { const b = e.target.closest('[data-pg]'); if (b) pvGo(+b.dataset.pg); };
  document.addEventListener('keydown', e => {
    if ($('#reader').hidden || $('#pv').hidden || e.target.tagName === 'INPUT') return;
    if (e.key === 'ArrowRight') pvGo(PV.page + 1); else if (e.key === 'ArrowLeft') pvGo(PV.page - 1);
  });
  let sx = null, sy = 0;   // swipe left/right on the phone to turn pages
  $('#pvscroll').addEventListener('touchstart', e => { if (e.touches.length === 1) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; } }, {passive: true});
  $('#pvscroll').addEventListener('touchend', e => {
    if (sx === null) return; const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; sx = null;
    if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(dy)) pvGo(PV.page + (dx < 0 ? 1 : -1));
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !$('#reader').hidden) { $('#rdclose').click(); return; }
    if (e.key === '/' && $('#v-library').classList.contains('on') && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') { e.preventDefault(); $('#libq').focus(); }
  });
})();

/* ---------------- printed binder ---------------- */
$('#binder').onclick = async () => {
  const b = $('#binder'), st = $('#binder-st');
  b.disabled = true; st.textContent = 'Building the binder from your latest plan…';
  const r = await api('/api/binder', {});
  b.disabled = false;
  if (!r || r.error) { st.textContent = 'Could not build it: ' + ((r && r.error) || 'server not reachable'); return; }
  st.innerHTML = `${esc(r.msg.replace(/^.*\(/, '').replace(')', ''))}, saved in Documents/Kore. <a href="${r.url}" target="_blank">Open to print</a>`;
  libRead(r.url, 'Home Emergency Binder');
};

/* ---------------- phone access (System tab, this Mac only) ---------------- */
let phoneTimer = 0;
async function drawPhone() {
  const box = $('#phone'); if (!box) return;
  const r = await api('/api/phone');
  if (!r || r.error) { box.innerHTML = '<p class="muted">Phone settings are only shown on the Mac itself.</p>'; return; }
  const on = r.access !== 'off', left = r.until ? Math.max(0, Math.round(r.until - Date.now() / 1000)) : 0;
  box.innerHTML = `<div class="phone-card">
    <p>The Kore Zero iPhone app finds this Mac by itself on the home Wi-Fi, and over Tailscale when you're away. A new phone needs to be paired once.</p>
    <div class="ph-url">${esc(r.name_url || r.ip_url || 'not on a network')}</div>
    ${r.code ? `<div class="ph-code"><span>Pairing code</span><b>${r.code.replace(/(\d{3})/, '$1 ')}</b><small>Type it on the phone. Expires in ${Math.ceil(left / 60)} min.</small></div>`
             : `<button class="btn" id="ph-pair" ${on ? '' : 'disabled'}>Pair a phone</button>`}
    <p class="fine">Only paired phones can open Kore Zero; nothing is reachable from the internet.</p>
    <div class="ph-list">${r.phones.length ? r.phones.map(p => `<span>${esc(p.name || 'Phone')} · paired ${esc(p.added || '')}</span>`).join('') : '<span>No phones paired yet</span>'}</div>
    <div class="ph-btns"><button class="btn ghost" id="ph-onoff">${on ? 'Turn phone access off' : 'Turn phone access on'}</button>
      ${r.phones.length ? '<button class="btn ghost" id="ph-forget">Unpair all phones</button>' : ''}</div></div>`;
  const act = async a => { await api('/api/phone', {action: a}); drawPhone(); };
  if ($('#ph-pair')) $('#ph-pair').onclick = () => act('code');
  $('#ph-onoff').onclick = () => act(on ? 'off' : 'on');
  if ($('#ph-forget')) $('#ph-forget').onclick = () => act('forget');
  clearTimeout(phoneTimer);
  if (r.code) phoneTimer = setTimeout(() => { if ($('#v-system').classList.contains('on')) drawPhone(); }, 5000);
}

/* ---------------- Cloudflare key: step-by-step card on the System tab (this Mac only) ---------------- */
async function drawCfKey(msg, ok) {
  const box = $('#cfkey'); if (!box) return;
  const r = await api('/api/cfkey');
  if (!r) { box.innerHTML = '<p class="muted">Only shown on the Mac itself.</p>'; return; }
  const note = msg ? `<p class="cf-msg ${ok ? 'ok' : 'bad'}">${esc(msg)}</p>` : '';
  if (r.has) {
    box.innerHTML = `<div class="cf"><p class="cf-ok"><b>✓ Key added.</b> Kore Zero shows DDoS attacks and internet outages with their causes on the Cyber tab.</p>${note}
      <button class="btn ghost" id="cfrm">Remove key</button> <button class="btn ghost" id="cfnew">Replace key</button></div>`;
    $('#cfrm').onclick = async () => { if (!confirm('Remove the Cloudflare key? The DDoS and outage sections will stop updating.')) return; await api('/api/cfkey', {remove: 1}); drawCfKey('Key removed.', true); };
    $('#cfnew').onclick = () => drawCfForm(box, '');
    return;
  }
  drawCfForm(box, note);
}
function drawCfForm(box, note) {
  box.innerHTML = `<div class="cf"><p>Optional, free, about 3 minutes. It adds live DDoS attacks and internet outages (with causes like power cuts or cable cuts) to the Cyber tab. Everything else works without it.</p>
    <ol class="cf-steps">
      <li>Go to <b>dash.cloudflare.com/sign-up</b> and make a free account (email and password; no card).</li>
      <li>Click the <b>person icon</b> at the top right, then <b>Profile</b>, then <b>API Tokens</b> on the left.</li>
      <li>Click <b>Create Token</b>. Find <b>“Read Cloudflare Radar data”</b> and click <b>Use template</b>.</li>
      <li>Scroll down, click <b>Continue to summary</b>, then <b>Create Token</b>.</li>
      <li>Click <b>Copy</b> next to the long key it shows (it is only shown once), paste it below and press <b>Save key</b>.</li>
    </ol>
    <form id="cfform" class="cf-form"><input id="cftok" type="password" autocomplete="off" spellcheck="false" placeholder="Paste your Cloudflare key here"><button class="btn" type="submit">Save key</button></form>
    ${note}<p class="fine">The key stays on this computer. Kore Zero only uses it to read public Cloudflare Radar data.</p></div>`;
  $('#cfform').onsubmit = async e => {
    e.preventDefault(); const tok = $('#cftok').value.trim(); if (!tok) return;
    const b = $('#cfform button'); b.disabled = true; b.textContent = 'Checking…';
    const r = await api('/api/cfkey', {token: tok});
    if (r && r.ok) drawCfKey(r.msg, true); else { b.disabled = false; b.textContent = 'Save key'; drawCfForm(box, `<p class="cf-msg bad">${esc((r && r.msg) || 'Could not save the key.')}</p>`); }
  };
}
$('#tabs button[data-v=system]').addEventListener('click', () => drawCfKey());

// Our home plan: the house map plus step-by-step plans written for this household (assets/home_plan.json).
// Steps can be ticked on the Mac or the iPhone (also offline); ticks are shared through the field data.
let HPLAN = null;
async function homePlan() {
  const box = $('#hplan'); if (!box) return;
  if (!HPLAN) { try { HPLAN = await (await fetch('assets/home_plan.json', {cache: 'no-cache'})).json(); } catch (e) { return; } }
  const d = HPLAN, done = new Set((FIELD && FIELD.plan_checks) || []), openNow = new Set($$('#hplan details[open]').map(x => x.dataset.p));
  // no house map of its own (Kore Zero Mobile): a space to draw one (sketch.js)
  const sk = !d.map && window.kzSketch ? (await kzSketch.load()) || {} : null;
  if (sk) { const sm = $('#pl-plans h3 small'); if (sm) sm.textContent = d.plans.length ? 'Draw your house map, then follow the starter plans. Tick steps as you do them.' : 'Draw your house: rooms, exits, shut-offs and where things go.'; }
  box.innerHTML = (sk ? `<button class="hmap hsketch" id="hmap" aria-label="Draw your house map">${sk.img ? `<img src="${esc(sk.img)}" alt="Your house map">` : `<div class="hs-empty"><b>Draw your house map</b><small>Rooms, exits, shut-offs and supplies. The steps below show how.</small></div>`}<span>${sk.img ? 'Your house map · tap to change it' : 'Tap to start drawing'}</span></button>`
    : `<button class="hmap" id="hmap" aria-label="Open the house map"><img src="${d.map}" alt="House map with the outage setup"><span>House map · tap to open it big</span></button>`) + `
    <div class="hsteps">${d.plans.map((x, i) => x.hazard && KZP.mine && !KZP.hazards.includes(x.hazard) ? '' : `<details data-p="${i}" ${openNow.has(String(i)) || (!openNow.size && i === 0) ? 'open' : ''}><summary><div><b>${esc(x.title)}</b><small>${esc(x.when)}</small></div><u class="hp-n"></u></summary>
      <div class="hp-steps">${x.steps.map((t, j) => ckBox('plan', `p${i}-${j}`, t, done.has(`p${i}-${j}`), j + 1)).join('')}
      <button class="linkish hp-clear" data-clear="${i}">Clear the ticks</button></div></details>`).join('')}</div>`;
  homePlanCounts();
  $('#hmap').onclick = () => {
    if (sk) return kzSketch.open(() => homePlan());
    const o = document.createElement('div'); o.className = 'hmap-full';
    o.innerHTML = `<button aria-label="Close">&times;</button><img src="${d.map}" alt="House map">`;
    o.onclick = e => { if (e.target.tagName !== 'IMG') o.remove(); }; document.body.appendChild(o);
  };
  $$('#hplan [data-clear]').forEach(b => b.onclick = async () => {
    const ins = $$(`#hplan details[data-p="${b.dataset.clear}"] input:checked`); if (!ins.length) return;
    for (const c of ins) { c.checked = false; c.closest('.tk').classList.remove('on'); await fieldOp({kind: 'check', list: 'plan', id: c.dataset.c, on: false}); }
    homePlanCounts();
  });
}
function homePlanCounts() {
  $$('#hplan details').forEach(dd => { const all = dd.querySelectorAll('input').length, on = dd.querySelectorAll('input:checked').length;
    const u = dd.querySelector('.hp-n'); if (u) { u.textContent = on ? `${on} of ${all} done` : `${all} steps`; u.classList.toggle('some', on > 0 && on < all); u.classList.toggle('all', on === all); } });
}
homePlan();

/* ---------------- world cameras (opencam) ---------------- */
let CAMS_ON = false, camT = null; const CAMSEEN = new Map();
function camCells() { const b = map.getBounds(), z = map.getZoom(); if (z < 7) return null;
  const f = v => Math.floor(v * 2) / 2, out = [];
  for (let la = f(b.getSouth()); la <= b.getNorth(); la += .5) for (let lo = f(b.getWest()); lo <= b.getEast(); lo += .5) out.push(`${la},${lo}`);
  return out.slice(0, 16); }
async function loadCams() {
  if (!CAMS_ON || !map || !mapReady) return;
  const cells = camCells();
  if (!cells) return loadCamGrid();
  ['camgrid', 'camgrid-n'].forEach(id => map.getLayer(id) && map.setLayoutProperty(id, 'visibility', 'none'));
  ['cams', 'cams-cl', 'cams-n'].forEach(id => map.setLayoutProperty(id, 'visibility', 'visible'));
  $('#camtog').textContent = 'Cameras…';
  const d = await api('/api/cams?cells=' + encodeURIComponent(cells.join(';'))).catch(() => null);
  if (d && d.cams) d.cams.forEach(c => CAMSEEN.set(c[0], c));
  const src = map.getSource('cams'); if (src) src.setData(fc([...CAMSEEN.values()].map(([id, la, lo, n, city, st]) => pt(lo, la, {id, n, city, st}))));
  $('#camtog').textContent = d && d.offline && !d.cams.length ? 'Cameras · offline' : `Cameras · ${CAMSEEN.size.toLocaleString()}`;
}
let CGT = null;
async function loadCamGrid() {
  const z = map.getZoom(), size = z < 2.5 ? 8 : z < 4 ? 4 : z < 5.5 ? 2 : 1;
  ['cams', 'cams-cl', 'cams-n'].forEach(id => map.setLayoutProperty(id, 'visibility', 'none'));
  ['camgrid', 'camgrid-n'].forEach(id => map.setLayoutProperty(id, 'visibility', 'visible'));
  const d = await api('/api/camsgrid?size=' + size).catch(() => null); if (!d || !CAMS_ON) return;
  map.getSource('camgrid').setData(fc(d.cells.map(([la, lo, n]) => pt(lo, la, {n, s: n >= 1000 ? Math.round(n / 100) / 10 + 'k' : String(n)}))));
  $('#camtog').textContent = d.total ? `Cameras · ${d.total.toLocaleString()}` : d.building ? `Cameras · loading ${d.done.toLocaleString()}…` : 'Cameras · offline';
  clearTimeout(CGT); if (d.building) CGT = setTimeout(() => CAMS_ON && map.getZoom() < 7 && loadCamGrid(), 8000);
}
function camsLayer() {
  if (map.getSource('cams')) return;
  map.addSource('camgrid', {type:'geojson', data:fc([])});
  map.addLayer({id:'camgrid', type:'circle', source:'camgrid', layout:{visibility:'none'}, paint:{'circle-color':'#2ee6d6', 'circle-opacity':.82, 'circle-stroke-width':2, 'circle-stroke-color':'#05080d',
    'circle-radius':['interpolate',['linear'],['get','n'],1,9,100,13,1000,18,10000,26,50000,34]}});
  map.addLayer({id:'camgrid-n', type:'symbol', source:'camgrid', layout:{visibility:'none', 'text-field':['get','s'], 'text-font':['Noto Sans Regular'], 'text-size':12, 'text-allow-overlap':true}, paint:{'text-color':'#03121d'}});
  map.on('click', 'camgrid', e => { const f = e.features[0]; map.flyTo({center:f.geometry.coordinates, zoom:Math.min(9, map.getZoom() + 2.5)}); });
  map.on('mouseenter', 'camgrid', () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', 'camgrid', () => map.getCanvas().style.cursor = '');
  map.addSource('cams', {type:'geojson', data:fc([]), cluster:true, clusterRadius:36, clusterMaxZoom:11});
  map.addLayer({id:'cams-cl', type:'circle', source:'cams', filter:['has','point_count'], paint:{'circle-color':'#2ee6d6', 'circle-opacity':.85, 'circle-radius':['step',['get','point_count'],13,20,17,100,22], 'circle-stroke-width':2, 'circle-stroke-color':'#05080d'}});
  map.addLayer({id:'cams-n', type:'symbol', source:'cams', filter:['has','point_count'], layout:{'text-field':['get','point_count_abbreviated'], 'text-font':['Noto Sans Regular'], 'text-size':12}, paint:{'text-color':'#03121d'}});
  map.addLayer({id:'cams', type:'circle', source:'cams', filter:['!',['has','point_count']], paint:{'circle-color':'#2ee6d6', 'circle-radius':['interpolate',['linear'],['zoom'],7,4,14,8], 'circle-stroke-width':2, 'circle-stroke-color':'#05080d'}});
  map.on('click', 'cams-cl', e => { const f = e.features[0]; map.getSource('cams').getClusterExpansionZoom(f.properties.cluster_id).then(z => map.easeTo({center:f.geometry.coordinates, zoom:z})); });
  map.on('click', 'cams', e => openCam(e.features[0].properties, e.features[0].geometry.coordinates));
  ['cams', 'cams-cl'].forEach(id => { map.on('mouseenter', id, () => map.getCanvas().style.cursor = 'pointer'); map.on('mouseleave', id, () => map.getCanvas().style.cursor = ''); });
}
$('#camtog').onclick = () => { CAMS_ON = !CAMS_ON; $('#camtog').classList.toggle('on', CAMS_ON);
  if (!map || !mapReady) return; camsLayer();
  if (!CAMS_ON) ['cams', 'cams-cl', 'cams-n', 'camgrid', 'camgrid-n'].forEach(id => map.setLayoutProperty(id, 'visibility', 'none'));
  if (CAMS_ON) loadCams(); else $('#camtog').textContent = 'Cameras'; };
const camHook = setInterval(() => { if (map && mapReady) { clearInterval(camHook); map.on('moveend', () => { clearTimeout(camT); camT = setTimeout(loadCams, 400); });
  map.on('style.load', () => { if (CAMS_ON) { camsLayer(); loadCams(); } }); } }, 500);

let CAMTICK = null;
async function openCam(p, ll) {
  clearInterval(CAMTICK);
  const fr = () => `/api/camframe/${encodeURIComponent(p.id)}?t=${Date.now()}`;
  const err = t => `<div class="camerr">${t}</div>`;
  const show = body => { popup && popup.remove(); popup = new maplibregl.Popup({maxWidth:'380px'}).setLngLat(ll)
    .setHTML(`<div class="campop">${body}<b>${esc(p.n)}</b><small>${esc(p.city)} · Cameras by opencam</small></div>`).addTo(map);
    popup.on('close', () => clearInterval(CAMTICK)); };
  show('<div class="camerr">Loading…</div>');
  let d = {type: p.st, url: ''};
  if (p.st && p.st !== 'jpg') d = await api('/api/camdetail/' + encodeURIComponent(p.id)).catch(() => d) || d;
  const hlsOK = !!document.createElement('video').canPlayType('application/vnd.apple.mpegurl');
  const big = (media, live) => {         // the popup, plus a "Big view" button that fills the screen with this camera
    show(media + `<div class="camrow"><span class="camlive${live ? '' : ' photo'}">${live ? '● LIVE' : 'Photo · updates every 10 s'}</span><button class="cambig">⤢ Big view</button></div>`);
    const b = popup.getElement().querySelector('.cambig'); if (b) b.onclick = () => camBig(media, p, live, fr);
  };
  if (d.type === 'hls' && d.url && hlsOK)
    big(`<video class="camimg" src="${esc(d.url)}" autoplay muted playsinline controls></video>`, true);
  else if (d.type === 'iframe' && d.url)
    big(`<iframe class="camimg camfr" src="${esc(d.url)}${d.url.includes('youtube') ? (d.url.includes('?') ? '&' : '?') + 'autoplay=1&mute=1&playsinline=1' : ''}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`, true);
  else if (d.type === 'hls' || d.type === 'iframe' || d.type === 'stream')
    show(err('This live stream can’t play here. Tap below to watch it on opencam.') + `<a class="camopen" href="https://opencam.live/globe" target="_blank" rel="noopener">Open opencam</a>`);
  else {
    big(`<img class="camimg" src="${fr()}" alt="Camera view" onerror="this.replaceWith(Object.assign(document.createElement('div'),{className:'camerr',textContent:'Picture not available right now.'}))">`, false);
    CAMTICK = setInterval(() => { const i = document.querySelector('.campop img.camimg'); if (!i) return clearInterval(CAMTICK);
      const n = new Image(); n.onload = () => { i.src = n.src; }; n.src = fr(); }, 10000);
  }
}


// Full-screen camera view: the same picture or stream, as big as the window. Esc or ✕ closes it.
let CAMBIG = null;
function camBig(media, p, live, fr) {
  popup && popup.remove(); clearInterval(CAMTICK); clearInterval(CAMBIG);
  document.getElementById('camfull')?.remove();
  const o = document.createElement('div'); o.id = 'camfull';
  o.innerHTML = `<div class="cfbar"><div><b>${esc(p.n)}</b><small>${live ? '<span class="cflive">● LIVE</span> · ' : 'Photo, updates every 10 s · '}${esc(p.city || '')} · Cameras by opencam</small></div>`
    + `<button class="cfx" aria-label="Close">✕</button></div><div class="cfbody">${media}</div>`;
  document.body.appendChild(o);
  const close = () => { clearInterval(CAMBIG); o.remove(); removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); };
  addEventListener('keydown', key);
  o.querySelector('.cfx').onclick = close;
  if (!live) CAMBIG = setInterval(() => { const i = o.querySelector('img.camimg'); if (!i || !i.isConnected) return clearInterval(CAMBIG);
    const n = new Image(); n.onload = () => { i.src = n.src; }; n.src = fr(); }, 10000);
}

/* phone map: a Layers button opens the layer switches in a sheet over the map (they used to sit at the bottom of Live feed),
   and a Planes button turns live aircraft on and off in one tap */
(() => {
  const lt = $('#laytog'), pt = $('#planetog'); if (!lt || !pt) return;
  let sheet = null;
  const close = () => {
    if (!sheet) return;
    const rail = $('#v-watch > .rail'), fine = rail && rail.querySelector('.fine');
    if (rail) rail.insertBefore($('#layers'), fine);
    sheet.parentNode.removeChild(sheet); sheet = null; lt.classList.remove('on');
  };
  lt.onclick = () => {
    if (sheet) return close();
    sheet = document.createElement('div'); sheet.className = 'laysheet panel';
    sheet.innerHTML = '<div class="ls-top"><b>Show on the map</b><button class="btn ghost" id="ls-done">Done</button></div>';
    sheet.append($('#layers')); $('#v-watch .mapbox').append(sheet); lt.classList.add('on');
    $('#ls-done').onclick = close;
  };
  pt.onclick = () => {
    L.aircraft.on = L.aircraft.on ? 0 : 1;
    if (L.aircraft.on) { loadAir(); if (map && map.getZoom() > 9) map.flyTo({center: map.getCenter(), zoom: 7.5}); }
    render();
  };
})();
