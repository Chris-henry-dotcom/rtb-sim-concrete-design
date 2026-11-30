/* BDCBD501 beam lab (S3, 6hxzl3Sm0FS): the shared v3 UI kit (../_v3/kit/README.md; the column's v3.js is the pattern).
   One sentence per step, short rail names, and the green target on the part each step changes (SPEC 3):
   load = the top of the beam where the load sits, section = the whole beam, bottom bars = each bar, links = one link
   (both drawn through the concrete, See inside on). The controls are the V2Kit panel's (v2ui.js), shown in the card.
   Note: the kit README says the beam has no V2Kit panel; the v2 beam merged on 23 Nov has one, but as an object
   (S.v2ui.panel), not a function, so it is passed here. */
(function () {
  'use strict';
  var S = window.__S3; if (!S || !window.V3) { console.error('v3.js: design.js or the v3 kit missing'); return; }
  var R = S.R, st = S.st, ui = S.ui;
  function failing() { var F = S.v2 && S.v2.fail; return !!(F && F.showing && F.showing()); }
  function bx(x0, y0, z0, x1, y1, z1) { return new R.Box3(new R.Vector3(x0, y0, z0), new R.Vector3(x1, y1, z1)); }
  function ends() { var L = st.L; return [S.X0 - L / 2 - 0.15, S.X0 + L / 2 + 0.15]; } // the beam overhangs the pier centres by 0.15 m
  var T = {
    load: function () { // the top face, where the floor load comes on
      var e = ends(), b = st.b / 2000, y = S.YS + st.h / 1000;
      return { src: bx(e[0], y, S.Z0 - b, e[1], y + 0.02, S.Z0 + b), grow: 0.012, opacity: 0.4 };
    },
    section: function () { var e = ends(), b = st.b / 2000; return { src: bx(e[0], S.YS, S.Z0 - b, e[1], S.YS + st.h / 1000, S.Z0 + b), grow: 0.015 }; },
    bend: function () { // each bottom bar, drawn bigger than true size in See inside (v2look visDia), through the concrete
      var e = ends(), cv = st.cover / 1000;
      return { src: S.barPos().map(function (p) { var r = Math.max(p.r * 2.2, 0.02); return bx(e[0] + cv, p.y - r, p.z - r, e[1] - cv, p.y + r, p.z + r); }),
        each: true, grow: 0.004, xray: true, opacity: 0.5, rim: false };
    },
    links: function () { // one link, the third from the left support, where the shear is high
      var e = ends(), x = e[0] + 0.05 + 2 * st.sv / 1000, cv = st.cover / 1000, b = st.b / 2000, w = Math.max(0.012, st.ld / 1000 * 1.5);
      return { src: bx(x - w, S.YS + cv - 0.01, S.Z0 - b + cv - 0.01, x + w, S.YS + st.h / 1000 - cv + 0.01, S.Z0 + b - cv + 0.01), grow: 0.006, xray: true, opacity: 0.5 };
    }
  };
  var NAMES = { load: 'Load', section: 'Size', bend: 'Bottom bars', links: 'Stirrups' };
  var DOING = { // one sentence, a verb first (SPEC 1)
    load: 'Put the load on and see where the beam bends.',
    section: 'Choose the width and depth, then test the beam.',
    bend: 'Choose the bottom bars, then test the beam.',
    links: 'Choose the stirrups near the supports, then test.'
  };
  function idOf(ti, sub) { var ks = S.KSTEPS[ti] || []; return sub && (sub.id || (ks[sub.index] && ks[sub.index].id)); }
  window.__V3S3 = V3.lab({
    slot: 'S3',
    tasks: ['Beam on two piers', 'Classroom beam'],
    panel: function () { return S.v2ui && S.v2ui.panel; },
    steps: function (ti, sub) {
      var id = idOf(ti, sub); if (!id) return {};
      var tf = T[id];
      return { name: NAMES[id], doing: DOING[id], target: function () { return failing() ? null : tf(); }, inside: id === 'bend' || id === 'links' };
    },
    // a Test plays on the solid concrete (V2-PATTERN 5): See inside goes off first; the failure opens the cover itself
    test: function () { var p = S.v2ui && S.v2ui.panel, id = p && p.step().id; if (id === 'load') return S.v2ui.putLoad(); if (ui.eye) S.eye(false); return S.test(); },
    result: function () { return S.v2ui && S.v2ui.result ? S.v2ui.result() : null; },
    compareOn: function () { return !!(ui.last && ui.last.task === st.task); },
    busy: function () { return !!ui.busy; }
  });
})();
