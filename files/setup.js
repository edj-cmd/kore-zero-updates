/* Kore Zero Mobile: the first-time setup (where home is, who lives there) and "Change home" later.
   Saves the answer on the phone through the app ({type:'place'}), which reloads the screens with window.KZ_PLACE.
   Towns: the US Census list built into the app (works offline) plus Open-Meteo's free place search for the rest of the
   world (only the typed words are sent). "Use my location" asks the iPhone. Does nothing outside Kore Zero Mobile. */
(() => {
if (!(window.KZ_MOBILE || window.KZ_SOLO || location.port === '8897')) return;
if (window.KZ_EDDIE) return;   // the regular app with no Mac: home is already known (Deltona), no setup
const $q = s => document.querySelector(s);
const post = m => { try { window.webkit.messageHandlers.kz.postMessage(m); } catch (e) {} };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const J = async u => { try { const r = await fetch(u); return r.ok ? await r.json() : null; } catch (e) { return null; } };
const web = async (u, t = 15) => { try { const r = await fetch(`/kz/proxy?u=${encodeURIComponent(u)}&t=${t}&accept=application%2Fjson`, {cache: 'no-store'}); return r.ok ? await r.json() : null; } catch (e) { return null; } };
let USP = null, CTY = null;
const usPlaces = async () => USP || (USP = ((await J('assets/us_places.json')) || {places: []}).places);
const counties = async () => CTY || (CTY = (await J('/worldmonitor/data/us_counties.json')) || {});

/* what tends to happen where: picks the starter plans */
const HAZ = {
  hurricane: 'TX LA MS AL FL GA SC NC VA MD DE NJ NY CT RI MA HI PR VI GU',
  tornado: 'TX OK KS NE IA MO AR LA MS AL TN KY IL IN OH GA SD ND MN WI MI CO SC NC',
  winter: 'ME NH VT MA RI CT NY NJ PA OH MI IN IL WI MN IA ND SD NE MT WY ID WA OR CO UT AK KS MO KY WV VA MD DE DC NM AZ NV OK TX AR TN NC SC GA AL MS LA',
  wildfire: 'CA OR WA ID MT WY NV UT CO AZ NM TX OK HI AK',
  earthquake: 'CA OR WA AK NV UT HI ID MT WY MO TN AR KY IL OK SC PR',
  heat: 'AZ NV TX CA FL LA OK NM MS AL GA SC AR KS MO'
};
const HAZ_WORLD = {
  hurricane: 'JP PH TW CN HK VN AU MX CU DO HT JM BS BZ HN NI GT BD IN MM FJ NC PF',
  earthquake: 'JP NZ CL PE EC CO MX GT SV CR TR GR IT ID PH IR NP PK AF TW CN AL MK RO',
  winter: 'CA GB IE NO SE FI EE LV LT DK DE PL CZ SK AT CH FR NL BE RU UA BY KZ MN IS',
  wildfire: 'AU GR PT ES IT TR CA CL ZA US FR HR',
  heat: 'IN PK AE SA QA KW EG IQ ES IT GR PT AU MX'
};
function hazards(cc, st) {
  const out = [];
  for (const [k, v] of Object.entries(cc === 'US' ? HAZ : HAZ_WORLD)) if (v.split(' ').includes(cc === 'US' ? st : cc)) out.push(k);
  out.push('flood');
  return out;
}

/* a US spot: its county, the counties around it, the state */
async function usCounty(lat, lon, st, admin2) {
  const C = await counties(), want = String(admin2 || '').toLowerCase().replace(/ (county|parish|borough)$/, '');
  let best = null, bd = 1e9;
  for (const [f, [name, s, clon, clat]] of Object.entries(C)) {
    if (st && s !== st) continue;
    if (want && name.toLowerCase().replace(/ (county|parish|borough|census area|municipality|city and borough)$/, '') === want) { best = f; bd = 0; break; }
    const d = km(lat, lon, clat, clon); if (d < bd) { bd = d; best = f; }
  }
  // the Weather Service knows the exact county for a spot (rounded to about 1 km)
  const pt = await web(`https://api.weather.gov/points/${lat.toFixed(2)},${lon.toFixed(2)}`, 12);
  const cz = pt && pt.properties && String(pt.properties.county || '').match(/\/([A-Z]{2})C(\d{3})$/);
  if (cz) { const f = Object.keys(C).find(k => C[k][1] === cz[1] && k.slice(2) === cz[2]); if (f) best = f; }
  if (!best) return null;
  const [name, s, clon, clat] = C[best];
  const near = Object.entries(C).filter(([f, c]) => f !== best && km(clat, clon, c[3], c[2]) < 70).map(([f]) => f);
  return {fips: best, countyFull: name, county: name, st: s, near};
}

async function buildPlace(p, people, pets) {
  const cc = String(p.cc || '').toUpperCase(), out = {lat: +(+p.lat).toFixed(4), lon: +(+p.lon).toFixed(4), name: p.name || '', cc, country: p.country || '',
    admin1: p.admin1 || '', admin2: p.admin2 || '', people, pets};
  if (cc === 'US') {
    let st = String(p.st || p.admin1 || '').toUpperCase();
    if (st.length !== 2) { const m = Object.entries(window.KZP ? KZP.ST : {}).find(([, n]) => n.toLowerCase() === st.toLowerCase()); st = m ? m[0] : ''; }
    const c = await usCounty(out.lat, out.lon, st, p.admin2);
    if (c) Object.assign(out, c); else out.st = st;
  }
  out.hazards = hazards(cc, out.st);
  return out;
}

/* ---------- the sheet ---------- */
let S = null;
function sheet(html) {
  if (!S) { S = document.createElement('div'); S.className = 'kzsetup sheet-modal'; document.body.append(S); }
  S.innerHTML = `<div class="ks-in">${html}</div>`; S.scrollTop = 0;
  return S;
}
const LOGO = '<svg class="ks-logo" viewBox="0 0 32 32" aria-hidden="true"><path d="M16 2 29 9.5v13L16 30 3 22.5v-13z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M16 8 23 12v8l-7 4-7-4v-8z" fill="currentColor" opacity=".25"/><circle cx="16" cy="16" r="2.6" fill="currentColor"/></svg>';
let picked = null, people = 2, pets = 0, change = false;

function welcome() {
  sheet(`${LOGO}<h1>Welcome to Kore Zero</h1>
    <p>Kore Zero watches the weather, power, internet and other warnings where you live, and keeps your plans, supplies, manuals and maps on this phone, even with no signal.</p>
    <p>Let's set it up for your home. It takes about a minute.</p>
    <button class="ks-go" id="ks-start">Get started</button>
    <p class="ks-note">Your home stays on this phone. No account, no tracking.</p>`);
  $q('#ks-start').onclick = where;
}

function where() {
  sheet(`<div class="ks-top">${change ? '<button class="ks-back" id="ks-close">Cancel</button>' : '<button class="ks-back" id="ks-back">Back</button>'}<span>${change ? 'Change home' : 'Step 1 of 2'}</span></div>
    <h1>Where is home?</h1>
    <p>Kore Zero uses it for warnings, outages, the map and places nearby.</p>
    <button class="ks-go" id="ks-here">Use my location</button>
    <label class="ks-or" for="ks-town">or type your town</label>
    <input id="ks-town" class="ks-in-txt" placeholder="Town or city, like Austin" autocomplete="off" autocapitalize="words" spellcheck="false">
    <div id="ks-res" class="ks-res"></div>
    <p class="ks-note">Your address is never sent. Only a rounded spot near home is used to find your county and check warnings.</p>`);
  if ($q('#ks-back')) $q('#ks-back').onclick = welcome;
  if ($q('#ks-close')) $q('#ks-close').onclick = () => { S.remove(); S = null; };
  $q('#ks-here').onclick = () => { $q('#ks-here').textContent = 'Finding you…'; $q('#ks-here').disabled = true; post({type: 'where'}); };
  let t = 0; $q('#ks-town').oninput = e => { clearTimeout(t); t = setTimeout(() => search(e.target.value), 250); };
}
window.kzWhereResult = r => {
  const b = $q('#ks-here'); if (b) { b.disabled = false; b.textContent = 'Use my location'; }
  if (!r || r.lat == null) { const res = $q('#ks-res'); if (res) res.innerHTML = '<div class="ks-empty">Couldn\'t get your location. Location may be off for Kore Zero in Settings. Type your town instead.</div>'; return; }
  picked = {lat: r.lat, lon: r.lon, name: r.name, admin1: r.admin1, admin2: r.admin2, cc: r.cc, country: r.country, st: r.cc === 'US' ? r.admin1 : ''};
  who();
};

async function search(q) {
  q = q.trim(); const res = $q('#ks-res'); if (!res) return;
  if (q.length < 2) { res.innerHTML = ''; return; }
  const m = q.match(/^(.*?)(?:,\s*([A-Za-z]{2}))?$/), base = m[1].toLowerCase(), st = m[2] ? m[2].toUpperCase() : '';
  const us = (await usPlaces()).filter(p => p[0].toLowerCase().startsWith(base) && (!st || p[1] === st))
    .sort((a, b) => (a[0].toLowerCase() === base ? 0 : 1) - (b[0].toLowerCase() === base ? 0 : 1) || b[4] - a[4]).slice(0, 6)
    .map(p => ({name: p[0], admin1: p[1], st: p[1], cc: 'US', country: 'United States', lat: p[2], lon: p[3], pop: p[4] || 0, sub: (KZP.ST[p[1]] || p[1]) + ', United States'}));
  const draw = list => { res.innerHTML = list.length ? list.map((r, i) => `<button class="ks-row" data-i="${i}"><b>${esc(r.name)}</b><small>${esc(r.sub)}</small></button>`).join('')
      : '<div class="ks-empty">No match yet. Check the spelling, or try a nearby larger town.</div>';
    res.querySelectorAll('.ks-row').forEach(b => b.onclick = () => { picked = list[+b.dataset.i]; who(); }); };
  draw(us);
  const w = await web(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(m[1])}&count=12&language=en&format=json`, 10);
  if ($q('#ks-town') && $q('#ks-town').value.trim() !== q) return;    // typed more since
  const seen = new Set(us.map(r => `${r.name}|${r.st}`));
  const world = ((w && w.results) || []).filter(r => /^PPL/.test(r.feature_code || 'PPL') && !(r.country_code === 'US' && (seen.has(`${r.name}|${usAbbr(r.admin1)}`) || us.length >= 6)))
    .map(r => ({name: r.name, admin1: r.admin1 || '', admin2: r.admin2 || '', cc: r.country_code || '', country: r.country || '', st: r.country_code === 'US' ? usAbbr(r.admin1) : '',
      lat: r.latitude, lon: r.longitude, pop: r.population || 0, sub: [r.admin2, r.admin1, r.country].filter(Boolean).join(', ')}));
  // exact name first, then the biggest places (London, England before London, Kentucky)
  const exact = r => r.name.toLowerCase() === base ? 0 : 1;
  draw(us.concat(world).sort((a, b) => exact(a) - exact(b) || b.pop - a.pop).slice(0, 10));
}
const usAbbr = n => { const m = Object.entries(KZP.ST).find(([, v]) => v === n); return m ? m[0] : ''; };

function who() {
  sheet(`<div class="ks-top"><button class="ks-back" id="ks-back">Back</button><span>${change ? 'Change home' : 'Step 2 of 2'}</span></div>
    <h1>Who's at home?</h1>
    <p>Home: <b>${esc(picked.name)}</b>${picked.admin1 ? ', ' + esc(picked.admin1) : ''}${picked.cc && picked.cc !== 'US' ? ', ' + esc(picked.country || picked.cc) : ''}</p>
    <div class="ks-count"><span>People</span><button id="ks-pd" aria-label="One fewer person">−</button><b id="ks-p">${people}</b><button id="ks-pu" aria-label="One more person">+</button></div>
    <div class="ks-count"><span>Pets</span><button id="ks-qd" aria-label="One fewer pet">−</button><b id="ks-q">${pets}</b><button id="ks-qu" aria-label="One more pet">+</button></div>
    <p class="ks-small">Used to work out how many days your water and food last.</p>
    <label class="ks-check"><input type="checkbox" id="ks-map" checked><span>Save the map around home for use with no signal (best on Wi-Fi)</span></label>
    ${change ? '' : '<p class="ks-small">Next, your iPhone asks if Kore Zero can send alerts. Tap Allow so it can warn you about storms and outages.</p>'}
    <button class="ks-go" id="ks-done">${change ? 'Save' : 'Finish'}</button>`);
  $q('#ks-back').onclick = where;
  const set = () => { $q('#ks-p').textContent = people; $q('#ks-q').textContent = pets; };
  $q('#ks-pd').onclick = () => { people = Math.max(1, people - 1); set(); }; $q('#ks-pu').onclick = () => { people = Math.min(20, people + 1); set(); };
  $q('#ks-qd').onclick = () => { pets = Math.max(0, pets - 1); set(); }; $q('#ks-qu').onclick = () => { pets = Math.min(20, pets + 1); set(); };
  $q('#ks-done').onclick = finish;
}

async function finish() {
  const b = $q('#ks-done'); b.disabled = true; b.textContent = 'Setting up…';
  const place = await buildPlace(picked, people, pets);
  if ($q('#ks-map') && $q('#ks-map').checked) post({type: 'savearea', lat: place.lat, lon: place.lon});
  post({type: 'place', data: place, map: change});
}

window.kzSetup = {open: (again = true) => {
  change = again;
  if (window.KZ_PLACE) { people = KZ_PLACE.people || 2; pets = KZ_PLACE.pets || 0; }
  again ? where() : welcome();
}};
document.addEventListener('DOMContentLoaded', () => {
  if (!window.KZ_PLACE) return setTimeout(() => window.kzSetup.open(false), 50);
  // the map's region button and "Set home" follow the setup
  const r = $q('#go-fl'); if (r) r.textContent = KZP.stName || KZP.country || 'Region';
  if (!KZP.us) document.querySelectorAll('#region button').forEach(b => b.classList.toggle('on', b.dataset.r === 'world'));
  const h = $q('#set-home'); if (h) h.onclick = () => window.kzSetup.open(true);
});
})();
