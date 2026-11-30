/* BDCBD501 v4, Unit 4, scene "Isolated footing" (manual Topic 4.8, T L4693-L4927; task T L4951-L4955; storyboard scene 16).
   A pad under a 400 square column (Gk 1000, Qk 350: N 1350, Pu 1960), soil 200 kN/m2, fcu 35, fy 460, cover 50, on 75 blinding.
   The ground in front of the building is cut away on ONE plane, through the front faces of the columns (z = ZC): the cut face
   shows the layered soil, the pads sawn on that plane with their bars, and under the pad the pressure in the soil.
   5 steps (texts in ../../course.js):
   1 watch: a bare column stub sinks; the column on its pad spreads the same load (pressure bulb); the pit is backfilled
   2 practice: width 2.0 to 3.2; pressure 1350 / B2 shows while it changes; too narrow: the pad settles, the layers dip
   3 practice: thickness 300 to 700 on the 2.8 pad; too thin: the column punches a cone through it
   4 practice: bottom bars; the soil pushes up, the bottom is pulled; too little: a crack opens at the column face, the bars neck
   5 watch: a 2.0 pad overloaded: the pad sinks, a soil wedge is driven down, the soil shears and slides out, the ground heaves,
     the wall above cracks
   Numbers: rules.js on calc.js (fix/designlab/calc.mjs), tested by fix/v4/footing.test.mjs. Frame: lib/bldg.js; site: lib/site.js. */
(function () {
  'use strict';
  var ID = 'isolated-footing', V4 = window.V4, X = null;
  var L, R, W, S, ctx, G = [], cues = {}, SITE = null;
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    s1: 'A column alone would sink. The footing spreads its load so the soil can carry it.',
    s2: 'Widen the footing until the soil pressure is no more than the soil can bear.',
    s3: 'Too thin and the column punches through. Thicken the footing until the concrete holds.',
    s4: 'The soil pushes up on the footing. Bars near the bottom take the pull.',
    s5: 'Too small a footing. The soil shears, slides out sideways and heaves. The building above settles and cracks.'
  };
  var GV = 0.15, MM = 0.001, ZC = 0.2, DEP = 4.6, XW = 8, TR = 14, PB = -1.2, BL = 0.075, YF = PB - BL, HC = 0.2, LV = 3.1, BD = 0.5;

  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function V(x, y, z) { return new R.Vector3(x, y, z); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : LINES[key].length * 0.062; }
  function qt(w, h, d) { var t = L.view.target(w, h, d); t.children[0].material.opacity = 0.06; t.children[1].material.opacity = 0.7; return t; }
  function plane(x0, x1, y0, y1, z, mat, nx, ny) { var g = new R.PlaneGeometry(x1 - x0, y1 - y0, nx || 1, ny || 1); g.translate((x0 + x1) / 2, (y0 + y1) / 2, z); var m = new R.Mesh(g, mat); m.receiveShadow = true; return m; }
  function num(v) { return Math.round(v).toLocaleString('en-GB').replace(/,/g, ' '); }

  /* =====================================================================================================
     THE SITE: ground at y = 0 behind the cut, a wide excavation in front of it (the camera stands in it), the far site
     ===================================================================================================== */
  /* push a face's vertices back into the ground (axis ax: 0 x, 2 z; sg: the direction into the ground) by a lumpy amount
     (lumps, a few large bulges, the bucket's vertical scrape grooves); pin(x, y) 0..1 holds it flat where it meets a pad */
  function roughen(g, ax, sg, amp, seed, pin) {
    var p = g.attributes.position, nz = W.noise;
    for (var i = 0; i < p.count; i++) {
      var x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = ax === 0 ? z : x;
      var r = (nz(h * 1.3, y * 1.3, 0.5, seed, 4) - 0.4) * 0.9 + (nz(h * 5.0, y * 5.0, 1.5, seed + 3, 3) - 0.5) * 0.35 + Math.abs(Math.sin(h * 9.0 + nz(h * 0.6, y * 0.4, 2.5, seed + 7, 2) * 9.0)) * 0.25;
      var top = Math.min(1, Math.max(0, -y) / 0.12), k = (pin ? pin(x, y) : 1) * top, d = Math.max(0, r) * amp * k;
      if (ax === 0) p.setX(i, x + sg * d); else p.setZ(i, z + sg * d);
    }
    p.needsUpdate = true; g.computeVertexNormals(); return g;
  }
  function lit(m) { m.receiveShadow = true; return m; }
  function buildSite() {
    var g = new R.Group(), soil = W.mat.soil('site'), strata = L.mat.soilLook(W.mat.strata({ key: 'foot', top: 0, d1: 0.06 })); g.strata = strata; L.mat.soilGround(); /* photographed site soil (29 Nov) */
    function patch(x0, x1, z0, z1, y, seed) { var m = new R.Mesh(W.patch(x0, x1, z0, z1, y, { amp: 0.006, cell: 0.6, seed: seed }), soil); m.receiveShadow = true; g.add(m); return m; }
    /* ground behind the cut (outside the building area, which each step fills) and round the excavation */
    patch(-36, 36, -36, -4.6, 0, 3); patch(-36, -4.6, -4.6, ZC, 0, 4); patch(4.6, 36, -4.6, ZC, 0, 5);
    patch(-36, -XW, ZC, 36, 0, 6); patch(XW, 36, ZC, 36, 0, 7); patch(-XW, XW, TR, 36, 0, 8);
    patch(-4.6, 4.6, -4.6, -1.9, 0, 9); patch(-4.6, -1.9, -1.9, ZC, 0, 10); patch(1.9, 4.6, -1.9, ZC, 0, 11);
    /* the excavation: floor, two side walls and the far wall, all cut through the layers */
    patch(-XW, XW, ZC, TR, -DEP, 12);
    /* the dug walls of the excavation: rough, lumpy, scraped by the bucket (not flat boards) */
    var sw = new R.PlaneGeometry(TR - ZC, DEP, 140, 46); sw.rotateY(Math.PI / 2); sw.translate(-XW, -DEP / 2, (ZC + TR) / 2); roughen(sw, 0, -1, 0.07, 21); g.add(lit(new R.Mesh(sw, strata)));
    var sw2 = new R.PlaneGeometry(TR - ZC, DEP, 140, 46); sw2.rotateY(-Math.PI / 2); sw2.translate(XW, -DEP / 2, (ZC + TR) / 2); roughen(sw2, 0, 1, 0.07, 22); g.add(lit(new R.Mesh(sw2, strata)));
    var fw = new R.PlaneGeometry(2 * XW, DEP, 160, 46); fw.rotateY(Math.PI); fw.translate(0, -DEP / 2, TR); roughen(fw, 2, 1, 0.07, 23); g.add(lit(new R.Mesh(fw, strata)));
    g.ctx = L.site.context(S, { r: 36 });
    /* the building: a frame along the cut (front columns' faces on the cut), a brick wall on a ground beam, two neighbour pads */
    var F = L.bldg.frame({ xs: [-4, 0, 4], zs: [-4, 0], levels: [LV], ground: 0, col: 0.4, beam: [0.3, BD], slab: 0.15, key: 'fframe' });
    F.recs.slice().forEach(function (r) { if (r.kind === 'ground') { F.group.remove(r.mesh); r.mesh.geometry.dispose(); } });
    F.cols.forEach(function (c, i) { var top = LV - 0.15; c.joint = L.mesh(L.geo.block(c.x - HC, c.x + HC, c.y1, top, c.z - HC, c.z + HC, { seed: 90 + i, cell: 0.2 }), F.mat); F.group.add(c.joint); });
    g.add(F.group); g.F = F;
    var cm = L.mat.concrete({ key: 'fstubs', seed: 3.3 });
    /* ground beam under the wall (its end face lies on the cut), the wall on it */
    g.add(L.mesh(L.geo.block(HC, 4 - HC, -0.35, 0.0, ZC - 0.23, ZC + 0.003, { seed: 71, cell: 0.15 }), cm));
    g.wall = L.bldg.wall({ x0: HC, x1: 4 - HC, z: ZC - 0.115, t: 0.23, y0: 0.0, h: LV - BD }); g.wall.build(1); g.add(g.wall.mesh);
    [-4, 4].forEach(function (x, i) {
      g.add(L.mesh(L.geo.block(x - 0.75, x + 0.75, PB, PB + 0.45, -0.75, ZC + 0.004, { seed: 80 + i, cell: 0.12 }), cm));
      g.add(new R.Mesh(L.geo.block(x - 0.83, x + 0.83, YF, PB, -0.83, ZC + 0.004, { seed: 84 + i, cell: 0.2 }), W.mat.soil('blinding')));
      g.add(L.mesh(L.geo.block(x - HC, x + HC, PB + 0.45, 0.0, -HC, ZC + 0.004, { seed: 86 + i, cell: 0.1 }), cm));
    });
    S.scene.add(g); return g;
  }

  /* =====================================================================================================
     THE MAIN PAD (rebuilt per width and thickness, cached): the cut face of the soil round it, the pit or its backfill, the
     blinding, the pad sawn on the cut (L.view.split), the column below ground, the bottom bars on the cut, the pressure bulb
     ===================================================================================================== */
  var PADS = {};
  var BULB_V = 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  var BULB_F = [
    'uniform float uA; uniform float uTop; uniform float uI; uniform vec3 uC; uniform float uW; uniform float uSlip; varying vec2 vP;',
    'float bul(vec2 p){ float z = max(uTop - p.y, 0.001); float c = 1.0 - pow(1.0 / (1.0 + (uA / z) * (uA / z)), 1.5); float w = uA + 0.55 * z; return c * exp(-pow(abs(p.x) / w, 4.0) * 0.9); }',
    'void main(){',
    ' if (vP.y > uTop) discard; float I = bul(vP); float z = uTop-vP.y;',
    ' float band = step(z, 0.05) * step(abs(vP.x), uA);',                                     /* the contact pressure: even from edge to edge */
    ' float lines = 0.0; for (int k = 1; k <= 4; k++) { float lv = 0.2 * float(k); lines = max(lines, 1.0 - smoothstep(0.0, 0.018, abs(I - lv))); }',
    ' float a = uI * (0.12 + 0.5 * I + 0.35 * lines * step(0.15, I)) * smoothstep(0.02, 0.12, I);',
    ' a = min(max(a, band * uI * 0.6), 0.5);',
    /* the wedge driven down under a failing pad */
    ' float wy = (uTop-vP.y) / (uA * 0.9); float wedge = uW * step(0.0, wy) * step(abs(vP.x) / uA, 1.0-wy);',
    ' vec3 col = mix(uC, vec3(0.16, 0.14, 0.12), wedge); a = max(a, wedge * 0.55);',
    ' if (a < 0.003) discard; gl_FragColor = vec4(col, a); }'].join('\n');
  /* =====================================================================================================
     THE SECTION FACE (29 Nov, owner: gaps showed the photo behind; the soil cracks were "literally a line"; the footing must
     sink into the soil like the real thing). One face on the cut plane for the backfilled steps: natural soil layers and the
     backfill of the pit, drawn everywhere except where the pad and the column really are, so no gap can open round a
     sinking pad. The soil moves as blocks: the wedge under the pad goes down with it, the soil over the pad follows it,
     and in a bearing failure the soil beside it turns out and up round a curved slip surface (uSl.y, uSl.z: the turn of
     the left and right blocks). The layers are drawn where each piece of soil came from, so they break and offset across
     the slip surface, which shows as a sheared band.
     ===================================================================================================== */
  var SEC_DECL = 'uniform vec4 uSl; uniform vec4 uHo; uniform vec4 uCi; uniform vec4 uWg; uniform vec2 uPit; uniform float uSz;';
  var SEC_MAP = [
    'float sBand = 0.0; float sWed = 0.0;',
    'if (abs(wP.z-uSz) < 0.06) {',
    ' if (abs(wP.x) < uHo.x && wP.y > uHo.y && wP.y < uHo.z) discard;',
    ' if (abs(wP.x) < uHo.w && wP.y >= uHo.z-0.001) discard;',
    ' vec2 p = wP.xy; float dy = uSl.x; float bc = uWg.z-dy; float tc = uWg.x-dy; float hb = uWg.y;',
    ' float wd = hb * (p.y-tc) / max(bc-tc, 0.01)-abs(p.x);',
    ' bool inW = p.y < bc && p.y > tc && wd > 0.0;',
    ' bool over = abs(p.x) < hb && p.y >= bc;',
    ' vec2 q = p;',
    ' if (inW || over) { q.y = p.y + dy; if (inW) { sWed = 1.0; sBand = max(sBand, (1.0-smoothstep(0.0, 0.03, wd)) * smoothstep(0.01, 0.06, uSl.x)); } }',
    ' else {',
    '  float sd = p.x < 0.0 ? -1.0 : 1.0; float yc = sd < 0.0 ? uCi.x : uCi.z; float rr = sd < 0.0 ? uCi.y : uCi.w; float ph = sd < 0.0 ? uSl.y : uSl.z;',
    '  vec2 C = vec2(0.0, yc); float dc = length(p-C);',
    '  if (dc < rr && p.y < 0.6) { vec2 v = p-C; float cs = cos(-ph); float sn = sin(-ph); q = C + vec2(v.x * cs-v.y * sn, v.x * sn + v.y * cs);',
    '   sBand = max(sBand, (1.0-smoothstep(0.0, 0.045, rr-dc)) * smoothstep(0.0, 0.004, abs(ph))); }',
    '  else if (abs(ph) > 0.0) sBand = max(sBand, (1.0-smoothstep(0.0, 0.012, dc-rr)) * smoothstep(0.0, 0.004, abs(ph)) * 0.6);',
    ' }',
    ' wP = vec3(q, wP.z);',
    '}'].join('\n');
  var SEC_COL = [
    'if (uPit.x > 0.0 && sWed < 0.5 && abs(q.x) < uPit.x && q.y > uPit.y && q.y < uTop + 0.5) { vec4 fa = v3Tri(t0, q * 1.07 + 0.37, wN, 1.5); vec3 fc = mix(vec3(0.36, 0.32, 0.27), fa.rgb, fa.a);',
    ' float fb = v3Tri(t0, q * 0.17 + 1.7, wN, 1.5).g; c = fc * (1.0 + (fb-0.45) * 0.35) * 0.92; }',
    'c *= 1.0-0.32 * sBand; c = mix(c, c * vec3(0.86, 0.85, 0.86), 0.5 * sWed * clamp(uSl.x * 6.0, 0.0, 1.0));'].join('\n');
  function sectionMat() {
    if (SITE.secMat) return SITE.secMat;
    var base = SITE.g.strata, m = base.clone(), u0 = base.userData.u, ob = base.onBeforeCompile;
    var u = Object.assign({}, u0, { uSl: { value: new R.Vector4(0, 0, 0, 0) }, uHo: { value: new R.Vector4(1, -9, -9, HC) }, uCi: { value: new R.Vector4(1, 3, 1, 3) }, uWg: { value: new R.Vector4(-2.2, 1, YF, 0) }, uPit: { value: new R.Vector2(0, 0) }, uSz: { value: ZC } });
    m.userData = { u: u, look: base.userData.look };
    m.onBeforeCompile = function (sh) {
      ob.call(this, sh); Object.keys(u).forEach(function (k) { sh.uniforms[k] = u[k]; });
      var f = sh.fragmentShader, a = 'uniform vec4 uCut;', b = 'float gx = exp(-pow((wP.x', c = 'wC = c;';
      if (f.indexOf(a) < 0 || f.indexOf(b) < 0 || f.indexOf(c) < 0) { console.warn('footing section: strata shader changed'); return; }
      sh.fragmentShader = f.replace(a, a + ' ' + SEC_DECL).replace(b, SEC_MAP + '\n' + b).replace(c, SEC_COL + '\n' + c);
    };
    m.customProgramCacheKey = function () { return 'v4-foot-section'; };
    return (SITE.secMat = m);
  }
  /* the slip circle of one side: from the wedge tip (x 0, y tip) round to the ground at x = sd * xe; centre (0, yc) */
  function slipCircle(tip, xe) { var d = -tip, yc = (xe * xe - d * d) / (2 * d); return { yc: yc, r: yc + d, xe: xe }; }
  function arcPts(ci, sd, n) { var pts = [], a0 = -Math.PI / 2, a1 = Math.atan2(-ci.yc, sd * ci.xe); for (var i = 0; i <= n; i++) { var a = a0 + (a1 - a0) * i / n; pts.push([Math.cos(a) * ci.r, ci.yc + Math.sin(a) * ci.r]); } return pts; }
  /* the lift of the ground surface at x when a block turns by ph round (0, yc): the y move of the point (x, 0) */
  function liftAt(x, ci, ph) { if (Math.hypot(x, -ci.yc) >= ci.r) return 0; var vx = x, vy = -ci.yc; return ci.yc + vx * Math.sin(ph) + vy * Math.cos(ph); }
  function makePad(B, h, mode) {
    var key = B.toFixed(1) + ':' + h + ':' + mode; if (PADS[key]) return PADS[key];
    var P = { B: B, h: h, g: new R.Group(), sink: new R.Group(), top: PB + h * MM }, hb = B / 2, hp = hb + 0.35, top = P.top;
    P.g.add(P.sink);
    var strata = SITE.g.strata, fill = W.mat.soil('fill');
    /* the cut face of the natural ground round the pit */
    P.old = [plane(-XW, -hp, -DEP, 0, ZC, strata), plane(hp, XW, -DEP, 0, ZC, strata), plane(-hp, hp, -DEP, YF - GV, ZC, strata)]; P.old.forEach(function (m) { P.g.add(m); });
    /* the section face of the backfilled steps (see sectionMat): subdivided along x so its top edge can heave */
    var sg = new R.PlaneGeometry(2 * XW, DEP, 320, 60); sg.translate(0, -DEP / 2, ZC);
    /* rough, but flat within 15 cm of where the pad and its column stand (also when the pad has sunk 0.35 m): no gap opens there */
    roughen(sg, 2, -1, 0.045, 31, function (x, y) { var ax = Math.abs(x), dx = Math.max(0, ax - hb - 0.04), inPad = y > YF - GV - 0.4 && y < top + 0.02, dc = Math.max(0, ax - HC - 0.04); var e = inPad ? dx : y >= top ? dc : Math.max(dx, Math.min(1, (YF - 0.4 - y))); return Math.min(1, e / 0.15); }); P.sec = new R.Mesh(sg, sectionMat()); P.sec.receiveShadow = true; P.sec.visible = false; P.g.add(P.sec);
    P.secTop = []; var sp = sg.attributes.position; for (var si = 0; si < sp.count; si++) if (sp.getY(si) > -0.001) P.secTop.push(si);
    P.hp = hp;
    /* the pit (open in step 1) and its backfill: boxes round the pad and the column, cut on the plane */
    P.pit = W.pit({ x0: -hp, x1: hp, z0: -hp, z1: ZC, y0: YF - GV, y1: 0, sides: 'lrb', batter: 0, rough: 0.1, cell: 0.08, seed: 7, material: strata, floorMaterial: W.mat.soil('site') }); P.g.add(P.pit);
    P.fill = new R.Group(); P.g.add(P.fill);
    [[-hp, -hb, YF - GV], [hb, hp, YF - GV], [-hb, -HC, top], [HC, hb, top]].forEach(function (r) {
      var gm = new R.BoxGeometry(r[1] - r[0], 0 - r[2], ZC + hp); gm.translate((r[0] + r[1]) / 2, (r[2]) / 2, (ZC - hp) / 2); var m = new R.Mesh(gm, fill); m.receiveShadow = true; m.userData.y0 = r[2]; P.fill.add(m); });
    /* the ground over the pit (round the column) once it is backfilled */
    /* the ground between this pit and the site's hole (1.9 m round the column) */
    if (hp < 1.9) [[-1.9, 1.9, -1.9, -hp], [-1.9, -hp, -hp, ZC], [hp, 1.9, -hp, ZC]].forEach(function (r, i) { var m = new R.Mesh(W.patch(r[0], r[1], r[2], r[3], 0, { amp: 0.006, cell: 0.3, seed: 16 + i }), W.mat.soil('site')); m.receiveShadow = true; P.g.add(m); });
    P.cover = new R.Mesh(W.patch(-hp, hp, -hp, ZC, 0, { amp: 0.006, cell: 0.3, seed: 15 }), W.mat.soil('site')); P.cover.receiveShadow = true; P.g.add(P.cover);
    /* blinding, pad (sawn on the cut), the column below ground */
    P.sink.add(new R.Mesh(L.geo.block(-hb, hb, YF, PB, -hb - 0.075, ZC, { seed: 31, cell: 0.2, chips: 0.3 }), W.mat.soil('blinding')));
    /* the compacted gravel bed under the blinding (owner's site references, 29 Nov) */
    P.sink.add(new R.Mesh(L.geo.block(-hb, hb, YF - GV, YF, -hb - 0.1, ZC, { seed: 33, cell: 0.08, chips: 0 }), W.mat.soil('gravel')));
    P.split = L.view.split(new R.Box3(V(-hb, PB, -hb), V(hb, top, hb)), { parent: P.sink, axis: 'z', dir: 1, at: ZC, gap: 0, key: 'fpad', seed: 6, cell: 0.08 }); P.split.open(1);
    P.colm = L.mat.concrete({ key: 'fcol', seed: 2.1 });
    P.col = L.mesh(L.geo.block(-HC, HC, top, 0.0, -HC, ZC, { seed: 41, cell: 0.08 }), P.colm); P.sink.add(P.col);
    /* the pressure in the soil under the pad, drawn on the cut */
    P.bu = { uA: { value: hb }, uTop: { value: PB - BL }, uI: { value: 0 }, uC: { value: L.TONE.squeeze.clone().multiplyScalar(0.9) }, uW: { value: 0 }, uSlip: { value: 0 } };
    P.bulb = new R.Mesh(new R.PlaneGeometry(2 * XW, DEP), new R.ShaderMaterial({ uniforms: P.bu, vertexShader: BULB_V, fragmentShader: BULB_F, transparent: true, depthWrite: false }));
    P.bulb.position.set(0, -DEP / 2, ZC + 0.006); P.bulb.renderOrder = 4; P.bulb.geometry.translate(0, 0, 0); P.g.add(P.bulb);
    /* the bulb shader works in the plane's own x, y: shift its uniforms by the plane's position */
    P.bu.uTop.value = PB - BL + DEP / 2;
    P.bars = new R.Group(); P.sink.add(P.bars);
    S.scene.add(P.g); P.g.visible = false; PADS[key] = P; return P;
  }
  /* the bottom mat on the cut: one bar along x lies half in the face, the bars across end on it as sawn steel */
  function padBars(P, dia, s) {
    var k = dia + ':' + s; if (P._bk === k) return; P._bk = k;
    P.bars.children.slice().forEach(function (m) { P.bars.remove(m); if (m.geometry && !m.userData.cached) m.geometry.dispose(); });
    var hb = P.B / 2, c = 0.05, r = dia * MM / 2, y1 = PB + c + r, y2 = PB + c + 2 * r + r, mb = L.mat.rust({ key: 'fbx' }), br = L.mat.sawn();
    P.mb = mb;
    var bx = L.geo.rebar(V(-hb + c, y1, ZC), V(hb - c, y1, ZC), dia, { material: mb }); bx.rotation.z = -Math.PI / 2; bx.position.set(-hb + c, y1, ZC);
    bx.quaternion.setFromUnitVectors(V(0, 1, 0), V(1, 0, 0)); bx.geometry = bx.geometry.clone(); L.geo.keepRest(bx.geometry); bx.userData.rest0 = Float32Array.from(bx.geometry.attributes.position.array); P.bars.add(bx); P.bx = bx;
    L.force.field(bx, function () { return 1; });
    var n = Math.floor((2 * hb - 2 * c) / (s * MM)) + 1, x0 = -((n - 1) * s * MM) / 2;
    for (var i = 0; i < n; i++) { var e = new R.Mesh(L.geo.barEnd(dia), br); e.userData.cached = true; e.position.set(x0 + i * s * MM, y2, ZC + 0.0005); P.bars.add(e); }
    /* the whole mat inside the pad (seen in the x ray): bars along x every s behind the cut, bars across on them, and the
       column's four starter bars standing on the mat with their feet */
    var mz = L.mat.rust({ key: 'fbz', seed: 4 }), ms = L.mat.rust({ key: 'fbs', seed: 6 }), inner = new R.Group(); P.inner = inner; inner.visible = false; P.bars.add(inner);
    for (var zz = ZC - s * MM; zz > -hb + c; zz -= s * MM) { var b1 = L.geo.rebar(V(-hb + c, y1, zz), V(hb - c, y1, zz), dia, { material: mb }); b1.userData.cached = true; inner.add(b1); }
    for (i = 0; i < n; i++) { var b2 = L.geo.rebar(V(x0 + i * s * MM, y2, -hb + c), V(x0 + i * s * MM, y2, ZC - 0.004), dia, { material: mz }); b2.userData.cached = true; inner.add(b2); }
    [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]].forEach(function (q, j) {
      var yb = y2 + dia * MM, up = L.geo.rebar(V(q[0], yb, q[1]), V(q[0], 0.6, q[1]), 20, { material: ms }); up.userData.cached = true; inner.add(up);
      var ft = L.geo.rebar(V(q[0], yb, q[1]), V(q[0] + (q[0] > 0 ? 0.3 : -0.3), yb, q[1]), 20, { material: ms }); ft.userData.cached = true; inner.add(ft); void j; });
    L.moved();
  }
  function showPad(P) { Object.keys(PADS).forEach(function (k) { PADS[k].g.visible = PADS[k] === P; if (PADS[k].inner) PADS[k].inner.visible = false; }); if (SITE.pad && SITE.pad !== P) L.view.xray([SITE.pad.split.back, SITE.pad.split.face], 0); SITE.pad = P; }
  /* settle the pad (and the column and the frame over it) by dy; the layers dip under it */
  function settle(P, dy, fdy) {
    if (fdy == null) fdy = dy;
    P.sink.position.y = -dy; var F = SITE.g.F, u = SITE.g.strata.userData.u;
    if (P.sec && P.sec.visible) { var su = sectionMat().userData.u; su.uHo.value.y = YF - GV - dy - 0.001; su.uHo.value.z = P.top - dy; su.uSl.value.x = dy; }
    if (u && u.uPad) u.uPad.value.set(0, P.B / 2, Math.min(0.2, dy * 1.4), PB - BL); /* above 0.25 the dip folds the layers over (stripes) */
    var k = Math.round(fdy * 2000); if (SITE._fk !== k) { SITE._fk = k;
      var fn = fdy > 0.0005 ? function (x) { return fdy * Math.max(0, 1 - Math.abs(x) / 4); } : null; F.bend(fn, F.recs.concat(F.cols.map(function (c) { return c.joint; }))); SITE.g.wall.bend(fn); }
  }

  /* ---------- the cracks of a failing pad, on its cut face ---------- */
  function padCracks(P, kind) {
    if (P.cr && P.cr.kind === kind) return P.cr.list; if (P.cr) P.cr.list.forEach(function (c) { c.parent.remove(c); c.geometry.dispose(); });
    var pl = P.split.plane(0.0012), list = [], top = P.top, h = top - PB, d = h - 0.05 - 0.024;
    function cr(x, y, ang, len, w, seed) { var c = L.force.crack({ plane: pl, from: [x + P.B / 2, y - PB], angle: ang, length: len, width: w, branches: 0.4, wander: 0.35, seed: seed }); c.position.set(0, 0, 0); P.sink.add(c); list.push(c); return c; }
    /* plane.o is the corner (-B/2, PB) of the face: from = [x + B/2, y - PB] */
    if (kind === 'punch') { var run = 1.5 * d; [-1, 1].forEach(function (sd, i) { var ang = Math.atan2(-h, sd * run); cr(sd * HC, top - 0.005, ang, Math.hypot(h, run) * 0.98, 0.006, 11 + i); }); }
    else if (kind === 'face') { [-1, 1].forEach(function (sd, i) { cr(sd * HC, top - 0.005, -Math.PI / 2 + sd * 0.12, h * 0.95, 0.006, 21 + i); }); }
    else if (kind === 'bend') { [-1, 1].forEach(function (sd, i) { cr(sd * (HC + 0.02), PB + 0.004, Math.PI / 2 + sd * 0.08, h * 0.75, 0.0055, 31 + i); }); }
    P.cr = { kind: kind, list: list }; return list;
  }
  function plugDeform(P, dy, kind) {
    var top = P.top, h = top - PB, d = h - 0.074, run = kind === 'punch' ? 1.5 * d : 0.02;
    P.split.deform(dy > 0.0005 ? function (x, y) { var w = HC + (top - y) / h * run; return Math.abs(x) < w ? [0, -dy, 0] : [0, 0, 0]; } : null);
    P.col.position.y = -dy;
  }

  /* =====================================================================================================
     STEP 1 (watch): the stub sinks; the pad spreads the load; the pit is backfilled
     ===================================================================================================== */
  function build1(g) {
    var o = {}; o.P = makePad(2.8, 600, 'w');
    var sm2 = L.mat.concrete({ key: 'fstub1', seed: 5.5 }); o.stubM = sm2;
    o.stub = L.mesh(L.geo.block(-3.4, -3.0, 0, 1.3, -HC, ZC + 0.003, { seed: 51, cell: 0.08 }), sm2); g.add(o.stub);
    /* the column of step 1 rises from the pad with its bars standing out at the top (no building yet) */
    o.col = L.mesh(L.geo.block(-HC, HC, 0, 2.6, -HC, ZC, { seed: 52, cell: 0.08 }), L.mat.concrete({ key: 'fcol1', seed: 1.7 })); g.add(o.col);
    var mb = L.mat.rust({ key: 'fst1' }); [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]].forEach(function (p) { g.add(L.geo.rebar(V(p[0], 2.45, p[1]), V(p[0], 3.25, p[1]), 20, { material: mb })); });
    o.aS = L.force.arrow({ r: 0.016 }); o.aC = L.force.arrow({ r: 0.016 }); g.add(o.aS, o.aC);
    o.T = Math.max(13, dur('s1') + 6);
    return o;
  }
  function apply1(t, o) {
    var P = o.P; showPad(P); SITE.g.F.group.visible = false; SITE.g.wall.mesh.visible = false;
    S.path([{ t: 0, p: [2.6, 1.6, 8.2], q: [-0.6, -0.6, 0] }, { t: 4.2, p: [2.2, 1.3, 8.6], q: [-0.9, -0.8, 0], mv: 3.6 }, { t: 8.0, p: [1.8, 0.9, 8.6], q: [0, -1.1, 0], mv: 3.0 }, { t: o.T, p: [2.4, 1.0, 9.2], q: [0, -1.0, 0], mv: o.T - 8 }], t);
    /* 1: the stub takes the load and sinks into the soil, the layers dip under it; then it goes */
    settle(P, 0, 0); padBars(P, 16, 150);
    var sk = 0.38 * sm(t, 1.0, 3.6), fade = 1 - sm(t, 4.0, 4.8), u = SITE.g.strata.userData.u;
    o.stub.position.y = -sk; o.stubM.transparent = fade < 0.999; o.stubM.opacity = fade; o.stubM.depthWrite = fade > 0.5; o.stub.visible = fade > 0.01;
    o.aS.fade(sm(t, 0.5, 1.0) * fade); o.aS.set(V(-3.2, 2.5 - sk, 0.05), V(0, -1, 0), 1.1);
    /* 2: the column on its pad takes the same load: even pressure under the pad, a soft bulb spreading in the soil */
    var lc = sm(t, 4.8, 6.4);
    if (u && u.uPad) { if (t < 4.6) u.uPad.value.set(-3.2, 0.2, sk * 1.3, 0); else u.uPad.value.set(0, 1.4, 0.006 * lc, PB - BL); }
    P.bu.uI.value = 0.6 * lc * X.widthCheck(2.8).ratio * 1.2; P.bu.uA.value = 1.4; P.bu.uW.value = 0;
    o.aC.fade(sm(t, 4.6, 5.0) * (1 - sm(t, 11.4, 12))); o.aC.set(V(0.3, 4.3, 0.05), V(0, -1, 0), 1.1);
    /* 3: backfill rises in the pit */
    var bf = sm(t, 8.2, 10.6); P.fill.children.forEach(function (m) { var s = Math.max(0.001, bf); m.scale.y = s; m.position.y = m.userData.y0 * (1 - s); m.visible = bf > 0.01; });
    P.cover.visible = bf > 0.99; P.pit.visible = true; P.sec.visible = false; P.old.forEach(function (m) { m.visible = true; });
    o.stub.castShadow = fade > 0.6; L.moved();
  }

  /* ---------- shared for the practice steps ---------- */
  function building(on) { SITE.g.F.group.visible = on; SITE.g.wall.mesh.visible = on; }
  function backfilled(P) { P.fill.children.forEach(function (m) { m.scale.y = 1; m.position.y = 0; m.visible = false; }); P.cover.visible = true; P.pit.visible = true; P.old.forEach(function (m) { m.visible = false; }); P.sec.visible = true; section(P, 0, 0, 0); }
  /* the section face follows the pad (sunk dy), the blocks beside it turned by phL, phR (rad; the left turns out to -x) */
  function section(P, dy, phL, phR, ciL, ciR) {
    var u = sectionMat().userData.u, hb = P.B / 2, tip = YF - hb * 0.95;
    u.uHo.value.set(hb + 0.001, YF - GV - dy - 0.001, P.top - dy, HC + 0.001); u.uPit.value.set(P.hp, YF); u.uSz.value = ZC;
    u.uWg.value.set(tip, hb, YF, 0); u.uSl.value.set(dy, phL || 0, phR || 0, 1);
    if (ciL) u.uCi.value.set(ciL.yc, ciL.r, ciR.yc, ciR.r); else u.uCi.value.set(0, 0.001, 0, 0.001);
    /* the top edge: the ground heaves over the turning block on the left */
    var key = ciL ? (phL * 1e4 | 0) : 0; if (P._secK === key) return; P._secK = key;
    var p = P.sec.geometry.attributes.position;
    P.secTop.forEach(function (i) { var x = p.getX(i), y = 0; if (ciL && x < -hb) y = liftAt(x, ciL, phL) * sm(-x, hb, hb + 0.25); p.setY(i, y); });
    p.needsUpdate = true; P.sec.geometry.computeBoundingSphere();
  }
  var CAM = { t: 0, p: [1.9, -0.15, 7.2], q: [0, -1.5, 0] }, CAMC = { t: 0, p: [1.25, -0.55, 4.3], q: [0, -1.0, 0] };

  /* =====================================================================================================
     STEP 2: the width (practice)
     ===================================================================================================== */
  var P2 = { B: 2.0, run: -1, res: null, since: 9 }, RUN2 = 4.2;
  function build2(g) { var o = { g: g }; o.dW = L.view.dim(S, { parent: g }); o.lab = S.label('', ''); o.lab.g = g; o.arrow = L.force.arrow({ r: 0.016 }); g.add(o.arrow); o.tgt = qt(1, 0.06, 0.06); g.add(o.tgt); return o; }
  function refresh2(o) {
    var P = makePad(P2.B, 600, 'p'); showPad(P); building(true); backfilled(P); padBars(P, 16, 150);
    if (!St.cam) S.path([CAM], 0);
    var r = X.widthCheck(P2.B), a = P2.run < 0 ? -1 : P2.run, moving = P2.since < 1.6, load = a < 0 ? 0.35 : sm(a, 0, 1.0);
    /* the bulb: wider and paler as the pad widens */
    P.bu.uA.value = P2.B / 2; P.bu.uI.value = load * Math.min(1.2, r.ratio) * 0.85; P.bu.uW.value = 0;
    var dy = a < 0 ? 0 : (r.ok ? 0.006 : 0.03 + 0.12 * cl((r.ratio - 1) / 0.7)) * sm(a, 1.0, 3.0);
    settle(P, dy);
    if (dy > 0.02) S.note('Shown larger'); else S.note('');
    o.arrow.fade(a < 0 ? 0 : sm(a, 0, 0.3) * (1 - sm(a, 3.6, 4.1))); o.arrow.set(V(0.3, LV + 1.25, 0.05), V(0, -1, 0), 1.1);
    o.tgt.visible = P2.run < 0; o.tgt.scale.set(P2.B + 0.04, 1, 1); o.tgt.position.set(0, P.top + 0.03 - dy, ZC);
    var top = P.top - dy;
    o.dW.set(V(-P2.B / 2, top, ZC + 0.01), V(P2.B / 2, top, ZC + 0.01), V(0, 0.32, 0)).text('<i>B</i> = ' + P2.B.toFixed(1) + ' m').show(1);
    o.lab.text('q = ' + num(r.q) + ' kN/m²').at(P2.B / 2 + 0.55, PB - 0.5, ZC + 0.01).show(moving || a >= 0 ? 1 : 0);
    var out = document.getElementById('f2out'); if (out) out.innerHTML = 'q = 1350 / ' + P2.B.toFixed(1) + '² = <b>' + num(r.q) + ' kN/m²</b><br><small style="margin:0">The soil can bear 200 kN/m²</small>';
    L.moved();
  }
  function chips(key, vals, cur, fmt) { return '<span class="sc-chips">' + vals.map(function (v) { return '<button data-' + key + '="' + v + '"' + (v === cur ? ' class="on"' : '') + '>' + fmt(v) + '</button>'; }).join('') + '</span>'; }
  function controls2(el) {
    el.innerHTML = '<div class="sc-row"><span>Width</span>' + chips('w', [2.0, 2.4, 2.8, 3.2], P2.B, function (v) { return v.toFixed(1) + ' m'; }) + '</div><div id="f2out" class="sc-out"></div>';
    el.querySelectorAll('[data-w]').forEach(function (b) { b.addEventListener('click', function () { P2.B = +b.dataset.w; P2.run = -1; P2.res = null; P2.since = 0; ctx.result(null); ctx.busy(false); controls2(el); }); });
    if (G[1]) refresh2(G[1].o);
  }
  function test2() { if (P2.run >= 0 && P2.run < RUN2) return; P2.res = X.widthCheck(P2.B); P2.run = 0; ctx.busy(true); ctx.result(null); }
  function tick2(dt, o) {
    var busy = false; if (P2.since < 1.6) { P2.since += dt; busy = true; }
    if (P2.run >= 0 && P2.run < RUN2) { P2.run = Math.min(RUN2, P2.run + dt); busy = true;
      if (P2.run >= RUN2) { ctx.busy(false); var r = P2.res;
        if (r.ok) { ctx.result(true, num(r.q) + ' kN/m² is no more than 200. The soil carries it.'); ctx.done(1); }
        else ctx.result(false, num(r.q) + ' kN/m² is more than the soil can bear. The footing settles.'); } }
    if (busy) refresh2(o); return busy;
  }
  function reset2() { P2.B = 2.0; P2.run = -1; P2.res = null; P2.since = 9; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); }

  /* =====================================================================================================
     STEP 3: the thickness (practice). Pad 2.8 m
     ===================================================================================================== */
  var P3 = { h: 300, run: -1, res: null, since: 9 }, RUN3 = 4.6;
  function build3(g) { var o = { g: g }; o.dH = L.view.dim(S, { parent: g }); o.arrow = L.force.arrow({ r: 0.016 }); g.add(o.arrow); o.tgt = qt(2.84, 0.3, 0.04); g.add(o.tgt); return o; }
  function refresh3(o) {
    var P = makePad(2.8, P3.h, 'p'); showPad(P); building(true); backfilled(P); padBars(P, 16, 150);
    if (!St.cam) S.path([CAMC], 0);
    var r = P3.res, a = P3.run < 0 ? -1 : P3.run, h = P3.h * MM;
    P.bu.uA.value = 1.4; P.bu.uW.value = 0; P.bu.uI.value = (a < 0 ? 0 : sm(a, 0, 1)) * 0.6;
    var fail = r && a >= 0 && !r.ok, kind = fail ? (r.why === 'face' ? 'face' : 'punch') : null, cr = 0, dy = 0;
    if (fail) { var list = padCracks(P, kind); cr = sm(a, 1.0, 2.2); dy = 0.06 * sm(a, 1.8, 3.0); list.forEach(function (c) { c.grow(cr); }); }
    else if (P.cr) P.cr.list.forEach(function (c) { c.grow(0); });
    /* the plug and the column go down; the frame comes down with them */
    plugDeform(P, dy, kind); settle(P, 0, dy);
    /* the squeeze in the pad round the column while the load is on */
    if (o._fh !== P3.h) { o._fh = P3.h; P.split.field(function (x, y) { var u = (P.top - y) / h, w = HC + u * h * 1.2; return Math.abs(x) < w ? -0.9 : -0.15; }); }
    L.force.show(P.split.mats, a < 0 ? 0 : 0.45 * sm(a, 0, 1));
    if (dy > 0.01) S.note('Shown larger'); else S.note('');
    o.arrow.fade(a < 0 ? 0 : sm(a, 0, 0.3) * (1 - sm(a, 4.0, 4.5))); o.arrow.set(V(0.3, 1.3, 0.05), V(0, -1, 0), 1.0);
    o.tgt.visible = P3.run < 0; o.tgt.scale.set(1, h / 0.3, 1); o.tgt.position.set(0, PB + h / 2, ZC);
    o.dH.set(V(1.4, PB, ZC + 0.01), V(1.4, P.top, ZC + 0.01), V(0.2, 0, 0)).text('<i>h</i> = ' + P3.h + ' mm').show(1);
    var out = document.getElementById('f3out'), tc = X.thickCheck(P3.h);
    if (out) out.innerHTML = 'd = ' + Math.round(tc.d) + ' mm<br><small style="margin:0">at 1.5 d: v = ' + tc.v1.toFixed(2) + ' N/mm²</small>';
    L.moved();
  }
  function controls3(el) {
    el.innerHTML = '<div class="sc-row"><span>Thickness</span>' + chips('h', [300, 400, 600, 700], P3.h, function (v) { return v; }) + '</div><div id="f3out" class="sc-out"></div>';
    el.querySelectorAll('[data-h]').forEach(function (b) { b.addEventListener('click', function () { P3.h = +b.dataset.h; P3.run = -1; P3.res = null; P3.since = 0; ctx.result(null); ctx.busy(false); controls3(el); }); });
    if (G[2]) refresh3(G[2].o);
  }
  function test3() { if (P3.run >= 0 && P3.run < RUN3) return; P3.res = X.thickCheck(P3.h); P3.run = 0; ctx.busy(true); ctx.result(null); }
  function tick3(dt, o) {
    var busy = false; if (P3.since < 1.6) { P3.since += dt; busy = true; }
    if (P3.run >= 0 && P3.run < RUN3) { P3.run = Math.min(RUN3, P3.run + dt); busy = true;
      if (P3.run >= RUN3) { ctx.busy(false); var r = P3.res;
        if (r.ok) { ctx.result(true, 'It holds. The concrete takes the shear round the column.'); ctx.done(2); }
        else if (r.why === 'face') ctx.result(false, 'Far too thin. The column pushes straight through at its faces.');
        else ctx.result(false, 'Too thin. A cone breaks out round the column and it punches through.'); } }
    if (busy) refresh3(o); return busy;
  }
  function reset3() { P3.h = 300; P3.run = -1; P3.res = null; P3.since = 9; ctx.result(null); ctx.busy(false); controls3(ctx.controls()); }

  /* =====================================================================================================
     STEP 4: the bottom bars (practice). Pad 2.8 x 600
     ===================================================================================================== */
  var P4 = { dia: 12, s: 250, run: -1, res: null, since: 9 }, RUN4 = 4.6;
  function build4(g) { var o = { g: g, ups: [] }; for (var i = 0; i < 5; i++) { var a = L.force.arrow({ r: 0.011 }); g.add(a); o.ups.push(a); } o.tgt = qt(2.74, 0.06, 0.06); g.add(o.tgt); o.dS = L.view.dim(S, { parent: g }); return o; }
  function refresh4(o) {
    var P = makePad(2.8, 600, 'p'); showPad(P); building(true); backfilled(P); padBars(P, P4.dia, P4.s);
    if (!St.cam) S.path([{ t: 0, p: [1.7, 0.35, 3.3], q: [0, -1.0, -0.45] }], 0);
    L.view.xray([P.split.back, P.split.face], 0.72); if (P.inner) P.inner.visible = true;
    var r = P4.res, a = P4.run < 0 ? -1 : P4.run, ld = a < 0 ? 0 : sm(a, 0, 1.0);
    P.bu.uA.value = 1.4; P.bu.uW.value = 0; P.bu.uI.value = 0.6 * ld;
    /* the soil pushes up: arrows under the pad; the pad's edges lift a hair (drawn larger); the bottom is pulled */
    o.ups.forEach(function (ar, i) { var x = -1.2 + i * 0.6; ar.fade(ld * (1 - sm(a, 4.0, 4.5))); ar.set(V(x, PB - BL - 0.55, ZC + 0.02), V(0, 1, 0), 0.45); });
    var lift = 0.03 * ld, fail = r && a >= 0 && !r.ok;
    P.split.deform(lift > 0.0005 ? function (x) { var u = Math.abs(x) / 1.4; return [0, lift * u * u, 0]; } : null);
    if (o._fd !== 1) { o._fd = 1; P.split.field(function (x, y) { var u = (y - PB) / 0.6; return u < 0.35 ? 1 - u / 0.35 : -0.5 * (u - 0.35) / 0.65; }); }
    L.force.show(P.split.mats, 0.5 * ld);
    var list = fail ? padCracks(P, 'bend') : (P.cr ? P.cr.list : []); list.forEach(function (c) { c.grow(fail ? sm(a, 1.4, 2.6) : 0); });
    /* the bars crossing that crack: the pull shows in them; too little steel and they neck there */
    if (P.mb) L.force.show(P.mb, fail ? 0.9 * sm(a, 1.6, 2.4) : 0.35 * ld);
    if (P.bx) { var nk = fail ? 0.35 * sm(a, 2.2, 3.4) : 0, pp = P.bx.geometry.attributes.position, r0 = P.bx.userData.rest0;
      if (P.bx.userData.nk !== nk) { P.bx.userData.nk = nk; for (var i = 0; i < pp.count; i++) { var y = r0[3 * i + 1], wx = y - 1.4 + 0.05, f = 1 - nk * (Math.exp(-Math.pow((Math.abs(wx) - HC - 0.02) / 0.03, 2))); pp.setXYZ(i, r0[3 * i] * f, y, r0[3 * i + 2] * f); } pp.needsUpdate = true; P.bx.geometry.computeVertexNormals(); } }
    o.tgt.visible = P4.run < 0; o.tgt.position.set(0, PB + 0.06, ZC);
    var moving = P4.since < 1.6; o.dS.set(V(-0.15 * 0 - P4.s * MM / 2, PB + 0.02, ZC + 0.01), V(P4.s * MM / 2, PB + 0.02, ZC + 0.01), V(0, -0.22, 0)).text(P4.s + ' mm').show(moving ? 1 : 0);
    var rr = X.barsCheck(P4.dia, P4.s), out = document.getElementById('f4out'); if (out) out.innerHTML = 'A<sub>s</sub> = ' + num(rr.as) + ' mm² per m<small> needs ' + num(rr.need) + '</small>';
    if (lift > 0.005) S.note('Shown larger'); else S.note('');
    L.moved();
  }
  function controls4(el) {
    el.innerHTML = '<div class="sc-row"><span>Bar size</span>' + chips('d', [12, 16, 20], P4.dia, function (v) { return 'T' + v; }) + '</div>' +
      '<div class="sc-row"><span>Spacing</span>' + chips('s', [150, 250], P4.s, function (v) { return v + ' mm'; }) + '</div><div id="f4out" class="sc-out"></div>';
    function changed() { P4.run = -1; P4.res = null; P4.since = 0; ctx.result(null); ctx.busy(false); controls4(el); }
    el.querySelectorAll('[data-d]').forEach(function (b) { b.addEventListener('click', function () { P4.dia = +b.dataset.d; changed(); }); });
    el.querySelectorAll('[data-s]').forEach(function (b) { b.addEventListener('click', function () { P4.s = +b.dataset.s; changed(); }); });
    if (G[3]) refresh4(G[3].o);
  }
  function test4() { if (P4.run >= 0 && P4.run < RUN4) return; P4.res = X.barsCheck(P4.dia, P4.s); P4.run = 0; ctx.busy(true); ctx.result(null); }
  function tick4(dt, o) {
    var busy = false; if (P4.since < 1.6) { P4.since += dt; busy = true; }
    if (P4.run >= 0 && P4.run < RUN4) { P4.run = Math.min(RUN4, P4.run + dt); busy = true;
      if (P4.run >= RUN4) { ctx.busy(false); var r = P4.res;
        if (r.ok) { ctx.result(true, num(r.as) + ' mm² per metre takes the pull.'); ctx.done(3); }
        else ctx.result(false, num(r.as) + ' mm² per metre is less than ' + num(r.need) + '. It cracks at the column face.'); } }
    if (busy) refresh4(o); return busy;
  }
  function reset4() { P4.dia = 12; P4.s = 250; P4.run = -1; P4.res = null; P4.since = 9; ctx.result(null); ctx.busy(false); controls4(ctx.controls()); }

  /* =====================================================================================================
     STEP 5 (watch): a 2.0 m pad overloaded: bearing failure of the soil
     ===================================================================================================== */
  /* a bearing failure as it really looks (Terzaghi's general shear): the pad drives a wedge of soil down; the soil on its
     left turns out and up round a curved slip surface and the ground beside it heaves with a scarp where the slip comes
     out; on the right the building holds the ground, so that side only starts to shear. The layers break and offset
     across the slip surface (section face), its line is a ragged soil crack, and the wall above cracks along its joints. */
  function build5(g) {
    var o = { g: g }, B = 2.0, hb = B / 2; o.P = makePad(B, 600, 'w5');
    var tip = YF - hb * 0.95; o.ciL = slipCircle(tip, hb + 2.0); o.ciR = slipCircle(tip, hb + 1.5);
    o.ptsL = arcPts(o.ciL, -1, 60); o.ptsR = arcPts(o.ciR, 1, 60);
    var pl = { o: V(0, 0, ZC + 0.0016), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) };
    /* the slip lines: from the wedge tip out to the ground, ragged soil cracks (the left wide, the right fine) */
    o.slips = [L.force.crack({ plane: pl, path: o.ptsL, width: 0.016, kind: 'soil', seed: 41 }), L.force.crack({ plane: pl, path: o.ptsR, width: 0.007, kind: 'soil', seed: 43 })];
    o.slips.forEach(function (m) { g.add(m); });
    /* the wedge edges: from the pad corners to the tip, they go down with the pad */
    o.wedge = [-1, 1].map(function (sd, i) { var c = L.force.crack({ plane: pl, path: [[sd * hb, YF - 0.004], [sd * hb * 0.5, YF - hb * 0.5], [0, tip]], width: 0.009, kind: 'soil', seed: 45 + i }); o.P.sink.add(c); return c; });
    /* tension cracks in the heaved ground near the scarp, on the cut face top */
    o.tens = [0, 1].map(function (j) { var x = -(hb + 1.25 + j * 0.45), c = L.force.crack({ plane: pl, from: [x, 0.02], angle: -Math.PI / 2 + (j ? 0.2 : -0.15), length: 0.45 - j * 0.12, width: 0.01, branches: 0.2, wander: 0.5, kind: 'soil', seed: 51 + j }); g.add(c); return c; });
    o.arrows = []; for (var i = 0; i < 3; i++) { var a = L.force.arrow({ r: 0.013 }); g.add(a); o.arrows.push(a); }
    o.aC = L.force.arrow({ r: 0.016 }); g.add(o.aC);
    /* the heaved ground on the left: one surface whose edge on the cut is the section's top edge */
    var x0 = -(hb + 2.12), x1 = -hb, z0 = -2.6, nx = 72, nz = 36, hg = new R.PlaneGeometry(x1 - x0, ZC - z0, nx, nz); hg.rotateX(-Math.PI / 2); hg.translate((x0 + x1) / 2, 0.004, (z0 + ZC) / 2);
    o.hv = new R.Mesh(hg, W.mat.soil('site')); o.hv.receiveShadow = true; o.hv.castShadow = true; o.hv.visible = false; g.add(o.hv); o.hv0 = Float32Array.from(hg.attributes.position.array);
    /* the wall above cracks in steps along its joints, up from the corner over the settling column (80 mm courses) */
    var path = [], rr = W.rng(77), x = 0.06, y = 0.0064 + 0.08 * 2;
    path.push([x, y]); while (y < 2.3 && x < 3.2) { x += 0.08 + rr() * 0.11; path.push([x, y]); y += 0.08; path.push([x + (rr() - 0.5) * 0.012, y]); }
    o.wc = L.force.crack({ plane: { o: V(HC, 0, ZC + 0.0024), u: V(1, 0, 0), v: V(0, 1, 0), n: V(0, 0, 1) }, path: path, width: 0.007, kind: 'brick', seed: 77 }); g.add(o.wc);
    o.T = Math.max(13.5, dur('s5') + 5);
    return o;
  }
  function heave5(o, ph) {
    var k = Math.round(ph * 1e4); if (o._hk === k) return; o._hk = k;
    var g = o.hv.geometry, p = g.attributes.position, b = o.hv0, hb = o.P.B / 2;
    for (var i = 0; i < p.count; i++) { var x = b[3 * i], z = b[3 * i + 2], y = liftAt(x, o.ciL, ph) * sm(-x, hb, hb + 0.25) * sm(z, -2.6, -1.2); p.setY(i, b[3 * i + 1] + Math.max(0, y)); }
    p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); o.hv.visible = ph < -0.0005;
  }
  function apply5(t, o) {
    var P = o.P; showPad(P); building(true); backfilled(P); padBars(P, 16, 150);
    S.path([{ t: 0, p: [2.6, 1.2, 10.2], q: [0.2, -0.9, 0] }, { t: 6.0, p: [2.2, 0.8, 9.6], q: [0.2, -1.0, 0], mv: 5.0 }, { t: o.T, p: [3.0, 1.6, 10.6], q: [0.6, -0.4, 0], mv: o.T - 6 }], t);
    var ld = sm(t, 0.6, 2.0), dy = 0.3 * sm(t, 2.2, 6.0), wed = sm(t, 2.6, 4.6), slip = sm(t, 3.6, 6.4), slide = sm(t, 4.8, 8.4), wc = sm(t, 6.4, 9.0);
    var phL = -0.3 * slide / o.ciL.r, phR = 0.035 * slide / o.ciR.r;
    /* the pressure picture gives way to the failure: it fades as the soil starts to shear */
    P.bu.uA.value = 1.0; P.bu.uI.value = 1.0 * ld * (1 - 0.8 * slip); P.bu.uW.value = 0;
    P.bu.uTop.value = PB - BL + DEP / 2 - dy;
    settle(P, dy); section(P, dy, phL, phR, o.ciL, o.ciR); heave5(o, phL);
    o.wedge.forEach(function (c) { c.grow(wed); });
    o.slips[0].grow(slip); o.slips[1].grow(slip * 0.75);
    o.tens.forEach(function (c, j) { c.grow(sm(t, 6.0 + j * 0.6, 8.6 + j * 0.4)); });
    /* the arrows: the soil moving out along the slip on the left, and up where it heaves */
    [[20, 26], [38, 44], [52, 58]].forEach(function (ij, i) { var a = o.arrows[i], p = o.ptsL[ij[0]], q = o.ptsL[ij[1]], d = V(q[0] - p[0], q[1] - p[1], 0).normalize();
      a.fade(slide * (1 - sm(t, o.T - 1.5, o.T - 0.5))); a.set(V(p[0] - d.y * 0.16, p[1] + d.x * 0.16, ZC + 0.03), d, 0.5); });
    o.aC.fade(ld * (1 - sm(t, o.T - 1.5, o.T - 0.5))); o.aC.set(V(0.3, LV + 1.25, 0.05), V(0, -1, 0), 1.1);
    o.wc.grow(wc);
    S.note(dy > 0.02 ? 'Shown larger' : '');
  }

  var FX = {
    q: '<p class="fx">q = N / B²</p><p class="note">N = G<sub>k</sub> + Q<sub>k</sub> = 1000 + 350 = 1350 kN. The soil can bear 200 kN/m².</p>',
    v: '<p class="fx">v = V / (u d) &lt; v<sub>c</sub></p><p class="note">u: the ring 1.5 d from the column faces. P<sub>u</sub> = 1.4 × 1000 + 1.6 × 350 = 1960 kN.</p>',
    as: '<p class="fx">A<sub>s</sub> = A<sub>bar</sub> × 1000 / s</p><p class="note">The moment at the column face needs 900 mm² per metre.</p>'
  };
  var CSS = '#dB .fx{font:italic 600 17px Georgia,serif;margin:8px 0 0}#dB .note{margin:2px 0 6px}#dB p{margin:4px 0}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:7px 0;font-size:13px}' +
    '.sc-chips{display:flex;gap:5px}.sc-chips button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:5px 8px;font-size:12.5px;color:#fff}.sc-chips button:hover{background:rgba(255,255,255,.12)}.sc-chips button.on{border-color:#2f9e44;background:rgba(47,158,68,.25)}' +
    '.sc-out{border-top:1px solid rgba(255,255,255,.14);padding:7px 0 2px;font-size:13px;font-variant-numeric:tabular-nums}.sc-out small{opacity:.75;margin-left:6px}';
  var STEPS = [
    { build: build1, apply: apply1, wide: true, tools: { fx: FX.q } },
    { build: build2, practice: true, enter: refresh2, tick: tick2, controls: controls2, test: test2, reset: reset2, tools: { fx: FX.q } },
    { build: build3, practice: true, enter: refresh3, tick: tick3, controls: controls3, test: test3, reset: reset3, tools: { fx: FX.v } },
    { build: build4, practice: true, enter: refresh4, tick: tick4, controls: controls4, test: test4, reset: reset4, tools: { fx: FX.as } },
    { build: build5, apply: apply5, wide: true, tools: { fx: FX.q } }
  ];
  function applyNow() { var st = STEPS[St.k]; if (st && st.apply && G[St.k]) st.apply(St.t, G[St.k].o); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !G[St.k]) return;
    if (St.playing && dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; if (!st.practice) ctx.done(St.k); } applyNow(); S.moved(); }
    if (st.tick && st.tick(dt, G[St.k].o)) S.moved();
  }
  /* every step starts calm: no settlement, no cracks, no tones */
  function calm() {
    Object.keys(PADS).forEach(function (k) { L.view.xray([PADS[k].split.back, PADS[k].split.face], 0); });
    Object.keys(PADS).forEach(function (k) { var P = PADS[k]; P.sink.position.y = 0; P.split.deform(null); P.col.position.y = 0; L.force.show(P.split.mats, 0); if (P.cr) P.cr.list.forEach(function (c) { c.grow(0); }); P.bu.uTop.value = PB - BL + DEP / 2; P.bu.uW.value = 0; P._secK = null; });
    SITE._fk = null; SITE.g.F.bend(null, SITE.g.F.recs.concat(SITE.g.F.cols.map(function (c) { return c.joint; }))); SITE.g.wall.bend(null); var u = SITE.g.strata.userData.u; if (u && u.uPad) u.uPad.value.set(0, 1, 0, -99);
  }

  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib().then(function (Lb) { return Promise.all([ctx.script('lib/bldg.js'), ctx.script('lib/site.js')]).then(function () { window.V4Lib.bldg(Lb); window.V4Lib.site(Lb); return Lb; }); }),
        ctx.script(ctx.base + 'calc.js').then(function () { return ctx.script(ctx.base + 'rules.js'); })];
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; X = window.V4Footing;
        var st = document.createElement('style'); st.id = 'ftcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 10 }); S.tick = tick;
        S.sun.position.set(-0.55, 0.62, 0.72).normalize().multiplyScalar(24);
        SITE = { g: buildSite() };
        window.__v4scene = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); if (St.T > 0) ctx.caption(LINES['s' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p2: P2.B, p3: P3.h, p4: [P4.dia, P4.s] }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, G: G, S: S, lines: LINES, cues: cues,
          set2: function (B) { St.cam = false; P2.B = B; P2.run = -1; P2.res = null; P2.since = 0; calm(); controls2(ctx.controls()); },
          set3: function (h) { St.cam = false; P3.h = h; P3.run = -1; P3.res = null; P3.since = 0; calm(); controls3(ctx.controls()); },
          set4: function (d, s) { St.cam = false; P4.dia = d; P4.s = s; P4.run = -1; P4.res = null; P4.since = 0; calm(); controls4(ctx.controls()); },
          run: function (k, t) { var P = [null, P2, P3, P4][k]; if (P && P.run >= 0) { P.run = t; [null, refresh2, refresh3, refresh4][k](G[k].o); S.draw(); } }
        };
        return S.ready;
      });
    },
    enter: function (k) {
      var st = STEPS[k]; G.forEach(function (g, i) { if (g) g.visible = i === k; });
      S.hold(true); S.note(''); S.home(); S.wide(!!(st && st.wide)); St.k = k; St.t = 0; St.playing = false; St.T = 0; St.cam = false;
      if (!st) { S.hold(false); S.draw(); return; }
      calm();
      if (!G[k]) { var g = new R.Group(); S.scene.add(g); G[k] = g; g.o = st.build(g) || {}; }
      G[k].visible = true; St.T = st.practice ? 0 : G[k].o.T;
      if (k === 1) { P2.run = -1; P2.res = null; } if (k === 2) { P3.run = -1; P3.res = null; } if (k === 3) { P4.run = -1; P4.res = null; }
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
      var s = document.getElementById('ftcss'); if (s) s.remove();
      enterId++; G = []; PADS = {}; SITE = null; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { S.dispose(); S = null; }
    }
  });
})();
