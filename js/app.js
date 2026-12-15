/** app.js — the map: layers, themes, layer order, looks; wires the other modules together */
(function () {
  'use strict';

  var cfg = window.CONFIG;
  var UI = window.UI;

  // Heavy layers keep a ready picture of each tile ('hybrid'), light ones are drawn as shapes.
  // Without WebGL the processor paints everything: fewer pictures, 1× pixels, no terrain or blur.
  var SLOW_GPU = (function () {
    try {
      var c = document.createElement('canvas');
      // never call loseContext() on this test context: with some drivers Chrome then ends its graphics process
      return !(c.getContext('webgl2') || c.getContext('webgl'));
    } catch (e) { return true; }
  })();
  // Tile pictures are painted by the processor (willReadFrequently): painting dense tiles on a weak
  // graphics chip crashed Chrome's graphics process. OpenLayers makes each tile picture as a 1×1 canvas.
  (function () {
    var getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, opts) {
      if (type === '2d' && this.width === 1 && this.height === 1 && !(opts && 'willReadFrequently' in opts)) {
        opts = Object.assign({}, opts, { willReadFrequently: true });
      }
      return getContext.call(this, type, opts);
    };
  })();

  // at most this many map pixels: tile pictures take memory (touch devices get less)
  var PIXEL_BUDGET = window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 1.5e6 : 3.6e6;
  var MAP_PIXEL_RATIO = (function () {
    var dpr = window.devicePixelRatio || 1;
    if (SLOW_GPU) return Math.min(dpr, 1);
    var css = Math.max(1, window.innerWidth * window.innerHeight);
    return Math.min(dpr, Math.max(1, Math.sqrt(PIXEL_BUDGET / css)));
  })();
  var PICTURE_LAYERS = SLOW_GPU ? ['landuse', 'natural', 'buildings']
                                 : ['landuse', 'natural', 'water', 'waterways', 'buildings',
                                    'tracks', 'footways', 'roads', 'railways'];
  function renderModeFor(l) { return PICTURE_LAYERS.indexOf(l.id) >= 0 ? 'hybrid' : 'vector'; }
  if (SLOW_GPU) {
    cfg = Object.assign({}, cfg, { terrain: null });
    document.documentElement.classList.add('no-gpu');
    console.info('OVERWORLD: no graphics acceleration (WebGL) in this browser, drawing the map in light mode');
  }
  var STYLE_MIN_ZOOM = cfg.styleMinZoom || 0;
  var KEY = {
    view: 'overworld.view',
    theme: 'overworld.theme',
    terrain: 'overworld.terrain',
    layers: 'overworld.layers',
    skin: 'overworld.skin',
    panel: 'overworld.panel',
    basemap: 'overworld.basemap',
    grid: 'overworld.grid',
  };

  function remember(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  function recall(key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } }

  var BASEMAP = '__basemap', TERRAIN = '__terrain', GRID = '__grid';
  var rows = cfg.layers.map(function (l) { return { id: l.id, label: l.label, desc: l.desc, parts: l.parts }; });
  rows.push({ id: BASEMAP, icon: 'layer-basemap', label: 'OSM basemap', desc: 'The standard OpenStreetMap map, for orientation' });
  if (cfg.terrain) rows.push({ id: TERRAIN, icon: 'layer-terrain', label: 'Terrain', pinned: true, desc: 'Hills and valleys as shading (elevation data from Mapterhorn)' });
  if (cfg.grid) rows.unshift({ id: GRID, icon: 'layer-grid', label: 'Grid', pinned: true,
    desc: 'Lines of latitude and longitude, to find your way over the sea. They fade out as you zoom in; the equator and the prime meridian stay' });
  var FILLS = ['landuse', 'sites', 'natural', 'desert', 'water', 'waterways'];

  function defaultOrder() {
    var ids = cfg.layers.map(function (l) { return l.id; }).reverse().concat([BASEMAP]);
    if (cfg.terrain) ids.push(TERRAIN);
    if (cfg.grid) ids.unshift(GRID);
    return ids;
  }
  function mergeOrder(saved) {
    var def = defaultOrder();
    if (!Array.isArray(saved)) return def;
    var fixed = function (id) { return id === TERRAIN || id === GRID; };
    var out = saved.filter(function (id) { return def.indexOf(id) >= 0 && !fixed(id); });
    def.forEach(function (id, i) {
      if (!fixed(id) && out.indexOf(id) < 0) out.splice(Math.min(i, out.length), 0, id);
    });
    if (cfg.terrain) out.push(TERRAIN);
    if (cfg.grid) out.unshift(GRID);
    return out;
  }

  var savedLayers = recall(KEY.layers) || {};
  var state = {
    themes: [],
    theme: null,
    active: new Set(cfg.layers.filter(function (l) { return l.on; }).map(function (l) { return l.id; })),
    basemapOn: true,
    terrain: Object.assign({ on: !!(cfg.terrain && cfg.terrain.on), strength: cfg.terrain ? cfg.terrain.strength : 0.6 },
      recall(KEY.terrain) || {}),
    order: mergeOrder(savedLayers.order),
    parts: savedLayers.parts || {},   // 'layer:fclass' -> on/off chosen by the user; else the game's default
    locked: new Set(savedLayers.locked || []),
    skin: recall(KEY.skin) || 'auto',
    gridOn: cfg.grid ? (recall(KEY.grid) || { on: cfg.grid.on !== false }).on : false,
    basemapOpacity: ((recall(KEY.basemap) || {}).opacity !== undefined) ? recall(KEY.basemap).opacity : 0.88,
  };
  if (Array.isArray(savedLayers.off)) savedLayers.off.forEach(function (id) { state.active.delete(id); });
  if (Array.isArray(savedLayers.on)) savedLayers.on.forEach(function (id) { if (cfg.layers.some(function (l) { return l.id === id; })) state.active.add(id); });
  function saveLayers() {
    var ids = cfg.layers.map(function (l) { return l.id; });
    remember(KEY.layers, {
      order: state.order,
      locked: Array.from(state.locked),
      on: ids.filter(function (id) { return state.active.has(id); }),
      off: ids.filter(function (id) { return !state.active.has(id); }),
      parts: state.parts,
    });
  }

  // ── a shared link (#map=zoom/lat/lon&game=id&rot=deg) wins over the remembered view ──
  var linked = (function () {
    var h = location.hash.replace(/^#/, ''), out = {};
    h.split('&').forEach(function (part) {
      var kv = part.split('='), k = kv[0], v = decodeURIComponent(kv[1] || '');
      if (k === 'map') {
        var n = v.split('/').map(Number);
        if (n.length >= 3 && n.every(isFinite) && Math.abs(n[1]) <= 85.06 && Math.abs(n[2]) <= 180 && n[0] >= 0 && n[0] <= 22)
          out.view = { zoom: n[0], center: ol.proj.fromLonLat([n[2], n[1]]) };
      } else if (k === 'game' && /^[\w-]+$/.test(v)) out.game = v;
      else if (k === 'rot' && isFinite(+v)) out.rot = +v * Math.PI / 180;
    });
    if (h) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    return out;
  })();
  if (linked.view) {
    remember(KEY.view, { center: linked.view.center, zoom: linked.view.zoom, rotation: linked.rot || 0 });
    if (linked.game) remember(KEY.theme, linked.game);
  }

  // ── map ────────────────────────────────────────────────────────────────
  var saved = recall(KEY.view);
  var view = new ol.View({
    center: saved && saved.center ? saved.center : ol.proj.fromLonLat(cfg.startCenter),
    zoom: saved && saved.zoom ? saved.zoom : cfg.startZoom,
    rotation: saved && saved.rotation ? saved.rotation : 0,
    maxZoom: 19,
  });

  var basemap = new ol.layer.Tile({ source: new ol.source.OSM(), opacity: state.basemapOpacity });

  // ── overview: below styleMinZoom the OSM basemap shows instead of the styles ──
  // SLACK: zooming out, the styles stay a little below the border, so a resting pinch does not flicker
  var SLACK = 0.15;
  var inOverview = null;
  function overview() { return !!inOverview; }
  function setStyleFloor(z) {
    cfg.layers.forEach(function (l) {
      vector[l.id].setMinZoom(Math.max(z, l.lowZoom ? l.lowZoom.until : 0) - 0.001);
      if (low[l.id]) low[l.id].layer.setMinZoom(Math.max(l.minZoom || l.lowZoom.tileZoom, z) - 0.001);
    });
    if (terrain) terrain.layer.setMinZoom(z - 0.001);
  }
  function applyBasemap() {
    var o = overview();
    basemap.setVisible(o || state.basemapOn);
    basemap.setOpacity(o ? 1 : state.basemapOpacity);
  }
  function updateOverview() {
    if (STYLE_MIN_ZOOM) {
      var z = view.getZoom();
      var o = inOverview === false ? z < STYLE_MIN_ZOOM - SLACK : z < STYLE_MIN_ZOOM - 0.001;
      if (o !== inOverview) {
        inOverview = o;
        setStyleFloor(o ? STYLE_MIN_ZOOM : STYLE_MIN_ZOOM - SLACK);
      }
    }
    applyBasemap();
    document.getElementById('overview-note').hidden = !overview();
  }
  if (STYLE_MIN_ZOOM) {
    document.getElementById('overview-zoom').textContent = STYLE_MIN_ZOOM;
    document.getElementById('overview-zoomin').addEventListener('click', function () {
      view.animate({ zoom: STYLE_MIN_ZOOM + 1, duration: 700 });
    });
    document.getElementById('overview-search').addEventListener('click', function () {
      if (document.body.classList.contains('panel-hidden')) setPanel(false);
      document.getElementById('search-input').focus();
    });
  }

  var activity = { data: { pending: 0, failed: 0 }, terrain: { pending: 0, failed: 0 } };
  function showActivity() {
    var p = 0, f = 0;
    Object.keys(activity).forEach(function (k) { p += activity[k].pending; f += activity[k].failed; });
    UI.setTileStatus(p, f);
  }
  // one source for all layers, reading only the tile layers in use
  var usedTileLayers = {};
  cfg.layers.forEach(function (l) {
    l.from.forEach(function (n) { usedTileLayers[n] = true; });
    if (l.kindsByLayer) Object.keys(l.kindsByLayer).forEach(function (n) { usedTileLayers[n] = true; });
  });
  var tileSource = window.Tiles.createSource(function (s) { activity.data = s; showActivity(); },
    { layers: Object.keys(usedTileLayers) });

  // a part of a layer (e.g. metro under Railways): the user's choice, else the game's default (index.json partsOff)
  function partDefault(key) {
    var t = state.themes.filter(function (x) { return x.id === state.theme; })[0];
    return !(t && t.partsOff.indexOf(key) >= 0);
  }
  function partOn(id, fc) {
    var key = id + ':' + fc;
    return state.parts.hasOwnProperty(key) ? state.parts[key] : partDefault(key);
  }

  function styleFor(l, style) {
    var skip = l.parts ? function (f, fc) { return !partOn(l.id, fc); } : null;
    return window.Tiles.layerStyle(l, style, skip);
  }

  var vector = {};
  cfg.layers.forEach(function (l) {
    vector[l.id] = new ol.layer.VectorTile({
      source: tileSource,
      visible: state.active.has(l.id),
      style: styleFor(l, window.Styles.fallback(l.type)),
      declutter: l.type === 'point' || l.type === 'text',
      minZoom: Math.max(STYLE_MIN_ZOOM, l.lowZoom ? l.lowZoom.until : 0) - 0.001,
      renderBuffer: 64,
      renderMode: renderModeFor(l),
    });
  });

  // ── buildings at smaller zooms, from a second tile source ──
  var low = {};
  cfg.layers.forEach(function (l) {
    if (!l.lowZoom) return;
    var lz = l.lowZoom;
    var key = 'low_' + l.id;
    activity[key] = { pending: 0, failed: 0 };
    var src = window.Tiles.createSource(function (s) { activity[key] = s; showActivity(); },
      { tileZoom: lz.tileZoom, attributions: lz.attribution, layers: lz.from });
    fetch(lz.tilejson).then(function (r) { return r.json(); }).then(function (tj) {
      src.setUrl(tj.tiles[0]);
    }).catch(function (e) {
      UI.log(l.label + ' below zoom ' + lz.until + ': tile source not reachable (' + e.message + ')', 'warn');
    });
    var lcfg = Object.assign({}, l, { from: lz.from });
    low[l.id] = {
      cfg: lcfg,
      layer: new ol.layer.VectorTile({
        source: src,
        visible: state.active.has(l.id),
        style: styleFor(lcfg, window.Styles.fallback(l.type)),
        minZoom: Math.max(l.minZoom || lz.tileZoom, STYLE_MIN_ZOOM) - 0.001,
        maxZoom: lz.until - 0.001,
        renderBuffer: 64,
        renderMode: renderModeFor(l),
      }),
    };
  });

  // ── terrain (shaded relief) ────────────────────────────────────────────
  var terrain = null;
  if (cfg.terrain && window.Terrain) {
    terrain = window.Terrain.create(Object.assign({}, cfg.terrain, { visible: state.terrain.on }));
    terrain.onActivity(function (s) { activity.terrain = s; showActivity(); });
    terrain.setStrength(state.terrain.strength);
    if (STYLE_MIN_ZOOM) terrain.layer.setMinZoom(STYLE_MIN_ZOOM - 0.001);
  }
  function showTerrainCredit() {
    var c = document.getElementById('attr-terrain');
    if (c) c.style.display = terrain && state.terrain.on ? '' : 'none';
  }

  function olLayers(id) {
    if (id === BASEMAP) return [basemap];
    if (id === TERRAIN) return terrain ? [terrain.layer] : [];
    if (id === GRID) return grid ? grid.layers : [];
    var out = vector[id] ? [vector[id]] : [];
    if (low[id]) out.push(low[id].layer);
    return out;
  }
  // drawing order follows the list (first row on top); the terrain goes right above the highest area fill
  function applyOrder() {
    var n = state.order.length;
    var z = {};
    state.order.forEach(function (id, i) {
      if (id === TERRAIN || id === GRID) return;
      z[id] = 10 + 2 * (n - i);
      olLayers(id).forEach(function (layer) { layer.setZIndex(z[id]); });
    });
    if (terrain) {
      var top = FILLS.reduce(function (m, id) { return z[id] !== undefined ? Math.max(m, z[id]) : m; }, 10);
      terrain.layer.setZIndex(top + 1);
    }
  }

  var interactions = ol.interaction.defaults.defaults({ altShiftDragRotate: false, shiftDragZoom: false, keyboard: false, mouseWheelZoom: false });
  interactions.push(new ol.interaction.KeyboardZoom({ duration: 200 }));
  interactions.push(new ol.interaction.DragRotate({ condition: ol.events.condition.shiftKeyOnly }));
  interactions.push(new ol.interaction.DragZoom({ condition: ol.events.condition.platformModifierKeyOnly }));

  var grid = cfg.grid ? window.Grid.create(cfg.grid) : null;
  if (grid) { grid.setOn(state.gridOn); grid.fade(view.getZoom()); view.on('change:resolution', function () { grid.fade(view.getZoom()); }); }

  var map = new ol.Map({
    target: 'map',
    pixelRatio: MAP_PIXEL_RATIO,
    layers: [basemap].concat(
      cfg.layers.map(function (l) { return vector[l.id]; }),
      Object.keys(low).map(function (id) { return low[id].layer; }),
      terrain ? [terrain.layer] : [],
      grid ? grid.layers : []),
    view: view,
    interactions: interactions,
    controls: [
      new ol.control.Zoom({ zoomInTipLabel: 'Zoom in', zoomOutTipLabel: 'Zoom out',
                            zoomInLabel: window.Icons.el('zoom-in'), zoomOutLabel: window.Icons.el('zoom-out') }),
    ],
  });

  // ── mouse wheel ──
  // one notch = wheelZoomStep levels (OpenLayers' own step depended on display scaling and wheel speed)
  var WHEEL_STEP = cfg.wheelZoomStep || 1;
  var wheelTarget = null;
  map.getViewport().addEventListener('wheel', function (e) {
    if (!e.deltaY) return;
    e.preventDefault();
    var anchor = map.getCoordinateFromPixel(map.getEventPixel(e));
    var z = view.getZoom();
    var notch = e.deltaMode !== 0 || (!e.ctrlKey && Math.abs(e.deltaY) >= 50);
    var target;
    if (notch) {
      var from = wheelTarget !== null && view.getAnimating() ? wheelTarget : z;
      target = from - Math.sign(e.deltaY) * WHEEL_STEP;
    } else {
      target = z - e.deltaY / (e.ctrlKey ? 100 : 300);
    }
    target = Math.max(view.getMinZoom(), Math.min(view.getMaxZoom(), target));
    view.cancelAnimations();
    if (notch) {
      wheelTarget = target;
      view.animate({ zoom: target, anchor: anchor, duration: 220, easing: ol.easing.easeOut });
    } else {
      wheelTarget = null;
      zoomAround(target, anchor);
    }
  }, { passive: false });

  function zoomAround(z, anchor) {
    var k = view.getResolutionForZoom(z) / view.getResolution();
    var c = view.getCenter();
    view.setResolution(view.getResolutionForZoom(z));
    view.setCenter([anchor[0] + (c[0] - anchor[0]) * k, anchor[1] + (c[1] - anchor[1]) * k]);
  }

  // ── one-finger zoom (touch) ──
  // double-tap zooms in; tap, then hold the second tap and drag down/up to zoom in/out
  (function () {
    var box = map.getTargetElement(), down = null, lastTap = null, qz = null;
    function onMap(e) { return e.pointerType === 'touch' && !e.target.closest('.ol-overlaycontainer-stopevent'); }
    box.addEventListener('pointerdown', function (e) {
      if (qz) { e.stopPropagation(); return; }
      if (!onMap(e)) return;
      if (lastTap && e.timeStamp - lastTap.t < 300 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
        e.stopPropagation();   // OpenLayers never sees this touch, so it neither pans nor double-click zooms
        lastTap = null;
        qz = { id: e.pointerId, y: e.clientY, z: view.getZoom(), moved: false,
               anchor: map.getCoordinateFromPixel(map.getEventPixel(e)) };
        view.cancelAnimations();
        view.beginInteraction();
        return;
      }
      down = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp };
    }, true);
    box.addEventListener('pointermove', function (e) {
      if (!qz || e.pointerId !== qz.id) return;
      e.stopPropagation();
      var dy = e.clientY - qz.y;
      if (!qz.moved && Math.abs(dy) < 8) return;
      qz.moved = true;
      zoomAround(Math.max(view.getMinZoom(), Math.min(view.getMaxZoom(), qz.z + dy / 120)), qz.anchor);
    }, true);
    function up(e) {
      if (qz) {
        e.stopPropagation();
        if (e.pointerId !== qz.id) return;
        var q = qz; qz = null;
        view.endInteraction();
        if (!q.moved && e.type === 'pointerup') {
          view.cancelAnimations();
          view.animate({ zoom: Math.min(view.getMaxZoom(), view.getZoom() + 1), anchor: q.anchor, duration: 250, easing: ol.easing.easeOut });
        }
        return;
      }
      if (down && e.pointerId === down.id) {
        var tap = e.type === 'pointerup' && e.timeStamp - down.t < 300 && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 10;
        lastTap = tap ? { t: e.timeStamp, x: e.clientX, y: e.clientY } : null;
        down = null;
      }
    }
    box.addEventListener('pointerup', up, true);
    box.addEventListener('pointercancel', up, true);
    // Android Chrome otherwise claims the held second tap as its own gesture and cancels it
    function hold(e) { if (qz) e.preventDefault(); }
    box.addEventListener('touchstart', hold, { capture: true, passive: false });
    box.addEventListener('touchmove', hold, { capture: true, passive: false });
  })();
  var phone = window.matchMedia('(max-width: 640px)'), scaleBar = null;
  function addScaleBar() {
    if (scaleBar) map.removeControl(scaleBar);
    document.getElementById('scale').textContent = '';
    scaleBar = new ol.control.ScaleLine({ target: 'scale', units: 'metric',
      minWidth: phone.matches ? 40 : 56, maxWidth: phone.matches ? 80 : 90 });
    map.addControl(scaleBar);
  }
  addScaleBar();
  if (phone.addEventListener) phone.addEventListener('change', addScaleBar);
  window.overworldMap = map;
  var mapEl = document.getElementById('map');
  map.getViewport().addEventListener('pointerdown', function () {
    if (document.activeElement !== mapEl) mapEl.focus({ preventScroll: true });
  });

  // arrow keys: the map glides while a key is held
  (function () {
    var DIR = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    var held = {}, last = 0, since = 0, frame = 0;
    function step(t) {
      var keys = Object.keys(held);
      if (!keys.length) { frame = 0; return; }
      var dt = Math.min(50, t - (last || t)) / 1000;
      last = t;
      var dx = 0, dy = 0;
      keys.forEach(function (k) { dx += DIR[k][0]; dy += DIR[k][1]; });
      var len = Math.hypot(dx, dy) || 1;
      var speed = 650 * Math.min(2.2, 1 + (t - since) / 1200);
      var px = speed * dt / len;
      var res = view.getResolution(), rot = view.getRotation();
      var mx = dx * px * res, my = -dy * px * res;
      var c = view.getCenter();
      view.setCenter([c[0] + mx * Math.cos(rot) - my * Math.sin(rot), c[1] + mx * Math.sin(rot) + my * Math.cos(rot)]);
      frame = requestAnimationFrame(step);
    }
    mapEl.addEventListener('keydown', function (e) {
      if (!DIR[e.key] || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      if (!Object.keys(held).length) { since = performance.now(); last = 0; }
      held[e.key] = true;
      if (!frame) frame = requestAnimationFrame(step);
    });
    function release(e) { if (!e || DIR[e.key]) { if (e) delete held[e.key]; else held = {}; } }
    mapEl.addEventListener('keyup', release);
    mapEl.addEventListener('blur', function () { release(); });
    window.addEventListener('blur', function () { release(); });
  })();
  applyOrder();

  // ── status bar: zoom, scale, position, bearing ─────────────────────────
  var $ = function (id) { return document.getElementById(id); };
  var pointer = null;

  function fmtLonLat(c) {
    var ll = ol.proj.toLonLat(c);
    var lon = ((ll[0] + 540) % 360) - 180;
    return Math.abs(ll[1]).toFixed(4) + '° ' + (ll[1] >= 0 ? 'N' : 'S') + ' · ' +
           Math.abs(lon).toFixed(4) + '° ' + (lon >= 0 ? 'E' : 'W');
  }
  function niceRatio(r) {
    if (!isFinite(r) || r <= 0) return '–';
    var p = Math.pow(10, Math.max(0, Math.floor(Math.log10(r)) - 1));
    return '1 : ' + (Math.round(r / p) * p).toLocaleString('en-US');
  }
  function bearingDeg() {
    var d = (view.getRotation() * 180 / Math.PI) % 360;
    if (d > 180) d -= 360;
    if (d <= -180) d += 360;
    return Math.round(d);
  }

  function updateBar() {
    var z = view.getZoom();
    if (z === undefined) return;
    $('zoom-val').textContent = z.toFixed(1);
    var res = ol.proj.getPointResolution(view.getProjection(), view.getResolution(), view.getCenter(), 'm');
    $('ratio').textContent = niceRatio(res * 96 / 0.0254);
    $('coord-val').textContent = fmtLonLat(pointer || view.getCenter());
    var b = bearingDeg();
    $('bearing-val').textContent = b + '°';
    $('compass').querySelector('svg').style.transform = 'rotate(' + view.getRotation() + 'rad)';
    $('compass').classList.toggle('turned', b !== 0);
  }
  var touchOnly = window.matchMedia && window.matchMedia('(hover: none)').matches;
  if (touchOnly) $('coord-val').title = 'Map centre · WGS 84 (EPSG:4326), degrees. The map itself is drawn in Web Mercator (EPSG:3857)';
  map.on('pointermove', function (e) {
    if (e.dragging || touchOnly || (e.originalEvent && e.originalEvent.pointerType === 'touch')) return;
    pointer = e.coordinate;
    $('coord-val').textContent = fmtLonLat(pointer);
  });
  map.getViewport().addEventListener('mouseleave', function () { pointer = null; updateBar(); });

  function northUp() { view.animate({ rotation: 0, duration: 350 }); }
  $('compass').addEventListener('click', northUp);

  function updateBadges() {
    var z = view.getZoom();
    var waiting = [];
    cfg.layers.forEach(function (l) {
      if (overview()) {
        UI.setLayerData(l.id, 'zoom', 'z' + STYLE_MIN_ZOOM + '+');
      } else if (l.minZoom && z < l.minZoom - 0.001) {
        UI.setLayerData(l.id, 'zoom', 'z' + l.minZoom + '+');
        if (state.active.has(l.id)) waiting.push(l);
      } else if (l.lowZoom && z < l.lowZoom.until - 0.001) {
        UI.setLayerData(l.id, 'idle', 'simple');
      } else {
        UI.setLayerData(l.id, 'idle', '');
      }
    });
    UI.setHint(overview() ? 'Game styles show from zoom ' + STYLE_MIN_ZOOM : waiting.length
      ? waiting.map(function (l) { return l.label.toLowerCase(); }).join(', ') + ' appear at zoom ' + waiting[0].minZoom : '');
  }

  view.on('change:center', updateBar);
  view.on('change:rotation', updateBar);
  view.on('change:resolution', function () { updateBar(); updateBadges(); updateOverview(); });
  map.on('moveend', function () {
    remember(KEY.view, { center: view.getCenter(), zoom: view.getZoom(), rotation: view.getRotation() });
  });

  // ── looks (day / night / neon) ─────────────────────────────────────────
  var ACCENT = { day: '#2FA4D7', night: '#4CB8E8', neon: '#3EF0FF' };
  function guessSkin(theme) {
    var m = /^#([0-9a-f]{6})$/i.exec((theme && theme.background) || '#f2efe9');
    var v = parseInt(m[1], 16);
    var lum = (0.2126 * ((v >> 16) & 255) + 0.7152 * ((v >> 8) & 255) + 0.0722 * (v & 255)) / 255;
    return lum > 0.55 ? 'day' : 'night';
  }
  function currentTheme() { return state.themes.filter(function (t) { return t.id === state.theme; })[0]; }
  function applySkin() {
    var t = currentTheme();
    var auto = (t && ACCENT[t.ui]) ? t.ui : guessSkin(t);
    var skin = state.skin === 'auto' ? auto : state.skin;
    document.body.dataset.skin = skin;
    UI.setSkinSwitch(state.skin, auto);
    UI.refreshLayerColors();
    var M = { day: ['#F4F6F8', '#2FA4D7', '#E8A93A'], night: ['#16181C', '#4CB8E8', '#E8A93A'],
              neon: ['#0D0B1E', '#3EF0FF', '#F4F0FF'] }[skin] || ['#16181C', '#4CB8E8', '#E8A93A'];
    var icon = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="10.5" fill="' + M[0] + '"/>' +
      '<g fill="none" stroke-linecap="round"><path d="M9 29a15 15 0 0 1 30 0" stroke="' + M[1] + '" stroke-width="5"/>' +
      '<path d="M6 36H42" stroke="' + M[2] + '" stroke-width="4.5"/></g></svg>';
    $('favicon').href = 'data:image/svg+xml,' + encodeURIComponent(icon);
  }
  UI.buildSkinSwitch(state.skin, function (choice) {
    state.skin = choice;
    remember(KEY.skin, choice);
    applySkin();
  });

  // ── themes ─────────────────────────────────────────────────────────────
  var layerIds = cfg.layers.map(function (l) { return l.id; });

  // only the last picked game is applied (loads can finish out of order)
  var themeRequest = 0;
  async function applyTheme(themeId, announce, fresh) {
    var theme = state.themes.filter(function (t) { return t.id === themeId; })[0];
    if (!theme) return;
    var request = ++themeRequest;
    state.wanted = themeId;
    var result = await window.Styles.loadTheme(themeId, layerIds, fresh);
    if (request !== themeRequest) return;
    state.theme = themeId;
    remember(KEY.theme, themeId);
    UI.refreshParts();

    var styled = 0;
    cfg.layers.forEach(function (l) {
      var s = result.byLayer[l.id];
      if (s.status === 'ok') {
        styled++;
        vector[l.id].setStyle(styleFor(l, s.fn));
        if (low[l.id]) low[l.id].layer.setStyle(styleFor(low[l.id].cfg, s.fn));
        UI.setLayerStyle(l.id, 'ok');
        s.warnings.forEach(function (w) { UI.log(l.id + '.sld: ' + w, 'warn'); });
      } else {
        vector[l.id].setStyle(styleFor(l, window.Styles.fallback(l.type)));
        if (low[l.id]) low[l.id].layer.setStyle(styleFor(low[l.id].cfg, window.Styles.fallback(l.type)));
        if (s.status === 'error') {
          UI.setLayerStyle(l.id, 'error', 'style error', s.path + ' — ' + s.message);
          UI.log(l.id + '.sld: ' + s.message, 'err');
        } else {
          UI.setLayerStyle(l.id, 'missing');
        }
      }
      UI.setLayerSwatch(l.id, s.status === 'ok' ? s.color : 'var(--mute)');
    });
    result.strays.forEach(function (name) {
      UI.log(name + ' ignored: no layer is called "' + name.replace(/\.sld$/i, '') + '"', 'warn');
    });

    document.getElementById('map').style.backgroundColor = theme.background || '';
    if (terrain) {
      var bg = /^#[0-9a-f]{6}$/i.test(theme.background || '') ? theme.background : '#d8d4cc';
      var tc = theme.terrain || {};
      terrain.setColors(tc.shadow || window.Terrain.mix(bg, '#000000', 0.8),
                        tc.light || window.Terrain.mix(bg, '#ffffff', 0.85),
                        typeof tc.lightAmount === 'number' ? tc.lightAmount : 0.6);
    }
    if (theme.basemap !== null && theme.basemap !== state.basemapOn && !state.locked.has(BASEMAP)) {
      state.basemapOn = theme.basemap;
      applyBasemap();
      UI.setRowActive(BASEMAP, state.basemapOn);
    }
    UI.setActiveTheme(themeId, styled, cfg.layers.length);
    applySkin();
    if (announce) UI.log(announce + ' ' + theme.label + ' — ' + styled + '/' + cfg.layers.length + ' layers styled', 'ok');
  }

  // ── layer list ─────────────────────────────────────────────────────────
  function buildLayerList() {
  UI.buildLayers(rows, {
    order: state.order,
    isOn: function (id) {
      if (id === BASEMAP) return state.basemapOn;
      if (id === TERRAIN) return state.terrain.on;
      if (id === GRID) return state.gridOn;
      return state.active.has(id);
    },
    isLocked: function (id) { return state.locked.has(id); },
    onToggle: function (id) {
      if (id === TERRAIN) {
        state.terrain.on = !state.terrain.on;
        terrain.layer.setVisible(state.terrain.on);
        remember(KEY.terrain, state.terrain);
        showTerrainCredit();
        return state.terrain.on;
      }
      if (id === GRID) {
        state.gridOn = !state.gridOn;
        grid.setOn(state.gridOn);
        remember(KEY.grid, { on: state.gridOn });
        return state.gridOn;
      }
      if (id === BASEMAP) {
        state.basemapOn = !state.basemapOn;
        applyBasemap();
        return state.basemapOn;
      }
      var on = !state.active.has(id);
      if (on) state.active.add(id); else state.active.delete(id);
      olLayers(id).forEach(function (layer) { layer.setVisible(on); });
      saveLayers();
      updateBadges();
      return on;
    },
    isPartOn: partOn,
    onPart: function (id, fc) {
      var key = id + ':' + fc, on = !partOn(id, fc);
      if (on === partDefault(key)) delete state.parts[key]; else state.parts[key] = on;
      olLayers(id).forEach(function (layer) { layer.changed(); });
      saveLayers();
      return on;
    },
    onLock: function (id) {
      if (state.locked.has(id)) state.locked.delete(id); else state.locked.add(id);
      saveLayers();
      return state.locked.has(id);
    },
    onReorder: function (order) {
      state.order = order;
      applyOrder();
      saveLayers();
    },
    subs: (function () {
      var subs = {};
      subs[BASEMAP] = {
        label: 'Opacity', value: state.basemapOpacity, tip: 'How see-through the basemap is',
        onChange: function (v) {
          state.basemapOpacity = v;
          applyBasemap();
          remember(KEY.basemap, { opacity: v });
        },
      };
      if (terrain) subs[TERRAIN] = {
        label: 'Strength', value: state.terrain.strength, tip: 'How strong the hill shading is',
        onChange: function (v) {
          state.terrain.strength = v;
          terrain.setStrength(v);
          remember(KEY.terrain, state.terrain);
        },
      };
      return subs;
    })(),
  });
  UI.setLayerSwatch(TERRAIN, null);
  UI.setLayerSwatch(BASEMAP, '#e8e2d6');
  UI.setLayerStyle(TERRAIN, 'ok');
  UI.setLayerStyle(BASEMAP, 'ok');
  if (grid) {
    UI.setLayerSwatch(GRID, '#8c8c8c');
    UI.setLayerStyle(GRID, 'ok');
  }
  showTerrainCredit();
  }
  buildLayerList();

  function resetLayers() {
    state.order = defaultOrder();
    state.locked = new Set();
    state.active = new Set(cfg.layers.filter(function (l) { return l.on; }).map(function (l) { return l.id; }));
    state.parts = {};
    cfg.layers.forEach(function (l) {
      olLayers(l.id).forEach(function (layer) { layer.setVisible(state.active.has(l.id)); layer.changed(); });
    });
    state.basemapOpacity = 0.88;
    state.basemapOn = true;
    applyBasemap();
    state.terrain = { on: !!(cfg.terrain && cfg.terrain.on), strength: cfg.terrain ? cfg.terrain.strength : 0.6 };
    if (terrain) { terrain.layer.setVisible(state.terrain.on); terrain.setStrength(state.terrain.strength); }
    state.gridOn = !!(cfg.grid && cfg.grid.on !== false);
    if (grid) grid.setOn(state.gridOn);
    try {
      [KEY.layers, KEY.terrain, KEY.basemap, KEY.grid].forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) {}
    applyOrder();
    buildLayerList();
    updateBadges();
  }

  // ── panel and keys ─────────────────────────────────────────────────────
  var savedPanel = recall(KEY.panel);
  var panelHidden = savedPanel ? !!savedPanel.hidden : window.innerWidth < 640;
  function setPanel(hidden) {
    panelHidden = hidden;
    UI.setPanelHidden(hidden);
    remember(KEY.panel, { hidden: hidden });
  }
  setPanel(panelHidden);
  $('btn-panel').addEventListener('click', function () { setPanel(true); $('panel-open').focus(); });
  $('panel-open').addEventListener('click', function () { setPanel(false); $('btn-panel').focus(); });

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    var free = t === document.body || t === document.documentElement || $('map').contains(t);
    if (e.key === 'Tab' && !e.shiftKey && free) {
      e.preventDefault();
      setPanel(!panelHidden);
    } else if ((e.key === 'n' || e.key === 'N') && !e.shiftKey) {
      northUp();
    }
  });

  var nullIsland = window.NullIsland.init(map);
  window.Search.init({
    map: map,
    extra: nullIsland.find,
    padding: function () { return [90, 120, 110, panelHidden ? 90 : 360]; },
    reveal: function () { if (panelHidden) setPanel(false); },
  });

  window.Export.init({
    map: map,
    cloneLayers: function () {
      var out = [];
      map.getLayers().getArray().forEach(function (l) {
        if (!l.getVisible()) return;
        var common = { source: l.getSource(), zIndex: l.getZIndex(), opacity: l.getOpacity(),
                       minZoom: l.getMinZoom(), maxZoom: l.getMaxZoom() };
        if (terrain && l === terrain.layer) out.push(terrain.cloneLayer());
        else if (l instanceof ol.layer.VectorTile) out.push(new ol.layer.VectorTile(Object.assign(common, {
          style: l.getStyle(), declutter: l.getDeclutter ? l.getDeclutter() : false, renderBuffer: 64, renderMode: 'vector' })));
        else if (l instanceof ol.layer.Tile) out.push(new ol.layer.Tile(common));
      });
      if (grid) out = out.concat(grid.cloneLayers());
      return out;
    },
    info: function () {
      var t = currentTheme() || {};
      var own = !t.group || t.group === 'Custom';
      return { id: t.id, name: t.label, series: own ? '' : 'Inspired by ' + t.group,
               inspiredBy: own ? '' : t.group, terrainOn: !!(terrain && state.terrain.on) };
    },
  });

  updateBar();
  updateBadges();
  updateOverview();

  (async function init() {
    if (location.protocol === 'file:') {
      UI.log('opened as a file — styles cannot load. Start it with python serve.py instead.', 'err');
      return;
    }
    window.Styles.preload(recall(KEY.theme), layerIds);   // a returning visitor's game loads together with the list
    try {
      state.themes = await window.Styles.loadIndex();
    } catch (e) {
      UI.log(e.message, 'err');
      return;
    }
    if (!state.themes.length) {
      UI.log('styles/index.json lists no themes', 'err');
      return;
    }
    var wantedTheme = recall(KEY.theme);
    var first = state.themes.filter(function (t) { return t.id === wantedTheme; })[0] || state.themes[0];
    UI.buildThemes(state.themes, first.id,
      function (id) { if (id !== state.wanted) applyTheme(id, 'game:'); },
      function () {
        if (!state.theme) return;
        resetLayers();
        applyTheme(state.wanted || state.theme, 'styles reloaded, layers reset:', true);
      });
    await applyTheme(first.id, 'game:');
    UI.log('ready — move the map anywhere, layers load by themselves');
  })();
})();
