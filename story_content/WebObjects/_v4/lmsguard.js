/* v4: loaded by index_lms.html right after lms/scormdriver.js. The player sends lesson_status "incomplete" on every
   launch (its own rule counts 8 slide views; v4 is one page). When the LMS already holds completed or passed, that write
   is dropped, so a finished course stays finished. v4.js sends "completed" itself (fix/v4/DECISION-architecture.md). */
(function () {
  'use strict';
  if (typeof window.SCORM_CallLMSSetValue !== 'function' || window.__v4early) return;
  var orig = window.SCORM_CallLMSSetValue; window.__v4early = true;
  window.SCORM_CallLMSSetValue = function (name, value) {
    if (name === 'cmi.core.lesson_status' && value !== 'completed' && value !== 'passed') {
      var now = '';
      try { now = String(window.SCORM_CallLMSGetValue('cmi.core.lesson_status')); } catch (e) {}
      if (now === 'completed' || now === 'passed') return true;
    }
    return orig.apply(this, arguments);
  };
})();
