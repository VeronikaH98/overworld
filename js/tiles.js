/** tiles.js — OpenStreetMap vector tiles: the tile source and each layer's object picker */
(function () {
  'use strict';

  function createSource(onActivity, opts) {
    opts = opts || {};
    var base = window.CONFIG.tiles;
    var own = opts.tileZoom !== undefined;
    var o = {
      format: new ol.format.MVT({ layerName: 'layer', layers: opts.layers || undefined }),
      url: own ? opts.url : (opts.url || base.url),
      attributions: (own ? opts.attributions : base.attributions) || '© OpenStreetMap contributors',
      transition: 0,
    };
    if (own) {
      o.tileGrid = ol.tilegrid.createXYZ({ tileSize: 512, minZoom: opts.tileZoom, maxZoom: opts.tileZoom });
    } else {
      o.maxZoom = base.maxZoom;
    }
    var source = new ol.source.VectorTile(o);
    if (!onActivity) return source;

    var pending = 0;
    var failed = 0;
    function report() { onActivity({ pending: pending, failed: failed }); }
    source.on('tileloadstart', function () { pending++; report(); });
    source.on('tileloadend', function () { pending = Math.max(0, pending - 1); report(); });
    source.on('tileloaderror', function () { pending = Math.max(0, pending - 1); failed++; report(); });
    source.resetFailed = function () { failed = 0; report(); };
    return source;
  }

  function classifier(layerCfg) {
    var from = {};
    layerCfg.from.forEach(function (name) { from[name] = true; });
    var byLayer = layerCfg.kindsByLayer || null;
    return function (feature) {
      var tl = feature.get('layer');
      if (!from[tl]) return null;
      var kinds = (byLayer && byLayer[tl]) || layerCfg.kinds;
      var any = kinds['*'] || null;
      var kind = feature.get('kind');
      if (kind === undefined || kind === null) return any;
      if (layerCfg.linkSuffix && feature.get('link')) kind = kind + '_link';
      return kinds.hasOwnProperty(kind) ? kinds[kind] : any;
    };
  }

  function layerStyle(layerCfg, style, skip) {
    var classify = classifier(layerCfg);
    var current = null;
    var fclass = null;
    var upper = layerCfg.upper ? new Set(layerCfg.upper) : null;
    var proxy = {
      get: function (name) {
        if (name === 'fclass') return fclass;
        var v = current.get(name);
        return upper && typeof v === 'string' && upper.has(name) ? v.toUpperCase() : v;
      },
      getGeometry: function () { return current.getGeometry(); },
    };
    return function (feature, resolution) {
      var fc = classify(feature);
      if (!fc) return undefined;
      if (skip && skip(feature, fc, resolution)) return undefined;
      if (typeof style !== 'function') return style;
      current = feature;
      fclass = fc;
      return style(proxy, resolution);
    };
  }

  window.Tiles = { createSource: createSource, layerStyle: layerStyle };
})();
