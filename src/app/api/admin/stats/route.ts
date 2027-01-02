import { jsonNoStore } from "@/lib/moncash";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";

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

function getHaitiTodayIso(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Port-au-Prince",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/**
 * Statistiques globales Administrateur :
 * - Nombre de visiteurs (uniques totaux + aujourd'hui + pages vues)
 * - Nombre de ventes totales (commandes payées / livrées)
 * - Revenu total (GDS)
 */
export async function GET(request: Request) {
  const sb = getSbEnv();
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : "";
  if (!token) {
    return jsonNoStore({ ok: false, error: "Authentification requise." }, 401);
  }

  try {
    const userRes = await fetch(`${sb.url}/auth/v1/user`, {
      headers: { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    if (!userRes.ok) return jsonNoStore({ ok: false, error: "Session expirée." }, 401);
    const user = await userRes.json().catch(() => null);
    if (!user?.id) return jsonNoStore({ ok: false, error: "Utilisateur introuvable." }, 401);

    const profRes = await fetch(
      `${sb.url}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role&limit=1`,
      {
        headers: { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
        signal: AbortSignal.timeout(6000),
      }
    );
    const profiles = await profRes.json().catch(() => []);
    if (!Array.isArray(profiles) || profiles[0]?.role !== "admin") {
      return jsonNoStore({ ok: false, error: "Réservé à l'administrateur." }, 403);
    }

    const readHeaders = sb.serviceKey
      ? buildServiceHeaders(sb.serviceKey, { Accept: "application/json" })
      : { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" };

    const [visitsRes, requestsRes] = await Promise.all([
      fetch(`${sb.url}/rest/v1/ayzeno_visits?select=visitor_id,visit_day,pageviews&limit=10000`, {
        headers: readHeaders,
        signal: AbortSignal.timeout(8000),
      }),
      fetch(
        `${sb.url}/rest/v1/ayzeno_requests?select=service_type,amount_gds,status,payment_status,created_at&limit=10000`,
        {
          headers: readHeaders,
          signal: AbortSignal.timeout(8000),
        }
      ),
    ]);

    const visits = visitsRes.ok ? await visitsRes.json().catch(() => []) : [];
    const requests = requestsRes.ok ? await requestsRes.json().catch(() => []) : [];

    const today = getHaitiTodayIso();
    const uniqueVisitorSet = new Set<string>();
    const todayVisitorSet = new Set<string>();
    let totalPageviews = 0;

    if (Array.isArray(visits)) {
      for (const v of visits) {
        const vid = String(v?.visitor_id || "");
        if (vid) {
          uniqueVisitorSet.add(vid);
          if (String(v?.visit_day || "") === today) {
            todayVisitorSet.add(vid);
          }
        }
        totalPageviews += Math.max(0, Number(v?.pageviews || 0));
      }
    }

    let totalSales = 0;
    let todaySales = 0;
    let totalRevenueGds = 0;
    let todayRevenueGds = 0;

    if (Array.isArray(requests)) {
      for (const req of requests) {
        const st = String(req?.status || "").toLowerCase();
        const pay = String(req?.payment_status || "").toLowerCase();
        const svc = String(req?.service_type || "").toLowerCase();
        const isCancelled = st === "annulee" || st === "failed" || st === "refusee";
        if (isCancelled || svc === "wallet_topup") continue;

        const isPaidSale = pay === "paye" || st === "terminee" || st === "en_cours";
        if (isPaidSale) {
          const amt = Math.max(0, Number(req?.amount_gds || 0));
          totalSales += 1;
          totalRevenueGds += amt;

          const createdDay = String(req?.created_at || "").slice(0, 10);
          if (createdDay === today) {
            todaySales += 1;
            todayRevenueGds += amt;
          }
        }
      }
    }

    return jsonNoStore({
      ok: true,
      stats: {
        totalVisitors: uniqueVisitorSet.size,
        todayVisitors: todayVisitorSet.size,
        totalPageviews,
        totalSales,
        todaySales,
        totalRevenueGds: Math.round(totalRevenueGds),
        todayRevenueGds: Math.round(todayRevenueGds),
      },
    });
  } catch (err) {
    console.error("[admin/stats] error:", err instanceof Error ? err.message : err);
    return jsonNoStore({ ok: false, error: "Impossible de charger les statistiques." }, 500);
  }
}
