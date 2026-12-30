import { metric } from "@vercel/functions";
import {
  getMonCashAccessToken,
  getMonCashConfig,
  jsonNoStore,
  markOrderPaidInSupabase,
  retrieveMonCashPayment,
} from "@/lib/moncash";

const ID_SAFE_REGEX = /^[A-Za-z0-9_-]{4,64}$/;

async function handleVerify(params: { transactionId: string; orderId: string }) {
  const startedAt = performance.now();
  const cfg = getMonCashConfig();
  let outcome = "error";

  try {
    const transactionId = String(params.transactionId || "").trim();
    const orderId = String(params.orderId || "").trim().toUpperCase();

    if (!transactionId && !orderId) {
      outcome = "missing_id";
      metric("moncash.payment_verified", 1, { outcome, mode: cfg.mode });
      return jsonNoStore(
        { ok: false, verified: false, error: "Paramètre transactionId ou orderId requis." },
        400
      );
    }

    if (
      (transactionId && !ID_SAFE_REGEX.test(transactionId)) ||
      (orderId && !ID_SAFE_REGEX.test(orderId))
    ) {
      outcome = "invalid_id";
      metric("moncash.payment_verified", 1, { outcome, mode: cfg.mode });
      return jsonNoStore(
        { ok: false, verified: false, error: "Identifiant de transaction invalide." },
        400
      );
    }

    if (!cfg.configured) {
      outcome = "not_configured";
      metric("moncash.payment_verified", 1, { outcome, mode: cfg.mode });
      return jsonNoStore(
        {
          ok: false,
          configured: false,
          verified: false,
          code: "MONCASH_NOT_CONFIGURED",
          message: "Les clés API MonCash Business ne sont pas encore configurées sur Vercel.",
        },
        503
      );
    }

    const accessToken = await getMonCashAccessToken(cfg);
    const result = await retrieveMonCashPayment(cfg, accessToken, {
      transactionId: transactionId || undefined,
      orderId: orderId || undefined,
    });

    if (!result.found) {
      outcome = "not_found";
      metric("moncash.payment_verified", 1, { outcome, mode: cfg.mode });
      return jsonNoStore(
        {
          ok: true,
          configured: true,
          verified: false,
          paid: false,
          message: "Transaction MonCash introuvable.",
        },
        200
      );
    }

    let supabaseResult = { updated: false, walletCredited: false, newBalanceGds: null as number | null };
    if (result.paid && result.reference) {
      supabaseResult = await markOrderPaidInSupabase({
        reference: result.reference,
        transactionId: result.transactionId,
        amountGds: result.amountGds,
      });
    }

    outcome = result.paid ? "paid" : "unpaid";
    metric("moncash.payment_verified", 1, { outcome, mode: cfg.mode });

    return jsonNoStore({
      ok: true,
      configured: true,
      mode: cfg.mode,
      verified: result.paid,
      paid: result.paid,
      reference: result.reference,
      transactionId: result.transactionId,
      amountGds: result.amountGds,
      payer: result.payer,
      supabaseUpdated: Boolean(supabaseResult.updated),
      walletCredited: Boolean(supabaseResult.walletCredited),
      newBalanceGds: supabaseResult.newBalanceGds,
    });
  } catch (err) {
    outcome = "error";
    console.error("[moncash-verify] error:", err instanceof Error ? err.message : err);
    metric("moncash.payment_verified", 1, { outcome, mode: cfg.mode });
    return jsonNoStore(
      {
        ok: false,
        configured: cfg.configured,
        verified: false,
        error: "Erreur lors de la vérification du paiement MonCash.",
      },
      502
    );
  } finally {
    metric("moncash.verify_duration_ms", Math.round(performance.now() - startedAt), {
      outcome,
      mode: cfg.mode,
    });
  }
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  return handleVerify({
    transactionId: searchParams.get("transactionId") || searchParams.get("transaction_id") || "",
    orderId: searchParams.get("orderId") || searchParams.get("reference") || "",
  });
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  return handleVerify({
    transactionId: body?.transactionId || body?.transaction_id || "",
    orderId: body?.orderId || body?.reference || "",
  });
}
