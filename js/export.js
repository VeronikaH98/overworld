/** export.js — save the map as a PNG, drawn by a second hidden map */
(function () {
  'use strict';

  var MAX_SIDE = 8192, MAX_PIXELS = 40e6;
  var KEY = 'overworld.export';

  function $(id) { return document.getElementById(id); }
  function cssVar(name) { return getComputedStyle(document.body).getPropertyValue(name).trim(); }

  function init(opt) {
    var map = opt.map, view = map.getView();
    var dlg = $('export'), btn = $('btn-export');
    var saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { saved = {}; }
    var st = {
      area: 'view',
      scale: saved.scale || 2,
      extras: Object.assign({ scalebar: true, north: true, title: true }, saved.extras || {}),
      box: null,
      busy: false,
    };
    function keep() {
      try { localStorage.setItem(KEY, JSON.stringify({ scale: st.scale, extras: st.extras })); } catch (e) {}
    }

    // ── the rectangle on the map ──
    var boxSrc = new ol.source.Vector();
    var boxLayer = new ol.layer.Vector({
      source: boxSrc,
      zIndex: 1001,
      style: function () {
        var acc = cssVar('--acc') || '#4CB8E8';
        return [
          new ol.style.Style({ stroke: new ol.style.Stroke({ color: 'rgba(0,0,0,.4)', width: 5 }) }),
          new ol.style.Style({
            stroke: new ol.style.Stroke({ color: acc, width: 2, lineDash: [8, 5] }),
            fill: new ol.style.Fill({ color: 'rgba(0,0,0,0.04)' }),
          }),
        ];
      },
    });
    map.addLayer(boxLayer);
    var dragBox = new ol.interaction.DragBox({ condition: ol.events.condition.always, className: 'export-dragbox' });
    dragBox.setActive(false);
    map.addInteraction(dragBox);
    var dragPan = map.getInteractions().getArray().filter(function (i) { return i instanceof ol.interaction.DragPan; })[0];

    function setDrawing(on) {
      dragBox.setActive(on);
      if (dragPan) dragPan.setActive(!on);
      map.getViewport().classList.toggle('export-drawing', on);
      refresh();
    }
    dragBox.on('boxend', function () {
      var g = dragBox.getGeometry().clone();
      st.box = { geom: g, rotation: view.getRotation() };
      boxSrc.clear();
      boxSrc.addFeature(new ol.Feature(g));
      setDrawing(false);
    });

    // ── sizes ──
    function boxCss() {
      var g = st.box.geom, centre = ol.extent.getCenter(g.getExtent()), res = view.getResolution();
      var xs = [], ys = [];
      g.getCoordinates()[0].forEach(function (c) {
        var p = [c[0] - centre[0], c[1] - centre[1]];
        ol.coordinate.rotate(p, -st.box.rotation);
        xs.push(p[0]); ys.push(p[1]);
      });
      var w = (Math.max.apply(null, xs) - Math.min.apply(null, xs)) / res;
      var h = (Math.max.apply(null, ys) - Math.min.apply(null, ys)) / res;
      return [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))];
    }
    function baseSize() {
      if (st.area === 'box') return st.box ? boxCss() : null;
      var s = map.getSize();
      return [Math.round(s[0]), Math.round(s[1])];
    }
    function fits(size, k) {
      return size[0] * k <= MAX_SIDE && size[1] * k <= MAX_SIDE && size[0] * size[1] * k * k <= MAX_PIXELS;
    }

    // ── the dialog ──
    function seg(boxId, value) {
      Array.prototype.forEach.call($(boxId).querySelectorAll('button'), function (b) {
        b.setAttribute('aria-checked', b.dataset.v === String(value) ? 'true' : 'false');
      });
    }
    function refresh() {
      seg('ex-area', st.area);
      seg('ex-scale', st.scale);
      var size = baseSize();
      var hint = $('ex-boxhint');
      hint.hidden = st.area !== 'box';
      if (st.area === 'box') {
        hint.innerHTML = '';
        if (dragBox.getActive()) hint.textContent = 'Drag on the map to draw the area.';
        else if (st.box) {
          hint.appendChild(document.createTextNode('Area drawn. '));
          var again = document.createElement('button');
          again.type = 'button'; again.className = 'link-btn'; again.textContent = 'Draw again';
          again.addEventListener('click', function () { setDrawing(true); });
          hint.appendChild(again);
        }
      }
      Array.prototype.forEach.call($('ex-scale').querySelectorAll('button'), function (b) {
        var ok = !size || fits(size, Number(b.dataset.v));
        b.disabled = !ok;
        b.title = ok ? '' : 'Too large for one image — choose a smaller area';
      });
      if (size && !fits(size, st.scale)) st.scale = [3, 2, 1].filter(function (k) { return fits(size, k); })[0] || 1;
      seg('ex-scale', st.scale);
      $('ex-size').textContent = size ? (size[0] * st.scale) + ' × ' + (size[1] * st.scale) + ' px' : '–';
      $('ex-save').disabled = st.busy || !size;
      ['scalebar', 'north', 'title'].forEach(function (k) { $('ex-' + k).checked = !!st.extras[k]; });
    }
    // ── share link: #map=zoom/lat/lon&game=id(&rot=degrees) ──
    function shareLink() {
      var v = opt.map.getView(), ll = ol.proj.toLonLat(v.getCenter());
      var rot = Math.round(v.getRotation() * 180 / Math.PI) % 360;
      var h = '#map=' + v.getZoom().toFixed(2) + '/' + ll[1].toFixed(5) + '/' + ll[0].toFixed(5);
      var id = opt.info().id;
      if (id) h += '&game=' + encodeURIComponent(id);
      if (rot) h += '&rot=' + rot;
      return location.origin + location.pathname + location.search + h;
    }
    function updateLink() { if (!dlg.hidden) $('ex-link').value = shareLink(); }
    opt.map.on('moveend', updateLink);
    $('ex-link').addEventListener('focus', function () { this.select(); });
    $('ex-copy').addEventListener('click', function () {
      var input = $('ex-link'), b = this;
      input.value = shareLink();
      function done(ok) {
        b.textContent = ok ? 'Copied' : 'Select & copy';
        if (!ok) { input.focus(); input.select(); }
        setTimeout(function () { b.textContent = 'Copy'; }, 1800);
      }
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(input.value).then(function () { done(true); }, function () { done(false); });
      else { input.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} done(ok); }
      try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'share-link/' + (opt.info().id || ''), title: 'Copied a link', event: true }); } catch (e) {}
    });

    function open(on) {
      dlg.hidden = !on;
      if (on) $('ex-link').value = shareLink();
      btn.setAttribute('aria-expanded', on ? 'true' : 'false');
      if (on) { refresh(); dlg.querySelector('#ex-area button[aria-checked="true"]').focus(); }
      else { setDrawing(false); st.box = null; boxSrc.clear(); st.area = 'view'; $('ex-status').textContent = ''; }
    }
    btn.addEventListener('click', function () { open(dlg.hidden); });
    document.addEventListener('keydown', function (e) {
      if ((e.key !== 'e' && e.key !== 'E') || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      var wasOpen = !dlg.hidden;
      open(!wasOpen);
      if (wasOpen) $('map').focus();
    });
    $('ex-close').addEventListener('click', function () { open(false); btn.focus(); });
    dlg.addEventListener('keydown', function (e) { if (e.key === 'Escape') { open(false); btn.focus(); } });
    $('ex-area').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      st.area = b.dataset.v;
      if (st.area === 'box' && !st.box) setDrawing(true);
      if (st.area === 'view') setDrawing(false);
      boxLayer.setVisible(st.area === 'box');
      refresh();
    });
    $('ex-scale').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b || b.disabled) return;
      st.scale = Number(b.dataset.v); keep(); refresh();
    });
    ['scalebar', 'north', 'title'].forEach(function (k) {
      $('ex-' + k).addEventListener('change', function (e) { st.extras[k] = e.target.checked; keep(); });
    });
    view.on('change:resolution', function () { if (!dlg.hidden) refresh(); });
    map.on('change:size', function () { if (!dlg.hidden) refresh(); });
    $('ex-save').addEventListener('click', save);

    // ── drawing the picture ──
    function waitRender(m) {
      return new Promise(function (resolve) {
        var t = setTimeout(resolve, 30000);
        m.once('rendercomplete', function () { clearTimeout(t); resolve(); });
      });
    }

    function phone() { return !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches); }
    function share(file) { return navigator.share({ files: [file], title: 'OVERWORLD map' }); }
    async function shareImage(file, px) {
      var status = $('ex-status');
      var done = function () { status.textContent = 'Image ready' + px + '. To keep it in Photos, choose “Save Image”.'; };
      try {
        await share(file);
        done();
      } catch (e) {
        if (e && e.name === 'AbortError') { status.textContent = 'Not saved.'; return; }
        // the browser allows the share sheet only straight after a tap: offer a button for it
        status.textContent = 'Image ready' + px + '. ';
        var b = document.createElement('button');
        b.type = 'button'; b.className = 'link-btn'; b.textContent = 'Save or share';
        b.addEventListener('click', function () {
          share(file).then(done).catch(function (err) { if (!err || err.name !== 'AbortError') status.textContent = 'Sharing is not available here.'; });
        });
        status.appendChild(b);
      }
    }

    async function save() {
      var size = baseSize();
      if (!size || st.busy) return;
      st.busy = true; refresh();
      $('ex-status').textContent = 'Drawing the image…';
      var k = st.scale, w = size[0], h = size[1];
      var centre = st.area === 'box' ? ol.extent.getCenter(st.box.geom.getExtent()) : view.getCenter();
      var rotation = st.area === 'box' ? st.box.rotation : view.getRotation();
      var bg = $('map').style.backgroundColor || '#f2efe9';

      var holder = document.createElement('div');
      holder.style.cssText = 'position:fixed;top:0;left:' + (-w - 200) + 'px;width:' + w + 'px;height:' + h + 'px;pointer-events:none;';
      document.body.appendChild(holder);
      var emap = new ol.Map({
        target: holder,
        pixelRatio: k,
        layers: opt.cloneLayers(),
        controls: [],
        interactions: [],
        view: new ol.View({ projection: view.getProjection(), center: centre, resolution: view.getResolution(), rotation: rotation }),
      });
      try {
        await Promise.all([
          waitRender(emap),
          document.fonts ? document.fonts.load('600 16px "Saira Semi Condensed"') : null,
          document.fonts ? document.fonts.load('700 16px "TeX Gyre Heros"') : null,
        ]);
        var out = document.createElement('canvas');
        out.width = w * k; out.height = h * k;
        var ctx = out.getContext('2d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, out.width, out.height);
        Array.prototype.forEach.call(holder.querySelectorAll('.ol-layer canvas, canvas.ol-layer'), function (c) {
          if (!c.width || !c.height) return;
          var op = c.parentNode.style.opacity || c.style.opacity;
          ctx.globalAlpha = op === '' ? 1 : Number(op);
          var m = (c.style.transform || '').match(/^matrix\(([^(]*)\)$/);
          var mt = m ? m[1].split(',').map(Number)
                     : [parseFloat(c.style.width) / c.width, 0, 0, parseFloat(c.style.height) / c.height, 0, 0];
          ctx.setTransform(mt[0] * k, mt[1] * k, mt[2] * k, mt[3] * k, mt[4] * k, mt[5] * k);
          ctx.drawImage(c, 0, 0);
        });
        ctx.globalAlpha = 1;
        ctx.setTransform(k, 0, 0, k, 0, 0);
        decorate(ctx, w, h, { centre: centre, rotation: rotation, resolution: view.getResolution() });

        var blob = await new Promise(function (r) { out.toBlob(r, 'image/png'); });
        var info = opt.info();
        var stamp = new Date().toISOString().slice(0, 10);
        var name = 'overworld_' + (info.id || 'map') + '_' + stamp + '.png';
        var px = ' (' + out.width + ' × ' + out.height + ' px)';
        var file = typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
        // phones: the share sheet, since a download lands in Files, not in the photo gallery
        if (phone() && file && navigator.canShare && navigator.canShare({ files: [file] })) {
          await shareImage(file, px);
        } else {
          var a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = name;
          document.body.appendChild(a); a.click(); a.remove();
          setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
          $('ex-status').textContent = 'Saved: ' + name + px;
        }
        // visitor counter (GoatCounter): only a number, nothing personal
        try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'export-image/' + info.id, title: 'Saved an image', event: true }); } catch (e) {}
      } catch (e) {
        $('ex-status').textContent = 'The image could not be made: ' + e.message;
      } finally {
        emap.setTarget(null);
        holder.remove();
        st.busy = false; refresh();
      }
    }

    // ── what goes on top of the map ──
    function roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
    }
    function panel(ctx, x, y, w, h) {
      ctx.save();
      ctx.globalAlpha = 0.88;
      ctx.fillStyle = cssVar('--glass-solid') || '#16181c';
      roundRect(ctx, x, y, w, h, 8); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = cssVar('--line') || 'rgba(255,255,255,.12)'; ctx.lineWidth = 1;
      roundRect(ctx, x + 0.5, y + 0.5, w - 1, h - 1, 8); ctx.stroke();
      ctx.restore();
    }
    var UI_FONT = '"Saira Semi Condensed", system-ui, sans-serif';

    function decorate(ctx, w, h, v) {
      var info = opt.info();
      var text = cssVar('--text') || '#f2f0ea', mute = cssVar('--mute') || '#aaa', acc = cssVar('--acc') || '#4CB8E8';
      var pad = 12;

      var src = ['© OpenStreetMap contributors', 'OpenFreeMap © OpenMapTiles'].concat(info.terrainOn ? ['relief © Mapterhorn'] : []);
      var note = 'OVERWORLD' + (info.inspiredBy ? ' — style inspired by ' + info.inspiredBy + ' (fan project)' : '');
      var room = Math.max(60, w - 2 * pad - 16), size = 11, lines;
      function layout(px) {
        ctx.font = '500 ' + px + 'px ' + UI_FONT;
        var out = [], cur = '';
        src.forEach(function (part) {
          var next = cur ? cur + ' · ' + part : part;
          if (cur && ctx.measureText(next).width > room) { out.push(cur); cur = part; } else cur = next;
        });
        out.push(cur);
        return out;
      }
      for (;;) {
        lines = layout(size);
        var widest = Math.max.apply(null, lines.concat([note]).map(function (l) { return ctx.measureText(l).width; }));
        if (widest <= room || size <= 7) break;
        size -= 0.5;
      }
      ctx.font = '500 ' + size + 'px ' + UI_FONT;
      var lh = Math.round(size * 1.35);
      var tw = Math.max.apply(null, lines.concat([note]).map(function (l) { return ctx.measureText(l).width; }));
      var bw = Math.min(tw, room) + 16, bh = (lines.length + 1) * lh + 10, bx = w - bw - pad, by = h - bh - pad;
      panel(ctx, bx, by, bw, bh);
      ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'right';
      lines.forEach(function (l, i) { ctx.fillStyle = text; ctx.fillText(l, bx + bw - 8, by + 5 + lh * (i + 1) - 3); });
      ctx.fillStyle = mute; ctx.fillText(note, bx + bw - 8, by + 5 + lh * (lines.length + 1) - 3, room);

      if (st.extras.scalebar) {
        var ground = ol.proj.getPointResolution(view.getProjection(), v.resolution, v.centre, 'm');
        var target = 110 * ground, p = Math.pow(10, Math.floor(Math.log10(target))), len = p;
        [1, 2, 5, 10].forEach(function (f) { if (f * p <= target) len = f * p; });
        var px = len / ground;
        var label = len >= 1000 ? (len / 1000) + ' km' : len + ' m';
        var sw = px + 24, sh = 34, sx = pad, sy = h - sh - pad;
        panel(ctx, sx, sy, sw, sh);
        ctx.strokeStyle = text; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(sx + 12, sy + 16); ctx.lineTo(sx + 12, sy + 24); ctx.lineTo(sx + 12 + px, sy + 24); ctx.lineTo(sx + 12 + px, sy + 16); ctx.stroke();
        ctx.font = '600 11px ' + UI_FONT; ctx.textAlign = 'center'; ctx.fillStyle = text;
        ctx.fillText(label, sx + 12 + px / 2, sy + 18);
      }

      if (st.extras.north) {
        var r = 24, cx = w - pad - r, cy = pad + r;
        ctx.save();
        ctx.globalAlpha = 0.88; ctx.fillStyle = cssVar('--glass-solid') || '#16181c';
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.translate(cx, cy); ctx.rotate(v.rotation);
        ctx.fillStyle = acc; ctx.beginPath(); ctx.moveTo(0, -15); ctx.lineTo(6, 0); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = mute; ctx.beginPath(); ctx.moveTo(0, 15); ctx.lineTo(6, 0); ctx.lineTo(-6, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = text; ctx.font = '700 8px ' + UI_FONT; ctx.textAlign = 'center';
        ctx.fillText('N', 0, -16);
        ctx.restore();
      }

      if (st.extras.title && info.name) {
        ctx.font = '600 20px ' + UI_FONT;
        var nameW = ctx.measureText(info.name).width;
        ctx.font = '500 11px ' + UI_FONT;
        var subW = info.series ? ctx.measureText(info.series).width : 0;
        var tw2 = Math.max(nameW, subW, 90) + 24, th = info.series ? 66 : 52;
        panel(ctx, pad, pad, tw2, th);
        ctx.textAlign = 'left';
        ctx.fillStyle = acc; ctx.font = '700 11px "TeX Gyre Heros", Helvetica, Arial, sans-serif';
        if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
        ctx.fillText('OVERWORLD', pad + 12, pad + 18);
        if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
        ctx.fillStyle = text; ctx.font = '600 20px ' + UI_FONT;
        ctx.fillText(info.name, pad + 12, pad + 40);
        if (info.series) { ctx.fillStyle = mute; ctx.font = '500 11px ' + UI_FONT; ctx.fillText(info.series, pad + 12, pad + 56); }
      }
    }
  }

  window.Export = { init: init };
})();
