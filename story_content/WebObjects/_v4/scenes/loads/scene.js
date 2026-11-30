/* BDCBD501 v4, Unit 3, scene "Loads" (manual Topic 3.1, T L2551-L2566, numbers T L2796; storyboard fix/v4/STORYBOARD.md, scene 6).
   One classroom bay of the first floor of the reference frame (image39 sizes: columns 300 x 300, beams 300 x 500, slab 150,
   storeys 3.00 m, bays 4.0 m), front open, seen three quarter from outside; the next bay on its left. 2 steps (texts in ../../course.js):
   1 watch (ref 14): a time lapse. The bare slab already carries its own weight (a faint field, a hair of sag); screed and tiles
     are laid, a brick wall rises (the field deepens); a day passes: desks and people come, at night they go, slab, tiles and
     wall stay (the field drops back, never to nothing); next morning they return.
   2 practice (ref 14, ref 13): four switches Off / Dead / Live. Each thing comes onto the floor the real way; two quiet bars
     under the controls grow (slab 4, finishes 1.5, people and furniture 3 kN/m2, T L2796; walls with no number, S-05).
     Test runs a night: what is live leaves, what is dead stays. A wrong answer shows itself: a wall marked live that cannot
     leave, people marked dead whose places stand empty, a load left off still waiting outside.
   Every step is a pure function of its own time (QA: window.__v4scene.at(step, seconds)). Voice: narr/lines.txt, one clip a step. */
(function () {
  'use strict';
  var ID = 'loads', V4 = window.V4;
  var L, R, W, S, ctx, Bd, cues = {}, K = null;
  var St = { k: -1, t: 0, playing: false, T: 0 }, enterId = 0;
  var LINES = {
    l1: 'Dead load never leaves: the slab, its finishes, the walls. Live load comes and goes: people and furniture.',
    l2: 'Add each load to the floor. Say if it is dead or live.'
  };
  /* the frame: grid lines, the first floor at 3.00, the roof at 6.00; the classroom bay is x -2 to 2 */
  var XS = [-6, -2, 2], ZS = [-2, 2], LV = [3, 6], FL = 3.0, SC = 0.04, TT = 0.012;
  var VAL = { slab: 4, fin: 1.5, wall: 1.5, people: 1.5, furn: 1.5 }, LMAX = 10; /* wall 1.5 is only its share of the drawing: no number is shown for it (S-05) */
  var ITEMS = ['fin', 'wall', 'people', 'furn'], TRUTH = { fin: 1, wall: 1, people: 2, furn: 2 }; /* 1 dead, 2 live */

  function cl(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function sm(t, a, b) { var x = cl((t - a) / (b - a)); return x * x * (3 - 2 * x); }
  function dur(key) { return cues[key] && cues[key].dur ? cues[key].dur : LINES[key].length * 0.062; }
  function wt(key, tok, dflt) { var c = cues[key]; if (!c || !c.tokens) return dflt; for (var i = 0; i < c.tokens.length; i++) if (c.tokens[i].toLowerCase() === tok) return c.times[i][0] + 0.1; return dflt; }

  /* exaggerated sag of the classroom floor (drawn about 20 times larger): A metres at the middle, half that at the beams */
  function sag(load) { return 0.08 * load / LMAX; }
  /* the beam on the left grid line (x = -2) is shared with the next bay: its sag dies out over the first 1.2 m of that bay's slab, so the floor never steps */
  function dFn(A) { return A > 0 ? function (x, z) { var w = x >= -2 ? 1 : Math.max(0, 1 + (x + 2) / 1.2); w = w * w * (3 - 2 * w); return 0.5 * A * (L.force.sag(x, 2) + w * L.force.sag(z, 2)); } : null; }

  /* =====================================================================================================
     The one world of the scene (both steps): site, frame, finishes, wall, desks, people, things waiting next door.
     ===================================================================================================== */
  var SEATS = [[-1.2, -0.55], [0, -0.55], [1.2, -0.55], [-1.2, 0.85], [0, 0.85], [1.2, 0.85]]; /* desk centres; pupils face the back wall */
  var SITTERS = [0, 1, 2, 3, 5], KINDS = ['woman_casual', 'man_casual', 'woman_casual', 'man_casual', 'man_suit'];
  /* standing about the room (no desks): along the wall and the open front, clear of the desk places */
  var STANDS = [[-1.4, -1.35, 0.4], [-0.45, -1.45, -0.2], [0.55, -1.3, 2.7], [1.45, -1.4, -2.4], [-0.7, 1.85, 1.2], [0.75, 1.9, 2.9]];
  var WAITP = [[-3.05, -0.55, 1.75], [-2.55, -0.2, 1.35], [-3.4, -0.05, 2.1], [-2.8, 0.3, 1.5], [-3.55, 0.6, 1.25], [-2.5, 0.75, 1.9]]; /* the group next door, facing the classroom */
  function build(g) {
    var o = {};
    o.ground = Bd.ground({ x0: -26, x1: 22, z0: -18, z1: 26, y: 0 }); g.add(o.ground);
    o.F = Bd.frame({ xs: XS, zs: ZS, levels: LV, ground: 0.1, key: 'ld-frame', field: 1.25 }); g.add(o.F.group);
    /* the members that carry the classroom floor: its slab, its four beams, the four columns under it */
    o.slab = o.F.slabs[FL][1];
    o.beams = o.F.beams.filter(function (b) { return b.level === FL && ((b.axis === 'x' && b.a0 === -2) || (b.axis === 'z' && Math.abs(b.at) === 2)); });
    o.cols = o.F.cols.filter(function (c) { return c.storey === 0 && Math.abs(c.x) === 2; });
    o.F.recs.forEach(function (r) { L.force.field(r.mesh, null); });
    L.force.field(o.slab.mesh, function (x, y, z) { var s = Math.sqrt(0.5 * (L.force.sag(x, 2) + L.force.sag(z, 2))); return -s * Math.max(-1, Math.min(1, (y - (FL - 0.075)) / 0.03)); });
    o.beams.forEach(function (b) { L.force.field(b.mesh, function (x, y, z) { var s = Math.sqrt(L.force.sag(b.axis === 'x' ? x : z, 2)); return -s * Math.max(-1, Math.min(1, (y - (FL - 0.26)) / 0.07)); }); });
    o.cols.forEach(function (c) { L.force.field(c.mesh, function () { return -0.9; }); }); /* the capped tone (24 percent at most) keeps it a tint, never paint */
    o.bendList = [o.slab, o.F.slabs[FL][0]].concat(o.beams);
    /* the load on the floor: a row of thin arrows along its front, length follows kN/m2, shown only while the load changes */
    o.arrows = [-1.6, -0.8, 0, 0.8, 1.6].map(function (x) { var a = Bd.arrow({ r: 0.012 }); /* light core, dark edge: reads at night too */ a.userData.x = x; g.add(a); return a; });
    /* finishes over the classroom bay: from the wall's face to the slab's front edge */
    o.fin = Bd.finishes({ x0: -2, x1: 2.15, z0: -2 + 0.115, z1: 2.15, y: FL, screed: SC, tile: TT }); g.add(o.fin.group);
    o.wall = Bd.wall({ x0: -1.85, x1: 1.85, z: -2, t: 0.23, y0: FL, h: 2.5 }); g.add(o.wall.mesh);
    /* the rest line of the front beam's soffit while the sag is drawn */
    var rg = new R.BufferGeometry().setFromPoints([new R.Vector3(-1.85, FL - 0.5, 2.153), new R.Vector3(1.85, FL - 0.5, 2.153)]);
    o.rest = new R.Line(rg, new R.LineDashedMaterial({ color: 0x14171b, dashSize: 0.05, gapSize: 0.035, transparent: true, opacity: 0 })); o.rest.computeLineDistances(); o.rest.visible = false; g.add(o.rest);
    /* waiting next door (step 2): bricks and cement bags, desks, the group of people */
    o.bricks = Bd.bricks({ nx: 4, nz: 4, ny: 8, seed: 9 }); o.bricks.position.set(-5.35, FL, -1.4); g.add(o.bricks);
    o.cartons = new R.Group(); o.cartons.userData.cartons = []; /* tile cartons removed (28 Nov lead review: non core, not real) */
    o.bags = Bd.bags({ n: 8 }); o.bags.position.set(-2.95, FL, -1.4); o.bags.rotation.y = 0.08; g.add(o.bags);
    o.target = L.view.target(4.15, 0.07, 4.04); o.target.position.set(0.075, FL + 0.035, 0.1325); o.target.visible = false; g.add(o.target);
    return o;
  }
  /* people and furniture: loaded in mount (before the first frame), each a clone that can fade */
  function buildMovers(g, o) {
    var jobs = [];
    o.desks = []; o.sit = []; o.stand = []; o.teacher = null;
    SEATS.forEach(function (s, i) {
      jobs.push(Bd.furniture('desk').then(function (d) { d.rotation.y = Math.PI; g.add(d); o.desks[i] = { obj: d, x: s[0], z: s[1], wx: -5.55 + (i % 3) * 0.62, wz: 0.35 + Math.floor(i / 3) * 0.95, ry: Math.PI, wry: Math.PI }; }));
      jobs.push(Bd.furniture('chair').then(function (c) { c.rotation.y = Math.PI; g.add(c); o.desks[i + 6] = { obj: c, x: s[0], z: s[1] + 0.55, wx: -5.55 + (i % 3) * 0.62, wz: 0.85 + Math.floor(i / 3) * 0.95, ry: Math.PI, wry: Math.PI }; }));
    });
    SITTERS.forEach(function (si, j) {
      jobs.push(Bd.person(KINDS[j], 'sit').then(function (p) { g.add(p); o.sit[j] = { obj: p, x: SEATS[si][0], z: SEATS[si][1] + 0.55, ry: Math.PI }; }));
    });
    KINDS.concat(['woman_suit']).forEach(function (kd, j) {
      jobs.push(Bd.person(kd, 'stand').then(function (p) { g.add(p); o.stand[j] = { obj: p, x: STANDS[j][0], z: STANDS[j][1], ry: STANDS[j][2], wx: WAITP[j][0], wz: WAITP[j][1], wry: WAITP[j][2] }; }));
    });
    jobs.push(Bd.person('woman_suit', 'stand').then(function (p) { g.add(p); o.teacher = { obj: p, x: 0.35, z: -1.45, ry: 0.15 }; }));
    return Promise.all(jobs);
  }
  /* a mover between two places (a time lapse): u 0 at w (or gone when there is no w), 1 at its place; drift: m it travels while fading */
  function place(m, u, y, A, drift) {
    var hasW = m.wx != null, at = u >= 0.5 || !hasW, a, x, z, ry;
    if (!hasW) { a = cl(u * 1.6); x = m.x + (drift || 0) * (1 - u); z = m.z; ry = m.ry; }
    else if (at) { a = cl((u - 0.5) * 2); x = m.x + (m.wx - m.x) * 0.08 * (1 - a); z = m.z + (m.wz - m.z) * 0.08 * (1 - a); ry = m.ry; }
    else { a = cl(1 - u * 2); x = m.wx + (m.x - m.wx) * 0.08 * (1 - a); z = m.wz + (m.z - m.wz) * 0.08 * (1 - a); ry = m.wry; }
    var fn = dFn(A), inside = x > -2 && x < 2.15;
    m.obj.position.set(x, (at || !hasW ? y : FL) - (inside && fn ? fn(x, z) : 0), z); m.obj.rotation.y = ry; Bd.fade(m.obj, a);
  }
  /* the state of the floor: fin, wall (0..1 laid), furn, people (0..1 there), seated (people sit when the desks are there) */
  function show(o, s) {
    var load = VAL.slab + VAL.fin * s.fin + VAL.wall * s.wall + VAL.furn * s.furn + VAL.people * s.people, A = s.sagOn ? sag(load) : 0, fn = dFn(A);
    o.fin.lay(s.fin); o.wall.build(s.wall);
    /* bend only when the sag changes (the vertex work is the costly part on a slow PC) */
    var bk = A.toFixed(5) + ':' + o.fin.u + ':' + o.wall.k; if (o._bk !== bk) { o._bk = bk; o.F.bend(fn, o.bendList); o.fin.bend(fn); o.wall.bend(fn); }
    var mats = [o.F.mat]; L.force.show(mats, s.field == null ? load / LMAX : s.field);
    o.rest.material.opacity = 0.75 * cl(A / 0.02) * (s.restA == null ? 1 : s.restA); o.rest.visible = o.rest.material.opacity > 0.01;
    var y = FL + (s.fin > 0.45 ? SC + TT : s.fin > 0 ? SC : 0), q = 0.35;
    function stg(u, i, n) { return cl(u * (1 + q) - q * i / n); }
    function mv(m, u, over) { var c = s.wait ? m : { obj: m.obj, x: m.x, z: m.z, ry: m.ry }; if (over) { c = Object.assign({}, c, over); } place(c, u, y, A, s.wait ? 0 : s.drift); }
    o.desks.forEach(function (m, i) { mv(m, stg(s.furn, i % 6, 5)); });
    /* people sit when the desks are there, otherwise they stand about the room; next door they wait standing */
    var sitting = s.furn > 0.99;
    o.sit.forEach(function (m, j) { var u = stg(s.people, j, 5); place({ obj: m.obj, x: m.x, z: m.z, ry: m.ry }, sitting ? (s.wait ? cl((u - 0.5) * 2) : u) : 0, y, A, s.wait ? 0 : s.drift); });
    o.stand.forEach(function (m, j) {
      var u = stg(s.people, j, 5);
      if (!s.wait) { Bd.fade(m.obj, 0); return; }
      if (sitting) { if (j === 5) mv(m, u, { x: o.teacher.x, z: o.teacher.z, ry: o.teacher.ry }); else mv(m, Math.min(u, 0.5)); }
      else mv(m, u);
    });
    if (s.wait) Bd.fade(o.teacher.obj, 0); else place({ obj: o.teacher.obj, x: o.teacher.x, z: o.teacher.z, ry: o.teacher.ry }, stg(s.people, 5, 5), y, A, s.drift);
    return load;
  }

  var DOWN = null;
  function arrows(o, load, A, fin, a) {
    DOWN = DOWN || new R.Vector3(0, -1, 0); var fn = dFn(A), z = 2.02, len = 0.11 * load;
    o.arrows.forEach(function (ar) { var x = ar.userData.x, top = FL + (fin > 0.45 ? SC + TT : fin > 0 ? SC : 0) - (fn ? fn(x, z) : 0);
      ar.fade(a); ar.set(new R.Vector3(x, top + len, z), DOWN, len); });
  }
  var HEMI = null;
  /* daylight: dl 1 day, 0 night (a time lapse dims and warms the light, the sky darkens) */
  function light(dl) {
    if (HEMI === null) { HEMI = 0; S.scene.traverse(function (o) { if (o.isHemisphereLight) HEMI = { l: o, i: o.intensity }; }); }
    if (HEMI) HEMI.l.intensity = HEMI.i * (0.3 + 0.7 * dl);
    var ren = ctx.renderer(); S.sun.intensity = 3.1 * (0.12 + 0.88 * dl); S.sun.color.setRGB(1, 0.94 - 0.12 * (1 - dl), 0.86 - 0.25 * (1 - dl));
    ren.toneMappingExposure = 1.12 * (0.42 + 0.58 * dl); if (S.scene.fog) S.scene.fog.color.setHex(0xc9ccd0).multiplyScalar(0.25 + 0.75 * dl); if (S.scene.environment) S.scene.backgroundIntensity = 0.9 * (0.25 + 0.75 * dl);
  }

  /* =====================================================================================================
     STEP 1 (watch): the time lapse
     ===================================================================================================== */
  function T1() {
    var c = {}; c.slab = wt('l1', 'slab', 1.9); c.fin = Math.max(c.slab + 0.6, wt('l1', 'finishes', 2.7)); c.walls = Math.max(c.fin + 0.8, wt('l1', 'walls', 3.5));
    c.live = wt('l1', 'live', 4.6); c.people = wt('l1', 'people', 6.2); c.furn = wt('l1', 'furniture', 6.9);
    c.F0 = c.fin; c.F1 = c.fin + 2.4; c.W0 = c.walls; c.W1 = c.walls + 2.8;
    c.D0 = Math.max(c.W1 + 0.2, c.furn); c.D1 = c.D0 + 1.6; c.P0 = c.D1; c.P1 = c.P0 + 1.6;
    c.E0 = c.P1 + 1.6; c.E1 = c.E0 + 1.4; c.L0 = c.E0 + 0.5; c.M0 = c.L0 + 4.2; c.M1 = c.M0 + 1.2; c.R0 = c.M0 + 0.5;
    c.T = Math.max(dur('l1') + 3, c.R0 + 2.4 + 1.6); return c;
  }
  function load1(t, c) {
    var furn = cl(sm(t, c.D0, c.D1) - sm(t, c.L0 + 1.0, c.L0 + 2.4) + sm(t, c.R0, c.R0 + 1.4)), people = cl(sm(t, c.P0, c.P1) - sm(t, c.L0, c.L0 + 1.4) + sm(t, c.R0 + 1.0, c.R0 + 2.4));
    return sm(t, 0.2, 1.4) * (VAL.slab + VAL.fin * sm(t, c.F0, c.F1) + VAL.wall * sm(t, c.W0, c.W1) + VAL.furn * furn + VAL.people * people);
  }
  function apply1(t, o) {
    var c = o.c, T = c.T;
    S.path([{ t: 0, p: [6.3, 6.1, 8.9], q: [-0.2, 3.55, 0.0] }, { t: T, p: [5.0, 5.5, 7.4], q: [-0.1, 3.5, -0.25], mv: T }], t);
    var fin = sm(t, c.F0, c.F1), wall = sm(t, c.W0, c.W1);
    /* people leave first, then the desks are carried out; in the morning the desks come back first, then the people */
    var furn = cl(sm(t, c.D0, c.D1) - sm(t, c.L0 + 1.0, c.L0 + 2.4) + sm(t, c.R0, c.R0 + 1.4)), people = cl(sm(t, c.P0, c.P1) - sm(t, c.L0, c.L0 + 1.4) + sm(t, c.R0 + 1.0, c.R0 + 2.4));
    var dl = 1 - sm(t, c.E0, c.E1) + sm(t, c.M0, c.M1);
    var sw = sm(t, 0.2, 1.4);
    /* people leave before the desks are carried out and sit again only once the desks are back */
    var load = show(o, { fin: fin, wall: wall, furn: furn, people: people, sagOn: true, drift: 0.9, field: null, restA: sw });
    L.force.show([o.F.mat], sw * load / LMAX);
    if (sw < 1) { var A = sag(load) * sw, fn = dFn(A); o._bk = null; o.F.bend(fn, o.bendList); o.fin.bend(fn); o.wall.bend(fn); }
    o.bricks.visible = o.cartons.visible = o.bags.visible = false;
    var lt = load1(t, c), ch = Math.max(Math.abs(lt - load1(t - 1.3, c)), Math.abs(load1(t + 0.5, c) - lt));
    arrows(o, lt, sag(load) * sw, fin, t < T - 0.05 ? cl(ch * 3) : 0);
    light(dl);
    S.note(sw > 0.3 && t < T - 0.05 ? 'Shown larger' : '');
  }

  /* =====================================================================================================
     STEP 2 (practice): four switches; Test runs a night
     ===================================================================================================== */
  var P = { v: { fin: 0, wall: 0, people: 0, furn: 0 }, u: { fin: 0, wall: 0, people: 0, furn: 0 }, run: -1, res: null, since: {}, slabSince: 9, still: 9 };
  var RUN = 5.0, SPEED = 1 / 2.4;
  /* a number shows while its part moves and 1.8 s after it settles: P.since[k] is the time since it settled */
  function sn(k) { return P.since[k] == null ? 9 : P.since[k]; }
  /* the night of the Test: people leave, then the desks are carried out; after a pass the desks come back first, then the people */
  function gones(r, a) {
    if (!r) return { fin: 0, wall: 0, people: 0, furn: 0 };
    return { fin: 0, wall: 0, people: sm(a, 0.8, 1.6) * (1 - (r.ok ? sm(a, 4.0, 4.8) : 0)), furn: sm(a, 1.4, 2.2) * (1 - (r.ok ? sm(a, 3.4, 4.1) : 0)) };
  }
  function check() {
    var off = ITEMS.filter(function (k) { return !P.v[k]; }), wrong = ITEMS.filter(function (k) { return P.v[k] && P.v[k] !== TRUTH[k]; });
    return { ok: !off.length && !wrong.length, off: off, wrong: wrong };
  }
  var MSG = {
    off: { fin: 'Every load counts. The finishes are still outside.', wall: 'Every load counts. The wall is not built.', people: 'Every load counts. The people are still outside.', furn: 'Every load counts. The desks are still outside.' },
    wrong: { fin: 'The tiles stay at night. Finishes are dead load.', wall: 'The wall stays at night. Walls are dead load.', people: 'People go home at night. People are live load.', furn: 'Desks can be carried out. Furniture is live load.' }
  };
  function apply2(o) {
    var r = P.res, a = P.run < 0 ? 0 : P.run;
    if (!St.cam) S.path([{ t: 0, p: [-1.5, 6.7, 12.4], q: [-2.05, 3.3, -0.3] }], 0);
    /* the night of the Test: what is live really leaves (whatever it was marked), what is dead stays */
    var night = r ? sm(a, 0.2, 1.2) * (1 - sm(a, 3.6, 4.6)) : 0, G = gones(r, a);
    var u = P.u, s = { fin: u.fin, wall: u.wall, furn: u.furn * (1 - G.furn), people: u.people * (1 - G.people), sagOn: true, wait: true };
    var load = show(o, s);
    /* things waiting next door shrink as they are used */
    o.bricks.visible = o.cartons.visible = o.bags.visible = true;
    var nb = o.bricks.children[0], NB = 128; nb.count = Math.round(NB * (1 - u.wall)); nb.visible = nb.count > 0;
    (o.cartons.userData.cartons || o.cartons.children.slice(10)).forEach(function (b, i) { b.visible = i < Math.round(8 * (1 - cl((u.fin - 0.45) / 0.55))); });
    (o.bags.userData.bags || o.bags.children.slice(10)).forEach(function (b, i) { b.visible = i < Math.round(8 * (1 - cl(u.fin / 0.45))); });
    L.force.show([o.F.mat], load / LMAX);
    arrows(o, load, sag(load), u.fin, 1 - sm(P.still, 1.0, 1.8));
    light(1 - 0.85 * night);
    o.target.visible = P.run < 0 && !r;
    /* the marks on what is wrong, after the night has shown it */
    var mk = r && !r.ok ? sm(a, 2.1, 2.6) * (a < RUN ? 0.65 + 0.35 * Math.cos((a - 2.6) * 4.2) : 0.85) : 0;
    Object.keys(o.marks).forEach(function (k) { o.marks[k].pulse(r && (r.off.indexOf(k) >= 0 || r.wrong.indexOf(k) >= 0) ? mk : 0); });
    S.note(load > 0 ? 'Shown larger' : '');
    bars(o);
  }
  function marks(o) {
    var B3 = function (x0, y0, z0, x1, y1, z1) { return new R.Box3(new R.Vector3(x0, y0, z0), new R.Vector3(x1, y1, z1)); };
    var m = {};
    /* wrong ones: a dead thing marked live stays (its own outline); a live thing marked dead leaves (the outline of where it was) */
    m.fin = Bd.mark(B3(-2, FL, -1.885, 2.15, FL + 0.06, 2.15), 0.02); m.wall = Bd.mark(B3(-1.85, FL, -2.115, 1.85, FL + 2.48, -1.885), 0.03);
    m.people = Bd.mark(B3(-1.6, FL, -1.7, 1.6, FL + 1.6, 1.75), 0.02); m.furn = Bd.mark(B3(-1.65, FL, -0.85, 1.65, FL + 0.8, 1.65), 0.02);
    /* left off: the thing still waiting next door */
    m.offfin = Bd.mark(B3(-4.7, FL, -2.0, -2.3, FL + 0.6, -0.85), 0.03); m.offwall = Bd.mark(B3(-5.85, FL, -1.65, -4.85, FL + 0.6, -1.15), 0.03);
    m.offpeople = Bd.mark(B3(-3.9, FL, -0.85, -2.15, FL + 1.85, 1.05), 0.03); m.offfurn = Bd.mark(B3(-5.95, FL, 0.0, -4.15, FL + 0.85, 2.05), 0.03);
    Object.keys(m).forEach(function (k) { o.g.add(m[k]); });
    o.marks = {};
    ITEMS.forEach(function (k) { o.marks[k] = { pulse: function (a) { var on = P.v[k] ? m[k] : m['off' + k], other = P.v[k] ? m['off' + k] : m[k]; other.pulse(0); on.pulse(a); } }; });
  }
  /* the two quiet bars: dead and live load on the floor, kN/m2; a number shows only while its part moves */
  function bars(o) {
    var el = document.getElementById('ldbars'); if (!el) return;
    var u = P.u, r = P.res, a = P.run < 0 ? 0 : P.run, G = gones(r, a);
    var segs = { 1: [['slab', VAL.slab, 1]], 2: [] };
    ITEMS.forEach(function (k) { var v = P.v[k]; if (!v) return; segs[v].push([k, VAL[k] * u[k], TRUTH[k] === 2 ? 1 - G[k] : 1]); });
    [1, 2].forEach(function (b) {
      var row = el.querySelector('[data-b="' + b + '"] .ld-bar'), html = '', x = 0, lab = '', lx = 0;
      segs[b].forEach(function (sg) {
        var w = 100 * sg[1] / LMAX, full = w * sg[2], empty = w - full;
        html += '<i class="ld-s ld-' + sg[0] + '" style="left:' + x.toFixed(2) + '%;width:' + full.toFixed(2) + '%"></i>';
        if (empty > 0.3) html += '<i class="ld-s ld-gone" style="left:' + (x + full).toFixed(2) + '%;width:' + empty.toFixed(2) + '%"></i>';
        /* the number of the part that is moving: slab 4, finishes 1.5, people and furniture together 3 when both are on this bar */
        var moving = sg[0] === 'slab' ? P.slabSince < 2.2 : sn(sg[0]) < 1.8 && sg[1] > 0.01;
        if (moving) { var n = sg[0] === 'slab' ? '4' : sg[0] === 'fin' ? '1.5' : (sg[0] === 'people' || sg[0] === 'furn') && P.v.people === P.v.furn && u.people > 0.99 && u.furn > 0.99 ? '3' : ''; if (n) { lab = n; lx = sg[0] === 'people' || sg[0] === 'furn' ? x + w - 100 * (VAL.people + VAL.furn) / LMAX / 2 : x + w / 2; } }
        x += w;
      });
      row.innerHTML = html + (lab ? '<b style="left:' + lx.toFixed(2) + '%">' + lab + '</b>' : '');
    });
  }
  function controls2(el) {
    var names = { fin: 'Finishes', wall: 'Walls', people: 'People', furn: 'Furniture' }, opts = [[0, 'Off'], [1, 'Dead'], [2, 'Live']];
    el.innerHTML = ITEMS.map(function (k) { return '<div class="sc-row"><span>' + names[k] + '</span><span class="sc-chips ld-sw" data-k="' + k + '">' +
      opts.map(function (op) { return '<button data-v="' + op[0] + '"' + (P.v[k] === op[0] ? ' class="on"' : '') + '>' + op[1] + '</button>'; }).join('') + '</span></div>'; }).join('') +
      '<div id="ldbars">' + [[1, opts[1][1]], [2, opts[2][1]]].map(function (r) { return '<div class="ld-row" data-b="' + r[0] + '"><span>' + r[1] + '</span><span class="ld-bar"></span></div>'; }).join('') + '<small>kN/m²</small></div>';
    el.querySelectorAll('.ld-sw').forEach(function (sw) {
      var k = sw.dataset.k;
      sw.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { set(k, +b.dataset.v); }); });
    });
    if (K) apply2(K);
  }
  function set(k, v) {
    P.v[k] = v; P.since[k] = 0; P.run = -1; P.res = null; ctx.result(null); ctx.busy(false);
    var el = ctx.controls(), sw = el && el.querySelector('.ld-sw[data-k="' + k + '"]');
    if (sw) sw.querySelectorAll('button').forEach(function (b) { b.className = +b.dataset.v === v ? 'on' : ''; });
    if (K) apply2(K);
  }
  function test2() { if (P.run >= 0 && P.run < RUN) return; P.res = check(); P.run = 0; ctx.busy(true); ctx.result(null); }
  function tick2(dt, o) {
    var busy = false, moving = false;
    ITEMS.forEach(function (k) { var goal = P.v[k] ? 1 : 0; if (P.u[k] !== goal) { P.u[k] = goal > P.u[k] ? Math.min(1, P.u[k] + dt * SPEED) : Math.max(0, P.u[k] - dt * SPEED * 1.6); busy = moving = true; P.since[k] = 0; } else if (sn(k) < 1.8) { P.since[k] = sn(k) + dt; busy = true; } });
    if (P.slabSince < 2.2) { P.slabSince += dt; busy = true; }
    if (P.run >= 0 && P.run < RUN) moving = moving || (P.run > 0.7 && P.run < 2.3) || (P.res && P.res.ok && P.run > 3.3);
    if (moving) P.still = 0; else if (P.still < 1.8) { P.still += dt; busy = true; }
    if (P.run >= 0 && P.run < RUN) {
      P.run = Math.min(RUN, P.run + dt); busy = true;
      if (P.run >= RUN) { ctx.busy(false); var r = P.res;
        if (r.ok) { ctx.result(true, 'Right. Dead load stays, live load comes and goes.'); ctx.done(1); }
        else ctx.result(false, r.off.length ? MSG.off[r.off[0]] : MSG.wrong[r.wrong[0]]); }
    }
    if (busy) apply2(o); return busy;
  }
  function reset2() { ITEMS.forEach(function (k) { P.v[k] = 0; P.u[k] = 0; P.since[k] = 9; }); P.run = -1; P.res = null; P.slabSince = 0; ctx.result(null); ctx.busy(false); controls2(ctx.controls()); }

  var FX = '<p class="fx">dead + live</p><p class="note">Slab 4, finishes 1.5, people and furniture 3 kN/m²</p>';
  var CSS = '#dB .fx{font:italic 600 17px Georgia,serif;margin:8px 0 0}#dB .note{margin:2px 0 6px}#dB p{margin:4px 0}' +
    '.sc-row{display:flex;justify-content:space-between;align-items:center;gap:10px;border-top:1px solid rgba(255,255,255,.14);padding:6px 0;font-size:13px}' +
    '.sc-chips{display:flex;gap:4px}.sc-chips button{border:1px solid rgba(255,255,255,.45);border-radius:4px;padding:4px 8px;font-size:12.5px;color:#fff;min-width:44px}.sc-chips button:hover{background:rgba(255,255,255,.12)}.sc-chips button.on{border-color:#2f9e44;background:rgba(47,158,68,.25)}' +
    '#ldbars{border-top:1px solid rgba(255,255,255,.14);padding:8px 0 2px;font-size:12.5px}#ldbars small{display:block;text-align:right;opacity:.6;font-size:11px;margin-top:2px}' +
    '.ld-row{display:flex;align-items:center;gap:8px;margin:5px 0}.ld-row>span:first-child{width:34px;opacity:.85}' +
    '.ld-bar{position:relative;flex:1;height:10px;border-radius:2px;background:rgba(255,255,255,.08)}' +
    '.ld-s{position:absolute;top:0;bottom:0;border-right:1px solid rgba(20,23,27,.55)}.ld-row[data-b="1"] .ld-s{background:#b4b0a8}.ld-row[data-b="2"] .ld-s{background:#d9d3c4;opacity:.75}' +
    '.ld-s.ld-wall{background:repeating-linear-gradient(135deg,#b4b0a8 0 3px,#8f8b84 3px 5px)!important}.ld-s.ld-gone{background:none!important;border:1px dashed rgba(255,255,255,.7);box-sizing:border-box}' +
    '.ld-bar b{position:absolute;bottom:12px;transform:translateX(-50%);font-weight:600;font-size:12px;font-variant-numeric:tabular-nums}';
  var STEPS = [
    { apply: function (t, o) { apply1(t, o); }, wide: true, tools: { fx: FX } },
    { practice: true, tick: tick2, controls: controls2, test: test2, reset: reset2, tools: { fx: FX } }
  ];

  function applyNow() { if (!K) return; if (St.k === 0) apply1(St.t, K); else if (St.k === 1) apply2(K); }
  function tick(dt) {
    var st = STEPS[St.k]; if (!st || !K) return;
    if (St.playing && dt > 0) { St.t += dt; if (St.t >= St.T) { St.t = St.T; St.playing = false; if (!st.practice) ctx.done(St.k); } applyNow(); S.moved(); }
    if (st.tick && st.tick(dt, K)) S.moved();
  }

  /* compile every material once with everything shown (tiles, bricks, arrows, people, marks are hidden at the step gate), so
     nothing compiles in the middle of a step on a slow PC */
  function warm(g) {
    var hid = [], ren = ctx.renderer();
    g.traverse(function (o) { if (!o.visible) { hid.push(o); o.visible = true; } });
    K.fin.group.children.forEach(function (m) { m.geometry.setDrawRange(0, Infinity); });
    try { ren.compile(S.scene, S.cam); } catch (e) { console.error(e); }
    hid.forEach(function (o) { o.visible = false; }); K.fin.u = -1; K.fin.lay(0);
  }
  V4.scene(ID, {
    steps: STEPS,
    mount: function (c) {
      ctx = c;
      var jobs = [ctx.lib().then(function (Lb) { return ctx.script('lib/bldg.js').then(function () { window.V4Lib.bldg(Lb); return Lb; }); })];
      jobs.push(ctx.lib().then(function (Lp) { return ctx.script(ctx.base + '../../lib/props.js').then(function () { return window.V4Lib.props(Lp).ready(['cement_bag', 'pallet']); }); })); /* real props (lib/props.js) */
      Object.keys(LINES).forEach(function (k) { jobs.push(fetch(ctx.base + 'narr/' + k + '.words.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) { if (j) cues[k] = j; }).catch(function () {})); });
      return Promise.all(jobs).then(function (a) {
        L = a[0]; W = L.W; R = L.THREE; Bd = L.props.dress(Object.create(L.bldg));
        var st = document.createElement('style'); st.id = 'ldcss'; st.textContent = CSS; document.head.appendChild(st);
        S = L.stage(ctx, { backdrop: 'none', shadow: 10 }); S.tick = tick;
        Bd.site(S.scene, { x0: -24, x1: 20, z0: -16, z1: 16 }); /* lead review 28 Nov: a real site around the frame, quiet and far */
        var g = new R.Group(); S.scene.add(g); K = build(g); K.g = g; K.c = T1(); marks(K);
        var hook = {
          at: function (k, t) { if (k !== St.k) V4.go(ctx.scene.first + k); St.playing = false; St.t = Math.min(t, St.T); applyNow(); S.draw(); if (St.T > 0) ctx.caption(LINES['l' + (St.k + 1)]); return { k: St.k, t: St.t, T: St.T }; },
          state: function () { var s = S.state(); return { k: St.k, t: +St.t.toFixed(2), T: +St.T.toFixed(2), playing: St.playing, calls: s.calls, tris: s.tris, tier: s.tier, pixelRatio: s.pixelRatio, p: { v: P.v, run: P.run } }; },
          cam: function (p, q) { St.cam = true; S.look(p, q); S.draw(); }, S: S, K: K, lines: LINES, cues: cues,
          /* QA: set the four switches at once (0 off, 1 dead, 2 live) and let them arrive at once */
          set: function (v) { ITEMS.forEach(function (k, i) { P.v[k] = v[i]; P.u[k] = v[i] ? 1 : 0; P.since[k] = 9; }); P.run = -1; P.res = null; St.cam = false; controls2(ctx.controls()); apply2(K); S.draw(); }
        };
        /* the QA hook appears only when the people, the furniture and the sky light are in */
        return buildMovers(g, K).then(function () { return S.ready; }).then(function () { warm(g); window.__v4scene = hook; });
      });
    },
    enter: function (k) {
      var st = STEPS[k];
      S.hold(true); S.note(''); S.home(); S.wide(!!(st && st.wide)); St.k = k; St.t = 0; St.playing = false; St.T = 0; St.cam = false;
      if (!st) { S.hold(false); S.draw(); return; }
      if (k === 0) { K.c = T1(); St.T = K.c.T; }
      /* the practice starts calm and bare every time it is entered */
      if (k === 1) { ITEMS.forEach(function (i) { P.v[i] = 0; P.u[i] = 0; P.since[i] = 9; }); P.run = -1; P.res = null; P.slabSince = 0; P.still = 9; light(1); ctx.result(null); ctx.busy(false); controls2(ctx.controls()); }
      applyNow(); S.fit();
      var my = ++enterId; ctx.stopVoice(); ctx.caption('');
      ctx.ready(S.scene, S.cam, S.draw).then(function (ok) {
        if (!S || my !== enterId) return; S.hold(false); if (!ok) return; St.playing = St.T > 0; applyNow(); S.draw();
        ctx.say('l' + (k + 1), LINES['l' + (k + 1)]);
      });
    },
    leave: function () { enterId++; if (S) { S.note(''); light(1); } },
    unmount: function () {
      var s = document.getElementById('ldcss'); if (s) s.remove();
      enterId++; St.k = -1; St.playing = false; delete window.__v4scene;
      if (S) { light(1); S.dispose(); S = null; } K = null; HEMI = null;
    }
  });
})();
