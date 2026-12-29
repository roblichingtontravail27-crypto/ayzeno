/**
 * AYZENO — Module Installation PWA ("Télécharger / Installer l'app")
 * - Enregistre le Service Worker (sw.js) en HTTPS / localhost.
 * - Capture l'événement natif beforeinstallprompt (Chrome, Edge, Android).
 * - Propose une fenêtre d'aide claire sur iOS Safari ou si l'invite native
 *   n'est pas disponible.
 * - Masque automatiquement les boutons d'installation si l'app est déjà installée.
 */
(function (global) {
  "use strict";

  let deferredPrompt = null;
  let lastFocusedElement = null;

  function byId(id) {
    return document.getElementById(id);
  }

  function isStandaloneMode() {
    return (
      (global.matchMedia && global.matchMedia("(display-mode: standalone)").matches) ||
      global.navigator.standalone === true
    );
  }

  function isIosDevice() {
    const ua = global.navigator.userAgent || "";
    const iOS = /iPad|iPhone|iPod/.test(ua);
    const iPadOS = ua.includes("Mac") && "ontouchend" in document;
    return iOS || iPadOS;
  }

  function setInstallButtonsHidden(hidden) {
    document.querySelectorAll("[data-install-pwa]").forEach(function (btn) {
      btn.hidden = Boolean(hidden);
    });
  }

  function setInstallButtonsReady(isReady) {
    document.querySelectorAll("[data-install-pwa]").forEach(function (btn) {
      btn.classList.toggle("is-install-ready", Boolean(isReady));
    });
  }

  function openInstallHelpModal() {
    const modal = byId("pwaInstallModal");
    const stepsEl = byId("pwaInstallSteps");
    const introEl = byId("pwaInstallIntro");
    if (!modal || !stepsEl) return;

    const ios = isIosDevice();
    if (introEl) {
      introEl.textContent = ios
        ? "Sur iPhone et iPad (Safari), suis ces 3 étapes rapides pour ajouter AYZENO sur ton écran d’accueil :"
        : "Installe AYZENO comme une véritable application sur ton appareil pour un accès instantané :";
    }

    const steps = ios
      ? [
          "Appuie sur le bouton Partager (icône carré avec une flèche vers le haut) en bas de Safari.",
          "Fais défiler puis sélectionne « Sur l’écran d’accueil ».",
          "Appuie sur « Ajouter » en haut à droite pour lancer AYZENO comme une app.",
        ]
      : [
          "Ouvre le menu de ton navigateur (icône ⋮ ou ⋯ en haut à droite).",
          "Sélectionne « Installer l’application » ou « Ajouter à l’écran d’accueil ».",
          "Confirme l’installation : l’icône AYZENO apparaîtra directement sur ton écran.",
        ];

    stepsEl.textContent = "";
    steps.forEach(function (text, index) {
      const li = document.createElement("li");
      const badge = document.createElement("span");
      badge.className = "pwa-step-num";
      badge.textContent = String(index + 1);
      const span = document.createElement("span");
      span.textContent = text;
      li.appendChild(badge);
      li.appendChild(span);
      stepsEl.appendChild(li);
    });

    lastFocusedElement = document.activeElement;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    const closeBtn = byId("pwaModalClose");
    if (closeBtn) closeBtn.focus();
  }

  function closeInstallHelpModal() {
    const modal = byId("pwaInstallModal");
    if (modal && !modal.hidden) {
      modal.hidden = true;
      document.body.classList.remove("modal-open");
      if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
        lastFocusedElement.focus();
      }
    }
  }

  async function triggerInstall() {
    if (isStandaloneMode()) {
      if (global.AYZENO && global.AYZENO.views && global.AYZENO.views.showToast) {
        global.AYZENO.views.showToast("L’application AYZENO est déjà installée.", true);
      }
      setInstallButtonsHidden(true);
      return;
    }

    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        deferredPrompt = null;
        setInstallButtonsReady(false);

        if (choice && choice.outcome === "accepted") {
          setInstallButtonsHidden(true);
          if (global.AYZENO && global.AYZENO.views && global.AYZENO.views.showToast) {
            global.AYZENO.views.showToast("Installation d’AYZENO lancée ✓", true);
          }
        }
        return;
      } catch {
        deferredPrompt = null;
      }
    }

    openInstallHelpModal();
  }

  function registerServiceWorker() {
    if (!("serviceWorker" in global.navigator)) return;
    const isSecure =
      global.location.protocol === "https:" ||
      global.location.hostname === "localhost" ||
      global.location.hostname === "127.0.0.1";
    if (!isSecure) return;

    global.navigator.serviceWorker.register("./sw.js").catch(function () {
      // Silencieux si non supporté dans un contexte restreint
    });
  }

  function init() {
    registerServiceWorker();

    if (isStandaloneMode()) {
      setInstallButtonsHidden(true);
    }

    global.addEventListener("beforeinstallprompt", function (event) {
      event.preventDefault();
      deferredPrompt = event;
      setInstallButtonsHidden(false);
      setInstallButtonsReady(true);
    });

    global.addEventListener("appinstalled", function () {
      deferredPrompt = null;
      setInstallButtonsHidden(true);
      closeInstallHelpModal();
      if (global.AYZENO && global.AYZENO.views && global.AYZENO.views.showToast) {
        global.AYZENO.views.showToast("AYZENO a été installée sur ton appareil ✓", true);
      }
    });

    document.querySelectorAll("[data-install-pwa]").forEach(function (btn) {
      btn.addEventListener("click", triggerInstall);
    });

    const modal = byId("pwaInstallModal");
    const closeBtn = byId("pwaModalClose");
    const okBtn = byId("pwaModalOk");

    if (closeBtn) closeBtn.addEventListener("click", closeInstallHelpModal);
    if (okBtn) okBtn.addEventListener("click", closeInstallHelpModal);
    if (modal) {
      modal.addEventListener("click", function (event) {
        if (event.target === modal) closeInstallHelpModal();
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeInstallHelpModal();
    });
  }

  global.AYZENO = global.AYZENO || {};
  global.AYZENO.pwa = {
    init,
    triggerInstall,
  };
})(window);
