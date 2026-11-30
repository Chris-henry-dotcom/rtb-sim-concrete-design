/* BDCBD501 v3 UI kit: the shell every page shares (fix/v3/SPEC-v3.md sections 1, 2, 3 and 5; API in README.md here).
   A lab page loads ../_v3/kit/v3kit.css and ../_v3/kit/v3kit.js after its own scripts and calls V3.lab({...}) once.
   HOME calls V3.home({...}). The engine's own DOM stays in the page (handlers, QA hooks): the kit restyles it, hides
   what SPEC removes, and adds the slim rail, the title bar look, Back/Next, the navy instruction card, the drawers,
   the green 3D target and the safe area. Next, Back and Finish always go through the engine's own buttons
   (#bNext / #bBack, wrapped by design.js for the Done gating), never around them.
   The pure part (V3.util) has node tests: node --test fix/v3/v3kit.test.mjs */
(function (root) {
  'use strict';

  // =====================================================================================================
  // pure part
  // =====================================================================================================
  var LABS = [
    { key: 'intro', name: 'Course intro' },
    { key: 'S1', n: 1, obj: '6AeBzkHLeBG', name: 'Loads and reactions' },
    { key: 'S5', n: 5, obj: '5XdSmlVsMxi', name: 'Soil and footing' },
    { key: 'S4', n: 4, obj: '6GIjRVXDcNR', name: 'Column' },
    { key: 'S3', n: 3, obj: '6hxzl3Sm0FS', name: 'Beam' },
    { key: 'S2', n: 2, obj: '633lajFJhkG', name: 'Slab' },
    { key: 'S6', n: 6, obj: '65NZSCWwIcn', name: 'Whole building' }
  ];
  var HOME_OBJ = '5WpyvI18C4y';
  var SAFE = { x0: 226, y0: 64, x1: 1230, y1: 820 }; // SPEC 1: rail 210 + 16, card at 1250, caption and Back/Next below
  var KEY_INTRO = 'bd5_v3_intro', KEY_GO = 'bd5_v3_go', KEY_AT = 'bd5_v3_at';
  // every lab's tasks and their steps, for the rail rows of labs that are not open on this page (the open lab's own
  // rows come live from its engine and panel). Short rail names, sentence case, the same as each lab's v3.js.
  var PLAN = {
    S1: [{ name: 'Find the reactions', steps: [] }, { name: 'Equal reactions', steps: [] }, { name: 'Load combinations', steps: [] }],
    S5: [{ name: 'Check a footing', steps: ['Width', 'Thickness', 'Bottom bars'] }, { name: 'Design a footing', steps: ['Width', 'Thickness', 'Bottom bars'] }],
    S4: [{ name: 'How columns fail', steps: ['Load', 'Bars', 'Stirrups', 'Size and ends'] }, { name: 'Short column', steps: ['Bars', 'Stirrups'] },
      { name: 'Braced column', steps: ['Bars', 'Stirrups'] }],
    S3: [{ name: 'Beam on two piers', steps: ['Load', 'Bottom bars', 'Stirrups'] }, { name: 'Classroom beam', steps: ['Load', 'Size', 'Bottom bars', 'Stirrups'] }],
    S2: [{ name: 'One way slab', steps: ['Slab and main bars', 'Distribution bars'] }, { name: 'Two way panel', steps: ['Read the drawing', 'Make it pass'] }],
    S6: [{ name: 'Classroom block', steps: ['Slab', 'Beams', 'Columns', 'Footings', 'Test'] }, { name: 'Firm clay', steps: ['Slab', 'Beams', 'Columns', 'Footings', 'Test'] },
      { name: 'Fourth storey', steps: ['Slab', 'Beams', 'Columns', 'Footings', 'Test'] }]
  };
  // the course intro's four units (HOME, V3Intro.unit(n)): rail rows under Course intro, as a lab's tasks
  var INTRO_PLAN = [{ name: 'Unit 1 · Details', steps: [] }, { name: 'Unit 2 · Connections', steps: [] }, { name: 'Unit 3 · Forces', steps: [] }, { name: 'Unit 4 · Design', steps: [] }];
  function labOf(key) { for (var i = 0; i < LABS.length; i++) if (LABS[i].key === key) return LABS[i]; return null; }
  function slotOf(obj) { for (var i = 0; i < LABS.length; i++) if (LABS[i].obj === obj) return LABS[i].key; return null; }
  function safe() { return { x0: SAFE.x0, y0: SAFE.y0, x1: SAFE.x1, y1: SAFE.y1 }; }
  /** m = {finished, sub: {i, n} | null, task: {i, n}} -> {kind: 'sub', i} | {kind: 'engine'} | {kind: 'lab'} */
  function nextMove(m) {
    if (m.finished) return { kind: 'lab' };
    if (m.sub && m.sub.i < m.sub.n - 1) return { kind: 'sub', i: m.sub.i + 1 };
    return { kind: 'engine' };
  }
  function backMove(m) {
    if (m.sub && m.sub.i > 0) return { kind: 'sub', i: m.sub.i - 1 };
    return { kind: 'engine' };
  }
  function nextLabel(m) {
    if (m.finished) return 'Next lab';
    var lastTask = !m.task || m.task.i >= m.task.n - 1, lastSub = !m.sub || m.sub.i >= m.sub.n - 1;
    return lastTask && lastSub ? 'Finish' : 'Next';
  }
  function introDue(s) { try { return !s || s.getItem(KEY_INTRO) !== '1'; } catch (e) { return true; } }
  function introDone(s) { try { if (s) s.setItem(KEY_INTRO, '1'); } catch (e) { /* no storage */ } }
  function setJump(s, key) {
    if (!labOf(key)) throw new Error('v3kit: no lab ' + key);
    try { if (s) s.setItem(KEY_GO, key); } catch (e) { /* no storage */ }
  }
  function takeJump(s) {
    try { var k = s && s.getItem(KEY_GO); if (k) s.removeItem(KEY_GO); return k || null; } catch (e) { return null; }
  }
  function peekJump(s) { try { return (s && s.getItem(KEY_GO)) || null; } catch (e) { return null; } }
  /** the task and step a rail jump into another lab lands on: stored next to the lab key (HOME takes only the key) */
  function setAt(s, at, now) {
    if (!at || !labOf(at.key)) throw new Error('v3kit: no lab ' + (at && at.key));
    try { if (s) s.setItem(KEY_AT, JSON.stringify({ k: at.key, t: at.task == null ? null : +at.task, s: at.sub == null ? null : +at.sub, at: now == null ? Date.now() : now })); } catch (e) { /* no storage */ }
  }
  /** -> {task, sub} when the stored target is this lab's and fresh (60 s); a stale one is dropped, another lab's is left */
  function takeAt(s, key, now) {
    try {
      var raw = s && s.getItem(KEY_AT); if (!raw) return null;
      var o = JSON.parse(raw), t = now == null ? Date.now() : now;
      if (!o || !(t - o.at < 60000)) { s.removeItem(KEY_AT); return null; }
      if (o.k !== key) return null;
      s.removeItem(KEY_AT);
      return { task: o.t, sub: o.s };
    } catch (e) { return null; }
  }
  /** o = {cur: lab key | null, done: {key: true}, tasks: [{name, done}], task: i, subs: [{name, done}], sub: j,
   *       open: {key: true | false} (expanded labs; the current lab is open unless open[cur] === false), plan (default PLAN)}
   *  Every lab can expand to its tasks and every task's steps (none is locked for navigation). Rows of the current lab go
   *  {kind: 'task', i} | {kind: 'sub', i} (a step of the open task) | {kind: 'tsub', task, sub} (a step of another task);
   *  rows of another lab go {kind: 'at', key, task, sub} (sub null = the task's first step). */
  function railRows(o) {
    var rows = [], plan = o.plan || PLAN, open = o.open || {};
    LABS.forEach(function (l) {
      var isCur = o.cur === l.key, pl = plan[l.key] || (l.key === 'intro' ? INTRO_PLAN : []);
      var tasks = isCur && o.tasks && o.tasks.length ? o.tasks : pl.map(function (t) { return { name: t.name }; });
      var exp = isCur ? open[l.key] !== false : !!open[l.key];
      var r = { kind: 'lab', key: l.key, label: l.name, depth: 0, done: !!(o.done && o.done[l.key]), cur: false, open: exp,
        exp: !!(tasks.length > 1 || (pl[0] && pl[0].steps.length) || (isCur && o.subs && o.subs.length)), go: { kind: 'lab', key: l.key } };
      rows.push(r);
      var subs = isCur ? o.subs || [] : [], ti = isCur ? (o.task == null ? 0 : o.task) : -1, one = tasks.length <= 1;
      if (isCur && ((one && !subs.length) || !tasks.length && !subs.length)) r.cur = true;
      if (!exp) return;
      tasks.forEach(function (t, i) {
        var tcur = i === ti, steps = tcur ? subs : ((pl[i] && pl[i].steps) || []).map(function (n) { return { name: n }; });
        function go(j) { return !isCur ? { kind: 'at', key: l.key, task: i, sub: j } : tcur ? (j == null ? { kind: 'task', i: i } : { kind: 'sub', i: j }) : j == null ? { kind: 'task', i: i } : { kind: 'tsub', task: i, sub: j }; }
        if (!one) rows.push({ kind: 'task', label: t.name, depth: 1, done: !!t.done, cur: tcur && !subs.length, go: go(null) });
        steps.forEach(function (s, j) { rows.push({ kind: 'sub', label: s.name, depth: one ? 1 : 2, done: !!s.done, cur: tcur && j === o.sub, go: go(j) }); });
      });
    });
    return rows;
  }
  var util = { LABS: LABS, HOME_OBJ: HOME_OBJ, safe: safe, slotOf: slotOf, labOf: labOf, nextMove: nextMove, backMove: backMove, nextLabel: nextLabel,
    introDue: introDue, introDone: introDone, setJump: setJump, takeJump: takeJump, peekJump: peekJump, setAt: setAt, takeAt: takeAt, railRows: railRows, PLAN: PLAN, INTRO_PLAN: INTRO_PLAN };

  var V3 = { util: util };
  root.V3 = V3;
  var doc = root.document;
  if (!doc) return; // node tests: the pure part only

  // =====================================================================================================
  // DOM helpers
  // =====================================================================================================
  function el(tag, id, cls, html) { var e = doc.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function topStore() { try { return root.top.sessionStorage; } catch (e) { try { return root.sessionStorage; } catch (e2) { return null; } } }
  function player() { try { return root.parent && root.parent !== root && root.parent.GetPlayer ? root.parent.GetPlayer() : null; } catch (e) { return null; } }
  function slGet(n) { var p = player(); try { return p ? p.GetVar(n) : null; } catch (e) { return null; } }
  function labsDone() { var o = {}; LABS.forEach(function (l) { if (l.n && slGet('BB_T' + l.n + '_PracticeDone')) o[l.key] = true; }); return o; }
  var IC = {
    back: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M9 18l6-6-6-6"/></svg>',
    tick: '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    chev: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 5l12 7-12 7z"/></svg>',
    fx: '<span class="v3-fx">fx</span>',
    sec: '<svg viewBox="0 0 24 24"><rect x="5" y="4" width="14" height="16" rx="1"/><circle cx="8.5" cy="7.5" r="1.2"/><circle cx="15.5" cy="7.5" r="1.2"/><circle cx="8.5" cy="16.5" r="1.2"/><circle cx="15.5" cy="16.5" r="1.2"/></svg>',
    cap: '<svg viewBox="0 0 24 24"><path d="M4 18h16"/><path d="M6 18V11M11 18V6M16 18v-9"/></svg>',
    cmp: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="7" height="14" rx="1"/><rect x="14" y="5" width="7" height="14" rx="1"/></svg>',
    eye: '<svg viewBox="0 0 24 24"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    reset: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>'
  };

  // =====================================================================================================
  // pause (SPEC: a pause / play button in the title bar of every page). Pause freezes the narration (the clip stops where
  // it is, the caption and the signer, who follows the clip's time, wait with it), the page's timers (the engine's waits,
  // the caption fallbacks, intro beats, lab.slow), the engine's animations (lab.timeScale 0) and CSS animations. Play goes
  // on from the same point. Next, Back, Test and the rail play on first. hold(true) only holds new narration (the loading
  // board: the lab keeps building underneath, its first line starts when the board fades).
  // =====================================================================================================
  V3.pause = (function () {
    var user = false, held = false, frozen = false, A0 = root.Audio, clips = [], fns = [];
    var T0 = root.setTimeout, C0 = root.clearTimeout, recs = {}, seq = 7000000, U = null, ts = 1;
    function now() { return Date.now(); }
    function arm(id, r) { r.due = now() + r.left; r.h = T0.call(root, function () { delete recs[id]; r.fn.apply(root, r.args); }, r.left); }
    root.setTimeout = function (fn, ms) {
      if (typeof fn !== 'function') return T0.apply(root, arguments);
      var id = ++seq, r = { fn: fn, args: [].slice.call(arguments, 2), left: Math.max(0, +ms || 0), h: null, due: 0 };
      recs[id] = r; if (!frozen) arm(id, r); return id;
    };
    root.clearTimeout = function (id) { var r = recs[id]; if (r) { if (r.h != null) C0.call(root, r.h); delete recs[id]; } else C0.call(root, id); };
    function track(a) {
      var p0 = a.play, z0 = a.pause, st = { want: false, dead: false, p0: p0, z0: z0 };
      a.__v3 = st;
      a.play = function () { st.dead = false; if (frozen || held) { st.want = true; return Promise.resolve(); } return p0.call(a); };
      a.pause = function () { st.want = false; st.dead = true; return z0.call(a); }; // the page's own pause = that clip is over
      clips.push(a);
      if (clips.length > 40) clips = clips.filter(function (c) { return !c.__v3.dead && !c.ended; });
      return a;
    }
    if (A0) { root.Audio = function (src) { return track(src === undefined ? new A0() : new A0(src)); }; root.Audio.prototype = A0.prototype; }
    function media() { return [].slice.call(doc ? doc.querySelectorAll('audio,video') : []).filter(function (m) { return !m.__v3; }); }
    function adopt() { (root.__v3media || []).forEach(function (a) { if (!a.__v3 && !a.ended && a.tagName === 'AUDIO' && !a.isConnected) track(a); }); } // clips a lab started before the kit loaded (v3load.js lists them)
    function apply() {
      adopt();
      var f = user;
      if (f !== frozen) {
        frozen = f;
        var id, r;
        if (f) for (id in recs) { r = recs[id]; if (r.h != null) { C0.call(root, r.h); r.h = null; r.left = Math.max(0, r.due - now()); } }
        else for (id in recs) { r = recs[id]; if (r.h == null) arm(id, r); }
        U = root.__eng && root.__eng.lab;
        if (U) { if (f) { ts = U.timeScale == null ? 1 : U.timeScale; U.timeScale = 0; } else { U.timeScale = ts || 1; U.dirty = true; } }
        media().forEach(function (m) { if (f && !m.paused) { m.__v3p = true; m.pause(); } else if (!f && m.__v3p) { m.__v3p = false; m.play().catch(function () {}); } });
        if (doc && doc.body) doc.body.classList.toggle('v3-paused', f);
      }
      clips.forEach(function (a) {
        var s = a.__v3; if (s.dead || a.ended) return;
        if ((frozen || held) && !a.paused) { s.want = true; s.z0.call(a); } // the narration holds where it is
        else if (!frozen && !held && s.want) { s.want = false; s.p0.call(a).catch(function () {}); }
      });
      fns.forEach(function (fn) { try { fn(frozen); } catch (e) { console.error(e); } });
    }
    // lab.slow() while paused sets the scale to come back to, not the live one
    function wrapSlow() {
      var L = root.__eng && root.__eng.lab; if (!L || !L.slow || L.slow.__v3) return;
      var s0 = L.slow; L.slow = function (k, ms) { var r = s0.apply(L, arguments); if (frozen) { ts = L.timeScale; L.timeScale = 0; } return r; }; L.slow.__v3 = true;
    }
    return {
      set: function (on) { wrapSlow(); on = !!on; if (on === user) return; user = on; apply(); },
      toggle: function () { this.set(!user); },
      hold: function (on) { held = !!on; apply(); },
      get paused() { return user; },
      get held() { return held; },
      onChange: function (fn) { fns.push(fn); },
      _recs: function () { return Object.keys(recs).length; }
    };
  })();
  /** the loading board (v3load.js, in the head of every page) put up before a page change to another lab */
  V3.board = function (key) { if (root.V3Load && root.V3Load.show) root.V3Load.show(key); };
  function pauseButton() {
    var b = el('button', 'v3pause', 'btn ic v3-pause', IC.pause);
    b.type = 'button'; b.title = 'Pause'; b.setAttribute('aria-label', 'Pause'); b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function () { V3.pause.toggle(); });
    V3.pause.onChange(function (on) {
      b.innerHTML = on ? IC.play : IC.pause; b.title = on ? 'Play' : 'Pause'; b.setAttribute('aria-label', b.title); b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('on', on);
    });
    return b;
  }

  // ---- the rail (lab pages and HOME): rows from railRows, click = go
  function buildRail(host) {
    var rail = el('nav', 'v3rail', null, '<div class="v3-mh">Menu</div><div class="v3-list" role="list"></div>');
    rail.setAttribute('aria-label', 'Menu');
    host.appendChild(rail);
    var list = rail.querySelector('.v3-list'), key = '', onGo = null, openMap = {}, last = null, api;
    list.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-i]'); if (!b) return;
      var r = rows[+b.dataset.i]; if (!r) return;
      // the chevron of a lab row (or a click on the open lab's own row) folds or unfolds its tasks and steps
      if (r.kind === 'lab' && r.exp && (e.target.closest('.v3-chev') || r.key === (last && last.cur))) { openMap[r.key] = !r.open; if (last) api.render(last); return; }
      if (onGo && !r.cur) onGo(r.go, r);
    });
    var rows = [];
    return api = {
      el: rail,
      onGo: function (f) { onGo = f; },
      open: openMap,
      render: function (o) {
        last = o;
        var op = {}; for (var k0 in openMap) op[k0] = openMap[k0];
        rows = railRows({ cur: o.cur, done: o.done, tasks: o.tasks, task: o.task, subs: o.subs, sub: o.sub, open: op });
        var k = JSON.stringify(rows); if (k === key) return; key = k;
        list.innerHTML = rows.map(function (r, i) {
          return '<button type="button" role="listitem" data-i="' + i + '" class="v3-row d' + r.depth + (r.cur ? ' cur' : '') + (r.open ? ' open' : '') + (r.done ? ' done' : '') + (r.exp ? ' exp' : '') + '"' +
            (r.cur ? ' aria-current="step"' : '') + (r.exp ? ' aria-expanded="' + r.open + '"' : '') + '>' +
            (r.kind === 'lab' ? '<b class="v3-chev"' + (r.exp ? ' title="' + (r.open ? 'Hide the steps' : 'Show the steps') + '"' : ' aria-hidden="true"') + '>' + (r.exp ? IC.chev : '') + '</b>' : '') +
            '<span>' + esc(r.label) + '</span>' + (r.done ? '<i aria-label="done">' + IC.tick + '</i>' : '') + '</button>';
        }).join('');
        var c = list.querySelector('.cur'); if (c && c.scrollIntoView && (c.offsetTop < list.scrollTop || c.offsetTop > list.scrollTop + list.clientHeight - 30)) list.scrollTop = c.offsetTop - 60;
      }
    };
  }
  function buildNav(host) {
    var nav = el('div', 'v3nav', null, '<button type="button" class="v3-back">' + IC.back + '<span>Back</span></button><button type="button" class="v3-next"><span>Next</span>' + IC.next + '</button>');
    host.appendChild(nav);
    return { el: nav, back: nav.querySelector('.v3-back'), next: nav.querySelector('.v3-next') };
  }

  // =====================================================================================================
  // the green 3D target (SPEC 3): static, one per step, hidden while busy or failed
  // =====================================================================================================
  function makeTarget(THREE, scene, onDirty) {
    var grp = null, key = '', shown = true;
    var GREEN = 0x2f9e44, RIM = 0x16361d;
    function boxOf(src) {
      if (!src) return null;
      if (src.isBox3) return src.clone();
      if (src.box && src.box.isBox3) return src.box.clone();
      if (src.isObject3D) { src.updateMatrixWorld(true); return new THREE.Box3().setFromObject(src); }
      if (Array.isArray(src)) { var b = new THREE.Box3(); src.forEach(function (o) { var x = boxOf(o); if (x && !x.isEmpty()) b.union(x); }); return b; }
      return null;
    }
    function clear() { if (!grp) return; scene.remove(grp); grp.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); grp = null; }
    function dashed(points, closed) {
      var g = new THREE.BufferGeometry().setFromPoints(closed ? points.concat([points[0]]) : points);
      var l = new THREE.Line(g, new THREE.LineDashedMaterial({ color: RIM, dashSize: 0.035, gapSize: 0.03, transparent: true, opacity: 0.9, depthTest: false }));
      l.computeLineDistances(); l.renderOrder = 31; return l;
    }
    function build(boxes, o) {
      grp = new THREE.Group(); grp.name = 'v3target';
      var fill = new THREE.MeshBasicMaterial({ color: GREEN, transparent: true, opacity: o.opacity || 0.35, depthWrite: false, depthTest: !o.xray, toneMapped: false, side: THREE.DoubleSide });
      boxes.forEach(function (b) { part(b, o, fill); });
      grp.traverse(function (k) { k.raycast = function () {}; k.userData.nb = true; });
      grp.visible = shown;
      scene.add(grp);
    }
    function part(b, o, fill) {
      var c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), g = o.grow == null ? 0.02 : o.grow;
      if (o.kind === 'disc') { // a flat disc with a dotted rim, on top of the box (y = top) or on the floor (o.at = 'floor')
        var r = o.r || Math.max(s.x, s.z) / 2 + g, y = (o.at === 'floor' ? b.min.y : b.max.y) + 0.015, n = 64, pts = [];
        var d = new THREE.Mesh(new THREE.CircleGeometry(r, n), fill); d.rotation.x = -Math.PI / 2; d.position.set(c.x, y, c.z); d.renderOrder = 30; grp.add(d);
        for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; pts.push(new THREE.Vector3(c.x + r * Math.cos(a), y + 0.002, c.z + r * Math.sin(a))); }
        grp.add(dashed(pts, true));
        return;
      }
      // a translucent green skin on the part, its outline dotted
      var m = new THREE.Mesh(new THREE.BoxGeometry(s.x + 2 * g, s.y + 2 * g, s.z + 2 * g), fill); m.position.copy(c); m.renderOrder = 30; grp.add(m);
      if (o.rim === false) return;
      var x0 = b.min.x - g, x1 = b.max.x + g, y0 = b.min.y - g, y1 = b.max.y + g, z0 = b.min.z - g, z1 = b.max.z + g, V = function (x, y, z) { return new THREE.Vector3(x, y, z); };
      [[V(x0, y0, z1), V(x1, y0, z1), V(x1, y1, z1), V(x0, y1, z1)], [V(x0, y0, z0), V(x1, y0, z0), V(x1, y1, z0), V(x0, y1, z0)]].forEach(function (f) { grp.add(dashed(f, true)); });
      [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].forEach(function (p) { grp.add(dashed([V(p[0], y0, p[1]), V(p[0], y1, p[1])], false)); });
    }
    return {
      /** set(src, opts): src = Object3D | Box3 | [Object3D] | null; opts = {kind: 'box' | 'disc', at: 'top' | 'floor', r, grow, opacity,
       xray: true for a part inside the concrete (bars, links: drawn through it),
       each: true with an array src = one skin per object (each bar), rim: false = no dotted outline} */
      set: function (src, o) {
        o = o || {};
        var bs = (o.each && Array.isArray(src) ? src.map(boxOf) : [boxOf(src)]).filter(function (b) { return b && !b.isEmpty(); });
        var k = bs.length ? bs.map(function (b) { return [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map(function (v) { return v.toFixed(3); }).join(','); }).join(';') +
          JSON.stringify({ kind: o.kind, at: o.at, r: o.r, grow: o.grow, opacity: o.opacity, xray: o.xray, rim: o.rim }) : '';
        if (k === key) return; key = k;
        clear(); if (k) build(bs, o); onDirty();
      },
      show: function (on) { on = !!on; if (on === shown) return; shown = on; if (grp) { grp.visible = on; onDirty(); } },
      get group() { return grp; },
      get visible() { return !!(grp && grp.visible); }
    };
  }

  // =====================================================================================================
  // V3.lab(cfg): the shell on a lab page
  // =====================================================================================================
  /**
   * cfg (all optional):
   *  slot     'S4' (default lab.cfg.id); the lab's hook bus is window['__' + slot]
   *  tasks    ['How columns fail', ...] short rail names of lab.steps (default lab.steps[i].t)
   *  steps    per step: {name (rail, 2 to 4 words), doing (one sentence), target (() => Object3D | Box3 | {src, kind, at, ...}),
 *           inside (true / false: See inside on or off when the step opens)}
   *           as function (taskIndex, sub) -> meta (sub = {id, index, n}; id is null for the rail's other rows: use index),
 *           or an array by task index, or an object by sub step id (both: the current step only; other rail rows use the panel's titles)
   *  panel    () => the V2Kit panel api (default S.v2ui.panel()); its current step's controls show in the card
   *  controls (el, taskIndex) => build own controls into el (a lab without a V2Kit panel); called again on every task change
   *  test     () => run Test (default S.test())
   *  result   () => {ok: true | false, text} | null, the one line after Test (default: the last banner name)
   *  compare  () => toggle compare (default: the panel's Compare link); compareOn () => bool
   *  section  () => element moved into the section drawer (default the first .v2sec)
   *  busy     () => bool extra busy test (the target hides, Test disables)
   */
  V3.lab = function (cfg) {
    cfg = cfg || {};
    var E = root.__eng, U = E && E.lab;
    if (!U) { console.error('v3kit: lab.js (window.__eng) missing'); return null; }
    var stage = doc.getElementById('stage'), body = doc.body;
    var slot = cfg.slot || (U.cfg && U.cfg.id) || null;
    var S = (slot && root['__' + slot]) || {};
    var lab = labOf(slot);
    body.classList.add('v3', 'v3-lab');

    // ---- pause / play in the title bar, before CC
    var bar0 = doc.getElementById('bar'), cc0 = doc.getElementById('bCC');
    if (bar0) bar0.insertBefore(pauseButton(), cc0 && cc0.parentNode === bar0 ? cc0 : null);

    // ---- safe area (SPEC 1): the cameras frame into it, lab.js centres the view on it
    U.safe = safe;
    try { U.applyOffset(0); } catch (e) { /* older bundle */ }

    // ---- rail, Back / Next, card, drawers
    var rail = buildRail(stage);
    var nav = buildNav(stage);
    var card = el('section', 'v3card', null,
      '<div class="v3-k"></div><h2 class="v3-do"></h2><div class="v3-ctl"></div>' +
      '<button type="button" class="v3-test">Test</button><div class="v3-res" role="status" aria-live="polite"></div>' +
      '<div class="v3-ic" role="toolbar" aria-label="Tools">' +
      '<button type="button" data-d="fx" title="Formulas" aria-label="Formulas">' + IC.fx + '</button>' +
      '<button type="button" data-d="sec" title="Section drawing" aria-label="Section drawing">' + IC.sec + '</button>' +
      '<button type="button" data-d="cap" title="Capacity" aria-label="Capacity">' + IC.cap + '</button>' +
      '<button type="button" data-d="cmp" title="Compare with a correct design" aria-label="Compare with a correct design">' + IC.cmp + '</button>' +
      '<i></i><button type="button" data-d="eye" title="See inside" aria-label="See inside">' + IC.eye + '</button>' +
      '<button type="button" data-d="reset" title="Start again" aria-label="Start again">' + IC.reset + '</button></div>');
    card.setAttribute('aria-label', 'What to do now');
    stage.appendChild(card);
    var secD = el('div', 'v3sec', 'v3-drawer', '<div class="v3-dh">Section</div>');
    stage.appendChild(secD);
    var K = card.querySelector('.v3-k'), DO = card.querySelector('.v3-do'), CTL = card.querySelector('.v3-ctl'), TEST = card.querySelector('.v3-test'), RES = card.querySelector('.v3-res');
    function icon(d) { return card.querySelector('[data-d="' + d + '"]'); }
    var ctlTask = -1;
    function ownControls() { // a lab without a V2Kit panel builds its controls per task
      if (!cfg.controls || (U.idx || 0) === ctlTask) return;
      ctlTask = U.idx || 0; CTL.innerHTML = ''; cfg.controls(CTL, ctlTask);
    }

    // ---- the 3D target
    var target = makeTarget(E.R, U.sc, function () { U.dirty = true; });
    V3.target = function (src, o) { target.set(src, o); return target; };

    // ---- engine wraps: banner -> result line (no banner on screen), why card -> opened from the result line
    var lastBan = null, hasWhy = false;
    var ban0 = U.banner;
    U.banner = function (o) { lastBan = o ? { t: String(o.t || '').replace(/<[^>]+>/g, ''), ok: !!o.ok } : null; return ban0.apply(U, arguments); };
    var why0 = U.why;
    if (why0) U.why = function (o) { hasWhy = !!o; if (!o) body.classList.remove('v3-why'); return why0.apply(U, arguments); };

    // ---- the lab's panel (V2Kit) and its steps
    function panel() { // the lab's V2Kit panel api: S.v2ui.panel() (S4, S5, S2, S6) or S.v2.panel.panel() (S1)
      try { return cfg.panel ? cfg.panel() : S.v2ui && S.v2ui.panel ? S.v2ui.panel() : S.v2 && S.v2.panel && S.v2.panel.panel ? S.v2.panel.panel() : null; } catch (e) { return null; }
    }
    function subs(p) { return p ? [].slice.call(p.el.querySelectorAll('.v2k-sl2 > li')) : []; }
    function subInfo(p) {
      if (!p) return null;
      var st = p.step(), lis = subs(p);
      return { id: st.id, index: st.index, n: lis.length, phase: st.phase };
    }
    function meta(ti, sub) {
      var s = cfg.steps, m = null;
      if (typeof s === 'function') m = s(ti, sub);
      else if (Array.isArray(s)) m = s[ti];
      else if (s) m = (sub && s[sub.id]) || s[ti];
      return m || {};
    }
    function subName(li, i) {
      var ln = li.querySelector(':scope > .v2k-line span'), sh = li.querySelector('.v2k-sh');
      var t = ln ? ln.textContent : sh ? sh.textContent.replace(/^Step \d+ of \d+:\s*/, '') : 'Step ' + (i + 1);
      return t.replace(/^Step \d+:\s*/, '').replace(/:.*$/, ''); // a locked line reads 'Step 2: Thickness', a done one 'Thickness: 1.2 m'
    }
    function model() {
      var p = panel(), si = subInfo(p);
      return { finished: !!U.finished, sub: si && si.n > 1 ? { i: si.index, n: si.n } : null, task: { i: U.idx || 0, n: (U.steps || []).length || 1 } };
    }
    function click(sel) { var b = doc.querySelector(sel); if (b) b.click(); }
    function goSub(i) { var p = panel(); if (p) p.goToStep(i, true); tick(true); }

    nav.next.addEventListener('click', function () {
      if (V3.pause) V3.pause.set(false);
      var mv = nextMove(model());
      if (mv.kind === 'sub') goSub(mv.i); else if (mv.kind === 'lab') U.nextAct(); else click('#bNext');
      setTimeout(function () { tick(true); }, 30);
    });
    nav.back.addEventListener('click', function () {
      if (V3.pause) V3.pause.set(false);
      var mv = backMove(model());
      if (mv.kind === 'sub') goSub(mv.i); else click('#bBack');
      setTimeout(function () { tick(true); }, 30);
    });
    function goLab(key, at) {
      if (key === slot) return;
      if (V3.pause) V3.pause.set(false);
      if (at) setAt(topStore(), { key: key, task: at.task, sub: at.sub });
      setJump(topStore(), key);
      if (V3.board) V3.board(key); // the loading board covers the page change (HOME passes through underneath)
      if (player()) U.home(); else root.location.href = '../' + HOME_OBJ + '/index.html'; // standalone: the HOME page next door
    }
    // a step of another task (rail) or the target of a jump from another lab: goStep once, then the step when the task's
    // panel stands and nothing is busy. No step is locked for navigation (goToStep with force); Done / Finish gating stays.
    var pend = null;
    function goAt(task, sub) {
      task = +task || 0;
      pend = { task: task, sub: sub == null ? null : +sub, t0: Date.now(), entered: false, asked: false };
    }
    function applyPend() {
      var q = pend; if (!q) return;
      if (Date.now() - q.t0 > 10000) { pend = null; console.warn('v3kit: jump target not reached', q); return; }
      if (!U.goStep || busy()) return;
      if (!q.asked) {
        q.asked = true;
        if ((U.idx || 0) !== q.task) { Promise.resolve(U.goStep(q.task)).then(function () { q.entered = true; }, function () { q.entered = true; }); return; }
        q.entered = true;
      }
      if (!q.entered || (U.idx || 0) !== q.task) return;
      if (q.sub == null) { pend = null; return; }
      var p = panel(), si = subInfo(p); if (!p || !si) return;
      if (si.n <= q.sub) { if (si.n > 0 || Date.now() - q.t0 > 4000) pend = null; return; }
      if (si.index !== q.sub) p.goToStep(q.sub, true);
      pend = null;
    }
    rail.onGo(function (go) {
      if (V3.pause) V3.pause.set(false);
      if (go.kind === 'lab') goLab(go.key);
      else if (go.kind === 'at') goLab(go.key, go);
      else if (go.kind === 'task') { if (go.i !== U.idx && U.goStep) U.goStep(go.i); }
      else if (go.kind === 'sub') goSub(go.i);
      else if (go.kind === 'tsub') goAt(go.task, go.sub);
      setTimeout(function () { tick(true); }, 30);
    });
    var at0 = takeAt(topStore(), slot); // arrived through a rail jump from another lab: open that task and step
    if (at0) goAt(at0.task, at0.sub);

    // ---- Test, result line, Why
    function busy() { return !!(U.busy > 0 || U.locked || (S.ui && S.ui.busy) || (cfg.busy && cfg.busy())); }
    TEST.addEventListener('click', function () {
      if (busy()) return;
      if (V3.pause) V3.pause.set(false);
      closeDrawers();
      var f = cfg.test || S.test; if (f) f(); else { var p = panel(), b = p && p.el.querySelector('.v2k-pri'); if (b) b.click(); }
      setTimeout(function () { tick(true); }, 30);
    });
    RES.addEventListener('click', function (e) {
      if (!e.target.closest('.v3-why')) return;
      body.classList.toggle('v3-why');
    });
    function result() {
      if (cfg.result) return cfg.result();
      return lastBan ? { ok: lastBan.ok, text: lastBan.t } : null;
    }

    // ---- drawers: fx and capacity open the engine's formulas (the readout follows fx, R5); section and compare
    var open = null;
    function closeDrawers() { if (open) toggle(open); }
    function toggle(d) {
      var on = open !== d;
      if (open && open !== d) { var o = open; open = null; setDrawer(o, false); }
      open = on ? d : null; setDrawer(d, on);
    }
    function setDrawer(d, on) {
      if (d === 'fx' || d === 'cap') {
        body.classList.toggle('v3-fx', on && d === 'fx'); body.classList.toggle('v3-cap', on && d === 'cap');
        if (U.showFx) U.showFx(on);
      } else if (d === 'sec') {
        var s = cfg.section ? cfg.section() : doc.querySelector('.v2sec');
        if (s && s.parentNode !== secD) secD.appendChild(s);
        secD.classList.toggle('show', on);
      }
      icon(d) && icon(d).classList.toggle('on', on);
    }
    function compareBtn() { var p = panel(); return p ? [].filter.call(p.el.querySelectorAll('.v2k-links button'), function (b) { return /compare/i.test(b.textContent); })[0] : null; }
    function compareOk() { if (cfg.compareOn) return cfg.compareOn(); var b = compareBtn(); return !!b && !b.disabled; }
    card.querySelector('.v3-ic').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-d]'); if (!b || b.disabled) return;
      var d = b.dataset.d;
      if (d === 'fx' || d === 'cap' || d === 'sec') toggle(d);
      else if (d === 'cmp') { if (cfg.compare) cfg.compare(); else { var c = compareBtn(); if (c) c.click(); } }
      else if (d === 'eye') click('#rail [data-k="eye"]');
      else if (d === 'reset') click('#rail [data-k="reset"]');
      setTimeout(function () { tick(true); }, 30);
    });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeDrawers(); body.classList.remove('v3-why'); } });

    // ---- a value or a dimension line shows only while something changes (SPEC 1), then fades
    var liveT = 0;
    function live() { body.classList.add('v3-live'); clearTimeout(liveT); liveT = setTimeout(function () { body.classList.remove('v3-live'); }, 2500); }
    if (S.on) S.on('change', live);

    // ---- adopt the V2Kit panel into the card (a new task builds a new panel on the stage)
    var adopted = null;
    function adopt() {
      var p = panel(); if (!p || p.el === adopted) return;
      adopted = p.el; CTL.innerHTML = ''; CTL.appendChild(p.el);
      p.el.classList.remove('v2k-phone'); p.fit = function () {}; // the card has one layout (no V2Kit phone sheet)
      if (p.onChange) p.onChange(live);
    }

    // ---- one cheap tick (4 Hz, DOM only, never forces a 3D frame unless the target changes)
    var lastKey = '', lastStep = '';
    function tick(force) {
      try {
        applyPend(); adopt(); ownControls();
        var p = panel(), si = subInfo(p), ti = U.idx || 0, steps = U.steps || [];
        var names = cfg.tasks || [];
        var pills = [].slice.call(doc.querySelectorAll('#pills button'));
        var tasks = steps.map(function (s, i) { return { name: names[i] || s.t, done: !!(pills[i] && pills[i].classList.contains('done')) }; });
        var byIndex = typeof cfg.steps === 'function'; // names of the other rows: the function form gets (task, {index}); other forms use the panel's titles
        var sb = p ? subs(p).map(function (li, i) {
          var m = byIndex ? meta(ti, { id: null, index: i, n: 0 }) : {};
          var ln = li.querySelector(':scope > .v2k-line');
          return { name: m.name || subName(li, i), done: !!(ln && ln.classList.contains('done') && !ln.classList.contains('v2nd')) };
        }) : [];
        if (si && si.n <= 1) sb = [];
        var mm = si ? meta(ti, { id: si.id, index: si.index, n: si.n }) : meta(ti, null);
        if (sb.length && si) sb[si.index].name = mm.name || sb[si.index].name;
        rail.render({ cur: slot, done: labsDone(), tasks: tasks, task: ti, subs: sb, sub: si ? si.index : 0 });
        // card: step line, one sentence, Test, result
        var k = si && si.n > 1 ? 'Step ' + (si.index + 1) + ' of ' + si.n : (tasks[ti] && tasks[ti].name) || '';
        var intro = p && p.el.querySelector('.v2k-cur .v2k-intro');
        var doing = mm.doing || (intro && intro.textContent) || (steps[ti] && steps[ti].prompt) || '';
        if (K.textContent !== k) K.textContent = k;
        if (DO.textContent !== doing) DO.textContent = doing;
        var bz = busy(), r = bz ? null : result();
        TEST.disabled = bz; TEST.textContent = bz ? 'Testing' : 'Test';
        var rk = r ? (r.ok ? 'ok' : 'bad') + '|' + r.text + '|' + hasWhy : '';
        if (rk !== lastKey || force) {
          lastKey = rk;
          RES.className = 'v3-res' + (r ? ' show ' + (r.ok ? 'ok' : 'bad') : '');
          RES.innerHTML = r ? '<span>' + esc(r.text) + '</span>' + (hasWhy ? '<button type="button" class="v3-why">Why</button>' : '') : '';
          if (!r) body.classList.remove('v3-why');
        }
        // tools
        var cmp = icon('cmp'); cmp.disabled = !compareOk();
        var eye = doc.querySelector('#rail [data-k="eye"]'); icon('eye').classList.toggle('on', !!(eye && eye.classList.contains('on'))); icon('eye').disabled = !eye;
        icon('reset').disabled = !doc.querySelector('#rail [data-k="reset"]');
        icon('sec').disabled = !(cfg.section || doc.querySelector('.v2sec'));
        // Back / Next
        var m = model();
        nav.next.querySelector('span').textContent = nextLabel(m);
        nav.back.disabled = false;
        // a step whose Test passed gets its tick (the panel's own "Next step" button is hidden in the card)
        if (p && si && si.phase === 'pass' && p.isDone && !p.isDone(si.id) && p.complete) p.complete(si.id);
        // See inside per step (meta.inside): set once when the step opens, the trainee may toggle it after
        var sk = ti + '|' + (si ? si.index : '-');
        if (sk !== lastStep && !bz) {
          lastStep = sk;
          if (typeof mm.inside === 'boolean') { var ev = doc.querySelector('#rail [data-k="eye"]'); if (ev && ev.classList.contains('on') !== mm.inside) ev.click(); }
        }
        // the target: the part this step changes, hidden while testing or failed
        var tf = mm.target;
        if (tf) { var t = tf(); if (t && t.src !== undefined) target.set(t.src, t); else target.set(t); } else target.set(null);
        target.show(!bz && !(S.ui && (S.ui.failed || S.ui.cmp)) && !U.finished); // hidden while testing, failed, comparing or finished
      } catch (e) { console.error('v3kit tick', e); }
    }
    setInterval(tick, 250);
    tick(true);
    var api = { tick: tick, target: target, rail: rail, card: card, nav: nav, model: model, toggle: toggle, live: live, goLab: goLab, goAt: goAt,
      get pending() { return pend; }, ready: function () { return !pend && !!U.goStep && !busy(); } };
    V3.cur = api;
    return api;
  };

  // =====================================================================================================
  // V3.home(cfg): the shell on HOME (1920 x 1080 #ui: the 1600 x 900 shell scaled 1.2)
  // cfg: {host: #ui, go(slotNumber) (HOME's door), intro() (open the course intro), introOpen() -> bool,
  //       nextLab() -> slot number of the lab up next, title, introNext(), introBack(),
  //       introUnit(n) (open the intro at unit n, 1..4), introUnitNow() -> the unit playing (1..4)}
  // =====================================================================================================
  V3.home = function (cfg) {
    var host = cfg.host || doc.body;
    doc.body.classList.add('v3', 'v3-home');
    var shell = el('div', 'v3shell');
    host.appendChild(shell);
    var bar = el('div', 'v3bar', null, '<b>' + esc(cfg.title || 'Load path lab') + '</b><span class="v3-tools"></span>');
    shell.appendChild(bar);
    var rail = buildRail(shell), nav = buildNav(shell);
    bar.querySelector('.v3-tools').appendChild(pauseButton());
    function unit(n) { if (cfg.introUnit) cfg.introUnit(n); else if (cfg.intro) cfg.intro(); }
    function go(key, at) {
      if (key === 'intro') { if (at && at.task != null) unit(+at.task + 1); else if (cfg.intro) cfg.intro(); return; }
      var l = labOf(key); if (l && cfg.go) cfg.go(l.n);
    }
    rail.onGo(function (g) {
      if (V3.pause) V3.pause.set(false);
      if (g.kind === 'at' && g.key === 'intro') go('intro', g);
      else if (g.kind === 'task') unit(g.i + 1); // a unit row while the intro is open
      else if (g.kind === 'at') { setAt(topStore(), g); go(g.key); } else if (g.kind === 'lab') go(g.key);
    });
    nav.next.addEventListener('click', function () {
      V3.pause.set(false);
      if (cfg.introOpen && cfg.introOpen()) { if (cfg.introNext) cfg.introNext(); return; }
      var n = cfg.nextLab ? cfg.nextLab() : null; if (n && cfg.go) cfg.go(n);
    });
    nav.back.addEventListener('click', function () { V3.pause.set(false); if (cfg.introOpen && cfg.introOpen() && cfg.introBack) cfg.introBack(); });
    function tick() {
      var io = !!(cfg.introOpen && cfg.introOpen());
      var un = io && cfg.introUnitNow ? cfg.introUnitNow() : null;
      rail.render({ cur: io ? 'intro' : null, done: labsDone(), task: un ? un - 1 : null });
      nav.back.disabled = !io;
      var nl = cfg.nextLab ? cfg.nextLab() : null, l = null;
      LABS.forEach(function (x) { if (x.n === nl) l = x; });
      nav.next.querySelector('span').textContent = io ? 'Next' : l ? 'Start ' + l.name.toLowerCase() : 'Next';
      nav.next.disabled = !io && !l;
    }
    setInterval(tick, 300); tick();
    // a rail jump from a lab (SPEC 5): open that lab's door at once
    var j = takeJump(topStore()), jAt = j === 'intro' ? takeAt(topStore(), 'intro') : null; // a unit row of Course intro in a lab's rail
    if (j) setTimeout(function () { go(j, jAt); }, 50);
    return { shell: shell, bar: bar, tools: bar.querySelector('.v3-tools'), rail: rail, nav: nav, tick: tick, jumped: j };
  };

  // ---- the course intro: once per launch (SPEC 5), on the top window's sessionStorage
  V3.introDue = function () { return introDue(topStore()); };
  V3.introDone = function () { introDone(topStore()); };
})(typeof window !== 'undefined' ? window : this);
