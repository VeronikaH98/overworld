/** grid.js — faint latitude / longitude grid */
(function () {
  'use strict';

  var LINE = 'rgba(128, 128, 128, 0.32)';
  var ZERO = 'rgba(128, 128, 128, 0.62)';
  var LABEL = 'rgba(120, 120, 120, 0.95)';
  var FONT = '500 11.5px "Saira Semi Condensed", sans-serif';
  var M = 20037508.342789244;

  function create(cfg) {
    cfg = cfg || {};
    var until = cfg.until || 8;
    var on = cfg.on !== false;

    function makeGraticule() {
      return new ol.layer.Graticule({
        zIndex: 990,
        strokeStyle: new ol.style.Stroke({ color: LINE, width: 1 }),
        showLabels: true,
        wrapX: true,
        targetSize: 110,
        lonLabelPosition: 0.975,
        latLabelPosition: 0.985,
        lonLabelStyle: new ol.style.Text({ font: FONT, textBaseline: 'top', fill: new ol.style.Fill({ color: LABEL }) }),
        latLabelStyle: new ol.style.Text({ font: FONT, textAlign: 'end', fill: new ol.style.Fill({ color: LABEL }) }),
      });
    }

    var zeroSource = new ol.source.Vector({
      features: [
        new ol.Feature({ geometry: new ol.geom.LineString([[-M, 0], [M, 0]]), name: 'Equator  0°' }),
        new ol.Feature({ geometry: new ol.geom.LineString([[0, -M], [0, M]]), name: 'Prime meridian  0°' }),
      ],
    });
    function zeroStyle(f) {
      return new ol.style.Style({
        stroke: new ol.style.Stroke({ color: ZERO, width: 1.25 }),
        text: new ol.style.Text({
          text: f.get('name'), font: FONT, placement: 'line', repeat: 900, offsetY: -9,
          fill: new ol.style.Fill({ color: LABEL }),
        }),
      });
    }
    function makeZero() {
      return new ol.layer.Vector({ source: zeroSource, style: zeroStyle, zIndex: 991 });
    }

    var grid = makeGraticule(), zero = makeZero();
    var opacity = 1;

    function fade(z) {
      opacity = Math.max(0, Math.min(1, (until - z) / 2));
      grid.setOpacity(opacity);
      grid.setVisible(on && opacity > 0);
    }
    function setOn(v) {
      on = !!v;
      zero.setVisible(on);
      grid.setVisible(on && opacity > 0);
    }
    setOn(on);

    function cloneLayers() {
      var out = [];
      if (grid.getVisible()) { var g = makeGraticule(); g.setOpacity(opacity); out.push(g); }
      if (zero.getVisible()) out.push(makeZero());
      return out;
    }

    return { layers: [grid, zero], grid: grid, zero: zero, setOn: setOn, fade: fade, cloneLayers: cloneLayers };
  }

  window.Grid = { create: create };
})();
