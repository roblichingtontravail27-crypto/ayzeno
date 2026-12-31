/**
 * AYZENO — Helper serveur Digicel MonCash Business REST API v1
 * Les identifiants (MONCASH_CLIENT_ID, MONCASH_CLIENT_SECRET) ne quittent JAMAIS le serveur.
 */
import { AYZENO_GAMES, MERU_CREATE_FEE_GDS, MERU_MIN_GDS } from "./catalog";

const MONCASH_TIMEOUT_MS = 8000;

export const MERU_RECHARGE_MIN_GDS = MERU_MIN_GDS; // 687 GDS
export const MERU_RECHARGE_MAX_GDS = 500000;
export const WALLET_TOPUP_MIN_GDS = 500;
export const WALLET_TOPUP_MAX_GDS = 500000;

interface FixedPackEntry {
  title: string;
  priceGds: number;
  resellerPriceGds: number;
  service: string;
}

const FIXED_PACKS: Record<string, FixedPackEntry> = {
  "meru-create": {
    title: "Création de carte Meru",
    priceGds: MERU_CREATE_FEE_GDS,
    resellerPriceGds: MERU_CREATE_FEE_GDS,
    service: "meru_create",
  },
};

for (const game of AYZENO_GAMES) {
  for (const pack of game.packs) {
    FIXED_PACKS[pack.id] = {
      title: `${game.name} — ${pack.title}`,
      priceGds: pack.priceGds,
      resellerPriceGds: pack.resellerPriceGds,
      service: game.slug === "free-fire" ? "freefire" : `game_${game.slug}`,
    };
  }
}

export function resolveMonCashOrderAmount(
  packId: string,
  requestedAmountGds?: number | string,
  isReseller = false
): { ok: true; title: string; priceGds: number; service: string } | { ok: false; error: string } {
  const fixedPack = FIXED_PACKS[packId];
  if (fixedPack) {
    return {
      ok: true,
      title: fixedPack.title,
      priceGds: isReseller ? fixedPack.resellerPriceGds : fixedPack.priceGds,
      service: fixedPack.service,
    };
  }

  if (packId === "meru-recharge") {
    const parsed = Math.round(Number(requestedAmountGds));
    if (
      !Number.isFinite(parsed) ||
      parsed < MERU_RECHARGE_MIN_GDS ||
      parsed > MERU_RECHARGE_MAX_GDS
    ) {
      return {
        ok: false,
        error: `Montant de recharge Meru invalide (minimum ${MERU_RECHARGE_MIN_GDS} GDS, maximum ${MERU_RECHARGE_MAX_GDS} GDS).`,
      };
    }
    return {
      ok: true,
      title: `Recharge carte Meru (${parsed} GDS)`,
      priceGds: parsed,
      service: "meru_recharge",
    };
  }

  if (packId === "wallet-topup") {
    const parsed = Math.round(Number(requestedAmountGds));
    if (
      !Number.isFinite(parsed) ||
      parsed < WALLET_TOPUP_MIN_GDS ||
      parsed > WALLET_TOPUP_MAX_GDS
    ) {
      return {
        ok: false,
        error: `Montant de recharge Portefeuille invalide (minimum ${WALLET_TOPUP_MIN_GDS} GDS, maximum ${WALLET_TOPUP_MAX_GDS} GDS).`,
      };
    }
    return {
      ok: true,
      title: `Recharge Portefeuille AYZENO (${parsed} GDS)`,
      priceGds: parsed,
      service: "wallet_topup",
    };
  }

  return { ok: false, error: "Pack ou service AYZENO introuvable." };
}

export interface MonCashConfig {
  configured: boolean;
  mode: "live" | "sandbox";
  apiBase: string;
  gatewayBase: string;
  clientId: string;
  clientSecret: string;
}

export function getMonCashConfig(): MonCashConfig {
  const clientId = (process.env.MONCASH_CLIENT_ID || "").trim();
  const clientSecret = (process.env.MONCASH_CLIENT_SECRET || "").trim();
  const rawMode = (process.env.MONCASH_MODE || "sandbox").trim().toLowerCase();
  const mode: "live" | "sandbox" =
    rawMode === "live" || rawMode === "production" ? "live" : "sandbox";

  const isLive = mode === "live";
  const apiBase = isLive
    ? "https://moncashbutton.digicelgroup.com/Api"
    : "https://sandbox.moncashbutton.digicelgroup.com/Api";
  const gatewayBase = isLive
    ? "https://moncashbutton.digicelgroup.com/Moncash-middleware"
    : "https://sandbox.moncashbutton.digicelgroup.com/Moncash-middleware";

  return {
    configured: Boolean(clientId && clientSecret),
    mode,
    apiBase,
    gatewayBase,
    clientId,
    clientSecret,
  };
}

export async function getMonCashAccessToken(cfg: MonCashConfig): Promise<string> {
  const credentials = Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64");
  const response = await fetch(`${cfg.apiBase}/oauth/token`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/x-www-form-urlencoded",
      Authorization: `Basic ${credentials}`,
    },
    body: "scope=read,write&grant_type=client_credentials",
    signal: AbortSignal.timeout(MONCASH_TIMEOUT_MS),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok || !data || !data.access_token) {
    const errDetail = data?.error_description || data?.message || `HTTP ${response.status}`;
    throw new Error(`MonCash OAuth échoué (${errDetail})`);
  }

  return data.access_token as string;
}

export async function createMonCashPayment(
  cfg: MonCashConfig,
  accessToken: string,
  { orderId, amountGds }: { orderId: string; amountGds: number }
) {
  const response = await fetch(`${cfg.apiBase}/v1/CreatePayment`, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      amount: Number(amountGds),
      orderId: String(orderId),
    }),
    signal: AbortSignal.timeout(MONCASH_TIMEOUT_MS),
  });

  const data = await response.json().catch(() => null);
  const paymentToken = data?.payment_token?.token || "";
  if (!response.ok || !paymentToken) {
    const errDetail = data?.message || data?.error || `HTTP ${response.status}`;
    throw new Error(`MonCash CreatePayment échoué (${errDetail})`);
  }

  return {
    token: paymentToken as string,
    expiresAt: (data?.payment_token?.expired as string) || null,
    redirectUrl: `${cfg.gatewayBase}/Payment/Redirect?token=${encodeURIComponent(paymentToken)}`,
  };
}

export async function retrieveMonCashPayment(
  cfg: MonCashConfig,
  accessToken: string,
  { transactionId, orderId }: { transactionId?: string; orderId?: string }
) {
  const byTx = Boolean(transactionId);
  const endpoint = byTx
    ? `${cfg.apiBase}/v1/RetrieveTransactionPayment`
    : `${cfg.apiBase}/v1/RetrieveOrderPayment`;
  const payload = byTx
    ? { transactionId: String(transactionId) }
    : { orderId: String(orderId) };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(MONCASH_TIMEOUT_MS),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    return {
      found: false as const,
      paid: false as const,
      rawStatus: response.status,
      message: (data?.message as string) || `HTTP ${response.status}`,
      reference: null,
      transactionId: null,
      amountGds: null,
      payer: null,
    };
  }

  const payment = data.payment || data;
  const msg = String(payment?.message || data?.message || "").toLowerCase();
  const paid = msg === "successful" || msg === "success";

  return {
    found: true as const,
    paid,
    reference: payment?.reference ? String(payment.reference) : orderId || null,
    transactionId: payment?.transaction_id ? String(payment.transaction_id) : transactionId || null,
    amountGds: Number.isFinite(Number(payment?.cost)) ? Number(payment.cost) : null,
    payer: payment?.payer ? String(payment.payer) : null,
    message: (payment?.message as string) || null,
  };
}

export async function markOrderPaidInSupabase({
  reference,
  transactionId,
  amountGds,
}: {
  reference: string;
  transactionId: string | null;
  amountGds: number | null;
}) {
  const supabaseUrl = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  if (!supabaseUrl || !serviceKey || !reference) {
    return { updated: false, walletCredited: false, newBalanceGds: null as number | null };
  }

  try {
    const isWalletTopup = /^AYZ-WLT-/i.test(reference);
    const serviceHeaders: Record<string, string> = {
      apikey: serviceKey,
      "Content-Type": "application/json",
    };
    if (!serviceKey.startsWith("sb_")) {
      serviceHeaders.Authorization = `Bearer ${serviceKey}`;
    }
    const endpoint = `${supabaseUrl}/rest/v1/ayzeno_requests?reference=eq.${encodeURIComponent(reference)}&select=reference,service_type,user_id,amount_gds`;
    const response = await fetch(endpoint, {
      method: "PATCH",
      headers: {
        ...serviceHeaders,
        Prefer: "return=representation",
      },
      body: JSON.stringify({
        payment_method: "moncash",
        payment_status: "paye",
        moncash_tx_id: transactionId || null,
        status: isWalletTopup ? "terminee" : "en_cours",
      }),
      signal: AbortSignal.timeout(6000),
    });

    if (!response.ok) {
      console.error("[moncash] Supabase PATCH failed:", response.status);
      return { updated: false, walletCredited: false, newBalanceGds: null as number | null };
    }

    const rows = await response.json().catch(() => []);
    const row = Array.isArray(rows) ? rows[0] : null;

    if (row && row.service_type === "wallet_topup" && row.user_id) {
      const creditAmount = Math.round(Number(amountGds || row.amount_gds || 0));
      if (creditAmount > 0) {
        const rpcRes = await fetch(`${supabaseUrl}/rest/v1/rpc/credit_reseller_wallet`, {
          method: "POST",
          headers: serviceHeaders,
          body: JSON.stringify({
            p_user_id: row.user_id,
            p_amount_gds: creditAmount,
            p_type: "topup_moncash",
            p_reference: reference,
            p_moncash_tx_id: transactionId || reference,
            p_note: `Recharge Portefeuille AYZENO via MonCash (${creditAmount} GDS)`,
          }),
          signal: AbortSignal.timeout(6000),
        });
        const rpcData = await rpcRes.json().catch(() => null);
        if (rpcRes.ok && rpcData && rpcData.ok) {
          return {
            updated: true,
            walletCredited: true,
            newBalanceGds: (rpcData.balance_after as number) ?? null,
          };
        }
      }
    }

    return { updated: true, walletCredited: false, newBalanceGds: null as number | null };
  } catch (err) {
    console.error("[moncash] Supabase PATCH error:", err instanceof Error ? err.message : err);
    return { updated: false, walletCredited: false, newBalanceGds: null as number | null };
  }
}

export function jsonNoStore(body: unknown, status = 200) {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
