/* BDCBD501 v4 shell: one page for the whole course (4 units, 17 scenes; steps and structure in course.js).
   Left panel (units and scenes, signer docked), slim top bar (scene name, pause, CC, sound, sign), the 3D view, the
   instruction card on the right (slides off the right edge; formulas, section, capacity and compare open UNDER it),
   a thin bottom line (play, full screen, Back, Next). Next walks step by step and into the next scene.
   Inside the Storyline package this page is opened over the whole player by boot.js; progress and completion go to the
   LMS through the package's own SCORM driver (see fix/v4/DECISION-architecture.md).
   A built scene is a script that calls V4.scene(id, def) (see the API block near the end of this file). */
(function () {
  'use strict';
  var COURSE = window.V4_COURSE || [];
  var $ = function (id) { return document.getElementById(id); };
  var flat = [], sceneAt = {}, scenes = [];
  COURSE.forEach(function (u, ui) {
    u.scenes.forEach(function (s, si) {
      s.unit = u; s.first = flat.length; sceneAt[s.id] = s; scenes.push(s);
      s.steps.forEach(function (st, k) { flat.push({ u: u, s: s, st: st, k: k, ui: ui, si: si }); });
    });
  });

  /* ---------- icons ---------- */
  function svg(d, fill) {
    return '<svg viewBox="0 0 24 24" fill="' + (fill ? 'currentColor' : 'none') + '" stroke="' + (fill ? 'none' : 'currentColor') +
      '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  }
  var IC = {
    pause: svg('<rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/>', true),
    play: svg('<path d="M8 5v14l11-7z"/>', true),
    snd: svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/>'),
    sign: svg('<path d="M8 13V6.5a1.5 1.5 0 013 0V12M11 11V4.5a1.5 1.5 0 013 0V12M14 11.5V6a1.5 1.5 0 013 0v7c0 4-2.5 7-6 7s-5-2-6.5-4.5L3 12.5a1.5 1.5 0 012.5-1.6L8 13"/>'),
    full: svg('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
    right: svg('<path d="M9 5l7 7-7 7"/>'), left: svg('<path d="M15 5l-7 7 7 7"/>'), down: svg('<path d="M6 9l6 6 6-6"/>'),
    x: svg('<path d="M6 6l12 12M18 6L6 18"/>'), tick: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
    section: svg('<rect x="5" y="4" width="14" height="16" rx="1"/><circle cx="9" cy="16" r="1.2"/><circle cx="15" cy="16" r="1.2"/><circle cx="9" cy="8" r="1.2"/><circle cx="15" cy="8" r="1.2"/>'),
    capacity: svg('<path d="M5 20V10M12 20V4M19 20v-7"/>'),
    compare: svg('<rect x="3" y="5" width="8" height="14" rx="1"/><rect x="13" y="5" width="8" height="14" rx="1"/>'),
    inside: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    reset: svg('<path d="M4 12a8 8 0 108-8H7"/><path d="M10 1L7 4l3 3"/>'),
    gear: svg('<path d="M12.22 2h-.44a2 2 0 00-2 2v.18a2 2 0 01-1 1.73l-.43.25a2 2 0 01-2 0l-.15-.08a2 2 0 00-2.73.73l-.22.38a2 2 0 00.73 2.73l.15.1a2 2 0 011 1.72v.51a2 2 0 01-1 1.74l-.15.09a2 2 0 00-.73 2.73l.22.38a2 2 0 002.73.73l.15-.08a2 2 0 012 0l.43.25a2 2 0 011 1.73V20a2 2 0 002 2h.44a2 2 0 002-2v-.18a2 2 0 011-1.73l.43-.25a2 2 0 012 0l.15.08a2 2 0 002.73-.73l.22-.39a2 2 0 00-.73-2.73l-.15-.08a2 2 0 01-1-1.74v-.5a2 2 0 011-1.74l.15-.09a2 2 0 00.73-2.73l-.22-.38a2 2 0 00-2.73-.73l-.15.08a2 2 0 01-2 0l-.43-.25a2 2 0 01-1-1.73V4a2 2 0 00-2-2z"/><circle cx="12" cy="12" r="3"/>')
  };
  var TOOLS = { fx: ['Formulas', '<b>fx</b>'], section: ['Section', IC.section], capacity: ['Capacity', IC.capacity], compare: ['Compare', IC.compare] };

  /* ---------- LMS (the package's SCORM driver on the player window) ---------- */
  var host = null;
  try { if (window.parent !== window && window.parent.GetPlayer) host = window.parent; } catch (e) { host = null; }
  var done = {}, cur = 0, sentComplete = false, saveT = 0;
  function allDone() { for (var i = 0; i < flat.length; i++) if (!done[i]) return false; return true; }
  function pack() {
    var hex = '';
    for (var i = 0; i < flat.length; i += 4) { var n = 0; for (var b = 0; b < 4; b++) if (done[i + b]) n |= 1 << b; hex += n.toString(16); }
    return 'v4.' + flat.length + '.' + cur + '.' + hex;
  }
  function unpack(s) {
    var m = /^v4\.(\d+)\.(\d+)\.([0-9a-f]+)$/.exec(String(s || ''));
    if (!m || +m[1] !== flat.length) return false; /* another structure: start fresh */
    cur = Math.min(+m[2], flat.length - 1);
    for (var i = 0; i < flat.length; i++) if (parseInt(m[3].charAt(i >> 2) || '0', 16) & (1 << (i & 3))) done[i] = true;
    return true;
  }
  var LMS = {
    on: !!host,
    load: function () {
      var s = '';
      try { s = host ? host.GetBookmark() : sessionStorage.getItem('bd5_v4'); } catch (e) {}
      return unpack(s);
    },
    saveNow: function () {
      saveT = 0;
      try { if (host) { host.SetBookmark(pack(), ''); host.CommitData(); } else sessionStorage.setItem('bd5_v4', pack()); } catch (e) {}
    },
    save: function () { if (!saveT) saveT = setTimeout(LMS.saveNow, 1500); },
    guard: function () { /* the player sends "incomplete" by its own slide count rule: never let it undo a finished course */
      if (!host || host.__v4guard || typeof host.SCORM_CallLMSSetValue !== 'function') return;
      var orig = host.SCORM_CallLMSSetValue; host.__v4guard = true;
      host.SCORM_CallLMSSetValue = function (name, value) {
        if (name === 'cmi.core.lesson_status' && sentComplete && value !== 'completed' && value !== 'passed') return true;
        return orig.apply(this, arguments);
      };
    },
    complete: function () {
      if (sentComplete) return; sentComplete = true;
      try { if (host) { host.SetBookmark(pack(), ''); host.SetReachedEnd(); host.CommitData(); } } catch (e) {}
    }
  };
  function markDone(i) {
    if (done[i]) return; done[i] = true; LMS.save(); drawTree();
    if (allDone()) LMS.complete();
  }

  /* ---------- pause, clock, frames ---------- */
  var paused = false, frames = [], raf = 0, lastT = 0, simT = 0, listeners = {};
  var draws = 0, drewT = 0, drewTick = -9, tickN = 0; /* draws counts renders of the shared renderer (resolution governor) */
  function emit(ev, a) { (listeners[ev] || []).slice().forEach(function (f) { try { f(a); } catch (e) { console.error(e); } }); }
  function tick(t) {
    raf = 0; var dt = Math.min(0.1, (t - lastT) / 1000 || 0); lastT = t; tickN++;
    if (!paused && frames.length) {
      if (blocked) dt = 0; /* waiting for Start or a tap: the view still redraws, the clock stands */
      var d0 = draws; simT += dt; frames.slice().forEach(function (f) { try { f(dt, simT); } catch (e) { console.error(e); } });
      if (draws > d0) { /* only a draw on this animation frame right after a draw on the previous one times a frame */
        var x = drewTick === tickN - 1 ? gov.frame(t - drewT) : null; drewT = t; drewTick = tickN;
        if (x) gov.apply(x); /* after the scene's draw, never inside it; the resize redraws at once (no blank frame) */
      }
    }
    if (frames.length && !paused) raf = requestAnimationFrame(tick);
  }
  function pauseIcons(p) {
    $('bPause').innerHTML = p ? IC.play : IC.pause; $('bPlay').innerHTML = p ? IC.play : IC.pause;
    ['bPause', 'bPlay'].forEach(function (id) { $(id).setAttribute('aria-label', p ? 'Play' : 'Pause'); });
  }
  function kick() { if (!raf && frames.length && !paused) { lastT = performance.now(); raf = requestAnimationFrame(tick); } }
  function setPaused(p) {
    p = !!p; if (p === paused) return; paused = p;
    pauseIcons(p);
    $('bPlay').classList.remove('ask');
    if (p) { if (voice && !voice.paused) { voice.pause(); voice.__held = true; } }
    else { if (voice && voice.__held) { voice.__held = false; voice.play().catch(function () {}); } else if (blocked) retryVoice(); kick(); }
    emit('pause', p);
  }

  /* ---------- voice, captions, signer ---------- */
  var voice = null, snd = true, blocked = null, sayId = 0, sign = null, signOn = true, narrBase = 'narr/';
  /* the course waits on its first view, loaded and still, until the learner presses Start (also the tap the browser wants for sound) */
  var started = /autostart/.test(location.hash);
  /* the short 2D intro (intro.js) plays once between Start and the first scene, on a fresh launch only (introWanted is
     set at start up: not on a resume, nor with #autostart, at= or #nointro in the address). Every way out of it comes
     back here, so the course starts exactly as a plain Start press does. */
  var introWanted = false, introCtl = null;
  function begin() {
    if (!started && introWanted) { introWanted = false; if (openIntro()) return; }
    started = true; $('start').hidden = true; retryVoice();
  }
  /* while the intro shows, the course behind it is held as before Start; the left panel, the bottom line and everything
     in the view under the intro are inert (each part gets back exactly the inert state it had). Pause, CC, sound and
     sign in the top bar stay live: pause holds the intro, sound mutes its voice. */
  var lockedParts = [];
  function lockShell(on) {
    if (on) {
      lockedParts = [$('rail'), $('bot')].concat([].slice.call($('view').children)).filter(function (e) { return e.id !== 'intro'; })
        .map(function (e) { var was = e.hasAttribute('inert'); e.setAttribute('inert', ''); return [e, was]; });
    } else { lockedParts.forEach(function (p) { if (!p[1]) p[0].removeAttribute('inert'); }); lockedParts = []; }
    nowEl.style.display = on ? 'none' : ''; /* the step line waits for the course: the intro is not a step */
  }
  function openIntro() { /* false when the intro cannot open: the course then starts at once, as before */
    if (!window.V4Intro || !window.V4Intro.open) return false;
    try {
      $('start').hidden = true; lockShell(true);
      introCtl = window.V4Intro.open({
        root: $('view'), course: COURSE, sound: snd, base: 'intro/',
        sign: function (key, text, clock) { if (!sign || !signOn) return; try { sign.o.narr = 'intro/'; sign.play(key || '', text, clock || null); } catch (e) {} },
        signStop: function () { if (sign) { try { sign.stop(); } catch (e) {} } },
        done: function () { introCtl = null; lockShell(false); pauseIcons(paused); begin(); }
      });
      return true;
    } catch (e) { console.error(e); introCtl = null; lockShell(false); var el = $('intro'); if (el) el.parentNode.removeChild(el); return false; }
  }
  function caption(t) { $('cap').textContent = t || ''; }
  function signPlay(key, text, clock) {
    if (!sign || !signOn) return;
    try { sign.o.narr = narrBase; if (!key && sign.cache) sign.cache[''] = null; sign.play(key || '', text, clock || null); } catch (e) {}
  }
  function stopVoice() { sayId++; blocked = null; if (voice) { try { voice.pause(); } catch (e) {} voice = null; } if (sign) { try { sign.stop(); } catch (e) {} } }
  function retryVoice() { var b = blocked; blocked = null; $('bPlay').classList.remove('ask'); if (b) say(b.key, b.text, b.opts); kick(); }
  /* say(key, text): caption = the spoken line; resolves when the line has ended (or after a reading time with no sound) */
  function say(key, text, opts) {
    stopVoice(); var id = sayId; opts = opts || {};
    if (!started) { blocked = { key: key, text: text, opts: opts }; caption(''); $('start').hidden = false; kick(); return new Promise(function () {}); }
    caption(text);
    return new Promise(function (res) {
      var fin = function () { if (id === sayId) res(true); else res(false); };
      var silent = function () { signPlay(key && !snd ? key : '', text, null); setTimeout(fin, Math.max(1800, (text || '').length * 62)); };
      if (!key || !snd) return silent();
      var a = new Audio((opts.base || narrBase) + key + '.mp3'); voice = a;
      /* the signer follows the clip's clock; once the clip has ended that clock runs on in real time, so the signer
         finishes its last sign and goes back to rest (a stopped clock held the last pose and kept it redrawing) */
      var endT = 0, old = /signfull/.test(location.hash);
      a.onplaying = function () { if (id === sayId) signPlay(key, text, function () { return a.error ? null : a.currentTime + (endT && !old ? (performance.now() - endT) / 1000 : 0); }); };
      a.onended = function () { endT = performance.now(); fin(); };
      a.onerror = function () { if (id === sayId) { voice = null; silent(); } };
      if (paused) { a.__held = true; return; }
      a.play().catch(function () { /* the browser wants a tap first: ask with the small play button, any tap starts the line */
        if (id !== sayId) return; blocked = { key: key, text: text, opts: opts }; $('bPlay').classList.add('ask');
      });
    });
  }
  addEventListener('pointerdown', function () { if (started && blocked && !paused) retryVoice(); }, true);
  function loadSigner() {
    if (sign || /nosign/.test(location.hash)) return;
    var s = document.createElement('script'); s.src = '../5WpyvI18C4y/signlang.bundle.js';
    s.onload = function () {
      if (!window.SignLang) return;
      try {
        var box = $('signer'), sb = new window.SignLang.SignBox({ base: '../5WpyvI18C4y/sign/', narr: narrBase, size: 256 });
        sb.init().then(function () {
          /* setSize clears the canvas: draw once at once, so a resize while the signer rests never leaves it blank */
          var fit = function () { var w = box.clientWidth || 240, h = box.clientHeight || 190; sb.r.setSize(w, h, false); sb.cam.aspect = w / h; sb.cam.updateProjectionMatrix(); try { sb.r.render(sb.sc, sb.cam); } catch (e) {} };
          /* PERF.md P6: the signer draws every 30 ms while it signs (unchanged), about 10 a second while it rests (its slow
             idle breath looks the same), and not at all while the course is paused or the signer is switched off.
             Its loop asks for this.loop on every animation frame, so this takes over from the next frame on. #signfull = as before (QA). */
          var loop0 = sb.loop;
          if (!/signfull/.test(location.hash)) sb.loop = function () {
            var me = this, t = performance.now();
            if (paused || !signOn || (!me.plan && me.last && t - me.last < 100)) { requestAnimationFrame(function () { me.loop(); }); return; }
            return loop0.call(me);
          };
          fit(); addEventListener('resize', fit); sb.attach($('signv')); sign = sb;
        }).catch(function () {});
      } catch (e) {}
    };
    document.head.appendChild(s);
  }

  /* ---------- quality tier: chosen once from the GPU name, memory and cores (PERF.md P1) ----------
     low: integrated or software graphics, 2 cores or 4 GB and less. high: a strong GPU with 8 cores and 8 GB. medium: the rest.
     Force it with localStorage 'bdc-v4.quality' = low | medium | high (or quality=low in the address when opened alone). */
  var TIERS = {
    low: { tier: 'low', maxDpr: 1, scale: 0.75, aa: false, shadows: false, shadowSize: 0, soft: false, aniso: 4, detail: 0 },
    medium: { tier: 'medium', maxDpr: 1.5, scale: 1, aa: true, shadows: true, shadowSize: 1024, soft: false, aniso: 8, detail: 1 },
    high: { tier: 'high', maxDpr: 2, scale: 1, aa: true, shadows: true, shadowSize: 2048, soft: true, aniso: 16, detail: 2 }
  };
  var quality = (function () {
    var gpu = '', forced = null, nav = navigator, mem = nav.deviceMemory, cores = nav.hardwareConcurrency, tier;
    try { forced = localStorage.getItem('bdc-v4.quality'); } catch (e) {}
    var m = /quality=(low|medium|high)/.exec(location.search + location.hash); if (m) forced = m[1];
    try {
      var c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl'), e = gl && gl.getExtension('WEBGL_debug_renderer_info');
      gpu = gl ? String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '') : '';
      var l = gl && gl.getExtension('WEBGL_lose_context'); if (l) l.loseContext();
    } catch (e2) {}
    var LOW = /\b(intel(\(r\))?\s*(hd|uhd|iris|gma|graphics)|swiftshader|llvmpipe|softpipe|software|basic render|mali|adreno|powervr|apple gpu|videocore)\b/i;
    var STRONG = /\b(nvidia|geforce|rtx|gtx|quadro|radeon\s*(rx|pro|vii)|apple m\d|arc a\d)/i;
    if (LOW.test(gpu)) tier = 'low';
    else if ((mem !== undefined && mem <= 4) || (cores !== undefined && cores <= 2)) tier = 'low';
    else if (!gpu && screen.width * screen.height <= 1366 * 768) tier = 'low';
    else if ((mem !== undefined && mem < 8) || (cores !== undefined && cores < 8)) tier = 'medium';
    else tier = STRONG.test(gpu) ? 'high' : 'medium';
    var picked = tier; if (TIERS[forced]) tier = forced;
    var q = {}, t = TIERS[tier]; Object.keys(t).forEach(function (k) { q[k] = t[k]; });
    q.gpu = gpu; q.picked = picked; q.forced = TIERS[forced] ? forced : null;
    q.pixelRatio = Math.min(window.devicePixelRatio || 1, q.maxDpr) * q.scale;
    return q;
  })();

  /* ---------- resolution governor (PERF.md P3; a port of FFP createResolutionGovernor) ----------
     Fed by tick() only with frames where the shared renderer drew on two animation frames in a row (a still view draws
     nothing and so teaches nothing; the step gate's own draws do not count). Frames over 250 ms are ignored. When the
     median of the last 120 frames is over 26 ms, the pixel ratio goes down by 0.25 (0.125 at 1 and below), at most once
     per 180 frames, never under the tier's floor (low 0.6, medium 1, high 1.25), and never back up. Each step enter skips
     its first 120 frames (step build, shader compile). The ratio reached is kept for this browser tab's session only
     (sessionStorage), so one bad moment never blurs the course for good. Off with #nogov (QA). */
  var gov = (function () {
    var FLOOR = { low: 0.6, medium: 1, high: 1.25 }, on = !/nogov/.test(location.hash), key = 'bdc-v4.dpr.' + quality.tier;
    var floor = Math.min(FLOOR[quality.tier] || 1, quality.pixelRatio), seen = [], skip = 120, wait = 0, log = [];
    try { var kept = +sessionStorage.getItem(key); if (on && kept >= floor && kept < quality.pixelRatio) quality.pixelRatio = kept; } catch (e) {}
    quality.floor = floor;
    return {
      frame: function (ms) {
        var dpr = quality.pixelRatio;
        if (!on || !(ms > 0) || ms > 250) return null;
        if (skip > 0) { skip--; return null; }
        if (dpr <= floor + 1e-6) return null;
        seen.push(ms); if (seen.length > 120) seen.shift();
        if (wait > 0) { wait--; return null; }
        if (seen.length < 120) return null;
        var s = seen.slice().sort(function (a, b) { return a - b; }), med = s[s.length >> 1];
        if (med <= 26) return null;
        seen.length = 0; wait = 180;
        return { to: Math.max(floor, Math.round((dpr - (dpr > 1 + 1e-6 ? 0.25 : 0.125)) * 1000) / 1000), med: med };
      },
      apply: function (x) {
        log.push({ at: Math.round(performance.now()), step: cur, from: quality.pixelRatio, to: x.to, medianMs: +x.med.toFixed(1) });
        quality.pixelRatio = x.to;
        try { sessionStorage.setItem(key, String(x.to)); } catch (e) {}
        if (ren) { ren.setPixelRatio(x.to); emit('resize', freeRect()); } /* the stage refits and redraws at once */
      },
      reset: function () { seen.length = 0; skip = 120; wait = 0; drewTick = -9; },
      state: function () { return { on: on, pixelRatio: quality.pixelRatio, floor: floor, skip: skip, seen: seen.length, wait: wait, log: log.slice() }; }
    };
  })();

  /* ---------- three, the realism library and ONE renderer, shared by every scene (loaded on first use) ---------- */
  var loads = {};
  /* a file that does not arrive (a dropped request on a weak connection) is asked for again twice, after a short pause;
     if it still fails it is forgotten, so the next visit asks again instead of failing for the rest of the session */
  function script(src) {
    return loads[src] || (loads[src] = new Promise(function (ok, no) {
      var tries = 0;
      (function one() {
        var s = document.createElement('script'); s.src = src; s.onload = function () { ok(); };
        s.onerror = function () { s.remove(); if (++tries < 3) setTimeout(one, 900 * tries); else { delete loads[src]; no(new Error('load ' + src)); } };
        document.head.appendChild(s);
      })();
    }));
  }
  var pend = 0, T3 = null, ren = null, worldP = null;
  function three() {
    return script('../5WpyvI18C4y/v3intro/three.min.js').then(function () {
      var T = window.V3THREE;
      if (!T3) { /* count the files three is still loading: a step is shown only when its pictures and models are in */
        T3 = T; var LM = T.THREE.DefaultLoadingManager, s0 = LM.itemStart, e0 = LM.itemEnd;
        LM.itemStart = function (u) { pend++; s0.call(LM, u); }; LM.itemEnd = function (u) { pend = Math.max(0, pend - 1); e0.call(LM, u); };
      }
      return T;
    });
  }
  /* the realism library is made once; when one of its pictures or models arrives the live scene hears 'dirty' */
  function world() {
    return worldP || (worldP = three().then(function (T) {
      window.__V3_THREE = T.THREE;
      return script('../_v3/world/v3world.js').then(function () { return window.V3WorldFor ? window.V3WorldFor(T.THREE, { dirty: function () { emit('dirty'); } }) : window.V3W; });
    }).catch(function (e) { worldP = null; throw e; }));
  }
  /* the page's one WebGL renderer, with the tier's settings (call after three() or world() has resolved).
     Its shadow map is drawn only on request: set renderer.shadowMap.needsUpdate = true when something that casts a shadow moved. */
  function renderer() {
    if (ren) return ren; if (!T3) throw new Error('V4: call three() before renderer()');
    var R = T3.THREE;
    ren = new R.WebGLRenderer({ antialias: quality.aa, powerPreference: 'high-performance' });
    ren.setPixelRatio(quality.pixelRatio); ren.outputColorSpace = R.SRGBColorSpace;
    ren.shadowMap.enabled = quality.shadows; ren.shadowMap.type = quality.soft ? R.PCFSoftShadowMap : R.PCFShadowMap; ren.shadowMap.autoUpdate = false;
    quality.maxAniso = Math.min(quality.aniso, ren.capabilities.getMaxAnisotropy());
    var render0 = ren.render; ren.render = function () { draws++; return render0.apply(this, arguments); }; /* tells tick() a frame was drawn */
    return ren;
  }
  /* ready(scene3, camera, draw): the step gate. Waits, under the veil, until the files still loading are in and the
     shaders of what is about to be shown are compiled, draws two frames, then resolves true (false when another step
     was opened meanwhile). The veil only shows when the wait is long enough to notice. */
  function ready(scene3, cam, draw) {
    var id = goId, t0 = Date.now(), veil = $('veil'), vt = setTimeout(function () { if (id === goId) veil.hidden = false; }, 160);
    if (pend) veil.hidden = false; /* files still loading: veil at once; the short delay is only for the compile wait */
    return new Promise(function (res) {
      var end = function (ok) { clearTimeout(vt); if (id === goId) veil.hidden = true; res(ok && id === goId); };
      var frames2 = function () { if (id !== goId) return end(false); try { draw(); } catch (e) { console.error(e); } requestAnimationFrame(function () { if (id !== goId) return end(false); try { draw(); } catch (e) { console.error(e); } requestAnimationFrame(function () { end(true); }); }); };
      var compile = function () {
        if (id !== goId) return end(false);
        var p = null; try { p = ren && ren.compileAsync ? ren.compileAsync(scene3, cam) : null; } catch (e) { p = null; }
        if (p && p.then) { var doneC = false, fin = function () { if (!doneC) { doneC = true; frames2(); } }; p.then(fin, fin); setTimeout(fin, 8000); } else frames2();
      };
      (function wait() { if (id !== goId) return end(false); if (pend && Date.now() - t0 < 12000) return setTimeout(wait, 80); compile(); })();
    });
  }
  /* frees what a scene made: geometries, materials and their pictures under root (shared library items load again on next use) */
  function disposeTree(root) {
    if (!root) return;
    root.traverse(function (o) {
      if (o.geometry && o.geometry.dispose) o.geometry.dispose();
      [].concat(o.material || []).forEach(function (m) { if (!m) return; Object.keys(m).forEach(function (k) { var v = m[k]; if (v && v.isTexture) v.dispose(); }); if (m.dispose) m.dispose(); });
    });
  }

  /* ---------- scenes ---------- */
  var defs = {}, waiting = {}, live = null; /* live = {scene, def, ctx, k} */
  var LIB = ['mat.js', 'force.js', 'view.js', 'stage.js', 'bend.js', 'lib.js'];
  function sceneDef(id, def) { defs[id] = def; if (waiting[id]) { waiting[id](def); delete waiting[id]; } }
  function loadScene(s) {
    if (defs[s.id]) return Promise.resolve(defs[s.id]);
    return new Promise(function (ok, no) { waiting[s.id] = ok; script(s.built).catch(no); });
  }
  function freeRect() { /* the part of the view not under the card: cameras frame into it */
    var v = $('view'), w = v.clientWidth, h = v.clientHeight, cw = cardOpen ? $('col').offsetWidth + 28 : 0;
    return { w: w, h: h, x0: 0, y0: 0, x1: Math.max(w * 0.4, w - cw), y1: h };
  }
  function makeCtx(s) {
    var base = s.built.replace(/[^/]*$/, ''), mine = [], on = [];
    return {
      scene: s, base: base, stage: $('stage'),
      three: three, world: world, script: script, free: freeRect,
      quality: quality, renderer: renderer, ready: ready, dispose: disposeTree,
      lib: function () { return world().then(function (W) { return Promise.all(LIB.map(function (f) { return script('lib/' + f); })).then(function () { return window.V4Lib.make(W, { quality: quality, renderer: renderer(), ctx: null }); }); }); },
      say: function (key, text) { return say(key, text, { base: base + 'narr/' }); },
      caption: caption, stopVoice: stopVoice,
      paused: function () { return paused; },
      onFrame: function (f) { frames.push(f); mine.push(f); kick(); return f; },
      offFrame: function (f) { frames = frames.filter(function (g) { return g !== f; }); mine = mine.filter(function (g) { return g !== f; }); },
      on: function (ev, f) { (listeners[ev] = listeners[ev] || []).push(f); on.push([ev, f]); },
      done: function (k) { markDone(s.first + (k == null ? live.k : k)); },
      result: function (ok, text) { showResult(ok, text); },
      busy: function (b) { $('test').disabled = !!b; },
      controls: function () { return $('ctls'); },
      next: function () { go(cur + 1); },
      _end: function () {
        mine.forEach(function (f) { frames = frames.filter(function (g) { return g !== f; }); }); mine = [];
        on.forEach(function (p) { listeners[p[0]] = (listeners[p[0]] || []).filter(function (g) { return g !== p[1]; }); }); on = [];
      }
    };
  }
  function leaveLive(keepScene) {
    if (!live) return;
    try { if (live.def.leave) live.def.leave(live.k, live.ctx); } catch (e) { console.error(e); }
    if (!keepScene) {
      try { if (live.def.unmount) live.def.unmount(live.ctx); } catch (e) { console.error(e); }
      live.ctx._end(); $('stage').innerHTML = ''; live = null;
      if (ren) { try { ren.renderLists.dispose(); ren.info.reset(); } catch (e) {} } /* the renderer and its context stay for the next scene */
    }
  }

  /* ---------- card, drawers ---------- */
  var cardOpen = true, drawerOf = null;
  function setCard(open, byUser) {
    cardOpen = !!open; $('col').classList.toggle('away', !cardOpen); $('bShow').hidden = cardOpen;
    $('col').setAttribute('aria-hidden', String(!cardOpen)); if (!cardOpen) $('col').setAttribute('inert', ''); else $('col').removeAttribute('inert');
    if (byUser) { (cardOpen ? $('bHide') : $('bShow')).focus({ preventScroll: true }); }
    setTimeout(function () { emit('card', cardOpen); }, 340);
  }
  function closeDrawer() { drawerOf = null; $('drawer').hidden = true; $('dB').innerHTML = ''; drawTools(); }
  function openDrawer(name) {
    if (drawerOf === name) return closeDrawer();
    var st = flat[cur].st, src = toolSrc(name);
    drawerOf = name; $('dT').textContent = TOOLS[name][0]; $('dB').innerHTML = '';
    if (typeof src === 'function') { try { src($('dB'), live && live.ctx); } catch (e) { console.error(e); } }
    else if (typeof src === 'string') $('dB').innerHTML = src;
    else $('dB').innerHTML = '<p class="note">' + TOOLS[name][0] + ' for this step open here, under the card.</p>';
    $('drawer').hidden = false; drawTools(); void st;
  }
  function stepDef() { return live && live.def.steps ? live.def.steps[live.k] || {} : null; }
  function toolSrc(name) { var d = stepDef(); return d && d.tools ? d.tools[name] : null; }
  function drawTools() {
    var st = flat[cur].st, d = stepDef(), el = $('tools'), names = [], extra = [];
    if (d) { names = Object.keys(TOOLS).filter(function (n) { return d.tools && d.tools[n]; }); if (d.inside) extra.push('inside'); if (d.reset) extra.push('reset'); }
    else if (!st.watch) { names = Object.keys(TOOLS); extra = ['inside', 'reset']; } /* placeholder practice step: the full row */
    el.hidden = !(names.length + extra.length); el.innerHTML = '';
    names.forEach(function (n) {
      var b = document.createElement('button'); b.type = 'button'; b.innerHTML = TOOLS[n][1]; b.title = TOOLS[n][0];
      b.setAttribute('aria-label', TOOLS[n][0]); b.setAttribute('aria-expanded', String(drawerOf === n));
      b.onclick = function () { openDrawer(n); }; el.appendChild(b);
    });
    extra.forEach(function (n) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'r'; b.innerHTML = IC[n];
      var lab = n === 'inside' ? 'See inside' : 'Start again'; b.title = lab; b.setAttribute('aria-label', lab);
      if (n === 'inside') b.setAttribute('aria-pressed', String(!!(d && d.insideOn && d.insideOn())));
      b.onclick = function () { if (d && d[n]) { d[n](live.ctx); drawTools(); } }; el.appendChild(b);
    });
  }
  function showResult(ok, text) {
    var r = $('res'); if (ok == null) { r.hidden = true; return; }
    r.hidden = false; r.className = ok ? 'ok' : 'bad'; r.textContent = text || '';
  }

  /* ---------- the left panel ---------- */
  function sceneDone(s) { for (var k = 0; k < s.steps.length; k++) if (!done[s.first + k]) return false; return true; }
  function drawTree() {
    var t = $('tree'), now = flat[cur].s, keep = t.scrollTop; t.innerHTML = '';
    COURSE.forEach(function (u) {
      var n = u.scenes.filter(sceneDone).length;
      var h = document.createElement('button'); h.type = 'button'; h.className = 'u' + (u.closed ? ' closed' : '');
      h.setAttribute('aria-expanded', String(!u.closed));
      h.innerHTML = '<span style="display:flex;align-items:center"><span class="ar">' + IC.down.replace('<svg', '<svg width="14" height="14"') + '</span>' + esc(u.name) + '</span><span class="n">' + n + '/' + u.scenes.length + '</span>';
      h.onclick = function () { u.closed = !u.closed; drawTree(); };
      t.appendChild(h);
      var ss = document.createElement('div'); ss.className = 'ss';
      u.scenes.forEach(function (s) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 's' + (s === now ? ' cur' : '');
        if (s === now) b.setAttribute('aria-current', 'step');
        var dn = sceneDone(s);
        b.innerHTML = '<span class="tk">' + (dn ? IC.tick.replace('<svg', '<svg width="14" height="14"') : '') + '</span><span class="nm">' + esc(s.name) + '</span>';
        b.setAttribute('aria-label', s.name + (dn ? ', done' : ''));
        b.onclick = function () { go(s.first); };
        ss.appendChild(b);
      });
      t.appendChild(ss);
    });
    t.scrollTop = keep;
    var c = t.querySelector('.cur'); if (c && c.scrollIntoView) { var r = c.getBoundingClientRect(), tr = t.getBoundingClientRect(); if (r.top < tr.top || r.bottom > tr.bottom) c.scrollIntoView({ block: 'nearest' }); }
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- the step line: the top bar says what the learner does at THIS step (course.js "now"), highlighted; the
     scene name and the unit stay beside it, smaller, and give way first when the bar is short (owner 29 Nov) ---------- */
  var nowEl = document.createElement('span'); nowEl.id = 'now'; nowEl.hidden = true;
  $('ttl').parentNode.insertBefore(nowEl, $('ttl'));
  function showNow(st) {
    var t = st.now || '', c = t.indexOf(': '), was = nowEl.title;
    nowEl.hidden = !t; nowEl.title = t; nowEl.textContent = '';
    if (c > 0) { var b = document.createElement('b'); b.textContent = t.slice(0, c + 1); nowEl.appendChild(b); nowEl.appendChild(document.createTextNode(' ' + t.slice(c + 2))); }
    else nowEl.textContent = t;
    if (t && t !== was) { nowEl.classList.remove('new'); void nowEl.offsetWidth; nowEl.classList.add('new'); } /* a short glow when it changes */
  }

  /* ---------- showing a step ---------- */
  var goId = 0;
  function go(i) {
    if (i < 0) return;
    if (i >= flat.length) { finish(); return; }
    var prev = flat[cur], f = flat[i], id = ++goId;
    if (prev.st.watch && done[cur] === undefined && i > cur) markDone(cur); /* Next from a watch step: it counts as seen */
    stopVoice(); closeDrawer(); showResult(null);
    var same = live && live.scene === f.s;
    if (live) leaveLive(same);
    cur = i; LMS.save();
    $('ttl').textContent = f.s.name; $('unit').textContent = f.u.name; showNow(f.st);
    $('st').textContent = 'Step ' + (f.k + 1) + ' of ' + f.s.steps.length;
    $('act').textContent = f.st.action;
    $('ctls').innerHTML = ''; $('test').hidden = true; $('test').disabled = false; $('test').onclick = null;
    $('back').disabled = i === 0;
    $('next').textContent = i === flat.length - 1 ? 'Finish' : 'Next';
    if (!f.st.watch && !cardOpen) setCard(true); /* a practice step needs its controls: the card comes back */
    $('bShow').querySelector('span').textContent = (f.k + 1) + '/' + f.s.steps.length;
    drawTree();
    if (f.s.built) {
      $('ph').hidden = true;
      var start = function (def) {
        if (id !== goId) return;
        var d = (def.steps || [])[f.k] || {};
        if (d.controls) { try { d.controls($('ctls'), live.ctx); } catch (e) { console.error(e); } }
        if (f.st.test && d.test) { $('test').hidden = false; $('test').textContent = f.st.test; $('test').onclick = function () { d.test(live.ctx); }; }
        drawTools(); gov.reset();
        try { def.enter(f.k, live.ctx); } catch (e) { console.error(e); }
        kick();
      };
      if (same) { live.k = f.k; start(live.def); return; }
      $('veil').hidden = false; drawTools();
      loadScene(f.s).then(function (def) {
        if (id !== goId) return;
        var ctx = makeCtx(f.s); live = { scene: f.s, def: def, ctx: ctx, k: f.k };
        narrBase = ctx.base + 'narr/';
        return Promise.resolve(def.mount ? def.mount(ctx) : null).then(function () { if (id !== goId) return; $('veil').hidden = true; start(def); });
      }).catch(function (e) {
        console.error(e); if (id !== goId) return;
        $('veil').hidden = true;
        if (live && live.scene === f.s) leaveLive(false); /* a half mounted scene is dropped, so Try again mounts it afresh */
        failed(f);
      });
    } else placeholder(f);
  }
  /* a built scene that did not load (its files did not arrive): say so and offer to try again. Never the "not built"
     placeholder, and the step is not marked done. */
  function failed(f) {
    var ph = $('ph');
    ph.hidden = false; ph.classList.add('plain'); ph.style.backgroundImage = '';
    $('phk').textContent = 'Could not load';
    $('phd').textContent = 'This scene did not load. Check the connection, then try again.';
    $('phr').hidden = false; $('phr').onclick = function () { go(cur); };
    $('man').hidden = true; $('ctls').innerHTML = ''; $('test').hidden = true;
    drawTools(); caption('This scene did not load. Press Try again.');
  }
  function placeholder(f) {
    var st = f.st, p = st.ph || {}, ph = $('ph');
    $('veil').hidden = true; ph.hidden = false; $('phk').textContent = 'Not built yet'; $('phr').hidden = true;
    ph.classList.toggle('plain', !p.img); ph.style.backgroundImage = p.img ? 'url(ph/' + p.img + '.jpg)' : '';
    $('phd').textContent = p.d || '';
    var man = $('man'); man.hidden = !p.m; man.classList.remove('big'); if (p.m) $('manI').src = 'ph/' + p.m;
    $('ctls').innerHTML = (st.controls || []).map(function (c) { return '<div class="ctl"><span>' + esc(c) + '</span><i></i></div>'; }).join('');
    if (st.test) { $('test').hidden = false; $('test').textContent = st.test; $('test').onclick = function () { showResult(true, 'This practice is not built yet.'); }; }
    drawTools(); caption(st.action); markDone(cur);
  }
  function finish() {
    if (flat[cur].st.watch) markDone(cur);
    if (allDone()) { LMS.complete(); caption('All ' + scenes.length + ' scenes are done.'); return; }
    for (var i = 0; i < flat.length; i++) if (!done[i]) { go(i); caption('This step is still open.'); return; }
  }

  /* ---------- wiring ---------- */
  $('bPause').innerHTML = IC.pause; $('bPlay').innerHTML = IC.pause; $('bCC').innerHTML = '<b>CC</b>'; $('bSnd').innerHTML = IC.snd; $('bSign').innerHTML = IC.sign;
  $('bFull').innerHTML = IC.full; $('bHide').innerHTML = IC.right; $('dX').innerHTML = IC.x; $('bShow').innerHTML = IC.left + '<span></span>';
  $('bPause').onclick = $('bPlay').onclick = function () {
    if (introCtl) { var ip = !introCtl.paused(); introCtl.pause(ip); pauseIcons(ip); return; }
    if (!started) return begin(); if (blocked && !paused) return retryVoice(); setPaused(!paused);
  };
  $('start').onclick = begin;
  $('bCC').onclick = function () { var off = $('cap').classList.toggle('off'); $('bCC').setAttribute('aria-pressed', String(!off)); };
  $('bSnd').onclick = function () { snd = !snd; $('bSnd').setAttribute('aria-pressed', String(snd)); if (voice) voice.muted = !snd; if (introCtl) introCtl.sound(snd); emit('sound', snd); };
  $('bSign').onclick = function () { signOn = !signOn; $('signer').classList.toggle('off', !signOn); $('bSign').setAttribute('aria-pressed', String(signOn)); if (!signOn && sign) { try { sign.stop(); } catch (e) {} } };
  /* picture quality (the gear, as in BDCAT501): Automatic (the tier picked from this computer) or a level by hand, kept in
     localStorage 'bdc-v4.quality'. The renderer is made once with its tier, so a change saves the place and reloads the page
     (the bookmark brings the learner back to the same step; the intro is not shown again). */
  $('bGear').innerHTML = IC.gear;
  (function () {
    var sel = $('qSel'), box = $('gear'), btn = $('bGear');
    sel.options[0].textContent = 'Automatic (now ' + quality.picked + ')';
    sel.value = quality.forced || 'auto';
    function open(on) { box.hidden = !on; btn.setAttribute('aria-expanded', String(on)); if (on) sel.focus(); }
    btn.onclick = function (e) { e.stopPropagation(); open(box.hidden); };
    box.addEventListener('click', function (e) { e.stopPropagation(); });
    document.addEventListener('click', function () { if (!box.hidden) open(false); });
    box.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); open(false); btn.focus(); } });
    sel.onchange = function () {
      var v = sel.value, want = v === 'auto' ? quality.picked : v;
      try { if (v === 'auto') localStorage.removeItem('bdc-v4.quality'); else localStorage.setItem('bdc-v4.quality', v); } catch (e) {}
      if (want === quality.tier) { open(false); return; } /* the same level as now: nothing to rebuild */
      if (saveT) clearTimeout(saveT); LMS.saveNow();
      var h = location.hash.replace(/[#&,]?quality=(low|medium|high)/, '');
      if (!/nointro/.test(h)) h = (h && h !== '#' ? h + '&' : '#') + 'nointro';
      try { history.replaceState(null, '', location.pathname + location.search + h); } catch (e) {}
      location.reload();
    };
  })();
  $('bFull').onclick = function () {
    var d = document, el = d.documentElement;
    try { if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d); else (el.requestFullscreen || el.webkitRequestFullscreen).call(el); } catch (e) {}
  };
  $('bHide').onclick = function () { setCard(false, true); };
  $('bShow').onclick = function () { setCard(true, true); };
  $('dX').onclick = closeDrawer;
  $('man').onclick = function () { this.classList.toggle('big'); };
  $('next').onclick = function () { go(cur + 1); };
  $('back').onclick = function () { go(cur - 1); };
  addEventListener('keydown', function (e) {
    var t = e.target, typing = t && (/^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) || t.isContentEditable);
    if (introCtl) return; /* the intro has the keys (Escape skips, arrows change card): never walk the course behind it */
    if (e.key === 'Escape' && drawerOf) { closeDrawer(); return; }
    if (typing || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') $('next').click(); else if (e.key === 'ArrowLeft') $('back').click();
  });
  addEventListener('resize', function () { emit('resize', freeRect()); });
  addEventListener('pagehide', function () { if (saveT) { clearTimeout(saveT); LMS.saveNow(); } });

  /* ---------- API for scene scripts and QA ----------
     V4.scene(id, {
       steps: [ per step of course.js: { controls(el, ctx), test(ctx), tools: {fx|section|capacity|compare: html or fn(el, ctx)},
                                         inside(ctx), insideOn(), reset(ctx) } ],
       mount(ctx) -> promise (build the 3D into ctx.stage once), enter(k, ctx), leave(k, ctx), unmount(ctx) })
     ctx: stage, base, three(), world(opts), free() (view rect not under the card), say(key, text) -> promise,
          caption(text), onFrame(fn(dt, t)) (not called while paused), on('pause'|'resize'|'card'|'sound'|'dirty', fn),
          done(k) (this step is complete), result(ok, text), busy(bool), controls(), next(),
          quality (the tier: {tier, pixelRatio, aa, shadows, shadowSize, soft, aniso, maxAniso, detail 0|1|2, gpu}),
          renderer() (the page's ONE WebGLRenderer: append renderer().domElement to stage; never dispose it or lose its
            context; its shadow map is drawn only when you set renderer().shadowMap.needsUpdate = true),
          ready(scene3, camera, draw) -> promise(bool) (the step gate: files in, shaders compiled, two frames drawn; start
            the step's clock and voice only when it resolves true),
          dispose(root) (free a scene's own geometries, materials and pictures on unmount),
          lib() -> promise of the shared visual library V4Lib (lib/*.js: stage, materials, forces, views). */
  window.V4 = {
    scene: sceneDef, go: go, course: COURSE, flat: flat,
    state: function () { return { cur: cur, of: flat.length, scene: flat[cur].s.id, step: flat[cur].k, done: Object.keys(done).length, allDone: allDone(), paused: paused, cardOpen: cardOpen, drawer: drawerOf, lms: LMS.on, sentComplete: sentComplete, bookmark: pack(), blocked: !!blocked, started: started, signing: !!(sign && sign.plan), intro: introCtl ? introCtl.state() : null, introWanted: introWanted }; },
    pause: setPaused, card: setCard, drawer: openDrawer, save: LMS.saveNow,
    quality: function () { return quality; }, renderer: function () { return ren; }, gov: function () { return gov.state(); }
  };

  /* ---------- start ---------- */
  LMS.guard();
  var resumed = LMS.load();
  if (resumed && allDone()) { sentComplete = false; LMS.complete(); } /* the player reset the status on launch: send it again */
  var m = /[#&]at=(\d+)/.exec(location.hash); if (m) cur = Math.min(+m[1], flat.length - 1);
  /* the intro shows when the learner is at the very start with nothing done (a resume further on skips it); #intro forces it */
  introWanted = /[#,&]intro\b/.test(location.hash) || (cur === 0 && !Object.keys(done).length && !m && !/autostart|nointro/.test(location.hash));
  go(cur);
  (window.requestIdleCallback || function (f) { setTimeout(f, 600); })(loadSigner);
})();
