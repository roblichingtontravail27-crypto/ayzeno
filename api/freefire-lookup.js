import { metric } from "@vercel/functions";

const UID_REGEX = /^[0-9]{6,14}$/;
const ALLOWED_REGIONS = new Set(["NA", "US", "SAC", "BR", "IND", "SG", "ME", "EU", "ID", "TH", "VN"]);
const UPSTREAM_TIMEOUT_MS = 4500;
const USER_AGENT = "AYZENO-Store/2.0 (+https://ayzeno.vercel.app)";

function cleanNickname(raw) {
  if (typeof raw !== "string") return "";
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 64);
  return cleaned;
}

function extractProfile(payload, defaultRegion) {
  if (!payload || typeof payload !== "object") return null;

  const basic = payload.basicInfo || payload.basic_info || payload.data || payload.account || payload;
  const candidateName =
    cleanNickname(basic?.nickname) ||
    cleanNickname(basic?.name) ||
    cleanNickname(basic?.username) ||
    cleanNickname(basic?.ign) ||
    cleanNickname(payload.nickname) ||
    cleanNickname(payload.name) ||
    cleanNickname(payload.username);

  if (!candidateName) return null;

  const regionRaw =
    basic?.region ||
    payload.region ||
    payload.server ||
    defaultRegion ||
    "";
  const levelRaw = basic?.level ?? payload.level ?? null;
  const level = Number.isFinite(Number(levelRaw)) && Number(levelRaw) > 0 ? Number(levelRaw) : null;

  return {
    nickname: candidateName,
    region: typeof regionRaw === "string" ? regionRaw.trim().toUpperCase().slice(0, 12) : "",
    level,
  };
}

async function fetchJsonWithTimeout(url, extraHeaders = {}) {
  const response = await fetch(url, {
    method: "GET",
    headers: {
      Accept: "application/json",
      "User-Agent": USER_AGENT,
      ...extraHeaders,
    },
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
  });

  if (!response.ok) {
    return null;
  }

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
  if (!envUrl) return null;
  try {
    const url = buildCustomUrl(envUrl.trim(), uid, region);
    const headers = envKey ? { "x-api-key": envKey.trim() } : {};
    const data = await fetchJsonWithTimeout(url, headers);
    const profile = extractProfile(data, region);
    if (!profile) return null;
    return { ...profile, provider: providerName };
  } catch (err) {
    console.error(`[freefire-lookup] ${providerName} provider error:`, err?.message || err);
    return null;
  }
}

async function lookupFromIsan(uid) {
  try {
    const url = `https://api.isan.eu.org/nickname/ff?id=${encodeURIComponent(uid)}`;
    const data = await fetchJsonWithTimeout(url);
    if (!data || data.success === false) return null;
    const profile = extractProfile(data, "");
    if (!profile) return null;
    return { ...profile, provider: "isan" };
  } catch (err) {
    console.error("[freefire-lookup] isan provider error:", err?.message || err);
    return null;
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

    // 1) Fournisseur dédié configurable via variables d'environnement Vercel (optionnel)
    let result = await lookupFromCustomEnv(
      process.env.FREEFIRE_API_URL,
      process.env.FREEFIRE_API_KEY,
      rawUid,
      region,
      "custom"
    );

    // 2) Passerelle publique Free Fire vérifiée (api.isan.eu.org)
    if (!result) {
      result = await lookupFromIsan(rawUid);
    }

    // 3) Fournisseur de secours configurable (optionnel)
    if (!result && process.env.FREEFIRE_FALLBACK_URL) {
      result = await lookupFromCustomEnv(
        process.env.FREEFIRE_FALLBACK_URL,
        process.env.FREEFIRE_FALLBACK_KEY,
        rawUid,
        region,
        "fallback"
      );
    }

    if (result && result.nickname) {
      outcome = "found";
      provider = result.provider;
      metric("freefire.lookup", 1, { outcome, provider });
      return jsonResponse(
        {
          ok: true,
          found: true,
          uid: rawUid,
          nickname: result.nickname,
          region: result.region || null,
          level: result.level,
          source: result.provider,
        },
        200,
        "public, s-maxage=300, stale-while-revalidate=600"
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
