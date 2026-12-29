/**
 * AYZENO — Module Stockage local & Connecteur Supabase REST/RPC
 * - Enregistre toujours localement dans localStorage ("ayzenoOrders") pour le suivi immédiat.
 * - Normalise les anciennes demandes du prototype sans perte de données.
 * - Synchronise vers la table Supabase "ayzeno_requests" et supporte la vérification
 *   de statut par référence via la fonction RPC sécurisée "get_request_status".
 */
(function (global) {
  "use strict";

  const STORAGE_KEY = "ayzenoOrders";

  const STATUS_LABELS = {
    recue: "Reçue par AYZENO",
    en_cours: "En cours de traitement",
    terminee: "Terminée",
    annulee: "Annulée",
  };

  function getConfig() {
    const cfg = global.AYZENO_CONFIG || {};
    return {
      url: (cfg.SUPABASE_URL || "").trim().replace(/\/+$/, ""),
      anonKey: (cfg.SUPABASE_ANON_KEY || "").trim(),
      table: (cfg.TABLE_NAME || "ayzeno_requests").trim(),
    };
  }

  function isSupabaseConfigured() {
    const cfg = getConfig();
    return Boolean(cfg.url && cfg.anonKey && /^https?:\/\//i.test(cfg.url));
  }

  function generateReference(serviceType) {
    const prefix =
      serviceType === "meru_card"
        ? "AYZ-MRU"
        : serviceType === "wallet_topup"
        ? "AYZ-WLT"
        : "AYZ-TOP";
    const stamp = Date.now().toString(36).slice(-4).toUpperCase();
    const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
    return prefix + "-" + stamp + rand;
  }

  function normalizeOrder(raw, index) {
    const item = Object.assign({}, raw || {});
    const isMeru =
      item.service_type === "meru_card" ||
      (item.type || "").toLowerCase().includes("meru");
    item.service_type = isMeru ? "meru_card" : "gaming_topup";
    if (!item.type) {
      item.type = isMeru ? "Demande de carte Meru" : "Gaming Top-Up";
    }
    if (!item.id) {
      item.id = item.reference || "LEGACY-" + index;
    }
    if (!item.reference) {
      item.reference = item.id;
    }
    if (!item.syncStatus) {
      item.syncStatus = "local";
    }
    return item;
  }

  function getOrders() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return [];
      return parsed.map(normalizeOrder);
    } catch {
      return [];
    }
  }

  function persistOrders(orders) {
    global.localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
  }

  function saveOrder(order) {
    const serviceType =
      order.service_type ||
      ((order.type || "").toLowerCase().includes("meru") ? "meru_card" : "gaming_topup");
    const reference = order.reference || generateReference(serviceType);

    const entry = Object.assign({}, order, {
      id: reference,
      reference: reference,
      service_type: serviceType,
      date: new Date().toLocaleString("fr-FR"),
      createdAt: new Date().toISOString(),
      status: order.status || "Reçue sur cet appareil",
      syncStatus: order.syncStatus || "local",
    });

    const orders = getOrders();
    orders.unshift(entry);
    persistOrders(orders);
    return entry;
  }

  function updateOrderByReference(reference, patch) {
    const orders = getOrders();
    const index = orders.findIndex(function (item) {
      return item.reference === reference || item.id === reference;
    });
    if (index === -1) return null;

    orders[index] = Object.assign({}, orders[index], patch);
    persistOrders(orders);
    return orders[index];
  }

  function deleteOrder(referenceOrId) {
    const orders = getOrders();
    const filtered = orders.filter(function (item) {
      return item.id !== referenceOrId && item.reference !== referenceOrId;
    });
    persistOrders(filtered);
    return filtered.length;
  }

  function buildSupabasePayload(entry, userId) {
    if (entry.service_type === "wallet_topup") {
      return {
        reference: entry.reference,
        service_type: "wallet_topup",
        status: "recue",
        phone: entry.phone || "Revendeur AYZENO",
        note: entry.note || "Recharge Portefeuille AYZENO via MonCash",
        package_label: entry.package || "Recharge Portefeuille AYZENO",
        payment_method: "moncash",
        amount_gds:
          Number.isFinite(Number(entry.priceGds)) && Number(entry.priceGds) > 0
            ? Math.round(Number(entry.priceGds))
            : null,
        payment_status: entry.paymentStatus || "en_attente",
        moncash_tx_id: entry.moncashTxId || null,
        consent: false,
        user_id: userId || null,
      };
    }

    if (entry.service_type === "meru_card") {
      return {
        reference: entry.reference,
        service_type: "meru_card",
        status: "recue",
        phone: entry.phone || "",
        note: entry.note || null,
        full_name: entry.name || "",
        email: entry.email || "",
        country: entry.country || "Haïti",
        card_purpose: entry.purpose || "",
        package_label: entry.package || null,
        payment_method:
        entry.paymentMethod === "wallet"
          ? "wallet"
          : entry.paymentMethod === "moncash"
          ? "moncash"
          : "manuel",
        amount_gds:
          Number.isFinite(Number(entry.priceGds)) && Number(entry.priceGds) > 0
            ? Math.round(Number(entry.priceGds))
            : null,
        payment_status: entry.paymentStatus || "en_attente",
        moncash_tx_id: entry.moncashTxId || null,
        consent: Boolean(entry.consent !== false),
        user_id: userId || null,
      };
    }

    return {
      reference: entry.reference,
      service_type: "gaming_topup",
      status: "recue",
      phone: entry.contact || "",
      note: entry.note || null,
      game: entry.game || "",
      package_label: entry.package || "",
      player_id: entry.player || "",
      player_nickname: entry.playerNickname || null,
      payment_method:
        entry.paymentMethod === "wallet"
          ? "wallet"
          : entry.paymentMethod === "moncash"
          ? "moncash"
          : "manuel",
      amount_gds:
        Number.isFinite(Number(entry.priceGds)) && Number(entry.priceGds) > 0
          ? Math.round(Number(entry.priceGds))
          : null,
      payment_status: entry.paymentStatus || "en_attente",
      moncash_tx_id: entry.moncashTxId || null,
      consent: false,
      user_id: userId || null,
    };
  }

  function buildApiHeaders(cfg, extra, accessToken) {
    const headers = Object.assign(
      {
        apikey: cfg.anonKey,
        "Content-Type": "application/json",
      },
      extra || {}
    );
    if (accessToken) {
      headers.Authorization = "Bearer " + accessToken;
    } else if (cfg.anonKey && !cfg.anonKey.startsWith("sb_publishable_")) {
      // Les clés modernes sb_publishable_* s'authentifient via le header apikey uniquement
      headers.Authorization = "Bearer " + cfg.anonKey;
    }
    return headers;
  }

  async function pushEntryToSupabase(entry) {
    if (!isSupabaseConfigured()) {
      return {
        order: entry,
        synced: false,
        mode: "local",
        error: null,
      };
    }

    let accessToken = null;
    let userId = null;
    if (global.AYZENO && global.AYZENO.auth && global.AYZENO.auth.isLoggedIn()) {
      const session = await global.AYZENO.auth.ensureValidSession();
      if (session && session.access_token && session.user) {
        accessToken = session.access_token;
        userId = session.user.id;
      }
    }

    const cfg = getConfig();
    const endpoint = cfg.url + "/rest/v1/" + encodeURIComponent(cfg.table);
    const payload = buildSupabasePayload(entry, userId);

    try {
      const response = await global.fetch(endpoint, {
        method: "POST",
        headers: buildApiHeaders(cfg, { Prefer: "return=minimal" }, accessToken),
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errText = await response.text().catch(function () {
          return "Erreur HTTP " + response.status;
        });
        const updatedErr = updateOrderByReference(entry.reference, {
          syncStatus: "pending",
          status: "Enregistrée localement (envoi Supabase à réessayer)",
        });
        return {
          order: updatedErr || entry,
          synced: false,
          mode: "error",
          error: errText,
        };
      }

      const updatedOk = updateOrderByReference(entry.reference, {
        syncStatus: "synced",
        status: "Envoyée à AYZENO (Supabase)",
      });

      return {
        order: updatedOk || entry,
        synced: true,
        mode: "supabase",
        error: null,
      };
    } catch (err) {
      const updatedOffline = updateOrderByReference(entry.reference, {
        syncStatus: "pending",
        status: "Enregistrée localement (hors ligne)",
      });
      return {
        order: updatedOffline || entry,
        synced: false,
        mode: "error",
        error: err && err.message ? err.message : "Erreur réseau",
      };
    }
  }

  async function submitOrder(order) {
    const entry = saveOrder(order);
    return pushEntryToSupabase(entry);
  }

  async function retrySyncOrder(referenceOrId) {
    const entry = getOrders().find(function (item) {
      return item.reference === referenceOrId || item.id === referenceOrId;
    });
    if (!entry) {
      return { order: null, synced: false, mode: "error", error: "Demande introuvable" };
    }
    return pushEntryToSupabase(entry);
  }

  async function lookupStatus(reference) {
    const cleanRef = (reference || "").trim().toUpperCase();
    if (!cleanRef) {
      return { found: false, source: "none", error: "Saisis un numéro de référence." };
    }

    if (isSupabaseConfigured()) {
      const cfg = getConfig();
      const rpcUrl = cfg.url + "/rest/v1/rpc/get_request_status";
      try {
        const response = await global.fetch(rpcUrl, {
          method: "POST",
          headers: buildApiHeaders(cfg),
          body: JSON.stringify({ p_reference: cleanRef }),
        });

        if (response.ok) {
          const rows = await response.json();
          if (Array.isArray(rows) && rows.length > 0) {
            const row = rows[0];
            const label = STATUS_LABELS[row.status] || row.status || "Reçue";
            updateOrderByReference(cleanRef, {
              syncStatus: "synced",
              status: label + " (Supabase)",
            });
            return {
              found: true,
              source: "supabase",
              reference: row.reference,
              serviceLabel:
                row.service_type === "meru_card" ? "Demande de carte Meru" : "Gaming Top-Up",
              statusLabel: label,
              createdAt: row.created_at
                ? new Date(row.created_at).toLocaleString("fr-FR")
                : "",
            };
          }
          return {
            found: false,
            source: "supabase",
            error: "Aucune demande trouvée dans Supabase pour la référence " + cleanRef + ".",
          };
        }
      } catch {
        // Repli propre vers la recherche locale ci-dessous
      }
    }

    const localMatch = getOrders().find(function (item) {
      return (item.reference || "").toUpperCase() === cleanRef;
    });

    if (localMatch) {
      return {
        found: true,
        source: "local",
        reference: localMatch.reference,
        serviceLabel: localMatch.type,
        statusLabel: localMatch.status || "Reçue sur cet appareil",
        createdAt: localMatch.date || "",
      };
    }

    return {
      found: false,
      source: "local",
      error: isSupabaseConfigured()
        ? "Impossible de joindre Supabase et aucune demande locale ne correspond à " + cleanRef + "."
        : "Aucune demande locale trouvée pour " + cleanRef + " (configure Supabase pour consulter le suivi serveur).",
    };
  }

  function mapSupabaseRowToOrder(row) {
    const isMeru = row.service_type === "meru_card";
    const statusLabel = STATUS_LABELS[row.status] || row.status || "Reçue par AYZENO";
    const base = {
      id: row.reference,
      reference: row.reference,
      service_type: isMeru ? "meru_card" : "gaming_topup",
      type: isMeru ? "Demande de carte Meru" : "Gaming Top-Up",
      date: row.created_at ? new Date(row.created_at).toLocaleString("fr-FR") : "",
      createdAt: row.created_at || new Date().toISOString(),
      status: statusLabel + " (Supabase)",
      syncStatus: "synced",
      note: row.note || "",
    };

    if (isMeru) {
      const isRecharge =
        String(row.card_purpose || "").toLowerCase().includes("recharge") ||
        String(row.package_label || "").toLowerCase().includes("recharge");
      base.meruAction = isRecharge ? "recharge" : "create";
      base.type = isRecharge ? "Recharge carte Meru" : "Création de carte Meru";
      base.name = row.full_name || "";
      base.phone = row.phone || "";
      base.email = row.email || "";
      base.country = row.country || "Haïti";
      base.purpose = row.card_purpose || "";
      base.package =
        row.package_label ||
        (isRecharge
          ? row.amount_gds
            ? "Recharge carte Meru — " + row.amount_gds + " GDS"
            : "Recharge carte Meru"
          : "Création de carte Meru — 2 000 GDS");
      base.priceGds = row.amount_gds || (isRecharge ? null : 2000);
      base.paymentMethod = row.payment_method || "manuel";
      base.paymentStatus = row.payment_status || "en_attente";
      base.moncashTxId = row.moncash_tx_id || "";
      base.consent = Boolean(row.consent);
    } else {
      base.game = row.game || "";
      base.package = row.package_label || "";
      base.player = row.player_id || "";
      base.playerNickname = row.player_nickname || "";
      base.paymentMethod = row.payment_method || "manuel";
      base.priceGds = row.amount_gds || null;
      base.paymentStatus = row.payment_status || "en_attente";
      base.moncashTxId = row.moncash_tx_id || "";
      base.contact = row.phone || "";
    }

    return base;
  }

  async function fetchUserOrdersFromSupabase() {
    if (!isSupabaseConfigured()) return [];
    if (!global.AYZENO || !global.AYZENO.auth || !global.AYZENO.auth.isLoggedIn()) return [];

    const session = await global.AYZENO.auth.ensureValidSession();
    if (!session || !session.access_token || !session.user) return [];

    const cfg = getConfig();
    const url =
      cfg.url +
      "/rest/v1/" +
      encodeURIComponent(cfg.table) +
      "?user_id=eq." +
      encodeURIComponent(session.user.id) +
      "&order=created_at.desc";

    try {
      const response = await global.fetch(url, {
        method: "GET",
        headers: buildApiHeaders(cfg, null, session.access_token),
      });
      if (!response.ok) return [];
      const rows = await response.json();
      if (!Array.isArray(rows)) return [];

      const localOrders = getOrders();
      const byRef = new Map();
      localOrders.forEach(function (item) {
        byRef.set(item.reference, item);
      });

      rows.forEach(function (row) {
        const mapped = mapSupabaseRowToOrder(row);
        byRef.set(mapped.reference, mapped);
      });

      const merged = Array.from(byRef.values()).sort(function (a, b) {
        return String(b.createdAt || "").localeCompare(String(a.createdAt || ""));
      });
      persistOrders(merged);
      return merged;
    } catch {
      return [];
    }
  }

  async function payDiamondsWithWallet(payload) {
    if (!isSupabaseConfigured()) {
      return { ok: false, error: "Supabase n’est pas configuré." };
    }
    if (!global.AYZENO || !global.AYZENO.auth || !global.AYZENO.auth.isLoggedIn()) {
      return { ok: false, error: "Connecte-toi à ton compte revendeur." };
    }
    const session = await global.AYZENO.auth.ensureValidSession();
    if (!session || !session.access_token) {
      return { ok: false, error: "Session expirée. Reconnecte-toi." };
    }

    const cfg = getConfig();
    try {
      const response = await global.fetch(cfg.url + "/rest/v1/rpc/pay_diamonds_with_wallet", {
        method: "POST",
        headers: buildApiHeaders(cfg, null, session.access_token),
        body: JSON.stringify({
          p_pack_id: payload.packId,
          p_player_id: payload.playerId,
          p_player_nickname: payload.playerNickname || null,
          p_phone: payload.phone || null,
          p_note: payload.note || null,
        }),
      });

      const data = await response.json().catch(function () {
        return null;
      });
      if (!response.ok || !data) {
        return { ok: false, error: "Erreur serveur lors du paiement par portefeuille." };
      }
      if (!data.ok) {
        return data;
      }

      // Enregistrer aussi dans l'historique local pour consultation immédiate
      const localOrder = saveOrder({
        reference: data.reference,
        type: "Gaming Top-Up (Revendeur)",
        service_type: "gaming_topup",
        game: "Free Fire",
        package: data.package_label,
        priceGds: data.amount_gds,
        player: payload.playerId,
        playerNickname: payload.playerNickname || "",
        paymentMethod: "wallet",
        paymentStatus: "paye",
        contact: payload.phone || "Revendeur AYZENO",
        note: payload.note || "",
        status: "Payé via Portefeuille AYZENO ✓",
        syncStatus: "synced",
      });

      return Object.assign({}, data, { order: localOrder });
    } catch (err) {
      return {
        ok: false,
        error: err && err.message ? err.message : "Erreur réseau lors du paiement.",
      };
    }
  }

  async function fetchWalletTransactions() {
    if (!isSupabaseConfigured()) return [];
    if (!global.AYZENO || !global.AYZENO.auth || !global.AYZENO.auth.isLoggedIn()) return [];
    const session = await global.AYZENO.auth.ensureValidSession();
    if (!session || !session.access_token || !session.user) return [];

    const cfg = getConfig();
    const url =
      cfg.url +
      "/rest/v1/wallet_transactions?user_id=eq." +
      encodeURIComponent(session.user.id) +
      "&order=created_at.desc&limit=20";

    try {
      const response = await global.fetch(url, {
        method: "GET",
        headers: buildApiHeaders(cfg, null, session.access_token),
      });
      if (!response.ok) return [];
      const rows = await response.json();
      return Array.isArray(rows) ? rows : [];
    } catch {
      return [];
    }
  }

  function clearOrders() {
    global.localStorage.removeItem(STORAGE_KEY);
  }

  function getCount() {
    return getOrders().length;
  }

  global.AYZENO = global.AYZENO || {};
  global.AYZENO.storage = {
    STORAGE_KEY,
    STATUS_LABELS,
    isSupabaseConfigured,
    generateReference,
    getOrders,
    saveOrder,
    updateOrderByReference,
    submitOrder,
    payDiamondsWithWallet,
    fetchWalletTransactions,
    retrySyncOrder,
    fetchUserOrdersFromSupabase,
    lookupStatus,
    deleteOrder,
    clearOrders,
    getCount,
  };
})(window);
