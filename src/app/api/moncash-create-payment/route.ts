import { metric } from "@vercel/functions";
import {
  createMonCashPayment,
  getMonCashAccessToken,
  getMonCashConfig,
  jsonNoStore,
  resolveMonCashOrderAmount,
} from "@/lib/moncash";

const REF_REGEX = /^AYZ-(?:TOP|MRU|WLT)-[A-Z0-9]{4,16}$/;

export async function GET() {
  const cfg = getMonCashConfig();
  return jsonNoStore({
    ok: true,
    configured: cfg.configured,
    mode: cfg.mode,
  });
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  const cfg = getMonCashConfig();
  let outcome = "error";
  let service = "unknown";

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      outcome = "invalid_body";
      metric("moncash.payment_created", 1, { outcome, mode: cfg.mode, service });
      return jsonNoStore({ ok: false, error: "Requête JSON invalide." }, 400);
    }

    const reference = String(body.reference || "").trim().toUpperCase();
    const packId = String(body.packId || "").trim();
    const resolved = resolveMonCashOrderAmount(packId, body.amountGds);

    if (!REF_REGEX.test(reference)) {
      outcome = "invalid_reference";
      metric("moncash.payment_created", 1, { outcome, mode: cfg.mode, service });
      return jsonNoStore({ ok: false, error: "Référence de commande invalide." }, 400);
    }

    if (!resolved.ok) {
      outcome = "invalid_pack";
      metric("moncash.payment_created", 1, { outcome, mode: cfg.mode, service });
      return jsonNoStore({ ok: false, error: resolved.error }, 400);
    }

    service = resolved.service;

    if (!cfg.configured) {
      outcome = "not_configured";
      metric("moncash.payment_created", 1, { outcome, mode: cfg.mode, service });
      return jsonNoStore(
        {
          ok: false,
          configured: false,
          mode: cfg.mode,
          code: "MONCASH_NOT_CONFIGURED",
          reference,
          service,
          amountGds: resolved.priceGds,
          message:
            "Le paiement automatique MonCash Business sera actif dès que les clés API Digicel seront ajoutées dans Vercel. Ta commande est enregistrée et l’équipe AYZENO va te contacter pour finaliser par MonCash.",
        },
        503
      );
    }

    const accessToken = await getMonCashAccessToken(cfg);
    const payment = await createMonCashPayment(cfg, accessToken, {
      orderId: reference,
      amountGds: resolved.priceGds,
    });

    outcome = "success";
    metric("moncash.payment_created", 1, { outcome, mode: cfg.mode, service });

    return jsonNoStore({
      ok: true,
      configured: true,
      mode: cfg.mode,
      reference,
      service,
      amountGds: resolved.priceGds,
      redirectUrl: payment.redirectUrl,
      expiresAt: payment.expiresAt,
    });
  } catch (err) {
    outcome = "error";
    console.error("[moncash-create-payment] error:", err instanceof Error ? err.message : err);
    metric("moncash.payment_created", 1, { outcome, mode: cfg.mode, service });
    return jsonNoStore(
      {
        ok: false,
        configured: cfg.configured,
        mode: cfg.mode,
        error: "Impossible d’initialiser le paiement MonCash pour le moment.",
      },
      502
    );
  } finally {
    metric("moncash.create_duration_ms", Math.round(performance.now() - startedAt), {
      outcome,
      mode: cfg.mode,
    });
  }
}
