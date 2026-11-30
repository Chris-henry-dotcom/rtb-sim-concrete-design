/* BDCBD501 column lab (S4, 6GIjRVXDcNR): adopts the shared v3 UI kit (../_v3/kit/, README.md there).
   One sentence per step, the rail names, and the green target on the part each step changes (SPEC 3):
   load = the load point on the slab above, bars = the bars, links = one link (both drawn through the concrete),
   the rest = the whole column. The controls are the V2Kit panel's (v2ui.js), shown in the instruction card. */
(function () {
  'use strict';
  var S = window.__S4; if (!S || !window.V3) { console.error('v3.js: design.js or the v3 kit missing'); return; }
  var R = S.R;
  function A() { return S.col(); }
  function colBox(a) { var x = a.g.position.x; return new R.Box3(new R.Vector3(x - a.b / 2, a.y0, -a.h / 2), new R.Vector3(x + a.b / 2, a.top, a.h / 2)); }
  var T = {
    load: function () { var a = A(); if (!a) return null; var x = a.g.position.x, w = a.b / 2 + 0.75, d = a.h / 2 + 0.75; // the slab the floors above load
      return { src: new R.Box3(new R.Vector3(x - w, a.slabY - 0.15, -d), new R.Vector3(x + w, a.slabY, d)), grow: 0.012, opacity: 0.4, xray: true }; }, // v3 world: the frame is opaque concrete now, so the slab target is drawn through it
    bars: function () { var a = A(); return a ? { src: a.bars, each: true, grow: 0.006, xray: true, opacity: 0.5, rim: false } : null; }, // each bar, through the concrete
    links: function () { var a = A(); return a && a.hookLink ? { src: a.hookLink, grow: 0.02, xray: true, opacity: 0.5 } : null; },
    rest: function () { var a = A(); return a ? { src: colBox(a), grow: 0.015 } : null; }
  };
  // one sentence per step, a verb first (SPEC 1); Task 50 is free, Tasks 51 and 52 are designs for given loads
  var DOING = {
    0: { load: 'Add storeys and watch the load on the column grow.', bars: 'Change the bars and see what the column can carry.',
      links: 'Space the stirrups wider and watch the bars buckle.', rest: 'Make the column thin and tall, then test it.' },
    1: { bars: 'Choose bars so the column carries the load.', links: 'Choose stirrups that hold every bar in place.' },
    2: { bars: 'Choose bars so the column carries the load.', links: 'Choose stirrups that hold every bar in place.' }
  };
  var NAMES = { load: 'Load', bars: 'Bars', links: 'Stirrups', rest: 'Size and ends' };
  var IDS = { 0: ['load', 'bars', 'links', 'rest'], 1: ['bars', 'links'], 2: ['bars', 'links'] };
  window.__V3S4 = V3.lab({
    slot: 'S4',
    tasks: ['How columns fail', 'Short column', 'Braced column'],
    steps: function (ti, sub) {
      var id = sub && (sub.id || (IDS[ti] || [])[sub.index]); if (!id) return {};
      return { name: NAMES[id], doing: (DOING[ti] || {})[id], target: T[id], inside: id === 'bars' || id === 'links' };
    },
    result: function () { return S.v2ui && S.v2ui.result ? S.v2ui.result() : null; },
    busy: function () { return !!(S.ui.busy); }
  });
})();
