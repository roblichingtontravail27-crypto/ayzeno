import { jsonNoStore } from "@/lib/moncash";
import { fetchTopixBalance, fetchTopixCatalog, fulfillPaidOrderViaTopix, getTopixConfig } from "@/lib/topix";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";

async function verifyAdmin(request: Request) {
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : "";
  if (!token) return { ok: false as const, status: 401, error: "Jeton manquant." };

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
    signal: AbortSignal.timeout(6000),
  });
  if (!userRes.ok) return { ok: false as const, status: 401, error: "Session expirée." };
  const user = await userRes.json().catch(() => null);
  if (!user?.id) return { ok: false as const, status: 401, error: "Utilisateur inconnu." };

  const profRes = await fetch(
    `${sbUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role&limit=1`,
    {
      headers: { apikey: sbAnon, Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    }
  );
  const profiles = await profRes.json().catch(() => []);
  if (!Array.isArray(profiles) || profiles[0]?.role !== "admin") {
    return { ok: false as const, status: 403, error: "Réservé à l'administrateur." };
  }

  return { ok: true as const, token };
}

export async function GET(request: Request) {
  const auth = await verifyAdmin(request);
  if (!auth.ok) return jsonNoStore({ ok: false, error: auth.error }, auth.status);

  const { searchParams } = new URL(request.url);
  const action = searchParams.get("action") || "balance";
  const cfg = getTopixConfig();

  if (action === "catalog") {
    const game = searchParams.get("game") || undefined;
    const cat = await fetchTopixCatalog(game);
    return jsonNoStore({ ok: cat.ok, status: "status" in cat ? cat.status : 200, data: "data" in cat ? cat.data : null });
  }

  const bal = await fetchTopixBalance();
  return jsonNoStore({
    ...bal,
    webhookConfigured: cfg.webhookConfigured,
    origin: cfg.origin,
  });
}

export async function POST(request: Request) {
  const auth = await verifyAdmin(request);
  if (!auth.ok) return jsonNoStore({ ok: false, error: auth.error }, auth.status);

  const body = await request.json().catch(() => null);
  const reference = String(body?.reference || "").trim().toUpperCase();
  if (!/^AYZ-TOP-[A-Z0-9]{4,16}$/.test(reference)) {
    return jsonNoStore({ ok: false, error: "Référence de commande invalide." }, 400);
  }

  const result = await fulfillPaidOrderViaTopix(reference, body?.packId || null);
  return jsonNoStore(result, result.ok ? 200 : 400);
}
