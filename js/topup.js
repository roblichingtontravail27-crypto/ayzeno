/**
 * AYZENO — Module Gaming Top-Up (Étape 3)
 * Sélecteur visuel de jeux, packs rapides, validation inline,
 * récapitulatif temps réel, référence unique et synchronisation Supabase/localStorage.
 */
(function (global) {
  "use strict";

  const PACK_PRESETS = {
    "Free Fire": [
      "100 diamants",
      "310 diamants",
      "520 diamants",
      "1060 diamants",
      "Pass Hebdomadaire",
    ],
    "Blood Strike": [
      "100 Gold",
      "300 Gold",
      "520 Gold",
      "1050 Gold",
      "Strike Pass",
    ],
    "PUBG Mobile": [
      "60 UC",
      "325 UC",
      "660 UC",
      "1800 UC",
      "Royale Pass",
    ],
    Roblox: [
      "400 Robux",
      "800 Robux",
      "1700 Robux",
      "4500 Robux",
      "Roblox Premium",
    ],
    eFootball: [
      "130 coins",
      "300 coins",
      "550 coins",
      "1040 coins",
      "2130 coins",
    ],
    "Autre jeu": [
      "Pack Standard",
      "Pass Mensuel",
      "Recharge personnalisée",
    ],
  };

  let lastOrderSummaryText = "";

  function byId(id) {
    return document.getElementById(id);
  }

  function getSelectedGameDisplay() {
    const gameSelect = byId("game");
    const customGame = byId("customGame");
    if (!gameSelect) return "";
    if (gameSelect.value === "Autre jeu") {
      const customVal = customGame ? customGame.value.trim() : "";
      return customVal ? "Autre jeu (" + customVal + ")" : "Autre jeu";
    }
    return gameSelect.value;
  }

  function syncGameTiles(selectedValue) {
    document.querySelectorAll("[data-game-tile]").forEach(function (tile) {
      const isSelected = tile.dataset.gameTile === selectedValue;
      tile.classList.toggle("is-selected", isSelected);
      tile.setAttribute("aria-pressed", isSelected ? "true" : "false");
    });

    const customField = byId("customGameField");
    const customInput = byId("customGame");
    const isOther = selectedValue === "Autre jeu";

    if (customField) {
      customField.hidden = !isOther;
    }
    if (customInput) {
      customInput.required = isOther;
      if (!isOther) {
        customInput.value = "";
        setFieldError("customGame", "");
      }
    }

    renderPresets(selectedValue);
    updateSummary();
  }

  function renderPresets(gameValue) {
    const container = byId("packagePresets");
    const label = byId("presetsLabel");
    const pkgInput = byId("package");
    if (!container) return;

    const presets = PACK_PRESETS[gameValue] || PACK_PRESETS["Free Fire"];
    if (label) {
      label.textContent = gameValue
        ? "Suggestions rapides — " + gameValue
        : "Suggestions rapides (clique pour pré-remplir)";
    }

    container.textContent = "";
    const currentPkg = pkgInput ? pkgInput.value.trim().toLowerCase() : "";

    presets.forEach(function (packName) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "preset-chip";
      if (currentPkg && currentPkg === packName.toLowerCase()) {
        btn.classList.add("is-active");
      }
      btn.textContent = packName;
      btn.addEventListener("click", function () {
        if (pkgInput) {
          pkgInput.value = packName;
          setFieldError("package", "");
          pkgInput.focus();
        }
        highlightActivePreset();
        updateSummary();
      });
      container.appendChild(btn);
    });
  }

  function highlightActivePreset() {
    const pkgInput = byId("package");
    const current = pkgInput ? pkgInput.value.trim().toLowerCase() : "";
    document.querySelectorAll("#packagePresets .preset-chip").forEach(function (chip) {
      chip.classList.toggle("is-active", chip.textContent.trim().toLowerCase() === current);
    });
  }

  function setSummaryValue(id, value, fallback) {
    const el = byId(id);
    if (!el) return;
    const clean = (value || "").trim();
    el.textContent = clean || fallback;
    el.classList.toggle("is-empty", !clean);
  }

  function updateSyncBadge() {
    const badge = byId("topupSyncBadge");
    if (!badge || !global.AYZENO || !global.AYZENO.storage) return;
    const cloud = global.AYZENO.storage.isSupabaseConfigured();
    badge.textContent = cloud ? "Supabase connecté" : "Mode local prêt Supabase";
    badge.classList.toggle("is-cloud", cloud);
  }

  function updateSummary() {
    setSummaryValue("sumGame", getSelectedGameDisplay(), "Non sélectionné");
    setSummaryValue("sumPackage", byId("package") ? byId("package").value : "", "À définir");
    setSummaryValue("sumPlayer", byId("player") ? byId("player").value : "", "Non renseigné");
    setSummaryValue("sumContact", byId("contact") ? byId("contact").value : "", "+509 ...");
    setSummaryValue("sumNote", byId("topupNote") ? byId("topupNote").value : "", "Aucune note");
  }

  function setFieldError(fieldId, message) {
    const input = byId(fieldId);
    const errorEl = byId(fieldId + "Error");
    if (input) {
      if (message) {
        input.setAttribute("aria-invalid", "true");
      } else {
        input.removeAttribute("aria-invalid");
      }
    }
    if (errorEl) {
      errorEl.textContent = message || "";
      errorEl.hidden = !message;
    }
  }

  function validateForm() {
    let firstInvalid = null;

    function mark(fieldId, msg) {
      setFieldError(fieldId, msg);
      if (msg && !firstInvalid) {
        firstInvalid = byId(fieldId);
      }
    }

    const game = byId("game").value.trim();
    mark("game", game ? "" : "Choisis un jeu dans la liste.");

    if (game === "Autre jeu") {
      const customName = byId("customGame").value.trim();
      mark("customGame", customName.length >= 2 ? "" : "Précise le nom du jeu souhaité.");
    } else {
      mark("customGame", "");
    }

    const pkg = byId("package").value.trim();
    mark("package", pkg.length >= 2 ? "" : "Indique la recharge ou le pack souhaité.");

    const player = byId("player").value.trim();
    mark("player", player.length >= 3 ? "" : "Saisis un ID joueur valide (minimum 3 caractères).");

    const contact = byId("contact").value.trim();
    const digits = contact.replace(/\D/g, "");
    mark(
      "contact",
      digits.length >= 8 ? "" : "Saisis un numéro Téléphone / WhatsApp valide (ex. +509 ...)."
    );

    if (firstInvalid) {
      firstInvalid.focus();
      return false;
    }
    return true;
  }

  function buildCopyableText(order) {
    const lines = [
      "AYZENO — Demande Gaming Top-Up",
      "Référence : " + order.reference,
      "Jeu : " + order.game,
      "Recharge : " + order.package,
      "ID joueur : " + order.player,
      "Contact : " + order.contact,
    ];
    if (order.note) {
      lines.push("Note : " + order.note);
    }
    lines.push("Date : " + order.date);
    return lines.join("\n");
  }

  function copyToClipboard(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        const area = document.createElement("textarea");
        area.value = text;
        area.setAttribute("readonly", "");
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        document.execCommand("copy");
        document.body.removeChild(area);
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  }

  function renderConfirmation(result) {
    const box = byId("topupSuccess");
    if (!box) return;

    const order = result.order;
    lastOrderSummaryText = buildCopyableText(order);

    box.textContent = "";

    const wrap = document.createElement("div");
    wrap.className = "confirmation-card";

    const top = document.createElement("div");
    top.className = "confirmation-top";

    const heading = document.createElement("strong");
    heading.textContent = result.synced
      ? "Demande envoyée et enregistrée dans Supabase !"
      : "Demande enregistrée sur cet appareil";

    const ref = document.createElement("span");
    ref.className = "ref-badge";
    ref.textContent = order.reference;

    top.appendChild(heading);
    top.appendChild(ref);

    const detail = document.createElement("p");
    detail.style.margin = "0";
    detail.textContent = result.synced
      ? order.game + " (" + order.package + ") — ID " + order.player + ". Aucun paiement automatique n’a été effectué."
      : order.game + " (" + order.package + ") — ID " + order.player + ". Aucun paiement ni recharge n’a été effectué." +
        (result.mode === "error" ? " (Sauvegardée localement : échec d'envoi Supabase.)" : "");

    const actions = document.createElement("div");
    actions.className = "confirmation-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn btn-secondary btn-sm";
    copyBtn.textContent = "Copier le récapitulatif";
    copyBtn.addEventListener("click", function () {
      copyToClipboard(lastOrderSummaryText).then(function () {
        copyBtn.textContent = "Récapitulatif copié ✓";
        if (global.AYZENO.views && global.AYZENO.views.showToast) {
          global.AYZENO.views.showToast("Récapitulatif " + order.reference + " copié.", true);
        }
        setTimeout(function () {
          copyBtn.textContent = "Copier le récapitulatif";
        }, 2200);
      }).catch(function () {
        copyBtn.textContent = "Copie impossible";
      });
    });

    const viewBtn = document.createElement("button");
    viewBtn.type = "button";
    viewBtn.className = "btn btn-secondary btn-sm";
    viewBtn.textContent = "Voir dans Mon compte";
    viewBtn.dataset.go = "account";

    actions.appendChild(copyBtn);
    actions.appendChild(viewBtn);

    wrap.appendChild(top);
    wrap.appendChild(detail);
    wrap.appendChild(actions);

    box.appendChild(wrap);
    box.hidden = false;
  }

  function selectGame(gameValue) {
    const gameSelect = byId("game");
    if (!gameSelect) return;
    gameSelect.value = gameValue;
    setFieldError("game", "");
    syncGameTiles(gameValue);
  }

  function init() {
    const form = byId("topupForm");
    const gameSelect = byId("game");
    if (!form || !gameSelect) return;

    document.querySelectorAll("[data-game-tile]").forEach(function (tile) {
      tile.addEventListener("click", function () {
        selectGame(tile.dataset.gameTile);
      });
    });

    gameSelect.addEventListener("change", function () {
      setFieldError("game", "");
      syncGameTiles(gameSelect.value);
    });

    ["customGame", "package", "player", "contact", "topupNote"].forEach(function (id) {
      const el = byId(id);
      if (!el) return;
      el.addEventListener("input", function () {
        setFieldError(id, "");
        if (id === "package") highlightActivePreset();
        updateSummary();
      });
    });

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!validateForm()) return;

      const submitBtn = byId("topupSubmitBtn");
      const originalLabel = submitBtn ? submitBtn.textContent : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Enregistrement en cours...";
      }

      try {
        const result = await global.AYZENO.storage.submitOrder({
          type: "Gaming Top-Up",
          service_type: "gaming_topup",
          game: getSelectedGameDisplay(),
          package: byId("package").value.trim(),
          player: byId("player").value.trim(),
          contact: byId("contact").value.trim(),
          note: byId("topupNote").value.trim(),
        });

        renderConfirmation(result);
        form.reset();
        syncGameTiles("");
        if (global.AYZENO.views) {
          global.AYZENO.views.updateOrderBadges();
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalLabel || "Envoyer ma demande";
        }
      }
    });

    syncGameTiles(gameSelect.value);
    updateSyncBadge();
  }

  global.AYZENO = global.AYZENO || {};
  global.AYZENO.topup = {
    init,
    selectGame,
    updateSummary,
  };
})(window);
