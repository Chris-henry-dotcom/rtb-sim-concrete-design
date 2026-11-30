/* BDCBD501 soil and footing lab (S5, 5XdSmlVsMxi): adopts the shared v3 UI kit (../_v3/kit/, README.md there).
   One sentence per step, the rail names, and the green target on the part each step changes (SPEC 3):
   width = the footing's edges, thickness = the whole pad, bottom bars = the bottom mat (drawn through the concrete).
   The controls are the V2Kit panel's (v2ui.js), shown in the instruction card. The scene (v2scene.js, v2look.js) is
   the world builder's: this file only reads the pad and the bar layout from it. */
(function () {
  'use strict';
  var S = window.__S5; if (!S || !window.V3) { console.error('v3.js: design.js or the v3 kit missing'); return; }
  var R = S.R, ui = S.ui;
  function pad() { // the pad as it stands now (world box; it moves only during a failure event)
    var sc = S.v2 && S.v2.scene, m = sc && sc.pad; if (!m) return null;
    m.updateMatrixWorld(true); return new R.Box3().setFromObject(m);
  }
  function off() { return ui.v2failed || ui.cmp; } // S5 marks a failure with ui.v2failed (the kit reads ui.failed)
  var T = {
    size: function () { // the four edges of the pad: they move out when the footing gets wider
      var b = pad(); if (!b || off()) return null;
      var t = 0.03, a = b.min, z = b.max, V = function (x, y, w) { return new R.Vector3(x, y, w); };
      return { src: [new R.Box3(V(a.x - t, a.y, a.z), V(a.x + t, z.y, z.z)), new R.Box3(V(z.x - t, a.y, a.z), V(z.x + t, z.y, z.z)),
        new R.Box3(V(a.x, a.y, a.z - t), V(z.x, z.y, a.z + t)), new R.Box3(V(a.x, a.y, z.z - t), V(z.x, z.y, z.z + t))],
        each: true, grow: 0.012, opacity: 0.5, rim: false };
    },
    thick: function () { var b = pad(); return b && !off() ? { src: b, grow: 0.015, opacity: 0.35 } : null; },
    bars: function () { // the bottom mat: inside the pad, cover up from its underside, both layers
      var b = pad(); if (!b || off()) return null;
      var cv = S.st.cover / 1000, d = 2 * 2 * S.st.dia / 1000; // two layers, drawn at 2 x the bar diameter (v2look.js DRAW)
      return { src: new R.Box3(new R.Vector3(b.min.x + cv, b.min.y + cv - 0.01, b.min.z + cv), new R.Vector3(b.max.x - cv, b.min.y + cv + d + 0.01, b.max.z - cv)),
        grow: 0.004, xray: true, opacity: 0.45 };
    }
  };
  // one sentence per step, a verb first (SPEC 1); the worked example starts from the manual's design, Task 55 is a design
  var DOING = {
    0: { size: 'Change the width and watch the soil pressure.', thick: 'Change the thickness and see if the column punches through.',
      bars: 'Change the bottom bars, then test the bending.' },
    1: { size: 'Choose a width the soil can safely carry.', thick: 'Choose a thickness the column cannot punch through.',
      bars: 'Choose bottom bars that carry the bending.' }
  };
  var NAMES = { size: 'Width', thick: 'Thickness', bars: 'Bottom bars' }, IDS = ['size', 'thick', 'bars'];
  window.__V3S5 = V3.lab({
    slot: 'S5',
    tasks: ['Check a footing', 'Design a footing'],
    steps: function (ti, sub) {
      var id = sub && (sub.id || IDS[sub.index]); if (!id) return {};
      return { name: NAMES[id], doing: (DOING[ti] || DOING[1])[id], target: T[id], inside: id === 'bars' };
    },
    result: function () { return S.v2ui && S.v2ui.result ? S.v2ui.result() : null; },
    busy: function () { return !!ui.busy; }
  });
})();
