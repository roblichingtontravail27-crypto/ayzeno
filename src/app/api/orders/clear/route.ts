import { metric } from "@vercel/functions";
import { jsonNoStore } from "@/lib/moncash";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getSbEnv() {
  return {
    url: (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL)
      .trim()
      .replace(/\/+$/, ""),
    anonKey: (
      process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      DEFAULT_SUPABASE_ANON_KEY
    ).trim(),
    serviceKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim(),
  };
}

function buildServiceHeaders(serviceKey: string, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { apikey: serviceKey, ...extra };
  if (!serviceKey.startsWith("sb_")) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
}

/**
 * Permet aux Clients et Revendeurs d'effacer une commande ou tout leur historique
 * sans altérer les statistiques financières ni les webhooks côté Administrateur
 * (soft-hide via `hidden_by_user = true` uniquement sur les lignes appartenant à l'utilisateur).
 */
export async function POST(request: Request) {
  const sb = getSbEnv();
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : "";
  if (!token) {
    return jsonNoStore({ ok: false, error: "Authentification requise." }, 401);
  }
  if (!sb.serviceKey) {
    return jsonNoStore({ ok: false, error: "Configuration serveur incomplète." }, 503);
  }

  try {
    const userRes = await fetch(`${sb.url}/auth/v1/user`, {
      headers: { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    if (!userRes.ok) {
      return jsonNoStore({ ok: false, error: "Session expirée. Reconnecte-toi." }, 401);
    }
    const user = await userRes.json().catch(() => null);
    if (!user?.id) {
      return jsonNoStore({ ok: false, error: "Utilisateur introuvable." }, 401);
    }

    const rl = checkRateLimit(`orders-clear:${user.id}`, 20, 60_000);
    if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

    const body = await request.json().catch(() => ({}));
    const mode = String(body?.mode || "").trim().toLowerCase();
    const orderId = String(body?.orderId || "").trim();

    let query = "";
    let scope: "single" | "all" = "all";

    if (mode === "all") {
      query = `${sb.url}/rest/v1/ayzeno_requests?user_id=eq.${encodeURIComponent(user.id)}&hidden_by_user=eq.false`;
      scope = "all";
    } else if (UUID_REGEX.test(orderId)) {
      query = `${sb.url}/rest/v1/ayzeno_requests?id=eq.${encodeURIComponent(orderId)}&user_id=eq.${encodeURIComponent(user.id)}`;
      scope = "single";
    } else {
      return jsonNoStore({ ok: false, error: "Paramètre invalide (mode='all' ou orderId requis)." }, 400);
    }

    const patchRes = await fetch(query, {
      method: "PATCH",
      headers: buildServiceHeaders(sb.serviceKey, {
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      }),
      body: JSON.stringify({ hidden_by_user: true }),
      signal: AbortSignal.timeout(8000),
    });

    if (!patchRes.ok) {
      metric("orders.history_cleared", 1, { scope, outcome: "error" });
      return jsonNoStore({ ok: false, error: "Impossible d'effacer l'historique." }, 502);
    }

    metric("orders.history_cleared", 1, { scope, outcome: "success" });
    return jsonNoStore({ ok: true, scope, orderId: scope === "single" ? orderId : null });
  } catch (err) {
    console.error("[orders/clear] error:", err instanceof Error ? err.message : err);
    return jsonNoStore({ ok: false, error: "Erreur réseau lors de l'effacement." }, 500);
  }
}
