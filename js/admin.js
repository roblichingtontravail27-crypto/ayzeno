/**
 * AYZENO — Module Espace Administrateur (Vue épurée — 5 indicateurs clés)
 * Accessible uniquement aux comptes dont le rôle réel dans public.profiles est 'admin'.
 * Affiche uniquement :
 *   1. Nombre de clients inscrits
 *   2. Nombre de demandes en cours
 *   3. Nombre de diamants vendus (Free Fire)
 *   4. Nombre de dollars vendus sur Meru (USD)
 *   5. Argent entré en tout (GDS)
 */
(function (global) {
  "use strict";

  const MERU_CREATE_DEFAULT_GDS = 2000;
  const MERU_EFFECTIVE_RATE = 139.5 * 1.23; // 1 USD = 139.5 GDS + 23% frais

  const state = {
    requests: [],
    profiles: [],
    loading: false,
  };

  function byId(id) {
    return document.getElementById(id);
  }

  function getConfig() {
    const cfg = global.AYZENO_CONFIG || {};
    return {
      url: (cfg.SUPABASE_URL || "").trim().replace(/\/+$/, ""),
      anonKey: (cfg.SUPABASE_ANON_KEY || "").trim(),
      table: (cfg.TABLE_NAME || "ayzeno_requests").trim(),
    };
  }

  function isAdminUser() {
    return Boolean(global.AYZENO && global.AYZENO.auth && global.AYZENO.auth.isAdmin());
  }

  function formatInt(value) {
    const n = Math.round(Number(value) || 0);
    return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  }

  function formatUsd(value) {
    const n = Number(value) || 0;
    const parts = n.toFixed(2).split(".");
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, " ");
    return "$" + parts.join(".");
  }

  function showToast(message, isGood) {
    if (global.AYZENO && global.AYZENO.views && global.AYZENO.views.showToast) {
      global.AYZENO.views.showToast(message, isGood);
    }
  }

  function updateAdminNavigationVisibility() {
    const admin = isAdminUser();
    const desktopBtn = byId("adminDesktopNavBtn");
    const mobileBtn = byId("adminMobileNavBtn");
    const mobileNav = document.querySelector(".mobile-nav");

    if (desktopBtn) desktopBtn.hidden = !admin;
    if (mobileBtn) mobileBtn.hidden = !admin;
    if (mobileNav) mobileNav.classList.toggle("has-admin", admin);
  }

  function updateGuardState() {
    const guard = byId("adminGuardCard");
    const dashboard = byId("adminDashboard");
    const guardMsg = byId("adminGuardMessage");
    const guardLoginBtn = byId("adminGuardLoginBtn");

    const loggedIn = Boolean(global.AYZENO && global.AYZENO.auth && global.AYZENO.auth.isLoggedIn());
    const admin = isAdminUser();

    if (guard) guard.hidden = admin;
    if (dashboard) dashboard.hidden = !admin;

    if (!admin && guardMsg) {
      if (!loggedIn) {
        guardMsg.textContent =
          "Connecte-toi avec ton compte Administrateur AYZENO pour consulter les indicateurs clés.";
      } else {
        guardMsg.textContent =
          "Ce compte n’a pas les droits Administrateur. Connecte-toi avec ton compte admin Supabase.";
      }
    }

    if (guardLoginBtn) {
      guardLoginBtn.hidden = loggedIn;
    }
  }

  async function apiRequest(path) {
    const session = await global.AYZENO.auth.ensureValidSession();
    if (!session || !session.access_token) {
      throw new Error("Session administrateur expirée. Reconnecte-toi.");
    }
    const cfg = getConfig();
    const res = await global.fetch(cfg.url + path, {
      method: "GET",
      headers: {
        apikey: cfg.anonKey,
        Authorization: "Bearer " + session.access_token,
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      const txt = await res.text().catch(function () {
        return "Erreur HTTP " + res.status;
      });
      throw new Error(txt || "Erreur HTTP " + res.status);
    }

    const text = await res.text();
    return text ? JSON.parse(text) : [];
  }

  function isCompletedSale(row) {
    if (!row || row.status === "annulee") return false;
    return row.status === "terminee" || row.payment_status === "paye";
  }

  function isMeruRecharge(row) {
    if (!row || row.service_type !== "meru_card") return false;
    const purpose = String(row.card_purpose || "").toLowerCase();
    const pkg = String(row.package_label || "").toLowerCase();
    return purpose.includes("recharge") || pkg.includes("recharge");
  }

  function extractDiamonds(row) {
    if (!row || row.service_type !== "gaming_topup") return 0;
    const pkg = String(row.package_label || "");
    const match = pkg.match(/([0-9][0-9\s\u00A0]*)\s*diamant/i);
    if (!match) return 0;
    const digits = match[1].replace(/\D/g, "");
    const parsed = parseInt(digits, 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }

  function extractOrderGds(row) {
    if (!row) return 0;
    if (Number.isFinite(Number(row.amount_gds)) && Number(row.amount_gds) > 0) {
      return Math.round(Number(row.amount_gds));
    }

    const pkg = String(row.package_label || "");
    const gdsMatch = pkg.match(/([0-9][0-9\s\u00A0]*)\s*GDS/i);
    if (gdsMatch) {
      const digits = gdsMatch[1].replace(/\D/g, "");
      const parsed = parseInt(digits, 10);
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }

    if (row.service_type === "meru_card" && !isMeruRecharge(row)) {
      return MERU_CREATE_DEFAULT_GDS;
    }
    return 0;
  }

  function extractMeruUsd(row) {
    if (!isMeruRecharge(row)) return 0;
    const text = String(row.package_label || "") + " " + String(row.note || "");
    const usdMatch =
      text.match(/\$\s*([0-9]+(?:[.,][0-9]+)?)\s*USD/i) ||
      text.match(/([0-9]+(?:[.,][0-9]+)?)\s*USD/i);
    if (usdMatch) {
      const parsed = Number(usdMatch[1].replace(",", "."));
      if (Number.isFinite(parsed) && parsed > 0) return parsed;
    }

    const gds = extractOrderGds(row);
    if (gds > 0) {
      return Math.floor((gds / MERU_EFFECTIVE_RATE) * 100) / 100;
    }
    return 0;
  }

  function renderStats() {
    const clientsEl = byId("adminStatClients");
    const pendingEl = byId("adminStatPending");
    const diamondsEl = byId("adminStatDiamonds");
    const meruUsdEl = byId("adminStatMeruUsd");
    const revenueEl = byId("adminStatRevenueGds");

    const clientCount = state.profiles.filter(function (p) {
      return p.role !== "admin";
    }).length;

    let pendingCount = 0;
    let diamondsSold = 0;
    let meruUsdSold = 0;
    let totalRevenueGds = 0;

    state.requests.forEach(function (row) {
      if (row.status === "recue" || row.status === "en_cours") {
        pendingCount += 1;
      }
      if (isCompletedSale(row)) {
        diamondsSold += extractDiamonds(row);
        meruUsdSold += extractMeruUsd(row);
        totalRevenueGds += extractOrderGds(row);
      }
    });

    if (clientsEl) clientsEl.textContent = formatInt(clientCount);
    if (pendingEl) pendingEl.textContent = formatInt(pendingCount);
    if (diamondsEl) diamondsEl.textContent = formatInt(diamondsSold);
    if (meruUsdEl) meruUsdEl.textContent = formatUsd(meruUsdSold);
    if (revenueEl) revenueEl.textContent = formatInt(totalRevenueGds) + " GDS";
  }

  async function loadAdminData(forceToast) {
    updateGuardState();
    if (!isAdminUser()) return;

    const refreshBtn = byId("adminRefreshBtn");
    const statusNote = byId("adminLastSync");
    state.loading = true;
    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.textContent = "Actualisation...";
    }

    try {
      const cfg = getConfig();
      const results = await Promise.all([
        apiRequest(
          "/rest/v1/" +
            encodeURIComponent(cfg.table) +
            "?select=service_type,status,payment_status,package_label,card_purpose,amount_gds,note"
        ),
        apiRequest("/rest/v1/profiles?select=id,role"),
      ]);

      state.requests = Array.isArray(results[0]) ? results[0] : [];
      state.profiles = Array.isArray(results[1]) ? results[1] : [];

      renderStats();

      if (statusNote) {
        statusNote.textContent =
          "Dernière synchronisation : " + new Date().toLocaleTimeString("fr-FR");
      }
      if (forceToast) {
        showToast("Indicateurs administrateur actualisés.", true);
      }
    } catch (err) {
      showToast(err && err.message ? err.message : "Impossible de charger les statistiques Admin.");
    } finally {
      state.loading = false;
      if (refreshBtn) {
        refreshBtn.disabled = false;
        refreshBtn.textContent = "Actualiser";
      }
    }
  }

  function bindEvents() {
    const refreshBtn = byId("adminRefreshBtn");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", function () {
        loadAdminData(true);
      });
    }

    const guardLoginBtn = byId("adminGuardLoginBtn");
    if (guardLoginBtn) {
      guardLoginBtn.addEventListener("click", function () {
        if (global.AYZENO && global.AYZENO.auth) {
          global.AYZENO.auth.openAuthModal("login");
        }
      });
    }
  }

  function init() {
    bindEvents();
    updateAdminNavigationVisibility();
    updateGuardState();

    if (global.AYZENO && global.AYZENO.auth && global.AYZENO.auth.onChange) {
      global.AYZENO.auth.onChange(function (authState) {
        updateAdminNavigationVisibility();
        updateGuardState();
        if (!authState.isAdmin) {
          state.requests = [];
          state.profiles = [];
          renderStats();
        } else if (
          global.AYZENO.router &&
          global.AYZENO.router.getCurrentView() === "admin"
        ) {
          loadAdminData(false);
        }
      });
    }

    if (global.AYZENO && global.AYZENO.router && global.AYZENO.router.onChange) {
      global.AYZENO.router.onChange(function (viewId) {
        if (viewId === "admin") {
          updateGuardState();
          if (isAdminUser()) {
            loadAdminData(false);
          }
        }
      });
    }
  }

  global.AYZENO = global.AYZENO || {};
  global.AYZENO.admin = {
    init,
    refresh: loadAdminData,
  };
})(window);
