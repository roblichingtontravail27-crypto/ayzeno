/**
 * AYZENO — Module Free Fire Diamants (Gaming Top-Up)
 * Grille de packs Diamants avec tarifs GDS (base 110 diamants = 145 GDS),
 * vérification ID joueur, historique rapide UID, récapitulatif temps réel
 * et synchronisation Supabase / localStorage.
 */
(function (global) {
  "use strict";

  const LAST_PLAYER_ID_KEY = "ayzenoLastFreeFireUid";

  // Grille officielle Free Fire — Diamants (base : 110 diamants = 145 GDS)
  const FREE_FIRE_PACKS = [
    {
      id: "ff-110",
      totalDiamonds: 110,
      title: "110 Diamants",
      breakdown: "100 + 10 bonus",
      badge: "Populaire",
      isPopular: true,
      priceGds: 145,
    },
    {
      id: "ff-341",
      totalDiamonds: 341,
      title: "341 Diamants",
      breakdown: "310 + 31 bonus",
      badge: "+31 bonus",
      isPopular: false,
      priceGds: 450,
    },
    {
      id: "ff-572",
      totalDiamonds: 572,
      title: "572 Diamants",
      breakdown: "520 + 52 bonus",
      badge: "+52 bonus",
      isPopular: false,
      priceGds: 750,
    },
    {
      id: "ff-1166",
      totalDiamonds: 1166,
      title: "1 166 Diamants",
      breakdown: "1 060 + 106 bonus",
      badge: "+106 bonus",
      isPopular: false,
      priceGds: 1530,
    },
    {
      id: "ff-2398",
      totalDiamonds: 2398,
      title: "2 398 Diamants",
      breakdown: "2 180 + 218 bonus",
      badge: "+218 bonus",
      isPopular: false,
      priceGds: 3150,
    },
    {
      id: "ff-6160",
      totalDiamonds: 6160,
      title: "6 160 Diamants",
      breakdown: "5 600 + 560 bonus",
      badge: "+560 bonus",
      isPopular: false,
      priceGds: 8090,
    },
  ];

  let selectedPack = null;
  let isPlayerVerified = false;
  let lastOrderSummaryText = "";

  function byId(id) {
    return document.getElementById(id);
  }

  function formatGds(amount) {
    if (typeof amount !== "number" || !Number.isFinite(amount)) return "— GDS";
    return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " GDS";
  }

  function buildDiamondSvg() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 48 48");
    svg.setAttribute("fill", "none");
    svg.setAttribute("aria-hidden", "true");

    const facets = [
      { points: "14,8 34,8 44,19 24,42 4,19", fill: "#38bdf8" },
      { points: "14,8 34,8 31,19 17,19", fill: "#bae6fd" },
      { points: "14,8 17,19 4,19", fill: "#7dd3fc" },
      { points: "34,8 44,19 31,19", fill: "#0284c7" },
      { points: "17,19 31,19 24,42", fill: "#0ea5e9" },
      { points: "4,19 17,19 24,42", fill: "#0369a1" },
      { points: "31,19 44,19 24,42", fill: "#4f46e5" },
    ];

    facets.forEach(function (f) {
      const poly = document.createElementNS(ns, "polygon");
      poly.setAttribute("points", f.points);
      poly.setAttribute("fill", f.fill);
      svg.appendChild(poly);
    });

    return svg;
  }

  function renderDiamondPacks() {
    const grid = byId("diamondPacksGrid");
    if (!grid) return;

    grid.textContent = "";

    FREE_FIRE_PACKS.forEach(function (pack) {
      const isSelected = Boolean(selectedPack && selectedPack.id === pack.id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "diamond-card" + (isSelected ? " is-selected" : "");
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", isSelected ? "true" : "false");
      btn.dataset.packId = pack.id;

      if (pack.badge) {
        const badge = document.createElement("span");
        badge.className = "diamond-badge" + (pack.isPopular ? " is-popular" : "");
        badge.textContent = pack.badge;
        btn.appendChild(badge);
      }

      const check = document.createElement("span");
      check.className = "diamond-check";
      check.setAttribute("aria-hidden", "true");
      check.textContent = "✓";
      btn.appendChild(check);

      const iconWrap = document.createElement("span");
      iconWrap.className = "diamond-icon";
      iconWrap.appendChild(buildDiamondSvg());
      btn.appendChild(iconWrap);

      const qty = document.createElement("strong");
      qty.className = "diamond-qty";
      qty.textContent = pack.title;
      btn.appendChild(qty);

      const sub = document.createElement("span");
      sub.className = "diamond-sub";
      sub.textContent = pack.breakdown;
      btn.appendChild(sub);

      const price = document.createElement("span");
      price.className = "diamond-price";
      price.textContent = formatGds(pack.priceGds);
      btn.appendChild(price);

      btn.addEventListener("click", function () {
        selectPack(pack);
      });

      grid.appendChild(btn);
    });
  }

  function selectPack(pack) {
    selectedPack = pack || null;

    const pkgInput = byId("package");
    const priceInput = byId("packagePrice");
    if (pkgInput) {
      pkgInput.value = selectedPack
        ? selectedPack.title + " (" + selectedPack.breakdown + ") — " + formatGds(selectedPack.priceGds)
        : "";
    }
    if (priceInput) {
      priceInput.value = selectedPack ? String(selectedPack.priceGds) : "";
    }

    setFieldError("package", "");

    document.querySelectorAll("#diamondPacksGrid .diamond-card").forEach(function (card) {
      const match = Boolean(selectedPack && card.dataset.packId === selectedPack.id);
      card.classList.toggle("is-selected", match);
      card.setAttribute("aria-checked", match ? "true" : "false");
    });

    updateSummary();
  }

  function validatePlayerIdFormat(raw) {
    const clean = (raw || "").trim();
    if (!clean) {
      return { ok: false, message: "Entre ton ID joueur Free Fire." };
    }
    if (!/^[0-9]{6,14}$/.test(clean)) {
      return {
        ok: false,
        message: "L’ID joueur Free Fire contient uniquement entre 6 et 14 chiffres (ex. 1234567890).",
      };
    }
    return { ok: true, uid: clean };
  }

  function setVerifyFeedback(state, text) {
    const statusBox = byId("playerVerifyStatus");
    const verifyBtn = byId("verifyPlayerBtn");

    if (verifyBtn) {
      verifyBtn.classList.toggle("is-verified", state === "valid");
      verifyBtn.textContent = state === "valid" ? "ID Vérifié ✓" : "Vérifier ID";
    }

    if (!statusBox) return;
    if (!state || !text) {
      statusBox.hidden = true;
      statusBox.textContent = "";
      statusBox.classList.remove("is-valid", "is-invalid");
      return;
    }

    statusBox.textContent = text;
    statusBox.classList.toggle("is-valid", state === "valid");
    statusBox.classList.toggle("is-invalid", state === "invalid");
    statusBox.hidden = false;
  }

  function handleVerifyPlayerId() {
    const input = byId("player");
    if (!input) return false;
    const check = validatePlayerIdFormat(input.value);

    if (!check.ok) {
      isPlayerVerified = false;
      setFieldError("player", check.message);
      setVerifyFeedback("invalid", check.message);
      input.focus();
      updateSummary();
      return false;
    }

    isPlayerVerified = true;
    input.value = check.uid;
    setFieldError("player", "");
    setVerifyFeedback(
      "valid",
      "✓ Format UID Free Fire valide (" + check.uid + ") — prêt pour la livraison de diamants."
    );
    saveLastPlayerId(check.uid);
    updateSummary();
    return true;
  }

  function saveLastPlayerId(uid) {
    try {
      global.localStorage.setItem(LAST_PLAYER_ID_KEY, uid);
      refreshHistoryButton();
    } catch {
      // ignore storage quota errors
    }
  }

  function getLastPlayerId() {
    try {
      return (global.localStorage.getItem(LAST_PLAYER_ID_KEY) || "").trim();
    } catch {
      return "";
    }
  }

  function refreshHistoryButton() {
    const btn = byId("playerHistoryBtn");
    if (!btn) return;
    const saved = getLastPlayerId();
    btn.hidden = !saved;
    if (saved) {
      btn.title = "Remplir avec ton dernier ID (" + saved + ")";
    }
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
    setSummaryValue("sumGame", "Free Fire — Diamants", "Free Fire — Diamants");
    setSummaryValue(
      "sumPackage",
      selectedPack ? selectedPack.title + " (" + selectedPack.breakdown + ")" : "",
      "À choisir"
    );
    setSummaryValue(
      "sumPrice",
      selectedPack ? formatGds(selectedPack.priceGds) : "",
      "—"
    );

    const playerVal = byId("player") ? byId("player").value.trim() : "";
    setSummaryValue(
      "sumPlayer",
      playerVal ? playerVal + (isPlayerVerified ? " ✓" : "") : "",
      "Non renseigné"
    );
    setSummaryValue("sumContact", byId("contact") ? byId("contact").value : "", "+509 ...");
    setSummaryValue("sumNote", byId("topupNote") ? byId("topupNote").value : "", "Aucune note");

    const checkoutLabel = byId("checkoutPackLabel");
    const checkoutPrice = byId("checkoutPackPrice");
    if (checkoutLabel) {
      checkoutLabel.textContent = selectedPack
        ? "Free Fire • " + selectedPack.title + " (" + selectedPack.breakdown + ")"
        : "Choisis un montant";
    }
    if (checkoutPrice) {
      checkoutPrice.textContent = selectedPack ? formatGds(selectedPack.priceGds) : "— GDS";
    }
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

    const playerInput = byId("player");
    const uidCheck = validatePlayerIdFormat(playerInput ? playerInput.value : "");
    if (!uidCheck.ok) {
      setFieldError("player", uidCheck.message);
      firstInvalid = firstInvalid || playerInput;
    } else {
      setFieldError("player", "");
      if (playerInput) playerInput.value = uidCheck.uid;
    }

    if (!selectedPack) {
      setFieldError("package", "Sélectionne un pack de diamants Free Fire ci-dessus.");
      const grid = byId("diamondPacksGrid");
      if (!firstInvalid && grid) {
        grid.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      firstInvalid = firstInvalid || grid;
    } else {
      setFieldError("package", "");
    }

    const contactInput = byId("contact");
    const contactVal = contactInput ? contactInput.value.trim() : "";
    const digits = contactVal.replace(/\D/g, "");
    if (digits.length < 8) {
      setFieldError("contact", "Saisis un numéro Téléphone / WhatsApp valide (ex. +509 ...).");
      firstInvalid = firstInvalid || contactInput;
    } else {
      setFieldError("contact", "");
    }

    if (firstInvalid) {
      if (typeof firstInvalid.focus === "function") {
        firstInvalid.focus();
      }
      return false;
    }
    return true;
  }

  function buildCopyableText(order) {
    const lines = [
      "AYZENO — Commande Free Fire Diamants",
      "Référence : " + order.reference,
      "Service : " + order.game + " (Diamants)",
      "Pack & Prix : " + order.package,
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
      ? "Commande Free Fire enregistrée dans Supabase !"
      : "Commande enregistrée sur cet appareil";

    const ref = document.createElement("span");
    ref.className = "ref-badge";
    ref.textContent = order.reference;

    top.appendChild(heading);
    top.appendChild(ref);

    const detail = document.createElement("p");
    detail.style.margin = "0";
    detail.textContent =
      order.game +
      " — " +
      order.package +
      " • ID joueur " +
      order.player +
      ". Notre équipe te contacte rapidement sur " +
      order.contact +
      " pour finaliser la recharge." +
      (result.mode === "error" ? " (Sauvegardée localement : échec d'envoi Supabase.)" : "");

    const actions = document.createElement("div");
    actions.className = "confirmation-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn btn-secondary btn-sm";
    copyBtn.textContent = "Copier le récapitulatif";
    copyBtn.addEventListener("click", function () {
      copyToClipboard(lastOrderSummaryText)
        .then(function () {
          copyBtn.textContent = "Récapitulatif copié ✓";
          if (global.AYZENO.views && global.AYZENO.views.showToast) {
            global.AYZENO.views.showToast("Récapitulatif " + order.reference + " copié.", true);
          }
          setTimeout(function () {
            copyBtn.textContent = "Copier le récapitulatif";
          }, 2200);
        })
        .catch(function () {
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
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function selectGame() {
    const gameInput = byId("game");
    if (gameInput) gameInput.value = "Free Fire";
    updateSummary();
  }

  function init() {
    const form = byId("topupForm");
    if (!form) return;

    renderDiamondPacks();
    refreshHistoryButton();

    const verifyBtn = byId("verifyPlayerBtn");
    if (verifyBtn) {
      verifyBtn.addEventListener("click", handleVerifyPlayerId);
    }

    const helpBtn = byId("playerHelpBtn");
    const helpTip = byId("playerHelpTip");
    if (helpBtn && helpTip) {
      helpBtn.addEventListener("click", function () {
        const nextOpen = helpTip.hidden;
        helpTip.hidden = !nextOpen;
        helpBtn.setAttribute("aria-expanded", nextOpen ? "true" : "false");
      });
    }

    const historyBtn = byId("playerHistoryBtn");
    if (historyBtn) {
      historyBtn.addEventListener("click", function () {
        const saved = getLastPlayerId();
        const playerInput = byId("player");
        if (saved && playerInput) {
          playerInput.value = saved;
          handleVerifyPlayerId();
        }
      });
    }

    const playerInput = byId("player");
    if (playerInput) {
      playerInput.addEventListener("input", function () {
        isPlayerVerified = false;
        setFieldError("player", "");
        setVerifyFeedback("", "");
        updateSummary();
      });
    }

    ["contact", "topupNote"].forEach(function (id) {
      const el = byId(id);
      if (!el) return;
      el.addEventListener("input", function () {
        setFieldError(id, "");
        updateSummary();
      });
    });

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!validateForm()) return;

      const submitBtn = byId("topupSubmitBtn");
      const labelSpan = submitBtn ? submitBtn.querySelector("span") : null;
      const originalLabel = labelSpan ? labelSpan.textContent : "Commander maintenant";
      if (submitBtn) submitBtn.disabled = true;
      if (labelSpan) labelSpan.textContent = "Enregistrement en cours...";

      try {
        const uid = byId("player").value.trim();
        saveLastPlayerId(uid);

        const pkgText =
          selectedPack.title +
          " (" +
          selectedPack.breakdown +
          ") — " +
          formatGds(selectedPack.priceGds);

        const result = await global.AYZENO.storage.submitOrder({
          type: "Gaming Top-Up",
          service_type: "gaming_topup",
          game: "Free Fire",
          package: pkgText,
          priceGds: selectedPack.priceGds,
          diamonds: selectedPack.totalDiamonds,
          player: uid,
          contact: byId("contact").value.trim(),
          note: byId("topupNote").value.trim(),
        });

        renderConfirmation(result);
        form.reset();
        const gameInput = byId("game");
        if (gameInput) gameInput.value = "Free Fire";
        isPlayerVerified = false;
        setVerifyFeedback("", "");
        selectPack(null);

        if (global.AYZENO.views) {
          global.AYZENO.views.updateOrderBadges();
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (labelSpan) labelSpan.textContent = originalLabel;
      }
    });

    updateSummary();
    updateSyncBadge();
  }

  global.AYZENO = global.AYZENO || {};
  global.AYZENO.topup = {
    init,
    selectGame,
    updateSummary,
    packs: FREE_FIRE_PACKS,
  };
})(window);
