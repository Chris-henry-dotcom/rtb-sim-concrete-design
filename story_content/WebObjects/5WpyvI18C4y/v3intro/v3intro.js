/* BDCBD501 v3 course intro (HOME 5WpyvI18C4y), INTRO track.
   Built by the manual's four units (owner 23 Nov 07:55Z): each unit opens with a title card (navy band, its summary line,
   the rows of its knowledge, skills and attitudes table), then its parts as short 3D beats. One Imani line per part
   (narr/v3iNN, text in narr/v3intro-lines.txt), very few words on screen.
   Playback: a part plays its line and its animation once, then STOPS and waits. Next plays the next part, Back replays the
   previous one, the pause button pauses the voice and the animation and resumes them (Replay once a part has ended).
   API (window.V3Intro): mount(host), open(), close(), next(), back(), skip(), seek(i), at(i, t), pause(), resume(), toggle(),
   paused(), due(), active(), beat() (the current part), unit(n) (jump to unit n's card), lines {key: text}, keys [...],
   parts / beats [{key, name, unit}], units. Events on window: 'v3intro:beat' detail {i, key, name, unit}; 'v3intro:pause' detail {paused}.
   host (HOME lends it): say(key) caption + voice + signer, stop(), pause(), resume(), playing(), start() opens lab 1, welcome().
   Once per launch: sessionStorage key bd5_v3_intro on the top window (V3.introDue / V3.introDone when the kit is there).
   three r160 is loaded after the first paint from v3intro/three.min.js (window.V3THREE); until then the view is a plain sky to ground gradient. */
(function () {
'use strict';
const SRC = (document.currentScript && document.currentScript.src) || location.href;
const BASE = SRC.replace(/[^/]*$/, '');
/* asset manifest: the one place to swap in the WORLD builder's shared textures and models (../_v3/...) */
const A = {
  three: BASE + 'three.min.js', /* no poster: the old building picture showed behind the Unit 1 card until the 3D was in */
  tex: { sand: BASE + 'tex/sandsand.jpg', gravel: BASE + 'tex/sandagg.jpg', conc: BASE + 'tex/conc.jpg', concB: BASE + 'tex/concB.jpg', rust: BASE + 'tex/rust.jpg', rib: BASE + 'tex/rib.jpg', wood: BASE + 'tex/wood.jpg' },
  models: { man: '../_v3/models/man_suit.glb', woman: '../_v3/models/woman_casual.glb', man2: '../_v3/models/man_casual.glb', woman2: '../_v3/models/woman_suit.glb', table: '../_v3/models/table.glb', chair: '../_v3/models/chair.glb', sofa: '../_v3/models/sofa.glb' } /* WORLD builder, CC0 / MIT, loaded in the background */
};
const LINES = {
  v3i10: "Unit one. Interpret structural details: the properties of reinforced concrete, its sections and the bar bending schedule.",
  v3i03: "Reinforced concrete is concrete and steel together. Concrete takes the squeeze, steel takes the pull.",
  v3i11: "A section has a width, a depth and a cover over the bars. These sizes give its area and its strength.",
  v3i04: "A drawing cuts the beam across to show bars, stirrups and cover, and along to show their spacing.",
  v3i05: "A bar bending schedule lists every bar: its mark, size, number, length and shape.",
  v3i20: "Unit two. Analyze structural member connections: how members join, how they are supported and the support reactions.",
  v3i21: "Members meet at connections. The slab sits on the beam, the beam joins the column, and the column stands on the footing.",
  v3i22: "A support holds a member up. A pin lets it turn, a roller lets it turn and slide, and a fixed support stops both.",
  v3i23: "A free body diagram shows the beam alone, with its load and the support reactions. The reactions add up to the load: the beam is in equilibrium.",
  v3i30: "Unit three. Determine forces acting on structural members: find the loads, apply them and balance the forces.",
  v3i02: "Dead load is the building's own weight: slab, screed, tiles and walls. Live load is people and furniture.",
  v3i01: "Every load flows down through slab, beam, column and footing into the soil, and the soil pushes back.",
  v3i31: "The load outside makes forces inside the beam: a squeeze at the top and a pull in the bottom bars. Together they balance it.",
  v3i40: "Unit four. Design reinforced concrete structural elements: you design each member yourself, in six labs.",
  v3i07: "Six labs follow the load path: loads, footing, column, beam, slab, then the whole building. Start with lab one."
};
/* the 3D scenes: 0..6 as before, 7 the building close on its connections; anim = seconds of motion */
const SCN = [
  { name: 'The load path', anim: 6.0 }, { name: 'Dead load and live load', anim: 5.2 }, { name: 'Concrete and steel', anim: 6.2 },
  { name: 'Reading sections', anim: 7.0 }, { name: 'Bar bending schedule', anim: 7.6 }, { name: 'Supports and reactions', anim: 5.6 },
  { name: 'Six labs', anim: 5.0 }, { name: 'Member connections', anim: 6.0 }
];
/* the manual's units: title, one line from its summary, the rows of its knowledge, skills and attitudes table (short) */
const UNITS = [
  { n: 1, title: 'Interpret structural details', sum: 'The properties of reinforced concrete, its sections and the bar bending schedule.',
    rows: ['Properties of reinforced concrete', 'Geometric properties of sections', 'Transversal and longitudinal sections', 'Bar bending schedule'] },
  { n: 2, title: 'Analyze structural member connections', sum: 'How members connect, how they are supported and the support reactions.',
    rows: ['Member connections', 'Types of supports', 'Free body diagram', 'Support reactions of a simple beam'] },
  { n: 3, title: 'Determine forces acting on structural members', sum: 'The loads on each member, how they are applied and the balance of forces.',
    rows: ['Dead load and live load', 'Loads applied on members', 'The load path', 'External and internal forces'] },
  { n: 4, title: 'Design reinforced concrete structural elements', sum: 'Design the beam, slab, column and footing yourself, then the whole building.',
    rows: ['Loads and reactions', 'Soil and footing', 'Column, beam and slab', 'Whole building'] }
];
/* the parts in order: card = the unit's title card; sc = scene; v = a variant of the scene; anim = its own length */
const PARTS = [
  { u: 1, card: true, key: 'v3i10', sc: 2 },
  { u: 1, key: 'v3i03', sc: 2, name: 'Properties of reinforced concrete' },
  { u: 1, key: 'v3i11', sc: 3, v: 'geo', anim: 4.6, name: 'Geometric properties of sections' },
  { u: 1, key: 'v3i04', sc: 3, name: 'Transversal and longitudinal sections' },
  { u: 1, key: 'v3i05', sc: 4, name: 'Bar bending schedule' },
  { u: 2, card: true, key: 'v3i20', sc: 7 },
  { u: 2, key: 'v3i21', sc: 7, name: 'Member connections' },
  { u: 2, key: 'v3i22', sc: 5, v: 'sup', anim: 5.6, name: 'Types of supports' },
  { u: 2, key: 'v3i23', sc: 5, name: 'Free body diagram and reactions' },
  { u: 3, card: true, key: 'v3i30', sc: 1 },
  { u: 3, key: 'v3i02', sc: 1, name: 'Dead load and live load' },
  { u: 3, key: 'v3i01', sc: 0, name: 'The load path' },
  { u: 3, key: 'v3i31', sc: 2, v: 'int', anim: 4.8, name: 'External and internal forces' },
  { u: 4, card: true, key: 'v3i40', sc: 6 },
  { u: 4, key: 'v3i07', sc: 6, name: 'Six labs' }
];
PARTS.forEach(p => { if (p.card) p.name = 'Unit ' + p.u; });
const BEATS = PARTS; // older QA name
const LABS = [['1', 'Loads and reactions'], ['2', 'Soil and footing'], ['3', 'Column'], ['4', 'Beam'], ['5', 'Slab'], ['6', 'Whole building']];
const KEY = 'bd5_v3_intro';
const CALC = window.V3IntroCalc;
const BEAM = { L: 4600, b: 300, h: 500, cover: 25, d: 16, link: 8, sv: 150 }; // img39 reference beam (manual)
const B1 = CALC.bottomBar({ L: BEAM.L, cover: BEAM.cover, d: BEAM.d });
const NLINK = CALC.linkCount({ L: BEAM.L, cover: BEAM.cover, sv: BEAM.sv });
const P = 40, REAC = CALC.reactions({ P, a: BEAM.L / 2000, L: BEAM.L / 1000 });

function store() { try { return window.top.sessionStorage; } catch (e) { try { return window.sessionStorage; } catch (e2) { return null; } } }
function due() {
  try { if (window.V3 && typeof V3.introDue === 'function') return !!V3.introDue(); } catch (e) {}
  try { const s = store(); return !s || s.getItem(KEY) !== '1'; } catch (e) { return true; }
}
function markDone() {
  try { if (window.V3 && typeof V3.introDone === 'function') V3.introDone(); } catch (e) {}
  try { const s = store(); s && s.setItem(KEY, '1'); } catch (e) {}
}

let host = { say() {}, stop() {}, pause() {}, resume() {}, playing() { return false; }, start() {}, welcome() {} };
let root = null, cur = 0, isOpen = false, unlocked = false, hold = false, gl = null, glLoading = false, shows = 0, paused = false, partT0 = 0, btnTimer = 0;
const $ = id => document.getElementById(id);
const IC = {
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 6l-6 6 6 6"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M7 4.5v15l12.5-7.5z"/></svg>',
  replay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/></svg>'
};

function build() {
  root = $('intro');
  if (!root) { root = document.createElement('div'); root.id = 'intro'; root.hidden = true; (document.getElementById('ui') || document.body).appendChild(root); }
  root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Course intro');
  root.innerHTML = '<div class="v"><canvas id="v3iCv"></canvas><div id="v3iTags"></div><div id="v3iCard"></div>' +
    '<div id="v3iUnitTag"></div><div id="v3iUnit"></div>' +
    '<div id="v3iNav"><button id="iBack" type="button">' + IC.back + 'Back</button><button id="iNext" type="button">Next' + IC.next + '</button><span id="v3iDots"></span></div>' +
    '<button id="iSkip" type="button">Skip intro</button></div>';
  $('iNext').onclick = next; $('iBack').onclick = back; $('iSkip').onclick = skip;
  $('v3iDots').innerHTML = PARTS.map(() => '<i></i>').join('');
  const pb = document.createElement('button'); pb.id = 'iPause'; pb.type = 'button'; pb.onclick = toggle; $('v3iNav').insertBefore(pb, $('v3iDots'));
}
function armGesture() {
  const g = e => {
    if (!isOpen) return;
    removeEventListener('click', g, true); removeEventListener('keydown', g, true);
    unlocked = true; const n = shows;
    setTimeout(() => { if (isOpen && shows === n && !paused) show(cur); }, 0); // a click that did not change the part (and did not pause it): replay it with the voice
  };
  addEventListener('click', g, true); addEventListener('keydown', g, true);
}
function open() {
  if (!root) build();
  if (isOpen) return;
  isOpen = true; root.hidden = false; root.classList.add('show'); markDone(); kitMode(); setTimeout(kitMode, 0);
  armGesture(); show(0); loadGL();
  clearInterval(btnTimer); btnTimer = setInterval(btn, 300);
}
function close(then) {
  if (!isOpen) return;
  const wasP = paused; isOpen = false; paused = false; clearInterval(btnTimer); if (wasP) pev(); root.hidden = true; root.classList.remove('show'); const bot = $('bot'); if (bot) bot.style.zIndex = '';
  const pb = $('iPause'); if (pb) pb.style.display = 'none';
  try { host.stop(); } catch (e) {}
  if (gl) { gl.dispose(); gl = null; }
  root.classList.remove('gl');
  if (then === 'start') { try { host.start(); } catch (e) {} } else { try { host.welcome(); } catch (e) {} }
}
/* With the v3 kit shell on HOME (#v3band / window.__V3H): fill the view right of the rail, under the title bar; the kit's
   Back and Next drive the parts through #iBack / #iNext, the pause button sits beside them in #v3nav, and HOME's caption
   bar stays above the view. */
function kitMode() {
  if (!root) return;
  const kit = !!(document.getElementById('v3band') || window.__V3H || document.getElementById('v3rail'));
  root.classList.toggle('kit', kit); const bot = $('bot'); if (bot && kit) bot.style.zIndex = '11';
  const pb = $('iPause'), kn = document.getElementById('v3nav');
  if (pb) { if (kit && kn && pb.parentNode !== kn) kn.appendChild(pb); pb.style.display = isOpen ? '' : 'none'; }
  if (gl) gl.kick();
}
document.addEventListener('DOMContentLoaded', () => { if (isOpen) kitMode(); }); addEventListener('load', () => { if (isOpen) kitMode(); }); // the kit's script loads after this one
function next() { if (cur < PARTS.length - 1) show(cur + 1); else { markDone(); close('start'); } }
function back() { if (cur > 0) show(cur - 1); else show(0); }
function skip() { markDone(); close(); }
function unit(n) { const i = PARTS.findIndex(p => p.u === n); if (i >= 0) { if (!isOpen) open(); show(i); } }
/* one part: its line and its animation once, then it stops and waits for Next (no auto advance) */
function show(i, opt) {
  opt = opt || {};
  const wasP = paused; cur = i; shows++; paused = false; partT0 = performance.now(); kitMode(); if (wasP) { root.classList.remove('paused'); pev(); }
  const p = PARTS[i], last = i === PARTS.length - 1;
  $('iBack').disabled = i === 0;
  $('iNext').innerHTML = last ? 'Start lab 1' + IC.next : 'Next' + IC.next;
  $('iSkip').style.display = last ? 'none' : '';
  [...$('v3iDots').children].forEach((d, j) => d.classList.toggle('on', j === i));
  try { host.say(p.key); } catch (e) {}
  cards(i); unitUI(i);
  if (gl) gl.enter(p.sc, !!opt.end, p);
  btn();
  try { dispatchEvent(new CustomEvent('v3intro:beat', { detail: { i, key: p.key, name: p.name, unit: p.u } })); } catch (e) {}
}
function voiceOn() { try { return !!host.playing(); } catch (e) { return false; } }
function ended() { return !paused && !(gl && gl.running()) && !voiceOn() && performance.now() - partT0 > 900; }
function pause() { if (!isOpen || paused) return; paused = true; try { host.pause(); } catch (e) {} if (gl) gl.pause(); root.classList.add('paused'); btn(); pev(); }
function resume() { if (!isOpen || !paused) return; paused = false; try { host.resume(); } catch (e) {} if (gl) gl.resume(); root.classList.remove('paused'); btn(); pev(); }
function pev() { try { dispatchEvent(new CustomEvent('v3intro:pause', { detail: { paused } })); } catch (e) {} } // HOME keeps the title bar pause in step
function toggle() { if (!isOpen) return; if (paused) resume(); else if (ended()) show(cur); else pause(); }
function btn() {
  const pb = $('iPause'); if (!pb) return;
  if (!paused) root && root.classList.remove('paused');
  const st = paused ? 'play' : ended() ? 'replay' : 'pause';
  if (pb.dataset.st === st) return;
  pb.dataset.st = st; const w = { play: 'Play', replay: 'Replay', pause: 'Pause' }[st];
  pb.innerHTML = IC[st] + '<span>' + w + '</span>'; pb.setAttribute('aria-label', w);
}
function seek(i) { hold = true; if (!isOpen) open(); show(i, { end: true }); }
function at(i, t) { seek(i); if (gl) { gl.freeze(t); cardTime(t); } } // QA: part i frozen at t seconds

/* ---------- the unit title card and the unit tag ---------- */
function unitUI(i) {
  const p = PARTS[i], u = UNITS[p.u - 1], card = $('v3iUnit'), tagEl = $('v3iUnitTag');
  root.classList.toggle('ucard', !!p.card);
  if (p.card) {
    card.innerHTML = '<div class="v3u"><div class="v3uband"><span>Unit ' + u.n + '</span><i>·</i>' + u.title + '</div><div class="v3ubody"><p>' + u.sum + '</p>' +
      '<ol>' + u.rows.map((r, j) => '<li style="transition-delay:' + (0.5 + j * 0.25).toFixed(2) + 's">' + r + '</li>').join('') + '</ol></div></div>';
    card.classList.remove('on'); void card.offsetWidth; card.classList.add('on');
  } else { card.classList.remove('on'); card.innerHTML = ''; }
  tagEl.innerHTML = p.card ? '' : '<b>Unit ' + u.n + '</b>' + u.title;
  tagEl.classList.toggle('on', !p.card);
}

/* ---------- HTML cards (very few words) ---------- */
const UBAR = '<svg width="96" height="30" viewBox="0 0 96 30"><path d="M6 4v20h84V4" fill="none" stroke="#8a4b2a" stroke-width="4" stroke-linejoin="round"/></svg>';
function cards(i) {
  const c = $('v3iCard'), k = PARTS[i].key;
  let h = '';
  if (k === 'v3i03') h = '<div class="v3c v3props" data-t="4.4"><div><b>24 kN/m³</b><span>weight</span></div><div><b>C30</b><span>concrete</span></div><div><b>460 N/mm²</b><span>steel</span></div></div>';
  if (k === 'v3i05') h = '<div class="v3c v3bbs" data-t="4.5"><table><tr><th>Bar mark</th><th>Size</th><th>Number</th><th>Length (mm)</th><th>Shape</th></tr>' +
    '<tr><td data-t="4.9"><i>' + B1.mark + '</i></td><td data-t="5.3"><i>' + B1.size + '</i></td><td data-t="5.7"><i>2</i></td><td data-t="6.1"><i>' + B1.cut + '</i></td><td data-t="6.5"><i>' + UBAR + '</i></td></tr></table></div>';
  if (k === 'v3i23') h = '<div class="v3c v3fbd" data-t="3.4">' + fbdSVG() + '</div>';
  if (k === 'v3i01') h = '<div class="v3c v3chain on">' + ['Slab', 'Beam', 'Column', 'Footing', 'Soil'].map((w, j) => '<span data-t="' + [1.3, 1.9, 2.5, 3.2, 3.9][j] + '">' + w + '</span>').join('<i>→</i>') + '</div>';
  if (k === 'v3i22') h = '<div class="v3c v3sup" data-t="1.6">' + supSVG() + '</div>';
  if (k === 'v3i07') h = '<div class="v3c v3labs" data-t="0.2">' + LABS.map((l, j) => '<div data-t="' + (0.5 + j * 0.62).toFixed(2) + '"><b>Lab ' + l[0] + '</b>' + l[1] + '</div>').join('') + '</div>';
  c.innerHTML = h;
}
function supSVG() { // the three support types, drawn like the manual: pin, roller, fixed
  const g = '#1f2933', it = (x, t, lab, body) => '<g class="v3si" data-t="' + t + '">' + body + '<text x="' + x + '" y="128" text-anchor="middle" fill="' + g + '">' + lab + '</text></g>';
  const beam = x => '<line x1="' + (x - 62) + '" y1="34" x2="' + (x + 62) + '" y2="34" stroke="' + g + '" stroke-width="6" stroke-linecap="round"/>';
  return '<svg width="600" height="140" viewBox="0 0 600 140" font-family="Inter,Segoe UI,Arial" font-size="17" font-weight="600">' +
    it(100, 2.0, 'Pin', beam(100) + '<path d="M100 38l-18 30h36z" fill="none" stroke="' + g + '" stroke-width="3"/><line x1="70" y1="72" x2="130" y2="72" stroke="' + g + '" stroke-width="3"/>' + hatch(70, 72, 60)) +
    it(300, 3.4, 'Roller', beam(300) + '<path d="M300 38l-18 24h36z" fill="none" stroke="' + g + '" stroke-width="3"/><circle cx="290" cy="67" r="5" fill="none" stroke="' + g + '" stroke-width="2.5"/><circle cx="310" cy="67" r="5" fill="none" stroke="' + g + '" stroke-width="2.5"/><line x1="270" y1="74" x2="330" y2="74" stroke="' + g + '" stroke-width="3"/>' + hatch(270, 74, 60)) +
    it(500, 5.0, 'Fixed', '<line x1="448" y1="34" x2="560" y2="34" stroke="' + g + '" stroke-width="6" stroke-linecap="round"/><line x1="446" y1="8" x2="446" y2="62" stroke="' + g + '" stroke-width="3"/>' +
      [10, 20, 30, 40, 50, 60].map(y => '<line x1="446" y1="' + y + '" x2="436" y2="' + (y + 8) + '" stroke="' + g + '" stroke-width="2"/>').join('')) + '</svg>';
  function hatch(x, y, w) { let o = ''; for (let k = 6; k <= w; k += 10) o += '<line x1="' + (x + k) + '" y1="' + y + '" x2="' + (x + k - 8) + '" y2="' + (y + 9) + '" stroke="' + g + '" stroke-width="2"/>'; return o; }
}
function fbdSVG() {
  const g = '#1f2933', bl = '#1c7ed6', gr = '#2f9e44';
  return '<svg width="560" height="150" viewBox="0 0 560 150" font-family="Inter,Segoe UI,Arial" font-size="17" font-weight="600">' +
    '<line x1="60" y1="70" x2="500" y2="70" stroke="' + g + '" stroke-width="6" stroke-linecap="round"/>' +
    '<path d="M60 74l-14 22h28z" fill="none" stroke="' + g + '" stroke-width="3"/><line x1="36" y1="100" x2="84" y2="100" stroke="' + g + '" stroke-width="3"/>' +
    '<path d="M500 74l-14 18h28z" fill="none" stroke="' + g + '" stroke-width="3"/><circle cx="491" cy="97" r="4" fill="none" stroke="' + g + '" stroke-width="2.5"/><circle cx="509" cy="97" r="4" fill="none" stroke="' + g + '" stroke-width="2.5"/><line x1="476" y1="103" x2="524" y2="103" stroke="' + g + '" stroke-width="3"/>' +
    '<line x1="280" y1="10" x2="280" y2="56" stroke="' + bl + '" stroke-width="5"/><path d="M270 50l10 16 10-16z" fill="' + bl + '"/><text x="292" y="30" fill="' + bl + '">' + P + ' kN</text>' +
    '<line x1="60" y1="142" x2="60" y2="112" stroke="' + gr + '" stroke-width="5"/><path d="M50 116l10-14 10 14z" fill="' + gr + '"/><text x="74" y="136" fill="' + gr + '">R<tspan font-size="12" dy="4">A</tspan><tspan dy="-4"> = ' + REAC.RA + ' kN</tspan></text>' +
    '<line x1="500" y1="142" x2="500" y2="112" stroke="' + gr + '" stroke-width="5"/><path d="M490 116l10-14 10 14z" fill="' + gr + '"/><text x="380" y="136" fill="' + gr + '">R<tspan font-size="12" dy="4">B</tspan><tspan dy="-4"> = ' + REAC.RB + ' kN</tspan></text>' +
    '<text x="200" y="100" fill="' + g + '" font-size="16">' + REAC.RA + ' + ' + REAC.RB + ' = ' + P + ' kN</text></svg>';
}
function cardTime(t) {
  document.querySelectorAll('#v3iCard [data-t]').forEach(el => el.classList.toggle('on', t >= +el.dataset.t));
}

/* ---------- three ---------- */
function loadGL() {
  if (gl || glLoading) return;
  const go = () => { if (!isOpen) { glLoading = false; return; } try { gl = makeGL(); root.classList.add('gl'); gl.enter(PARTS[cur].sc, hold, PARTS[cur]); if (paused) gl.pause(); } catch (e) { console.error('v3intro gl', e); } glLoading = false; };
  if (window.V3THREE) { glLoading = true; requestAnimationFrame(() => setTimeout(go, 0)); return; }
  glLoading = true;
  requestAnimationFrame(() => setTimeout(() => {
    const s = document.createElement('script'); s.src = A.three; s.onload = () => { if (isOpen) go(); else glLoading = false; };
    s.onerror = () => { glLoading = false; }; document.head.appendChild(s);
  }, 30));
}

function makeGL() {
  const { THREE } = window.V3THREE;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const cv = $('v3iCv'), view = root.querySelector('.v');
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(38, 1.6, 0.05, 400);
  function size() { const w = view.clientWidth || 1400, h = view.clientHeight || 888; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); }
  size();

  /* ---- textures ---- */
  const TL = new THREE.TextureLoader();
  const wrap = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const img = (u, srgb) => { const t = wrap(TL.load(u, () => kick())); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  function canvasTex(w, h, draw, srgb = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = wrap(new THREE.CanvasTexture(c)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function speckle(g, w, h, n, cols, rmin, rmax) { for (let i = 0; i < n; i++) { g.fillStyle = cols[(rnd() * cols.length) | 0]; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, rmin + rnd() * (rmax - rmin), (rmin + rnd() * (rmax - rmin)) * (0.6 + rnd() * 0.4), rnd() * 3, 0, 7); g.fill(); } }
  const soilT = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#7a6a58'; g.fillRect(0, 0, w, h);
    speckle(g, w, h, 700, ['rgba(92,78,62,.22)', 'rgba(130,116,98,.2)', 'rgba(70,60,48,.2)'], 8, 30);
    speckle(g, w, h, 9000, ['rgba(60,50,40,.45)', 'rgba(150,138,120,.4)', 'rgba(105,94,80,.5)'], 0.6, 1.8);
    speckle(g, w, h, 420, ['rgba(141,133,121,.8)', 'rgba(163,154,140,.75)', 'rgba(111,103,93,.8)'], 1.2, 3.2);
  }); soilT.repeat.set(1 / 6, 1 / 6);
  const strataT = canvasTex(512, 512, (g, w, h) => {
    const band = (y0, y1, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, y0); for (let x = 0; x <= w; x += 16) g.lineTo(x, y0 + Math.sin(x * 0.03) * 5 + rnd() * 4); g.lineTo(w, y1); g.lineTo(0, y1); g.fill(); };
    band(0, 512, '#5b4a3a'); band(105, 512, '#866b52'); band(300, 512, '#8f877a');
    speckle(g, w, 100, 1800, ['rgba(40,30,22,.5)', 'rgba(95,80,62,.5)'], 0.8, 2.5);
    speckle(g, w, h, 2600, ['rgba(110,88,66,.5)', 'rgba(150,120,92,.35)', 'rgba(90,70,52,.4)'], 0.8, 2.4);
    g.save(); g.beginPath(); g.rect(0, 310, w, 202); g.clip(); speckle(g, w, h, 520, ['#a9a294', '#6d665c', '#bdb5a6', '#7f776b'], 2.5, 7); g.restore();
  }); // one texture tile = 3 m of soil depth
  const brickT = canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#b9b2a4'; g.fillRect(0, 0, w, h);
    const bw = 64, bh = 21.3; for (let r = 0; r < 12; r++) for (let c = -1; c < 9; c++) {
      const x = c * bw + (r % 2 ? bw / 2 : 0), y = r * bh; const k = rnd();
      g.fillStyle = 'rgb(' + (150 + k * 40 | 0) + ',' + (70 + k * 25 | 0) + ',' + (45 + k * 15 | 0) + ')'; g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    }
    speckle(g, w, h, 2500, ['rgba(60,25,15,.25)', 'rgba(230,180,150,.15)'], 0.6, 1.6);
  }); // 2 m x 1 m of wall per tile
  const tileT = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#c9c3b6'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const k = rnd() * 10; g.fillStyle = 'rgb(' + (222 - k | 0) + ',' + (216 - k | 0) + ',' + (204 - k | 0) + ')'; g.fillRect(c * 128 + 3, r * 128 + 3, 122, 122); }
    speckle(g, w, h, 1200, ['rgba(150,140,125,.18)', 'rgba(255,255,255,.18)'], 1, 5);
  }); // 4 tiles of 300 mm = 1.2 m per tile
  const skyT = canvasTex(16, 512, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#8fb2d4'); gr.addColorStop(0.55, '#c9d8e4'); gr.addColorStop(1, '#e4e2dc'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const sectT = canvasTex(600, 1000, (g, w, h) => { // beam 300 x 500 at 2 px per mm
    g.fillStyle = '#b9b6ae'; g.fillRect(0, 0, w, h); speckle(g, w, h, 6000, ['rgba(90,88,82,.35)', 'rgba(230,228,220,.35)', 'rgba(140,136,128,.5)'], 0.8, 3.2);
    g.strokeStyle = '#4a2e1e'; g.lineWidth = 16; const c = 2 * (BEAM.cover + BEAM.link / 2); g.beginPath(); g.roundRect(c, c, w - 2 * c, h - 2 * c, 28); g.stroke();
    const o = 2 * (BEAM.cover + BEAM.link + BEAM.d / 2), r = BEAM.d;
    for (const [x, y] of [[o, o], [w - o, o], [o, h - o], [w - o, h - o]]) { const gr = g.createRadialGradient(x - 4, y - 4, 2, x, y, r); gr.addColorStop(0, '#a5683f'); gr.addColorStop(1, '#4b2a17'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
  });
  const concT = img(A.tex.conc, true), concBT = img(A.tex.concB, false), rustT = img(A.tex.rust, true), ribT = img(A.tex.rib, false), woodT = img(A.tex.wood, true);
  ribT.channel = 1;
  S.background = skyT; S.fog = new THREE.Fog(0xdedcd5, 45, 150);

  /* ---- light ---- */
  S.add(new THREE.HemisphereLight(0xdfe9f3, 0x6b5a48, 0.85));
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.4); sun.position.set(14, 22, 12); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 70 });
  S.add(sun, sun.target);
  function sunAt(x, y, z, r) { sun.target.position.set(x, y, z); sun.position.set(x + 14, y + 22, z + 12); const c = sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); }

  /* ---- materials ---- */
  function worldUV(geo, s) { // box mapping in metres, so textures keep their real scale on any member
    const p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); let u, v;
      if (ax >= ay && ax >= az) { u = p.getZ(i); v = p.getY(i); } else if (ay >= az) { u = p.getX(i); v = p.getZ(i); } else { u = p.getX(i); v = p.getY(i); }
      uv[i * 2] = u / s; uv[i * 2 + 1] = v / s;
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return geo;
  }
  const concM = (tint) => new THREE.MeshStandardMaterial({ color: tint || 0xe9e6df, map: concT, bumpMap: concBT, bumpScale: 1.2, roughness: 0.93, metalness: 0 });
  const U = { uBend: { value: 0 }, uX0: { value: -40 }, uL: { value: 4.6 } };
  function bendable(m) {
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = 'uniform float uBend; uniform float uX0; uniform float uL;\n' + sh.vertexShader.replace('#include <project_vertex>',
        'vec4 lp = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nlp = instanceMatrix * lp;\n#endif\nvec4 wq = modelMatrix * lp; float bx = (wq.x - uX0) / uL; wq.y -= uBend * cos(3.14159265 * bx) * step(abs(bx), 0.5);\n' +
        'vec4 mvPosition = viewMatrix * wq; gl_Position = projectionMatrix * mvPosition;');
    };
    m.customProgramCacheKey = () => 'bend'; return m;
  }
  const steelM = () => new THREE.MeshStandardMaterial({ color: 0xd08a5c, map: rustT, bumpMap: ribT, bumpScale: 2.0, roughness: 0.72, metalness: 0.35 });
  const mBox = (w, h, d, x, y, z, m, s = 1) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); worldUV(g, s); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
  function tubeGeo(points, r, closed) {
    const path = new THREE.CurvePath(); for (let i = 0; i < points.length - 1; i++) path.add(new THREE.LineCurve3(points[i], points[i + 1]));
    const len = path.getLength(); const g = new THREE.TubeGeometry(path, Math.max(8, Math.round(len * 40)), r, 8, !!closed);
    const uv = g.attributes.uv, uv1 = new Float32Array(uv.count * 2); for (let i = 0; i < uv.count; i++) { uv1[i * 2] = uv.getX(i) * len / 0.012; uv1[i * 2 + 1] = uv.getY(i); }
    g.setAttribute('uv1', new THREE.BufferAttribute(uv1, 2)); return g;
  }
  function tube(points, r, m, closed) { const o = new THREE.Mesh(tubeGeo(points, r, closed), m); o.castShadow = true; return o; }
  function rounded(pts, rad) { // polyline with small round bends (real bar bends)
    const out = [pts[0]];
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1], b = pts[i], c = pts[i + 1], u = a.clone().sub(b).normalize(), v = c.clone().sub(b).normalize();
      const p0 = b.clone().addScaledVector(u, rad), p1 = b.clone().addScaledVector(v, rad), q = new THREE.QuadraticBezierCurve3(p0, b, p1);
      for (let k = 0; k <= 4; k++) out.push(q.getPoint(k / 4));
    }
    out.push(pts[pts.length - 1]); return out;
  }
  function arrow(len, col, r = 0.05, opacity = 1) {
    const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: col, roughness: 0.5, transparent: true, opacity, emissive: col, emissiveIntensity: 0.25 });
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len - r * 4, 12), m); sh.position.y = (len + r * 4) / 2;
    const hd = new THREE.Mesh(new THREE.ConeGeometry(r * 2.4, r * 4.5, 16), m); hd.rotation.x = Math.PI; hd.position.y = r * 2.2;
    g.add(sh, hd); g.userData.m = m; return g; // tip at the origin, pointing down; rotate z by PI for up
  }

  /* ---- ground with a trench in front of the building (the front footings sit in its back wall) ---- */
  const soilM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: soilT, roughness: 1 });
  const strataM = new THREE.MeshStandardMaterial({ color: 0xffffff, map: strataT, roughness: 1 });
  const TZ0 = 4.15, TZ1 = 34, TX = 26, TD = 2.4; // excavation in front: its back wall cuts through the front footings
  function gPlane(x0, x1, z0, z1, y = 0) { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); const o = new THREE.Mesh(g, soilM); o.receiveShadow = true; return o; }
  function wall(w, x, z, ry) { const g = new THREE.PlaneGeometry(w, TD, 24, 8); const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const px = p.getX(i), py = p.getY(i); uv.setXY(i, px / 3, (py + TD / 2) / 3 + 0.2); if (Math.abs(py) < TD / 2 - 0.01 && Math.abs(px) < w / 2 - 0.01) p.setZ(i, (rnd() - 0.5) * 0.06); } g.computeVertexNormals(); const o = new THREE.Mesh(g, strataM); o.position.set(x, -TD / 2, z); o.rotation.y = ry; o.receiveShadow = true; return o; }
  const ground = new THREE.Group();
  ground.add(gPlane(-200, 200, -200, TZ0), gPlane(-200, 200, TZ1, 200), gPlane(-200, -TX, TZ0, TZ1), gPlane(TX, 200, TZ0, TZ1), gPlane(-TX, TX, TZ0, TZ1, -TD));
  ground.add(wall(2 * TX, 0, TZ0, 0), wall(TZ1 - TZ0, -TX, (TZ0 + TZ1) / 2, Math.PI / 2), wall(TZ1 - TZ0, TX, (TZ0 + TZ1) / 2, -Math.PI / 2));
  S.add(ground);

  /* ---- site context, cheap: a hoarding of corrugated sheets with timber posts, sand and gravel heaps, trees beyond ---- */
  const sheetT = canvasTex(256, 128, (g, w, h) => { for (let x = 0; x < w; x++) { const v = 150 + 38 * Math.sin(x / w * Math.PI * 16); g.fillStyle = 'rgb(' + (v | 0) + ',' + (v + 3 | 0) + ',' + (v + 6 | 0) + ')'; g.fillRect(x, 0, 1, h); }
    for (let i = 0; i < 14; i++) { const x = rnd() * w, gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(120,70,40,0)'); gr.addColorStop(1, 'rgba(120,70,40,.35)'); g.fillStyle = gr; g.fillRect(x, h * 0.3, 3 + rnd() * 8, h); } });
  const fenceM = new THREE.MeshStandardMaterial({ map: sheetT, metalness: 0.45, roughness: 0.6, side: THREE.DoubleSide }), postM = new THREE.MeshStandardMaterial({ map: woodT, color: 0x8a6a4a, roughness: 0.9 });
  const site = new THREE.Group(); S.add(site);
  function fence(x0, z0, x1, z1) { const len = Math.hypot(x1 - x0, z1 - z0), g = new THREE.PlaneGeometry(len, 2.2); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 1.6); const o = new THREE.Mesh(g, fenceM); o.position.set((x0 + x1) / 2, 1.1, (z0 + z1) / 2); o.rotation.y = -Math.atan2(z1 - z0, x1 - x0); o.receiveShadow = true; site.add(o);
    for (let d = 0; d <= len; d += 3) { const p = mBox(0.1, 2.4, 0.1, x0 + (x1 - x0) * d / len, 1.2, z0 + (z1 - z0) * d / len + 0.08, postM); p.castShadow = false; site.add(p); } }
  fence(-75, -22, 75, -22); fence(-75, -22, -75, 40); fence(75, -22, 75, 40);
  const sandT = img(A.tex.sand, true), gravT = img(A.tex.gravel, true);
  function heap(x, z, r, hgt, t) { const g = new THREE.ConeGeometry(r, hgt, 32, 6); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < hgt / 2 - 0.01 && y > -hgt / 2 + 0.01) { const k = 1 + (rnd() - 0.5) * 0.12; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } g.computeVertexNormals(); worldUV(g, 1.2); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: t, roughness: 1 })); o.position.set(x, hgt / 2 - 0.02, z); o.castShadow = o.receiveShadow = true; site.add(o); }
  heap(-10.5, -2.5, 1.6, 0.95, sandT); heap(-13.2, 0.4, 1.3, 0.8, gravT); heap(-40 - 4.2, -2.4, 1.4, 0.85, sandT); heap(40 + 7.5, -3.5, 1.5, 0.9, gravT); // beside the beam set (x -40) and the floor set (x 40)
  const leafM = [0x4b5e34, 0x56693a, 0x3f512c].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 })), barkM = new THREE.MeshStandardMaterial({ color: 0x5a4636, roughness: 1 });
  for (let i = 0; i < 40; i++) { const x = -120 + rnd() * 240, z = -48 - rnd() * 45, hgt = 6 + rnd() * 5, tr = new THREE.Group();
    tr.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.26, hgt * 0.55, 6), barkM)); tr.children[0].position.y = hgt * 0.27;
    for (let k = 0; k < 4; k++) { const cg = new THREE.SphereGeometry(hgt * (0.22 + rnd() * 0.1), 12, 9), cp = cg.attributes.position; for (let v = 0; v < cp.count; v++) { const f = 1 + (rnd() - 0.5) * 0.28; cp.setXYZ(v, cp.getX(v) * f, cp.getY(v) * f, cp.getZ(v) * f); } cg.computeVertexNormals(); const c = new THREE.Mesh(cg, leafM[k % 3]); c.position.set((rnd() - 0.5) * hgt * 0.35, hgt * (0.62 + rnd() * 0.22), (rnd() - 0.5) * hgt * 0.3); c.scale.y = 0.8; tr.add(c); }
    tr.position.set(x, 0, z); site.add(tr); }

  /* ================= set 1: the building (beats 1 and 7) ================= */
  const BLD = new THREE.Group(); S.add(BLD);
  const mSlab = concM(), mBeam = concM(), mCol = concM(), mFoot = concM(0xc9c5bb);
  const XS = [-6, -2, 2, 6], ZS = [-4, 0, 4], LV = [3, 6], cs = 0.3;
  const cols = new THREE.Group(), beams = new THREE.Group(), slabs = new THREE.Group(), foots = new THREE.Group(), blind = new THREE.Group();
  for (const x of XS) for (const z of ZS) {
    const front = z === 4, fz0 = z - 0.75, fz1 = front ? TZ0 + 0.035 : z + 0.75; // front footings: cut face just proud of the rough trench wall
    foots.add(mBox(1.5, 0.45, fz1 - fz0, x, -1.2 + 0.225, (fz0 + fz1) / 2, mFoot));
    blind.add(mBox(1.7, 0.06, (front ? TZ0 : z + 0.85) - (z - 0.85), x, -1.23, ((front ? TZ0 : z + 0.85) + z - 0.85) / 2, new THREE.MeshStandardMaterial({ color: 0x9a968d, roughness: 1 })));
    cols.add(mBox(cs, 6 + 0.75, cs, x, (6 - 0.75) / 2, z, mCol));
    if (front) cols.add(mBox(cs, 0.76, cs + 0.07, x, -0.375, z + 0.035, mCol)); // the stub in the trench wall: its face proud of the rough wall (+-0.03), so the column is seen standing on its footing
  }
  for (const y of LV) {
    slabs.add(mBox(12.6, 0.15, 8.6, 0, y - 0.075, 0, mSlab));
    for (const z of ZS) beams.add(mBox(12.3, 0.35, 0.3, 0, y - 0.15 - 0.175, z, mBeam));
    for (const x of XS) beams.add(mBox(0.3, 0.35, 8.3, x, y - 0.15 - 0.175, 0, mBeam));
  }
  // parapet of real block work on the roof edge, and walls of the ground floor partly built (a real site)
  BLD.add(cols, beams, slabs, foots, blind);
  const roofArrows = new THREE.Group(); BLD.add(roofArrows);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const a = arrow(1.6, 0x1c7ed6, 0.06); a.position.set(-5 + i * 2.5, 6.05, -2.8 + j * 2.8); a.userData.d = (i + j) * 0.08; roofArrows.add(a); }
  const soilArrows = new THREE.Group(); BLD.add(soilArrows);
  for (const x of XS) for (let k = 0; k < 5; k++) { const a = arrow(0.85, 0x2f9e44, 0.045); a.rotation.z = Math.PI; a.position.set(x - 0.6 + k * 0.3, -1.27, TZ0 + 0.06); soilArrows.add(a); }

  /* ================= set 2: a floor with dead and live load (beat 2) ================= */
  const FX = 40, FLR = new THREE.Group(); FLR.position.set(FX, 0, 0); S.add(FLR);
  const FY = 3.0;
  FLR.add(mBox(9, 0.15, 6, 0, FY - 0.075, 0, concM()));
  for (const [x, z] of [[-4.35, -2.85], [4.35, -2.85], [-4.35, 2.85], [4.35, 2.85]]) FLR.add(mBox(0.3, FY - 0.15, 0.3, x, (FY - 0.15) / 2, z, concM()));
  for (const z of [-2.85, 2.85]) FLR.add(mBox(9, 0.35, 0.3, 0, FY - 0.15 - 0.175, z, concM()));
  for (const x of [-4.35, 4.35]) FLR.add(mBox(0.3, 0.35, 6, x, FY - 0.15 - 0.175, 0, concM()));
  const deadG = new THREE.Group(), liveG = new THREE.Group(); FLR.add(deadG, liveG);
  const screed = mBox(4.3, 0.04, 5.6, -2.2, FY + 0.02, 0.1, new THREE.MeshStandardMaterial({ color: 0x9d988e, map: concBT, roughness: 1 }));
  const tilesG = new THREE.PlaneGeometry(4.3, 5.6); tilesG.rotateX(-Math.PI / 2); tilesG.translate(-2.2, FY + 0.045, 0.1);
  { const uv = tilesG.attributes.uv, p = tilesG.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 1.2, p.getZ(i) / 1.2); }
  const tiles = new THREE.Mesh(tilesG, new THREE.MeshStandardMaterial({ map: tileT, roughness: 0.35, metalness: 0 })); tiles.receiveShadow = true;
  const brickM = new THREE.MeshStandardMaterial({ map: brickT, roughness: 0.95 });
  const wallG = new THREE.BoxGeometry(4.0, 2.6, 0.2); wallG.translate(0, 1.3, 0); worldUV(wallG, 1); { const uv = wallG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i)); }
  const brickWall = new THREE.Mesh(wallG, brickM); brickWall.position.set(-2.3, FY + 0.06, -2.55); brickWall.castShadow = brickWall.receiveShadow = true;
  const stack = new THREE.Group(); for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) for (let k = 0; k < 2; k++) { const b = mBox(0.22, 0.075, 0.105, 0, 0, 0, brickM, 1); b.position.set(-3.3 + c * 0.235, FY + 0.1 + r * 0.08, 1.2 + k * 0.115 + (r % 2) * 0.02); stack.add(b); }
  deadG.add(screed, tiles, brickWall, stack);
  const woodM = new THREE.MeshStandardMaterial({ color: 0xc89a6a, map: woodT, roughness: 0.6 });
  const fabricM = new THREE.MeshStandardMaterial({ color: 0x4e5a66, roughness: 0.95 });
  const furn = new THREE.Group();
  function table(x, z) { const t = new THREE.Group(); t.add(mBox(1.6, 0.04, 0.8, 0, 0.73, 0, woodM, 0.8)); for (const [a, b] of [[-0.74, -0.34], [0.74, -0.34], [-0.74, 0.34], [0.74, 0.34]]) t.add(mBox(0.05, 0.71, 0.05, a, 0.355, b, woodM, 0.8)); t.position.set(x, FY, z); return t; }
  function chair(x, z, ry) { const c = new THREE.Group(); c.add(mBox(0.44, 0.04, 0.42, 0, 0.45, 0, woodM, 0.8), mBox(0.44, 0.45, 0.03, 0, 0.69, -0.2, woodM, 0.8)); for (const [a, b] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]]) c.add(mBox(0.035, 0.45, 0.035, a, 0.225, b, woodM, 0.8)); c.position.set(x, FY, z); c.rotation.y = ry; return c; }
  function sofa(x, z) { const s = new THREE.Group(); s.add(mBox(2.0, 0.42, 0.85, 0, 0.21, 0, fabricM), mBox(2.0, 0.45, 0.2, 0, 0.62, -0.33, fabricM), mBox(0.18, 0.25, 0.85, -0.91, 0.54, 0, fabricM), mBox(0.18, 0.25, 0.85, 0.91, 0.54, 0, fabricM)); s.position.set(x, FY + 0, z); return s; }
  furn.add(table(2.3, 0.4), chair(1.75, -0.25, 0), chair(2.85, -0.25, 0), chair(1.75, 1.05, Math.PI), chair(2.85, 1.05, Math.PI), sofa(2.4, -2.1));
  liveG.add(furn);
  const people = new THREE.Group(); liveG.add(people); // filled by GLB people when the WORLD models are in the manifest
  const deadArrows = new THREE.Group(), liveArrows = new THREE.Group(); FLR.add(deadArrows, liveArrows);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const a = arrow(1.0, 0x3b4048, 0.045); a.position.set(-3.6 + i * 1.4, FY + 3.0, -1 + j * 2.2); deadArrows.add(a); const b = arrow(1.0, 0x1c7ed6, 0.045); b.position.set(1.0 + i * 1.4, FY + 3.0, -1 + j * 2.2); liveArrows.add(b); }

  /* ================= set 3: the beam (beats 3 to 6), like the manual's test beam (image 17) ================= */
  const RX = -40, RIG = new THREE.Group(); RIG.position.set(RX, 0, 0); S.add(RIG);
  const L = BEAM.L / 1000, bw = BEAM.b / 1000, bh = BEAM.h / 1000, YB = 0.8, YC = YB + bh / 2, cov = BEAM.cover / 1000, ld = BEAM.link / 1000, bd = BEAM.d / 1000;
  const blocks = new THREE.Group(); for (const x of [-2.05, 2.05]) blocks.add(mBox(0.45, YB, 0.7, x, YB / 2, 0, concM(0xbdb9b0))); RIG.add(blocks);
  const cM = bendable(concM()); cM.transparent = true;
  const cMF = bendable(concM()); cMF.transparent = true; // front half (slides away in beat 4)
  const cMS = bendable(concM()); cMS.transparent = true; // spalling cover piece
  const beamC = new THREE.Group(); RIG.add(beamC);
  const SY = YB + 0.13; // bottom strip top: the front strip at mid span spalls off and shows the bars
  const backH = mBox(L, bh, bw / 2, 0, YC, -bw / 4, cM);
  const frontCore = mBox(L, YB + bh - SY, bw / 2, 0, (SY + YB + bh) / 2, bw / 4, cMF);
  const SP = 1.0; // half length of the spalled zone
  const fL = mBox(L / 2 - SP, SY - YB, bw / 2, -(SP + (L / 2 - SP) / 2), (YB + SY) / 2, bw / 4, cMF);
  const fR = mBox(L / 2 - SP, SY - YB, bw / 2, (SP + (L / 2 - SP) / 2), (YB + SY) / 2, bw / 4, cMF);
  const fMid = mBox(2 * SP, SY - YB, bw / 2, 0, (YB + SY) / 2, bw / 4, cMS);
  beamC.add(backH, frontCore, fL, fR, fMid);
  const chunks = new THREE.Group(); RIG.add(chunks);
  for (let i = 0; i < 9; i++) { const g = new THREE.DodecahedronGeometry(0.03 + rnd() * 0.03, 0); g.scale(1.4, 0.7, 1); worldUV(g, 0.5); const o = new THREE.Mesh(g, cMS); o.userData = { x: -0.7 + rnd() * 1.4, z: 0.05 + rnd() * 0.12, s: rnd() }; o.castShadow = true; chunks.add(o); }
  // the cut end of the beam = its cross section; two halves, so the front one leaves with the front concrete in beat 4
  const secM = new THREE.MeshStandardMaterial({ map: sectT, roughness: 0.9 }), secMF = new THREE.MeshStandardMaterial({ map: sectT, roughness: 0.9, transparent: true });
  const secHalf = (front) => { const g = new THREE.PlaneGeometry(bw / 2, bh); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (front ? 0 : 0.5)); const o = new THREE.Mesh(g, front ? secMF : secM); o.rotation.y = Math.PI / 2; o.position.set(L / 2 + 0.002, YC, front ? bw / 4 : -bw / 4); return o; };
  const secPlane = new THREE.Group(), secB = secHalf(false), secF = secHalf(true); secPlane.add(secB, secF); RIG.add(secPlane);
  // the cage: 2 T16 bottom (U bars, 9d legs), 2 T16 top, R8 links at 150
  const sM = bendable(steelM()), sMB1 = bendable(steelM());
  const cage = new THREE.Group(); RIG.add(cage);
  const off = cov + ld + bd / 2, xe = L / 2 - cov, yb = YB + off, yt = YB + bh - off, zb = bw / 2 - off, leg = B1.A / 1000;
  const uBar = z => rounded([V(-xe, yb + leg, z), V(-xe, yb, z), V(xe, yb, z), V(xe, yb + leg, z)], 0.035);
  const sMB2 = bendable(steelM());
  const shapePts = phi => { const c = Math.cos(phi), sn = Math.sin(phi); return rounded([V(-xe - leg * c, leg * sn, 0), V(-xe, 0, 0), V(xe, 0, 0), V(xe + leg * c, leg * sn, 0)], 0.035); };
  const b1g = new THREE.Group(); b1g.position.set(0, yb, zb); cage.add(b1g);
  const b1 = tube(shapePts(Math.PI / 2), bd / 2, sMB1); b1g.add(b1); const b2 = tube(uBar(-zb), bd / 2, sMB2);
  cage.add(b2, tube([V(-xe, yt, zb), V(xe, yt, zb)], bd / 2, sM), tube([V(-xe, yt, -zb), V(xe, yt, -zb)], bd / 2, sM));
  // transverse ribs of the high yield T16 bars (links are plain R8), as instanced rings every 12 mm
  const ribG = new THREE.TorusGeometry(bd / 2 + 0.0004, 0.0013, 4, 10); ribG.rotateY(Math.PI / 2); ribG.rotateZ(0.25); ribG.setAttribute('uv1', ribG.attributes.uv.clone());
  const mkRibs = (n, m) => { const im = new THREE.InstancedMesh(ribG, m, n); im.castShadow = false; return im; };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), X1 = V(1, 0, 0);
  function ribsAlong(im, pts, z, y0) { let k = 0; for (let i = 0; i < pts.length - 1 && k < im.count; i++) { const a = pts[i], b = pts[i + 1], d = b.clone().sub(a), len = d.length(); d.normalize(); Q.setFromUnitVectors(X1, d); for (let s0 = 0; s0 < len && k < im.count; s0 += 0.012) { M4.compose(a.clone().addScaledVector(d, s0).add(V(0, y0 || 0, z || 0)), Q, V(1, 1, 1)); im.setMatrixAt(k++, M4); } } for (; k < im.count; k++) { M4.makeScale(0, 0, 0); im.setMatrixAt(k, M4); } im.instanceMatrix.needsUpdate = true; }
  const ribTop = mkRibs(2 * 380, sM), ribB2 = mkRibs(420, sMB2), ribB1 = mkRibs(420, sMB1); cage.add(ribTop, ribB2); b1g.add(ribB1);
  { const tmp = mkRibs(380, sM); ribsAlong(tmp, [V(-xe, yt, zb), V(xe, yt, zb)]); ribsAlong(ribB2, uBar(-zb)); for (let i = 0; i < 380; i++) { tmp.getMatrixAt(i, M4); ribTop.setMatrixAt(i, M4); M4.elements[14] = -zb; ribTop.setMatrixAt(380 + i, M4); } ribTop.instanceMatrix.needsUpdate = true; }
  let phiNow = -1; function setPhi(phi) { if (Math.abs(phi - phiNow) < 1e-4) return; phiNow = phi; const p = shapePts(phi); b1.geometry.dispose(); b1.geometry = tubeGeo(p, bd / 2); ribsAlong(ribB1, p); }
  setPhi(Math.PI / 2);
  // tie wire at every link and bar crossing
  const tieG = new THREE.TorusGeometry(0.012, 0.0012, 4, 10, Math.PI * 1.4), tieM = new THREE.MeshStandardMaterial({ color: 0x9a9c9e, metalness: 0.6, roughness: 0.45 });
  const ties = new THREE.InstancedMesh(tieG, tieM, NLINK * 4); { let k = 0; for (let i = 0; i < NLINK; i++) { const x = -xe + i * BEAM.sv / 1000; for (const [y, z] of [[yb, zb], [yb, -zb], [yt, zb], [yt, -zb]]) { M4.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.4 * (k % 2 ? 1 : -1), 0.8, 0.6)), V(1, 1, 1)); ties.setMatrixAt(k++, M4); } } } cage.add(ties);
  // dimension lines on the lifted bar (white lines and ticks), in the bar's own frame
  const dimM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 }), dimCut = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  const dimLine = (x0, y0, x1, y1, m) => { const g = new THREE.Group(), len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0); const ln = new THREE.Mesh(new THREE.BoxGeometry(len, 0.007, 0.007), m); ln.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); ln.rotation.z = ang; g.add(ln);
    for (const [x, y] of [[x0, y0], [x1, y1]]) { const tk = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.07, 0.007), m); tk.position.set(x, y, 0); tk.rotation.z = ang + Math.PI / 4; g.add(tk); } return g; };
  const LY = 0.78, LZ = 1.7, DY = -0.11; // the lifted bar comes up and toward the viewer
  const dimsU = new THREE.Group(), dimsC = new THREE.Group(); b1g.add(dimsU, dimsC);
  dimsU.add(dimLine(-xe, DY, xe, DY, dimM), dimLine(-xe - 0.1, 0, -xe - 0.1, leg, dimM), dimLine(xe + 0.1, 0, xe + 0.1, leg, dimM));
  dimsC.add(dimLine(-xe - leg, DY, xe + leg, DY, dimCut));
  const lc = cov + ld / 2, lw = bw / 2 - lc, lh0 = YB + lc, lh1 = YB + bh - lc;
  for (let i = 0; i < NLINK; i++) { const x = -xe + i * BEAM.sv / 1000; cage.add(tube(rounded([V(x, lh0, -lw), V(x, lh0, lw), V(x, lh1, lw), V(x, lh1, -lw), V(x, lh0, -lw), V(x, lh0, lw * 0.2)], 0.02), ld / 2, sM)); }
  // cracks on the front face (branching, tapering), they grow from the bottom
  const crackM = bendable(new THREE.MeshBasicMaterial({ color: 0x24211d, transparent: true, opacity: 0.92 }));
  const cracks = new THREE.Group(); RIG.add(cracks);
  function crack(x0, hgt, w0) {
    const pos = [], idx = []; let x = 0, y = 0, k = 0; const n = 14;
    const add = (xa, ya, w) => { pos.push(xa - w, ya, 0, xa + w, ya, 0); };
    add(0, 0, w0);
    for (let i = 1; i <= n; i++) { x += (rnd() - 0.5) * 0.03 + (x0 > 0 ? -0.002 : 0.002) * i * 0.3; y += hgt / n; add(x, y, w0 * (1 - i / n) + 0.0006); const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); k++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const o = new THREE.Mesh(g, crackM); o.position.set(x0, YB + 0.002, bw / 2 + 0.002); return o;
  }
  const CR = [[0, 0.3, 0.011], [-0.3, 0.28, 0.01], [0.31, 0.27, 0.01], [-0.6, 0.24, 0.008], [0.6, 0.25, 0.008], [-0.88, 0.19, 0.006], [0.9, 0.18, 0.006], [-1.15, 0.12, 0.004], [1.16, 0.13, 0.004], [-0.15, 0.2, 0.006], [0.16, 0.21, 0.006]];
  CR.forEach((c, i) => { const o = crack(c[0], c[1], c[2]); o.userData.b = 0.25 + Math.abs(c[0]) * 0.45; cracks.add(o); }); // b: bend fraction at which it opens (mid span first)
  const loadArrows = new THREE.Group(); RIG.add(loadArrows);
  for (const x of [-0.77, 0.77]) { const a = arrow(0.9, 0x1c7ed6, 0.035); a.position.set(x, YB + bh + 0.01, 0); loadArrows.add(a); }
  const pArrow = arrow(1.0, 0x1c7ed6, 0.04); pArrow.position.set(0, YB + bh + 0.01, 0); RIG.add(pArrow);
  const squeeze = new THREE.Group(), pull = new THREE.Group(); RIG.add(squeeze, pull);
  for (const s of [-1, 1]) { const a = arrow(0.55, 0x1f2933, 0.026); a.rotation.z = -s * Math.PI / 2; a.position.set(s * 0.1, YB + bh - 0.08, bw / 2 + 0.03); squeeze.add(a); const b = arrow(0.55, 0x1c7ed6, 0.026); b.rotation.z = s * Math.PI / 2; b.position.set(s * 1.25, YB + 0.05, bw / 2 + 0.06); pull.add(b); }
  // supports for beat 6: a pin and a roller on plinths
  const stM = new THREE.MeshStandardMaterial({ color: 0x5c6670, roughness: 0.45, metalness: 0.7 });
  const supports = new THREE.Group(); RIG.add(supports);
  function prism(x) { const sh = new THREE.Shape(); sh.moveTo(-0.13, 0); sh.lineTo(0.13, 0); sh.lineTo(0, 0.2); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: 0.36, bevelEnabled: false }); g.translate(0, 0, -0.18); const o = new THREE.Mesh(g, stM); o.position.x = x; o.castShadow = true; return o; }
  const PT = 0.57; // plinth top: prism apex reaches the beam soffit at 0.8
  for (const x of [-2.05, 2.05]) supports.add(mBox(0.5, PT, 0.6, x, PT / 2, 0, concM(0xbdb9b0)));
  const pin = prism(-2.05); pin.position.y = PT + 0.03; supports.add(pin, mBox(0.36, 0.03, 0.5, -2.05, PT + 0.015, 0, stM));
  const pinC = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 16), stM); pinC.rotation.x = Math.PI / 2; pinC.position.set(-2.05, PT + 0.205, 0); supports.add(pinC);
  const rol = prism(2.05); rol.position.y = PT + 0.08; rol.scale.y = 0.75; supports.add(rol, mBox(0.4, 0.03, 0.5, 2.05, PT + 0.015, 0, stM), mBox(0.3, 0.02, 0.4, 2.05, PT + 0.07, 0, stM));
  for (const dx of [-0.07, 0.07]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 16), stM); c.rotation.x = Math.PI / 2; c.position.set(2.05 + dx, PT + 0.055, 0); supports.add(c); }
  const reac = new THREE.Group(); RIG.add(reac);
  for (const x of [-2.05, 2.05]) { const a = arrow(0.62, 0x2f9e44, 0.04); a.rotation.z = Math.PI; a.position.set(x, 0.6, 0.45); reac.add(a); }

  /* ---- tags anchored in 3D ---- */
  const tagsEl = $('v3iTags'); let tags = [];
  function tag(txt, p, t, cls, sub, t1) { const el = document.createElement('div'); el.className = 'v3t ' + (cls || ''); el.innerHTML = txt + (sub ? '<small>' + sub + '</small>' : ''); tagsEl.appendChild(el); tags.push({ el, p, t, t1: t1 || 1e9 }); }
  function placeTags(t) { const w = view.clientWidth, h = view.clientHeight, v = new THREE.Vector3(); for (const g of tags) { v.copy(g.p).project(cam); g.el.style.left = ((v.x + 1) / 2 * w).toFixed(1) + 'px'; g.el.style.top = ((1 - v.y) / 2 * h).toFixed(1) + 'px'; g.el.classList.toggle('on', t >= g.t && t < g.t1 && v.z < 1); } }

  /* ---- beats ---- */
  const cl = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a))), sm = x => x * x * (3 - 2 * x), lerp = (a, b, k) => a + (b - a) * k;
  const glow = (m, k) => { m.emissive.setHex(0x1c7ed6); m.emissiveIntensity = k; };
  const pulse = (t, a, b) => 0.55 * cl(t, a, a + 0.35) * (1 - cl(t, b, b + 0.6));
  const sets = [BLD, FLR, RIG, RIG, RIG, RIG, BLD, BLD];
  const CAM = [
    [[0, V(13.8, 7.0, 20.5), V(0, 1.5, 1.4)], [6, V(11.6, 6.6, 21.4), V(0, 1.5, 1.4)]],
    [[0, V(FX + 6.8, 8.8, 9.4), V(FX + 0.2, 3.4, 0)], [5, V(FX + 5.4, 8.2, 10.2), V(FX + 0.2, 3.4, 0)]],
    [[0, V(RX + 0.5, 1.05, 5.0), V(RX, 1.0, 0)], [6, V(RX - 0.25, 0.98, 4.7), V(RX, 1.0, 0)]],
    [[0, V(RX + 3.55, 1.45, 1.25), V(RX + 2.3, 1.05, 0)], [2.6, V(RX + 3.45, 1.4, 1.1), V(RX + 2.3, 1.05, 0)], [4.2, V(RX + 4.0, 1.75, 2.1), V(RX + 1.25, 1.0, 0)], [7, V(RX + 3.85, 1.7, 2.0), V(RX + 1.2, 1.0, 0)]],
    [[0, V(RX + 3.0, 1.34, 1.05), V(RX + 1.7, 1.02, 0)], [1.2, V(RX + 2.85, 1.38, 1.15), V(RX + 1.55, 1.05, 0)], [2.5, V(RX, 1.95, 7.3), V(RX, 1.5, 1.2)], [7.6, V(RX - 0.1, 1.92, 7.2), V(RX, 1.5, 1.2)]],
    [[0, V(RX + 0.3, 1.5, 6.2), V(RX, 0.85, 0)], [5.6, V(RX - 0.2, 1.45, 6.0), V(RX, 0.85, 0)]],
    [[0, V(-12.5, 5.6, 19.5), V(0.5, 1.2, 1.2)], [5, V(-11.2, 5.4, 20.3), V(0.5, 1.2, 1.2)]],
    [[0, V(4.6, 4.3, 19.4), V(-1.6, 2.9, 3.8)], [6, V(3.4, 3.8, 18.6), V(-1.8, 2.8, 3.8)]] // 7: connections, one front bay whole: slab, beam, column and the footing in the trench wall
  ];
  const SUNS = [[0, 1, 1, 13], [FX, 2, 0, 8], [RX, 1, 0, 4], [RX, 1, 0, 4], [RX, 1, 0, 4], [RX, 1, 0, 4], [0, 1, 1, 13], [0, 1, 1, 13]];
  let bi = -1, tStart = 0, from = null, raf = 0, endT = 0, vp = {}, AN = 1, camK = null, gPaused = false, pT = 0, dead = false; // dead: disposed (late model loads must not render on the lost context)
  const camAt = (keys, t) => { let a = keys[0], b = keys[keys.length - 1]; for (let k = 0; k < keys.length - 1; k++) if (t >= keys[k][0] && t <= keys[k + 1][0]) { a = keys[k]; b = keys[k + 1]; break; } const u = sm(cl(t, a[0], b[0] || 1e-3)); return [a[1].clone().lerp(b[1], u), a[2].clone().lerp(b[2], u)]; };
  const curT = new THREE.Vector3();
  function enter(i, atEnd, part) {
    bi = i; vp = part || {}; const V_ = vp.v || ''; gPaused = false; tags.forEach(g => g.el.remove()); tags = [];
    AN = vp.card ? 0 : (vp.anim || SCN[i].anim); camK = V_ === 'geo' ? CAM[3].slice(0, 2) : CAM[i];
    sets.forEach(s => (s.visible = false)); sets[i].visible = true;
    sunAt(SUNS[i][0], SUNS[i][1], SUNS[i][2], SUNS[i][3]);
    const s = SUNS[i]; S.fog.near = i === 0 || i === 6 || i === 7 ? 45 : 25;
    if (vp.card) { /* a unit card: the scene still behind it */ }
    else {
    if (i === 0) { tag('Loads', V(-5, 8.1, 2.8), 0.6, 'v3bl', '', 1.4); tag('Slab', V(5.0, 6.15, 3.6), 1.35, '', '', 1.95); tag('Beam', V(-2, 5.62, 4.2), 1.95, '', '', 2.55); tag('Column', V(-6, 2.2, 4.2), 2.55, '', '', 3.25); tag('Footing', V(-2, -0.68, TZ0 + 0.1), 3.25, '', '', 3.95); tag('Soil pushes back', V(2, -1.95, TZ0 + 0.1), 4.1, 'v3go'); }
    if (i === 1) { tag('Dead load', V(FX - 2.2, FY + 3.3, -0.4), 1.0, '', 'slab, screed, tiles, walls'); tag('Live load', V(FX + 2.4, FY + 3.3, -0.4), 2.3, 'v3bl', 'people, furniture'); }
    if (i === 2 && V_ !== 'int') { tag('Squeeze', V(RX, YB + bh + 0.13, bw / 2), 2.4); tag('Pull', V(RX + 1.2, YB - 0.05, bw / 2 + 0.05), 3.9, 'v3bl'); }
    if (i === 2 && V_ === 'int') { tag('Load', V(RX - 1.2, YB + bh + 0.55, 0), 0.6, 'v3bl'); tag('Squeeze', V(RX, YB + bh + 0.13, bw / 2), 2.6); tag('Pull', V(RX + 1.2, YB - 0.05, bw / 2 + 0.05), 3.6, 'v3bl'); }
    if (i === 3 && V_ !== 'geo') { tag('Cross section', V(RX + L / 2, YB + bh + 0.12, 0), 0.6); tag('Bar', V(RX + L / 2 + 0.01, yt + 0.05, zb), 1.2, 'v3dim'); tag('Stirrup', V(RX + L / 2 + 0.01, YC + 0.06, -lw), 1.6, 'v3dim'); tag('Cover 25 mm', V(RX + L / 2 + 0.01, YB - 0.02, 0), 2.0, 'v3dim');
      tag('Long section', V(RX + 0.2, YB + bh + 0.14, bw / 2), 4.6); tag('Stirrups at 150 mm', V(RX - 0.7, YC + 0.05, bw / 2 + 0.05), 5.2, 'v3dim'); }
    if (i === 3 && V_ === 'geo') { tag('Width 300 mm', V(RX + L / 2 + 0.01, YB + bh + 0.03, 0), 0.9, 'v3dimt'); tag('Depth 500 mm', V(RX + L / 2 + 0.01, YB + bh / 2, -bw / 2 - 0.02), 1.6, 'v3dimt'); tag('Cover 25 mm', V(RX + L / 2 + 0.01, YB - 0.02, 0), 2.6, 'v3dimt v3below'); tag('Area 150 000 mm²', V(RX + L / 2 + 0.01, YB + bh / 2 + 0.03, 0), 4.0, 'v3bl'); }
    if (i === 4) { const by = yb + LY, bz = zb + LZ; tag(B1.A + ' mm', V(RX - xe - 0.1, by + leg + 0.09, bz), 2.6, 'v3dimt', '', 3.3); tag(B1.B + ' mm', V(RX, by + DY - 0.02, bz), 2.6, 'v3dimt v3below', '', 3.3); tag(B1.C + ' mm', V(RX + xe + 0.1, by + leg + 0.09, bz), 2.6, 'v3dimt', '', 3.3);
      tag('Cut length ' + B1.cut + ' mm', V(RX, by + DY - 0.02, bz), 4.4, 'v3dimt v3below'); tag('B1', V(RX - 1.4, by + 0.05, bz), 1.4, 'v3bl', '', 3.0); }
    if (i === 5 && V_ !== 'sup') { tag(P + ' kN', V(RX + 0.05, YB + bh + 1.05, 0), 0.9, 'v3bl'); tag('Pin', V(RX - 2.05, 0.35, 0.42), 1.2, 'v3dim'); tag('Roller', V(RX + 2.05, 0.35, 0.42), 1.2, 'v3dim'); tag('R<sub>A</sub>= ' + REAC.RA + ' kN', V(RX - 2.05, -0.12, 0.42), 2.4, 'v3go'); tag('R<sub>B</sub>= ' + REAC.RB + ' kN', V(RX + 2.05, -0.12, 0.42), 2.4, 'v3go'); }
    if (i === 5 && V_ === 'sup') { tag('Pin', V(RX - 2.05, 0.35, 0.42), 2.0, 'v3dim'); tag('Roller', V(RX + 2.05, 0.35, 0.42), 3.4, 'v3dim'); }
    if (i === 7) { tag('Slab on beam', V(0, 6.12, 4.2), 1.6, '', '', 3.0); tag('Beam to column', V(-2, 3.05, 4.25), 3.0, '', '', 4.4); tag('Column on footing', V(-2, -0.68, TZ0 + 0.1), 4.4); }
    }
    from = atEnd ? null : [cam.position.clone(), curT.clone()];
    if (bi < 0 || !cam.userData.set) from = null; cam.userData.set = true;
    if (vp.card) from = null;
    tStart = performance.now() - (atEnd ? AN * 1000 + 2000 : 0); endT = vp.card ? 0 : AN + 1.4;
    loop();
  }
  function update(t) {
    const i = bi, k = AN, V_ = vp.v || '';
    let [cp, ct] = camAt(camK || CAM[i], Math.min(t, k));
    if (from) { const u = sm(cl(t, 0, 1.3)); cp = from[0].clone().lerp(cp, u); ct = from[1].clone().lerp(ct, u); }
    cam.position.copy(cp); curT.copy(ct); cam.lookAt(ct); cam.updateMatrixWorld(); // tags project with this frame's camera
    // building
    if (i === 0 || i === 6) {
      const flow = i === 0;
      roofArrows.children.forEach(a => { const d = a.userData.d, u = flow ? sm(cl(t, 0.1 + d, 1.0 + d)) : (t >= 0.5 ? 1 : 0); a.position.y = 6.05 + (1 - u) * 2.2; a.userData.m.opacity = u; a.visible = u > 0.01; });
      if (flow) { glow(mSlab, pulse(t, 1.3, 1.9)); glow(mBeam, pulse(t, 1.9, 2.5)); glow(mCol, pulse(t, 2.5, 3.2)); glow(mFoot, pulse(t, 3.2, 3.9)); }
      else { const cur = j => t >= 0.5 + j * 0.62 && t < 0.5 + (j + 1) * 0.62; glow(mFoot, cur(1) ? 0.5 : 0); glow(mCol, cur(2) ? 0.5 : 0); glow(mBeam, cur(3) ? 0.5 : 0); glow(mSlab, cur(4) ? 0.45 : 0); if (cur(5)) [mFoot, mCol, mBeam, mSlab].forEach(m => glow(m, 0.25)); }
      const su = flow ? sm(cl(t, 3.8, 4.7)) : (t >= 0.5 + 0.62 ? 1 : 0);
      soilArrows.children.forEach(a => { a.scale.y = Math.max(0.01, su); a.userData.m.opacity = su; a.visible = su > 0.01; });
    }
    if (i === 7) { // connections: each joint lights up with its line (slab on beam, beam to column, column on footing)
      roofArrows.children.forEach(a => (a.visible = false)); soilArrows.children.forEach(a => (a.visible = false));
      const j1 = pulse(t, 1.6, 2.9), j2 = pulse(t, 3.0, 4.3), j3 = pulse(t, 4.4, 1e9);
      glow(mSlab, j1); glow(mBeam, Math.max(j1, j2)); glow(mCol, Math.max(j2, j3)); glow(mFoot, j3);
    }
    if (i === 1) {
      deadG.children.forEach((o, j) => { const u = sm(cl(t, 0.2 + j * 0.25, 0.8 + j * 0.25)); o.visible = u > 0.01; o.scale.y = o === brickWall ? Math.max(0.01, u) : 1; if (o !== brickWall) o.position.y = (1 - u) * 0.6; });
      const lu = sm(cl(t, 1.7, 2.5)); liveG.position.y = (1 - lu) * 0.8; liveG.visible = lu > 0.01;
      const au = sm(cl(t, 2.6, 3.6)); [deadArrows, liveArrows].forEach(g => g.children.forEach(a => { a.position.y = FY + 0.2 + (1 - au) * 0.8; a.userData.m.opacity = au; a.visible = au > 0.01; }));
    }
    if (i >= 2 && i <= 5) {
      // defaults for the beam set
      let bend = 0, frontO = 1, backO = 1, spall = 0, crackOn = false, sec = false, cageV = false, liftK = 0;
      loadArrows.visible = squeeze.visible = pull.visible = pArrow.visible = reac.visible = false; blocks.visible = true; supports.visible = false;
      glow(sMB1, 0); glow(sM, 0);
      if (i === 2) {
        const la = sm(cl(t, 0.2, 0.9)); loadArrows.visible = true; loadArrows.children.forEach(a => { a.position.y = YB + bh + 0.01 + (1 - la) * 0.5; a.userData.m.opacity = la; });
        if (V_ === 'int') { bend = 0.03 * sm(cl(t, 0.9, 2.6)); squeeze.visible = t > 2.5; pull.visible = t > 3.5; cageV = true; }
        else { bend = 0.085 * sm(cl(t, 0.9, 3.2)); crackOn = true; spall = sm(cl(t, 3.2, 4.4));
        squeeze.visible = t > 2.3; pull.visible = t > 3.8; cageV = true; }
      }
      if (i === 3) { sec = true; cageV = true; const u = V_ === 'geo' ? 0 : sm(cl(t, 3.1, 4.2)); frontO = 1 - u; frontCore.position.z = fL.position.z = fR.position.z = fMid.position.z = u * 0.6; secF.position.z = bw / 4 + u * 0.6; secMF.opacity = 1 - u; secF.visible = u < 0.99; }
      else { frontCore.position.z = fL.position.z = fR.position.z = fMid.position.z = 0; secF.position.z = bw / 4; secMF.opacity = 1; secF.visible = true; }
      glow(sMB2, 0); dimM.opacity = 0; dimCut.opacity = 0;
      if (i === 4) { cageV = true; frontO = 0; backO = 1 - sm(cl(t, 0.1, 0.9)); liftK = sm(cl(t, 1.2, 2.4)); glow(sMB1, 0); glow(sMB2, t >= 5.7 && t < 6.5 ? 0.3 : 0);
        dimM.opacity = cl(t, 2.5, 2.9) * (1 - cl(t, 3.2, 3.5)); dimCut.opacity = cl(t, 4.3, 4.7); setPhi(Math.PI / 2 * (1 - sm(cl(t, 3.3, 4.3)))); }
      else setPhi(Math.PI / 2);
      dimsU.visible = dimM.opacity > 0.01; dimsC.visible = dimCut.opacity > 0.01;
      if (i === 5) { blocks.visible = false; supports.visible = true; const la = V_ === 'sup' ? 0 : sm(cl(t, 0.3, 0.9)); pArrow.visible = V_ !== 'sup'; pArrow.position.y = YB + bh + 0.01 + (1 - la) * 0.5; pArrow.userData.m.opacity = la; reac.visible = V_ !== 'sup'; const ru = sm(cl(t, 1.6, 2.4)); reac.children.forEach(a => { a.scale.y = Math.max(0.01, ru); a.userData.m.opacity = ru; }); bend = 0.004 * la; }
      U.uBend.value = bend;
      cM.opacity = backO; cMF.opacity = frontO; cMS.opacity = frontO; backH.visible = backO > 0.01; [frontCore, fL, fR, fMid].forEach(o => (o.visible = frontO > 0.01));
      [cM, cMF, cMS].forEach(m => { m.depthWrite = m.opacity > 0.99; });
      fMid.visible = frontO > 0.01 && spall < 0.5; fMid.position.y = -spall * 0.3;
      chunks.visible = spall > 0.01 && spall < 1; chunks.children.forEach(c => { c.position.set(c.userData.x, YB + 0.03 - spall * (0.5 + c.userData.s * 0.4) - (spall * spall) * 0.3, c.userData.z + spall * 0.15); c.rotation.set(spall * 4 * c.userData.s, spall * 3, 0); });
      const bk = bend / 0.085; cracks.visible = crackOn; cracks.children.forEach(c => { const u = cl(bk, c.userData.b, c.userData.b + 0.3); c.scale.y = Math.max(0.001, u); c.scale.x = 0.4 + 0.6 * u; c.visible = u > 0.001; });
      secPlane.visible = sec; cage.visible = cageV;
      b1g.position.set(0, yb + liftK * LY, zb + liftK * LZ);
    }
    cardTime(t);
    placeTags(t);
  }
  function loop() {
    if (dead) return; cancelAnimationFrame(raf); if (gPaused) { update(Math.min(pT, endT)); R.render(S, cam); return; }
    const t = (performance.now() - tStart) / 1000;
    update(Math.min(t, endT)); R.render(S, cam);
    if (t < endT) raf = requestAnimationFrame(loop);
  }
  function kick() { if (dead) return; if (bi >= 0 && gPaused) { update(Math.min(pT, endT)); R.render(S, cam); return; } if (bi >= 0) { cancelAnimationFrame(raf); const t = (performance.now() - tStart) / 1000; update(Math.min(t, endT)); R.render(S, cam); if (t < endT) raf = requestAnimationFrame(loop); } }
  const onResize = () => { size(); kick(); }; addEventListener('resize', onResize);
  // people and furniture from the WORLD builder, loaded in the background when the manifest names them
  const glbFurn = new THREE.Group(); liveG.add(glbFurn);
  setTimeout(() => { // after the first frames: real people (Rocketbox, MIT) and furniture (Poly Haven, CC0) at true scale
    const ld = new window.V3THREE.GLTFLoader(), M = A.models;
    const get = (u, h) => new Promise(res => { if (!u) return res(null); ld.load(u, g => { const o = g.scene; o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3());
      if (h === 'seated' && sz.z / sz.y > 0.36) o.scale.multiplyScalar(1.33 / sz.y); // a seated pose: about 1.33 m from floor to head for an adult
      else if (sz.y < 0.5 || sz.y > 2.6) o.scale.multiplyScalar((h || 1.75) / sz.y); // only a wrong unit is fixed
      const b2 = new THREE.Box3().setFromObject(o); o.position.y -= b2.min.y; const w = new THREE.Group(); w.add(o); w.userData.h = +(b2.max.y - b2.min.y).toFixed(2); w.userData.u = u; const s3 = b2.getSize(new THREE.Vector3()); w.userData.sz = [s3.x, s3.y, s3.z].map(v => +v.toFixed(2)).join(' x '); res(w); }, undefined, () => res(null)); });
    const place = (o, x, z, ry, par) => { if (!o) return null; o.position.set(x, FY, z); o.rotation.y = ry; (par || people).add(o); return o; };
    // WORLD's person GLBs hold two posed figures, nodes 'stand' and 'sit' (true scale, origin under the pelvis, facing +Z,
    // seat height 0.45 m): take the one wanted, like V3W.person(kind, pose)
    const person = (u, pose) => new Promise(res => { if (!u) return res(null); ld.load(u, g => { const src = g.scene.getObjectByName(pose) || g.scene.children[0], o = src.clone(true);
      o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); o.updateMatrixWorld(true);
      const w = new THREE.Group(); w.add(o); const sz = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()); w.userData.u = u.split('/').pop() + ':' + pose; w.userData.sz = [sz.x, sz.y, sz.z].map(v => +v.toFixed(2)).join(' x '); res(w); }, undefined, () => res(null)); });
    const seat = (o, x, z, r, par) => { if (!o) return; place(o, x + Math.sin(r) * 0.03, z + Math.cos(r) * 0.03, r, par); };
    Promise.all([person(M.man, 'sit'), person(M.woman, 'sit'), person(M.man2, 'stand'), person(M.woman2, 'sit'), get(M.table), get(M.chair), get(M.sofa),
      person(M.man, 'stand'), person(M.woman, 'stand'), person(M.man2, 'sit')]).then(([a, b, c, d, tb, ch, so, ra, rb, rc]) => {
      if (tb && ch) { furn.visible = false; place(tb, 2.3, 0.55, 0, glbFurn);
        for (const [x, z, r] of [[1.95, -0.15, 0], [2.65, -0.15, 0], [1.95, 1.25, Math.PI], [2.65, 1.25, Math.PI]]) place(ch.clone(), x, z, r, glbFurn);
        if (so) place(so, 2.4, -2.25, 0, glbFurn); }
      seat(a, 1.95, -0.15, 0); seat(b, 2.65, 1.25, Math.PI); place(c, 3.95, 1.5, -0.6); if (so) seat(d, 2.0, -2.2, 0);
      // the roof of the building carries people and furniture too (image 13)
      if (tb && ch) { const roof = new THREE.Group(); const rt = tb.clone(); roof.add(rt); rt.position.set(3.2, FY, 1.2);
        for (const [x, z, r] of [[2.85, 0.5, 0], [3.55, 1.9, Math.PI]]) { const k = ch.clone(); k.position.set(x, FY, z); k.rotation.y = r; roof.add(k); }
        if (rc) { rc.position.set(2.85, FY, 0.53); roof.add(rc); } if (ra) { ra.position.set(1.6, FY, 1.6); ra.rotation.y = 0.5; roof.add(ra); } if (rb) { rb.position.set(4.6, FY, 0.4); rb.rotation.y = -0.7; roof.add(rb); }
        roof.position.set(0, 3.0, 0); BLD.add(roof); }
      kick();
      console.log('v3intro people', people.children.map(p => p.userData.u + ' ' + p.userData.sz).join(', '));
    });
  }, 400);
  return {
    enter, kick, freeze(t) { cancelAnimationFrame(raf); from = null; gPaused = true; pT = t; update(t); R.render(S, cam); },
    pause() { if (gPaused) return; pT = (performance.now() - tStart) / 1000; gPaused = true; cancelAnimationFrame(raf); },
    resume() { if (!gPaused) return; gPaused = false; tStart = performance.now() - pT * 1000; loop(); },
    running() { return !gPaused && bi >= 0 && (performance.now() - tStart) / 1000 < endT; },
    dispose() { dead = true; cancelAnimationFrame(raf); removeEventListener('resize', onResize); tags.forEach(g => g.el.remove()); S.traverse(o => { if (o.geometry) o.geometry.dispose(); }); R.dispose(); try { R.forceContextLoss(); } catch (e) {}
      const fresh = cv.cloneNode(false); cv.replaceWith(fresh); }, // a reopen gets a new canvas: the old one keeps its lost context
    _three: { R, S, cam }, _clock: () => ({ t: +((performance.now() - tStart) / 1000).toFixed(2), endT, pT: +pT.toFixed(2), paused: gPaused, bi }), _people: () => people.children.map(p => p.userData.u + ' h ' + p.userData.h), _tags: () => tags.map(g => ({ txt: g.el.textContent, on: g.el.classList.contains('on'), left: g.el.style.left, top: g.el.style.top }))
  };
}

window.V3Intro = {
  mount(h) { host = Object.assign(host, h || {}); },
  open, close, next, back, skip, seek, at, due, pause, resume, toggle, unit,
  active: () => isOpen, beat: () => cur, paused: () => paused, ended: () => ended(),
  lines: LINES, keys: Object.keys(LINES), parts: PARTS.map(p => ({ key: p.key, name: p.name, unit: p.u, card: !!p.card })), units: UNITS,
  beats: PARTS.map(p => ({ key: p.key, name: p.name, unit: p.u })),
  _calc: { B1, NLINK, REAC }, _gl: () => gl
};
})();
