/**
 * AYZENO — Module Espace Administrateur
 * Accessible uniquement aux comptes dont le rôle réel dans public.profiles est 'admin'.
 * 1. Affiche exactement les 5 indicateurs clés :
 *    Clients inscrits • Demandes en cours • Diamants vendus • Dollars Meru • Argent entré
 * 2. Gère la création de comptes Revendeurs (e-mail + mot de passe) et le crédit de leur Portefeuille AYZENO.
 */
(function (global) {
  "use strict";

  const MERU_CREATE_DEFAULT_GDS = 2000;
  const MERU_EFFECTIVE_RATE = 139.5 * 1.23; // 1 USD = 139.5 GDS + 23% frais

  const state = {
    requests: [],
    profiles: [],
    resellers: [],
    canCreateAccounts: true,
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

  function generateStrongPassword() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789@#";
    let pwd = "Ayz";
    for (let i = 0; i < 7; i += 1) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd;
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
          "Connecte-toi avec ton compte Administrateur AYZENO pour consulter les indicateurs clés et gérer tes revendeurs.";
      } else {
        guardMsg.textContent =
          "Ce compte n’a pas les droits Administrateur. Connecte-toi avec ton compte admin Supabase.";
      }
    }

    if (guardLoginBtn) {
      guardLoginBtn.hidden = loggedIn;
    }
  }

  async function supabaseRequest(path, options) {
    const session = await global.AYZENO.auth.ensureValidSession();
    if (!session || !session.access_token) {
      throw new Error("Session administrateur expirée. Reconnecte-toi.");
    }
    const cfg = getConfig();
    const opts = options || {};
    const headers = Object.assign(
      {
        apikey: cfg.anonKey,
        Authorization: "Bearer " + session.access_token,
        Accept: "application/json",
      },
      opts.headers || {}
    );
    const res = await global.fetch(cfg.url + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body,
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

  async function adminApiRequest(method, body) {
    const session = await global.AYZENO.auth.ensureValidSession();
    if (!session || !session.access_token) {
      throw new Error("Session administrateur expirée. Reconnecte-toi.");
    }
    const headers = {
      Authorization: "Bearer " + session.access_token,
      Accept: "application/json",
    };
    const fetchOpts = { method: method, headers: headers };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      fetchOpts.body = JSON.stringify(body);
    }
    const res = await global.fetch("/api/admin-resellers", fetchOpts);
    const data = await res.json().catch(function () {
      return null;
    });
    return { status: res.status, ok: Boolean(res.ok && data && data.ok), data: data || {} };
  }

  function isCompletedSale(row) {
    if (!row || row.status === "annulee" || row.service_type === "wallet_topup") return false;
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
      if (
        row.service_type !== "wallet_topup" &&
        (row.status === "recue" || row.status === "en_cours")
      ) {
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

  function renderResellers() {
    const list = byId("adminResellersList");
    const countBadge = byId("adminResellersCountBadge");
    const keyNotice = byId("adminServiceKeyNotice");

    if (countBadge) {
      const n = state.resellers.length;
      countBadge.textContent = n + (n > 1 ? " revendeurs" : " revendeur");
    }
    if (keyNotice) {
      keyNotice.hidden = Boolean(state.canCreateAccounts);
    }

    if (!list) return;
    list.textContent = "";

    if (!state.resellers.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent =
        "Aucun compte revendeur créé pour le moment. Utilise le formulaire ci-dessus pour créer ton premier revendeur.";
      list.appendChild(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    state.resellers.forEach(function (reseller) {
      const card = document.createElement("article");
      card.className = "reseller-row-card";

      const info = document.createElement("div");
      info.className = "reseller-row-info";

      const nameLine = document.createElement("div");
      nameLine.className = "reseller-row-name";
      nameLine.textContent = reseller.full_name || "Revendeur AYZENO";

      const meta = document.createElement("div");
      meta.className = "reseller-row-meta";
      meta.textContent = [reseller.email, reseller.phone].filter(Boolean).join(" • ");

      info.appendChild(nameLine);
      info.appendChild(meta);

      const right = document.createElement("div");
      right.className = "reseller-row-right";

      const bal = document.createElement("span");
      bal.className = "reseller-balance-pill";
      bal.textContent = formatInt(reseller.wallet_balance_gds || 0) + " GDS";

      const creditForm = document.createElement("form");
      creditForm.className = "reseller-credit-form";

      const amountInput = document.createElement("input");
      amountInput.type = "number";
      amountInput.inputMode = "numeric";
      amountInput.min = "50";
      amountInput.max = "5000000";
      amountInput.step = "50";
      amountInput.placeholder = "+ GDS";
      amountInput.className = "reseller-credit-input";
      amountInput.setAttribute("aria-label", "Montant en GDS à créditer");

      const creditBtn = document.createElement("button");
      creditBtn.type = "submit";
      creditBtn.className = "btn btn-secondary btn-sm";
      creditBtn.textContent = "+ Créditer";

      creditForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        const amount = Math.round(Number(amountInput.value));
        if (!Number.isFinite(amount) || amount <= 0) {
          showToast("Entre un montant en GDS valide à créditer.");
          amountInput.focus();
          return;
        }

        creditBtn.disabled = true;
        creditBtn.textContent = "...";
        try {
          const res = await adminApiRequest("POST", {
            action: "credit",
            userId: reseller.id,
            amountGds: amount,
            note: "Crédit manuel Administrateur AYZENO",
          });
          if (!res.ok) {
            showToast(res.data.error || "Impossible de créditer ce compte.");
          } else {
            reseller.wallet_balance_gds = res.data.balanceAfter;
            bal.textContent = formatInt(reseller.wallet_balance_gds) + " GDS";
            amountInput.value = "";
            showToast(
              "+" + formatInt(amount) + " GDS crédités sur " + (reseller.full_name || reseller.email) + " ✓",
              true
            );
          }
        } catch (err) {
          showToast(err && err.message ? err.message : "Erreur lors du crédit.");
        } finally {
          creditBtn.disabled = false;
          creditBtn.textContent = "+ Créditer";
        }
      });

      creditForm.appendChild(amountInput);
      creditForm.appendChild(creditBtn);

      right.appendChild(bal);
      right.appendChild(creditForm);

      card.appendChild(info);
      card.appendChild(right);
      fragment.appendChild(card);
    });

    list.appendChild(fragment);
  }

  function showCreateError(msg) {
    const errEl = byId("resellerCreateError");
    if (!errEl) return;
    errEl.textContent = msg || "";
    errEl.hidden = !msg;
  }

  function renderCreatedResellerSuccess(reseller, password) {
    const box = byId("resellerCreateSuccess");
    if (!box) return;
    box.textContent = "";

    const wrap = document.createElement("div");
    wrap.className = "confirmation-card";

    const heading = document.createElement("strong");
    heading.textContent = "Compte revendeur créé avec succès !";

    const detail = document.createElement("p");
    detail.style.margin = "0";
    detail.textContent =
      (reseller.full_name || "Revendeur") +
      " — E-mail : " +
      reseller.email +
      " • Mot de passe : " +
      password +
      " • Solde : " +
      formatInt(reseller.wallet_balance_gds || 0) +
      " GDS";

    const credsText = [
      "Accès Revendeur AYZENO",
      "Site : https://ayzeno.vercel.app",
      "E-mail : " + reseller.email,
      "Mot de passe : " + password,
      "Solde Portefeuille : " + formatInt(reseller.wallet_balance_gds || 0) + " GDS",
    ].join("\n");

    const actions = document.createElement("div");
    actions.className = "confirmation-actions";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "btn btn-secondary btn-sm";
    copyBtn.textContent = "Copier les identifiants";
    copyBtn.addEventListener("click", function () {
      copyToClipboard(credsText).then(function () {
        copyBtn.textContent = "Identifiants copiés ✓";
        showToast("Identifiants revendeur copiés.", true);
        setTimeout(function () {
          copyBtn.textContent = "Copier les identifiants";
        }, 2000);
      });
    });

    actions.appendChild(copyBtn);
    wrap.appendChild(heading);
    wrap.appendChild(detail);
    wrap.appendChild(actions);
    box.appendChild(wrap);
    box.hidden = false;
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
        supabaseRequest(
          "/rest/v1/" +
            encodeURIComponent(cfg.table) +
            "?select=service_type,status,payment_status,package_label,card_purpose,amount_gds,note"
        ),
        supabaseRequest("/rest/v1/profiles?select=id,email,full_name,phone,role,wallet_balance_gds,created_at&order=created_at.desc"),
        adminApiRequest("GET").catch(function () {
          return { ok: false, data: {} };
        }),
      ]);

      state.requests = Array.isArray(results[0]) ? results[0] : [];
      state.profiles = Array.isArray(results[1]) ? results[1] : [];

      const resellerApi = results[2];
      if (resellerApi && resellerApi.ok) {
        state.canCreateAccounts = Boolean(resellerApi.data.canCreateAccounts);
        state.resellers = Array.isArray(resellerApi.data.resellers)
          ? resellerApi.data.resellers
          : [];
      } else {
        state.resellers = state.profiles.filter(function (p) {
          return p.role === "reseller";
        });
      }

      renderStats();
      renderResellers();

      if (statusNote) {
        statusNote.textContent =
          "Dernière synchronisation : " + new Date().toLocaleTimeString("fr-FR");
      }
      if (forceToast) {
        showToast("Indicateurs et revendeurs actualisés.", true);
      }
    } catch (err) {
      showToast(err && err.message ? err.message : "Impossible de charger les données Admin.");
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

    const genPwdBtn = byId("resellerGenPwdBtn");
    if (genPwdBtn) {
      genPwdBtn.addEventListener("click", function () {
        const pwdInput = byId("resellerPassword");
        if (pwdInput) pwdInput.value = generateStrongPassword();
      });
    }

    const createForm = byId("adminCreateResellerForm");
    if (createForm) {
      createForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        showCreateError("");
        const successBox = byId("resellerCreateSuccess");
        if (successBox) successBox.hidden = true;

        const fullName = byId("resellerName") ? byId("resellerName").value.trim() : "";
        const email = byId("resellerEmail") ? byId("resellerEmail").value.trim().toLowerCase() : "";
        const password = byId("resellerPassword") ? byId("resellerPassword").value : "";
        const phone = byId("resellerPhone") ? byId("resellerPhone").value.trim() : "";
        const initialBalanceGds = byId("resellerInitialGds")
          ? Math.max(0, Math.round(Number(byId("resellerInitialGds").value || 0)))
          : 0;

        if (fullName.length < 2) {
          showCreateError("Saisis le nom du revendeur (minimum 2 caractères).");
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
          showCreateError("Saisis une adresse e-mail valide pour le revendeur.");
          return;
        }
        if (password.length < 6) {
          showCreateError("Le mot de passe doit contenir au moins 6 caractères.");
          return;
        }

        const submitBtn = byId("resellerCreateBtn");
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Création en cours...";
        }

        try {
          const res = await adminApiRequest("POST", {
            action: "create",
            fullName: fullName,
            email: email,
            password: password,
            phone: phone,
            initialBalanceGds: initialBalanceGds,
          });

          if (!res.ok) {
            if (res.data && res.data.code === "SERVICE_KEY_MISSING") {
              state.canCreateAccounts = false;
              renderResellers();
            }
            showCreateError(res.data.error || "Impossible de créer ce compte revendeur.");
            return;
          }

          renderCreatedResellerSuccess(res.data.reseller, password);
          createForm.reset();
          if (byId("resellerInitialGds")) byId("resellerInitialGds").value = "0";
          showToast("Compte revendeur créé ✓", true);
          loadAdminData(false);
        } catch (err) {
          showCreateError(err && err.message ? err.message : "Erreur réseau lors de la création.");
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Créer le compte revendeur";
          }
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
          state.resellers = [];
          renderStats();
          renderResellers();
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
