(function () {
  'use strict';
  const W = window.WWS;
  const $ = (s) => document.querySelector(s);
  const svgNS = 'http://www.w3.org/2000/svg';
  const headers = ['Kind', 'Zone / system', 'Asset', 'Location', 'Arc / size', 'Latitude', 'Longitude'];
  let assets = [];
  let shown = [];
  let bounds;

  W.shell('site-data', 'Site Data', 'Atlas locations · site documents · equipment references');
  $('#draft').innerHTML = W.draftBanner();

  function readFeatures(data, kind) {
    if (!data || data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
      throw new Error('Invalid ' + kind + ' GeoJSON collection.');
    }
    return data.features.map((feature, index) => {
      const coordinates = feature.geometry && feature.geometry.coordinates;
      if (feature.geometry?.type !== 'Point' || !Array.isArray(coordinates) ||
          !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1])) {
        throw new Error('Invalid location in ' + kind + ' feature ' + (index + 1) + '.');
      }
      const p = feature.properties || {};
      return {
        kind,
        zone: p['Zone Number'] || p['System Data'] || '',
        name: p['Head Type'] || p.Component || '',
        location: p['General Location'] || '',
        detail: p['Arc Pattern'] || p.Size || '',
        notes: p.notes || '',
        lon: coordinates[0],
        lat: coordinates[1]
      };
    });
  }

  function row(a) {
    return [a.kind === 'heads' ? 'Sprinkler head' : 'Component', a.zone, a.name,
      a.location, a.detail, a.lat, a.lon];
  }

  function showDetails(asset) {
    $('#assetDetails').textContent = row(asset).filter((value) => value !== '').join(' · ') +
      (asset.notes ? ' · Notes: ' + asset.notes : '');
  }

  function render() {
    if (!bounds) return;
    const type = $('#assetType').value;
    const query = $('#assetSearch').value.trim().toLowerCase();
    shown = assets.filter((a) => (type === 'all' || a.kind === type) &&
      row(a).concat(a.notes).join(' ').toLowerCase().includes(query));
    $('#assetRows').innerHTML = shown.map((a) => '<tr>' +
      row(a).map((value) => '<td>' + W.esc(value) + '</td>').join('') + '</tr>').join('');
    $('#assetStatus').textContent = 'Showing ' + shown.length + ' of ' + assets.length + ' assets.';
    $('#exportAssets').disabled = shown.length === 0;
    $('#assetDetails').textContent = 'Select a point for details, or use the inventory below.';

    const map = $('#assetMap');
    map.replaceChildren();
    const scale = Math.min(820 / (bounds.maxX - bounds.minX || 1), 520 / (bounds.maxY - bounds.minY || 1));
    const centerX = (bounds.minX + bounds.maxX) / 2;
    const centerY = (bounds.minY + bounds.maxY) / 2;
    shown.forEach((asset) => {
      const point = document.createElementNS(svgNS, 'circle');
      point.setAttribute('cx', 450 + (asset.x - centerX) * scale);
      point.setAttribute('cy', 300 - (asset.lat - centerY) * scale);
      point.setAttribute('r', 5);
      point.setAttribute('fill', asset.kind === 'heads' ? '#2563eb' : '#b45309');
      point.setAttribute('tabindex', '0');
      point.setAttribute('role', 'button');
      point.setAttribute('aria-label', row(asset).filter((value) => value !== '').join(', '));
      const title = document.createElementNS(svgNS, 'title');
      title.textContent = row(asset).filter((value) => value !== '').join(' · ');
      point.appendChild(title);
      point.addEventListener('click', () => showDetails(asset));
      point.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          showDetails(asset);
        }
      });
      map.appendChild(point);
    });
  }

  async function load() {
    try {
      const responses = await Promise.all(['heads', 'components'].map((kind) =>
        fetch('assets/site-data/' + kind + '.geojson')));
      responses.forEach((response) => {
        if (!response.ok) throw new Error('Could not load Atlas data (HTTP ' + response.status + ').');
      });
      const collections = await Promise.all(responses.map((response) => response.json()));
      assets = readFeatures(collections[0], 'heads').concat(readFeatures(collections[1], 'components'));
      if (!assets.length) throw new Error('Atlas data contains no assets.');
      const latitude = assets.reduce((sum, a) => sum + a.lat, 0) / assets.length;
      const longitudeFactor = Math.cos(latitude * Math.PI / 180);
      assets.forEach((a) => { a.x = a.lon * longitudeFactor; });
      bounds = {
        minX: Math.min(...assets.map((a) => a.x)), maxX: Math.max(...assets.map((a) => a.x)),
        minY: Math.min(...assets.map((a) => a.lat)), maxY: Math.max(...assets.map((a) => a.lat))
      };
      render();
    } catch (error) {
      $('#assetStatus').className = 'msg err';
      $('#assetStatus').textContent = 'Unable to load Atlas data: ' + error.message +
        ' If opening a local file, serve the portal over HTTP.';
    }
  }

  $('#assetType').addEventListener('change', render);
  $('#assetSearch').addEventListener('input', render);
  $('#exportAssets').addEventListener('click', () => W.downloadCsv('atlas-assets', headers, shown.map(row)));
  load();
})();
