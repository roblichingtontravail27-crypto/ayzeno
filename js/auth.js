/**
 * AYZENO — Module Authentification Supabase (Inscription, Connexion, Profil & Rôle)
 * - Communique directement avec Supabase Auth REST (/auth/v1) et public.profiles.
 * - Ne fait JAMAIS confiance à user_metadata pour le rôle : lit le rôle réel en base (public.profiles).
 * - Rafraîchit automatiquement le token JWT avant expiration.
 */
(function (global) {
  "use strict";

  const SESSION_KEY = "ayzenoAuthSession";
  const listeners = [];

  const state = {
    session: null,
    profile: null,
    activeTab: "signup",
    lastFocused: null,
    refreshPromise: null,
  };

  function byId(id) {
    return document.getElementById(id);
  }

  function getConfig() {
    const cfg = global.AYZENO_CONFIG || {};
    return {
      url: (cfg.SUPABASE_URL || "").trim().replace(/\/+$/, ""),
      anonKey: (cfg.SUPABASE_ANON_KEY || "").trim(),
    };
  }

  function isConfigured() {
    const cfg = getConfig();
    return Boolean(cfg.url && cfg.anonKey && /^https?:\/\//i.test(cfg.url));
  }

  function buildHeaders(accessToken, extra) {
    const cfg = getConfig();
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
      headers.Authorization = "Bearer " + cfg.anonKey;
    }
    return headers;
  }

  function loadStoredSession() {
    try {
      const raw = global.localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.access_token || !parsed.user) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function saveSession(session) {
    state.session = session || null;
    if (!session) {
      global.localStorage.removeItem(SESSION_KEY);
      state.profile = null;
      return;
    }
    const normalized = {
      access_token: session.access_token,
      refresh_token: session.refresh_token || "",
      expires_at:
        session.expires_at ||
        Math.floor(Date.now() / 1000) + Number(session.expires_in || 3600),
      user: session.user,
    };
    state.session = normalized;
    try {
      global.localStorage.setItem(SESSION_KEY, JSON.stringify(normalized));
    } catch {
      // Ignorer si le stockage est restreint
    }
  }

  function notifyChange() {
    renderAuthUI();
    prefillFormsIfEmpty();
    listeners.forEach(function (fn) {
      try {
        fn({
          session: state.session,
          profile: state.profile,
          isLoggedIn: isLoggedIn(),
          isAdmin: isAdmin(),
          isReseller: isReseller(),
          hasWallet: hasWallet(),
          walletBalance: getWalletBalance(),
        });
      } catch {
        // Isoler les callbacks
      }
    });
  }

  function translateError(rawMsg) {
    const msg = String(rawMsg || "").trim();
    const low = msg.toLowerCase();
    if (!msg) return "Une erreur est survenue. Réessaie dans un instant.";
    if (low.includes("invalid login credentials")) {
      return "Adresse e-mail ou mot de passe incorrect.";
    }
    if (low.includes("user already registered") || low.includes("already been registered")) {
      return "Un compte existe déjà avec cette adresse e-mail. Connecte-toi via l’onglet Connexion.";
    }
    if (low.includes("email not confirmed")) {
      return "Ton e-mail n’est pas encore confirmé. Vérifie ta boîte de réception (et les spams).";
    }
    if (low.includes("password should be at least") || low.includes("weak password")) {
      return "Le mot de passe doit contenir au moins 6 caractères.";
    }
    if (low.includes("rate limit") || low.includes("too many requests")) {
      return "Trop de tentatives. Patiente une minute avant de réessayer.";
    }
    if (low.includes("invalid email") || low.includes("unable to validate email")) {
      return "L’adresse e-mail saisie n’est pas valide.";
    }
    if (low.includes("signup is disabled")) {
      return "Les inscriptions sont temporairement désactivées dans Supabase.";
    }
    return msg;
  }

  async function parseResponseError(res) {
    try {
      const data = await res.json();
      return translateError(
        data.msg || data.error_description || data.message || data.error || "Erreur HTTP " + res.status
      );
    } catch {
      return "Erreur de connexion au serveur (HTTP " + res.status + ").";
    }
  }

  async function refreshSession() {
    if (!isConfigured() || !state.session || !state.session.refresh_token) {
      saveSession(null);
      return null;
    }
    if (state.refreshPromise) {
      return state.refreshPromise;
    }

    const cfg = getConfig();
    state.refreshPromise = global
      .fetch(cfg.url + "/auth/v1/token?grant_type=refresh_token", {
        method: "POST",
        headers: buildHeaders(null),
        body: JSON.stringify({ refresh_token: state.session.refresh_token }),
      })
      .then(async function (res) {
        if (!res.ok) {
          saveSession(null);
          return null;
        }
        const data = await res.json();
        if (data && data.access_token && data.user) {
          saveSession(data);
          return state.session;
        }
        saveSession(null);
        return null;
      })
      .catch(function () {
        return state.session;
      })
      .finally(function () {
        state.refreshPromise = null;
      });

    return state.refreshPromise;
  }

  async function ensureValidSession() {
    if (!state.session) return null;
    const nowSec = Math.floor(Date.now() / 1000);
    if (state.session.expires_at && state.session.expires_at - nowSec < 60) {
      return refreshSession();
    }
    return state.session;
  }

  async function fetchProfile() {
    if (!isConfigured()) return null;
    const session = await ensureValidSession();
    if (!session || !session.user || !session.user.id) {
      state.profile = null;
      return null;
    }

    const cfg = getConfig();
    const url =
      cfg.url +
      "/rest/v1/profiles?id=eq." +
      encodeURIComponent(session.user.id) +
      "&select=id,email,full_name,phone,role,wallet_balance_gds,created_at";

    try {
      const res = await global.fetch(url, {
        method: "GET",
        headers: buildHeaders(session.access_token),
      });

      if (res.status === 401) {
        const refreshed = await refreshSession();
        if (!refreshed) {
          notifyChange();
          return null;
        }
        return fetchProfile();
      }

      if (!res.ok) return state.profile;

      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        state.profile = rows[0];
        return state.profile;
      }
      return null;
    } catch {
      return state.profile;
    }
  }

  async function signUp(payload) {
    if (!isConfigured()) {
      return { ok: false, error: "Supabase n’est pas configuré sur cet appareil." };
    }

    const cfg = getConfig();
    const email = (payload.email || "").trim().toLowerCase();
    const password = payload.password || "";
    const fullName = (payload.fullName || "").trim();
    const phone = (payload.phone || "").trim();

    try {
      const res = await global.fetch(cfg.url + "/auth/v1/signup", {
        method: "POST",
        headers: buildHeaders(null),
        body: JSON.stringify({
          email: email,
          password: password,
          data: {
            full_name: fullName,
            phone: phone,
          },
        }),
      });

      if (!res.ok) {
        const errMsg = await parseResponseError(res);
        return { ok: false, error: errMsg };
      }

      const data = await res.json();

      // Cas 1 : Confirmation d'e-mail désactivée -> session active immédiatement
      if (data && data.access_token && data.user) {
        saveSession(data);
        await fetchProfile();
        notifyChange();
        return {
          ok: true,
          needsConfirmation: false,
          user: data.user,
          profile: state.profile,
        };
      }

      // Cas 2 : Confirmation d'e-mail activée dans Supabase
      return {
        ok: true,
        needsConfirmation: true,
        message:
          "Compte créé ! Vérifie ta boîte e-mail (" +
          email +
          ") pour confirmer ton inscription, puis connecte-toi.",
      };
    } catch {
      return { ok: false, error: "Impossible de contacter Supabase. Vérifie ta connexion Internet." };
    }
  }

  async function signIn(payload) {
    if (!isConfigured()) {
      return { ok: false, error: "Supabase n’est pas configuré sur cet appareil." };
    }

    const cfg = getConfig();
    const email = (payload.email || "").trim().toLowerCase();
    const password = payload.password || "";

    try {
      const res = await global.fetch(cfg.url + "/auth/v1/token?grant_type=password", {
        method: "POST",
        headers: buildHeaders(null),
        body: JSON.stringify({
          email: email,
          password: password,
        }),
      });

      if (!res.ok) {
        const errMsg = await parseResponseError(res);
        return { ok: false, error: errMsg };
      }

      const data = await res.json();
      if (!data || !data.access_token || !data.user) {
        return { ok: false, error: "Réponse d’authentification incomplète." };
      }

      saveSession(data);
      await fetchProfile();
      notifyChange();

      return {
        ok: true,
        user: data.user,
        profile: state.profile,
      };
    } catch {
      return { ok: false, error: "Impossible de contacter Supabase. Vérifie ta connexion Internet." };
    }
  }

  async function signOut() {
    const token = state.session ? state.session.access_token : null;
    const cfg = getConfig();

    if (isConfigured() && token) {
      try {
        await global.fetch(cfg.url + "/auth/v1/logout", {
          method: "POST",
          headers: buildHeaders(token),
        });
      } catch {
        // Déconnexion locale garantie même hors ligne
      }
    }

    saveSession(null);
    notifyChange();
    if (global.AYZENO && global.AYZENO.views && global.AYZENO.views.showToast) {
      global.AYZENO.views.showToast("Tu es maintenant déconnecté.");
    }
  }

  function isLoggedIn() {
    return Boolean(state.session && state.session.access_token && state.session.user);
  }

  function isAdmin() {
    return Boolean(isLoggedIn() && state.profile && state.profile.role === "admin");
  }

  function getUser() {
    return state.session ? state.session.user : null;
  }

  function getProfile() {
    return state.profile;
  }

  function getAccessToken() {
    return state.session ? state.session.access_token : null;
  }

  function getDisplayName() {
    if (state.profile && state.profile.full_name) {
      return state.profile.full_name;
    }
    const user = getUser();
    if (user && user.user_metadata && user.user_metadata.full_name) {
      return user.user_metadata.full_name;
    }
    if (user && user.email) {
      return user.email.split("@")[0];
    }
    return "Utilisateur";
  }

  function prefillFormsIfEmpty() {
    if (!isLoggedIn()) return;
    const name =
      (state.profile && state.profile.full_name) ||
      (state.session.user.user_metadata && state.session.user.user_metadata.full_name) ||
      "";
    const phone =
      (state.profile && state.profile.phone) ||
      (state.session.user.user_metadata && state.session.user.user_metadata.phone) ||
      "";
    const email = (state.profile && state.profile.email) || state.session.user.email || "";

    const contactInput = byId("contact");
    if (contactInput && !contactInput.value.trim() && phone) {
      contactInput.value = phone;
      if (global.AYZENO && global.AYZENO.topup && global.AYZENO.topup.updateSummary) {
        global.AYZENO.topup.updateSummary();
      }
    }

    const fullNameInput = byId("fullName");
    const meruPhoneInput = byId("meruPhone");
    const emailInput = byId("email");
    let meruUpdated = false;

    if (fullNameInput && !fullNameInput.value.trim() && name) {
      fullNameInput.value = name;
      meruUpdated = true;
    }
    if (meruPhoneInput && !meruPhoneInput.value.trim() && phone) {
      meruPhoneInput.value = phone;
      meruUpdated = true;
    }
    if (emailInput && !emailInput.value.trim() && email) {
      emailInput.value = email;
      meruUpdated = true;
    }
    if (meruUpdated && global.AYZENO && global.AYZENO.meru && global.AYZENO.meru.updateCardPreview) {
      global.AYZENO.meru.updateCardPreview();
    }
  }

  function renderAuthUI() {
    const headerBtn = byId("authHeaderBtn");
    const headerLabel = byId("authHeaderLabel");
    const headerRole = byId("authHeaderRole");

    const banner = byId("accountAuthBanner");
    const loggedIn = isLoggedIn();
    const admin = isAdmin();
    const reseller = isReseller();
    const bal = getWalletBalance();

    if (headerBtn && headerLabel) {
      headerBtn.classList.toggle("is-logged-in", loggedIn);
      headerBtn.classList.toggle("is-admin", admin || reseller);
      if (loggedIn) {
        const shortName = getDisplayName().split(/\s+/)[0].slice(0, 14);
        headerLabel.textContent = shortName;
        headerBtn.setAttribute("aria-label", "Mon compte connecté : " + getDisplayName());
      } else {
        headerLabel.textContent = "S’inscrire";
        headerBtn.setAttribute("aria-label", "S’inscrire ou se connecter à AYZENO");
      }
      if (headerRole) {
        if (admin) {
          headerRole.textContent = "Admin";
          headerRole.hidden = false;
        } else if (reseller) {
          headerRole.textContent = bal.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " GDS";
          headerRole.hidden = false;
        } else {
          headerRole.hidden = true;
        }
      }
    }

    if (banner) {
      banner.textContent = "";
      const info = document.createElement("div");
      info.className = "account-auth-info";

      const avatar = document.createElement("div");
      avatar.className = "auth-avatar";
      avatar.setAttribute("aria-hidden", "true");

      const copy = document.createElement("div");
      copy.className = "account-auth-copy";

      const titleRow = document.createElement("div");
      titleRow.className = "account-auth-title-row";

      const heading = document.createElement("h2");
      const sub = document.createElement("p");

      const actions = document.createElement("div");
      actions.className = "account-auth-actions";

      if (loggedIn) {
        const displayName = getDisplayName();
        const email = (state.profile && state.profile.email) || state.session.user.email || "";
        const phone = (state.profile && state.profile.phone) || "";

        avatar.textContent = displayName.charAt(0).toUpperCase() || "A";
        heading.textContent = displayName;

        const roleChip = document.createElement("span");
        roleChip.className = admin || reseller ? "chip chip-violet" : "chip";
        roleChip.textContent = admin
          ? "Administrateur"
          : reseller
          ? "Compte Revendeur"
          : "Compte client";

        titleRow.appendChild(heading);
        titleRow.appendChild(roleChip);

        sub.textContent = [email, phone].filter(Boolean).join(" • ");
        copy.appendChild(titleRow);
        copy.appendChild(sub);

        if (admin) {
          const adminBtn = document.createElement("button");
          adminBtn.type = "button";
          adminBtn.className = "btn btn-primary btn-sm";
          adminBtn.textContent = "Ouvrir l’Espace Admin";
          adminBtn.addEventListener("click", function () {
            if (global.AYZENO && global.AYZENO.router) {
              global.AYZENO.router.navigate("admin");
            }
          });
          actions.appendChild(adminBtn);
        }

        const syncBtn = document.createElement("button");
        syncBtn.type = "button";
        syncBtn.className = "btn btn-secondary btn-sm";
        syncBtn.textContent = "Actualiser";
        syncBtn.addEventListener("click", async function () {
          syncBtn.disabled = true;
          syncBtn.textContent = "Synchronisation...";
          await fetchProfile();
          if (global.AYZENO.storage && global.AYZENO.storage.fetchUserOrdersFromSupabase) {
            await global.AYZENO.storage.fetchUserOrdersFromSupabase();
          }
          if (global.AYZENO.views) {
            global.AYZENO.views.renderOrders();
            global.AYZENO.views.showToast("Compte et demandes synchronisés.", true);
          }
          renderAuthUI();
        });

        const logoutBtn = document.createElement("button");
        logoutBtn.type = "button";
        logoutBtn.className = "btn btn-danger-outline btn-sm";
        logoutBtn.textContent = "Se déconnecter";
        logoutBtn.addEventListener("click", function () {
          signOut();
        });

        actions.appendChild(syncBtn);
        actions.appendChild(logoutBtn);
      } else {
        avatar.textContent = "A";
        heading.textContent = "Crée ton compte AYZENO";
        titleRow.appendChild(heading);

        sub.textContent =
          "Inscris-toi ou connecte-toi pour lier automatiquement tes demandes Gaming Top-Up et Carte Meru à ton compte.";
        copy.appendChild(titleRow);
        copy.appendChild(sub);

        const signupBtn = document.createElement("button");
        signupBtn.type = "button";
        signupBtn.className = "btn btn-primary btn-sm";
        signupBtn.textContent = "S’inscrire";
        signupBtn.addEventListener("click", function () {
          openAuthModal("signup");
        });

        const loginBtn = document.createElement("button");
        loginBtn.type = "button";
        loginBtn.className = "btn btn-secondary btn-sm";
        loginBtn.textContent = "Se connecter";
        loginBtn.addEventListener("click", function () {
          openAuthModal("login");
        });

        actions.appendChild(signupBtn);
        actions.appendChild(loginBtn);
      }

      info.appendChild(avatar);
      info.appendChild(copy);
      banner.appendChild(info);
      banner.appendChild(actions);
    }
  }

  function setAuthAlert(message, type) {
    const alertEl = byId("authModalAlert");
    if (!alertEl) return;
    alertEl.classList.remove("is-error", "is-success");
    if (!message) {
      alertEl.hidden = true;
      alertEl.textContent = "";
      return;
    }
    alertEl.textContent = message;
    alertEl.classList.add(type === "success" ? "is-success" : "is-error");
    alertEl.hidden = false;
  }

  function switchTab(tabName) {
    const safeTab = tabName === "login" ? "login" : "signup";
    state.activeTab = safeTab;

    const signupForm = byId("authSignupForm");
    const loginForm = byId("authLoginForm");
    const modalTitle = byId("authModalTitle");

    if (signupForm) signupForm.hidden = safeTab !== "signup";
    if (loginForm) loginForm.hidden = safeTab !== "login";
    if (modalTitle) {
      modalTitle.textContent = safeTab === "signup" ? "Créer un compte AYZENO" : "Connexion à AYZENO";
    }

    document.querySelectorAll("[data-auth-tab]").forEach(function (tabBtn) {
      const active = tabBtn.dataset.authTab === safeTab;
      tabBtn.classList.toggle("is-active", active);
      tabBtn.setAttribute("aria-selected", active ? "true" : "false");
    });

    setAuthAlert("");
  }

  function openAuthModal(defaultTab) {
    const modal = byId("authModal");
    if (!modal) return;
    state.lastFocused = document.activeElement;
    switchTab(defaultTab || "signup");
    modal.hidden = false;
    document.body.classList.add("modal-open");

    const firstInput =
      state.activeTab === "signup" ? byId("authSignupName") : byId("authLoginEmail");
    if (firstInput) firstInput.focus();
  }

  function closeAuthModal() {
    const modal = byId("authModal");
    if (modal && !modal.hidden) {
      modal.hidden = true;
      document.body.classList.remove("modal-open");
      if (state.lastFocused && typeof state.lastFocused.focus === "function") {
        state.lastFocused.focus();
      }
    }
  }

  function bindModalEvents() {
    const modal = byId("authModal");
    const closeBtn = byId("authModalClose");
    const headerBtn = byId("authHeaderBtn");
    const signupForm = byId("authSignupForm");
    const loginForm = byId("authLoginForm");

    if (headerBtn) {
      headerBtn.addEventListener("click", function () {
        if (isLoggedIn()) {
          if (global.AYZENO && global.AYZENO.router) {
            global.AYZENO.router.navigate("account");
          }
        } else {
          openAuthModal("signup");
        }
      });
    }

    document.querySelectorAll("[data-open-auth]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        openAuthModal(btn.dataset.openAuth || "signup");
      });
    });

    document.querySelectorAll("[data-auth-tab]").forEach(function (tabBtn) {
      tabBtn.addEventListener("click", function () {
        switchTab(tabBtn.dataset.authTab);
      });
    });

    document.querySelectorAll("[data-switch-auth]").forEach(function (switchBtn) {
      switchBtn.addEventListener("click", function () {
        switchTab(switchBtn.dataset.switchAuth);
      });
    });

    document.querySelectorAll("[data-toggle-password]").forEach(function (toggleBtn) {
      toggleBtn.addEventListener("click", function () {
        const target = byId(toggleBtn.dataset.togglePassword);
        if (!target) return;
        const show = target.type === "password";
        target.type = show ? "text" : "password";
        toggleBtn.textContent = show ? "Masquer" : "Voir";
      });
    });

    if (closeBtn) {
      closeBtn.addEventListener("click", closeAuthModal);
    }
    if (modal) {
      modal.addEventListener("click", function (event) {
        if (event.target === modal) closeAuthModal();
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeAuthModal();
      }
    });

    if (signupForm) {
      signupForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        setAuthAlert("");

        const fullName = byId("authSignupName").value.trim();
        const phone = byId("authSignupPhone").value.trim();
        const email = byId("authSignupEmail").value.trim();
        const password = byId("authSignupPassword").value;
        const confirm = byId("authSignupConfirm").value;

        if (fullName.length < 2) {
          setAuthAlert("Saisis ton nom complet (au moins 2 caractères).", "error");
          byId("authSignupName").focus();
          return;
        }
        if (phone.replace(/\D/g, "").length < 8) {
          setAuthAlert("Saisis un numéro Téléphone / WhatsApp valide (ex. +509 ...).", "error");
          byId("authSignupPhone").focus();
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
          setAuthAlert("Saisis une adresse e-mail valide.", "error");
          byId("authSignupEmail").focus();
          return;
        }
        if (password.length < 6) {
          setAuthAlert("Le mot de passe doit contenir au moins 6 caractères.", "error");
          byId("authSignupPassword").focus();
          return;
        }
        if (password !== confirm) {
          setAuthAlert("Les deux mots de passe ne correspondent pas.", "error");
          byId("authSignupConfirm").focus();
          return;
        }

        const submitBtn = byId("authSignupSubmit");
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Création du compte...";
        }

        try {
          const res = await signUp({ fullName, phone, email, password });
          if (!res.ok) {
            setAuthAlert(res.error, "error");
            return;
          }

          signupForm.reset();

          if (res.needsConfirmation) {
            setAuthAlert(res.message, "success");
            return;
          }

          closeAuthModal();
          if (global.AYZENO && global.AYZENO.views && global.AYZENO.views.showToast) {
            global.AYZENO.views.showToast("Bienvenue sur AYZENO, " + getDisplayName() + " !", true);
          }
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Créer mon compte";
          }
        }
      });
    }

    if (loginForm) {
      loginForm.addEventListener("submit", async function (event) {
        event.preventDefault();
        setAuthAlert("");

        const email = byId("authLoginEmail").value.trim();
        const password = byId("authLoginPassword").value;

        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
          setAuthAlert("Saisis ton adresse e-mail.", "error");
          byId("authLoginEmail").focus();
          return;
        }
        if (!password) {
          setAuthAlert("Saisis ton mot de passe.", "error");
          byId("authLoginPassword").focus();
          return;
        }

        const submitBtn = byId("authLoginSubmit");
        if (submitBtn) {
          submitBtn.disabled = true;
          submitBtn.textContent = "Connexion...";
        }

        try {
          const res = await signIn({ email, password });
          if (!res.ok) {
            setAuthAlert(res.error, "error");
            return;
          }

          loginForm.reset();
          closeAuthModal();
          if (global.AYZENO && global.AYZENO.views && global.AYZENO.views.showToast) {
            const welcome = isAdmin()
              ? "Connecté en tant qu’Administrateur AYZENO."
              : isReseller()
              ? "Connecté en tant que Revendeur AYZENO (Portefeuille : " + getWalletBalance() + " GDS)."
              : "Bon retour, " + getDisplayName() + " !";
            global.AYZENO.views.showToast(welcome, true);
          }
        } finally {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = "Se connecter";
          }
        }
      });
    }
  }

  function onChange(callback) {
    if (typeof callback === "function") {
      listeners.push(callback);
    }
  }

  async function init() {
    state.session = loadStoredSession();
    bindModalEvents();
    renderAuthUI();

    if (state.session) {
      const valid = await ensureValidSession();
      if (valid) {
        await fetchProfile();
      }
      notifyChange();
    }
  }

  function isReseller() {
    return Boolean(state.profile && state.profile.role === "reseller");
  }

  function hasWallet() {
    return Boolean(
      state.profile && (state.profile.role === "reseller" || state.profile.role === "admin")
    );
  }

  function getWalletBalance() {
    if (!state.profile) return 0;
    const n = Number(state.profile.wallet_balance_gds);
    return Number.isFinite(n) && n >= 0 ? Math.round(n) : 0;
  }

  function setWalletBalance(nextBalance) {
    if (!state.profile) return;
    const n = Number(nextBalance);
    if (!Number.isFinite(n) || n < 0) return;
    state.profile.wallet_balance_gds = Math.round(n);
    notifyChange();
  }

  global.AYZENO = global.AYZENO || {};
  global.AYZENO.auth = {
    init,
    signUp,
    signIn,
    signOut,
    ensureValidSession,
    fetchProfile,
    getSession: function () {
      return state.session;
    },
    getAccessToken,
    getUser,
    getProfile,
    isLoggedIn,
    isAdmin,
    isReseller,
    hasWallet,
    getWalletBalance,
    setWalletBalance,
    openAuthModal,
    closeAuthModal,
    onChange,
  };
})(window);
