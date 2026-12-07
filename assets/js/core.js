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
  function parseCsv(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    const delim = detectDelimiter(text.split(/\r\n|\n|\r/, 1)[0] || '');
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
    const editable = columns.filter((c) => !c.computed);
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

  /* ---------- soil water balance (WeatherTRAK-style depletion model, simplified) ---------- */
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

  /* ---------- Open-Meteo ---------- */
  const OM_DAILY = 'et0_fao_evapotranspiration,precipitation_sum,temperature_2m_max,temperature_2m_min';
  function openMeteoUrl(o) {
    const lat = num(o.lat);
    const lon = num(o.lon);
    if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) throw new Error('Enter a valid latitude and longitude.');
    const q = [
      'latitude=' + lat,
      'longitude=' + lon,
      'daily=' + OM_DAILY,
      'timezone=' + encodeURIComponent(o.timezone || 'America/Chicago'),
      'precipitation_unit=inch',
      'temperature_unit=fahrenheit'
    ];
    if (o.mode === 'archive') {
      if (!normalizeDate(o.start) || !normalizeDate(o.end)) throw new Error('Enter a valid start and end date.');
      q.push('start_date=' + normalizeDate(o.start), 'end_date=' + normalizeDate(o.end));
      return 'https://archive-api.open-meteo.com/v1/archive?' + q.join('&');
    }
    q.push('past_days=' + Math.min(92, Math.max(0, o.pastDays || 0)), 'forecast_days=' + Math.min(16, Math.max(1, o.forecastDays || 16)));
    return 'https://api.open-meteo.com/v1/forecast?' + q.join('&');
  }
  // Open-Meteo reports ET0 in mm; precipitation and temperature follow the unit parameters in the URL.
  function parseOpenMeteoDaily(json, source, todayStr) {
    const d = json && json.daily;
    if (!d || !Array.isArray(d.time)) throw new Error('Unexpected response from Open-Meteo.');
    const units = (json && json.daily_units) || {};
    const etScale = /in/i.test(units.et0_fao_evapotranspiration || 'mm') ? 1 : 1 / MM_PER_IN;
    const rows = [];
    d.time.forEach((t, i) => {
      const et = num((d.et0_fao_evapotranspiration || [])[i]);
      if (et === null) return;
      const date = normalizeDate(t);
      rows.push({
        date,
        et0: round(et * etScale, 3),
        rain: round((d.precipitation_sum || [])[i], 2),
        tmax: round((d.temperature_2m_max || [])[i], 0),
        tmin: round((d.temperature_2m_min || [])[i], 0),
        source: todayStr && date > todayStr ? source + ' forecast' : source
      });
    });
    return rows;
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
    return { gal, et0, rain, etDays: days.length, zonesUsed };
  }

  return {
    GAL_PER_IN_FT2, num, round, todayIso, normalizeDate, addDays, daysBetween, daysInMonth,
    csvCell, toCsv, parseCsv, csvToObjects,
    DEFAULT_SPECIES, kcTableFrom, blendComponents, blendPctTotal, blendKc, findBlend, zoneDerived,
    cropEt, gallonsToInches, inchesToGallons, precipRate, availableWater, runtimeMinutes, maxCycleMinutes, cycleSoak,
    distributionUniformity, parseReadings, canDepthIn, waterBalance,
    monthlyTotals, isForecastRow, climatologyForDate, climatologyByMonth, projectEt,
    openMeteoUrl, parseOpenMeteoDaily, stats, targetStatus, meterUsage, allocateUsageByMonth, monthlyDemandGal
  };
});
