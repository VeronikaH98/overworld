/** about.js — the About card */
(function () {
  'use strict';

  function el(tag, cls, txt) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt !== undefined) e.textContent = txt;
    return e;
  }

  function init() {
    var cfg = (window.CONFIG && window.CONFIG.about) || {};
    var a = cfg.author || {};
    var btn = document.getElementById('btn-about');
    var card = document.getElementById('about');
    if (!btn || !card) return;

    var title = el('h2', 'about-title', cfg.title || 'About OVERWORLD');
    if (window.CONFIG.version) title.appendChild(el('span', 'about-version', 'v' + window.CONFIG.version));
    card.appendChild(title);
    card.appendChild(el('p', 'about-text', cfg.text ||
      'A fan project: real OpenStreetMap data drawn in the style of video-game maps. ' +
      'The styles are inspired by the games and are not affiliated with or endorsed by their makers. ' +
      'Game names are trademarks of their owners.'));
    card.appendChild(el('p', 'about-text', cfg.data ||
      'The map data comes from OpenStreetMap as it is: it can be incomplete or out of date. ' +
      'OVERWORLD only changes how it looks, so it is not meant for navigation.'));
    var note = el('p', 'about-note');
    note.appendChild(el('b', null, 'Early version. '));
    note.appendChild(document.createTextNode(cfg.note ||
      'Some styles are still rough and you may find bugs. I improve it step by step, and feedback is very welcome.'));
    card.appendChild(note);
    if (cfg.project) {
      var more = el('p', 'about-text', 'How it works, the full list of games and how to send feedback: ');
      var gh = el('a', null, 'project page on GitHub');
      gh.href = cfg.project; gh.target = '_blank'; gh.rel = 'noopener';
      more.appendChild(gh);
      more.appendChild(document.createTextNode('.'));
      card.appendChild(more);
    }

    if (a.name) {
      card.appendChild(el('div', 'about-rule'));
      var who = el('div', 'about-who');
      if (a.avatar) {
        var img = el('img', 'about-avatar');
        img.src = a.avatar; img.alt = ''; img.width = 40; img.height = 40;
        img.onerror = function () { img.remove(); };
        who.appendChild(img);
      }
      var txt = el('div');
      var made = el('div', 'about-made', 'Made by ');
      made.appendChild(el('b', null, a.name));
      txt.appendChild(made);
      if (a.line) txt.appendChild(el('div', 'about-line', a.line));
      who.appendChild(txt);
      card.appendChild(who);

      var links = el('div', 'about-links');
      (a.links || []).forEach(function (l) {
        if (!l || !l.url) return;
        var x = el('a', 'about-chip', l.label || l.url);
        x.href = l.url; x.target = '_blank'; x.rel = 'noopener me';
        links.appendChild(x);
      });
      if (a.email && a.email.user && a.email.domain) {
        var m = el('a', 'about-chip', 'E-mail');
        m.href = '#';
        m.addEventListener('click', function () { m.href = 'mailto:' + a.email.user + '@' + a.email.domain; });
        links.appendChild(m);
      }
      if (links.children.length) card.appendChild(links);
    }

    function place() {
      var bar = document.getElementById('statusbar').getBoundingClientRect();
      card.style.bottom = Math.round(window.innerHeight - bar.top + 10) + 'px';
    }
    function open(v) {
      card.hidden = !v;
      btn.setAttribute('aria-expanded', v ? 'true' : 'false');
      if (v) place();
    }
    btn.addEventListener('click', function (e) { e.stopPropagation(); open(card.hidden); });
    document.addEventListener('click', function (e) {
      if (!card.hidden && !card.contains(e.target) && e.target !== btn) open(false);
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !card.hidden) { open(false); btn.focus(); } });
    window.addEventListener('resize', function () { if (!card.hidden) place(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
