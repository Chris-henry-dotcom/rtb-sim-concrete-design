/* BDCBD501 v4 shared visual library, ADDED part (28 Nov, track u4a): REAL PROPS. One loader for the photo textured
   real models (the bag is from Poly Haven's photo based set; pallet, jack and trestle are CC BY models with photo textures) in lib/models/ (sources and licences: fix/v4/ASSETS.md). Nothing in the other lib files is changed.
     ctx.lib().then(function (L) { return ctx.script(ctx.base + '../../lib/props.js').then(function () {
       return V4Lib.props(L).ready(['cement_bag', 'pallet']); }); })          // put this in the scene's jobs
   then, once the jobs are done (everything below is synchronous; when a model did not load, the code version is used):
     L.props.get(name)            Group: a clone of the model at true size, standing on y = 0, centred on x and z
     L.props.dress(P)             P (V4Parts or Object.create(L.bldg)) with pallet / bags / jack swapped for the real ones;
                                  give a scene local copy (Object.create(L.bldg)) so other scenes keep theirs
     L.props.pallet(c)            as V4Parts P.pallet (same contract: stack(k), userData.h, kN, bags)
     L.props.bags(c)              as L.bldg.bags; userData.bags = the bag meshes in stacking order
     L.props.jack(c)              as L.sup.jack (group, base, set(h), top()); c.scale (1 = a 0.23 m bottle jack)
     L.props.trestle(h, span)     a timber site trestle (sawhorse), its top at h, span along z
   Models (true size): cement_bag 700 x 462 x 180 (Poly Haven), pallet EUR 1200 x 800 x 144, bottle_jack (body + ram),
   sawhorse 854 x 508 x 827. */
(function (root) {
  'use strict';
  var Lib = (root.V4Lib = root.V4Lib || { parts: [] });
  var base = (function () { var s = document.currentScript; return s && s.src ? s.src.replace(/[^\/]*$/, '') : 'lib/'; })();
  var GL = {}, TPL = {}, LP = null;
  var made = (Lib.propsMade = Lib.propsMade || []);   /* QA: the real props built (fix/qa/u4a-props.mjs checks they rest on what they stand on) */
  function reg(o, n) { o.userData.prop = n; made.push(o); if (made.length > 200) made.shift(); return o; }

  Lib.props = function (L) {
    if (L.props) return L.props;
    var R = L.THREE, Pr = {}; Lib.propsTHREE = R;
    function loaders() {
      if (LP) return LP;
      if (root.V3LoadersFor) return (LP = Promise.resolve(root.V3LoadersFor(R)));
      return (LP = new Promise(function (res, rej) {
        var s = document.createElement('script'); s.src = base + '../../_v3/world/v3loaders.js'; s.async = true;
        s.onload = function () { try { res(root.V3LoadersFor(R)); } catch (e) { rej(e); } }; s.onerror = function () { rej(new Error('props: v3loaders.js did not load')); };
        document.head.appendChild(s); }));
    }
    function load(name) {
      return GL[name] || (GL[name] = loaders().then(function (Ld) { return new Promise(function (res, rej) {
        new Ld.GLTFLoader().load(base + 'models/' + name + '.glb', function (g) {
          g.scene.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true;
            [].concat(o.material).forEach(function (m) { ['map', 'normalMap', 'roughnessMap', 'metalnessMap'].forEach(function (k) { if (m[k]) m[k].anisotropy = 4; }); m.envMapIntensity = 0.6; }); } });
          g.scene.updateMatrixWorld(true); TPL[name] = g.scene; res(g.scene); }, undefined, rej); }); }));
    }
    /* preload; never rejects (a missing model falls back to the code version) */
    Pr.ready = function (names) { return Promise.all(names.map(function (n) { return load(n).catch(function (e) { if (root.console) console.warn('props: ' + n + ' not loaded', e && e.message); }); })); };
    Pr.has = function (n) { return !!TPL[n]; };
    Pr.get = function (n) {
      var t = TPL[n]; if (!t) return null; var o = t.clone(true), g = new R.Group(); g.add(o);
      var b = new R.Box3().setFromObject(o), c = b.getCenter(new R.Vector3()); o.position.set(-c.x, -b.min.y, -c.z); g.name = 'prop:' + n; return g;
    };
    /* the first mesh of a model as one geometry, turned by ry about y and scaled into the box fit [w, h, d], centred on 0 */
    var GC = {};
    function fitted(n, fit, ry) {
      var key = n + fit.join(',') + ry; if (GC[key]) return GC[key];
      var m = null; TPL[n].traverse(function (o) { if (!m && o.isMesh) m = o; });
      var g = m.geometry.clone(); g.applyMatrix4(m.matrixWorld); if (ry) g.rotateY(ry); g.computeBoundingBox();
      var b = g.boundingBox, s = new R.Vector3(), c = new R.Vector3(); b.getSize(s); b.getCenter(c);
      g.translate(-c.x, -c.y, -c.z); g.scale(fit[0] / s.x, fit[1] / s.y, fit[2] / s.z); g.computeBoundingBox(); g.computeBoundingSphere();
      g.userData.cached = true; return (GC[key] = { geometry: g, material: m.material });
    }
    var palletMat = null;
    function pallet() {
      var p = Pr.get('pallet');
      /* a site pallet: weathered, a little greyer than new pine */
      p.traverse(function (o) { if (o.isMesh) { if (!palletMat) { palletMat = [].concat(o.material).map(function (m) { var k = m.clone(); k.color.multiply(new R.Color(0xd8d2c8)); return k; }); }
        o.material = Array.isArray(o.material) ? palletMat : palletMat[0]; } });
      return p;
    }
    var PH = 0.144;   /* EUR pallet height */

    /* as V4Parts P.pallet: 10 layers of 4 bags (600 x 110 x 400 module), one InstancedMesh, stack(k) shows k layers */
    Pr.pallet = function (c, fallback) {
      if (!TPL.pallet || !TPL.cement_bag) return fallback ? fallback(c) : null;
      c = c || {}; var g = new R.Group(), seed = c.seed || 1, n = c.layers || 10, cl = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
      g.add(pallet());
      var F = fitted('cement_bag', [0.6, 0.11, 0.4], Math.PI / 2), y0 = PH, N = n * 4, im = new R.InstancedMesh(F.geometry, F.material, N), B = [];
      im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; g.add(im);
      for (var ly = 0; ly < n; ly++) for (var k = 0; k < 4; k++) B.push({ ly: ly, x: (k % 2 ? 0.298 : -0.298) + Math.sin(ly * 7.3 + k * 2.1 + seed) * 0.01, z: (k < 2 ? -0.198 : 0.198) + Math.cos(ly * 5.1 + k * 3.3 + seed) * 0.008,
        ry: (ly % 2 ? Math.PI : 0) + Math.sin(ly * 3.1 + k) * 0.03, sy: 0.95 + 0.06 * Math.abs(Math.sin(ly * 1.7 + k * 2.9)) });
      var M = new R.Matrix4(), Q = new R.Quaternion(), E = new R.Euler(), P3 = new R.Vector3(), S3 = new R.Vector3();
      g.userData.h = y0 + n * 0.108; g.userData.kN = n * 4 * 50 * 9.81 / 1000; g.userData.bags = im;
      g.stack = function (kk) {
        B.forEach(function (b, i) { var f = cl(kk - b.ly), on = f > 0.01; E.set(0, b.ry, 0); Q.setFromEuler(E);
          /* each bag rests on the one below: its bottom at y0 + ly * 0.108 (scaled about its centre, so the centre is lifted by half its height) */
          P3.set(b.x, y0 + b.ly * 0.108 + 0.055 * b.sy + 0.14 * (1 - f) * (1 - f), b.z); S3.set(on ? 1 : 0, on ? b.sy : 0, on ? 1 : 0); M.compose(P3, Q, S3); im.setMatrixAt(i, M); });
        im.instanceMatrix.needsUpdate = true; L.moved();
      };
      g.stack(n); g.userData.real = true;
      return reg(g, 'pallet');
    };

    /* as L.bldg.bags: n bags (560 x 120 x 380), two a layer on a pallet, crossed a little; userData.bags in order */
    Pr.bags = function (c, fallback) {
      if (!TPL.pallet || !TPL.cement_bag) return fallback ? fallback(c) : null;
      c = c || {}; var g = new R.Group(), n = c.n || 8, F = fitted('cement_bag', [0.58, 0.12, 0.39], Math.PI / 2), list = [];
      g.add(pallet());
      for (var i = 0; i < n; i++) { var ly = Math.floor(i / 2), b = new R.Mesh(F.geometry, F.material); b.castShadow = b.receiveShadow = true;
        b.position.set((i % 2 ? 0.295 : -0.295) + Math.sin(ly * 7 + i) * 0.01, PH + 0.06 + ly * 0.118, Math.cos(ly * 5 + i) * 0.025 + (ly % 2 ? 0.09 : -0.09)); b.rotation.y = (ly % 2 ? Math.PI : 0) + Math.sin(ly * 3 + i) * 0.05; g.add(b); list.push(b); }
      g.userData.bags = list; g.userData.real = true; return reg(g, 'bags');
    };

    /* as L.sup.jack: a red bottle jack (photo textured CC BY model, the rental sticker painted out); the ram rises by h. scale 1: 0.234 m closed */
    Pr.jack = function (c, fallback) {
      if (!TPL.bottle_jack) return fallback ? fallback(c) : null;
      c = c || {}; var s = (c.scale || 1) * 1.04, g = new R.Group(), J = { group: g, base: 0.2 * (c.scale || 1) };
      var o = TPL.bottle_jack.clone(true); o.scale.setScalar(s); g.add(o);
      var ram = o.getObjectByName('ram'), y0 = ram ? ram.position.y : 0;
      J.set = function (h) { if (ram) ram.position.y = y0 + (h || 0) / s; return J; };
      J.top = function () { return 0.234 * (c.scale || 1) + (ram ? (ram.position.y - y0) * s : 0); };
      J.set(0); g.userData.real = true; reg(g, 'jack'); return J;
    };

    /* a timber site trestle: its top bar at h, its length (span) along z */
    Pr.trestle = function (h, span) {
      var t = Pr.get('sawhorse'); if (!t) return null;
      var b = new R.Box3().setFromObject(t), s = b.getSize(new R.Vector3());
      t.scale.set(1, h / s.y, (span || s.z) / s.z); return reg(t, 'trestle');
    };

    /* swap the code props of a parts object for the real ones (a fallback to the code version stays) */
    Pr.dress = function (P) {
      if (P.pallet && P.pallet.length <= 1) { var p0 = P.pallet; P.pallet = function (c) { return Pr.pallet(c, p0); }; }
      if (P.bags) { var b0 = P.bags; P.bags = function (c) { return Pr.bags(c, b0); }; }
      if (P.jack) { var j0 = P.jack; P.jack = function (c) { return Pr.jack(c, j0); }; }
      return P;
    };
    L.props = Pr; return Pr;
  };
})(typeof window !== 'undefined' ? window : globalThis);
