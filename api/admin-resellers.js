import { metric } from "@vercel/functions";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_bJ9xL5-8H0lG0L16V5-I3w_1j1u4_B_P";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIMEOUT_MS = 8000;

function getSupabaseConfig() {
  return {
    url: (process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL).trim().replace(/\/+$/, ""),
    anonKey: (process.env.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_PUBLISHABLE_KEY).trim(),
    serviceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim(),
  };
}

function jsonNoStore(body, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function getBearerToken(request) {
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

async function verifyAdminCaller(request, sb) {
  const token = getBearerToken(request);
  if (!token) {
    return { ok: false, status: 401, error: "Jeton d’authentification manquant." };
  }

  const userRes = await fetch(`${sb.url}/auth/v1/user`, {
    method: "GET",
    headers: {
      apikey: sb.anonKey,
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!userRes.ok) {
    return { ok: false, status: 401, error: "Session administrateur invalide ou expirée." };
  }

  const user = await userRes.json().catch(() => null);
  if (!user || !user.id) {
    return { ok: false, status: 401, error: "Utilisateur non reconnu." };
  }

  const profileRes = await fetch(
    `${sb.url}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=id,role&limit=1`,
    {
      method: "GET",
      headers: {
        apikey: sb.anonKey,
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }
  );

  const profiles = await profileRes.json().catch(() => []);
  const profile = Array.isArray(profiles) ? profiles[0] : null;
  if (!profile || profile.role !== "admin") {
    return { ok: false, status: 403, error: "Accès strictement réservé à l’administrateur." };
  }

  return { ok: true, token, adminId: user.id };
}

export async function GET(request) {
  const sb = getSupabaseConfig();
  try {
    const auth = await verifyAdminCaller(request, sb);
    if (!auth.ok) {
      return jsonNoStore({ ok: false, error: auth.error }, auth.status);
    }

    const res = await fetch(
      `${sb.url}/rest/v1/profiles?role=eq.reseller&select=id,email,full_name,phone,wallet_balance_gds,created_at&order=created_at.desc`,
      {
        method: "GET",
        headers: {
          apikey: sb.anonKey,
          Authorization: `Bearer ${auth.token}`,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      }
    );

    if (!res.ok) {
      console.error("[admin-resellers] GET list failed:", res.status);
      return jsonNoStore({ ok: false, error: "Impossible de charger la liste des revendeurs." }, 502);
    }

    const resellers = await res.json().catch(() => []);
    return jsonNoStore({
      ok: true,
      canCreateAccounts: true,
      resellers: Array.isArray(resellers) ? resellers : [],
    });
  } catch (err) {
    console.error("[admin-resellers] GET error:", err?.message || err);
    return jsonNoStore({ ok: false, error: "Erreur serveur lors du chargement des revendeurs." }, 500);
  }
}

export async function POST(request) {
  const startedAt = performance.now();
  const sb = getSupabaseConfig();
  let action = "unknown";
  let outcome = "error";

  try {
    const auth = await verifyAdminCaller(request, sb);
    if (!auth.ok) {
      outcome = "unauthorized";
      return jsonNoStore({ ok: false, error: auth.error }, auth.status);
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      outcome = "invalid_body";
      return jsonNoStore({ ok: false, error: "Requête JSON invalide." }, 400);
    }

    action = String(body.action || "create").trim().toLowerCase();

    // ACTION 1 : Créditer le portefeuille d'un revendeur existant
    if (action === "credit") {
      const userId = String(body.userId || "").trim();
      const amountGds = Math.round(Number(body.amountGds));
      const note = String(body.note || "Crédit administrateur AYZENO").trim().slice(0, 160);

      if (!UUID_REGEX.test(userId)) {
        outcome = "invalid_user";
        metric("admin.wallet_credited", 1, { outcome });
        return jsonNoStore({ ok: false, error: "Identifiant revendeur invalide." }, 400);
      }

      if (!Number.isFinite(amountGds) || amountGds <= 0 || amountGds > 5000000) {
        outcome = "invalid_amount";
        metric("admin.wallet_credited", 1, { outcome });
        return jsonNoStore({ ok: false, error: "Montant invalide (entre 1 et 5 000 000 GDS)." }, 400);
      }

      const rpcRes = await fetch(`${sb.url}/rest/v1/rpc/credit_reseller_wallet`, {
        method: "POST",
        headers: {
          apikey: sb.anonKey,
          Authorization: `Bearer ${auth.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          p_user_id: userId,
          p_amount_gds: amountGds,
          p_type: "topup_admin",
          p_reference: "AYZ-ADM-" + Date.now().toString(36).toUpperCase().slice(-6),
          p_moncash_tx_id: null,
          p_note: note,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      const rpcData = await rpcRes.json().catch(() => null);
      if (!rpcRes.ok || !rpcData || !rpcData.ok) {
        outcome = "rpc_error";
        metric("admin.wallet_credited", 1, { outcome });
        return jsonNoStore(
          { ok: false, error: rpcData?.error || "Impossible de créditer ce portefeuille." },
          400
        );
      }

      outcome = "success";
      metric("admin.wallet_credited", 1, { outcome });
      return jsonNoStore({
        ok: true,
        userId,
        amountGds,
        balanceBefore: rpcData.balance_before,
        balanceAfter: rpcData.balance_after,
      });
    }

    // ACTION 2 : Créer un nouveau compte revendeur (e-mail + mot de passe)
    if (action === "create") {
      const email = String(body.email || "").trim().toLowerCase();
      const password = String(body.password || "");
      const fullName = String(body.fullName || "").trim().slice(0, 80);
      const phone = String(body.phone || "").trim().slice(0, 32);
      const initialBalanceGds = Math.max(0, Math.round(Number(body.initialBalanceGds || 0)));

      if (!EMAIL_REGEX.test(email)) {
        outcome = "invalid_email";
        metric("admin.reseller_created", 1, { outcome });
        return jsonNoStore({ ok: false, error: "Adresse e-mail invalide." }, 400);
      }
      if (password.length < 6 || password.length > 72) {
        outcome = "invalid_password";
        metric("admin.reseller_created", 1, { outcome });
        return jsonNoStore(
          { ok: false, error: "Le mot de passe doit contenir entre 6 et 72 caractères." },
          400
        );
      }
      if (fullName.length < 2) {
        outcome = "invalid_name";
        metric("admin.reseller_created", 1, { outcome });
        return jsonNoStore({ ok: false, error: "Saisis le nom du revendeur." }, 400);
      }
      if (initialBalanceGds > 5000000) {
        outcome = "invalid_amount";
        metric("admin.reseller_created", 1, { outcome });
        return jsonNoStore({ ok: false, error: "Solde initial trop élevé." }, 400);
      }

      if (!sb.serviceRoleKey) {
        // Relayer en toute sécurité vers notre Edge Function Supabase (qui dispose nativement de service_role côté Supabase)
        const fnRes = await fetch(`${sb.url}/functions/v1/admin-create-reseller`, {
          method: "POST",
          headers: {
            apikey: sb.anonKey,
            Authorization: `Bearer ${auth.token}`,
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            email,
            password,
            fullName,
            phone,
            initialBalanceGds,
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });

        const fnData = await fnRes.json().catch(() => null);
        if (!fnRes.ok || !fnData || !fnData.ok) {
          outcome = "edge_fn_error";
          metric("admin.reseller_created", 1, { outcome });
          return jsonNoStore(
            {
              ok: false,
              error: fnData?.error || "Impossible de créer ce compte revendeur.",
            },
            fnRes.status >= 400 && fnRes.status < 600 ? fnRes.status : 502
          );
        }

        outcome = "success";
        metric("admin.reseller_created", 1, { outcome });
        return jsonNoStore({ ok: true, reseller: fnData.reseller }, 201);
      }

      // 1) Créer l'utilisateur Auth (e-mail déjà confirmé, prêt à se connecter)
      const createRes = await fetch(`${sb.url}/auth/v1/admin/users`, {
        method: "POST",
        headers: {
          apikey: sb.serviceRoleKey,
          Authorization: `Bearer ${sb.serviceRoleKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: fullName,
            phone: phone || null,
          },
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      const createdData = await createRes.json().catch(() => null);
      if (!createRes.ok || !createdData || !createdData.id) {
        outcome = "auth_create_error";
        metric("admin.reseller_created", 1, { outcome });
        const rawErr = createdData?.msg || createdData?.message || createdData?.error_description || "";
        const friendly = rawErr.toLowerCase().includes("already")
          ? "Un compte existe déjà avec cette adresse e-mail."
          : rawErr || "Impossible de créer le compte revendeur dans Supabase.";
        return jsonNoStore({ ok: false, error: friendly }, 400);
      }

      const newUserId = createdData.id;

      // 2) Assigner le rôle 'reseller' dans public.profiles (upsert sécurisé)
      const profileRes = await fetch(`${sb.url}/rest/v1/profiles`, {
        method: "POST",
        headers: {
          apikey: sb.serviceRoleKey,
          Authorization: `Bearer ${sb.serviceRoleKey}`,
          "Content-Type": "application/json",
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify({
          id: newUserId,
          email,
          full_name: fullName,
          phone: phone || null,
          role: "reseller",
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });

      if (!profileRes.ok) {
        console.error("[admin-resellers] profile upsert failed:", profileRes.status);
        outcome = "profile_error";
        metric("admin.reseller_created", 1, { outcome });
        return jsonNoStore(
          { ok: false, error: "Compte créé mais impossible d’assigner le rôle revendeur." },
          500
        );
      }

      // 3) Créditer le solde initial si demandé
      let finalBalance = 0;
      if (initialBalanceGds > 0) {
        const creditRes = await fetch(`${sb.url}/rest/v1/rpc/credit_reseller_wallet`, {
          method: "POST",
          headers: {
            apikey: sb.serviceRoleKey,
            Authorization: `Bearer ${sb.serviceRoleKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            p_user_id: newUserId,
            p_amount_gds: initialBalanceGds,
            p_type: "topup_admin",
            p_reference: "AYZ-INIT-" + Date.now().toString(36).toUpperCase().slice(-6),
            p_moncash_tx_id: null,
            p_note: "Solde initial attribué à la création du compte revendeur",
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        const creditData = await creditRes.json().catch(() => null);
        if (creditRes.ok && creditData && creditData.ok) {
          finalBalance = creditData.balance_after;
        }
      }

      outcome = "success";
      metric("admin.reseller_created", 1, { outcome });
      return jsonNoStore(
        {
          ok: true,
          reseller: {
            id: newUserId,
            email,
            full_name: fullName,
            phone: phone || null,
            role: "reseller",
            wallet_balance_gds: finalBalance,
          },
        },
        201
      );
    }

    outcome = "unknown_action";
    return jsonNoStore({ ok: false, error: "Action inconnue." }, 400);
  } catch (err) {
    outcome = "error";
    console.error("[admin-resellers] POST unexpected error:", err?.message || err);
    return jsonNoStore({ ok: false, error: "Erreur serveur interne." }, 500);
  } finally {
    metric("admin.reseller_action_duration_ms", Math.round(performance.now() - startedAt), {
      action,
      outcome,
    });
  }
}
