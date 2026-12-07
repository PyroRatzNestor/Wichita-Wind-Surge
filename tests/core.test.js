const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../assets/js/core.js');

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} !~ ${b}`);

test('CSV round-trips quotes, commas, newlines and guards formula-like text', () => {
  const csv = C.toCsv(['Note', 'Val'], [['a "q", b\nline2', 1.5], ['=SUM(A1)', -2], [null, true]]);
  const parsed = C.parseCsv(csv);
  assert.deepEqual(parsed[0], ['Note', 'Val']);
  assert.equal(parsed[1][0], 'a "q", b\nline2');
  assert.equal(parsed[2][0], "'=SUM(A1)");
  assert.equal(parsed[2][1], '-2');
  assert.equal(parsed[3][1], 'Yes');
});

test('parseCsv handles BOM, CRLF, semicolons and blank lines', () => {
  assert.deepEqual(C.parseCsv('\uFEFFa;b\r\n1;2\r\n\r\n'), [['a', 'b'], ['1', '2']]);
});

test('csvToObjects maps by label/alias, normalises dates and ignores computed columns', () => {
  const cols = [
    { key: 'date', label: 'Date', type: 'date' },
    { key: 'et0', label: 'ET0 (in)', type: 'number', aliases: ['eto'] },
    { key: 'avg', label: 'Avg', computed: true }
  ];
  const r = C.csvToObjects('Date,ETo,Avg,Extra\n6/5/2026,0.25,9,x\n', cols);
  assert.deepEqual(r.rows, [{ date: '2026-06-05', et0: 0.25 }]);
  assert.deepEqual(r.unmatched, ['Avg', 'Extra']);
});

test('normalizeDate rejects impossible dates', () => {
  assert.equal(C.normalizeDate('2026-02-30'), '');
  assert.equal(C.normalizeDate('2/28/26'), '2026-02-28');
});

test('blend Kc is a normalised weighted average of species', () => {
  const kc = C.kcTableFrom([{ species: 'Kentucky bluegrass', kc: 0.8 }, { species: 'Bermudagrass', kc: 0.6 }]);
  close(C.blendKc([{ species: 'Kentucky bluegrass', pct: 70 }, { species: 'Bermudagrass', pct: 30 }], kc), 0.74);
  close(C.blendKc([{ species: 'Kentucky bluegrass', pct: 7 }, { species: 'Bermudagrass', pct: 3 }], kc), 0.74);
  assert.equal(C.blendKc([{ species: 'Unknown', pct: 100 }], kc), null);
});

test('irrigation unit math', () => {
  close(C.inchesToGallons(1, 1000), 623.377, 0.01);
  close(C.gallonsToInches(C.inchesToGallons(0.5, 4000), 4000), 0.5);
  close(C.precipRate(10, 1925), 0.5, 1e-3); // 96.25 x 10 / 1925
  close(C.runtimeMinutes(0.3, 75, 0.5), 48);
  assert.equal(C.runtimeMinutes(0.3, 0, 0.5), null);
});

test('cycle and soak splits run time by infiltration vs precipitation rate', () => {
  const r = C.cycleSoak(60, 1.0, 0.25);
  close(r.maxCycle, 15);
  assert.equal(r.cycles, 4);
  close(r.cycleMin, 15);
  assert.equal(C.cycleSoak(10, 0.5, 1.0).cycles, 1);
  assert.equal(C.cycleSoak(60, 1, 0.25, 20).cycles, 3);
});

test('distribution uniformity uses the lowest quarter average', () => {
  const du = C.distributionUniformity([0.2, 0.3, 0.4, 0.4, 0.5, 0.5, 0.6, 0.6]);
  close(du.mean, 0.4375);
  close(du.lqMean, 0.25);
  close(du.du, 57.142857, 1e-4);
  assert.equal(C.distributionUniformity([0.1, 0.2, 0.3]), null);
  close(C.canDepthIn(100, 'mL', 4), 100 / (Math.PI * Math.pow(4 * 2.54 / 2, 2)) / 2.54);
});

test('water balance irrigates when depletion reaches MAD and sizes the run', () => {
  const days = [1, 2, 3, 4].map((i) => ({ date: '2026-07-0' + i, et0: 0.2, rain: 0 }));
  const r = C.waterBalance(days, { kc: 0.75, awIn: 0.6, madPct: 50, efficiencyPct: 75, precipRateInHr: 0.5, areaSqFt: 1000 });
  assert.deepEqual(r.events.map((e) => e.date), ['2026-07-02', '2026-07-04']);
  close(r.events[0].netIn, 0.3);
  close(r.events[0].minutes, 48);
  close(r.events[0].gallons, C.inchesToGallons(0.4, 1000));
});

test('water balance lets rain offset depletion (with effective-rain factor)', () => {
  const days = [{ date: 'a', et0: 0.4, rain: 0 }, { date: 'b', et0: 0.0, rain: 0.2 }];
  const r = C.waterBalance(days, { kc: 1, awIn: 1, madPct: 50, rainEffPct: 50, efficiencyPct: 100, precipRateInHr: 1 });
  close(r.days[1].depletion, 0.3);
  assert.equal(r.events.length, 0);
});

test('meter usage is per point of connection, flags lower reads and allocates across months', () => {
  const rows = [
    { _id: 'a', date: '2026-06-28', poc: 'Main', read: 100 },
    { _id: 'b', date: '2026-07-02', poc: 'Main', read: 140 },
    { _id: 'c', date: '2026-07-05', poc: 'Main', read: 130 },
    { _id: 'd', date: '2026-07-01', poc: 'Other', read: 5 }
  ];
  const u = C.meterUsage(rows, 10);
  close(u.b.gal, 400);
  assert.equal(u.b.days, 4);
  assert.match(u.c.flag, /lower/);
  const m = C.allocateUsageByMonth(u);
  close(m['2026-06'], 300); // 28th, 29th, 30th
  close(m['2026-07'], 100); // 1st
});

test('Open-Meteo parsing converts mm to inches and tags forecast days', () => {
  const rows = C.parseOpenMeteoDaily({
    daily_units: { et0_fao_evapotranspiration: 'mm' },
    daily: { time: ['2026-07-01', '2026-07-02', '2026-07-03'], et0_fao_evapotranspiration: [5.08, 7.62, null], precipitation_sum: [0, 0.1, 0], temperature_2m_max: [90.4, 95, 1], temperature_2m_min: [70, 71, 2] }
  }, 'Open-Meteo', '2026-07-01');
  assert.equal(rows.length, 2);
  assert.equal(rows[0].et0, 0.2);
  assert.equal(rows[1].et0, 0.3);
  assert.equal(rows[0].source, 'Open-Meteo');
  assert.equal(rows[1].source, 'Open-Meteo forecast');
  assert.throws(() => C.parseOpenMeteoDaily({}, 'x'));
});

test('Open-Meteo URL validates coordinates and dates', () => {
  const u = C.openMeteoUrl({ mode: 'archive', lat: 37.6814, lon: -97.3458, start: '2025-01-01', end: '2025-01-31' });
  assert.match(u, /^https:\/\/archive-api\.open-meteo\.com\/v1\/archive\?latitude=37\.6814&longitude=-97\.3458&/);
  assert.match(u, /start_date=2025-01-01&end_date=2025-01-31/);
  assert.throws(() => C.openMeteoUrl({ mode: 'archive', lat: 200, lon: 0, start: '2025-01-01', end: '2025-01-02' }));
  assert.match(C.openMeteoUrl({ mode: 'forecast', lat: 1, lon: 1, pastDays: 400, forecastDays: 99 }), /past_days=92&forecast_days=16/);
});

test('projection prefers observed/forecast rows and falls back to climatology', () => {
  const rows = [
    { date: '2024-07-10', et0: 0.3, source: 'Open-Meteo' },
    { date: '2025-07-12', et0: 0.2, source: 'Open-Meteo' },
    { date: '2026-07-11', et0: 0.28, source: 'Open-Meteo forecast', rain: 0.1 }
  ];
  const p = C.projectEt(rows, '2026-07-11', 2);
  assert.equal(p[0].source, 'Forecast');
  assert.equal(p[0].rain, 0.1);
  assert.equal(p[1].source, 'Climatology');
  close(p[1].et0, 0.25);
  assert.equal(C.projectEt([], '2026-07-11', 1)[0].source, 'No data');
  assert.equal(C.climatologyByMonth(rows)[0].years, 2);
});

test('monthly demand estimate nets rain and uses each zone blend Kc and efficiency', () => {
  const kc = C.kcTableFrom([{ species: 'Kentucky bluegrass', kc: 0.8 }]);
  const blends = [{ name: 'Infield mix', sp1: 'Kentucky bluegrass', pct1: 100 }];
  const zones = [{ blend: 'Infield mix', sqft: 1000, eff: 80 }, { blend: 'nope', sqft: 500, eff: 80 }];
  const et = [{ date: '2026-07-01', et0: 0.3, rain: 0 }, { date: '2026-07-02', et0: 0.3, rain: 0.1 }];
  const d = C.monthlyDemandGal(zones, blends, kc, et, '2026-07', 100);
  assert.equal(d.zonesUsed, 1);
  close(d.gal, C.inchesToGallons((0.6 * 0.8 - 0.1) / 0.8, 1000));
});

test('targetStatus and stats', () => {
  assert.equal(C.targetStatus(12, 15, 30), 'Below lower limit');
  assert.equal(C.targetStatus(35, 15, 30), 'Above upper limit');
  assert.equal(C.targetStatus(20, 15, 30), 'In range');
  assert.equal(C.targetStatus(20, '', ''), 'No target set');
  close(C.stats([10, 20, 30]).sd, 10);
});

test('Ra matches FAO-56 Example 8 and Hargreaves ET0 is plausible for Wichita', () => {
  close(C.extraterrestrialRadiation(-20, C.julianDay('2001-09-03')), 32.2, 0.1);
  const july = C.hargreavesEt0In(95, 72, 37.68, '2026-07-15');
  assert.ok(july > 0.2 && july < 0.3, `July ET0 ${july}`);
  assert.ok(C.hargreavesEt0In(40, 25, 37.68, '2026-01-15') < 0.06);
  assert.equal(C.hargreavesEt0In(60, 70, 37.68, '2026-07-15'), null);
  assert.equal(C.hargreavesEt0In('', 70, 37.68, '2026-07-15'), null);
});

test('NOAA request URL and GHCN-Daily response parsing', () => {
  const url = C.nceiUrl({ station: 'GHCND:USW00003928', start: '2026-06-01', end: '6/30/2026' });
  assert.ok(url.startsWith('https://www.ncei.noaa.gov/access/services/data/v1?dataset=daily-summaries&stations=USW00003928&startDate=2026-06-01&endDate=2026-06-30'));
  assert.ok(url.endsWith('&format=json&units=standard'));
  assert.throws(() => C.nceiUrl({ station: 'x y', start: '2026-06-01', end: '2026-06-30' }));
  const rows = C.parseNceiDaily([
    { DATE: '2026-07-01', PRCP: '0.25', TMAX: '93', TMIN: '72' },
    { DATE: '2026-07-02', PRCP: '0.00' },
    { STATION: 'x' }
  ], 'NOAA KICT', 37.68);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].rain, 0.25);
  assert.equal(rows[0].tmax, 93);
  assert.ok(rows[0].et0 > 0.2 && rows[0].et0 < 0.3);
  assert.equal(rows[0].source, 'NOAA KICT + Hargreaves ET0');
  assert.equal(rows[1].et0, '');
  assert.equal(rows[1].source, 'NOAA KICT');
  assert.throws(() => C.parseNceiDaily({ error: 1 }, 'NOAA', 37.68));
});

test('GPM calculator reproduces the Wind Surge workbook figures', () => {
  const z1 = C.gpmUse({ design: 13.47, run: 47 }, 4);
  close(z1.daily, 633.09);
  close(z1.monthly, 2532.36);
  assert.equal(z1.basis, 'Design');
  assert.equal(C.gpmUse({ design: 13.47, actual: 0, run: 47 }, 4).daily, 0);
  assert.equal(C.gpmUse({ design: 13.47, actual: 12, run: 47 }, 4).basis, 'Actual');
  assert.equal(C.gpmUse({ design: 13.47 }, 4).daily, null);
  const sys = C.gpmSystem([{ design: 13.47, run: 47 }, { design: 7.48, run: 62 }, { design: 15.71, run: 40 }, { design: 0, run: 0 }, {}], 4);
  assert.equal(sys.minutesPerDay, 149);
  close(sys.daily, 1725.25);
  close(sys.monthly, 6901);
  assert.equal(sys.monthlyMinutes, 596);
  close(C.meterFlowGpm(10, 'ft3', 5), 14.961038961);
  close(C.meterFlowGpm(1, 'ccf', 50), 14.961038961);
  assert.equal(C.meterFlowGpm(10, 'ft3', 0), null);
});

test('Atlas equipment rows come from the real GeoJSON files', () => {
  const fs = require('node:fs');
  const read = (n) => JSON.parse(fs.readFileSync(__dirname + '/../assets/site-data/' + n + '.geojson', 'utf8'));
  const rows = C.atlasEquipment(read('heads'), read('components'));
  const of = (t) => rows.filter((r) => r.type === t);
  assert.equal(of('Controller').length, 1);
  assert.equal(of('Controller')[0].make, 'Hunter ACC2');
  assert.equal(of('Zone valve').length, 15);
  assert.equal(of('Zone valve').filter((r) => /Atlas size field says 2"/.test(r.notes)).length, 10);
  assert.ok(of('Zone valve').every((r) => r.make === 'Hunter ICV' && r.size === '1.5"'));
  assert.equal(of('Quick coupler')[0].qty, 10);
  assert.equal(of('Gate valve')[0].qty, 19);
  const heads = of('Sprinkler heads');
  assert.equal(heads.length, 15);
  assert.equal(heads.reduce((s, r) => s + r.qty, 0), 113);
  assert.equal(heads[0].zone, 'Zone 1');
  assert.equal(heads[0].qty, 23);
  assert.equal(heads.find((r) => r.zone === 'Zone 12').make, 'Hunter I-40-SS-HS');
  assert.equal(of('Decoder')[0].make, 'Hunter ICD-100');
  assert.equal(of('Backflow preventer').length, 1);
  assert.equal(new Set(rows.map((r) => r.item)).size, rows.length);
});
