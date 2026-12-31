import { metric } from "@vercel/functions";
import { checkTopixPlayerId, mapAyzenoGameToTopixCheckCode } from "@/lib/topix";
import { GET as freeFireLookupGet } from "@/app/api/freefire-lookup/route";
import { checkRateLimit, getClientIp, rateLimitResponse } from "@/lib/rateLimit";

function jsonResp(body: unknown, status = 200, cacheControl = "no-store") {
  return Response.json(body, {
    status,
    headers: {
      "Cache-Control": cacheControl,
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/**
 * Vérification universelle de pseudo joueur via Topix /checkid :
 * - Free Fire : délègue à /api/freefire-lookup (cache Supabase + Topix /checkid + fallbacks)
 * - PUBG Mobile, BloodStrike, Roblox, Call of Duty : appelle Topix /checkid en direct via Fixie
 */
export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rl = checkRateLimit(`player-lookup:${ip}`, 30, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const startedAt = performance.now();
  const { searchParams } = new URL(request.url);
  const game = (searchParams.get("game") || "free-fire").trim().toLowerCase();
  const uid = (searchParams.get("uid") || searchParams.get("id") || "").trim();
  const region = (searchParams.get("region") || "AUTO").trim().toUpperCase();
  const serverid = (searchParams.get("serverid") || "").trim() || null;

  if (!uid || uid.length < 3 || uid.length > 48) {
    return jsonResp(
      { ok: false, found: false, uid, error: "Identifiant joueur invalide." },
      400
    );
  }

  // Pour Free Fire, utiliser le moteur complet (Cache Supabase + Topix /checkid + fallbacks)
  if (game.includes("free") || game === "ff") {
    return freeFireLookupGet(request);
  }

  const topixGame = mapAyzenoGameToTopixCheckCode(game, region);
  if (!topixGame) {
    return jsonResp({
      ok: true,
      found: false,
      supported: false,
      uid,
      nickname: null,
      region: null,
      source: "manual",
      elapsedMs: Math.round(performance.now() - startedAt),
    });
  }

  const res = await checkTopixPlayerId(topixGame, uid, serverid);
  const outcome = res.found ? "found" : res.ok ? "not_found" : "error";
  metric("player.lookup", 1, { outcome, game: topixGame, provider: "topix" });

  if (res.found && res.nickname) {
    return jsonResp(
      {
        ok: true,
        found: true,
        supported: true,
        uid,
        nickname: res.nickname,
        region: res.region,
        source: "topix",
        verified: true,
        elapsedMs: Math.round(performance.now() - startedAt),
      },
      200,
      "public, s-maxage=300, stale-while-revalidate=600"
    );
  }

  return jsonResp({
    ok: true,
    found: false,
    supported: true,
    uid,
    nickname: null,
    region: res.region,
    source: "topix",
    message: res.message || "Compte non trouvé",
    elapsedMs: Math.round(performance.now() - startedAt),
  });
}
