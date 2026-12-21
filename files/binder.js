/* 12/20: the emergency binder for Kore Zero Mobile, made on the phone (no Mac).
   The page builds a printable document from this household: the house map they drew (a blank grid to draw on
   by hand if they haven't), their plans, supplies and power, plus fill-in pages. The app turns it into a PDF
   (KoreWebView "binderpdf"). Eddie's own Kore Zero keeps the Mac-made binder: this only runs when KZP.mine. */
(() => {
if (!KZP.mine) return;
const E = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const today = new Date().toLocaleDateString(undefined, {month: 'long', day: 'numeric', year: 'numeric'});

// the drawn map, redrawn for paper: white background, dark walls, no grid noise
function mapImage(items) {
  if (!items || !items.length) return null;
  const W = 1000, H = 1250, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d');
  // crop to what was drawn, with a margin
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  const grow = (x, y, r = 0) => { x0 = Math.min(x0, x - r); y0 = Math.min(y0, y - r); x1 = Math.max(x1, x + r); y1 = Math.max(y1, y + r); };
  for (const it of items) {
    if (it.t === 'wall') { grow(it.a[0], it.a[1], 6); grow(it.b[0], it.b[1], 6); }
    else if (it.t === 'pen') it.p.forEach(q => grow(q[0], q[1], 4));
    else if (it.t === 'text') grow(it.x, it.y, 130);
    else if (it.t === 'mark') grow(it.x, it.y, 40);
  }
  const m = 40; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(W, x1 + m); y1 = Math.min(H, y1 + m);
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const it of items) {
    if (it.t === 'wall') { c.strokeStyle = '#1b2430'; c.lineWidth = 9; c.beginPath(); c.moveTo(it.a[0], it.a[1]); c.lineTo(it.b[0], it.b[1]); c.stroke(); }
    else if (it.t === 'pen') { c.strokeStyle = '#1a73e8'; c.lineWidth = 5; c.beginPath(); it.p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.stroke(); }
    else if (it.t === 'text') { c.fillStyle = '#1b2430'; c.font = '700 40px -apple-system, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(it.s, it.x, it.y); }
    else if (it.t === 'mark') {
      c.font = '60px -apple-system, "Apple Color Emoji", system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(it.e, it.x, it.y);
      if (it.s) { c.fillStyle = '#4a5563'; c.font = '600 24px -apple-system, system-ui, sans-serif'; c.fillText(it.s, it.x, it.y + 46); }
    }
  }
  const w = Math.max(10, x1 - x0), h = Math.max(10, y1 - y0), out = document.createElement('canvas'); out.width = w; out.height = h;
  out.getContext('2d').drawImage(cv, x0, y0, w, h, 0, 0, w, h);
  return {src: out.toDataURL('image/jpeg', 0.9), marks: [...new Map(items.filter(i => i.t === 'mark').map(i => [i.e, i.s || ''])).entries()]};
}

const MARKNAME = {'⚡': 'Breaker panel', '🚰': 'Water shut-off', '🔥': 'Gas shut-off', '⛽': 'Generator', '🧯': 'Extinguisher', '🩹': 'First aid',
  '🔦': 'Flashlights', '💧': 'Water', '🥫': 'Food', '🔋': 'Battery', '🚪': 'Exit', '📍': 'Meet here',
  '☀️': 'Solar panel', '🔌': 'Extension cord', '🛢️': 'Fuel storage', '🚨': 'CO / smoke alarm', '🛡️': 'Safe room', '🎒': 'Go-bag', '💊': 'Medicines',
  '📻': 'Radio', '🧰': 'Tools', '📄': 'Papers & cash', '🧊': 'Cooler', '🌀': 'Fan', '💡': 'Lamp', '📡': 'Internet', '🐾': 'Pets', '🪜': 'Ladder', '🚗': 'Car', '♨️': 'Water heater'};

const sec = (n, t, intro) => `<section class="sec"><div class="sh"><span class="sn">${E(n)}</span><h1>${E(t)}</h1></div>${intro ? `<p class="intro">${E(intro)}</p>` : ''}`;
const blanks = (labels) => `<div class="bl">${labels.map(l => `<div><span>${E(l)}</span><i></i></div>`).join('')}</div>`;
const lines = n => `<div class="ln">${'<i></i>'.repeat(n)}</div>`;
const ol = rows => `<ol>${rows.map(r => `<li>${E(r)}</li>`).join('')}</ol>`;
const ul = rows => `<ul>${rows.map(r => `<li>${E(r)}</li>`).join('')}</ul>`;
const ck = rows => `<ul class="ck">${rows.map(r => `<li>${E(r)}</li>`).join('')}</ul>`;

async function build() {
  const P = typeof people === 'function' ? people() : 2, G = typeof sgoal === 'function' ? sgoal() : 30;
  const place = [KZP.town, KZP.stName || KZP.country].filter(Boolean).join(', ');
  let sk = null; try { sk = window.kzSketch ? await kzSketch.load() : null; } catch (e) {}
  const mp = mapImage(sk && sk.items);
  let hp = null; try { hp = typeof HPLAN !== 'undefined' && HPLAN ? HPLAN : await (await fetch('assets/home_plan.json')).json(); } catch (e) {}
  const plans = ((hp && hp.plans) || []).filter(x => !(x.hazard && !KZP.hazards.includes(x.hazard)) && !/^Draw your house map/i.test(x.title));
  const items = (typeof INV !== 'undefined' && INV.items) || [];
  let pm = null; try { pm = typeof powerMath === 'function' && typeof PWR !== 'undefined' && PWR.devices.length ? powerMath() : null; } catch (e) {}
  const cats = typeof CATS !== 'undefined' ? CATS : {};
  const fd = n => n == null ? '—' : n >= 10 ? Math.round(n) + ' days' : (Math.round(n * 10) / 10) + ' days';

  // supplies, grouped
  const groups = {};
  for (const it of items) (groups[it.category] = groups[it.category] || []).push(it);
  const supHtml = Object.keys(groups).length ? Object.entries(groups).map(([k, list]) => `<h2>${E((cats[k] || [k])[0])}</h2>
      <table><thead><tr><th>Item</th><th>Have</th><th>Where</th><th>Expires</th></tr></thead><tbody>${list.map(i => `<tr><td>${E(i.name)}</td><td>${E((+i.qty || 0) + (i.unit ? ' ' + i.unit : ''))}</td><td>${E(i.location || '')}</td><td>${E(i.expires || '')}</td></tr>`).join('')}</tbody></table>`).join('')
    : `<p>No supplies entered in Kore Zero yet. Write what you have here:</p><table><thead><tr><th>Item</th><th>Have</th><th>Where</th><th>Expires</th></tr></thead><tbody>${'<tr><td></td><td></td><td></td><td></td></tr>'.repeat(14)}</tbody></table>`;
  let days = {}; try { days = typeof supDays === 'function' ? supDays() : {}; } catch (e) {}

  const powHtml = pm ? `<div class="stats"><div><b>${pm.days == null ? '—' : fd(pm.days)}</b><span>stored power with no sun</span></div>
      <div><b>${Math.round(pm.cap).toLocaleString()} Wh</b><span>battery size</span></div><div><b>${Math.round(pm.need).toLocaleString()} Wh</b><span>used a day</span></div></div>
      ${pm.sunDays ? `<p>With full sun, about ${fd(pm.sunDays)}. Clouds, storms and winter cut solar, so plan on the no-sun number.</p>` : ''}
      <h2>Power sources</h2>${ul(pm.src.map(d => d.name + (d.wh ? ` · ${Math.round(d.wh)} Wh` : '') + (d.watts ? ` · ${Math.round(d.watts)} W` : '') + (planned(d) ? ' (planned)' : '')))}
      <h2>What runs on the battery</h2>${pm.inc.length ? ul(pm.inc.map(d => `${d.name} · ${Math.round(d.watts || 0)} W × ${+d.hours || 0} h`)) : '<p>Nothing chosen yet.</p>'}`
    : `<p>No power gear entered in Kore Zero yet.</p>${blanks(['Power station or battery', 'Size (Wh)', 'Solar panel (W)', 'Generator', 'Fuel stored'])}`;

  const mapHtml = mp ? `<figure class="map"><img src="${mp.src}" alt="House map"></figure>
      ${mp.marks.length ? `<div class="keys">${mp.marks.map(([e, s]) => `<span>${e} ${E(s || MARKNAME[e] || '')}</span>`).join('')}</div>` : ''}`
    : `<div class="map blank"><span>Your house map goes here. Draw it in the app under Plan: rooms, exits, shut-offs and supplies.</span></div>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
  @page{size:letter;margin:0}
  *{box-sizing:border-box}
  body{margin:0;font:12.5pt/1.45 Georgia,"Times New Roman",serif;color:#1b2430;-webkit-print-color-adjust:exact}
  h1,h2,.sn,.cov,table,.stats,.keys,.bl,th{font-family:-apple-system,"Helvetica Neue",Arial,sans-serif}
  .sec{page-break-before:always;padding-top:2pt}
  .cov{text-align:left;padding-top:70pt}
  .cov .tag{display:inline-block;background:#1d3a66;color:#fff;font-weight:700;padding:6pt 12pt;border-radius:4pt;font-size:12pt}
  .cov h1{font-size:40pt;margin:18pt 0 6pt;line-height:1.05}
  .cov p{font-size:15pt;color:#4a5563;margin:0 0 4pt}
  .cov .toc{margin-top:36pt;font-size:12pt;display:grid;grid-template-columns:1fr 1fr;column-gap:24pt}
  .cov .toc div{padding:3pt 0;border-bottom:1px solid #d9dee6}
  .sh{display:flex;align-items:center;gap:12pt;border-bottom:1.5pt solid #1d3a66;padding-bottom:8pt;margin-bottom:8pt}
  .sn{background:#1d3a66;color:#fff;font-weight:700;width:30pt;height:30pt;border-radius:4pt;display:flex;align-items:center;justify-content:center;font-size:14pt}
  h1{font-size:22pt;margin:0}
  h2{font-size:13.5pt;color:#1d3a66;margin:14pt 0 4pt;page-break-after:avoid}
  .intro{font-style:italic;color:#4a5563;margin:4pt 0 10pt}
  ol,ul{margin:4pt 0 8pt;padding-left:20pt}li{margin:3pt 0}
  ul.ck{list-style:none;padding-left:0}ul.ck li:before{content:"";display:inline-block;width:10pt;height:10pt;border:1.2pt solid #1b2430;margin-right:8pt;vertical-align:-1pt}
  .plan{page-break-inside:avoid;border-left:3pt solid #1d3a66;padding:2pt 0 2pt 10pt;margin:12pt 0}
  .plan h2{margin-top:0}.plan small{display:block;color:#4a5563;font-style:italic;margin-bottom:2pt}
  .map{margin:8pt 0;border:1.2pt solid #1b2430;border-radius:4pt;overflow:hidden;text-align:center}
  .map img{max-width:100%;max-height:470pt}
  .map.blank{height:470pt;background-image:linear-gradient(#e3e8ef 1px,transparent 1px),linear-gradient(90deg,#e3e8ef 1px,transparent 1px);background-size:18pt 18pt;display:flex;align-items:flex-end;justify-content:center}
  .map.blank span{background:#fff;font:11pt -apple-system,Arial,sans-serif;color:#4a5563;padding:6pt 10pt;margin:10pt}
  .keys{display:flex;flex-wrap:wrap;gap:6pt 16pt;font-size:11pt}
  table{width:100%;border-collapse:collapse;font-size:10.5pt;margin:4pt 0 8pt;page-break-inside:auto}
  th{text-align:left;background:#eef2f7;padding:4pt 6pt;font-weight:700}td{border-bottom:1px solid #d9dee6;padding:5pt 6pt;height:18pt}
  tr{page-break-inside:avoid}
  .bl div{display:flex;align-items:flex-end;gap:8pt;margin:9pt 0}.bl span{font-size:11pt;white-space:nowrap;color:#4a5563}.bl i{flex:1;border-bottom:1px solid #8893a3;height:14pt}
  .ln i{display:block;border-bottom:1px solid #8893a3;height:22pt}
  .stats{display:flex;gap:10pt;margin:6pt 0 8pt}.stats div{flex:1;border:1px solid #d9dee6;border-radius:4pt;padding:8pt}
  .stats b{display:block;font-size:17pt}.stats span{font-size:10pt;color:#4a5563}
  .box{border:1.2pt solid #1d3a66;border-radius:4pt;padding:8pt 10pt;margin:8pt 0;background:#f4f7fb;page-break-inside:avoid}
  .person{page-break-inside:avoid;margin-bottom:10pt}
  </style></head><body>
  <section class="cov"><span class="tag">Emergency binder</span>
    <h1>Our home emergency plan</h1><p>${E(place)}</p><p>${P} ${P === 1 ? 'person' : 'people'} · supply goal ${G} days</p>
    <p style="margin-top:14pt;font-size:12pt">Made by Kore Zero on ${E(today)}. Review it every 6 months. Keep it where everyone can find it.</p>
    <div class="toc">${['1. Our house map', '2. Our plans', '3. Household information', '4. Contacts', '5. Meeting places', '6. When the power goes out',
      '7. Power and batteries', '8. Supplies', '9. Water', '10. First aid', '11. Phones, internet or payments down', '12. Notes'].map(t => `<div>${t}</div>`).join('')}</div>
  </section>

  ${sec(1, 'Our house map', mp ? 'Drawn in Kore Zero. Know where the shut-offs, exits and supplies are before you need them.' : 'No house map yet. Draw it in the Kore Zero app (Plan, then tap the house map), then make this binder again and it will show up here.')}
  ${mapHtml}</section>

  ${sec(2, 'Our plans', 'What to do, step by step. Tick the boxes in pencil as you go.')}
  ${plans.length ? plans.map(x => `<div class="plan"><h2>${E(x.title)}</h2>${x.when ? `<small>${E(x.when)}</small>` : ''}${ck(x.steps)}</div>`).join('') : lines(16)}</section>

  ${sec(3, 'Household information', 'What responders, doctors and insurers ask for. One block per person.')}
  ${Array.from({length: Math.min(Math.max(P, 2), 6)}, (_, k) => `<div class="person"><h2>Person ${k + 1}</h2>${blanks(['Name', 'Date of birth', 'Medicines and doses', 'Allergies', 'Medical conditions', 'Doctor and phone'])}</div>`).join('')}
  <h2>Home</h2>${blanks(['Address', 'Insurance company and policy', 'Pets: names, vet, medicines'])}</section>

  ${sec(4, 'Contacts', 'Phones die. Paper does not. Write every number you would need today.')}
  ${blanks(['Emergency: 911', 'Poison control: 1-800-222-1222', 'Power company outage line', 'Water company', 'Gas company', 'Doctor', 'Pharmacy', 'Veterinarian', 'Insurance claims', 'Out-of-area contact (everyone checks in here)', 'Neighbor', 'Work', 'School', 'Family', 'Family', 'Friend'])}</section>

  ${sec(5, 'Meeting places', 'Decide now, while everyone is calm, where you go and how you find each other.')}
  ${blanks(['Right outside the home', 'In the neighborhood', 'Outside the area', 'Out-of-area check-in person', 'If we must leave, we go to', 'Pets go to'])}
  <div class="box">Text, don't call: texts get through when calls don't. Everyone texts the out-of-area contact once they are safe.</div></section>

  ${sec(6, 'When the power goes out', 'Work through this by the clock. Time the power went out: ______________')}
  <h2>First hour</h2>${ck(['Check if neighbors are out too. If only your home, check the breaker panel.', 'Report the outage to the power company.', 'Keep the fridge and freezer closed. A closed fridge stays cold about 4 hours; a full freezer about 48.', 'Unplug electronics so a surge does not damage them when power returns.', 'Flashlights and lanterns, not candles.'])}
  <h2>First day</h2>${ck(['Charge phones from the battery or the car, not the wall.', 'Generator outside only, 20 feet or more from the home, exhaust pointed away. Never in a garage.', 'Check on neighbors who are older, sick or alone.', 'After 4 hours without power, move food you need cold into a cooler with ice.'])}
  <h2>After a day or more</h2>${ck(['Throw out food that sat above 40 °F for 2 hours or more. When in doubt, throw it out.', 'Ration the battery to what matters: medical devices, phones, lights, radio.', 'Listen to a battery radio for news and shelter locations.'])}</section>

  ${sec(7, 'Power and batteries', 'From the Power screen in Kore Zero.')}
  ${powHtml}</section>

  ${sec(8, 'Supplies', `Goal: ${G} days for ${P} ${P === 1 ? 'person' : 'people'}. Check twice a year and update counts in pencil.`)}
  ${Object.keys(days).length ? `<div class="stats">${Object.entries(days).slice(0, 3).map(([k, d]) => `<div><b>${fd(d)}</b><span>${E((cats[k] || [k])[0])}</span></div>`).join('')}</div>` : ''}
  ${supHtml}</section>

  ${sec(9, 'Water', 'People can live weeks without food but only about three days without water.')}
  ${ul(['Store 1 gallon per person per day. More in heat, for nursing mothers, and for pets.', `For ${P} ${P === 1 ? 'person' : 'people'} and ${G} days: ${P * G} gallons.`, 'Boil water hard for 1 minute (3 minutes above 6,500 feet) to make it safe.', 'Or add 8 drops of plain unscented bleach per gallon of clear water. Stir and wait 30 minutes. It should smell slightly of chlorine.', 'Cloudy water: let it settle and filter it through a clean cloth first, then treat it.', 'Hidden water: the water heater tank, ice cubes, and canned fruit and vegetable liquid.'])}</section>

  ${sec(10, 'First aid', 'Basic steps only. A local CPR and Stop the Bleed class takes an afternoon.')}
  <h2>Heavy bleeding</h2>${ol(['Call 911.', 'Press hard on the wound with a clean cloth. Do not let go to check.', 'If an arm or leg keeps bleeding, use a tourniquet 2 to 3 inches above the wound. Write down the time.'])}
  <h2>Not breathing</h2>${ol(['Call 911 and put the phone on speaker.', 'Push hard and fast in the center of the chest, about 2 pushes a second.', 'Keep going until help arrives or they start breathing.'])}
  <h2>Burns</h2>${ol(['Cool with cool running water for 20 minutes. No ice, butter or creams.', 'Cover loosely with a clean, dry cloth. Get help for large or deep burns.'])}
  <h2>Heat illness</h2>${ol(['Move to shade or a cool place. Loosen clothes.', 'Cool the skin with wet cloths and a fan. Small sips of water if awake.', 'Confused, very hot, or stopped sweating: call 911. That is heat stroke.'])}
  <h2>Carbon monoxide</h2>${ol(['Headache, dizziness or sleepiness while a generator or heater runs: get everyone outside now.', 'Call 911 from fresh air. Do not go back in until cleared.'])}</section>

  ${sec(11, 'When phones, internet or payments go down', 'Outages and cyberattacks can stop the systems we take for granted. These steps work for any cause.')}
  ${ul(['Keep cash in small bills: enough for a week of food and gas.', 'Keep paper copies of IDs, insurance, prescriptions and account numbers in this binder.', 'Fill the car tank when it reaches half.', 'Texts and radio work when calls and the internet do not.', 'Be careful with messages that rush you to click, pay or share codes. Scams spike after disasters.'])}</section>

  ${sec(12, 'Notes', 'What happened, what worked, what to buy next time.')}
  ${lines(26)}</section>
  </body></html>`;
}

// the Plan screen's "Print the binder" button makes this one too
const pb = document.getElementById('binder');
if (pb) pb.onclick = () => window.kzMakeBinder();
window.kzMakeBinder = async () => {
  try { toNative({type: 'binderpdf', html: await build()}); }
  catch (e) { console.error(e); alert("Couldn't make the binder. Try again."); }
};
})();
