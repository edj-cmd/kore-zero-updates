/* Where home is, for every screen.
   Kore Zero Mobile: the buyer's home from the setup screen (window.KZ_PLACE, put on the page by the app).
   The regular Kore Zero (no KZ_PLACE): Deltona, Volusia County, Florida, exactly as before. */
const KZP = (() => {
  const ST = {AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DE: 'Delaware', DC: 'District of Columbia',
    FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine',
    MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada',
    NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon',
    PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia',
    WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming', PR: 'Puerto Rico', GU: 'Guam', VI: 'U.S. Virgin Islands', AS: 'American Samoa', MP: 'Northern Mariana Islands'};
  const rx = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const p = window.KZ_PLACE;
  if (!p || typeof p !== 'object' || p.lat == null) {
    const near = /Volusia|Deltona|Lake, FL|Seminole|Orange, FL|Brevard|Flagler/i, home = /Volusia|Deltona/i, nearC = new Set(['Volusia', 'Seminole', 'Flagler', 'Lake', 'Orange', 'Brevard']);
    return {mine: false, set: true, ST, town: 'Deltona', county: 'Volusia', countyLabel: 'Volusia County', st: 'FL', stName: 'Florida', cc: 'US', us: true, country: 'United States',
      fips: '12127', lat: 28.9, lon: -81.27, area: 'Central Florida', people: null,
      stateRx: /\bFlorida\b/,
      isHomeAlert: i => home.test(i.detail || ''),
      isNearAlert: i => near.test(i.detail || ''),
      isNearPower: i => i.layer === 'power' && i.st === 'FL' && nearC.has(i.county),
      hazards: ['hurricane', 'flood', 'heat']};
  }
  const cc = String(p.cc || '').toUpperCase(), us = cc === 'US', st = us ? String(p.st || '').toUpperCase() : '';
  const stName = us ? (ST[st] || p.admin1 || '') : (p.admin1 || '');
  const county = String(p.county || '').replace(/ (County|Parish|Borough|Census Area|Municipality|city and borough)$/i, '');
  const countyLabel = p.countyFull || (county ? county + (st === 'LA' ? ' Parish' : st === 'AK' ? '' : ' County') : '');
  const same = p.fips ? '0' + p.fips : '', nearSame = new Set((p.near || []).map(f => '0' + f).concat(same ? [same] : []));
  const nearFips = new Set((p.near || []).concat(p.fips ? [p.fips] : []));
  // words that name the area outside the US (MeteoAlarm and UK flood warnings name regions, not codes)
  const words = [p.name, p.admin2, p.admin1].filter(w => w && String(w).length > 2).map(w => rx(String(w)));
  const placeRx = words.length ? new RegExp('\\b(' + words.join('|') + ')\\b', 'i') : null;
  const homeAlert = i => {
    if (!us) return (i.layer === 'euwarn' || i.layer === 'ukflood') && (!i.cc || i.cc === cc || (cc === 'GB' && i.layer === 'ukflood')) && !!placeRx && placeRx.test(i.title + ' ' + (i.detail || ''));
    return !!same && Array.isArray(i.same) && i.same.includes(same);
  };
  return {mine: true, set: true, ST, town: p.name || 'Home', county, countyLabel, st, stName, cc, us, country: p.country || '', fips: p.fips || '',
    lat: +p.lat, lon: +p.lon, area: countyLabel || p.admin1 || p.name || 'your area', people: p.people || null, pets: p.pets || 0,
    stateRx: stName ? new RegExp('\\b' + rx(stName) + '\\b' + (st ? '|, ?' + st + '\\b' : '')) : /(?!)/,
    isHomeAlert: homeAlert,
    isNearAlert: i => homeAlert(i) || (us && Array.isArray(i.same) && i.same.some(c => nearSame.has(c))),
    isNearPower: i => i.layer === 'power' && us && nearFips.has(i.fips),
    hazards: p.hazards || []};
})();
window.KZP = KZP;
