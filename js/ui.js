/** ui.js — panel and status bar (no map logic: app.js drives it) */
(function () {
  'use strict';

  function $(id) { return document.getElementById(id); }
  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }
  var icon = function (name) { return window.Icons.el(name); };
  function iconBtn(name) { var b = el('button', 'icon-btn'); b.appendChild(icon(name)); return b; }

  // ── messages ──
  var problems = 0;
  function log(msg, type) {
    var box = $('log');
    box.appendChild(el('div', type ? 'log-' + type : 'log-line', msg));
    while (box.children.length > 120) box.removeChild(box.firstChild);
    box.scrollTop = box.scrollHeight;
    if (type === 'warn' || type === 'err') {
      problems++;
      var c = $('log-count');
      c.textContent = problems;
      c.hidden = false;
    }
  }
  function setLogOpen(open) {
    $('log-box').hidden = !open;
    $('tile-status').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      problems = 0;
      $('log-count').hidden = true;
      $('log').scrollTop = $('log').scrollHeight;
    }
  }
  $('tile-status').addEventListener('click', function () { setLogOpen($('log-box').hidden); });

  var SEC_KEY = 'overworld.sections';
  var folded = {};
  try { folded = JSON.parse(localStorage.getItem(SEC_KEY)) || {}; } catch (e) { folded = {}; }
  function setFolded(sec, isFolded) {
    var head = sec.querySelector('.sec-head');
    var body = $(head.getAttribute('aria-controls'));
    body.hidden = isFolded;
    head.setAttribute('aria-expanded', isFolded ? 'false' : 'true');
    folded[sec.id] = isFolded;
    try { localStorage.setItem(SEC_KEY, JSON.stringify(folded)); } catch (e) {}
  }
  (function () {
    var sec = $('sec-layers');
    setFolded(sec, folded[sec.id] !== false);
    sec.querySelector('.sec-head').addEventListener('click', function () { setFolded(sec, !$('layer-list').hidden); });
  })();

  // ── game card ──
  var themeList = [];
  var FAN_NOTE = 'A fan project. The styles are inspired by the maps of these games and are not ' +
    'affiliated with or endorsed by their makers. Game names are trademarks of their owners.';

  function dots(colours, cls) {
    var s = el('span', cls);
    (colours || []).forEach(function (c) { var seg = el('span'); seg.style.background = c; s.appendChild(seg); });
    return s;
  }

  function setMenuOpen(open) {
    var menu = $('theme-menu');
    if (!menu) return;
    // while the list is open the layer section steps aside and the list hangs over the panel
    $('panel').classList.toggle('menu-open', open);
    menu.hidden = !open;
    $('btn-browse').setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      var room = window.innerHeight - menu.getBoundingClientRect().top - 84;   // stop above the status bar
      menu.style.maxHeight = Math.max(160, Math.min(460, room)) + 'px';
      var act = menu.querySelector('.theme-row.active');
      if (act) menu.scrollTop = act.offsetTop - (menu.clientHeight - act.offsetHeight) / 2;
    }
  }

  function buildThemes(themes, activeId, onPick, onReload) {
    themeList = themes;
    var box = $('theme-list');
    box.innerHTML = '';

    var card = el('div', 'game');
    card.appendChild(el('span', 'game-series'));
    card.appendChild(el('span', 'game-name'));
    card.appendChild(el('div', 'pal'));

    var nav = el('div', 'game-nav');
    var arrows = el('div', 'game-arrows');
    var prev = iconBtn('prev');
    prev.type = 'button'; prev.title = 'Previous game'; prev.setAttribute('aria-label', 'Previous game');
    var next = iconBtn('next');
    next.type = 'button'; next.title = 'Next game'; next.setAttribute('aria-label', 'Next game');
    var reload = iconBtn('reload');
    reload.type = 'button'; reload.title = 'Reload styles and reset the layers (order, locks, on/off) to the defaults';
    reload.setAttribute('aria-label', 'Reload styles and reset layers');
    arrows.appendChild(prev); arrows.appendChild(next); arrows.appendChild(reload);
    nav.appendChild(arrows);
    var groups = [];
    themes.forEach(function (t) { if (groups.indexOf(t.group || 'Other') < 0) groups.push(t.group || 'Other'); });
    var browse = el('button', 'chip-btn');
    browse.type = 'button'; browse.id = 'btn-browse';
    browse.appendChild(el('span', null, 'All ' + themes.length + ' games'));
    browse.appendChild(el('span', 'chev')).appendChild(icon('chevron'));
    browse.setAttribute('aria-haspopup', 'listbox'); browse.setAttribute('aria-expanded', 'false');
    browse.setAttribute('aria-controls', 'theme-menu');
    nav.appendChild(browse);
    card.appendChild(nav);
    box.appendChild(card);

    function step(d) {
      var i = themeList.findIndex(function (t) { return t.id === box.dataset.active; });
      var t = themeList[(i + d + themeList.length) % themeList.length];
      if (t) onPick(t.id);
    }
    prev.addEventListener('click', function () { step(-1); });
    next.addEventListener('click', function () { step(1); });
    reload.addEventListener('click', onReload);
    browse.addEventListener('click', function (e) { e.stopPropagation(); setMenuOpen($('theme-menu').hidden); });

    var menu = el('div', 'theme-menu');
    menu.id = 'theme-menu'; menu.hidden = true; menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', 'Games');
    groups.forEach(function (g) {
      menu.appendChild(el('div', 'theme-group-label', g));
      themes.filter(function (t) { return (t.group || 'Other') === g; }).forEach(function (t) {
        var b = el('button', 'theme-row');
        b.type = 'button'; b.dataset.id = t.id; b.setAttribute('role', 'option');
        b.appendChild(dots(t.swatch, 'theme-dots'));
        b.appendChild(el('span', 'theme-label', t.label));
        b.addEventListener('click', function () { setMenuOpen(false); browse.focus(); onPick(t.id); });
        menu.appendChild(b);
      });
    });
    menu.appendChild(el('p', 'theme-note', FAN_NOTE));
    box.appendChild(menu);
    menu.addEventListener('keydown', function (e) { if (e.key === 'Escape') { setMenuOpen(false); browse.focus(); } });
    document.addEventListener('click', function (e) { if (!menu.contains(e.target)) setMenuOpen(false); });

    setActiveTheme(activeId);
  }

  function setActiveTheme(id, styledCount, total) {
    var box = $('theme-list');
    box.dataset.active = id;
    var t = themeList.filter(function (x) { return x.id === id; })[0];
    if (t) {
      var own = !t.group || t.group === 'Custom';
      box.querySelector('.game-series').textContent = own ? (t.group || '') : 'Inspired by ' + t.group;
      var name = box.querySelector('.game-name');
      name.textContent = t.label;
      box.querySelector('.pal').replaceWith(dots(t.swatch, 'pal'));
    }
    document.querySelectorAll('.theme-row').forEach(function (b) {
      var on = b.dataset.id === id;
      b.classList.toggle('active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }

  // ── layer list ──
  var layerOpts = null;

  function rowEl(id) { return $('row-' + id); }

  function buildLayers(rows, opts) {
    layerOpts = opts;
    var list = $('layer-list');
    list.innerHTML = '';
    var byId = {};
    rows.forEach(function (r) { byId[r.id] = r; });

    opts.order.forEach(function (id) {
      var r = byId[id];
      if (!r) return;
      var li = el('li', 'lrow' + (r.pinned ? ' pinned' : ''));
      li.id = 'row-' + r.id;
      li.dataset.desc = r.desc || '';
      if (r.desc) li.title = r.desc;
      li.dataset.id = r.id;

      var main = el('div', 'lrow-main');
      var grip = el('button', 'grip');
      grip.type = 'button';
      grip.setAttribute('aria-label', 'Move ' + r.label + ' (arrow keys)');
      grip.title = 'Drag up or down: higher layers are drawn on top';
      grip.appendChild(icon('grip'));
      main.appendChild(grip);
      var ico = el('span', 'licon');
      ico.appendChild(window.Icons.el(r.icon || 'layer-' + r.id, 'case'));
      ico.appendChild(icon(r.icon || 'layer-' + r.id));
      main.appendChild(ico);
      var name = el('span', 'lname', r.label);
      main.appendChild(name);

      var right = el('span', 'lright');
      right.appendChild(el('span', 'lbadge'));
      var lock = el('button', 'lock-btn');
      lock.type = 'button';
      right.appendChild(lock);
      var sw = el('button', 'switch');
      sw.type = 'button';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-label', r.label);
      sw.title = 'Show or hide this layer';
      var partsBtn = null;
      if (r.parts) {
        partsBtn = el('button', 'parts-btn');
        partsBtn.type = 'button';
        partsBtn.title = 'Show the parts of this layer';
        partsBtn.setAttribute('aria-label', r.label + ': parts');
        partsBtn.setAttribute('aria-expanded', 'false');
        partsBtn.appendChild(el('span', 'chev')).appendChild(icon('chevron'));
        right.appendChild(partsBtn);
      }
      right.appendChild(sw);
      main.appendChild(right);
      var zone = el('span', 'drag-zone');   // touch screens: only this part drags, the rest scrolls
      touchDrag(zone, li);
      main.appendChild(zone);
      li.appendChild(main);

      if (opts.subs && opts.subs[r.id]) li.appendChild(buildSub(r.id, opts.subs[r.id]));
      if (r.parts) {
        var parts = buildParts(r, opts);
        li.appendChild(parts);
        partsBtn.addEventListener('click', function () {
          parts.hidden = !parts.hidden;
          partsBtn.setAttribute('aria-expanded', parts.hidden ? 'false' : 'true');
        });
      }

      sw.addEventListener('click', function () { setRowActive(r.id, opts.onToggle(r.id)); });
      lock.addEventListener('click', function () { setRowLocked(r.id, opts.onLock(r.id)); });
      grip.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
        e.preventDefault();
        if (li.classList.contains('locked') || li.classList.contains('pinned')) return;
        var other = neighbour(li, e.key === 'ArrowUp' ? -1 : 1);
        if (!other) return;
        swap(li, other);
        grip.focus();
        finishReorder(li);
      });
      li.addEventListener('pointerdown', startDrag);

      list.appendChild(li);
      setRowActive(r.id, opts.isOn(r.id));
      setRowLocked(r.id, opts.isLocked(r.id));
    });
  }

  function buildSub(id, sub) {
    var box = el('div', 'lsub');
    box.id = 'sub-' + id;
    var lab = el('label', null, sub.label);
    lab.htmlFor = 'sub-input-' + id;
    var input = el('input');
    input.type = 'range'; input.id = 'sub-input-' + id;
    input.min = '0'; input.max = '100'; input.step = '5';
    input.value = String(Math.round(sub.value * 100));
    var out = el('output', null, input.value + '%');
    if (sub.tip) box.title = sub.tip;
    input.addEventListener('input', function () {
      out.textContent = input.value + '%';
      sub.onChange(Number(input.value) / 100);
    });
    box.appendChild(lab); box.appendChild(input); box.appendChild(out);
    return box;
  }

  // switches for parts of one layer (e.g. Railways: trains, metro, trams)
  function buildParts(r, opts) {
    var box = el('div', 'lparts');
    box.hidden = true;
    Object.keys(r.parts).forEach(function (fc) {
      var row = el('div', 'lpart');
      row.appendChild(el('span', null, r.parts[fc]));
      var sw = el('button', 'switch small');
      sw.type = 'button';
      sw.setAttribute('role', 'switch');
      sw.setAttribute('aria-label', r.label + ': ' + r.parts[fc]);
      sw.dataset.layer = r.id; sw.dataset.part = fc;
      sw.setAttribute('aria-checked', opts.isPartOn(r.id, fc) ? 'true' : 'false');
      sw.addEventListener('click', function () { sw.setAttribute('aria-checked', opts.onPart(r.id, fc) ? 'true' : 'false'); });
      row.appendChild(sw);
      box.appendChild(row);
    });
    return box;
  }

  function refreshParts() {
    if (!layerOpts) return;
    document.querySelectorAll('.lpart .switch').forEach(function (sw) {
      sw.setAttribute('aria-checked', layerOpts.isPartOn(sw.dataset.layer, sw.dataset.part) ? 'true' : 'false');
    });
  }

  function showSub(id, on) {
    var s = $('sub-' + id);
    if (s) s.hidden = !on;
  }

  function setRowActive(id, on) {
    var li = rowEl(id);
    if (!li) return;
    li.classList.toggle('off', !on);
    li.querySelector('.switch').setAttribute('aria-checked', on ? 'true' : 'false');
    if (layerOpts && layerOpts.subs && layerOpts.subs[id]) showSub(id, on);
  }

  function setRowLocked(id, locked) {
    var li = rowEl(id);
    if (!li) return;
    li.classList.toggle('locked', locked);
    var name = li.querySelector('.lname').textContent;
    var b = li.querySelector('.lock-btn');
    if (li.classList.contains('pinned')) { b.hidden = true; li.querySelector('.grip').disabled = true; return; }
    b.innerHTML = '';
    b.appendChild(icon(locked ? 'lock-closed' : 'lock-open'));
    b.setAttribute('aria-pressed', locked ? 'true' : 'false');
    b.setAttribute('aria-label', (locked ? 'Unlock ' : 'Lock ') + name);
    b.title = locked ? 'Locked — stays in place and on. Click to unlock.'
                     : 'Lock: keep this layer in place and on';
    var sw = li.querySelector('.switch');
    sw.disabled = locked;
    sw.title = locked ? 'Locked — unlock to switch it off' : 'Show or hide this layer';
    li.querySelector('.grip').disabled = locked;
  }

  function setLayerData(id, state, textValue) {
    var li = rowEl(id);
    if (!li) return;
    li.classList.toggle('st-zoom', state === 'zoom');
    li.querySelector('.lbadge').textContent = textValue || '';
  }

  function setLayerStyle(id, status, textValue, tip) {
    var li = rowEl(id);
    if (!li) return;
    var name = li.querySelector('.lname');
    var w = name.querySelector('.warn');
    if (w) w.remove();
    if (status === 'error') {
      var mark = el('span', 'warn', '!');
      mark.title = 'Style error: ' + (tip || '');
      name.appendChild(mark);
    }
    li.dataset.tip = (li.dataset.desc || '') + (status === 'missing' ? ' (no style in this game — drawn grey)' : '');
  }

  function setLayerSwatch(id, color) {
    var li = rowEl(id);
    if (!li) return;
    li.dataset.color = color || '';
    li.querySelector('.licon').style.color = color || '';
    outlineIfFaint(li);
  }
  function rgbOf(c) {
    c = String(c || '').trim();
    var m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(c);
    if (m) {
      var h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    m = /rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/i.exec(c);
    return m ? [+m[1], +m[2], +m[3]] : null;
  }
  function lum(rgb) {
    var v = rgb.map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  }
  function outlineIfFaint(li) {
    var ico = li.querySelector('.licon');
    var c = rgbOf(li.dataset.color);
    var bg = rgbOf(getComputedStyle(document.body).getPropertyValue('--glass-solid'));
    if (!c || !bg) { ico.classList.remove('cased'); return; }
    var a = lum(c), b = lum(bg);
    var ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    ico.classList.toggle('cased', ratio < 2.8);
    ico.style.setProperty('--case', b > 0.4 ? '#3a3f47' : '#e9ebee');
  }
  function refreshLayerColors() {
    document.querySelectorAll('#layer-list .lrow').forEach(outlineIfFaint);
  }

  // ── drag to reorder ──
  function neighbour(li, dir) {
    var n = dir < 0 ? li.previousElementSibling : li.nextElementSibling;
    while (n && (n.classList.contains('locked') || n.classList.contains('pinned'))) n = dir < 0 ? n.previousElementSibling : n.nextElementSibling;
    return n;
  }
  function swap(a, b) {
    var mark = document.createElement('li');
    a.before(mark);
    b.before(a);
    mark.replaceWith(b);
  }
  function finishReorder(li) {
    var order = Array.prototype.map.call($('layer-list').children, function (x) { return x.dataset.id; });
    layerOpts.onReorder(order);
    li.classList.remove('drop-flash');
    void li.offsetWidth;
    li.classList.add('drop-flash');
  }

  // mouse: pointer events on the whole row; touch: touch events on the row's drag zone
  // (iPhone Safari scrolls or selects text instead of sending pointer moves)
  var drag = null;
  function beginDrag(li, clientY, id) {
    if (li.classList.contains('locked') || li.classList.contains('pinned')) return false;
    drag = { li: li, startY: clientY, grab: clientY - li.getBoundingClientRect().top, active: false, id: id };
    return true;
  }
  function place(li, clientY) {
    var listTop = $('layer-list').getBoundingClientRect().top;
    li.style.transform = 'translateY(' + (clientY - drag.grab - listTop - li.offsetTop) + 'px)';
  }
  function moveTo(clientY) {
    var li = drag.li;
    if (!drag.active) {
      if (Math.abs(clientY - drag.startY) < 4) return;
      drag.active = true;
      document.body.style.userSelect = 'none';
      li.classList.add('dragging');
      $('layer-list').classList.add('sorting');
    }
    place(li, clientY);
    var listTop = $('layer-list').getBoundingClientRect().top;
    var centre = clientY - drag.grab + li.offsetHeight / 2;
    var down = neighbour(li, 1), up = neighbour(li, -1);
    if (down && centre > listTop + down.offsetTop + down.offsetHeight / 2) { swap(li, down); place(li, clientY); }
    else if (up && centre < listTop + up.offsetTop + up.offsetHeight / 2) { swap(li, up); place(li, clientY); }
  }
  function finishDrag() {
    if (!drag) return;
    var li = drag.li, was = drag.active;
    li.style.transform = '';
    li.classList.remove('dragging');
    document.body.style.userSelect = '';
    $('layer-list').classList.remove('sorting');
    drag = null;
    if (was) finishReorder(li);
  }

  function startDrag(e) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (e.target.closest('.switch, .lock-btn, .lsub, .parts-btn, .lparts')) return;
    if (!beginDrag(e.currentTarget, e.clientY, e.pointerId)) return;
    window.addEventListener('pointermove', moveDrag);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }
  function moveDrag(e) { if (drag && e.pointerId === drag.id) moveTo(e.clientY); }
  function endDrag() {
    window.removeEventListener('pointermove', moveDrag);
    window.removeEventListener('pointerup', endDrag);
    window.removeEventListener('pointercancel', endDrag);
    finishDrag();
  }

  function touchDrag(zone, li) {
    zone.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1 || drag) return;
      if (beginDrag(li, e.touches[0].clientY, 'touch')) e.preventDefault();
    }, { passive: false });
    zone.addEventListener('touchmove', function (e) {
      if (!drag || drag.id !== 'touch') return;
      e.preventDefault();
      moveTo(e.touches[0].clientY);
    }, { passive: false });
    zone.addEventListener('touchend', function () { if (drag && drag.id === 'touch') finishDrag(); });
    zone.addEventListener('touchcancel', function () { if (drag && drag.id === 'touch') finishDrag(); });
  }

  // ── tile status ──
  var lastFailed = 0;
  function setTileStatus(pending, failed) {
    var box = $('tile-status');
    box.classList.toggle('busy', pending > 0);
    box.classList.toggle('bad', failed > 0 && pending === 0);
    $('tile-text').textContent = pending > 0
      ? 'LOADING ' + pending + ' TILE' + (pending === 1 ? '' : 'S')
      : failed > 0 ? failed + ' TILE' + (failed === 1 ? '' : 'S') + ' FAILED' : 'MAP READY';
    if (failed > lastFailed && pending === 0) {
      log('some tiles did not load — move the map a little to retry', 'warn');
      lastFailed = failed;
    }
  }
  function setHint(textValue) {
    $('tile-status').title = (textValue ? textValue + '. ' : '') + 'Click to show or hide the messages';
  }

  // ── panel show / hide ──
  function setPanelHidden(hidden) {
    document.body.classList.toggle('panel-hidden', hidden);
    $('panel-open').hidden = !hidden;
    $('panel').setAttribute('aria-hidden', hidden ? 'true' : 'false');
    if (hidden) { setLogOpen(false); setMenuOpen(false); }
  }

  // ── look switch ──
  var SKINS = [
    { id: 'auto', label: 'Auto' },
    { id: 'day', label: 'Day', icon: 'look-day' },
    { id: 'night', label: 'Night', icon: 'look-night' },
    { id: 'neon', label: 'Neon', icon: 'look-neon' },
  ];
  function buildSkinSwitch(current, onPick) {
    var box = $('skin-switch');
    box.innerHTML = '';
    SKINS.forEach(function (s) {
      var b = el('button');
      if (s.icon) b.appendChild(icon(s.icon));
      b.appendChild(el('span', null, s.label));
      b.type = 'button'; b.dataset.skin = s.id;
      b.setAttribute('role', 'radio');
      b.addEventListener('click', function () { onPick(s.id); });
      box.appendChild(b);
    });
    box.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var ids = SKINS.map(function (s) { return s.id; });
      var cur = box.querySelector('[aria-checked="true"]');
      var i = ids.indexOf(cur ? cur.dataset.skin : 'auto');
      var nextId = ids[(i + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length];
      onPick(nextId);
      box.querySelector('[data-skin="' + nextId + '"]').focus();
    });
    setSkinSwitch(current, null);
  }
  function setSkinSwitch(choice, autoSkin) {
    $('skin-switch').querySelectorAll('button').forEach(function (b) {
      var on = b.dataset.skin === choice;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      if (b.dataset.skin === 'auto') {
        b.title = 'Change with the game' + (autoSkin ? ' (now: ' + autoSkin + ')' : '');
      }
    });
  }

  // ── tooltips: every title becomes data-tip, so only our own tooltip shows ──
  var tip = el('div', 'tip');
  tip.id = 'tip';
  tip.setAttribute('role', 'tooltip');
  document.body.appendChild(tip);
  function adopt(node) {
    if (node.nodeType !== 1 || node.namespaceURI === 'http://www.w3.org/2000/svg') return;
    var t = node.getAttribute('title');
    if (t) { node.dataset.tip = t; node.removeAttribute('title'); }
  }
  function adoptAll(root) {
    adopt(root);
    if (root.querySelectorAll) Array.prototype.forEach.call(root.querySelectorAll('[title]'), adopt);
  }
  adoptAll(document.body);
  new MutationObserver(function (list) {
    list.forEach(function (m) {
      if (m.type === 'attributes') adopt(m.target);
      else Array.prototype.forEach.call(m.addedNodes, adoptAll);
    });
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['title'] });

  var tipFor = null, tipTimer = null, lastTouch = 0;
  // a tap sends a mouseover too: no tooltips for touches (they would stay on screen)
  document.addEventListener('touchstart', function () { lastTouch = Date.now(); }, { capture: true, passive: true });
  function hideTip() {
    clearTimeout(tipTimer);
    tip.classList.remove('show');
    tipFor = null;
  }
  function placeTip(target) {
    var r = target.getBoundingClientRect(), t = tip.getBoundingClientRect();
    var x, y;
    if (target.closest('#panel')) {
      x = $('panel').getBoundingClientRect().right + 10;
      y = r.top + r.height / 2 - t.height / 2;
    } else {
      x = r.left + r.width / 2 - t.width / 2;
      y = r.top - t.height - 8;
      if (y < 8) y = r.bottom + 8;
    }
    x = Math.max(8, Math.min(x, innerWidth - t.width - 8));
    y = Math.max(8, Math.min(y, innerHeight - t.height - 8));
    tip.style.left = x + 'px'; tip.style.top = y + 'px';
  }
  document.addEventListener('mouseover', function (e) {
    var target = e.target.closest ? e.target.closest('[data-tip]') : null;
    if (target === tipFor) return;
    hideTip();
    if (Date.now() - lastTouch < 1500) return;
    if (!target || !target.dataset.tip) return;
    tipFor = target;
    tipTimer = setTimeout(function () {
      if (tipFor !== target) return;
      tip.textContent = target.dataset.tip;
      tip.classList.add('show');
      placeTip(target);
    }, 380);
  });
  document.addEventListener('mouseleave', hideTip);
  ['pointerdown', 'keydown', 'wheel'].forEach(function (ev) { document.addEventListener(ev, hideTip, true); });
  window.addEventListener('blur', hideTip);

  window.UI = {
    log: log,
    buildThemes: buildThemes,
    setActiveTheme: setActiveTheme,
    buildLayers: buildLayers,
    refreshParts: refreshParts,
    setLayerData: setLayerData,
    setRowActive: setRowActive,
    setLayerStyle: setLayerStyle,
    setLayerSwatch: setLayerSwatch,
    refreshLayerColors: refreshLayerColors,
    setTileStatus: setTileStatus,
    setHint: setHint,
    setPanelHidden: setPanelHidden,
    buildSkinSwitch: buildSkinSwitch,
    setSkinSwitch: setSkinSwitch,
  };
})();
