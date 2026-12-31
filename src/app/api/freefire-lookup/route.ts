import { metric, waitUntil } from "@vercel/functions";
import { checkTopixPlayerId, mapAyzenoGameToTopixCheckCode } from "@/lib/topix";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rateLimit";

const UID_REGEX = /^[0-9]{6,14}$/;
const AMERICAS_REGIONS = new Set(["NA", "US", "SAC", "BR"]);
const INTERNATIONAL_REGIONS = new Set(["EU", "ME", "PK", "BD", "SG", "ID", "TH", "VN", "TW", "CIS"]);
const ALLOWED_REGIONS = new Set(["AUTO", "IND", ...AMERICAS_REGIONS, ...INTERNATIONAL_REGIONS]);
const UPSTREAM_TIMEOUT_MS = 6500;
const CACHE_TIMEOUT_MS = 2000;
const USER_AGENT = "AYZENO-Store/3.0 (+https://www.ayzeno.space)";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";
const DEFAULT_HL_API_URL =
  "https://apis.hlgamingofficial.com/apis/games/modules/freefire/accounts/information/accountInfo?uid={uid}&region={region}";

interface LookupProfile {
  nickname: string;
  region: string | null;
  level: number | null;
  provider: string;
  verified: boolean;
}

class HttpStatusError extends Error {
  status: number;
  constructor(status: number) {
    super(`http_${status}`);
    this.status = status;
  }
}

function getSupabaseEnv() {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    DEFAULT_SUPABASE_URL
  )
    .trim()
    .replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const anonKey = (
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    DEFAULT_SUPABASE_PUBLISHABLE_KEY
  ).trim();
  return { url, serviceKey, anonKey };
}

function cleanNickname(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 64);
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function extractProfile(payload: any, defaultRegion: string) {
  if (!payload || typeof payload !== "object") return null;

  const nested =
    payload.data?.basicInfo ||
    payload.data?.basic_info ||
    payload.result?.basicInfo ||
    payload.basicInfo ||
    payload.basic_info ||
    payload.data?.accountInfo ||
    payload.accountInfo ||
    payload.data ||
    payload.account ||
    payload;

  const candidateName =
    cleanNickname(nested?.nickname) ||
    cleanNickname(nested?.name) ||
    cleanNickname(nested?.username) ||
    cleanNickname(nested?.accountName) ||
    cleanNickname(nested?.ign) ||
    cleanNickname(payload.data?.nickname) ||
    cleanNickname(payload.nickname) ||
    cleanNickname(payload.name) ||
    cleanNickname(payload.username);

  if (!candidateName) return null;

  const regionRaw =
    nested?.region ||
    payload.data?.region ||
    payload.region ||
    payload.server ||
    defaultRegion ||
    "";
  const levelRaw = nested?.level ?? payload.data?.level ?? payload.level ?? null;
  const level =
    Number.isFinite(Number(levelRaw)) && Number(levelRaw) > 0 ? Number(levelRaw) : null;

  return {
    nickname: candidateName,
    region: typeof regionRaw === "string" ? regionRaw.trim().toUpperCase().slice(0, 12) : "",
    level,
  };
}

async function fetchJsonWithTimeout(
  url: string,
  extraHeaders: Record<string, string> = {},
  timeoutMs = UPSTREAM_TIMEOUT_MS,
  debugTag = ""
) {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      ...extraHeaders,
    },
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    if (debugTag) {
      let errSnippet = "";
      try {
        errSnippet = (await response.text()).replace(/\s+/g, " ").trim().slice(0, 180);
      } catch {
        // ignore
      }
      console.warn(`[freefire-lookup] ${debugTag} HTTP ${response.status}: ${errSnippet}`);
    }
    throw new HttpStatusError(response.status);
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("json") && !contentType.includes("text/plain")) {
    return null;
  }
  return response.json();
}

function buildCustomUrl(template: string, uid: string, region: string) {
  if (template.includes("{uid}") || template.includes("{region}")) {
    return template
      .replace(/\{uid\}/g, encodeURIComponent(uid))
      .replace(/\{region\}/g, encodeURIComponent(region));
  }
  const sep = template.includes("?") ? "&" : "?";
  return `${template}${sep}uid=${encodeURIComponent(uid)}&region=${encodeURIComponent(region)}`;
}

async function lookupFromCustomEnv(
  envUrl: string,
  envKey: string | undefined,
  uid: string,
  region: string,
  providerName: string
): Promise<LookupProfile> {
  if (!envUrl) throw new Error("not_configured");
  const url = buildCustomUrl(envUrl.trim(), uid, region);
  const headers: Record<string, string> = envKey ? { "x-api-key": envKey.trim() } : {};
  const data = await fetchJsonWithTimeout(
    url,
    headers,
    UPSTREAM_TIMEOUT_MS,
    `${providerName}:${region}:${uid}`
  );
  const profile = extractProfile(data, region);
  if (!profile) {
    throw new Error("not_found");
  }
  return { ...profile, provider: providerName, verified: true };
}

function buildClusterWaves(region: string) {
  if (region === "IND") {
    return { wave1: ["IND"], wave2: ["SG", "US", "BR"] };
  }
  if (INTERNATIONAL_REGIONS.has(region)) {
    const w1 = region === "SG" ? ["SG"] : [region, "SG"];
    return { wave1: w1, wave2: ["US", "IND", "BR"] };
  }
  if (region === "BR") {
    return { wave1: ["BR"], wave2: ["US", "SG", "IND"] };
  }
  if (region === "SAC" || region === "NA") {
    return { wave1: [region], wave2: ["SG", "IND", "BR"] };
  }
  return { wave1: ["US"], wave2: ["SG", "IND", "BR"] };
}

async function lookupFromTopix(uid: string, region: string): Promise<LookupProfile> {
  const primaryGame = mapAyzenoGameToTopixCheckCode("free-fire", region) || "freefire_latam";
  const first = await checkTopixPlayerId(primaryGame, uid);
  if (first.found && first.nickname) {
    return {
      nickname: first.nickname,
      region: first.region || (region === "AUTO" ? null : region),
      level: null,
      provider: "topix",
      verified: true,
    };
  }
  // Si la région choisie diffère de LATAM/Global, tenter le fallback international Topix
  const fallbackGame = primaryGame === "freefire_latam" ? "freefire_global" : "freefire_latam";
  const second = await checkTopixPlayerId(fallbackGame, uid);
  if (second.found && second.nickname) {
    return {
      nickname: second.nickname,
      region: second.region || null,
      level: null,
      provider: "topix",
      verified: true,
    };
  }
  throw new Error(second.message || first.message || "topix_not_found");
}

async function lookupFromIsan(uid: string): Promise<LookupProfile> {
  const url = `https://api.isan.eu.org/nickname/ff?id=${encodeURIComponent(uid)}`;
  const data = await fetchJsonWithTimeout(url, {}, UPSTREAM_TIMEOUT_MS);
  if (!data || data.success === false) throw new Error("not_found");
  const profile = extractProfile(data, "");
  if (!profile) throw new Error("not_found");
  return { ...profile, provider: "isan", verified: true };
}

async function lookupFromSupabaseCache(uid: string): Promise<LookupProfile | null> {
  const sb = getSupabaseEnv();
  if (!sb.url || !sb.anonKey) return null;
  try {
    const key = sb.serviceKey || sb.anonKey;
    const headers: Record<string, string> = {
      apikey: key,
      Accept: "application/json",
    };
    if (sb.serviceKey && !sb.serviceKey.startsWith("sb_")) {
      headers.Authorization = `Bearer ${sb.serviceKey}`;
    }
    const endpoint = `${sb.url}/rest/v1/freefire_players?uid=eq.${encodeURIComponent(uid)}&select=uid,nickname,region,level,source,verified&limit=1`;
    const rows = await fetchJsonWithTimeout(endpoint, headers, CACHE_TIMEOUT_MS);
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const row = rows[0];
    const nickname = cleanNickname(row?.nickname);
    if (!nickname) return null;
    return {
      nickname,
      region: row.region || null,
      level: row.level || null,
      provider: "supabase_cache",
      verified: Boolean(row.verified),
    };
  } catch {
    return null;
  }
}

async function persistProfileToSupabase({
  uid,
  nickname,
  region,
  level,
  source,
  verified,
}: {
  uid: string;
  nickname: string;
  region: string | null;
  level: number | null;
  source: string;
  verified: boolean;
}) {
  const sb = getSupabaseEnv();
  if (!sb.url || !uid || !nickname) return false;
  const isService = Boolean(sb.serviceKey);
  const key = isService ? sb.serviceKey : sb.anonKey;
  if (!key) return false;

  const allowOverwrite = Boolean(verified && source !== "manual");
  try {
    const headers: Record<string, string> = {
      apikey: key,
      "Content-Type": "application/json",
      Prefer:
        isService && allowOverwrite
          ? "resolution=merge-duplicates,return=minimal"
          : "resolution=ignore-duplicates,return=minimal",
    };
    if (isService && !sb.serviceKey.startsWith("sb_")) {
      headers.Authorization = `Bearer ${sb.serviceKey}`;
    }

    const payload = {
      uid,
      nickname: cleanNickname(nickname),
      region: region || null,
      level: Number.isFinite(Number(level)) && Number(level) > 0 ? Number(level) : null,
      source: isService ? source || "custom" : "manual",
      verified: isService ? Boolean(verified) : false,
      updated_at: new Date().toISOString(),
    };

    const res = await fetch(`${sb.url}/rest/v1/freefire_players`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3500),
    });

    return res.ok || res.status === 409;
  } catch {
    return false;
  }
}

function jsonResponse(body: unknown, status = 200, cacheControl = "no-store") {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`ff-lookup:${ip}`, 30, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const startedAt = performance.now();
  let outcome = "not_found";
  let provider = "none";

  try {
    const { searchParams } = new URL(request.url);
    const rawUid = (searchParams.get("uid") || searchParams.get("id") || "").trim();
    const rawRegion = (searchParams.get("region") || "AUTO").trim().toUpperCase();
    const region = ALLOWED_REGIONS.has(rawRegion) ? rawRegion : "AUTO";

    if (!UID_REGEX.test(rawUid)) {
      outcome = "invalid_uid";
      metric("freefire.lookup", 1, { outcome, provider });
      return jsonResponse(
        {
          ok: false,
          found: false,
          uid: rawUid,
          error: "UID Free Fire invalide (6 à 14 chiffres requis).",
        },
        400
      );
    }

    const cachedResult = await lookupFromSupabaseCache(rawUid);
    if (cachedResult && cachedResult.nickname) {
      outcome = "found";
      provider = cachedResult.provider;
      metric("freefire.lookup", 1, { outcome, provider });
      return jsonResponse(
        {
          ok: true,
          found: true,
          uid: rawUid,
          nickname: cachedResult.nickname,
          region: cachedResult.region || null,
          level: cachedResult.level,
          source: cachedResult.provider,
          verified: Boolean(cachedResult.verified),
          elapsedMs: Math.round(performance.now() - startedAt),
        },
        200,
        "public, s-maxage=300, stale-while-revalidate=600"
      );
    }

    const customApiKey = (process.env.FREEFIRE_API_KEY || "").trim();
    const customApiUrl = (
      process.env.FREEFIRE_API_URL || (customApiKey ? DEFAULT_HL_API_URL : "")
    ).trim();

    const { wave1, wave2 } = buildClusterWaves(region);
    let hitRateLimit = false;

    const wrapCustom = (reg: string) =>
      lookupFromCustomEnv(customApiUrl, customApiKey, rawUid, reg, "custom").catch((err) => {
        if (err instanceof HttpStatusError && (err.status === 429 || err.status === 402)) {
          hitRateLimit = true;
        }
        throw err;
      });

    const wave1Tasks: Promise<LookupProfile>[] = [lookupFromTopix(rawUid, region)];
    if (customApiUrl) {
      wave1.forEach((reg) => wave1Tasks.push(wrapCustom(reg)));
    }
    wave1Tasks.push(lookupFromIsan(rawUid));
    if (process.env.FREEFIRE_FALLBACK_URL) {
      wave1Tasks.push(
        lookupFromCustomEnv(
          process.env.FREEFIRE_FALLBACK_URL,
          process.env.FREEFIRE_FALLBACK_KEY,
          rawUid,
          region === "AUTO" ? "US" : region,
          "fallback"
        )
      );
    }

    let liveResult: LookupProfile | null = await Promise.any(wave1Tasks).catch(() => null);

    if (!liveResult && customApiUrl && !hitRateLimit && wave2.length > 0) {
      const wave2Tasks = wave2.map((reg) => wrapCustom(reg));
      liveResult = await Promise.any(wave2Tasks).catch(() => null);
    }

    if (liveResult && liveResult.nickname) {
      outcome = "found";
      provider = liveResult.provider;
      metric("freefire.lookup", 1, { outcome, provider });

      waitUntil(
        persistProfileToSupabase({
          uid: rawUid,
          nickname: liveResult.nickname,
          region: liveResult.region || (region === "AUTO" ? null : region),
          level: liveResult.level,
          source: liveResult.provider,
          verified: true,
        })
      );

      return jsonResponse(
        {
          ok: true,
          found: true,
          uid: rawUid,
          nickname: liveResult.nickname,
          region: liveResult.region || null,
          level: liveResult.level,
          source: liveResult.provider,
          verified: true,
          elapsedMs: Math.round(performance.now() - startedAt),
        },
        200,
        "public, s-maxage=300, stale-while-revalidate=600"
      );
    }

    outcome = hitRateLimit ? "rate_limited" : "not_found";
    metric("freefire.lookup", 1, { outcome, provider });
    return jsonResponse(
      {
        ok: true,
        found: false,
        uid: rawUid,
        nickname: null,
        region: null,
        level: null,
        reason: hitRateLimit ? "rate_limited" : "not_found_or_unavailable",
        elapsedMs: Math.round(performance.now() - startedAt),
      },
      200,
      "no-store"
    );
  } catch (err) {
    outcome = "error";
    console.error("[freefire-lookup] unexpected error:", err);
    metric("freefire.lookup", 1, { outcome, provider });
    return jsonResponse(
      {
        ok: false,
        found: false,
        error: "Service de vérification momentanément indisponible.",
      },
      502
    );
  } finally {
    metric("freefire.lookup_duration_ms", Math.round(performance.now() - startedAt), { outcome });
  }
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rl = checkRateLimit(`ff-save:${ip}`, 10, 60_000);
    if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

    // Exiger un utilisateur connecté pour enregistrer un pseudo manuel (anti-empoisonnement de cache)
    const authHeader = request.headers.get("authorization") || "";
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    const token = match ? match[1].trim() : "";
    if (!token) {
      return jsonResponse({ ok: false, error: "Authentification requise." }, 401);
    }

    const sb = getSupabaseEnv();
    const userRes = await fetch(`${sb.url}/auth/v1/user`, {
      headers: { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(4000),
    });
    if (!userRes.ok) {
      return jsonResponse({ ok: false, error: "Session expirée." }, 401);
    }

    const body = await request.json().catch(() => null);
    const uid = String(body?.uid || "").trim();
    const nickname = cleanNickname(body?.nickname || "");
    const rawRegion = String(body?.region || "AUTO").trim().toUpperCase();
    const region = ALLOWED_REGIONS.has(rawRegion) && rawRegion !== "AUTO" ? rawRegion : null;

    if (!UID_REGEX.test(uid) || !nickname) {
      return jsonResponse({ ok: false, error: "UID ou pseudo invalide." }, 400);
    }

    // Ne JAMAIS écraser un UID déjà vérifié en base (resolution=ignore-duplicates)
    const saved = await persistProfileToSupabase({
      uid,
      nickname,
      region,
      level: null,
      source: "manual",
      verified: false,
    });

    return jsonResponse({ ok: true, saved, uid, nickname }, 200);
  } catch {
    return jsonResponse({ ok: false, error: "Impossible d’enregistrer le pseudo." }, 500);
  }
}
