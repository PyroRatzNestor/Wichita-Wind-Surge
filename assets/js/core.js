/* Wichita Wind Surge portal – pure calculation and CSV helpers.
   No DOM access: loaded in the browser as window.WWSCore and in Node for tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.WWSCore = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const GAL_PER_FT3 = 7.48052;
  // 1 inch of water over 1 ft2 = 1/12 ft3
  const GAL_PER_IN_FT2 = GAL_PER_FT3 / 12;
  const MM_PER_IN = 25.4;

  /* ---------- numbers and dates ---------- */
  function num(v) {
    if (v === '' || v === null || v === undefined) return null;
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    if (String(v).trim() === '') return null;
    const n = Number(String(v).trim().replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }
  function round(v, d) {
    const n = num(v);
    if (n === null) return null;
    return Number(n.toFixed(d === undefined ? 2 : d));
  }
  const pad = (n) => String(n).padStart(2, '0');
  function todayIso(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function mkDate(y, mo, d) {
    const dt = new Date(Date.UTC(y, mo - 1, d));
    if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return '';
    return dt.toISOString().slice(0, 10);
  }
  function normalizeDate(s) {
    if (s === null || s === undefined) return '';
    const t = String(s).trim();
    let m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
    if (m) return mkDate(+m[1], +m[2], +m[3]);
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/.exec(t);
    if (m) return mkDate(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[1], +m[2]);
    return '';
  }
  function addDays(iso, n) {
    const d = new Date(iso + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  function daysBetween(a, b) {
    return Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 86400000);
  }
  function daysInMonth(y, m) {
    return new Date(Date.UTC(y, m, 0)).getUTCDate();
  }

  /* ---------- CSV ---------- */
  // Cells that start with = + - @ could run as formulas when opened in a spreadsheet.
  function csvCell(v) {
    if (v === null || v === undefined) return '';
    let s = typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v);
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s) && num(s) === null) s = "'" + s;
    if (/[",\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  function toCsv(headers, rows) {
    const lines = [headers.map(csvCell).join(',')];
    rows.forEach((r) => lines.push(r.map(csvCell).join(',')));
    return lines.join('\r\n') + '\r\n';
  }
  function detectDelimiter(firstLine) {
    let best = ',';
    let bestN = -1;
    [',', '\t', ';'].forEach((d) => {
      let n = 0;
      let q = false;
      for (const ch of firstLine) {
        if (ch === '"') q = !q;
        else if (ch === d && !q) n++;
      }
      if (n > bestN) { best = d; bestN = n; }
    });
    return best;
  }
  function parseCsv(text, forceDelim) {
    text = String(text || '').replace(/^\uFEFF/, '');
    const delim = forceDelim || detectDelimiter(text.split(/\r\n|\n|\r/, 1)[0] || '');
    const rows = [];
    let row = [];
    let cell = '';
    let q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
        } else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(cell); cell = '';
        rows.push(row); row = [];
      } else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((c) => String(c).trim() !== ''));
  }
  const normHeader = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  // Maps CSV columns onto table columns by key, label or alias; computed columns are ignored.
  function csvToObjects(text, columns) {
    const table = parseCsv(text);
    if (!table.length) return { rows: [], matched: [], unmatched: [] };
    const heads = table[0];
    const editable = columns.filter((c) => !c.computed && !c.calc);
    const map = [];
    const matched = [];
    const unmatched = [];
    heads.forEach((h, idx) => {
      const n = normHeader(h);
      const col = editable.find((c) => [c.key, c.label].concat(c.aliases || []).some((a) => normHeader(a) === n));
      if (col) { map[idx] = col; matched.push(col.key); } else if (n) unmatched.push(h);
    });
    const rows = table.slice(1).map((cells) => {
      const o = {};
      map.forEach((col, idx) => {
        if (!col) return;
        let v = String(cells[idx] === undefined ? '' : cells[idx]).trim().replace(/^'(?=[=+\-@])/, '');
        if (col.type === 'number') v = num(v);
        else if (col.type === 'date') v = normalizeDate(v);
        else if (col.type === 'check') v = /^(yes|true|1|y|x)$/i.test(v);
        o[col.key] = v;
      });
      return o;
    });
    return { rows, matched, unmatched };
  }

  /* ---------- turf moisture files (meter / USB exports) ---------- */
  function normalizeTime(s) {
    const m = /^(\d{1,2}):(\d{2})(?::\d{2}(?:\.\d+)?)?\s*([AaPp][Mm])?$/.exec(String(s === null || s === undefined ? '' : s).trim());
    if (!m) return '';
    let h = +m[1];
    const min = +m[2];
    if (m[3]) {
      if (h < 1 || h > 12) return '';
      h = (h % 12) + (/p/i.test(m[3]) ? 12 : 0);
    }
    return h > 23 || min > 59 ? '' : pad(h) + ':' + pad(min);
  }
  // Splits "6/12/2026 2:03 PM" or "2026-06-12T14:03:00" into an ISO date and HH:MM; either part may be blank.
  function splitDateTime(s) {
    const t = String(s === null || s === undefined ? '' : s).trim();
    const m = /^(\S+?)[ T]+(\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?\s*(?:[AaPp][Mm])?)$/.exec(t);
    return m ? { date: normalizeDate(m[1]), time: normalizeTime(m[2]) } : { date: normalizeDate(t), time: '' };
  }
  // Decimal degrees, optionally ending in N/S/E/W (S and W are negative). Returns { v, bad }.
  function parseCoord(raw, max) {
    let s = String(raw === null || raw === undefined ? '' : raw).trim();
    if (!s) return { v: null, bad: false };
    let hemi = '';
    const h = /^(.*?)\s*([NSEWnsew])$/.exec(s);
    if (h) { s = h[1]; hemi = h[2].toUpperCase(); }
    const n = num(s);
    if (n === null || Math.abs(n) > max) return { v: null, bad: true };
    return { v: hemi === 'S' || hemi === 'W' ? -Math.abs(n) : hemi ? Math.abs(n) : n, bad: false };
  }
  const MOISTURE_FIELDS = [
    ['date', ['date', 'day', 'sampledate', 'datetime', 'timestamp', 'dateandtime']],
    ['time', ['time', 'sampletime', 'timeofday']],
    ['area', ['area', 'fieldarea', 'field', 'turfarea']],
    ['loc', ['samplepoint', 'point', 'location', 'site', 'sample', 'sampleid', 'sampleno', 'plot', 'spot', 'label', 'name', 'id']],
    ['lat', ['lat', 'latitude', 'gpslat', 'gpslatitude']],
    ['lon', ['lon', 'lng', 'long', 'longitude', 'gpslon', 'gpslong', 'gpslongitude']],
    ['depth', ['depth', 'depthin', 'depthinches', 'sampledepth', 'probedepth']],
    ['r1', ['reading1', 'reading1vwc', 'r1', 'vwc', 'vwc1', 'moisture', 'soilmoisture', 'watercontent', 'volumetricwatercontent', 'theta']],
    ['r2', ['reading2', 'reading2vwc', 'r2', 'vwc2']],
    ['r3', ['reading3', 'reading3vwc', 'r3', 'vwc3']],
    ['method', ['method']],
    ['obs', ['observation', 'obs', 'turfcondition']],
    ['tech', ['tech', 'technician', 'operator', 'collectedby']],
    ['notes', ['notes', 'note', 'comments', 'comment', 'remarks']]
  ];
  // Reads a CSV / TXT meter export into Turf Moisture log rows. The header row may follow a few lines of meter information.
  // opts: { area, method, source } fill blank cells. Needs a date column and a moisture (VWC) column.
  function parseMoistureFile(text, opts) {
    opts = opts || {};
    const lookup = {};
    MOISTURE_FIELDS.forEach((f) => f[1].forEach((n) => { lookup[n] = f[0]; }));
    let best = null;
    [undefined, ',', '\t', ';'].forEach((d) => {
      const table = parseCsv(text, d);
      for (let i = 0; i < Math.min(table.length, 30); i++) {
        const map = [];
        const used = {};
        table[i].forEach((h, idx) => {
          const k = lookup[normHeader(h)];
          if (k && !used[k]) { used[k] = true; map[idx] = k; }
        });
        if (used.date && used.r1) {
          const n = Object.keys(used).length;
          if (!best || n > best.n) best = { n, table, i, map };
          break;
        }
      }
    });
    const out = { rows: [], matched: [], ignored: [], total: 0, noDate: 0, noReading: 0, badReadings: 0, badCoords: 0, fractionLike: false, error: '' };
    if (!best) {
      out.error = 'No header row with a date column and a moisture (VWC) column was found.';
      return out;
    }
    const { table, i, map } = best;
    table[i].forEach((h, idx) => { if (map[idx]) out.matched.push({ header: String(h).trim(), key: map[idx] }); else if (String(h).trim()) out.ignored.push(String(h).trim()); });
    let maxReading = 0;
    table.slice(i + 1).forEach((cells) => {
      out.total++;
      const raw = {};
      map.forEach((k, idx) => { if (k) raw[k] = String(cells[idx] === undefined ? '' : cells[idx]).trim(); });
      const dt = splitDateTime(raw.date);
      if (!dt.date) { out.noDate++; return; }
      const row = { date: dt.date, time: normalizeTime(raw.time) || dt.time };
      let any = false;
      ['r1', 'r2', 'r3'].forEach((k) => {
        const n = num(String(raw[k] || '').replace(/%/g, ''));
        if (n === null) { if (raw[k]) out.badReadings++; return; }
        if (n < 0 || n > 100) { out.badReadings++; return; }
        row[k] = n;
        any = true;
        maxReading = Math.max(maxReading, n);
      });
      if (!any) { out.noReading++; return; }
      const la = parseCoord(raw.lat, 90);
      const lo = parseCoord(raw.lon, 180);
      if (la.v !== null && lo.v !== null) { row.lat = la.v; row.lon = lo.v; } else if (la.bad || lo.bad || (la.v === null) !== (lo.v === null)) out.badCoords++;
      const d = num(raw.depth);
      if (d !== null && d >= 0) row.depth = d;
      ['area', 'loc', 'method', 'obs', 'tech', 'notes'].forEach((k) => { if (raw[k]) row[k] = raw[k].slice(0, 300); });
      if (!row.area && opts.area) row.area = opts.area;
      if (!row.method && opts.method) row.method = opts.method;
      if (!row.notes && opts.source) row.notes = 'Imported from ' + String(opts.source).slice(0, 120);
      out.rows.push(row);
    });
    out.fractionLike = out.rows.length > 0 && maxReading > 0 && maxReading <= 1;
    return out;
  }
  const moistureKey = (r) => [r.date, r.time || '', String(r.area || '').trim().toLowerCase(), String(r.loc || '').trim().toLowerCase(),
    r.lat === undefined ? '' : r.lat, r.lon === undefined ? '' : r.lon, num(r.depth), num(r.r1), num(r.r2), num(r.r3)].join('|');
  // Splits new rows into those not yet in the log and exact repeats (so loading the same file twice adds nothing).
  function dedupeMoisture(newRows, existing) {
    const seen = new Set((existing || []).map(moistureKey));
    const fresh = [];
    let duplicates = 0;
    newRows.forEach((r) => {
      const k = moistureKey(r);
      if (seen.has(k)) { duplicates++; return; }
      seen.add(k);
      fresh.push(r);
    });
    return { fresh, duplicates };
  }
  function distanceM(lat1, lon1, lat2, lon2) {
    const rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad;
    const dLon = (lon2 - lon1) * rad;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
    return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  // Counts log rows with a usable sample location, an incomplete or impossible one, and ones far from a centre point (often a sign typo).
  function locationCheck(rows, center, farM) {
    const out = { withLoc: 0, incomplete: 0, invalid: 0, far: 0 };
    (rows || []).forEach((r) => {
      const la = num(r.lat);
      const lo = num(r.lon);
      if (la === null && lo === null) return;
      if (la === null || lo === null) { out.incomplete++; return; }
      if (Math.abs(la) > 90 || Math.abs(lo) > 180) { out.invalid++; return; }
      out.withLoc++;
      if (center && num(center.lat) !== null && num(center.lon) !== null && distanceM(la, lo, center.lat, center.lon) > farM) out.far++;
    });
    return out;
  }

  /* ---------- turf, soil and irrigation math ---------- */
  const DEFAULT_SPECIES = [
    { species: 'Kentucky bluegrass', season: 'Cool', kc: 0.75 },
    { species: 'Perennial ryegrass', season: 'Cool', kc: 0.75 },
    { species: 'Tall fescue', season: 'Cool', kc: 0.75 },
    { species: 'Bermudagrass', season: 'Warm', kc: 0.8 },
    { species: 'Zoysiagrass', season: 'Warm', kc: 0.75 }
  ];
  function kcTableFrom(rows) {
    const t = {};
    (rows || []).forEach((r) => {
      const kc = num(r.kc);
      if (r.species && kc !== null) t[String(r.species).trim().toLowerCase()] = kc;
    });
    return t;
  }
  function blendComponents(b) {
    return [1, 2, 3, 4].map((i) => ({ species: b['sp' + i], pct: b['pct' + i] }));
  }
  function blendPctTotal(components) {
    return components.reduce((a, c) => a + (num(c.pct) > 0 && c.species ? num(c.pct) : 0), 0);
  }
  // Weighted average Kc of the species in a blend (weights are normalised, so 70/30 and 7/3 agree).
  function blendKc(components, kcTable) {
    let total = 0;
    let acc = 0;
    components.forEach((c) => {
      const p = num(c.pct);
      const kc = c.species ? kcTable[String(c.species).trim().toLowerCase()] : undefined;
      if (p === null || p <= 0 || kc === undefined) return;
      total += p;
      acc += p * kc;
    });
    return total > 0 ? acc / total : null;
  }
  function findBlend(name, blends) {
    const n = String(name || '').trim().toLowerCase();
    return n ? (blends || []).find((b) => String(b.name || '').trim().toLowerCase() === n) : undefined;
  }
  const cropEt = (et0, kc) => (num(et0) === null || num(kc) === null ? null : num(et0) * num(kc));
  const gallonsToInches = (gal, sqft) => (num(gal) === null || !(num(sqft) > 0) ? null : num(gal) / (num(sqft) * GAL_PER_IN_FT2));
  const inchesToGallons = (inches, sqft) => (num(inches) === null || !(num(sqft) > 0) ? null : num(inches) * num(sqft) * GAL_PER_IN_FT2);
  // inches per hour = 96.25 x GPM / area (ft2)
  const precipRate = (gpm, sqft) => (num(gpm) > 0 && num(sqft) > 0 ? (60 / GAL_PER_IN_FT2) * num(gpm) / num(sqft) : null);
  const availableWater = (awhcInPerFt, rootIn) => (num(awhcInPerFt) === null || num(rootIn) === null ? null : (num(awhcInPerFt) / 12) * num(rootIn));
  function runtimeMinutes(netIn, efficiencyPct, precipRateInHr) {
    const net = num(netIn);
    const eff = num(efficiencyPct);
    const pr = num(precipRateInHr);
    if (net === null || !(eff > 0) || !(pr > 0)) return null;
    return (net / (eff / 100) / pr) * 60;
  }
  // Planning estimate: a cycle should not apply water faster than the soil can take it in.
  function maxCycleMinutes(precipRateInHr, infiltrationInHr, override) {
    if (num(override) > 0) return num(override);
    const pr = num(precipRateInHr);
    const inf = num(infiltrationInHr);
    return pr > 0 && inf > 0 ? (inf / pr) * 60 : null;
  }
  function cycleSoak(runMin, precipRateInHr, infiltrationInHr, maxCycleOverride) {
    const run = num(runMin);
    if (!(run > 0)) return null;
    const mc = maxCycleMinutes(precipRateInHr, infiltrationInHr, maxCycleOverride);
    if (mc === null) return { maxCycle: null, cycles: 1, cycleMin: run };
    const cycles = Math.max(1, Math.ceil(run / mc - 1e-9));
    return { maxCycle: mc, cycles, cycleMin: run / cycles };
  }
  function zoneDerived(z, blends, kcTable) {
    const blend = findBlend(z.blend, blends);
    const kc = blend ? blendKc(blendComponents(blend), kcTable) : (kcTable[String(z.blend || '').trim().toLowerCase()] ?? null);
    const awIn = availableWater(z.awhc, z.root);
    const madIn = awIn !== null && num(z.mad) !== null ? (awIn * num(z.mad)) / 100 : null;
    return { kc, awIn, madIn, prFromFlow: precipRate(z.gpm, z.sqft), maxCycle: maxCycleMinutes(z.pr, z.infil, z.maxCycle) };
  }

  /* ---------- catch-can distribution uniformity ---------- */
  function distributionUniformity(depths) {
    const d = (depths || []).map(num).filter((v) => v !== null && v >= 0).sort((a, b) => a - b);
    if (d.length < 4) return null;
    const mean = d.reduce((a, b) => a + b, 0) / d.length;
    if (!(mean > 0)) return null;
    const n = Math.max(1, Math.round(d.length / 4));
    const lq = d.slice(0, n).reduce((a, b) => a + b, 0) / n;
    return { n: d.length, mean, lqMean: lq, du: (lq / mean) * 100, scheduleMultiplier: lq > 0 ? mean / lq : null };
  }
  function parseReadings(text) {
    return String(text || '').split(/[\s,;]+/).map(num).filter((v) => v !== null);
  }
  function canDepthIn(value, unit, canDiameterIn) {
    const v = num(value);
    if (v === null) return null;
    if (unit === 'mL') {
      const dia = num(canDiameterIn);
      if (!(dia > 0)) return null;
      const areaCm2 = Math.PI * Math.pow((dia * 2.54) / 2, 2);
      return v / areaCm2 / 2.54;
    }
    return v;
  }

  /* ---------- soil water balance (depletion model, simplified) ---------- */
  // days: [{date, et0, rain}] ascending. Irrigation is scheduled when depletion reaches MAD and refills the root zone.
  function waterBalance(days, p) {
    const awIn = num(p.awIn);
    const madIn = awIn !== null && num(p.madPct) !== null ? (awIn * num(p.madPct)) / 100 : null;
    const kc = num(p.kc);
    const rainEff = (num(p.rainEffPct) === null ? 100 : num(p.rainEffPct)) / 100;
    let dep = awIn !== null ? (awIn * (num(p.startDepletionPct) || 0)) / 100 : 0;
    const out = [];
    const events = [];
    const totals = { etc: 0, rain: 0, netIn: 0, grossIn: 0, minutes: 0, gallons: 0 };
    days.forEach((day) => {
      const etc = cropEt(day.et0, kc);
      const rain = Math.max(0, num(day.rain) || 0) * rainEff;
      if (etc !== null) { dep += etc; totals.etc += etc; }
      dep = Math.max(0, dep - rain);
      totals.rain += rain;
      let net = 0;
      let minutes = null;
      if (madIn !== null && madIn > 0 && dep + 1e-9 >= madIn) {
        net = dep;
        const gross = num(p.efficiencyPct) > 0 ? net / (num(p.efficiencyPct) / 100) : null;
        minutes = gross !== null ? runtimeMinutes(net, p.efficiencyPct, p.precipRateInHr) : null;
        const gal = gross !== null ? inchesToGallons(gross, p.areaSqFt) : null;
        events.push({ date: day.date, netIn: net, grossIn: gross, minutes, gallons: gal });
        totals.netIn += net;
        if (gross !== null) totals.grossIn += gross;
        if (minutes !== null) totals.minutes += minutes;
        if (gal !== null) totals.gallons += gal;
        dep = 0;
      }
      out.push({ date: day.date, source: day.source, et0: num(day.et0), etc, rain, depletion: dep, irrigationNetIn: net, minutes });
    });
    return { awIn, madIn, days: out, events, totals };
  }

  /* ---------- ET history, climatology and projection ---------- */
  function monthlyTotals(rows, kc) {
    const m = {};
    (rows || []).forEach((r) => {
      const d = normalizeDate(r.date);
      if (!d) return;
      const k = d.slice(0, 7);
      const o = m[k] || (m[k] = { month: k, days: 0, etDays: 0, et0: 0, rain: 0 });
      o.days++;
      if (num(r.et0) !== null) { o.et0 += num(r.et0); o.etDays++; }
      if (num(r.rain) !== null) o.rain += num(r.rain);
    });
    return Object.keys(m).sort().map((k) => Object.assign({}, m[k], { etc: num(kc) !== null ? m[k].et0 * num(kc) : null }));
  }
  const isForecastRow = (r) => /forecast/i.test(String((r && r.source) || ''));
  function dayOfYear(iso) {
    const m = +iso.slice(5, 7);
    const d = Math.min(+iso.slice(8, 10), m === 2 ? 28 : 31);
    return Math.round((Date.UTC(2001, m - 1, d) - Date.UTC(2001, 0, 1)) / 86400000);
  }
  // Average observed ET0 within +/- windowDays of the same calendar day, across all years in the table.
  function climatologyForDate(rows, iso, windowDays) {
    const w = windowDays === undefined ? 7 : windowDays;
    const target = dayOfYear(iso);
    let sum = 0;
    let n = 0;
    (rows || []).forEach((r) => {
      const d = normalizeDate(r.date);
      const e = num(r.et0);
      if (!d || e === null || isForecastRow(r)) return;
      let diff = Math.abs(dayOfYear(d) - target);
      diff = Math.min(diff, 365 - diff);
      if (diff <= w) { sum += e; n++; }
    });
    return n ? { et0: sum / n, n } : null;
  }
  function climatologyByMonth(rows) {
    const acc = {};
    (rows || []).forEach((r) => {
      const d = normalizeDate(r.date);
      const e = num(r.et0);
      if (!d || e === null || isForecastRow(r)) return;
      const mo = +d.slice(5, 7);
      const o = acc[mo] || (acc[mo] = { month: mo, sum: 0, days: 0, years: {} });
      o.sum += e;
      o.days++;
      o.years[d.slice(0, 4)] = 1;
    });
    return Object.keys(acc).map(Number).sort((a, b) => a - b).map((mo) => ({
      month: mo, avgDaily: acc[mo].sum / acc[mo].days, days: acc[mo].days, years: Object.keys(acc[mo].years).length
    }));
  }
  function projectEt(rows, startIso, nDays, windowDays) {
    const byDate = {};
    (rows || []).forEach((r) => { const d = normalizeDate(r.date); if (d) byDate[d] = r; });
    const out = [];
    for (let i = 0; i < nDays; i++) {
      const date = addDays(startIso, i);
      const r = byDate[date];
      if (r && num(r.et0) !== null) {
        out.push({ date, et0: num(r.et0), rain: num(r.rain) || 0, source: isForecastRow(r) ? 'Forecast' : 'Observed' });
      } else {
        const c = climatologyForDate(rows, date, windowDays);
        out.push(c ? { date, et0: c.et0, rain: 0, source: 'Climatology' } : { date, et0: null, rain: 0, source: 'No data' });
      }
    }
    return out;
  }

  /* ---------- National Weather Service: observed daily data and the gridpoint forecast ---------- */
  // Observed daily data comes from ACIS (NOAA Regional Climate Centers), the service behind the NWS NOWData pages.
  const ACIS_BASE = 'https://data.rcc-acis.org/StnData';
  const NWS_API = 'https://api.weather.gov';
  function acisUrl(o) {
    const sid = String(o.sid || '').trim();
    if (!/^[A-Za-z0-9]{3,20}$/.test(sid)) throw new Error('Enter a valid station ID.');
    const s = normalizeDate(o.start);
    const e = normalizeDate(o.end);
    if (!s || !e) throw new Error('Enter a valid start and end date.');
    return ACIS_BASE + '?sid=' + sid + '&sdate=' + s + '&edate=' + e + '&elems=maxt,mint,pcpn&meta=name&output=json';
  }
  // ACIS values are strings: "M" = missing, "T" = trace (counted as 0), "S" = part of a later accumulated total, and an "A" suffix marks an accumulated total.
  function acisValue(v, trace) {
    const s = String(v === null || v === undefined ? '' : v).trim();
    if (trace && /^T$/i.test(s)) return 0;
    const m = /^(-?\d+(?:\.\d+)?)A?$/i.exec(s);
    return m ? Number(m[1]) : null;
  }
  function parseAcisDaily(json, source, latDeg) {
    if (json && json.error) throw new Error('NWS climate service: ' + json.error);
    if (!json || !Array.isArray(json.data)) throw new Error('Unexpected response from the NWS climate service.');
    const rows = [];
    json.data.forEach((d) => {
      if (!Array.isArray(d)) return;
      const date = normalizeDate(d[0]);
      const hi = acisValue(d[1]);
      const lo = acisValue(d[2]);
      const rain = acisValue(d[3], true);
      if (!date || (hi === null && lo === null && rain === null)) return;
      const et = hargreavesEt0In(hi, lo, latDeg, date);
      rows.push({ date, et0: et === null ? '' : round(et, 3), rain: rain === null ? '' : round(rain, 2), tmax: hi === null ? '' : hi, tmin: lo === null ? '' : lo, source: et === null ? source : source + ' + Hargreaves ET0' });
    });
    return rows;
  }
  function nwsPointsUrl(lat, lon) {
    const a = num(lat);
    const b = num(lon);
    if (a === null || b === null || Math.abs(a) > 90 || Math.abs(b) > 180) throw new Error('The site latitude and longitude are not valid.');
    return NWS_API + '/points/' + round(a, 4) + ',' + round(b, 4);
  }
  // Only follow a forecast-grid link that points back to api.weather.gov.
  function nwsGridUrl(points) {
    const u = points && points.properties && points.properties.forecastGridData;
    if (typeof u !== 'string' || u.indexOf(NWS_API + '/gridpoints/') !== 0) throw new Error('The NWS did not return a forecast grid for this location.');
    return u;
  }
  // ISO 8601 duration (PT6H, P1D, P1DT12H) in hours.
  function isoDurationHours(s) {
    const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/.exec(String(s || '').trim());
    if (!m || (!m[1] && !m[2] && !m[3])) return null;
    return Number(m[1] || 0) * 24 + Number(m[2] || 0) + Number(m[3] || 0) / 60;
  }
  // NWS validTime, e.g. "2026-07-01T11:00:00+00:00/PT6H", as a start time (ms) and a length in hours.
  function nwsInterval(validTime) {
    const p = String(validTime || '').split('/');
    const start = Date.parse(p[0]);
    if (Number.isNaN(start) || p.length !== 2) return null;
    const hours = /^P/i.test(p[1]) ? isoDurationHours(p[1]) : (Date.parse(p[1]) - start) / 3600000;
    return hours > 0 ? { start, hours } : null;
  }
  const dateFormats = {};
  function localDateIso(ms, tz) {
    const zone = tz || 'America/Chicago';
    const f = dateFormats[zone] || (dateFormats[zone] = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }));
    const parts = {};
    f.formatToParts(new Date(ms)).forEach((x) => { parts[x.type] = x.value; });
    return parts.year + '-' + parts.month + '-' + parts.day;
  }
  // Daily forecast rows from /gridpoints raw data: high and low go to the local date at the middle of their period; rain (QPF) is spread evenly over each period's hours.
  function parseNwsGrid(json, o) {
    const p = json && json.properties;
    if (!p || !p.maxTemperature || !p.minTemperature) throw new Error('Unexpected response from the NWS forecast.');
    const tz = o.tz || 'America/Chicago';
    const toF = (v, uom) => (/degF$/i.test(uom || '') ? v : (v * 9) / 5 + 32);
    const toIn = (v, uom) => (/(^|:)in$/i.test(uom || '') ? v : v / MM_PER_IN);
    const days = {};
    const day = (d) => (days[d] = days[d] || { hi: null, lo: null, qpf: 0, qpfHours: 0 });
    const temps = (layer, key) => ((layer && layer.values) || []).forEach((v) => {
      const iv = nwsInterval(v && v.validTime);
      const x = num(v && v.value);
      if (iv && x !== null) day(localDateIso(iv.start + iv.hours * 1800000, tz))[key] = toF(x, layer.uom);
    });
    temps(p.maxTemperature, 'hi');
    temps(p.minTemperature, 'lo');
    const q = p.quantitativePrecipitation;
    ((q && q.values) || []).forEach((v) => {
      const iv = nwsInterval(v && v.validTime);
      const x = num(v && v.value);
      if (!iv || x === null) return;
      const n = Math.max(1, Math.round(iv.hours));
      for (let h = 0; h < n; h++) {
        const d = day(localDateIso(iv.start + h * 3600000 + 1800000, tz));
        d.qpf += toIn(x, q.uom) / n;
        d.qpfHours++;
      }
    });
    const rows = [];
    Object.keys(days).sort().forEach((d) => {
      const x = days[d];
      if ((o.today && d < o.today) || x.hi === null || x.lo === null) return;
      const hi = Math.round(x.hi);
      const lo = Math.round(x.lo);
      const et = hargreavesEt0In(hi, lo, o.lat, d);
      rows.push({ date: d, et0: et === null ? '' : round(et, 3), rain: x.qpfHours ? round(x.qpf, 2) : '', tmax: hi, tmin: lo, source: et === null ? o.source : o.source + ' + Hargreaves ET0' });
    });
    return rows;
  }

  /* ---------- local NOAA observations (NCEI GHCN-Daily) and temperature-based ET0 ---------- */
  const NCEI_BASE = 'https://www.ncei.noaa.gov/access/services/data/v1';
  function julianDay(iso) {
    const y = +iso.slice(0, 4);
    return Math.round((Date.UTC(y, +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - Date.UTC(y, 0, 1)) / 86400000) + 1;
  }
  // FAO-56 equation 21: extraterrestrial radiation Ra in MJ m-2 day-1 for a latitude and day of the year (1-365).
  function extraterrestrialRadiation(latDeg, doy) {
    const phi = (latDeg * Math.PI) / 180;
    const dr = 1 + 0.033 * Math.cos(((2 * Math.PI) / 365) * doy);
    const delta = 0.409 * Math.sin(((2 * Math.PI) / 365) * doy - 1.39);
    const ws = Math.acos(Math.min(1, Math.max(-1, -Math.tan(phi) * Math.tan(delta))));
    return ((24 * 60) / Math.PI) * 0.082 * dr * (ws * Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.sin(ws));
  }
  // Hargreaves-Samani (FAO-56 equation 52): ET0 estimated from daily high/low only. Returns inches/day, or null if the inputs cannot be used.
  function hargreavesEt0In(tmaxF, tminF, latDeg, iso) {
    const hi = num(tmaxF);
    const lo = num(tminF);
    const lat = num(latDeg);
    const d = normalizeDate(iso);
    if (hi === null || lo === null || lat === null || !d || hi < lo) return null;
    const tmax = ((hi - 32) * 5) / 9;
    const tmin = ((lo - 32) * 5) / 9;
    const raMm = extraterrestrialRadiation(lat, julianDay(d)) * 0.408; // MJ m-2 day-1 to mm/day of evaporation
    const et = 0.0023 * raMm * ((tmax + tmin) / 2 + 17.8) * Math.sqrt(tmax - tmin);
    return Math.max(0, et) / MM_PER_IN;
  }
  function nceiUrl(o) {
    const station = String(o.station || '').trim().replace(/^GHCND:/i, '');
    if (!/^[A-Za-z0-9]{6,20}$/.test(station)) throw new Error('Enter a valid NOAA station ID (for example USW00003928).');
    const s = normalizeDate(o.start);
    const e = normalizeDate(o.end);
    if (!s || !e) throw new Error('Enter a valid start and end date.');
    return NCEI_BASE + '?dataset=daily-summaries&stations=' + station + '&startDate=' + s + '&endDate=' + e +
      '&dataTypes=' + encodeURIComponent('PRCP,TMAX,TMIN') + '&format=json&units=standard';
  }
  // GHCN-Daily with units=standard: PRCP in inches, TMAX/TMIN in degrees F. Missing values are simply absent.
  function parseNceiDaily(json, source, latDeg) {
    if (!Array.isArray(json)) throw new Error('Unexpected response from NOAA.');
    const rows = [];
    json.forEach((r) => {
      const date = normalizeDate(r && r.DATE);
      const hi = num(r && r.TMAX);
      const lo = num(r && r.TMIN);
      const rain = num(r && r.PRCP);
      if (!date || (hi === null && lo === null && rain === null)) return;
      const et = hargreavesEt0In(hi, lo, latDeg, date);
      rows.push({ date, et0: et === null ? '' : round(et, 3), rain: rain === null ? '' : round(rain, 2), tmax: hi === null ? '' : hi, tmin: lo === null ? '' : lo, source: et === null ? source : source + ' + Hargreaves ET0' });
    });
    return rows;
  }

  /* ---------- GPM calculator (same arithmetic as the Wind Surge GPM Log workbook) ---------- */
  const GAL_PER_FT3_WORKBOOK = 7.4805194805;
  // Daily use = (Actual GPM, or Design GPM when Actual is blank) x scheduled minutes. A typed 0 is used as 0.
  function gpmUse(row, daysPerMonth) {
    const design = num(row && row.design);
    const actual = num(row && row.actual);
    const run = num(row && row.run);
    const days = num(daysPerMonth);
    const gpm = actual !== null ? actual : design;
    const basis = actual !== null ? 'Actual' : design !== null ? 'Design' : '';
    if (gpm === null || run === null) return { gpm, basis, daily: null, monthly: null };
    return { gpm, basis, daily: gpm * run, monthly: days === null ? null : gpm * run * days };
  }
  function gpmSystem(rows, daysPerMonth) {
    const days = num(daysPerMonth);
    let minutes = 0;
    let daily = 0;
    let used = 0;
    (rows || []).forEach((r) => {
      const u = gpmUse(r, days);
      if (u.daily === null) return;
      minutes += num(r.run) || 0;
      daily += u.daily;
      used++;
    });
    return { zones: used, minutesPerDay: minutes, daily, monthlyMinutes: days === null ? null : minutes * days, monthly: days === null ? null : daily * days };
  }
  // Meter volume to flow: volume x gallons-per-unit / elapsed minutes.
  function meterFlowGpm(volume, unit, minutes) {
    const v = num(volume);
    const m = num(minutes);
    const per = { gal: 1, ft3: GAL_PER_FT3_WORKBOOK, ccf: GAL_PER_FT3_WORKBOOK * 100 }[unit];
    if (v === null || m === null || !(m > 0) || !per) return null;
    return (v * per) / m;
  }

  /* ---------- moisture readings ---------- */
  function stats(values) {
    const v = (values || []).map(num).filter((x) => x !== null);
    if (!v.length) return null;
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    const sd = v.length > 1 ? Math.sqrt(v.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (v.length - 1)) : 0;
    return { n: v.length, mean, min: Math.min.apply(null, v), max: Math.max.apply(null, v), sd };
  }
  function targetStatus(value, lower, upper) {
    const v = num(value);
    const lo = num(lower);
    const hi = num(upper);
    if (v === null) return '';
    if (lo === null && hi === null) return 'No target set';
    if (lo !== null && v < lo) return 'Below lower limit';
    if (hi !== null && v > hi) return 'Above upper limit';
    return 'In range';
  }

  /* ---------- water meter and budget ---------- */
  function meterUsage(rows, galPerUnit) {
    const groups = {};
    (rows || []).forEach((r, i) => {
      const read = num(r.read);
      const date = normalizeDate(r.date);
      if (read === null || !date) return;
      const poc = String(r.poc || '').trim() || '(default)';
      (groups[poc] = groups[poc] || []).push({ id: r._id, date, read, i });
    });
    const out = {};
    const mult = num(galPerUnit) === null ? 1 : num(galPerUnit);
    Object.keys(groups).forEach((poc) => {
      const g = groups[poc].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.i - b.i));
      for (let k = 1; k < g.length; k++) {
        const delta = g[k].read - g[k - 1].read;
        const days = daysBetween(g[k - 1].date, g[k].date);
        out[g[k].id] = delta < 0
          ? { flag: 'Read is lower than the previous read – rollover or typo?', days, from: g[k - 1].date, to: g[k].date }
          : { gal: delta * mult, days, galPerDay: days > 0 ? (delta * mult) / days : null, from: g[k - 1].date, to: g[k].date };
      }
    });
    return out;
  }
  // Spreads each read-to-read usage evenly over the days between the reads.
  function allocateUsageByMonth(usage) {
    const m = {};
    Object.keys(usage || {}).forEach((id) => {
      const u = usage[id];
      if (u.gal === undefined) return;
      if (u.days <= 0) { m[u.to.slice(0, 7)] = (m[u.to.slice(0, 7)] || 0) + u.gal; return; }
      for (let i = 0; i < u.days; i++) {
        const k = addDays(u.from, i).slice(0, 7);
        m[k] = (m[k] || 0) + u.gal / u.days;
      }
    });
    return m;
  }
  // Planning estimate: monthly crop ET less effective rain, divided by system efficiency, over the irrigated area.
  function monthlyDemandGal(zones, blends, kcTable, etRows, monthKey, rainEffPct) {
    const days = (etRows || []).filter((r) => normalizeDate(r.date).slice(0, 7) === monthKey);
    const et0 = days.reduce((a, r) => a + (num(r.et0) || 0), 0);
    const rain = days.reduce((a, r) => a + (num(r.rain) || 0), 0);
    const eff = (num(rainEffPct) === null ? 100 : num(rainEffPct)) / 100;
    let gal = 0;
    let zonesUsed = 0;
    (zones || []).forEach((z) => {
      const kc = zoneDerived(z, blends, kcTable).kc;
      if (kc === null || !(num(z.sqft) > 0) || !(num(z.eff) > 0)) return;
      const net = Math.max(0, et0 * kc - rain * eff);
      gal += inchesToGallons(net / (num(z.eff) / 100), z.sqft);
      zonesUsed++;
    });
    return { gal, et0, rain, etDays: days.filter((r) => num(r.et0) !== null).length, zonesUsed };
  }

  // Fixed reference date for the whole irrigation system (site owner: installed 01/01/2020).
  const INSTALL_DATE = '2020-01-01';
  const ICV_SIZE = '2"';

  // Equipment-register rows built from the Atlas GeoJSON. Valve size comes from the site owner (2 in. for every ICV); the Atlas size field is quoted in the note when it differs.
  function icvNote(atlas) {
    return atlas && atlas !== ICV_SIZE ? 'Size ' + ICV_SIZE + ' per the site owner. The Atlas size field lists ' + atlas + '.' : 'Size ' + ICV_SIZE + ' per the site owner; matches the Atlas size field.';
  }
  function atlasEquipment(heads, components) {
    const props = (fc) => ((fc && fc.features) || []).map((f) => Object.assign({}, f.properties, { _c: f.geometry && f.geometry.coordinates }));
    const where = (c) => (c && c.length >= 2 ? 'Atlas ' + Number(c[1]).toFixed(6) + ', ' + Number(c[0]).toFixed(6) : '');
    const zoneNo = (s) => { const m = /(\d+)/.exec(s || ''); return m ? Number(m[1]) : 0; };
    const rows = [];
    const comps = props(components);
    comps.filter((p) => p['System Data'] === 'Controller').forEach((p) => rows.push({
      item: 'Hunter ACC2 controller', type: 'Controller', qty: 1, make: 'Hunter ACC2', location: where(p._c), condition: 'Unknown',
      notes: 'Position from the Atlas map. Cabinet, power and communication details: Need Verified.'
    }));
    comps.filter((p) => /ICV/i.test(p.Component || '')).sort((a, b) => zoneNo(a['System Data']) - zoneNo(b['System Data'])).forEach((p) => {
      const atlas = String(p.Size || '').trim();
      rows.push({
        item: 'ICV – ' + p['System Data'], type: 'Zone valve', zone: p['System Data'], qty: 1, size: ICV_SIZE, make: 'Hunter ICV', location: where(p._c), condition: 'Unknown',
        notes: icvNote(atlas)
      });
    });
    const grouped = (test, build) => {
      const list = comps.filter((p) => test(p.Component || ''));
      if (list.length) rows.push(build(list));
    };
    grouped((n) => /HQ-5RC/i.test(n), (l) => ({ item: 'Hunter HQ-5RC quick couplers', type: 'Quick coupler', qty: l.length, size: String(l[0].Size || ''), make: 'Hunter HQ-5RC', location: 'Field – see Atlas map', condition: 'Unknown', notes: l.length + ' points mapped in Atlas.' }));
    grouped((n) => /gate valve/i.test(n), (l) => ({ item: 'Manual gate valves', type: 'Gate valve', qty: l.length, location: 'Field – see Atlas map', condition: 'Unknown', notes: l.length + ' points mapped in Atlas. Which lines each one isolates: Need Verified.' }));
    const byZone = {};
    props(heads).forEach((p) => {
      const z = p['Zone Number'] || 'Unassigned';
      const t = String(p['Head Type'] || '').replace(/^\s+/, '').replace(/^(Turf Rotor Head|Infield Skin Rotor Head)\s+(High Speed\s+)?(Adjustable Arc\s+)?/i, '').trim();
      (byZone[z] = byZone[z] || {})[t] = (byZone[z][t] || 0) + 1;
    });
    Object.keys(byZone).sort((a, b) => zoneNo(a) - zoneNo(b)).forEach((z) => {
      const types = byZone[z];
      const qty = Object.keys(types).reduce((s, k) => s + types[k], 0);
      const model = Object.keys(types).map((k) => k.replace(/\s+-\s+.*$/, '')).filter((v, i, a) => a.indexOf(v) === i).join('; ');
      rows.push({
        item: 'Heads – ' + z, type: 'Sprinkler heads', zone: z, qty, make: model, location: 'Field – see Atlas map', condition: 'Unknown',
        notes: Object.keys(types).map((k) => types[k] + ' × ' + k).join('; ')
      });
    });
    const zones = rows.filter((r) => r.type === 'Zone valve').map((r) => r.zone).filter((z, i, a) => z && a.indexOf(z) === i).length || Object.keys(byZone).filter((z) => z !== 'Unassigned').length;
    rows.push({ item: 'Hunter ICD-100 decoders', type: 'Decoder', qty: zones || '', make: 'Hunter ICD-100', condition: 'Unknown', notes: 'One decoder per zone (' + zones + ' zones), per the site owner. Decoder addresses and box locations: Need Verified.' });
    rows.push({ item: BACKFLOW_ITEM, type: 'Backflow preventer', condition: 'Unknown', notes: 'Owned by the ball club, on the City of Wichita water supply. Testing is the responsibility of the club’s designated responsible party and is certified with the City of Wichita under the Cross Connection Permit. Keep each test certificate and the next due date in Records → Site documents. Make, model, size and location: Need Verified.' });
    rows.push({ item: 'City water meter', type: 'Water meter', condition: 'Unknown', notes: 'City water supply. Meter number, location and units (gal, ft³ or CCF): Need Verified. Record readings on Water Audits.' });
    return rows;
  }

  // Backside updates: when the Atlas data in the repository changes, bump this so every browser re-syncs its register once.
  const ATLAS_DATA_VERSION = 2;
  const BACKFLOW_ITEM = 'Backflow preventer (club-owned)';
  const RENAMED_ITEMS = { 'Municipal backflow assembly': BACKFLOW_ITEM };
  const OLD_AUTO_NOTES = [
    'Stated by the site owner. No decoder points are in the Atlas data, so the quantity, addresses and box locations are Need Verified.',
    'City water system with a municipal backflow. Owner, tester, make, model, location and test due date: Need Verified. Do not adjust or drain it unless the responsible party is confirmed.'
  ];
  const SYNCED_FIELDS = ['type', 'zone', 'qty', 'size', 'make', 'location'];
  // Brings a saved register in line with the repository data. Atlas-managed fields are updated; serial, service dates, condition and any notes the crew wrote are kept.
  // lastNotes maps item -> the note written by the previous sync, so an untouched auto note can be replaced. Changes rows in place.
  function syncEquipment(rows, fresh, lastNotes) {
    const out = { added: 0, updated: 0 };
    const prev = lastNotes || {};
    rows.forEach((r) => {
      const to = RENAMED_ITEMS[r.item];
      if (to && !rows.some((x) => x.item === to)) r.item = to;
    });
    fresh.forEach((f) => {
      const r = rows.find((x) => x.item === f.item);
      if (!r) { rows.push(Object.assign({}, f)); out.added++; return; }
      let changed = false;
      SYNCED_FIELDS.forEach((k) => {
        if (f[k] === undefined || f[k] === '' || String(r[k] === undefined || r[k] === null ? '' : r[k]) === String(f[k])) return;
        r[k] = f[k];
        changed = true;
      });
      const note = String(r.notes || '').trim();
      if (f.notes && note !== f.notes && (!note || note === prev[f.item] || OLD_AUTO_NOTES.indexOf(note) >= 0)) { r.notes = f.notes; changed = true; }
      if (changed) out.updated++;
    });
    return out;
  }

  // One-time fix for registers saved before the valve size was set to 2": returns the number of rows changed.
  function migrateIcvSize(rows) {
    let n = 0;
    (rows || []).forEach((r) => {
      if (r.type !== 'Zone valve' || r.make !== 'Hunter ICV' || String(r.size || '').trim() !== '1.5"') return;
      r.size = ICV_SIZE;
      const note = String(r.notes || '');
      const m = /^Atlas size field says ([^;]+);/.exec(note);
      if (m) r.notes = icvNote(m[1].trim());
      else if (/^Size matches the Atlas size field/.test(note)) r.notes = icvNote('1.5"');
      n++;
    });
    return n;
  }

  return {
    GAL_PER_IN_FT2, INSTALL_DATE, ICV_SIZE, migrateIcvSize, ATLAS_DATA_VERSION, BACKFLOW_ITEM, syncEquipment,
    num, round, todayIso, normalizeDate, addDays, daysBetween, daysInMonth,
    csvCell, toCsv, parseCsv, csvToObjects, normalizeTime, splitDateTime, parseMoistureFile, moistureKey, dedupeMoisture, distanceM, locationCheck,
    DEFAULT_SPECIES, kcTableFrom, blendComponents, blendPctTotal, blendKc, findBlend, zoneDerived,
    cropEt, gallonsToInches, inchesToGallons, precipRate, availableWater, runtimeMinutes, maxCycleMinutes, cycleSoak,
    distributionUniformity, parseReadings, canDepthIn, waterBalance,
    monthlyTotals, isForecastRow, climatologyForDate, climatologyByMonth, projectEt,
    acisUrl, parseAcisDaily, nwsPointsUrl, nwsGridUrl, isoDurationHours, localDateIso, parseNwsGrid,
    extraterrestrialRadiation, julianDay, hargreavesEt0In, nceiUrl, parseNceiDaily,
    gpmUse, gpmSystem, meterFlowGpm, atlasEquipment, stats, targetStatus, meterUsage, allocateUsageByMonth, monthlyDemandGal
  };
});
