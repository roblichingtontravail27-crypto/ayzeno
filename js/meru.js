/**
 * AYZENO — Module Carte de Débit Meru (2 parties : Création 2 000 GDS & Recharge GDS)
 * - Onglet 1 : Demande de création de carte Meru (prix du service fixe : 2 000 GDS)
 * - Onglet 2 : Recharge de carte Meru (Option B : montant libre en Gourdes, min. 500 GDS)
 * - Aperçu 3D interactif de la carte Meru (zéro donnée bancaire sensible)
 * - Paiement MonCash Business API (prêt dès configuration des clés) ou Commande rapide WhatsApp
 * - Synchronisation Supabase / localStorage + suivi dans Mon compte & Tableau Admin
 */
(function (global) {
  "use strict";

  const CREATE_SERVICE_PRICE_GDS = 2000;
  const RECHARGE_MIN_USD = 4;
  const RECHARGE_MAX_USD = 2000;
  const RECHARGE_BASE_RATE = 139.5;
  const RECHARGE_FEE_RATE = 0.23; // 23 % frais Meru (identique à la capture : 5 USD -> 858 GDS)
  const RECHARGE_MIN_GDS = Math.ceil(RECHARGE_MIN_USD * RECHARGE_BASE_RATE * (1 + RECHARGE_FEE_RATE)); // 687 GDS
  const RECHARGE_MAX_GDS = 500000;
  const PENDING_MONCASH_KEY = "ayzenoPendingMonCashRef";
  const PENDING_SERVICE_KEY = "ayzenoPendingMonCashService";

  let activeTab = "create";
  let createPaymentMethod = "moncash";
  let rechargePaymentMethod = "moncash";
  let moncashStatus = { checked: false, configured: false, mode: "sandbox" };
  let lastCalc = { valid: false, usd: 0, baseGds: 0, feeGds: 0, totalGds: 0 };

  function byId(id) {
    return document.getElementById(id);
  }

  function formatGds(amount) {
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
      return "— GDS";
    }
    return Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " GDS";
  }

  function formatGdsExact(amount) {
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
      return "—";
    }
    const rounded = Math.round(amount * 100) / 100;
    const parts = rounded.toFixed(rounded % 1 === 0 ? 0 : 2).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return parts.join(".") + " GDS";
  }

  function formatUsd(amount) {
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0) {
      return "—";
    }
    return "$" + amount.toFixed(2) + " USD";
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

  function updateSyncBadge() {
    const badge = byId("meruSyncBadge");
    if (!badge || !global.AYZENO || !global.AYZENO.storage) return;
    const cloud = global.AYZENO.storage.isSupabaseConfigured();
    badge.textContent = cloud ? "Supabase connecté" : "Mode local prêt Supabase";
    badge.classList.toggle("is-cloud", cloud);
  }

  function computeFromUsd(usdVal) {
    if (!Number.isFinite(usdVal) || usdVal <= 0) {
      return { valid: false, usd: 0, baseGds: 0, feeGds: 0, totalGds: 0 };
    }
    const usd = Math.round(usdVal * 100) / 100;
    const baseGds = Math.round(usd * RECHARGE_BASE_RATE * 100) / 100;
    const totalGds = Math.ceil(baseGds * (1 + RECHARGE_FEE_RATE));
    const feeGds = Math.round((totalGds - baseGds) * 100) / 100;
    return {
      valid: usd >= RECHARGE_MIN_USD && usd <= RECHARGE_MAX_USD && totalGds <= RECHARGE_MAX_GDS,
      usd: usd,
      baseGds: baseGds,
      feeGds: feeGds,
      totalGds: totalGds,
    };
  }

  function computeFromGds(gdsVal) {
    if (!Number.isFinite(gdsVal) || gdsVal <= 0) {
      return { valid: false, usd: 0, baseGds: 0, feeGds: 0, totalGds: 0 };
    }
    const totalGds = Math.round(gdsVal);
    const usd = Math.floor((totalGds / (RECHARGE_BASE_RATE * (1 + RECHARGE_FEE_RATE))) * 100) / 100;
    const baseGds = Math.round(usd * RECHARGE_BASE_RATE * 100) / 100;
    const feeGds = Math.round((totalGds - baseGds) * 100) / 100;
    return {
      valid: usd >= RECHARGE_MIN_USD && usd <= RECHARGE_MAX_USD && totalGds >= RECHARGE_MIN_GDS && totalGds <= RECHARGE_MAX_GDS,
      usd: usd,
      baseGds: baseGds,
      feeGds: feeGds,
      totalGds: totalGds,
    };
  }

  function renderRechargeCalculator(calc) {
    lastCalc = calc;
    const recvEl = byId("meruCalcReceive");
    const rateEl = byId("meruCalcRate");
    const baseEl = byId("meruCalcBase");
    const feeEl = byId("meruCalcFee");
    const totalEl = byId("meruCalcTotal");
    const priceEl = byId("meruRechargePriceDisplay");
    const labelEl = byId("meruRechargeLabel");

    const hasValues = calc && calc.usd > 0 && calc.totalGds > 0;

    if (rateEl) rateEl.textContent = "1 USD = " + RECHARGE_BASE_RATE + " GDS";
    if (recvEl) recvEl.textContent = hasValues ? formatUsd(calc.usd) : "—";
    if (baseEl) baseEl.textContent = hasValues ? formatGdsExact(calc.baseGds) : "—";
    if (feeEl) feeEl.textContent = hasValues ? formatGdsExact(calc.feeGds) : "—";
    if (totalEl) totalEl.textContent = hasValues ? formatGds(calc.totalGds) : "—";

    if (priceEl) {
      priceEl.textContent = hasValues ? formatGds(calc.totalGds) : "— GDS";
    }
    if (labelEl) {
      labelEl.textContent =
        hasValues && calc.valid
          ? "Recharge Meru • " + formatUsd(calc.usd)
          : "Recharge Meru (min. " + RECHARGE_MIN_USD + " USD / " + RECHARGE_MIN_GDS + " GDS)";
    }
  }

  function syncFromUsdInput() {
    const usdInput = byId("meruRechargeUsd");
    const gdsInput = byId("meruRechargeAmount");
    if (!usdInput) return;
    const raw = usdInput.value.trim();
    if (!raw) {
      if (gdsInput) gdsInput.value = "";
      renderRechargeCalculator({ valid: false, usd: 0, baseGds: 0, feeGds: 0, totalGds: 0 });
      updateCardPreview();
      return;
    }
    const calc = computeFromUsd(Number(raw));
    if (gdsInput) {
      gdsInput.value = calc.totalGds > 0 ? String(calc.totalGds) : "";
    }
    renderRechargeCalculator(calc);
    updateCardPreview();
  }

  function syncFromGdsInput() {
    const usdInput = byId("meruRechargeUsd");
    const gdsInput = byId("meruRechargeAmount");
    if (!gdsInput) return;
    const raw = gdsInput.value.trim();
    if (!raw) {
      if (usdInput) usdInput.value = "";
      renderRechargeCalculator({ valid: false, usd: 0, baseGds: 0, feeGds: 0, totalGds: 0 });
      updateCardPreview();
      return;
    }
    const calc = computeFromGds(Number(raw));
    if (usdInput) {
      usdInput.value = calc.usd > 0 ? String(calc.usd) : "";
    }
    renderRechargeCalculator(calc);
    updateCardPreview();
  }

  function updateCardPreview() {
    const tagEl = byId("cardPreviewTag");
    const nameEl = byId("cardPreviewName");
    const countryEl = byId("cardPreviewCountry");
    const purposeEl = byId("cardPreviewPurpose");

    if (activeTab === "recharge") {
      const rName = byId("meruRechargeName") ? byId("meruRechargeName").value.trim() : "";
      const rAccount = byId("meruRechargeAccount") ? byId("meruRechargeAccount").value.trim() : "";
      if (tagEl) tagEl.textContent = "AYZENO • RECHARGE MERU";
      if (nameEl) {
        nameEl.textContent = (rName || rAccount || "VOTRE COMPTE").toUpperCase();
      }
      if (countryEl) {
        countryEl.textContent = lastCalc.usd > 0 ? "$" + lastCalc.usd.toFixed(2) + " USD" : "MIN. 4 USD";
      }
      if (purposeEl) {
        purposeEl.textContent = lastCalc.totalGds > 0 ? formatGds(lastCalc.totalGds) : "RECHARGE MERU";
      }
      return;
    }

    const fullName = byId("fullName") ? byId("fullName").value.trim() : "";
    const country = byId("country") ? byId("country").value.trim() : "";
    const purpose = byId("cardPurpose") ? byId("cardPurpose").value.trim() : "";

    if (tagEl) tagEl.textContent = "AYZENO • CRÉATION 2 000 GDS";
    if (nameEl) nameEl.textContent = fullName ? fullName.toUpperCase() : "VOTRE NOM";
    if (countryEl) countryEl.textContent = country ? country.toUpperCase() : "HAÏTI";
    if (purposeEl) purposeEl.textContent = purpose ? purpose.toUpperCase() : "DEBIT CARD";
  }

  function updateRechargePriceDisplay() {
    renderRechargeCalculator(lastCalc);
  }

  function updatePaymentButtons() {
    const createBtn = byId("meruSubmitBtn");
    const createSpan = createBtn ? createBtn.querySelector("span") : null;
    if (createBtn && !createBtn.disabled) {
      const isMc = createPaymentMethod === "moncash";
      createBtn.classList.toggle("is-moncash", isMc);
      if (createSpan) {
        createSpan.textContent = isMc
          ? "Payer 2 000 GDS avec MonCash"
          : "Envoyer ma demande (2 000 GDS)";
      }
    }

    const rechargeBtn = byId("meruRechargeSubmitBtn");
    const rechargeSpan = rechargeBtn ? rechargeBtn.querySelector("span") : null;
    if (rechargeBtn && !rechargeBtn.disabled) {
      const isMc = rechargePaymentMethod === "moncash";
      rechargeBtn.classList.toggle("is-moncash", isMc);
      if (rechargeSpan) {
        rechargeSpan.textContent = isMc
          ? "Payer la recharge avec MonCash"
          : "Envoyer la demande de recharge";
      }
    }
  }

  function switchTab(tabName) {
    activeTab = tabName === "recharge" ? "recharge" : "create";

    const createPanel = byId("meruCreatePanel");
    const rechargePanel = byId("meruRechargePanel");
    if (createPanel) createPanel.hidden = activeTab !== "create";
    if (rechargePanel) rechargePanel.hidden = activeTab !== "recharge";

    document.querySelectorAll("#meruModeTabs [data-meru-tab]").forEach(function (btn) {
      const isMatch = btn.dataset.meruTab === activeTab;
      btn.classList.toggle("is-active", isMatch);
      btn.setAttribute("aria-selected", isMatch ? "true" : "false");
    });

    updateCardPreview();
  }

  function selectPaymentMethod(scope, method) {
    const safeMethod = method === "manuel" ? "manuel" : "moncash";
    if (scope === "recharge") {
      rechargePaymentMethod = safeMethod;
      const hidden = byId("meruRechargePaymentMethod");
      if (hidden) hidden.value = safeMethod;
    } else {
      createPaymentMethod = safeMethod;
      const hidden = byId("meruCreatePaymentMethod");
      if (hidden) hidden.value = safeMethod;
    }

    const groupSelector =
      scope === "recharge" ? "#meruRechargePaymentGroup" : "#meruCreatePaymentGroup";
    document.querySelectorAll(groupSelector + " [data-meru-pay]").forEach(function (card) {
      const match = card.dataset.meruPay === safeMethod;
      card.classList.toggle("is-selected", match);
      card.setAttribute("aria-checked", match ? "true" : "false");
    });

    updatePaymentButtons();
  }

  async function refreshMonCashStatus() {
    try {
      const response = await global.fetch("/api/moncash-create-payment", {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      if (!response.ok) return;
      const data = await response.json();
      moncashStatus = {
        checked: true,
        configured: Boolean(data && data.configured),
        mode: data && data.mode === "live" ? "live" : "sandbox",
      };
    } catch {
      moncashStatus = { checked: true, configured: false, mode: "sandbox" };
    }

    document.querySelectorAll("[data-meru-mc-badge]").forEach(function (badge) {
      badge.classList.remove("is-live", "is-sandbox");
      if (moncashStatus.configured && moncashStatus.mode === "live") {
        badge.textContent = "Paiement direct actif ✓";
        badge.classList.add("is-live");
      } else if (moncashStatus.configured) {
        badge.textContent = "Mode test Sandbox actif";
        badge.classList.add("is-sandbox");
      } else {
        badge.textContent = "API prête à activer";
      }
    });
  }

  async function startMonCashPayment(reference, packId, amountGds) {
    const response = await global.fetch("/api/moncash-create-payment", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        reference: reference,
        packId: packId,
        amountGds: amountGds,
      }),
    });

    const data = await response.json().catch(function () {
      return null;
    });

    return {
      status: response.status,
      ok: Boolean(response.ok && data && data.ok),
      data: data || {},
    };
  }

  function showMeruReturnBanner(type, text) {
    const banner = byId("meruMoncashReturnBanner");
    if (!banner) return;
    banner.classList.remove("is-paid", "is-warn");
    if (type === "paid") banner.classList.add("is-paid");
    if (type === "warn") banner.classList.add("is-warn");
    banner.textContent = text;
    banner.hidden = false;
  }

  async function checkMeruMonCashReturnUrl() {
    const params = new URLSearchParams(global.location.search || "");
    const transactionId = (
      params.get("transactionId") ||
      params.get("transaction_id") ||
      ""
    ).trim();
    const orderId = (params.get("orderId") || params.get("reference") || "").trim();
    const isReturn = Boolean(transactionId || params.get("moncash_return"));

    if (!isReturn) return;

    let pendingRef = orderId;
    let pendingService = "";
    try {
      if (!pendingRef) pendingRef = global.sessionStorage.getItem(PENDING_MONCASH_KEY) || "";
      pendingService = global.sessionStorage.getItem(PENDING_SERVICE_KEY) || "";
    } catch {
      // ignore
    }

    if (pendingService !== "meru" && !/^AYZ-MRU-/i.test(pendingRef)) {
      return;
    }

    if (global.AYZENO && global.AYZENO.router && global.AYZENO.router.navigate) {
      global.AYZENO.router.navigate("meru");
    } else if (global.location.hash !== "#meru") {
      global.location.hash = "#meru";
    }

    showMeruReturnBanner("loading", "Vérification de ton paiement MonCash Meru en cours...");

    try {
      const qs = new URLSearchParams();
      if (transactionId) qs.set("transactionId", transactionId);
      if (pendingRef) qs.set("orderId", pendingRef);

      const response = await global.fetch("/api/moncash-verify?" + qs.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      const data = await response.json().catch(function () {
        return null;
      });

      if (response.ok && data && data.paid) {
        const ref = data.reference || pendingRef || "ta demande Meru";
        const tx = data.transactionId || transactionId || "";
        if (ref && global.AYZENO.storage && global.AYZENO.storage.updateOrderByReference) {
          global.AYZENO.storage.updateOrderByReference(ref, {
            paymentMethod: "moncash",
            paymentStatus: "paye",
            moncashTxId: tx,
            status: "Payé via MonCash ✓ (en cours de traitement)",
          });
        }
        try {
          global.sessionStorage.removeItem(PENDING_MONCASH_KEY);
          global.sessionStorage.removeItem(PENDING_SERVICE_KEY);
        } catch {
          // ignore
        }
        showMeruReturnBanner(
          "paid",
          "✓ Paiement MonCash confirmé ! Dossier Meru " +
            ref +
            (tx ? " • Transaction MonCash #" + tx : "") +
            (data.amountGds ? " (" + formatGds(data.amountGds) + ")" : "") +
            ". Notre équipe traite ta demande."
        );
        if (global.AYZENO.views && global.AYZENO.views.renderOrders) {
          global.AYZENO.views.renderOrders();
        }
      } else {
        showMeruReturnBanner(
          "warn",
          (data && (data.message || data.error)) ||
            "Le paiement MonCash n’a pas encore été confirmé. Consulte ta demande dans Mon compte ou contacte le support AYZENO."
        );
      }
    } catch {
      showMeruReturnBanner(
        "warn",
        "Impossible de joindre le serveur de vérification MonCash pour le moment. Ta demande reste enregistrée dans Mon compte."
      );
    } finally {
      if (global.history && global.history.replaceState) {
        global.history.replaceState({}, "", global.location.pathname + "#meru");
      }
    }
  }

  function initCardTilt() {
    const card = byId("meruCardVisual");
    if (!card) return;
    if (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    card.addEventListener("mousemove", function (event) {
      const rect = card.getBoundingClientRect();
      const px = (event.clientX - rect.left) / rect.width;
      const py = (event.clientY - rect.top) / rect.height;
      const rotateY = (px - 0.5) * 10;
      const rotateX = (0.5 - py) * 8;

      card.style.setProperty("--glare-x", Math.round(px * 100) + "%");
      card.style.setProperty("--glare-y", Math.round(py * 100) + "%");
      card.style.transform =
        "perspective(900px) rotateX(" +
        rotateX.toFixed(2) +
        "deg) rotateY(" +
        rotateY.toFixed(2) +
        "deg)";
    });

    card.addEventListener("mouseleave", function () {
      card.style.transform = "";
      card.style.setProperty("--glare-x", "78%");
      card.style.setProperty("--glare-y", "22%");
    });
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
    if (fieldId === "consent") {
      const consentLabel = byId("consentLabel");
      if (consentLabel) {
        consentLabel.classList.toggle("is-invalid", Boolean(message));
      }
    }
    if (errorEl) {
      errorEl.textContent = message || "";
      errorEl.hidden = !message;
    }
  }

  function validateCreateForm() {
    let firstInvalid = null;

    function mark(fieldId, msg) {
      setFieldError(fieldId, msg);
      if (msg && !firstInvalid) {
        firstInvalid = byId(fieldId);
      }
    }

    const fullName = byId("fullName").value.trim();
    mark("fullName", fullName.length >= 3 ? "" : "Saisis ton nom complet (minimum 3 caractères).");

    const phone = byId("meruPhone").value.trim();
    const digits = phone.replace(/\D/g, "");
    mark(
      "meruPhone",
      digits.length >= 8 ? "" : "Saisis un numéro Téléphone / WhatsApp valide (ex. +509 ...)."
    );

    const email = byId("email").value.trim();
    const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
    mark("email", emailValid ? "" : "Saisis une adresse e-mail valide.");

    const country = byId("country").value.trim();
    mark("country", country.length >= 2 ? "" : "Indique ton pays de résidence.");

    const purpose = byId("cardPurpose").value.trim();
    mark("cardPurpose", purpose ? "" : "Choisis l’utilisation prévue de la carte.");

    const consent = byId("consent").checked;
    mark(
      "consent",
      consent ? "" : "Tu dois confirmer ton accord pour envoyer cette demande."
    );

    if (firstInvalid) {
      firstInvalid.focus();
      return false;
    }
    return true;
  }

  function validateRechargeForm() {
    let firstInvalid = null;

    function mark(fieldId, msg) {
      setFieldError(fieldId, msg);
      if (msg && !firstInvalid) {
        firstInvalid = byId(fieldId);
      }
    }

    const account = byId("meruRechargeAccount").value.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(account);
    const isTag = /^[$@][A-Za-z0-9._-]{2,32}$/.test(account);
    mark(
      "meruRechargeAccount",
      isEmail || isTag
        ? ""
        : "Saisis une adresse e-mail valide ou un tag Meru (ex. nom@email.com ou $montag)."
    );

    const usdValid =
      lastCalc.valid &&
      lastCalc.usd >= RECHARGE_MIN_USD &&
      lastCalc.usd <= RECHARGE_MAX_USD;
    mark(
      "meruRechargeUsd",
      usdValid
        ? ""
        : "Le montant minimum de recharge est de " +
            RECHARGE_MIN_USD +
            " USD (soit " +
            RECHARGE_MIN_GDS +
            " GDS)."
    );
    setFieldError("meruRechargeAmount", "");

    const name = byId("meruRechargeName").value.trim();
    mark(
      "meruRechargeName",
      name.length >= 3 ? "" : "Saisis le nom du titulaire (minimum 3 caractères)."
    );

    const phone = byId("meruRechargePhone").value.trim();
    const digits = phone.replace(/\D/g, "");
    mark(
      "meruRechargePhone",
      digits.length >= 8 ? "" : "Saisis un numéro Téléphone / WhatsApp valide (ex. +509 ...)."
    );

    if (firstInvalid) {
      firstInvalid.focus();
      return false;
    }
    return true;
  }

  function buildCopyableText(order) {
    const isRecharge = order.meruAction === "recharge";
    const lines = [
      isRecharge ? "AYZENO — Recharge de Carte Meru" : "AYZENO — Création de Carte de Débit Meru",
      "Référence : " + order.reference,
      "Service : " + (order.package || order.type),
      "Nom du titulaire : " + order.name,
      "Téléphone / WhatsApp : " + order.phone,
      "E-mail / Compte Meru : " + order.email,
    ];
    if (!isRecharge && order.country) lines.push("Pays : " + order.country);
    if (!isRecharge && order.purpose) lines.push("Utilisation prévue : " + order.purpose);
    if (order.priceGds) lines.push("Montant : " + formatGds(order.priceGds));
    lines.push(
      "Paiement : " +
        (order.paymentMethod === "moncash" ? "MonCash (Digicel)" : "Commande rapide (WhatsApp)")
    );
    if (order.note) lines.push("Note : " + order.note);
    lines.push("Date : " + order.date);
    return lines.join("\n");
  }

  function renderConfirmation(boxId, result, moncashInfo) {
    const box = byId(boxId);
    if (!box) return;

    const order = result.order;
    const mc = moncashInfo || null;
    const summaryText = buildCopyableText(order);

    box.textContent = "";

    const wrap = document.createElement("div");
    wrap.className = "confirmation-card";

    const top = document.createElement("div");
    top.className = "confirmation-top";

    const heading = document.createElement("strong");
    if (mc && mc.notConfigured) {
      heading.textContent = "Demande Meru enregistrée — Paiement MonCash à confirmer";
    } else if (mc && mc.error) {
      heading.textContent = "Demande Meru enregistrée — Redirection MonCash à réessayer";
    } else {
      heading.textContent = result.synced
        ? "Demande Meru enregistrée dans Supabase !"
        : "Demande Meru enregistrée sur cet appareil";
    }

    const ref = document.createElement("span");
    ref.className = "ref-badge";
    ref.textContent = order.reference;

    top.appendChild(heading);
    top.appendChild(ref);

    const detail = document.createElement("p");
    detail.style.margin = "0";
    const serviceDesc = order.package || order.type;
    if (mc && mc.notConfigured) {
      detail.textContent =
        serviceDesc +
        " pour " +
        order.name +
        ". Le paiement automatique MonCash Business sera actif dès que les clés API Digicel seront ajoutées dans Vercel. Ta demande est bien enregistrée et notre équipe te contacte au " +
        order.phone +
        " pour finaliser par MonCash.";
    } else if (mc && mc.error) {
      detail.textContent =
        serviceDesc +
        " pour " +
        order.name +
        ". Ta demande est sauvegardée, mais la passerelle MonCash n’a pas répondu (" +
        mc.error +
        "). Tu peux réessayer ou finaliser avec notre équipe au " +
        order.phone +
        ".";
    } else {
      detail.textContent =
        serviceDesc +
        " — Merci " +
        order.name +
        ". Notre équipe te contacte rapidement au " +
        order.phone +
        " pour finaliser ton dossier." +
        (result.mode === "error" ? " (Copie conservée localement : échec d'envoi Supabase.)" : "");
    }

    const actions = document.createElement("div");
    actions.className = "confirmation-actions";

    if (mc && mc.error && mc.packId) {
      const retryBtn = document.createElement("button");
      retryBtn.type = "button";
      retryBtn.className = "btn btn-primary btn-sm";
      retryBtn.textContent = "Réessayer MonCash";
      retryBtn.addEventListener("click", async function () {
        retryBtn.disabled = true;
        retryBtn.textContent = "Connexion MonCash...";
        const retryRes = await startMonCashPayment(order.reference, mc.packId, mc.amountGds);
        if (retryRes.ok && retryRes.data.redirectUrl) {
          try {
            global.sessionStorage.setItem(PENDING_MONCASH_KEY, order.reference);
            global.sessionStorage.setItem(PENDING_SERVICE_KEY, "meru");
          } catch {
            // ignore
          }
          global.location.assign(retryRes.data.redirectUrl);
          return;
        }
        retryBtn.disabled = false;
        retryBtn.textContent = "Réessayer MonCash";
      });
      actions.appendChild(retryBtn);
    }

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn btn-secondary btn-sm";
    copyBtn.textContent = "Copier le récapitulatif";
    copyBtn.addEventListener("click", function () {
      copyToClipboard(summaryText)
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

  async function processMonCashOrConfirm({
    boxId,
    result,
    isMonCash,
    packId,
    amountGds,
    labelSpan,
  }) {
    let moncashInfo = null;
    if (isMonCash) {
      if (labelSpan) labelSpan.textContent = "Connexion à MonCash...";
      try {
        const mcRes = await startMonCashPayment(result.order.reference, packId, amountGds);
        if (mcRes.ok && mcRes.data && mcRes.data.redirectUrl) {
          try {
            global.sessionStorage.setItem(PENDING_MONCASH_KEY, result.order.reference);
            global.sessionStorage.setItem(PENDING_SERVICE_KEY, "meru");
          } catch {
            // ignore
          }
          if (global.AYZENO.views && global.AYZENO.views.showToast) {
            global.AYZENO.views.showToast("Redirection vers MonCash Digicel...", true);
          }
          global.location.assign(mcRes.data.redirectUrl);
          return true;
        }
        if (mcRes.data && mcRes.data.code === "MONCASH_NOT_CONFIGURED") {
          moncashInfo = { notConfigured: true };
        } else {
          moncashInfo = {
            error: (mcRes.data && (mcRes.data.error || mcRes.data.message)) || "Erreur MonCash",
            packId: packId,
            amountGds: amountGds,
          };
        }
      } catch {
        moncashInfo = {
          error: "Connexion réseau interrompue",
          packId: packId,
          amountGds: amountGds,
        };
      }
    }

    renderConfirmation(boxId, result, moncashInfo);
    return false;
  }

  function init() {
    document.querySelectorAll("#meruModeTabs [data-meru-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.dataset.meruTab);
      });
    });

    document.querySelectorAll("[data-meru-pay]").forEach(function (card) {
      card.addEventListener("click", function () {
        selectPaymentMethod(card.dataset.meruScope || "create", card.dataset.meruPay);
      });
    });

    const createForm = byId("meruForm");
    if (createForm) {
      ["fullName", "meruPhone", "email", "country", "meruNote"].forEach(function (id) {
        const el = byId(id);
        if (!el) return;
        el.addEventListener("input", function () {
          setFieldError(id, "");
          updateCardPreview();
        });
      });

      const purposeSelect = byId("cardPurpose");
      if (purposeSelect) {
        purposeSelect.addEventListener("change", function () {
          setFieldError("cardPurpose", "");
          updateCardPreview();
        });
      }

      const consentBox = byId("consent");
      if (consentBox) {
        consentBox.addEventListener("change", function () {
          if (consentBox.checked) setFieldError("consent", "");
        });
      }

      createForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (!validateCreateForm()) return;

        const submitBtn = byId("meruSubmitBtn");
        const labelSpan = submitBtn ? submitBtn.querySelector("span") : null;
        const isMonCash = createPaymentMethod === "moncash";

        if (submitBtn) submitBtn.disabled = true;
        if (labelSpan) {
          labelSpan.textContent = isMonCash ? "Préparation MonCash..." : "Enregistrement...";
        }

        try {
          const result = await global.AYZENO.storage.submitOrder({
            type: "Création de carte Meru",
            service_type: "meru_card",
            meruAction: "create",
            package: "Création de carte Meru — " + formatGds(CREATE_SERVICE_PRICE_GDS),
            priceGds: CREATE_SERVICE_PRICE_GDS,
            paymentMethod: createPaymentMethod,
            paymentStatus: "en_attente",
            name: byId("fullName").value.trim(),
            phone: byId("meruPhone").value.trim(),
            email: byId("email").value.trim(),
            country: byId("country").value.trim(),
            purpose: byId("cardPurpose").value.trim(),
            note: byId("meruNote") ? byId("meruNote").value.trim() : "",
            consent: byId("consent").checked,
          });

          const redirected = await processMonCashOrConfirm({
            boxId: "meruSuccess",
            result: result,
            isMonCash: isMonCash,
            packId: "meru-create",
            amountGds: CREATE_SERVICE_PRICE_GDS,
            labelSpan: labelSpan,
          });
          if (redirected) return;

          createForm.reset();
          byId("country").value = "Haïti";
          selectPaymentMethod("create", createPaymentMethod);
          updateCardPreview();
          if (global.AYZENO.views) global.AYZENO.views.updateOrderBadges();
        } finally {
          if (submitBtn) submitBtn.disabled = false;
          updatePaymentButtons();
        }
      });
    }

    const rechargeForm = byId("meruRechargeForm");
    if (rechargeForm) {
      const usdInput = byId("meruRechargeUsd");
      if (usdInput) {
        usdInput.addEventListener("input", function () {
          setFieldError("meruRechargeUsd", "");
          setFieldError("meruRechargeAmount", "");
          syncFromUsdInput();
        });
      }

      const gdsInput = byId("meruRechargeAmount");
      if (gdsInput) {
        gdsInput.addEventListener("input", function () {
          setFieldError("meruRechargeUsd", "");
          setFieldError("meruRechargeAmount", "");
          syncFromGdsInput();
        });
      }

      ["meruRechargeName", "meruRechargeAccount", "meruRechargePhone", "meruRechargeNote"].forEach(
        function (id) {
          const el = byId(id);
          if (!el) return;
          el.addEventListener("input", function () {
            setFieldError(id, "");
            updateCardPreview();
          });
        }
      );

      rechargeForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        if (!validateRechargeForm()) return;

        const submitBtn = byId("meruRechargeSubmitBtn");
        const labelSpan = submitBtn ? submitBtn.querySelector("span") : null;
        const isMonCash = rechargePaymentMethod === "moncash";
        const calcSnap = Object.assign({}, lastCalc);

        if (submitBtn) submitBtn.disabled = true;
        if (labelSpan) {
          labelSpan.textContent = isMonCash ? "Préparation MonCash..." : "Enregistrement...";
        }

        try {
          const rawNote = byId("meruRechargeNote") ? byId("meruRechargeNote").value.trim() : "";
          const calcNote =
            "Reçu Meru : " +
            formatUsd(calcSnap.usd) +
            " • Taux 1 USD = " +
            RECHARGE_BASE_RATE +
            " GDS • Frais 23% : " +
            formatGdsExact(calcSnap.feeGds) +
            " • Total : " +
            formatGds(calcSnap.totalGds) +
            (rawNote ? " | " + rawNote : "");

          const result = await global.AYZENO.storage.submitOrder({
            type: "Recharge carte Meru",
            service_type: "meru_card",
            meruAction: "recharge",
            package:
              "Recharge Meru — " +
              formatUsd(calcSnap.usd) +
              " (Total " +
              formatGds(calcSnap.totalGds) +
              ")",
            priceGds: calcSnap.totalGds,
            rechargeUsd: calcSnap.usd,
            paymentMethod: rechargePaymentMethod,
            paymentStatus: "en_attente",
            name: byId("meruRechargeName").value.trim(),
            phone: byId("meruRechargePhone").value.trim(),
            email: byId("meruRechargeAccount").value.trim(),
            country: "Haïti",
            purpose: "Recharge de carte Meru",
            note: calcNote,
            consent: true,
          });

          const redirected = await processMonCashOrConfirm({
            boxId: "meruRechargeSuccess",
            result: result,
            isMonCash: isMonCash,
            packId: "meru-recharge",
            amountGds: calcSnap.totalGds,
            labelSpan: labelSpan,
          });
          if (redirected) return;

          rechargeForm.reset();
          selectPaymentMethod("recharge", rechargePaymentMethod);
          renderRechargeCalculator({ valid: false, usd: 0, baseGds: 0, feeGds: 0, totalGds: 0 });
          updateCardPreview();
          if (global.AYZENO.views) global.AYZENO.views.updateOrderBadges();
        } finally {
          if (submitBtn) submitBtn.disabled = false;
          updatePaymentButtons();
        }
      });
    }

    initCardTilt();
    switchTab("create");
    selectPaymentMethod("create", "moncash");
    selectPaymentMethod("recharge", "moncash");
    updateRechargePriceDisplay();
    updateSyncBadge();
    refreshMonCashStatus();
    checkMeruMonCashReturnUrl();
  }

  global.AYZENO = global.AYZENO || {};
  global.AYZENO.meru = {
    init,
    switchTab,
    updateCardPreview,
  };
})(window);
