/* v4 boot: runs in the HOME web object page (slide 1 of the Storyline package).
   In the player it opens the one page course (_v4/index.html) as a frame over the whole player window,
   so nothing of the Storyline frame (letterbox, control bar) is seen. Standalone it just goes to that page. */
(function () {
  'use strict';
  var host = null;
  try { if (window.parent !== window && window.parent.GetPlayer) host = window.parent; } catch (e) { host = null; }
  if (!host) { location.replace('../_v4/index.html' + location.search + location.hash); return; }
  var d = host.document;
  if (d.getElementById('v4app')) return;
  var f = d.createElement('iframe');
  f.id = 'v4app';
  f.title = 'Reinforced concrete design';
  f.setAttribute('allow', 'autoplay; fullscreen');
  f.setAttribute('allowfullscreen', '');
  f.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;border:0;margin:0;padding:0;z-index:2147483000;background:#1b1b1b';
  f.src = 'story_content/WebObjects/_v4/index.html';
  d.body.appendChild(f);
  try { d.documentElement.style.background = '#1b1b1b'; d.body.style.overflow = 'hidden'; } catch (e) {}
})();
