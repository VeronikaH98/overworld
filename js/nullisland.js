/** nullisland.js — the easter egg at 0° N, 0° E */
(function () {
  'use strict';

  function norm(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
  }

  function init(map) {
    var cfg = window.CONFIG.nullIsland || {};
    var view = map.getView();
    var words = (cfg.words || ['null island']).map(norm);
    var minZoom = cfg.minZoom || 7;

    var el = document.createElement('div');
    el.className = 'null-island' + (cfg.cutout ? ' cutout' : '');
    el.hidden = true;
    el.innerHTML =
      '<div class="ni-photo">' +
        '<img class="ni-plain" alt="Null Island" draggable="false">' +
        '<img class="ni-beer" alt="" draggable="false" hidden>' +
        '<div class="ni-bubble" role="status" aria-live="polite" hidden></div>' +
      '</div>' +
      '<span class="ni-dot" aria-hidden="true"></span>' +
      '<div class="ni-card"><b></b><span>0° N · 0° E</span><i>where lost coordinates wash ashore</i>' +
        '<a class="ni-link" target="_blank" rel="noopener" hidden></a></div>';
    el.querySelector('.ni-plain').src = cfg.photo;
    el.querySelector('b').textContent = cfg.caption || 'Null Island';
    var link = el.querySelector('.ni-link');
    if (cfg.link && cfg.link.url) {
      link.href = cfg.link.url;
      link.textContent = cfg.link.text || cfg.link.url;
      link.hidden = false;
      link.title = 'Opens Instagram in a new tab';
    }

    var photo = el.querySelector('.ni-photo');
    var glass = el.querySelector('.ni-beer');
    var c = cfg.cheers;
    var cheers = !!(c && c.glass && c.at);
    var raised = false;
    if (cheers) {
      glass.src = c.glass;
      glass.hidden = false;
      glass.style.setProperty('--bx', c.at[0] + '%');
      glass.style.setProperty('--by', c.at[1] + '%');
      glass.style.setProperty('--bw', c.at[2] + '%');
      var sm = c.small || { scale: 0.65, shift: [0, 0] };
      glass.style.setProperty('--small', 'translate(' + sm.shift[0] + '%, ' + sm.shift[1] + '%) scale(' + sm.scale + ')');
      glass.style.setProperty('--big', String(c.big || 1));
    }
    function clink() {
      glass.classList.remove('clink'); void glass.offsetWidth; glass.classList.add('clink');
    }
    var T = cfg.toasts || null;
    var bubble = el.querySelector('.ni-bubble');
    var deck = [], said = 0, bubbleTimer = null, toastsLoading = null;
    if (T) {
      bubble.style.left = (T.at ? T.at[0] : 43) + '%';
      bubble.style.top = (T.at ? T.at[1] : 47) + '%';
    }
    function loadToasts() {
      if (toastsLoading || !T || !T.file) return toastsLoading;
      toastsLoading = fetch(T.file).then(function (r) { return r.ok ? r.text() : ''; }).then(function (txt) {
        deck.pool = txt.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
      }).catch(function () { deck.pool = []; });
      return toastsLoading;
    }
    function nextToast() {
      if (said++ === 0 && T.first) return T.first;
      var pool = deck.pool || [];
      if (!pool.length) return T.first || 'Cheers!';
      if (!deck.length) {
        deck.push.apply(deck, pool);
        for (var i = deck.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
        if (deck[deck.length - 1] === bubble.textContent && deck.length > 1) deck.unshift(deck.pop());
      }
      return deck.pop();
    }
    function sayToast() {
      if (!T) return;
      bubble.textContent = nextToast();
      bubble.hidden = false;
      bubble.style.setProperty('--ni-fade', Math.max(0.5, (T.seconds || 3.2) - 0.4) + 's');
      bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(function () { bubble.hidden = true; }, (T.seconds || 3.2) * 1000);
    }

    function enter() {
      if (!cheers) return;
      loadToasts();
      if (!raised) {
        raised = true;
        el.classList.add('raised');
        try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'null-island-cheers', title: 'Cheers on Null Island', event: true }); } catch (e) {}
      }
      el.classList.add('near');
      clink();
      sayToast();
    }
    function leave() { el.classList.remove('near'); }
    photo.addEventListener('mouseenter', enter);
    photo.addEventListener('mouseleave', leave);
    photo.addEventListener('touchstart', function () { if (el.classList.contains('near')) leave(); else enter(); }, { passive: true });

    var ov = new ol.Overlay({ element: el, position: [0, 0], positioning: 'top-left', stopEvent: false });
    map.addOverlay(ov);

    function update() {
      el.hidden = !(view.getZoom() >= minZoom);
      if (el.hidden) leave(); else loadToasts();
    }
    view.on('change:resolution', update);
    update();

    function visit() {
      // visitor counter (GoatCounter): only a number, nothing personal
      try { if (window.goatcounter && window.goatcounter.count) window.goatcounter.count({ path: 'found-null-island', title: 'Found Null Island', event: true }); } catch (e) {}
      var z = view.getZoom(), c = view.getCenter();
      var dist = Math.sqrt(c[0] * c[0] + c[1] * c[1]);
      var steps = [];
      if (dist > 2e6 && z > 4) steps.push({ zoom: 3.5, duration: 700 });
      steps.push({ center: [0, 0], duration: dist > 2e6 ? 1100 : 600 });
      steps.push({ zoom: 10, duration: 900 });
      view.animate.apply(view, steps.concat([function () {
        el.classList.remove('drop'); void el.offsetWidth; el.classList.add('drop');
      }]));
    }

    function find(q) {
      var n = norm(q);
      var hit = words.some(function (w) { return w === n || (n.length >= 7 && w.indexOf(n) === 0); });
      if (!hit) return [];
      return [{ name: cfg.caption || 'Null Island', type: 'island', where: '0° N, 0° E · Gulf of Guinea',
                lonlat: [0, 0], action: visit }];
    }

    return { find: find, visit: visit };
  }

  window.NullIsland = { init: init };
})();
