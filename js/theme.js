// מצב תצוגה – נטען ב-<head> לפני הציור הראשון (קובץ חיצוני: ה-CSP הוא script-src 'self').
// data-theme: המצב שנבחר (auto / day / dark / night / car). data-scheme: בסיס הצבעים בפועל (light / dark).
// אוטומטי ו"בנסיעה" עוקבים אחרי המערכת; יום – בהיר; כהה ולילה – כהים.
(function () {
  'use strict';
  var MODES = ['auto', 'day', 'dark', 'night', 'car'];
  // צבע שורת המצב בדפדפן/בטלפון, לפי המצב בפועל (תואם ל--paper של כל מצב ב-css/app.css)
  var BAR = { light: '#EEF2F7', dark: '#0E141B', night: '#140E09', 'car-light': '#FFFFFF', 'car-dark': '#000000' };
  var mq = null;
  try { mq = window.matchMedia('(prefers-color-scheme: dark)'); } catch (e) {}
  var cur = 'auto';
  function saved() {
    try {
      var s = JSON.parse(localStorage.getItem('teoria-understand.v1') || '{}');
      var t = s && s.settings && s.settings.theme;
      return MODES.indexOf(t) >= 0 ? t : 'auto';
    } catch (e) { return 'auto'; }
  }
  function apply(mode) {
    cur = MODES.indexOf(mode) >= 0 ? mode : 'auto';
    var sys = mq && mq.matches ? 'dark' : 'light';
    var scheme = cur === 'day' ? 'light' : cur === 'dark' || cur === 'night' ? 'dark' : sys;
    var h = document.documentElement;
    h.setAttribute('data-theme', cur);
    h.setAttribute('data-scheme', scheme);
    var c = cur === 'night' ? BAR.night : cur === 'car' ? BAR['car-' + scheme] : BAR[scheme];
    var m = document.querySelector('meta[name="theme-color"]');
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
    m.setAttribute('content', c);
    return cur;
  }
  function onSys() { if (cur === 'auto' || cur === 'car') apply(cur); }
  if (mq) { if (mq.addEventListener) mq.addEventListener('change', onSys); else if (mq.addListener) mq.addListener(onSys); }
  window.tuTheme = { MODES: MODES, apply: apply, mode: function () { return cur; } };
  apply(saved());
})();
