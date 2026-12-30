import { metric, waitUntil } from "@vercel/functions";

const UID_REGEX = /^[0-9]{6,14}$/;
const ALLOWED_REGIONS = new Set(["US", "NA", "SAC", "BR", "IND", "SG", "ME", "EU", "ID", "TH", "VN"]);
const UPSTREAM_TIMEOUT_MS = 6000;
const CACHE_TIMEOUT_MS = 2500;
const USER_AGENT = "AYZENO-Store/2.1 (+https://ayzeno.vercel.app)";

// URL publique Supabase du projet AYZENO (la clé publishable permet uniquement la lecture RLS publique de freefire_players)
const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";

function getSupabaseEnv() {
  const url = (process.env.SUPABASE_URL || DEFAULT_SUPABASE_URL).trim().replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || DEFAULT_SUPABASE_PUBLISHABLE_KEY).trim();
  return { url, serviceKey, anonKey };
}

function cleanNickname(raw) {
  if (typeof raw !== "string") return "";
  return raw
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 64);
}

const DEFAULT_HL_API_URL =
  "https://apis.hlgamingofficial.com/apis/games/modules/freefire/accounts/information/accountInfo?uid={uid}&region={region}";

function extractProfile(payload, defaultRegion) {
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

async function fetchJsonWithTimeout(url, extraHeaders = {}, timeoutMs = UPSTREAM_TIMEOUT_MS) {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      ...extraHeaders,
    },
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) return null;

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("json") && !contentType.includes("text/plain")) {
    return null;
  }
  return response.json();
}

function buildCustomUrl(template, uid, region) {
  if (template.includes("{uid}") || template.includes("{region}")) {
    return template
      .replace(/\{uid\}/g, encodeURIComponent(uid))
      .replace(/\{region\}/g, encodeURIComponent(region));
  }
  const sep = template.includes("?") ? "&" : "?";
  return `${template}${sep}uid=${encodeURIComponent(uid)}&region=${encodeURIComponent(region)}`;
}

async function lookupFromCustomEnv(envUrl, envKey, uid, region, providerName) {
  if (!envUrl) throw new Error("not_configured");
  const url = buildCustomUrl(envUrl.trim(), uid, region);
  const headers = envKey ? { "x-api-key": envKey.trim() } : {};
  const data = await fetchJsonWithTimeout(url, headers, UPSTREAM_TIMEOUT_MS);
  const profile = extractProfile(data, region);
  if (!profile) throw new Error("not_found");
  return { ...profile, provider: providerName, verified: true };
}

async function lookupFromIsan(uid) {
  const url = `https://api.isan.eu.org/nickname/ff?id=${encodeURIComponent(uid)}`;
  const data = await fetchJsonWithTimeout(url, {}, UPSTREAM_TIMEOUT_MS);
  if (!data || data.success === false) throw new Error("not_found");
  const profile = extractProfile(data, "");
  if (!profile) throw new Error("not_found");
  return { ...profile, provider: "isan", verified: true };
}

async function lookupFromSupabaseCache(uid) {
  const sb = getSupabaseEnv();
  if (!sb.url || !sb.anonKey) return null;
  try {
    const key = sb.serviceKey || sb.anonKey;
    const headers = {
      apikey: key,
      Accept: "application/json",
    };
    if (sb.serviceKey) {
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
  } catch (err) {
    console.error("[freefire-lookup] supabase cache read error:", err?.message || err);
    return null;
  }
}

async function persistProfileToSupabase({ uid, nickname, region, level, source, verified }) {
  const sb = getSupabaseEnv();
  if (!sb.url || !uid || !nickname) return false;

  const isService = Boolean(sb.serviceKey);
  const key = isService ? sb.serviceKey : sb.anonKey;
  if (!key) return false;

  try {
    const headers = {
      apikey: key,
      "Content-Type": "application/json",
      Prefer: isService ? "resolution=merge-duplicates,return=minimal" : "resolution=ignore-duplicates,return=minimal",
    };
    if (isService) {
      headers.Authorization = `Bearer ${sb.serviceKey}`;
    }

    const payload = {
      uid,
      nickname: cleanNickname(nickname),
      region: region || null,
      level: Number.isFinite(Number(level)) && Number(level) > 0 ? Number(level) : null,
      source: isService ? source || "isan" : "manual",
      verified: isService ? Boolean(verified) : false,
      updated_at: new Date().toISOString(),
    };

    const res = await fetch(`${sb.url}/rest/v1/freefire_players`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(3500),
    });

    if (!res.ok && res.status !== 409) {
      console.error("[freefire-lookup] supabase cache write failed:", res.status);
      return false;
    }
    return true;
  } catch (err) {
    console.error("[freefire-lookup] supabase cache write error:", err?.message || err);
    return false;
  }
}

function jsonResponse(body, status = 200, cacheControl = "no-store") {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function GET(request) {
  const startedAt = performance.now();
  let outcome = "not_found";
  let provider = "none";

  try {
    const { searchParams } = new URL(request.url);
    const rawUid = (searchParams.get("uid") || searchParams.get("id") || "").trim();
    const rawRegion = (searchParams.get("region") || "US").trim().toUpperCase();
    const region = ALLOWED_REGIONS.has(rawRegion) ? rawRegion : "US";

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

    // Lancer le cache partagé Supabase ET toutes les passerelles en ligne EN PARALLÈLE (max ~6s)
    const cachePromise = lookupFromSupabaseCache(rawUid);

    const liveTasks = [];
    const customApiKey = (process.env.FREEFIRE_API_KEY || "").trim();
    const customApiUrl = (process.env.FREEFIRE_API_URL || (customApiKey ? DEFAULT_HL_API_URL : "")).trim();

    if (customApiUrl) {
      // Pour les joueurs Haïti/Amériques, essayer automatiquement la région choisie + régions Amériques en parallèle
      const regionsToTry =
        region === "US"
          ? ["US", "NA", "SAC", "BR"]
          : Array.from(new Set([region, "US", "NA"]));
      regionsToTry.forEach((reg) => {
        liveTasks.push(
          lookupFromCustomEnv(customApiUrl, customApiKey, rawUid, reg, "custom")
        );
      });
    }
    liveTasks.push(lookupFromIsan(rawUid));
    if (process.env.FREEFIRE_FALLBACK_URL) {
      liveTasks.push(
        lookupFromCustomEnv(
          process.env.FREEFIRE_FALLBACK_URL,
          process.env.FREEFIRE_FALLBACK_KEY,
          rawUid,
          region,
          "fallback"
        )
      );
    }

    const liveResult = await Promise.any(liveTasks).catch(() => null);
    const cachedResult = await cachePromise;

    const chosen = liveResult || cachedResult;

    if (chosen && chosen.nickname) {
      outcome = "found";
      provider = chosen.provider;
      metric("freefire.lookup", 1, { outcome, provider });

      // Si trouvé via une passerelle en direct, mémoriser dans Supabase en arrière-plan
      if (liveResult) {
        waitUntil(
          persistProfileToSupabase({
            uid: rawUid,
            nickname: liveResult.nickname,
            region: liveResult.region || region,
            level: liveResult.level,
            source: liveResult.provider,
            verified: true,
          })
        );
      }

      return jsonResponse(
        {
          ok: true,
          found: true,
          uid: rawUid,
          nickname: chosen.nickname,
          region: chosen.region || null,
          level: chosen.level,
          source: chosen.provider,
          verified: Boolean(chosen.verified),
          elapsedMs: Math.round(performance.now() - startedAt),
        },
        200,
        liveResult
          ? "public, s-maxage=300, stale-while-revalidate=600"
          : "public, s-maxage=60, stale-while-revalidate=120"
      );
    }

    outcome = "not_found";
    metric("freefire.lookup", 1, { outcome, provider });
    return jsonResponse(
      {
        ok: true,
        found: false,
        uid: rawUid,
        nickname: null,
        region: null,
        level: null,
        reason: "not_found_or_unavailable",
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

export async function POST(request) {
  try {
    const body = await request.json().catch(() => null);
    const uid = String(body?.uid || "").trim();
    const nickname = cleanNickname(body?.nickname || "");
    const rawRegion = String(body?.region || "US").trim().toUpperCase();
    const region = ALLOWED_REGIONS.has(rawRegion) ? rawRegion : "US";

    if (!UID_REGEX.test(uid) || !nickname) {
      return jsonResponse({ ok: false, error: "UID ou pseudo invalide." }, 400);
    }

    const saved = await persistProfileToSupabase({
      uid,
      nickname,
      region,
      level: null,
      source: "manual",
      verified: false,
    });

    return jsonResponse({ ok: true, saved, uid, nickname }, 200);
  } catch (err) {
    console.error("[freefire-lookup] POST error:", err?.message || err);
    return jsonResponse({ ok: false, error: "Impossible d’enregistrer le pseudo." }, 500);
  }
}
