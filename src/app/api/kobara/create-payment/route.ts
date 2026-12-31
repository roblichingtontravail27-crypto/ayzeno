import { metric } from "@vercel/functions";
import { jsonNoStore, resolveMonCashOrderAmount } from "@/lib/moncash";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rateLimit";
import {
  getKobaraClient,
  getKobaraConfig,
  sanitizeHaitiPhone,
  sanitizeKobaraProvider,
  type KobaraProvider,
} from "@/lib/kobara";

const REF_REGEX = /^AYZ-(?:TOP|MRU|WLT)-[A-Z0-9]{4,16}$/;
const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";

async function checkCallerIsReseller(request: Request): Promise<boolean> {
  try {
    const authHeader = request.headers.get("authorization") || "";
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const token = match ? match[1].trim() : "";
    if (!token) return false;

    const sbUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL)
      .trim()
      .replace(/\/+$/, "");
    const sbAnon = (
      process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      DEFAULT_SUPABASE_ANON_KEY
    ).trim();

    const userRes = await fetch(`${sbUrl}/auth/v1/user`, {
      headers: { apikey: sbAnon, Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(4000),
    });
    if (!userRes.ok) return false;
    const user = await userRes.json().catch(() => null);
    if (!user?.id) return false;

    const profRes = await fetch(
      `${sbUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role,is_blocked&limit=1`,
      {
        headers: { apikey: sbAnon, Authorization: `Bearer ${token}`, Accept: "application/json" },
        signal: AbortSignal.timeout(4000),
      }
    );
    const profiles = await profRes.json().catch(() => []);
    return (
      Array.isArray(profiles) &&
      profiles[0]?.role === "reseller" &&
      !Boolean(profiles[0]?.is_blocked)
    );
  } catch {
    return false;
  }
}

async function verifyPendingOrderExists(reference: string): Promise<{ exists: boolean; amountGds: number | null }> {
  const sbUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL)
    .trim()
    .replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!serviceKey) return { exists: false, amountGds: null };
  try {
    const headers: Record<string, string> = { apikey: serviceKey, Accept: "application/json" };
    if (!serviceKey.startsWith("sb_")) {
      headers.Authorization = `Bearer ${serviceKey}`;
    }
    const res = await fetch(
      `${sbUrl}/rest/v1/ayzeno_requests?reference=eq.${encodeURIComponent(reference)}&payment_status=eq.en_attente&select=id,amount_gds&limit=1`,
      { method: "GET", headers, signal: AbortSignal.timeout(4500) }
    );
    if (!res.ok) return { exists: false, amountGds: null };
    const rows = await res.json().catch(() => []);
    if (!Array.isArray(rows) || rows.length === 0) return { exists: false, amountGds: null };
    const amt = Number(rows[0]?.amount_gds);
    return { exists: true, amountGds: Number.isFinite(amt) ? amt : null };
  } catch {
    return { exists: false, amountGds: null };
  }
}

export async function GET() {
  const cfg = getKobaraConfig();
  return jsonNoStore({
    ok: true,
    configured: cfg.configured,
    webhookConfigured: cfg.webhookConfigured,
    providers: ["moncash", "natcash"],
  });
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`kobara-create:${ip}`, 12, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const startedAt = performance.now();
  const cfg = getKobaraConfig();
  let outcome = "error";
  let service = "unknown";
  let provider: KobaraProvider = "moncash";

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
    const isReseller = await checkCallerIsReseller(request);
    const resolved = resolveMonCashOrderAmount(packId, body.amountGds, isReseller);

    if (!REF_REGEX.test(reference)) {
      outcome = "invalid_reference";
      metric("kobara.payment_created", 1, { outcome, provider, service });
      return jsonNoStore({ ok: false, error: "Référence de commande invalide." }, 400);
    }

    const orderCheck = await verifyPendingOrderExists(reference);
    if (!orderCheck.exists) {
      outcome = "order_not_found";
      metric("kobara.payment_created", 1, { outcome, provider, service });
      return jsonNoStore({ ok: false, error: "Commande introuvable ou déjà traitée." }, 404);
    }

    if (!resolved.ok) {
      outcome = "invalid_pack";
      metric("kobara.payment_created", 1, { outcome, provider, service });
      return jsonNoStore({ ok: false, error: resolved.error }, 400);
    }

    if (
      orderCheck.amountGds !== null &&
      Math.abs(orderCheck.amountGds - resolved.priceGds) > 2
    ) {
      outcome = "amount_mismatch";
      metric("kobara.payment_created", 1, { outcome, provider, service });
      return jsonNoStore(
        { ok: false, error: "Montant incohérent avec la commande enregistrée." },
        400
      );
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
