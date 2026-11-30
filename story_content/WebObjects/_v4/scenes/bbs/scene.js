/* BDCBD501 v4, Unit 1, scene "Bar bending schedule" (manual Topic 1.3, T L1089-L1149; beam example T L1332-L1388, image53;
   column example T L1390-L1428, image57; storyboard fix/v4/STORYBOARD.md, scene 2). Made visible: the straight length hidden
   in a bent bar. The cages lie on timber site trestles (lib/props.js) in the workshop's steel corner, a bending bench in front.
   3 steps (texts in ../../course.js):
   1 watch: bottom bar B1 lifts out of the beam cage, lies on the bench, its legs unbend (constant length), a tape runs along
     it (3920 mm while it runs), its row fills on the card
   2 practice: one stirrup lies on the bench; the learner fills its row (size, number, length). Touching Length straightens it
     and runs the tape to the chosen length; touching Number counts the stirrups along the cage. Check shows the first wrong
     cell in the 3D: a bar of the wrong size beside the real one; a stirrup left out or one too many; a bar cut too short
     (no hooks) or too long (steel wasted)
   3 practice: the column cage of image57 and its two rows; tap the row that does not match the cage, Check
   Numbers: rules.js on calc.js (fix/designlab/calc.mjs), tested by fix/v4/bbs.test.mjs. Bent bars: lib/bend.js.
   Every watch step is a pure function of its own time (QA: window.__v4scene.at(step, seconds)). Voice: narr/lines.txt. */
(function () {
  'use strict';
  var ID = 'bar-bending-schedule', V4 = window.V4, X = null, XB = null, XC = null;
  var L, R, W, S, ctx, G = [], cues = {};
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    s1: 'Lift out one bar and straighten it. Its full length goes in the schedule.',
    s2: 'Now the stirrups. Fill the row: size, number and cut length.',
    s3: 'One row does not match the cage. Find it.'
  };
  var MM = 0.001, Y0 = 0.80, ZC = -0.5, BENCH = { x: 0, z: 0.45, w: 4.4, d: 0.8, h: 0.85 };

  /* ---------- helpers ---------- */
  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : LINES[key].length * 0.062; }
  function wt(key, tok, dflt) { var c = cues[key]; if (!c || !c.tokens) return dflt; for (var i = 0; i < c.tokens.length; i++) if (c.tokens[i].toLowerCase() === tok) return c.times[i][0] + 0.1; return dflt; }
  function box(w, h, d, mat, x, y, z, g, noCast) { var m = L.mesh(new R.BoxGeometry(w, h, d), mat, noCast); m.position.set(x, y, z); if (g) g.add(m); return m; }
  function cyl(r, h, mat, seg) { return L.mesh(new R.CylinderGeometry(r, r, h, seg || 16), mat); }
  /* a basis as a quaternion: where the local X, Y, Z axes go */
  function basis(ax, ay, az) { return new R.Quaternion().setFromRotationMatrix(new R.Matrix4().makeBasis(V(ax[0], ax[1], ax[2]), V(ay[0], ay[1], ay[2]), V(az[0], az[1], az[2]))); }
  var Q = {};

  /* ---------- the yard: steel trestles, the bending bench, the tape ---------- */
  /* builder's steel trestle: a painted box section on top (across the cage), splayed legs, a brace */
  function trestle(g, x, h, span, z) {
    var rt = L.props && L.props.trestle(h, span); if (rt) { rt.position.set(x, 0, z || 0); g.add(rt); return rt; } /* the real timber trestle (lib/props.js) */
    var pm = L.mat.paint(0x7b8286, { key: 'trestle', rough: 0.62 }), t = new R.Group(); t.position.set(x, 0, z || 0); g.add(t);
    box(0.08, 0.06, span, pm, 0, h - 0.03, 0, t);
    [-1, 1].forEach(function (sz) { [-1, 1].forEach(function (sx) {
      var leg = L.mesh(new R.BoxGeometry(0.04, h * 1.04, 0.04), pm); leg.position.set(sx * 0.12, h / 2 - 0.02, sz * (span / 2 - 0.08)); leg.rotation.z = -sx * 0.2; t.add(leg); });
      box(0.3, 0.035, 0.035, pm, 0, 0.28, sz * (span / 2 - 0.08), t);
      var ft = box(0.42, 0.006, 0.07, L.mat.dark(), 0, 0.003, sz * (span / 2 - 0.08), t); void ft; });
    return t;
  }
  /* the bending bench: a steel table with a thick mill scaled top plate, a pin plate with bending pins at its right end, the
     bending key lying beside it */
  function bench(g) {
    var B = BENCH, top = L.mat.sheet({ key: 'benchtop', scale: 4.2, seed: 2 }), fr = L.mat.rust({ key: 'benchframe', seed: 3, scale: 0.5 }), dk = L.mat.dark();
    var b = new R.Group(); b.position.set(B.x, 0, B.z); g.add(b);
    /* a site bending bench as welded up from stock: a 12 mm plate top on 75 x 75 x 8 angle rails, angle legs with foot plates,
       angle braces low down; hot rolled steel with its mill scale and rust (lib rust picture), the top a worn photographed plate */
    var T = 0.012, A = 0.075, t = 0.008;
    box(B.w, T, B.d, top, 0, B.h - T / 2, 0, b);
    function angle(len, x, y, z, ax, flip, par) { /* an L section along ax ('x' or 'z'), outer corner at (x, y, z), legs down and outward */
      var h = L.mesh(L.geo.rounded(ax === 'x' ? len : t, A, ax === 'x' ? t : len, 0.0025, 2), fr), v = L.mesh(L.geo.rounded(ax === 'x' ? len : A, t, ax === 'x' ? A : len, 0.0025, 2), fr);
      var s = flip ? -1 : 1; h.position.set(x + (ax === 'z' ? s * t / 2 : 0), y - A / 2, z + (ax === 'x' ? s * t / 2 : 0)); v.position.set(x + (ax === 'z' ? s * A / 2 : 0), y - t / 2, z + (ax === 'x' ? s * A / 2 : 0)); (par || b).add(h, v);
    }
    var hy = B.h - T; angle(B.w, 0, hy, B.d / 2, 'x', true); angle(B.w, 0, hy, -B.d / 2, 'x', false);
    [-1, 0, 1].forEach(function (i) {
      var lx = i * (B.w / 2 - 0.06);
      [-1, 1].forEach(function (sz) {
        var lz = sz * (B.d / 2 - A / 2 - 0.004);
        var l1 = L.mesh(L.geo.rounded(A, hy - 0.01, t, 0.0025, 2), fr), l2 = L.mesh(L.geo.rounded(t, hy - 0.01, A, 0.0025, 2), fr);
        l1.position.set(lx, (hy - 0.01) / 2 + 0.01, lz + sz * (A / 2 - t / 2)); l2.position.set(lx - A / 2 + t / 2, (hy - 0.01) / 2 + 0.01, lz); b.add(l1, l2);
        b.add(box(0.12, 0.01, 0.12, fr, lx, 0.005, lz));                                                   /* foot plate */
        b.add(L.mesh(L.geo.weld([V(lx - A / 2, 0.012, lz - A / 2), V(lx + A / 2, 0.012, lz - A / 2)], 0.003), dk, true));
      });
      angle(B.d - 0.02, lx - A / 2, 0.2, 0, 'z', false);                                                    /* low cross brace */
    });
    angle(B.w - 0.1, 0, 0.2, -B.d / 2 + A + 0.004, 'x', false);                                              /* low rail at the back */
    /* pin plate and pins (bend round the centre pin, the side pins hold the bar), welded on the top */
    var px = B.w / 2 - 0.38; box(0.24, 0.012, 0.2, L.mat.rust({ key: 'pinplate', scale: 0.35, seed: 5 }), px, B.h + 0.006, -0.12, b);
    [[0, 0, 0.022], [0.07, 0, 0.012], [-0.07, 0.05, 0.012]].forEach(function (p) { var c = cyl(p[2], 0.04, L.mat.mill({ key: 'pin', scale: 0.2 }), 16); c.position.set(px + p[0], B.h + 0.016 + 0.02, -0.12 + p[1]); b.add(c); });
    return b;
  }
  /* a steel tape: case at the moving end, the blade back to the hook */
  function tape(g) {
    var o = { g: new R.Group() }, cm = L.mat.paint(0x2c3036, { key: 'tape', rough: 0.5 }), bm = L.mat.paint(0xb3963f, { key: 'blade', rough: 0.45 });
    o.case = L.mesh(L.geo.rounded(0.075, 0.075, 0.034, 0.012), cm); o.g.add(o.case);
    /* the real tape (Poly Haven measuring_tape_01, CC0, brand label painted out, wrist strap cut off): its blade slot faces back along the blade */
    var mt = L.props && L.props.has('measuring_tape') && L.props.get('measuring_tape');
    if (mt) { o.g.remove(o.case); o.case = new R.Group(); mt.rotation.y = -Math.PI / 2; mt.position.y = -0.032; o.case.add(mt); o.g.add(o.case); }
    /* the blade: muted yellow with black marks every 10 mm, longer every 50 and 100 (a canvas picture repeated every 100 mm) */
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 32; var x2 = cv.getContext('2d'); x2.fillStyle = '#b8a046'; x2.fillRect(0, 0, 512, 32); x2.fillStyle = '#1b1b1b';
    for (var i = 0; i < 10; i++) { var hh = i === 0 ? 22 : i === 5 ? 15 : 9; x2.fillRect(i * 51.2, 0, 3, hh); }
    var tt = new R.CanvasTexture(cv); tt.wrapS = R.RepeatWrapping; tt.colorSpace = R.SRGBColorSpace; tt.anisotropy = 4;
    var bm2 = new R.MeshStandardMaterial({ map: tt, roughness: 0.45, metalness: 0.2 }); void bm;
    var bg = new R.BoxGeometry(1, 0.0012, 0.019).translate(0.5, 0, 0); o.blade = L.mesh(bg, bm2, true); o.g.add(o.blade); o.tex = tt;
    o.hook = L.mesh(new R.BoxGeometry(0.004, 0.016, 0.019), L.mat.dark(), true); o.g.add(o.hook);
    o.lab = S.label('', 'dim'); o.lab.g = g; g.add(o.g); o.g.visible = false;
    /* run from a (hook) along dir for len m; the label reads what has run */
    o.set = function (a, dir, len, shown, show) {
      o.g.visible = show > 0.01; o.lab.show(show > 0.01 ? show : 0); if (!o.g.visible) return;
      var q = new R.Quaternion().setFromUnitVectors(V(1, 0, 0), dir); o.blade.quaternion.copy(q); o.hook.quaternion.copy(q); o.case.quaternion.copy(q);
      o.hook.position.copy(a).addScaledVector(dir, -0.002); o.blade.position.copy(a); o.blade.scale.x = Math.max(0.001, len); o.tex.repeat.x = Math.max(0.01, len) / 0.1;
      o.case.position.copy(a).addScaledVector(dir, len + 0.038); o.case.position.y += 0.03;
      var e = a.clone().addScaledVector(dir, len + 0.04); e.y += 0.075; o.lab.at(e.x, e.y, e.z).text(Math.round(shown) + ' mm');
    };
    return o;
  }

  /* ---------- the beam cage of image53, lying on two trestles ---------- */
  var CG = {}; /* shared stirrup geometry (8 mm, 220 x 520, 1528), baked upright in the YZ plane; 'col' is lighter (68 of them) */
  function linkShape(dia, cut) { return L.bend.shapes.link(dia, XB.Bw * MM, XB.A * MM, cut * MM); }
  function linkGeo(tag) {
    tag = tag || 'beam'; if (CG[tag]) return CG[tag]; var sh = linkShape(8, XB.linkCut().L_mm), g = L.bend.geometry(8, sh, { anchor: sh.bottom, perM: tag === 'col' ? [16, 30, 55] : null });
    g.applyMatrix4(new R.Matrix4().makeBasis(V(0, 0, 1), V(0, -1, 0), V(1, 0, 0))); g.computeBoundingSphere(); g.userData.cached = true; return (CG[tag] = g);
  }
  function beamCage(g, key) {
    var k = { group: new R.Group(), links: [], xs: [] }; g.add(k.group); k.group.position.z = ZC; /* the cage lies behind the bench */
    var run = XB.run() * MM, half = run / 2, n = XB.links().n, ml = L.mat.rust({ key: key + 'l', seed: 5 }), d = 0.008, bar = 0.010;
    k.yb = Y0 + d + bar / 2; k.zb = XB.Bw * MM / 2 - d - bar / 2; k.yt = Y0 + XB.A * MM - d - bar / 2; k.zt = k.zb - 0.012;
    /* 16 stirrups, evenly over the bars (first and last a little in from the bar ends, clear of the legs' bends) */
    var inset = 0.03; k.inset = inset;
    k.inst = new R.InstancedMesh(linkGeo(), ml, n + 1); k.inst.castShadow = true; k.inst.receiveShadow = true; k.group.add(k.inst);
    var m4 = new R.Matrix4(), white = new R.Color(1, 1, 1);
    for (var i = 0; i < n; i++) { var x = -half + inset + i * (run - 2 * inset) / (n - 1); k.xs.push(x); m4.makeTranslation(x, Y0 + d / 2, 0); k.inst.setMatrixAt(i, m4); k.inst.setColorAt(i, white); }
    k.step = (run - 2 * inset) / (n - 1);
    m4.makeTranslation(k.xs[n - 1] + k.step, Y0 + d / 2, 0); k.inst.setMatrixAt(n, m4); k.inst.setColorAt(n, white); k.inst.count = n; k.n = n;
    /* bottom bars B1 (legs up) and top bars (straight) */
    k.bot = [-1, 1].map(function (sz) { var b = L.bend.bar(10, L.bend.shapes.legs(10, run, XB.b1() * MM), { key: key + 'b' + sz }); b.mesh.position.set(0, k.yb, sz * k.zb); k.group.add(b.mesh); return b; });
    k.top = [-1, 1].map(function (sz) { var t = L.geo.rebar(V(-half, k.yt, sz * k.zt), V(half, k.yt, sz * k.zt), 10, { material: L.mat.rust({ key: key + 't', seed: 3 }) }); k.group.add(t); return t; });
    var tp = []; k.xs.forEach(function (x) { [-1, 1].forEach(function (sz) { tp.push(V(x, k.yb, sz * k.zb), V(x, k.yt, sz * (k.zt + 0.004))); }); });
    k.ties = L.geo.ties(tp, 0.006); k.group.add(k.ties);
    k.color = function (i, c) { k.inst.setColorAt(i, c); k.inst.instanceColor.needsUpdate = true; };
    return k;
  }
  function yard(g, k) {
    /* each trestle stands under a stirrup: the stirrups' bottom legs are the cage's lowest steel, so the cage rests on the
       trestles' top bars there (no gap, nothing floating) */
    var span = 0.9; [-0.95, 0.95].forEach(function (x) { var best = x; if (k) k.xs.forEach(function (xs) { if (Math.abs(xs - x) < Math.abs(best - x) || best === x) best = xs; }); trestle(g, best, Y0, span, ZC); }); bench(g);
  }

  /* =====================================================================================================
     STEP 1: one bottom bar lifts out, lies on the bench, unbends at constant length, the tape runs, the row fills
     ===================================================================================================== */
  function build1(g) {
    var o = {}; o.k = beamCage(g, 's1'); yard(g, o.k);
    o.bar = o.k.bot[1]; o.tape = tape(g);
    o.T = Math.max(12.5, dur('s1') + 6.5);
    o.tLift = Math.max(0.7, wt('s1', 'lift', 0.3) + 0.4); o.tStr = Math.max(o.tLift + 2.4, wt('s1', 'straighten', 1.5) + 0.3);
    o.tTape = Math.max(o.tStr + 2.6, wt('s1', 'full', 3.0)); o.tRow = Math.max(o.tTape + 2.6, wt('s1', 'schedule', 4.2));
    Q.cage = new R.Quaternion(); Q.flat = new R.Quaternion().setFromAxisAngle(V(1, 0, 0), -Math.PI / 2);
    return o;
  }
  var PB = null, PQ = null;
  function apply1(t, o) {
    var tl = o.tLift, ts = o.tStr, tt = o.tTape, tr = o.tRow, T = o.T; if (!PB) { PB = V(0, 0, 0); PQ = new R.Quaternion(); }
    var L1 = o.bar.length, run1 = sm(t, tt, tt + 2.2), zB0 = BENCH.z + BENCH.d / 2 - 0.12;
    /* camera (small visual points, 28 Nov): from the lift on, one still three quarter view from slightly above that frames the
       whole bar (3.92 m straight) on the bench with the bench's front edge and the cage behind; the tape runs inside it */
    var BV = { p: [2.4, 2.45, zB0 + 4.4], q: [0, 0.95, zB0 - 0.5] };
    S.path([{ t: 0, p: [1.6, 2.3, zB0 + 3.3], q: [0, 0.98, -0.3] }, { t: tl + 2.4, p: BV.p, q: BV.q, mv: 2.4 }], t); /* opens on the cage and the bench edge, eases out to BV and holds to the end */
    /* lift: up out of the cage, over, down onto the front of the bench, turning to lie flat with its legs back */
    var a = sm(t, tl, tl + 2.2), up = Math.sin(Math.PI * a) * 0.28, zB = zB0; /* forward out of the cage toward the bench, so it reads apart from the cage */
    PB.set(0, (1 - a) * o.k.yb + a * (BENCH.h + 0.005) + up, (1 - a) * o.k.zb + a * (zB - ZC)); o.bar.mesh.position.copy(PB);
    PQ.copy(Q.cage).slerp(Q.flat, sm(t, tl + 0.3, tl + 1.9)); o.bar.mesh.quaternion.copy(PQ);
    o.bar.set(sm(t, ts, ts + 2.3));
    /* the tape from the bar's left end to its right end; the number counts while it runs */
    var r = run1, show = sm(t, tt - 0.3, tt) * (1 - sm(t, tr + 1.4, tr + 2.0));
    o.tape.set(V(-L1 / 2, BENCH.h + 0.0015, zB + 0.02), V(1, 0, 0), Math.max(0.02, L1 * r), XB.b1() * r, show);
    /* the row on the card fills cell by cell */
    var cells = document.querySelectorAll('#bbs1 td[data-c]');
    for (var i = 0; i < cells.length; i++) cells[i].classList.toggle('in', t >= tr + i * 0.28);
    void T;
  }

  /* =====================================================================================================
     STEP 2: the stirrup row. A twin of the last stirrup lifts out and lies flat on the bench.
     ===================================================================================================== */
  var P2 = { size: null, n: null, len: null, u: 0, uT: 0, run: -1, res: null, intro: 0, tick: -1, tickN: 16, since: 9, cut: null };
  var RUN2 = 4.2;
  function build2(g) {
    var o = { grp: g }; o.k = beamCage(g, 's2'); yard(g, o.k); o.tape = tape(g);
    o.anchor = V(0.9, BENCH.h + 0.0095, BENCH.z - 0.3);  /* right of the middle: the stirrup's sizes and the tape's end (it runs about 1 m left of here to 0.5 m right) stay clear of the cage's run (2920, under the cage's middle) */  /* the bottom leg's middle, lying flat, loop toward the front */
    o.qFlat = basis([1, 0, 0], [0, 0, -1], [0, 1, 0]); o.qCage = basis([0, 0, 1], [0, -1, 0], [1, 0, 0]);
    o.slot = V(o.k.xs[o.k.n - 1], Y0 + 0.004, ZC);
    o.dRun = L.view.dim(S, { parent: g }); o.dBay = L.view.dim(S, { parent: g }); o.dA = L.view.dim(S, { parent: g }); o.dB = L.view.dim(S, { parent: g });
    o.ghost = new R.Mesh(linkGeo(), new R.MeshStandardMaterial({ color: 0xa88a52, roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.0, depthWrite: false })); o.ghost.visible = false; o.k.group.add(o.ghost);
    o.target = L.view.target(0.26, 0.03, 0.56); o.target.children[0].visible = false; g.add(o.target); o.cnt = S.label('', ''); o.cnt.g = g; o.szA = S.label('', 'dim'); o.szA.g = g; o.szB = S.label('', 'dim'); o.szB.g = g;
    /* the right stirrup as a faint ghost on the bench: a wrong cut length shows its hooks against it */
    var gs = linkShape(8, XB.linkCut().L_mm); o.ok = L.bend.bar(8, gs, { anchor: gs.bottom, material: new R.MeshStandardMaterial({ color: 0xd9dde0, roughness: 0.75, metalness: 0, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 6, polygonOffsetUnits: 6 }) });
    o.ok.mesh.quaternion.copy(o.qFlat); o.ok.mesh.position.copy(o.anchor).add(V(0, 0.0005, 0)); o.ok.mesh.castShadow = false; o.ok.mesh.visible = false; g.add(o.ok.mesh);
    /* only the two hooks of the right stirrup are drawn: a cut too short shows the hooks it lacks, a cut too long its extra beyond them */
    var ud = o.ok.mesh.geometry.userData, hk = gs.tail + Math.PI * 0.75 * L.bend.rc(8) + 0.012, nr = ud.ringS.length, i0 = 0; while (i0 < nr && ud.ringS[i0] <= hk) i0++;
    var i1 = nr - 1; while (i1 > 0 && ud.ringS[i1] >= o.ok.length - hk) i1--;
    o.ok.mesh.geometry.setDrawRange(0, i0 * ud.rad * 6);
    o.ok2 = new R.Mesh(o.ok.mesh.geometry.clone(), o.ok.mesh.material); o.ok2.geometry.setDrawRange(i1 * ud.rad * 6, (nr - 1 - i1) * ud.rad * 6);
    o.ok2.quaternion.copy(o.ok.mesh.quaternion); o.ok2.position.copy(o.ok.mesh.position); o.ok2.visible = false; g.add(o.ok2);
    return o;
  }
  function stirrup2(o, dia, cut, mode) {
    var k = dia + ':' + cut + ':' + mode; if (o.sk === k) return; o.sk = k;
    if (o.st) o.st.dispose();
    var sh = linkShape(dia, cut); o.sh = sh;
    o.st = L.bend.bar(dia, sh, { anchor: sh.bottom, material: L.mat.rust({ key: 's2bench', seed: 5, rest: false }) }); o.grp.add(o.st.mesh);
    /* the tone marks the part that is wrong: the whole bar (size), or the hooks: missing steel (too short) or extra (too long) */
    var tail = sh.tail, need = linkShape(8, XB.linkCut().L_mm).tail, len = o.st.length;
    o.st.field(mode === 'all' ? function () { return 1; } : function (s) { var e = Math.min(s, len - s); return tail < need ? (e < 0.03 ? 1 : 0) : (e < tail - need + 0.002 ? 1 : 0); });
  }
  function place2(o, a) {
    /* a: 0 in the cage slot, 1 on the bench */
    var e = a * a * (3 - 2 * a), p = o.slot.clone().lerp(o.anchor, e); p.y += Math.sin(Math.PI * e) * 0.5;
    o.st.mesh.position.copy(p); o.st.mesh.quaternion.copy(o.qCage).slerp(o.qFlat, sm(a, 0.15, 0.85));
  }
  var TICK = 0.09;
  function refresh2(o) {
    var r = P2.res, a = P2.run < 0 ? 0 : P2.run, dia = P2.size || 8, cut = P2.cut || XB.linkCut().L_mm, k = o.k, n = k.n;
    var ax = o.anchor.x, az = o.anchor.z, w2 = XB.Bw * MM / 2;
    /* camera: the work; after a Check, close on the part that is wrong */
    if (!St.cam) {
      var c2 = r && r.wrong === 'size' ? { p: [1.72, 1.62, ZC + 0.62], q: [1.36, 1.22, ZC] } : r && r.wrong === 'number' ? { p: [2.3, 2.3, 1.9], q: [1.0, 1.0, ZC + 0.1] }
        : r && r.wrong === 'length' ? { p: [ax + 0.34, 1.28, az + 0.86], q: [ax + 0.1, BENCH.h, az + 0.48] } : null;
      S.path(c2 ? [CAM2[0], { t: 1.5, p: c2.p, q: c2.q, mv: 1.4 }] : CAM2, c2 ? (r.wrong === 'length' ? Math.max(0, a - 2.0) : a) : 0);
    }
    stirrup2(o, dia, cut, 'len');
    /* the twin lifts out of the cage (the first seconds of the step); after a right row it goes back to its place */
    var lift = r && r.ok ? 1 - sm(a, 1.6, 3.3) : sm(P2.intro, 0.2, 2.2);
    place2(o, lift); o.st.mesh.visible = lift > 0.02;
    var s2 = r && r.wrong === 'size' ? sm(a, 0.2, 1.8) : 0;
    if (s2 > 0) { o.st.mesh.position.lerp(o.slot.clone().add(V(-0.07, 0, 0)), s2); o.st.mesh.quaternion.copy(o.qFlat).slerp(o.qCage, sm(a, 0.2, 1.4)); }
    o.st.set(P2.u);
    /* a wrong size: the two sizes beside the two bars while the fault shows */
    var szv = r && r.wrong === 'size' ? sm(a, 1.8, 2.2) : 0, sx = o.slot.x, sy = Y0 + XB.A * MM + 0.04;
    o.szA.at(sx - 0.07, sy, ZC + 0.13).text(P2.size + ' mm').show(szv); o.szB.at(sx + 0.03, sy + 0.05, ZC + 0.13).text(XB.link + ' mm').show(szv);
    var ok = r && r.ok, onBench = lift > 0.98 && s2 < 0.01;
    var gA = r && r.wrong === 'length' ? 0.6 * sm(a, 3.3, 3.9) : 0; o.ok.mesh.visible = o.ok2.visible = gA > 0.01; o.ok.mesh.material.opacity = gA;
    L.force.show(o.st.mesh.material, r && r.wrong === 'length' ? sm(a, 3.3, 3.9) : 0);
    /* the tape: while the bar lies straight, from its first end to the chosen length */
    var straight = sm(P2.u, 0.85, 1), sA = o.sh.bottom, lenSel = (P2.len || cut) * MM;
    var showT = onBench && P2.len != null ? straight * (r && r.wrong === 'length' ? 1 - sm(a, 1.75, 2.0) : 1) * (ok ? 1 - sm(a, 0.1, 0.5) : 1) : 0;
    o.tape.set(V(ax - sA, BENCH.h + 0.0015, az - 0.025), V(1, 0, 0), Math.max(0.02, lenSel * cl(P2.uT)), (P2.len || 0) * cl(P2.uT), showT);
    /* the givens of the drawing, beside the work: the bar run, the stirrups' size and spacing, the stirrup's outside sizes */
    var run = XB.run() * MM, giv = sm(P2.intro, 2.2, 2.8) * (P2.run >= 0 && !ok ? 0.35 : 1);
    o.dRun.set(V(-run / 2, Y0 - 0.01, ZC + k.zb + 0.02), V(run / 2, Y0 - 0.01, ZC + k.zb + 0.02), V(0, -0.09, 0.06)).text(XB.run() + '').show(giv);
    o.dBay.set(V(k.xs[6], Y0 + XB.A * MM + 0.012, ZC + 0.11), V(k.xs[7], Y0 + XB.A * MM + 0.012, ZC + 0.11), V(0, 0.07, 0)).text(XB.link + ' mm @ ' + XB.s).show(giv);
    var fl = onBench && P2.u < 0.02 && P2.run < 0 ? giv : 0;
    o.dA.set(V(ax - w2, BENCH.h + 0.004, az - 0.004), V(ax + w2, BENCH.h + 0.004, az - 0.004), V(0, 0, -0.07)).text(XB.Bw + '').show(fl);
    o.dB.set(V(ax + w2, BENCH.h + 0.004, az - 0.004), V(ax + w2, BENCH.h + 0.004, az + XB.A * MM - 0.004), V(0.07, 0, 0)).text(XB.A + '').show(fl);
    /* the green target on the stirrup on the bench (the part the row describes) */
    o.target.visible = P2.run < 0 && onBench && P2.intro > 2.2 && P2.u < 0.02; o.target.position.set(ax, BENCH.h + 0.016, az + XB.A * MM / 2 - 0.004);
    /* the count: each stirrup lights as it is counted; a stirrup left out stays warm, one too many hangs past the end */
    var tk = P2.tick, want = P2.tickN, lit = new R.Color(0.55, 1.2, 0.6), white = new R.Color(1, 1, 1), warm = new R.Color(1.9, 1.15, 0.55), endT = Math.min(want, n) * TICK;
    for (var i = 0; i < n; i++) { var c = white; if (tk >= 0) { var ti = tk - i * TICK; if (i < want && ti >= 0 && ti < 0.4) c = lit; } k.color(i, c); }
    /* left out: that stirrup is not made, so its place is empty (a faint ghost marks it); one too many: it has no place, it can
       only be crammed against the last one on the bar ends */
    var gone = tk >= 0 && want < n && tk > endT + 0.2; k.inst.count = gone ? want : n;
    var over = tk >= 0 && want !== n ? sm(tk, endT + 0.1, endT + 0.5) : 0; o.ghost.visible = over > 0.01; o.ghost.material.opacity = (want > n ? 0.85 : 0.4) * over;
    o.ghost.position.set(want > n ? k.xs[n - 1] + 0.022 : k.xs[n - 1], Y0 + 0.004, 0); void warm;
    var ci = Math.max(0, Math.min(want - 1, Math.floor(tk / TICK))), cx = ci < n ? k.xs[ci] : k.xs[n - 1] + k.step;
    o.cnt.at(cx, Y0 + XB.A * MM + 0.1, ZC).text(String(ci + 1)).show(tk >= 0 && tk < endT + 1.4 ? 1 : 0);
    rowCells2(); L.moved();
  }
  var CAM2 = [{ t: 0, p: [1.75, 2.25, 2.8], q: [0.85, 0.9, 0.3] }]; /* three quarter from above on the stirrup (anchor x 0.9), the cage behind */ /* three quarter from above: the stirrup on the bench, the bench edge, the cage behind */
  function rowCells2() {
    var t = document.querySelector('#bbs2 tbody tr:last-child'); if (!t) return;
    var set = function (c, v) { var e = t.querySelector('[data-c="' + c + '"]'); if (e) { e.textContent = v == null ? '·' : v; e.classList.toggle('in', v != null); } };
    set('size', P2.size); set('n', P2.n); set('len', P2.len);
    var r = P2.res, done = P2.run >= RUN2;
    ['size', 'n', 'len'].forEach(function (c) { var e = t.querySelector('[data-c="' + c + '"]'); if (!e) return;
      var bad = r && done && !r.ok && ((r.wrong === 'size' && c === 'size') || (r.wrong === 'number' && c === 'n') || (r.wrong === 'length' && c === 'len'));
      e.classList.toggle('bad', !!bad); e.classList.toggle('ok', !!(r && done && r.ok)); });
  }
  function chips(name, vals, cur) { return '<div class="sc-row"><span>' + name + '</span><span class="sc-chips">' + vals.map(function (v) { return '<button data-' + name.toLowerCase() + '="' + v + '"' + (v === cur ? ' class="on"' : '') + '>' + v + '</button>'; }).join('') + '</span></div>'; }
  function controls2(el) {
    el.innerHTML = table([[ 'B1', 'legs', 10, 2, XB.b1() ], ['S1', 'link', null, null, null]], 'bbs2') +
      chips('Size', XB.SIZES, P2.size) + chips('Number', XB.COUNTS, P2.n) + chips('Length', XB.LENGTHS, P2.len);
    function changed(what) {
      P2.run = -1; P2.res = null; P2.since = 0; ctx.result(null); ctx.busy(false);
      el.querySelectorAll('[data-size]').forEach(function (b) { b.className = +b.dataset.size === P2.size ? 'on' : ''; });
      el.querySelectorAll('[data-number]').forEach(function (b) { b.className = +b.dataset.number === P2.n ? 'on' : ''; });
      el.querySelectorAll('[data-length]').forEach(function (b) { b.className = +b.dataset.length === P2.len ? 'on' : ''; });
      if (what === 'n') { P2.tick = 0; P2.tickN = P2.n; }
      if (what === 'len') { P2.cut = null; P2.uGo = 1; P2.uT = 0; }
      if (what === 'size') { P2.cut = null; }
      if (G[1] && S && R) refresh2(G[1].o);
    }
    el.querySelectorAll('[data-size]').forEach(function (b) { b.addEventListener('click', function () { P2.size = +b.dataset.size; changed('size'); }); });
    el.querySelectorAll('[data-number]').forEach(function (b) { b.addEventListener('click', function () { P2.n = +b.dataset.number; changed('n'); }); });
    el.querySelectorAll('[data-length]').forEach(function (b) { b.addEventListener('click', function () { P2.len = +b.dataset.length; changed('len'); }); });
    rowCells2();
  }
  function test2() {
    if (!S || !R || !G[1]) return; /* the scene is still loading (a fast click on a slow PC) */
    if (P2.run >= 0 && P2.run < RUN2) return;
    P2.res = XB.row(P2.size, P2.n, P2.len); P2.run = 0; ctx.busy(true); ctx.result(null);
    var r = P2.res;
    if (r.wrong === 'empty') { P2.run = RUN2; ctx.busy(false); ctx.result(false, 'Pick a size, a number and a length.'); return; }
    if (r.wrong === 'number') { P2.tick = 0; P2.tickN = P2.n; }
    if (r.wrong === 'length') { P2.uGo = 1; P2.uT = 1; }
    if (r.ok && P2.u > 0) P2.uGo = 0;
  }
  function tick2(dt, o) {
    var busy = false;
    if (P2.intro < 3) { P2.intro += dt; busy = true; }
    if (P2.tick >= 0) { var tEnd = Math.min(P2.tickN, 16) * TICK + 1.6, hold = P2.res && P2.res.wrong === 'number';
      if (P2.tick < tEnd) { P2.tick = Math.min(tEnd, P2.tick + dt); busy = true; } else if (!hold) { P2.tick = -1; busy = true; } }
    /* the bar opens or closes toward its goal; the tape runs once the bar lies straight */
    var goal = P2.uGo == null ? 0 : P2.uGo;
    if (P2.u !== goal) { P2.u = goal > P2.u ? Math.min(goal, P2.u + dt / 1.3) : Math.max(goal, P2.u - dt / 1.3); busy = true; }
    if (P2.u >= 1 && P2.uT < 1 && P2.len != null) { P2.uT = Math.min(1, P2.uT + dt / 1.1); busy = true; }
    if (P2.run >= 0 && P2.run < RUN2) {
      P2.run = Math.min(RUN2, P2.run + dt); busy = true; var r = P2.res;
      /* a wrong length: the bar is cut to the chosen length, then bent up again (its hooks short or long) */
      if (r.wrong === 'length' && P2.run > 2.0 && P2.cut !== P2.len) { P2.cut = P2.len; P2.u = 1; P2.uGo = 0; }
      if (P2.run >= RUN2) { ctx.busy(false);
        if (r.ok) { ctx.result(true, 'Right. ' + r.need.n + ' stirrups of ' + r.need.size + ' mm, each cut ' + r.need.len + ' mm.'); ctx.done(1); }
        else if (r.wrong === 'size') ctx.result(false, 'The drawing has ' + r.need.size + ' mm stirrups. This bar is ' + P2.size + ' mm.');
        else if (r.wrong === 'number') ctx.result(false, P2.n < r.need.n ? 'The last stirrup is left out of the row.' : 'One stirrup too many: there is no room for it.');
        else ctx.result(false, P2.len < r.need.len ? 'Too short: no hooks are left, so the stirrup can open.' : 'Too long: ' + (P2.len - r.need.len) + ' mm of steel wasted on every stirrup.'); }
    }
    if (P2.since < 1.6) { P2.since += dt; busy = true; }
    if (busy) refresh2(o); return busy;
  }
  function reset2() { P2.size = null; P2.n = null; P2.len = null; P2.u = 0; P2.uGo = 0; P2.uT = 0; P2.run = -1; P2.res = null; P2.tick = -1; P2.cut = null; P2.since = 9; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); if (G[1] && S) refresh2(G[1].o); }

  /* =====================================================================================================
     STEP 3: the column cage of image57 lying on five trestles, its schedule on the card; tap the row that does not match
     ===================================================================================================== */
  var P3 = { sel: null, run: -1, res: null };
  var RUN3 = 4.6;
  function build3(g) {
    var o = { grp: g }, Cc = XC, bar = Cc.bar(), d = 0.016, lk = 0.008, A = (Cc.h - 2 * Cc.cover) * MM, Bw = (Cc.b - 2 * Cc.cover) * MM;
    var run = bar.linkHeight_mm * MM, foot = 0.25, top = bar.topDev_mm * MM, x0 = -run / 2 - 0.35, y0 = 0.75;
    [-6, -3, 0, 3, 6].forEach(function (x) { trestle(g, x - 0.35, y0, 0.8); });
    o.x0 = x0; o.x1 = x0 + run; o.y0 = y0;
    /* 6 bars of 16: three on each long face; feet and top legs turned out from the face; each bar in two pieces lapped 40d,
       alternate bars lapped at two places */
    var mv = L.mat.rust({ key: 's3v', seed: 2, rest: false }), zf = Bw / 2 - lk - d / 2, rcl = L.bend.rc(16), q = Math.PI / 4 * rcl;
    var ys = [y0 + lk + d / 2, y0 + A / 2, y0 + A - lk - d / 2]; o.bars = []; o.ends = [];
    var lap = bar.lap_mm * MM, qx = basis([1, 0, 0], [0, 0, 1], [0, -1, 0]), qn = basis([1, 0, 0], [0, 0, -1], [0, 1, 0]);
    [-1, 1].forEach(function (sz) { ys.forEach(function (y, i) {
      var at = (i + (sz > 0 ? 1 : 0)) % 2 ? 4.6 : 6.4;                                        /* where the lap starts, from the foot */
      var lower = [foot - q, { a: Math.PI / 2, r: rcl }, at + lap - q], upper = [run - at - q, { a: Math.PI / 2, r: rcl }, top - q];
      var PM = [10, 20, 36], lo = L.bend.bar(16, lower, { anchor: 0, material: mv, perM: PM }), up = L.bend.bar(16, upper, { anchor: 0, material: mv, perM: PM });
      /* lower: starts at the foot tip, local +X = toward the column (inward), turns into the run; upper: starts at the lap */
      var dy = i === 2 ? -d : d;                                                             /* the lower piece sits beside the upper one at the lap */
      lo.mesh.quaternion.copy(sz > 0 ? basis([0, 0, -1], [1, 0, 0], [0, -1, 0]) : basis([0, 0, 1], [1, 0, 0], [0, 1, 0]));
      lo.mesh.position.set(x0 - rcl, y + dy, sz * (zf + foot - q + rcl));
      up.mesh.quaternion.copy(sz > 0 ? qx : qn);
      up.mesh.position.set(x0 + at, y, sz * zf);
      g.add(lo.mesh, up.mesh); o.bars.push(lo, up);
      o.ends.push(V(o.x1 + 0.02, y, sz * zf));
    }); });
    /* 68 stirrups, evenly from the foot to the top bend */
    var n = Cc.links().n, ml = L.mat.rust({ key: 's3l', seed: 5 }); o.n = n; o.xs = [];
    o.inst = new R.InstancedMesh(linkGeo('col'), ml, n); o.inst.castShadow = true; o.inst.receiveShadow = true; g.add(o.inst);
    var m4 = new R.Matrix4(), white = new R.Color(1, 1, 1), tp = [];
    for (var i = 0; i < n; i++) { var x = x0 + 0.03 + i * (run - 0.06) / (n - 1); o.xs.push(x); m4.makeTranslation(x, y0 + lk / 2, 0); o.inst.setMatrixAt(i, m4); o.inst.setColorAt(i, white);
      ys.forEach(function (y) { tp.push(V(x, y, zf), V(x, y, -zf)); }); }
    o.ties = L.geo.ties(tp, 0.007); g.add(o.ties);
    /* the two bars the schedule forgot, lying on the floor beside the cage (shown after a right answer) */
    o.miss = [0, 1].map(function (j) { var b = L.bend.bar(16, L.bend.shapes.ends(16, foot, run, top), { anchor: 0, perM: [10, 20, 36], material: L.mat.rust({ key: 's3m', seed: 4, rest: false }) });
      b.mesh.quaternion.copy(basis([0, 0, -1], [1, 0, 0], [0, -1, 0])); b.mesh.position.set(x0 - rcl - 0.2 + j * 0.05, y0 + 0.008, 0.3 + j * 0.034 + foot - q + rcl); b.mesh.visible = false; g.add(b.mesh); return b; });
    o.lab = S.label('', ''); o.lab.g = g; o.cnt = 0;
    return o;
  }
  var CAM3 = [{ t: 0, p: [8.3, 1.8, 1.75], q: [5.0, 0.95, -0.15] }], CAM3e = [{ t: 0, p: [8.25, 1.22, 0.42], q: [6.2, 1.0, -0.05] }]; /* nearly along the cage: the six bar ends can be counted */
  function refresh3(o) {
    var r = P3.res, a = P3.run < 0 ? 0 : P3.run;
    if (!St.cam) S.path(r && r.ok ? [CAM3[0], { t: 1.6, p: CAM3e[0].p, q: CAM3e[0].q, mv: 1.6 }] : CAM3, r && r.ok ? a : 0);
    /* the tapped row's bars glow quiet green in the cage */
    var gv = P3.sel === 'v' && P3.run < 0 ? 0.09 : 0, gs = P3.sel === 's' && P3.run < 0 ? 0.09 : 0; /* quiet green, never neon */
    o.bars[0].mesh.material.emissive.setHex(0x2f9e44); o.bars[0].mesh.material.emissiveIntensity = gv;
    o.inst.material.emissive.setHex(0x2f9e44); o.inst.material.emissiveIntensity = gs;
    var lit = new R.Color(0.55, 1.2, 0.6), white = new R.Color(1, 1, 1), lab = '';
    if (r && !r.ok) {
      /* the stirrup row: count along the cage, it matches */
      var ts = a - 0.3, k = Math.floor(ts / 0.045);
      for (var i = 0; i < o.n; i++) o.inst.setColorAt(i, ts >= 0 && i <= k && k - i < 8 ? lit : white);
      o.inst.instanceColor.needsUpdate = true; var ci = Math.max(0, Math.min(o.n - 1, k));
      lab = ts >= 0 ? String(Math.min(o.n, k + 1)) : ''; o.lab.at(o.xs[ci], o.y0 + 0.6, 0).text(lab).show(ts >= 0 && a < RUN3 + 3 ? 1 : 0);
    } else if (r && r.ok) {
      for (var j = 0; j < o.n; j++) o.inst.setColorAt(j, white); o.inst.instanceColor.needsUpdate = true;
      /* the bars: count the top legs at the end, then the two the row forgot come in beside the cage */
      var kb = Math.floor((a - 1.7) / 0.32);
      if (a > 1.7) { var e = o.ends[Math.min(5, Math.max(0, kb))]; o.lab.at(e.x + 0.03, e.y + 0.045, e.z * 1.25).text(String(Math.min(6, kb + 1))).show(a < 4.1 ? 1 : 0); } else o.lab.show(0);
      var f = sm(a, 3.6, 4.4); o.miss.forEach(function (b) { b.mesh.visible = f > 0.01; b.mesh.material.transparent = f < 0.99; b.mesh.material.opacity = f; });
      L.force.show(o.bars[0].mesh.material, 0);
    } else { o.lab.show(0); o.miss.forEach(function (b) { b.mesh.visible = false; }); for (var m = 0; m < o.n; m++) o.inst.setColorAt(m, white); o.inst.instanceColor.needsUpdate = true; }
    rowCells3(); L.moved();
  }
  function rowCells3() {
    var t = document.getElementById('bbs3'); if (!t) return; var r = P3.res, done = P3.run >= 3.3;
    t.querySelectorAll('tbody tr').forEach(function (tr) { tr.classList.toggle('sel', tr.dataset.row === P3.sel); });
    var cell = t.querySelector('tr[data-row="v"] [data-c="n"]'); if (cell) { cell.textContent = r && r.ok && done ? XC.n : 4; cell.classList.toggle('ok', !!(r && r.ok && done)); }
    var sc = t.querySelector('tr[data-row="s"] [data-c="n"]'); if (sc) sc.classList.toggle('ok', !!(r && !r.ok && P3.run >= RUN3));
  }
  function controls3(el) {
    var rows = XC.rows();
    el.innerHTML = table(rows.map(function (r) { return [r.key === 'v' ? 'C1' : 'S1', r.key === 'v' ? 'ends' : 'link', r.dia, r.n, r.len, r.key]; }), 'bbs3', true);
    el.querySelectorAll('tbody tr').forEach(function (tr) { tr.addEventListener('click', function () { P3.sel = tr.dataset.row; P3.run = -1; P3.res = null; ctx.result(null); ctx.busy(false); if (G[2] && S && R) refresh3(G[2].o); }); });
    rowCells3();
  }
  function test3() {
    if (!S || !R || !G[2]) return;
    if (P3.run >= 0 && P3.run < RUN3) return;
    if (!P3.sel) { ctx.result(false, 'Tap a row first.'); return; }
    P3.res = XC.check(P3.sel); P3.run = 0; ctx.busy(true); ctx.result(null);
  }
  function tick3(dt, o) {
    var busy = false;
    if (P3.run >= 0 && P3.run < RUN3 + 3.2) {
      P3.run = Math.min(RUN3 + 3.2, P3.run + dt); busy = true;
      if (P3.run >= RUN3 && P3.run - dt < RUN3) { ctx.busy(false);
        if (P3.res.ok) { ctx.result(true, 'Right. The cage has ' + XC.n + ' bars; the row said 4.'); ctx.done(2); }
        else ctx.result(false, 'This row matches: ' + XC.links().n + ' stirrups. Count the bars.'); }
    }
    if (busy) refresh3(o); return busy;
  }
  function reset3() { P3.sel = null; P3.run = -1; P3.res = null; ctx.result(null); ctx.busy(false); controls3(ctx.controls()); if (G[2] && S) refresh3(G[2].o); }

  /* ---------- the schedule on the card ---------- */
  var SHAPE = {
    legs: '<svg viewBox="0 0 40 16" aria-hidden="true"><path d="M3 2v11h34V2"/></svg>',
    link: '<svg viewBox="0 0 40 16" aria-hidden="true"><path d="M13 5l-2-3h18v12H11V2"/></svg>',
    ends: '<svg viewBox="0 0 40 16" aria-hidden="true"><path d="M2 3h4v10h28v-10h4"/></svg>'
  };
  function table(rows, id, tap) {
    return '<table class="bbs' + (tap ? ' tap' : '') + '" id="' + id + '"><thead><tr><th>mark</th><th>shape</th><th>size</th><th>no.</th><th>length</th></tr></thead><tbody>' +
      rows.map(function (r) {
        var c = function (k, v) { return '<td data-c="' + k + '"' + (v != null && !tap && id === 'bbs2' ? ' class="in"' : '') + '>' + (v == null ? '·' : v) + '</td>'; };
        return '<tr' + (r[5] ? ' data-row="' + r[5] + '"' : '') + '>' + c('mark', r[0]) + '<td data-c="shape" class="sh">' + SHAPE[r[1]] + '</td>' + c('size', r[2]) + c('n', r[3]) + c('len', r[4]) + '</tr>';
      }).join('') + '</tbody></table><p class="bbs-u">mm</p>';
  }
  function controls1(el) { el.innerHTML = table([['B1', 'legs', 10, XB.nBot, XB.b1()]], 'bbs1'); }

  var FX = {
    b1: '<p class="fx">L = span − 2 × cover + 2 × leg</p><p class="note">3000 − 2 × 40 + 2 × 500 = 3920 mm</p>',
    s1: '<p class="fx">n = L / s + 1</p><p class="note">2920 / 200 + 1 = 15.6, so 16</p>' +
        '<p class="fx">cut = 2 (A + B) + 2 × 9d − 3 × 2d − 2 × 3d</p><p class="note">2 × (520 + 220) + 144 − 48 − 48 = 1528 mm</p>',
    col: '<p class="fx">n = L / s + 1</p><p class="note">13250 / 200 + 1 = 67.25, so 68</p><p class="fx">bars: 6 of 16 in the drawing</p>'
  };
  var CSS = '#dB .fx{font:italic 600 16px Georgia,serif;margin:8px 0 0}#dB .note{margin:2px 0 6px}#dB p{margin:4px 0}' +
    'table.bbs{width:100%;border-collapse:collapse;font-size:12.5px;font-variant-numeric:tabular-nums;margin-top:2px}' +
    'table.bbs th{font-weight:500;opacity:.7;text-align:left;padding:3px 4px;border-bottom:1px solid rgba(255,255,255,.22)}' +
    'table.bbs td{padding:5px 4px;border-bottom:1px solid rgba(255,255,255,.1);transition:color .3s,opacity .3s}' +
    '#bbs1 td[data-c]{opacity:0}table.bbs td[data-c]{opacity:.25}table.bbs td.in{opacity:1}#bbs3 td[data-c],#bbs2 tr:first-child td[data-c]{opacity:1}' +
    'table.bbs td.sh svg{width:34px;height:14px;fill:none;stroke:#e8eef5;stroke-width:1.6;stroke-linejoin:round;vertical-align:middle}' +
    'table.bbs td.bad{color:#f0b37a;opacity:1}table.bbs td.ok{color:#8fe0a0;opacity:1}' +
    'table.bbs.tap tbody tr{cursor:pointer}table.bbs.tap tbody tr:hover{background:rgba(255,255,255,.07)}table.bbs.tap tbody tr.sel{background:rgba(47,158,68,.28);outline:1px solid #2f9e44}' +
    '.bbs-u{margin:2px 0 4px;font-size:11px;opacity:.6;text-align:right}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:6px 0;font-size:13px}' +
    '.sc-chips{display:flex;gap:5px}.sc-chips button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:5px 8px;font-size:12.5px;color:#fff;min-width:40px;font-variant-numeric:tabular-nums}.sc-chips button:hover{background:rgba(255,255,255,.12)}.sc-chips button.on{border-color:#2f9e44;background:rgba(47,158,68,.25)}' +
    '';
  var STEPS = [
    { build: build1, apply: apply1, wide: true, controls: controls1, tools: { fx: FX.b1 } },
    { build: build2, practice: true, enter: refresh2, tick: tick2, controls: controls2, test: test2, reset: reset2, tools: { fx: FX.s1 } },
    { build: build3, practice: true, enter: refresh3, tick: tick3, controls: controls3, test: test3, reset: reset3, tools: { fx: FX.col } }
  ];

  function applyNow() { var st = STEPS[St.k]; if (st && st.apply && G[St.k]) st.apply(St.t, G[St.k].o); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !G[St.k]) return;
    if (St.playing && dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; if (!st.practice) ctx.done(St.k); } applyNow(); S.moved(); }
    if (st.tick && st.tick(dt, G[St.k].o)) S.moved();
  }

  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib(), ctx.script(ctx.base + 'calc.js').then(function () { return ctx.script(ctx.base + 'rules.js'); })];
      jobs.push(ctx.lib().then(function (Lp) { return ctx.script(ctx.base + '../../lib/props.js').then(function () { return window.V4Lib.props(Lp).ready(['sawhorse', 'measuring_tape']); }); })); /* real props (lib/props.js) */
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; X = window.V4BBS; XB = X.beam; XC = X.col; CG = {};
        var st = document.createElement('style'); st.id = 'bbcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'workshop', shadow: 4, hall: { x: 4.5 } /* the long cage: the hall's cabin end stays beyond step 3's camera at x 8.3 */ }); S.tick = tick;
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); if (St.T > 0) ctx.caption(LINES['s' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio,
            p2: { size: P2.size, n: P2.n, len: P2.len, u: +P2.u.toFixed(2), run: P2.run }, p3: { sel: P3.sel, run: P3.run } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, G: G, S: S, lines: LINES, cues: cues,
          set2: function (size, n, len) { St.cam = false; P2.size = size; P2.n = n; P2.len = len; P2.run = -1; P2.res = null; P2.cut = null; P2.u = 0; P2.uGo = 0; P2.uT = 0; P2.tick = -1; P2.intro = 9; controls2(ctx.controls()); if (G[1] && S) refresh2(G[1].o); },
          set3: function (key) { St.cam = false; P3.sel = key; P3.run = -1; P3.res = null; controls3(ctx.controls()); if (G[2] && S) refresh3(G[2].o); }
        };
        return S.ready;
      });
    },
    enter: function (k) {
      var st = STEPS[k]; G.forEach(function (g, i) { if (g) g.visible = i === k; });
      S.hold(true); S.note(''); S.home(); S.wide(!!(st && st.wide)); St.k = k; St.t = 0; St.playing = false; St.T = 0; St.cam = false;
      if (!st) { S.hold(false); S.draw(); return; }
      /* the sun's shadow covers the beam corner, or the whole 15 m column cage */
      var sc = S.sun.shadow.camera, sb = k === 2 ? 9 : 4; sc.left = -sb; sc.right = sb; sc.top = sb; sc.bottom = -sb; sc.updateProjectionMatrix();
      if (!G[k]) { var g = new R.Group(); S.scene.add(g); G[k] = g; g.o = st.build(g) || {}; }
      G[k].visible = true; St.T = st.practice ? 0 : G[k].o.T;
      /* a practice entered again starts calm: the row as it was, no check left playing */
      if (k === 1) { P2.run = -1; P2.res = null; P2.intro = 0; P2.tick = -1; P2.u = 0; P2.uGo = 0; P2.uT = 0; P2.cut = null; }
      if (k === 2) { P3.run = -1; P3.res = null; }
      if (st.enter) st.enter(G[k].o);
      applyNow(); S.fit();
      var my = ++enterId; ctx.stopVoice(); ctx.caption('');
      ctx.ready(S.scene, S.cam, S.draw).then(function (ok) {
        if (!S || my !== enterId) return; S.hold(false); if (!ok) return; St.playing = St.T > 0; applyNow(); S.draw();
        ctx.say('s' + (k + 1), LINES['s' + (k + 1)]);
      });
    },
    leave: function () { enterId++; if (S) S.note(''); },
    unmount: function () {
      var s = document.getElementById('bbcss'); if (s) s.remove();
      enterId++; G = []; St.k = -1; St.playing = false; delete window.__v4scene; Object.keys(CG).forEach(function (k) { CG[k].dispose(); }); CG = {};
      if (S) { S.dispose(); S = null; }
    }
  });
})();
