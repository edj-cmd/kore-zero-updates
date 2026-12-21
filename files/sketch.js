/* House map you draw yourself (Plan → Home plans), for a copy of Kore Zero with no house map of its own (Kore Zero Mobile).
   Walls snap to a grid, rooms get names, and markers show where things are: shut-offs, the breaker panel, the generator,
   exits, the meeting spot. Saved on this device: in Mobile on its own, as files on the phone; otherwise in this browser. */
(() => {
const SOLO = location.port === '8897';
const W = 1000, H = 1250, GRID = 25;
const MARKS = [
  ['⚡', 'Breaker panel'], ['🚰', 'Water shut-off'], ['🔥', 'Gas shut-off'], ['⛽', 'Generator'], ['🧯', 'Extinguisher'],
  ['🩹', 'First aid'], ['🔦', 'Flashlights'], ['💧', 'Water'], ['🥫', 'Food'], ['🔋', 'Battery'], ['🚪', 'Exit'], ['📍', 'Meet here'],
  // 12/20: more for outage and storm planning
  ['☀️', 'Solar panel'], ['🔌', 'Extension cord'], ['🛢️', 'Fuel storage'], ['🚨', 'CO / smoke alarm'], ['🛡️', 'Safe room'],
  ['🎒', 'Go-bag'], ['💊', 'Medicines'], ['📻', 'Radio'], ['🧰', 'Tools'], ['📄', 'Papers & cash'], ['🧊', 'Cooler'],
  ['🌀', 'Fan'], ['💡', 'Lamp'], ['📡', 'Internet'], ['🐾', 'Pets'], ['🪜', 'Ladder'], ['🚗', 'Car'], ['♨️', 'Water heater']
];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

const store = {
  async load() {
    if (SOLO) { try { const r = await fetch('/kz/store/sketch', {cache: 'no-store'}); if (r.ok) return await r.json(); } catch (e) {} return null; }
    try { return JSON.parse(localStorage.kzSketch || 'null'); } catch (e) { return null; }
  },
  async save(o) {
    if (SOLO) await fetch('/kz/store/sketch', {method: 'POST', body: JSON.stringify(o)});
    else localStorage.kzSketch = JSON.stringify(o);
  }
};

function colors() {
  const light = document.body.classList.contains('light');
  return light ? {bg: '#f6f8fb', grid: 'rgba(26,115,232,.13)', grid5: 'rgba(26,115,232,.26)', wall: '#1b2430', pen: '#1a73e8', text: '#1b2430', sub: '#4a5563', sel: '#e8710a'}
               : {bg: '#0b1622', grid: 'rgba(79,195,247,.10)', grid5: 'rgba(79,195,247,.22)', wall: '#e6f1ff', pen: '#4fc3f7', text: '#e6f1ff', sub: '#9fb3c8', sel: '#ffb74d'};
}

function draw(ctx, items, C, preview) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  for (let x = 0; x <= W; x += GRID) { ctx.strokeStyle = x % (GRID * 4) ? C.grid : C.grid5; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y <= H; y += GRID) { ctx.strokeStyle = y % (GRID * 4) ? C.grid : C.grid5; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const it of preview ? [...items, preview] : items) {
    if (it.t === 'wall') { ctx.strokeStyle = C.wall; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(it.a[0], it.a[1]); ctx.lineTo(it.b[0], it.b[1]); ctx.stroke(); }
    else if (it.t === 'pen') { ctx.strokeStyle = C.pen; ctx.lineWidth = 5; ctx.beginPath(); it.p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.stroke(); }
    else if (it.t === 'text') { ctx.fillStyle = C.text; ctx.font = '700 44px -apple-system, system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.s, it.x, it.y); }
    else if (it.t === 'mark') {
      ctx.font = '64px -apple-system, "Apple Color Emoji", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.e, it.x, it.y);
      ctx.fillStyle = C.sub; ctx.font = '600 34px -apple-system, system-ui, sans-serif'; ctx.fillText(it.s, it.x, it.y + 54);
    }
  }
}

// how far a tap is from an item, to erase it
function dist(it, x, y) {
  if (it.t === 'wall') { const [ax, ay] = it.a, [bx, by] = it.b, dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
    const k = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)); return Math.hypot(ax + k * dx - x, ay + k * dy - y); }
  if (it.t === 'pen') return Math.min(...it.p.map(q => Math.hypot(q[0] - x, q[1] - y)));
  if (it.t === 'text') return Math.abs(it.y - y) < 30 && Math.abs(it.x - x) < it.s.length * 12 + 20 ? 0 : 999;
  if (it.t === 'mark') return Math.hypot(it.x - x, it.y + 15 - y) < 60 ? 0 : 999;
  return 999;
}

async function open(done) {
  const saved = await store.load();
  let items = (saved && saved.items) || [], hist = [], tool = 'wall', mark = MARKS[0], pv = null, drag = null;
  const m = document.createElement('div'); m.className = 'sketch sheet-modal';
  m.innerHTML = `<header><button class="sk-x" type="button">Cancel</button><b>House map</b><button class="sk-ok" type="button">Save</button></header>
    <p class="sk-help"></p>
    <div class="sk-wrap"><canvas width="${W}" height="${H}"></canvas></div>
    <div class="sk-opt"></div>
    <nav class="sk-tools">${[['wall', 'Walls'], ['pen', 'Pen'], ['text', 'Room name'], ['mark', 'Marker'], ['erase', 'Erase']].map(([k, n]) => `<button type="button" data-t="${k}">${n}</button>`).join('')}
      <button type="button" data-a="undo">Undo</button><button type="button" data-a="clear">Clear</button></nav>`;
  document.body.appendChild(m);
  const cv = m.querySelector('canvas'), ctx = cv.getContext('2d'), help = m.querySelector('.sk-help'), opt = m.querySelector('.sk-opt');
  const C = colors();
  const redraw = () => draw(ctx, items, C, pv);
  const HELP = {wall: 'Drag to draw a wall. Walls snap to the grid.', pen: 'Draw freely: doors, the yard, a fence.', text: 'Tap where the room name goes, then type it.',
    mark: 'Pick a marker, then tap where it is in the house.', erase: 'Tap anything to remove it.'};
  const setTool = t => {
    tool = t; m.querySelectorAll('[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t)); help.textContent = HELP[t];
    opt.innerHTML = t === 'mark' ? MARKS.map((x, i) => `<button type="button" class="sk-mk ${x === mark ? 'on' : ''}" data-m="${i}"><span>${x[0]}</span>${esc(x[1])}</button>`).join('') : '';
    opt.hidden = !opt.innerHTML; opt.classList.toggle('mk', t === 'mark');
    opt.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { mark = MARKS[+b.dataset.m]; opt.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b)); });
  };
  const at = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
  const snap = v => Math.round(v / GRID) * GRID;
  const add = it => { items.push(it); hist.push({add: it}); };
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); cv.setPointerCapture(e.pointerId); const [x, y] = at(e);
    if (tool === 'wall') { drag = [snap(x), snap(y)]; pv = {t: 'wall', a: drag, b: drag}; }
    else if (tool === 'pen') { pv = {t: 'pen', p: [[x, y]]}; drag = true; }
    else if (tool === 'text') { const s = (prompt('Room name, like Kitchen', '') || '').trim().slice(0, 24); if (s) add({t: 'text', s, x, y}); }
    else if (tool === 'mark') add({t: 'mark', e: mark[0], s: mark[1], x, y});
    else if (tool === 'erase') { let best = -1, bd = 40;
      items.forEach((it, i) => { const d = dist(it, x, y); if (d < bd) { bd = d; best = i; } });
      if (best >= 0) { hist.push({del: items[best], i: best}); items.splice(best, 1); } }
    redraw();
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || !pv) return; const [x, y] = at(e);
    if (tool === 'wall') { let bx = snap(x), by = snap(y); const [ax, ay] = drag;
      if (Math.abs(by - ay) < Math.abs(bx - ax) * 0.15) by = ay; else if (Math.abs(bx - ax) < Math.abs(by - ay) * 0.15) bx = ax;   // straight when nearly straight
      pv.b = [bx, by]; }
    else { const l = pv.p[pv.p.length - 1]; if (Math.hypot(l[0] - x, l[1] - y) > 4) pv.p.push([Math.round(x), Math.round(y)]); }
    redraw();
  });
  const up = () => { if (pv && (pv.t === 'pen' ? pv.p.length > 1 : pv.a[0] !== pv.b[0] || pv.a[1] !== pv.b[1])) add(pv); pv = null; drag = null; redraw(); };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
  m.querySelectorAll('[data-t]').forEach(b => b.onclick = () => setTool(b.dataset.t));
  m.querySelector('[data-a=undo]').onclick = () => { const h = hist.pop(); if (!h) return;
    if (h.add) items = items.filter(x => x !== h.add); else if (h.del) items.splice(h.i, 0, h.del); else if (h.clear) items = h.clear; redraw(); };
  m.querySelector('[data-a=clear]').onclick = () => { if (!items.length || !confirm('Clear the whole house map?')) return; hist.push({clear: items}); items = []; redraw(); };
  const close = () => { m.remove(); document.removeEventListener('keydown', key); };
  const key = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  m.querySelector('.sk-x').onclick = () => { if (hist.length && !confirm('Leave without saving your changes?')) return; close(); };
  m.querySelector('.sk-ok').onclick = async () => {
    const b = m.querySelector('.sk-ok'); b.disabled = true; b.textContent = 'Saving…';
    pv = null; redraw();
    let img = null;
    if (items.length) {
      img = cv.toDataURL('image/jpeg', 0.88);
      if (SOLO) {   // on the phone: a picture file, so the native Plan screen can show it
        const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.88));
        const r = await fetch('/kz/photo?f=houseplan.jpg', {method: 'POST', body: blob}).then(x => x.json()).catch(() => null);
        if (r && r.photo) img = r.photo;
      }
    }
    await store.save({items, img, updated: Date.now()});
    close(); done && done();
  };
  setTool('wall'); redraw();
}

window.kzSketch = {open, load: store.load};
})();
