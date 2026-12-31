import { metric } from "@vercel/functions";
import { jsonNoStore } from "@/lib/moncash";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const ALLOWED_VIDEO_MIMES = new Set(["video/mp4", "video/webm", "video/quicktime"]);
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 Mo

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

function sanitizeSafeUrl(raw: string | null | undefined, allowRelative = false): string | null {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return null;
  if (allowRelative && trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed.slice(0, 300);
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol === "https:" || u.protocol === "http:") {
      return u.toString().slice(0, 600);
    }
  } catch {
    return null;
  }
  return null;
}

async function verifyAdmin(request: Request, sb: ReturnType<typeof getSbEnv>) {
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : "";
  if (!token) return { ok: false as const, status: 401, error: "Jeton manquant." };

  const userRes = await fetch(`${sb.url}/auth/v1/user`, {
    headers: { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
    signal: AbortSignal.timeout(6000),
  });
  if (!userRes.ok) return { ok: false as const, status: 401, error: "Session expirée." };
  const user = await userRes.json().catch(() => null);
  if (!user?.id) return { ok: false as const, status: 401, error: "Utilisateur inconnu." };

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

  return { ok: true as const, token };
}

export async function GET(request: Request) {
  const sb = getSbEnv();
  const { searchParams } = new URL(request.url);
  const wantAll = searchParams.get("all") === "1";

  try {
    if (wantAll) {
      const auth = await verifyAdmin(request, sb);
      if (!auth.ok) return jsonNoStore({ ok: false, error: auth.error }, auth.status);

      const res = await fetch(
        `${sb.url}/rest/v1/ayzeno_promotions?select=id,title,description,media_type,media_url,storage_path,link_url,duration_seconds,is_active,sort_order,created_at&order=sort_order.asc,created_at.desc`,
        {
          headers: sb.serviceKey
            ? buildServiceHeaders(sb.serviceKey, { Accept: "application/json" })
            : { apikey: sb.anonKey, Authorization: `Bearer ${auth.token}`, Accept: "application/json" },
          signal: AbortSignal.timeout(6000),
        }
      );
      const rows = await res.json().catch(() => []);
      return jsonNoStore({ ok: true, promotions: Array.isArray(rows) ? rows : [] });
    }

    // Lecture publique : uniquement les publicités actives
    const res = await fetch(
      `${sb.url}/rest/v1/ayzeno_promotions?is_active=eq.true&select=id,title,description,media_type,media_url,link_url,duration_seconds,sort_order,created_at&order=sort_order.asc,created_at.desc&limit=12`,
      {
        headers: { apikey: sb.anonKey, Accept: "application/json" },
        signal: AbortSignal.timeout(6000),
      }
    );
    const rows = await res.json().catch(() => []);
    return Response.json(
      { ok: true, promotions: Array.isArray(rows) ? rows : [] },
      {
        status: 200,
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
          "X-Content-Type-Options": "nosniff",
        },
      }
    );
  } catch {
    return jsonNoStore({ ok: false, promotions: [], error: "Erreur chargement promotions." }, 500);
  }
}

export async function POST(request: Request) {
  const sb = getSbEnv();
  const auth = await verifyAdmin(request, sb);
  if (!auth.ok) return jsonNoStore({ ok: false, error: auth.error }, auth.status);
  if (!sb.serviceKey) {
    return jsonNoStore({ ok: false, error: "SUPABASE_SERVICE_ROLE_KEY manquant." }, 503);
  }

  try {
    const contentType = request.headers.get("content-type") || "";
    let title = "";
    let description: string | null = null;
    let mediaType: "image" | "video" = "image";
    let mediaUrl: string | null = null;
    let storagePath: string | null = null;
    let linkUrl: string | null = null;
    let durationSeconds = 15;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      title = String(form.get("title") || "").trim().slice(0, 100);
      const descRaw = String(form.get("description") || "").trim().slice(0, 220);
      description = descRaw || null;
      linkUrl = sanitizeSafeUrl(String(form.get("linkUrl") || ""), true);
      durationSeconds = Math.min(60, Math.max(3, Math.round(Number(form.get("durationSeconds") || 15))));

      const file = form.get("file");
      const externalUrl = sanitizeSafeUrl(String(form.get("mediaUrl") || ""), false);
      const requestedType = String(form.get("mediaType") || "").trim().toLowerCase();

      if (file && file instanceof File && file.size > 0) {
        if (file.size > MAX_UPLOAD_BYTES) {
          return jsonNoStore({ ok: false, error: "Fichier trop lourd (maximum 25 Mo)." }, 400);
        }
        const mime = (file.type || "").toLowerCase();
        if (ALLOWED_VIDEO_MIMES.has(mime)) {
          mediaType = "video";
        } else if (ALLOWED_IMAGE_MIMES.has(mime)) {
          mediaType = "image";
        } else {
          return jsonNoStore(
            { ok: false, error: "Format non supporté (images JPG/PNG/WEBP/GIF ou vidéos MP4/WEBM/MOV)." },
            400
          );
        }

        const extMap: Record<string, string> = {
          "image/jpeg": "jpg",
          "image/png": "png",
          "image/webp": "webp",
          "image/gif": "gif",
          "video/mp4": "mp4",
          "video/webm": "webm",
          "video/quicktime": "mov",
        };
        const ext = extMap[mime] || "bin";
        storagePath = `promo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const bytes = await file.arrayBuffer();

        const uploadRes = await fetch(
          `${sb.url}/storage/v1/object/ayzeno-promos/${encodeURIComponent(storagePath)}`,
          {
            method: "POST",
            headers: buildServiceHeaders(sb.serviceKey, {
              "Content-Type": mime,
              "x-upsert": "true",
            }),
            body: bytes,
            signal: AbortSignal.timeout(25000),
          }
        );

        if (!uploadRes.ok) {
          const errTxt = await uploadRes.text().catch(() => "");
          return jsonNoStore(
            { ok: false, error: `Échec upload média (${uploadRes.status}): ${errTxt.slice(0, 120)}` },
            502
          );
        }

        mediaUrl = `${sb.url}/storage/v1/object/public/ayzeno-promos/${storagePath}`;
      } else if (externalUrl) {
        mediaUrl = externalUrl;
        mediaType = requestedType === "video" || /\.(mp4|webm|mov)(\?|$)/i.test(externalUrl) ? "video" : "image";
      }
    } else {
      const body = await request.json().catch(() => null);
      if (!body || typeof body !== "object") {
        return jsonNoStore({ ok: false, error: "Requête JSON invalide." }, 400);
      }
      title = String(body.title || "").trim().slice(0, 100);
      const descRaw = String(body.description || "").trim().slice(0, 220);
      description = descRaw || null;
      mediaUrl = sanitizeSafeUrl(body.mediaUrl, false);
      mediaType = body.mediaType === "video" ? "video" : "image";
      linkUrl = sanitizeSafeUrl(body.linkUrl, true);
      durationSeconds = Math.min(60, Math.max(3, Math.round(Number(body.durationSeconds || 15))));
    }

    if (title.length < 2) {
      return jsonNoStore({ ok: false, error: "Indique un titre pour ta publicité (2 car. min.)." }, 400);
    }
    if (!mediaUrl) {
      return jsonNoStore({ ok: false, error: "Ajoute une photo/vidéo ou une URL média valide." }, 400);
    }

    const insertRes = await fetch(`${sb.url}/rest/v1/ayzeno_promotions`, {
      method: "POST",
      headers: buildServiceHeaders(sb.serviceKey, {
        "Content-Type": "application/json",
        Prefer: "return=representation",
      }),
      body: JSON.stringify({
        title,
        description,
        media_type: mediaType,
        media_url: mediaUrl,
        storage_path: storagePath,
        link_url: linkUrl,
        duration_seconds: durationSeconds,
        is_active: true,
      }),
      signal: AbortSignal.timeout(8000),
    });

    const created = await insertRes.json().catch(() => []);
    if (!insertRes.ok || !Array.isArray(created) || !created[0]) {
      return jsonNoStore({ ok: false, error: "Impossible d'enregistrer la publicité." }, 502);
    }

    metric("admin.promotions", 1, { action: "create", media_type: mediaType });
    return jsonNoStore({ ok: true, promotion: created[0] }, 201);
  } catch (err) {
    console.error("[admin-promotions] POST error:", err instanceof Error ? err.message : err);
    return jsonNoStore({ ok: false, error: "Erreur serveur lors de l'ajout." }, 500);
  }
}

export async function PATCH(request: Request) {
  const sb = getSbEnv();
  const auth = await verifyAdmin(request, sb);
  if (!auth.ok) return jsonNoStore({ ok: false, error: auth.error }, auth.status);
  if (!sb.serviceKey) return jsonNoStore({ ok: false, error: "Configuration serveur incomplète." }, 503);

  const body = await request.json().catch(() => null);
  const id = String(body?.id || "").trim();
  if (!UUID_REGEX.test(id)) {
    return jsonNoStore({ ok: false, error: "ID promotion invalide." }, 400);
  }

  const fields: Record<string, unknown> = {};
  if (typeof body.isActive === "boolean") fields.is_active = body.isActive;
  if (typeof body.durationSeconds === "number") {
    fields.duration_seconds = Math.min(60, Math.max(3, Math.round(body.durationSeconds)));
  }

  const res = await fetch(`${sb.url}/rest/v1/ayzeno_promotions?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: buildServiceHeaders(sb.serviceKey, {
      "Content-Type": "application/json",
      Prefer: "return=representation",
    }),
    body: JSON.stringify(fields),
    signal: AbortSignal.timeout(6000),
  });

  const rows = await res.json().catch(() => []);
  if (!res.ok) return jsonNoStore({ ok: false, error: "Mise à jour impossible." }, 502);
  metric("admin.promotions", 1, { action: "update", media_type: "any" });
  return jsonNoStore({ ok: true, promotion: Array.isArray(rows) ? rows[0] : null });
}

export async function DELETE(request: Request) {
  const sb = getSbEnv();
  const auth = await verifyAdmin(request, sb);
  if (!auth.ok) return jsonNoStore({ ok: false, error: auth.error }, auth.status);
  if (!sb.serviceKey) return jsonNoStore({ ok: false, error: "Configuration serveur incomplète." }, 503);

  const { searchParams } = new URL(request.url);
  const id = String(searchParams.get("id") || "").trim();
  if (!UUID_REGEX.test(id)) {
    return jsonNoStore({ ok: false, error: "ID promotion invalide." }, 400);
  }

  // Lire le storage_path avant suppression
  const lookup = await fetch(
    `${sb.url}/rest/v1/ayzeno_promotions?id=eq.${encodeURIComponent(id)}&select=id,storage_path&limit=1`,
    { headers: buildServiceHeaders(sb.serviceKey, { Accept: "application/json" }), signal: AbortSignal.timeout(5000) }
  );
  const found = await lookup.json().catch(() => []);
  const storagePath = Array.isArray(found) && found[0]?.storage_path ? String(found[0].storage_path) : null;

  const delRes = await fetch(`${sb.url}/rest/v1/ayzeno_promotions?id=eq.${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: buildServiceHeaders(sb.serviceKey, { Prefer: "return=minimal" }),
    signal: AbortSignal.timeout(6000),
  });
  if (!delRes.ok) return jsonNoStore({ ok: false, error: "Suppression impossible." }, 502);

  if (storagePath) {
    await fetch(`${sb.url}/storage/v1/object/ayzeno-promos/${encodeURIComponent(storagePath)}`, {
      method: "DELETE",
      headers: buildServiceHeaders(sb.serviceKey),
      signal: AbortSignal.timeout(5000),
    }).catch(() => {});
  }

  metric("admin.promotions", 1, { action: "delete", media_type: "any" });
  return jsonNoStore({ ok: true, id });
}
