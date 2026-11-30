/* BDCBD501 v4 shared visual library, part 7: the SITE round an outdoor scene (L.site). Quiet, far and real:
   - the horizon is a PHOTOGRAPH: Poly Haven's Kloofendal 48d Partly Cloudy (CC0; the same capture as the sky light
     lib/tex/sky.hdr, so the clouds and the sun in view agree with the light and the shadows): grassy hills, trees and
     houses on rising ground beyond the site. Its band near the horizon is kept at full resolution in four tiles
     (lib/tex/hz0..3.jpg, 2048 x 1138 each), the sky above in one small tile (hzcap.jpg); drawn first, always round the camera.
     The photo is lifted 4 degrees so its tree line stands above the hoarding (the site sits in a hollow below the hills).
   - a site hoarding of galvanised corrugated sheets (photo texture lib/tex/hoard_d.jpg = corr_d.jpg lightened, corr_n.jpg) on sawn timber posts and rails inside (wood.jpg),
     set into the ground, a gate gap on the front side;
   - two heaps waiting inside the hoarding, loose soil and gravel, with the realism library's photo soils (W.heap), sunk a
     little into the ground so they rest on it (no float, no flicker at their edge);
   - outside the hoarding a 9 m strip of dry veld grass with rocks (Poly Haven aerial_grass_rock) fading into the photo,
     so the land falls away to the town in the valley; no flat plain to the horizon, no fog.
   No boxes for buildings, no modelled trees. Static, casts no shadows; few draw calls (one per tile, two for the hoarding).
   Made with "Column" (scene 15, track u4b) for Column and Isolated footing; Slab uses it too.

   Loading (the shell's library list is fixed, so this file installs itself on the library a scene already has):
     ctx.lib().then(function (L) { return ctx.script('lib/site.js').then(function () { V4Lib.site(L); return L; }); })
   var C = L.site.context(S, { r: 24, gate: 'front', heaps: [[x, z], ...] | false })   C.group (already in S.scene)   C.dispose()
     r: half size of the hoarding square (m, default 24); the ground near the work is the scene's own (L.bldg.ground). */
(function (root) {
  'use strict';
  var Lib = (root.V4Lib = root.V4Lib || { parts: [] });
  var BASE = (function () { var s = root.document && root.document.currentScript; return s && s.src ? s.src.replace(/[^\/]*$/, '') : 'lib/'; })();
  Lib.site = function (L) {
    if (L.site) return L;
    var W = L.W, R = L.THREE, Si = (L.site = {});
    function V(x, y, z) { return new R.Vector3(x, y, z); }
    var rng = W.rng ? W.rng(41) : Math.random;
    var SUNF = 304 / 512, LIFT = 4, D2R = Math.PI / 180; /* the sun's column in the capture (sky.hdr); the lift of the photo */
    function tex(name, srgb, rep, done) {
      var t = new R.TextureLoader().load(BASE + 'tex/' + name + '.jpg', function () { if (done) done(t); if (L.dirty) L.dirty(); });
      if (srgb) t.colorSpace = R.SRGBColorSpace;
      if (rep) { t.wrapS = t.wrapT = R.RepeatWrapping; t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; }
      return t;
    }
    /* the horizon photograph alone, into group g (also used by lib/bldg.js L.bldg.site); scene: to find the stage's sun */
    Si.horizon = function (g, scene, keep) {
      keep = keep || function () {};
      var sun = null; if (scene) scene.traverse(function (o) { if (!sun && o.isDirectionalLight) sun = o; });
      var sp = sun ? sun.position.clone().normalize() : V(-0.52, 0.86, 0.62).normalize();
      var fs = Math.round((Math.atan2(sp.z, sp.x) / (2 * Math.PI) + 0.5) * 512) / 512; /* where the stage turned the sky's sun */
      function shell(f0, f1, lat0, lat1, nu, nv, under) { /* image columns f0..f1 (fractions), mesh latitudes lat0..lat1 (deg) */
        var pos = [], uv = [], idx = [], RR = 240, lats = [];
        if (under) lats.push(-89, -60, -42); /* below the picture: its bottom row drawn on down (never seen through the ground) */
        for (var j0 = 0; j0 <= nv; j0++) lats.push(lat0 + (lat1 - lat0) * j0 / nv);
        nv = lats.length - 1;
        for (var j = 0; j <= nv; j++) for (var i = 0; i <= nu; i++) {
          var f = f0 + (f1 - f0) * i / nu, a = 2 * Math.PI * (f + fs - SUNF - 0.5), e = lats[j] * D2R;
          pos.push(RR * Math.cos(e) * Math.cos(a), RR * Math.sin(e), RR * Math.cos(e) * Math.sin(a)); uv.push(i / nu, Math.max(0.002, (lats[j] - lat0) / (lat1 - lat0)));
        }
        for (var j2 = 0; j2 < nv; j2++) for (var i2 = 0; i2 < nu; i2++) { var k = j2 * (nu + 1) + i2; idx.push(k, k + nu + 1, k + 1, k + 1, k + nu + 1, k + nu + 2); }
        var gm = new R.BufferGeometry(); gm.setAttribute('position', new R.Float32BufferAttribute(pos, 3)); gm.setAttribute('uv', new R.Float32BufferAttribute(uv, 2)); gm.setIndex(idx);
        return gm;
      }
      /* the photo follows the camera, and darkens with the stage's sky (a scene's day and night: Loads dims backgroundIntensity) */
      function follow(rnd, sc, cam, geo, mat) { this.position.copy(cam.position); this.updateMatrixWorld();
        var k = sc && sc.environment && sc.backgroundIntensity < 0.9 ? sc.backgroundIntensity / 0.9 : 1; if (mat && mat.color) mat.color.setScalar(0.949 * k); }
      function photo(name, gm) {
        var t = tex(name, true); t.generateMipmaps = false; t.minFilter = R.LinearFilter; t.wrapS = t.wrapT = R.ClampToEdgeWrapping;
        var m = new R.MeshBasicMaterial({ map: t, fog: false, depthWrite: false, depthTest: false, side: R.DoubleSide, toneMapped: false, color: 0xf2f2f2 });
        var me = new R.Mesh(gm, m); me.renderOrder = -1000; me.frustumCulled = false; me.onBeforeRender = follow; g.add(me);
        keep(m, [t], gm); return me;
      }
      /* the band: photo latitudes +30 to -32 degrees, lifted */
      var low = L.quality && L.quality.tier === 'low'; /* a weak PC: half size tiles (1024 x 706, about 12 MB on the GPU instead of 46) */
      for (var ti = 0; ti < 4; ti++) photo((low ? 'hzl' : 'hz') + ti, shell(ti / 4, (ti + 1) / 4, -32 + LIFT, 30 + LIFT, 24, 16, true));
      photo('hzcap', shell(0, 1, 30 + LIFT, 90, 64, 8)); /* the sky above: photo latitudes +30 to +86 */

      return g;
    };
    Si.context = function (S, c) {
      c = c || {}; var r = c.r || 24, g = new R.Group(), mats = [], texs = [], geos = [];
      function keep(m, t, gg) { if (m) mats.push(m); if (t) texs.push.apply(texs, t); if (gg) geos.push(gg); }

      Si.horizon(g, S.scene, keep);

      /* ---- outside the hoarding: a strip of dry veld (photo texture) 9 m wide that fades out into the photo, so beyond the
         hoarding the land falls away to the town in the valley (the site stands on a hilltop); no flat plain to the horizon ---- */
      var AW = 9, ap = [], au = [], ac = [], ai = [];
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (s) {
        var b = ap.length / 3;
        [[r - 1, 1], [r + 2.5, 1], [r + AW, 0]].forEach(function (ring) { var d = ring[0];
          [-1, 1].forEach(function (e) { var x = s[0] ? s[0] * d : e * d, z = s[1] ? s[1] * d : e * d; if (!s[0]) x = e * d * s[1]; else z = -e * d * s[0];
            ap.push(x, -0.04, z); au.push(x / 7, z / 7); ac.push(1, 1, 1, ring[1]); }); });
        ai.push(b, b + 2, b + 1, b + 1, b + 2, b + 3, b + 2, b + 4, b + 3, b + 3, b + 4, b + 5);
      });
      var apr = new R.BufferGeometry(); apr.setAttribute('position', new R.Float32BufferAttribute(ap, 3)); apr.setAttribute('uv', new R.Float32BufferAttribute(au, 2));
      apr.setAttribute('color', new R.Float32BufferAttribute(ac, 4)); apr.setIndex(ai); apr.computeVertexNormals();
      var veld = new R.MeshStandardMaterial({ map: tex('veld_d', true, [1, 1]), vertexColors: true, transparent: true, depthWrite: false, side: R.DoubleSide, roughness: 1, metalness: 0 }); keep(veld, [veld.map]);
      var am = new R.Mesh(apr, veld); am.renderOrder = -10; g.add(am); keep(null, null, apr);

      /* ---- the hoarding: corrugated steel sheets 2.4 m high on timber posts every 2.4 m, a gate gap on the front side ---- */
      var M4 = new R.Matrix4(), Q = new R.Quaternion(), Y = V(0, 1, 0), ONE = V(1, 1, 1);
      function inst(geo, mat, list) { var im = new R.InstancedMesh(geo, mat, list.length); list.forEach(function (t, i) { Q.setFromAxisAngle(Y, t[3] || 0); M4.compose(V(t[0], t[1], t[2]), Q, ONE); im.setMatrixAt(i, M4); }); im.instanceMatrix.needsUpdate = true; g.add(im); keep(null, null, geo); return im; }
      var H = 2.4, n = Math.round(2 * r / 2.4), pw = 2 * r / n, pan = [], pos = [], rail = [];
      var sheet = new R.MeshStandardMaterial({ map: tex('hoard_d', true, [pw / 2, H / 2]), normalMap: tex('corr_n', false, [pw / 2, H / 2]), color: 0xc9cdcb, roughness: 0.58, metalness: 0.15 });
      var wood = new R.MeshStandardMaterial({ map: tex('wood', true, [0.15, 1.2]), color: 0xb8a68a, roughness: 0.9 });
      keep(sheet, [sheet.map, sheet.normalMap]); keep(wood, [wood.map]);
      [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (s, si) {
        for (var i = 0; i < n; i++) {
          var u = -r + (i + 0.5) * pw, gate = c.gate !== false && si === 0 && Math.abs(u - 6) < 3; if (gate) continue;
          var x = s[0] ? s[0] * r : u, z = s[1] ? s[1] * r : u, ry = s[0] ? Math.PI / 2 : 0;
          pan.push([x, H / 2 - 0.03 + (rng() - 0.5) * 0.02, z, ry + (rng() - 0.5) * 0.01]); /* the sheets stand 2 to 4 cm in the ground */
          pos.push(s[0] ? [x - s[0] * 0.06, 0, u - pw / 2, ry] : [u - pw / 2, 0, z - s[1] * 0.06, ry]); /* posts on the inside, at the joints */
          [0.35, 1.95].forEach(function (yy) { rail.push(s[0] ? [x - s[0] * 0.035, yy, u, ry] : [u, yy, z - s[1] * 0.035, ry]); });
        }
      });
      var shm = inst(new R.BoxGeometry(pw - 0.01, H, 0.012), sheet, pan), tone = new R.Color();
      for (var k3 = 0; k3 < pan.length; k3++) { var v3 = 0.86 + rng() * 0.16; shm.setColorAt(k3, tone.setRGB(v3, v3, v3 * (0.98 + rng() * 0.03))); } /* sheets of different age */
      shm.instanceColor.needsUpdate = true;
      var pg = new R.BoxGeometry(0.1, H - 0.05, 0.1); pg.translate(0, (H - 0.05) / 2 - 0.05, 0); inst(pg, wood, pos); /* posts set 5 cm into the ground */
      inst(new R.BoxGeometry(pw, 0.1, 0.05), wood, rail); /* two rails a panel */

      /* ---- heaps waiting on site: loose soil and gravel (photo soils), sunk 3 cm so they rest on the ground ---- */
      var hp = c.heaps === false ? [] : (c.heaps || [[-15, -17], [17, -19]]);
      hp.forEach(function (p, i) {
        var w = 5.2 - i * 0.8, d = 4.2 - i * 0.6, hg = W.heap({ x0: p[0] - w / 2, x1: p[0] + w / 2, z0: p[1] - d / 2, z1: p[1] + d / 2, y0: -0.03, h: 1.5 - i * 0.35, slope: 'heap', seed: 21 + i * 7, cell: 0.14 });
        var hm = new R.Mesh(hg, W.mat.soil(i % 2 ? 'gravel' : 'fill')); hm.rotation.y = (i ? -0.35 : 0.25); hm.position.set(0, 0, 0); g.add(hm); keep(null, null, hg);
        /* rotate about the heap's own centre */
        hg.translate(-p[0], 0, -p[1]); hm.position.set(p[0], 0, p[1]);
      });

      g.traverse(function (o) { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } });
      S.scene.add(g);
      return { group: g, dispose: function () { if (g.parent) g.parent.remove(g); mats.forEach(function (m) { m.dispose(); }); texs.forEach(function (t) { t.dispose(); }); geos.forEach(function (x) { x.dispose(); }); } };
    };
    return L;
  };
})(typeof window !== 'undefined' ? window : globalThis);
