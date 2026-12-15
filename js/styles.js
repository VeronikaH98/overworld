/** styles.js — loads the game styles: styles/index.json and each theme's SLD files (see docs/GUIDE.md) */
(function () {
  'use strict';

  async function loadIndex() {
    var resp = await fetch('styles/index.json');
    if (!resp.ok) throw new Error('styles/index.json not found (HTTP ' + resp.status + ')');
    var json = await resp.json();
    var list = json.stylesets || json.themes || [];
    return list
      .map(function (t) {
        var id = t.id || t.folder;
        return {
          id: id,
          label: t.label || id,
          background: t.background || null,
          basemap: typeof t.basemap === 'boolean' ? t.basemap : null,
          group: t.group || 'Other',
          swatch: t.swatch || [],
          terrain: t.terrain || null,
          ui: t.ui || null,
          partsOff: t.partsOff || [],
        };
      })
      .filter(function (t) { return !!t.id; });
  }

  // serve.py lists a folder's files: no requests for files that are not there (GitHub Pages does not list)
  var LOCAL = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/.test(location.hostname);
  async function listSldFiles(themeId) {
    if (!LOCAL) return null;
    try {
      var resp = await fetch('styles/' + encodeURIComponent(themeId) + '/', { cache: 'no-store' });
      if (!resp.ok) return null;
      var type = resp.headers.get('content-type') || '';
      if (type.indexOf('html') < 0) return null;
      var doc = new DOMParser().parseFromString(await resp.text(), 'text/html');
      var names = [];
      doc.querySelectorAll('a[href]').forEach(function (a) {
        var href = a.getAttribute('href').split('?')[0].split('#')[0];
        var name = decodeURIComponent(href.split('/').filter(Boolean).pop() || '');
        if (/\.sld$/i.test(name)) names.push(name);
      });
      return names;
    } catch (e) {
      return null;
    }
  }

  async function loadOne(themeId, layerId, fresh) {
    var path = 'styles/' + encodeURIComponent(themeId) + '/' + layerId + '.sld';
    try {
      var resp = await fetch(path, fresh ? { cache: 'no-cache' } : undefined);
      if (resp.status === 404) return { status: 'missing', path: path };
      if (!resp.ok) return { status: 'error', path: path, message: 'HTTP ' + resp.status };
      var parsed = window.SLD.parse(await resp.text());
      return {
        status: 'ok',
        path: path,
        fn: window.SLD.toStyleFunction(parsed),
        rules: parsed.ruleCount,
        color: window.SLD.mainColor(parsed),
        warnings: parsed.warnings,
      };
    } catch (e) {
      return { status: 'error', path: path, message: e.message };
    }
  }

  // fresh: ask the server again (the reload button); otherwise the browser may reuse files it already has
  var early = {};
  function preload(themeId, layerIds) { if (themeId) early[themeId] = loadTheme(themeId, layerIds); }
  async function loadTheme(themeId, layerIds, fresh) {
    if (!fresh && early[themeId]) { var p = early[themeId]; delete early[themeId]; return p; }
    var files = await listSldFiles(themeId);
    var byLayer = {};
    await Promise.all(layerIds.map(async function (id) {
      if (files && files.indexOf(id + '.sld') < 0) {
        byLayer[id] = { status: 'missing', path: 'styles/' + themeId + '/' + id + '.sld' };
      } else {
        byLayer[id] = await loadOne(themeId, id, fresh);
      }
    }));
    var strays = (files || []).filter(function (name) {
      return layerIds.indexOf(name.replace(/\.sld$/i, '')) < 0;
    });
    return { byLayer: byLayer, strays: strays };
  }

  var fallbackStyles = {
    line: [new ol.style.Style({ stroke: new ol.style.Stroke({ color: 'rgba(120,128,150,.9)', width: 1 }) })],
    polygon: [new ol.style.Style({
      fill: new ol.style.Fill({ color: 'rgba(120,128,150,.15)' }),
      stroke: new ol.style.Stroke({ color: 'rgba(120,128,150,.8)', width: 0.6 }),
    })],
    point: [new ol.style.Style({
      image: new ol.style.Circle({
        radius: 3,
        fill: new ol.style.Fill({ color: 'rgba(120,128,150,.9)' }),
        stroke: new ol.style.Stroke({ color: '#05060d', width: 1 }),
      }),
      fill: new ol.style.Fill({ color: 'rgba(120,128,150,.15)' }),
      stroke: new ol.style.Stroke({ color: 'rgba(120,128,150,.8)', width: 0.6 }),
    })],
    text: [],
  };
  function fallback(type) { return fallbackStyles[type] || fallbackStyles.line; }

  window.Styles = { loadIndex: loadIndex, loadTheme: loadTheme, preload: preload, fallback: fallback };
})();
