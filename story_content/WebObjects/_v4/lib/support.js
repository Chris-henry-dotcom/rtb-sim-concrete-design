/* BDCBD501 v4 shared visual library, part 6: SUPPORTS (L.sup). Real steel bearings for a beam on a column head, the moment
   arrow, a bottle jack, and pallets of cement bags as point loads. Made with "Supports" (scene 5); "Support reactions" uses them.
   The bearings follow the v3 loads lab (6AeBzkHLeBG/v3loads.js V2X.bearing, manual image30, images 77 to 82).

   Loading (the shell's library list is fixed, so this file installs itself on the library a scene already has):
     ctx.lib().then(function (L) { return ctx.script('<_v4>/lib/support.js').then(function () { V4Lib.support(L); return L; }); })

   var B = L.sup.bearing('pin' | 'roller', { key })   Group B.group; its origin is the top of the column head, the beam's soffit
     sits at y = L.sup.H. Base plate with anchor bolts on the head; pin: a knuckle between two cheek plates on a steel pin (turns,
     never slides); roller: three bright rollers between two plates (turns and slides).
     B.set(slide, turn)   slide (m, along +x: the upper plate and sole plate move, the rollers roll half as far; a pin ignores it),
                          turn (rad about z: the saddle and sole plate tilt about the pin or the roller line)
     B.top               the Group that moves with the beam (sole plate)
   L.sup.H                height of a bearing, column head to beam soffit (0.24 m)
   var J = L.sup.jack({ handle })   a hydraulic bottle jack (handle: false for one lying on its side) (red painted body, bright ram, pump socket and handle), standing on +y;
                          J.group, J.set(ram m), J.base (0.2 m body height)
   var C = L.sup.curl({ r })  the turning arrow (a moment): a 3/4 ring in the XY plane round the origin with a head, light core and dark
                          edge like L.bldg.arrow; C.set(centre, radius, sign) C.fade(a)
   var P = L.sup.pallet(kN, { seed })   cement bags of 50 kg (0.49 kN) on a timber pallet, 4 bags a layer, at most 14 layers a stack,
                          up to 4 stacks (v3loads stackPlan); P.group, P.height, P.bags
   L.sup.plan(kN)         the stack plan alone (node tests) */
(function (root) {
  'use strict';
  var Lib = (root.V4Lib = root.V4Lib || { parts: [] });
  var BAG_KN = 50 * 9.81 / 1000, PER_LAYER = 4, MAX_LAYERS = 14, LAYER = 0.12, PALLET = 0.14;
  var SPOTS = { 1: [[0, 0]], 2: [[0, 0], [0, -0.85]], 3: [[-0.62, 0], [0.62, 0], [0, -0.85]], 4: [[-0.62, 0], [0.62, 0], [-0.62, -0.85], [0.62, -0.85]] };
  function plan(kN) {
    var bags = kN > 0 ? Math.max(1, Math.round(kN / BAG_KN)) : 0, layers = Math.ceil(bags / PER_LAYER);
    if (!bags) return { bags: 0, stacks: [], height: 0 };
    var n = Math.min(4, Math.ceil(layers / MAX_LAYERS)), per = Math.ceil(bags / n), left = bags, out = [], hi = 0;
    SPOTS[n].forEach(function (s) { var b = Math.min(per, left); left -= b; var l = Math.ceil(b / PER_LAYER); hi = Math.max(hi, l); out.push({ dx: s[0], dz: s[1], bags: b, layers: l }); });
    return { bags: bags, stacks: out, height: PALLET + hi * LAYER };
  }
  Lib.supportPlan = plan;
  Lib.support = function (L) {
    if (L.sup) return L;
    var R = L.THREE, Sp = (L.sup = { H: 0.24, plan: plan });
    var V = function (x, y, z) { return new R.Vector3(x, y, z); };
    /* steel plates with slightly rounded edges (cut and ground plate, never a perfect box) */
    function box(w, h, d, m, x, y, z, g) { var o = L.mesh(L.geo.rounded(w, h, d, Math.min(0.004, h / 3, w / 3, d / 3), 2), m); o.position.set(x, y, z); g.add(o); return o; }
    function cylZ(r, len, m, x, y, g, seg) { var o = L.mesh(new R.CylinderGeometry(r, r, len, seg || 20), m); o.rotation.x = Math.PI / 2; o.position.set(x, y, 0); g.add(o); return o; }

    Sp.bearing = function (kind, c) {
      c = c || {}; var k = c.key || 'brg', pm = L.mat.enamel(0x545b5f, { key: k, rough: 0.5, scale: 0.45 }) /* machine grey enamel, worn where the photo is worn */, br = L.mat.bright({ rough: 0.3 }), dk = L.mat.dark();
      var g = new R.Group(), H = Sp.H, B = { group: g, kind: kind };
      /* base plate on the column head, four anchor bolts with nuts */
      box(0.46, 0.03, 0.40, pm, 0, 0.015, 0, g);
      [[-0.19, -0.16], [0.19, -0.16], [-0.19, 0.16], [0.19, 0.16]].forEach(function (q) {
        var b = L.mesh(new R.CylinderGeometry(0.011, 0.011, 0.05, 8), br); b.position.set(q[0], 0.045, q[1]); g.add(b);
        var n = L.mesh(new R.CylinderGeometry(0.022, 0.022, 0.018, 6), dk); n.position.set(q[0], 0.039, q[1]); g.add(n); });
      var top = new R.Group(); g.add(top); B.top = top;
      if (kind === 'pin') {
        /* lower bracket, two cheek plates, the pin with its end nuts; the knuckle and the saddle turn about the pin */
        box(0.30, 0.04, 0.34, pm, 0, 0.05, 0, g);
        [-0.135, 0.135].forEach(function (z) { box(0.17, 0.10, 0.03, pm, 0, 0.12, z, g); });
        var py = 0.135; cylZ(0.03, 0.34, br, 0, py, g);
        [-0.18, 0.18].forEach(function (z) { var e = L.mesh(new R.CylinderGeometry(0.042, 0.042, 0.02, 6), dk); e.rotation.x = Math.PI / 2; e.position.set(0, py, z); g.add(e); });
        top.position.set(0, py, 0); B.pivot = py;
        cylZ(0.07, 0.22, pm, 0, 0, top); box(0.14, 0.05, 0.22, pm, 0, 0.07 + 0.025 - 0.01, 0, top);
        box(0.34, H - py - 0.085, 0.32, pm, 0, 0.085 + (H - py - 0.085) / 2, 0, top);
      } else {
        /* three bright rollers between a lower and an upper plate, side bars that keep them in line */
        var lo = box(0.42, 0.03, 0.36, pm, 0, 0.045, 0, g); void lo;
        B.rollers = [-0.11, 0, 0.11].map(function (dx) { var r = cylZ(0.048, 0.34, L.mat.mill({ key: 'roller', scale: 0.25 }), dx, 0.108, g, 24); r.userData.x0 = dx; return r; });
        [-0.19, 0.19].forEach(function (z) { box(0.42, 0.022, 0.02, pm, 0, 0.1, z, g); });
        var py2 = 0.156; top.position.set(0, py2, 0); B.pivot = py2;
        box(0.40, 0.035, 0.36, pm, 0, 0.0175, 0, top);
        box(0.34, H - py2 - 0.035, 0.32, pm, 0, 0.035 + (H - py2 - 0.035) / 2, 0, top);
      }
      B.set = function (slide, turn) {
        var s = kind === 'roller' ? slide || 0 : 0; top.position.x = s; top.rotation.z = turn || 0;
        if (B.rollers) B.rollers.forEach(function (r) { r.position.x = r.userData.x0 + s / 2; r.rotation.x = Math.PI / 2; r.rotation.y = -(s / 2) / 0.048; });
        return B;
      };
      return B;
    };

    /* a hydraulic bottle jack: red body, bright ram with a ridged saddle, pump socket and handle */
    Sp.jack = function (c) {
      c = c || {};
      var g = new R.Group(), red = L.mat.paint(0x8c2b22, { key: 'jack', rough: 0.5 }), br = L.mat.bright({ rough: 0.25 }), dk = L.mat.dark(), J = { group: g, base: 0.2 };
      box(0.16, 0.02, 0.13, red, 0, 0.01, 0, g);
      var body = L.mesh(new R.CylinderGeometry(0.048, 0.055, 0.18, 24), red); body.position.y = 0.11; g.add(body);
      var cap = L.mesh(new R.CylinderGeometry(0.036, 0.048, 0.02, 24), red); cap.position.y = 0.21; g.add(cap);
      var sock = L.mesh(new R.CylinderGeometry(0.012, 0.012, 0.06, 10), dk); sock.rotation.z = Math.PI / 2; sock.position.set(0.075, 0.06, 0); g.add(sock);
      if (c.handle !== false) { var hd = L.mesh(new R.CylinderGeometry(0.008, 0.008, 0.42, 8), br); hd.rotation.z = Math.PI / 2 - 0.12; hd.position.set(0.3, 0.085, 0); g.add(hd); }
      var ram = new R.Group(); g.add(ram);
      var rc = L.mesh(new R.CylinderGeometry(0.026, 0.026, 0.12, 20), br); rc.position.y = -0.04; ram.add(rc);
      var sd = L.mesh(new R.CylinderGeometry(0.03, 0.03, 0.014, 20), dk); sd.position.y = 0.027; ram.add(sd);
      J.set = function (h) { ram.position.y = 0.2 + (h || 0); return J; }; J.set(0); J.top = function () { return ram.position.y + 0.034; };
      return J;
    };

    /* the turning arrow: three quarters of a ring with a head, light core and dark edge (as L.bldg.arrow) */
    Sp.curl = function (c) {
      c = c || {}; var r = c.r || 0.012, g = new R.Group(), core = new R.MeshBasicMaterial({ color: 0xf2efe8, transparent: true, toneMapped: false, depthWrite: false }), edge = new R.MeshBasicMaterial({ color: 0x14171b, transparent: true, side: R.BackSide, toneMapped: false, depthWrite: false });
      /* the calm arrow's proportions (lib/force.js): fine edge, modest head */
      var arc = Math.PI * 1.45, tC = new R.Mesh(new R.TorusGeometry(1, r, 8, 48, arc), core), tE = new R.Mesh(new R.TorusGeometry(1, r * 1.7, 8, 48, arc), edge);
      var hl = r * 8, hC = new R.Mesh(new R.ConeGeometry(r * 2.8, hl, 14), core), hE = new R.Mesh(new R.ConeGeometry(r * 3.5, hl + r * 1.4, 14), edge);
      [tC, tE, hC, hE].forEach(function (m) { m.renderOrder = m.material === edge ? 6 : 7; m.castShadow = false; g.add(m); }); g.visible = false;
      var C = { group: g };
      C.set = function (centre, radius, sign) {
        g.position.copy(centre); g.scale.set(1, sign < 0 ? -1 : 1, 1);
        tC.scale.set(radius, radius, 1); tE.scale.set(radius, radius, 1);
        /* the head at the end of the arc, pointing along the turn */
        var a = arc, px = Math.cos(a) * radius, py = Math.sin(a) * radius;
        [hC, hE].forEach(function (h) { h.position.set(px, py, 0); h.rotation.z = a; }); g.visible = core.opacity > 0.01; return C;
      };
      C.fade = function (a) { a = a < 0 ? 0 : a > 1 ? 1 : a; core.opacity = edge.opacity = a; g.visible = a > 0.01; return C; };
      return C;
    };

    /* pallets of cement bags: 50 kg bags (580 x 390 x 120), 4 a layer on a 1200 x 800 pallet */
    var BG = null;
    function bagGeo() {
      if (BG) return BG; var g = new R.BoxGeometry(0.58, 0.12, 0.39, 6, 3, 5), p = g.attributes.position;
      for (var i = 0; i < p.count; i++) { var x = p.getX(i) / 0.29, y = p.getY(i) / 0.06, z = p.getZ(i) / 0.195, f = 1 - 0.1 * y * y;
        p.setXYZ(i, p.getX(i) * f, p.getY(i) * (1 - 0.32 * (x * x * 0.6 + z * z * 0.8)), p.getZ(i) * f); }
      g.computeVertexNormals(); g.userData.cached = true; return (BG = g);
    }
    var BM = null;
    function bagMat() {
      if (BM) return BM;
      var cv = document.createElement('canvas'); cv.width = cv.height = 128; var x = cv.getContext('2d'); x.fillStyle = '#bdb6a6'; x.fillRect(0, 0, 128, 128);
      x.fillStyle = '#56606b'; x.fillRect(0, 50, 128, 18); x.fillStyle = '#8d8778'; for (var i = 0; i < 900; i++) { x.globalAlpha = 0.08; x.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
      var t = new R.CanvasTexture(cv); t.colorSpace = R.SRGBColorSpace; t.anisotropy = 4;
      return (BM = new R.MeshStandardMaterial({ map: t, roughness: 0.95, metalness: 0 }));
    }
    function pallet(g, w, d) {
      var wd = L.mat.wood({ key: 'pal', tint: 0xb69c78 });
      [-1, 0, 1].forEach(function (k) { box(w, 0.1, 0.09, wd, 0, 0.05, k * (d / 2 - 0.045), g); });
      for (var i = 0; i < 5; i++) box(0.12, 0.025, d, wd, -w / 2 + 0.06 + i * (w - 0.12) / 4, 0.1125, 0, g);
    }
    Sp.pallet = function (kN, c) {
      c = c || {}; var pl = plan(kN), g = new R.Group(), seed = c.seed || 7, n = 0, d = new R.Object3D(), col = new R.Color();
      var rnd = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      var im = new R.InstancedMesh(bagGeo(), bagMat(), Math.max(1, pl.bags)); im.castShadow = im.receiveShadow = true;
      pl.stacks.forEach(function (s) {
        var sg = new R.Group(); sg.position.set(s.dx, 0, s.dz); pallet(sg, 1.2, 0.8); g.add(sg);
        for (var b = 0; b < s.bags; b++) {
          var ly = Math.floor(b / PER_LAYER), j = b % PER_LAYER, bx = j < 2 ? -0.3 : 0.3, bz = j % 2 ? 0.2 : -0.2;
          d.position.set(s.dx + bx + (rnd() - 0.5) * 0.025, PALLET + LAYER * (ly + 0.5), s.dz + bz + (rnd() - 0.5) * 0.025);
          d.rotation.set(0, (rnd() - 0.5) * 0.07, 0); d.updateMatrix(); im.setMatrixAt(n, d.matrix); var t = 0.9 + rnd() * 0.14; im.setColorAt(n, col.setRGB(t, t, t)); n++;
        }
      });
      im.count = n; g.add(im);
      return { group: g, height: pl.height, bags: pl.bags, plan: pl, dispose: function () { im.dispose(); } };
    };
    return L;
  };
})(typeof window !== 'undefined' ? window : globalThis);
