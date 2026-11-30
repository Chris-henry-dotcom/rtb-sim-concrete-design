/* BDCBD501 v4 shared visual library: assembly. The shell loads lib/mat.js, force.js, view.js, stage.js, then this file,
   and a scene gets the library from ctx.lib():   ctx.lib().then(function (L) { var S = L.stage(ctx, {...}); ... })
   L.mat, L.geo, L.mesh (mat.js) | L.force (force.js) | L.view (view.js) | L.stage (stage.js) | L.W (the realism library _v3/world)
   L.TONE.squeeze, L.TONE.pull: the two force colours. L.dirty(), L.moved(): redraw the live stage (moved also redraws shadows). */
(function (root) {
  'use strict';
  var Lib = (root.V4Lib = root.V4Lib || { parts: [] }), made = null;
  var base = (function () { var s = document.currentScript; return s && s.src ? s.src.replace(/[^\/]*$/, '') : 'lib/'; })();
  Lib.make = function (W, o) {
    if (made) return made;
    var L = { W: W, THREE: W.THREE, quality: o.quality, dirty: function () {}, moved: function () {}, scene: null };
    o.base = base; Lib.parts.forEach(function (p) { p(L, W, o); });
    return (made = L);
  };
})(typeof window !== 'undefined' ? window : globalThis);
