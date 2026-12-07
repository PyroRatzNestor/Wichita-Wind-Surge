/* Wichita Wind Surge portal – shared UI: storage, header/tabs, editable data tables, checklists, charts, backup. */
(function () {
  'use strict';
  const C = window.WWSCore;
  const PREFIX = 'wws.v1.';

  /* ---------- helpers ---------- */
  const esc = (s) => String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = (s, root) => (root || document).querySelector(s);
  const $$ = (s, root) => Array.from((root || document).querySelectorAll(s));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const unique = (a) => Array.from(new Set(a.filter((x) => x !== '' && x !== null && x !== undefined)));
  const fmt = (v, d) => (v === null || v === undefined || !Number.isFinite(v) ? '' : v.toFixed(d === undefined ? 2 : d));
  const fmtInt = (v) => (v === null || v === undefined || !Number.isFinite(v) ? '' : Math.round(v).toLocaleString('en-US'));

  /* ---------- storage (browser localStorage, in-memory fallback) ---------- */
  const mem = {};
  let LS = true;
  try { localStorage.setItem('__wws', '1'); localStorage.removeItem('__wws'); } catch (e) { LS = false; }
  let warned = false;
  const store = {
    persistent: LS,
    get(key, def) {
      try {
        const raw = LS ? localStorage.getItem(PREFIX + key) : mem[PREFIX + key];
        return raw === null || raw === undefined ? def : JSON.parse(raw);
      } catch (e) { return def; }
    },
    set(key, val) {
      const raw = JSON.stringify(val);
      try {
        if (LS) localStorage.setItem(PREFIX + key, raw); else mem[PREFIX + key] = raw;
      } catch (e) {
        if (!warned) { warned = true; alert('This browser could not save your data (storage full or blocked). Export a backup from Home before continuing.'); }
      }
    },
    remove(key) { if (LS) localStorage.removeItem(PREFIX + key); else delete mem[PREFIX + key]; },
    keys() {
      const out = [];
      if (LS) { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PREFIX)) out.push(k.slice(PREFIX.length)); } } else Object.keys(mem).forEach((k) => out.push(k.slice(PREFIX.length)));
      return out.sort();
    }
  };

  // Checklist runs used to be saved under Records; they now live with the page that ran them.
  (function moveOldRuns() {
    const old = store.get('rec.runs', null);
    if (!old) return;
    const audits = store.get('water.audits', []);
    const irr = store.get('irr.runs', []);
    old.forEach((r) => (/audit/i.test(r.checklist || '') ? audits : irr).push(r));
    store.set('water.audits', audits);
    store.set('irr.runs', irr);
    store.remove('rec.runs');
  })();

  /* ---------- site profile (a fixed record) and shared lists ---------- */
  const PROFILE_DEFAULT = {
    team: 'Wichita Wind Surge', facility: 'Equity Bank Park', address: '275 S. McLean Blvd., Wichita, KS 67213',
    lat: 37.6814, lon: -97.3458, tz: 'America/Chicago', controller: 'Hunter ACC2', meterGalPerUnit: 1, rainEffPct: 100
  };
  // Only these working settings can change (on Water Audits); everything else in the profile is fixed.
  const PROFILE_SETTINGS = ['meterGalPerUnit', 'rainEffPct'];
  const pickSettings = (o) => PROFILE_SETTINGS.reduce((a, k) => { if (o && o[k] !== undefined) a[k] = o[k]; return a; }, {});
  const profile = {
    get() { return Object.assign({}, PROFILE_DEFAULT, pickSettings(store.get('profile', {}))); },
    set(patch) { store.set('profile', Object.assign(pickSettings(store.get('profile', {})), pickSettings(patch))); }
  };
  const DEFAULT_AREAS = ['Infield turf', 'Outfield turf', 'Foul territory – left', 'Foul territory – right', 'Bullpens', 'Right-field berm', 'Warning track', 'Landscape / concourse'];
  const kcTable = () => C.kcTableFrom(store.get('prog.kc', C.DEFAULT_SPECIES));
  const areas = () => unique(DEFAULT_AREAS.concat(store.get('prog.zones', []).map((z) => z.area)));
  const zoneLabels = () => unique(store.get('prog.zones', []).map((z) => String(z.zone || '').trim()));
  const blendNames = () => unique(store.get('prog.blends', []).map((b) => b.name).concat(C.DEFAULT_SPECIES.map((s) => s.species)));

  /* ---------- page shell ---------- */
  const PAGES = [
    ['home', 'index.html', 'Home'], ['irrigation', 'irrigation.html', 'Irrigation'], ['water', 'water-audit.html', 'Water Audits'],
    ['et', 'et-data.html', 'ET Data'], ['moisture', 'moisture.html', 'Turf Moisture'], ['agronomics', 'agronomics.html', 'Agronomics & Chemical Application'],
    ['records', 'records.html', 'Records & Site Data'], ['programming', 'programming.html', 'Programming'], ['reference', 'reference.html', 'Reference']
  ];
  const VERSION = '1.0';
  function shell(pageId, title) {
    const p = profile.get();
    const h = $('#siteHeader');
    h.className = 'site';
    h.innerHTML = '<div class="header-row"><div class="brand"><h1>' + esc(title) + '</h1></div>' +
      '<div class="head-right"><span class="ver" title="Portal version">Version ' + esc(VERSION) + '</span>' +
      '<img class="brand-logo" src="assets/logo.png" alt="' + esc(p.team) + ' logo"></div></div>' +
      '<nav class="site">' + PAGES.map((x) => '<a href="' + x[1] + '"' + (x[0] === pageId ? ' class="on" aria-current="page"' : '') + '>' + esc(x[2]) + '</a>').join('') + '</nav>' +
      '<div class="print-only" style="padding:4px 16px;font-size:.8rem">' + esc(p.team) + ' · ' + esc(p.facility) + ' · printed <span id="printedAt"></span></div>';
    const logo = $('.brand-logo', h);
    logo.addEventListener('error', () => logo.remove());
    document.title = title + ' – ' + p.team;
  }

  function initTabs() {
    const panels = $$('.panel[data-tab]');
    const bar = $('#tabs');
    if (!bar || !panels.length) return;
    bar.className = 'tabs noprint';
    bar.innerHTML = panels.map((p) => '<button type="button" data-t="' + esc(p.dataset.tab) + '">' + esc(p.dataset.label) + '</button>').join('');
    function show(id) {
      panels.forEach((p) => p.classList.toggle('on', p.dataset.tab === id));
      $$('button', bar).forEach((b) => b.classList.toggle('on', b.dataset.t === id));
      try { history.replaceState(null, '', '#' + id); } catch (e) { /* file:// restrictions */ }
    }
    bar.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) show(b.dataset.t); });
    const start = location.hash.slice(1);
    show(panels.some((p) => p.dataset.tab === start) ? start : panels[0].dataset.tab);
    window.addEventListener('hashchange', () => { const id = location.hash.slice(1); if (panels.some((p) => p.dataset.tab === id)) show(id); });
  }

  /* ---------- print and download ---------- */
  function download(filename, text, mime) {
    const url = URL.createObjectURL(new Blob([text], { type: mime || 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const downloadCsv = (name, headers, rows) => download(name + '-' + C.todayIso() + '.csv', '\uFEFF' + C.toCsv(headers, rows));
  function printPage(all) {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    document.body.classList.toggle('print-all', !!all);
    setTimeout(() => window.print(), 50);
  }
  // Inputs do not print their full text; mirror each control's value into a text span while printing.
  window.addEventListener('beforeprint', () => {
    const at = $('#printedAt');
    if (at) at.textContent = new Date().toLocaleString();
    $$('input,select,textarea').forEach((el) => {
      if (['hidden', 'file', 'button', 'submit', 'search'].includes(el.type) || el.closest('.noprint')) return;
      const s = document.createElement('span');
      s.className = 'pv';
      if (el.type === 'checkbox') s.textContent = el.checked ? '☑' : '☐';
      else if (el.tagName === 'SELECT') s.textContent = el.selectedIndex >= 0 ? el.options[el.selectedIndex].text : '';
      else s.textContent = el.value;
      el.classList.add('has-pv');
      el.insertAdjacentElement('afterend', s);
    });
  });
  window.addEventListener('afterprint', () => {
    $$('.pv').forEach((s) => s.remove());
    $$('.has-pv').forEach((el) => el.classList.remove('has-pv'));
    document.body.classList.remove('print-all');
  });
  document.addEventListener('click', (e) => {
    const p = e.target.closest('[data-print]');
    if (p) printPage(p.dataset.print === 'all');
  });

  /* ---------- editable data table ---------- */
  let dtCount = 0;
  function fmtCell(col, v) {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number') return col.dec !== undefined ? v.toFixed(col.dec) : String(Math.round(v * 1000) / 1000);
    return String(v);
  }
  function dataTable(host, cfg) {
    const cols = cfg.columns;
    const tid = 'dt' + (++dtCount);
    let rows = store.get(cfg.key, null);
    if (rows === null) {
      rows = (cfg.seed ? cfg.seed() : []).map((r) => Object.assign({ _id: uid() }, r));
      if (cfg.seed) store.set(cfg.key, rows);
    }
    let shown = cfg.pageSize || 100;
    let filter = '';
    const sortFn = () => {
      if (!cfg.sort) return (a, b) => 0;
      const k = cfg.sort.key;
      const dir = cfg.sort.dir === 'asc' ? 1 : -1;
      return (a, b) => {
        const x = a[k] === undefined || a[k] === null ? '' : a[k];
        const y = b[k] === undefined || b[k] === null ? '' : b[k];
        return (x < y ? -1 : x > y ? 1 : 0) * dir;
      };
    };

    host.innerHTML = '<div class="dthead"><h3>' + esc(cfg.title) + '</h3><div class="btns noprint">' +
      '<input type="search" placeholder="Filter…" aria-label="Filter rows" style="padding:5px;border:1px solid #bbb;border-radius:5px">' +
      '<button type="button" class="b s go" data-a="add">+ Add row</button>' +
      '<label class="b s g">Import CSV<input type="file" accept=".csv,text/csv,text/plain" hidden></label>' +
      '<button type="button" class="b s" data-a="csv">Export CSV</button>' +
      '<button type="button" class="b s d" data-a="clear">Clear all</button></div></div>' +
      (cfg.help ? '<div class="info" style="padding-bottom:0">' + cfg.help + '</div>' : '') +
      '<div class="msg noprint" data-slot="msg" style="padding:0 14px"></div>' +
      '<div class="tablewrap"><table class="dt"></table></div><div data-slot="lists" hidden></div><div class="dtfoot" data-slot="foot"></div>';
    const table = $('table', host);
    const msg = $('[data-slot=msg]', host);
    const foot = $('[data-slot=foot]', host);
    const listBox = $('[data-slot=lists]', host);
    const say = (t, err) => { msg.textContent = t || ''; msg.className = 'msg noprint' + (err ? ' err' : ''); };

    const ctx = () => (cfg.context ? cfg.context(rows) : {});
    function save() { store.set(cfg.key, rows); if (cfg.onChange) cfg.onChange(rows); }
    function computedVal(col, row, c) {
      const raw = col.calc(row, c);
      return raw && typeof raw === 'object' ? raw : { v: raw };
    }
    function computedHtml(col, row, c) {
      const o = computedVal(col, row, c);
      const t = esc(o.text !== undefined ? o.text : fmtCell(col, o.v));
      return o.cls ? '<span class="pill ' + o.cls + '"' + (o.title ? ' title="' + esc(o.title) + '"' : '') + '>' + t + '</span>' : t;
    }
    function inputHtml(col, row) {
      const v = row[col.key];
      const d = 'data-r="' + row._id + '" data-k="' + col.key + '" aria-label="' + esc(col.label) + '"';
      if (col.type === 'select') {
        let opts = typeof col.options === 'function' ? col.options() : col.options;
        if (v && !opts.includes(v)) opts = opts.concat([v]);
        return '<select ' + d + '><option value=""></option>' + opts.map((o) => '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>').join('') + '</select>';
      }
      if (col.type === 'check') return '<input type="checkbox" ' + d + (v ? ' checked' : '') + '>';
      if (col.type === 'note') return '<textarea rows="1" ' + d + '>' + esc(v) + '</textarea>';
      if (col.type === 'number') return '<input type="number" step="' + (col.step || 'any') + '" ' + d + ' value="' + esc(v) + '">';
      if (col.type === 'date' || col.type === 'time') return '<input type="' + col.type + '" ' + d + ' value="' + esc(v) + '">';
      return '<input type="text" ' + d + ' value="' + esc(v) + '"' + (col.suggest ? ' list="' + tid + '-' + col.key + '"' : '') + '>';
    }
    function visibleRows() {
      const f = filter.trim().toLowerCase();
      let list = rows.slice().sort(sortFn());
      if (f) list = list.filter((r) => cols.some((c) => !c.calc && String(r[c.key] === undefined || r[c.key] === null ? '' : r[c.key]).toLowerCase().includes(f)));
      return list;
    }
    function renderFoot() {
      const c = ctx();
      const hidden = Math.max(0, visibleRows().length - shown);
      foot.innerHTML = '<span class="muted">' + rows.length + ' row' + (rows.length === 1 ? '' : 's') + '</span>' +
        (hidden ? ' <button type="button" class="b s g noprint" data-a="more">Show more (' + hidden + ' hidden)</button>' : '') +
        (cfg.summary ? '<div>' + cfg.summary(rows, c) + '</div>' : '');
    }
    function render() {
      const c = ctx();
      const list = visibleRows().slice(0, shown);
      const lists = cols.filter((x) => x.suggest).map((x) => '<datalist id="' + tid + '-' + x.key + '">' + x.suggest().map((o) => '<option value="' + esc(o) + '">').join('') + '</datalist>').join('');
      table.innerHTML = '<thead><tr>' + cols.map((x) => '<th class="' + (x.type === 'number' || x.calc ? 'num' : '') + '"' + (x.title ? ' title="' + esc(x.title) + '"' : '') + '>' + esc(x.label) + '</th>').join('') + '<th class="noprint"></th></tr></thead><tbody>' +
        (list.length ? list.map((r) => '<tr data-r="' + r._id + '">' + cols.map((x) => x.calc
          ? '<td class="c num" data-c="' + x.key + '">' + computedHtml(x, r, c) + '</td>'
          : '<td>' + inputHtml(x, r) + '</td>').join('') + '<td class="act noprint"><button type="button" class="b s d" data-del="' + r._id + '" title="Delete row">✕</button></td></tr>').join('')
          : '<tr><td colspan="' + (cols.length + 1) + '" class="muted">No rows yet. Use “+ Add row” or “Import CSV”.</td></tr>') + '</tbody>';
      listBox.innerHTML = lists;
      renderFoot();
    }
    function updateComputed() {
      const c = ctx();
      $$('tbody tr[data-r]', table).forEach((tr) => {
        const row = rows.find((r) => r._id === tr.dataset.r);
        if (!row) return;
        $$('td[data-c]', tr).forEach((td) => { td.innerHTML = computedHtml(cols.find((x) => x.key === td.dataset.c), row, c); });
      });
      renderFoot();
    }
    function csvRows() {
      const c = ctx();
      return rows.slice().sort(sortFn()).map((r) => cols.map((x) => {
        if (!x.calc) return r[x.key] === undefined ? '' : r[x.key];
        const o = computedVal(x, r, c);
        return o.text !== undefined ? o.text : fmtCell(x, o.v);
      }));
    }
    function upsert(list, keyField, protect) {
      let added = 0;
      let updated = 0;
      let kept = 0;
      list.forEach((n) => {
        const key = n[keyField];
        if (!key) return;
        const ex = rows.find((r) => r[keyField] === key);
        if (ex) {
          if (protect && protect(ex)) { kept++; return; }
          Object.assign(ex, n);
          updated++;
        } else { rows.push(Object.assign({ _id: uid() }, n)); added++; }
      });
      save();
      render();
      return { added, updated, kept };
    }

    host.addEventListener('change', (e) => {
      const t = e.target;
      if (t.type === 'file') {
        const f = t.files && t.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          const res = C.csvToObjects(String(rd.result), cols);
          t.value = '';
          if (!res.matched.length) { say('No CSV column headers matched this table. Expected: ' + cols.filter((c) => !c.calc).map((c) => c.label).join(', '), true); return; }
          const usable = cfg.upsertKey ? res.rows.filter((r) => r[cfg.upsertKey]) : res.rows;
          const skipped = res.rows.length - usable.length;
          if (!usable.length) { say('No usable rows found in the CSV' + (cfg.upsertKey ? ' (rows need a valid ' + cfg.upsertKey + ').' : '.'), true); return; }
          if (!confirm('Import ' + usable.length + ' row(s) into “' + cfg.title + '”?' + (cfg.upsertKey ? ' Rows with an existing ' + cfg.upsertKey + ' will be replaced.' : ' They will be added to the existing rows.') + (res.unmatched.length ? '\nIgnored columns: ' + res.unmatched.join(', ') : ''))) return;
          if (cfg.upsertKey) {
            usable.forEach((r) => { if (cfg.importDefaults) Object.keys(cfg.importDefaults).forEach((k) => { if (r[k] === undefined || r[k] === '') r[k] = cfg.importDefaults[k]; }); });
            const r = upsert(usable, cfg.upsertKey);
            say('Imported: ' + r.added + ' added, ' + r.updated + ' updated' + (skipped ? ', ' + skipped + ' skipped (no valid ' + cfg.upsertKey + ')' : '') + '.');
          } else {
            usable.forEach((r) => rows.push(Object.assign({ _id: uid() }, r)));
            save();
            render();
            say('Imported ' + usable.length + ' row(s).');
          }
        };
        rd.readAsText(f);
        return;
      }
      const rid = t.dataset.r;
      if (!rid) return;
      const row = rows.find((r) => r._id === rid);
      const col = cols.find((c) => c.key === t.dataset.k);
      if (!row || !col) return;
      row[col.key] = t.type === 'checkbox' ? t.checked : col.type === 'number' ? C.num(t.value) : t.value;
      save();
      updateComputed();
    });
    host.addEventListener('input', (e) => {
      if (e.target.type === 'search') { filter = e.target.value; shown = cfg.pageSize || 100; render(); }
    });
    host.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.del) {
        if (!confirm('Delete this row?')) return;
        rows = rows.filter((r) => r._id !== b.dataset.del);
        save();
        render();
      } else if (b.dataset.a === 'add') {
        const row = Object.assign({ _id: uid() }, cfg.defaults ? cfg.defaults() : {});
        rows.unshift(row);
        filter = '';
        $('input[type=search]', host).value = '';
        save();
        render();
        const first = $('tr[data-r="' + row._id + '"] input:not([type=checkbox]),tr[data-r="' + row._id + '"] select');
        if (first) first.focus();
      } else if (b.dataset.a === 'csv') {
        if (!rows.length) { say('Nothing to export yet.', true); return; }
        downloadCsv(cfg.csvName || cfg.key, cols.map((c) => c.label), csvRows());
      } else if (b.dataset.a === 'clear') {
        if (rows.length && confirm('Delete all ' + rows.length + ' rows in “' + cfg.title + '”? Export a CSV first if you need a copy.')) { rows = []; save(); render(); }
      } else if (b.dataset.a === 'more') {
        shown += cfg.pageSize || 100;
        render();
      }
    });

    render();
    return {
      rows: () => rows,
      refresh() { rows = store.get(cfg.key, []); render(); },
      render,
      upsert,
      add(list) {
        list.forEach((r) => rows.push(Object.assign({ _id: uid() }, r)));
        save();
        render();
        return list.length;
      }
    };
  }

  /* ---------- checklists (Branch-367 model: steps, notes, tags, sources, progress) ---------- */
  function checklist(host, cfg) {
    const KEY = 'chk.' + cfg.id;
    const dest = cfg.saveTo || { key: 'irr.runs', label: 'Irrigation → Completed runs' };
    let st = store.get(KEY, null) || { job: {}, checks: {}, notes: {}, ts: {} };
    const save = () => store.set(KEY, st);
    const tagify = (t) => esc(t).replace(/^ADDED:\s*/, '<span class="tag">ADDED</span>').replace(/^VERIFY:\s*/, '<span class="tag v">VERIFY</span>');
    const jobHtml = (cfg.jobFields || []).map((f) => '<label class="f">' + esc(f.label) + (f.options
      ? '<select data-job="' + f.k + '"><option></option>' + f.options.map((o) => '<option>' + esc(o) + '</option>').join('') + '</select>'
      : '<input type="' + (f.type || 'text') + '" data-job="' + f.k + '">') + '</label>').join('');
    host.innerHTML = '<div class="card"><h2>Run info <span>' + esc(cfg.title) + '</span></h2><div class="grid">' + jobHtml + '</div></div>' +
      '<div class="card"><div class="info">' + (cfg.desc || '') + '<div class="bar"><div data-bar></div></div><span class="muted" data-pct></span>' +
      '<div class="btns noprint"><button type="button" class="b g" data-a="expand">Expand all</button><button type="button" class="b g" data-a="collapse">Collapse all</button>' +
      '<button type="button" class="b" data-a="csv">Export run CSV</button><button type="button" class="b" data-print="tab">Print / Save PDF</button>' +
      '<button type="button" class="b go" data-a="complete">Complete run &amp; save to ' + esc(dest.label) + '</button><button type="button" class="b d" data-a="reset">Discard / reset</button></div></div></div>' +
      cfg.sections.map((s) => '<div class="card fold" data-sec="' + s.id + '"><h2>' + esc(s.title) + '<span data-ct></span></h2><div class="body">' + (s.desc ? '<div class="added">' + esc(s.desc) + '</div>' : '') +
        s.items.map((it, i) => {
          const id = s.id + '_' + i;
          return '<div class="step" data-step="' + id + '"><input type="checkbox" data-id="' + id + '" aria-label="Done"><div class="t"><span class="tx">' + tagify(it.t) + '</span>' +
            (it.s ? '<div class="src">Source: ' + esc(it.s) + '</div>' : '') + (it.n ? '<div class="warn">' + esc(it.n) + '</div>' : '') +
            '<div class="meta" data-m="' + id + '"></div><textarea data-note="' + id + '" placeholder="Notes / issues…" aria-label="Notes"></textarea></div>' +
            '<button type="button" class="nb noprint" data-nb="' + id + '" title="Add note">📝</button></div>';
        }).join('') + '</div></div>').join('');

    const items = () => cfg.sections.reduce((a, s) => a.concat(s.items.map((it, i) => ({ id: s.id + '_' + i, sec: s, it }))), []);
    function refresh() {
      $$('[data-job]', host).forEach((e) => { e.value = st.job[e.dataset.job] || ''; });
      $$('input[data-id]', host).forEach((e) => { e.checked = !!st.checks[e.dataset.id]; });
      $$('textarea[data-note]', host).forEach((e) => { e.value = st.notes[e.dataset.note] || ''; if (e.value) e.closest('.step').classList.add('shownote'); });
      let done = 0;
      cfg.sections.forEach((s) => {
        let d = 0;
        s.items.forEach((it, i) => {
          const id = s.id + '_' + i;
          const ok = !!st.checks[id];
          if (ok) d++;
          $('[data-step="' + id + '"]', host).classList.toggle('done', ok);
          $('[data-m="' + id + '"]', host).textContent = ok && st.ts[id] ? '✔ ' + new Date(st.ts[id]).toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
        });
        done += d;
        $('[data-sec="' + s.id + '"] [data-ct]', host).textContent = d + '/' + s.items.length;
      });
      const total = items().length;
      const p = total ? Math.round((done / total) * 100) : 0;
      $('[data-bar]', host).style.width = p + '%';
      $('[data-pct]', host).textContent = p + '% complete (' + done + ' of ' + total + ' steps)';
      return { done, total, p };
    }
    host.addEventListener('change', (e) => {
      const t = e.target;
      if (t.dataset.id) { st.checks[t.dataset.id] = t.checked; if (t.checked) st.ts[t.dataset.id] = new Date().toISOString(); else delete st.ts[t.dataset.id]; save(); refresh(); }
      else if (t.dataset.job) { st.job[t.dataset.job] = t.value; save(); }
    });
    host.addEventListener('input', (e) => {
      if (e.target.dataset.note) { st.notes[e.target.dataset.note] = e.target.value; save(); }
      else if (e.target.dataset.job) { st.job[e.target.dataset.job] = e.target.value; save(); }
    });
    host.addEventListener('click', (e) => {
      const nb = e.target.closest('[data-nb]');
      if (nb) { nb.closest('.step').classList.toggle('shownote'); return; }
      const h2 = e.target.closest('.card.fold > h2');
      if (h2) { h2.parentElement.classList.toggle('collapsed'); return; }
      const b = e.target.closest('button[data-a]');
      if (!b) return;
      const a = b.dataset.a;
      if (a === 'expand') $$('.card.fold', host).forEach((c) => c.classList.remove('collapsed'));
      else if (a === 'collapse') $$('.card.fold', host).forEach((c) => c.classList.add('collapsed'));
      else if (a === 'csv') {
        downloadCsv('run-' + cfg.id, ['Date', 'Technician', 'Checklist', 'Section', 'Step', 'Done', 'Completed at', 'Note'],
          items().map((x) => [st.job.date || '', st.job.tech || '', cfg.title, x.sec.title, x.it.t, !!st.checks[x.id], st.ts[x.id] || '', st.notes[x.id] || '']));
      } else if (a === 'reset') {
        if (confirm('Discard this run and clear all checks, notes and run info? Use “Complete run” to keep a record first.')) { st = { job: {}, checks: {}, notes: {}, ts: {} }; save(); refresh(); }
      } else if (a === 'complete') {
        const r = refresh();
        if (!r.done) { alert('Nothing is checked yet.'); return; }
        if (!confirm('Save this run to ' + dest.label + ' and start a new one?' + (r.done < r.total ? '\n' + (r.total - r.done) + ' step(s) are not checked and will be recorded as incomplete.' : ''))) return;
        const noted = items().filter((x) => st.notes[x.id]).map((x) => x.it.t.replace(/^(ADDED|VERIFY):\s*/, '').slice(0, 60) + ': ' + st.notes[x.id]);
        const runs = store.get(dest.key, []);
        runs.unshift({ _id: uid(), date: st.job.date || C.todayIso(), checklist: cfg.title, tech: st.job.tech || '', pct: r.p, done: r.done, total: r.total, notes: noted.join(' | ') });
        store.set(dest.key, runs);
        if (cfg.onSaved) cfg.onSaved();
        st = { job: {}, checks: {}, notes: {}, ts: {} };
        save();
        refresh();
        alert('Run saved to ' + dest.label + '.');
      }
    });
    refresh();
    return { refresh };
  }

  /* ---------- SVG charts ---------- */
  function niceMax(v) {
    if (!(v > 0)) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(v)));
    const n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
  }
  function barChart(items, o) {
    o = o || {};
    const w = 720;
    const h = o.h || 200;
    const m = { l: 46, r: 14, t: 8, b: 34 };
    if (!items.length) return '<p class="muted">No data to chart yet.</p>';
    const max = niceMax(Math.max.apply(null, items.map((i) => i.value || 0)));
    const bw = (w - m.l - m.r) / items.length;
    const y = (v) => m.t + (h - m.t - m.b) * (1 - v / max);
    const step = Math.ceil(items.length / 14);
    let s = '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(o.label || 'Bar chart') + '">';
    [0, 0.5, 1].forEach((f) => { s += '<line x1="' + m.l + '" x2="' + (w - m.r) + '" y1="' + y(max * f) + '" y2="' + y(max * f) + '" stroke="#e5e7eb"/><text x="' + (m.l - 4) + '" y="' + (y(max * f) + 3) + '" text-anchor="end">' + esc(fmt(max * f, max < 5 ? 2 : 0)) + '</text>'; });
    items.forEach((it, i) => {
      const x = m.l + i * bw;
      const top = y(it.value || 0);
      s += '<rect x="' + (x + 1) + '" y="' + top + '" width="' + Math.max(1, bw - 2) + '" height="' + (h - m.b - top) + '" fill="' + (it.color || '#2f7d32') + '"><title>' + esc(it.label + ': ' + fmt(it.value, 2) + (o.unit ? ' ' + o.unit : '')) + '</title></rect>';
      if (i % step === 0) s += '<text x="' + (x + bw / 2) + '" y="' + (h - m.b + 12) + '" text-anchor="middle">' + esc(it.label) + '</text>';
    });
    if (o.unit) s += '<text x="' + m.l + '" y="' + (h - 4) + '">' + esc(o.unit) + '</text>';
    return s + '</svg>';
  }
  function lineChart(o) {
    const w = 720;
    const h = o.h || 220;
    const m = { l: 40, r: 22, t: 8, b: 34 };
    const cats = o.cats;
    const all = [];
    o.series.forEach((s) => s.values.forEach((v) => { if (v !== null && v !== undefined) all.push(v); }));
    if (o.band) { if (o.band.lo !== null) all.push(o.band.lo); if (o.band.hi !== null) all.push(o.band.hi); }
    if (!cats.length || !all.length) return '<p class="muted">No data to chart yet.</p>';
    let lo = Math.min.apply(null, all);
    let hi = Math.max.apply(null, all);
    if (hi === lo) { hi += 1; lo -= 1; }
    const pad = (hi - lo) * 0.08;
    lo -= pad; hi += pad;
    const x = (i) => m.l + (cats.length === 1 ? (w - m.l - m.r) / 2 : ((w - m.l - m.r) * i) / (cats.length - 1));
    const y = (v) => m.t + (h - m.t - m.b) * (1 - (v - lo) / (hi - lo));
    let s = '<svg class="chart" viewBox="0 0 ' + w + ' ' + h + '" role="img" aria-label="' + esc(o.label || 'Line chart') + '">';
    if (o.band) {
      const b1 = o.band.hi === null ? lo : o.band.hi;
      const b0 = o.band.lo === null ? hi : o.band.lo;
      s += '<rect x="' + m.l + '" width="' + (w - m.l - m.r) + '" y="' + y(Math.min(Math.max(b1, lo), hi)) + '" height="' + Math.max(0, y(Math.max(Math.min(b0, hi), lo)) - y(Math.min(Math.max(b1, lo), hi))) + '" fill="#86efac" opacity=".35"><title>Target range</title></rect>';
    }
    [0, 0.5, 1].forEach((f) => { const v = lo + (hi - lo) * f; s += '<line x1="' + m.l + '" x2="' + (w - m.r) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#e5e7eb"/><text x="' + (m.l - 4) + '" y="' + (y(v) + 3) + '" text-anchor="end">' + esc(fmt(v, 1)) + '</text>'; });
    const step = Math.ceil(cats.length / 10);
    cats.forEach((c, i) => { if (i % step === 0) s += '<text x="' + x(i) + '" y="' + (h - m.b + 12) + '" text-anchor="middle">' + esc(c.slice(5)) + '</text>'; });
    o.series.forEach((se) => {
      let d = '';
      let pen = false;
      se.values.forEach((v, i) => { if (v === null || v === undefined) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; });
      s += '<path d="' + d + '" fill="none" stroke="' + se.color + '" stroke-width="2"/>';
      se.values.forEach((v, i) => { if (v !== null && v !== undefined) s += '<circle cx="' + x(i).toFixed(1) + '" cy="' + y(v).toFixed(1) + '" r="2.5" fill="' + se.color + '"><title>' + esc(se.name + ' ' + cats[i] + ': ' + fmt(v, 1)) + '</title></circle>'; });
    });
    return s + '</svg>';
  }

  /* ---------- backup and restore ---------- */
  function exportAll() {
    const data = {};
    store.keys().forEach((k) => { data[k] = store.get(k); });
    download('wichita-wind-surge-backup-' + C.todayIso() + '.json', JSON.stringify({ app: 'wichita-wind-surge-portal', version: 1, exported: new Date().toISOString(), data }, null, 1), 'application/json');
  }
  function importAll(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { throw new Error('That file is not valid JSON.'); }
    if (!o || o.app !== 'wichita-wind-surge-portal' || typeof o.data !== 'object' || !o.data) throw new Error('That file is not a Wichita Wind Surge portal backup.');
    const keys = Object.keys(o.data);
    if (keys.some((k) => !/^[A-Za-z0-9._-]+$/.test(k))) throw new Error('Backup contains unexpected keys.');
    store.keys().forEach((k) => store.remove(k));
    keys.forEach((k) => store.set(k, o.data[k]));
    return keys.length;
  }

  window.WWS = {
    C, store, profile, esc, $, $$, uid, fmt, fmtInt, unique, shell, VERSION, initTabs, download, downloadCsv, printPage,
    dataTable, checklist, barChart, lineChart, exportAll, importAll, kcTable, areas, zoneLabels, blendNames, DEFAULT_AREAS
  };
})();
