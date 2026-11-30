/* BDCBD501 S1 loads and reactions lab v2: overlays beside the beam (V2-03, V2-04). Seam file (fix/BRIEF-v2-cdlab.md section 3).
   Uses only window.__S1. Everything here is DOM/SVG in #v2ui, drawn in engineering drawing style:
   - dimension lines: span L under the supports (extension lines, 45 degree ticks, value centred), beam depth at the
     left end; the distance of a point load from A only while it is placed (chained from A);
   - SFD and BMD as two drawing panels under the beam, A and B aligned with the supports (they are the lesson, so they
     stay, but beside the beam, never on it); peak values only while something changes and after a Test;
   - support letters A (pin) and B (roller) beside the bearings;
   - change tags: a value shows only while it changes, beside the beam, 1.5 s then a 0.4 s fade.
   Every element carries data-v2kind (value | label | dim | failure | other) and data-v2perm (1 = permanent). */
(function () {
  'use strict';
  var S = window.__S1; if (!S) { console.error('v2ui.js: design.js missing'); return; }
  var U = S.U, G = S.geo, X = S.X0, st = S.st, ui = S.ui;
  S.v2 = S.v2 || {};
  var NS = 'http://www.w3.org/2000/svg', INK = '#2b3440', SHOW = 1500, FADE = 400;
  function v3kit() { return !!window.V3 || !!document.querySelector('link[href*="_v3/kit/v3kit.css"]'); }
  var css = document.createElement('style');
  css.textContent =
    '#v2ui{position:absolute;inset:0;pointer-events:none;z-index:7;font-family:Inter,"Segoe UI",sans-serif}' +
    '#v2ui svg.v2d{position:absolute;left:0;top:0;width:1600px;height:900px;overflow:visible}' +
    '#v2ui .v2t{position:absolute;transform:translate(-50%,-50%);white-space:nowrap;font-size:12.5px;font-weight:700;color:' + INK + ';line-height:1}' +
    '#v2ui .v2t.r{transform:translate(-100%,-50%)}#v2ui .v2t.l{transform:translate(0,-50%)}' +
    '#v2ui .v2tag{position:absolute;white-space:nowrap;font-size:13px;font-weight:800;color:#14243a;background:rgba(255,255,255,.94);border-radius:8px;padding:3px 8px;box-shadow:0 3px 10px rgba(15,46,90,.2);transition:opacity .4s;transform:translate(-50%,-100%)}' +
    '#v2ui .v2tag.r{transform:translate(-100%,-50%)}#v2ui .v2tag.l{transform:translate(0,-50%)}' +
    '#v2ui .v2tag.ld{border-left:4px solid #DC2626}#v2ui .v2tag.rx{border-left:4px solid #16A34A}#v2ui .v2tag.mm{border-left:4px solid #495057}';
  document.head.appendChild(css);
  var host = document.createElement('div'); host.id = 'v2ui'; host.setAttribute('aria-hidden', 'true');
  (document.getElementById('stage') || document.body).appendChild(host);
  var svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'v2d'); host.appendChild(svg);
  function div(cls, kind, perm) { var d = document.createElement('div'); d.className = cls; d.setAttribute('data-v2kind', kind); d.setAttribute('data-v2perm', perm ? '1' : '0'); host.appendChild(d); return d; }
  function el(tag, at, parent) { var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); (parent || svg).appendChild(e); return e; }
  // walk V5: span and depth as the kit's dims3d drawing lines beside the beam (extension lines, ticks, value on the line)
  var K = window.V2Kit, kd = null;
  function beamBox() { var L = (ui.res && ui.res.L) || st.L; return { min: { x: X(0), y: G.SOF, z: -G.B / 2 }, max: { x: X(L), y: G.TOP, z: G.B / 2 } }; }
  function kdInit() {
    if (kd || !K || !K.dims3d || !U.cam) return kd;
    kd = K.dims3d({ THREE: S.R, camera: U.cam, overlay: host, size: function () { return { w: 1600, h: 900 }; }, box: beamBox,
      dims: [{ id: 'L', axis: 'x', text: function () { return 'span L = ' + fm((ui.res && ui.res.L) || st.L, 2) + ' m'; } },
        { id: 'h', axis: 'y', side: 'left', text: function () { return 'depth ' + Math.round(G.H * 1000) + ' mm'; } }] });
    kd.side = 'left';
    return kd;
  }
  function kdLine(g) { // the dimension line is the third segment of the kit's path (ext, ext, line, ticks), as S4 reads it
    var p = g && g.querySelector('path'); if (!p) return null;
    var n = (p.getAttribute('d').match(/-?\d+(\.\d+)?/g) || []).map(Number);
    return n.length >= 12 ? [{ x: n[8], y: n[9] }, { x: n[10], y: n[11] }] : null;
  }
  function P(x, y, z) { var p = U.proj([x, y, z === undefined ? G.B / 2 : z]); return { x: p[0], y: p[1], z: p[2] }; }
  function fm(v, dp) { return (Math.abs(v) < 0.5 * Math.pow(10, -dp) ? 0 : +v).toFixed(dp); }

  // ---- text pool (HTML text so subscripts render; kind and permanence per item)
  var texts = [];
  function text(x, y, html, kind, perm, cls) {
    var d = document.createElement('div'); d.className = 'v2t' + (cls ? ' ' + cls : ''); d.setAttribute('data-v2kind', kind); d.setAttribute('data-v2perm', perm ? '1' : '0');
    d.innerHTML = html; d.style.left = Math.round(x) + 'px'; d.style.top = Math.round(y) + 'px'; host.appendChild(d); texts.push(d); return d;
  }
  // ---- dimension line in drawing style: a -> b (screen px), extension from ea/eb, value centred and rotated
  var dimList = [];
  function dim(axis, a, b, ea, eb, label, value, transient) {
    var g = el('g', { 'data-v2kind': 'dim', 'data-v2perm': transient ? '0' : '1', stroke: INK, 'stroke-width': 1.1, fill: 'none' });
    var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1, ux = dx / len, uy = dy / len;
    [[ea, a], [eb, b]].forEach(function (q) { // extension lines with a small gap at the object, 6 px past the line
      var vx = q[1].x - q[0].x, vy = q[1].y - q[0].y, l = Math.hypot(vx, vy);
      if (l < 1) return; vx /= l; vy /= l;
      el('line', { x1: q[0].x + vx * 4, y1: q[0].y + vy * 4, x2: q[1].x + vx * 6, y2: q[1].y + vy * 6 }, g);
    });
    el('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y }, g);
    [a, b].forEach(function (p) { el('line', { x1: p.x - 5 * (ux - uy), y1: p.y - 5 * (uy + ux), x2: p.x + 5 * (ux - uy), y2: p.y + 5 * (uy + ux), 'stroke-width': 1.6 }, g); });
    var mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ang = Math.atan2(dy, dx) * 180 / Math.PI;
    if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
    var nx = uy, ny = -ux; if (ny > 0 || (Math.abs(ny) < 1e-3 && nx > 0)) { nx = -nx; ny = -ny; } // text on the upper / left side
    var t = el('text', { x: mx + nx * 9, y: my + ny * 9, 'text-anchor': 'middle', 'dominant-baseline': 'middle', fill: INK, stroke: 'rgba(255,255,255,.9)', 'stroke-width': 3.5, 'stroke-linejoin': 'round', // a light halo keeps the value legible over any background
      'font-size': 13, 'font-weight': 700, transform: 'rotate(' + ang.toFixed(1) + ' ' + (mx + nx * 9).toFixed(1) + ' ' + (my + ny * 9).toFixed(1) + ')',
      'paint-order': 'stroke' }, g);
    t.textContent = label;
    var r = { axis: axis, value: value, text: label, g: g, extA: { x: ea.x, y: ea.y }, extB: { x: eb.x, y: eb.y }, a: a, b: b };
    dimList.push(r); return r;
  }

  // ---- change tags (values only while they change)
  var tags = {}, hold = { until: 0 };
  function tag(id, html, anchor, cls, side) {
    var t = tags[id];
    if (!t) { t = tags[id] = { el: div('v2tag', 'value', 0) }; }
    t.el.className = 'v2tag ' + (cls || '') + (side ? ' ' + side : ''); t.el.innerHTML = html; t.anchor = anchor;
    t.until = performance.now() + SHOW; t.el.style.opacity = '1'; t.el.style.display = 'block';
    placeTag(t);
    clearTimeout(t.h1); clearTimeout(t.h2);
    t.h1 = setTimeout(function () { t.el.style.opacity = '0'; }, SHOW);
    t.h2 = setTimeout(function () { t.el.style.display = 'none'; }, SHOW + FADE);
  }
  function placeTag(t) { var p = t.anchor(); if (!p) return; t.el.style.left = Math.round(p.x) + 'px'; t.el.style.top = Math.round(p.y) + 'px'; }
  function hideTags() { Object.keys(tags).forEach(function (k) { var t = tags[k]; clearTimeout(t.h1); clearTimeout(t.h2); t.el.style.display = 'none'; }); }
  // anchors (screen px), beside the beam: point loads at their arrow tops, w at the right end of the band,
  // reactions outside the columns at mid height, the BMD peak in its panel
  function arrowTop(p) { var res = ui.res, F = Math.max(1e-9, res.RA, res.RB), len = Math.max(0.3, p.P * 1.15 / F); return P(X(p.x), G.TOP + 0.08 + len + bandH(res), 0); }
  function bandH(res) { var h = 0; if (res.w > 0) h += 0.24 + 0.5 * Math.min(1, res.w / 30); if (res.wU > 0) h += 0.27 + 0.6 * Math.min(1, res.wU / 30); return h; }
  var showVals = false; // peak values on the diagrams (while a change runs or after a Test)
  function loadTag(id) {
    var res = ui.res, p = res.loads.filter(function (q) { return q.id === id; })[0];
    if (!p) return;
    tag(id, (id === 'p1' ? 'P<sub>1</sub> ' : 'P<sub>2</sub> ') + fm(p.P, 1) + ' kN' + (p.g !== 1 ? ' (' + fm(p.g, 1) + ' × ' + fm(p.Pk, 0) + ')' : '') + ' at ' + fm(p.x, 2) + ' m', function () {
      var q = arrowTop(p); return { x: q.x, y: q.y - 6 };
    }, 'ld');
  }
  function reactTags() {
    var res = ui.res;
    tag('ra', 'R<sub>A</sub> ' + fm(res.RA, 1) + ' kN', function () { var q = P(X(0) - 0.35, G.PIER * 0.55, G.ZF); return { x: q.x - 6, y: q.y }; }, 'rx', 'r');
    tag('rb', 'R<sub>B</sub> ' + fm(res.RB, 1) + ' kN', function () { var q = P(X(res.L) + 0.35, G.PIER * 0.55, G.ZF); return { x: q.x + 6, y: q.y }; }, 'rx', 'l');
  }
  function lineTag() {
    var res = ui.res;
    if (res.w > 0) tag('w', 'w ' + fm(res.w, 2) + ' kN/m', function () { var q = P(X(res.L) + 0.25, G.TOP + 0.3, 0); return { x: q.x + 4, y: q.y }; }, 'ld', 'l');
    if (res.wU > 0) tag('uv', 'triangle 0 to ' + fm(res.wU, 1) + ' kN/m', function () { var q = P(X(st.uvEnd === 'A' ? 0 : res.L) + (st.uvEnd === 'A' ? -0.25 : 0.25), G.TOP + 0.4 + bandH(res), 0); return { x: q.x, y: q.y }; }, 'ld', st.uvEnd === 'A' ? 'r' : 'l');
  }
  var lastKey = '', valT = 0;
  S.on('change', function (key) {
    if (U.stopSay) U.stopSay(); // review S4 M6: no stale caption after a change
    lastKey = key; valT = performance.now() + SHOW; showVals = true;
    clearTimeout(ui.v2valH); ui.v2valH = setTimeout(function () { showVals = false; place(); }, SHOW + FADE);
    pend = key; // shown on the next draw, with the new state
    // V2-PATTERN 6: the dimension lines update in the same tick as the state, not on the next (slow) frame
    try { ui.res = S.compute(); place(); } catch (e) { console.error('v2ui change', e); }
  });
  var pend = null;
  function flush() {
    var key = pend; pend = null;
    if (key === null || !ui.res) return;
    {
      if (/^(p1|a1|k1)$/.test(key)) loadTag('p1');
      if (/^(p2|a2|k2)$/.test(key)) loadTag('p2');
      if (/^(gk|qk|wk|combo|uv|uvEnd|uvK|L)$/.test(key)) lineTag();
      if (key === 'combo') { loadTag('p1'); loadTag('p2'); }
      reactTags();
    }
  }
  S.on('testEnd', function () { showVals = true; reactTags(); place(); clearTimeout(ui.v2valH); ui.v2valH = setTimeout(function () { showVals = false; place(); }, 4000); });

  // ---- the drawing: dims, diagrams, support letters (rebuilt on draw and when the camera moves)
  var dimsOn = true;
  function place() {
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    texts.forEach(function (t) { t.remove(); }); texts = []; dimList = []; sheets = [];
    var res = ui.res; if (!res || !U.cam) return;
    var L = res.L, sf = U.safe();
    var a0 = P(X(0), G.SOF), b0 = P(X(L), G.SOF), gA = P(X(0), 0, 0.2), gB = P(X(L), 0, 0.2);
    var failing = S.v2.fail && S.v2.fail.running && S.v2.fail.running();
    // walk V6: no permanent support letters; A and B name the diagram ends while the diagrams show
    if (kdInit()) {
      kd.show(dimsOn && !failing);
      if (dimsOn && !failing) {
        var sd = U.fxOn ? 'right' : 'left'; // the fx sheet covers the left end: the depth moves to the right end while it is open
        if (kd.side !== sd) { kd.side = sd; kd.set({ dims: [{ id: 'L', axis: 'x', text: function () { return 'span L = ' + fm((ui.res && ui.res.L) || st.L, 2) + ' m'; } },
          { id: 'h', axis: 'y', side: sd, text: function () { return 'depth ' + Math.round(G.H * 1000) + ' mm'; } }] }); }
        kd.update();
        [['L', 'w', L], ['h', 'h', Math.round(G.H * 1000)]].forEach(function (q) {
          var g = kd.svg.querySelector('g[data-dim="' + q[0] + '"]'), t = g && g.querySelector('text'), ln = kdLine(g);
          if (!t || !ln) return;
          g.setAttribute('data-v2kind', 'dim'); g.setAttribute('data-v2perm', '1'); t.setAttribute('data-v2kind', 'dim'); t.setAttribute('data-v2perm', '1');
          dimList.push({ axis: q[1], value: q[2], text: t.textContent, g: g, extA: ln[0], extB: ln[1], a: ln[0], b: ln[1] });
        });
      }
    }
    if (dimsOn && !failing) {
      // distance of a point load from A while it is placed
      if (/^(a1|p1|a2|p2)$/.test(lastKey) && performance.now() < valT) {
        var p = res.loads.filter(function (q) { return q.id === (lastKey.slice(-1) === '2' ? 'p2' : 'p1'); })[0];
        if (p && p.x > 0.05) {
          var t0 = P(X(0), G.TOP, G.B / 2), t1 = P(X(p.x), G.TOP, G.B / 2), yx = Math.min(t0.y, t1.y) - 16;
          dim('x', { x: t0.x, y: yx }, { x: t1.x, y: yx }, t0, t1, fm(p.x, 2) + ' m', p.x, true);
        }
      }
    }
    // walk V6: the SFD and BMD show only after a Test or while fx is open (R5), drawn BELOW the frame (under the
    // column feet), aligned with A and B, never through the frame
    var top = Math.max(gA.y, gB.y) - 10, h = Math.min(170, Math.max(96, sf.y1 - top - 6));
    if (v3kit()) h = Math.min(170, Math.max(70, 764 - top)); // v3: above the caption line (y 772)
    var diaOn = !!((S.testedNow && S.testedNow()) || U.fxOn);
    var x0 = a0.x, x1 = b0.x, W = x1 - x0, hS = h * 0.44, hM = h * 0.56 - 8;
    if (failing) hideTags();
    if (W > 40 && h > 60 && !failing && !ui.eye) { // layout is kept for QA (diagrams() reports shown: false at rest)
      lay = { x: P(X(0) + 0.3, G.SOF).x, y: top, w: P(X(L) - 0.3, G.SOF).x - P(X(0) + 0.3, G.SOF).x, hS: hS, hM: hM };
    } else lay = null;
    if (diaOn && W > 40 && h > 60 && !failing && !ui.eye) { // See inside: the steel is the subject, the diagrams wait
      // review M4: faint sheets (0.15) between the column faces, never over a column; the diagrams stay aligned with A and B
      var cA = P(X(0) + 0.3, G.SOF).x, cB = P(X(L) - 0.3, G.SOF).x;
      sheet(cA, top, cB - cA, hS); sheet(cA, top + hS + 8, cB - cA, hM);
      var sc = scale(res), bS = top + hS / 2, bM = top + hS + 8 + 10;
      diagram(res.d.x_m, res.d.V_kN, x0, W, L, bS, -(hS / 2 - 8) / sc.v, '#1E63B8', '#DC2626');
      diagram(res.d.x_m, res.d.M_kNm, x0, W, L, bM, (hM - 22) / sc.m, '#495057', '#7C3AED'); // v3: no amber
      if (ui.cmp && ui.prev) {
        outline(ui.prev.d.x_m, ui.prev.d.V_kN, x0, W, ui.prev.L, bS, -(hS / 2 - 8) / sc.v);
        outline(ui.prev.d.x_m, ui.prev.d.M_kNm, x0, W, ui.prev.L, bM, (hM - 22) / sc.m);
      }
      // R5: the limit line is a neutral drawing line until a Test shows the beam over it
      var limBad = res.fail && S.testedNow && S.testedNow();
      if (res.limit) el('line', { x1: x0, x2: x1, y1: bM + res.limit * (hM - 22) / sc.m, y2: bM + res.limit * (hM - 22) / sc.m, stroke: limBad ? '#DC2626' : '#64748b', 'stroke-width': 1.2, 'stroke-dasharray': '5 4', 'data-v2kind': 'other', 'data-v2perm': '1' });
      text(cA + 6, top + 10, 'SFD', 'label', 0, 'l'); text(cA + 6, top + hS + 18, 'BMD', 'label', 0, 'l');
      text(x0 - 8, bS, 'A', 'label', 0, 'r'); text(x1 + 8, bS, 'B', 'label', 0, 'l');
      if (showVals || ui.busy) {
        var iV = 0; res.d.V_kN.forEach(function (v, i) { if (Math.abs(v) > Math.abs(res.d.V_kN[iV])) iV = i; });
        var xv = x0 + W * res.d.x_m[iV] / L, yv = bS - res.d.V_kN[iV] * (hS / 2 - 8) / sc.v;
        text(xv + (res.d.x_m[iV] < L / 2 ? 70 : -70), yv + (res.d.V_kN[iV] > 0 ? 12 : -12), 'V<sub>max</sub> ' + fm(res.Vmax, 1) + ' kN', 'value', 0, res.d.x_m[iV] < L / 2 ? 'l' : 'r');
        var xm = x0 + W * res.xM / L, ym = bM + res.Mmax * (hM - 22) / sc.m;
        text(xm, Math.min(ym + 11, top + hS + 8 + hM - 6), 'M<sub>max</sub> ' + fm(res.Mmax, 1) + ' kNm at ' + fm(res.xM, 2) + ' m', 'value', 0);
        if (res.limit) text(cB - 4, bM + res.limit * (hM - 22) / sc.m - 9, 'limit ' + fm(res.limit, 0) + ' kNm', 'value', 0, 'r');
      }
    }
    // walk V2: the failure label sits beside the member; a leader with a dot runs to the exact spot
    var fl = S.v2.fail && S.v2.fail.labelAt && S.v2.fail.labelAt();
    if (fl) {
      var ps = P(fl.spot[0], fl.spot[1], fl.spot[2]), pl = P(fl.at[0], fl.at[1], fl.at[2]), le = document.querySelector('#lbls .lbl.bad');
      if (le && le.offsetWidth) { // the leader stops at the label's edge, never across its text
        var hw = le.offsetWidth / 2 + 2, hh = le.offsetHeight / 2 + 2, vx = ps.x - pl.x, vy = ps.y - pl.y;
        var k = Math.min(Math.abs(vx) > 1e-6 ? hw / Math.abs(vx) : 1e9, Math.abs(vy) > 1e-6 ? hh / Math.abs(vy) : 1e9);
        if (k < 1) pl = { x: pl.x + vx * k, y: pl.y + vy * k };
      }
      var lg = el('g', { 'data-v2kind': 'failure', 'data-v2perm': '0' });
      el('line', { x1: pl.x.toFixed(1), y1: pl.y.toFixed(1), x2: ps.x.toFixed(1), y2: ps.y.toFixed(1), stroke: '#fff', 'stroke-width': 3.2, 'stroke-linecap': 'round' }, lg);
      el('line', { x1: pl.x.toFixed(1), y1: pl.y.toFixed(1), x2: ps.x.toFixed(1), y2: ps.y.toFixed(1), stroke: '#B91C1C', 'stroke-width': 1.5 }, lg);
      el('circle', { cx: ps.x.toFixed(1), cy: ps.y.toFixed(1), r: 4, fill: '#B91C1C', stroke: '#fff', 'stroke-width': 1.5 }, lg);
    }
    Object.keys(tags).forEach(function (k) { if (tags[k].el.style.display !== 'none') placeTag(tags[k]); });
  }
  var sheets = [], lay = null;
  function sheet(x, y, w, h) { sheets.push({ name: sheets.length ? 'BMD' : 'SFD', x: x, y: y, w: w, h: h }); el('rect', { x: x.toFixed(1), y: y.toFixed(1), width: w.toFixed(1), height: h.toFixed(1), rx: 4, fill: '#fff', 'fill-opacity': 0.15, stroke: 'none' }); }
  function scale(res) {
    var v = Math.max(1e-9, res.Vmax), m = Math.max(1e-9, Math.abs(res.Mmax), res.limit || 0);
    if (ui.cmp && ui.prev) { v = Math.max(v, ui.prev.Vmax); m = Math.max(m, Math.abs(ui.prev.Mmax)); }
    return { v: v, m: m };
  }
  function diagram(xs, vs, x0, W, L, base, k, cP, cN) {
    var g = el('g', { 'data-v2kind': 'other', 'data-v2perm': '1' }), d = 'M' + x0.toFixed(1) + ' ' + base.toFixed(1), i;
    for (i = 0; i < xs.length; i++) d += 'L' + (x0 + W * xs[i] / L).toFixed(1) + ' ' + (base + vs[i] * k).toFixed(1);
    d += 'L' + (x0 + W).toFixed(1) + ' ' + base.toFixed(1) + 'Z';
    var mx = 0; vs.forEach(function (v) { if (Math.abs(v) > Math.abs(mx)) mx = v; });
    el('path', { d: d, fill: mx * k >= 0 ? cP : cN, 'fill-opacity': 0.16, stroke: 'none' }, g);
    var o = ''; for (i = 0; i < xs.length; i++) o += (i ? 'L' : 'M') + (x0 + W * xs[i] / L).toFixed(1) + ' ' + (base + vs[i] * k).toFixed(1);
    el('path', { d: o, fill: 'none', stroke: INK, 'stroke-width': 1.4 }, g);
    el('line', { x1: x0, x2: x0 + W, y1: base, y2: base, stroke: INK, 'stroke-width': 1 }, g);
  }
  function outline(xs, vs, x0, W, L, base, k) {
    var o = ''; for (var i = 0; i < xs.length; i++) o += (i ? 'L' : 'M') + (x0 + W * xs[i] / L).toFixed(1) + ' ' + (base + vs[i] * k).toFixed(1);
    el('path', { d: o, fill: 'none', stroke: '#64748b', 'stroke-width': 1.2, 'stroke-dasharray': '4 3', 'data-v2kind': 'other', 'data-v2perm': '1' });
  }
  // design.js: no 3D diagrams (they are drawn here)
  S.X.diagrams = function () { S.groups.gDia.visible = false; };
  S.on('draw', function () { flush(); place(); });
  S.on('testStart', function () { hideTags(); });
  (function () { var sf = U.showFx; if (sf) U.showFx = function (on) { sf(on); place(); }; })(); // walk V6: the diagrams follow fx

  S.v2.ui = {
    place: place, tag: tag, hideTags: hideTags, host: host,
    dims: function () {
      return dimList.filter(function (d) { return d.axis === 'w' || d.axis === 'h' || d.axis === 'x'; }).map(function (d) {
        var t = d.g.querySelector('text'), r = (t || d.g).getBoundingClientRect(); /* the value text: the extension lines start at the member by design */ return { axis: d.axis, value: d.value, text: d.text, rect: { x: r.left, y: r.top, w: r.width, h: r.height }, extA: d.extA, extB: d.extB };
      });
    },
    dimsOn: function (on) { dimsOn = on; place(); },
    // QA (v2-gate-beam check 3e): the SFD and BMD sheets in stage px (the svg is 1600 x 900 in #stage)
    // walk V6: at rest the diagrams are hidden; their layout (where they show after Test or with fx) is reported with shown: false
    diagrams: function () {
      if (sheets.length) return sheets.map(function (q) { return { name: q.name, shown: true, rect: { x: q.x, y: q.y, w: q.w, h: q.h } }; });
      if (!lay) return [];
      return [{ name: 'SFD', shown: false, rect: { x: lay.x, y: lay.y, w: lay.w, h: lay.hS } }, { name: 'BMD', shown: false, rect: { x: lay.x, y: lay.y + lay.hS + 8, w: lay.w, h: lay.hM } }];
    }
  };
  place(); S.req(); // redraw through v2 (a frame may have run between the script tags)
})();

/* S1 kit adoption (V2-05 panel, V2-07 practice intro), sim3's kit window.V2Kit (v2kit/ copied from S4's synced copy on
   v2/cdlab 2dffdc3; never edit the copy). Panel "What you change" / "What you check": one step on screen, only the
   current step's inputs, plain words. It drives design.js through the same state and redraw as the old panel (#dl stays
   in the page, hidden, so its handlers, undo and the QA hooks keep working). Without V2Kit the old panel stays. */
(function () {
  'use strict';
  var S = window.__S1; if (!S) return;
  var K = window.V2Kit; if (!K) { console.error('v2ui.js: v2kit/v2kit.js missing, the old panel stays'); return; }
  var U = S.U, st = S.st, sui = S.ui, KU = K.util, stage = document.getElementById('stage');
  document.body.classList.add('v2k-on');
  function kN(v) { return KU.fmt(v, 1, 'kN'); }
  function m(v, dp) { return KU.fmt(v, dp === undefined ? 2 : dp, 'm'); }
  var LIM = S.LIM;
  var CTL = {
    L: { id: 'L', label: 'Span (L)', unit: 'm', min: LIM.L[0], max: LIM.L[1], step: LIM.L[2], dp: 1 },
    p1: { id: 'p1', label: 'First load (P1)', unit: 'kN', min: LIM.p[0], max: LIM.p[1], step: LIM.p[2] },
    a1: { id: 'a1', label: 'P1 distance from A', unit: 'm', min: 0, max: 12, step: LIM.a, dp: 2 },
    p2: { id: 'p2', label: 'Second load (P2)', unit: 'kN', min: LIM.p[0], max: LIM.p[1], step: LIM.p[2] },
    a2: { id: 'a2', label: 'P2 distance from A', unit: 'm', min: 0, max: 12, step: LIM.a, dp: 2 },
    combo: { id: 'combo', label: 'Load combination', type: 'choice', options: S.COMBOS.map(function (c) { return { v: c.id, t: c.id === 'none' ? 'No factor' : c.name.replace(/ \(.*\)$/, '') }; }) }
  };
  function ctl(id) { var c = {}, d = CTL[id]; for (var k in d) c[k] = d[k]; c.value = st[id]; if (id === 'a1' || id === 'a2') c.max = st.L; return c; }
  var CK = {
    fy: { id: 'fy', label: 'Forces balance' }, ma: { id: 'ma', label: 'Moments balance' },
    given: { id: 'given', label: 'Task values', controls: ['p1', 'a1'] }, eq: { id: 'eq', label: 'Equal reactions', controls: ['a2'] },
    gov: { id: 'gov', label: 'Combination that governs', controls: ['combo'] }, lim: { id: 'lim', label: 'Moment limit', controls: ['L'] },
    long: { id: 'long', label: 'Longest span', controls: ['L'] },
    test: { id: 'test', label: 'Load test' } // R1 (S4R pattern): the Test result is a check of every step
  };
  function cks(ids) { return ids.concat(['test']).map(function (i) { return CK[i]; }); }
  function stepsFor(t) {
    if (t === 0) return [{ id: 'read', title: 'Reactions at A and B', intro: 'The load sends part of its weight to each support: more to the nearer one.', change: ['p1', 'a1'], check: ['fy', 'ma', 'given'] }];
    if (t === 1) return [{ id: 'place', title: 'Place the second load', intro: 'A support carries more when a load moves towards it.', change: ['a2'], check: ['eq', 'fy', 'ma'] }];
    return [{ id: 'span', title: 'Combination and longest span', intro: 'The largest design load governs. The moment grows with the square of the span.', change: ['combo', 'L'], check: ['gov', 'lim', 'long'] }];
  }
  var SUM = {
    read: function (v) { return v.p1 + ' kN at ' + v.a1 + ' m'; }, place: function (v) { return 'P2 at ' + v.a2 + ' m'; },
    span: function (v) { return 'span ' + v.L + ' m'; }
  };
  function introFor(t) {
    if (t === 0) return { title: 'Task 30: reactions', workOn: 'a simply supported reinforced concrete floor beam (Task 30): a pin at A and a roller at B.',
      task: 'Read the reactions and check that the beam is in balance', given: ['span 8 m', '20 kN at 3 m from A'],
      change: 'nothing for the task: open fx to read RA and RB, then test. You may move the load to see the reactions change.',
      success: 'up equals down, the moments about A add up to zero, and you know the reaction at A.' };
    if (t === 1) return { title: 'Equal reactions', workOn: 'the 10 m beam from Task 20, with 50 kN at 3 m from A.',
      task: 'Place a second load of 40 kN so that both supports carry the same', given: ['span 10 m', '50 kN at 3 m from A', 'a second load of 40 kN'],
      change: 'where the second load sits.', success: 'the reaction at A equals the reaction at B.' };
    return { title: 'Load combinations', workOn: 'a beam made for a bending moment of 90 kNm (the Task 32 beam).',
      task: 'Choose the combination that governs, then find the longest span', given: ['hospital loads from Task 24', 'Gk 8, Qk 5, Wk 3 kN/m', 'limit 90 kNm', 'span in 0.5 m steps'],
      change: 'the load combination, then the span.', success: 'the governing combination is used and the longest span keeps the moment within 90 kNm.' };
  }
  function givenLine(t) {
    if (t === 0) return '8 m span, 20 kN at 3 m from A';
    if (t === 1) return '10 m span, 50 kN at 3 m, then 40 kN';
    return 'Gk 8, Qk 5, Wk 3 kN/m, limit 90 kNm';
  }
  function gov(res) { var lc = res.lc; return Math.max(lc.deadImposed, lc.deadWind, lc.deadImposedWind); }
  // R1: what the last Test showed (one source for the counter, the ticks and the colours)
  function testCheck(res) {
    var T = sui.tst;
    if (!S.testedNow || !S.testedNow()) return { ok: null, text: 'Not tested yet: press Test.' };
    if (T.pass) return { ok: true, text: 'The test agrees with the task.' };
    if (T.fail) return { ok: false, text: 'The beam failed in bending.', hint: 'Read why it happened, then shorten the span.' };
    if (st.task === 1) return { ok: false, text: 'In balance, but the reactions are not equal.', hint: 'Move the second load towards the support that carries less.' };
    if (st.task === 2) return { ok: false, text: 'It holds, but it is not the answer yet.', hint: st.combo === 'none' || !S.near(res.w, gov(res)) ? 'Use the combination that governs.' : 'Try the next 0.5 m.' };
    return { ok: false, text: 'In balance, but not with the task load.', hint: 'Set 20 kN at 3 m from A for the task.' };
  }
  // R5: before Test the checks show the live values in neutral words, no pass or fail
  var NEUT = {
    fy: function (r) { return 'RA ' + KU.fmt(r.RA, 1) + ' and RB ' + KU.fmt(r.RB, 1) + ', loads ' + kN(r.total) + '.'; },
    ma: function (r) { return 'About A: RB × L = ' + KU.fmt(r.RB * r.L, 1, 'kNm') + ', the loads give ' + KU.fmt(r.r.momentA_kNm, 1, 'kNm') + '.'; },
    given: function () { return 'P1 ' + st.p1 + ' kN at ' + m(st.a1) + ' on ' + m(st.L, 1) + '.'; },
    eq: function (r) { return 'RA ' + kN(r.RA) + ', RB ' + kN(r.RB) + '.'; },
    gov: function (r) { return 'w = ' + KU.fmt(r.w, 2, 'kN/m') + '.'; },
    lim: function (r) { return 'M ' + KU.fmt(r.Mmax, 1, 'kNm') + ', limit ' + KU.fmt(S.limit, 0, 'kNm') + '.'; },
    long: function () { return 'Span ' + m(st.L, 1) + '.'; }
  };
  function checks(res) {
    var c = checks0(res); c.test = testCheck(res);
    if (S.testedNow && S.testedNow()) return c;
    var o = {}; Object.keys(c).forEach(function (k) { o[k] = { ok: null, text: k === 'test' ? c.test.text : NEUT[k] ? NEUT[k](res) : '' }; });
    return o;
  }
  function checks0(res) {
    var o = {}, fyOk = Math.abs(res.sumFy) < 1e-6, maOk = Math.abs(res.sumMA) < 1e-6;
    o.fy = { ok: fyOk, text: 'Up equals down: R' + 'A ' + KU.fmt(res.RA, 1) + ' + RB ' + KU.fmt(res.RB, 1) + ' = ' + kN(res.total) + '.' };
    o.ma = { ok: maOk, text: 'About A: RB × L = ' + KU.fmt(res.RB * res.L, 1, 'kNm') + ', the loads give ' + KU.fmt(res.r.momentA_kNm, 1, 'kNm') + '.' };
    var given = st.task === 0 ? (st.p1 === 20 && st.a1 === 3 && st.L === 8) : true;
    o.given = given ? { ok: true, text: 'The task load: 20 kN at 3 m from A.' } : { ok: false, text: 'Not the task load.', hint: 'Set 20 kN at 3 m from A for the task.' };
    var eq = S.near(res.RA, res.RB);
    o.eq = eq ? { ok: true, text: 'RA = RB = ' + kN(res.RA) + '.' } : { ok: false, text: 'RA ' + kN(res.RA) + ', RB ' + kN(res.RB) + '.', hint: 'Move the second load towards the support that carries less.' };
    var g = gov(res), gOk = st.combo !== 'none' && S.near(res.w, g);
    o.gov = gOk ? { ok: true, text: 'w = ' + KU.fmt(res.w, 2, 'kN/m') + ' governs.' } : { ok: false, text: st.combo === 'none' ? 'No factor: these are not design loads.' : 'w = ' + KU.fmt(res.w, 2, 'kN/m') + ', another combination gives more.', hint: 'Compare the three combinations: the largest governs.' };
    o.lim = !res.fail ? { ok: true, text: 'M ' + KU.fmt(res.Mmax, 1, 'kNm') + ' is within ' + KU.fmt(S.limit, 0, 'kNm') + '.' } : { ok: false, text: 'M ' + KU.fmt(res.Mmax, 1, 'kNm') + ' is more than ' + KU.fmt(S.limit, 0, 'kNm') + '.', hint: 'Shorten the span.' };
    var lg = S.longest(gOk ? res.w : g), lOk = gOk && st.L >= lg - 1e-9 && !res.fail;
    o.long = lOk ? { ok: true, text: m(st.L, 1) + ' is the longest span for this load.' } : { ok: false, text: res.fail ? 'Too long.' : 'A longer span may still hold.', hint: res.fail ? 'Shorten the span.' : 'Try the next 0.5 m.' };
    return o;
  }
  function stepPass(id, res) {
    if (id === 'combo') return st.combo !== 'none' && S.near(res.w, gov(res));
    return !!res.taskOk;
  }
  var panel = null, intro = null, curTask = -1, quiet = false;
  function build(t) {
    curTask = t;
    if (panel) panel.destroy();
    var defs = stepsFor(t);
    panel = K.createPanel(stage, {
      task: S.tasks[t].name, given: givenLine(t), taskLink: true, labels: { fail: 'Test again' },
      links: [{ id: 'compare', label: 'Compare with the previous test' }],
      steps: defs.map(function (d) { return { id: d.id, title: d.title, intro: d.intro, change: d.change.map(ctl), check: cks(d.check), summary: SUM[d.id], live: d.live }; }),
      onChange: onChange, onAction: function () { S.test(); }, onTask: function () { openIntro(); },
      onLink: function (id) { if (id === 'compare') { var k = document.getElementById('dlK'); if (k) k.click(); } },
      onFinish: function () { var n = document.getElementById('bNext'); if (n && !n.disabled) n.click(); }
    });
    panel.el.id = 'v2kPanel';
    if (intro) intro.destroy();
    var I = introFor(t);
    intro = K.createIntro(stage, { kicker: 'PRACTICE', title: I.title, workOn: I.workOn, task: I.task, given: I.given, change: I.change, success: I.success, signer: document.body.classList.contains('sg') });
    intro.el.id = 'v2kIntro';
  }
  function onChange(id, v) {
    if (quiet) return;
    if (sui.busy) { quiet = true; panel.setValues(vals()); quiet = false; return; }
    U.mark();
    st[id] = v;
    if (id === 'L') { st.a1 = Math.min(st.a1, st.L); st.a2 = Math.min(st.a2, st.L); sui.reframe = true; }
    S.fire('change', id, v);
    S.req();
  }
  function vals() { var o = {}; Object.keys(CTL).forEach(function (k) { o[k] = st[k]; }); return o; }
  function compareOn(on) {
    var b = [].filter.call(panel.el.querySelectorAll('.v2k-links button'), function (x) { return /Compare/.test(x.textContent); })[0];
    if (!b) return; b.disabled = !on; b.title = on ? '' : 'Test twice first, then compare';
  }
  // R1: no counter or list before Test (R5); while the tested design failed no green tick shows
  function paintLines() {
    if (!panel) return;
    var t = S.testedNow && S.testedNow(), failed = !!(t && sui.tst && !sui.tst.pass);
    panel.el.classList.toggle('v2nt', !t); panel.el.classList.toggle('v2fl', failed);
    panel.el.querySelectorAll('.v2k-sl2 > li > .v2k-line').forEach(function (b, i) {
      var g = b.querySelector('b'); if (!g) return;
      if (failed && b.classList.contains('done')) { if (g.textContent !== String(i + 1)) g.textContent = String(i + 1); b.classList.add('v2nd'); }
      else if (b.classList.contains('v2nd')) { b.classList.remove('v2nd'); if (b.classList.contains('done')) g.textContent = '✓'; }
    });
  }
  function onDraw(res) {
    // R1: a change that did not come through the panel (undo, redo, reset, a QA set) also makes the design untested:
    // the button goes back to "Test this design" (the kit has no reset call, so the one step panel is built again)
    var ph = panel && panel.step().phase;
    if (st.task !== curTask || (!sui.busy && (ph === 'pass' || ph === 'fail') && !(S.testedNow && S.testedNow()))) build(st.task);
    quiet = true; panel.setValues(vals()); quiet = false;
    panel.setChecks(checks(res));
    compareOn(!!sui.prev);
    paintLines();
  }
  S.on('draw', onDraw);
  S.on('testStart', function () { if (panel) panel.testing(); });
  S.on('ask', function (on) { if (panel) panel.show(!on); }); // the quick check card sits where the panel is
  S.on('testEnd', function (res) {
    if (!panel) return;
    res = sui.res || S.compute();
    panel.setChecks(checks(res));
    panel.result(stepPass(panel.step().id, res) && !!(sui.tst && sui.tst.pass)); // R1: the button agrees with the test check
    paintLines();
    setTimeout(function () { compareOn(!!sui.prev); }, 0); // design.js sets ui.prev after testEnd
  });
  var introIdx = -1;
  function openIntro() {
    if (!intro || intro.isOpen()) return;
    panel.show(false);
    intro.show().then(function () { panel.show(true); });
  }
  function closeIntro() { if (intro && intro.isOpen()) { var b = intro.el.querySelector('.v2k-start'); if (b) b.click(); } }
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && intro && intro.isOpen()) closeIntro(); });
  // v3 (SPEC 1): the kit's instruction card says what to do in one sentence: no practice intro card, no phone layout.
  // The kit's stylesheet is in the head from the start, so this holds before v3kit.js has run.
  function v3on() { return !!window.V3 || !!document.querySelector('link[href*="_v3/kit/v3kit.css"]'); }
  function fit() { if (v3on()) return; var r = stage.getBoundingClientRect(); if (panel && r.width) panel.fit(r.width / 1600); }
  window.addEventListener('resize', fit);
  function loop() {
    // MED-2 (delta review): open the card once per task entry (Next, step chip, U.goStep, task entry), only after
    // onDraw has built the panel and card for the new task (build() destroys the old card, which closed it before)
    try { if (!v3on() && intro && window.__live && st.task !== introIdx && curTask === st.task) { introIdx = st.task; openIntro(); } } catch (e) { console.error(e); }
    requestAnimationFrame(loop);
  }
  build(st.task); onDraw(sui.res || S.compute()); fit(); requestAnimationFrame(loop); // after build: __live is already true here
  // QA: a QA call acts as the trainee pressing Start on the intro card first
  window.addEventListener('load', function () {
    var V = window.__v2; if (!V) return;
    Object.keys(V).forEach(function (k) { var f = V[k]; if (typeof f !== 'function' || k === 'state' || k === 'cam') return; V[k] = function () { closeIntro(); return f.apply(V, arguments); }; });
  });
  S.v2.panel = { panel: function () { return panel; }, intro: function () { return intro; }, closeIntro: closeIntro,
    // v3: the one line after Test in the instruction card, from the same source as the checks (R1); null before Test (R5)
    result: function () {
      var c = testCheck(sui.res || S.compute()); if (c.ok === null || c.ok === undefined) return null;
      if (sui.tst && sui.tst.fail) return { ok: false, text: 'The beam cracked in bending. Shorten the span.' };
      return { ok: !!c.ok, text: c.text + (!c.ok && c.hint ? ' ' + c.hint : '') };
    } };
})();
