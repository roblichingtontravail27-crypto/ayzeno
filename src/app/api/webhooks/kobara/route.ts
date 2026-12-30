import { metric } from "@vercel/functions";
import { jsonNoStore } from "@/lib/moncash";
import {
  confirmKobaraOrderInSupabase,
  getKobaraConfig,
  markKobaraOrderFailedInSupabase,
  verifyKobaraWebhookEvent,
} from "@/lib/kobara";

export async function GET() {
  const cfg = getKobaraConfig();
  return jsonNoStore({
    ok: true,
    service: "AYZENO Kobara Webhook",
    webhookConfigured: cfg.webhookConfigured,
  });
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  const cfg = getKobaraConfig();
  let outcome = "error";
  let eventType = "unknown";

  try {
    if (!cfg.webhookConfigured) {
      outcome = "not_configured";
      metric("kobara.webhook", 1, { outcome, event_type: eventType });
      return jsonNoStore({ ok: false, error: "KOBARA_WEBHOOK_SECRET non configuré." }, 503);
    }

    // IMPORTANT (Doc Kobara) : lire le corps HTTP brut avant toute vérification HMAC
    const rawBody = await request.text();
    const signature = request.headers.get("kobara-signature") || "";

    let event;
    try {
      event = verifyKobaraWebhookEvent(rawBody, signature, cfg);
    } catch (sigErr) {
      outcome = "invalid_signature";
      console.warn(
        "[kobara-webhook] Signature rejetée:",
        sigErr instanceof Error ? sigErr.message : sigErr
      );
      metric("kobara.webhook", 1, { outcome, event_type: eventType });
      return jsonNoStore({ ok: false, error: "Signature Kobara invalide." }, 400);
    }

    eventType = String(event?.event_type || "unknown");
    const env = String(event?.environment || event?.data?.environment || "").toLowerCase();
    const data = event?.data || {};
    const reference = String(data?.metadata?.order_id || "").trim().toUpperCase();
    const paymentId = String(data?.id || "").trim();
    const status = String(data?.status || "").toLowerCase();
    const currency = String(data?.currency || "").toUpperCase();
    const amount = Number(data?.amount || 0);

    // Vérifier l'environnement (Live obligatoire en production sauf KOBARA_ALLOW_TEST=true)
    if (env !== "live" && !cfg.allowTest) {
      outcome = "ignored_non_live";
      metric("kobara.webhook", 1, { outcome, event_type: eventType });
      return jsonNoStore({ ok: true, received: true, ignored: "non_live_environment" }, 200);
    }

    if (eventType === "payment.failed" || eventType === "payment.cancelled") {
      if (reference) {
        await markKobaraOrderFailedInSupabase(
          reference,
          eventType === "payment.cancelled" ? "annule" : "echoue"
        );
      }
      outcome = eventType;
      metric("kobara.webhook", 1, { outcome, event_type: eventType });
      return jsonNoStore({ ok: true, received: true }, 200);
    }

    if (eventType !== "payment.succeeded") {
      outcome = "ignored_event";
      metric("kobara.webhook", 1, { outcome, event_type: eventType });
      return jsonNoStore({ ok: true, received: true, ignored: eventType }, 200);
    }

    // Validation stricte recommandée par la doc Kobara avant de marquer payé
    if (!paymentId || !reference || status !== "succeeded" || !Number.isFinite(amount) || amount <= 0) {
      outcome = "invalid_payload";
      metric("kobara.webhook", 1, { outcome, event_type: eventType });
      return jsonNoStore(
        { ok: false, error: "Payload payment.succeeded incomplet ou invalide." },
        400
      );
    }

    const result = await confirmKobaraOrderInSupabase({
      reference,
      paymentId,
      amountGds: amount,
      currency,
      provider: data.provider || "kobara",
    });

    if (!result.ok) {
      outcome = result.retryable ? "retryable_error" : "rejected";
      console.error("[kobara-webhook] confirmation failed:", result.error);
      metric("kobara.webhook", 1, { outcome, event_type: eventType });
      return jsonNoStore({ ok: false, error: result.error }, result.retryable ? 500 : 400);
    }

    outcome = result.alreadyProcessed ? "duplicate" : "confirmed";
    metric("kobara.webhook", 1, { outcome, event_type: eventType });

    return jsonNoStore(
      {
        ok: true,
        received: true,
        reference,
        paymentId,
        alreadyProcessed: result.alreadyProcessed,
        walletCredited: result.walletCredited,
      },
      200
    );
  } catch (err) {
    outcome = "error";
    console.error("[kobara-webhook] unexpected error:", err instanceof Error ? err.message : err);
    metric("kobara.webhook", 1, { outcome, event_type: eventType });
    return jsonNoStore({ ok: false, error: "Erreur serveur webhook Kobara." }, 500);
  } finally {
    metric("kobara.webhook_duration_ms", Math.round(performance.now() - startedAt), {
      outcome,
    });
  }
}
