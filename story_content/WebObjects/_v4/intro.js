/* BDCBD501 v4: the short 2D intro. Four cards, about 20 seconds, shown once on a fresh launch, between the Start
   button and the first scene: what the simulation is, the four units, the two kinds of step, the buttons.
   Plain HTML, CSS (v4.css, "intro") and inline SVG, no 3D. Each card has one line, spoken in the Imani voice
   (intro/<key>.mp3, made from intro/lines.txt with rebuild/3d/tools/make_voice.py; the card shows the same text).
   v4.js decides when it plays and opens it with V4Intro.open(opts):
     opts.root    the element it covers (#view)        opts.course  window.V4_COURSE (unit names, scene counts)
     opts.sound   the shell's sound state               opts.base    folder of the clips ('intro/')
     opts.sign(key, text, clock), opts.signStop()       the shell's signer (it reads <base><key>.words.json)
     opts.done(how)  called once when it ends: 'start' (Start the course), 'skip' (Skip) or 'escape'
   open() returns { pause(bool), paused(), sound(bool), go(i), close(how), state() }. */
(function () {
  'use strict';
  var NB = String.fromCharCode(160); /* a space that never breaks: keeps "The fx" on one line */
  var CARDS = [
    { key: 'intro1', text: 'This is a building site and a workshop. You see reinforced concrete carry load.', art: artPlace },
    { key: 'intro2', text: 'There are four units. You can open any scene from the list on the left.', art: artUnits },
    { key: 'intro3', text: 'In some steps you just watch. In others you choose sizes or bars, press Test and see if it holds.', art: artSteps },
    { key: 'intro4', text: 'Use Next and Back to move. The' + NB + 'fx button shows the formulas.', art: artButtons }
  ];
  var GAP = 500, MIN = 3200; /* pause between cards; shortest time a card stays (its drawing plays) */
  var C = { line: '#cfe0f3', dim: '#8fa9c6', conc: '#a7afb8', concD: '#848d98', bar: '#26303b', machine: '#5f6975',
    soil: '#6e5f4e', load: '#f2efe8', blue: '#4fb3ff', btn: '#1c7ed6', go: '#2f9e44', navy: '#12355b',
    panel: 'rgba(255,255,255,.05)', edge: 'rgba(255,255,255,.2)' };
  var reduced = false;

  /* ---------- small drawing helpers (SVG strings) ---------- */
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function svgOpen() { return '<svg viewBox="0 0 520 240" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false">'; }
  function anim(s) { return reduced ? '' : s; } /* motion only when the learner has not asked for less */
  function txt(x, y, s, o) {
    o = o || {};
    return '<text x="' + x + '" y="' + y + '" fill="' + (o.fill || C.line) + '" font-size="' + (o.size || 14) + '"' +
      (o.weight ? ' font-weight="' + o.weight + '"' : '') + ' text-anchor="' + (o.anchor || 'middle') + '"' +
      (o.style ? ' font-style="' + o.style + '"' : '') + (o.family ? ' font-family="' + o.family + '"' : '') + '>' + esc(s) + '</text>';
  }
  function down(x, y1, y2, w, col) { /* a load arrow pointing down to y2, in the course's light force colour */
    var h = Math.min(11, (y2 - y1) * 0.45), hw = w * 2.3;
    return '<path d="M' + x + ' ' + y1 + 'V' + (y2 - h + 1) + '" stroke="' + col + '" stroke-width="' + w + '" stroke-linecap="round"/>' +
      '<path d="M' + (x - hw) + ' ' + (y2 - h) + 'L' + x + ' ' + y2 + 'L' + (x + hw) + ' ' + (y2 - h) + 'Z" fill="' + col + '"/>';
  }
  function tri(x, yTop, yBase, hw, col) { return '<path d="M' + x + ' ' + yTop + 'L' + (x + hw) + ' ' + yBase + 'H' + (x - hw) + 'Z" fill="' + col + '"/>'; }
  /* a beam from x0 to x1, top at y, depth d, that sags by s in the middle (s0 to s1 when it moves) */
  function beamPath(x0, x1, y, d, s) { var m = (x0 + x1) / 2; return 'M' + x0 + ' ' + y + 'Q' + m + ' ' + (y + 2 * s) + ' ' + x1 + ' ' + y + 'V' + (y + d) + 'Q' + m + ' ' + (y + d + 2 * s) + ' ' + x0 + ' ' + (y + d) + 'Z'; }
  function barPath(x0, x1, y, s) { var m = (x0 + x1) / 2; return 'M' + x0 + ' ' + y + 'Q' + m + ' ' + (y + 2 * s) + ' ' + x1 + ' ' + y; }
  function sag(d0, d1, dur, begin) {
    return anim('<animate attributeName="d" values="' + d0 + ';' + d1 + ';' + d1 + ';' + d0 + '" keyTimes="0;.35;.75;1" dur="' + dur + 's" begin="' + (begin || 0) + 's" repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .2 1;0 0 1 1;.4 0 .2 1"/>');
  }
  function nudge(dy, dur, begin) {
    return anim('<animateTransform attributeName="transform" type="translate" values="0 0;0 ' + dy + ';0 ' + dy + ';0 0" keyTimes="0;.35;.75;1" dur="' + dur + 's" begin="' + (begin || 0) + 's" repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .2 1;0 0 1 1;.4 0 .2 1"/>');
  }
  /* a loaded beam on two supports that bends under its load and springs back */
  function loadedBeam(x0, x1, y, opts) {
    opts = opts || {};
    var m = (x0 + x1) / 2, d = 12, s1 = opts.sag == null ? 5 : opts.sag, dur = opts.dur || 3.4, out = '';
    out += tri(x0 + 10, y + d, y + d + 20, 10, C.machine) + tri(x1 - 10, y + d, y + d + 20, 10, C.machine);
    var b0 = beamPath(x0, x1, y, d, 0), b1 = beamPath(x0, x1, y, d, s1), r0 = barPath(x0 + 4, x1 - 4, y + d - 3, 0), r1 = barPath(x0 + 4, x1 - 4, y + d - 3, s1);
    out += '<path d="' + b0 + '" fill="' + C.conc + '">' + (s1 ? sag(b0, b1, dur) : '') + '</path>';
    out += '<path d="' + r0 + '" stroke="' + C.bar + '" stroke-width="2" fill="none">' + (s1 ? sag(r0, r1, dur) : '') + '</path>';
    out += '<g>' + down(m, y - 52, y - 6, 3, C.load) + (s1 ? nudge(s1, dur) : '') + '</g>';
    return out;
  }

  /* ---------- the four drawings ---------- */
  function artPlace() {
    var s = svgOpen();
    /* building site: a two storey frame on footings, a crane lowering a bundle of bars */
    s += '<rect x="14" y="198" width="236" height="26" fill="' + C.soil + '" opacity=".38"/><rect x="14" y="194" width="236" height="4" fill="' + C.soil + '"/>';
    [46, 118, 190].forEach(function (x) {
      s += '<rect x="' + (x - 20) + '" y="204" width="40" height="11" fill="' + C.concD + '"/>';
      s += '<rect x="' + (x - 6) + '" y="64" width="12" height="140" fill="' + C.conc + '"/>';
    });
    s += '<rect x="28" y="124" width="180" height="9" fill="' + C.conc + '"/><rect x="28" y="62" width="180" height="9" fill="' + C.conc + '"/>';
    /* tower crane: mast, jib, counter jib with its weight, ties to the peak; it lowers a bundle of bars over the roof */
    var lower = function (attr, a, b) { return anim('<animate attributeName="' + attr + '" values="' + a + ';' + b + ';' + b + ';' + a + '" keyTimes="0;.45;.7;1" dur="5s" repeatCount="indefinite" calcMode="spline" keySplines=".4 0 .2 1;0 0 1 1;.4 0 .2 1"/>'); };
    s += '<rect x="226" y="30" width="6" height="164" fill="' + C.machine + '"/><rect x="136" y="24" width="118" height="6" fill="' + C.machine + '"/>';
    s += '<path d="M229 8V24" stroke="' + C.machine + '" stroke-width="4"/><path d="M229 9L142 24M229 9L252 24" stroke="' + C.machine + '" stroke-width="1.5"/>';
    s += '<rect x="238" y="30" width="15" height="11" fill="' + C.concD + '"/>';
    s += '<path d="M158 30V38" stroke="' + C.dim + '" stroke-width="1.5">' + lower('d', 'M158 30V38', 'M158 30V47') + '</path>';
    s += '<rect x="143" y="38" width="30" height="6" rx="1" fill="' + C.bar + '" stroke="' + C.dim + '" stroke-width="1">' + lower('y', 38, 47) + '</rect>';
    s += txt(130, 236, 'Building site', { fill: C.dim, size: 14 });
    s += '<path d="M262 34V214" stroke="' + C.edge + '" stroke-dasharray="4 6"/>';
    /* workshop: a test bench, a beam on two supports bending under a load */
    s += '<rect x="282" y="194" width="226" height="3" fill="' + C.edge + '"/>';
    s += '<rect x="300" y="166" width="190" height="9" rx="1" fill="' + C.machine + '"/><rect x="308" y="175" width="8" height="19" fill="' + C.machine + '"/><rect x="474" y="175" width="8" height="19" fill="' + C.machine + '"/>';
    s += loadedBeam(312, 478, 134, { sag: 5 });
    s += txt(395, 236, 'Workshop', { fill: C.dim, size: 14 });
    return s + '</svg>';
  }
  function unitIcon(i, cx, cy) {
    var s = '';
    if (i === 0) { /* a cut through a beam: bars and a stirrup */
      s += '<rect x="' + (cx - 24) + '" y="' + (cy - 30) + '" width="48" height="60" rx="1" fill="' + C.conc + '"/>';
      s += '<rect x="' + (cx - 17) + '" y="' + (cy - 23) + '" width="34" height="46" rx="4" fill="none" stroke="' + C.bar + '" stroke-width="2"/>';
      [[-11, -17], [11, -17], [-11, 17], [11, 17]].forEach(function (p) { s += '<circle cx="' + (cx + p[0]) + '" cy="' + (cy + p[1]) + '" r="4.2" fill="' + C.bar + '"/>'; });
    } else if (i === 1) { /* a beam meeting a column */
      s += '<rect x="' + (cx + 4) + '" y="' + (cy - 34) + '" width="16" height="68" fill="' + C.conc + '"/>';
      s += '<rect x="' + (cx - 40) + '" y="' + (cy - 12) + '" width="46" height="15" fill="' + C.concD + '"/>';
      s += '<circle cx="' + (cx + 12) + '" cy="' + (cy - 4) + '" r="16" fill="none" stroke="' + C.blue + '" stroke-width="2">' +
        anim('<animate attributeName="opacity" values="1;.35;1" dur="2.4s" repeatCount="indefinite"/>') + '</circle>';
    } else if (i === 2) { /* loads on a beam */
      s += '<rect x="' + (cx - 38) + '" y="' + (cy + 2) + '" width="76" height="10" fill="' + C.conc + '"/>';
      s += tri(cx - 31, cy + 12, cy + 25, 8, C.machine) + tri(cx + 31, cy + 12, cy + 25, 8, C.machine);
      [-22, 0, 22].forEach(function (dx) { s += down(cx + dx, cy - 30, cy - 1, 2.2, C.load); });
    } else { /* a small frame: beam, slab, columns, footings */
      [-26, 26].forEach(function (dx) {
        s += '<rect x="' + (cx + dx - 4) + '" y="' + (cy - 30) + '" width="8" height="56" fill="' + C.conc + '"/>';
        s += '<rect x="' + (cx + dx - 11) + '" y="' + (cy + 26) + '" width="22" height="7" fill="' + C.concD + '"/>';
      });
      s += '<rect x="' + (cx - 36) + '" y="' + (cy - 34) + '" width="72" height="7" fill="' + C.conc + '"/><rect x="' + (cx - 36) + '" y="' + (cy - 5) + '" width="72" height="7" fill="' + C.conc + '"/>';
    }
    return s;
  }
  function wrap(name) { /* a unit name on two short lines */
    var w = String(name).split(' '); if (w.length < 2) return [name, ''];
    var a = w[0], k = 1; while (k < w.length - 1 && (a + ' ' + w[k]).length <= 10) { a += ' ' + w[k]; k++; }
    return [a, w.slice(k).join(' ')];
  }
  function artUnits(course) {
    var units = (course && course.length ? course : [{ name: 'Structural details', scenes: [0, 0, 0] }, { name: 'Member connections', scenes: [0, 0, 0] },
      { name: 'Forces on members', scenes: [0, 0, 0] }, { name: 'Design RC elements', scenes: [0, 0, 0, 0, 0, 0, 0, 0] }]).slice(0, 4);
    var s = svgOpen();
    units.forEach(function (u, i) {
      var x = 8 + i * 128, w = 120, cx = x + w / 2, n = (u.scenes || []).length, nm = wrap(u.name);
      s += '<g class="in-tile" style="animation-delay:' + (0.15 + i * 0.28).toFixed(2) + 's">';
      s += '<rect x="' + x + '" y="12" width="' + w + '" height="216" rx="8" fill="' + C.panel + '" stroke="' + C.edge + '"/>';
      s += '<circle cx="' + (x + 22) + '" cy="34" r="12" fill="' + C.btn + '"/>' + txt(x + 22, 39, String(i + 1), { size: 13, weight: 700, fill: '#fff' });
      s += unitIcon(i, cx, 100);
      s += txt(cx, 168, nm[0], { size: 15, weight: 600 }) + (nm[1] ? txt(cx, 187, nm[1], { size: 15, weight: 600 }) : '');
      s += txt(cx, 212, n + (n === 1 ? ' scene' : ' scenes'), { size: 13, fill: C.dim });
      s += '</g>';
    });
    return s + '</svg>';
  }
  function artSteps() {
    var s = svgOpen(), L = 4.8; /* the right hand loop: choose, Test, it holds */
    /* left: a step that plays by itself */
    s += '<rect x="8" y="10" width="244" height="220" rx="8" fill="' + C.panel + '" stroke="' + C.edge + '"/>';
    s += '<g transform="translate(26 25) scale(.92)" fill="none" stroke="' + C.line + '" stroke-width="2" stroke-linecap="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></g>';
    s += txt(56, 42, 'Watch', { anchor: 'start', size: 16, weight: 600 });
    s += '<rect x="30" y="160" width="200" height="3" fill="' + C.edge + '"/>';
    s += loadedBeam(42, 218, 128, { sag: 6, dur: 3.6 });
    s += '<path d="M34 204l9 6-9 6z" fill="' + C.line + '"/><rect x="52" y="208" width="176" height="4" rx="2" fill="' + C.edge + '"/>';
    s += '<rect x="52" y="208" width="176" height="4" rx="2" fill="' + C.blue + '">' + anim('<animate attributeName="width" values="0;176" dur="3.6s" repeatCount="indefinite"/>') + '</rect>';
    /* right: choose, press Test, see it hold */
    s += '<rect x="268" y="10" width="244" height="220" rx="8" fill="' + C.panel + '" stroke="' + C.edge + '"/>';
    s += txt(286, 44, 'Number of bars', { anchor: 'start', size: 13 }) + txt(286, 74, 'Bar size', { anchor: 'start', size: 13 });
    s += '<rect x="400" y="38" width="94" height="4" rx="2" fill="' + C.edge + '"/><rect x="400" y="68" width="94" height="4" rx="2" fill="' + C.edge + '"/>';
    s += '<circle cx="416" cy="40" r="7" fill="' + C.line + '">' + anim('<animate attributeName="cx" values="416;462;462" keyTimes="0;.2;1" dur="' + L + 's" repeatCount="indefinite"/>') + '</circle>';
    s += '<circle cx="446" cy="70" r="7" fill="' + C.line + '"/>';
    s += '<rect x="286" y="88" width="208" height="28" rx="5" fill="' + C.go + '">' + anim('<animate attributeName="opacity" values="1;1;.55;1;1" keyTimes="0;.27;.31;.36;1" dur="' + L + 's" repeatCount="indefinite"/>') + '</rect>';
    s += txt(390, 107, 'Test', { size: 15, weight: 600, fill: '#fff' });
    s += '<rect x="282" y="206" width="170" height="3" fill="' + C.edge + '"/>';
    s += tri(304, 194, 206, 9, C.machine) + tri(428, 194, 206, 9, C.machine);
    s += '<rect x="290" y="182" width="152" height="12" fill="' + C.conc + '"/><path d="M294 191H438" stroke="' + C.bar + '" stroke-width="2"/>';
    s += down(366, 132, 176, 3, C.load);
    s += '<g' + (reduced ? '' : ' opacity="0"') + '>' + anim('<animate attributeName="opacity" values="0;0;1;1" keyTimes="0;.38;.44;1" dur="' + L + 's" repeatCount="indefinite"/>') +
      '<circle cx="482" cy="166" r="14" fill="' + C.go + '"/><path d="M474.5 166.5l5 5 9 -9.5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>' +
      txt(482, 202, 'Holds', { size: 14, weight: 600, fill: '#8ce99a' }) + '</g>';
    return s + '</svg>';
  }
  function artButtons() {
    var s = svgOpen();
    s += '<rect x="10" y="10" width="500" height="220" rx="6" fill="#1b1b1b" stroke="' + C.edge + '"/>';
    /* left list of units and scenes */
    s += '<path d="M16 10h88v220H16a6 6 0 01-6-6V16a6 6 0 016-6z" fill="#262626"/><rect x="18" y="20" width="70" height="6" rx="2" fill="#cfd3d8"/>';
    [44, 96, 148].forEach(function (y, k) {
      s += '<rect x="20" y="' + y + '" width="56" height="5" rx="2" fill="#cfd3d8"/>';
      for (var j = 0; j < 3; j++) s += '<rect x="30" y="' + (y + 13 + j * 11) + '" width="' + [48, 40, 52][j] + '" height="4" rx="2" fill="#8d9196"/>';
      if (k === 0) s += '<rect x="10" y="54" width="94" height="12" fill="#333"/><rect x="10" y="54" width="3" height="12" fill="' + C.blue + '"/><rect x="30" y="58" width="48" height="4" rx="2" fill="#fff"/>';
    });
    /* top bar: pause, captions, sound, sign */
    s += '<rect x="104" y="10" width="400" height="28" fill="#2b2b2b"/><path d="M504 10a6 6 0 016 6v22h-6z" fill="#2b2b2b"/><rect x="116" y="21" width="84" height="6" rx="2" fill="#cfd3d8"/>';
    s += '<g fill="#eee"><rect x="401" y="17" width="4" height="14" rx="1"/><rect x="409" y="17" width="4" height="14" rx="1"/></g>';
    s += txt(436, 29, 'CC', { size: 11, weight: 700, fill: '#eee' });
    s += '<g transform="translate(454 14) scale(.8)" fill="none" stroke="#eee" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></g>';
    s += '<g transform="translate(480 14) scale(.8)" fill="none" stroke="#eee" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 13V6.5a1.5 1.5 0 013 0V12M11 11V4.5a1.5 1.5 0 013 0V12M14 11.5V6a1.5 1.5 0 013 0v7c0 4-2.5 7-6 7s-5-2-6.5-4.5L3 12.5a1.5 1.5 0 012.5-1.6L8 13"/></g>';
    /* the view, the card with the fx button, the bottom line with Back and Next */
    s += '<rect x="104" y="38" width="406" height="160" fill="#3d4450"/>';
    s += '<rect x="384" y="50" width="116" height="74" rx="5" fill="' + C.navy + '"/><rect x="394" y="60" width="44" height="4" rx="2" fill="#a9c4e4"/>';
    s += '<rect x="394" y="72" width="94" height="6" rx="2" fill="#fff"/><rect x="394" y="83" width="70" height="6" rx="2" fill="#fff"/>';
    s += '<rect x="394" y="97" width="26" height="20" rx="3" fill="none" stroke="#fff" stroke-width="1.3"/>' + txt(407, 112, 'fx', { size: 12, weight: 600, style: 'italic', family: 'Georgia,serif', fill: '#fff' });
    s += '<rect x="104" y="198" width="406" height="32" fill="#222"/><path d="M510 198v26a6 6 0 01-6 6h-6v-32z" fill="#222"/>';
    s += '<rect x="384" y="205" width="52" height="19" rx="3" fill="none" stroke="#5b7fa6"/>' + txt(410, 218.5, 'Back', { size: 11, weight: 600, fill: '#cfe3f7' });
    s += '<rect x="442" y="205" width="58" height="19" rx="3" fill="' + C.btn + '"/>' + txt(471, 218.5, 'Next', { size: 11, weight: 600, fill: '#fff' });
    /* labels, and rings that come on with the words of intro4 ("Next" at 0.4 s, "fx" at 2.7 s); pause, captions and sound in between */
    s += txt(116, 112, 'Scenes', { anchor: 'start', size: 14, fill: C.line, weight: 600 }) + '<path d="M112 107H98" stroke="' + C.line + '" stroke-width="1.5"/><path d="M98 103.5l-5 3.5 5 3.5z" fill="' + C.line + '"/>';
    s += '<g class="in-ring" style="animation-delay:.3s"><rect x="379" y="201" width="126" height="27" rx="5" fill="none" stroke="' + C.blue + '" stroke-width="2.5"/></g>';
    s += '<g class="in-ring" style="animation-delay:1.7s"><rect x="394" y="13" width="111" height="22" rx="5" fill="none" stroke="' + C.blue + '" stroke-width="2.5"/>' +
      txt(372, 61, 'Pause, captions, sound', { anchor: 'end', size: 14, weight: 600 }) + '<path d="M374 52L396 36" stroke="' + C.line + '" stroke-width="1.5"/></g>';
    s += '<g class="in-ring" style="animation-delay:2.6s"><rect x="389" y="92" width="36" height="30" rx="5" fill="none" stroke="' + C.blue + '" stroke-width="2.5"/>' +
      txt(372, 112, 'Formulas', { anchor: 'end', size: 14, weight: 600 }) + '<path d="M375 107H386" stroke="' + C.line + '" stroke-width="1.5"/></g>';
    return s + '</svg>';
  }

  /* ---------- a timer that can pause ---------- */
  function Timer(ms, fn) {
    var left = ms, t0 = 0, id = 0;
    function run() { t0 = Date.now(); id = setTimeout(function () { id = 0; left = 0; fn(); }, Math.max(0, left)); }
    run();
    return {
      pause: function () { if (id) { clearTimeout(id); id = 0; left -= Date.now() - t0; } },
      resume: function () { if (!id && left > 0) run(); },
      cancel: function () { clearTimeout(id); id = 0; left = 0; }
    };
  }
  function silentMs(text) { return Math.max(MIN, (text || '').length * 62); } /* the shell's reading time when there is no sound */

  function open(opts) {
    opts = opts || {};
    reduced = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
    var root = opts.root || document.body, base = opts.base || 'intro/', snd = opts.sound !== false;
    var idx = -1, token = 0, timers = [], clip = null, isPaused = false, closed = false, how = null;
    var el = document.createElement('div');
    el.id = 'intro'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Before you start');
    el.innerHTML =
      '<div class="in-box">' +
        '<div class="in-art"></div>' +
        '<p id="introLine" class="in-line" aria-live="polite"></p>' +
        '<div class="in-foot"><div class="in-dots" role="img"></div>' +
          '<button id="introSkip" type="button" aria-label="Skip the introduction">Skip</button>' +
          '<button id="introGo" type="button" hidden>' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg><span>Start the course</span></button></div>' +
      '</div>';
    var q = function (s) { return el.querySelector(s); };
    var dots = q('.in-dots'), art = q('.in-art'), line = q('#introLine'), skip = q('#introSkip'), goB = q('#introGo');
    dots.innerHTML = CARDS.map(function () { return '<i><b></b></i>'; }).join('');
    skip.onclick = function () { close('skip'); };
    goB.onclick = function () { close('start'); };
    function onKey(e) {
      if (closed || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Escape') { e.preventDefault(); close('escape'); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); if (idx < CARDS.length - 1) show(idx + 1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); if (idx > 0) show(idx - 1); }
    }
    addEventListener('keydown', onKey, true);

    function stopClip() { if (clip) { var a = clip; clip = null; a.onended = a.onerror = a.onplaying = a.onloadedmetadata = null; try { a.pause(); } catch (e) {} } }
    function cancelTimers() { timers.forEach(function (t) { t.cancel(); }); timers = []; }
    function later(ms, fn) { var t = Timer(ms, fn); if (isPaused) t.pause(); timers.push(t); return t; }
    function fill(ms) { /* the current card's bar fills over its spoken (or reading) time */
      var b = dots.children[idx] && dots.children[idx].firstChild; if (!b) return;
      b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; b.style.animationDuration = Math.max(0.5, ms / 1000) + 's'; b.parentNode.className = 'on run';
    }
    function sign(key, text, clock) { try { if (opts.sign) opts.sign(key, text, clock); } catch (e) {} }
    function show(i) {
      if (closed) return;
      var my = ++token, c = CARDS[i], last = i === CARDS.length - 1, need = 2;
      stopClip(); cancelTimers(); idx = i;
      art.innerHTML = c.art(opts.course); art.classList.remove('in-in'); void art.offsetWidth; art.classList.add('in-in');
      if (isPaused) { var sv = art.querySelector('svg'); if (sv && sv.pauseAnimations) sv.pauseAnimations(); }
      line.textContent = c.text;
      [].forEach.call(dots.children, function (d, k) { d.className = k < i ? 'past' : k === i ? 'on' : ''; });
      dots.setAttribute('aria-label', 'Card ' + (i + 1) + ' of ' + CARDS.length);
      skip.hidden = last; goB.hidden = !last;
      if (last) { var ae = document.activeElement; if (!ae || ae === document.body || el.contains(ae)) goB.focus({ preventScroll: true }); }
      var part = function () { if (my !== token) return; if (--need === 0 && !last) later(GAP, function () { if (my === token) show(i + 1); }); };
      later(MIN, part);
      var silent = function () { if (my !== token) return; clip = null; var ms = silentMs(c.text); later(ms, part); fill(ms); sign(c.key, c.text, null); };
      if (!snd) return silent();
      var a = new Audio(base + c.key + '.mp3'), endT = 0, fell = false; clip = a;
      var fallback = function () { if (fell || my !== token) return; fell = true; stopClip(); silent(); };
      a.__fallback = fallback;
      a.onloadedmetadata = function () { if (my === token && isFinite(a.duration)) fill(a.duration * 1000); };
      a.onplaying = function () { if (my === token) sign(c.key, c.text, function () { return a.error ? null : a.currentTime + (endT ? (performance.now() - endT) / 1000 : 0); }); };
      a.onended = function () { endT = performance.now(); if (my === token) part(); };
      a.onerror = fallback;
      if (!isPaused) playClip(a);
    }
    /* a pause right after a card starts interrupts play() (AbortError): that is not a failure, resume plays it */
    function playClip(a) { a.play().catch(function (e) { if (!(e && e.name === 'AbortError') && a.__fallback) a.__fallback(); }); }
    function pause(p) {
      p = !!p; if (closed || p === isPaused) return; isPaused = p;
      el.classList.toggle('paused', p);
      var sv = art.querySelector('svg'); if (sv && sv.pauseAnimations) { if (p) sv.pauseAnimations(); else sv.unpauseAnimations(); }
      timers.forEach(function (t) { if (p) t.pause(); else t.resume(); });
      if (clip) { if (p) clip.pause(); else if (!clip.ended) playClip(clip); }
    }
    function sound(on) { snd = !!on; if (clip) clip.muted = !snd; }
    function close(h) {
      if (closed) return; closed = true; how = h || 'skip'; token++;
      stopClip(); cancelTimers(); removeEventListener('keydown', onKey, true);
      try { if (opts.signStop) opts.signStop(); } catch (e) {}
      if (el.parentNode) el.parentNode.removeChild(el);
      try { if (opts.done) opts.done(how); } catch (e) { console.error(e); }
    }
    root.appendChild(el);
    show(0);
    skip.focus({ preventScroll: true });
    return {
      pause: pause, paused: function () { return isPaused; }, sound: sound, close: close,
      go: function (i) { if (i >= 0 && i < CARDS.length) show(i); },
      state: function () { return { open: !closed, card: idx, of: CARDS.length, paused: isPaused, audio: !!clip && !clip.muted, playing: !!clip && !clip.paused && !clip.ended, how: how }; }
    };
  }

  window.V4Intro = { open: open, cards: CARDS };
})();
