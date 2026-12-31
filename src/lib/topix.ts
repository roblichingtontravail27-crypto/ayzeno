/**
 * AYZENO — Helper serveur Topix Reseller API (https://api.topix.one)
 * Les clés TOPIX_API_KEY et TOPIX_WEBHOOK_SECRET restent STRICTEMENT côté serveur.
 */
import crypto from "crypto";
import https from "https";
import { SocksProxyAgent } from "socks-proxy-agent";

const TOPIX_TIMEOUT_MS = 18000;

export interface TopixConfig {
  configured: boolean;
  webhookConfigured: boolean;
  proxyConfigured: boolean;
  apiKey: string;
  webhookSecret: string;
  socksProxyUrl: string;
  baseUrl: string;
  origin: string;
}

export function getTopixConfig(): TopixConfig {
  const apiKey = (process.env.TOPIX_API_KEY || "").trim();
  const webhookSecret = (process.env.TOPIX_WEBHOOK_SECRET || "").trim();
  const rawSocks = (process.env.FIXIE_SOCKS_HOST || process.env.TOPIX_SOCKS_PROXY || "").trim();
  const socksProxyUrl = rawSocks
    ? rawSocks.includes("://")
      ? rawSocks
      : `socks5h://${rawSocks}`
    : "";
  const baseUrl = (process.env.TOPIX_BASE_URL || "https://api.topix.one")
    .trim()
    .replace(/\/+$/, "");
  const origin = (process.env.TOPIX_ORIGIN || "https://ayzeno.vercel.app")
    .trim()
    .replace(/\/+$/, "");

  return {
    configured: Boolean(apiKey),
    webhookConfigured: Boolean(webhookSecret),
    proxyConfigured: Boolean(socksProxyUrl),
    apiKey,
    webhookSecret,
    socksProxyUrl,
    baseUrl,
    origin,
  };
}

function buildSupabaseServiceHeaders(serviceKey: string, extra: Record<string, string> = {}) {
  const headers: Record<string, string> = { apikey: serviceKey, ...extra };
  if (!serviceKey.startsWith("sb_")) {
    headers.Authorization = `Bearer ${serviceKey}`;
  }
  return headers;
}

function getSupabaseServiceEnv() {
  const url = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
  return { url, serviceKey };
}

function postHttpsViaSocksProxy(
  targetUrl: string,
  socksProxyUrl: string,
  headers: Record<string, string>,
  bodyStr: string
): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    const parsed = new URL(targetUrl);
    const agent = new SocksProxyAgent(socksProxyUrl);

    const req = https.request(
      {
        protocol: parsed.protocol,
        hostname: parsed.hostname,
        port: parsed.port ? Number(parsed.port) : 443,
        path: `${parsed.pathname}${parsed.search}`,
        method: "POST",
        headers: {
          ...headers,
          "Content-Length": String(Buffer.byteLength(bodyStr, "utf8")),
        },
        agent,
        timeout: TOPIX_TIMEOUT_MS,
      },
      (res) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer | string) => {
          chunks.push(typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk);
        });
        res.on("end", () => {
          resolve({
            status: res.statusCode || 500,
            text: Buffer.concat(chunks).toString("utf8"),
          });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error("Délai dépassé sur le proxy Fixie (Topix)."));
    });
    req.on("error", (err) => reject(err));
    req.write(bodyStr);
    req.end();
  });
}

async function postTopixJson(
  cfg: TopixConfig,
  endpointPath: string,
  payload: Record<string, unknown>
) {
  const targetUrl = `${cfg.baseUrl}${endpointPath}`;
  const bodyStr = JSON.stringify({ api_key: cfg.apiKey, ...payload });
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
    Origin: cfg.origin,
    "User-Agent": "AYZENO-Server/3.0 (+https://ayzeno.vercel.app)",
  };

  let status = 500;
  let text = "";

  if (cfg.socksProxyUrl) {
    const proxied = await postHttpsViaSocksProxy(targetUrl, cfg.socksProxyUrl, headers, bodyStr);
    status = proxied.status;
    text = proxied.text;
  } else {
    const response = await fetch(targetUrl, {
      method: "POST",
      headers,
      body: bodyStr,
      signal: AbortSignal.timeout(TOPIX_TIMEOUT_MS),
    });
    status = response.status;
    text = await response.text().catch(() => "");
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : null;
  } catch {
    data = null;
  }

  return { ok: status >= 200 && status < 300, status, data, rawText: text.slice(0, 300) };
}

export async function fetchTopixBalance() {
  const cfg = getTopixConfig();
  if (!cfg.configured) {
    return { ok: false, configured: false, error: "TOPIX_API_KEY non configurée." };
  }
  try {
    const res = await postTopixJson(cfg, "/topix_api_balance", {});
    if (!res.ok) {
      const detail = String(res.data?.message || res.data?.error || "").trim();
      return {
        ok: false,
        configured: true,
        proxyConfigured: cfg.proxyConfigured,
        httpStatus: res.status,
        error:
          res.status === 403
            ? `Accès refusé (HTTP 403) par Topix${detail ? ` — ${detail}` : ""}. Ajoute https://ayzeno.vercel.app + les 2 IP Fixie dans Topix Config puis clique Save config.`
            : detail || `Topix HTTP ${res.status}`,
      };
    }
    return {
      ok: true,
      configured: true,
      proxyConfigured: cfg.proxyConfigured,
      balance: Number(res.data?.balance ?? 0),
      currency: String(res.data?.currency || "USD"),
      username: String(res.data?.username || ""),
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      proxyConfigured: cfg.proxyConfigured,
      error: err instanceof Error ? err.message : "Erreur réseau Topix.",
    };
  }
}

export async function fetchTopixCatalog(gameCode?: string) {
  const cfg = getTopixConfig();
  if (!cfg.configured) {
    return { ok: false, error: "TOPIX_API_KEY non configurée." };
  }
  if (gameCode) {
    return postTopixJson(cfg, "/topix_api_denominations", { game: gameCode });
  }
  return postTopixJson(cfg, "/topix_games_data", {});
}

/**
 * Associe un slug/nom de jeu AYZENO au code Topix exact pour /checkid.
 */
export function mapAyzenoGameToTopixCheckCode(
  gameSlugOrName?: string | null,
  region?: string | null
): string | null {
  const norm = String(gameSlugOrName || "").trim().toLowerCase();
  const reg = String(region || "AUTO").trim().toUpperCase();

  if (norm.includes("free") || norm === "ff") {
    const ffMap: Record<string, string> = {
      EU: "freefire_eu",
      BR: "freefire_br",
      SG: "freefire_sg",
      ME: "freefire_me",
      ID: "freefire_id",
      BD: "freefire_bd",
      TH: "freefire_th",
      VN: "freefire_vn",
      TW: "freefire_tw",
      CIS: "freefire_global",
    };
    return ffMap[reg] || (process.env.TOPIX_FREEFIRE_GAME || "freefire_latam").trim();
  }
  if (norm.includes("pubg")) return "pubgm";
  if (norm.includes("blood")) return "bloodstrike";
  if (norm.includes("roblox")) return "robux_viaid";
  if (norm.includes("call of duty") || norm.includes("call-of-duty") || norm === "cod") {
    return "codm_sgmy";
  }
  return null;
}

export interface TopixCheckIdResult {
  ok: boolean;
  found: boolean;
  nickname: string | null;
  region: string | null;
  game: string;
  message?: string;
}

/**
 * Interroge POST https://api.topix.one/checkid via le proxy Fixie pour récupérer le pseudo officiel du compte.
 */
export async function checkTopixPlayerId(
  gameCode: string,
  userid: string,
  serverid?: string | null
): Promise<TopixCheckIdResult> {
  const cfg = getTopixConfig();
  if (!cfg.configured) {
    return { ok: false, found: false, nickname: null, region: null, game: gameCode, message: "topix_not_configured" };
  }

  const payload: Record<string, unknown> = {
    game: gameCode,
    userid: userid.trim(),
  };
  if (serverid && serverid.trim()) {
    payload.serverid = serverid.trim();
  }

  try {
    const res = await postTopixJson(cfg, "/checkid", payload);
    const data = res.data || {};
    const code = String(data.code || res.status || "");
    const rawName =
      data.username ||
      data.nickname ||
      data.charname ||
      data.name ||
      data.ign ||
      "";
    const nickname =
      typeof rawName === "string"
        ? rawName.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 64)
        : "";
    const regionRaw = typeof data.region === "string" ? data.region.trim().toUpperCase().slice(0, 12) : null;

    if (res.ok && code === "200" && nickname) {
      return {
        ok: true,
        found: true,
        nickname,
        region: regionRaw || null,
        game: gameCode,
        message: String(data.message || "User ID is valid"),
      };
    }

    return {
      ok: true,
      found: false,
      nickname: null,
      region: regionRaw || null,
      game: gameCode,
      message: String(data.message || data.error || `HTTP ${res.status}`),
    };
  } catch (err) {
    return {
      ok: false,
      found: false,
      nickname: null,
      region: null,
      game: gameCode,
      message: err instanceof Error ? err.message : "topix_network_error",
    };
  }
}

/**
 * Résout le couple (game, denom) Topix à partir du jeu et du libellé/pack AYZENO.
 */
export function resolveTopixProduct(
  gameName?: string | null,
  packageLabel?: string | null,
  explicitPackId?: string | null
): { game: string; denom: string } | null {
  const normGame = String(gameName || "").trim().toLowerCase();
  const normPkg = String(packageLabel || "").replace(/\s+/g, "").toLowerCase();
  const normPack = String(explicitPackId || "").trim().toLowerCase();

  // Free Fire LATAM (Haïti / Amériques : 110, 341, 572, 1166, 2398, 6160)
  if (normGame.includes("free fire") || normPack.startsWith("ff-")) {
    const ffGame = (process.env.TOPIX_FREEFIRE_GAME || "freefire_latam").trim();
    const packMap: Record<string, string> = {
      "ff-110": "110",
      "ff-341": "341",
      "ff-572": "572",
      "ff-1166": "1166",
      "ff-2398": "2398",
      "ff-6160": "6160",
    };
    if (normPack && packMap[normPack]) {
      return { game: ffGame, denom: packMap[normPack] };
    }
    const m = normPkg.match(/^(\d+)(?:diamant|dyaman)/);
    if (m) return { game: ffGame, denom: m[1] };
    return null;
  }

  // PUBG Mobile (code officiel Topix : pubgm — UC + Offres spéciales)
  if (normGame.includes("pubg") || normPack.startsWith("pubg-")) {
    const pubgSpecialMap: Record<string, string> = {
      "pubg-60": "60",
      "pubg-325": "325",
      "pubg-660": "660",
      "pubg-1800": "1800",
      "pubg-3850": "3850",
      "pubg-prime-1w": "Prime (1 Week)",
      "pubg-weekly-1": "Weekly Deal Pack 1",
      "pubg-prime-1m": "Prime (1 Month)",
      "pubg-prime-plus-1m": "Prime Plus (1 Month)",
      "pubg-weekly-2": "Weekly Deal Pack 2",
      "pubg-prime-6m": "Prime (6 Months)",
      "pubg-ep-50": "Elite Pass LV1-50",
      "pubg-ep-100": "Elite Pass LV1-100",
      "pubg-ep-plus-100": "Elite Pass Plus LV1-100",
      "pubg-first-purchase": "First Purchase Pack",
      "pubg-weekly-mythic": "Weekly Mythic Emblem Value Pack",
      "pubg-mythic-emblem": "Mythic Emblem Pack",
    };
    if (normPack && pubgSpecialMap[normPack]) {
      return { game: "pubgm", denom: pubgSpecialMap[normPack] };
    }
    const rawPkg = String(packageLabel || "");
    const knownTitles = Object.values(pubgSpecialMap).filter((v) => !/^\d+$/.test(v));
    for (const title of knownTitles) {
      if (rawPkg.toLowerCase().includes(title.toLowerCase())) {
        return { game: "pubgm", denom: title };
      }
    }
    const m = normPack.match(/^pubg-(\d+)$/) || normPkg.match(/^(\d+)uc/);
    if (m) return { game: "pubgm", denom: m[1] };
  }

  // BloodStrike (code officiel Topix : bloodstrike — Golds + Pass)
  if (normGame.includes("blood") || normPack.startsWith("bs-")) {
    const bsMap: Record<string, string> = {
      "bs-51": "51",
      "bs-105": "105",
      "bs-320": "320",
      "bs-540": "540",
      "bs-1100": "1100",
      "bs-2260": "2260",
      "bs-5800": "5800",
      "bs-pass-elite": "Strike Pass Elite",
      "bs-pass-premium": "Strike Pass Premium",
      "bs-level-up": "Level Up Pass",
    };
    if (normPack && bsMap[normPack]) {
      return { game: "bloodstrike", denom: bsMap[normPack] };
    }
    const rawPkg = String(packageLabel || "").toLowerCase();
    for (const label of ["Strike Pass Elite", "Strike Pass Premium", "Level Up Pass"]) {
      if (rawPkg.includes(label.toLowerCase())) {
        return { game: "bloodstrike", denom: label };
      }
    }
    const m = normPack.match(/^bs-(\d+)$/) || normPkg.match(/^(\d+)gold/);
    if (m) return { game: "bloodstrike", denom: m[1] };
  }

  // Roblox via ID (dénominations directes Topix robux_viaid : 100..1000, 2000, 5000)
  if (normGame.includes("roblox") || normPack.startsWith("rb-")) {
    const m = normPack.match(/^rb-(\d+)$/) || normPkg.match(/^(\d+)robux/);
    const supported = new Set([
      "100",
      "200",
      "300",
      "400",
      "500",
      "600",
      "700",
      "800",
      "900",
      "1000",
      "2000",
      "5000",
    ]);
    if (m && supported.has(m[1])) return { game: "robux_viaid", denom: m[1] };
    return null;
  }

  // Call of Duty Mobile Garena (code officiel Topix : codm_sgmy)
  if (normGame.includes("call of duty") || normPack.startsWith("cod-")) {
    const m = normPack.match(/^cod-(\d+)$/) || normPkg.match(/^(\d+)cp/);
    if (m) return { game: "codm_sgmy", denom: m[1] };
  }

  return null;
}

/**
 * Déclenche la livraison automatique Topix pour une commande déjà PAYÉE dans Supabase.
 * Strictement idempotent : ne soumet jamais deux fois si topix_order_id existe déjà.
 */
export async function fulfillPaidOrderViaTopix(reference: string, explicitPackId?: string | null) {
  const cfg = getTopixConfig();
  const sb = getSupabaseServiceEnv();

  if (!cfg.configured) {
    return { ok: false, skipped: true, reason: "topix_not_configured" };
  }
  if (!sb.url || !sb.serviceKey) {
    return { ok: false, skipped: true, reason: "supabase_service_key_missing" };
  }

  // 1) Lire la commande dans Supabase
  const lookupRes = await fetch(
    `${sb.url}/rest/v1/ayzeno_requests?reference=eq.${encodeURIComponent(reference)}&select=id,reference,service_type,game,package_label,player_id,payment_status,status,topix_order_id,topix_status&limit=1`,
    {
      method: "GET",
      headers: buildSupabaseServiceHeaders(sb.serviceKey, { Accept: "application/json" }),
      signal: AbortSignal.timeout(6000),
    }
  );
  if (!lookupRes.ok) {
    return { ok: false, reason: `supabase_lookup_${lookupRes.status}` };
  }

  const rows = await lookupRes.json().catch(() => []);
  const order = Array.isArray(rows) ? rows[0] : null;
  if (!order) return { ok: false, reason: "order_not_found" };
  if (order.service_type !== "gaming_topup") {
    return { ok: true, skipped: true, reason: "not_gaming_topup" };
  }
  if (order.payment_status !== "paye") {
    return { ok: false, reason: "order_not_paid" };
  }
  if (order.topix_order_id) {
    return {
      ok: true,
      alreadySubmitted: true,
      topixOrderId: order.topix_order_id as string,
      topixStatus: order.topix_status as string,
    };
  }

  const mapped = resolveTopixProduct(order.game, order.package_label, explicitPackId);
  if (!mapped || !order.player_id) {
    await patchTopixOrderState(sb, reference, {
      topix_status: "manual_required",
      topix_error: `Mapping Topix non configuré pour ${order.game || "ce jeu"} (${order.package_label || ""}).`,
    });
    return { ok: false, skipped: true, reason: "unmapped_product" };
  }

  // 2) Appeler Topix topix_reseller_topup_api
  try {
    const topixRes = await postTopixJson(cfg, "/topix_reseller_topup_api", {
      game: mapped.game,
      userid: String(order.player_id).trim(),
      denom: mapped.denom,
      reference,
    });

    const body = topixRes.data || {};
    const topixOrderId = String(body.order_id || body.orderId || body.id || "").trim() || null;
    const rawStatus = String(body.order_status || body.status || "").trim().toLowerCase();
    const isSuccess =
      topixRes.ok &&
      (rawStatus === "successful" ||
        rawStatus === "success" ||
        rawStatus === "completed" ||
        rawStatus === "pending" ||
        rawStatus === "processing" ||
        Boolean(topixOrderId));

    if (!isSuccess) {
      const errText =
        topixRes.status === 403
          ? "Topix HTTP 403 : autorise https://ayzeno.vercel.app dans Topix Config."
          : String(body.message || body.error || topixRes.rawText || `Topix HTTP ${topixRes.status}`).slice(
              0,
              240
            );

      await patchTopixOrderState(sb, reference, {
        topix_game: mapped.game,
        topix_denom: mapped.denom,
        topix_status: "error",
        topix_error: errText,
      });
      return { ok: false, reason: "topix_rejected", error: errText };
    }

    const deliveredNow =
      rawStatus === "successful" || rawStatus === "success" || rawStatus === "completed";

    await patchTopixOrderState(sb, reference, {
      topix_order_id: topixOrderId,
      topix_game: mapped.game,
      topix_denom: mapped.denom,
      topix_status: deliveredNow ? "successful" : rawStatus || "pending",
      topix_error: null,
      status: deliveredNow ? "terminee" : "en_cours",
    });

    return {
      ok: true,
      topixOrderId,
      topixStatus: deliveredNow ? "successful" : rawStatus || "pending",
      deliveredNow,
    };
  } catch (err) {
    const errText = err instanceof Error ? err.message : "Erreur réseau Topix";
    await patchTopixOrderState(sb, reference, {
      topix_game: mapped.game,
      topix_denom: mapped.denom,
      topix_status: "error",
      topix_error: errText.slice(0, 240),
    });
    return { ok: false, reason: "network_error", error: errText };
  }
}

export async function patchTopixOrderState(
  sb: { url: string; serviceKey: string },
  reference: string,
  fields: Record<string, unknown>
) {
  if (!sb.url || !sb.serviceKey || !reference) return false;
  const res = await fetch(
    `${sb.url}/rest/v1/ayzeno_requests?reference=eq.${encodeURIComponent(reference)}`,
    {
      method: "PATCH",
      headers: buildSupabaseServiceHeaders(sb.serviceKey, {
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      }),
      body: JSON.stringify(fields),
      signal: AbortSignal.timeout(6000),
    }
  ).catch(() => null);
  return Boolean(res && res.ok);
}

/**
 * Vérifie la signature webhook Topix :
 * 1) Header `X-Topix-Signature: t=<ts>,v1=<hex>` -> HMAC-SHA256(secret, `${t}.${rawBody}`) (tolérance 5 min)
 * 2) Ou signature directe HMAC-SHA256 hex/base64 si envoyée dans un header alternatif
 */
export function verifyTopixWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecret: string
): boolean {
  if (!signatureHeader || !webhookSecret) return false;

  const trimmed = signatureHeader.trim();

  // Format recommandé Topix : t=<unix_timestamp>,v1=<hex_hmac>
  if (trimmed.includes("t=") && trimmed.includes("v1=")) {
    const parts = Object.fromEntries(
      trimmed
        .split(",")
        .map((kv) => kv.trim().split("="))
        .filter((pair) => pair.length === 2)
    );
    const ts = parts.t;
    const v1 = parts.v1;
    if (!ts || !v1) return false;

    const tsNum = Number(ts);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) {
      return false;
    }

    const expectedHex = crypto
      .createHmac("sha256", webhookSecret)
      .update(`${ts}.${rawBody}`, "utf8")
      .digest("hex");

    const sigBuf = Buffer.from(v1, "utf8");
    const expBuf = Buffer.from(expectedHex, "utf8");
    return sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
  }

  // Fallback signature hex simple sur rawBody
  const directHex = crypto
    .createHmac("sha256", webhookSecret)
    .update(rawBody, "utf8")
    .digest("hex");
  const a = Buffer.from(trimmed, "utf8");
  const b = Buffer.from(directHex, "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
