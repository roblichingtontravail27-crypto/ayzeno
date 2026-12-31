import { metric } from "@vercel/functions";
import { jsonNoStore } from "@/lib/moncash";
import { checkRateLimit, rateLimitResponse } from "@/lib/rateLimit";

const DEFAULT_SUPABASE_URL = "https://xcgysalckytvcgvnnwpy.supabase.co";
const DEFAULT_SUPABASE_ANON_KEY = "sb_publishable_GNDlk1eKKug2twKW8D7n1w_hxY_K1gn";
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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

interface CallerAuth {
  id: string;
  email: string | null;
  fullName: string | null;
  role: "client" | "reseller" | "admin";
  isBlocked: boolean;
  token: string;
}

async function authenticateCaller(
  request: Request,
  sb: ReturnType<typeof getSbEnv>
): Promise<{ ok: true; caller: CallerAuth } | { ok: false; status: number; error: string }> {
  const authHeader = request.headers.get("authorization") || "";
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const token = match ? match[1].trim() : "";
  if (!token) {
    return { ok: false, status: 401, error: "Connecte-toi pour utiliser le chat." };
  }

  const userRes = await fetch(`${sb.url}/auth/v1/user`, {
    headers: { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
    signal: AbortSignal.timeout(6000),
  });
  if (!userRes.ok) {
    return { ok: false, status: 401, error: "Session expirée. Reconnecte-toi." };
  }
  const user = await userRes.json().catch(() => null);
  if (!user?.id) {
    return { ok: false, status: 401, error: "Utilisateur introuvable." };
  }

  const profRes = await fetch(
    `${sb.url}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role,full_name,email,is_blocked&limit=1`,
    {
      headers: { apikey: sb.anonKey, Authorization: `Bearer ${token}`, Accept: "application/json" },
      signal: AbortSignal.timeout(6000),
    }
  );
  const profiles = await profRes.json().catch(() => []);
  const prof = Array.isArray(profiles) ? profiles[0] : null;
  const rawRole = String(prof?.role || "client").toLowerCase().trim();
  const role: "client" | "reseller" | "admin" =
    rawRole === "admin" ? "admin" : rawRole === "reseller" ? "reseller" : "client";

  if (prof?.is_blocked) {
    return { ok: false, status: 403, error: "Compte suspendu." };
  }

  return {
    ok: true,
    caller: {
      id: String(user.id),
      email: prof?.email || user.email || null,
      fullName: prof?.full_name || null,
      role,
      isBlocked: false,
      token,
    },
  };
}

interface ChatMessageRow {
  id: string;
  user_id: string;
  sender_id: string;
  sender_role: "client" | "reseller" | "admin";
  sender_name: string | null;
  message: string;
  read_by_admin: boolean;
  read_by_user: boolean;
  created_at: string;
}

export async function GET(request: Request) {
  const sb = getSbEnv();
  const auth = await authenticateCaller(request, sb);
  if (!auth.ok) {
    return jsonNoStore({ ok: false, error: auth.error }, auth.status);
  }
  const { caller } = auth;
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") || "";
  const targetUserId = (searchParams.get("userId") || "").trim();
  const markRead = searchParams.get("markRead") !== "0";

  const readHeaders = sb.serviceKey
    ? buildServiceHeaders(sb.serviceKey, { Accept: "application/json" })
    : { apikey: sb.anonKey, Authorization: `Bearer ${caller.token}`, Accept: "application/json" };

  try {
    // 1) Compteur léger de messages non lus (pour badge bouton flottant / onglet Admin)
    if (mode === "unread") {
      const query =
        caller.role === "admin"
          ? `${sb.url}/rest/v1/ayzeno_chat_messages?read_by_admin=eq.false&select=id&limit=100`
          : `${sb.url}/rest/v1/ayzeno_chat_messages?user_id=eq.${encodeURIComponent(caller.id)}&read_by_user=eq.false&select=id&limit=100`;

      const res = await fetch(query, {
        headers: readHeaders,
        signal: AbortSignal.timeout(6000),
      });
      const rows = await res.json().catch(() => []);
      return jsonNoStore({
        ok: true,
        unreadCount: Array.isArray(rows) ? rows.length : 0,
      });
    }

    // 2) Liste des conversations (Admin uniquement)
    if (mode === "threads") {
      if (caller.role !== "admin") {
        return jsonNoStore({ ok: false, error: "Réservé à l'administrateur." }, 403);
      }

      const res = await fetch(
        `${sb.url}/rest/v1/ayzeno_chat_messages?select=id,user_id,sender_role,sender_name,message,read_by_admin,created_at&order=created_at.desc&limit=500`,
        { headers: readHeaders, signal: AbortSignal.timeout(8000) }
      );
      const rows: ChatMessageRow[] = await res.json().catch(() => []);
      const list = Array.isArray(rows) ? rows : [];

      const map = new Map<
        string,
        {
          userId: string;
          lastMessage: string;
          lastAt: string;
          lastSenderRole: string;
          senderName: string | null;
          unreadCount: number;
          totalMessages: number;
        }
      >();

      for (const m of list) {
        const existing = map.get(m.user_id);
        const isUnread = !m.read_by_admin && m.sender_role !== "admin";
        if (!existing) {
          map.set(m.user_id, {
            userId: m.user_id,
            lastMessage: m.message,
            lastAt: m.created_at,
            lastSenderRole: m.sender_role,
            senderName: m.sender_role !== "admin" ? m.sender_name : null,
            unreadCount: isUnread ? 1 : 0,
            totalMessages: 1,
          });
        } else {
          existing.totalMessages += 1;
          if (isUnread) existing.unreadCount += 1;
          if (!existing.senderName && m.sender_role !== "admin" && m.sender_name) {
            existing.senderName = m.sender_name;
          }
        }
      }

      const userIds = Array.from(map.keys());
      const profileById = new Map<
        string,
        { full_name: string | null; email: string | null; role: string; wallet_number: string | null }
      >();

      if (userIds.length > 0) {
        const inList = userIds.map((id) => encodeURIComponent(id)).join(",");
        const profRes = await fetch(
          `${sb.url}/rest/v1/profiles?id=in.(${inList})&select=id,full_name,email,role,wallet_number`,
          { headers: readHeaders, signal: AbortSignal.timeout(6000) }
        );
        const profRows = await profRes.json().catch(() => []);
        if (Array.isArray(profRows)) {
          for (const p of profRows) {
            profileById.set(String(p.id), {
              full_name: p.full_name || null,
              email: p.email || null,
              role: String(p.role || "client"),
              wallet_number: p.wallet_number || null,
            });
          }
        }
      }

      const threads = Array.from(map.values()).map((t) => {
        const p = profileById.get(t.userId);
        return {
          userId: t.userId,
          fullName: p?.full_name || t.senderName || "Client AYZENO",
          email: p?.email || "",
          role: p?.role || "client",
          walletNumber: p?.wallet_number || null,
          lastMessage: t.lastMessage,
          lastAt: t.lastAt,
          lastSenderRole: t.lastSenderRole,
          unreadCount: t.unreadCount,
          totalMessages: t.totalMessages,
        };
      });

      const totalUnread = threads.reduce((acc, t) => acc + t.unreadCount, 0);
      return jsonNoStore({ ok: true, threads, totalUnread });
    }

    // 3) Messages d'un fil de conversation
    let conversationUserId = caller.id;
    if (caller.role === "admin") {
      if (!UUID_REGEX.test(targetUserId)) {
        return jsonNoStore({ ok: false, error: "userId cible invalide." }, 400);
      }
      conversationUserId = targetUserId;
    }

    const msgRes = await fetch(
      `${sb.url}/rest/v1/ayzeno_chat_messages?user_id=eq.${encodeURIComponent(conversationUserId)}&select=id,user_id,sender_id,sender_role,sender_name,message,read_by_admin,read_by_user,created_at&order=created_at.desc&limit=120`,
      { headers: readHeaders, signal: AbortSignal.timeout(6000) }
    );
    const descRows = await msgRes.json().catch(() => []);
    const messages = Array.isArray(descRows) ? descRows.reverse() : [];

    // Marquer comme lu côté serveur via service key (empêche tout UPDATE direct RLS côté client)
    if (markRead && sb.serviceKey && messages.length > 0) {
      if (caller.role === "admin") {
        await fetch(
          `${sb.url}/rest/v1/ayzeno_chat_messages?user_id=eq.${encodeURIComponent(conversationUserId)}&read_by_admin=eq.false`,
          {
            method: "PATCH",
            headers: buildServiceHeaders(sb.serviceKey, {
              "Content-Type": "application/json",
              Prefer: "return=minimal",
            }),
            body: JSON.stringify({ read_by_admin: true }),
            signal: AbortSignal.timeout(4000),
          }
        ).catch(() => {});
      } else {
        await fetch(
          `${sb.url}/rest/v1/ayzeno_chat_messages?user_id=eq.${encodeURIComponent(caller.id)}&read_by_user=eq.false`,
          {
            method: "PATCH",
            headers: buildServiceHeaders(sb.serviceKey, {
              "Content-Type": "application/json",
              Prefer: "return=minimal",
            }),
            body: JSON.stringify({ read_by_user: true }),
            signal: AbortSignal.timeout(4000),
          }
        ).catch(() => {});
      }
    }

    return jsonNoStore({ ok: true, messages });
  } catch (err) {
    console.error("[api/chat] GET error:", err instanceof Error ? err.message : err);
    return jsonNoStore({ ok: false, error: "Impossible de charger le chat." }, 500);
  }
}

export async function POST(request: Request) {
  const sb = getSbEnv();
  const auth = await authenticateCaller(request, sb);
  if (!auth.ok) {
    return jsonNoStore({ ok: false, error: auth.error }, auth.status);
  }
  const { caller } = auth;
  const rl = checkRateLimit(`chat-post:${caller.id}`, 15, 60_000);
  if (!rl.allowed) return rateLimitResponse(rl.retryAfterSec);

  const body = await request.json().catch(() => null);
  const message = String(body?.message || "").trim();
  if (message.length < 1 || message.length > 1000) {
    return jsonNoStore(
      { ok: false, error: "Le message doit contenir entre 1 et 1 000 caractères." },
      400
    );
  }

  let conversationUserId = caller.id;
  if (caller.role === "admin") {
    const target = String(body?.targetUserId || "").trim();
    if (!UUID_REGEX.test(target)) {
      return jsonNoStore({ ok: false, error: "Destinataire introuvable." }, 400);
    }
    conversationUserId = target;
  }

  const payload = {
    user_id: conversationUserId,
    sender_id: caller.id,
    sender_role: caller.role,
    sender_name:
      caller.role === "admin"
        ? caller.fullName || "Admin AYZENO"
        : caller.fullName || caller.email?.split("@")[0] || "Client",
    message,
    read_by_admin: caller.role === "admin",
    read_by_user: caller.role !== "admin",
  };

  try {
    const writeHeaders = sb.serviceKey
      ? buildServiceHeaders(sb.serviceKey, {
          "Content-Type": "application/json",
          Prefer: "return=representation",
        })
      : {
          apikey: sb.anonKey,
          Authorization: `Bearer ${caller.token}`,
          "Content-Type": "application/json",
          Prefer: "return=representation",
        };

    const res = await fetch(`${sb.url}/rest/v1/ayzeno_chat_messages`, {
      method: "POST",
      headers: writeHeaders,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000),
    });

    const rows = await res.json().catch(() => []);
    if (!res.ok || !Array.isArray(rows) || !rows[0]) {
      metric("chat.message", 1, { sender_role: caller.role, outcome: "error" });
      return jsonNoStore({ ok: false, error: "Impossible d'envoyer le message." }, 502);
    }

    metric("chat.message", 1, { sender_role: caller.role, outcome: "success" });
    return jsonNoStore({ ok: true, message: rows[0] }, 201);
  } catch (err) {
    metric("chat.message", 1, { sender_role: caller.role, outcome: "error" });
    console.error("[api/chat] POST error:", err instanceof Error ? err.message : err);
    return jsonNoStore({ ok: false, error: "Erreur réseau lors de l'envoi." }, 500);
  }
}

