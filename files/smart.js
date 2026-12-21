/* Kore Zero, smarter: trend charts, English attack summaries, more cyber data on the Cyber tab, the morning summary
   and the "Hey Kore" wake word. Loaded after app.js and uses its helpers ($, $$, api, esc, ago, SNAP, cyRow...). */

/* ---------------- English versions of the French attack summaries (made by the local AI on this Mac) ---------------- */
let TRANS = {};
async function loadTrans() { TRANS = (await api('/api/translations')) || TRANS; applyTrans(); }
function applyTrans() {
  for (const i of SNAP.items || []) {
    const en = i.layer === 'attacks' && TRANS[i.id];
    if (en && (i.detail || '').includes('Summary (French')) i.detail = i.detail.replace(/Summary \(French, from ransomware\.live\): .*/s, 'Summary (translated from French by Kore\'s local AI): ' + en);
  }
}
loadTrans(); setInterval(loadTrans, 120000); setInterval(applyTrans, 15000);

/* ---------------- Cyber tab: DDoS, state-backed hackers, internet outages with causes ---------------- */
const _drawCyber = drawCyber;
drawCyber = function () {
  applyTrans(); _drawCyber();
  const A = SNAP.items, us = CYREG === 'us';
  const dd = A.filter(i => i.layer === 'ddos' && i.kind !== 'week').sort((a, b) => (b.pct + b.pct7) - (a.pct + a.pct7)), wk = A.find(i => i.id === 'ddos:us-week');
  if (!dd.length) $('#cyddos').innerHTML = '<div class="empty">No DDoS data yet (needs the Cloudflare Radar token and internet).</div>';
  else {
    const usd = dd.find(i => i.cc === 'US');
    const bar = (v, mx) => `<div class="bar"><div style="width:${Math.max(1, 100 * v / Math.max(mx, 1))}%"></div></div>`;
    const mx3 = Math.max(...dd.map(i => i.pct)), mx7 = Math.max(...dd.map(i => i.pct7));
    const top = dd.slice(0, 8);
    $('#cyddos').innerHTML = `${usd ? `<p class="dd-lead"><b>${usd.pct.toFixed(0)}%</b> of network floods and <b>${usd.pct7.toFixed(0)}%</b> of website floods worldwide were aimed at the US in the last 24 hours.</p>` : ''}
      <div class="dd-head"><span>Country</span><span>Network floods</span><span>Website floods</span></div>
      ${top.map(i => `<div class="dd-row ${i.cc === 'US' ? 'us' : ''}"><span>${esc(i.title.split(':')[0])}</span><div>${bar(i.pct, mx3)}<b>${i.pct.toFixed(0)}%</b></div><div>${bar(i.pct7, mx7)}<b>${i.pct7.toFixed(0)}%</b></div></div>`).join('')}
      ${wk ? `<div class="dd-week"><h5>US attack level, last 7 days</h5>${spark(wk.web, wk.days, 'Website floods')}${spark(wk.net, wk.days, 'Network floods')}
        <h5>US industries hit hardest (website floods, 7 days)</h5><p class="dd-ind">${wk.industries.map(([n, v]) => `${esc(n)} <b>${v}%</b>`).join(' · ')}</p></div>` : ''}
      <p class="fine">Shares of the attack traffic Cloudflare blocks, so they show where attacks are aimed. DDoS floods knock websites and services offline for a while; they do not steal data.</p>`;
  }
  const st = A.filter(i => i.layer === 'statenews').sort(byNew);
  $('#cystate').innerHTML = st.length ? st.slice(0, 40).map(i => cyRow(dshort(i.time), ago(i.time), cyLink(i) + (i.actor ? `<span class="tag inf">${esc(i.actor)}</span>` : ''), esc(i.source))).join('')
    : '<div class="empty">No headlines this week.</div>';
  const no = A.filter(i => i.layer === 'netoutages' && (!us || i.cc === 'US' || !i.cc)).sort(byNew);
  $('#cynet').innerHTML = no.length ? no.map(i => cyRow(dshort(i.time), i.end ? ago(i.time) : '<span class="tag lk">ongoing</span>',
      `<b>${esc(i.cause[0].toUpperCase() + i.cause.slice(1))}</b>${i.cc ? ` <span class="tag">${esc(i.cc)}</span>` : ''}${/cyber|power|cable/.test(i.cause) ? '<span class="tag inf">infrastructure</span>' : ''}`,
      esc(i.detail), '')).join('') : `<div class="empty">${us ? 'No verified US internet outages in 4 weeks. Switch to World to see the rest.' : 'None in 4 weeks.'}</div>`;
};
/* No boxes that scroll inside the page: each list shows its first few rows and a "Show more" button. */
const CYN = {};
const CYPAGE = [['#cyup', 6], ['#cyconf', 6], ['#cyclaims', 12], ['#cynews', 6], ['#cygov', 5], ['#cystate', 5], ['#cynet', 5]];
const _drawCyberAll = drawCyber;
drawCyber = function () { _drawCyberAll(); CYPAGE.forEach(([s, n]) => pageList(s, n)); };
function pageList(sel, n) {
  const el = $(sel); if (!el) return;
  const rows = [...el.children].filter(c => c.classList.contains('cy'));
  el.parentElement.querySelectorAll(`.more-btn[data-for="${sel}"]`).forEach(b => b.parentNode.removeChild(b));
  if (rows.length <= n) { rows.forEach(r => r.hidden = false); return; }
  const shown = Math.min(rows.length, CYN[sel] || n);
  rows.forEach((r, i) => r.hidden = i >= shown);
  const box = document.createElement('div'); box.className = 'more-btn'; box.dataset.for = sel;
  const left = rows.length - shown, step = Math.max(n, 10);
  box.innerHTML = (left ? `<button data-m="more">Show ${Math.min(left, step)} more <small>${left} left</small></button>` : '') + (shown > n ? '<button data-m="less">Show fewer</button>' : '');
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.m === 'more') CYN[sel] = shown + step; else { delete CYN[sel]; el.closest('section').scrollIntoView({block: 'start', behavior: 'smooth'}); }
    pageList(sel, n); };
  el.after(box);
}
function spark(vals, days, label) {
  const W = 300, H = 46, n = vals.length, x = k => 4 + k * (W - 8) / Math.max(1, n - 1), y = v => H - 6 - v * (H - 14);
  const d = vals.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)},${y(v).toFixed(1)}`).join('');
  const hi = vals.indexOf(Math.max(...vals));
  return `<div class="spk"><span>${esc(label)}</span><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="var(--acc)" stroke-width="2" vector-effect="non-scaling-stroke"/>
    ${vals.map((v, k) => `<circle cx="${x(k)}" cy="${y(v)}" r="${k === hi ? 4 : 2.5}" fill="${k === hi ? 'var(--warn)' : 'var(--acc)'}"><title>${esc(days[k])}: ${Math.round(v * 100)}% of the week's busiest day</title></circle>`).join('')}</svg>
    <small>busiest: ${new Date(days[hi] + 'T12:00').toLocaleDateString([], {weekday: 'short', month: 'short', day: 'numeric'})}</small></div>`;
}

/* ---------------- Trends tab ---------------- */
// Charts grouped by what they are about; anything well above its normal level is pulled to the top, drawn bigger.
let TRDAYS = +(localStorage.kzTrDays || 7);
const TRGROUPS = [
  ['Near home', ['local_alerts', 'local_power_out', 'fl_power_out']],
  ['Power grid', ['us_unexplained_out', 'us_power_out', 'grid_attack_news']],
  ['Cyber attacks', ['us_attacks_7d', 'us_ransom_claims_24h', 'us_ransom_infra_7d', 'ransom_crit_us', 'ddos_us_share', 'ransom_24h', 'ics_advisories', 'ai_attack_news']],
  ['Internet and travel', ['us_internet', 'world_internet', 'airport_stops']],
  ['Natural hazards', ['quakes_big']]];
const trHigh = m => m.points.length > 1 && m.now > m.median * 1.5 && m.now - m.median >= 1;
async function drawTrends() {
  $$('#trdays button').forEach(b => b.classList.toggle('on', +b.dataset.d === TRDAYS));
  const r = await api('/api/trends?days=' + TRDAYS);
  if (!r || !r.metrics) { $('#trgrid').innerHTML = '<div class="empty">No history yet.</div>'; return; }
  const hrs = (r.now - r.since) / 3600;
  $('#trsub').textContent = `How the numbers Kore Zero watches have moved, recorded every 5 minutes on this Mac since ${new Date(r.since * 1000).toLocaleDateString([], {month: 'short', day: 'numeric'})}` +
    (hrs < 48 ? ' (still building up history).' : '.') + ' The dashed line is the normal level.';
  const byKey = Object.fromEntries(r.metrics.map(m => [m.key, m])), used = new Set();
  const hot = r.metrics.filter(trHigh).sort((a, b) => b.now / Math.max(b.median, 1) - a.now / Math.max(a.median, 1));
  const order = [];   // the order cards are drawn in, so the hover code can find each card's data
  const card = (m, big) => { order.push(m); return trCard(m, r, order.length - 1, big); };
  let html = hot.length
    ? `<section class="trsec hot"><h3 class="v3-h">Above normal now <small>${hot.length} of ${r.metrics.length} measures</small></h3><div class="trg big">${hot.map(m => { used.add(m.key); return card(m, true); }).join('')}</div></section>`
    : `<div class="tr-calm"><b>Everything is near normal</b><span>None of the ${r.metrics.length} measures is well above its usual level.</span></div>`;
  for (const [name, keys] of TRGROUPS) {
    const ms = keys.map(k => byKey[k]).filter(m => m && !used.has(m.key)); ms.forEach(m => used.add(m.key));
    if (ms.length) html += `<section class="trsec"><h3 class="v3-h">${name}</h3><div class="trg">${ms.map(m => card(m)).join('')}</div></section>`;
  }
  const rest = r.metrics.filter(m => !used.has(m.key));
  if (rest.length) html += `<section class="trsec"><h3 class="v3-h">Other</h3><div class="trg">${rest.map(m => card(m)).join('')}</div></section>`;
  $('#trgrid').innerHTML = html;
  $$('#trgrid .trc svg').forEach(svg => {
    const m = order[+svg.dataset.k], tip = svg.parentElement.querySelector('.trtip'), line = svg.querySelector('.cross');
    const show = cx => {
      const b = svg.getBoundingClientRect(), fx = Math.min(1, Math.max(0, (cx - b.left) / b.width)), t0 = r.now - TRDAYS * 86400, t = t0 + fx * TRDAYS * 86400;
      let best = m.points[0]; for (const p of m.points) if (Math.abs(p[0] - t) < Math.abs(best[0] - t)) best = p;
      if (!best) return;
      const px = (best[0] - t0) / (TRDAYS * 86400) * 600;
      line.setAttribute('x1', px); line.setAttribute('x2', px); line.style.opacity = 1;
      tip.hidden = false; tip.style.left = Math.min(b.width - 160, Math.max(0, fx * b.width - 75)) + 'px';
      tip.innerHTML = `<b>${fmtN(best[1])}</b> ${new Date(best[0] * 1000).toLocaleString([], {weekday: 'short', hour: 'numeric', minute: '2-digit'})}`;
    };
    svg.onmousemove = e => show(e.clientX);
    svg.ontouchmove = e => { show(e.touches[0].clientX); };
    svg.ontouchstart = e => show(e.touches[0].clientX);
    svg.onmouseleave = svg.ontouchend = () => { tip.hidden = true; line.style.opacity = 0; };
  });
}
const fmtN = v => v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 10000 ? Math.round(v / 1000) + 'K' : v >= 1000 ? (v / 1000).toFixed(1) + 'K' : (Math.round(v * 10) / 10).toLocaleString();
function trCard(m, r, k, big) {
  const W = 600, H = big ? 150 : 110, t0 = r.now - TRDAYS * 86400, mx = Math.max(m.max, m.median * 1.2, 1);
  const X = t => (t - t0) / (TRDAYS * 86400) * W, Y = v => H - 8 - v / mx * (H - 20);
  const pts = m.points.filter(p => p[0] >= t0);
  let d = '', prev = null;
  for (const [t, v] of pts) { d += (prev !== null && t - prev > r.step * 3 ? 'M' : d ? 'L' : 'M') + X(t).toFixed(1) + ',' + Y(v).toFixed(1); prev = t; }  // gaps when the Mac was off
  const area = pts.length > 1 ? `M${X(pts[0][0]).toFixed(1)},${H - 8}` + d.replace(/^M/, 'L').replace(/M/g, 'L') + `L${X(pts[pts.length - 1][0]).toFixed(1)},${H - 8}Z` : '';
  const ch = pts.length > 1 ? m.now - pts[0][1] : 0, hi = trHigh(m);
  const ticks = TRDAYS === 1 ? [0, 6, 12, 18, 24].map(h => t0 + h * 3600) : Array.from({length: TRDAYS === 7 ? 8 : 7}, (_, j) => t0 + j * (TRDAYS === 7 ? 1 : 5) * 86400);
  const lab = t => TRDAYS === 1 ? new Date(t * 1000).toLocaleTimeString([], {hour: 'numeric'}) : new Date(t * 1000).toLocaleDateString([], TRDAYS === 7 ? {weekday: 'short'} : {month: 'short', day: 'numeric'});
  const pct = /%/.test(m.label);
  const label = m.label.replace(/\s*\(%\)\s*$/, '');
  return `<div class="trc ${hi ? 'hi' : ''} ${big ? 'big' : ''}">
    <div class="trl">${esc(label)}</div>
    <div class="trh"><b>${fmtN(m.now)}${pct ? '<small>%</small>' : ''}</b>${pts.length > 1 ? `<span class="trd ${ch > 0 ? 'up' : ch < 0 ? 'dn' : ''}">${ch > 0 ? '▲' : ch < 0 ? '▼' : '='} ${fmtN(Math.abs(ch))}<small> in ${TRDAYS === 1 ? '24 h' : TRDAYS + ' days'}</small></span>` : ''}${hi ? '<em>above normal</em>' : ''}</div>
    <div class="trm">${pts.length > 1 ? `Normal about ${fmtN(m.median)} · highest ${fmtN(m.max)}` : 'Not enough history yet'}</div>
    <div class="trwrap"><svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" data-k="${k}" class="trsvg" style="height:${big ? 140 : 100}px">
      <line x1="0" x2="${W}" y1="${H - 8}" y2="${H - 8}" class="base"/>
      <line x1="0" x2="${W}" y1="${Y(m.median)}" y2="${Y(m.median)}" class="norm"/>
      ${area ? `<path d="${area}" class="ar"/>` : ''}<path d="${d}" class="ln"/>
      <line class="cross" x1="0" x2="0" y1="0" y2="${H - 8}"/></svg><div class="trtip" hidden></div></div>
    <div class="trx">${ticks.map(t => `<span>${lab(t)}</span>`).join('')}</div></div>`;
}
$$('#trdays button').forEach(b => b.onclick = () => { TRDAYS = +b.dataset.d; localStorage.kzTrDays = TRDAYS; drawTrends(); });
$('#tabs button[data-v=trends]').addEventListener('click', () => drawTrends());

/* ---------------- Morning summary (written by the local AI after 6 AM) ---------------- */
let MORN = null;
async function loadMorning(force) {
  MORN = await api('/api/morning');
  const side = $('#v-watch .side'); if (!side || !MORN) return;
  let card = $('#morning');
  if (!card) { card = document.createElement('div'); card.id = 'morning'; side.prepend(card); }
  const today = MORN.today, show = MORN.text && MORN.date === today && localStorage.kzMornHide !== today;
  card.hidden = !show; if (!show) return;
  card.className = 'morning';
  card.innerHTML = `<div class="mh"><b>Good morning</b><small>${new Date(MORN.ts * 1000).toLocaleTimeString([], {hour: 'numeric', minute: '2-digit'})} · local AI</small></div>
    <p>${esc(MORN.text.replace(/^good morning[.!,]?\s*/i, ''))}</p><div class="more">Show all</div>
    <div class="mb"><button class="btn ghost" id="mhide">Hide for today</button></div>`;
  const tog = () => { card.classList.toggle('open'); card.querySelector('.more').textContent = card.classList.contains('open') ? 'Show less' : 'Show all'; };
  card.querySelector('p').onclick = tog; card.querySelector('.more').onclick = tog;
  $('#mhide').onclick = () => { localStorage.kzMornHide = today; card.hidden = true; };
}
loadMorning(); setInterval(loadMorning, 5 * 60000);

/* ---------------- "Hey Kore": always-on wake word, on this Mac only ----------------
   A loudness detector finds short bursts of speech; each one (up to 5 s) goes to local Whisper on this Mac. If it starts
   with "Hey Kore", Kore answers: the rest of the sentence is the question, or it says "Yes?" and listens. Nothing leaves the Mac. */
const WAKE = {on: false, stream: null, ctx: null, node: null, floor: 0.004, talking: false, buf: [], pre: [], loud: 0, quiet: 0, busy: false, rate: 48000};
const WAKE_RE = /^\W*(?:hey|hi|hay|okay|ok|a|yo)[\s,.!-]*(?:kore|core|cora|corey|kori|kory|korey|quarry|cory)\b[\s,.!?-]*(.*)$/i;
const wakeOK = () => (location.hostname === '127.0.0.1' || location.hostname === 'localhost') && location.port !== '8897';   // the Mac only, not Kore Zero Mobile (its own server is 127.0.0.1:8897)
function wakeChip() {
  let c = $('#wake');
  if (!c) { c = document.createElement('button'); c.id = 'wake'; c.className = 'chip wake'; $('.status').insertBefore(c, $('#pwr')); c.onclick = () => setWake(!(localStorage.kzWake !== '0')); }
  const want = localStorage.kzWake !== '0';
  c.hidden = !wakeOK(); c.classList.toggle('ok', WAKE.on); c.title = WAKE.on ? 'Listening for "Hey Kore". Click to turn off.' : 'Click to listen for "Hey Kore"';
  c.innerHTML = `<i></i><span>${WAKE.on ? 'Hey Kore: on' : want ? 'Hey Kore: starting' : 'Hey Kore: off'}</span>`;
}
async function setWake(on) { localStorage.kzWake = on ? '1' : '0'; on ? await startWake() : stopWake(); wakeChip(); }
async function startWake() {
  if (WAKE.on || !wakeOK() || VOICE.on) return;
  try { WAKE.stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1}}); }
  catch (e) { localStorage.kzWake = '0'; wakeChip(); return; }
  WAKE.ctx = new AudioContext(); WAKE.rate = WAKE.ctx.sampleRate;
  const src = WAKE.ctx.createMediaStreamSource(WAKE.stream), node = WAKE.ctx.createScriptProcessor(2048, 1, 1);
  node.onaudioprocess = e => onWakeMic(new Float32Array(e.inputBuffer.getChannelData(0)));
  src.connect(node); node.connect(WAKE.ctx.destination); WAKE.node = node;
  Object.assign(WAKE, {on: true, talking: false, buf: [], pre: [], loud: 0, quiet: 0, busy: false}); wakeChip();
}
function stopWake() {
  WAKE.on = false; try { WAKE.node && WAKE.node.disconnect(); WAKE.stream && WAKE.stream.getTracks().forEach(t => t.stop()); WAKE.ctx && WAKE.ctx.close(); } catch (e) {}
  WAKE.node = WAKE.stream = WAKE.ctx = null; wakeChip();
}
function onWakeMic(x) {
  if (!WAKE.on || VOICE.on || playing) return;
  let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * x[i]; const rms = Math.sqrt(s / x.length), ms = 1000 * x.length / WAKE.rate;
  if (!WAKE.talking && rms < WAKE.floor * 2) WAKE.floor = WAKE.floor * 0.95 + rms * 0.05;
  WAKE.floor = Math.min(Math.max(WAKE.floor, 0.002), 0.05);
  const thr = Math.max(0.015, WAKE.floor * 3.5);
  if (!WAKE.talking) {
    WAKE.pre.push(x); if (WAKE.pre.length > 8) WAKE.pre.shift();
    WAKE.loud = rms > thr ? WAKE.loud + ms : 0;
    if (WAKE.loud >= 120 && !WAKE.busy) { WAKE.talking = true; WAKE.buf = [...WAKE.pre]; WAKE.quiet = 0; }
    return;
  }
  WAKE.buf.push(x);
  WAKE.quiet = rms > thr * 0.7 ? 0 : WAKE.quiet + ms;
  const total = WAKE.buf.length * ms;
  if (WAKE.quiet >= 700 || total > 6000) {
    WAKE.talking = false; const pcm = WAKE.buf; WAKE.buf = [];
    if (total > 6000 || total < 450) return;          // long talk (TV, conversation) or a click: not a wake phrase
    wakeHeard(pcm);
  }
}
async function wakeHeard(chunks) {
  WAKE.busy = true;
  let text = '';
  try { const r = await fetch('/api/stt', {method: 'POST', headers: {'Content-Type': 'audio/wav'}, body: wav16k(chunks, WAKE.rate)}); text = ((await r.json()).text || '').trim(); } catch (e) {}
  WAKE.busy = false;
  const m = text.match(WAKE_RE); if (!m) return;
  const q = m[1].replace(/[.!]+$/, '').trim();
  $('#tabs button[data-v=ask]').click();
  stopWake();
  await startVoice();                                  // the normal conversation takes over the microphone
  if (q.length > 3) { VOICE.busy = true; await askKore(q, true); VOICE.busy = false; if (VOICE.on) voiceUI('Listening. Just start talking.'); }
  else await speakText('Yes?');
}
// when a conversation ends, go back to listening for the wake word
const _stopVoice = stopVoice;
stopVoice = function () { _stopVoice(); if (localStorage.kzWake !== '0') setTimeout(startWake, 800); };
$('#talk').onclick = () => VOICE.on ? stopVoice() : (stopWake(), startVoice());
wakeChip();
if (wakeOK() && localStorage.kzWake !== '0') setTimeout(startWake, 3000);

/* phone: the map style buttons hide behind "Map options" */
$('#mapctl').onclick = () => { const on = $('.mapbox').classList.toggle('ctl'); $('#mapctl').textContent = on ? 'Hide options' : 'Map options'; };

/* ---------------- Light / dark button in the top bar (same switch as the map's) ---------------- */
$('#thm').onclick = () => { $('#tg-light').click(); if (typeof themeSync === 'function') themeSync(); };
