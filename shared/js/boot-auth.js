(function () {
  'use strict';
  if (window.FunFusionSession) {
    window.FunFusionSession.guardAuthPage({ homeUrl: '../home/index.html' });
  } else {
    document.documentElement.classList.remove('ff-auth-pending');
  }
})();
