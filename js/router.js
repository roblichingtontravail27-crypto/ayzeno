/**
 * AYZENO — Module Routeur SPA (Hash Routing)
 * Gère les vues #home, #topup, #meru, #account, l'historique navigateur
 * et la synchronisation de la navigation desktop + mobile.
 */
(function (global) {
  "use strict";

  const ROUTES = {
    home: "AYZENO — POWER YOUR PLAY",
    topup: "Gaming Top-Up — AYZENO",
    meru: "Carte de Débit Meru — AYZENO",
    account: "Mon compte — AYZENO",
    admin: "Espace Admin — AYZENO",
  };

  const DEFAULT_VIEW = "home";
  const listeners = [];
  let currentView = DEFAULT_VIEW;

  function resolveViewFromHash() {
    const raw = (global.location.hash || "").replace(/^#/, "").trim().toLowerCase();
    return Object.prototype.hasOwnProperty.call(ROUTES, raw) ? raw : DEFAULT_VIEW;
  }

  function applyView(viewId, options) {
    const opts = options || {};
    const safeView = Object.prototype.hasOwnProperty.call(ROUTES, viewId) ? viewId : DEFAULT_VIEW;
    currentView = safeView;

    document.querySelectorAll(".view").forEach(function (section) {
      const isActive = section.id === safeView;
      section.classList.toggle("active", isActive);
      section.hidden = !isActive;
    });

    document.querySelectorAll("[data-view]").forEach(function (btn) {
      const isActive = btn.dataset.view === safeView;
      btn.classList.toggle("active", isActive);
      if (isActive) {
        btn.setAttribute("aria-current", "page");
      } else {
        btn.removeAttribute("aria-current");
      }
    });

    document.title = ROUTES[safeView];

    listeners.forEach(function (fn) {
      fn(safeView);
    });

    if (opts.scroll !== false) {
      global.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function navigate(viewId) {
    const safeView = Object.prototype.hasOwnProperty.call(ROUTES, viewId) ? viewId : DEFAULT_VIEW;
    const targetHash = "#" + safeView;

    if (global.location.hash !== targetHash) {
      global.location.hash = targetHash;
    } else {
      applyView(safeView, { scroll: true });
    }
  }

  function onChange(callback) {
    if (typeof callback === "function") {
      listeners.push(callback);
    }
  }

  function init() {
    document.addEventListener("click", function (event) {
      const trigger = event.target.closest("[data-view], [data-go]");
      if (!trigger) return;

      const targetView = trigger.dataset.view || trigger.dataset.go;
      if (!targetView) return;

      event.preventDefault();
      navigate(targetView);
    });

    global.addEventListener("hashchange", function () {
      applyView(resolveViewFromHash(), { scroll: true });
    });

    applyView(resolveViewFromHash(), { scroll: false });
  }

  global.AYZENO = global.AYZENO || {};
  global.AYZENO.router = {
    init,
    navigate,
    onChange,
    getCurrentView: function () {
      return currentView;
    },
  };
})(window);
