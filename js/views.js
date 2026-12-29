/**
 * AYZENO — Module Espace Client ("Mon compte / Mes demandes" — Étape 5)
 * Compteurs KPI, filtres par service, recherche instantanée, vérification de statut
 * par référence (Supabase RPC + repli local), modale de détails et modale de confirmation.
 */
(function (global) {
  "use strict";

  const state = {
    filter: "all",
    query: "",
    activeDetailRef: null,
    pendingConfirmAction: null,
    lastFocusedElement: null,
    toastTimer: null,
  };

  function byId(id) {
    return document.getElementById(id);
  }

  function showToast(message, isGood) {
    const toast = byId("ayzenoToast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.toggle("is-good", Boolean(isGood));
    toast.hidden = false;
    if (state.toastTimer) {
      global.clearTimeout(state.toastTimer);
    }
    state.toastTimer = global.setTimeout(function () {
      toast.hidden = true;
    }, 2600);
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

  function buildOrderCopyText(order) {
    const isMeru = order.service_type === "meru_card";
    const lines = [
      "AYZENO — " + (order.type || (isMeru ? "Demande de carte Meru" : "Gaming Top-Up")),
      "Référence : " + (order.reference || order.id),
    ];

    if (isMeru) {
      if (order.package) lines.push("Service Meru : " + order.package);
      if (order.name) lines.push("Nom complet : " + order.name);
      if (order.phone) lines.push("Téléphone / WhatsApp : " + order.phone);
      if (order.email) lines.push("E-mail / Compte Meru : " + order.email);
      if (order.country) lines.push("Pays : " + order.country);
      if (order.purpose) lines.push("Utilisation / Type : " + order.purpose);
      if (order.priceGds) lines.push("Montant : " + order.priceGds + " GDS");
      if (order.paymentMethod) {
        lines.push(
          "Paiement : " +
            (order.paymentMethod === "wallet"
              ? "Portefeuille AYZENO"
              : order.paymentMethod === "moncash"
              ? "MonCash (Digicel)"
              : "Commande rapide")
        );
      }
      if (order.paymentStatus) {
        lines.push(
          "Statut paiement : " +
            (order.paymentStatus === "paye" ? "Payé ✓" : order.paymentStatus === "echoue" ? "Échoué" : "En attente")
        );
      }
      if (order.moncashTxId) lines.push("Transaction MonCash : " + order.moncashTxId);
    } else {
      if (order.game) lines.push("Jeu : " + order.game);
      if (order.package) lines.push("Recharge : " + order.package);
      if (order.player) lines.push("ID joueur : " + order.player);
      if (order.playerNickname) lines.push("Nom du compte : " + order.playerNickname);
      if (order.paymentMethod) {
        lines.push(
          "Paiement : " +
            (order.paymentMethod === "wallet"
              ? "Portefeuille AYZENO"
              : order.paymentMethod === "moncash"
              ? "MonCash (Digicel)"
              : "Commande rapide")
        );
      }
      if (order.paymentStatus) {
        lines.push(
          "Statut paiement : " +
            (order.paymentStatus === "paye" ? "Payé ✓" : order.paymentStatus === "echoue" ? "Échoué" : "En attente")
        );
      }
      if (order.moncashTxId) lines.push("Transaction MonCash : " + order.moncashTxId);
      if (order.contact) lines.push("Contact : " + order.contact);
    }

    if (order.note) lines.push("Note : " + order.note);
    if (order.date) lines.push("Date : " + order.date);
    if (order.status) lines.push("Statut : " + order.status);
    return lines.join("\n");
  }

  function updateOrderBadges() {
    const count = global.AYZENO.storage.getCount();
    document.querySelectorAll("[data-orders-count]").forEach(function (badge) {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    });
  }

  function updateAccountSyncBadge() {
    const badge = byId("accountSyncBadge");
    const footerNote = byId("footerSyncNote");
    const cloud = global.AYZENO.storage.isSupabaseConfigured();

    if (badge) {
      badge.textContent = cloud ? "Supabase connecté" : "Mode local prêt Supabase";
      badge.classList.toggle("is-cloud", cloud);
    }
    if (footerNote) {
      footerNote.textContent = cloud
        ? "Synchronisation Supabase active • Sauvegarde locale de secours activée."
        : "Enregistrement local actif — prêt pour Supabase.";
    }
  }

  function updateStats(orders) {
    const totalEl = byId("statTotal");
    const topupEl = byId("statTopup");
    const meruEl = byId("statMeru");

    const topupCount = orders.filter(function (o) {
      return o.service_type === "gaming_topup";
    }).length;
    const meruCount = orders.filter(function (o) {
      return o.service_type === "meru_card";
    }).length;

    if (totalEl) totalEl.textContent = String(orders.length);
    if (topupEl) topupEl.textContent = String(topupCount);
    if (meruEl) meruEl.textContent = String(meruCount);
  }

  function matchesFilters(order) {
    if (state.filter !== "all" && order.service_type !== state.filter) {
      return false;
    }

    const q = state.query.trim().toLowerCase();
    if (!q) return true;

    const haystack = [
      order.reference,
      order.type,
      order.game,
      order.package,
      order.player,
      order.playerNickname,
      order.paymentMethod,
      order.moncashTxId,
      order.contact,
      order.name,
      order.phone,
      order.email,
      order.country,
      order.purpose,
      order.note,
      order.status,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return haystack.includes(q);
  }

  function createOrderCard(order) {
    const article = document.createElement("article");
    article.className = "card order-card";

    const top = document.createElement("div");
    top.className = "order-card-top";

    const isMeru = order.service_type === "meru_card";
    const chip = document.createElement("span");
    chip.className = isMeru ? "chip chip-violet" : "chip";
    chip.textContent = order.type || "Demande";

    const syncTag = document.createElement("span");
    const isSynced = order.syncStatus === "synced";
    syncTag.className = isSynced ? "sync-tag is-synced" : "sync-tag";
    syncTag.textContent = isSynced ? "Supabase" : "Local";

    top.appendChild(chip);
    top.appendChild(syncTag);

    const refLine = document.createElement("div");
    refLine.className = "order-ref-line";
    refLine.textContent = order.reference || order.id;

    const title = document.createElement("h3");
    title.textContent = order.game || order.name || "Demande";

    const details = document.createElement("p");
    details.className = "muted";
    details.textContent = order.package || order.purpose || "";

    const meta = document.createElement("small");
    meta.className = "order-meta";
    meta.textContent = [order.date, order.status].filter(Boolean).join(" • ");

    const actions = document.createElement("div");
    actions.className = "order-card-actions";

    const detailBtn = document.createElement("button");
    detailBtn.type = "button";
    detailBtn.className = "order-btn";
    detailBtn.textContent = "Détails";
    detailBtn.addEventListener("click", function () {
      openDetailModal(order);
    });

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "order-btn";
    copyBtn.textContent = "Copier";
    copyBtn.addEventListener("click", function () {
      copyToClipboard(buildOrderCopyText(order)).then(function () {
        copyBtn.textContent = "Copié ✓";
        showToast("Récapitulatif " + (order.reference || "") + " copié.", true);
        setTimeout(function () {
          copyBtn.textContent = "Copier";
        }, 1800);
      });
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.className = "order-btn is-danger";
    deleteBtn.textContent = "Supprimer";
    deleteBtn.addEventListener("click", function () {
      openConfirmModal(
        "Supprimer cette demande ?",
        "La demande " + (order.reference || "") + " sera retirée de l’historique local sur cet appareil.",
        function () {
          global.AYZENO.storage.deleteOrder(order.id);
          renderOrders();
          showToast("Demande supprimée de l’historique local.");
        }
      );
    });

    actions.appendChild(detailBtn);
    actions.appendChild(copyBtn);
    actions.appendChild(deleteBtn);

    article.appendChild(top);
    article.appendChild(refLine);
    article.appendChild(title);
    if (details.textContent) {
      article.appendChild(details);
    }
    article.appendChild(meta);
    article.appendChild(actions);

    return article;
  }

  function renderOrders() {
    const container = byId("orders");
    const clearBtn = byId("clearOrders");
    if (!container) return;

    const allOrders = global.AYZENO.storage.getOrders();
    updateStats(allOrders);
    updateAccountSyncBadge();

    const visibleOrders = allOrders.filter(matchesFilters);
    container.textContent = "";

    if (!allOrders.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "Aucune demande enregistrée pour le moment. Utilise Gaming Top-Up ou Carte Meru pour en créer une.";
      container.appendChild(empty);
    } else if (!visibleOrders.length) {
      const emptyFilter = document.createElement("div");
      emptyFilter.className = "empty-state";
      emptyFilter.textContent = "Aucune demande ne correspond à ton filtre ou à ta recherche.";
      container.appendChild(emptyFilter);
    } else {
      const fragment = document.createDocumentFragment();
      visibleOrders.forEach(function (order) {
        fragment.appendChild(createOrderCard(order));
      });
      container.appendChild(fragment);
    }

    if (clearBtn) {
      clearBtn.disabled = allOrders.length === 0;
    }

    updateOrderBadges();
  }

  function appendDetailRow(listEl, label, value) {
    if (!value) return;
    const row = document.createElement("div");
    row.className = "modal-detail-row";
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    row.appendChild(dt);
    row.appendChild(dd);
    listEl.appendChild(row);
  }

  function openDetailModal(order) {
    const modal = byId("orderDetailModal");
    const list = byId("detailModalList");
    const title = byId("detailModalTitle");
    const tag = byId("detailModalTag");
    const retryBtn = byId("detailRetrySyncBtn");
    if (!modal || !list) return;

    state.activeDetailRef = order.id;

    const isMeru = order.service_type === "meru_card";
    if (tag) tag.textContent = order.type || (isMeru ? "CARTE DE DÉBIT MERU" : "GAMING TOP-UP");
    if (title) title.textContent = order.reference || order.id;

    list.textContent = "";
    appendDetailRow(list, "Référence", order.reference || order.id);
    appendDetailRow(list, "Service", order.type);
    if (isMeru) {
      appendDetailRow(list, "Type de service", order.package || order.type);
      appendDetailRow(list, "Nom complet", order.name);
      appendDetailRow(list, "Téléphone / WhatsApp", order.phone);
      appendDetailRow(list, "E-mail / Compte Meru", order.email);
      appendDetailRow(list, "Pays de résidence", order.country);
      appendDetailRow(list, "Utilisation / Type", order.purpose);
      if (order.priceGds) {
        appendDetailRow(list, "Montant", order.priceGds + " GDS");
      }
      if (order.paymentMethod) {
        appendDetailRow(
          list,
          "Moyen de paiement",
          order.paymentMethod === "wallet"
            ? "Portefeuille AYZENO"
            : order.paymentMethod === "moncash"
            ? "MonCash (Digicel)"
            : "Commande rapide (WhatsApp)"
        );
      }
      if (order.paymentStatus) {
        appendDetailRow(
          list,
          "Statut paiement",
          order.paymentStatus === "paye"
            ? order.paymentMethod === "wallet"
              ? "Payé via Portefeuille AYZENO ✓"
              : "Payé via MonCash ✓"
            : order.paymentStatus === "echoue"
            ? "Échoué"
            : "En attente"
        );
      }
      appendDetailRow(list, "ID Transaction MonCash", order.moncashTxId);
    } else {
      appendDetailRow(list, "Jeu", order.game);
      appendDetailRow(list, "Recharge souhaitée", order.package);
      appendDetailRow(list, "ID joueur", order.player);
      appendDetailRow(list, "Nom du compte", order.playerNickname);
      if (order.priceGds) {
        appendDetailRow(list, "Montant", order.priceGds + " GDS");
      }
      if (order.paymentMethod) {
        appendDetailRow(
          list,
          "Moyen de paiement",
          order.paymentMethod === "wallet"
            ? "Portefeuille AYZENO"
            : order.paymentMethod === "moncash"
            ? "MonCash (Digicel)"
            : "Commande rapide (WhatsApp)"
        );
      }
      if (order.paymentStatus) {
        appendDetailRow(
          list,
          "Statut paiement",
          order.paymentStatus === "paye"
            ? order.paymentMethod === "wallet"
              ? "Payé via Portefeuille AYZENO ✓"
              : "Payé via MonCash ✓"
            : order.paymentStatus === "echoue"
            ? "Échoué"
            : "En attente"
        );
      }
      appendDetailRow(list, "ID Transaction MonCash", order.moncashTxId);
      appendDetailRow(list, "Téléphone / WhatsApp", order.contact);
    }
    appendDetailRow(list, "Note", order.note);
    appendDetailRow(list, "Date", order.date);
    appendDetailRow(list, "Statut", order.status);

    if (retryBtn) {
      const canRetry =
        global.AYZENO.storage.isSupabaseConfigured() && order.syncStatus !== "synced";
      retryBtn.hidden = !canRetry;
      retryBtn.disabled = false;
      retryBtn.textContent = "Envoyer vers Supabase";
    }

    state.lastFocusedElement = document.activeElement;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    const closeBtn = byId("detailModalClose");
    if (closeBtn) closeBtn.focus();
  }

  function closeDetailModal() {
    const modal = byId("orderDetailModal");
    if (modal && !modal.hidden) {
      modal.hidden = true;
      document.body.classList.remove("modal-open");
      if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === "function") {
        state.lastFocusedElement.focus();
      }
    }
    state.activeDetailRef = null;
  }

  function openConfirmModal(titleText, messageText, onConfirm) {
    const modal = byId("confirmModal");
    const titleEl = byId("confirmModalTitle");
    const msgEl = byId("confirmModalMessage");
    if (!modal) return;

    state.lastFocusedElement = document.activeElement;
    if (titleEl) titleEl.textContent = titleText;
    if (msgEl) msgEl.textContent = messageText;
    state.pendingConfirmAction = onConfirm;
    modal.hidden = false;
    document.body.classList.add("modal-open");
    const cancelBtn = byId("confirmCancelBtn");
    if (cancelBtn) cancelBtn.focus();
  }

  function closeConfirmModal() {
    const modal = byId("confirmModal");
    if (modal && !modal.hidden) {
      modal.hidden = true;
      document.body.classList.remove("modal-open");
      if (state.lastFocusedElement && typeof state.lastFocusedElement.focus === "function") {
        state.lastFocusedElement.focus();
      }
    }
    state.pendingConfirmAction = null;
  }

  function bindFiltersAndSearch() {
    document.querySelectorAll("[data-order-filter]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.filter = btn.dataset.orderFilter || "all";
        document.querySelectorAll("[data-order-filter]").forEach(function (other) {
          const active = other === btn;
          other.classList.toggle("is-active", active);
          other.setAttribute("aria-pressed", active ? "true" : "false");
        });
        renderOrders();
      });
    });

    const searchInput = byId("ordersSearch");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.query = searchInput.value;
        renderOrders();
      });
    }
  }

  function bindStatusLookup() {
    const form = byId("statusLookupForm");
    const input = byId("lookupRef");
    const resultEl = byId("lookupResult");
    const submitBtn = byId("lookupSubmitBtn");
    if (!form || !input || !resultEl) return;

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      const refValue = input.value.trim();
      resultEl.classList.remove("is-found", "is-error");

      if (!refValue) {
        resultEl.textContent = "Entre un numéro de référence (ex. AYZ-TOP-... ou AYZ-MRU-...).";
        resultEl.classList.add("is-error");
        resultEl.hidden = false;
        input.focus();
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Vérification...";
      }

      try {
        const res = await global.AYZENO.storage.lookupStatus(refValue);
        if (res.found) {
          resultEl.textContent =
            res.reference +
            " • " +
            res.serviceLabel +
            " — Statut : " +
            res.statusLabel +
            (res.createdAt ? " (" + res.createdAt + ")" : "") +
            (res.source === "supabase" ? " [Source : Supabase]" : " [Source : appareil local]");
          resultEl.classList.add("is-found");
          renderOrders();
        } else {
          resultEl.textContent = res.error || "Référence introuvable.";
          resultEl.classList.add("is-error");
        }
        resultEl.hidden = false;
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = "Vérifier";
        }
      }
    });
  }

  function bindModalsAndActions() {
    const clearBtn = byId("clearOrders");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        if (!global.AYZENO.storage.getCount()) return;
        openConfirmModal(
          "Effacer tout l’historique local ?",
          "Toutes les demandes enregistrées sur ce navigateur seront supprimées. Les demandes déjà synchronisées dans Supabase restent conservées sur le serveur.",
          function () {
            global.AYZENO.storage.clearOrders();
            renderOrders();
            showToast("Historique local effacé.");
          }
        );
      });
    }

    const detailModal = byId("orderDetailModal");
    const closeDetailBtn = byId("detailModalClose");
    const detailCopyBtn = byId("detailCopyBtn");
    const detailDeleteBtn = byId("detailDeleteBtn");
    const detailRetryBtn = byId("detailRetrySyncBtn");

    if (closeDetailBtn) {
      closeDetailBtn.addEventListener("click", closeDetailModal);
    }
    if (detailModal) {
      detailModal.addEventListener("click", function (event) {
        if (event.target === detailModal) closeDetailModal();
      });
    }
    if (detailCopyBtn) {
      detailCopyBtn.addEventListener("click", function () {
        const order = global.AYZENO.storage.getOrders().find(function (o) {
          return o.id === state.activeDetailRef;
        });
        if (!order) return;
        copyToClipboard(buildOrderCopyText(order)).then(function () {
          detailCopyBtn.textContent = "Copié ✓";
          setTimeout(function () {
            detailCopyBtn.textContent = "Copier le récapitulatif";
          }, 1800);
        });
      });
    }
    if (detailDeleteBtn) {
      detailDeleteBtn.addEventListener("click", function () {
        const refToDelete = state.activeDetailRef;
        if (!refToDelete) return;
        closeDetailModal();
        openConfirmModal(
          "Supprimer cette demande ?",
          "La demande " + refToDelete + " sera supprimée de l’historique local.",
          function () {
            global.AYZENO.storage.deleteOrder(refToDelete);
            renderOrders();
          }
        );
      });
    }
    if (detailRetryBtn) {
      detailRetryBtn.addEventListener("click", async function () {
        if (!state.activeDetailRef) return;
        detailRetryBtn.disabled = true;
        detailRetryBtn.textContent = "Synchronisation...";
        const res = await global.AYZENO.storage.retrySyncOrder(state.activeDetailRef);
        renderOrders();
        if (res.synced && res.order) {
          openDetailModal(res.order);
        } else {
          detailRetryBtn.disabled = false;
          detailRetryBtn.textContent = "Échec — Réessayer";
        }
      });
    }

    const confirmModal = byId("confirmModal");
    const confirmCancel = byId("confirmCancelBtn");
    const confirmAccept = byId("confirmAcceptBtn");

    if (confirmCancel) {
      confirmCancel.addEventListener("click", closeConfirmModal);
    }
    if (confirmModal) {
      confirmModal.addEventListener("click", function (event) {
        if (event.target === confirmModal) closeConfirmModal();
      });
    }
    if (confirmAccept) {
      confirmAccept.addEventListener("click", function () {
        const action = state.pendingConfirmAction;
        closeConfirmModal();
        if (typeof action === "function") {
          action();
        }
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeDetailModal();
        closeConfirmModal();
      }
    });
  }

  const WALLET_TX_LABELS = {
    topup_moncash: "Recharge MonCash",
    topup_admin: "Crédit Administrateur",
    debit_diamonds: "Achat Diamants Free Fire",
    refund: "Remboursement",
  };

  function formatGds(amount) {
    const n = Math.round(Number(amount) || 0);
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " GDS";
  }

  function renderWalletTransactions(txList) {
    const container = byId("walletTransactionsList");
    if (!container) return;
    container.textContent = "";

    if (!Array.isArray(txList) || !txList.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "Aucune opération sur ton Portefeuille AYZENO pour le moment.";
      container.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    txList.forEach(function (tx) {
      const row = document.createElement("div");
      row.className = "wallet-tx-row";

      const info = document.createElement("div");
      info.className = "wallet-tx-info";

      const title = document.createElement("strong");
      title.textContent = tx.note || WALLET_TX_LABELS[tx.type] || "Opération portefeuille";

      const dateStr = tx.created_at
        ? new Date(tx.created_at).toLocaleString("fr-FR")
        : "";
      const meta = document.createElement("small");
      meta.textContent = [
        WALLET_TX_LABELS[tx.type] || tx.type,
        tx.reference,
        dateStr,
        "Solde : " + formatGds(tx.balance_after),
      ]
        .filter(Boolean)
        .join(" • ");

      info.appendChild(title);
      info.appendChild(meta);

      const amt = document.createElement("span");
      const isCredit = Number(tx.amount_gds) > 0;
      amt.className = "wallet-tx-amount " + (isCredit ? "is-credit" : "is-debit");
      amt.textContent = (isCredit ? "+" : "") + formatGds(tx.amount_gds);

      row.appendChild(info);
      row.appendChild(amt);
      fragment.appendChild(row);
    });

    container.appendChild(fragment);
  }

  async function refreshWalletSection() {
    const card = byId("resellerWalletCard");
    if (!card) return;

    const hasWallet = Boolean(
      global.AYZENO && global.AYZENO.auth && global.AYZENO.auth.hasWallet()
    );
    card.hidden = !hasWallet;
    if (!hasWallet) return;

    const balEl = byId("walletBalanceValue");
    if (balEl) {
      balEl.textContent = formatGds(global.AYZENO.auth.getWalletBalance());
    }

    if (global.AYZENO.storage && global.AYZENO.storage.fetchWalletTransactions) {
      const txs = await global.AYZENO.storage.fetchWalletTransactions();
      renderWalletTransactions(txs);
    }
  }

  function showWalletReturnBanner(type, text) {
    const banner = byId("walletMoncashReturnBanner");
    if (!banner) return;
    banner.classList.remove("is-paid", "is-warn");
    if (type === "paid") banner.classList.add("is-paid");
    if (type === "warn") banner.classList.add("is-warn");
    banner.textContent = text;
    banner.hidden = false;
  }

  async function checkWalletMonCashReturnUrl() {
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
      if (!pendingRef) pendingRef = global.sessionStorage.getItem("ayzenoPendingMonCashRef") || "";
      pendingService = global.sessionStorage.getItem("ayzenoPendingMonCashService") || "";
    } catch {
      // ignore
    }

    if (pendingService !== "wallet" && !/^AYZ-WLT-/i.test(pendingRef)) {
      return;
    }

    if (global.AYZENO && global.AYZENO.router && global.AYZENO.router.navigate) {
      global.AYZENO.router.navigate("account");
    }

    showWalletReturnBanner("loading", "Vérification de ta recharge Portefeuille MonCash...");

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
        try {
          global.sessionStorage.removeItem("ayzenoPendingMonCashRef");
          global.sessionStorage.removeItem("ayzenoPendingMonCashService");
        } catch {
          // ignore
        }
        if (global.AYZENO.auth && global.AYZENO.auth.fetchProfile) {
          await global.AYZENO.auth.fetchProfile();
        }
        await refreshWalletSection();
        showWalletReturnBanner(
          "paid",
          "✓ Recharge Portefeuille MonCash confirmée !" +
            (data.amountGds ? " +" + formatGds(data.amountGds) + " ajoutés à ton solde." : "") +
            (data.transactionId ? " (Tx #" + data.transactionId + ")" : "")
        );
      } else {
        showWalletReturnBanner(
          "warn",
          (data && (data.message || data.error)) ||
            "La recharge MonCash n’a pas encore été confirmée."
        );
      }
    } catch {
      showWalletReturnBanner(
        "warn",
        "Impossible de joindre le serveur de vérification MonCash pour le moment."
      );
    } finally {
      if (global.history && global.history.replaceState) {
        global.history.replaceState({}, "", global.location.pathname + "#account");
      }
    }
  }

  function bindWalletTopup() {
    document.querySelectorAll("[data-wallet-quick]").forEach(function (chip) {
      chip.addEventListener("click", function () {
        const input = byId("walletTopupAmount");
        if (input) {
          input.value = chip.dataset.walletQuick || "500";
          input.focus();
        }
      });
    });

    const form = byId("walletTopupForm");
    if (!form) return;

    form.addEventListener("submit", async function (event) {
      event.preventDefault();
      const input = byId("walletTopupAmount");
      const statusBox = byId("walletTopupStatus");
      const submitBtn = byId("walletTopupSubmitBtn");
      const labelSpan = submitBtn ? submitBtn.querySelector("span") : null;

      const amountGds = Math.round(Number(input ? input.value : 0));
      if (!Number.isFinite(amountGds) || amountGds < 500 || amountGds > 500000) {
        showToast("Saisis un montant entre 500 GDS et 500 000 GDS.");
        if (input) input.focus();
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      if (labelSpan) labelSpan.textContent = "Connexion MonCash...";
      if (statusBox) statusBox.hidden = true;

      try {
        const profile = global.AYZENO.auth ? global.AYZENO.auth.getProfile() : null;
        const orderRes = await global.AYZENO.storage.submitOrder({
          type: "Recharge Portefeuille AYZENO",
          service_type: "wallet_topup",
          package: "Recharge Portefeuille AYZENO — " + formatGds(amountGds),
          priceGds: amountGds,
          paymentMethod: "moncash",
          paymentStatus: "en_attente",
          phone: (profile && profile.phone) || "Revendeur AYZENO",
          note: "Recharge Portefeuille Revendeur via MonCash (" + formatGds(amountGds) + ")",
        });

        const mcRes = await global.fetch("/api/moncash-create-payment", {
          method: "POST",
          headers: {
            Accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            reference: orderRes.order.reference,
            packId: "wallet-topup",
            amountGds: amountGds,
          }),
        });
        const mcData = await mcRes.json().catch(function () {
          return {};
        });

        if (mcRes.ok && mcData && mcData.ok && mcData.redirectUrl) {
          try {
            global.sessionStorage.setItem("ayzenoPendingMonCashRef", orderRes.order.reference);
            global.sessionStorage.setItem("ayzenoPendingMonCashService", "wallet");
          } catch {
            // ignore
          }
          showToast("Redirection vers MonCash Digicel...", true);
          global.location.assign(mcData.redirectUrl);
          return;
        }

        if (statusBox) {
          statusBox.textContent =
            mcData && mcData.code === "MONCASH_NOT_CONFIGURED"
              ? "Demande de recharge " +
                orderRes.order.reference +
                " (" +
                formatGds(amountGds) +
                ") enregistrée ! Le paiement automatique MonCash sera actif dès l’ajout des clés API ; l’administrateur peut créditer ton solde immédiatement."
              : (mcData && (mcData.error || mcData.message)) ||
                "Passerelle MonCash indisponible pour le moment. Référence enregistrée : " +
                  orderRes.order.reference;
          statusBox.hidden = false;
        }
        form.reset();
        renderOrders();
      } catch {
        showToast("Erreur réseau lors de la demande de recharge.");
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        if (labelSpan) labelSpan.textContent = "Recharger via MonCash";
      }
    });
  }

  function init() {
    bindFiltersAndSearch();
    bindStatusLookup();
    bindModalsAndActions();
    bindWalletTopup();
    updateOrderBadges();
    updateAccountSyncBadge();
    refreshWalletSection();
    checkWalletMonCashReturnUrl();

    if (global.AYZENO.auth && global.AYZENO.auth.onChange) {
      global.AYZENO.auth.onChange(function (authState) {
        refreshWalletSection();
        if (authState.isLoggedIn && global.AYZENO.storage.fetchUserOrdersFromSupabase) {
          global.AYZENO.storage.fetchUserOrdersFromSupabase().then(function () {
            renderOrders();
          });
        } else {
          renderOrders();
        }
      });
    }

    global.AYZENO.router.onChange(function (viewId) {
      if (viewId === "account") {
        renderOrders();
        refreshWalletSection();
        if (
          global.AYZENO.auth &&
          global.AYZENO.auth.isLoggedIn() &&
          global.AYZENO.storage.fetchUserOrdersFromSupabase
        ) {
          global.AYZENO.storage.fetchUserOrdersFromSupabase().then(function () {
            renderOrders();
          });
        }
      }
    });
  }

  global.AYZENO = global.AYZENO || {};
  global.AYZENO.views = {
    init,
    renderOrders,
    updateOrderBadges,
    showToast,
  };
})(window);
