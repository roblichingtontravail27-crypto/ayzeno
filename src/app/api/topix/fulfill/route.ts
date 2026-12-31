import { metric } from "@vercel/functions";
import { jsonNoStore } from "@/lib/moncash";
import { fulfillPaidOrderViaTopix } from "@/lib/topix";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";
const REF_REGEX = /^AYZ-TOP-[A-Z0-9]{4,16}$/;

/**
 * Déclenche la livraison automatique Topix juste après un achat Revendeur payé par Portefeuille AYZENO.
 * Sécurisé : vérifie le JWT Supabase + vérifie côté base que la commande appartient à cet utilisateur
 * ET est déjà marquée payment_status = 'paye'.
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

    // Vérifier que le caller authentifié possède bien cette commande payée
    const checkRes = await fetch(
      `${sbUrl}/rest/v1/ayzeno_requests?reference=eq.${encodeURIComponent(reference)}&select=reference,payment_status&limit=1`,
      {
        method: "GET",
        headers: { apikey: sbAnon, Authorization: `Bearer ${token}`, Accept: "application/json" },
        signal: AbortSignal.timeout(6000),
      }
    );
    const rows = await checkRes.json().catch(() => []);
    const row = Array.isArray(rows) ? rows[0] : null;
    if (!row || row.payment_status !== "paye") {
      outcome = "unpaid_or_forbidden";
      return jsonNoStore({ ok: false, error: "Commande introuvable ou non payée." }, 403);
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
