import { metric } from "@vercel/functions";
import { jsonNoStore } from "@/lib/moncash";
import {
  getTopixConfig,
  patchTopixOrderState,
  verifyTopixWebhookSignature,
} from "@/lib/topix";

export async function GET() {
  const cfg = getTopixConfig();
  return jsonNoStore({
    ok: true,
    service: "AYZENO Topix Webhook",
    configured: cfg.configured,
    webhookConfigured: cfg.webhookConfigured,
    proxyConfigured: cfg.proxyConfigured,
  });
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  const cfg = getTopixConfig();
  let outcome = "error";
  let orderStatus = "unknown";

  try {
    if (!cfg.webhookConfigured) {
      outcome = "not_configured";
      metric("topix.webhook", 1, { outcome, status: orderStatus });
      return jsonNoStore({ ok: false, error: "TOPIX_WEBHOOK_SECRET non configuré." }, 503);
    }

    const rawBody = await request.text();
    const sigHeader =
      request.headers.get("x-topix-signature") ||
      request.headers.get("topix-signature") ||
      "";

    const valid = verifyTopixWebhookSignature(rawBody, sigHeader, cfg.webhookSecret);
    if (!valid) {
      outcome = "invalid_signature";
      console.warn("[topix-webhook] Signature rejetée.");
      metric("topix.webhook", 1, { outcome, status: orderStatus });
      return jsonNoStore({ ok: false, error: "Signature Topix invalide." }, 400);
    }

    const payload = JSON.parse(rawBody) as {
      order_reference?: string;
      reference?: string;
      order_id?: string;
      order_status?: string;
      status?: string;
      message?: string;
    };

    const reference = String(payload.order_reference || payload.reference || "")
      .trim()
      .toUpperCase();
    orderStatus = String(payload.order_status || payload.status || "")
      .trim()
      .toLowerCase();
    const message = String(payload.message || "").trim().slice(0, 240);
    const topixOrderId = payload.order_id ? String(payload.order_id).trim() : undefined;

    // Ping de test signé sans référence AYZENO
    if (!reference || !/^AYZ-TOP-/i.test(reference)) {
      outcome = "signed_ping_ok";
      metric("topix.webhook", 1, { outcome, status: orderStatus });
      return jsonNoStore({ ok: true, received: true, verifiedSignature: true }, 200);
    }

    const sb = {
      url: (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "")
        .trim()
        .replace(/\/+$/, ""),
      serviceKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim(),
    };

    const fields: Record<string, unknown> = {
      topix_status: orderStatus || "updated",
      ...(topixOrderId ? { topix_order_id: topixOrderId } : {}),
    };

    if (orderStatus === "successful" || orderStatus === "success" || orderStatus === "completed") {
      fields.status = "terminee";
      fields.topix_error = null;
      outcome = "delivered";
    } else if (orderStatus === "error" || orderStatus === "failed" || orderStatus === "cancelled") {
      fields.topix_error = message || `Statut Topix : ${orderStatus}`;
      outcome = orderStatus;
    } else {
      outcome = "pending";
    }

    await patchTopixOrderState(sb, reference, fields);
    metric("topix.webhook", 1, { outcome, status: orderStatus });

    return jsonNoStore({ ok: true, received: true, reference, orderStatus }, 200);
  } catch (err) {
    outcome = "error";
    console.error("[topix-webhook] error:", err instanceof Error ? err.message : err);
    metric("topix.webhook", 1, { outcome, status: orderStatus });
    return jsonNoStore({ ok: false, error: "Erreur serveur webhook Topix." }, 500);
  } finally {
    metric("topix.webhook_duration_ms", Math.round(performance.now() - startedAt), { outcome });
  }
}
