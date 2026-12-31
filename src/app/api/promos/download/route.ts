import { metric } from "@vercel/functions";
import { jsonNoStore } from "@/lib/moncash";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_DOWNLOAD_BYTES = 26 * 1024 * 1024; // 26 Mo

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

function isSafeExternalUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:" && u.protocol !== "http:") return null;
    const host = u.hostname.toLowerCase();
    // Anti-SSRF : bloquer localhost et réseaux privés
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host === "::1" ||
      host.startsWith("[")
    ) {
      return null;
    }
    return u;
  } catch {
    return null;
  }
}

function slugifyTitle(title: string): string {
  const cleaned = title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned || "promo";
}

function guessExtension(contentType: string, mediaType: string, urlPath: string): string {
  const mime = contentType.toLowerCase().split(";")[0].trim();
  const mimeMap: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
  };
  if (mimeMap[mime]) return mimeMap[mime];
  const extMatch = urlPath.match(/\.([a-z0-9]{2,5})$/i);
  if (extMatch) return extMatch[1].toLowerCase();
  return mediaType === "video" ? "mp4" : "jpg";
}

export async function GET(request: Request) {
  const sb = getSbEnv();
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : "";
  if (!token) {
    return jsonNoStore({ ok: false, error: "Authentification requise." }, 401);
  }

  const { searchParams } = new URL(request.url);
  const id = (searchParams.get("id") || "").trim();
  if (!UUID_REGEX.test(id)) {
    return jsonNoStore({ ok: false, error: "ID publicité invalide." }, 400);
  }

  try {
    // 1) Vérifier que l'utilisateur est bien Revendeur actif ou Administrateur
    const userRes = await fetch(`${sb.url}/auth/v1/user`, {
      headers: { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    });
    if (!userRes.ok) {
      return jsonNoStore({ ok: false, error: "Session expirée." }, 401);
    }
    const user = await userRes.json().catch(() => null);
    if (!user?.id) return jsonNoStore({ ok: false, error: "Utilisateur invalide." }, 401);

    const rl = checkRateLimit(`promo-dl:${user.id}`, 20, 60_000);
    if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

    const profRes = await fetch(
      `${sb.url}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role,is_blocked&limit=1`,
      {
        headers: { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
        signal: AbortSignal.timeout(6000),
      }
    );
    const profiles = await profRes.json().catch(() => []);
    const prof = Array.isArray(profiles) ? profiles[0] : null;
    const role = String(prof?.role || "client").toLowerCase();

    if (prof?.is_blocked) {
      return jsonNoStore({ ok: false, error: "Compte suspendu." }, 403);
    }
    if (role !== "reseller" && role !== "admin") {
      return jsonNoStore(
        { ok: false, error: "Le téléchargement des publicités est réservé aux Revendeurs AYZENO." },
        403
      );
    }

    // 2) Récupérer la publicité
    const readHeaders = sb.serviceKey
      ? buildServiceHeaders(sb.serviceKey, { Accept: "application/json" })
      : { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" };

    const activeFilter = role === "admin" ? "" : "&is_active=eq.true";
    const promoRes = await fetch(
      `${sb.url}/rest/v1/ayzeno_promotions?id=eq.${encodeURIComponent(id)}${activeFilter}&select=id,title,media_type,media_url&limit=1`,
      { headers: readHeaders, signal: AbortSignal.timeout(6000) }
    );
    const promos = await promoRes.json().catch(() => []);
    const promo = Array.isArray(promos) ? promos[0] : null;
    if (!promo?.media_url) {
      return jsonNoStore({ ok: false, error: "Publicité introuvable." }, 404);
    }

    const safeUrl = isSafeExternalUrl(String(promo.media_url));
    if (!safeUrl) {
      return jsonNoStore({ ok: false, error: "URL média non autorisée." }, 400);
    }

    // 3) Télécharger le fichier côté serveur et le renvoyer en pièce jointe
    const mediaRes = await fetch(safeUrl.toString(), {
      redirect: "follow",
      signal: AbortSignal.timeout(25000),
    });
    if (!mediaRes.ok) {
      return jsonNoStore({ ok: false, error: "Impossible de récupérer le fichier média." }, 502);
    }

    const contentLength = Number(mediaRes.headers.get("content-length") || 0);
    if (contentLength > MAX_DOWNLOAD_BYTES) {
      return jsonNoStore({ ok: false, error: "Fichier trop volumineux." }, 413);
    }

    const bytes = await mediaRes.arrayBuffer();
    if (bytes.byteLength > MAX_DOWNLOAD_BYTES) {
      return jsonNoStore({ ok: false, error: "Fichier trop volumineux." }, 413);
    }

    const contentType =
      mediaRes.headers.get("content-type") ||
      (promo.media_type === "video" ? "video/mp4" : "image/jpeg");
    const ext = guessExtension(contentType, String(promo.media_type || "image"), safeUrl.pathname);
    const filename = `ayzeno-pub-${slugifyTitle(String(promo.title || "promo"))}.${ext}`;

    metric("promos.download", 1, {
      role,
      media_type: promo.media_type === "video" ? "video" : "image",
    });

    return new Response(bytes, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("[promos/download] error:", err instanceof Error ? err.message : err);
    return jsonNoStore({ ok: false, error: "Erreur lors du téléchargement." }, 500);
  }
}

