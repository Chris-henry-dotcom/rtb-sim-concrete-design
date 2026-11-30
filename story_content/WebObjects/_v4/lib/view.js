/* BDCBD501 v4 shared visual library, part 3: the VIEWS that show what is inside (L.view).

   Split section (the owner's reference 18): the front half of the concrete slides away, the cage stays where it is,
   the back half shows a calm cut face.
     var s = L.view.split(box3, { parent, axis: 'z', dir: 1, gap, key, seed, cell })
     s.open(0 to 1)   s.deform(fn(x, y, z) -> [dx, dy, dz])   s.plane(lift) (the cut face, for cracks)   s.back  s.front (meshes)
     s.mats (the two halves' concrete materials, for L.force.show)   s.field(fn) (force field on both halves)   s.dispose()
   X ray: the concrete thins to a faint shell, the steel inside stays solid.
     L.view.xray(meshes, a)   a from 0 (solid) to 1 (ghost); meshes whose material comes from L.mat (give the member its own key)
   Dimension line, as on an engineering drawing, beside the member (never a tag on it):
     var d = L.view.dim(stage, { text })   d.set(a, b, off) (Vector3 ends on the member, Vector3 offset to the line)   d.show(0 to 1)   d.text(s)
     Thin dark line with end ticks and two extension lines; its small text sits beside the middle of the line, on the side away
     from the member (the parent group must not be moved: the text is placed in world space).
   The green target: one quiet green skin on the part a practice step changes (the only green in the 3D view).
     var t = L.view.target(w, h, d)   Group: place and scale it over the part; hide it while the test runs.
     var r = L.view.ring(w, h, t)      the same green as a flat band (a cover band on a cut face), in XY facing +z.
   Split section through a cage: pass at = the plane through the front bars' centres (lead review 28 Nov): the kept piece then
   has the member's whole outline, the cage sits inside it with the cover all round, the front bars lie half in the face and
   the stirrup legs stand just in front of it. A cut across (axis 'x') should land on a stirrup so the face shows its loop. */
(function (root) {
  'use strict';
  var P = (root.V4Lib = root.V4Lib || { parts: [] }).parts;
  P.push(function (L, W) {
    var R = W.THREE, Vw = (L.view = {});
    Vw.split = function (box, c) {
      c = c || {}; var axis = c.axis || 'z', ai = { x: 0, y: 1, z: 2 }[axis], dir = c.dir || 1, gap = c.gap == null ? 0.8 : c.gap;
      var at = c.at == null ? (box.min.getComponent(ai) + box.max.getComponent(ai)) / 2 : c.at, g = new R.Group(); (c.parent || L.scene).add(g);
      var mB = L.mat.concrete({ key: (c.key || 'split') + '-b', seed: c.seed }), mF = L.mat.concrete({ key: (c.key || 'split') + '-f', seed: c.seed });
      var cut = L.mat.cutface({ key: c.key || 'split' });
      function half(lo, hi) {
        var mn = box.min.clone(), mx = box.max.clone(); mn.setComponent(ai, lo); mx.setComponent(ai, hi);
        return L.geo.block(mn.x, mx.x, mn.y, mx.y, mn.z, mx.z, { seed: c.seed || 5, cell: c.cell || 0.07 });
      }
      var lo = box.min.getComponent(ai), hi = box.max.getComponent(ai);
      var back = L.mesh(dir > 0 ? half(lo, at - 0.006) : half(at + 0.006, hi), mB), front = L.mesh(dir > 0 ? half(at, hi) : half(lo, at), mF);
      /* the cut face of the back half: a flat sawn face laid on the cut plane, a little inside the member's outline */
      var e = 0.006, mn = box.min.clone().addScalar(0.0015), mx = box.max.clone().addScalar(-0.0015); mn.setComponent(ai, at - (dir > 0 ? e : 0)); mx.setComponent(ai, at + (dir > 0 ? 0 : e));
      var fg = new R.BoxGeometry(mx.x - mn.x, mx.y - mn.y, mx.z - mn.z, axis === 'x' ? 1 : 80, axis === 'y' ? 1 : 10, axis === 'x' ? 80 : 1); fg.translate((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, (mn.z + mx.z) / 2);
      var face = L.mesh(L.geo.keepRest(fg), cut, true); face.visible = false;
      g.add(back, front, face);
      var H = { back: back, front: front, face: face, group: g, mats: [mB, mF, cut], u: 0 };
      H.open = function (u) {
        u = u < 0 ? 0 : u > 1 ? 1 : u; H.u = u; var e2 = u * u * (3 - 2 * u), f = 1 - Math.max(0, (e2 - 0.8) / 0.2); /* the front half is seen sliding away before it fades */
        front.position.setComponent(ai, dir * gap * e2); face.visible = u > 0.001;
        mF.transparent = f < 0.999; mF.opacity = f; mF.depthWrite = f > 0.5; front.visible = f > 0.02; front.castShadow = f > 0.6;
        L.moved(); return H;
      };
      H.deform = function (fn) {
        [back, front, face].forEach(function (m) {
          var p = m.geometry.attributes.position; if (!m.userData.rest0) m.userData.rest0 = Float32Array.from(p.array);
          var r = m.userData.rest0, ox = 0, oy = 0, oz = 0;
          for (var i = 0; i < p.count; i++) { var x = r[3 * i], y = r[3 * i + 1], z = r[3 * i + 2]; if (!fn) { p.setXYZ(i, x, y, z); continue; } var d = fn(x + ox, y + oy, z + oz); p.setXYZ(i, x + d[0], y + d[1], z + d[2]); }
          p.needsUpdate = true; if (m !== face) m.geometry.computeVertexNormals();
        });
        L.moved(); return H;
      };
      H.field = function (fn) { L.force.field(back, fn); L.force.field(front, fn); L.force.field(face, fn); return H; };
      H.plane = function (lift) {
        var o = box.min.clone(); o.setComponent(ai, at + dir * (lift || 0.003));
        var u = new R.Vector3(axis === 'x' ? 0 : 1, 0, axis === 'x' ? 1 : 0), v = new R.Vector3(0, axis === 'y' ? 0 : 1, axis === 'y' ? 1 : 0), n = new R.Vector3(); n.setComponent(ai, dir);
        return { o: o, u: u, v: v, n: n };
      };
      H.dispose = function () { if (g.parent) g.parent.remove(g); [back, front, face].forEach(function (m) { m.geometry.dispose(); }); };
      return H;
    };
    Vw.xray = function (meshes, a) {
      a = a < 0 ? 0 : a > 1 ? 1 : a;
      [].concat(meshes).forEach(function (m) { var mt = m.material, u = mt.userData.u; if (!u || !u.uGhost) return; u.uGhost.value = a; mt.transparent = a > 0.001; mt.depthWrite = a < 0.5; m.castShadow = a < 0.5; m.renderOrder = a > 0.001 ? 5 : 0; });
      L.moved();
    };
    Vw.target = function (w, h, d) {
      var g = new R.Group(), skin = new R.Mesh(new R.BoxGeometry(w, h, d), new R.MeshBasicMaterial({ color: 0x2f9e44, transparent: true, opacity: 0.2, depthWrite: false }));
      var rim = new R.LineSegments(new R.EdgesGeometry(new R.BoxGeometry(w, h, d)), new R.LineBasicMaterial({ color: 0x2f9e44, transparent: true, opacity: 0.85 }));
      skin.renderOrder = 6; g.add(skin, rim); return g;
    };
    /* the green target as a band (for example the cover band on a cut face): outer w x h, band t wide, flat in XY facing +z */
    Vw.ring = function (w, h, t) {
      var hw = w / 2, hh = h / 2, g = new R.Group(), mat = new R.MeshBasicMaterial({ color: 0x2f9e44, transparent: true, opacity: 0.22, depthWrite: false, side: R.DoubleSide });
      /* four bands that do not overlap: bottom and top the full width, the two sides between them */
      [[0, -hh + t / 2, w, t], [0, hh - t / 2, w, t], [-hw + t / 2, 0, t, h - 2 * t], [hw - t / 2, 0, t, h - 2 * t]].forEach(function (b) {
        var m = new R.Mesh(new R.PlaneGeometry(b[2], b[3]), mat); m.position.set(b[0], b[1], 0); m.renderOrder = 6; g.add(m); });
      var pts = [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], ip = [[-hw + t, -hh + t], [hw - t, -hh + t], [hw - t, hh - t], [-hw + t, hh - t]], seg = [];
      [pts, ip].forEach(function (q) { for (var i = 0; i < 4; i++) { var a = q[i], b = q[(i + 1) % 4]; seg.push(a[0], a[1], 0, b[0], b[1], 0); } });
      var lg = new R.BufferGeometry(); lg.setAttribute('position', new R.Float32BufferAttribute(seg, 3));
      var rim = new R.LineSegments(lg, new R.LineBasicMaterial({ color: 0x2f9e44, transparent: true, opacity: 0.85 })); rim.renderOrder = 6; g.add(rim);
      return g;
    };
    Vw.dim = function (stage, c) {
      c = c || {}; var g = new R.BufferGeometry(); g.setAttribute('position', new R.Float32BufferAttribute(new Float32Array(30), 3));
      c.tick = c.tick || 0.012; var mat = new R.LineBasicMaterial({ color: 0x14171b, transparent: true, depthTest: false }), l = new R.LineSegments(g, mat); l.frustumCulled = false; l.renderOrder = 8; l.visible = false;
      (c.parent || L.scene).add(l);
      var lab = stage.label(c.text || '', 'dim'); lab.g = c.parent || null; var D = { line: l, label: lab }, t = new R.Vector3(), n = new R.Vector3(), p0 = new R.Vector3(), p1 = new R.Vector3();
      D.set = function (a, b, off) {
        var p = g.attributes.position, k = c.tick || 0.03; p0.copy(a).add(off); p1.copy(b).add(off); n.copy(off).normalize(); t.subVectors(b, a).normalize();
        var S = function (i, v, w, s) { p.setXYZ(i, v.x + (w ? w.x * s : 0), v.y + (w ? w.y * s : 0), v.z + (w ? w.z * s : 0)); };
        S(0, p0); S(1, p1);                                                     /* the dimension line */
        S(2, a, n, off.length() * 0.2); S(3, p0, n, k * 0.5); S(4, b, n, off.length() * 0.2); S(5, p1, n, k * 0.5);   /* extension lines */
        S(6, p0, t, -k * 0.5); S(7, p0, t, 0); S(8, p1, t, 0); S(9, p1, t, k * 0.5); void t;                            /* the line runs a little past each end */
        p.needsUpdate = true; lab.at((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2); lab.dir = (lab.dir || new R.Vector3()).copy(n); return D;
      };
      D.show = function (a) { a = a === true ? 1 : a === false ? 0 : a; mat.opacity = a; l.visible = a > 0.01; lab.show(a); return D; };
      D.text = function (s) { lab.text(s); return D; };
      return D;
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
