/* Optional demo data. Every row carries _sample:true so "Remove sample data" can take it out again.
   All numbers are invented for trying out the portal and are NOT readings or settings from the ballpark. */
window.WWS_SAMPLE = (function () {
  const W = window.WWS, C = W.C;
  const KEYS = ['prog.zones', 'prog.blends', 'et.daily', 'water.meter', 'water.du', 'water.flow', 'moist.targets', 'moist.log', 'rec.maint', 'irr.equipment'];
  const TAG = 'SAMPLE – not real data';
  const d = (n) => C.addDays(C.todayIso(), -n);
  const row = (o) => Object.assign({ _id: W.uid(), _sample: true }, o);

  function data() {
    const et = [0.21, 0.24, 0.19, 0.27, 0.25, 0.22, 0.12, 0.09, 0.2, 0.26, 0.28, 0.24, 0.23, 0.25];
    const rain = { 7: 0.35, 6: 0.1 };
    return {
      'prog.blends': [row({ name: 'SAMPLE blend (KBG/PRG)', sp1: 'Kentucky bluegrass', pct1: 70, sp2: 'Perennial ryegrass', pct2: 30, notes: TAG })],
      'prog.zones': [
        row({ zone: 'SAMPLE-1', controller: 'Other', program: 'A', area: 'Infield turf', blend: 'SAMPLE blend (KBG/PRG)', sqft: 14000, gpm: 120, pr: 0.82, eff: 75, root: 6, awhc: 1.5, mad: 50, infil: 0.5, notes: TAG }),
        row({ zone: 'SAMPLE-2', controller: 'Other', program: 'A', area: 'Outfield turf', blend: 'SAMPLE blend (KBG/PRG)', sqft: 60000, gpm: 300, pr: 0.48, eff: 75, root: 6, awhc: 1.5, mad: 50, infil: 0.5, notes: TAG }),
        row({ zone: 'SAMPLE-3', controller: 'Other', program: 'B', area: 'Right-field berm', blend: 'SAMPLE blend (KBG/PRG)', sqft: 9000, gpm: 60, pr: 0.64, eff: 70, root: 5, awhc: 1.5, mad: 50, infil: 0.3, notes: TAG })
      ],
      'et.daily': et.map((v, i) => row({ date: d(14 - i), et0: v, rain: rain[14 - i] || 0, source: TAG })),
      'water.meter': [
        row({ date: d(21), poc: 'Irrigation meter (SAMPLE)', read: 1204000, tech: 'Sample', notes: TAG }),
        row({ date: d(14), poc: 'Irrigation meter (SAMPLE)', read: 1231500, tech: 'Sample', notes: TAG }),
        row({ date: d(7), poc: 'Irrigation meter (SAMPLE)', read: 1252000, tech: 'Sample', notes: TAG }),
        row({ date: d(0), poc: 'Irrigation meter (SAMPLE)', read: 1281800, tech: 'Sample', notes: TAG })
      ],
      'water.du': [row({ date: d(10), area: 'Infield turf', zone: 'SAMPLE-1', run: 30, unit: 'in', readings: '0.31 0.35 0.28 0.40 0.33 0.22 0.37 0.30 0.26 0.34 0.29 0.38', tech: 'Sample', notes: TAG })],
      'water.flow': [row({ date: d(3), zone: 'SAMPLE-1', meas: 134, method: 'Timed meter test', tech: 'Sample', notes: TAG })],
      'moist.targets': [row({ area: 'Infield turf', lower: 18, upper: 30, depth: 4, sensor: 'Sample meter', notes: TAG })],
      'moist.log': [12, 9, 6, 3, 1].map((n, i) => row({ date: d(n), time: '07:00', area: 'Infield turf', loc: '2nd base', depth: 4, r1: 27 - i * 2, r2: 26 - i * 2, r3: 28 - i * 2, method: 'VWC probe', obs: 'Normal', tech: 'Sample', notes: TAG })),
      'rec.maint': [
        row({ date: d(5), place: 'SAMPLE-2', category: 'Repair', what: 'Sunken head near CF warning track (sample)', action: '', status: 'Open', notes: TAG }),
        row({ date: d(12), place: 'SAMPLE-1', category: 'Adjustment', what: 'Re-aimed head, infield edge (sample)', action: 'Adjusted arc', cost: 0, status: 'Done', closed: d(12) })
      ],
      'irr.equipment': [row({ item: 'SAMPLE controller', type: 'Controller', location: 'Equipment room (sample)', make: 'Sample', due: d(-20), condition: 'Unknown', notes: TAG })]
    };
  }
  function count() {
    return KEYS.reduce((n, k) => n + W.store.get(k, []).filter((r) => r && r._sample).length, 0);
  }
  function load() {
    const add = data();
    Object.keys(add).forEach((k) => W.store.set(k, add[k].concat(W.store.get(k, []))));
  }
  function remove() {
    let n = 0;
    KEYS.forEach((k) => {
      const rows = W.store.get(k, null);
      if (!rows) return;
      const keep = rows.filter((r) => !(r && r._sample));
      n += rows.length - keep.length;
      W.store.set(k, keep);
    });
    return n;
  }
  return { load, remove, count };
})();
