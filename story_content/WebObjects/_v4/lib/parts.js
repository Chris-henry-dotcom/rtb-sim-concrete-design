/* BDCBD501 v4 shared visual library, ADDED part (28 Nov, builder u4a): site parts for the Unit 4 beam scenes.
   Not loaded by the shell: a scene loads it with ctx.script(ctx.base + '../../lib/parts.js') after ctx.lib(), then
   var P = V4Parts(L, S). Nothing in mat.js, force.js, view.js or stage.js is changed by this file.

   P.pier(x, top, { w, seed, key })            Mesh: a cast concrete column head (crisp arrises, board marks), floor to top
   P.bearing('pin' | 'roller', x, y, { z, w }) Group: a steel bearing on a column head, its base at y; userData.h = height.
                                               pin: base plate, saddle, round pin, top saddle. roller: base plate, roller between
                                               keeper bars, top plate. Worn grey paint, bright pin and roller.
   P.pallet({ seed, layers })                  Group: a 1200 x 800 timber pallet of 50 kg cement bags (4 a layer, interlocked),
                                               standing on y = 0, centred on x and z. userData.h = height, userData.kN
   P.beamMesh(x0, x1, y0, h, b, { key, seed }) Mesh of a cast beam along x (its own concrete material, for fields and x ray)
   P.bend(mesh, fn)                            move a mesh's vertices from its rest shape: fn(x, y, z) -> [dx, dy, dz] (null = rest)
   P.diagram({ y0, z, xA, xB, scale, colour, below }) a quiet filled diagram in the plane z (shear or bending under a beam):
       d.set(points [[x, v], ...], reveal x)    the shape (v in kN or kNm, drawn v * scale metres up; below: true draws it down)
       d.show(a)                                0 to 1, fades the fill, its outline and the base line
   P.dashed(points [[x, y, z], ...])          thin dashed dark line segments with l.fade(a) */
(function (root) {
  'use strict';
  root.V4Parts = function (L, S) {
    var R = L.THREE, P = {};
    function V(x, y, z) { return new R.Vector3(x, y, z); }
    function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
    function box(w, h, d, mat, x, y, z, r) { var m = L.mesh(r === 0 ? new R.BoxGeometry(w, h, d) : L.geo.rounded(w, h, d, r == null ? Math.min(w, h, d) * 0.12 : r), mat); m.position.set(x || 0, y || 0, z || 0); return m; }
    function cyl(r, len, mat, seg) { var g = new R.CylinderGeometry(r, r, len, seg || 24); g.rotateX(Math.PI / 2); return L.mesh(g, mat); }

    /* the workshop hall without its far-back things (for scenes that draw diagrams or sags in front of the wall): use with
       L.stage(ctx, { backdrop: 'none' }). Cast floor slab, painted block wall, profiled cladding above, steel portal columns. */
    /* backgrounds round (28 Nov): the modelled hall read as a plain grey box; the scenes now stand in the real warehouse
       photograph of lib/stage.js (L.hallPhoto). zw is kept for the old call sites; hallBox below is the old modelled hall. */
    P.hall = function (zw, c) { return L.hallPhoto ? L.hallPhoto(c) : P.hallBox(zw); };
    P.hallBox = function (zw) {
      var g = new R.Group(), blk = L.mat.block(), cld = L.mat.cladding(), steel = L.mat.paint(0x56605c, { key: 'portal', rough: 0.55 });
      var fl = L.mesh(new R.PlaneGeometry(70, 44).rotateX(-Math.PI / 2), L.mat.floor(), true); fl.position.set(0, 0, 4); g.add(fl);
      function slab(w, y0, y1, d, mat, z) { var gm = new R.BoxGeometry(w, y1 - y0, d); gm.translate(0, (y0 + y1) / 2, 0); var m = L.mesh(gm, mat, true); m.position.set(0, 0, z); g.add(m); }
      slab(70, 0, 3.2, 0.26, blk, zw - 0.13); slab(70, 3.2, 9, 0.12, cld, zw - 0.07); slab(70, 3.18, 3.26, 0.3, steel, zw - 0.13);
      for (var x = -15; x <= 15; x += 6) { var col = L.mesh(L.geo.ibeam(0.254, 0.254, 0.014, 0.009, 8.6), steel, true); col.rotation.x = -Math.PI / 2; col.position.set(x, 0, zw + 0.14); g.add(col); }
      return g;
    };

    /* a plastered block wall along x with a doorway: two wall pieces from x0 to ox0 and ox1 to x1, floor to h, t thick,
       centred on z. The plaster is the workshop's wall picture, warm off white. Returns the Group (userData.pieces). */
    P.wall = function (c) {
      var g = new R.Group(), m = c.mat || L.mat.wall({ key: c.key || 'partition', tint: 0xe4ddd0 }), z = c.z || 0, t = c.t || 0.15, pcs = [];
      [[c.x0, c.ox0], [c.ox1, c.x1]].forEach(function (s, i) { if (s[1] - s[0] < 0.01) return;
        var p = L.mesh(L.geo.block(s[0], s[1], 0, c.h, z - t / 2, z + t / 2, { seed: 60 + i, cell: 0.12, chips: 0.2 }), m); g.add(p); pcs.push(p); });
      g.userData.pieces = pcs; return g;
    };
    /* a steel door set in a doorway: pressed steel frame (head and two jambs), one or two painted leaves on hinges, lever
       handles. x the doorway centre, w and h its clear size, z the wall centre. Returns { group, leaves: [pivot groups],
       head (the frame head mesh: bend it with the beam), y (top of the frame) } */
    P.door = function (c) {
      var g = new R.Group(), fm = L.mat.paint(0x4f5a63, { key: 'dframe', rough: 0.5 }), lm = L.mat.paint(c.colour || 0x7a8790, { key: 'dleaf', rough: 0.45 }), hm = L.mat.bright({ rough: 0.3 });
      var w = c.w, h = c.h, z = c.z || 0, f = 0.05, t = c.t || 0.15, n = c.leaves || 1, D = { group: g, leaves: [] };
      g.position.set(c.x, 0, z);
      D.head = box(w + 2 * f, f, t + 0.01, fm, 0, h + f / 2, 0, 0.004); g.add(D.head);
      [-1, 1].forEach(function (s) { g.add(box(f, h, t + 0.01, fm, s * (w / 2 + f / 2), h / 2, 0, 0.004)); });
      var lw = w / n - 0.004;
      for (var i = 0; i < n; i++) {
        var side = n === 1 ? -1 : (i === 0 ? -1 : 1), pv = new R.Group(); pv.position.set(side * w / 2, 0, t / 2 - 0.03); g.add(pv);
        var leaf = box(lw, h - 0.012, 0.045, lm, -side * lw / 2, (h - 0.012) / 2 + 0.006, 0, 0.004); pv.add(leaf);
        var hx = -side * (lw - 0.08); [0.03, -0.03].forEach(function (dz) { var lv = box(0.14, 0.018, 0.018, hm, hx + side * 0.06, 1.02, dz * 1.1, 0.006); pv.add(lv); var rs = box(0.05, 0.05, 0.008, hm, hx, 1.02, dz * 0.75, 0.003); pv.add(rs); });
        D.leaves.push(pv);
      }
      D.y = h + f; return D;
    };

    P.pier = function (x, top, c) {
      c = c || {}; var w = c.w || 0.3;
      return L.mesh(L.geo.block(x - w / 2, x + w / 2, 0, top, -w / 2, w / 2, { seed: c.seed || 40, cell: 0.08 }), L.mat.concrete({ key: c.key || 'pier', seed: c.seed || 2.4 }));
    };

    P.bearing = function (kind, x, y, c) {
      c = c || {}; var g = new R.Group(), z = c.z || 0, w = c.w || 0.26, paint = L.mat.enamel(0x545b5f, { key: 'bearing', rough: 0.5, scale: 0.45 }), br = L.mat.bright({ rough: 0.35 }), dk = L.mat.dark(), h;
      g.position.set(x, y, z);
      g.add(box(0.3, 0.022, 0.3, paint, 0, 0.011, 0, 0.003));                                   /* base plate on the bedding */
      [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { var b = cyl(0.011, 0.012, dk, 6); b.rotation.set(0, 0, 0); b.geometry.rotateX(-Math.PI / 2); b.position.set(sx * 0.12, 0.028, sz * 0.12); g.add(b); }); });
      if (kind === 'pin') {
        g.add(box(0.2, 0.045, w * 0.9, paint, 0, 0.022 + 0.0225, 0, 0.004));                   /* lower saddle */
        var pin = cyl(0.03, w, L.mat.mill({ key: 'roller', scale: 0.25 }), 28); pin.position.set(0, 0.022 + 0.045 + 0.018, 0); g.add(pin);
        g.add(box(0.2, 0.04, w * 0.9, paint, 0, 0.022 + 0.045 + 0.036 + 0.02, 0, 0.004));       /* upper saddle round the pin */
        [-1, 1].forEach(function (s) { var n = cyl(0.02, 0.012, dk, 6); n.position.set(0, 0.022 + 0.045 + 0.018, s * (w / 2 + 0.006)); g.add(n); });
        h = 0.022 + 0.045 + 0.036 + 0.04;
      } else {
        var rl = cyl(0.035, w * 0.92, L.mat.mill({ key: 'roller', scale: 0.25 }), 28); rl.position.set(0, 0.022 + 0.035, 0); g.add(rl);
        [-1, 1].forEach(function (s) { g.add(box(0.26, 0.016, 0.014, paint, 0, 0.022 + 0.008, s * (w * 0.46 + 0.009), 0.002)); });   /* keeper bars */
        g.add(box(0.24, 0.022, w * 0.92, paint, 0, 0.022 + 0.07 + 0.011, 0, 0.003));              /* top plate */
        h = 0.022 + 0.07 + 0.022;
      }
      g.userData.h = h; return g;
    };

    /* a timber pallet of cement bags: 10 layers of 4 bags (600 x 400 x 110, 50 kg each), every second layer turned */
    P.pallet = function (c) {
      c = c || {}; var g = new R.Group(), wood = L.mat.wood({ key: 'pallet', tint: 0xb39f7d }), bag = L.mat.wall({ key: 'cbag', tint: 0xcdbd9c }), seed = c.seed || 1, n = c.layers || 10;
      /* EUR pallet 1200 x 800 x 144: three bottom boards, nine blocks, three stringer boards, top deck */
      [-0.33, 0, 0.33].forEach(function (z) { g.add(box(1.2, 0.022, 0.1, wood, 0, 0.011, z, 0)); });
      [-0.52, 0, 0.52].forEach(function (x) { [-0.33, 0, 0.33].forEach(function (z) { g.add(box(0.145, 0.078, 0.1, wood, x, 0.022 + 0.039, z, 0)); }); });
      [-0.33, 0, 0.33].forEach(function (z) { g.add(box(1.2, 0.022, 0.1, wood, 0, 0.1 + 0.011, z, 0)); });
      for (var i = 0; i < 7; i++) g.add(box(0.1 + (i % 3 === 0 ? 0.045 : 0), 0.022, 0.8, wood, -0.55 + i * (1.1 / 6), 0.122 + 0.011, 0, 0));
      /* the bags: ONE instanced mesh per pallet (40 bags = one draw call), each bag a little off line and a little slumped */
      var bg = L.geo.keepRest(L.geo.rounded(0.6, 0.11, 0.4, 0.045, 3)), y0 = 0.144, N = n * 4, im = new R.InstancedMesh(bg, bag, N), B = [];
      im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; g.add(im);
      for (var ly = 0; ly < n; ly++) for (var k = 0; k < 4; k++) B.push({ ly: ly, x: (k % 2 ? 0.296 : -0.296) + Math.sin(ly * 7.3 + k * 2.1 + seed) * 0.012, z: (k < 2 ? -0.197 : 0.197) + Math.cos(ly * 5.1 + k * 3.3 + seed) * 0.01,
        ry: Math.sin(ly * 3.1 + k) * 0.03, sy: 0.94 + 0.08 * Math.abs(Math.sin(ly * 1.7 + k * 2.9)) });
      var M = new R.Matrix4(), Q = new R.Quaternion(), E = new R.Euler(), P3 = new R.Vector3(), S3 = new R.Vector3();
      g.userData.h = y0 + n * 0.108; g.userData.kN = n * 4 * 50 * 9.81 / 1000; g.userData.bags = im;
      /* show only the first k layers (a stack that grows); fractional k drops the next layer into place */
      g.stack = function (k) {
        B.forEach(function (b, i) { var f = cl(k - b.ly), on = f > 0.01; E.set(0, b.ry, 0); Q.setFromEuler(E); P3.set(b.x, y0 + 0.055 + b.ly * 0.108 + 0.14 * (1 - f) * (1 - f), b.z); S3.set(on ? 1 : 0, on ? b.sy : 0, on ? 1 : 0); M.compose(P3, Q, S3); im.setMatrixAt(i, M); });
        im.instanceMatrix.needsUpdate = true; L.moved();
      };
      g.stack(n);
      return g;
    };

    P.beamMesh = function (x0, x1, y0, h, b, c) {
      c = c || {}; var m = L.mesh(L.geo.block(x0, x1, y0, y0 + h, -b / 2, b / 2, { seed: c.seed || 7, cell: c.cell || 0.07 }), L.mat.concrete({ key: c.key || 'beam', seed: c.seed || 1.3, boards: 'x' }));
      return m;
    };
    /* fast: keep the normals (a sag of a few cm hardly turns them): saves the normal pass each frame on a slow PC */
    P.bend = function (m, fn, fast) {
      var p = m.geometry.attributes.position; if (!m.userData.rest0) m.userData.rest0 = Float32Array.from(p.array);
      var r = m.userData.rest0;
      for (var i = 0; i < p.count; i++) { var x = r[3 * i], y = r[3 * i + 1], z = r[3 * i + 2]; if (!fn) { p.setXYZ(i, x, y, z); continue; } var d = fn(x, y, z); p.setXYZ(i, x + d[0], y + d[1], z + d[2]); }
      p.needsUpdate = true; if (!fast || !fn) m.geometry.computeVertexNormals(); L.moved(); return m;
    };

    /* A VARIANT of the force field for long members seen from afar (lib/force.js is unchanged): a skin 2 mm outside a box
       member (front, back, top, bottom and ends), coloured slate where squeezed and ochre where pulled, its strength the
       material's own tint mixed at up to 0.22 (lead 07:58Z and 09:50Z: never paint or blue glass; grey concrete first). The texture of the concrete shows through. Lit like the member.
         var f = P.fieldSkin(box3, { nx, ny, nz })   f.set(fn(x, y, z) -> -1..1)   f.show(0..1)   P.bend(f.mesh, fn) follows the member */
    P.fieldSkin = function (bx, c) {
      c = c || {}; var e = 0.002, sx = bx.max.x - bx.min.x + 2 * e, sy = bx.max.y - bx.min.y + 2 * e, sz = bx.max.z - bx.min.z + 2 * e;
      var g = new R.BoxGeometry(sx, sy, sz, c.nx || Math.ceil(sx / 0.06), c.ny || 10, c.nz || 4); g.translate((bx.min.x + bx.max.x) / 2, (bx.min.y + bx.max.y) / 2, (bx.min.z + bx.max.z) / 2);
      var n = g.attributes.position.count, col = new R.BufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('color', col);
      var m = new R.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, roughness: 0.92, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      var mesh = new R.Mesh(g, m); mesh.renderOrder = 4; mesh.visible = false; mesh.castShadow = false; mesh.receiveShadow = true;
      var Sq = L.TONE.squeeze, Pu = L.TONE.pull, F = { mesh: mesh };
      F.set = function (fn) {
        var p = mesh.userData.rest0 ? { getX: function (i) { return mesh.userData.rest0[3 * i]; }, getY: function (i) { return mesh.userData.rest0[3 * i + 1]; }, getZ: function (i) { return mesh.userData.rest0[3 * i + 2]; } } : g.attributes.position;
        for (var i = 0; i < n; i++) { var f = Math.max(-1, Math.min(1, fn(p.getX(i), p.getY(i), p.getZ(i)))), t = f < 0 ? Sq : Pu, a = Math.abs(f); a = a * a * (3 - 2 * a);
          col.setXYZW(i, t.r, t.g, t.b, Math.min(0.22, c.alpha || 0.2) * a); }
        col.needsUpdate = true; L.dirty(); return F;
      };
      F.show = function (a) { a = cl(a); m.opacity = a; mesh.visible = a > 0.01; L.dirty(); return F; };
      return F;
    };

    P.dashed = function (pts, c) {
      c = c || {}; var g = new R.BufferGeometry().setFromPoints(pts.map(function (p) { return V(p[0], p[1], p[2]); }));
      var m = new R.LineDashedMaterial({ color: c.colour || 0x14171b, dashSize: c.dash || 0.05, gapSize: c.gap || 0.035, transparent: true, opacity: 0, depthTest: c.depthTest !== false });
      var l = new R.LineSegments(g, m); l.computeLineDistances(); l.visible = false; l.renderOrder = 8;
      l.fade = function (a) { m.opacity = (c.op || 0.8) * cl(a); l.visible = a > 0.01; return l; }; return l;
    };

    P.diagram = function (c) {
      var N = 420, g = new R.Group(), pos = new Float32Array(N * 2 * 3), ol = new Float32Array(N * 3), sgn = c.below ? -1 : 1;
      var fg = new R.BufferGeometry(); fg.setAttribute('position', new R.BufferAttribute(pos, 3));
      var idx = []; for (var i = 0; i + 1 < N; i++) { var a = 2 * i, b = a + 1, d = a + 2, e = a + 3; idx.push(a, d, b, b, d, e); } fg.setIndex(idx);
      var fm = new R.MeshBasicMaterial({ color: c.colour, transparent: true, opacity: 0, depthWrite: false, side: R.DoubleSide }), fill = new R.Mesh(fg, fm); fill.renderOrder = 6; fill.frustumCulled = false;
      var og = new R.BufferGeometry(); og.setAttribute('position', new R.BufferAttribute(ol, 3)); var om = new R.LineBasicMaterial({ color: 0x1d2126, transparent: true, opacity: 0 }), out = new R.Line(og, om); out.renderOrder = 7; out.frustumCulled = false;
      var bgm = new R.BufferGeometry().setFromPoints([V(c.xA, c.y0, c.z), V(c.xB, c.y0, c.z)]), bm = new R.LineBasicMaterial({ color: 0x1d2126, transparent: true, opacity: 0 }), base = new R.Line(bgm, bm); base.renderOrder = 7;
      g.add(fill, out, base); g.visible = false;
      var D = { group: g };
      D.set = function (pts, reveal) {
        var xr = reveal == null ? Infinity : reveal, q = [];
        for (var k = 0; k < pts.length; k++) {
          var p = pts[k]; if (p[0] <= xr) { q.push(p); continue; }
          if (k > 0 && pts[k - 1][0] < xr) { var p0 = pts[k - 1], f = (xr - p0[0]) / (p[0] - p0[0]); q.push([xr, p0[1] + (p[1] - p0[1]) * f]); } break;
        }
        var n = Math.min(N, q.length);
        for (var j = 0; j < N; j++) {
          var s = q[Math.min(j, n - 1)] || [c.xA, 0], y = c.y0 + sgn * s[1] * c.scale;
          pos[6 * j] = s[0]; pos[6 * j + 1] = c.y0; pos[6 * j + 2] = c.z; pos[6 * j + 3] = s[0]; pos[6 * j + 4] = y; pos[6 * j + 5] = c.z;
          ol[3 * j] = s[0]; ol[3 * j + 1] = y; ol[3 * j + 2] = c.z + 0.001;
        }
        fg.attributes.position.needsUpdate = true; og.attributes.position.needsUpdate = true; og.setDrawRange(0, n); fg.setDrawRange(0, Math.max(0, n - 1) * 6);
        L.dirty(); return D;
      };
      D.show = function (a) { a = cl(a); fm.opacity = (c.op || 0.6) * a; om.opacity = 0.9 * a; bm.opacity = 0.85 * a; g.visible = a > 0.01; L.dirty(); return D; };
      return D;
    };
    return P;
  };
})(typeof window !== 'undefined' ? window : globalThis);
