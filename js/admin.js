/**
 * AYZENO — Module Espace Administrateur (Étape 3)
 * - Accessible uniquement aux comptes dont le rôle réel dans public.profiles est 'admin'.
 * - Charge tous les utilisateurs inscrits (public.profiles) et toutes les demandes (public.ayzeno_requests).
 * - Permet de filtrer, rechercher, contacter sur WhatsApp, exporter en CSV et changer le statut des demandes.
 */
(function (global) {
  "use strict";

  const STATUS_OPTIONS = [
    { value: "recue", label: "Reçue" },
    { value: "en_cours", label: "En cours" },
    { value: "terminee", label: "Terminée" },
    { value: "annulee", label: "Annulée" },
  ];

  const STATUS_LABELS = {
    recue: "Reçue",
    en_cours: "En cours",
    terminee: "Terminée",
    annulee: "Annulée",
  };

  const state = {
    activeTab: "requests",
    requests: [],
    profiles: [],
    serviceFilter: "all",
    statusFilter: "all",
    requestQuery: "",
    roleFilter: "all",
    userQuery: "",
    loading: false,
    loadedOnce: false,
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

  function formatDate(iso) {
    if (!iso) return "—";
    try {
      return new Date(iso).toLocaleString("fr-FR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch {
      return iso;
    }
  }

  function buildWhatsAppUrl(phone, message) {
    const digits = String(phone || "").replace(/\D/g, "");
    if (digits.length < 8) return "";
    const normalized = digits.length === 8 ? "509" + digits : digits;
    const text = message ? "?text=" + encodeURIComponent(message) : "";
    return "https://wa.me/" + normalized + text;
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
          "Connecte-toi avec ton compte Administrateur AYZENO pour voir tous les utilisateurs inscrits et gérer les demandes clients.";
      } else {
        guardMsg.textContent =
          "Ce compte n’a pas les droits Administrateur. Connecte-toi avec ton compte admin Supabase.";
      }
    }

    if (guardLoginBtn) {
      guardLoginBtn.hidden = loggedIn;
    }
  }

  async function apiRequest(path, options) {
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
        "Content-Type": "application/json",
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

    if (res.status === 204) return null;
    const text = await res.text();
    return text ? JSON.parse(text) : null;
  }

  async function loadAdminData(forceToast) {
    updateGuardState();
    if (!isAdminUser()) return;

    const refreshBtn = byId("adminRefreshBtn");
    const statusNote = byId("adminLastSync");
    state.loading = true;
    if (refreshBtn) {
      refreshBtn.disabled = true;
      refreshBtn.textContent = "Chargement...";
    }

    try {
      const cfg = getConfig();
      const results = await Promise.all([
        apiRequest("/rest/v1/" + encodeURIComponent(cfg.table) + "?select=*&order=created_at.desc"),
        apiRequest("/rest/v1/profiles?select=id,email,full_name,phone,role,created_at&order=created_at.desc"),
      ]);

      state.requests = Array.isArray(results[0]) ? results[0] : [];
      state.profiles = Array.isArray(results[1]) ? results[1] : [];
      state.loadedOnce = true;

      renderAll();

      if (statusNote) {
        statusNote.textContent = "Dernière synchronisation : " + new Date().toLocaleTimeString("fr-FR");
      }
      if (forceToast) {
        showToast(
          "Données actualisées (" + state.profiles.length + " inscrits, " + state.requests.length + " demandes).",
          true
        );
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

  async function updateRequestStatus(reqRow, newStatus, selectEl) {
    if (!reqRow || !reqRow.id || reqRow.status === newStatus) return;

    const previous = reqRow.status;
    if (selectEl) selectEl.disabled = true;

    try {
      const cfg = getConfig();
      await apiRequest(
        "/rest/v1/" + encodeURIComponent(cfg.table) + "?id=eq." + encodeURIComponent(reqRow.id),
        {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ status: newStatus }),
        }
      );

      reqRow.status = newStatus;
      renderStats();
      renderRequests();
      showToast(
        "Statut de " + reqRow.reference + " mis à jour : " + (STATUS_LABELS[newStatus] || newStatus),
        true
      );
    } catch {
      if (selectEl) selectEl.value = previous;
      showToast("Erreur lors de la mise à jour du statut.");
    } finally {
      if (selectEl) selectEl.disabled = false;
    }
  }

  function renderStats() {
    const usersEl = byId("adminStatUsers");
    const reqsEl = byId("adminStatRequests");
    const pendingEl = byId("adminStatPending");
    const splitEl = byId("adminStatSplit");
    const tabReqCount = byId("adminTabRequestsCount");
    const tabUserCount = byId("adminTabUsersCount");

    const pendingCount = state.requests.filter(function (r) {
      return r.status === "recue" || r.status === "en_cours";
    }).length;
    const topupCount = state.requests.filter(function (r) {
      return r.service_type === "gaming_topup";
    }).length;
    const meruCount = state.requests.filter(function (r) {
      return r.service_type === "meru_card";
    }).length;

    if (usersEl) usersEl.textContent = String(state.profiles.length);
    if (reqsEl) reqsEl.textContent = String(state.requests.length);
    if (pendingEl) pendingEl.textContent = String(pendingCount);
    if (splitEl) splitEl.textContent = topupCount + " / " + meruCount;
    if (tabReqCount) tabReqCount.textContent = String(state.requests.length);
    if (tabUserCount) tabUserCount.textContent = String(state.profiles.length);
  }

  function createKv(label, value) {
    const box = document.createElement("div");
    box.className = "admin-kv";

    const lbl = document.createElement("span");
    lbl.className = "admin-kv-label";
    lbl.textContent = label;

    const val = document.createElement("span");
    val.className = "admin-kv-val";
    val.textContent = value || "—";

    box.appendChild(lbl);
    box.appendChild(val);
    return box;
  }

  function getFilteredRequests() {
    const q = state.requestQuery.trim().toLowerCase();
    return state.requests.filter(function (row) {
      if (state.serviceFilter !== "all" && row.service_type !== state.serviceFilter) {
        return false;
      }
      if (state.statusFilter !== "all" && row.status !== state.statusFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [
        row.reference,
        row.phone,
        row.game,
        row.package_label,
        row.player_id,
        row.player_nickname,
        row.payment_method,
        row.payment_status,
        row.moncash_tx_id,
        row.full_name,
        row.email,
        row.country,
        row.card_purpose,
        row.note,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }

  function renderRequests() {
    const container = byId("adminRequestsList");
    if (!container) return;

    const rows = getFilteredRequests();
    container.textContent = "";

    if (!state.requests.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "Aucune demande client reçue dans Supabase pour le moment.";
      container.appendChild(empty);
      return;
    }

    if (!rows.length) {
      const emptyFilter = document.createElement("div");
      emptyFilter.className = "empty-state";
      emptyFilter.textContent = "Aucune demande ne correspond à tes filtres.";
      container.appendChild(emptyFilter);
      return;
    }

    const fragment = document.createDocumentFragment();
    rows.forEach(function (row) {
      const isMeru = row.service_type === "meru_card";
      const card = document.createElement("article");
      card.className = "admin-req-card";

      const head = document.createElement("div");
      head.className = "admin-req-head";

      const badges = document.createElement("div");
      badges.className = "admin-req-badges";

      const refSpan = document.createElement("span");
      refSpan.className = "order-ref-line";
      refSpan.textContent = row.reference || "—";

      const serviceChip = document.createElement("span");
      serviceChip.className = isMeru ? "chip chip-violet" : "chip";
      const isMeruRecharge =
        isMeru &&
        (String(row.card_purpose || "").toLowerCase().includes("recharge") ||
          String(row.package_label || "").toLowerCase().includes("recharge"));
      serviceChip.textContent = isMeru
        ? isMeruRecharge
          ? "Recharge Meru"
          : "Création Meru"
        : "Gaming Top-Up";

      const statusBadge = document.createElement("span");
      statusBadge.className = "status-badge is-" + (row.status || "recue");
      statusBadge.textContent = STATUS_LABELS[row.status] || row.status || "Reçue";

      badges.appendChild(refSpan);
      badges.appendChild(serviceChip);
      badges.appendChild(statusBadge);

      const dateSpan = document.createElement("span");
      dateSpan.className = "admin-req-date";
      dateSpan.textContent = formatDate(row.created_at);

      head.appendChild(badges);
      head.appendChild(dateSpan);

      const details = document.createElement("div");
      details.className = "admin-req-details";

      if (isMeru) {
        details.appendChild(
          createKv(
            "Service Meru",
            row.package_label || (isMeruRecharge ? "Recharge carte Meru" : "Création de carte Meru (2 000 GDS)")
          )
        );
        details.appendChild(createKv("Nom complet", row.full_name));
        details.appendChild(createKv("Téléphone / WhatsApp", row.phone));
        details.appendChild(createKv("E-mail / Compte Meru", row.email));
        if (!isMeruRecharge) {
          details.appendChild(createKv("Pays", row.country));
          details.appendChild(createKv("Utilisation prévue", row.card_purpose));
        }
        details.appendChild(
          createKv(
            "Paiement",
            (row.payment_method === "moncash" ? "MonCash" : "Commande rapide") +
              (row.amount_gds ? " • " + row.amount_gds + " GDS" : "") +
              (row.payment_status === "paye" ? " (Payé ✓)" : " (En attente)")
          )
        );
        if (row.moncash_tx_id) {
          details.appendChild(createKv("Transaction MonCash", row.moncash_tx_id));
        }
      } else {
        details.appendChild(createKv("Jeu", row.game));
        details.appendChild(createKv("Recharge souhaitée", row.package_label));
        details.appendChild(createKv("ID joueur", row.player_id));
        if (row.player_nickname) {
          details.appendChild(createKv("Nom du compte", row.player_nickname));
        }
        details.appendChild(
          createKv(
            "Paiement",
            (row.payment_method === "moncash" ? "MonCash" : "Commande rapide") +
              (row.amount_gds ? " • " + row.amount_gds + " GDS" : "") +
              (row.payment_status === "paye" ? " (Payé ✓)" : " (En attente)")
          )
        );
        if (row.moncash_tx_id) {
          details.appendChild(createKv("Transaction MonCash", row.moncash_tx_id));
        }
        details.appendChild(createKv("Téléphone / WhatsApp", row.phone));
      }
      if (row.note) {
        details.appendChild(createKv("Note client", row.note));
      }

      const footer = document.createElement("div");
      footer.className = "admin-req-footer";

      const statusCtrl = document.createElement("div");
      statusCtrl.className = "admin-status-control";

      const selectId = "status-" + row.id;
      const selectLabel = document.createElement("label");
      selectLabel.setAttribute("for", selectId);
      selectLabel.textContent = "Changer le statut :";

      const select = document.createElement("select");
      select.id = selectId;
      select.className = "admin-status-select";
      STATUS_OPTIONS.forEach(function (opt) {
        const optionEl = document.createElement("option");
        optionEl.value = opt.value;
        optionEl.textContent = opt.label;
        if (row.status === opt.value) optionEl.selected = true;
        select.appendChild(optionEl);
      });
      select.addEventListener("change", function () {
        updateRequestStatus(row, select.value, select);
      });

      statusCtrl.appendChild(selectLabel);
      statusCtrl.appendChild(select);

      const links = document.createElement("div");
      links.className = "admin-req-links";

      const waUrl = buildWhatsAppUrl(
        row.phone,
        "Bonjour ! Suite à votre demande AYZENO (" + row.reference + ")..."
      );
      if (waUrl) {
        const waLink = document.createElement("a");
        waLink.className = "btn-whatsapp";
        waLink.href = waUrl;
        waLink.target = "_blank";
        waLink.rel = "noopener noreferrer";
        waLink.textContent = "Contacter WhatsApp";
        links.appendChild(waLink);
      }

      const copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "order-btn";
      copyBtn.textContent = "Copier réf.";
      copyBtn.addEventListener("click", function () {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(row.reference || "").then(function () {
            showToast("Référence " + row.reference + " copiée.", true);
          });
        }
      });
      links.appendChild(copyBtn);

      footer.appendChild(statusCtrl);
      footer.appendChild(links);

      card.appendChild(head);
      card.appendChild(details);
      card.appendChild(footer);
      fragment.appendChild(card);
    });

    container.appendChild(fragment);
  }

  function getFilteredUsers() {
    const q = state.userQuery.trim().toLowerCase();
    return state.profiles.filter(function (user) {
      if (state.roleFilter !== "all" && user.role !== state.roleFilter) {
        return false;
      }
      if (!q) return true;
      const hay = [user.full_name, user.email, user.phone, user.role]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }

  function renderUsers() {
    const container = byId("adminUsersList");
    if (!container) return;

    const users = getFilteredUsers();
    container.textContent = "";

    if (!state.profiles.length) {
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "Aucun utilisateur inscrit trouvé.";
      container.appendChild(empty);
      return;
    }

    if (!users.length) {
      const emptyFilter = document.createElement("div");
      emptyFilter.className = "empty-state";
      emptyFilter.textContent = "Aucun inscrit ne correspond à ta recherche.";
      container.appendChild(emptyFilter);
      return;
    }

    // Compter les demandes par user_id
    const reqCounts = Object.create(null);
    state.requests.forEach(function (r) {
      if (r.user_id) {
        reqCounts[r.user_id] = (reqCounts[r.user_id] || 0) + 1;
      }
    });

    const fragment = document.createDocumentFragment();
    users.forEach(function (user) {
      const isAdmin = user.role === "admin";
      const displayName = user.full_name || (user.email ? user.email.split("@")[0] : "Utilisateur");

      const card = document.createElement("article");
      card.className = "admin-user-card";

      const top = document.createElement("div");
      top.className = "admin-user-top";

      const avatar = document.createElement("div");
      avatar.className = isAdmin ? "admin-user-avatar is-admin" : "admin-user-avatar";
      avatar.setAttribute("aria-hidden", "true");
      avatar.textContent = displayName.charAt(0).toUpperCase() || "A";

      const nameWrap = document.createElement("div");
      nameWrap.className = "admin-user-name-wrap";

      const h3 = document.createElement("h3");
      h3.textContent = displayName;

      const emailDiv = document.createElement("div");
      emailDiv.className = "admin-user-email";
      emailDiv.textContent = user.email || "—";

      nameWrap.appendChild(h3);
      nameWrap.appendChild(emailDiv);

      const roleChip = document.createElement("span");
      roleChip.className = isAdmin ? "chip chip-violet" : "chip";
      roleChip.textContent = isAdmin ? "Admin" : "Client";

      top.appendChild(avatar);
      top.appendChild(nameWrap);
      top.appendChild(roleChip);

      const meta = document.createElement("div");
      meta.className = "admin-user-meta";
      meta.appendChild(createKv("Téléphone", user.phone || "Non renseigné"));
      meta.appendChild(createKv("Demandes liées", String(reqCounts[user.id] || 0)));

      const foot = document.createElement("div");
      foot.className = "admin-user-foot";

      const joined = document.createElement("span");
      joined.className = "admin-req-date";
      joined.textContent = "Inscrit le " + formatDate(user.created_at);
      foot.appendChild(joined);

      const waUrl = buildWhatsAppUrl(user.phone, "Bonjour " + displayName + ", ici l'équipe AYZENO !");
      if (waUrl) {
        const waLink = document.createElement("a");
        waLink.className = "btn-whatsapp";
        waLink.href = waUrl;
        waLink.target = "_blank";
        waLink.rel = "noopener noreferrer";
        waLink.textContent = "WhatsApp";
        foot.appendChild(waLink);
      }

      card.appendChild(top);
      card.appendChild(meta);
      card.appendChild(foot);
      fragment.appendChild(card);
    });

    container.appendChild(fragment);
  }

  function renderAll() {
    renderStats();
    renderRequests();
    renderUsers();
  }

  function switchAdminTab(tabName) {
    const safeTab = tabName === "users" ? "users" : "requests";
    state.activeTab = safeTab;

    const reqPanel = byId("adminPanelRequests");
    const userPanel = byId("adminPanelUsers");
    if (reqPanel) reqPanel.hidden = safeTab !== "requests";
    if (userPanel) userPanel.hidden = safeTab !== "users";

    document.querySelectorAll("[data-admin-tab]").forEach(function (btn) {
      const active = btn.dataset.adminTab === safeTab;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", active ? "true" : "false");
    });
  }

  function csvEscape(value) {
    const str = String(value == null ? "" : value);
    if (/[",\r\n]/.test(str)) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function exportCurrentCsv() {
    if (!isAdminUser()) return;
    let headers = [];
    let rows = [];
    let filename = "ayzeno-export.csv";

    if (state.activeTab === "users") {
      headers = ["Nom complet", "Email", "Telephone", "Role", "Date inscription"];
      rows = getFilteredUsers().map(function (u) {
        return [u.full_name || "", u.email || "", u.phone || "", u.role || "client", u.created_at || ""];
      });
      filename = "ayzeno-inscrits.csv";
    } else {
      headers = [
        "Reference",
        "Service",
        "Statut",
        "Telephone",
        "Jeu",
        "Recharge",
        "ID Joueur",
        "Nom du compte",
        "Paiement",
        "Montant GDS",
        "Statut paiement",
        "Transaction MonCash",
        "Nom complet",
        "Email",
        "Pays",
        "Utilisation",
        "Note",
        "Date",
      ];
      rows = getFilteredRequests().map(function (r) {
        return [
          r.reference || "",
          r.service_type || "",
          r.status || "",
          r.phone || "",
          r.game || "",
          r.package_label || "",
          r.player_id || "",
          r.player_nickname || "",
          r.payment_method || "manuel",
          r.amount_gds || "",
          r.payment_status || "en_attente",
          r.moncash_tx_id || "",
          r.full_name || "",
          r.email || "",
          r.country || "",
          r.card_purpose || "",
          r.note || "",
          r.created_at || "",
        ];
      });
      filename = "ayzeno-demandes.csv";
    }

    const csvLines = [headers.map(csvEscape).join(",")].concat(
      rows.map(function (cols) {
        return cols.map(csvEscape).join(",");
      })
    );
    const blob = new Blob(["\uFEFF" + csvLines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Export CSV téléchargé (" + rows.length + " lignes).", true);
  }

  function bindEvents() {
    document.querySelectorAll("[data-admin-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchAdminTab(btn.dataset.adminTab);
      });
    });

    document.querySelectorAll("[data-admin-service]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.serviceFilter = btn.dataset.adminService || "all";
        document.querySelectorAll("[data-admin-service]").forEach(function (other) {
          const active = other === btn;
          other.classList.toggle("is-active", active);
          other.setAttribute("aria-pressed", active ? "true" : "false");
        });
        renderRequests();
      });
    });

    const statusSelect = byId("adminStatusFilter");
    if (statusSelect) {
      statusSelect.addEventListener("change", function () {
        state.statusFilter = statusSelect.value || "all";
        renderRequests();
      });
    }

    const reqSearch = byId("adminRequestsSearch");
    if (reqSearch) {
      reqSearch.addEventListener("input", function () {
        state.requestQuery = reqSearch.value;
        renderRequests();
      });
    }

    document.querySelectorAll("[data-admin-role]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.roleFilter = btn.dataset.adminRole || "all";
        document.querySelectorAll("[data-admin-role]").forEach(function (other) {
          const active = other === btn;
          other.classList.toggle("is-active", active);
          other.setAttribute("aria-pressed", active ? "true" : "false");
        });
        renderUsers();
      });
    });

    const userSearch = byId("adminUsersSearch");
    if (userSearch) {
      userSearch.addEventListener("input", function () {
        state.userQuery = userSearch.value;
        renderUsers();
      });
    }

    const refreshBtn = byId("adminRefreshBtn");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", function () {
        loadAdminData(true);
      });
    }

    const exportBtn = byId("adminExportCsvBtn");
    if (exportBtn) {
      exportBtn.addEventListener("click", exportCurrentCsv);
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
          state.loadedOnce = false;
          renderAll();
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
