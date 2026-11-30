/* BDCBD501 v3 loading board (fix/v3/SPEC-v3.md section 5; README.md here). Loaded first in the head of every lab page
   (and HOME), before lab.js: it puts the exercise board on screen at once (the six labs as on HOME, the one opening
   highlighted, a slim progress bar), keeps it while the scene builds, the step opens and the main assets come in
   (textures, people and furniture models), then fades into the lab with the camera already settled. It gives up 12 s
   after the lab is up (20 s while its people and furniture are still coming; 40 s after the page start at most). On HOME
   it shows only while a rail jump passes through to another lab. The narration of the lab waits under it (V3.pause.hold).
   Labs marked live (slab, building) also wait for their people and furniture (V3W.liveLoad / person / furniture are
   counted while in flight; V3Load.wait(promise) for anything else). Pure part: V3Load.LABS, pick, ready. */
(function (root) {
  'use strict';
  var LABS = [
    { key: 'S1', n: 1, obj: '6AeBzkHLeBG', name: 'Loads and reactions' },
    { key: 'S5', n: 5, obj: '5XdSmlVsMxi', name: 'Soil and footing' },
    { key: 'S4', n: 4, obj: '6GIjRVXDcNR', name: 'Column' },
    { key: 'S3', n: 3, obj: '6hxzl3Sm0FS', name: 'Beam' },
    { key: 'S2', n: 2, obj: '633lajFJhkG', name: 'Slab', live: true },
    { key: 'S6', n: 6, obj: '65NZSCWwIcn', name: 'Whole building', live: true } // live: people and furniture show at the start
  ];
  var HOME = '5WpyvI18C4y', LIMIT = 12000, LIVE = 20000, HARD = 40000, QUIET = 1200, MIN = 1500; // LIMIT counts from V3.lab (a slow machine spends long in lab.js before it), HARD from the page start
  function byKey(k) { for (var i = 0; i < LABS.length; i++) if (LABS[i].key === k) return LABS[i]; return null; }
  /** the lab the board opens: this page's lab, or on HOME the lab a pending rail jump goes to (else none) */
  function pick(obj, jump) {
    for (var i = 0; i < LABS.length; i++) if (LABS[i].obj === obj) return LABS[i].key;
    return obj === HOME && byKey(jump) ? jump : null;
  }
  /** s = {lab (V3.lab ran), ready (no jump target pending, nothing busy), start (the start card still up), anims (camera or
   * engine animations running), pending (asset loads in flight), quiet (ms since the last asset arrived), since (ms since V3.lab),
   * live (this lab shows people and furniture at the start), liveIn (they were asked for or are in the scene)} */
  function ready(s) { return !!(s.lab && s.ready && !s.start && !s.anims && !s.pending && s.quiet >= QUIET && s.since >= MIN && (!s.live || s.liveIn)); }
  // every audio / video that plays is listed in window.__v3media from the first line of the page, so the kit's pause
  // (v3kit.js V3.pause) also holds a narration clip a lab starts while it boots, before the kit has loaded
  var MP = root.HTMLMediaElement && root.HTMLMediaElement.prototype;
  if (MP && MP.play && !MP.play.__v3) {
    var mp0 = MP.play;
    MP.play = function () { var L = root.__v3media || (root.__v3media = []); if (L.indexOf(this) < 0) { L.push(this); if (L.length > 60) root.__v3media = L.filter(function (m) { return !m.ended; }); } return mp0.apply(this, arguments); };
    MP.play.__v3 = true;
  }
  var api = { LABS: LABS, HOME: HOME, LIMIT: LIMIT, HARD: HARD, pick: pick, ready: ready };
  root.V3Load = api;
  var d = root.document;
  if (!d) return;

  var T = root.setTimeout, t0 = Date.now(), node = null, bar = null, done = false, lastRes = Date.now(), pending = 0, tLab = 0, mgrOk = false;
  function topStore() { try { return root.top.sessionStorage; } catch (e) { try { return root.sessionStorage; } catch (e2) { return null; } } }
  function jump() { try { var s = topStore(); return s && s.getItem('bd5_v3_go'); } catch (e) { return null; } }
  var m = /WebObjects\/([^/]+)\//.exec(root.location.pathname), obj = m ? m[1] : null;
  var home = obj === HOME, dest = pick(obj, home ? jump() : null);
  var ign = /\/narr\/|\/sign\/|\.mp3|\/img\/s\dlab\.jpg/; // narration, the signer and the board's own pictures do not count
  function seen(url) { if (!ign.test(String(url || ''))) lastRes = Date.now(); }
  try { new root.PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { seen(e.name); }); }).observe({ type: 'resource', buffered: false }); } catch (e) { /* old browser: the manager count and the time limit */ }

  function build(key) {
    var cur = byKey(key);
    node = d.createElement('div'); node.id = 'v3load'; node.setAttribute('role', 'status'); node.setAttribute('aria-live', 'polite');
    node.innerHTML = '<div class="v3l-box"><div class="v3l-band"><b>Basic reinforced concrete design</b><span>Load path lab</span></div>' +
      '<div class="v3l-head">Opening the ' + (cur ? cur.name.toLowerCase() : '') + ' lab</div><div class="v3l-grid">' +
      LABS.map(function (l, i) {
        return '<div class="v3l-cd' + (l.key === key ? ' cur' : '') + '"><div class="v3l-im" style="background-image:url(../' + HOME + '/img/s' + l.n + 'lab.jpg)"></div>' +
          '<div class="v3l-nm"><i>' + (i + 1) + '</i><span>' + l.name + '</span>' + (l.key === key ? '<em>Loading</em>' : '') + '</div></div>';
      }).join('') + '</div><div class="v3l-bar"><i></i></div></div>';
    (d.body || d.documentElement).appendChild(node);
    bar = node.querySelector('.v3l-bar i');
    fit(); root.addEventListener('resize', fit);
  }
  function fit() {
    if (!node) return;
    var k = Math.min(root.innerWidth / 1600, root.innerHeight / 900), b = node.firstChild;
    b.style.transform = 'translate(' + ((root.innerWidth - 1600 * k) / 2) + 'px,' + ((root.innerHeight - 900 * k) / 2) + 'px) scale(' + k + ')';
  }
  function hold(on) { if (root.V3 && root.V3.pause) root.V3.pause.hold(on); }
  function state() {
    var V3 = root.V3, cur = V3 && V3.cur, U = root.__eng && root.__eng.lab, st = d.getElementById('start');
    if (cur && !tLab) tLab = Date.now();
    var an = U && U.anims; an = an ? (an.size != null ? an.size : an.length) : 0;
    var L = byKey(dest), want = !!(L && L.live), sc = U && U.sc, liveIn = liveCalls > 0;
    if (want && !liveIn && sc && sc.getObjectByName) liveIn = !!sc.getObjectByName('v3live'); // asked for before the board wrapped V3W
    return { lab: !!cur, ready: !!(cur && cur.ready ? cur.ready() : cur), start: !!(st && st.classList.contains('show')), anims: an > 0,
      pending: pending > 0, quiet: Date.now() - lastRes, since: tLab ? Date.now() - tLab : 0, live: want, liveIn: liveIn };
  }
  function wrapMgr() { // count three's loads in flight (textures, models) once lab.js has made its THREE
    var R = root.__eng && root.__eng.R, M = R && R.DefaultLoadingManager; if (!M || mgrOk) return; mgrOk = true;
    var s0 = M.itemStart, e0 = M.itemEnd, x0 = M.itemError;
    M.itemStart = function (u) { if (!ign.test(u)) { pending++; seen(u); } return s0.apply(M, arguments); };
    M.itemEnd = function (u) { if (!ign.test(u)) { pending = Math.max(0, pending - 1); seen(u); } return e0.apply(M, arguments); };
    M.itemError = function (u) { if (!ign.test(u)) { pending = Math.max(0, pending - 1); seen(u); } return x0.apply(M, arguments); };
  }
  var wOk = false, liveCalls = 0;
  function track(pr) { // a promise the board waits for (people and furniture coming in, or a lab's own V3Load.wait)
    if (!pr || typeof pr.then !== 'function' || done) return pr;
    pending++; var end = function () { pending = Math.max(0, pending - 1); lastRes = Date.now(); };
    pr.then(end, end); return pr;
  }
  function wrapWorld() { // V3W people and furniture: the loader script and the GLB fetch come before three's manager sees them
    var W = root.V3W; if (!W || wOk) return; wOk = true;
    ['liveLoad', 'person', 'furniture'].forEach(function (k) { var f = W[k]; if (typeof f !== 'function') return;
      W[k] = function () { liveCalls++; return track(f.apply(this, arguments)); }; });
  }
  function finish(why) {
    if (done) return; done = true;
    var ms = Date.now() - t0; root.__v3load = { reason: why, ms: ms, dest: dest };
    console.info('v3load: in after ' + ms + ' ms (' + why + ')');
    if (bar) bar.style.width = '100%';
    hold(false);
    if (!node) return;
    node.classList.add('out');
    T.call(root, function () { if (node && node.parentNode) node.parentNode.removeChild(node); node = null; }, 500);
  }
  function loop() {
    if (done) return;
    wrapMgr(); wrapWorld(); if (!home) hold(true);
    var s = state(), el = Date.now() - t0;
    if (bar) bar.style.width = Math.min(96, 8 + (s.lab ? 40 : 25 * Math.min(1, el / 4000)) + (s.ready && !s.start ? 20 : 0) + Math.min(28, (s.quiet / QUIET) * 28 * (s.lab ? 1 : 0))) + '%';
    if (home) { if (!jump() || el > 6000) return finish(jump() ? 'timeout' : 'home'); }
    else if (ready(s)) return finish('ready');
    if ((tLab && Date.now() - tLab > (s.live && s.pending ? LIVE : LIMIT)) || el > HARD) return finish('timeout'); // people still coming: up to 20 s
    T.call(root, loop, 150);
  }
  /** V3Board.show(key): a lab page that is about to leave for another lab puts the board up at once */
  api.show = function (key) { if (!byKey(key)) return; if (node && node.parentNode) node.parentNode.removeChild(node); done = true; dest = key; build(key); if (bar) bar.style.width = '8%'; };
  api.finish = finish;
  /** V3Load.wait(promise): the board stays up until it settles (a lab's background load that must be in before the fade) */
  api.wait = track;
  if (dest) { build(dest); loop(); }
})(typeof window !== 'undefined' ? window : this);
