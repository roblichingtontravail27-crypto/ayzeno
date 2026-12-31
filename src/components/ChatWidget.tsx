"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle, X, Send, Loader2, ShieldCheck, LogIn } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/utils/supabase/client";

interface ChatMessage {
  id: string;
  user_id: string;
  sender_role: "client" | "reseller" | "admin";
  sender_name: string | null;
  message: string;
  created_at: string;
}

export default function ChatWidget() {
  const pathname = usePathname();
  const { user, session, isAdmin, isReseller, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [sending, setSending] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const token = session?.access_token || null;

  const fetchUnread = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch("/api/chat?mode=unread", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => null);
      if (data?.ok && typeof data.unreadCount === "number") {
        setUnreadCount(data.unreadCount);
      }
    } catch {
      // ignore background poll errors
    }
  }, [token]);

  const fetchMessages = useCallback(
    async (silent = false) => {
      if (!token || isAdmin) return;
      if (!silent) setLoadingMsgs(true);
      try {
        const res = await fetch("/api/chat", {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => null);
        if (data?.ok && Array.isArray(data.messages)) {
          setMessages(data.messages as ChatMessage[]);
          setUnreadCount(0);
        }
      } catch {
        // ignore network hiccups
      } finally {
        if (!silent) setLoadingMsgs(false);
      }
    },
    [token, isAdmin]
  );

  // Vérifier les non-lus au chargement & toutes les 25 s (uniquement quand l'onglet est visible)
  useEffect(() => {
    if (!token || loading) {
      setUnreadCount(0);
      return;
    }
    fetchUnread();
    const timer = setInterval(() => {
      if (!open && !document.hidden) fetchUnread();
    }, 25000);
    const onVisible = () => {
      if (!document.hidden && !open) fetchUnread();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [token, loading, open, fetchUnread]);

  // Charger les messages quand la fenêtre de chat s'ouvre + Realtime Supabase
  useEffect(() => {
    if (!open || !user || !token || isAdmin) return;
    fetchMessages(false);

    const channel = supabase
      .channel(`ayzeno-chat-${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "ayzeno_chat_messages",
          filter: `user_id=eq.${user.id}`,
        },
        () => {
          fetchMessages(true);
        }
      )
      .subscribe();

    const fallbackPoll = setInterval(() => {
      fetchMessages(true);
    }, 8000);

    return () => {
      clearInterval(fallbackPoll);
      supabase.removeChannel(channel);
    };
  }, [open, user, token, isAdmin, fetchMessages]);

  // Auto-scroll en bas lors d'un nouveau message
  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, open]);

  // Masquer sur les pages d'auth pour ne pas gêner les formulaires
  if (pathname?.startsWith("/auth/")) return null;

  // Pour l'administrateur : bouton raccourci direct vers la boîte de réception Admin (sauf s'il y est déjà)
  if (isAdmin) {
    if (pathname === "/dashboard/admin") return null;
    return (
      <Link
        href="/dashboard/admin?folder=chat"
        aria-label="Ouvrir le Chat Clients"
        className="fixed bottom-20 md:bottom-5 left-4 sm:left-5 z-[150] inline-flex items-center gap-2 px-4 py-3 rounded-full bg-[#050811] text-white border border-emerald-500/50 shadow-2xl hover:border-blue-400 transition-all safe-bottom"
      >
        <MessageCircle size={18} className="text-emerald-400" />
        <span className="text-xs font-black uppercase tracking-wider hidden sm:inline">
          Chat Clients
        </span>
        {unreadCount > 0 && (
          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-emerald-500 text-black text-[10px] font-black flex items-center justify-center">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </Link>
    );
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = input.trim();
    if (!trimmed || !token || sending) return;

    setSending(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Impossible d'envoyer le message.");
      }
      setInput("");
      if (data.message) {
        setMessages((prev) =>
          prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
        );
      } else {
        await fetchMessages(true);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'envoi.");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {/* FENÊTRE DE CHAT CLIENT ↔ ADMIN */}
      {open && (
        <div
          role="dialog"
          aria-label="Chat avec l'administrateur AYZENO"
          className="fixed bottom-36 md:bottom-20 left-3 sm:left-5 z-[155] w-[calc(100vw-1.5rem)] sm:w-[370px] max-h-[70dvh] flex flex-col bg-[#050811] text-white border border-emerald-500/40 rounded-3xl shadow-2xl overflow-hidden"
        >
          {/* En-tête */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-[#06256e] to-emerald-600 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-black/30 border border-white/25 flex items-center justify-center shrink-0">
                <ShieldCheck size={18} className="text-emerald-300" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-black uppercase tracking-wider truncate font-[var(--font-gamer)]">
                  Support Admin AYZENO
                </p>
                <p className="text-[10px] text-emerald-100 flex items-center gap-1.5 font-semibold">
                  <span className="w-2 h-2 rounded-full bg-emerald-300 animate-pulse" />
                  Réponse directe de l&apos;admin
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fermer le chat"
              className="p-1.5 rounded-full bg-black/30 hover:bg-black/60 text-white transition-colors"
            >
              <X size={16} />
            </button>
          </div>

          {/* Corps */}
          {!user ? (
            <div className="p-6 text-center space-y-4">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-600/20 border border-blue-500/30 text-emerald-400 flex items-center justify-center">
                <MessageCircle size={24} />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-black">Parle directement avec l&apos;Admin</p>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Connecte-toi à ton compte AYZENO pour envoyer un message et recevoir la réponse de
                  l&apos;administrateur en temps réel.
                </p>
              </div>
              <Link
                href={`/auth/login?next=${encodeURIComponent(pathname || "/dashboard")}`}
                onClick={() => setOpen(false)}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-lg"
              >
                <LogIn size={15} /> Se connecter pour discuter
              </Link>
            </div>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[230px] max-h-[46dvh] bg-[#070b14]">
                {loadingMsgs && messages.length === 0 ? (
                  <div className="py-10 flex justify-center">
                    <Loader2 className="animate-spin text-emerald-400" size={24} />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-8 text-center space-y-2">
                    <p className="text-xs font-bold text-emerald-400">
                      Bienvenue sur le chat AYZENO !
                    </p>
                    <p className="text-[11px] text-gray-400 leading-relaxed">
                      Pose ta question sur une recharge, un paiement Kobara, ta Carte Meru
                      {isReseller ? " ou ton compte Revendeur" : ""}. L&apos;administrateur te répond
                      ici.
                    </p>
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.sender_role !== "admin";
                    return (
                      <div
                        key={m.id}
                        className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed break-words ${
                            isMine
                              ? "bg-gradient-to-r from-blue-600 to-emerald-600 text-white rounded-br-sm"
                              : "bg-white/10 text-gray-100 border border-emerald-500/25 rounded-bl-sm"
                          }`}
                        >
                          {!isMine && (
                            <p className="text-[9px] font-black uppercase tracking-wider text-emerald-400 mb-0.5">
                              Admin AYZENO
                            </p>
                          )}
                          <p className="whitespace-pre-wrap">{m.message}</p>
                        </div>
                        <span className="text-[9px] text-gray-500 mt-1 px-1">
                          {new Date(m.created_at).toLocaleTimeString("fr-FR", {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {error && (
                <p className="px-4 py-1.5 text-[11px] font-bold text-red-400 bg-red-500/10 border-t border-red-500/20">
                  {error}
                </p>
              )}

              <form
                onSubmit={handleSend}
                className="p-3 bg-[#050811] border-t border-white/10 flex items-center gap-2"
              >
                <input
                  type="text"
                  maxLength={1000}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Écris ton message à l'admin..."
                  className="flex-1 bg-white/5 border border-white/15 focus:border-emerald-400 outline-none rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-gray-500"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  aria-label="Envoyer le message"
                  className="p-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white hover:opacity-90 disabled:opacity-40 transition-opacity shrink-0"
                >
                  {sending ? <Loader2 className="animate-spin" size={16} /> : <Send size={16} />}
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* BOUTON FLOTTANT CHAT ADMIN (BAS-GAUCHE — ZÉRO COLLISION AVEC LE QUADRANT PUB À DROITE) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={open ? "Fermer le chat" : "Discuter avec l'administrateur"}
        className="fixed bottom-20 md:bottom-5 left-4 sm:left-5 z-[150] inline-flex items-center gap-2 px-4 py-3 rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 text-white border border-white/20 shadow-2xl shadow-blue-900/40 hover:scale-[1.03] active:scale-[0.98] transition-transform safe-bottom"
      >
        {open ? <X size={19} /> : <MessageCircle size={19} />}
        <span className="text-xs font-black uppercase tracking-wider hidden sm:inline">
          {open ? "Fermer" : "Chat Admin"}
        </span>
        {!open && unreadCount > 0 && (
          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-black text-emerald-400 border border-emerald-400/60 text-[10px] font-black flex items-center justify-center">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>
    </>
  );
}

