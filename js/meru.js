/**
 * AYZENO — Module Demande de Carte de Débit Meru (Étape 4)
 * Aperçu interactif en temps réel de la carte Meru (sans données sensibles),
 * validation inline complète, référence unique AYZ-MRU-..., copie du récapitulatif
 * et synchronisation Supabase / localStorage.
 */
(function (global) {
  "use strict";

  let lastMeruSummaryText = "";

  function byId(id) {
    return document.getElementById(id);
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

  function updateCardPreview() {
    const nameEl = byId("cardPreviewName");
    const countryEl = byId("cardPreviewCountry");
    const purposeEl = byId("cardPreviewPurpose");

    const fullName = byId("fullName") ? byId("fullName").value.trim() : "";
    const country = byId("country") ? byId("country").value.trim() : "";
    const purpose = byId("cardPurpose") ? byId("cardPurpose").value.trim() : "";

    if (nameEl) {
      nameEl.textContent = fullName ? fullName.toUpperCase() : "VOTRE NOM";
    }
    if (countryEl) {
      countryEl.textContent = country ? country.toUpperCase() : "HAÏTI";
    }
    if (purposeEl) {
      purposeEl.textContent = purpose ? purpose.toUpperCase() : "DEBIT CARD";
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
        "perspective(900px) rotateX(" + rotateX.toFixed(2) + "deg) rotateY(" + rotateY.toFixed(2) + "deg)";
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

  function validateForm() {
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
      consent ? "" : "Tu dois confirmer ton accord pour envoyer cette demande de contact."
    );

    if (firstInvalid) {
      firstInvalid.focus();
      return false;
    }
    return true;
  }

  function buildCopyableText(order) {
    const lines = [
      "AYZENO — Demande de Carte de Débit Meru",
      "Référence : " + order.reference,
      "Nom complet : " + order.name,
      "Téléphone / WhatsApp : " + order.phone,
      "E-mail : " + order.email,
      "Pays : " + order.country,
      "Utilisation prévue : " + order.purpose,
    ];
    if (order.note) {
      lines.push("Note : " + order.note);
    }
    lines.push("Date : " + order.date);
    return lines.join("\n");
  }

  function renderConfirmation(result) {
    const box = byId("meruSuccess");
    if (!box) return;

    const order = result.order;
    lastMeruSummaryText = buildCopyableText(order);

    box.textContent = "";

    const wrap = document.createElement("div");
    wrap.className = "confirmation-card";

    const top = document.createElement("div");
    top.className = "confirmation-top";

    const heading = document.createElement("strong");
    heading.textContent = result.synced
      ? "Demande Meru envoyée et enregistrée dans Supabase !"
      : "Demande Meru enregistrée sur cet appareil";

    const ref = document.createElement("span");
    ref.className = "ref-badge";
    ref.textContent = order.reference;

    top.appendChild(heading);
    top.appendChild(ref);

    const detail = document.createElement("p");
    detail.style.margin = "0";
    detail.textContent = result.synced
      ? "Merci " + order.name + ". Notre équipe te contactera au " + order.phone + " au sujet des étapes et conditions Meru."
      : "Demande enregistrée sur cet appareil. Pour le moment, elle n’a pas été transmise à Meru ni à un administrateur." +
        (result.mode === "error" ? " (Échec d’envoi Supabase, copie conservée localement.)" : "");

    const actions = document.createElement("div");
    actions.className = "confirmation-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn btn-secondary btn-sm";
    copyBtn.textContent = "Copier le récapitulatif";
    copyBtn.addEventListener("click", function () {
      copyToClipboard(lastMeruSummaryText)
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
  }

  function init() {
    const form = byId("meruForm");
    if (!form) return;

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
        if (consentBox.checked) {
          setFieldError("consent", "");
        }
      });
    }

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      if (!validateForm()) return;

      const submitBtn = byId("meruSubmitBtn");
      const originalLabel = submitBtn ? submitBtn.textContent : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Enregistrement en cours...";
      }

      try {
        const result = await global.AYZENO.storage.submitOrder({
          type: "Demande de carte Meru",
          service_type: "meru_card",
          name: byId("fullName").value.trim(),
          phone: byId("meruPhone").value.trim(),
          email: byId("email").value.trim(),
          country: byId("country").value.trim(),
          purpose: byId("cardPurpose").value.trim(),
          note: byId("meruNote") ? byId("meruNote").value.trim() : "",
          consent: byId("consent").checked,
        });

        renderConfirmation(result);
        form.reset();
        byId("country").value = "Haïti";
        updateCardPreview();
        if (global.AYZENO.views) {
          global.AYZENO.views.updateOrderBadges();
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalLabel || "Envoyer ma demande Meru";
        }
      }
    });

    initCardTilt();
    updateCardPreview();
    updateSyncBadge();
  }

  global.AYZENO = global.AYZENO || {};
  global.AYZENO.meru = {
    init,
    updateCardPreview,
  };
})(window);
