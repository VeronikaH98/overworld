/** icons.js — interface icons (24 × 24 grid, 2 px lines) */
(function () {
  'use strict';

  var L = ' fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
  function line(d, extra) {
    var a = (extra && extra.indexOf('stroke-width') >= 0) ? L.replace(/ stroke-width="[^"]*"/, '') : L;
    return '<path d="' + d + '"' + a + (extra || '') + '/>';
  }
  var ROAD = 'M19.8 20.4C13.3 18.3 10.6 17.4 9.2 16.6 5.8 14.9 8 12.7 9.9 11.9 11.7 11.1 12.8 10.8 12.6 8.8 12.4 6.3 8.4 5.1 3.9 4.2';

  var ICONS = {
    search: '<circle cx="10.5" cy="10.5" r="6.5"' + L + '/>' + line('M15.5 15.5 21 21'),
    clear: line('M6 6 18 18M18 6 6 18'),
    prev: line('M15 5 8 12l7 7'),
    next: line('M9 5l7 7-7 7'),
    reload: line('M19 12a7 7 0 1 1-2.05-4.95') + line('M19 4v4.5h-4.5'),
    chevron: line('M5 8.5l7 7 7-7'),
    'panel-hide': line('M14 6l-6 6 6 6') + line('M4 4v16'),
    grip: '<g fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/>' +
          '<circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></g>',
    'lock-closed': '<rect x="5" y="10.5" width="14" height="10" rx=".5"' + L + '/>' + line('M8 10.5v-3a4 4 0 0 1 8 0v3'),
    'lock-open': '<rect x="5" y="10.5" width="14" height="10" rx=".5"' + L + '/>' + line('M8 10.5v-3a4 4 0 0 1 7.5-1.9'),
    'zoom-in': line('M12 5v14M5 12h14'),
    'zoom-out': line('M5 12h14'),

    'look-day': '<circle cx="12" cy="12" r="4"' + L + '/>' +
      '<g fill="currentColor"><circle cx="12" cy="3.4" r="1.5"/><circle cx="12" cy="20.6" r="1.5"/><circle cx="3.4" cy="12" r="1.5"/>' +
      '<circle cx="20.6" cy="12" r="1.5"/><circle cx="5.9" cy="5.9" r="1.5"/><circle cx="18.1" cy="18.1" r="1.5"/>' +
      '<circle cx="5.9" cy="18.1" r="1.5"/><circle cx="18.1" cy="5.9" r="1.5"/></g>',
    'look-night': line('M11.8 5A7.5 7.5 0 1 0 18.2 14.6 5.8 5.8 0 0 1 11.8 5Z'),
    'look-neon': line('M13.8 3.5 9.6 11.2h5L10.3 20.5'),

    'layer-labels': line('M3.5 18.5 8.5 5.5l5 13M5.4 13.8h6.2') + '<circle cx="17.6" cy="15.6" r="2.9"' + L + '/>' + line('M20.5 12.2v6.3'),
    'layer-railways': line('M8 3.5v17M16 3.5v17') + line('M8 6.5h8M8 10.5h8M8 14.5h8M8 18.5h8', ' stroke-width="1.6"'),
    'layer-roads': line(ROAD),
    'layer-footways': line(ROAD, ' stroke-dasharray=".1 3.2"'),
    'layer-tracks': line(ROAD, ' stroke-dasharray="3.4 2.6"'),
    'layer-buildings': line('M5 11.5 12 4.5l7 7') + line('M7 10.2v9.8h10v-9.8'),
    'layer-aeroways': line('M12 3.5v15.5M4.5 11 12 9.2l7.5 1.8M8.8 21 12 18.6l3.2 2.4', ' stroke-width="2.3"'),
    'layer-squares': '<rect x="5" y="5" width="14" height="14" rx="1.5"' + L + '/><circle cx="12" cy="12" r="1.8" fill="currentColor"/>',
    'layer-bridges': line('M4 15h16M6.5 8.5v11.5M17.5 8.5v11.5') + line('M9 10.3Q12 12.8 15 10.3', ' stroke-dasharray=".1 2.1"'),
    'layer-piers': line('M6.5 20v-8.5H20', ' stroke-width="2.4"') + line('M9.6 14.6h.1M12 14.1h.1', ' stroke-width="1.6"'),
    'layer-water': line('M7 8.4C9.2 6 11.7 7.4 14.4 6.9 17 6.4 19.6 7.4 19.9 10.4 20.1 13.1 18.4 14.4 16 15.5 13.4 16.6 12.4 18.2 9.4 17.6 6.4 17 4.4 15 4.9 12.4 5.2 10.6 6 9.6 7 8.4Z'),
    'layer-waterways': line('M3.5 4.5C7.8 5 9.4 8.6 12.6 11.2 15.3 13.4 17.6 14.1 20.5 14.4') +
                       line('M3.5 9.6C7 10.1 8.6 13.4 11.5 16 14 18.2 16.4 19.2 19 19.6'),
    'layer-natural': line('M7.5 8.5 3.8 13.6h2.1L3.2 18H11.8L9.1 13.6h2.1ZM7.5 18v2.5', ' stroke-width="1.7"') +
                     line('M16.5 4.5 12.6 10.2h2.2l-2.9 4.8h9.2l-2.9-4.8h2.2ZM16.5 15v3.5', ' stroke-width="1.7"'),
    'layer-sites': line('M4 12 12 4M4 20 20 4M12 20 20 12M4 12 12 20M4 4 20 20M12 4 20 12', ' stroke-width="1.8"'),
    'layer-desert': line('M10 20.5V5.5a2 2 0 0 1 4 0v15') + line('M10 14H7.8A1.8 1.8 0 0 1 6 12.2V9.5') +
                    line('M14 12h2.2A1.8 1.8 0 0 0 18 10.2V7.5') + line('M4 20.5h16'),
    'layer-landuse': line('M7.5 5h12.5l-3.5 5.2H4ZM7.5 13.8h12.5L16.5 19H4Z'),
    'layer-basemap': line('M7.8 11.5H20.5l-3.6 5.5H4.2Z'),
    'layer-terrain': line('M3 17.5 7 12l3.2 2.8L15.8 6l5.2 11'),
    'layer-grid': line('M4 9h16M4 15h16M9 4v16M15 4v16', ' stroke-width="1.6"'),
  };

  function get(name) { return ICONS[name] || ''; }
  function el(name, cls) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.setAttribute('class', 'ico' + (cls ? ' ' + cls : ''));
    s.innerHTML = get(name);
    return s;
  }
  function fill(root) {
    (root || document).querySelectorAll('[data-icon]').forEach(function (n) {
      if (n.firstElementChild) return;
      n.appendChild(el(n.getAttribute('data-icon')));
    });
    (root || document).querySelectorAll('.chev:empty').forEach(function (n) { n.appendChild(el('chevron')); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { fill(); });
  else fill();

  window.Icons = { el: el };
})();
