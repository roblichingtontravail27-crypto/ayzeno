import { metric } from "@vercel/functions";
import { jsonNoStore } from "@/lib/moncash";
import { fulfillPaidOrderViaTopix } from "@/lib/topix";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";
const REF_REGEX = /^AYZ-TOP-[A-Z0-9]{4,16}$/;

function buildServiceHeaders(serviceKey: string) {
  const headers: Record<string, string> = { apikey: serviceKey, Accept: "application/json" };
  if (!serviceKey.startsWith("sb_")) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
}

/**
 * Déclenche la livraison automatique Topix juste après un achat Revendeur payé par Portefeuille AYZENO.
 * Sécurité renforcée (défense en profondeur) :
 * 1) Vérifie le JWT Supabase pour identifier l'utilisateur connecté
 * 2) Vérifie via service_role que la commande appartient à cet utilisateur, est payée par 'wallet'
 * 3) Vérifie qu'une vraie transaction de débit ('debit_diamonds', amount_gds < 0) existe dans wallet_transactions
 */
export async function POST(request: Request) {
  let outcome = "error";
  try {
    const authHeader = request.headers.get("authorization") || "";
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const token = match ? match[1].trim() : "";
    if (!token) {
      outcome = "unauthorized";
      return jsonNoStore({ ok: false, error: "Authentification requise." }, 401);
    }

    const body = await request.json().catch(() => null);
    const reference = String(body?.reference || "").trim().toUpperCase();
    const packId = body?.packId ? String(body.packId).trim() : null;

    if (!REF_REGEX.test(reference)) {
      outcome = "invalid_reference";
      return jsonNoStore({ ok: false, error: "Référence invalide." }, 400);
    }

    const sbUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL)
      .trim()
      .replace(/\/+$/, "");
    const sbAnon = (
      process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      DEFAULT_SUPABASE_ANON_KEY
    ).trim();
    const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
    if (!serviceKey) {
      outcome = "misconfigured";
      return jsonNoStore({ ok: false, error: "Configuration serveur incomplète." }, 503);
    }

    // 1) Identifier le caller via Auth JWT
    const userRes = await fetch(`${sbUrl}/auth/v1/user`, {
      method: "GET",
      headers: { apikey: sbAnon, Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
    });
    if (!userRes.ok) {
      outcome = "unauthorized";
      return jsonNoStore({ ok: false, error: "Session expirée." }, 401);
    }
    const user = await userRes.json().catch(() => null);
    if (!user?.id) {
      outcome = "unauthorized";
      return jsonNoStore({ ok: false, error: "Utilisateur introuvable." }, 401);
    }

    const svcHeaders = buildServiceHeaders(serviceKey);

    // 2) Vérifier la commande (propriétaire + payment_method='wallet' + payment_status='paye')
    const [orderRes, txRes] = await Promise.all([
      fetch(
        `${sbUrl}/rest/v1/ayzeno_requests?reference=eq.${encodeURIComponent(reference)}&user_id=eq.${encodeURIComponent(user.id)}&select=reference,payment_status,payment_method,topix_order_id&limit=1`,
        { method: "GET", headers: svcHeaders, signal: AbortSignal.timeout(6000) }
      ),
      // 3) Preuve cryptographique de débit réel du portefeuille (impossible à forger par un client)
      fetch(
        `${sbUrl}/rest/v1/wallet_transactions?reference=eq.${encodeURIComponent(reference)}&user_id=eq.${encodeURIComponent(user.id)}&type=eq.debit_diamonds&amount_gds=lt.0&select=id,amount_gds&limit=1`,
        { method: "GET", headers: svcHeaders, signal: AbortSignal.timeout(6000) }
      ),
    ]);

    const orderRows = await orderRes.json().catch(() => []);
    const txRows = await txRes.json().catch(() => []);
    const order = Array.isArray(orderRows) ? orderRows[0] : null;
    const debitTx = Array.isArray(txRows) ? txRows[0] : null;

    if (
      !order ||
      order.payment_status !== "paye" ||
      order.payment_method !== "wallet" ||
      !debitTx
    ) {
      outcome = "unpaid_or_forbidden";
      return jsonNoStore({ ok: false, error: "Commande introuvable ou non payée par portefeuille." }, 403);
    }

    const result = await fulfillPaidOrderViaTopix(reference, packId);
    outcome = result.ok ? "submitted" : result.reason || "failed";
    metric("topix.order_fulfillment", 1, { outcome, trigger: "wallet" });

    return jsonNoStore(result, result.ok ? 200 : 202);
  } catch (err) {
    console.error("[topix-fulfill] error:", err instanceof Error ? err.message : err);
    metric("topix.order_fulfillment", 1, { outcome, trigger: "wallet" });
    return jsonNoStore({ ok: false, error: "Erreur lors du déclenchement Topix." }, 500);
  }
}
