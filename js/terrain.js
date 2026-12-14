/** terrain.js — shaded relief from Mapterhorn elevation tiles */
(function () {
  'use strict';

  var EARTH = 40075016.686;

  function create(opt) {
    var S = opt.tileSize || 512;
    var url = opt.url;
    var maxZoom = opt.maxZoom || 16;
    var baseZoom = opt.baseZoom || 12;
    var sunAz = (opt.sunAzimuth !== undefined ? opt.sunAzimuth : 315) * Math.PI / 180;
    var sunAlt = (opt.sunAltitude !== undefined ? opt.sunAltitude : 45) * Math.PI / 180;
    var Lx = Math.cos(sunAlt) * Math.sin(sunAz);
    var Ly = -Math.cos(sunAlt) * Math.cos(sunAz);
    var Lz = Math.sin(sunAlt);
    var FLAT = Lz;

    function exaggeration(z) {
      return opt.exaggeration ? opt.exaggeration(z) : Math.pow(2, Math.max(0, 13 - z) * 0.45);
    }

    // ── activity (for the status line) ──
    var pending = 0, failed = 0, listener = function () {};
    function report() { listener({ pending: pending, failed: failed }); }

    // ── elevation tiles ──
    var memo = new Map();
    var MEMO_MAX = 24;
    var missing = new Set();

    function remember(key, p) {
      memo.set(key, p);
      if (memo.size > MEMO_MAX) memo.delete(memo.keys().next().value);
    }

    var canvas = null, ctx = null;
    function pixels(bitmap) {
      if (!canvas) {
        canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(S, S) : document.createElement('canvas');
        canvas.width = S; canvas.height = S;
        ctx = canvas.getContext('2d', { willReadFrequently: true });
      }
      ctx.clearRect(0, 0, S, S);
      ctx.drawImage(bitmap, 0, 0, S, S);
      return ctx.getImageData(0, 0, S, S).data;
    }

    function download(z, x, y) {
      var key = z + '/' + x + '/' + y;
      if (missing.has(key)) return Promise.resolve(null);
      if (memo.has(key)) return memo.get(key);
      var p = fetch(url.replace('{z}', z).replace('{x}', x).replace('{y}', y), { mode: 'cors' })
        .then(function (r) {
          if (r.status === 404 || r.status === 204) { missing.add(key); return null; }
          if (!r.ok) throw new Error('HTTP ' + r.status);
          return r.blob();
        })
        .then(function (blob) { return blob ? createImageBitmap(blob) : null; })
        .then(function (bmp) {
          if (!bmp) return null;
          var d = pixels(bmp);
          if (bmp.close) bmp.close();
          var h = new Float32Array(S * S);
          for (var i = 0, j = 0; i < h.length; i++, j += 4) {
            h[i] = d[j] * 256 + d[j + 1] + d[j + 2] / 256 - 32768;
          }
          return h;
        });
      remember(key, p);
      p.catch(function () { memo.delete(key); });
      return p;
    }

    function quarter(parent, qx, qy) {
      var out = new Float32Array(S * S);
      var half = S / 2, ox = qx * half, oy = qy * half, last = S - 1;
      for (var r = 0; r < S; r++) {
        var py = oy + (r + 0.5) / 2 - 0.5;
        var y0 = Math.max(0, Math.floor(py)), y1 = Math.min(last, y0 + 1), fy = Math.max(0, py - y0);
        for (var c = 0; c < S; c++) {
          var px = ox + (c + 0.5) / 2 - 0.5;
          var x0 = Math.max(0, Math.floor(px)), x1 = Math.min(last, x0 + 1), fx = Math.max(0, px - x0);
          var a = parent[y0 * S + x0], b = parent[y0 * S + x1];
          var cc = parent[y1 * S + x0], d = parent[y1 * S + x1];
          out[r * S + c] = (a + (b - a) * fx) * (1 - fy) + (cc + (d - cc) * fx) * fy;
        }
      }
      return out;
    }

    function heights(z, x, y) {
      return download(z, x, y).then(function (h) {
        if (h || z <= 0) return h;
        if (z <= baseZoom) return null;
        return heights(z - 1, x >> 1, y >> 1).then(function (p) {
          return p ? quarter(p, x & 1, y & 1) : null;
        });
      });
    }

    // ── hillshade ──
    var FLAT_TILE = new Uint8Array(S * S).fill(128);

    function shade(h, z, y) {
      if (!h) return FLAT_TILE;
      var n = Math.pow(2, z);
      var lat = Math.atan(Math.sinh(Math.PI * (1 - 2 * (y + 0.5) / n)));
      var cell = EARTH / (S * n) * Math.cos(lat);
      var k = exaggeration(z) / (8 * cell);
      var out = new Uint8Array(S * S);
      var last = S - 1;
      for (var r = 0; r < S; r++) {
        var r0 = r > 0 ? r - 1 : 0, r1 = r < last ? r + 1 : last;
        var ky = k * 2 / (r1 - r0);
        var ru = r0 * S, rm = r * S, rd = r1 * S;
        for (var c = 0; c < S; c++) {
          var cl = c > 0 ? c - 1 : 0, cr = c < last ? c + 1 : last;
          var kx = k * 2 / (cr - cl);
          var a = h[ru + cl], b = h[ru + c], cc = h[ru + cr];
          var d = h[rm + cl], f = h[rm + cr];
          var g = h[rd + cl], hh = h[rd + c], i = h[rd + cr];
          var dzdx = ((cc + 2 * f + i) - (a + 2 * d + g)) * kx;
          var dzdy = ((g + 2 * hh + i) - (a + 2 * b + cc)) * ky;
          var cos = (Lz - dzdx * Lx - dzdy * Ly) / Math.sqrt(1 + dzdx * dzdx + dzdy * dzdy);
          if (cos < 0) cos = 0;
          var s = cos >= FLAT ? (cos - FLAT) / (1 - FLAT) : (cos - FLAT) / FLAT;
          out[rm + c] = Math.round(128 + 127 * s);
        }
      }
      return out;
    }

    // ── map layer ──
    var source = new ol.source.DataTile({
      loader: function (z, x, y) {
        return heights(z, x, y).then(function (h) { return shade(h, z, y); });
      },
      tileSize: S,
      maxZoom: maxZoom,
      bandCount: 1,
      interpolate: true,
      wrapX: true,
      transition: 0,
      attributions: opt.attribution || '© Mapterhorn',
    });
    source.on('tileloadstart', function () { pending++; report(); });
    source.on('tileloadend', function () { pending = Math.max(0, pending - 1); report(); });
    source.on('tileloaderror', function () { pending = Math.max(0, pending - 1); failed++; report(); });

    var s = ['-', ['*', ['band', 1], 255 / 127], 128 / 127];
    var vars = { sr: 0, sg: 0, sb: 0, lr: 255, lg: 255, lb: 255, strength: 0.6, light: 0.6 };
    function makeLayer(o) {
      return new ol.layer.WebGLTile(Object.assign({
        source: source,
        style: {
          variables: Object.assign({}, vars),
          color: ['case',
            ['<', s, 0],
            ['color', ['var', 'sr'], ['var', 'sg'], ['var', 'sb'], ['*', ['-', 0, s], ['var', 'strength']]],
            ['color', ['var', 'lr'], ['var', 'lg'], ['var', 'lb'], ['*', s, ['*', ['var', 'strength'], ['var', 'light']]]],
          ],
        },
      }, o));
    }
    var layer = makeLayer({ zIndex: opt.zIndex || 0, visible: !!opt.visible });
    function update(v) { Object.assign(vars, v); layer.updateStyleVariables(v); }

    function rgb(hex) {
      var m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
      if (!m) return null;
      var v = parseInt(m[1], 16);
      return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
    }

    var strength = 0.6;
    var lightShare = 0.6;
    return {
      layer: layer,
      source: source,
      setColors: function (shadow, light, lightAmount) {
        var a = rgb(shadow) || [0, 0, 0], b = rgb(light) || [255, 255, 255];
        if (typeof lightAmount === 'number') lightShare = lightAmount;
        update({ sr: a[0], sg: a[1], sb: a[2], lr: b[0], lg: b[1], lb: b[2], light: lightShare });
      },
      setStrength: function (v) {
        strength = Math.max(0, Math.min(1, v));
        update({ strength: strength });
      },
      onActivity: function (fn) { listener = fn; },
      cloneLayer: function () {
        return makeLayer({ zIndex: layer.getZIndex(), visible: layer.getVisible(), opacity: layer.getOpacity() });
      },
    };
  }

  function mix(hexA, hexB, t) {
    var a = parseInt(hexA.slice(1), 16), b = parseInt(hexB.slice(1), 16);
    function ch(v, sh) { return (v >> sh) & 255; }
    var out = [16, 8, 0].map(function (sh) { return Math.round(ch(a, sh) + (ch(b, sh) - ch(a, sh)) * t); });
    return '#' + out.map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }

  window.Terrain = { create: create, mix: mix };
})();
