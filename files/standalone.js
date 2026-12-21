/* Kore Zero Mobile.
   On its own (window.KZ_SOLO, set by the Mobile app when it isn't using the Mac): answers every /api request the screens
   make, right here on the phone, so the same Kore Zero screens run with no Mac. Live feeds are fetched by the phone
   (through the app, see Solo.swift); supplies, power, plans and notes are saved on the phone. A port of the Mac's
   server.py, worldmonitor/collector.py and intel.py; the AI parts (briefing, morning summary, Ask) need the Mac.
   With the Mac (window.KZ_MOBILE only): adds the "This phone" card on System and keeps a copy of the household data
   so the phone has it when it goes off on its own. Does nothing in a browser or in the regular Kore Zero app. */
(() => {
const SOLO = !!window.KZ_SOLO || location.port === '8897', MOBILE = !!window.KZ_MOBILE || SOLO;
if (!MOBILE) return;
const post = m => { try { window.webkit.messageHandlers.kz.postMessage(m); } catch (e) {} };
const realFetch = window.fetch.bind(window);

/* ---------- the "Your home" card on System ---------- */
function phoneCard() {
  const main = document.querySelector('#v-system main'); if (!main) return;
  if (window.KZ_EDDIE) {   // the regular app with no Mac: say so plainly, nothing to set up
    let e = document.getElementById('kz-mode');
    if (!e) { e = document.createElement('div'); e.className = 'cy-card'; e.id = 'kz-mode'; const after = main.querySelector('.sy-hero'); after ? after.after(e) : main.prepend(e); }
    const when = DB && DB.seeded ? new Date(DB.seeded).toLocaleString([], {month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'}) : '';
    const h = `<h3>Running on this phone <small>your Mac isn't reachable</small></h3><div>Kore Zero is running on its own from your Mac's copy${when ? ' (' + when + ')' : ''}. Live feeds still come in when the phone has service. Changes you make here go to your Mac when it's back, and the app switches back by itself. Ask Kore needs your Mac.</div>`;
    if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; }
    return;
  }
  let c = document.getElementById('kz-mode');
  if (!c) { c = document.createElement('div'); c.className = 'cy-card'; c.id = 'kz-mode';
    const after = main.querySelector('.sy-hero'); after ? after.after(c) : main.prepend(c); }
  const area = window.KZ_AREA || '', where = KZP.mine ? [KZP.town, KZP.us ? KZP.stName : KZP.country].filter(Boolean).join(', ') : 'Not set yet';
  const html = `<h3>Your home <small>${esc(where)}</small></h3><div>Kore Zero runs entirely on this phone. Live feeds come straight to the phone when it has service; supplies, plans, notes and the saved map stay on the phone. ${esc(area || 'Save the map around home so it works with no signal.')}</div>
       <button class="btn" data-kzm="home">Change home</button>${/^Saving/.test(area) ? '' : `<button class="btn ghost" data-kzm="area">${area ? 'Update the saved map' : 'Save the map around home'}</button>`}`;
  if (c.dataset.h !== html) { c.innerHTML = html; c.dataset.h = html;
    c.querySelectorAll('[data-kzm]').forEach(b => b.onclick = () => {
      if (b.dataset.kzm === 'home') return window.kzSetup && kzSetup.open(true);
      window.KZ_AREA = 'Saving the map around home…'; phoneCard(); post({type: 'savearea', lat: KZP.lat, lon: KZP.lon});
    }); }
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
window.kzAreaProgress = (done, total) => { window.KZ_AREA = done >= total ? `The map around home is saved on this phone (${total.toLocaleString()} pieces).` : `Saving the map around home: ${Math.round(100 * done / total)}%…`; phoneCard(); };
document.documentElement.classList.add(SOLO ? 'kzsolo' : 'kzmobile');
if (SOLO) { const st = document.createElement('style');   // the AI runs on the Mac: no Kore voice button, Ask tab or model picker on its own
  st.textContent = 'html.kzsolo #qmic,html.kzsolo #qsheet,html.kzsolo [data-v="ask"],html.kzsolo .field:has(#model){display:none!important}';
  document.head.append(st); }
document.addEventListener('DOMContentLoaded', () => {
  setInterval(phoneCard, 1500); setTimeout(phoneCard, 300);
  // Mac-only parts of System: pairing phones, the Mac's offline packs, the Cloudflare key (typed on the Mac)
  ['#phone', '#packs', '#cfkey'].forEach(id => { const x = document.querySelector(id); const c = x && x.closest('.cy-card'); if (c) c.remove(); });
  if (typeof MORE !== 'undefined') { const s = MORE.find(m => m[0] === 'system'); if (s) s[2] = 'Your home, data sources, credits'; }
  const NAT = !!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.kz);   // the Mobile app has its own Ask (KoreAsk.swift)
  if (SOLO && !NAT && typeof MORE !== 'undefined') { const i = MORE.findIndex(m => m[0] === 'ask'); if (i >= 0) MORE.splice(i, 1); }
});

/* =====================================================================================================
   On its own from here on.
   ===================================================================================================== */
const sleep = ms => new Promise(r => setTimeout(r, ms));
const nowIso = () => new Date().toISOString();
const store = {
  get: async n => { try { const r = await realFetch('/kz/store/' + n, {cache: 'no-store'}); return r.ok ? await r.json() : null; } catch (e) { return null; } },
  put: (n, o) => realFetch('/kz/store/' + n, {method: 'POST', body: JSON.stringify(o)}).catch(() => {})
};
let NET = {ok: true, t: 0};
const px = async (u, {t = 25, accept} = {}) => {
  const r = await realFetch(`/kz/proxy?u=${encodeURIComponent(u)}&t=${t}${accept ? '&accept=' + encodeURIComponent(accept) : ''}`, {cache: 'no-store'});
  NET = {ok: r.status !== 502, t: Date.now()};
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r;
};
const getJSON = async (u, t) => (await px(u, {t, accept: 'application/json'})).json();
const getText = async (u, t) => (await px(u, {t})).text();
const getXML = async (u, t) => new DOMParser().parseFromString(await getText(u, t), 'text/xml');
const hash = s => { let h = 0x811c9dc5, g = 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; g = (g * 31 + s.charCodeAt(i)) >>> 0; } return (h.toString(16) + g.toString(16)).slice(0, 12); };
const asset = {};
const data = async p => asset[p] || (asset[p] = await realFetch(p).then(r => r.json()).catch(() => null));

/* ---------- the household, saved on the phone ---------- */
let DB = null;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
let saveT = 0;
const saveDB = (edit = true) => { if (edit) DB.edited = Date.now(); clearTimeout(saveT); saveT = setTimeout(() => store.put('db', DB), 250); };
const READY = (async () => {
  DB = await store.get('db');
  const seed = await store.get('macseed');       // the copy kept while connected to the Mac
  // start from the Mac's copy; take a newer one only if nothing was changed on the phone since (those changes stay on the phone)
  if (seed && (!DB || (!DB.edited && (seed.at || 0) > (DB.seeded || 0)))) {
    DB = {items: seed.items || [], pdev: seed.pdev || [], loads: [], kv: seed.kv || {}, log: seed.log || [], seeded: seed.at, seq: {}};
  }
  if (!DB) DB = {items: [], pdev: [], loads: [], kv: {}, log: [], seq: {}};
  if (KZP.mine) { DB.kv.home_lat = KZP.lat; DB.kv.home_lon = KZP.lon; if (KZP.people && !DB.kv.people_set) { DB.kv.people = KZP.people; } }
  for (const t of ['items', 'pdev', 'loads']) DB.seq[t] = DB.seq[t] || 1 + Math.max(0, ...DB[t].map(r => +r.id || 0));
  DB.ops = DB.ops || [];
  saveDB(false);
})();
const nextId = t => DB.seq[t]++;
const ITEM_COLS = ['name', 'category', 'qty', 'unit', 'location', 'expires', 'per_day', 'min_qty', 'notes'];
const PDEV_COLS = ['kind', 'type', 'name', 'watts', 'hours', 'qty', 'priority', 'wh', 'charge', 'solar_w', 'charged', 'location', 'notes', 'sort'];
const LOAD_COLS = ['name', 'watts', 'hours', 'essential', 'on_plan'];
const pick = (r, cols) => Object.fromEntries(cols.map(k => [k, r[k] ?? null]));

function rowsSave(tbl, cols, b) {
  if (b.kv) for (const [k, v] of Object.entries(b.kv)) DB.kv[k] = String(v);
  if (b.kv && b.kv.people != null) DB.kv.people_set = '1';  // the People buttons win over the setup answer from now on
  if (b.delete) DB[tbl] = DB[tbl].filter(r => +r.id !== +b.delete);
  let id = null;
  if (b.row) {
    const r = pick(b.row, cols); if (tbl === 'items') r.updated = today();
    if (b.row.id) { const o = DB[tbl].find(x => +x.id === +b.row.id); if (o) Object.assign(o, r); }
    else { id = nextId(tbl); DB[tbl].push({id, ...r, photo: null}); }
  }
  saveDB();
  return id ? {ok: true, id} : {ok: true};
}

/* ---------- outage clock, plan ticks, notes and pins (the Mac's field_* functions) ---------- */
const fdur = ms => { const m = Math.floor(ms / 60000); return m < 60 ? `${m} min` : m < 2880 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 1440)} days ${Math.floor((m % 1440) / 60)} h`; };
function fieldApply(o) {
  const kv = DB.kv, t = +o.t || Date.now(), list = {clock: 'clock_checks', plan: 'plan_checks'}[o.list];
  const event = (text, at) => { const id = `ev-${Math.floor(at)}-${hash(text).slice(0, 5)}`; if (!DB.log.some(x => x.id === id)) DB.log.push({id, kind: 'event', at, text, lat: null, lon: null, done: 0, src: 'phone'}); };
  if (o.kind === 'check') { if (!list || !o.id) return false; const have = new Set(JSON.parse(kv[list] || '[]')); o.on ? have.add(String(o.id)) : have.delete(String(o.id)); kv[list] = JSON.stringify([...have].sort()); return true; }
  if (o.kind === 'clock') {
    const start = +kv.clock_start || 0;
    if (o.on) { if (start && start <= t) return false; kv.clock_start = String(Math.floor(t)); if (!start) kv.clock_checks = '[]'; event('Power went out. Outage clock started', t); return true; }
    if (!start) return false;
    const d = new Date(start), p = n => String(n).padStart(2, '0');
    kv.clock_last = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())} for ${fdur(t - start)}`;
    kv.clock_start = '0'; kv.clock_checks = '[]'; event(`Power back after ${fdur(t - start)}`, t); return true;
  }
  const id = String(o.id || '').slice(0, 64); if (!id) return false;
  if (o.kind === 'note') { const text = String(o.text || '').trim().slice(0, 2000); if (!text && o.lat == null) return false;
    if (!DB.log.some(x => x.id === id)) DB.log.push({id, kind: o.lat != null ? 'pin' : 'note', at: t, text, lat: o.lat ?? null, lon: o.lon ?? null, done: 0, src: 'phone'}); return true; }
  const x = DB.log.find(l => l.id === id);
  if (o.kind === 'note-edit' && x) { x.text = String(o.text || '').trim().slice(0, 2000); return true; }
  if (o.kind === 'note-done' && x) { x.done = o.on ? 1 : 0; return true; }
  if (o.kind === 'note-del') { DB.log = DB.log.filter(l => l.id !== id); return true; }
  return false;
}
async function fieldState() {
  const kv = DB.kv, lst = k => { try { return JSON.parse(kv[k] || '[]'); } catch (e) { return []; } };
  const st = await data('assets/outage_stages.json');
  return {clock_start: Math.floor(+kv.clock_start || 0), clock_last: kv.clock_last || '', clock_checks: lst('clock_checks'), plan_checks: lst('plan_checks'),
    stages: (st && st.stages) || [], log: [...DB.log].sort((a, b) => b.at - a.at).slice(0, 400)};
}
function fieldOps(ops) {
  let n = 0;
  for (const o of (ops || []).slice(0, 2000)) {
    if (o.op && DB.ops.includes(o.op)) continue;
    try { if (fieldApply(o)) n++; } catch (e) {}
    if (o.op) { DB.ops.push(o.op); if (DB.ops.length > 3000) DB.ops = DB.ops.slice(-2000); }
    if (window.KZ_EDDIE && o.op) { DB.fpend = DB.fpend || []; DB.fpend.push(o); }   // the regular app: goes to the Mac when it answers again (Store.swift MacSync)
  }
  saveDB(); return n;
}

/* ---------- live feeds: worldmonitor/collector.py on the phone ---------- */
const CRITICAL = /health|hospital|energy|utilit|power|water|transport|logistic|telecom|government|public sector|manufactur|chemical|financ|bank|emergency|defen|agricultur|food/i;
const INFRA_SEC = /energy|utilit|water|telecom|transport|government|defen|emergency/i;
const FLORIDA_EDDIE = /\bFlorida\b|, ?FL\b|\bFL \d{5}|\.fl\.us\b|Orlando|Tampa|Jacksonville|Miami|Pensacola|Tallahassee|Gainesville|Daytona|Deltona|Volusia|Seminole County|Brevard|Sanford|St\.? Petersburg|Fort Lauderdale|Boca Raton|Sarasota|Escambia River|Lakeland|Ocala|Melbourne, F/i;
const FLORIDA = KZP.mine ? new RegExp(KZP.stateRx.source + '|\\b(' + [KZP.town, KZP.county].filter(Boolean).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\b', 'i') : FLORIDA_EDDIE;   // "near home" words in headlines
const WX_OUTAGE = /Wind|Thunderstorm|Tornado|Hurricane|Tropical|Typhoon|Winter|Ice|Snow|Blizzard|Freez|Cold|Chill|Heat|Flood|Fire|Red Flag|Dust|Storm|Squall|Gale|Special Weather|Avalanche|Lake Effect|Surge/i;
const MON = {jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12};
const fmt = n => Math.round(n).toLocaleString('en-US');

function centroid(g) {
  try { const t = g.type, c = g.coordinates;
    if (t === 'Point') return [c[1], c[0]];
    const ring = t === 'Polygon' ? c[0] : t === 'MultiPolygon' ? c[0][0] : null;
    if (ring) return [ring.reduce((s, p) => s + p[1], 0) / ring.length, ring.reduce((s, p) => s + p[0], 0) / ring.length];
  } catch (e) {}
  return [null, null];
}
function md(m) {
  const now = new Date(); let d = new Date(Date.UTC(+(m[3] || now.getUTCFullYear()), MON[m[1].toLowerCase().slice(0, 3)] - 1, +m[2], 23, 59));
  if (isNaN(d)) return null;
  if (!m[3] && (now - d) / 864e5 > 60) d = new Date(Date.UTC(d.getUTCFullYear() + 1, d.getUTCMonth(), d.getUTCDate(), 23, 59));
  return d.toISOString();
}
function deadline(text) {
  if (!text) return null;
  let m = text.match(/(?:countdown|deadline|publication|leak date|publish(?:ed)? on|until)[^0-9A-Za-z]{0,12}[^)\n]{0,20}?(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/i);
  if (m) return `${m[1]}T${m[2] || '23:59'}:00+00:00`;
  m = text.match(/(?:deadline|until|by|before|countdown)[^0-9A-Za-z]{0,6}(?:\w+\s){0,4}?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?/i);
  if (m) return md(m);
  m = text.match(/(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\s+(?:\w+\s){0,2}?deadline/i);
  return m ? md(m) : null;
}
async function rss(url, source, layer, n = 25) {
  const doc = await getXML(url), out = [];
  for (const it of doc.querySelectorAll('item')) {
    const t = (it.querySelector('title')?.textContent || '').trim(), pd = it.querySelector('pubDate')?.textContent;
    const when = pd && !isNaN(new Date(pd)) ? new Date(pd).toISOString() : null;
    out.push({id: `${layer}:` + hash(t), layer, title: t.slice(0, 160), lat: null, lon: null, time: when, source: (it.querySelector('source')?.textContent || source).trim(),
      url: it.querySelector('link')?.textContent || null, confidence: 'reported', severity: 1, detail: 'News headline. Reported by the outlet named; not verified by Kore Zero.'});
    if (out.length >= n) break;
  }
  return out;
}
const gnews = (q, layer, n) => rss('https://news.google.com/rss/search?q=' + encodeURIComponent(q) + '&hl=en-US&gl=US&ceid=US:en', 'News', layer, n);
async function alertsFrom(url, idp, layer, minSev = 1, t) {
  const d = await getJSON(url, t);
  return (d.features || []).map(f => { const p = f.properties, [lat, lon] = f.geometry ? centroid(f.geometry) : [null, null], sev = p.severity || 'Unknown';
    const s = sev === 'Extreme' ? 3 : sev === 'Severe' ? 2 : 1;
    return {id: idp + p.id, layer, title: p.event || 'Alert', lat, lon, time: p.effective || p.sent, source: 'NOAA / NWS', url: null, confidence: 'official',
      severity: Math.max(s, minSev), detail: `${sev}. ${String(p.areaDesc || '').slice(0, 200)}`, same: ((p.geocode || {}).SAME || []).slice(0, 400)}; });
}
async function countries() { return (await data('/worldmonitor/data/countries.json')) || []; }
async function cents() { const m = {}; for (const c of await countries()) if (c.cc) m[c.cc] = c.c; return m; }
const usCounties = () => data('/worldmonitor/data/us_counties.json').then(d => d || {});

const SRC = {
  async usgs() {
    const d = await getJSON('https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson');
    return (d.features || []).map(f => { const p = f.properties, g = f.geometry.coordinates, mag = p.mag || 0;
      return {id: 'usgs:' + f.id, layer: 'quakes', title: `M${mag.toFixed(1)} ${p.place || 'earthquake'}`, lat: g[1], lon: g[0], time: new Date(p.time).toISOString(),
        source: 'USGS', url: p.url, confidence: 'measured', severity: mag >= 7 ? 3 : mag >= 6 ? 2 : 1, detail: `Magnitude ${mag.toFixed(1)}, depth ${Math.round(g[2])} km. Early magnitudes can be revised.`}; });
  },
  async eonet() {
    const d = await getJSON('https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=150'), out = [];
    for (const e of d.events || []) { const gs = e.geometry || []; if (!gs.length) continue; const g = gs[gs.length - 1], [lat, lon] = centroid(g); if (lat == null) continue;
      const cat = ((e.categories || [{}])[0] || {}).title || 'Event';
      out.push({id: 'eonet:' + e.id, layer: 'hazards', title: e.title || cat, lat, lon, time: g.date, source: 'NASA EONET', url: e.link, confidence: 'official',
        severity: ['Severe Storms', 'Volcanoes', 'Floods'].includes(cat) ? 2 : 1, detail: `${cat}. Open event tracked by NASA EONET; location is the latest reported position.`}); }
    return out;
  },
  noaa: () => KZP.us && KZP.st ? alertsFrom('https://api.weather.gov/alerts/active?area=' + KZP.st, 'noaa:', 'alerts') : Promise.resolve([]),
  async usalerts() { return (await alertsFrom('https://api.weather.gov/alerts/active?status=actual&severity=Extreme,Severe', 'usalerts:', 'usalerts')).slice(0, 150); },
  async wxcounties() {
    const d = await getJSON('https://api.weather.gov/alerts/active?status=actual', 90), fips = {};
    for (const f of d.features || []) { const p = f.properties, ev = p.event || ''; if (!WX_OUTAGE.test(ev)) continue;
      for (const code of ((p.geocode || {}).SAME || [])) if (code.length === 6) (fips[code.slice(1)] = fips[code.slice(1)] || new Set()).add(ev); }
    const o = {}; for (const [k, v] of Object.entries(fips)) o[k] = [...v].sort();
    return [{id: 'wxcounties:all', layer: '_wx', title: 'weather by county', lat: null, lon: null, time: nowIso(), fips: o}];
  },
  tsunami: () => alertsFrom('https://api.weather.gov/alerts/active?event=Tsunami%20Warning,Tsunami%20Watch,Tsunami%20Advisory', 'tsunami:', 'tsunami', 3),
  async nhc() {
    const d = await getJSON('https://www.nhc.noaa.gov/CurrentStorms.json');
    return (d.activeStorms || []).map(s => ({id: 'nhc:' + (s.id || s.name), layer: 'cyclones', title: `${s.classification || ''} ${s.name || ''}`.trim(), lat: s.latitudeNumeric, lon: s.longitudeNumeric,
      time: s.lastUpdate, source: 'NOAA NHC', url: 'https://www.nhc.noaa.gov/', confidence: 'official', severity: 3,
      detail: `Intensity ${s.intensity ?? '?'} kt, pressure ${s.pressure ?? '?'} mb. Follow nhc.noaa.gov for the forecast cone.`}));
  },
  async swpc() {
    const kp = await getJSON('https://services.swpc.noaa.gov/products/noaa-planetary-k-index.json'), last = kp[kp.length - 1];
    const k = parseFloat(Array.isArray(last) ? last[1] : last.Kp), tt = Array.isArray(last) ? last[0] : last.time_tag;
    const out = [{id: 'swpc:kp', layer: 'space', title: `Planetary Kp index ${k.toFixed(1)}` + (k >= 5 ? ' (geomagnetic storm)' : ''), lat: null, lon: null,
      time: String(tt).replace(' ', 'T') + 'Z', source: 'NOAA SWPC', url: 'https://www.swpc.noaa.gov/', confidence: 'measured', severity: k >= 7 ? 3 : k >= 5 ? 2 : 1,
      detail: 'Kp 5+ is a geomagnetic storm (G1+). Strong storms can stress power grids and satellites.'}];
    for (const a of (await getJSON('https://services.swpc.noaa.gov/products/alerts.json')).slice(0, 6)) { const msg = a.message || '';
      const head = msg.split(/\r?\n/).find(l => /^(ALERT|WARNING|WATCH|SUMMARY)/.test(l)) || msg.slice(0, 80);
      out.push({id: 'swpc:' + a.product_id + a.issue_datetime, layer: 'space', title: head.slice(0, 110), lat: null, lon: null, time: String(a.issue_datetime).replace(' ', 'T') + 'Z',
        source: 'NOAA SWPC', url: 'https://www.swpc.noaa.gov/', confidence: 'official', severity: 1, detail: msg.slice(0, 400).replace(/\r/g, '')}); }
    return out;
  },
  async cisa() {
    const d = await getJSON('https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json', 60);
    return (d.vulnerabilities || []).sort((a, b) => (b.dateAdded || '').localeCompare(a.dateAdded || '')).slice(0, 10).map(v => ({id: 'cisa:' + v.cveID, layer: 'cyber',
      title: `${v.cveID} ${v.vendorProject || ''} ${v.product || ''}`.trim(), lat: null, lon: null, time: v.dateAdded, source: 'CISA KEV',
      url: 'https://www.cisa.gov/known-exploited-vulnerabilities-catalog', confidence: 'official', severity: 1,
      detail: `${v.vulnerabilityName || ''}. CISA says this flaw is exploited in the wild. It is a vulnerability list, not a live attack feed.`}));
  },
  async ransom() {
    const d = await getJSON('https://api.ransomware.live/v2/recentvictims', 40);
    return d.slice(0, 100).map(v => { const name = v.victim || v.domain || 'unnamed', sector = ['', 'Not Found', null, undefined].includes(v.activity) ? null : v.activity, crit = !!(sector && CRITICAL.test(sector));
      return {id: `ransom:${v.group}:${name.slice(0, 60)}`, layer: 'ransom', title: (`${v.group || '?'} claims ${name}` + (sector ? ` (${sector})` : '')).slice(0, 140), lat: null, lon: null,
        time: v.discovered || v.attackdate, source: 'ransomware.live', url: null, confidence: 'claimed', severity: crit ? 2 : 1, cc: v.country || null, sector, critical: crit,
        victim: name.slice(0, 90), group: v.group, deadline: deadline(v.description || ''),
        detail: `Posted by the criminal group on its leak site (${v.country || 'country unknown'}${sector ? ', sector: ' + sector : ''}). A CLAIM, not confirmed by the victim. Unverified.`}; });
  },
  async ioda() {
    const now = Math.floor(Date.now() / 1000), base = (k) => `https://api.ioda.inetintel.cc.gatech.edu/v2/outages/summary?from=${now - 86400}&until=${now}&entityType=${k}`;
    const C = await cents(), out = [];
    for (const s of (await getJSON(base('country'), 40)).data || []) { const e = s.entity, n = s.event_cnt || 0, cc = e.code, c = C[cc];
      out.push({id: `ioda:${cc}`, layer: 'outages', title: `Internet disruption: ${e.name} (${n} event${n !== 1 ? 's' : ''} in 24 h)`, lat: c ? c[1] : null, lon: c ? c[0] : null, time: nowIso(), cc,
        source: 'IODA (Georgia Tech)', url: `https://ioda.inetintel.cc.gatech.edu/country/${cc}`, confidence: 'measured', severity: n >= 3 ? 2 : 1,
        detail: "A drop in how much of the country's internet can be reached, seen by routing data and probes. Causes include power cuts, cable damage, government shutdowns or cyberattacks. IODA does not say which."}); }
    try { for (const s of (await getJSON(base('region'), 40)).data || []) { const e = s.entity; if (!((e.attrs || {}).fqid || '').includes('.NA.US.')) continue; const n = s.event_cnt || 0;
      out.push({id: `ioda:US-${e.code}`, layer: 'outages', title: `Internet disruption: ${e.name}, US (${n} event${n !== 1 ? 's' : ''} in 24 h)`, lat: null, lon: null, time: nowIso(), cc: 'US',
        source: 'IODA (Georgia Tech)', url: `https://ioda.inetintel.cc.gatech.edu/region/${e.code}`, confidence: 'measured', severity: n >= 3 ? 2 : 1,
        detail: 'A drop in internet reachability in this US state, seen by routing data and probes. The cause is not stated.'}); } } catch (e) {}
    return out;
  },
  async fpl() {
    if (KZP.mine && KZP.st !== 'FL') return [];
    const d = await getJSON('https://www.fplmaps.com/customer/outage/CountyOutages.json'), cent = (await data('/worldmonitor/data/fl_counties.json')) || {}, cty = await usCounties(), out = [];
    const flfips = {}; for (const [k, v] of Object.entries(cty)) if (v[1] === 'FL') flfips[v[0].replace(' County', '')] = k;
    for (const o of d.outages || []) { const n = parseInt(String(o['Customers Out'] || '0').replace(/,/g, '')) || 0, served = parseInt(String(o['Customers Served'] || '0').replace(/,/g, '')) || 0;
      if (n <= 0) continue; const name = o['County Name'] || '?', c = cent[name], pct = served ? 100 * n / served : 0;
      out.push({id: `fpl:${name}`, layer: 'power', title: `${fmt(n)} FPL customers without power, ${name} County`, lat: c ? c[1] : null, lon: c ? c[0] : null, time: nowIso(), cc: 'US', st: 'FL',
        county: name, out: n, fips: flfips[name], served, source: 'Florida Power & Light', url: 'https://www.fplmaps.com/', confidence: 'official',
        severity: pct >= 10 ? 3 : (n >= 1000 || pct >= 2) ? 2 : 1, detail: `${fmt(n)} of ${fmt(served)} customers out (${pct.toFixed(2)}%). FPL only; Duke Energy and co-op customers are not included.`}); }
    return out;
  },
  async uspower() {
    const d = (await getJSON('https://massoutage.com/api/v1/live/map', 40)).data || {}, cent = await usCounties(), out = [];
    for (const [fips, v] of Object.entries(d.counties || {})) { const n = +v[0] || 0, served = +v[v.length - 1] || 0, c = cent[fips]; if (n < 100 || !c) continue;
      const [name, st, lon, lat] = c, pct = served ? 100 * n / served : 0;
      const it = {id: `uspower:${fips}`, layer: 'power', title: `${fmt(n)} customers without power, ${name}, ${st}`, lat, lon, time: d.generated_at || nowIso(), cc: 'US', st, out: n, fips, served,
        source: 'Utility outage maps via MassOutage', url: 'https://massoutage.com/', confidence: 'reported', severity: pct >= 10 ? 3 : (n >= 5000 || pct >= 2) ? 2 : 1,
        detail: `${fmt(n)} of about ${fmt(served)} customers out (${pct.toFixed(2)}%). Counts only utilities that allow reuse of their outage data; Duke Energy and FPL are not in this feed.`};
      it.county = name.replace(/ (County|Parish|Borough|Census Area|Municipality)$/, '');
      out.push(it); }
    return out;
  },
  async cisaadv() {
    return (await rss('https://www.cisa.gov/cybersecurity-advisories/all.xml', 'CISA', 'cyber', 30)).map(it => { const ics = (it.url || '').includes('/ics-');
      return {...it, id: 'cisaadv:' + it.id.split(':').slice(1).join(':'), source: 'CISA', confidence: 'official', severity: ics ? 2 : 1, cc: 'US', ics,
        title: (ics && !it.title.startsWith('ICS') ? 'Industrial control systems: ' : '') + it.title,
        detail: 'U.S. Cybersecurity and Infrastructure Security Agency advisory.' + (ics ? ' Covers industrial control systems, the equipment that runs power, water and factories.' : '')}; });
  },
  async faa() {
    const doc = await getXML('https://nasstatus.faa.gov/api/airport-status-information'), inf = await data('/worldmonitor/data/infra.json'), ap = {}, out = [];
    for (const a of (inf && inf.airports) || []) ap[a[2]] = a;
    const T = (el, k) => el.querySelector(k)?.textContent || '';
    const add = (code, kind, reason, extra, sev) => { const a = ap[code] || ap['K' + code] || ap['P' + code];
      out.push({id: `faa:${code}:${kind}`, layer: 'airports_live', title: `${kind}: ${code}` + (a ? ` (${a[3]})` : ''), lat: a ? a[1] : null, lon: a ? a[0] : null, time: nowIso(), cc: 'US',
        source: 'FAA NAS Status', url: 'https://nasstatus.faa.gov/', confidence: 'official', severity: sev, detail: `Reason: ${reason || 'not given'}. ${extra}`.trim()}); };
    for (const p of doc.querySelectorAll('Program')) add(T(p, 'ARPT'), 'Ground stop', T(p, 'Reason'), `Until ${T(p, 'End_Time') || '?'}.`, 2);
    for (const g of doc.querySelectorAll('Ground_Delay')) add(T(g, 'ARPT'), 'Ground delay', T(g, 'Reason'), `Average ${T(g, 'Avg')}, up to ${T(g, 'Max')}.`, 1);
    for (const g of doc.querySelectorAll('Delay')) { const ad = g.querySelector('Arrival_Departure');
      add(T(g, 'ARPT'), 'Delays', T(g, 'Reason'), `${ad ? ad.getAttribute('Type') || '' : ''} ${ad ? T(ad, 'Min') : ''} to ${ad ? T(ad, 'Max') : ''}.`, 1); }
    for (const c of doc.querySelectorAll('Airport')) { const why = T(c, 'Reason'); if (T(c, 'ARPT') && !why.toUpperCase().includes(' CLSD TO ')) add(T(c, 'ARPT'), 'Closure', why, `Reopens ${T(c, 'Reopen') || '?'}.`, 2); }
    return out;
  },
  async health() {
    const d = await getJSON('https://www.who.int/api/news/diseaseoutbreaknews?sf_culture=en&$orderby=PublicationDateAndTime%20desc&$top=25');
    const names = (await countries()).map(c => [c.n, c]).sort((a, b) => b[0].length - a[0].length);
    return (d.value || []).map(v => { const t = (v.OverrideTitle || v.Title || '').trim(), c = (names.find(([n]) => t.toLowerCase().includes(n.toLowerCase())) || [])[1];
      const u = v.ItemDefaultUrl || '';
      return {id: 'health:' + String(v.Id || t).slice(0, 40), layer: 'health', title: t.slice(0, 160), lat: c ? c.c[1] : null, lon: c ? c.c[0] : null, cc: c ? c.cc : null,
        time: v.PublicationDateAndTime, source: 'World Health Organization', url: u.startsWith('/') ? 'https://www.who.int' + u : u, confidence: 'official', severity: 1,
        detail: 'WHO Disease Outbreak News: an outbreak WHO is tracking. Read the source for local risk.'}; });
  },
  async air() {
    const C = [['Orlando', 28.54, -81.38], ['Daytona Beach', 29.21, -81.02], ['Jacksonville', 30.33, -81.66], ['Tampa', 27.95, -82.46], ['Miami', 25.76, -80.19], ['Tallahassee', 30.44, -84.28],
      ['Atlanta', 33.75, -84.39], ['Houston', 29.76, -95.37], ['Dallas', 32.78, -96.8], ['Phoenix', 33.45, -112.07], ['Los Angeles', 34.05, -118.24], ['San Francisco', 37.77, -122.42],
      ['Seattle', 47.61, -122.33], ['Denver', 39.74, -104.99], ['Chicago', 41.88, -87.63], ['Detroit', 42.33, -83.05], ['New York', 40.71, -74.01], ['Boston', 42.36, -71.06],
      ['Philadelphia', 39.95, -75.17], ['Washington', 38.91, -77.04], ['Charlotte', 35.23, -80.84], ['Nashville', 36.16, -86.78], ['New Orleans', 29.95, -90.07], ['Minneapolis', 44.98, -93.27],
      ['St. Louis', 38.63, -90.2], ['Kansas City', 39.1, -94.58], ['Salt Lake City', 40.76, -111.89], ['Las Vegas', 36.17, -115.14], ['Portland', 45.52, -122.68], ['Anchorage', 61.22, -149.9],
      ['Honolulu', 21.31, -157.86], ['San Juan', 18.47, -66.11]];
    if (KZP.mine && !C.some(c => Math.abs(c[1] - KZP.lat) < .3 && Math.abs(c[2] - KZP.lon) < .3)) C.unshift([KZP.town, +KZP.lat.toFixed(2), +KZP.lon.toFixed(2)]);
    const LV = [[50, 'Good'], [100, 'Moderate'], [150, 'Unhealthy for sensitive groups'], [200, 'Unhealthy'], [300, 'Very unhealthy'], [1e9, 'Hazardous']];
    let d = await getJSON(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${C.map(c => c[1]).join(',')}&longitude=${C.map(c => c[2]).join(',')}&current=us_aqi,pm2_5`);
    d = Array.isArray(d) ? d : [d]; const out = [];
    C.forEach(([name, la, lo], i) => { const r = d[i] || {}, aqi = (r.current || {}).us_aqi; if (aqi == null) return; const lvl = LV.find(x => aqi <= x[0])[1];
      out.push({id: `air:${name}`, layer: 'air', title: `Air quality ${Math.round(aqi)}, ${lvl.toLowerCase()}: ${name}`, lat: la, lon: lo, time: nowIso(), cc: 'US', aqi, source: 'Open-Meteo (CAMS model)',
        url: 'https://open-meteo.com/en/docs/air-quality-api', confidence: 'modeled', severity: aqi > 200 ? 3 : aqi > 150 ? 2 : 1,
        detail: `US AQI ${Math.round(aqi)} (${lvl}). PM2.5 ${(r.current || {}).pm2_5 ?? '?'} µg/m³. A model estimate, not a sensor reading; check AirNow for official numbers.`}); });
    return out;
  },
  async ukflood() {
    const d = await getJSON('https://environment.data.gov.uk/flood-monitoring/id/floods');
    return (d.items || []).filter(f => (f.severityLevel ?? 4) <= 3).map(f => { const fa = f.floodArea || {};
      return {id: 'ukflood:' + f.floodAreaID, layer: 'euwarn', title: `${f.severity || 'Flood alert'}: ${f.eaAreaName || fa.county || ''}`.slice(0, 140), lat: null, lon: null, cc: 'GB', time: f.timeRaised,
        source: 'Environment Agency (England)', url: 'https://check-for-flooding.service.gov.uk/', confidence: 'official', severity: {1: 3, 2: 2, 3: 1}[f.severityLevel] || 1,
        detail: (f.description || '') + (fa.county ? `. County: ${fa.county}.` : '')}; });
  },
  async ransomus() {
    const d = await getJSON('https://api.ransomware.live/v2/countryvictims/US', 90), since = Date.now() - 30 * 864e5, out = [];
    for (const v of d) { const when = new Date(String(v.discovered || '').replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(v.discovered || '') ? '' : 'Z')); if (isNaN(when) || when < since) continue;
      const name = (v.post_title || v.website || 'unnamed').trim(), sector = ['', 'Not Found', null, undefined].includes(v.activity) ? null : v.activity, desc = (v.description || '').trim();
      const blob = `${name} ${desc} ${v.website || ''}`, crit = !!(sector && CRITICAL.test(sector));
      const infra = !!(sector && INFRA_SEC.test(sector)) || /electric|power (?:company|plant|cooperative|authority)|water|utilit|county|city of|sheriff|police|911|port of/i.test(name);
      out.push({id: `ransomus:${v.group_name}:${name.slice(0, 60)}`, layer: 'ransomus', title: (`${v.group_name || '?'} claims ${name}` + (sector ? ` (${sector})` : '')).slice(0, 140),
        victim: name.slice(0, 90), group: v.group_name, lat: null, lon: null, time: when.toISOString(), source: 'ransomware.live', url: null, confidence: 'claimed', severity: infra ? 2 : 1, cc: 'US',
        sector, critical: crit, infra, fl: FLORIDA.test(blob), deadline: deadline(desc), leaked: /\bleaked\b|status: published|data published/i.test(desc),
        detail: (desc ? desc.slice(0, 300) + ' · ' : '') + 'Posted by the criminal group on its leak site. A CLAIM, not confirmed by the victim.'}); }
    return out;
  },
  async attacks() {
    const d = await getJSON('https://api.ransomware.live/v2/recentcyberattacks', 40), FIX = {PO: 'PL', KO: 'KR', UK: 'GB'};
    return d.map(a => { const cc = FIX[a.country] || a.country || null, victim = (a.victim || a.domain || '').trim(), title = (a.title || victim || 'Cyberattack').trim();
      const blob = `${victim} ${title} ${a.summary || ''} ${a.domain || ''}`;
      return {id: 'attacks:' + (a.domain || victim).slice(0, 60) + ':' + a.date, layer: 'attacks', title: title.slice(0, 160), victim: victim.slice(0, 90), lat: null, lon: null,
        time: a.date || a.added, source: 'ransomware.live (press reports)', url: a.url || a.link, confidence: 'reported', severity: 2, cc, fl: cc === 'US' && FLORIDA.test(blob), gang: a.claim_gang || null,
        infra: /electric|power|water|energ|utilit|pipeline|telecom|port|airport|rail|transit|hospital|government|county|city|state|ministry|payment|bank|911/i.test(blob),
        detail: `Victim: ${victim}. ` + (a.summary ? 'Summary (French, from ransomware.live): ' + a.summary.slice(0, 400) : 'Reported in the press.')}; });
  },
  async meteoalarm() {
    const L = {'united-kingdom': 'GB', ireland: 'IE', france: 'FR', germany: 'DE', spain: 'ES', portugal: 'PT', italy: 'IT', netherlands: 'NL', belgium: 'BE', luxembourg: 'LU',
      switzerland: 'CH', austria: 'AT', poland: 'PL', czechia: 'CZ', slovakia: 'SK', hungary: 'HU', slovenia: 'SI', croatia: 'HR', romania: 'RO', bulgaria: 'BG', greece: 'GR',
      denmark: 'DK', norway: 'NO', sweden: 'SE', finland: 'FI', estonia: 'EE', latvia: 'LV', lithuania: 'LT', serbia: 'RS', cyprus: 'CY', malta: 'MT', iceland: 'IS'};
    const C = await cents(), out = []; let ok = 0;
    const one = async slug => { try { return [slug, await getXML(`https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-${slug}`, 20)]; } catch (e) { return [slug, null]; } };
    const slugs = Object.keys(L), got = [];
    for (let i = 0; i < slugs.length; i += 8) got.push(...await Promise.all(slugs.slice(i, i + 8).map(one)));
    for (const [slug, doc] of got) { if (!doc) continue; ok++; const cc = L[slug], c = C[cc];
      for (const e of doc.getElementsByTagName('entry')) { const g = n => (e.getElementsByTagName('cap:' + n)[0] || {}).textContent || '';
        const sev = g('severity').toLowerCase(); if (!['moderate', 'severe', 'extreme'].includes(sev)) continue;
        const ev = g('event'), area = g('areaDesc'), link = e.getElementsByTagName('link')[0];
        out.push({id: `meteoalarm:${cc}:${ev}:${area}`.slice(0, 120), layer: 'euwarn', title: `${ev || 'Weather warning'} (${sev}): ${area}`.slice(0, 140), lat: c ? c[1] : null, lon: c ? c[0] : null, cc,
          time: g('effective') || (e.getElementsByTagName('updated')[0] || {}).textContent || null, source: `MeteoAlarm (${slug.replace(/-/g, ' ').replace(/\b\w/g, x => x.toUpperCase())})`,
          url: link ? link.getAttribute('href') : 'https://meteoalarm.org', confidence: 'official', severity: {moderate: 1, severe: 2, extreme: 3}[sev], detail: `National weather service warning. Expires ${g('expires') || '?'}.`}); } }
    if (!ok) throw new Error('MeteoAlarm not reachable');
    return out;
  },
  /* Google News searches: one at a time, spaced out (run by the collector in order) */
  async news() {
    let out = [];
    for (const u of ['https://news.google.com/rss/search?q=power+outage+OR+blackout+OR+%22grid+failure%22+when:1d&hl=en-US&gl=US&ceid=US:en',
      'https://news.google.com/rss/search?q=cyberattack+OR+ransomware+when:1d&hl=en-US&gl=US&ceid=US:en', 'https://feeds.bbci.co.uk/news/world/rss.xml']) {
      try { out = out.concat(await rss(u, 'News', 'news', 15)); } catch (e) {} }
    if (!out.length) throw new Error('no news feeds reachable');
    const seen = new Set(); return out.filter(i => !seen.has(i.id) && seen.add(i.id));
  },
  async ainews() {
    const out = await gnews('("artificial intelligence" OR "AI-powered" OR "AI agent" OR "AI-generated" OR "AI model") (cyberattack OR hackers OR hacking OR malware OR ransomware OR "critical infrastructure" OR "power grid" OR deepfake) when:3d', 'ainews', 30);
    out.forEach(i => i.detail = 'Headline about AI used in attacks or against infrastructure. Reported by the outlet named; not verified by Kore Zero.'); return out;
  },
  async gridnews() {
    const out = await gnews('("substation" OR "power grid" OR "electric utility" OR "power plant" OR "water utility" OR "water treatment" OR "water system" OR "pipeline" OR "dam" OR "transformer") (attack OR attacked OR sabotage OR cyberattack OR hacked OR hackers OR ransomware OR gunfire OR shot OR vandalism OR intrusion OR "physical security") when:2d', 'gridnews', 30);
    out.forEach(i => { i.detail = 'Headline about an attack, sabotage or hacking aimed at a utility. Reported by the outlet named; not verified by Kore Zero.'; }); return out;
  },
  async cybernews() {
    const a = await gnews('(cyberattack OR ransomware OR "cyber incident" OR hackers OR "network outage" OR "systems offline") (county OR city OR state OR "911" OR unemployment OR payroll OR hospital OR "school district" OR payments OR bank OR telecom OR carrier OR airport OR port) when:3d', 'cybernews', 40);
    await sleep(3000);
    let up = (await gnews('(ransomware OR hackers OR extortion OR "data leak") (deadline OR "threaten to leak" OR "threatens to leak" OR "threatens to publish" OR countdown OR "pay by") when:10d', 'cybernews', 40))
      .filter(i => /ransom|hack|leak|extort|breach|cyber|stolen|stole/i.test(i.title));
    const common = new Set('Hackers Hacker Ransom Ransomware Data Cyber Cyberattack Attack Breach Million Demand Demands Leak Group Gang Claims After With Threaten Threatens Confirms Confirmed News Investigates Probes Says Their This That From Over Into Personal Patient Sensitive'.split(' '));
    const kept = [];
    for (const i of up) { const head = i.title.split(' - ')[0].normalize('NFKD').replace(/[^\x00-\x7f]/g, '');
      const words = new Set((head.match(/[A-Z][\w'’]{3,}/g) || []).map(w => w.replace(/['’]s$/, '').replace(/^['’:,.]+|['’:,.]+$/g, '').replace(/s$/, '')).filter(w => !common.has(w)));
      const dup = kept.find(k => [...words].some(w => k._w.has(w)));
      if (dup) { dup.more = (dup.more || 0) + 1; continue; } i._w = words; kept.push(i); }
    up = kept; up.forEach(i => { delete i._w; i.upcoming = true; i.deadline = deadline(i.title); });
    const seen = new Set(), res = [];
    for (const i of [...a, ...up]) { if (seen.has(i.id)) continue; seen.add(i.id); i.fl = FLORIDA.test(i.title);
      i.detail = (i.upcoming ? 'Headline about a ransom or leak deadline. ' : 'Headline about a cyberattack on a public system. ') + 'Reported by the outlet named; not verified by Kore Zero.'; res.push(i); }
    return res;
  },
  async threatnews() {
    const out = [], cut = Date.now() - 30 * 864e5;
    let got = await gnews('("Volt Typhoon" OR "Salt Typhoon" OR "Flax Typhoon" OR "Sandworm" OR "nation-state hackers" OR "state-sponsored hackers" OR "Chinese hackers" OR "Russian hackers" OR "Iranian hackers" OR "North Korean hackers") when:7d', 'statenews', 30);
    await sleep(3000);
    got = got.concat(await gnews('("supply chain attack" OR "vendor breach" OR "third-party breach") (utility OR utilities OR telecom OR water OR hospital OR government) when:7d', 'statenews', 15));
    const seen = new Set();
    for (const i of got) { if (seen.has(i.title)) continue; seen.add(i.title); if (i.time && new Date(i.time) < cut) continue;
      i.actor = ['Volt Typhoon', 'Salt Typhoon', 'Flax Typhoon', 'Sandworm', 'Chinese', 'Russian', 'Iranian', 'North Korean', 'Supply chain', 'Vendor', 'Third-party'].find(a => i.title.toLowerCase().includes(a.toLowerCase())) || null;
      out.push(i); }
    await sleep(3000);
    for (const i of await gnews('("cell outage" OR "cellular outage" OR "wireless outage" OR "911 outage" OR "phone outage" OR "Verizon outage" OR "AT&T outage" OR "T-Mobile outage" OR "FCC" "outage") when:3d', 'telecom', 25))
      if (/outage|down|service|911|disrupt/i.test(i.title)) { i.fl = FLORIDA.test(i.title); out.push(i); }
    await sleep(3000);
    const BW = KZP.mine ? [KZP.town, KZP.county && KZP.county + (KZP.st === 'LA' ? ' Parish' : ' County')].filter(Boolean) : null;
    const bwq = BW ? '"boil water" (' + BW.map(w => '"' + w + '"').join(' OR ') + ') when:14d' : '"boil water" (Volusia OR Deltona OR DeLand OR "Orange City" OR "DeBary" OR Sanford OR "Seminole County" OR "Daytona" OR "Lake Mary" OR Orlando OR "Port Orange" OR "New Smyrna") when:14d';
    for (const i of await gnews(bwq, 'boilwater', 15))
      if (/boil/i.test(i.title) && (BW ? FLORIDA.test(i.title) : (FLORIDA.test(i.title) || /Volusia|Deltona|DeLand|Orange City|DeBary|Sanford|Seminole|Daytona|Lake Mary|Orlando|Port Orange|New Smyrna|Osceola|Brevard|Lake County|Orange County|Flagler|Palm Coast|WESH|WFTV|WKMG|Click ?Orlando|News ?6|Spectrum News 13|FOX 35|Daytona Beach News/i.test(i.title)))) { i.fl = true; out.push(i); }
    return out;
  }
};
// minutes between fetches (the phone saves data and battery; big or rate-limited sources less often)
const EVERY = {ransomus: 180, meteoalarm: 30, health: 60, cisa: 60, eonet: 20, cisaadv: 30, air: 30, ukflood: 30, ainews: 30, gridnews: 30, cybernews: 30, threatnews: 45};
const GOOGLE = ['news', 'ainews', 'gridnews', 'cybernews', 'threatnews'], RLIVE = ['ransom', 'ransomus', 'attacks'];   // asked one at a time, spaced out

function pip(x, y, ring) { let inside = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j];
  if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi) inside = !inside; } return inside; }
async function countryOf(lat, lon) { for (const c of await countries()) { const b = c.b; if (b[0] <= lon && lon <= b[2] && b[1] <= lat && lat <= b[3] && c.r.some(r => pip(lon, lat, r))) return c.cc || c.n; } return null; }
const CATS = {'Weather and hazards': [['alerts', 'usalerts', 'hazards', 'cyclones', 'tsunami', 'euwarn'], 120], 'Earthquakes': [['quakes'], 6], 'Cyber (ransomware claims)': [['ransom'], 20],
  'Internet disruption': [['outages'], 4], 'Power and transport': [['power', 'airports_live'], 12], 'Health outbreaks': [['health'], 3]};
async function buildRisk(items) {
  const names = {}; for (const c of await countries()) names[c.cc || c.n] = c.n;
  const pts = {};
  for (const it of items) { if (!it.cc) continue; for (const [cat, [layers]] of Object.entries(CATS)) if (layers.includes(it.layer)) {
    const p = ((pts[it.cc] = pts[it.cc] || {})[cat] = pts[it.cc][cat] || [0, 0]); p[0] += it.severity || 1; p[1]++; } }
  const risk = {};
  for (const [cc, cats] of Object.entries(pts)) { const parts = {}; let keep = 1;
    for (const [cat, [p, n]] of Object.entries(cats)) { const sc = Math.round(100 * (1 - Math.exp(-p / CATS[cat][1]))); parts[cat] = {score: sc, events: n}; keep *= 1 - sc / 100; }
    risk[cc] = {name: names[cc] || cc, score: Math.round(100 * (1 - keep)), parts}; }
  return risk;
}
async function tagOutages(items, wx) {
  const cent = await usCounties(), pts = Object.entries(wx).filter(([f]) => cent[f]).map(([f, ev]) => [cent[f][2], cent[f][3], ev]);
  for (const it of items) { if (it.layer !== 'power' || !it.fips || it.lat == null) continue;
    const near = pts.find(([lon, lat]) => Math.abs(lat - it.lat) < .75 && Math.abs(lon - it.lon) < .95 && Math.hypot(lat - it.lat, (lon - it.lon) * .82) * 111 <= 80);
    if (near) { it.weather = near[2][0]; it.detail += ` Weather nearby: ${near[2].slice(0, 2).join(', ')}.`; }
    else { it.unexplained = true; it.detail += ' No storm or weather alert within about 80 km: cause unknown (could be equipment, planned work, or something else).'; } }
}

let SNAP = null, COLLECTING = null;
async function collect(force = false) {
  if (COLLECTING) return COLLECTING;
  COLLECTING = (async () => {
    const prev = SNAP || (await store.get('snapshot')) || {items: [], sources: {}};
    const byPrev = {}; for (const it of prev.items || []) (byPrev[it.id.split(':')[0]] = byPrev[it.id.split(':')[0]] || []).push(it);
    // the source key for each item prefix (a few sources use another prefix for their items)
    const PFX = {noaa: ['noaa'], cisaadv: ['cisaadv'], gridnews: ['gridnews'], threatnews: ['statenews', 'telecom', 'boilwater'], wxcounties: ['wxcounties']};
    const prevOf = k => (PFX[k] || [k]).flatMap(p => byPrev[p] || []);
    const now = nowIso(), status = {}, results = {};
    const due = k => force || !prev.sources?.[k]?.ok || (Date.now() - new Date(prev.sources[k].time || 0)) / 60000 >= (EVERY[k] || 4.5);
    const run = async k => {
      if (!due(k)) { results[k] = [prevOf(k), null, true]; return; }
      try { results[k] = [await SRC[k](), null]; } catch (e) { results[k] = [null, e]; }
    };
    const plain = Object.keys(SRC).filter(k => !GOOGLE.includes(k) && !RLIVE.includes(k));
    const lane = list => (async () => { for (const k of list) { const was = due(k); await run(k); if (was) await sleep(3500); } })();
    const google = lane(GOOGLE), rlive = lane(RLIVE);
    for (let i = 0; i < plain.length; i += 6) await Promise.all(plain.slice(i, i + 6).map(run));
    await google; await rlive;
    let items = [];
    for (const k of Object.keys(SRC)) { const [got, e, kept] = results[k];
      if (!e) { items = items.concat(got); status[k] = kept ? prev.sources[k] : {ok: true, time: now, count: got.length, stale: false}; }
      else { const old = prevOf(k); items = items.concat(old); const ps = (prev.sources || {})[k] || {};
        status[k] = {ok: false, time: ps.time, count: old.length, stale: true, error: String(e.message || e).slice(0, 160)}; } }
    const wxi = items.find(i => i.layer === '_wx'); items = items.filter(i => i.layer !== '_wx');
    let [wx, wxTime] = wxi && status.wxcounties?.ok ? [wxi.fips, status.wxcounties.time] : [prev.wx_fips, prev.wx_time];
    let wxOk = !!(wx && wxTime && Date.now() - new Date(wxTime) < 3600e3);
    if (wxOk) { try { await tagOutages(items, wx); } catch (e) { wxOk = false; } }
    for (const it of items) if (!it.cc && it.lat != null && ['alerts', 'usalerts', 'quakes', 'hazards', 'cyclones', 'tsunami', 'fires', 'airports_live', 'power'].includes(it.layer)) it.cc = await countryOf(it.lat, it.lon);
    SNAP = {generated: now, sources: status, items, risk: await buildRisk(items), wx_fips: wx, wx_time: wxTime, wx_ok: wxOk};
    // the _wx item stays in the snapshot so the next run can reuse it when the source isn't due
    if (wxi) SNAP.items_wx = wxi;
    store.put('snapshot', SNAP);
    record(SNAP);
    post({type: 'notify', items: notify(SNAP)});
    return SNAP;
  })();
  try { return await COLLECTING; } finally { COLLECTING = null; }
}
const snapNow = async () => SNAP || (SNAP = await store.get('snapshot')) || {generated: null, sources: {}, items: [], risk: {}};

/* ---------- intel.py on the phone ---------- */
const WARN_LAYERS = ['alerts', 'usalerts', 'euwarn', 'ukflood'];
const LOCAL_AIRPORTS = KZP.mine ? null : ['MCO', 'DAB', 'SFB', 'JAX', 'TPA'];   // Mobile: airports within about 100 km of home
const CRIT_WORDS = /grid|power plant|utility|utilities|water|pipeline|hospital|telecom|critical infrastructure|substation|SCADA|industrial control/i;
const US_WORDS = /\b(US|U\.S\.|United States|America|American|FBI|CISA|DHS|FERC|NERC|Duke|FPL|Texas|California|Florida|North Carolina|South Carolina|Georgia|Ohio|Washington|Oregon|Arizona|Tennessee|Virginia|New York|New Jersey|Pennsylvania|Michigan|Louisiana|Colorado|Idaho|Utah|Nevada|Alabama|Mississippi|Kentucky|Indiana|Illinois|Missouri|Kansas|Oklahoma|Minnesota|Wisconsin|Iowa|Nebraska|Maryland|Massachusetts|Maine|county|sheriff)\b/;
const recent = (items, layer, h = 24) => { const cut = Date.now() - h * 3600e3; return items.filter(i => i.layer === layer && (!i.time || isNaN(new Date(i.time)) || new Date(i.time) >= cut)); };
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
const localOut = it => sum(it.filter(KZP.isNearPower), i => i.out || 0);
const nearHome = (i, km) => i.lat != null && kmTo(KZP.lat, KZP.lon, i.lat, i.lon) <= km;
const METRICS = {
  local_alerts: ['Weather alerts naming your area', it => new Set(it.filter(i => WARN_LAYERS.includes(i.layer) && KZP.isNearAlert(i)).map(i => i.title + (i.detail || ''))).size, 2],
  local_power_out: [KZP.mine ? 'Customers out near you' : 'Customers out near you (FPL and city utilities)', localOut, 200],
  fl_power_out: [KZP.mine ? `Customers out, ${KZP.stName || 'your state'}` : 'Customers out, Florida (FPL and others; no Duke)', it => sum(it.filter(i => i.layer === 'power' && i.st === KZP.st), i => i.out || 0), 2000],
  us_power_out: [KZP.mine ? 'Customers out, United States' : 'Customers out, United States (no Duke, no FPL)', it => sum(it.filter(i => i.layer === 'power' && i.st !== KZP.st), i => i.out || 0), 50000],
  us_internet: ['US states with internet disruptions', it => it.filter(i => i.layer === 'outages' && i.cc === 'US').length, 3],
  world_internet: ['Countries with internet disruptions', it => it.filter(i => i.layer === 'outages' && i.cc !== 'US').length, 10],
  ransom_24h: ['Ransomware claims, last 24 h', it => recent(it, 'ransom').length, 25],
  ransom_crit_us: ['Ransomware claims on US critical sectors, 24 h', it => recent(it, 'ransom').filter(i => i.critical && i.cc === 'US').length, 3],
  ics_advisories: ['CISA industrial-control advisories, 3 days', it => recent(it, 'cyber', 72).filter(i => i.ics).length, 4],
  airport_stops: ['US airport ground stops and closures', it => it.filter(i => i.layer === 'airports_live' && (i.severity || 1) >= 2).length, 3],
  us_unexplained_out: ['Customers out with no weather to explain it, US', it => sum(it.filter(i => i.layer === 'power' && i.unexplained), i => i.out || 0), 20000],
  grid_attack_news: ['Headlines on attacks against utilities, 2 days', it => recent(it, 'gridnews', 48).length, 12],
  ai_attack_news: ['Headlines on AI-driven attacks, 3 days', it => recent(it, 'ainews', 72).length, 10],
  us_ransom_claims_24h: ['US ransomware claims, last 24 h', it => recent(it, 'ransomus').length, 15],
  us_ransom_infra_7d: ['US ransomware claims on power, water, transport, government (7 days)', it => recent(it, 'ransomus', 168).filter(i => i.infra).length, 6],
  us_attacks_7d: ['US cyberattacks confirmed in the press (7 days)', it => recent(it, 'attacks', 168).filter(i => i.cc === 'US').length, 4],
  ddos_us_share: ['Share of world DDoS traffic aimed at the US (%)', it => (it.find(i => i.layer === 'ddos' && i.cc === 'US') || {}).pct || 0, 15],
  quakes_big: ['Earthquakes M5.5+', it => it.filter(i => i.layer === 'quakes' && parseFloat(i.title.slice(1, 4)) >= 5.5).length, 2]
};
let HIST = null;
const histLoad = async () => HIST || (HIST = (await store.get('hist')) || {ts: [], v: {}});
async function record(snap) {
  const h = await histLoad(), now = Math.floor(Date.now() / 1000);
  if (h.ts.length && now - h.ts[h.ts.length - 1] < 600) return;       // one point every 10 minutes at most
  h.ts.push(now);
  for (const [k, [, f]] of Object.entries(METRICS)) { (h.v[k] = h.v[k] || []).push(+f(snap.items) || 0); while (h.v[k].length < h.ts.length) h.v[k].unshift(0); }
  const cut = now - 35 * 86400; let drop = 0; while (drop < h.ts.length && h.ts[drop] < cut) drop++;
  if (drop) { h.ts = h.ts.slice(drop); for (const k in h.v) h.v[k] = h.v[k].slice(drop); }
  store.put('hist', h);
}
const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : 0; };
async function anomalies() {
  const h = await histLoad(), now = Date.now() / 1000, first = h.ts[0], hours = first ? (now - first) / 3600 : 0;
  const res = {learning: hours < 24, hours_of_history: Math.round(hours * 10) / 10, items: [], series: {}};
  for (const [k, [label, , minJump]] of Object.entries(METRICS)) {
    const rows = h.ts.map((t, i) => [t, (h.v[k] || [])[i]]).filter(r => r[0] >= now - 7 * 86400 && r[1] != null); if (!rows.length) continue;
    const cur = rows[rows.length - 1][1];
    res.series[k] = rows.slice(-144).map(r => r[1]).filter((_, i) => i % 2 === 0);
    const base = rows.filter(r => r[0] < now - 7200).map(r => r[1]); if (base.length < 18) continue;
    const med = median(base), mad = median(base.map(x => Math.abs(x - med))) || 1;
    if (cur - med >= Math.max(minJump, 4 * mad) && cur >= 1.5 * med) res.items.push({key: k, label, now: cur, normal: med, text: `${label}: ${fmt(cur)} now, normally about ${fmt(med)}.`});
  }
  return res;
}
async function trends(days = 7) {
  const h = await histLoad(), now = Math.floor(Date.now() / 1000), step = days <= 7 ? 3600 : 3 * 3600;
  const out = {days, step, since: h.ts[0] || now, now, metrics: []};
  for (const [k, [label]] of Object.entries(METRICS)) {
    const b = new Map();
    h.ts.forEach((t, i) => { if (t < now - days * 86400) return; const key = Math.floor(t / step) * step, v = (h.v[k] || [])[i]; if (v == null) return; b.set(key, Math.max(b.get(key) ?? -Infinity, v)); });
    const rows = [...b.entries()].sort((x, y) => x[0] - y[0]); if (!rows.length) continue;
    const vals = rows.map(r => r[1]);
    out.metrics.push({key: k, label, points: rows, now: vals[vals.length - 1], max: Math.max(...vals), min: Math.min(...vals), median: median(vals)});
  }
  return out;
}
function grid(snap) {
  const it = snap.items || [], res = {ok: !!snap.wx_ok, level: 0, lines: [], unexplained: 0, states: {}, local: 0, top: [], news: []};
  const news = recent(it, 'gridnews', 48);
  res.news = news.map(i => i.title).slice(0, 8); res.news_us = news.map(i => i.title).filter(t => US_WORDS.test(t)).slice(0, 5);
  if (!res.ok) { res.lines.push('Weather check unavailable right now, so outages are not being judged.'); return res; }
  const un = it.filter(i => i.layer === 'power' && i.unexplained);
  for (const i of un) res.states[i.st || '?'] = (res.states[i.st || '?'] || 0) + (i.out || 0);
  res.unexplained = sum(un, i => i.out || 0);
  res.local = sum(un.filter(KZP.isNearPower), i => i.out || 0);
  res.top = [...un].sort((a, b) => (b.out || 0) - (a.out || 0)).slice(0, 5).map(i => i.title);
  const bigStates = Object.values(res.states).filter(v => v >= 10000).length, bigCounty = Math.max(0, ...un.map(i => i.out || 0));
  if (res.unexplained >= 75000 || bigStates >= 3 || bigCounty >= 25000 || res.local >= 5000) res.level = 2;
  else if (bigCounty >= 8000 || Math.max(0, ...Object.values(res.states)) >= 15000 || res.local >= 1000) res.level = 1;
  return res;
}
function compound(snap) {
  const it = snap.items || [], out = [], g = grid(snap);
  if (g.level && g.local >= 1000) out.push({level: g.level, title: 'Power out near home with no storm in the area',
    why: `${fmt(g.local)} customers out in your area and no weather alert nearby. Cause unknown so far: often equipment. Fill water containers and charge devices while you can.`});
  if (g.level) { const st = Object.entries(g.states).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${fmt(v)}`).join(', ');
    out.push({level: g.level, title: 'Large power outages with no weather to explain them',
      why: `${fmt(g.unexplained)} customers out where no storm or weather alert is active (${st}). Usually equipment or planned work; watch for official explanations.` + (g.news_us.length ? ` Related headline: "${g.news_us[0].slice(0, 100)}"` : '')}); }
  if (g.news_us.length) out.push({level: g.level ? 2 : 1, title: 'News of attacks on US utilities', why: `${g.news_us.length} recent headline(s), for example: "${g.news_us[0].slice(0, 110)}". Headlines only, not verified.`});
  const localWarn = it.filter(i => WARN_LAYERS.includes(i.layer) && KZP.isNearAlert(i) && i.title.includes('Warning')), lo = localOut(it);
  if (localWarn.length && lo >= 100) out.push({level: 2, title: 'Storm warnings and power outages near home', why: `${localWarn.length} warning(s) name your area and ${fmt(lo)} ${KZP.mine ? '' : 'FPL '}customers nearby are out. Charge devices and check water and fuel.`});
  const stops = it.filter(i => i.layer === 'airports_live' && (LOCAL_AIRPORTS ? LOCAL_AIRPORTS.some(a => i.title.split(': ').pop().startsWith(a)) : nearHome(i, 100)));
  if (stops.length && localWarn.length) out.push({level: 1, title: KZP.mine ? 'Weather is disrupting airports near home' : 'Weather is disrupting Central Florida airports', why: stops.slice(0, 3).map(i => i.title).join('; ') + '. Expect road traffic and delays.'});
  const flNet = it.filter(i => i.layer === 'outages' && (KZP.mine ? (KZP.us ? KZP.stateRx.test(i.title) : i.cc === KZP.cc) : i.title.includes('Florida')));
  if (flNet.length) out.push({level: lo >= 500 ? 2 : 1, title: 'Internet disruption in ' + (KZP.mine ? (KZP.us ? KZP.stName : KZP.country || 'your country') : 'Florida'), why: flNet[0].title + (lo ? `, with ${fmt(lo)} ${KZP.mine ? '' : 'FPL '}customers out near you` : '') + '. Keep offline copies handy; Kore Zero keeps working offline.'});
  const ics = recent(it, 'cyber', 72).filter(i => i.ics), crit = recent(it, 'ransom').filter(i => i.critical && i.cc === 'US');
  if (crit.length >= 3) out.push({level: 1, title: 'Cluster of ransomware claims against US critical services',
    why: `${crit.length} claims in 24 h against sectors like ${[...new Set(crit.map(i => i.sector).filter(Boolean))].sort().slice(0, 3).join(', ')}. Claims are unverified.`});
  const usNet = it.filter(i => i.layer === 'outages' && i.cc === 'US');
  if (usNet.length >= 3 && ics.length) out.push({level: 1, title: 'US internet disruptions while industrial-control advisories are active',
    why: `${usNet.length} US states show internet disruptions and CISA issued ${ics.length} industrial-control advisories in 3 days. No link is confirmed; watch for follow-up reports.`});
  const aiCrit = recent(it, 'ainews', 72).filter(i => CRIT_WORDS.test(i.title));
  if (aiCrit.length) out.push({level: 1, title: 'News of AI used against infrastructure', why: `${aiCrit.length} recent headline(s), for example: "${aiCrit[0].title.slice(0, 110)}". Headlines only, not verified.`});
  const cyc = it.filter(i => i.layer === 'cyclones');
  if (cyc.length && it.some(i => i.layer === 'alerts' && /Hurricane|Tropical Storm/.test(i.title))) out.push({level: 2, title: KZP.mine ? `Tropical system with ${KZP.stName || 'local'} alerts` : 'Tropical system with Florida alerts', why: cyc[0].title + ". Follow your county's emergency management orders."});
  const q = it.filter(i => i.layer === 'quakes' && nearHome(i, 300) && parseFloat(String(i.title).replace(/^M/, '')) >= 5);
  if (KZP.mine && q.length) out.push({level: parseFloat(String(q[0].title).replace(/^M/, '')) >= 6 ? 2 : 1, title: 'Earthquake near home', why: q[0].title + '. Check for gas smells, cracks and damaged water lines. Expect aftershocks.'});
  // a home outside the US: the US-wide signals (grid, US utilities, US ransomware, US internet) are background, not "needs attention"
  if (KZP.mine && !KZP.us) return out.filter(o => !/\bUS\b|Large power outages|Power out near home/.test(o.title));
  return out;
}
function notify(snap) {
  const it = snap.items || [], out = [], day = today(), seen = new Set();
  for (const i of it) if (WARN_LAYERS.includes(i.layer) && /Warning|severe|extreme/i.test(i.title) && KZP.isHomeAlert(i)) {
    const key = String(i.id || i.title).replace(/^[a-z]+:/, ''); if (seen.has(key)) continue; seen.add(key);
    const where = (i.detail || '').replace(/\s+/g, ' ').replace(/^(Extreme|Severe|Moderate|Minor|Unknown)\.\s*/, '');
    out.push({id: 'wx:' + key, level: 2, title: i.title + ' for your area', body: ('Covers ' + where).slice(0, 180) + (KZP.us ? ' · National Weather Service' : '')}); }
  for (const c of compound(snap)) if (c.level >= 2) out.push({id: `cmp:${c.title}:${day}`, level: 2, title: c.title, body: c.why.slice(0, 200)});
  const rec = (i, h) => i.time && Date.now() - new Date(i.time) < h * 3600e3;
  for (const i of it) {
    if (i.layer === 'boilwater' && i.fl && rec(i, 72)) out.push({id: 'boil:' + i.id, level: 2, title: 'Boil-water notice nearby', body: i.title.slice(0, 180)});
    if (i.layer === 'telecom' && i.fl && rec(i, 24)) out.push({id: 'tel:' + i.id, level: 1, title: 'Phone or 911 outage in ' + (KZP.stName || 'your area'), body: i.title.slice(0, 180)});
  }
  const lo = localOut(it);
  if (lo >= 5000) out.push({id: `pwr:${day}:${Math.floor(lo / 5000)}`, level: 2, title: 'Big power outage near home', body: KZP.mine ? `${fmt(lo)} customers are out in ${KZP.area} and nearby counties.` : `${fmt(lo)} customers are out in Volusia and nearby counties (FPL and city utilities).`});
  const ids = new Set(); return out.filter(o => !ids.has(o.id) && ids.add(o.id));
}

/* ---------- System: is every part working? ---------- */
const NAMES = {usgs: ['Earthquakes', 'U.S. Geological Survey'], eonet: ['Natural events', 'NASA'], noaa: [KZP.us ? 'Weather alerts, ' + (KZP.stName || 'your state') : 'Weather alerts, U.S. (not used outside the US)', 'National Weather Service'],
  usalerts: ['Weather alerts', 'National Weather Service'], tsunami: ['Tsunami warnings', 'NOAA Tsunami Center'], nhc: ['Hurricanes', 'National Hurricane Center'],
  swpc: ['Solar storms', 'NOAA Space Weather'], cisa: ['Exploited security flaws', 'CISA'], ransom: ['Ransomware claims, world', 'ransomware.live'], news: ['World headlines', 'Google News and BBC'],
  ioda: ['Internet outages by state', 'Georgia Tech IODA'], fpl: [KZP.mine && KZP.st !== 'FL' ? 'Power outages, FPL (Florida homes only)' : 'Power outages, Florida', 'FPL and city utilities'], uspower: ['Power outages, U.S.', 'utility outage maps'],
  cisaadv: ['Industrial system warnings', 'CISA'], faa: ['Airport delays and stops', 'FAA'], ainews: ['AI attack headlines', 'news search'], gridnews: ['Attacks on utilities, headlines', 'news search'],
  wxcounties: ['County weather warnings', 'National Weather Service'], health: ['Disease outbreaks', 'WHO and CDC'], air: ['Air quality', 'Open-Meteo'],
  meteoalarm: ['Weather warnings, Europe', 'Meteoalarm'], ukflood: ['Flood warnings, UK', 'UK Environment Agency'], ransomus: ['Ransomware claims, U.S.', 'ransomware.live'],
  attacks: ['Confirmed cyberattacks', 'ransomware.live press reports'], cybernews: ['Cyber headlines', 'news search'], threatnews: ['State-backed hacking headlines', 'news search']};
const ago = t => { if (!t) return ''; const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 2880 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + ' days ago'; };
async function healthCheck() {
  const out = [], add = (id, name, st, v, d, fix = '') => out.push({id, name, st, v, d, fix});
  const snap = await snapNow(), srcs = snap.sources || {}, gen = snap.generated ? new Date(snap.generated).getTime() : 0;
  const bad = Object.entries(srcs).filter(([, v]) => !v.ok || v.stale).map(([k]) => (NAMES[k] || [k])[0]);
  const online = NET.ok;
  add('ai', 'Local AI', 'na', 'Needs your Mac', 'Ask Kore, the briefing and the morning summary run on your Mac. Everything else on this phone works without it.');
  const lib = await data('lib/catalog.json');
  add('manuals', 'Survival manuals', lib ? 'ok' : 'warn', lib ? `${(lib.docs || []).length} manuals on this phone` : 'Not included', 'Readable with no internet.');
  if (!online) add('feeds', 'Live data', 'warn', 'Offline: showing the last saved data', gen ? `Saved ${ago(gen)}.` : '', 'It updates by itself when the phone has service again.');
  else if (!gen) add('feeds', 'Live data', 'na', 'Getting the first update…', 'The phone is fetching the live feeds.');
  else if (Date.now() - gen > 40 * 60e3) add('feeds', 'Live data', 'warn', `Last update ${ago(gen)}`, 'Updates run every 5 minutes while the app is open.', 'Pull down to refresh.');
  else if (bad.length) add('feeds', 'Live data', 'warn', `${Object.keys(srcs).length - bad.length} of ${Object.keys(srcs).length} sources working`, 'Not answering: ' + bad.slice(0, 6).join(', ') + '. Their last saved data is used.');
  else add('feeds', 'Live data', 'ok', `All ${Object.keys(srcs).length} sources working`, gen ? `Updated ${ago(gen)}.` : '');
  add('internet', 'Internet', online ? 'ok' : 'bad', online ? 'Connected' : 'Offline', 'Needed only for live updates. Everything saved on this phone keeps working.');
  add('maps', 'Maps', 'ok', 'Saved as you look around', 'Map pieces you have looked at stay on the phone. Save your area on this screen for street detail with no signal.');
  add('household', 'Supplies and plans', 'ok', 'Saved on this phone', DB.seeded ? `Started from your Mac's copy (${new Date(DB.seeded).toLocaleDateString()}).` : 'Your supplies, plans and notes stay on this phone.');
  const rank = {bad: 3, warn: 2, ok: 1, na: 0}, worst = out.reduce((w, x) => rank[x.st] > rank[w] ? x.st : w, 'ok');
  const feeds = Object.entries(srcs).map(([k, v]) => ({key: k, name: (NAMES[k] || [k])[0], by: (NAMES[k] || ['', ''])[1], ok: !!v.ok && !v.stale, count: v.count, time: v.time}))
    .sort((a, b) => (a.ok - b.ok) || a.name.localeCompare(b.name));
  return {checks: out, worst, time: Date.now() / 1000, feeds, problems: out.filter(x => x.st === 'bad').map(x => `${x.name}: ${x.v}`)};
}

/* ---------- places: towns anywhere in the US (Census list) and the saved places near home ---------- */
const STATES = {alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA', hawaii: 'HI',
  idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN',
  mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC',
  'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX',
  utah: 'UT', vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY', 'district of columbia': 'DC', 'washington dc': 'DC'};
const ABBR = new Set(Object.values(STATES));
const kmTo = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin(a * r) * Math.sin(c * r) + Math.cos(a * r) * Math.cos(c * r) * Math.cos((d - b) * r); return 6371 * Math.acos(Math.max(-1, Math.min(1, x))); };
function splitState(q) {
  const t = q.toLowerCase().replace(/[,.]/g, ' ').split(/\s+/).filter(Boolean);
  for (const n of [3, 2, 1]) { if (t.length <= n) continue; const tail = t.slice(-n).join(' '); let st = STATES[tail];
    if (!st && n === 1 && ABBR.has(tail.toUpperCase()) && (!['in', 'or', 'me', 'oh', 'hi', 'ok', 'la', 'de', 'pa'].includes(tail) || /,\s*\w\w\s*$/.test(q))) st = tail.toUpperCase();
    if (st) return [t.slice(0, -n).join(' '), st]; }
  return [q, null];
}
let USP = null, LP = null;
const localPlaces = async () => {
  if (!KZP.mine) return ((await data('assets/local_places.json')) || {places: []}).places;
  const d = await store.get('places'); return d && d.places ? d.places : [];
};
async function search(q, lat, lon, limit = 12) {
  q = (q || '').trim(); if (q.length < 2) return [];
  const [base0, st] = splitState(q), base = (st ? base0 : q).toLowerCase().trim();
  if (!USP) { const u = await data('assets/us_places.json'); USP = {}; for (const p of (u && u.places) || []) (USP[p[0].toLowerCase()] = USP[p[0].toLowerCase()] || []).push(p); }
  if (!LP) LP = await localPlaces();
  const ref = lat != null && !isNaN(+lat) ? {lat: +lat, lon: +lon} : null, out = [];
  // towns: exact name first, then names that start with it
  let towns = (USP[base] || []).filter(p => !st || p[1] === st);
  if (towns.length < 6) for (const k in USP) { if (k !== base && k.startsWith(base)) towns = towns.concat(USP[k].filter(p => !st || p[1] === st)); if (towns.length > 60) break; }
  towns.sort((a, b) => ((a[0].toLowerCase() === base ? 0 : 1) - (b[0].toLowerCase() === base ? 0 : 1)) || (st ? b[4] - a[4] : ((b[4] > 20) - (a[4] > 20)) || (ref ? kmTo(ref.lat, ref.lon, a[2], a[3]) - kmTo(ref.lat, ref.lon, b[2], b[3]) : b[4] - a[4])));
  for (const p of towns.slice(0, 8)) out.push({name: `${p[0]}, ${p[1]}`, kind: 'locality', layer: 'census', lon: p[3], lat: p[2], km: ref ? Math.round(kmTo(ref.lat, ref.lon, p[2], p[3]) * 10) / 10 : null, score: 0});
  // saved places near home: hospitals, shelters, gas, stores...
  if (!st) { const words = base.split(/\s+/);
    const hits = LP.filter(p => words.every(w => (p[3] + ' ' + (p[4] || '') + ' ' + p[2]).toLowerCase().includes(w)))
      .map(p => ({name: p[3], kind: p[4] || p[2], layer: 'pois', lon: p[0], lat: p[1], km: ref ? Math.round(kmTo(ref.lat, ref.lon, p[1], p[0]) * 10) / 10 : null, score: 0}))
      .sort((a, b) => (a.km ?? 0) - (b.km ?? 0)).slice(0, limit);
    out.push(...hits); }
  // addresses and other places: Apple's map search, when online (an address, or not much found offline)
  if (SOLO && (/\d/.test(q) || out.length < 3)) {
    try {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 6000);
      const r = await (await fetch(`/kz/geo?q=${encodeURIComponent(q)}${ref ? `&lat=${ref.lat.toFixed(2)}&lon=${ref.lon.toFixed(2)}` : ''}`, {signal: c.signal})).json(); clearTimeout(t);
      const g = (r.results || []).map(x => ({name: x.name, kind: x.address ? 'address' : (x.detail || 'place'), layer: 'apple', lon: x.lon, lat: x.lat,
        km: ref ? Math.round(kmTo(ref.lat, ref.lon, x.lat, x.lon) * 10) / 10 : null, score: 0}));
      if (/\d/.test(q)) out.unshift(...g); else out.push(...g);
    } catch (e) {}
  }
  return out.slice(0, limit);
}

/* ---------- cameras (opencam.live, as on the Mac: only the squares in view, kept for a day) ---------- */
let CAMS = null;
async function camsCell(la, lo) {
  CAMS = CAMS || (await store.get('cams')) || {};
  const key = `${la.toFixed(1)},${lo.toFixed(1)}`, hit = CAMS[key];
  if (hit && Date.now() - hit.t < 864e5) return hit.c;
  try {
    const d = await getJSON(`https://opencam.live/api/cctv/within?bbox=${lo.toFixed(5)},${la.toFixed(5)},${(lo + .5).toFixed(5)},${(la + .5).toFixed(5)}`, 20);
    const c = (d.cameras || []).filter(x => x.id && x.lat != null).map(x => [x.id, Math.round(x.lat * 1e5) / 1e5, Math.round(x.lng * 1e5) / 1e5, x.name || '', x.city || '', x.stream_type || '']);
    CAMS[key] = {t: Date.now(), c}; store.put('cams', CAMS); return c;
  } catch (e) { return hit ? hit.c : null; }
}
const camOut = (c, km) => ({type: 'cam', id: c[0], lat: c[1], lon: c[2], name: c[3], sub: c[4] || '', st: c[5] || 'jpg', km: km == null ? null : Math.round(km * 10) / 10});
async function camsNear(lat, lon, n = 8, maxkm = 40) {
  const seen = new Set(), all = [];
  for (const dy of [-.5, 0, .5]) for (const dx of [-.5, 0, .5]) for (const c of (await camsCell(Math.round((lat + dy) * 2) / 2, Math.round((lon + dx) * 2) / 2)) || [])
    if (!seen.has(c[0])) { seen.add(c[0]); all.push([kmTo(lat, lon, c[1], c[2]), c]); }
  return all.sort((a, b) => a[0] - b[0]).filter(x => x[0] <= maxkm).slice(0, n).map(([d, c]) => camOut(c, d));
}

/* ---------- the Kore button on the map, without the AI: rules only (as the phone's offline map) ---------- */
const KINDS = [['hospital', /hospitals?|emergency room|\ber\b/], ['clinic', /urgent ?care|clinics?|walk[- ]in/], ['shelter', /shelters?/], ['gas', /gas( station)?s?|fuel/],
  ['pharmacy', /pharmac(y|ies)|drug ?stores?|cvs|walgreens/], ['fire', /fire ?(station|department)s?/], ['police', /police|sheriff/], ['grocery', /grocer(y|ies)|supermarkets?/],
  ['hardware', /hardware|home depot|lowe'?s/], ['water', /drinking water|water (station|tap)s?/]];
const KLABEL = {gas: 'gas station', fire: 'fire station', police: 'police station', grocery: 'grocery store', hardware: 'hardware store', clinic: 'urgent care', water: 'water spot'};
const FILL = /\b(yo|uh+|um+|hey|ok(ay)?|kore( zero)?|core( zero)?|please|real quick|right now|for me|can you|could you|would you|i want( to)?|i wanna|i need( to)?|let me see|let me|show me|show|pull up|pull|bring up|open|find( me)?|look ?up|search( for)?|get( me)?|go to|take me to|zoom (in )?(to|on)|zoom|fly to|where'?s|where is|what'?s|is there|are there|any|some|whatever|like|the|a|an|that|this|closest|nearest|near( by)?|nearby|close( by)?|around|by|at|on|in|of|to|is|up|i|see|what|how|me|and)\b/gi;
const CAMW = /\b(cam|cams|camera|cameras|webcams?|traffic( ?cams?)?|live ?feed|video)\b/i;
async function mapAsk(b) {
  const text = String(b.text || '').trim(); if (!text) return {say: 'Say or type a place or camera.', results: []};
  const t = ' ' + text.toLowerCase().replace(/[?.!]+$/, '') + ' ', cam = CAMW.test(t);
  let what = null; for (const [k, rx] of KINDS) if (rx.test(t) && /\b(nearest|closest|near|nearby|close|around|by|find|where)\b/.test(t)) { what = k; break; }
  let anchor = /\b(near|by|around|close to|closest to|nearest to|to) (me|my location)\b|\bwhere i am\b|\bnearest\b|\bclosest\b/.test(t) && !/\b(take|show|bring|get) me to\b/.test(t) ? 'me' : null;
  if (/\b(home|the house|my house|our house)\b/.test(t)) anchor = 'home';
  let rest = t.replace(CAMW, ' ').replace(/\b(home|the house|my house|our house)\b/g, ' ').replace(/[^\w\s\-&']/g, ' ');
  if (what) rest = rest.replace(KINDS.find(k => k[0] === what)[1], ' ');
  const place = rest.replace(FILL, ' ').replace(/\b(station|stations|it|one|there|place|spot|area|now|quick|real)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const home = {lat: +(DB.kv.home_lat || KZP.lat), lon: +(DB.kv.home_lon || KZP.lon)};
  const me = b.me && b.me.lat != null ? b.me : null;
  const base = anchor === 'me' && me ? me : anchor ? home : b.lat != null ? {lat: +b.lat, lon: +b.lon} : home;
  const where = anchor === 'me' && me ? 'you' : anchor ? 'home' : null;
  let say = '', res = [];
  if (what && !place) {
    LP = LP || await localPlaces();
    res = LP.filter(q => q[2] === what).map(q => ({type: 'place', name: q[3], sub: q[4] || KLABEL[what] || what, lat: q[1], lon: q[0], km: Math.round(kmTo(base.lat, base.lon, q[1], q[0]) * 10) / 10}))
      .sort((a, b) => a.km - b.km).slice(0, 6);
    const lab = KLABEL[what] || what;
    say = res.length ? `Closest ${lab} to ${where || 'here'}: ${res[0].name}, ${(res[0].km * .621).toFixed(1)} miles.` : `No ${lab} found nearby.`;
  } else {
    const spots = place ? await search(place, base.lat, base.lon, 8) : [];
    const spot = spots[0];
    if (cam) {
      const ctr = spot || base;
      res = await camsNear(ctr.lat, ctr.lon, 8);
      const label = spot ? spot.name : where || 'this area';
      say = res.length ? `Closest camera to ${label}` + (res[0].km > .3 ? `, ${(res[0].km * .621).toFixed(1)} miles away.` : '.') : `No cameras within 25 miles of ${label}.`;
    } else if (spot) {
      res = spots.slice(0, 6).map(x => ({type: 'place', name: x.name, sub: x.kind === 'locality' ? 'city' : x.kind, lat: x.lat, lon: x.lon, km: x.km}));
      say = res[0].name + (res[0].sub ? ` (${res[0].sub})` : '');
    } else say = `I couldn't find “${place || text}” on the map.` + (place ? '' : ' Try a place name.');
  }
  return {say, results: res, parsed: {what: cam ? 'camera' : what || 'place', near: place, anchor}, ai: false};
}

/* ---------- the requests ---------- */
const J = (o, status = 200) => new Response(JSON.stringify(o), {status, headers: {'Content-Type': 'application/json'}});
const NEEDS_MAC = {error: 'needs the Mac', text: 'Ask Kore needs your Mac. Everything else on this phone works without it.'};
async function handle(path, q, method, body) {
  await READY;
  const B = () => { try { return typeof body === 'string' ? JSON.parse(body || '{}') : {}; } catch (e) { return {}; } };
  if (method === 'GET') switch (path) {
    case '/api/status': return J({online: NET.ok, checked: Date.now() / 1000, llm: false, starlink: false, solo: true, tiles: {streets: true, night: true, day: true, terrain: true}});
    case '/api/snapshot': { let s = await snapNow();
      if (!s.generated) { try { s = await collect(); } catch (e) {} }        // very first start: wait for real data, never a blank "All clear"
      else if (Date.now() - new Date(s.generated) > 5 * 60e3) collect();
      return J(s); }
    case '/api/intel': { const s = await snapNow(); return J({anomalies: await anomalies(), compound: compound(s), grid: grid(s), briefing: {text: null, ts: null, model: null, data_time: null}}); }
    case '/api/notify': { const s = await snapNow(); return J({items: notify(s), generated: s.generated}); }
    case '/api/health': return J(await healthCheck());
    case '/api/field': return J(await fieldState());
    case '/api/inventory': return J({items: [...DB.items].sort((a, b) => (a.category || '').localeCompare(b.category || '') || (a.name || '').localeCompare(b.name || '')), kv: DB.kv});
    case '/api/power': return J({devices: [...DB.pdev].sort((a, b) => (b.kind || '').localeCompare(a.kind || '') || (a.sort || 0) - (b.sort || 0) || a.id - b.id), kv: DB.kv});
    case '/api/trends': return J(await trends(Math.min(30, Math.max(1, +(q.get('days') || 7)))));
    case '/api/translations': return J({});
    case '/api/morning': return J({text: null, date: null, ts: null, today: today()});
    case '/api/models': return J({models: []});
    case '/api/cfkey': return J({has: false});
    case '/api/phone': return J({access: 'off', phones: [], code: null, until: null});
    case '/api/search': return J({results: await search(q.get('q'), q.get('lat'), q.get('lon'))});
    case '/api/addr': return J({type: 'FeatureCollection', features: []});
    case '/api/aircraft': try { const d = await getJSON('https://opensky-network.org/api/states/all', 25);
      return J({time: d.time, ac: (d.states || []).filter(s => s[5] != null && s[6] != null && !s[8]).map(s => [Math.round(s[5] * 100) / 100, Math.round(s[6] * 100) / 100, Math.round(s[7] || 0), Math.round(s[10] || 0), (s[1] || '').trim(), s[14] || ''])}); }
      catch (e) { return J({time: null, ac: []}); }
    case '/api/cams': { const out = []; let offline = false;
      for (const cell of (q.get('cells') || '').split(';').slice(0, 16)) { const [la, lo] = cell.split(',').map(Number); if (isNaN(la) || isNaN(lo)) continue;
        const c = await camsCell(Math.round(la * 2) / 2, Math.round(lo * 2) / 2); if (c == null) offline = true; else out.push(...c); }
      return J({cams: out, offline}); }
    case '/api/camsgrid': return J({cells: [], total: 0, building: false, done: 0});
    case '/api/library': { const c = (await data('lib/catalog.json')) || {docs: [], shelves: []}; return J({shelves: c.shelves || [], docs: c.docs || [], zims: [], zim_ok: false, library: 'phone', missing: !c.docs}); }
    case '/api/library/search': { const s = (q.get('q') || '').toLowerCase().trim(), c = (await data('lib/catalog.json')) || {docs: []};
      const words = s.split(/\s+/).filter(w => w.length > 1);
      const pdf = (c.docs || []).filter(d => words.length && words.every(w => (d.title + ' ' + (d.shelf || '') + ' ' + (d.category || '')).toLowerCase().includes(w)))
        .map(d => ({kind: 'pdf', doc: d.id, title: d.title, shelf: d.shelf, pages: [{page: 1, snippet: ''}], tier: 0, score: 0}));
      return J({q: s, pdf, zim: []}); }
  }
  if (path.startsWith('/api/camdetail/')) { try { const c = (await getJSON('https://opencam.live/api/cctv/camera?id=' + encodeURIComponent(path.slice(15)), 20)).camera || {};
    let url = c.stream_url || ''; if (url.startsWith('/')) url = 'https://opencam.live' + url; return J({type: c.stream_type || '', url: url.startsWith('https://') ? url : ''}); }
    catch (e) { return J({type: '', url: '', offline: true}); } }
  if (method === 'POST') switch (path) {
    case '/api/inventory': return J(rowsSave('items', ITEM_COLS, B()));
    case '/api/power': { const b = B();
      if (b.dev || b.devdel) {
        if (b.devdel) DB.pdev = DB.pdev.filter(d => +d.id !== +b.devdel);
        let id = null;
        if (b.dev) { const r = pick(b.dev, PDEV_COLS); if (b.dev.id) { const o = DB.pdev.find(d => +d.id === +b.dev.id); if (o) Object.assign(o, r); } else { id = nextId('pdev'); DB.pdev.push({id, ...r, photo: null}); } }
        saveDB(); return J(id ? {ok: true, id} : {ok: true}); }
      return J(rowsSave('loads', LOAD_COLS, b)); }
    case '/api/field': { const b = B(); fieldOps(b.ops || (b.op ? [b.op] : [])); return J(await fieldState()); }
    case '/api/refresh': try { await collect(true); return J({ok: true}); } catch (e) { return J({error: 'offline'}, 503); }
    case '/api/photo': { const item = q.get('kind') === 'item', id = +q.get('id'); if (!id) return J({error: 'bad id'}, 400);
      const r = await realFetch(`/kz/photo?f=${item ? 'item-' : ''}${id}.jpg`, {method: 'POST', body}).then(r => r.json()).catch(() => ({}));
      if (r.photo) { const row = (item ? DB.items : DB.pdev).find(x => +x.id === id); if (row) { row.photo = r.photo; saveDB(); } }
      return J(r); }
    case '/api/mapask': return J(await mapAsk(B()));
    case '/api/ask': if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.kz) {
      // Kore Zero Mobile: checked cards + Apple's on-phone AI (Solo.swift / KoreAsk.swift)
      const b = B(), r = await realFetch('/kz/ask', {method: 'POST', body: JSON.stringify({messages: (b.messages || []).slice(-12), ai: localStorage.getItem('kzAskAI') !== '0'})}).then(r => r.json()).catch(() => null);
      if (!r) return J({error: 'Ask Kore could not start. Close the app and open it again.'}, 500);
      r.cards = (r.cards || []).slice(0, 1);
      if (!b.stream) return J(r);
      return new Response(JSON.stringify({cards: r.cards, ai: !!(r.ai && r.reply)}) + '\n' + (r.reply ? JSON.stringify({t: r.reply}) + '\n' : '') + JSON.stringify({done: true, reply: r.reply, source: r.source || null}) + '\n', {headers: {'Content-Type': 'application/x-ndjson'}}); }
      return J(NEEDS_MAC, 503);
    case '/api/intent': case '/api/morning': case '/api/briefing': case '/api/binder': case '/api/tts': case '/api/stt': return J(NEEDS_MAC, 503);
    case '/api/idle': case '/api/offline/sync': return J({ok: true});
  }
  return J({error: 'not on this phone'}, 404);
}

window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.href);
  if (url.origin === location.origin && /\/assets\/local_places\.json$/.test(url.pathname) && KZP.mine) return J({source: 'OpenStreetMap contributors (ODbL)', places: await localPlaces()});
  if (url.origin === location.origin && (url.pathname.startsWith('/api/') || url.pathname === '/binder.pdf')) {
    if (url.pathname === '/binder.pdf') return new Response('', {status: 404});
    return handle(url.pathname, url.searchParams, (init.method || 'GET').toUpperCase(), init.body);
  }
  return realFetch(input, init);
};

/* keep the feeds fresh while the app is open: every 5 minutes, and when it comes back to the front */
READY.then(async () => {
  await snapNow();
  // a new home: fetch every feed fresh instead of reusing the last home's results
  const pk = KZP.mine ? `${KZP.lat},${KZP.lon}` : 'eddie', last = await store.get('homekey');
  if (!last || last.k !== pk) { store.put('homekey', {k: pk}); collect(true); } else collect();
  setInterval(() => collect(), 5 * 60e3); fetchPlaces();
  // is there internet right now? (the feeds may be fresh enough to skip, so check on its own; nothing about the user is sent)
  const probe = () => px('https://captive.apple.com/hotspot-detect.html', {t: 6}).catch(() => {});
  probe(); setInterval(probe, 60e3); document.addEventListener('visibilitychange', () => { if (!document.hidden) probe(); }); });

/* places that matter in an emergency around home, from OpenStreetMap: fetched once after setup (and when home changes),
   then kept on the phone. The box is centered on a rounded spot (about 10 km), never the exact home. */
async function fetchPlaces() {
  if (!KZP.mine) return;
  const have = await store.get('places'), key = `${KZP.lat.toFixed(1)},${KZP.lon.toFixed(1)}`;
  if (have && have.key === key && have.places && have.places.length) return;
  const la = +KZP.lat.toFixed(1), lo = +KZP.lon.toFixed(1), dy = 0.3, dx = 0.3 / Math.max(0.3, Math.cos(la * Math.PI / 180)), box = `${(la - dy).toFixed(2)},${(lo - dx).toFixed(2)},${(la + dy).toFixed(2)},${(lo + dx).toFixed(2)}`;
  const K = {hospital: '["amenity"="hospital"]', clinic: '["amenity"~"^(clinic|doctors)$"]', pharmacy: '["amenity"="pharmacy"]', fire: '["amenity"="fire_station"]', police: '["amenity"="police"]',
    shelter: '["social_facility"="shelter"]', school: '["amenity"="school"]', water: '["amenity"="drinking_water"]', gas: '["amenity"="fuel"]', grocery: '["shop"~"^(supermarket|wholesale)$"]',
    hardware: '["shop"~"^(hardware|doityourself)$"]'};
  const q = `[out:json][timeout:60];(${Object.values(K).map(t => `node${t}(${box});way${t}(${box});`).join('')});out center tags 4000;`;
  let els = null;
  for (const host of ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter']) {
    try { els = (await getJSON(`${host}?data=${encodeURIComponent(q)}`, 70)).elements; break; } catch (e) {}
  }
  if (!els) return;
  const kind = t => Object.keys(K).find(k => { const m = K[k].match(/\["([^"]+)"(=|~)"\^?\(?([^"$)]+)\)?\$?"\]/); if (!m) return false; const v = t[m[1]]; return v && (m[2] === '=' ? v === m[3] : m[3].split('|').includes(v)); });
  const places = [];
  for (const e of els) { const t = e.tags || {}, lat = e.lat ?? (e.center || {}).lat, lon = e.lon ?? (e.center || {}).lon, k = kind(t);
    if (lat == null || !k || (!t.name && !['water', 'gas', 'fire'].includes(k))) continue;
    places.push([+lon.toFixed(5), +lat.toFixed(5), k, t.name || '', [t['addr:housenumber'], t['addr:street'], t['addr:city']].filter(Boolean).join(' '), t.phone || t['contact:phone'] || '',
      t.emergency === 'yes' || (k === 'hospital' && t.emergency !== 'no') ? 1 : 0]); }
  await store.put('places', {key, made: today(), source: 'OpenStreetMap contributors (ODbL)', places});
  LP = places;
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && SNAP && Date.now() - new Date(SNAP.generated) > 4 * 60e3) collect(); });
window.kzSoloRefresh = () => collect(true);
})();

/* Mobile on its own: the map's hexagon listens with the iPhone's on-device speech recognition (no Mac, no signal),
   instead of recording for the Mac's Whisper. */
(() => {
  if (!(window.KZ_SOLO || location.port === '8897')) return;
  addEventListener('DOMContentLoaded', () => {
    const btn = document.querySelector('#kask'), box = document.querySelector('#search');
    if (!btn || !box) return;
    const hint = 'Search, or ask Kore: “gas station near me”';
    const say = h => typeof kres === 'function' && kres(h ? `<div class="kr-say">${h}</div>` : '');
    let on = false;
    const done = () => { on = false; btn.classList.remove('rec'); box.placeholder = hint; };
    window.kzHearing = t => { if (!on) return; if (t) box.value = t; };
    window.kzHeard = t => {
      if (!on) return; done(); t = String(t || '').trim().replace(/[.!?]+$/, '');
      if (!t) return say('I didn’t catch that. Tap the hexagon and try again, or type it.');
      box.value = t; if (typeof mapAsk === 'function') mapAsk(t);
    };
    window.kzHearFail = m => { done(); say(String(m || '').replace(/[<>&]/g, '')); };
    btn.onclick = e => {
      e.preventDefault();
      const q = box.value.trim();
      if (q && !on) return typeof mapAsk === 'function' && mapAsk(q);
      if (typeof toNative !== 'function') return say('Type a place or camera and press Enter.');
      on = true;   // a second tap stops listening early: the app finishes and sends what it heard
      btn.classList.add('rec'); box.value = ''; box.placeholder = 'Listening… say a place or a camera'; say('');
      toNative({type: 'hear'});
    };
    box.placeholder = hint;
  });
})();

/* Mobile on its own: Supplies' "Say it" listens with the iPhone's on-device speech recognition (the Kore voice needs
   the Mac) and opens the add form already filled in: "two cases of water", "12 cans of soup", "a first aid kit". */
(() => {
  if (!(window.KZ_SOLO || location.port === '8897')) return;
  const N = {a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
    fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, hundred: 100, dozen: 12, half: 0.5};
  const KIND = [[/water|gallon jug/, 'water'], [/gas(oline)?\b|propane|diesel|fuel|kerosene/, 'fuel'],
    [/batter|charger|power ?bank|solar|flashlight|lantern/, 'power'],
    [/bandage|first aid|medic|pill|tylenol|ibuprofen|aspirin|gauze|insulin|prescription/, 'medical'],
    [/soap|toilet paper|wipes|sanitizer|toothpaste|shampoo|pads|tampons|diaper/, 'hygiene'],
    [/can|soup|beans|rice|pasta|cereal|meal|food|tuna|peanut|oat|snack|bar|jerky|chips|bread|formula/, 'food']];
  function parse(t) {
    let s = ' ' + t.toLowerCase().replace(/[.!?,]/g, ' ').replace(/^\s*(add|i have|we have|put|log)\s+/, '') + ' ';
    s = s.replace(/^\s*(add|i have|we have|put|log)\s+/, ' ');
    let qty = null; const m = s.match(/\b(\d+(?:\.\d+)?)\b/);
    if (m) { qty = +m[1]; s = s.replace(m[0], ' '); }
    else { const w = Object.keys(N).find(k => new RegExp('\\b' + k + '\\b').test(s)); if (w) { qty = N[w]; s = s.replace(new RegExp('\\b' + w + '\\b'), ' '); } }
    let unit = null; const u = s.match(/\b(gallons?|cases?|cans?|bottles?|packs?|boxes?|bags?|pounds?|lbs?|jugs?|rolls?|meals?)\b/);
    if (u) { unit = u[1].replace(/^lbs?$/, 'pounds'); s = s.replace(u[0], ' '); }
    s = s.replace(/\bdouble a\b/g, 'AA').replace(/\btriple a\b/g, 'AAA');
    const name = s.replace(/\b(of|some|more|the|to supplies|to my supplies|to inventory)\b/g, ' ').replace(/\s+/g, ' ').trim();
    const cat = (KIND.find(([r]) => r.test(name)) || [0, 'other'])[1];
    return {qty, unit, name: name.replace(/^\w/, c => c.toUpperCase()), cat};
  }
  addEventListener('DOMContentLoaded', () => {
    const b = document.querySelector('#ssay'); if (!b || typeof toNative !== 'function') return;
    let on = false, saved = null;
    const end = () => { on = false; b.textContent = 'Say it'; b.classList.remove('rec');
      if (saved) { [window.kzHearing, window.kzHeard, window.kzHearFail] = saved; saved = null; } };
    b.onclick = e => {
      e.preventDefault(); e.stopImmediatePropagation();
      if (on) { toNative({type: 'hear'}); return; }      // a second tap stops early and uses what it heard
      saved = [window.kzHearing, window.kzHeard, window.kzHearFail]; on = true;
      b.textContent = 'Listening…'; b.classList.add('rec');
      window.kzHearing = t => { if (t) b.textContent = '“' + t.slice(-28) + '”'; };
      window.kzHeard = t => { end(); t = String(t || '').trim(); if (!t) return;
        const p = parse(t), cats = typeof CATS !== 'undefined' ? CATS : {}; editItem(null, cats[p.cat] ? p.cat : 'water', p.name, p.unit || undefined);
        const f = document.querySelector('#itemform'); if (f && p.qty != null) f.qty.value = p.qty; };
      window.kzHearFail = m => { end(); alert(String(m || 'Speech recognition is not available. Use + Add item.')); };
      toNative({type: 'hear'});
    };
  });
})();
