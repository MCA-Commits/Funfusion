(function () {
  'use strict';
  var sessionApi = window.FunFusionSession;
  if (sessionApi && sessionApi.isAuthenticated()) {
    sessionApi.verifyServerSession().then(function (result) {
      if (result && result.authenticated) {
        window.location.replace('./home/index.html');
      } else {
        window.location.replace('./login/index.html');
      }
    });
  } else {
    window.location.replace('./login/index.html');
  }
})();
