/* BDCBD501 loads and reactions lab (S1, 6AeBzkHLeBG): adopts the shared v3 UI kit (../_v3/kit/, README.md there).
   Three tasks, one panel step each: the rail lists the tasks, the card says one sentence and shows only that task's
   controls. The green target (SPEC 3) sits on the part each task changes: the first load (Task 30), the second load
   (Equal reactions), the beam whose span you change (Load combinations). It hides while a failure stands. */
(function () {
  'use strict';
  var S = window.__S1; if (!S || !window.V3) { console.error('v3.js: design.js or the v3 kit missing'); return; }
  var R = S.R, G = S.geo, X = S.X0, st = S.st;
  if (S.v2 && S.v2.panel && S.v2.panel.closeIntro) S.v2.panel.closeIntro(); // in case the v2 card opened before the kit ran
  function failing() { return !!(S.v2 && S.v2.fail && S.v2.fail.running && S.v2.fail.running()); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  // the load object on the beam (v3loads.js), or the spot on the beam top under the arrow
  function load(id) {
    if (failing()) return null;
    var box = S.v3loads && S.v3loads.box && S.v3loads.box(id);
    if (box) { var c = box.getCenter(new R.Vector3()), r = 0.5 * Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) + 0.12; // a disc on the floor round the stack (image 12)
      return { src: new R.Box3(V(c.x - r, box.min.y, c.z - r), V(c.x + r, box.min.y, c.z + r)), kind: 'disc', at: 'floor', r: r, opacity: 0.4 }; }
    var x = st[id === 'p2' ? 'a2' : 'a1'], r = 0.42;
    return { src: new R.Box3(V(X(x) - r, G.TOP, -r), V(X(x) + r, G.TOP, r)), kind: 'disc', at: 'top', r: r };
  }
  function beam() {
    if (failing() || S.ui.eye) return null; // See inside: the cage is the subject, no green skin over it
    return { src: new R.Box3(V(X(0) - 0.2, G.SOF, -G.B / 2), V(X(st.L) + 0.2, G.TOP, G.B / 2)), grow: 0.025, opacity: 0.35 };
  }
  // one sentence per task, a verb first (SPEC 1)
  var STEPS = [
    { name: 'Find the reactions', doing: 'Move the load and watch A and B share it.', target: function () { return load('p1'); } },
    { name: 'Equal reactions', doing: 'Move the second load until A and B carry the same.', target: function () { return load('p2'); } },
    { name: 'Load combinations', doing: 'Pick the combination that governs, then find the longest span.', target: beam }
  ];
  window.__V3S1 = V3.lab({
    slot: 'S1',
    tasks: STEPS.map(function (s) { return s.name; }),
    steps: function (ti) { var s = STEPS[ti] || {}; return { name: s.name, doing: s.doing, target: s.target, inside: false }; },
    result: function () { return S.v2 && S.v2.panel && S.v2.panel.result ? S.v2.panel.result() : null; },
    busy: function () { return !!S.ui.busy; }
  });
})();
