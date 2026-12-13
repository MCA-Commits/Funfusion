(function () {
  'use strict';

  var pathname = (window.location && window.location.pathname) || '';
  var inFunFusionHost = pathname.indexOf('/blog-review/') !== -1 || pathname === '/blog-review';
  window.__ffBlogInHost = inFunFusionHost;
  if (!inFunFusionHost) return;

  document.documentElement.classList.add('ff-auth-pending');

  var guardCss = document.createElement('link');
  guardCss.rel = 'stylesheet';
  guardCss.href = '../shared/css/auth-guard.css';
  document.head.appendChild(guardCss);

  var themeCss = document.createElement('link');
  themeCss.rel = 'stylesheet';
  themeCss.href = '../shared/css/theme.css';
  document.head.appendChild(themeCss);

  var sessionScript = document.createElement('script');
  sessionScript.src = '../shared/js/session.js';
  sessionScript.async = false;
  window.__ffSessionScriptPromise = new Promise(function (resolve) {
    sessionScript.onload = resolve;
    sessionScript.onerror = resolve;
  });
  document.head.appendChild(sessionScript);
})();
