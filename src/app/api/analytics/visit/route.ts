import { jsonNoStore } from "@/lib/moncash";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rateLimit";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const VID_REGEX = /^[a-zA-Z0-9_-]{8,64}$/;

function buildServiceHeaders(serviceKey: string, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { apikey: serviceKey, ...extra };
  if (!serviceKey.startsWith("sb_")) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
}

/**
 * Enregistre une visite anonyme (dédupliquée par visiteur / jour heure d'Haïti)
 * via la fonction Postgres sécurisée `record_site_visit` (service_role uniquement).
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`visit:${ip}`, 25, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const sbUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL)
    .trim()
    .replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!serviceKey) {
    return jsonNoStore({ ok: false, skipped: true }, 200);
  }

  try {
    const body = await request.json().catch(() => null);
    const visitorId = String(body?.visitorId || "").trim();
    const rawPath = String(body?.path || "/").trim();
    const safePath = rawPath.startsWith("/") ? rawPath.slice(0, 120) : "/";

    if (!VID_REGEX.test(visitorId)) {
      return jsonNoStore({ ok: false, error: "Identifiant visiteur invalide." }, 400);
    }

    // Ne pas compter les visites du tableau Admin comme visites publiques
    if (safePath.startsWith("/dashboard/admin")) {
      return jsonNoStore({ ok: true, ignored: true }, 200);
    }

    const res = await fetch(`${sbUrl}/rest/v1/rpc/record_site_visit`, {
      method: "POST",
      headers: buildServiceHeaders(serviceKey, {
        "Content-Type": "application/json",
      }),
      body: JSON.stringify({
        p_visitor_id: visitorId,
        p_path: safePath,
      }),
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) {
      return jsonNoStore({ ok: false }, 200);
    }

    return jsonNoStore({ ok: true }, 200);
  } catch {
    return jsonNoStore({ ok: false }, 200);
  }
}
