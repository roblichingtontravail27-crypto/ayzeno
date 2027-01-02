import { metric } from "@vercel/functions";
import { jsonNoStore } from "@/lib/moncash";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FEE_RATE = 0.09; // Entrée brute moins 9 % = Montant net

function getSbEnv() {
  return {
    url: (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || DEFAULT_SUPABASE_URL)
      .trim()
      .replace(/\/+$/, ""),
    anonKey: (
      process.env.SUPABASE_ANON_KEY ||
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
      DEFAULT_SUPABASE_ANON_KEY
    ).trim(),
    serviceKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim(),
  };
}

function buildServiceHeaders(serviceKey: string, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { apikey: serviceKey, ...extra };
  if (!serviceKey.startsWith("sb_")) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
}

async function verifyAdmin(request: Request, sb: ReturnType<typeof getSbEnv>) {
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : "";
  if (!token) return { ok: false as const, status: 401, error: "Authentification requise." };

  const userRes = await fetch(`${sb.url}/auth/v1/user`, {
    headers: { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
    signal: AbortSignal.timeout(6000),
  });
  if (!userRes.ok) return { ok: false as const, status: 401, error: "Session expirée." };
  const user = await userRes.json().catch(() => null);
  if (!user?.id) return { ok: false as const, status: 401, error: "Utilisateur introuvable." };

  const profRes = await fetch(
    `${sb.url}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role&limit=1`,
    {
      headers: { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    }
  );
  const profiles = await profRes.json().catch(() => []);
  if (!Array.isArray(profiles) || profiles[0]?.role !== "admin") {
    return { ok: false as const, status: 403, error: "Réservé à l'administrateur." };
  }

  return { ok: true as const, adminId: String(user.id), token };
}

/**
 * Calcule la marge de l'économie du PWA AYZENO :
 * - Entrée brute = ventes réelles payées/livrées (Clients Kobara + Achats Revendeurs + Meru).
 *   Les dépôts/recharges de portefeuilles (wallet_topup) sont STRICTEMENT exclus.
 * - Montant net = Entrée brute - 9 %
 * - Dépôts Topix = somme des dépôts enregistrés dans Topix
 * - Marge nette PWA = Montant net - Dépôts Topix
 */
export async function GET(request: Request) {
  const sb = getSbEnv();
  const auth = await verifyAdmin(request, sb);
  if (!auth.ok) return jsonNoStore({ ok: false, error: auth.error }, auth.status);

  const readHeaders = sb.serviceKey
    ? buildServiceHeaders(sb.serviceKey, { Accept: "application/json" })
    : { apikey: sb.anonKey, Authorization: `Bearer ${auth.token}`, Accept: "application/json" };

  try {
    const [requestsRes, depositsRes] = await Promise.all([
      fetch(
        `${sb.url}/rest/v1/ayzeno_requests?select=service_type,payment_method,payment_status,status,amount_gds,created_at&limit=10000`,
        { headers: readHeaders, signal: AbortSignal.timeout(8000) }
      ),
      fetch(
        `${sb.url}/rest/v1/ayzeno_topix_deposits?select=id,amount_gds,amount_usd,exchange_rate,note,deposited_at,created_at&order=deposited_at.desc&limit=200`,
        { headers: readHeaders, signal: AbortSignal.timeout(8000) }
      ),
    ]);

    const requests = requestsRes.ok ? await requestsRes.json().catch(() => []) : [];
    const deposits = depositsRes.ok ? await depositsRes.json().catch(() => []) : [];

    let grossSalesGds = 0;
    let totalSalesCount = 0;
    let clientGamingSalesGds = 0;
    let resellerPurchasesGds = 0;
    let meruSalesGds = 0;
    let excludedWalletDepositsGds = 0;

    if (Array.isArray(requests)) {
      for (const req of requests) {
        const st = String(req?.status || "").toLowerCase();
        const pay = String(req?.payment_status || "").toLowerCase();
        const svc = String(req?.service_type || "").toLowerCase();
        const method = String(req?.payment_method || "").toLowerCase();
        const isCancelled = st === "annulee" || st === "failed" || st === "refusee";
        if (isCancelled) continue;

        const isPaid = pay === "paye" || st === "terminee" || st === "en_cours";
        if (!isPaid) continue;

        const amt = Math.max(0, Number(req?.amount_gds || 0));

        // Règle stricte : les dépôts de portefeuilles ne sont PAS comptés dans les ventes, seuls leurs achats le sont
        if (svc === "wallet_topup") {
          excludedWalletDepositsGds += amt;
          continue;
        }

        grossSalesGds += amt;
        totalSalesCount += 1;

        if (svc === "meru_card") {
          meruSalesGds += amt;
        } else if (method === "wallet") {
          resellerPurchasesGds += amt;
        } else {
          clientGamingSalesGds += amt;
        }
      }
    }

    const fees9PctGds = Math.round(grossSalesGds * FEE_RATE * 100) / 100;
    const netRevenueGds = Math.round((grossSalesGds - fees9PctGds) * 100) / 100;

    let totalTopixDepositsGds = 0;
    let totalTopixDepositsUsd = 0;
    const normalizedDeposits = Array.isArray(deposits)
      ? deposits.map((d) => {
          const gds = Math.max(0, Number(d?.amount_gds || 0));
          const usd = d?.amount_usd !== null && d?.amount_usd !== undefined ? Number(d.amount_usd) : null;
          totalTopixDepositsGds += gds;
          if (usd && Number.isFinite(usd)) totalTopixDepositsUsd += usd;
          return {
            id: String(d.id),
            amount_gds: gds,
            amount_usd: usd,
            exchange_rate: d?.exchange_rate !== null && d?.exchange_rate !== undefined ? Number(d.exchange_rate) : null,
            note: d?.note ? String(d.note) : null,
            deposited_at: String(d.deposited_at || d.created_at),
          };
        })
      : [];

    const marginGds = Math.round((netRevenueGds - totalTopixDepositsGds) * 100) / 100;
    const marginPercent =
      netRevenueGds > 0 ? Math.round((marginGds / netRevenueGds) * 1000) / 10 : 0;
    const recoveryPercent =
      totalTopixDepositsGds > 0
        ? Math.round((netRevenueGds / totalTopixDepositsGds) * 1000) / 10
        : 0;

    return jsonNoStore({
      ok: true,
      economy: {
        feeRatePercent: 9,
        stockRateGdsPerUsd: 155,
        totalSalesCount,
        grossSalesGds: Math.round(grossSalesGds * 100) / 100,
        fees9PctGds,
        netRevenueGds,
        totalTopixDepositsGds: Math.round(totalTopixDepositsGds * 100) / 100,
        totalTopixDepositsUsd: Math.round(totalTopixDepositsUsd * 100) / 100,
        marginGds,
        marginPercent,
        recoveryPercent,
        breakdown: {
          clientGamingSalesGds: Math.round(clientGamingSalesGds * 100) / 100,
          resellerPurchasesGds: Math.round(resellerPurchasesGds * 100) / 100,
          meruSalesGds: Math.round(meruSalesGds * 100) / 100,
          excludedWalletDepositsGds: Math.round(excludedWalletDepositsGds * 100) / 100,
        },
      },
      deposits: normalizedDeposits,
    });
  } catch (err) {
    console.error("[admin/economy] GET error:", err instanceof Error ? err.message : err);
    return jsonNoStore({ ok: false, error: "Impossible de calculer la marge économique." }, 500);
  }
}

export async function POST(request: Request) {
  const sb = getSbEnv();
  const auth = await verifyAdmin(request, sb);
  if (!auth.ok) return jsonNoStore({ ok: false, error: auth.error }, auth.status);
  if (!sb.serviceKey) return jsonNoStore({ ok: false, error: "Configuration serveur incomplète." }, 503);

  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return jsonNoStore({ ok: false, error: "Requête JSON invalide." }, 400);
    }

    const rawGds = Number(body.amountGds);
    const rawUsd = body.amountUsd !== undefined && body.amountUsd !== "" && body.amountUsd !== null ? Number(body.amountUsd) : null;
    const rawRate = body.exchangeRate !== undefined && body.exchangeRate !== "" && body.exchangeRate !== null ? Number(body.exchangeRate) : null;

    let amountGds = Number.isFinite(rawGds) && rawGds > 0 ? Math.round(rawGds * 100) / 100 : 0;
    const amountUsd = rawUsd !== null && Number.isFinite(rawUsd) && rawUsd >= 0 ? Math.round(rawUsd * 100) / 100 : null;
    const exchangeRate = rawRate !== null && Number.isFinite(rawRate) && rawRate > 0 ? Math.round(rawRate * 100) / 100 : null;

    // Si l'admin a saisi USD + taux sans saisir GDS, calculer automatiquement GDS
    if (amountGds <= 0 && amountUsd && amountUsd > 0 && exchangeRate && exchangeRate > 0) {
      amountGds = Math.round(amountUsd * exchangeRate * 100) / 100;
    }

    if (!Number.isFinite(amountGds) || amountGds <= 0 || amountGds > 50_000_000) {
      return jsonNoStore(
        { ok: false, error: "Saisis un montant de dépôt Topix valide en GDS (ou USD + taux)." },
        400
      );
    }

    const note = String(body.note || "").trim().slice(0, 180) || null;
    let depositedAt = new Date().toISOString();
    if (body.depositedAt) {
      const parsed = new Date(String(body.depositedAt));
      if (!Number.isNaN(parsed.getTime())) {
        depositedAt = parsed.toISOString();
      }
    }

    const res = await fetch(`${sb.url}/rest/v1/ayzeno_topix_deposits`, {
      method: "POST",
      headers: buildServiceHeaders(sb.serviceKey, {
        "Content-Type": "application/json",
        Prefer: "return=representation",
      }),
      body: JSON.stringify({
        amount_gds: amountGds,
        amount_usd: amountUsd,
        exchange_rate: exchangeRate,
        note,
        deposited_at: depositedAt,
        created_by: auth.adminId,
      }),
      signal: AbortSignal.timeout(6000),
    });

    const created = await res.json().catch(() => []);
    if (!res.ok || !Array.isArray(created) || !created[0]) {
      return jsonNoStore({ ok: false, error: "Impossible d'enregistrer ce dépôt Topix." }, 502);
    }

    metric("admin.economy_deposit", 1, { action: "create" });
    return jsonNoStore({ ok: true, deposit: created[0] }, 201);
  } catch (err) {
    console.error("[admin/economy] POST error:", err instanceof Error ? err.message : err);
    return jsonNoStore({ ok: false, error: "Erreur lors de l'enregistrement du dépôt." }, 500);
  }
}

export async function DELETE(request: Request) {
  const sb = getSbEnv();
  const auth = await verifyAdmin(request, sb);
  if (!auth.ok) return jsonNoStore({ ok: false, error: auth.error }, auth.status);
  if (!sb.serviceKey) return jsonNoStore({ ok: false, error: "Configuration serveur incomplète." }, 503);

  const { searchParams } = new URL(request.url);
  const id = String(searchParams.get("id") || "").trim();
  if (!UUID_REGEX.test(id)) {
    return jsonNoStore({ ok: false, error: "Identifiant de dépôt invalide." }, 400);
  }

  const res = await fetch(
    `${sb.url}/rest/v1/ayzeno_topix_deposits?id=eq.${encodeURIComponent(id)}`,
    {
      method: "DELETE",
      headers: buildServiceHeaders(sb.serviceKey, { Prefer: "return=minimal" }),
      signal: AbortSignal.timeout(6000),
    }
  );
  if (!res.ok) return jsonNoStore({ ok: false, error: "Suppression impossible." }, 502);

  metric("admin.economy_deposit", 1, { action: "delete" });
  return jsonNoStore({ ok: true, id });
}
