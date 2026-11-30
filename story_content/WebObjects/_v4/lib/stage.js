/* BDCBD501 v4 shared visual library, part 4: the STAGE (L.stage). One per scene: the 3D scene, the light, the camera rule,
   the quiet labels, drawing on demand. Every scene of the course is lit and framed the same way.

   var S = L.stage(ctx, { backdrop: 'workshop' | 'none', shadow: half size of the sunlit area in m (default 7) })
   S.ready            promise: the sky light is in (wait for it in mount)
   S.scene  S.cam  S.sun  S.overlay (a div over the view for DOM pieces)
   Light: a CC0 sky picture (lib/tex/sky.hdr) lights everything softly; ONE sun, always from the front left, casts the shadows.
   Drawing on demand: nothing is drawn while nothing changes.
     S.dirty()   draw once (a picture arrived, a colour changed)      S.moved()   draw once and redraw the shadows (something moved)
     S.tick = function (dt) {}   called each frame while the course runs
     S.hold(true / false)        hold all drawing while a step is being set up; ctx.ready(S.scene, S.cam, S.draw) draws through it
   Camera rule: the subject fills most of the view, moves are slow and eased, the learner can turn the view a little
   (drag: 26 degrees each way, 12 up or down; wheel: a little closer or further; double click: back) and never gets lost.
     S.look([x, y, z], [tx, ty, tz])                  place the camera
     S.path(keys, t, moveSeconds)                     keys [{ t, p: [..], q: [..] }]: the camera arrives at key i at its t
     S.home()                                         forget the learner's turn (call when a step starts)
     S.wide(true)                                     frame into the whole view, not only the part left of the card: for watch steps
                                                      whose card is small; keep the subject below the card's height
   Labels: small and quiet, beside the thing, only while it happens.
     var l = S.label(text, 'dim' or '')   l.at(x, y, z)   l.show(0 to 1)   l.text(s)
     S.note(text or '')                               one quiet line at the bottom left of the view ("Shown larger")
   Picking: S.onTap(function (hit, event) {}, objects)  a click that was not a drag; hit = first object hit, or null
   S.dispose()                                        frees everything the scene made (the renderer stays) */
(function (root) {
  'use strict';
  var P = (root.V4Lib = root.V4Lib || { parts: [] }).parts;
  var CSS = '#l4ov{position:absolute;inset:0;pointer-events:none;overflow:hidden}' +
    '.l4l{position:absolute;transform:translate(-50%,-50%);font:600 12.5px/1.2 Inter,"Segoe UI",Roboto,Arial,sans-serif;color:#14171b;background:rgba(255,255,255,.78);padding:2px 7px;border-radius:3px;white-space:nowrap;pointer-events:none}' +
    '.l4l.dim{background:none;font:italic 600 16.5px Georgia,"Times New Roman",serif;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 2px #fff}' +
    '#l4note{position:absolute;left:14px;bottom:12px;font:500 12px/1.2 Inter,"Segoe UI",Roboto,Arial,sans-serif;color:#1b1f24;background:rgba(255,255,255,.7);padding:3px 8px;border-radius:3px;opacity:0;transition:opacity .4s}';
  function parseHDR(buf) {
    var d = new Uint8Array(buf), pos = 0, w = 0, h = 0;
    function line() { var s = ''; while (pos < d.length) { var c = d[pos++]; if (c === 10) break; s += String.fromCharCode(c); } return s; }
    for (;;) { var m = /^-Y (\d+) \+X (\d+)/.exec(line()); if (m) { h = +m[1]; w = +m[2]; break; } if (pos >= d.length) throw new Error('hdr header'); }
    var out = new Float32Array(w * h * 3), scan = new Uint8Array(w * 4);
    for (var y = 0; y < h; y++) {
      if (d[pos] === 2 && d[pos + 1] === 2 && !(d[pos + 2] & 0x80)) {
        pos += 4;
        for (var ch = 0; ch < 4; ch++) { var x = 0; while (x < w) { var n = d[pos++]; if (n > 128) { n -= 128; var v = d[pos++]; while (n--) scan[ch * w + x++] = v; } else { while (n--) scan[ch * w + x++] = d[pos++]; } } }
      } else { for (var x2 = 0; x2 < w; x2++) { scan[x2] = d[pos++]; scan[w + x2] = d[pos++]; scan[2 * w + x2] = d[pos++]; scan[3 * w + x2] = d[pos++]; } }
      for (var i = 0; i < w; i++) { var e = scan[3 * w + i], f = e ? Math.pow(2, e - 136) : 0, k = (y * w + i) * 3; out[k] = scan[i] * f; out[k + 1] = scan[w + i] * f; out[k + 2] = scan[2 * w + i] * f; }
    }
    return { w: w, h: h, data: out };
  }
  P.push(function (L, W, o) {
    var R = W.THREE, q = o.quality, ren = o.renderer;
    var SUN = new R.Vector3(-0.52, 0.86, 0.62).normalize(); /* toward the sun: front left, high */
    var envP = {}, HROT = -0.63; /* HROT: the turn of the hall photograph and its light (its corrugated side wall square behind the work) */
    function env(name) {
      name = name || 'sky';
      return envP[name] || (envP[name] = fetch(o.base + 'tex/' + name + '.hdr').then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
        var H = parseHDR(buf), w = H.w, h = H.h, src = H.data, best = 0, bx = 0, x, y;
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var k = (y * w + x) * 3, l = src[k] + src[k + 1] + src[k + 2]; if (l > best) { best = l; bx = x; } }
        /* turn the sky so its sun stands where the stage's one sun is; the hard sun itself comes from the light, not the picture */
        var tx = Math.round((Math.atan2(SUN.z, SUN.x) / (2 * Math.PI) + 0.5) * w), sh = name === 'hall' ? ((Math.round(-HROT / (2 * Math.PI) * w)) % w + w) % w : ((tx - bx) % w + w) % w /* the hall: turned as its photograph is */, out = new Uint16Array(w * h * 4), CAP = 6, one = R.DataUtils.toHalfFloat(1);
        for (y = 0; y < h; y++) for (x = 0; x < w; x++) { var s = (y * w + x) * 3, t = ((h - 1 - y) * w + (x + sh) % w) * 4;
          out[t] = R.DataUtils.toHalfFloat(Math.min(CAP, src[s])); out[t + 1] = R.DataUtils.toHalfFloat(Math.min(CAP, src[s + 1])); out[t + 2] = R.DataUtils.toHalfFloat(Math.min(CAP, src[s + 2])); out[t + 3] = one; }
        var tex = new R.DataTexture(out, w, h, R.RGBAFormat, R.HalfFloatType); tex.mapping = R.EquirectangularReflectionMapping; tex.colorSpace = R.LinearSRGBColorSpace;
        tex.minFilter = tex.magFilter = R.LinearFilter; tex.needsUpdate = true;
        var pm = new R.PMREMGenerator(ren), rt = pm.fromEquirectangular(tex); pm.dispose(); tex.dispose(); return rt.texture;
      }).catch(function (e) { console.error(e); return null; }));
    }
    /* the HALL (backgrounds round, owner 28 Nov 15:35Z): a real warehouse, Poly Haven's "Empty Warehouse 01" (CC0, tonemapped
       capture lib/tex/hall.jpg 4096 x 2048, softened a touch; hall_l.jpg 2048 x 1024 on a weak PC), seen all round as a far
       panorama that travels with the camera (as the outdoor horizon of lib/site.js does): its walls and columns stay straight
       from every camera (a ground projected photo bent the foot of its walls into curves on the low cameras). Turned so the
       calm corrugated side wall stands behind the work. Near the work the course's own cast floor slab takes the shadows and
       runs to the photographed walls and fades toward the far end (r0 14, r1 24 m). Nothing modelled in the distance. The photo loads after the first
       frame (until then the blurred sky light shows).
       L.hallPhoto({ rot: turn of the photo (rad), x, z: centre of the near floor, r0, r1, tone })  returns a Group */
    L.hallPhoto = function (c) {
      c = c || {}; var g = new R.Group(), low = q.tier === 'low', rot = c.rot == null ? HROT : c.rot, H0 = 1.7;
      /* the hall's own size, measured on the photograph from a 1.7 m high camera (the foot of each wall below the horizon):
         corrugated side wall 7.4 m, yellow wall opposite 18.1 m, the two site cabins at that end 6.4 m, far end 30.6 m; ceiling 6.2 m */
      var B = c.box || { back: 7.4, front: 18.1, right: 6.4, left: 30.6, top: 4.5 } /* right: the front of the two site cabins (the window end beyond them is hidden) */, back = c.back == null ? 12 : c.back;
      var tx = new R.TextureLoader().load(o.base + 'tex/' + (low ? 'hall_l' : 'hall') + '.jpg', function () { sky.visible = true; if (L.dirty) L.dirty(); });
      tx.colorSpace = R.SRGBColorSpace; tx.generateMipmaps = false; tx.minFilter = R.LinearFilter; tx.wrapS = R.RepeatWrapping; /* no mip seam where the picture wraps */
      var geo = new R.BoxGeometry(B.left + B.right, H0 + B.top, B.back + B.front); geo.translate((B.right - B.left) / 2, (B.top - H0) / 2, (B.front - B.back) / 2);
      var mat = new R.MeshBasicMaterial({ map: tx, side: R.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false, color: c.tone || 0xd4d4d2 });
      /* each pixel looks the photograph up along its own direction from the camera that took it: walls and floor stay true from any view */
      mat.onBeforeCompile = function (sh) {
        sh.uniforms.uRot = { value: rot };
        sh.vertexShader = 'varying vec3 vHP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vHP = position;');
        sh.fragmentShader = 'varying vec3 vHP; uniform float uRot;\n' + sh.fragmentShader.replace('#include <map_fragment>',
          'vec3 hd = normalize(vHP); float hc = cos(uRot), hs = sin(uRot); vec3 pd = vec3(hd.x * hc-hd.z * hs, hd.y, hd.x * hs + hd.z * hc);' +
          ' vec2 huv = vec2(fract(atan(-pd.z, -pd.x) / 6.2831853), 0.5 + asin(clamp(pd.y, -1.0, 1.0)) / 3.1415927); diffuseColor *= texture2D(map, huv);');
      };
      mat.customProgramCacheKey = function () { return 'l4hallbox'; };
      var sky = new R.Mesh(geo, mat); sky.position.set(c.x || 0, H0, (c.z || 0) - back + B.back); /* the corrugated wall stands back metres behind the work */
      sky.renderOrder = -1000; sky.frustumCulled = false; sky.visible = false; g.add(sky);
      /* the course's cast floor runs right up to the photographed walls (cut to the hall's own floor plan), so the walls stand on it
         and nothing standing proud of a wall in the photograph smears across the floor; it fades only toward the far end */
      var fw = B.left + B.right, fd = B.back + B.front, fgeo = new R.PlaneGeometry(fw, fd, 24, 16).rotateX(-Math.PI / 2);
      fgeo.translate((B.right - B.left) / 2, 0, B.back - back + fd / 2 - B.back);
      var fl = L.mesh(fgeo, L.mat.floorFade(c.r0 || 14, c.r1 || 24), true); fl.position.set(c.x || 0, 0, c.z || 0); fl.castShadow = false; fl.renderOrder = -900; g.add(fl);
      if (L._stageEnv) L._stageEnv('hall'); /* lit by the same hall */
      g.userData.photo = sky; return g;
    };
    L.stage = function (ctx, c) {
      c = c || {}; var S = {}, scene = new R.Scene(), cam = new R.PerspectiveCamera(30, 1.6, 0.05, 300), need = true, dead = false, labels = [], rafOwn = 0, wide = false, held = false;
      L.scene = scene; S.scene = scene; S.cam = cam;
      if (!document.getElementById('l4css')) { var st = document.createElement('style'); st.id = 'l4css'; st.textContent = CSS; document.head.appendChild(st); }
      ren.toneMapping = R.ACESFilmicToneMapping; ren.toneMappingExposure = c.exposure || 1.12;
      var cv = ren.domElement; cv.style.touchAction = 'none'; ctx.stage.appendChild(cv);
      var ov = document.createElement('div'); ov.id = 'l4ov'; ctx.stage.appendChild(ov); S.overlay = ov;
      var note = document.createElement('div'); note.id = 'l4note'; ov.appendChild(note);
      S.note = function (t) { if (t) note.textContent = t; note.style.opacity = t ? 1 : 0; };

      /* light */
      scene.background = new R.Color(0xc9d6e2);
      var sun = new R.DirectionalLight(0xfff0dc, c.sun == null ? 3.1 : c.sun), sb = c.shadow || 7; sun.position.copy(SUN).multiplyScalar(22);
      sun.castShadow = q.shadows; if (q.shadows) { sun.shadow.mapSize.set(q.shadowSize, q.shadowSize); var sc = sun.shadow.camera; sc.left = -sb; sc.right = sb; sc.top = sb; sc.bottom = -sb; sc.near = 2; sc.far = 50; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.012; sun.shadow.radius = 2.5; }
      scene.add(sun, sun.target); S.sun = sun;
      var fill = new R.HemisphereLight(0xdfe9f5, 0x8a8478, q.tier === 'low' ? 0.9 : 0.25); scene.add(fill);
      S.envName = 'sky'; L._stageEnv = function (n) { S.envName = n; }; /* an indoor scene's hall picks its own light (set while the scene is built) */
      S.ready = Promise.resolve().then(function () { return env(S.envName); }).then(function (t) { if (dead || !t) return; scene.environment = t; scene.background = t; scene.backgroundBlurriness = 0.35; scene.backgroundIntensity = 0.9; S.moved(); });

      /* backdrop */
      if ((c.backdrop || 'workshop') === 'workshop') scene.add(L.hallPhoto(c.hall));

      /* drawing on demand */
      function fit() {
        var el = ctx.stage, w = el.clientWidth || 2, h = el.clientHeight || 2, f = ctx.free(); if (wide) f = { x1: w };
        ren.setSize(w, h, false); cam.aspect = w / h;
        cam.fov = 2 * Math.atan(Math.tan(15 * Math.PI / 180) * Math.max(1, 1.5 / (f.x1 / h))) * 180 / Math.PI;
        cam.setViewOffset(w, h, Math.round((w - f.x1) / 2), 0, w, h); cam.updateProjectionMatrix(); need = true;
      }
      var pv = new R.Vector3();
      function placeLabels() {
        var w = cv.clientWidth, h = cv.clientHeight;
        labels.forEach(function (l) {
          if (!l.on || (l.g && !l.g.visible)) { if (l.el.style.display !== 'none') l.el.style.display = 'none'; return; }
          pv.copy(l.p).project(cam); if (pv.z > 1) { l.el.style.display = 'none'; return; }
          var sx = (pv.x * 0.5 + 0.5) * w, sy = (-pv.y * 0.5 + 0.5) * h, tf = 'translate(-50%,-50%)';
          /* a dimension's text sits beside its line, on the side away from the member, never across the line */
          if (l.dir) { pv.copy(l.p).addScaledVector(l.dir, 0.03).project(cam); var dx = (pv.x * 0.5 + 0.5) * w - sx, dy = (-pv.y * 0.5 + 0.5) * h - sy;
            tf = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'translate(5px,-50%)' : 'translate(calc(-100% - 5px),-50%)') : (dy > 0 ? 'translate(-50%,3px)' : 'translate(-50%,calc(-100% - 3px))'); }
          if (l._tf !== tf) { l._tf = tf; l.el.style.transform = tf; }
          l.el.style.display = ''; l.el.style.opacity = l.o; l.el.style.left = sx.toFixed(1) + 'px'; l.el.style.top = sy.toFixed(1) + 'px';
        });
      }
      function draw() { if (dead) return; need = false; applyCam(); ren.render(scene, cam); placeLabels(); }
      function ask() { need = true; if (ctx.paused() && !rafOwn) rafOwn = requestAnimationFrame(function () { rafOwn = 0; if (need && !held) draw(); }); }
      /* hold(true): nothing is drawn (the last picture stays) until hold(false) or an explicit S.draw(): a new step is set up
         unseen and shown only when the shell's gate (ctx.ready) has its files and shaders */
      S.hold = function (on) { held = !!on; if (!held) need = true; };
      S.wide = function (on) { on = !!on; if (on !== wide) { wide = on; fit(); } };
      S.dirty = ask; S.moved = function () { ren.shadowMap.needsUpdate = true; ask(); };
      S.draw = function () { ren.shadowMap.needsUpdate = true; draw(); }; S.fit = fit;
      L.dirty = S.dirty; L.moved = S.moved;
      ctx.onFrame(function (dt) { if (dead) return; if (S.tick) S.tick(dt); if (need && !held) draw(); });
      if (L.sfx) L.sfx.bind(ctx);
      ctx.on('resize', function () { fit(); draw(); }); ctx.on('card', function () { fit(); draw(); }); ctx.on('dirty', S.moved);

      /* camera: a base pose (from the step) and the learner's small turn on top of it */
      var bp = new R.Vector3(0, 2, 8), bq = new R.Vector3(0, 0.8, 0), orb = { az: 0, el: 0, zm: 1 }, sp = new R.Spherical(), tv = new R.Vector3();
      function applyCam() {
        tv.subVectors(bp, bq); sp.setFromVector3(tv); sp.theta += orb.az; sp.phi = Math.max(0.25, Math.min(1.52, sp.phi - orb.el)); sp.radius *= orb.zm;
        tv.setFromSpherical(sp).add(bq); if (tv.y < 0.12) tv.y = 0.12; cam.position.copy(tv); cam.lookAt(bq);
      }
      S.look = function (p, t) { bp.set(p[0], p[1], p[2]); bq.set(t[0], t[1], t[2]); need = true; };
      function sm(t, a, b) { var x = (t - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * x * (x * (x * 6 - 15) + 10); }
      S.path = function (keys, t, mv) {
        mv = mv || 2.2; var i = 0; while (i + 1 < keys.length && t >= keys[i + 1].t - (keys[i + 1].mv || mv)) i++;
        var a = keys[Math.max(0, i - 1)], b = keys[i], f = i === 0 ? 1 : sm(t, b.t - (b.mv || mv), b.t), l = function (k, j) { return a[k][j] + (b[k][j] - a[k][j]) * f; };
        bp.set(l('p', 0), l('p', 1), l('p', 2)); bq.set(l('q', 0), l('q', 1), l('q', 2)); need = true;
      };
      S.home = function () { orb.az = 0; orb.el = 0; orb.zm = 1; need = true; };
      var drag = null, taps = [];
      function down(e) { drag = { x: e.clientX, y: e.clientY, az: orb.az, el: orb.el, far: 0 }; try { cv.setPointerCapture(e.pointerId); } catch (er) {} }
      function move(e) {
        if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.far = Math.max(drag.far, Math.abs(dx) + Math.abs(dy)); if (drag.far < 5) return;
        orb.az = Math.max(-0.45, Math.min(0.45, drag.az - dx * 0.004)); orb.el = Math.max(-0.2, Math.min(0.2, drag.el - dy * 0.003)); ask();
      }
      var ray = new R.Raycaster(), nd = new R.Vector2();
      function up(e) {
        var d = drag; drag = null; if (!d || d.far >= 5 || !taps.length) return;
        var r = cv.getBoundingClientRect(); nd.set((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); applyCam(); cam.updateMatrixWorld(); ray.setFromCamera(nd, cam);
        taps.forEach(function (t) { var hit = ray.intersectObjects(typeof t.objs === 'function' ? t.objs() : t.objs, true)[0]; t.fn(hit ? hit.object : null, e); });
      }
      function wheel(e) { e.preventDefault(); orb.zm = Math.max(0.8, Math.min(1.25, orb.zm * (e.deltaY > 0 ? 1.04 : 0.96))); ask(); }
      function dbl() { S.home(); ask(); }
      cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', wheel, { passive: false }); cv.addEventListener('dblclick', dbl);
      S.onTap = function (fn, objs) { taps.push({ fn: fn, objs: objs }); };
      S.project = function (v) { applyCam(); cam.updateMatrixWorld(); pv.copy(v).project(cam); var r = cv.getBoundingClientRect(); return { x: r.left + (pv.x * 0.5 + 0.5) * r.width, y: r.top + (-pv.y * 0.5 + 0.5) * r.height }; };

      S.label = function (text, cls) {
        var el = document.createElement('div'); el.className = 'l4l ' + (cls || ''); el.innerHTML = text; el.style.display = 'none'; ov.appendChild(el);
        var l = { el: el, p: new R.Vector3(), on: false, o: 1, g: null,
          at: function (x, y, z) { l.p.set(x, y, z); return l; },
          show: function (a) { a = a === true ? 1 : a === false ? 0 : (a < 0 ? 0 : a > 1 ? 1 : a); l.on = a > 0.01; l.o = a; return l; },
          text: function (s) { if (l._t !== s) { l._t = s; el.innerHTML = s; } return l; } };
        labels.push(l); return l;
      };
      S.state = function () { return { calls: ren.info.render.calls, tris: ren.info.render.triangles, pixelRatio: ren.getPixelRatio(), tier: q.tier }; };
      S.dispose = function () {
        dead = true; if (rafOwn) cancelAnimationFrame(rafOwn);
        cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move); cv.removeEventListener('pointerup', up); cv.removeEventListener('pointercancel', up);
        cv.removeEventListener('wheel', wheel); cv.removeEventListener('dblclick', dbl);
        scene.environment = null; scene.background = null; ctx.dispose(scene); labels = []; taps = [];
        if (L.scene === scene) { L.scene = null; L.dirty = L.moved = function () {}; }
      };
      fit(); return S;
    };
  });
})(typeof window !== 'undefined' ? window : globalThis);
