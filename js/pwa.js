/**
 * AYZENO — Module Installation PWA ("Installer l'app")
 * - Enregistre immédiatement le Service Worker (sw.js) dès le chargement.
 * - Récupère l'événement beforeinstallprompt capturé dès le <head> pour ne
 *   jamais le manquer, et lance l'invite native en 1 clic sur Android/PC.
 * - Propose un guide rapide en 2-3 gestes sur iOS Safari (qui ne supporte pas
 *   beforeinstallprompt) ou si le navigateur restreint l'invite automatique.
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

  function setInstallButtonsBusy(busy) {
    document.querySelectorAll("[data-install-pwa]").forEach(function (btn) {
      btn.disabled = Boolean(busy);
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
        ? "Sur iPhone et iPad (Safari), Apple impose un geste manuel très rapide pour ajouter AYZENO sur ton écran d’accueil :"
        : "Si la fenêtre d’installation automatique ne s’est pas ouverte, installe AYZENO en 2 secondes depuis le menu de ton navigateur :";
    }

    const steps = ios
      ? [
          "Appuie sur le bouton Partager (carré avec flèche vers le haut) en bas de Safari.",
          "Sélectionne « Sur l’écran d’accueil » puis appuie sur « Ajouter ».",
        ]
      : [
          "Ouvre le menu de ton navigateur (icône ⋮ ou ⋯ en haut à droite).",
          "Appuie sur « Installer l’application » ou « Ajouter à l’écran d’accueil ».",
          "Confirme : l’icône AYZENO apparaît directement sur ton téléphone.",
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

  function waitBrieflyForPrompt(timeoutMs) {
    return new Promise(function (resolve) {
      if (deferredPrompt || global.__ayzenoDeferredPrompt) {
        syncDeferredPrompt();
        resolve(deferredPrompt);
        return;
      }

      let done = false;
      function finish(evt) {
        if (done) return;
        done = true;
        global.removeEventListener("ayzeno:pwa-ready", onReady);
        resolve(evt || deferredPrompt || global.__ayzenoDeferredPrompt || null);
      }

      function onReady() {
        syncDeferredPrompt();
        finish(deferredPrompt);
      }

      global.addEventListener("ayzeno:pwa-ready", onReady, { once: true });
      setTimeout(function () {
        finish(null);
      }, timeoutMs);
    });
  }

  async function triggerInstall() {
    if (isPrompting) return;

    if (isStandaloneMode()) {
      if (global.AYZENO && global.AYZENO.views && global.AYZENO.views.showToast) {
        global.AYZENO.views.showToast("L’application AYZENO est déjà installée.", true);
      }
      setInstallButtonsHidden(true);
      return;
    }

    syncDeferredPrompt();

    // Si le navigateur n'a pas encore émis beforeinstallprompt (ex. SW tout juste prêt), attendre 450ms
    if (!deferredPrompt && !isIosDevice()) {
      setInstallButtonsBusy(true);
      await waitBrieflyForPrompt(450);
      setInstallButtonsBusy(false);
    }

    if (deferredPrompt) {
      isPrompting = true;
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        deferredPrompt = null;
        global.__ayzenoDeferredPrompt = null;
        setInstallButtonsReady(false);

        if (choice && choice.outcome === "accepted") {
          setInstallButtonsHidden(true);
          if (global.AYZENO && global.AYZENO.views && global.AYZENO.views.showToast) {
            global.AYZENO.views.showToast("Installation d’AYZENO en cours ✓", true);
          }
        }
        return;
      } catch {
        deferredPrompt = null;
        global.__ayzenoDeferredPrompt = null;
      } finally {
        isPrompting = false;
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

    global.navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(function () {
      // Silencieux si non supporté dans un contexte restreint
    });
  }

  // Enregistrer le Service Worker immédiatement dès l'exécution du script
  registerServiceWorker();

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
