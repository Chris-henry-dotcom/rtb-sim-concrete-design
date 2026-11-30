/* BDCBD501 whole building lab (S6, 65NZSCWwIcn): adopts the shared v3 UI kit (../_v3/kit/, README.md there).
   One sentence per step, short rail names, and the green target on the part each step changes (SPEC 3):
   slab = the roof slab, beams = the beam See inside opens, columns = the ground storey column that carries most (B2),
   footings = the footing under it: exactly one target per step. The test step has no 3D target: the green Test button is the action.
   The controls are the V2Kit panel's (v2ui.js), shown in the instruction card. */
(function () {
  'use strict';
  var S = window.__S6; if (!S || !window.V3) { console.error('v3.js: design.js or the v3 kit missing'); return; }
  var R = S.R, st = S.st;
  function parts(f) { return (S.defs ? S.defs() : []).filter(function (m) { return m.userData && f(m.userData); }); }
  // exactly one target per step (SPEC 3): the member See inside opens for that step (the governing one), so the green
  // part and the cage are the same; with See inside on the skin is faint (the rim stays) so the steel keeps its own colour
  function one(m, o) { return m ? Object.assign({ src: m, grow: 0.015, rim: !!st.eye, opacity: st.eye ? 0.01 : 0.32 }, o || {}) : null; }
  function res() { return S.ui.res || null; }
  var T = {
    slab: function () { // the roof slab, its full thickness and its edge strip
      var y = S.lvY(st.n), t = st.t / 1000, e = 0.075;
      return { src: new R.Box3(new R.Vector3(S.gx(0) - e, y - t, S.gz(0) - e), new R.Vector3(S.gx(3) + e, y, S.gz(2) + e)), grow: 0.012, opacity: st.eye ? 0.01 : 0.38 };
    },
    beam: function () { var r = res(); if (!r || !S.lookBeam) return null; var L = S.lookMember(r); return one(S.beamMesh(S.lookBeam(r, L === 'beamE' ? 'beamE' : 'beamI')), { grow: 0.012 }); },
    col: function () { var r = res(); return r && S.lookCol ? one(S.colMesh(S.lookCol(r, 'colI'))) : null; },
    foot: function () { var r = res(); return r && S.lookCol ? one(S.footMesh(S.lookCol(r, 'footI'))) : null; },
    test: null
  };
  var NAMES = { slab: 'Slab', beam: 'Beams', col: 'Columns', foot: 'Footings', test: 'Test' };
  var IDS = ['slab', 'beam', 'col', 'foot', 'test'];
  // one sentence per step, a verb first (SPEC 1); the givens (storeys, use, bays, soil) are fixed by each task
  var BASE = { slab: 'Set the slab thickness for the classroom floors.', beam: 'Set the beam depth so the beams carry the slab.',
    col: 'Size the columns for the load of every floor.', foot: 'Size the footings so the soil can carry them.',
    test: 'Test the whole building, from the roof to the soil.' };
  var DOING = [BASE,
    Object.assign({}, BASE, { foot: 'Widen the footings: firm clay carries less.', test: 'Test the block on firm clay.' }),
    Object.assign({}, BASE, { col: 'Size the columns for the extra storey.', foot: 'Size the footings for the extra storey.', test: 'Test the four storey block.' })];
  window.__V3S6 = V3.lab({
    slot: 'S6',
    tasks: ['Classroom block', 'Firm clay', 'Fourth storey'],
    steps: function (ti, sub) {
      var id = sub && (sub.id || IDS[sub.index]); if (!id) return {};
      return { name: NAMES[id], doing: (DOING[ti] || BASE)[id], target: T[id] };
    },
    result: function () { return S.v2ui && S.v2ui.result ? S.v2ui.result() : null; },
    busy: function () { return !!S.ui.busy; }
  });
})();
