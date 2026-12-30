import { metric } from "@vercel/functions";
import { jsonNoStore, resolveMonCashOrderAmount } from "@/lib/moncash";
import {
  getKobaraClient,
  getKobaraConfig,
  sanitizeHaitiPhone,
  sanitizeKobaraProvider,
  type KobaraProvider,
} from "@/lib/kobara";

const REF_REGEX = /^AYZ-(?:TOP|MRU|WLT)-[A-Z0-9]{4,16}$/;

export async function GET() {
  const cfg = getKobaraConfig();
  return jsonNoStore({
    ok: true,
    configured: cfg.configured,
    webhookConfigured: cfg.webhookConfigured,
    providers: ["kobara", "moncash", "natcash", "paypal"],
  });
}

export async function POST(request: Request) {
  const startedAt = performance.now();
  const cfg = getKobaraConfig();
  let outcome = "error";
  let service = "unknown";
  let provider: KobaraProvider = "kobara";

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      outcome = "invalid_body";
      metric("kobara.payment_created", 1, { outcome, provider, service });
      return jsonNoStore({ ok: false, error: "Requête JSON invalide." }, 400);
    }

    const reference = String(body.reference || "").trim().toUpperCase();
    const packId = String(body.packId || "").trim();
    provider = sanitizeKobaraProvider(body.provider);
    const resolved = resolveMonCashOrderAmount(packId, body.amountGds);

    if (!REF_REGEX.test(reference)) {
      outcome = "invalid_reference";
      metric("kobara.payment_created", 1, { outcome, provider, service });
      return jsonNoStore({ ok: false, error: "Référence de commande invalide." }, 400);
    }

    if (!resolved.ok) {
      outcome = "invalid_pack";
      metric("kobara.payment_created", 1, { outcome, provider, service });
      return jsonNoStore({ ok: false, error: resolved.error }, 400);
    }

    service = resolved.service;

    if (!cfg.configured) {
      outcome = "not_configured";
      metric("kobara.payment_created", 1, { outcome, provider, service });
      return jsonNoStore(
        {
          ok: false,
          configured: false,
          code: "KOBARA_NOT_CONFIGURED",
          reference,
          service,
          amountGds: resolved.priceGds,
          message:
            "Le paiement automatique Kobara sera actif dès que ta clé KOBARA_SECRET_KEY sera ajoutée dans Vercel. Ta commande est enregistrée et l’équipe AYZENO va te contacter.",
        },
        503
      );
    }

    const origin =
      (process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/+$/, "") ||
      new URL(request.url).origin;

    const customerName = String(body.customerName || "Client AYZENO").trim().slice(0, 80);
    const customerEmail = String(body.customerEmail || "").trim().slice(0, 120) || undefined;
    const customerPhone = sanitizeHaitiPhone(body.customerPhone);

    const kobara = getKobaraClient(cfg);
    const payment = await kobara.payments.create(
      {
        amount: resolved.priceGds,
        currency: "HTG",
        provider,
        description: `AYZENO — ${resolved.title} (${reference})`,
        customer: {
          name: customerName,
          ...(customerEmail ? { email: customerEmail } : {}),
          ...(customerPhone ? { phone: customerPhone } : {}),
        },
        metadata: {
          order_id: reference,
          service,
          pack_id: packId,
        },
        success_url: `${origin}/dashboard/checkout/success?ref=${encodeURIComponent(reference)}`,
        cancel_url: `${origin}/dashboard/checkout/cancel?ref=${encodeURIComponent(reference)}`,
      },
      {
        idempotencyKey: `payment-${reference}`,
      }
    );

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const data = (payment as any)?.data || payment;
    const checkoutUrl = String(data?.checkout_url || "");
    const paymentId = String(data?.id || "");

    if (!checkoutUrl) {
      throw new Error("Kobara n’a pas retourné d’URL checkout_url.");
    }

    outcome = "success";
    metric("kobara.payment_created", 1, { outcome, provider, service });

    return jsonNoStore({
      ok: true,
      configured: true,
      reference,
      service,
      provider,
      amountGds: resolved.priceGds,
      paymentId,
      checkoutUrl,
      status: data?.status || "pending",
    });
  } catch (err) {
    outcome = "error";
    console.error("[kobara-create-payment] error:", err instanceof Error ? err.message : err);
    metric("kobara.payment_created", 1, { outcome, provider, service });
    return jsonNoStore(
      {
        ok: false,
        configured: cfg.configured,
        error: "Impossible d’initialiser le paiement Kobara pour le moment.",
      },
      502
    );
  } finally {
    metric("kobara.create_duration_ms", Math.round(performance.now() - startedAt), {
      outcome,
      provider,
    });
  }
}
