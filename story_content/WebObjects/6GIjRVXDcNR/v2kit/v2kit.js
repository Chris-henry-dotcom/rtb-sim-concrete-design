/* v2kit.js: BDCBD501 v2 UI kit (sim3, V2-KIT). Framework free, no dependencies, no CDN.
 * Parts: (a) createPanel, (b) createIntro, (c) dimension lines: dims3d (three.js screen space overlay),
 * sectionSVG (2D section with bars as dots), svgDim / levelMarker (2D primitives), (d) createChangeTags.
 * Pure helpers in V2Kit.util are tested in node (fix/v2kit/test/run.mjs).
 * Load: <link rel="stylesheet" href="v2kit/v2kit.css"><script src="v2kit/v2kit.js"></script> -> window.V2Kit
 * Works with any three.js that has camera.projectionMatrix / matrixWorldInverse (r1xx; the course ships r160).
 */
(function (root, factory) {
  var K = factory(root);
  if (typeof module === 'object' && module && module.exports) module.exports = K;
  if (root) root.V2Kit = K;
})(typeof window !== 'undefined' ? window : null, function (win) {
  'use strict';
  var VERSION = '1.0.0';
  var SVGNS = 'http://www.w3.org/2000/svg';
  var NBSP = ' '; // narrow no break space between a value and its unit
  var MINUS = '−';

  // =====================================================================================================
  // Pure helpers (no DOM)
  // =====================================================================================================
  function isNum(v) { return typeof v === 'number' && isFinite(v); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function decimals(step) {
    if (!isNum(step)) return 0;
    var s = String(step), e = s.indexOf('e-');
    if (e >= 0) return +s.slice(e + 2);
    var i = s.indexOf('.');
    return i < 0 ? 0 : s.length - i - 1;
  }
  /** Clamp to [min,max] and round to the step grid that starts at min. Returns null for a non number. */
  function snap(v, min, max, step) {
    if (!isNum(v)) return null;
    v = clamp(v, min, max);
    if (isNum(step) && step > 0) {
      v = min + Math.round((v - min) / step) * step;
      v = clamp(v, min, max);
      v = +v.toFixed(Math.max(decimals(step), decimals(min)));
    }
    return v;
  }
  /** Number for display: fixed decimals, true minus sign, no "-0", narrow space before the unit. */
  function fmt(v, dp, unit) {
    if (!isNum(v)) return '·';
    var s = (+v).toFixed(dp == null ? 0 : dp);
    if (s.charAt(0) === '-') s = (+s === 0) ? s.slice(1) : MINUS + s.slice(1);
    return unit ? s + NBSP + unit : s;
  }
  /** Like fmt, with thousands grouped by a narrow space as the course writes them: 1 760 kN. */
  function group(v, dp, unit) {
    var s = fmt(v, dp);
    if (s === '\u00B7') return s;
    var neg = s.charAt(0) === MINUS, body = neg ? s.slice(1) : s, k = body.indexOf('.');
    var ip = k < 0 ? body : body.slice(0, k), fp = k < 0 ? '' : body.slice(k);
    if (ip.length > 3) ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, NBSP);
    s = (neg ? MINUS : '') + ip + fp;
    return unit ? s + NBSP + unit : s;
  }
  /** Parse what a trainee typed: trims, accepts a decimal comma and a true minus. '' or junk -> null. */
  function parseNum(str) {
    if (isNum(str)) return str;
    if (typeof str !== 'string') return null;
    var s = str.trim().replace(MINUS, '-').replace(',', '.');
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(s)) return null;
    return +s;
  }
  /** Storey level as on a drawing: +3.500, 0 -> +0.000, -0.45 -> −0.450 (metres). */
  function fmtLevel(m) {
    if (!isNum(m)) return '·';
    var s = Math.abs(m).toFixed(3);
    if (+s === 0) return '+0.000';
    return (m < 0 ? MINUS : '+') + s;
  }
  /**
   * Step logic. n steps, cur index, done[] booleans. A step is open when it is the current one, any earlier one,
   * or every step before it is done (unlock in order). Returns one state per step: 'done' | 'cur' | 'open' | 'locked'.
   */
  function stepStates(n, cur, done) {
    var out = [], allBefore = true;
    for (var i = 0; i < n; i++) {
      var reach = i <= cur || allBefore;
      out.push(i === cur ? 'cur' : (!reach ? 'locked' : (done[i] ? 'done' : 'open')));
      allBefore = allBefore && !!done[i];
    }
    return out;
  }
  function canGo(n, cur, done, i) { return i >= 0 && i < n && stepStates(n, cur, done)[i] !== 'locked'; }
  /** One check's state in words (never colour alone). ok true/false/null. */
  function checkWords(ok, words) {
    words = words || {};
    if (ok === true) return { cls: 'ok', icon: '✓', text: words.pass || 'Passes' };
    if (ok === false) return { cls: 'bad', icon: '✕', text: words.fail || 'Fails' };
    return { cls: 'n', icon: '…', text: words.wait || 'Not checked yet' };
  }
  /**
   * The ONE result line of a step (V2-05R R8): the first failing check in words with its hint, or "All checks pass".
   * defs [{id, label}], states {id: {ok, text, hint}}, tested: false -> grey with "Not tested yet" (live values shown).
   * -> {cls 'n'|'ok'|'bad', icon, text, hint, note, id (first failing check or null), pass, total, count}
   */
  function resultLine(defs, states, tested) {
    var total = defs.length, pass = 0, first = null;
    defs.forEach(function (d) {
      var s = states[d.id] || {};
      if (s.ok === true) pass++;
      else if (!first && s.ok === false) first = d;
    });
    var known = defs.filter(function (d) { return states[d.id] && states[d.id].ok != null; }).length;
    var count = pass + ' of ' + total + (total === 1 ? ' check passes' : ' checks pass');
    var r = { id: first ? first.id : null, pass: pass, total: total, count: count, hint: '', note: '' };
    if (first) {
      var fs = states[first.id];
      r.text = fs.text || (first.label + ' fails');
      r.hint = fs.hint || first.hint || '';
      r.cls = 'bad'; r.icon = '✕';
    } else if (known === total && total > 0) {
      r.text = 'All checks pass'; r.cls = 'ok'; r.icon = '✓';
    } else {
      r.text = 'Not tested yet'; r.cls = 'n'; r.icon = '…';
    }
    if (!tested) {
      if (r.cls !== 'n') r.note = 'Not tested yet';
      r.cls = 'n'; r.icon = '…'; r.hint = '';
    }
    return r;
  }
  /** What the change tag says when a typed value was clamped. */
  function clampText(v, unit, which, dp) {
    return fmt(v, dp || 0, unit) + (which === 'max' ? ' is the largest here' : ' is the smallest here');
  }
  /**
   * Change tag opacity (V2-05R): fades in over fadeIn ms from its first appearance, stays hold ms after the LAST change,
   * then fades out over fade ms. sinceLast/sinceBorn in ms. Defaults 120 / 1800 / 400 (gone 2.2 s after the last change).
   */
  function tagAlpha(sinceLast, sinceBorn, o) {
    o = o || {};
    var fin = o.fadeIn == null ? 120 : o.fadeIn, hold = o.hold == null ? 1800 : o.hold, fade = o.fade == null ? 400 : o.fade;
    if (sinceBorn == null) sinceBorn = sinceLast;
    if (!(sinceLast >= 0) || !(sinceBorn >= 0)) return 0;
    var a = fin > 0 ? Math.min(1, sinceBorn / fin) : 1;
    if (sinceLast <= hold) return a;
    if (sinceLast >= hold + fade) return 0;
    return Math.min(a, 1 - (sinceLast - hold) / fade);
  }
  /** 4x4 column major (three.js .elements) times [x,y,z,w]. */
  function mul4(m, v) {
    return [
      m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12] * v[3],
      m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13] * v[3],
      m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14] * v[3],
      m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15] * v[3]
    ];
  }
  /** World point -> screen px [x, y, ndcZ] with projection P and view V (both column major); null behind camera. */
  function project(P, V, p, w, h) {
    var c = mul4(P, mul4(V, [p[0], p[1], p[2], 1]));
    if (!(c[3] > 1e-9)) return null;
    var nx = c[0] / c[3], ny = c[1] / c[3], nz = c[2] / c[3];
    return [(nx + 1) / 2 * w, (1 - ny) / 2 * h, nz];
  }
  function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
  function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
  function mul(a, k) { return [a[0] * k, a[1] * k]; }
  function dot(a, b) { return a[0] * b[0] + a[1] * b[1]; }
  function len(a) { return Math.sqrt(dot(a, a)); }
  /**
   * Engineering drawing dimension in screen space. a, b: the measured end points (on the member outline).
   * clear: points the dimension must stay clear of (the member's projected corners); away: a point inside the member
   * (the side the dimension must NOT be on). The dimension line sits beyond every clear point by gap px.
   * Returns {a, b, A, B, n, d, off, ext:[[p,q],[p,q]], ticks:[[p,q],[p,q]], arrows:[[tip,l,r],[tip,l,r]],
   *          text:{x, y, angle}, L, short}.
   */
  function dimGeom(a, b, clear, away, o) {
    o = o || {};
    var gap = o.gap == null ? 18 : o.gap, over = o.over == null ? 6 : o.over, ext0 = o.extGap == null ? 6 : o.extGap;
    var tick = o.tick == null ? 6 : o.tick, txt = o.textGap == null ? 9 : o.textGap;
    var ab = sub(b, a), L = len(ab);
    var d = L > 1e-9 ? mul(ab, 1 / L) : [1, 0];
    var n = [-d[1], d[0]];
    var mid = mul(add(a, b), 0.5);
    if (away && dot(sub(mid, away), n) < 0) n = mul(n, -1);
    if (o.side === -1) n = mul(n, -1);
    var off = 0;
    (clear || []).forEach(function (p) { if (p) off = Math.max(off, dot(sub(p, a), n)); });
    off = Math.max(off, 0) + gap;
    var A = add(a, mul(n, off)), B = add(b, mul(n, off));
    var ext = [[add(a, mul(n, ext0)), add(A, mul(n, over))], [add(b, mul(n, ext0)), add(B, mul(n, over))]];
    var s = mul(add(d, n), tick / Math.SQRT2); // 45 degree architectural tick
    var ticks = [[sub(A, s), add(A, s)], [sub(B, s), add(B, s)]];
    var ah = 9, aw = 3.2;
    var arrows = [[A, add(add(A, mul(d, ah)), mul(n, aw)), add(add(A, mul(d, ah)), mul(n, -aw))],
      [B, add(sub(B, mul(d, ah)), mul(n, aw)), add(sub(B, mul(d, ah)), mul(n, -aw))]];
    var ang = Math.atan2(d[1], d[0]) * 180 / Math.PI;
    if (ang > 90.01) ang -= 180; else if (ang <= -90.01) ang += 180;
    var T = add(mul(add(A, B), 0.5), mul(n, txt)), outside = false;
    // a short dimension (seen nearly end on): its value goes horizontal, pushed further out along the normal,
    // so two short dimensions meeting at a corner never stack their values on each other
    if (o.textLen && L < o.textLen + 14) {
      outside = true;
      ang = 0;
      T = add(mul(add(A, B), 0.5), mul(n, txt + Math.abs(n[0]) * o.textLen / 2 + Math.abs(n[1]) * 7));
    }
    return { a: a, b: b, A: A, B: B, n: n, d: d, off: off, ext: ext, ticks: ticks, arrows: arrows,
      text: { x: T[0], y: T[1], angle: ang, outside: outside }, L: L, short: L < (o.minLen == null ? 28 : o.minLen) };
  }
  /**
   * Bar centres (mm, origin at the section centre, y up) for n bars in a b x h rectangle.
   * Corner bars first, then the extra bars shared between the faces, longer faces first, in symmetric pairs.
   * inset = cover + link + bar/2 (distance from the face to a bar centre).
   */
  function barLayout(n, b, h, inset) {
    n = Math.max(4, Math.round(n || 4));
    var hx = b / 2 - inset, hy = h / 2 - inset;
    var extra = n - 4, perX = 0, perY = 0; // extra bars on EACH of the top/bottom faces, left/right faces
    var pairs = Math.floor(extra / 2), xFirst = b >= h;
    for (var i = 0; i < pairs; i++) { if ((i % 2 === 0) === xFirst) perX++; else perY++; }
    var odd = extra % 2;
    var pts = [[-hx, -hy], [hx, -hy], [hx, hy], [-hx, hy]];
    function face(y, k) { for (var j = 1; j <= k; j++) pts.push([-hx + 2 * hx * j / (k + 1), y]); }
    function side(x, k) { for (var j = 1; j <= k; j++) pts.push([x, -hy + 2 * hy * j / (k + 1)]); }
    face(-hy, perX + odd); face(hy, perX); side(-hx, perY); side(hx, perY);
    return pts;
  }
  /** Clear gap between neighbouring bars on the busiest face (mm), for a spacing check display. */
  function barGap(n, b, h, inset, dia) {
    var p = barLayout(n, b, h, inset), best = Infinity;
    for (var i = 0; i < p.length; i++) for (var j = i + 1; j < p.length; j++) {
      var dd = len(sub(p[i], p[j]));
      if (dd > 1e-6) best = Math.min(best, dd);
    }
    return best - dia;
  }

  function hull2(pts) { // convex hull, monotone chain, counter clockwise in screen px
    var p = pts.map(function (q) { return [q[0], q[1]]; }).sort(function (a, c) { return a[0] - c[0] || a[1] - c[1]; });
    var cr = function (o, a, c) { return (a[0] - o[0]) * (c[1] - o[1]) - (a[1] - o[1]) * (c[0] - o[0]); }, lo = [], up = [], i;
    for (i = 0; i < p.length; i++) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p[i]) <= 0) lo.pop(); lo.push(p[i]); }
    for (i = p.length - 1; i >= 0; i--) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p[i]) <= 0) up.pop(); up.push(p[i]); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  function segDist(a, b, q) {
    var ab = sub(b, a), L = dot(ab, ab) || 1, t = clamp(dot(sub(q, a), ab) / L, 0, 1);
    return len(sub(add(a, mul(ab, t)), q));
  }
  /** true when the dimension line A-B runs along an outline edge of hull h (within tol px over most of its length) */
  function alongEdge(A, B, h, tol) {
    tol = tol == null ? 8 : tol;
    for (var i = 0; i < h.length; i++) {
      var e = h[i], f = h[(i + 1) % h.length], n = 0;
      [0, 0.25, 0.5, 0.75, 1].forEach(function (t) { if (segDist(e, f, add(A, mul(sub(B, A), t))) < tol) n++; });
      if (n >= 3) return true;
    }
    return false;
  }
  /** the 12 edges of a box as screen segments; q = its 8 projected corners in corners() order (x, then y, then z bit) */
  function boxEdges(q) {
    var e = [];
    for (var i = 0; i < 8; i++) [1, 2, 4].forEach(function (bit) { if (!(i & bit)) e.push([q[i], q[i | bit]]); });
    return e;
  }
  /** true when the line A-B runs along any of the segments (within tol px at 3 of 5 sample points) */
  function alongSegs(A, B, segs, tol) {
    tol = tol == null ? 10 : tol;
    return segs.some(function (sg) {
      var n = 0;
      [0, 0.25, 0.5, 0.75, 1].forEach(function (t) { if (segDist(sg[0], sg[1], add(A, mul(sub(B, A), t))) < tol) n++; });
      return n >= 3;
    });
  }
  /** min distance between segments a-b and c-d (0 when they cross) */
  function segSeg(a, b, c, d) {
    var cr = function (p, q, r) { return (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); };
    var d1 = cr(c, d, a), d2 = cr(c, d, b), d3 = cr(a, b, c), d4 = cr(a, b, d);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
    return Math.min(segDist(c, d, a), segDist(c, d, b), segDist(a, b, c), segDist(a, b, d));
  }
  /** min distance from segment a-b to rect r {x0,y0,x1,y1} (0 when it touches or enters it) */
  function segRect(a, b, r) {
    var inR = function (p) { return p[0] >= r.x0 && p[0] <= r.x1 && p[1] >= r.y0 && p[1] <= r.y1; };
    if (inR(a) || inR(b)) return 0;
    var c = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]], m = Infinity;
    for (var i = 0; i < 4; i++) m = Math.min(m, segSeg(a, b, c[i], c[(i + 1) % 4]));
    return m;
  }
  /**
   * Clearance of a whole dimension from a set of edges: { line, text } in px.
   * line = the dimension line A-B and both ticks (every point, end ticks included); text = the value's box.
   */
  function dimClearance(geo, r, segs) {
    var parts = [[geo.A, geo.B]].concat(geo.ticks || []), line = Infinity, text = Infinity;
    segs.forEach(function (sg) {
      parts.forEach(function (pp) { line = Math.min(line, segSeg(pp[0], pp[1], sg[0], sg[1])); });
      if (r) text = Math.min(text, segRect(sg[0], sg[1], r));
    });
    return { line: line, text: text };
  }
  /** Axis aligned box of a dimension value (13 px text, width tl, rotated by geo.text.angle about its centre). */
  function textRect(geo, tl) {
    var a = geo.text.angle * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), h = 14;
    var hx = c * tl / 2 + s * h / 2, hy = s * tl / 2 + c * h / 2;
    return { x0: geo.text.x - hx, y0: geo.text.y - hy, x1: geo.text.x + hx, y1: geo.text.y + hy };
  }
  /** Box of a level marker's texts (value above the line, optional name below), as levelMarker draws them. */
  function levelRect(x, y, text, name, left) {
    var tx = x + (left ? -24 : 24), w = Math.max(String(text).length * 7.6, name ? String(name).length * 6.4 : 0);
    return { x0: left ? tx - w : tx, x1: left ? tx : tx + w, y0: y - 19, y1: name ? y + 18 : y + 1 };
  }
  function rectsOverlap(a, b, pad) { pad = pad || 0; return a.x0 < b.x1 + pad && b.x0 < a.x1 + pad && a.y0 < b.y1 + pad && b.y0 < a.y1 + pad; }
  var util = { isNum: isNum, clamp: clamp, decimals: decimals, snap: snap, fmt: fmt, group: group, parseNum: parseNum,
    fmtLevel: fmtLevel, stepStates: stepStates, canGo: canGo, checkWords: checkWords, resultLine: resultLine,
    clampText: clampText, tagAlpha: tagAlpha, textRect: textRect, levelRect: levelRect, rectsOverlap: rectsOverlap, hull2: hull2, alongEdge: alongEdge, boxEdges: boxEdges, alongSegs: alongSegs, segSeg: segSeg, segRect: segRect, dimClearance: dimClearance,
    mul4: mul4, project: project, dimGeom: dimGeom, barLayout: barLayout, barGap: barGap };

  // =====================================================================================================
  // DOM helpers
  // =====================================================================================================
  function doc() { return win && win.document; }
  function el(tag, cls, html) {
    var e = doc().createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function sv(tag, attrs, parent) {
    var e = doc().createElementNS(SVGNS, tag);
    for (var k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  var uid = 0;
  function nid(p) { uid++; return 'v2k-' + p + '-' + uid; }
  function now() { return (win && win.performance) ? win.performance.now() : Date.now(); }
  function raf(f) { return win.requestAnimationFrame ? win.requestAnimationFrame(f) : setTimeout(function () { f(now()); }, 16); }

  // =====================================================================================================
  // (a) Control panel (V2-05R panel spec: R1 one step, R2 at most 4 controls, R3 two blocks, R4 one action, R8 one
  //     result line, R9 plain label with symbol and unit, R10 slider plus number box / segmented choice / stepper)
  // =====================================================================================================
  var LABELS = { ready: 'Test this design', testing: 'Testing…', pass: 'Next step', fail: 'Try again', finish: 'Finish' };
  /**
   * createPanel(root, {task, given?, steps:[step], links?:[{id, label, hidden?}], taskLink?, labels?, words?,
   *                     onChange?, onAction?, onStep?, onClamp?, onLink?, onFinish?})
   * step  = {id, title, intro?, change:[input], check:[{id, label, hint?, controls?:[inputId]}], action?:{label},
   *          live?: true (checks coloured without a test), summary?(values)->string}
   * input = {id, label, unit?, min, max, step, value, dp?, hint?}           slider plus number box
   *       | {id, label, type:'choice', options:[{v, t}], value, unit?}       2 or 3 options: segmented; 4 or more: stepper
   */
  function createPanel(rootEl, cfg) {
    cfg = cfg || {};
    var steps = cfg.steps || [];
    var L = {}; for (var lk in LABELS) L[lk] = (cfg.labels && cfg.labels[lk]) || LABELS[lk];
    var vals = {}, checks = {}, cur = 0, open = false;
    var done = steps.map(function () { return false; });
    var phase = steps.map(function () { return 'ready'; });
    var tested = steps.map(function (s) { return !!s.live; });
    var listeners = { change: [], action: [], step: [], clamp: [], link: [], finish: [], task: [], retry: [] };
    ['Change', 'Action', 'Step', 'Clamp', 'Link', 'Finish', 'Task', 'Retry'].forEach(function (k) { if (cfg['on' + k]) listeners[k.toLowerCase()].push(cfg['on' + k]); });
    var defs = {}, stepOf = {};
    steps.forEach(function (s, i) {
      (s.change || []).forEach(function (c) {
        defs[c.id] = c; stepOf[c.id] = i;
        vals[c.id] = c.type === 'choice' ? c.value : snap(c.value, c.min, c.max, c.step);
      });
    });

    var P = el('section', 'v2k-panel' + (cfg.cls ? ' ' + cfg.cls : ''));
    P.setAttribute('aria-label', cfg.ariaLabel || 'Design panel');
    var head = el('div', 'v2k-ph');
    var tname = el('div', 'v2k-tn', esc(cfg.task || ''));
    head.appendChild(tname);
    if (cfg.taskLink) {
      var tl = el('button', 'v2k-lk', esc(cfg.taskLink === true ? 'Task' : cfg.taskLink));
      tl.type = 'button';
      tl.addEventListener('click', function () { emit('task'); });
      head.appendChild(tl);
    }
    P.appendChild(head);
    var given = el('div', 'v2k-gv');
    P.appendChild(given);
    var list = el('ol', 'v2k-sl2');
    list.setAttribute('aria-label', 'Steps');
    P.appendChild(list);
    var ft = el('div', 'v2k-ft');
    var pri = el('button', 'v2k-pri'); pri.type = 'button';
    ft.appendChild(pri);
    var linkRow = el('div', 'v2k-links');
    var linkEls = {};
    (cfg.links || []).forEach(function (k) {
      var b = el('button', 'v2k-lk', esc(k.label)); b.type = 'button';
      if (k.hidden) b.style.display = 'none';
      b.addEventListener('click', function () { emit('link', k.id); });
      linkEls[k.id] = b; linkRow.appendChild(b);
    });
    if ((cfg.links || []).length) ft.appendChild(linkRow);
    P.appendChild(ft);
    var live = el('div', 'v2k-sr'); live.setAttribute('aria-live', 'polite');
    P.appendChild(live);
    rootEl.appendChild(P);

    var rows = {}, resEl = null, cntEl = null, allEl = null, lastRes = '';
    function emit(kind, a, b, c, d) {
      listeners[kind].forEach(function (f) { try { f(a, b, c, d); } catch (e) { if (win && win.console) win.console.error(e); } });
    }
    function dpOf(c) { return c.dp != null ? c.dp : decimals(c.step); }
    function valueText(c, v) {
      if (c.type === 'choice') {
        var op = c.options.filter(function (o) { return o.v === v; })[0];
        return (op ? op.t : String(v)) + (c.unit ? NBSP + c.unit : '');
      }
      return fmt(v, dpOf(c), c.unit);
    }
    function summary(i) {
      var s = steps[i];
      if (s.summary) return s.summary(api.getValues());
      return (s.change || []).map(function (c) { return valueText(c, vals[c.id]); }).join(', ');
    }

    // ---- one control row: plain label (symbol in brackets), the control, the value with its unit
    function buildInput(c) {
      var r = el('div', 'v2k-in');
      var idS = nid('s'), idH = nid('h');
      var lab = el('label', 'v2k-lb', esc(c.label));
      r.appendChild(lab);
      if (c.type === 'choice' && c.options.length <= 3) {
        var grp = el('div', 'v2k-seg');
        grp.setAttribute('role', 'radiogroup'); grp.setAttribute('aria-label', c.label);
        var btns = c.options.map(function (op, i) {
          var b = el('button', null, esc(op.t)); b.type = 'button'; b.setAttribute('role', 'radio');
          b.addEventListener('click', function () { set(c.id, op.v, 'choice'); });
          b.addEventListener('keydown', function (ev) {
            var j = -1;
            if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') j = Math.min(c.options.length - 1, i + 1);
            if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') j = Math.max(0, i - 1);
            if (j >= 0) { ev.preventDefault(); set(c.id, c.options[j].v, 'choice'); btns[j].focus(); }
          });
          grp.appendChild(b);
          return b;
        });
        r.appendChild(grp);
        r.className += ' v2k-wide';
        rows[c.id] = { def: c, focus: function () { (btns.filter(function (b) { return b.tabIndex === 0; })[0] || btns[0]).focus(); },
          sync: function () {
            btns.forEach(function (b, i) {
              var on = c.options[i].v === vals[c.id];
              b.className = on ? 'on' : ''; b.setAttribute('aria-checked', on ? 'true' : 'false'); b.tabIndex = on ? 0 : -1;
            });
          } };
      } else if (c.type === 'choice') {
        // 4 or more options: a stepper with the current value between the arrows
        var stp = el('div', 'v2k-stp');
        var dn = el('button', null, '‹'), up = el('button', null, '›');
        dn.type = up.type = 'button'; dn.tabIndex = up.tabIndex = -1;
        dn.setAttribute('aria-label', 'Smaller ' + c.label.toLowerCase()); up.setAttribute('aria-label', 'Larger ' + c.label.toLowerCase());
        var out = el('output', null); out.tabIndex = 0; out.id = idS;
        out.setAttribute('role', 'spinbutton'); out.setAttribute('aria-label', c.label);
        out.setAttribute('aria-valuemin', 0); out.setAttribute('aria-valuemax', c.options.length - 1);
        lab.setAttribute('for', idS);
        stp.appendChild(dn); stp.appendChild(out); stp.appendChild(up);
        r.appendChild(stp);
        var idx = function () { for (var i = 0; i < c.options.length; i++) if (c.options[i].v === vals[c.id]) return i; return 0; };
        var move = function (k) { var j = clamp(idx() + k, 0, c.options.length - 1); set(c.id, c.options[j].v, 'choice'); };
        dn.addEventListener('click', function () { move(-1); });
        up.addEventListener('click', function () { move(1); });
        out.addEventListener('keydown', function (ev) {
          var k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[ev.key];
          if (ev.key === 'Home') { ev.preventDefault(); set(c.id, c.options[0].v, 'choice'); }
          else if (ev.key === 'End') { ev.preventDefault(); set(c.id, c.options[c.options.length - 1].v, 'choice'); }
          else if (k) { ev.preventDefault(); move(k); }
        });
        rows[c.id] = { def: c, focus: function () { out.focus(); }, sync: function () {
          var i = idx();
          out.textContent = valueText(c, vals[c.id]);
          out.setAttribute('aria-valuenow', i); out.setAttribute('aria-valuetext', valueText(c, vals[c.id]));
          dn.disabled = i === 0; up.disabled = i === c.options.length - 1;
        } };
      } else {
        lab.setAttribute('for', idS);
        var rng = el('input'); rng.type = 'range'; rng.id = idS;
        rng.min = c.min; rng.max = c.max; rng.step = c.step || 'any';
        var box = el('span', 'v2k-num');
        var num = el('input'); num.type = 'text'; num.inputMode = 'decimal';
        num.setAttribute('aria-label', c.label + (c.unit ? ' in ' + c.unit : ''));
        box.appendChild(num);
        if (c.unit) box.appendChild(el('i', null, esc(c.unit)));
        r.appendChild(rng); r.appendChild(box);
        rng.addEventListener('input', function () { set(c.id, +rng.value, 'slider'); });
        var commit = function () {
          var v = parseNum(num.value);
          if (v !== null) {
            var which = v > c.max ? 'max' : v < c.min ? 'min' : null;
            set(c.id, v, 'number');
            if (which) emit('clamp', c.id, vals[c.id], which, clampText(vals[c.id], c.unit, which, dpOf(c)));
          }
          sync(true);
        };
        num.addEventListener('change', commit);
        num.addEventListener('blur', commit);
        num.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
          else if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
            ev.preventDefault();
            set(c.id, vals[c.id] + (ev.key === 'ArrowUp' ? 1 : -1) * (c.step || 1), 'number'); sync(true);
          } else if (ev.key === 'Escape') { sync(true); num.blur(); }
        });
        var sync = function (force) {
          var v = vals[c.id];
          rng.value = v;
          rng.setAttribute('aria-valuetext', fmt(v, dpOf(c), c.unit));
          rng.style.setProperty('--v2k-p', ((v - c.min) / ((c.max - c.min) || 1) * 100).toFixed(2) + '%');
          if (force || doc().activeElement !== num) num.value = fmt(v, dpOf(c));
        };
        rows[c.id] = { def: c, sync: sync, focus: function () { rng.focus(); } };
      }
      if (c.hint) {
        var hn = el('div', 'v2k-hint', esc(c.hint)); hn.id = idH;
        r.appendChild(hn);
        var tgt = r.querySelector('input[type=range],.v2k-seg,output');
        if (tgt) tgt.setAttribute('aria-describedby', idH);
      }
      return r;
    }

    function set(id, v, src) {
      var c = defs[id];
      if (!c) return;
      if (c.type !== 'choice') { v = snap(+v, c.min, c.max, c.step); if (v === null) return; }
      var changed = vals[id] !== v;
      vals[id] = v;
      if (rows[id]) rows[id].sync();
      if (changed) {
        var i = stepOf[id];
        if (!steps[i].live) tested[i] = false; // the design changed: its result is live but not tested
        if (phase[i] !== 'testing') phase[i] = 'ready';
        paintResult(); paintAction();
        emit('change', id, v, api.getValues(), src);
      }
    }

    function lockIcon() { return '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3.5" y="7" width="9" height="7" rx="1.5"/><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2"/></svg>'; }

    function render() {
      var st = stepStates(steps.length, cur, done);
      var giv = steps[cur] && steps[cur].given != null ? steps[cur].given : cfg.given;
      given.textContent = giv ? 'Given: ' + giv : '';
      given.style.display = giv ? '' : 'none';
      list.innerHTML = '';
      rows = {}; resEl = cntEl = allEl = null; lastRes = '';
      steps.forEach(function (s, i) {
        var li = el('li');
        if (i === cur) {
          li.className = 'v2k-cur';
          li.setAttribute('aria-current', 'step');
          var h = el('h4', 'v2k-sh', '<span>Step ' + (i + 1) + ' of ' + steps.length + ':</span> ' + esc(s.title));
          h.tabIndex = -1;
          li.appendChild(h);
          if (s.intro) li.appendChild(el('p', 'v2k-intro', esc(s.intro)));
          if ((s.change || []).length) {
            var chg = el('div', 'v2k-blk v2k-chg');
            chg.appendChild(el('h5', null, esc(cfg.changeTitle || 'What you change')));
            s.change.forEach(function (c) { chg.appendChild(buildInput(c)); rows[c.id].sync(); });
            li.appendChild(chg);
          }
          if ((s.check || []).length) {
            var chk = el('div', 'v2k-blk v2k-chk');
            chk.appendChild(el('h5', null, esc(cfg.checkTitle || 'What you check')));
            resEl = el('div', 'v2k-res');
            resEl.setAttribute('role', 'status');
            chk.appendChild(resEl);
            cntEl = el('button', 'v2k-cnt'); cntEl.type = 'button';
            cntEl.setAttribute('aria-expanded', 'false');
            allEl = el('ul', 'v2k-all'); allEl.style.display = 'none';
            cntEl.addEventListener('click', function () {
              var on = allEl.style.display === 'none';
              allEl.style.display = on ? '' : 'none';
              cntEl.setAttribute('aria-expanded', on ? 'true' : 'false');
            });
            chk.appendChild(cntEl); chk.appendChild(allEl);
            li.appendChild(chk);
          }
        } else {
          var line = el('button', 'v2k-line ' + st[i]);
          line.type = 'button';
          if (st[i] === 'locked') {
            line.disabled = true;
            line.innerHTML = lockIcon() + '<span>Step ' + (i + 1) + ': ' + esc(s.title) + '</span>';
            line.setAttribute('aria-label', 'Step ' + (i + 1) + ': ' + s.title + ', locked');
          } else {
            var d = done[i];
            line.innerHTML = '<b aria-hidden="true">' + (d ? '✓' : (i + 1)) + '</b><span>' + esc(s.title) +
              (d ? ': <i>' + esc(summary(i)) + '</i>' : '') + '</span>';
            line.setAttribute('aria-label', 'Step ' + (i + 1) + ': ' + s.title + (d ? ', done, ' + summary(i) + '. Open it again' : '. Open it'));
            line.addEventListener('click', function () { api.goToStep(i); });
          }
          li.appendChild(line);
        }
        list.appendChild(li);
      });
      paintResult(true);
      paintAction();
    }

    function paintResult(fresh) {
      if (!resEl) return;
      var s = steps[cur], defsC = s.check || [];
      var r = resultLine(defsC, checks, tested[cur]);
      var html = '<i aria-hidden="true">' + r.icon + '</i><span><b>' + esc(r.text) + '</b>' +
        (r.hint ? ' ' + esc(r.hint) : '') + (r.note ? '<em>' + esc(r.note) + '</em>' : '') + '</span>';
      var key = r.cls + '|' + html;
      if (key !== lastRes) {
        resEl.className = 'v2k-res ' + r.cls;
        resEl.innerHTML = html;
        if (!fresh && lastRes) { resEl.classList.remove('v2k-pulse'); void resEl.offsetWidth; resEl.classList.add('v2k-pulse'); }
        lastRes = key;
      }
      cntEl.textContent = r.count;
      cntEl.style.display = defsC.length > 1 ? '' : 'none';
      allEl.innerHTML = defsC.map(function (d) {
        var cs = checks[d.id] || {}, w = checkWords(cs.ok === undefined ? null : cs.ok, cfg.words);
        return '<li class="' + w.cls + (tested[cur] ? '' : ' u') + '"><span>' + esc(d.label) + (cs.text ? '<small>' + esc(cs.text) + '</small>' : '') +
          '</span><b><i aria-hidden="true">' + w.icon + '</i> ' + esc(w.text) + '</b></li>';
      }).join('');
    }

    function paintAction() {
      var s = steps[cur]; if (!s) return;
      var ph = phase[cur], last = cur === steps.length - 1;
      var label = ph === 'ready' ? ((s.action && s.action.label) || L.ready) : ph === 'pass' ? (last ? L.finish : L.pass) : L[ph];
      pri.textContent = label;
      pri.disabled = ph === 'testing' || (ph === 'pass' && last && api._finished);
      pri.setAttribute('data-phase', ph);
    }

    pri.addEventListener('click', function () {
      var ph = phase[cur], id = steps[cur].id;
      if (ph === 'ready') {
        tested[cur] = true;
        paintResult();
        emit('action', id, api.getValues(), cur);
      } else if (ph === 'fail') {
        phase[cur] = 'ready'; paintAction();
        var r = resultLine(steps[cur].check || [], checks, true);
        var def = (steps[cur].check || []).filter(function (d) { return d.id === r.id; })[0];
        var ctl = (def && def.controls && def.controls[0]) || ((steps[cur].change || [])[0] || {}).id;
        if (ctl && rows[ctl]) rows[ctl].focus();
        emit('retry', id);
      } else if (ph === 'pass') {
        done[cur] = true;
        if (cur < steps.length - 1) api.goToStep(cur + 1, true);
        else { api._finished = true; render(); emit('finish', api.getValues()); }
      }
    });

    var api = {
      el: P,
      _finished: false,
      getValues: function () { var o = {}; for (var k in vals) o[k] = vals[k]; return o; },
      get: function (id) { return vals[id]; },
      /** set values without firing onChange (undo, reset, task load); fire = true goes through onChange */
      setValues: function (o, fire) {
        for (var k in o) {
          if (!defs[k]) continue;
          if (fire) { set(k, o[k], 'api'); continue; }
          var c = defs[k];
          vals[k] = c.type === 'choice' ? o[k] : snap(+o[k], c.min, c.max, c.step);
          if (rows[k]) rows[k].sync();
        }
      },
      /** setChecks({id: {ok: true|false|null, text: 'Capacity 880 kN is less than the load 1 030 kN.', hint: 'Make ...'}}) */
      setChecks: function (o) {
        for (var k in o) checks[k] = o[k];
        paintResult();
        if (resEl && tested[cur]) live.textContent = resEl.textContent;
      },
      /** the lab's test result for the current step: true pass, false fail; 'testing' while the load animation runs */
      result: function (r) { phase[cur] = r === 'testing' ? 'testing' : r ? 'pass' : 'fail'; tested[cur] = true; paintResult(); paintAction(); },
      testing: function () { api.result('testing'); },
      goToStep: function (i, force) {
        if (typeof i === 'string') i = steps.map(function (s) { return s.id; }).indexOf(i);
        if (!force && !canGo(steps.length, cur, done, i)) return false;
        if (i < 0 || i >= steps.length) return false;
        cur = i; render();
        var h = P.querySelector('.v2k-sh'); if (h && cfg.focusOnStep !== false && P.contains(doc().activeElement)) h.focus();
        emit('step', steps[cur].id, cur);
        return true;
      },
      /** mark a step done (unlocks the next); complete(id, false) clears it */
      complete: function (id, on) {
        var i = typeof id === 'number' ? id : steps.map(function (s) { return s.id; }).indexOf(id == null ? steps[cur].id : id);
        if (i < 0) return;
        done[i] = on !== false;
        if (on !== false && i === cur) phase[i] = 'pass';
        render();
      },
      isDone: function (id) { return !!done[steps.map(function (s) { return s.id; }).indexOf(id)]; },
      step: function () { return { id: steps[cur].id, index: cur, phase: phase[cur], tested: tested[cur] }; },
      showLink: function (id, on) { if (linkEls[id]) linkEls[id].style.display = on === false ? 'none' : ''; },
      setGiven: function (t) { cfg.given = t; render(); },
      /** phone layout when the stage is scaled below 0.55 (V2-05R): a right sheet with large text and touch targets */
      fit: function (scale) { P.classList.toggle('v2k-phone', scale < 0.55); },
      onChange: function (f) { listeners.change.push(f); return api; },
      onAction: function (f) { listeners.action.push(f); return api; },
      onStep: function (f) { listeners.step.push(f); return api; },
      onClamp: function (f) { listeners.clamp.push(f); return api; },
      onLink: function (f) { listeners.link.push(f); return api; },
      onRetry: function (f) { listeners.retry.push(f); return api; },
      onFinish: function (f) { listeners.finish.push(f); return api; },
      onTask: function (f) { listeners.task.push(f); return api; },
      show: function (on) { P.style.display = on === false ? 'none' : ''; open = on !== false; },
      destroy: function () { if (P.parentNode) P.parentNode.removeChild(P); }
    };
    render();
    return api;
  }

  // =====================================================================================================
  // (b) Practice intro card (V2-07; V2-05R R12): title, five short lines, one Start button
  // =====================================================================================================
  var TASKS = { design: 'Design for a given load', check: 'Check how a given design fails' };
  /**
   * createIntro(root, {title, workOn, task:'design'|'check' (or own words), given: string | [string], change: string | [string],
   *                    success, start?, kicker?, clip?:{key, text}, say?(key, text), caption?(text), signer?, onStart?})
   * .show() -> Promise resolved when the trainee presses Start. .hide(). .el
   */
  function createIntro(rootEl, cfg) {
    cfg = cfg || {};
    var O = el('div', 'v2k-ovl');
    var C = el('div', 'v2k-card' + (cfg.signer ? ' sg' : ''));
    C.setAttribute('role', 'dialog'); C.setAttribute('aria-modal', 'true');
    var tid = nid('t'); C.setAttribute('aria-labelledby', tid);
    var task = TASKS[cfg.task] || cfg.task || '';
    function joinList(x) { return Array.isArray(x) ? x.join(', ') : (x || ''); }
    var lines = [
      ['What you work on', cfg.workOn, 'wo'],
      ['Your task', task, 'tk'],
      ['Given', joinList(cfg.given), 'gv'],
      ['You change', joinList(cfg.change), 'yc'],
      ['You succeed when', cfg.success, 'ok']
    ].filter(function (l) { return l[1]; });
    C.innerHTML =
      (cfg.kicker ? '<div class="v2k-k">' + esc(cfg.kicker) + '</div>' : '') +
      '<h2 id="' + tid + '">' + esc(cfg.title) + '</h2>' +
      '<dl class="v2k-lines">' + lines.map(function (l) {
        return '<div class="v2k-' + l[2] + '"><dt>' + esc(l[0]) + ':</dt><dd>' + (l[2] === 'tk' ? '<b>' + esc(l[1]) + '</b>' : esc(l[1])) + '</dd></div>';
      }).join('') + '</dl>' +
      '<div class="v2k-go"><button type="button" class="v2k-start">' + esc(cfg.start || 'Start') + '</button></div>';
    O.appendChild(C);
    rootEl.appendChild(O);
    var btn = C.querySelector('.v2k-start');
    var resolveFn = null;
    btn.addEventListener('click', function () {
      api.hide();
      if (cfg.onStart) cfg.onStart();
      if (resolveFn) { var r = resolveFn; resolveFn = null; r(true); }
    });
    C.addEventListener('keydown', function (ev) { if (ev.key === 'Tab') { ev.preventDefault(); btn.focus(); } });
    var api = {
      el: O,
      show: function () {
        O.classList.add('show');
        setTimeout(function () { try { btn.focus({ preventScroll: true }); } catch (e) { btn.focus(); } }, 30);
        if (cfg.clip) {
          if (cfg.say) cfg.say(cfg.clip.key, cfg.clip.text);
          else if (cfg.caption) cfg.caption(cfg.clip.text);
        }
        return new Promise(function (res) { resolveFn = res; });
      },
      hide: function () { O.classList.remove('show'); },
      isOpen: function () { return O.classList.contains('show'); },
      destroy: function () { if (O.parentNode) O.parentNode.removeChild(O); }
    };
    return api;
  }

  // =====================================================================================================
  // (c) Dimension lines: 2D primitives
  // =====================================================================================================
  /** Draw one dimension (geometry from dimGeom) into an SVG group. style 'tick' (drawing) or 'arrow'. */
  function drawDim(g, geo, text, style) {
    var f = function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); };
    var path = 'M' + f(geo.ext[0][0]) + 'L' + f(geo.ext[0][1]) + 'M' + f(geo.ext[1][0]) + 'L' + f(geo.ext[1][1]) +
      'M' + f(geo.A) + 'L' + f(geo.B);
    if (style !== 'arrow') path += 'M' + f(geo.ticks[0][0]) + 'L' + f(geo.ticks[0][1]) + 'M' + f(geo.ticks[1][0]) + 'L' + f(geo.ticks[1][1]);
    sv('path', { d: path, 'class': 'v2k-dl' }, g);
    if (style === 'arrow') {
      geo.arrows.forEach(function (a) { sv('path', { d: 'M' + f(a[0]) + 'L' + f(a[1]) + 'L' + f(a[2]) + 'Z', 'class': 'v2k-da' }, g); });
    }
    if (text != null && text !== '') {
      var tx = geo.text.x, ty = geo.text.y;
      var t = sv('text', { x: tx.toFixed(1), y: ty.toFixed(1), 'class': 'v2k-dt',
        transform: 'rotate(' + geo.text.angle.toFixed(2) + ' ' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ')' }, g);
      t.textContent = text;
    }
    return g;
  }
  /** svgDim(svg, a[x,y], b[x,y], text, {clear:[pts], away:[x,y], gap, side, style}) -> <g> */
  function svgDim(svgEl, a, b, text, o) {
    o = o || {};
    var g = sv('g', { 'class': 'v2k-dim' + (o.cls ? ' ' + o.cls : '') }, svgEl);
    var oo = {}; for (var k in o) oo[k] = o[k];
    if (oo.textLen == null && text) oo.textLen = String(text).length * 7.4;
    drawDim(g, dimGeom(a, b, o.clear, o.away, oo), text, o.style);
    return g;
  }
  /** Level marker as on a drawing: a short level line, a triangle standing on it, the level text above. */
  function levelMarker(svgEl, x, y, text, o) {
    o = o || {};
    var dir = o.side === 'left' ? -1 : 1, w = o.len == null ? 74 : o.len;
    var g = sv('g', { 'class': 'v2k-lv' }, svgEl);
    var x1 = x + dir * w;
    sv('path', { d: 'M' + x.toFixed(1) + ',' + y.toFixed(1) + 'H' + x1.toFixed(1), 'class': 'v2k-dl' }, g);
    var tx = x + dir * 14;
    sv('path', { d: 'M' + tx.toFixed(1) + ',' + y.toFixed(1) + 'l-6,-9h12z', 'class': 'v2k-lt' }, g);
    var t = sv('text', { x: (tx + dir * 10).toFixed(1), y: (y - 5).toFixed(1), 'class': 'v2k-lx', 'text-anchor': dir > 0 ? 'start' : 'end' }, g);
    t.textContent = text;
    if (o.name) {
      var t2 = sv('text', { x: (tx + dir * 10).toFixed(1), y: (y + 14).toFixed(1), 'class': 'v2k-ln', 'text-anchor': dir > 0 ? 'start' : 'end' }, g);
      t2.textContent = o.name;
    }
    return g;
  }
  /**
   * sectionSVG(container, {b, h, cover, bars, barDia, linkDia, unit:'mm', caption?, size?}) -> {el, update(o)}
   * Square (or rectangle) section with the bars as dots and its width and height dimension lines outside it.
   */
  function sectionSVG(container, o) {
    var state = {};
    var S = sv('svg', { 'class': 'v2k-sec', role: 'img' });
    container.appendChild(S);
    function draw(nw) {
      for (var k in nw) state[k] = nw[k];
      var s = state, size = s.size || 240;
      while (S.firstChild) S.removeChild(S.firstChild);
      var pad = 46, box = size - pad - 14, k = box / Math.max(s.b, s.h);
      var W = s.b * k, H = s.h * k, x0 = 14 + (box - W) / 2, y0 = 14 + (box - H) / 2;
      S.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
      S.setAttribute('width', size); S.setAttribute('height', size);
      var inset = s.cover + s.linkDia + s.barDia / 2;
      S.setAttribute('aria-label', 'Section ' + fmt(s.b, 0) + ' by ' + fmt(s.h, 0) + ' ' + (s.unit || 'mm') + ', ' + s.bars + ' bars');
      sv('rect', { x: x0, y: y0, width: W, height: H, 'class': 'v2k-sc' }, S);
      var li = (s.cover + s.linkDia / 2) * k;
      var rr = Math.max(1.5, (s.barDia / 2 + s.linkDia / 2) * k);
      sv('rect', { x: x0 + li, y: y0 + li, width: Math.max(1, W - 2 * li), height: Math.max(1, H - 2 * li), rx: rr, ry: rr,
        'class': 'v2k-sk', 'stroke-width': Math.max(1.2, s.linkDia * k).toFixed(2) }, S);
      var cx = x0 + W / 2, cy = y0 + H / 2;
      barLayout(s.bars, s.b, s.h, inset).forEach(function (p) {
        sv('circle', { cx: (cx + p[0] * k).toFixed(2), cy: (cy - p[1] * k).toFixed(2), r: Math.max(2, s.barDia / 2 * k).toFixed(2), 'class': 'v2k-sb' }, S);
      });
      var corners = [[x0, y0], [x0 + W, y0], [x0 + W, y0 + H], [x0, y0 + H]];
      var u = s.unit || 'mm';
      svgDim(S, [x0, y0 + H], [x0 + W, y0 + H], fmt(s.b, 0, u), { clear: corners, away: [cx, cy], gap: 12, textGap: 13 });
      svgDim(S, [x0 + W, y0 + H], [x0 + W, y0], fmt(s.h, 0, u), { clear: corners, away: [cx, cy], gap: 12, textGap: 9 });
      if (s.caption) {
        var c = sv('text', { x: (x0 + W / 2).toFixed(1), y: (y0 - 2).toFixed(1), 'class': 'v2k-cap' }, S);
        c.textContent = s.caption;
      }
    }
    draw(o || {});
    return { el: S, update: draw };
  }

  // =====================================================================================================
  // (c) Dimension lines: three.js screen space overlay
  // =====================================================================================================
  function boxOf(src, THREE) {
    if (typeof src === 'function') src = src();
    if (!src) return null;
    if (src.isObject3D) {
      if (!THREE || !THREE.Box3) throw new Error('V2Kit.dims3d: pass THREE to measure an Object3D');
      return new THREE.Box3().setFromObject(src);
    }
    return src; // Box3 or {min:{x,y,z}, max:{x,y,z}}
  }
  /** camera -> projector(worldPoint[x,y,z]) -> [sx, sy, z] | null, in the overlay's px (size()). */
  function projector(camera, size) {
    return function (p) {
      var s = size();
      if (camera.updateMatrixWorld) camera.updateMatrixWorld(); // a three.js Camera also refreshes matrixWorldInverse here
      return project(camera.projectionMatrix.elements, camera.matrixWorldInverse.elements, p, s.w, s.h);
    };
  }
  /**
   * dims3d({THREE?, camera, overlay (element over the canvas), size?()->{w,h}, box (Box3 | {min,max} | Object3D | fn),
   *         dims:[{axis:'x'|'y'|'z', side?:'left'|'right'|'front'|'back', text?(lengthWorld)->string, scale?:1000, unit?:'mm', dp?:0}
   *               | {a:[x,y,z], b:[x,y,z], text}],
   *         levels:[{y, text?, name?}], style?:'tick'|'arrow', gap?:24 (height) / 34 (width, depth),
   *         parent?: Object3D | Matrix4 | fn (the box, avoid boxes and dims a/b are in its local frame; default world),
   *         avoid?: [Box3 | {min,max}] | fn (footing, slab, in the parent frame: no dimension line runs along their outline),
   *         level0?: y of +0.000})
   * -> {update(), set({box, dims, levels}), show(on), anchor(dimId) -> [x, y], svg, destroy()}
   * Every dimension is pushed clear of all 8 projected box corners, so it is never drawn ON the member; a value that
   * would touch another value or a level text, or a line that would lie on an avoid outline, moves out 5 px at a time.
   */
  function dims3d(o) {
    var S = sv('svg', { 'class': 'v2k-dims' });
    o.overlay.appendChild(S);
    var size = o.size || function () { return { w: o.overlay.clientWidth || 1600, h: o.overlay.clientHeight || 900 }; };
    var proj = projector(o.camera, size);
    var anchors = {}, boxes = [], visible = o.visible !== false;
    function corners(bx) {
      var a = bx.min, b = bx.max, out = [];
      [a.x, b.x].forEach(function (x) { [a.y, b.y].forEach(function (y) { [a.z, b.z].forEach(function (z) { out.push([x, y, z]); }); }); });
      return out;
    }
    // parent (Object3D or 16 element column major matrix): the box is in its local frame, world = parent.matrixWorld x p
    function toWorld(p) {
      var par = typeof o.parent === 'function' ? o.parent() : o.parent;
      if (!par) return p;
      if (par.updateMatrixWorld) par.updateMatrixWorld(true);
      var m = par.elements || (par.matrixWorld && par.matrixWorld.elements);
      if (!m) return p;
      var w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15] || 1;
      return [(m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w,
        (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / w];
    }
    var P = function (p) { return proj(toWorld(p)); };
    function hit(r) { for (var i = 0; i < boxes.length; i++) if (util.rectsOverlap(r, boxes[i], 3)) return true; return false; }
    function update() {
      var s = size();
      S.setAttribute('viewBox', '0 0 ' + s.w + ' ' + s.h);
      S.setAttribute('width', s.w); S.setAttribute('height', s.h);
      while (S.firstChild) S.removeChild(S.firstChild);
      anchors = {}; boxes = [];
      if (!visible) return;
      var bx = boxOf(o.box, o.THREE);
      if (!bx) return;
      var W = corners(bx), Ws = W.map(P);
      if (Ws.some(function (p) { return !p; })) return; // member partly behind the camera: draw nothing
      var ctr = P([(bx.min.x + bx.max.x) / 2, (bx.min.y + bx.max.y) / 2, (bx.min.z + bx.max.z) / 2]);
      // avoid: what the member stands on or meets (footing, slab): no dimension line may run along its outline
      var av = (typeof o.avoid === 'function' ? o.avoid() : o.avoid || []).map(function (a) {
        var ab = boxOf(a, o.THREE); if (!ab) return null;
        var q = corners(ab).map(P); if (q.some(function (x) { return !x; })) return null;
        var e = boxEdges(q); e.q = q; return e; // all 12 edges, inner ones too; q = its 8 corners
      }).filter(Boolean);
      // level markers first: their texts are obstacles the dimension values must not touch
      (o.levels || []).forEach(function (lv) {
        var pts = [[bx.max.x, lv.y, bx.min.z], [bx.max.x, lv.y, bx.max.z], [bx.min.x, lv.y, bx.min.z], [bx.min.x, lv.y, bx.max.z]].map(P);
        if (pts.some(function (p) { return !p; })) return;
        var left = lv.side === 'left' || o.levelSide === 'left';
        var x = left ? Math.min.apply(null, pts.map(function (p) { return p[0]; })) : Math.max.apply(null, pts.map(function (p) { return p[0]; }));
        var ys = pts.map(function (p) { return p[1]; });
        var y = (Math.min.apply(null, ys) + Math.max.apply(null, ys)) / 2;
        var txt = lv.text != null ? lv.text : fmtLevel(lv.y - (o.level0 || 0));
        var x0 = x + (left ? -10 : 10);
        levelMarker(S, x0, y, txt, { side: left ? 'left' : 'right', name: lv.name });
        boxes.push(util.levelRect(x0, y, txt, lv.name, left));
      });
      (o.dims || []).forEach(function (d) {
        var a3, b3, ax = d.axis || 'x';
        if (d.a && d.b) { a3 = d.a; b3 = d.b; }
        else {
          var cand = [];
          // the 4 box edges parallel to the axis
          W.forEach(function (p, i) {
            var q = p.slice(), k = ax === 'x' ? 0 : ax === 'y' ? 1 : 2;
            if (p[k] !== (k === 0 ? bx.min.x : k === 1 ? bx.min.y : bx.min.z)) return;
            q[k] = k === 0 ? bx.max.x : k === 1 ? bx.max.y : bx.max.z;
            var pa = Ws[i], pb = P(q);
            cand.push({ a: p, b: q, pa: pa, pb: pb, my: (pa[1] + pb[1]) / 2, mx: (pa[0] + pb[0]) / 2, z: (pa[2] + pb[2]) / 2 });
          });
          var side = d.side || (ax === 'y' ? 'left' : 'front');
          cand.sort(function (u, v) {
            if (ax === 'y') return side === 'right' ? v.mx - u.mx : u.mx - v.mx;    // outermost vertical edge
            return side === 'back' ? u.my - v.my : v.my - u.my;                    // lowest (front) or highest edge
          });
          // among the two outermost, take the one nearer the camera so the extension lines start on a visible edge
          var c0 = cand[0], c1 = cand[1];
          var pick = (c1 && Math.abs((ax === 'y' ? c1.mx - c0.mx : c1.my - c0.my)) < 2 && c1.z < c0.z) ? c1 : c0;
          a3 = pick.a; b3 = pick.b;
        }
        var pa2 = P(a3), pb2 = P(b3);
        if (!pa2 || !pb2) return;
        var wa = toWorld(a3), wb = toWorld(b3);
        var Lw = Math.sqrt(Math.pow(wb[0] - wa[0], 2) + Math.pow(wb[1] - wa[1], 2) + Math.pow(wb[2] - wa[2], 2));
        var text = typeof d.text === 'function' ? d.text(Lw) : d.text != null ? d.text : fmt(Lw * (d.scale == null ? 1000 : d.scale), d.dp || 0, d.unit || 'mm');
        var g = sv('g', { 'class': 'v2k-dim' + (d.cls ? ' ' + d.cls : ''), 'data-dim': d.id || d.axis || '' }, S);
        // horizontal sizes at the foot get more room than the height line: clear of the member AND of what it stands on
        // width and depth (x, z) with something to avoid: the chain goes OUTSIDE the footing or slab outline, as in a
        // drawing (owner ref 2), so it clears the member and every edge it stands on; the height (y) stays beside
        // the member and ends on the face it stands on, so there only the value and a line along an edge count
        var outside = ax !== 'y' && av.length && d.clearAvoid !== false && o.clearAvoid !== false;
        var clr = outside ? av.reduce(function (acc, e) { return acc.concat(e.q); }, Ws.slice()) : Ws;
        var gap0 = d.gap || o.gap || (outside ? 14 : ax === 'y' ? 24 : 34), tl = String(text).length * 7.4, geo, r, best = null;
        // take the first gap (up to 56 px) whose value touches nothing and whose line and ticks clear every footing or
        // slab edge by 10 px and value box by 4 px; else the gap with the most clearance (and a console warning)
        for (var k = 0, gp; (gp = gap0 + 4 * k) <= Math.max(56, gap0); k++) {
          geo = dimGeom([pa2[0], pa2[1]], [pb2[0], pb2[1]], clr, ctr, { gap: gp, minLen: 20, textLen: tl });
          r = util.textRect(geo, tl);
          var sc = hit(r) ? -1000 : 1000;
          av.forEach(function (sg) {
            var c = dimClearance(geo, r, sg);
            sc = Math.min(sc, c.text - 4, ax === 'y' ? (alongSegs(geo.A, geo.B, sg, 10) ? -10 : 1000) : c.line - 10);
          });
          if (!best || sc > best.sc) best = { geo: geo, r: r, sc: sc };
          if (sc >= 0) break;
        }
        geo = best.geo; r = best.r;
        if (best.sc < 0 && typeof console !== 'undefined') console.warn('v2kit dims3d: ' + (d.id || ax) + ' could not clear its neighbours by ' + (-best.sc).toFixed(1) + ' px');
        boxes.push(r);
        drawDim(g, geo, text, d.style || o.style);
        anchors[d.id || d.axis] = [geo.text.x, geo.text.y];
      });
    }
    return {
      svg: S,
      update: update,
      set: function (n) { for (var k in n) o[k] = n[k]; update(); },
      /** R1/R6: the dimension lines of a step show only while that step is open; hide them in other steps and the test */
      show: function (on) { visible = on !== false; update(); },
      /** screen position of a dimension's value (for a change tag that sits on that dimension line) */
      anchor: function (id) { return anchors[id] || null; },
      destroy: function () { if (S.parentNode) S.parentNode.removeChild(S); }
    };
  }

  /**
   * follow(camera, fn | [fn]) -> stop(): calls fn once per animation frame in which the camera moved (OrbitControls,
   * lab.fly, lab.shot), so dims3d / level markers / anchored tags track the view without touching the engine's loop.
   * Call dims.update() yourself after a value change (the camera did not move then).
   */
  function follow(camera, fns) {
    fns = [].concat(fns);
    var last = '', alive = true;
    function tick() {
      if (!alive) return;
      if (camera.updateMatrixWorld) camera.updateMatrixWorld();
      var e = camera.matrixWorld.elements, p = camera.projectionMatrix.elements, k = '';
      for (var i = 0; i < 16; i++) k += e[i].toFixed(5) + ',' + p[i].toFixed(5) + ',';
      if (k !== last) { last = k; fns.forEach(function (f) { f(); }); }
      raf(tick);
    }
    raf(tick);
    return function () { alive = false; };
  }

  // =====================================================================================================
  // (d) Change tag (V2-03; V2-05R R6): the new value beside the changed thing, only while it changes, then it fades.
  //     In 120 ms, held 1800 ms after the last change, out over 400 ms. One tag at a time: a new id replaces the old.
  // =====================================================================================================
  /**
   * createChangeTags(layer, {fadeIn?:120, hold?:1800, fade?:400, single?:true})
   *   -> {show(id, at, text, {cls, dx, dy}), hide(id), isShown(id), clear()}
   * cls 'at' centres the tag ON the point (use it on a dimension value); default sits just above the point.
   * at = [x, y] px in the layer, or a function returning [x, y] (re-read every frame, so it follows a 3D point or a
   * dimension line: pass () => dims.anchor('b')).
   */
  function createChangeTags(layer, o) {
    o = o || {};
    var single = o.single !== false;
    var tags = {}, running = false;
    function loop() {
      var t = now(), any = false;
      for (var id in tags) {
        var g = tags[id], a = tagAlpha(t - g.last, t - g.born, o);
        if (a <= 0 && t - g.last > 0) { g.el.style.display = 'none'; g.on = false; continue; }
        any = true;
        var p = typeof g.at === 'function' ? g.at() : g.at;
        if (p) {
          g.el.style.left = (p[0] + (g.dx || 0)).toFixed(1) + 'px';
          g.el.style.top = (p[1] + (g.dy || 0)).toFixed(1) + 'px';
        }
        g.el.style.opacity = a.toFixed(3);
      }
      if (any) raf(loop); else running = false;
    }
    var api = {
      show: function (id, at, text, so) {
        so = so || {};
        if (single) for (var k in tags) if (k !== id && tags[k].on) { tags[k].el.style.display = 'none'; tags[k].on = false; }
        var g = tags[id], t = now();
        if (!g) {
          g = tags[id] = { el: el('div', 'v2k-tag') };
          g.el.setAttribute('aria-hidden', 'true');
          layer.appendChild(g.el);
        }
        if (!g.on) g.born = t;
        g.at = at; g.dx = so.dx; g.dy = so.dy; g.last = t; g.on = true;
        g.el.className = 'v2k-tag' + (so.cls ? ' ' + so.cls : '');
        g.el.textContent = text;
        g.el.style.display = 'block';
        if (!running) { running = true; raf(loop); }
      },
      hide: function (id) { if (tags[id]) { tags[id].on = false; tags[id].el.style.display = 'none'; } },
      isShown: function (id) { return !!(tags[id] && tags[id].on); },
      clear: function () { for (var id in tags) { if (tags[id].el.parentNode) tags[id].el.parentNode.removeChild(tags[id].el); } tags = {}; }
    };
    return api;
  }

  return { version: VERSION, util: util, TASKS: TASKS, LABELS: LABELS, createPanel: createPanel, createIntro: createIntro,
    svgDim: svgDim, levelMarker: levelMarker, sectionSVG: sectionSVG, dims3d: dims3d, projector: projector, follow: follow,
    createChangeTags: createChangeTags };
});
