/**
 * AYZENO — Module Installation PWA ("Installer l'app")
 * - Service Worker /sw.js déjà enregistré dès le <head> (zéro redirection 308).
 * - Appelle deferredPrompt.prompt() de façon SYNCHRONE dans le geste utilisateur
 *   (clic) afin que Chrome Android / PC / Edge déclenche toujours l'invite native
 *   sans jamais expirer le jeton d'activation utilisateur.
 * - Détecte iOS Safari et les navigateurs intégrés (WhatsApp, Facebook, Instagram,
 *   TikTok) avec guide clair et copie du lien en 1 clic.
 */
(function (global) {
  "use strict";

  let deferredPrompt = global.__ayzenoDeferredPrompt || null;
  let lastFocusedElement = null;
  let isPrompting = false;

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

  function isInAppBrowser() {
    const ua = global.navigator.userAgent || "";
    return /FBAN|FBAV|Instagram|WhatsApp|TikTok|BytedanceWebview|Musical_ly|Line\//i.test(ua);
  }

  function syncDeferredPrompt(evt) {
    if (evt) {
      deferredPrompt = evt;
      global.__ayzenoDeferredPrompt = evt;
    } else if (global.__ayzenoDeferredPrompt && !deferredPrompt) {
      deferredPrompt = global.__ayzenoDeferredPrompt;
    }
    if (deferredPrompt) {
      setInstallButtonsHidden(false);
      setInstallButtonsReady(true);
    }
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
    const inApp = isInAppBrowser();

    if (introEl) {
      if (inApp) {
        introEl.textContent =
          "Tu as ouvert AYZENO depuis une application (WhatsApp, Facebook ou TikTok). Ouvre le lien dans Chrome (Android) ou Safari (iPhone) pour installer l’app en 1 clic :";
      } else if (ios) {
        introEl.textContent =
          "Sur iPhone et iPad (Safari), Apple demande 2 gestes rapides pour ajouter l’icône AYZENO sur ton écran d’accueil :";
      } else {
        introEl.textContent =
          "Si la fenêtre d’installation automatique ne s’est pas ouverte, installe AYZENO en 2 secondes depuis le menu de Chrome / Edge :";
      }
    }

    const steps = inApp
      ? [
          "Appuie sur le menu ⋮ ou ⋯ en haut à droite puis choisis « Ouvrir dans Chrome » (ou « Ouvrir dans Safari »).",
          "Une fois dans Chrome / Safari, clique sur « Installer l’app » : l’installation démarre immédiatement.",
        ]
      : ios
      ? [
          "Appuie sur le bouton Partager (carré avec flèche vers le haut) en bas de Safari.",
          "Sélectionne « Sur l’écran d’accueil » puis appuie sur « Ajouter ».",
        ]
      : [
          "Ouvre le menu de ton navigateur (icône ⋮ ou ⋯ en haut à droite).",
          "Appuie sur « Installer l’application » ou « Ajouter à l’écran d’accueil ».",
          "Confirme : l’application AYZENO s’installe directement sur ton appareil.",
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

  function triggerInstall() {
    if (isPrompting) return;

    if (isStandaloneMode()) {
      if (global.AYZENO && global.AYZENO.views && global.AYZENO.views.showToast) {
        global.AYZENO.views.showToast("L’application AYZENO est déjà installée ✓", true);
      }
      setInstallButtonsHidden(true);
      return;
    }

    syncDeferredPrompt();

    // Appel SYNCHRONE impératif dans le geste clic (sans aucun setTimeout avant prompt())
    if (deferredPrompt) {
      const promptEvt = deferredPrompt;
      isPrompting = true;
      try {
        const promptResult = promptEvt.prompt();
        Promise.resolve(promptResult)
          .then(function () {
            return promptEvt.userChoice;
          })
          .then(function (choice) {
            deferredPrompt = null;
            global.__ayzenoDeferredPrompt = null;
            setInstallButtonsReady(false);
            if (choice && choice.outcome === "accepted") {
              setInstallButtonsHidden(true);
              if (global.AYZENO && global.AYZENO.views && global.AYZENO.views.showToast) {
                global.AYZENO.views.showToast("Installation d’AYZENO en cours ✓", true);
              }
            }
          })
          .catch(function () {
            deferredPrompt = null;
            global.__ayzenoDeferredPrompt = null;
            openInstallHelpModal();
          })
          .finally(function () {
            isPrompting = false;
          });
        return;
      } catch {
        isPrompting = false;
        deferredPrompt = null;
        global.__ayzenoDeferredPrompt = null;
      }
    }

    openInstallHelpModal();
  }

  function ensureServiceWorker() {
    if (!("serviceWorker" in global.navigator)) return;
    const isSecure =
      global.location.protocol === "https:" ||
      global.location.hostname === "localhost" ||
      global.location.hostname === "127.0.0.1";
    if (!isSecure) return;

    global.navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(function () {
      // Silencieux si bloqué par un environnement restreint
    });
  }

  ensureServiceWorker();

  function init() {
    if (isStandaloneMode()) {
      setInstallButtonsHidden(true);
    }

    syncDeferredPrompt();

    global.addEventListener("ayzeno:pwa-ready", function () {
      syncDeferredPrompt();
    });

    global.addEventListener("beforeinstallprompt", function (event) {
      event.preventDefault();
      syncDeferredPrompt(event);
    });

    global.addEventListener("appinstalled", function () {
      deferredPrompt = null;
      global.__ayzenoDeferredPrompt = null;
      setInstallButtonsHidden(true);
      closeInstallHelpModal();
      if (global.AYZENO && global.AYZENO.views && global.AYZENO.views.showToast) {
        global.AYZENO.views.showToast("AYZENO est installée sur ton appareil ✓", true);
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
