/**
 * AYZENO — Module Free Fire Diamants (Gaming Top-Up)
 * - Détection intelligente du compte Free Fire (pseudo, région, niveau) via /api/freefire-lookup
 * - Mémoire locale UID ↔ pseudo (ayzenoFreeFireProfiles) + confirmation manuelle optionnelle
 * - Grille de packs Diamants avec tarifs GDS (base 110 diamants = 145 GDS)
 * - Récapitulatif temps réel et synchronisation Supabase / localStorage
 */
(function (global) {
  "use strict";

  const LAST_PLAYER_ID_KEY = "ayzenoLastFreeFireUid";
  const PROFILE_CACHE_KEY = "ayzenoFreeFireProfiles";
  const PENDING_MONCASH_KEY = "ayzenoPendingMonCashRef";
  const AUTO_LOOKUP_DEBOUNCE_MS = 450;
  const MAX_CACHED_PROFILES = 25;

  // Grille officielle Free Fire — Diamants (Client : 110 = 145 GDS | Revendeur : 110 = 135 GDS)
  const FREE_FIRE_PACKS = [
    {
      id: "ff-110",
      totalDiamonds: 110,
      title: "110 Diamants",
      breakdown: "100 + 10 bonus",
      badge: "Populaire",
      isPopular: true,
      priceGds: 145,
      resellerPriceGds: 135,
    },
    {
      id: "ff-341",
      totalDiamonds: 341,
      title: "341 Diamants",
      breakdown: "310 + 31 bonus",
      badge: "+31 bonus",
      isPopular: false,
      priceGds: 450,
      resellerPriceGds: 420,
    },
    {
      id: "ff-572",
      totalDiamonds: 572,
      title: "572 Diamants",
      breakdown: "520 + 52 bonus",
      badge: "+52 bonus",
      isPopular: false,
      priceGds: 750,
      resellerPriceGds: 700,
    },
    {
      id: "ff-1166",
      totalDiamonds: 1166,
      title: "1 166 Diamants",
      breakdown: "1 060 + 106 bonus",
      badge: "+106 bonus",
      isPopular: false,
      priceGds: 1530,
      resellerPriceGds: 1430,
    },
    {
      id: "ff-2398",
      totalDiamonds: 2398,
      title: "2 398 Diamants",
      breakdown: "2 180 + 218 bonus",
      badge: "+218 bonus",
      isPopular: false,
      priceGds: 3150,
      resellerPriceGds: 2940,
    },
    {
      id: "ff-6160",
      totalDiamonds: 6160,
      title: "6 160 Diamants",
      breakdown: "5 600 + 560 bonus",
      badge: "+560 bonus",
      isPopular: false,
      priceGds: 8090,
      resellerPriceGds: 7560,
    },
  ];

  let selectedPack = null;
  let selectedPaymentMethod = "moncash";
  let moncashStatus = { checked: false, configured: false, mode: "sandbox" };
  let isPlayerVerified = false;
  let detectedProfile = null; // { uid, nickname, region, level, source }
  let lastOrderSummaryText = "";
  let lookupAbortController = null;
  let autoLookupTimer = null;
  let lastLookedUpUid = "";

  function byId(id) {
    return document.getElementById(id);
  }

  function formatGds(amount) {
    if (typeof amount !== "number" || !Number.isFinite(amount)) return "— GDS";
    return amount.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " GDS";
  }

  function isResellerMode() {
    return Boolean(global.AYZENO && global.AYZENO.auth && global.AYZENO.auth.isReseller());
  }

  function getWalletBalance() {
    return global.AYZENO && global.AYZENO.auth && global.AYZENO.auth.getWalletBalance
      ? global.AYZENO.auth.getWalletBalance()
      : 0;
  }

  function getPackPrice(pack) {
    if (!pack) return 0;
    return isResellerMode() ? pack.resellerPriceGds : pack.priceGds;
  }

  function getCachedProfiles() {
    try {
      const raw = global.localStorage.getItem(PROFILE_CACHE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function getCachedProfile(uid) {
    const map = getCachedProfiles();
    const item = map[uid];
    if (!item || !item.nickname) return null;
    return item;
  }

  function saveCachedProfile(uid, profile) {
    if (!uid || !profile || !profile.nickname) return;
    try {
      const map = getCachedProfiles();
      map[uid] = {
        uid: uid,
        nickname: String(profile.nickname).trim().slice(0, 64),
        region: profile.region || null,
        level: profile.level || null,
        source: profile.source || "verified",
        updatedAt: Date.now(),
      };

      const keys = Object.keys(map);
      if (keys.length > MAX_CACHED_PROFILES) {
        keys
          .sort(function (a, b) {
            return (map[a].updatedAt || 0) - (map[b].updatedAt || 0);
          })
          .slice(0, keys.length - MAX_CACHED_PROFILES)
          .forEach(function (k) {
            delete map[k];
          });
      }

      global.localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(map));
    } catch {
      // ignore storage quota errors
    }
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

      if (isResellerMode()) {
        const oldPrice = document.createElement("span");
        oldPrice.className = "diamond-old-price";
        oldPrice.textContent = formatGds(pack.priceGds);
        btn.appendChild(oldPrice);
      }

      const price = document.createElement("span");
      price.className = "diamond-price";
      price.textContent = formatGds(getPackPrice(pack));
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
    const activePrice = selectedPack ? getPackPrice(selectedPack) : 0;
    if (pkgInput) {
      pkgInput.value = selectedPack
        ? selectedPack.title + " (" + selectedPack.breakdown + ") — " + formatGds(activePrice)
        : "";
    }
    if (priceInput) {
      priceInput.value = selectedPack ? String(activePrice) : "";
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

  function getAvatarInitial(nickname) {
    const clean = (nickname || "").replace(/[^A-Za-z0-9À-ÿ]/g, "").trim();
    return clean ? clean.charAt(0).toUpperCase() : "FF";
  }

  function setProfileCard(profile) {
    const card = byId("playerProfileCard");
    const avatar = byId("playerProfileAvatar");
    const nameEl = byId("playerProfileName");
    const badgeEl = byId("playerProfileBadge");
    const metaEl = byId("playerProfileMeta");
    const hiddenNick = byId("playerNickname");

    detectedProfile = profile || null;
    if (hiddenNick) {
      hiddenNick.value = profile && profile.nickname ? profile.nickname : "";
    }

    if (!card) return;
    if (!profile || !profile.nickname) {
      card.hidden = true;
      return;
    }

    if (avatar) avatar.textContent = getAvatarInitial(profile.nickname);
    if (nameEl) nameEl.textContent = profile.nickname;

    if (badgeEl) {
      const isCached =
        profile.source === "cache" ||
        profile.source === "manual" ||
        profile.source === "supabase_cache";
      badgeEl.classList.toggle("is-cached", isCached);
      badgeEl.textContent =
        profile.source === "manual"
          ? "Pseudo confirmé ✓"
          : profile.source === "supabase_cache"
          ? "Reconnu AYZENO ✓"
          : profile.source === "cache"
          ? "Mémoire AYZENO ✓"
          : "Compte Free Fire détecté ✓";
    }

    if (metaEl) {
      const parts = ["UID " + profile.uid];
      if (profile.region) parts.push("Serveur " + profile.region);
      if (profile.level) parts.push("Niv. " + profile.level);
      metaEl.textContent = parts.join(" • ");
    }

    card.hidden = false;
  }

  function showManualFallback(visible, prefill) {
    const box = byId("playerNicknameFallback");
    const input = byId("manualNickname");
    if (!box) return;
    box.hidden = !visible;
    if (input && typeof prefill === "string") {
      input.value = prefill;
    }
  }

  function setVerifyFeedback(state, text) {
    const statusBox = byId("playerVerifyStatus");
    const verifyBtn = byId("verifyPlayerBtn");
    const progressBar = byId("playerLookupProgress");

    if (progressBar) {
      progressBar.hidden = state !== "loading";
    }

    if (verifyBtn) {
      verifyBtn.classList.toggle("is-verified", state === "valid");
      verifyBtn.classList.toggle("is-loading", state === "loading");
      verifyBtn.disabled = state === "loading";
      if (state === "loading") {
        verifyBtn.textContent = "Recherche...";
      } else if (state === "valid") {
        verifyBtn.textContent = "Compte vérifié ✓";
      } else {
        verifyBtn.textContent = "Vérifier ID";
      }
    }

    if (!statusBox) return;
    statusBox.classList.remove("is-valid", "is-invalid", "is-loading", "is-warn");
    statusBox.textContent = "";

    if (!state || !text) {
      statusBox.hidden = true;
      return;
    }

    if (state === "loading") {
      const spinner = document.createElement("span");
      spinner.className = "ff-spinner";
      spinner.setAttribute("aria-hidden", "true");
      const span = document.createElement("span");
      span.textContent = text;
      statusBox.appendChild(spinner);
      statusBox.appendChild(span);
      statusBox.classList.add("is-loading");
    } else {
      statusBox.textContent = text;
      if (state === "valid") statusBox.classList.add("is-valid");
      if (state === "invalid") statusBox.classList.add("is-invalid");
      if (state === "warn") statusBox.classList.add("is-warn");
    }

    statusBox.hidden = false;
  }

  function getSelectedRegion() {
    const sel = byId("playerRegion");
    return sel && sel.value ? sel.value.trim().toUpperCase() : "US";
  }

  async function lookupFreeFireAccount(uid) {
    if (lookupAbortController) {
      try {
        lookupAbortController.abort();
      } catch {
        // ignore abort errors
      }
    }
    lookupAbortController = new AbortController();
    const signal = lookupAbortController.signal;
    const region = getSelectedRegion();

    const response = await global.fetch(
      "/api/freefire-lookup?uid=" +
        encodeURIComponent(uid) +
        "&region=" +
        encodeURIComponent(region),
      {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: signal,
      }
    );

    if (!response.ok) {
      return { ok: false, found: false, uid: uid };
    }
    return response.json();
  }

  function saveNicknameToSharedCache(uid, nickname) {
    if (!uid || !nickname) return;
    try {
      global
        .fetch("/api/freefire-lookup", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            uid: uid,
            nickname: nickname,
            region: getSelectedRegion(),
          }),
        })
        .catch(function () {
          // ignore network errors
        });
    } catch {
      // ignore
    }
  }

  async function handleVerifyPlayerId(options) {
    const opts = options || {};
    const input = byId("player");
    if (!input) return false;

    const check = validatePlayerIdFormat(input.value);
    if (!check.ok) {
      isPlayerVerified = false;
      setProfileCard(null);
      showManualFallback(false);
      if (!opts.silent) {
        setFieldError("player", check.message);
        setVerifyFeedback("invalid", check.message);
        input.focus();
      }
      updateSummary();
      return false;
    }

    const uid = check.uid;
    input.value = uid;
    lastLookedUpUid = uid;
    setFieldError("player", "");
    saveLastPlayerId(uid);

    // Affichage immédiat si déjà connu en mémoire locale pendant qu'on actualise en ligne
    const cached = getCachedProfile(uid);
    if (cached) {
      setProfileCard({
        uid: uid,
        nickname: cached.nickname,
        region: cached.region,
        level: cached.level,
        source: "cache",
      });
    } else {
      setProfileCard(null);
    }

    showManualFallback(false);
    setVerifyFeedback(
      "loading",
      "Recherche automatique du pseudo Free Fire (" + uid + " • ~2 à 6 s)..."
    );
    updateSummary();

    try {
      const data = await lookupFreeFireAccount(uid);

      // Ignorer si l'utilisateur a modifié l'UID entre-temps
      if (byId("player") && byId("player").value.trim() !== uid) {
        return false;
      }

      if (data && data.found && data.nickname) {
        const profile = {
          uid: uid,
          nickname: data.nickname,
          region: data.region || null,
          level: data.level || null,
          source: data.source || "verified",
        };
        isPlayerVerified = true;
        saveCachedProfile(uid, profile);
        setProfileCard(profile);
        showManualFallback(false);
        setVerifyFeedback("valid", "");
        updateSummary();
        return true;
      }

      // Si le serveur distant ne renvoie pas ce compte mais qu'on l'a déjà mémorisé localement
      if (cached) {
        isPlayerVerified = true;
        setProfileCard({
          uid: uid,
          nickname: cached.nickname,
          region: cached.region,
          level: cached.level,
          source: "cache",
        });
        showManualFallback(false);
        setVerifyFeedback("valid", "");
        updateSummary();
        return true;
      }

      // Format UID valide, passerelle externe sans correspondance : fallback fluide non bloquant
      isPlayerVerified = true;
      setProfileCard(null);
      setVerifyFeedback(
        "warn",
        "✓ Format UID Free Fire valide (" +
          uid +
          ") — pseudo non détecté automatiquement sur ce serveur. Tu peux commander directement ou confirmer ton pseudo ci-dessous."
      );
      showManualFallback(true, "");
      updateSummary();
      return true;
    } catch (err) {
      if (err && err.name === "AbortError") {
        return false;
      }

      if (cached) {
        isPlayerVerified = true;
        setProfileCard({
          uid: uid,
          nickname: cached.nickname,
          region: cached.region,
          level: cached.level,
          source: "cache",
        });
        showManualFallback(false);
        setVerifyFeedback("valid", "");
        updateSummary();
        return true;
      }

      isPlayerVerified = true;
      setProfileCard(null);
      setVerifyFeedback(
        "warn",
        "✓ Format UID valide (" +
          uid +
          ") — détection en ligne indisponible pour le moment. Tu peux poursuivre ta commande normalement."
      );
      showManualFallback(true, "");
      updateSummary();
      return true;
    }
  }

  function handleSaveManualNickname() {
    const playerInput = byId("player");
    const manualInput = byId("manualNickname");
    if (!playerInput || !manualInput) return;

    const uidCheck = validatePlayerIdFormat(playerInput.value);
    const nick = manualInput.value.trim().slice(0, 40);
    if (!uidCheck.ok || !nick) {
      manualInput.focus();
      return;
    }

    const profile = {
      uid: uidCheck.uid,
      nickname: nick,
      region: getSelectedRegion(),
      level: null,
      source: "manual",
    };
    isPlayerVerified = true;
    saveCachedProfile(uidCheck.uid, profile);
    saveNicknameToSharedCache(uidCheck.uid, nick);
    setProfileCard(profile);
    showManualFallback(false);
    setVerifyFeedback("valid", "");
    updateSummary();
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
      const cached = getCachedProfile(saved);
      btn.title = cached
        ? "Remplir avec " + cached.nickname + " (" + saved + ")"
        : "Remplir avec ton dernier ID (" + saved + ")";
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

  function getEffectiveNickname() {
    if (detectedProfile && detectedProfile.nickname) {
      return detectedProfile.nickname;
    }
    const manualInput = byId("manualNickname");
    if (manualInput && manualInput.value.trim()) {
      return manualInput.value.trim().slice(0, 40);
    }
    return "";
  }

  function syncResellerPaymentUI() {
    const reseller = isResellerMode();
    const banner = byId("resellerPricingBanner");
    const walletBox = byId("resellerWalletPayBox");
    const payGrid = byId("paymentMethodGroup");
    const balEl = byId("topupWalletBalance");
    const statusEl = byId("topupWalletStatus");

    if (banner) banner.hidden = !reseller;
    if (walletBox) walletBox.hidden = !reseller;
    if (payGrid) payGrid.hidden = reseller;

    if (reseller) {
      const bal = getWalletBalance();
      if (balEl) balEl.textContent = formatGds(bal);
      if (statusEl) {
        statusEl.classList.remove("is-ok", "is-low");
        if (!selectedPack) {
          statusEl.textContent = "Sélectionne un pack pour vérifier ton solde";
        } else {
          const needed = getPackPrice(selectedPack);
          if (bal >= needed) {
            statusEl.textContent = "✓ Solde suffisant (reste après achat : " + formatGds(bal - needed) + ")";
            statusEl.classList.add("is-ok");
          } else {
            statusEl.textContent =
              "Solde insuffisant — il manque " + formatGds(needed - bal) + " pour ce pack";
            statusEl.classList.add("is-low");
          }
        }
      }
    }
  }

  function updateSummary() {
    const reseller = isResellerMode();
    const activePrice = selectedPack ? getPackPrice(selectedPack) : null;

    syncResellerPaymentUI();

    setSummaryValue("sumGame", "Free Fire — Diamants", "Free Fire — Diamants");
    setSummaryValue(
      "sumPackage",
      selectedPack ? selectedPack.title + " (" + selectedPack.breakdown + ")" : "",
      "À choisir"
    );
    setSummaryValue(
      "sumPrice",
      activePrice ? formatGds(activePrice) + (reseller ? " (Revendeur)" : "") : "",
      "—"
    );

    const playerVal = byId("player") ? byId("player").value.trim() : "";
    setSummaryValue(
      "sumPlayer",
      playerVal ? playerVal + (isPlayerVerified ? " ✓" : "") : "",
      "Non renseigné"
    );

    const nick = getEffectiveNickname();
    setSummaryValue(
      "sumNickname",
      nick ? nick + (detectedProfile && detectedProfile.region ? " (" + detectedProfile.region + ")" : "") : "",
      playerVal ? "Non détecté" : "En attente de détection"
    );

    const payLabel = reseller
      ? "Portefeuille AYZENO (" + formatGds(getWalletBalance()) + ")"
      : selectedPaymentMethod === "moncash"
      ? moncashStatus.configured
        ? "MonCash (Digicel)"
        : "MonCash (confirmation AYZENO)"
      : "Commande rapide (WhatsApp)";
    setSummaryValue("sumPayment", payLabel, "MonCash (Digicel)");

    setSummaryValue("sumContact", byId("contact") ? byId("contact").value : "", "+509 ...");
    setSummaryValue("sumNote", byId("topupNote") ? byId("topupNote").value : "", "Aucune note");

    const checkoutLabel = byId("checkoutPackLabel");
    const checkoutPrice = byId("checkoutPackPrice");
    const submitBtn = byId("topupSubmitBtn");
    const submitSpan = submitBtn ? submitBtn.querySelector("span") : null;

    if (checkoutLabel) {
      checkoutLabel.textContent = selectedPack
        ? "Free Fire • " + selectedPack.title + (reseller ? " (Tarif Revendeur)" : " (" + selectedPack.breakdown + ")")
        : "Choisis un montant";
    }
    if (checkoutPrice) {
      checkoutPrice.textContent = activePrice ? formatGds(activePrice) : "— GDS";
    }
    if (submitBtn && !submitBtn.disabled) {
      if (reseller) {
        submitBtn.classList.remove("is-moncash");
        if (submitSpan) {
          submitSpan.textContent = activePrice
            ? "Payer via Portefeuille (" + formatGds(activePrice) + ")"
            : "Payer via Portefeuille AYZENO";
        }
      } else {
        const isMc = selectedPaymentMethod === "moncash";
        submitBtn.classList.toggle("is-moncash", isMc);
        if (submitSpan) {
          submitSpan.textContent = isMc ? "Payer avec MonCash" : "Commander maintenant";
        }
      }
    }
  }

  function selectPaymentMethod(method) {
    selectedPaymentMethod = method === "manuel" ? "manuel" : "moncash";
    const hiddenPay = byId("paymentMethod");
    if (hiddenPay) hiddenPay.value = selectedPaymentMethod;

    document.querySelectorAll("#paymentMethodGroup .ff-payment-card").forEach(function (card) {
      const match = card.dataset.payMethod === selectedPaymentMethod;
      card.classList.toggle("is-selected", match);
      card.setAttribute("aria-checked", match ? "true" : "false");
    });

    updateSummary();
  }

  async function refreshMonCashStatus() {
    const badge = byId("moncashStatusBadge");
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

    if (badge) {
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
    }
    updateSummary();
  }

  async function startMonCashPayment(reference, packId) {
    const response = await global.fetch("/api/moncash-create-payment", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        reference: reference,
        packId: packId,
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

  function showMonCashReturnBanner(type, text) {
    const banner = byId("moncashReturnBanner");
    if (!banner) return;
    banner.classList.remove("is-paid", "is-warn");
    if (type === "paid") banner.classList.add("is-paid");
    if (type === "warn") banner.classList.add("is-warn");
    banner.textContent = text;
    banner.hidden = false;
  }

  async function checkMonCashReturnUrl() {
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
      pendingService = global.sessionStorage.getItem("ayzenoPendingMonCashService") || "";
    } catch {
      // ignore
    }

    // Si le retour MonCash concerne Carte Meru ou Portefeuille Revendeur, laisser son module le traiter
    if (
      pendingService === "meru" ||
      pendingService === "wallet" ||
      /^AYZ-(?:MRU|WLT)-/i.test(pendingRef)
    ) {
      return;
    }

    if (global.AYZENO && global.AYZENO.router && global.AYZENO.router.navigate) {
      global.AYZENO.router.navigate("topup");
    } else if (global.location.hash !== "#topup") {
      global.location.hash = "#topup";
    }

    showMonCashReturnBanner("loading", "Vérification de ton paiement MonCash en cours...");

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
        const ref = data.reference || pendingRef || "ta commande";
        const tx = data.transactionId || transactionId || "";
        if (ref && global.AYZENO.storage && global.AYZENO.storage.updateOrderByReference) {
          global.AYZENO.storage.updateOrderByReference(ref, {
            paymentMethod: "moncash",
            paymentStatus: "paye",
            moncashTxId: tx,
            status: "Payé via MonCash ✓ (en cours de livraison)",
          });
        }
        try {
          global.sessionStorage.removeItem(PENDING_MONCASH_KEY);
        } catch {
          // ignore
        }
        showMonCashReturnBanner(
          "paid",
          "✓ Paiement MonCash confirmé ! Commande " +
            ref +
            (tx ? " • Transaction MonCash #" + tx : "") +
            (data.amountGds ? " (" + formatGds(data.amountGds) + ")" : "") +
            ". Tes diamants Free Fire sont en cours de traitement."
        );
        if (global.AYZENO.views && global.AYZENO.views.renderOrders) {
          global.AYZENO.views.renderOrders();
        }
      } else {
        showMonCashReturnBanner(
          "warn",
          (data && (data.message || data.error)) ||
            "Le paiement MonCash n’a pas encore été confirmé. Vérifie ta commande dans Mon compte ou contacte le support AYZENO."
        );
      }
    } catch {
      showMonCashReturnBanner(
        "warn",
        "Impossible de joindre le serveur de vérification MonCash pour le moment. Ta commande reste suivie dans Mon compte."
      );
    } finally {
      if (global.history && global.history.replaceState) {
        const cleanUrl = global.location.pathname + "#topup";
        global.history.replaceState({}, "", cleanUrl);
      }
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
    ];
    if (order.playerNickname) {
      lines.push("Nom du compte : " + order.playerNickname);
    }
    lines.push(
      "Paiement : " +
        (order.paymentMethod === "wallet"
          ? "Portefeuille AYZENO (Payé ✓)"
          : order.paymentMethod === "moncash"
          ? "MonCash (Digicel)"
          : "Commande rapide (WhatsApp)")
    );
    if (order.moncashTxId) {
      lines.push("Transaction MonCash : " + order.moncashTxId);
    }
    lines.push("Contact : " + order.contact);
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

  function renderConfirmation(result, moncashInfo) {
    const box = byId("topupSuccess");
    if (!box) return;

    const order = result.order;
    const mc = moncashInfo || null;
    lastOrderSummaryText = buildCopyableText(order);

    box.textContent = "";

    const wrap = document.createElement("div");
    wrap.className = "confirmation-card";

    const top = document.createElement("div");
    top.className = "confirmation-top";

    const heading = document.createElement("strong");
    if (mc && mc.walletPaid) {
      heading.textContent = "Commande payée via Portefeuille AYZENO ✓";
    } else if (mc && mc.notConfigured) {
      heading.textContent = "Commande enregistrée — Paiement MonCash à confirmer";
    } else if (mc && mc.error) {
      heading.textContent = "Commande enregistrée — Redirection MonCash à réessayer";
    } else {
      heading.textContent = result.synced
        ? "Commande Free Fire enregistrée dans Supabase !"
        : "Commande enregistrée sur cet appareil";
    }

    const ref = document.createElement("span");
    ref.className = "ref-badge";
    ref.textContent = order.reference;

    top.appendChild(heading);
    top.appendChild(ref);

    const detail = document.createElement("p");
    detail.style.margin = "0";
    const accountLabel = order.playerNickname
      ? "Compte " + order.playerNickname + " (UID " + order.player + ")"
      : "ID joueur " + order.player;

    if (mc && mc.walletPaid) {
      detail.textContent =
        order.game +
        " — " +
        order.package +
        " • " +
        accountLabel +
        ". Débité instantanément de ton Portefeuille AYZENO (nouveau solde : " +
        formatGds(mc.balanceAfter) +
        "). Livraison des diamants en cours !";
    } else if (mc && mc.notConfigured) {
      detail.textContent =
        order.game +
        " — " +
        order.package +
        " • " +
        accountLabel +
        ". Le paiement automatique MonCash Business sera actif dès que les clés API Digicel seront ajoutées dans Vercel. En attendant, ta commande est bien enregistrée et notre équipe te contacte sur " +
        order.contact +
        " pour finaliser le paiement MonCash.";
    } else if (mc && mc.error) {
      detail.textContent =
        order.game +
        " — " +
        order.package +
        " • " +
        accountLabel +
        ". Ta commande est sauvegardée, mais la passerelle MonCash n’a pas répondu (" +
        mc.error +
        "). Tu peux réessayer ou finaliser avec notre équipe sur " +
        order.contact +
        ".";
    } else {
      detail.textContent =
        order.game +
        " — " +
        order.package +
        " • " +
        accountLabel +
        ". Notre équipe te contacte rapidement sur " +
        order.contact +
        " pour finaliser la recharge." +
        (result.mode === "error" ? " (Sauvegardée localement : échec d'envoi Supabase.)" : "");
    }

    const actions = document.createElement("div");
    actions.className = "confirmation-actions";

    if (mc && mc.error && mc.packId) {
      const retryMcBtn = document.createElement("button");
      retryMcBtn.type = "button";
      retryMcBtn.className = "btn btn-primary btn-sm";
      retryMcBtn.textContent = "Réessayer MonCash";
      retryMcBtn.addEventListener("click", async function () {
        retryMcBtn.disabled = true;
        retryMcBtn.textContent = "Connexion MonCash...";
        const retryRes = await startMonCashPayment(order.reference, mc.packId);
        if (retryRes.ok && retryRes.data.redirectUrl) {
          try {
            global.sessionStorage.setItem(PENDING_MONCASH_KEY, order.reference);
          } catch {
            // ignore
          }
          global.location.assign(retryRes.data.redirectUrl);
          return;
        }
        retryMcBtn.disabled = false;
        retryMcBtn.textContent = "Réessayer MonCash";
        if (global.AYZENO.views && global.AYZENO.views.showToast) {
          global.AYZENO.views.showToast(
            (retryRes.data && (retryRes.data.message || retryRes.data.error)) ||
              "Passerelle MonCash indisponible."
          );
        }
      });
      actions.appendChild(retryMcBtn);
    }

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

    document.querySelectorAll("#paymentMethodGroup .ff-payment-card").forEach(function (card) {
      card.addEventListener("click", function () {
        selectPaymentMethod(card.dataset.payMethod);
      });
    });
    selectPaymentMethod("moncash");
    refreshMonCashStatus();
    checkMonCashReturnUrl();

    const verifyBtn = byId("verifyPlayerBtn");
    if (verifyBtn) {
      verifyBtn.addEventListener("click", function () {
        if (autoLookupTimer) {
          clearTimeout(autoLookupTimer);
          autoLookupTimer = null;
        }
        handleVerifyPlayerId({ silent: false });
      });
    }

    const saveManualBtn = byId("saveManualNicknameBtn");
    if (saveManualBtn) {
      saveManualBtn.addEventListener("click", handleSaveManualNickname);
    }

    const manualInput = byId("manualNickname");
    if (manualInput) {
      manualInput.addEventListener("input", updateSummary);
      manualInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
          event.preventDefault();
          handleSaveManualNickname();
        }
      });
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
          handleVerifyPlayerId({ silent: false });
        }
      });
    }

    const regionSelect = byId("playerRegion");
    if (regionSelect) {
      regionSelect.addEventListener("change", function () {
        const raw = byId("player") ? byId("player").value.trim() : "";
        if (/^[0-9]{6,14}$/.test(raw)) {
          lastLookedUpUid = "";
          handleVerifyPlayerId({ silent: true });
        }
      });
    }

    const playerInput = byId("player");
    if (playerInput) {
      playerInput.addEventListener("input", function () {
        const raw = playerInput.value.trim();
        if (autoLookupTimer) {
          clearTimeout(autoLookupTimer);
          autoLookupTimer = null;
        }
        if (lookupAbortController) {
          try {
            lookupAbortController.abort();
          } catch {
            // ignore
          }
        }

        isPlayerVerified = false;
        setFieldError("player", "");
        setProfileCard(null);
        showManualFallback(false);
        setVerifyFeedback("", "");
        updateSummary();

        // Détection automatique rapide dès 6 à 14 chiffres (450 ms)
        if (/^[0-9]{6,14}$/.test(raw) && raw !== lastLookedUpUid) {
          autoLookupTimer = setTimeout(function () {
            handleVerifyPlayerId({ silent: true });
          }, AUTO_LOOKUP_DEBOUNCE_MS);
        }
      });

      playerInput.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
          event.preventDefault();
          if (autoLookupTimer) {
            clearTimeout(autoLookupTimer);
            autoLookupTimer = null;
          }
          handleVerifyPlayerId({ silent: false });
        }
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
      const reseller = isResellerMode();
      const isMonCash = !reseller && selectedPaymentMethod === "moncash";
      const packToOrder = selectedPack;
      const activePrice = getPackPrice(packToOrder);

      if (reseller && getWalletBalance() < activePrice) {
        if (global.AYZENO.views && global.AYZENO.views.showToast) {
          global.AYZENO.views.showToast(
            "Solde Portefeuille insuffisant (" +
              formatGds(getWalletBalance()) +
              " disponibles pour " +
              formatGds(activePrice) +
              "). Recharge ton portefeuille dans Mon compte."
          );
        }
        return;
      }

      if (submitBtn) submitBtn.disabled = true;
      if (labelSpan) {
        labelSpan.textContent = reseller
          ? "Débit Portefeuille..."
          : isMonCash
          ? "Préparation MonCash..."
          : "Enregistrement en cours...";
      }

      try {
        const uid = byId("player").value.trim();
        const nickname = getEffectiveNickname();
        saveLastPlayerId(uid);
        if (nickname) {
          saveCachedProfile(uid, {
            uid: uid,
            nickname: nickname,
            region: detectedProfile ? detectedProfile.region : getSelectedRegion(),
            level: detectedProfile ? detectedProfile.level : null,
            source: detectedProfile ? detectedProfile.source : "manual",
          });
          saveNicknameToSharedCache(uid, nickname);
        }

        const rawNote = byId("topupNote") ? byId("topupNote").value.trim() : "";
        const combinedNote = nickname
          ? "Pseudo Free Fire : " + nickname + (rawNote ? " | " + rawNote : "")
          : rawNote;

        // FLUX REVENDEUR : paiement atomique exclusif par Portefeuille AYZENO
        if (reseller) {
          const walletRes = await global.AYZENO.storage.payDiamondsWithWallet({
            packId: packToOrder.id,
            playerId: uid,
            playerNickname: nickname,
            phone: byId("contact").value.trim(),
            note: combinedNote,
          });

          if (!walletRes || !walletRes.ok) {
            if (global.AYZENO.views && global.AYZENO.views.showToast) {
              global.AYZENO.views.showToast(
                (walletRes && walletRes.error) || "Impossible de payer avec ton Portefeuille AYZENO."
              );
            }
            return;
          }

          if (global.AYZENO.auth && global.AYZENO.auth.setWalletBalance) {
            global.AYZENO.auth.setWalletBalance(walletRes.balance_after);
          }

          renderConfirmation(
            { order: walletRes.order, synced: true, mode: "supabase" },
            { walletPaid: true, balanceAfter: walletRes.balance_after }
          );

          form.reset();
          const gameInput = byId("game");
          if (gameInput) gameInput.value = "Free Fire";
          isPlayerVerified = false;
          lastLookedUpUid = "";
          setProfileCard(null);
          showManualFallback(false);
          setVerifyFeedback("", "");
          selectPack(null);
          if (global.AYZENO.views) global.AYZENO.views.updateOrderBadges();
          return;
        }

        const pkgText =
          packToOrder.title +
          " (" +
          packToOrder.breakdown +
          ") — " +
          formatGds(activePrice);

        const result = await global.AYZENO.storage.submitOrder({
          type: "Gaming Top-Up",
          service_type: "gaming_topup",
          game: "Free Fire",
          package: pkgText,
          packId: packToOrder.id,
          priceGds: activePrice,
          diamonds: packToOrder.totalDiamonds,
          player: uid,
          playerNickname: nickname,
          paymentMethod: selectedPaymentMethod,
          paymentStatus: "en_attente",
          contact: byId("contact").value.trim(),
          note: combinedNote,
        });

        let moncashInfo = null;
        if (isMonCash) {
          if (labelSpan) labelSpan.textContent = "Connexion à MonCash...";
          try {
            const mcRes = await startMonCashPayment(result.order.reference, packToOrder.id);
            if (mcRes.ok && mcRes.data && mcRes.data.redirectUrl) {
              try {
                global.sessionStorage.setItem(PENDING_MONCASH_KEY, result.order.reference);
              } catch {
                // ignore
              }
              if (global.AYZENO.views && global.AYZENO.views.showToast) {
                global.AYZENO.views.showToast("Redirection vers MonCash Digicel...", true);
              }
              global.location.assign(mcRes.data.redirectUrl);
              return;
            }
            if (mcRes.data && mcRes.data.code === "MONCASH_NOT_CONFIGURED") {
              moncashInfo = { notConfigured: true };
            } else {
              moncashInfo = {
                error: (mcRes.data && (mcRes.data.error || mcRes.data.message)) || "Erreur MonCash",
                packId: packToOrder.id,
              };
            }
          } catch {
            moncashInfo = {
              error: "Connexion réseau interrompue",
              packId: packToOrder.id,
            };
          }
        }

        renderConfirmation(result, moncashInfo);
        form.reset();
        const gameInput = byId("game");
        if (gameInput) gameInput.value = "Free Fire";
        isPlayerVerified = false;
        lastLookedUpUid = "";
        setProfileCard(null);
        showManualFallback(false);
        setVerifyFeedback("", "");
        selectPack(null);

        if (global.AYZENO.views) {
          global.AYZENO.views.updateOrderBadges();
        }
      } finally {
        if (submitBtn) submitBtn.disabled = false;
        updateSummary();
      }
    });

    if (global.AYZENO.auth && global.AYZENO.auth.onChange) {
      global.AYZENO.auth.onChange(function () {
        renderDiamondPacks();
        updateSummary();
      });
    }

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
