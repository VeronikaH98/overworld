/** search.js — place search (Photon by komoot) and coordinates */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }

  var ZOOM_FOR = {
    country: 6, state: 8, county: 10, region: 9, city: 12, town: 13, district: 13, locality: 14,
    village: 14, suburb: 14, quarter: 15, neighbourhood: 15, hamlet: 15, street: 17, house: 18,
  };

  function init(opt) {
    var cfg = window.CONFIG.search || {};
    var map = opt.map, view = map.getView();
    var box = $('search'), input = $('search-input'), list = $('search-results'), clear = $('search-clear');
    var results = [], sel = -1, timer = null, asked = 0, ctrl = null;

    var pinEl = el('div', 'search-pin');
    pinEl.setAttribute('aria-hidden', 'true');
    pinEl.innerHTML = '<svg viewBox="0 0 28 36"><path class="pin-body" d="M14 35C14 35 3 21.5 3 13.5a11 11 0 0 1 22 0C25 21.5 14 35 14 35Z"/>' +
      '<circle class="pin-dot" cx="14" cy="13.5" r="4.2"/></svg>';
    var pin = new ol.Overlay({ element: pinEl, positioning: 'bottom-center', stopEvent: false });
    map.addOverlay(pin);

    function clearMarks() { pin.setPosition(undefined); }
    map.on('singleclick', function () { if (pin.getPosition()) clearMarks(); });

    // fair use of the free service: at most one question per second, repeated ones from memory
    var MIN_GAP = 1000, lastSent = 0, waitTimer = null;
    var memory = new Map();
    function remember(key, items) {
      memory.set(key, items);
      if (memory.size > 40) memory.delete(memory.keys().next().value);
    }

    function open(on) {
      list.hidden = !on;
      input.setAttribute('aria-expanded', on ? 'true' : 'false');
    }
    function setSel(i) {
      sel = i;
      Array.prototype.forEach.call(list.querySelectorAll('.sr-item'), function (li, k) {
        li.classList.toggle('active', k === i);
        li.setAttribute('aria-selected', k === i ? 'true' : 'false');
        if (k === i) { input.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); }
      });
      if (i < 0) input.removeAttribute('aria-activedescendant');
    }

    function render(items, note) {
      results = items;
      list.innerHTML = '';
      items.forEach(function (r, i) {
        var li = el('li', 'sr-item');
        li.id = 'sr-' + i;
        li.setAttribute('role', 'option');
        li.appendChild(el('span', 'sr-name', r.name));
        var meta = el('span', 'sr-meta');
        if (r.type) meta.appendChild(el('span', 'sr-type', r.type));
        if (r.where) meta.appendChild(el('span', 'sr-where', r.where));
        li.appendChild(meta);
        li.addEventListener('mousedown', function (e) { e.preventDefault(); go(i); });
        li.addEventListener('mousemove', function () { if (sel !== i) setSel(i); });
        list.appendChild(li);
      });
      if (note) list.appendChild(el('li', 'sr-note', note));
      list.appendChild(el('li', 'sr-credit', 'Search by Photon (komoot) · © OpenStreetMap'));
      open(true);
      setSel(items.length ? 0 : -1);
    }

    function parseCoords(q) {
      var m = /^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(q);
      if (!m) return null;
      var a = parseFloat(m[1]), b = parseFloat(m[2]);
      if (Math.abs(a) > 90 && Math.abs(b) <= 90) { var t = a; a = b; b = t; }
      if (Math.abs(a) > 90 || Math.abs(b) > 180) return null;
      return { lat: a, lon: b };
    }

    function photonItem(f) {
      var p = f.properties || {};
      var where = [];
      [p.street && p.housenumber ? p.street + ' ' + p.housenumber : p.street,
       p.district, p.city !== p.name ? p.city : null, p.state, p.country].forEach(function (v) {
        if (v && where.indexOf(v) < 0 && v !== p.name) where.push(v);
      });
      var type = (p.osm_value || p.type || '').replace(/_/g, ' ');
      return {
        name: p.name || [p.street, p.housenumber].filter(Boolean).join(' ') || type,
        type: type,
        where: where.slice(-3).join(', '),
        lonlat: f.geometry && f.geometry.coordinates,
        extent: p.extent,
        kind: p.type,
      };
    }

    function ask(q) {
      var secret = opt.extra ? opt.extra(q) : [];
      if (secret.length) { asked++; render(secret); return; }
      var c = parseCoords(q);
      if (c) {
        render([{ name: c.lat.toFixed(5) + ', ' + c.lon.toFixed(5), type: 'coordinates', where: 'go to this point',
                  lonlat: [c.lon, c.lat], kind: 'house' }]);
        return;
      }
      var centre0 = ol.proj.toLonLat(view.getCenter());
      var key = q.toLowerCase() + '|' + centre0[0].toFixed(1) + '|' + centre0[1].toFixed(1);
      if (memory.has(key)) { asked++; render(memory.get(key)); return; }
      var wait = lastSent + MIN_GAP - Date.now();
      if (wait > 0) {
        clearTimeout(waitTimer);
        waitTimer = setTimeout(function () { ask(q); }, wait);
        return;
      }
      lastSent = Date.now();
      var mine = ++asked;
      if (ctrl) ctrl.abort();
      ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var centre = ol.proj.toLonLat(view.getCenter());
      var url = (cfg.url || 'https://photon.komoot.io/api/') +
        '?q=' + encodeURIComponent(q) + '&limit=' + (cfg.limit || 6) +
        '&lang=' + encodeURIComponent(cfg.lang || 'en') +
        '&lat=' + centre[1].toFixed(4) + '&lon=' + centre[0].toFixed(4);
      box.classList.add('busy');
      fetch(url, ctrl ? { signal: ctrl.signal } : {})
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (j) {
          if (mine !== asked) return;
          var items = (j.features || []).map(photonItem);
          if (items.length) remember(key, items);
          render(items, items.length ? null : 'Nothing found for “' + q + '”. Check the spelling or add the country.');
        })
        .catch(function (e) {
          if (e.name === 'AbortError' || mine !== asked) return;
          render([], 'Search is not reachable right now (' + e.message + '). Coordinates still work: 48.14, 17.10');
        })
        .then(function () { if (mine === asked) box.classList.remove('busy'); });
    }

    function go(i) {
      var r = results[i];
      if (!r || !r.lonlat) return;
      open(false);
      input.value = r.name;
      clear.hidden = false;
      if (r.action) { clearMarks(); r.action(); input.blur(); return; }
      var centre = ol.proj.fromLonLat(r.lonlat);
      pin.setPosition(centre);
      pinEl.classList.remove('drop'); void pinEl.offsetWidth; pinEl.classList.add('drop');
      var pad = opt.padding ? opt.padding() : [80, 80, 100, 80];
      if (r.extent && r.extent.length === 4) {
        var ext = ol.proj.transformExtent([r.extent[0], r.extent[3], r.extent[2], r.extent[1]], 'EPSG:4326', view.getProjection());
        view.fit(ext, { padding: pad, maxZoom: 17, duration: 700 });
      } else {
        var z = ZOOM_FOR[r.kind] || 16;
        view.fit(ol.extent.boundingExtent([centre]), { padding: pad, maxZoom: z, duration: 700 });
      }
      input.blur();
    }

    function reset() {
      input.value = '';
      clear.hidden = true;
      open(false);
      results = [];
      clearMarks();
    }

    input.addEventListener('input', function () {
      var q = input.value.trim();
      clear.hidden = !input.value;
      clearTimeout(timer);
      clearTimeout(waitTimer);
      if (q.length < 2) { open(false); return; }
      timer = setTimeout(function () { ask(q); }, parseCoords(q) ? 0 : 280);
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); if (list.hidden) open(true); setSel((sel + 1) % results.length); }
      else if (e.key === 'ArrowUp' && results.length) { e.preventDefault(); setSel((sel - 1 + results.length) % results.length); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        if (!list.hidden && results.length) go(Math.max(0, sel));
        else if (input.value.trim().length >= 2) ask(input.value.trim());
      } else if (e.key === 'Escape') {
        e.preventDefault();
        if (!list.hidden) open(false); else if (input.value) reset(); else input.blur();
      }
    });
    input.addEventListener('focus', function () { if (results.length && input.value.trim().length >= 2) open(true); });
    input.addEventListener('blur', function () { setTimeout(function () { open(false); }, 120); });
    clear.addEventListener('mousedown', function (e) { e.preventDefault(); });
    clear.addEventListener('click', function () { reset(); input.focus(); });

    document.addEventListener('keydown', function (e) {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
      var t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      e.preventDefault();
      if (opt.reveal) opt.reveal();
      input.focus();
      input.select();
    });
  }

  window.Search = { init: init };
})();
