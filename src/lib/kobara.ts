/**
 * AYZENO — Helper serveur Kobara SDK v2.0.0
 * La Secret API Key Live (KOBARA_SECRET_KEY = kbr_sk_live_...) et le secret Webhook
 * (KOBARA_WEBHOOK_SECRET) ne quittent JAMAIS le serveur.
 */
import { Kobara } from "kobara";
import crypto from "crypto";

export const ALLOWED_KOBARA_PROVIDERS = [
  "moncash",
  "natcash",
  "kobara",
] as const;

export type KobaraProvider = (typeof ALLOWED_KOBARA_PROVIDERS)[number];

export interface KobaraConfig {
  configured: boolean;
  webhookConfigured: boolean;
  secretKey: string;
  webhookSecret: string;
  allowTest: boolean;
}

export function getKobaraConfig(): KobaraConfig {
  const secretKey = (process.env.KOBARA_SECRET_KEY || "").trim();
  const webhookSecret = (process.env.KOBARA_WEBHOOK_SECRET || "").trim();
  const allowTest = (process.env.KOBARA_ALLOW_TEST || "").trim().toLowerCase() === "true";

  return {
    configured: Boolean(secretKey),
    webhookConfigured: Boolean(webhookSecret),
    secretKey,
    webhookSecret,
    allowTest,
  };
}

export function getKobaraClient(cfg: KobaraConfig) {
  return new Kobara({ secretKey: cfg.secretKey });
}

export function sanitizeKobaraProvider(raw?: string | null): KobaraProvider {
  const val = String(raw || "moncash").trim().toLowerCase();
  if ((ALLOWED_KOBARA_PROVIDERS as readonly string[]).includes(val)) {
    return val as KobaraProvider;
  }
  return "moncash";
}

export function sanitizeHaitiPhone(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const digits = raw.replace(/[^0-9]/g, "");
  if (digits.length === 8) return `509${digits}`;
  if (digits.length >= 10 && digits.length <= 15) return digits;
  return undefined;
}

export interface KobaraWebhookEvent {
  event_type?: string;
  environment?: string;
  data?: {
    id?: string;
    amount?: number;
    currency?: string;
    status?: string;
    environment?: string;
    net_amount?: number;
    provider?: string;
    customer?: {
      name?: string;
      email?: string;
      phone?: string;
    };
    metadata?: {
      order_id?: string;
      service?: string;
      pack_id?: string;
      original_quote?: {
        amount?: number;
        currency?: string;
        fee_amount?: number;
        net_amount?: number;
      };
      [key: string]: unknown;
    };
  };
}

/**
 * Vérifie la signature webhook Kobara via le SDK officiel (et filet HMAC conforme à la doc :
 * header `t=<timestamp>,v1=<hmac>`, message `${timestamp}.${rawBody}`, tolérance 5 min).
 */
export function verifyKobaraWebhookEvent(
  rawBody: string,
  signatureHeader: string,
  cfg: KobaraConfig
): KobaraWebhookEvent {
  if (!signatureHeader || !cfg.webhookSecret) {
    throw new Error("Signature ou secret webhook Kobara manquant.");
  }

  // 1. Utiliser prioritairement le helper officiel du SDK kobara@2.0.0 si la clé secrète est dispo
  if (cfg.secretKey) {
    const client = getKobaraClient(cfg);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const webhooksApi = (client as any)?.webhooks;
    if (webhooksApi && typeof webhooksApi.constructEvent === "function") {
      return webhooksApi.constructEvent(rawBody, signatureHeader, cfg.webhookSecret) as KobaraWebhookEvent;
    }
  }

  // 2. Vérification cryptographique conforme à la spec Kobara : t=<ts>,v1=<hmac>
  const parts = Object.fromEntries(
    signatureHeader
      .split(",")
      .map((kv) => kv.trim().split("="))
      .filter((pair) => pair.length === 2)
  );
  const ts = parts.t;
  const v1 = parts.v1;
  if (!ts || !v1) {
    throw new Error("Format d’en-tête kobara-signature invalide.");
  }

  const tsNum = Number(ts);
  const nowSec = Math.floor(Date.now() / 1000);
  if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) {
    throw new Error("Signature webhook Kobara expirée (> 5 minutes).");
  }

  const expectedHex = crypto
    .createHmac("sha256", cfg.webhookSecret)
    .update(`${ts}.${rawBody}`, "utf8")
    .digest("hex");

  const sigBuf = Buffer.from(v1, "utf8");
  const expBuf = Buffer.from(expectedHex, "utf8");
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    throw new Error("Signature HMAC Kobara invalide.");
  }

  return JSON.parse(rawBody) as KobaraWebhookEvent;
}

function buildServiceHeaders(serviceKey: string, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { apikey: serviceKey, ...extra };
  if (!serviceKey.startsWith("sb_")) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
}

export async function confirmKobaraOrderInSupabase({
  reference,
  paymentId,
  amountGds,
  currency,
  provider,
}: {
  reference: string;
  paymentId: string;
  amountGds: number;
  currency: string;
  provider?: string | null;
}) {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

  if (!supabaseUrl || !serviceKey) {
    return {
      ok: false as const,
      retryable: true,
      error: "SUPABASE_SERVICE_ROLE_KEY manquant côté serveur.",
    };
  }

  if (currency.toUpperCase() !== "HTG") {
    return {
      ok: false as const,
      retryable: false,
      notFound: false,
      error: `Devise inattendue (${currency}) — HTG attendu.`,
    };
  }

  // 1) Vérifier l'existence de la commande et son statut actuel (idempotence)
  const lookupRes = await fetch(
    `${supabaseUrl}/rest/v1/ayzeno_requests?reference=eq.${encodeURIComponent(reference)}&select=id,reference,service_type,game,package_label,player_id,player_nickname,user_id,amount_gds,payment_status,kobara_payment_id&limit=1`,
    {
      method: "GET",
      headers: buildServiceHeaders(serviceKey, { Accept: "application/json" }),
      signal: AbortSignal.timeout(6000),
    }
  );

  if (!lookupRes.ok) {
    return { ok: false as const, retryable: true, notFound: false, error: `Supabase lookup HTTP ${lookupRes.status}` };
  }

  const rows = await lookupRes.json().catch(() => []);
  const row = Array.isArray(rows) ? rows[0] : null;
  if (!row) {
    return { ok: false as const, retryable: false, notFound: true, error: `Commande introuvable (${reference}).` };
  }

  // Déjà traitée ? Retourner idempotent sans créditer une seconde fois
  if (row.payment_status === "paye" || row.kobara_payment_id === paymentId) {
    return {
      ok: true as const,
      alreadyProcessed: true,
      walletCredited: false,
      newBalanceGds: null as number | null,
    };
  }

  // Vérifier que le montant payé couvre bien le montant attendu de la commande
  const expectedAmount = Number(row.amount_gds || 0);
  if (expectedAmount > 0 && Number(amountGds) + 0.01 < expectedAmount) {
    return {
      ok: false as const,
      retryable: false,
      error: `Montant payé (${amountGds} HTG) inférieur au montant attendu (${expectedAmount} HTG).`,
    };
  }

  const isWalletTopup = row.service_type === "wallet_topup" || /^AYZ-WLT-/i.test(reference);

  // 2) Marquer la commande payée dans Supabase
  const patchRes = await fetch(
    `${supabaseUrl}/rest/v1/ayzeno_requests?reference=eq.${encodeURIComponent(reference)}`,
    {
      method: "PATCH",
      headers: buildServiceHeaders(serviceKey, {
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      }),
      body: JSON.stringify({
        payment_status: "paye",
        kobara_payment_id: paymentId,
        kobara_provider: provider || "kobara",
        moncash_tx_id: paymentId,
        status: isWalletTopup ? "terminee" : "en_cours",
      }),
      signal: AbortSignal.timeout(6000),
    }
  );

  if (!patchRes.ok) {
    return { ok: false as const, retryable: true, error: `Supabase PATCH HTTP ${patchRes.status}` };
  }

  // 3) Si recharge Portefeuille Revendeur → créditer atomiquement (protégé anti-doublon par moncash_tx_id = paymentId)
  let walletCredited = false;
  let newBalanceGds: number | null = null;
  if (isWalletTopup && row.user_id) {
    const creditAmount = Math.round(Number(expectedAmount || amountGds));
    if (creditAmount > 0) {
      const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/credit_reseller_wallet`, {
        method: "POST",
        headers: buildServiceHeaders(serviceKey, {
          "Content-Type": "application/json",
        }),
        body: JSON.stringify({
          p_user_id: row.user_id,
          p_amount_gds: creditAmount,
          p_type: "topup_kobara",
          p_reference: reference,
          p_moncash_tx_id: paymentId,
          p_note: `Recharge Portefeuille AYZENO via Kobara (${creditAmount} GDS)`,
        }),
        signal: AbortSignal.timeout(6000),
      });
      const rpcData = await rpcRes.json().catch(() => null);
      if (rpcRes.ok && rpcData?.ok) {
        walletCredited = !rpcData.duplicate;
        newBalanceGds = Number(rpcData.balance_after ?? 0);
      }
    }
  }

  // 4) Récupérer l'email & nom du client depuis profiles pour l'envoi du reçu email
  let customerEmail: string | null = null;
  let customerName: string | null = null;
  if (row.user_id) {
    const profRes = await fetch(
      `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(row.user_id)}&select=email,full_name&limit=1`,
      {
        method: "GET",
        headers: buildServiceHeaders(serviceKey, { Accept: "application/json" }),
        signal: AbortSignal.timeout(4000),
      }
    ).catch(() => null);
    if (profRes && profRes.ok) {
      const profs = await profRes.json().catch(() => []);
      if (Array.isArray(profs) && profs[0]) {
        customerEmail = profs[0].email || null;
        customerName = profs[0].full_name || null;
      }
    }
  }

  return {
    ok: true as const,
    alreadyProcessed: false,
    walletCredited,
    newBalanceGds,
    order: {
      serviceType: String(row.service_type || ""),
      game: row.game ? String(row.game) : null,
      packageLabel: row.package_label ? String(row.package_label) : null,
      playerId: row.player_id ? String(row.player_id) : null,
      playerNickname: row.player_nickname ? String(row.player_nickname) : null,
      customerEmail,
      customerName,
    },
  };
}

export async function markKobaraOrderFailedInSupabase(reference: string, paymentStatus: "echoue" | "annule") {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!supabaseUrl || !serviceKey || !reference) return;

  await fetch(
    `${supabaseUrl}/rest/v1/ayzeno_requests?reference=eq.${encodeURIComponent(reference)}&payment_status=eq.en_attente`,
    {
      method: "PATCH",
      headers: buildServiceHeaders(serviceKey, {
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      }),
      body: JSON.stringify({ payment_status: paymentStatus }),
      signal: AbortSignal.timeout(5000),
    }
  ).catch(() => {});
}
