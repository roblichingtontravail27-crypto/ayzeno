import { metric, waitUntil } from "@vercel/functions";
import { jsonNoStore } from "@/lib/moncash";
import {
  confirmKobaraOrderInSupabase,
  getKobaraConfig,
  markKobaraOrderFailedInSupabase,
  verifyKobaraWebhookEvent,
} from "@/lib/kobara";
import { fulfillPaidOrderViaTopix } from "@/lib/topix";
import { getEmailDriverStatus, sendKobaraPaymentReceipts } from "@/lib/sendReceiptEmail";

export async function GET() {
  const cfg = getKobaraConfig();
  const mail = getEmailDriverStatus();
  return jsonNoStore({
    ok: true,
    service: "AYZENO Kobara Webhook",
    webhookConfigured: cfg.webhookConfigured,
    emailReceiptConfigured: mail.configured,
    emailDriver: mail.driver,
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
    const headerEnv = (request.headers.get("kobara-environment") || "").trim().toLowerCase();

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
    const payloadEnv = String(event?.environment || event?.data?.environment || "")
      .trim()
      .toLowerCase();

    // Vérifier cohérence header Kobara-Environment vs payload environment si présent
    if (headerEnv && payloadEnv && headerEnv !== payloadEnv) {
      outcome = "env_mismatch";
      metric("kobara.webhook", 1, { outcome, event_type: eventType });
      return jsonNoStore({ ok: false, error: "Environnement Kobara incohérent." }, 400);
    }

    const effectiveEnv = payloadEnv || headerEnv || "live";
    const data = event?.data || {};
    const reference = String(data?.metadata?.order_id || "").trim().toUpperCase();
    const paymentId = String(data?.id || "").trim();
    const status = String(data?.status || "").toLowerCase();

    // Si paiement réglé en USD (Carte / PayPal), Kobara conserve le devis initial HTG dans metadata.original_quote
    const originalQuote = data?.metadata?.original_quote;
    const rawCurrency = String(data?.currency || "").toUpperCase();
    const effectiveCurrency =
      rawCurrency !== "HTG" && originalQuote?.currency?.toUpperCase() === "HTG"
        ? "HTG"
        : rawCurrency;
    const effectiveAmount =
      rawCurrency !== "HTG" &&
      originalQuote?.currency?.toUpperCase() === "HTG" &&
      Number.isFinite(Number(originalQuote?.amount))
        ? Number(originalQuote.amount)
        : Number(data?.amount || 0);

    // Vérifier l'environnement (Live obligatoire en production sauf KOBARA_ALLOW_TEST=true)
    if (effectiveEnv !== "live" && !cfg.allowTest) {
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

    // Ping de test signé depuis le bouton "Tester" du Dashboard Kobara (sans order_id AYZENO)
    if (!reference || !/^AYZ-(?:TOP|MRU|WLT)-/i.test(reference)) {
      outcome = "signed_ping_ok";
      metric("kobara.webhook", 1, { outcome, event_type: eventType });
      return jsonNoStore({ ok: true, received: true, verifiedSignature: true }, 200);
    }

    // Validation stricte recommandée par la doc Kobara avant de marquer payé
    if (!paymentId || status !== "succeeded" || !Number.isFinite(effectiveAmount) || effectiveAmount <= 0) {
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
      amountGds: effectiveAmount,
      currency: effectiveCurrency,
      provider: data.provider || "kobara",
    });

    if (!result.ok) {
      if ("notFound" in result && result.notFound) {
        outcome = "order_not_found";
        metric("kobara.webhook", 1, { outcome, event_type: eventType });
        return jsonNoStore({ ok: true, received: true, orderFound: false }, 200);
      }
      outcome = result.retryable ? "retryable_error" : "rejected";
      console.error("[kobara-webhook] confirmation failed:", result.error);
      metric("kobara.webhook", 1, { outcome, event_type: eventType });
      return jsonNoStore({ ok: false, error: result.error }, result.retryable ? 500 : 400);
    }

    outcome = result.alreadyProcessed ? "duplicate" : "confirmed";
    metric("kobara.webhook", 1, { outcome, event_type: eventType });

    // Déclencher automatiquement la livraison Topix dès qu'une commande jeu est payée
    let topixFulfillment: Record<string, unknown> | null = null;
    if (!result.alreadyProcessed && reference.startsWith("AYZ-TOP-")) {
      const packId = data?.metadata?.pack_id ? String(data.metadata.pack_id) : null;
      const topixRes = await fulfillPaidOrderViaTopix(reference, packId);
      topixFulfillment = topixRes;
      metric("topix.order_fulfillment", 1, {
        outcome: topixRes.ok ? "submitted" : topixRes.reason || "failed",
        trigger: "kobara_webhook",
      });
    }

    // Envoyer automatiquement le reçu par email (Admin + Client) en arrière-plan sans ralentir le webhook
    if (!result.alreadyProcessed) {
      const orderInfo = "order" in result ? result.order : undefined;
      const topixStatus =
        topixFulfillment && typeof topixFulfillment.topixStatus === "string"
          ? topixFulfillment.topixStatus
          : null;
      const topixOrderId =
        topixFulfillment && typeof topixFulfillment.topixOrderId === "string"
          ? topixFulfillment.topixOrderId
          : null;

      waitUntil(
        sendKobaraPaymentReceipts({
          reference,
          paymentId,
          amountGds: effectiveAmount,
          currency: effectiveCurrency,
          provider: String(data?.provider || "kobara"),
          serviceType: orderInfo?.serviceType || (reference.startsWith("AYZ-MRU-") ? "meru_card" : reference.startsWith("AYZ-WLT-") ? "wallet_topup" : "gaming_topup"),
          game: orderInfo?.game || null,
          packageLabel: orderInfo?.packageLabel || null,
          playerId: orderInfo?.playerId || null,
          playerNickname: orderInfo?.playerNickname || null,
          customerEmail: orderInfo?.customerEmail || data?.customer?.email || null,
          customerName: orderInfo?.customerName || data?.customer?.name || null,
          topixStatus,
          topixOrderId,
          paidAtIso: new Date().toISOString(),
        })
      );
    }

    return jsonNoStore(
      {
        ok: true,
        received: true,
        reference,
        paymentId,
        alreadyProcessed: result.alreadyProcessed,
        walletCredited: result.walletCredited,
        topix: topixFulfillment,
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
