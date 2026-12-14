/** sld.js — small SLD reader for QGIS exports; what it supports is listed in docs/GUIDE.md */
(function () {
  'use strict';

  // ── tiny XML helpers (by localName, so namespace prefixes don't matter) ──
  function kid(el, name) {
    if (!el) return null;
    for (var i = 0; i < el.children.length; i++) {
      if (el.children[i].localName === name) return el.children[i];
    }
    return null;
  }
  function kids(el, name) {
    var out = [];
    if (!el) return out;
    for (var i = 0; i < el.children.length; i++) {
      if (el.children[i].localName === name) out.push(el.children[i]);
    }
    return out;
  }
  function all(el, name) {
    return Array.prototype.filter.call(el.getElementsByTagName('*'), function (c) {
      return c.localName === name;
    });
  }
  function text(el) { return el ? el.textContent.trim() : ''; }
  function num(v, dflt) {
    var n = parseFloat(v);
    return isNaN(n) ? dflt : n;
  }

  function params(el) {
    var out = {};
    if (!el) return out;
    for (var i = 0; i < el.children.length; i++) {
      var c = el.children[i];
      if (c.localName === 'SvgParameter' || c.localName === 'CssParameter') {
        out[c.getAttribute('name')] = text(c);
      }
    }
    return out;
  }

  function rgba(color, opacity) {
    try {
      var a = ol.color.asArray(color).slice();
      a[3] = (a[3] === undefined ? 1 : a[3]) * opacity;
      return a;
    } catch (e) {
      return color;
    }
  }

  // ── symbolizer parts ──
  function makeFill(el, warn) {
    if (!el) return null;
    if (kid(el, 'GraphicFill')) warn('pattern fill (GraphicFill) is not supported, drawn as plain fill');
    var p = params(el);
    return new ol.style.Fill({
      color: rgba(p['fill'] || '#808080', num(p['fill-opacity'], 1)),
    });
  }

  var JOIN = { mitre: 'miter', miter: 'miter', round: 'round', bevel: 'bevel' };
  var CAP = { butt: 'butt', round: 'round', square: 'square' };

  function makeStroke(el, warn) {
    if (!el) return null;
    if (kid(el, 'GraphicStroke')) warn('marker line (GraphicStroke) is not supported, drawn as plain line');
    var p = params(el);
    var dash;
    if (p['stroke-dasharray']) {
      dash = p['stroke-dasharray'].split(/[\s,]+/).map(Number).filter(function (n) { return !isNaN(n); });
      if (!dash.length) dash = undefined;
    }
    return new ol.style.Stroke({
      color: rgba(p['stroke'] || '#000000', num(p['stroke-opacity'], 1)),
      width: num(p['stroke-width'], 1),
      lineJoin: JOIN[p['stroke-linejoin']] || 'miter',
      lineCap: CAP[p['stroke-linecap']] || 'butt',
      lineDash: dash,
      lineDashOffset: num(p['stroke-dashoffset'], 0),
    });
  }

  function makePointImage(sym, warn) {
    var g = kid(sym, 'Graphic');
    if (!g) return null;
    var size = num(text(kid(g, 'Size')), 6);
    var r = size / 2;
    var rot = (num(text(kid(g, 'Rotation')), 0) * Math.PI) / 180;
    var mark = kid(g, 'Mark');
    var wkn = 'circle';
    var fill = new ol.style.Fill({ color: '#808080' });
    var stroke = null;
    if (mark) {
      wkn = text(kid(mark, 'WellKnownName')) || 'square';
      fill = makeFill(kid(mark, 'Fill'), warn);
      stroke = makeStroke(kid(mark, 'Stroke'), warn);
    } else if (kid(g, 'ExternalGraphic')) {
      warn('image markers (ExternalGraphic) are not supported, drawn as a circle');
    }
    var base = { fill: fill, stroke: stroke, rotation: rot };
    function shape(extra) {
      for (var k in base) extra[k] = base[k];
      return new ol.style.RegularShape(extra);
    }
    switch (wkn) {
      case 'circle':   return new ol.style.Circle({ radius: r, fill: fill, stroke: stroke });
      case 'square':   return shape({ points: 4, radius: r * Math.SQRT2, angle: Math.PI / 4 });
      case 'diamond':  return shape({ points: 4, radius: r });
      case 'triangle': return shape({ points: 3, radius: r });
      case 'star':     return shape({ points: 5, radius: r, radius2: r / 2.5 });
      case 'cross':    return shape({ points: 4, radius: r, radius2: 0 });
      case 'x':        return shape({ points: 4, radius: r, radius2: 0, angle: Math.PI / 4 });
      default:
        warn('marker "' + wkn + '" is not supported, drawn as a circle');
        return new ol.style.Circle({ radius: r, fill: fill, stroke: stroke });
    }
  }

  function makeText(sym, labelProps, warn) {
    var label = kid(sym, 'Label');
    if (!label) return null;
    var pn = all(label, 'PropertyName')[0];
    var prop = pn ? text(pn) : null;
    var literal = prop ? null : text(label);
    if (prop) labelProps.add(prop);

    var font = params(kid(sym, 'Font'));
    var fontCss =
      (font['font-style'] && font['font-style'] !== 'normal' ? font['font-style'] + ' ' : '') +
      (font['font-weight'] && font['font-weight'] !== 'normal' ? font['font-weight'] + ' ' : '') +
      num(font['font-size'], 10) + 'px ' +
      (font['font-family'] ? '"' + font['font-family'] + '", ' : '') + 'sans-serif';

    var halo = kid(sym, 'Halo');
    var haloStroke = null;
    if (halo) {
      var hp = params(kid(halo, 'Fill'));
      haloStroke = new ol.style.Stroke({
        color: rgba(hp['fill'] || '#ffffff', num(hp['fill-opacity'], 1)),
        width: num(text(kid(halo, 'Radius')), 1) * 2,
      });
    }
    var fill = makeFill(kid(sym, 'Fill'), warn) || new ol.style.Fill({ color: '#000000' });
    var onLine = all(sym, 'LinePlacement').length > 0;

    return {
      prop: prop,
      literal: literal,
      cache: new Map(),
      fill: fill,
      build: function (str) {
        return new ol.style.Style({
          text: new ol.style.Text({
            text: str,
            font: fontCss,
            fill: fill,
            stroke: haloStroke,
            placement: onLine ? 'line' : 'point',
            overflow: true,
          }),
        });
      },
    };
  }

  // ── filters → JS predicates ──
  function operand(el, props, warn) {
    if (!el) return function () { return null; };
    switch (el.localName) {
      case 'PropertyName': {
        var name = text(el);
        props.add(name);
        return function (get) { return get(name); };
      }
      case 'Literal': {
        var v = text(el);
        return function () { return v; };
      }
      case 'Add': case 'Sub': case 'Mul': case 'Div': {
        var a = operand(el.children[0], props, warn);
        var b = operand(el.children[1], props, warn);
        var op = el.localName;
        return function (get) {
          var x = parseFloat(a(get)), y = parseFloat(b(get));
          return op === 'Add' ? x + y : op === 'Sub' ? x - y : op === 'Mul' ? x * y : x / y;
        };
      }
      default:
        warn('expression <' + el.localName + '> is not supported');
        return function () { return null; };
    }
  }

  function isNumeric(v) {
    return v !== '' && v !== null && !isNaN(v) && isFinite(v);
  }

  function comparison(el, props, warn, test) {
    var a = operand(el.children[0], props, warn);
    var b = operand(el.children[1], props, warn);
    var matchCase = el.getAttribute('matchCase') !== 'false';
    return function (get) {
      var x = a(get), y = b(get);
      if (x === null || x === undefined || y === null || y === undefined) return false;
      if (isNumeric(x) && isNumeric(y)) return test(Number(x), Number(y));
      x = String(x); y = String(y);
      if (!matchCase) { x = x.toLowerCase(); y = y.toLowerCase(); }
      return test(x, y);
    };
  }

  function likeRegex(pattern, wild, single, esc) {
    var out = '';
    for (var i = 0; i < pattern.length; i++) {
      var ch = pattern[i];
      if (ch === esc && i + 1 < pattern.length) {
        out += pattern[++i].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      } else if (ch === wild) out += '.*';
      else if (ch === single) out += '.';
      else out += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
    return out;
  }

  function predicate(el, props, warn) {
    var parts;
    switch (el.localName) {
      case 'And':
        parts = Array.prototype.map.call(el.children, function (c) { return predicate(c, props, warn); });
        return function (get) { for (var i = 0; i < parts.length; i++) if (!parts[i](get)) return false; return true; };
      case 'Or':
        parts = Array.prototype.map.call(el.children, function (c) { return predicate(c, props, warn); });
        return function (get) { for (var i = 0; i < parts.length; i++) if (parts[i](get)) return true; return false; };
      case 'Not': {
        var inner = predicate(el.children[0], props, warn);
        return function (get) { return !inner(get); };
      }
      case 'PropertyIsEqualTo':              return comparison(el, props, warn, function (x, y) { return x === y; });
      case 'PropertyIsNotEqualTo':           return comparison(el, props, warn, function (x, y) { return x !== y; });
      case 'PropertyIsLessThan':             return comparison(el, props, warn, function (x, y) { return x < y; });
      case 'PropertyIsLessThanOrEqualTo':    return comparison(el, props, warn, function (x, y) { return x <= y; });
      case 'PropertyIsGreaterThan':          return comparison(el, props, warn, function (x, y) { return x > y; });
      case 'PropertyIsGreaterThanOrEqualTo': return comparison(el, props, warn, function (x, y) { return x >= y; });
      case 'PropertyIsLike': {
        var val = operand(kid(el, 'PropertyName'), props, warn);
        var re = new RegExp(
          '^' + likeRegex(
            text(kid(el, 'Literal')),
            el.getAttribute('wildCard') || '%',
            el.getAttribute('singleChar') || '_',
            el.getAttribute('escapeChar') || el.getAttribute('escape') || '\\'
          ) + '$',
          el.getAttribute('matchCase') === 'false' ? 'i' : ''
        );
        return function (get) { var v = val(get); return v !== null && v !== undefined && re.test(String(v)); };
      }
      case 'PropertyIsNull': {
        var nv = operand(el.children[0], props, warn);
        return function (get) { var v = nv(get); return v === null || v === undefined; };
      }
      case 'PropertyIsBetween': {
        var bv = operand(el.children[0], props, warn);
        var lo = operand(kid(el, 'LowerBoundary') && kid(el, 'LowerBoundary').children[0], props, warn);
        var hi = operand(kid(el, 'UpperBoundary') && kid(el, 'UpperBoundary').children[0], props, warn);
        return function (get) {
          var v = parseFloat(bv(get));
          return v >= parseFloat(lo(get)) && v <= parseFloat(hi(get));
        };
      }
      default:
        warn('filter <' + el.localName + '> is not supported, that rule is skipped');
        return function () { return false; };
    }
  }

  // ── parse ──
  function parse(xmlText) {
    var doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) {
      throw new Error('not valid XML');
    }
    var warnings = [];
    function warn(msg) { if (warnings.indexOf(msg) < 0) warnings.push(msg); }

    var props = new Set();
    var labelProps = new Set();
    var ftsEls = all(doc, 'FeatureTypeStyle');
    if (!ftsEls.length) throw new Error('no FeatureTypeStyle found');

    var ruleCount = 0;
    var fts = ftsEls.map(function (ftsEl, ftsIndex) {
      var rules = kids(ftsEl, 'Rule').map(function (ruleEl) {
        ruleCount++;
        var filterEl = kid(ruleEl, 'Filter');
        var styles = [];
        var texts = [];
        // like QGIS symbol levels: the 1st symbolizer of every rule goes below the 2nd, so road casings join cleanly
        function push(style) { style.setZIndex(ftsIndex * 100 + styles.length); styles.push(style); }
        function metres(sym) { return /metre|meter/i.test(sym.getAttribute('uom') || ''); }
        function lineStyle(sym) {
          var stroke = makeStroke(kid(sym, 'Stroke'), warn);
          var st = new ol.style.Style({ stroke: stroke });
          if (stroke && metres(sym)) st.metreWidth = stroke.getWidth();
          return st;
        }

        for (var i = 0; i < ruleEl.children.length; i++) {
          var sym = ruleEl.children[i];
          switch (sym.localName) {
            case 'PolygonSymbolizer':
              push(new ol.style.Style({
                fill: makeFill(kid(sym, 'Fill'), warn),
                stroke: makeStroke(kid(sym, 'Stroke'), warn),
              }));
              break;
            case 'LineSymbolizer':
              push(lineStyle(sym));
              break;
            case 'PointSymbolizer': {
              var image = makePointImage(sym, warn);
              if (image) push(new ol.style.Style({ image: image }));
              break;
            }
            case 'TextSymbolizer': {
              var t = makeText(sym, labelProps, warn);
              if (t) texts.push(t);
              break;
            }
            case 'RasterSymbolizer':
              warn('RasterSymbolizer is not supported');
              break;
          }
        }
        return {
          name: text(kid(ruleEl, 'Name')) || text(kid(kid(ruleEl, 'Description'), 'Title')) || text(kid(ruleEl, 'Title')),
          isElse: !!kid(ruleEl, 'ElseFilter'),
          filter: filterEl && filterEl.children.length ? predicate(filterEl.children[0], props, warn) : null,
          minScale: kid(ruleEl, 'MinScaleDenominator') ? num(text(kid(ruleEl, 'MinScaleDenominator')), null) : null,
          maxScale: kid(ruleEl, 'MaxScaleDenominator') ? num(text(kid(ruleEl, 'MaxScaleDenominator')), null) : null,
          styles: styles,
          texts: texts,
        };
      });
      return { rules: rules };
    });

    return { fts: fts, props: props, labelProps: labelProps, warnings: warnings, ruleCount: ruleCount };
  }

  // ── style function ──
  // cached per combination of the attributes the filters use: one rule evaluation per class, not per object
  function toStyleFunction(parsed) {
    var propNames = Array.from(parsed.props);
    var cache = new Map();
    var scaled = [];
    parsed.fts.forEach(function (f) {
      f.rules.forEach(function (r) { if (r.minScale !== null || r.maxScale !== null) scaled.push(r); });
    });

    function scaleOk(rule, denom) {
      return (rule.minScale === null || denom >= rule.minScale) &&
             (rule.maxScale === null || denom < rule.maxScale);
    }

    return function (feature, resolution) {
      var denom = resolution / 0.00028;
      var key = '';
      for (var i = 0; i < propNames.length; i++) key += feature.get(propNames[i]) + '\u0001';
      for (var s = 0; s < scaled.length; s++) key += scaleOk(scaled[s], denom) ? '1' : '0';

      var hit = cache.get(key);
      if (!hit) {
        var get = function (name) { return feature.get(name); };
        var styles = [];
        var texts = [];
        parsed.fts.forEach(function (f) {
          var matched = false;
          var elseRules = [];
          f.rules.forEach(function (rule) {
            if (rule.isElse) { elseRules.push(rule); return; }
            if (!scaleOk(rule, denom)) return;
            if (rule.filter && !rule.filter(get)) return;
            matched = true;
            Array.prototype.push.apply(styles, rule.styles);
            Array.prototype.push.apply(texts, rule.texts);
          });
          if (!matched) {
            elseRules.forEach(function (rule) {
              if (!scaleOk(rule, denom)) return;
              Array.prototype.push.apply(styles, rule.styles);
              Array.prototype.push.apply(texts, rule.texts);
            });
          }
        });
        hit = { styles: styles, texts: texts, metric: styles.filter(function (st) { return st.metreWidth; }) };
        cache.set(key, hit);
      }
      for (var m = 0; m < hit.metric.length; m++) {
        hit.metric[m].getStroke().setWidth(Math.max(1, hit.metric[m].metreWidth / resolution));
      }

      if (!hit.texts.length) return hit.styles;

      var out = hit.styles.slice();
      for (var t = 0; t < hit.texts.length; t++) {
        var tx = hit.texts[t];
        var str = tx.prop ? feature.get(tx.prop) : tx.literal;
        if (str === null || str === undefined || str === '') continue;
        str = String(str);
        var st = tx.cache.get(str);
        if (!st) {
          if (tx.cache.size > 5000) tx.cache.clear();
          st = tx.build(str);
          tx.cache.set(str, st);
        }
        out.push(st);
      }
      return out;
    };
  }

  // ── the colour that stands for a layer (its icon in the layer list) ──
  function mainColor(parsed) {
    function solid(c) {
      if (!c) return null;
      var a;
      try { a = ol.color.asArray(c); } catch (e) { return null; }
      if (!a || a[3] === 0) return null;
      return 'rgb(' + a[0] + ', ' + a[1] + ', ' + a[2] + ')';
    }
    var count = new Map(), order = [];
    parsed.fts.forEach(function (f) {
      f.rules.forEach(function (r) {
        var c = null;
        for (var i = r.styles.length - 1; i >= 0 && !c; i--) {
          var st = r.styles[i], im = st.getImage && st.getImage();
          c = (st.getFill() && solid(st.getFill().getColor())) ||
              (st.getStroke() && solid(st.getStroke().getColor())) ||
              (im && im.getFill && im.getFill() && solid(im.getFill().getColor()));
        }
        if (!c && r.texts.length && r.texts[0].fill) c = solid(r.texts[0].fill.getColor());
        if (!c) return;
        if (!count.has(c)) { count.set(c, 0); order.push(c); }
        count.set(c, count.get(c) + 1);
      });
    });
    var best = null;
    order.forEach(function (c) { if (best === null || count.get(c) > count.get(best)) best = c; });
    return best;
  }

  window.SLD = { parse: parse, toStyleFunction: toStyleFunction, mainColor: mainColor };
})();
