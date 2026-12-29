/**
 * AYZENO — Point d'entrée principal de l'application
 */
(function (global) {
  "use strict";

  document.addEventListener("DOMContentLoaded", function () {
    if (!global.AYZENO) return;
    if (global.AYZENO.auth) {
      global.AYZENO.auth.init();
    }
    if (global.AYZENO.topup) {
      global.AYZENO.topup.init();
    }
    if (global.AYZENO.meru) {
      global.AYZENO.meru.init();
    }
    if (global.AYZENO.home) {
      global.AYZENO.home.init();
    }
    global.AYZENO.views.init();
    if (global.AYZENO.admin) {
      global.AYZENO.admin.init();
    }
    if (global.AYZENO.pwa) {
      global.AYZENO.pwa.init();
    }
    global.AYZENO.router.init();
  });
})(window);
