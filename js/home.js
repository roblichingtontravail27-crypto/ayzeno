/**
 * AYZENO — Module Page d'accueil
 * Gère les interactions de la FAQ (ouverture propre en accordéon)
 * et les raccourcis visuels du Hero vers Gaming Top-Up (avec pré-sélection du jeu).
 */
(function (global) {
  "use strict";

  function initFaqAccordion() {
    const items = document.querySelectorAll(".faq-item");
    if (!items.length) return;

    items.forEach(function (item) {
      item.addEventListener("toggle", function () {
        if (!item.open) return;
        items.forEach(function (other) {
          if (other !== item && other.open) {
            other.open = false;
          }
        });
      });
    });
  }

  function initHeroGameShortcuts() {
    document.querySelectorAll("[data-quick-game]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const gameName = btn.dataset.quickGame;
        if (global.AYZENO && global.AYZENO.topup && gameName) {
          global.AYZENO.topup.selectGame(gameName);
        } else {
          const select = document.getElementById("game");
          if (select && gameName) {
            select.value = gameName;
          }
        }
        if (global.AYZENO && global.AYZENO.router) {
          global.AYZENO.router.navigate("topup");
        }
      });
    });
  }

  function initCatalogFilters() {
    const buttons = document.querySelectorAll("[data-catalog-filter]");
    const sections = document.querySelectorAll("[data-catalog-section]");
    if (!buttons.length || !sections.length) return;

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        const target = btn.dataset.catalogFilter || "all";
        buttons.forEach(function (other) {
          const isActive = other === btn;
          other.classList.toggle("is-active", isActive);
          other.setAttribute("aria-pressed", isActive ? "true" : "false");
        });
        sections.forEach(function (sec) {
          const kind = sec.dataset.catalogSection;
          sec.hidden = target !== "all" && kind !== target;
        });
      });
    });
  }

  function init() {
    initFaqAccordion();
    initHeroGameShortcuts();
    initCatalogFilters();
  }

  global.AYZENO = global.AYZENO || {};
  global.AYZENO.home = {
    init,
  };
})(window);
