"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  Users,
  Clock,
  Gem,
  DollarSign,
  Banknote,
  UserPlus,
  PlusCircle,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Lock,
  RefreshCw,
  Zap,
  Send,
  FolderCog,
  LayoutDashboard,
  Megaphone,
  Upload,
  Trash2,
  Ban,
  ShieldCheck,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  MessageCircle,
  Smile,
  Globe,
  ShoppingBag,
  TrendingUp,
  Calculator,
  ArrowDownCircle,
  Package,
} from "lucide-react";
import { supabase } from "@/utils/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { formatGds } from "@/lib/catalog";

interface ResellerRow {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  wallet_balance_gds: number;
  wallet_number: string | null;
  is_blocked?: boolean;
  created_at: string;
}

interface PromoRow {
  id: string;
  title: string;
  description: string | null;
  media_type: "image" | "video";
  media_url: string;
  link_url: string | null;
  duration_seconds: number;
  is_active: boolean;
  created_at: string;
}

interface TopixBalanceState {
  ok: boolean;
  configured?: boolean;
  webhookConfigured?: boolean;
  balance?: number;
  currency?: string;
  username?: string;
  origin?: string;
  httpStatus?: number;
  error?: string;
}

interface TopixOrderRow {
  reference: string;
  game: string | null;
  package_label: string | null;
  player_id: string | null;
  amount_gds: number | null;
  topix_order_id: string | null;
  topix_status: string | null;
  topix_error: string | null;
  status: string | null;
}

interface AdminKpis {
  totalClients: number;
  pendingRequests: number;
  diamondsSold: number;
  meruDollarsSold: number;
  totalRevenueGds: number;
}

interface AdminOverviewStats {
  totalVisitors: number;
  todayVisitors: number;
  totalPageviews: number;
  totalSales: number;
  todaySales: number;
  totalRevenueGds: number;
  todayRevenueGds: number;
}

interface TopixDepositRow {
  id: string;
  amount_gds: number;
  amount_usd: number | null;
  exchange_rate: number | null;
  note: string | null;
  deposited_at: string;
}

interface AdminEconomyData {
  feeRatePercent: number;
  stockRateGdsPerUsd?: number;
  totalSalesCount: number;
  grossSalesGds: number;
  fees9PctGds: number;
  netRevenueGds: number;
  totalTopixDepositsGds: number;
  totalTopixDepositsUsd: number;
  marginGds: number;
  marginPercent: number;
  recoveryPercent?: number;
  breakdown: {
    clientGamingSalesGds: number;
    resellerPurchasesGds: number;
    meruSalesGds: number;
    excludedWalletDepositsGds: number;
  };
}

interface ChatThread {
  userId: string;
  fullName: string;
  email: string;
  role: string;
  walletNumber: string | null;
  lastMessage: string;
  lastAt: string;
  lastSenderRole: string;
  unreadCount: number;
  totalMessages: number;
}

interface AdminChatMessage {
  id: string;
  user_id: string;
  sender_role: "client" | "reseller" | "admin";
  sender_name: string | null;
  message: string;
  created_at: string;
}

const ADMIN_CHAT_EMOJIS = [
  "👋", "😊", "😁", "🙏", "👍", "👌", "❤️", "🔥",
  "🎉", "✨", "💯", "😎", "💎", "🎮", "⚡", "✅",
  "💳", "💵", "🚀", "🏆", "⏳", "📲", "🔒", "🎁",
];

function extractDiamonds(pkg?: string | null): number {
  if (!pkg) return 0;
  const match = pkg.replace(/\s+/g, "").match(/(\d+)(?:diamant|dyaman)/i);
  return match ? Number(match[1]) || 0 : 0;
}

function extractMeruUsd(pkg?: string | null, notes?: string | null): number {
  const combined = `${pkg || ""} ${notes || ""}`;
  const match = combined.match(/(\d+(?:[.,]\d+)?)\s*(?:usd|\$)/i);
  return match ? Number(match[1].replace(",", ".")) || 0 : 0;
}

export default function AdminPage() {
  const { isAdmin, session } = useAuth();
  const [activeFolder, setActiveFolder] = useState<"dashboard" | "economy" | "modifications" | "chat">("dashboard");
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<AdminKpis>({
    totalClients: 0,
    pendingRequests: 0,
    diamondsSold: 0,
    meruDollarsSold: 0,
    totalRevenueGds: 0,
  });
  const [overviewStats, setOverviewStats] = useState<AdminOverviewStats>({
    totalVisitors: 0,
    todayVisitors: 0,
    totalPageviews: 0,
    totalSales: 0,
    todaySales: 0,
    totalRevenueGds: 0,
    todayRevenueGds: 0,
  });
  const [economy, setEconomy] = useState<AdminEconomyData | null>(null);
  const [topixDeposits, setTopixDeposits] = useState<TopixDepositRow[]>([]);
  const [depositGds, setDepositGds] = useState("");
  const [depositNote, setDepositNote] = useState("");
  const [savingDeposit, setSavingDeposit] = useState(false);
  const [deletingDepositId, setDeletingDepositId] = useState<string | null>(null);
  const [resellers, setResellers] = useState<ResellerRow[]>([]);
  const [promotions, setPromotions] = useState<PromoRow[]>([]);
  const [topixBalance, setTopixBalance] = useState<TopixBalanceState | null>(null);
  const [topixQueue, setTopixQueue] = useState<TopixOrderRow[]>([]);
  const [retryingRef, setRetryingRef] = useState<string | null>(null);

  // Formulaire création revendeur
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newInitialGds, setNewInitialGds] = useState("0");
  const [creating, setCreating] = useState(false);

  // Crédit & gestion revendeurs (bloquer / supprimer)
  const [creditAmounts, setCreditAmounts] = useState<Record<string, string>>({});
  const [creditingId, setCreditingId] = useState<string | null>(null);
  const [actingResellerId, setActingResellerId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Formulaire publicité / promotion (photo ou vidéo 15 s)
  const [promoTitle, setPromoTitle] = useState("");
  const [promoDesc, setPromoDesc] = useState("");
  const [promoType, setPromoType] = useState<"image" | "video">("image");
  const [promoFile, setPromoFile] = useState<File | null>(null);
  const [promoUrl, setPromoUrl] = useState("");
  const [promoLink, setPromoLink] = useState("/dashboard/topup?game=Free%20Fire");
  const [promoDuration, setPromoDuration] = useState("15");
  const [uploadingPromo, setUploadingPromo] = useState(false);
  const [actingPromoId, setActingPromoId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Messagerie / Chat Clients ↔ Admin
  const [chatThreads, setChatThreads] = useState<ChatThread[]>([]);
  const [chatTotalUnread, setChatTotalUnread] = useState(0);
  const [selectedChatUserId, setSelectedChatUserId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<AdminChatMessage[]>([]);
  const [loadingChatMsgs, setLoadingChatMsgs] = useState(false);
  const [chatReply, setChatReply] = useState("");
  const [sendingReply, setSendingReply] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadChatThreads = useCallback(async () => {
    if (!isAdmin || !session?.access_token) return;
    try {
      const res = await fetch("/api/chat?mode=threads", {
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json().catch(() => null);
      if (data?.ok && Array.isArray(data.threads)) {
        setChatThreads(data.threads as ChatThread[]);
        setChatTotalUnread(Number(data.totalUnread || 0));
      }
    } catch {
      // ignore chat poll error
    }
  }, [isAdmin, session?.access_token]);

  const loadChatMessages = useCallback(
    async (targetUserId: string, silent = false) => {
      if (!isAdmin || !session?.access_token || !targetUserId) return;
      if (!silent) setLoadingChatMsgs(true);
      try {
        const res = await fetch(`/api/chat?userId=${encodeURIComponent(targetUserId)}`, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        const data = await res.json().catch(() => null);
        if (data?.ok && Array.isArray(data.messages)) {
          setChatMessages(data.messages as AdminChatMessage[]);
          setChatThreads((prev) => {
            let cleared = 0;
            const updated = prev.map((t) => {
              if (t.userId === targetUserId) {
                cleared = t.unreadCount;
                return { ...t, unreadCount: 0 };
              }
              return t;
            });
            if (cleared > 0) {
              setChatTotalUnread((u) => Math.max(0, u - cleared));
            }
            return updated;
          });
        }
      } finally {
        if (!silent) setLoadingChatMsgs(false);
      }
    },
    [isAdmin, session?.access_token]
  );

  // Ouvrir directement l'onglet Chat si ?folder=chat est dans l'URL
  useEffect(() => {
    if (typeof window === "undefined") return;
    const folder = new URLSearchParams(window.location.search).get("folder");
    if (folder === "chat") setActiveFolder("chat");
    if (folder === "modifications") setActiveFolder("modifications");
    if (folder === "economy") setActiveFolder("economy");
  }, []);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin || !session?.access_token) return;
    setLoading(true);
    try {
      const [profilesRes, requestsRes, resellersApiRes, topixApiRes, promosApiRes, statsApiRes, economyApiRes] =
        await Promise.all([
          supabase.from("profiles").select("id, role"),
          supabase
            .from("ayzeno_requests")
            .select(
              "reference, service_type, game, package_label, player_id, note, amount_gds, status, payment_status, topix_order_id, topix_status, topix_error"
            )
            .order("created_at", { ascending: false }),
          fetch("/api/admin-resellers", {
            headers: { Authorization: `Bearer ${session.access_token}` },
          }).then((r) => r.json().catch(() => null)),
          fetch("/api/admin/topix", {
            headers: { Authorization: `Bearer ${session.access_token}` },
          }).then((r) => r.json().catch(() => null)),
          fetch("/api/admin/promotions?all=1", {
            headers: { Authorization: `Bearer ${session.access_token}` },
          }).then((r) => r.json().catch(() => null)),
          fetch("/api/admin/stats", {
            headers: { Authorization: `Bearer ${session.access_token}` },
          }).then((r) => r.json().catch(() => null)),
          fetch("/api/admin/economy", {
            headers: { Authorization: `Bearer ${session.access_token}` },
          }).then((r) => r.json().catch(() => null)),
        ]);

      const profiles = Array.isArray(profilesRes.data) ? profilesRes.data : [];
      const requests = Array.isArray(requestsRes.data) ? requestsRes.data : [];

      let pendingRequests = 0;
      let diamondsSold = 0;
      let meruDollarsSold = 0;
      let totalRevenueGds = 0;
      const pendingTopix: TopixOrderRow[] = [];

      for (const req of requests) {
        const st = String(req.status || "").toLowerCase();
        const pay = String(req.payment_status || "").toLowerCase();
        const isCancelled = st === "annulee" || st === "failed" || st === "refusee";
        if (st === "recue" || st === "en_attente" || st === "en_cours" || st === "pending") {
          pendingRequests += 1;
        }
        if (!isCancelled) {
          const amt = Number(req.amount_gds || 0);
          if (
            req.service_type !== "wallet_topup" &&
            (pay === "paye" || st === "terminee" || st === "en_cours")
          ) {
            totalRevenueGds += amt;
          }
          if (
            req.service_type === "gaming_topup" &&
            String(req.game || "").toLowerCase().includes("free fire")
          ) {
            diamondsSold += extractDiamonds(req.package_label);
          }
          if (req.service_type === "meru_card") {
            meruDollarsSold += extractMeruUsd(req.package_label, req.note);
          }
          if (
            req.service_type === "gaming_topup" &&
            pay === "paye" &&
            req.topix_status !== "successful" &&
            st !== "terminee"
          ) {
            pendingTopix.push({
              reference: String(req.reference || ""),
              game: req.game || null,
              package_label: req.package_label || null,
              player_id: req.player_id || null,
              amount_gds: req.amount_gds ?? null,
              topix_order_id: req.topix_order_id || null,
              topix_status: req.topix_status || null,
              topix_error: req.topix_error || null,
              status: req.status || null,
            });
          }
        }
      }

      setKpis({
        totalClients: profiles.filter((p) => p.role !== "admin").length,
        pendingRequests,
        diamondsSold,
        meruDollarsSold: Math.round(meruDollarsSold * 100) / 100,
        totalRevenueGds: Math.round(totalRevenueGds),
      });

      if (resellersApiRes?.ok && Array.isArray(resellersApiRes.resellers)) {
        setResellers(resellersApiRes.resellers);
      }
      if (topixApiRes) {
        setTopixBalance(topixApiRes as TopixBalanceState);
      }
      if (promosApiRes?.ok && Array.isArray(promosApiRes.promotions)) {
        setPromotions(promosApiRes.promotions as PromoRow[]);
      }
      if (statsApiRes?.ok && statsApiRes.stats) {
        setOverviewStats(statsApiRes.stats as AdminOverviewStats);
      }
      if (economyApiRes?.ok && economyApiRes.economy) {
        setEconomy(economyApiRes.economy as AdminEconomyData);
        setTopixDeposits(Array.isArray(economyApiRes.deposits) ? (economyApiRes.deposits as TopixDepositRow[]) : []);
      }
      setTopixQueue(pendingTopix.slice(0, 12));
      await loadChatThreads();
    } finally {
      setLoading(false);
    }
  }, [isAdmin, session?.access_token, loadChatThreads]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  // Synchronisation temps réel des messages clients dans le tableau Admin
  useEffect(() => {
    if (!isAdmin || !session?.access_token) return;
    const channel = supabase
      .channel("ayzeno-admin-chat-live")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "ayzeno_chat_messages" },
        (payload) => {
          loadChatThreads();
          const newUserId = String((payload.new as { user_id?: string })?.user_id || "");
          if (activeFolder === "chat" && selectedChatUserId && newUserId === selectedChatUserId) {
            loadChatMessages(selectedChatUserId, true);
          }
        }
      )
      .subscribe();

    const poll = setInterval(() => {
      loadChatThreads();
      if (activeFolder === "chat" && selectedChatUserId) {
        loadChatMessages(selectedChatUserId, true);
      }
    }, 10000);

    return () => {
      clearInterval(poll);
      supabase.removeChannel(channel);
    };
  }, [isAdmin, session?.access_token, activeFolder, selectedChatUserId, loadChatThreads, loadChatMessages]);

  // Auto-sélectionner le 1er fil de discussion à l'ouverture de l'onglet Chat
  useEffect(() => {
    if (activeFolder === "chat" && !selectedChatUserId && chatThreads.length > 0) {
      const firstId = chatThreads[0].userId;
      setSelectedChatUserId(firstId);
      loadChatMessages(firstId, false);
    }
  }, [activeFolder, selectedChatUserId, chatThreads, loadChatMessages]);

  useEffect(() => {
    if (activeFolder === "chat") {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages.length, activeFolder]);

  const handleSendAdminReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session?.access_token || !selectedChatUserId || !chatReply.trim() || sendingReply) return;
    setSendingReply(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          targetUserId: selectedChatUserId,
          message: chatReply.trim(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Impossible d'envoyer la réponse.");
      }
      setChatReply("");
      setShowEmojiPicker(false);
      if (data.message) {
        setChatMessages((prev) =>
          prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message]
        );
      }
      await loadChatThreads();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erreur lors de l'envoi.",
      });
    } finally {
      setSendingReply(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/15 text-red-500 flex items-center justify-center">
          <Lock size={30} />
        </div>
        <h1 className="text-2xl font-black uppercase font-[var(--font-gamer)]">
          Accès Administrateur requis
        </h1>
        <p className="text-sm text-gray-500">
          Cette page est strictement réservée au compte Administrateur AYZENO.
        </p>
      </div>
    );
  }

  const handleCreateReseller = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!session?.access_token) return;
    setCreating(true);
    try {
      const res = await fetch("/api/admin-resellers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: "create",
          fullName: newName.trim(),
          email: newEmail.trim(),
          password: newPassword,
          phone: newPhone.trim(),
          initialBalanceGds: Math.max(0, Math.round(Number(newInitialGds || 0))),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Impossible de créer le compte revendeur.");
      }
      setFeedback({
        type: "ok",
        text: `Compte revendeur créé avec succès pour ${data.reseller?.email || newEmail} !`,
      });
      setNewName("");
      setNewEmail("");
      setNewPassword("");
      setNewPhone("");
      setNewInitialGds("0");
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erreur lors de la création.",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleCreditReseller = async (userId: string) => {
    setFeedback(null);
    if (!session?.access_token) return;
    const amountGds = Math.round(Number(creditAmounts[userId] || 0));
    if (!Number.isFinite(amountGds) || amountGds <= 0) {
      setFeedback({ type: "err", text: "Saisis un montant positif à créditer (ex. 1000)." });
      return;
    }
    setCreditingId(userId);
    try {
      const res = await fetch("/api/admin-resellers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: "credit",
          userId,
          amountGds,
          note: "Crédit administrateur AYZENO",
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Impossible de créditer ce portefeuille.");
      }
      setFeedback({
        type: "ok",
        text: `Portefeuille crédité de ${formatGds(amountGds)} — Nouveau solde : ${formatGds(Number(data.balanceAfter || 0))}.`,
      });
      setCreditAmounts((prev) => ({ ...prev, [userId]: "" }));
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erreur lors du crédit.",
      });
    } finally {
      setCreditingId(null);
    }
  };

  const handleToggleBlockReseller = async (reseller: ResellerRow) => {
    setFeedback(null);
    if (!session?.access_token) return;
    const nextBlocked = !Boolean(reseller.is_blocked);
    setActingResellerId(reseller.id);
    try {
      const res = await fetch("/api/admin-resellers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: "toggle_block",
          userId: reseller.id,
          blocked: nextBlocked,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Impossible de modifier le statut du revendeur.");
      }
      setFeedback({
        type: "ok",
        text: nextBlocked
          ? `Compte revendeur ${reseller.email} bloqué avec succès.`
          : `Compte revendeur ${reseller.email} débloqué et réactivé.`,
      });
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erreur lors de l'action.",
      });
    } finally {
      setActingResellerId(null);
    }
  };

  const handleDeleteReseller = async (reseller: ResellerRow) => {
    setFeedback(null);
    if (!session?.access_token) return;
    setActingResellerId(reseller.id);
    try {
      const res = await fetch("/api/admin-resellers", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: "delete",
          userId: reseller.id,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Impossible de supprimer ce compte revendeur.");
      }
      setConfirmDeleteId(null);
      setFeedback({
        type: "ok",
        text: `Compte revendeur ${reseller.email} supprimé définitivement.`,
      });
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erreur lors de la suppression.",
      });
    } finally {
      setActingResellerId(null);
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!session?.access_token) return;

    if (!promoTitle.trim()) {
      setFeedback({ type: "err", text: "Indique un titre pour ta publicité." });
      return;
    }
    if (!promoFile && !promoUrl.trim()) {
      setFeedback({ type: "err", text: "Sélectionne une photo/vidéo (15 s) ou colle une URL." });
      return;
    }

    setUploadingPromo(true);
    try {
      const fd = new FormData();
      fd.append("title", promoTitle.trim());
      fd.append("description", promoDesc.trim());
      fd.append("mediaType", promoType);
      fd.append("durationSeconds", String(Math.min(60, Math.max(3, Number(promoDuration || 15)))));
      fd.append("linkUrl", promoLink.trim());
      if (promoFile) {
        fd.append("file", promoFile);
      } else {
        fd.append("mediaUrl", promoUrl.trim());
      }

      const res = await fetch("/api/admin/promotions", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: fd,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Impossible de publier cette publicité.");
      }

      setFeedback({
        type: "ok",
        text: `Publicité « ${promoTitle.trim()} » publiée sur l'accueil et le quadrant flottant !`,
      });
      setPromoTitle("");
      setPromoDesc("");
      setPromoFile(null);
      setPromoUrl("");
      setPromoDuration("15");
      if (fileInputRef.current) fileInputRef.current.value = "";
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erreur lors de l'envoi de la publicité.",
      });
    } finally {
      setUploadingPromo(false);
    }
  };

  const handleTogglePromo = async (promo: PromoRow) => {
    setFeedback(null);
    if (!session?.access_token) return;
    setActingPromoId(promo.id);
    try {
      const res = await fetch("/api/admin/promotions", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ id: promo.id, isActive: !promo.is_active }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error || "Erreur mise à jour.");
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Erreur." });
    } finally {
      setActingPromoId(null);
    }
  };

  const handleDeletePromo = async (promo: PromoRow) => {
    setFeedback(null);
    if (!session?.access_token) return;
    setActingPromoId(promo.id);
    try {
      const res = await fetch(`/api/admin/promotions?id=${encodeURIComponent(promo.id)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) throw new Error(data?.error || "Suppression impossible.");
      setFeedback({ type: "ok", text: `Publicité « ${promo.title} » supprimée.` });
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({ type: "err", text: err instanceof Error ? err.message : "Erreur." });
    } finally {
      setActingPromoId(null);
    }
  };

  const handleRetryTopix = async (reference: string) => {
    setFeedback(null);
    if (!session?.access_token) return;
    setRetryingRef(reference);
    try {
      const res = await fetch("/api/admin/topix", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ reference }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || data?.reason || "Relance Topix échouée.");
      }
      setFeedback({
        type: "ok",
        text: `Commande ${reference} transmise à Topix (${data.topixStatus || "pending"}${data.topixOrderId ? ` • ID ${data.topixOrderId}` : ""}).`,
      });
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erreur lors de la relance Topix.",
      });
    } finally {
      setRetryingRef(null);
    }
  };

  const handleAddTopixDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!session?.access_token || savingDeposit) return;

    const gdsVal = Math.round(Number(depositGds) * 100) / 100;
    if (!Number.isFinite(gdsVal) || gdsVal <= 0) {
      setFeedback({
        type: "err",
        text: "Saisis un montant de dépôt Topix valide en Gourdes (GDS).",
      });
      return;
    }

    setSavingDeposit(true);
    try {
      const res = await fetch("/api/admin/economy", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          amountGds: gdsVal,
          note: depositNote.trim() || "Dépôt manuel Topix",
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Impossible d'enregistrer ce dépôt Topix.");
      }
      setDepositGds("");
      setDepositNote("");
      setFeedback({
        type: "ok",
        text: `Dépôt Topix de ${formatGds(Math.round(gdsVal))} ajouté — pourcentage et marge mis à jour !`,
      });
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erreur lors de l'enregistrement.",
      });
    } finally {
      setSavingDeposit(false);
    }
  };

  const handleDeleteTopixDeposit = async (depositId: string) => {
    setFeedback(null);
    if (!session?.access_token || deletingDepositId) return;
    setDeletingDepositId(depositId);
    try {
      const res = await fetch(`/api/admin/economy?id=${encodeURIComponent(depositId)}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Suppression impossible.");
      }
      setFeedback({ type: "ok", text: "Dépôt Topix supprimé et marge mise à jour." });
      await loadAdminData();
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erreur lors de la suppression.",
      });
    } finally {
      setDeletingDepositId(null);
    }
  };

  const kpiCards = [
    { label: "Clients inscrits", value: String(kpis.totalClients), icon: Users, color: "text-cyan-400" },
    { label: "Demandes en cours", value: String(kpis.pendingRequests), icon: Clock, color: "text-amber-400" },
    { label: "Diamants vendus", value: `${kpis.diamondsSold.toLocaleString("fr-FR")} 💎`, icon: Gem, color: "text-sky-400" },
    { label: "Dollars vendus sur Meru", value: `$${kpis.meruDollarsSold.toFixed(2)}`, icon: DollarSign, color: "text-emerald-400" },
    { label: "Argent entré en tout", value: formatGds(kpis.totalRevenueGds), icon: Banknote, color: "text-green-400" },
  ];

  return (
    <div className="max-w-7xl mx-auto px-5 sm:px-6 py-8 space-y-6">
      {/* EN-TÊTE + SÉLECTEUR DE DOSSIERS (TABLEAU DE BORD / MODIFICATIONS) */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter">
            Tableau <span className="text-blue-600 dark:text-emerald-400">Administrateur</span>
          </h1>
          <p className="text-sm text-gray-500">
            Indicateurs clés AYZENO, gestion des revendeurs et dossier Modifications.
          </p>
        </div>
        <button
          onClick={loadAdminData}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-white/10 text-xs font-black uppercase tracking-wider hover:border-blue-500/40"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Actualiser
        </button>
      </div>

      {/* DOSSIERS (FOLDERS) ADMIN */}
      <div className="flex flex-wrap gap-2.5 border-b border-gray-200 dark:border-white/10 pb-4">
        <button
          type="button"
          onClick={() => {
            setActiveFolder("dashboard");
            setFeedback(null);
          }}
          className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
            activeFolder === "dashboard"
              ? "bg-gradient-to-r from-blue-600 to-emerald-500 text-white shadow-lg"
              : "bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:border-blue-500/40"
          }`}
        >
          <LayoutDashboard size={16} />
          Tableau de bord
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveFolder("economy");
            setFeedback(null);
          }}
          className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
            activeFolder === "economy"
              ? "bg-gradient-to-r from-blue-600 to-emerald-500 text-white shadow-lg"
              : "bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-emerald-500/30 text-gray-700 dark:text-emerald-300 hover:border-emerald-500/60"
          }`}
        >
          <Calculator size={16} />
          Marge &amp; Économie
          {economy && (
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                economy.marginGds >= 0
                  ? "bg-emerald-500/25 text-emerald-200"
                  : "bg-red-500/30 text-red-200"
              }`}
            >
              {economy.marginGds >= 0 ? "+" : ""}
              {formatGds(Math.round(economy.marginGds))}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveFolder("modifications");
            setFeedback(null);
          }}
          className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
            activeFolder === "modifications"
              ? "bg-gradient-to-r from-blue-600 to-emerald-500 text-white shadow-lg"
              : "bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:border-emerald-500/40"
          }`}
        >
          <FolderCog size={16} />
          Modifications
          <span className="px-2 py-0.5 rounded-full bg-black/20 text-[10px]">
            {promotions.length} pub • {resellers.length} rev.
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveFolder("chat");
            setFeedback(null);
            loadChatThreads();
          }}
          className={`inline-flex items-center gap-2 px-5 py-3 rounded-2xl text-xs font-black uppercase tracking-wider transition-all ${
            activeFolder === "chat"
              ? "bg-gradient-to-r from-blue-600 to-emerald-500 text-white shadow-lg"
              : "bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-300 hover:border-emerald-500/40"
          }`}
        >
          <MessageCircle size={16} />
          Messages / Chat
          {chatTotalUnread > 0 ? (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-black text-[10px] font-black">
              {chatTotalUnread} nouveau{chatTotalUnread > 1 ? "x" : ""}
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full bg-black/20 text-[10px]">
              {chatThreads.length}
            </span>
          )}
        </button>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
            feedback.type === "ok"
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
              : "bg-red-500/10 text-red-500 border-red-500/30"
          }`}
        >
          {feedback.type === "ok" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {activeFolder === "dashboard" ? (
        <div className="space-y-8">
          {/* SECTION PERFORMANCE : VISITEURS, VENTES TOTALES & REVENU TOTAL */}
          <div className="bg-[#050811] text-white border border-blue-500/30 rounded-3xl p-6 shadow-2xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                  <TrendingUp size={13} /> Statistiques Globales AYZENO
                </p>
                <h2 className="text-lg sm:text-xl font-black uppercase font-[var(--font-gamer)]">
                  Visiteurs, Ventes Totales &amp; Revenu Total
                </h2>
              </div>
              <span className="text-[11px] font-bold text-gray-400">
                Suivi automatique en temps réel
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* 1. VISITEURS */}
              <div className="p-5 rounded-2xl bg-white/5 border border-blue-500/25 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-blue-300">
                    Nombre de visiteurs
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center">
                    <Globe size={18} />
                  </div>
                </div>
                <p className="text-3xl font-black font-[var(--font-gamer)] text-white">
                  {loading ? "…" : overviewStats.totalVisitors.toLocaleString("fr-FR")}
                </p>
                <p className="text-[11px] text-gray-400">
                  Aujourd&apos;hui :{" "}
                  <span className="text-blue-300 font-bold">
                    {overviewStats.todayVisitors.toLocaleString("fr-FR")}
                  </span>{" "}
                  •{" "}
                  <span className="text-emerald-400 font-bold">
                    {overviewStats.totalPageviews.toLocaleString("fr-FR")}
                  </span>{" "}
                  vues
                </p>
              </div>

              {/* 2. VENTES TOTALES */}
              <div className="p-5 rounded-2xl bg-white/5 border border-emerald-500/25 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
                    Nombre de ventes totales
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                    <ShoppingBag size={18} />
                  </div>
                </div>
                <p className="text-3xl font-black font-[var(--font-gamer)] text-white">
                  {loading ? "…" : overviewStats.totalSales.toLocaleString("fr-FR")}
                </p>
                <p className="text-[11px] text-gray-400">
                  Ventes aujourd&apos;hui :{" "}
                  <span className="text-emerald-400 font-bold">
                    {overviewStats.todaySales.toLocaleString("fr-FR")}
                  </span>{" "}
                  (commandes payées / livrées)
                </p>
              </div>

              {/* 3. REVENU TOTAL */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-600/25 to-emerald-500/20 border border-emerald-400/40 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-emerald-200">
                    Revenu total
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/25 text-emerald-300 flex items-center justify-center">
                    <Banknote size={18} />
                  </div>
                </div>
                <p className="text-3xl font-black font-[var(--font-gamer)] text-emerald-300">
                  {loading ? "…" : formatGds(overviewStats.totalRevenueGds)}
                </p>
                <p className="text-[11px] text-gray-200">
                  Revenu aujourd&apos;hui :{" "}
                  <span className="text-white font-black">
                    {formatGds(overviewStats.todayRevenueGds)}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* LES 5 KPI OFFICIELS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {kpiCards.map((kpi) => {
              const Icon = kpi.icon;
              return (
                <div
                  key={kpi.label}
                  className="bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-lg space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                      {kpi.label}
                    </span>
                    <Icon size={18} className={kpi.color} />
                  </div>
                  <p className="text-2xl font-black font-[var(--font-gamer)]">
                    {loading ? "…" : kpi.value}
                  </p>
                </div>
              );
            })}
          </div>

          {/* MODULE TOPIX AUTO-LIVRAISON & SOLDE USD */}
          <div className="bg-[#050811] text-white border border-emerald-500/30 rounded-3xl p-6 shadow-xl space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-emerald-400">
                  <Zap size={13} /> Passerelle d&apos;auto-livraison Topix
                </div>
                <h2 className="text-lg font-black uppercase font-[var(--font-gamer)]">
                  Solde Revendeur Topix &amp; File de Livraison
                </h2>
              </div>

              <div className="flex items-center gap-3">
                {topixBalance?.ok ? (
                  <div className="px-4 py-2.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 text-right">
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
                      Connecté {topixBalance.username ? `• ${topixBalance.username}` : ""}
                    </p>
                    <p className="text-xl font-black font-[var(--font-gamer)] text-white">
                      ${Number(topixBalance.balance || 0).toFixed(2)}{" "}
                      <span className="text-xs text-emerald-400">{topixBalance.currency || "USD"}</span>
                    </p>
                  </div>
                ) : (
                  <div className="px-4 py-2.5 rounded-2xl bg-blue-600/15 border border-blue-500/35 text-xs font-bold text-blue-200 max-w-md">
                    {loading
                      ? "Vérification Topix…"
                      : topixBalance?.error || "Clé Topix en attente de validation."}
                  </div>
                )}
              </div>
            </div>

            {topixQueue.length > 0 ? (
              <div className="space-y-2.5 pt-2 border-t border-white/10">
                <p className="text-xs font-black uppercase tracking-wider text-blue-400">
                  Commandes payées en attente / à relancer sur Topix ({topixQueue.length})
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {topixQueue.map((ord) => (
                    <div
                      key={ord.reference}
                      className="p-3.5 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs font-mono font-black text-emerald-400 truncate">
                          {ord.reference} • ID {ord.player_id || "—"}
                        </p>
                        <p className="text-xs font-bold text-white truncate">
                          {ord.game} — {ord.package_label}
                        </p>
                        {ord.topix_error && (
                          <p className="text-[11px] text-amber-300 truncate" title={ord.topix_error}>
                            {ord.topix_error}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={retryingRef === ord.reference}
                        onClick={() => handleRetryTopix(ord.reference)}
                        className="shrink-0 px-3 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white text-[11px] font-black uppercase flex items-center gap-1.5 disabled:opacity-60"
                      >
                        {retryingRef === ord.reference ? (
                          <Loader2 className="animate-spin" size={13} />
                        ) : (
                          <Send size={13} />
                        )}
                        Relancer Topix
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-xs text-gray-400 pt-2 border-t border-white/10">
                Aucune commande payée en attente de livraison Topix. Chaque paiement Kobara ou
                Portefeuille Revendeur déclenche Topix automatiquement.
              </p>
            )}
          </div>

          {/* CRÉATION + CRÉDIT COMPTES REVENDEURS */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleCreateReseller}
              className="lg:col-span-5 bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-white/10 rounded-3xl p-6 space-y-4 shadow-xl"
            >
              <h2 className="text-lg font-black uppercase font-[var(--font-gamer)] flex items-center gap-2">
                <UserPlus size={20} className="text-blue-500" />
                Créer un compte Revendeur
              </h2>
              <p className="text-xs text-gray-500">
                Seul l&apos;administrateur peut créer un compte Revendeur avec son propre
                Portefeuille AYZENO.
              </p>

              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Nom complet du revendeur *"
                className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm"
              />
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="Email de connexion *"
                className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm"
              />
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Mot de passe (6 car. min.) *"
                className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Téléphone"
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  value={newInitialGds}
                  onChange={(e) => setNewInitialGds(e.target.value)}
                  placeholder="Solde initial GDS"
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={creating}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {creating ? <Loader2 className="animate-spin" size={16} /> : <UserPlus size={16} />}
                Créer le Revendeur
              </button>
            </form>

            {/* LISTE REVENDEURS & CRÉDIT PORTEFEUILLE */}
            <div className="lg:col-span-7 bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
              <h2 className="text-lg font-black uppercase font-[var(--font-gamer)]">
                Comptes Revendeurs &amp; Portefeuilles ({resellers.length})
              </h2>

              {resellers.length === 0 ? (
                <p className="text-sm text-gray-500 py-8 text-center">
                  Aucun compte revendeur pour le moment.
                </p>
              ) : (
                <div className="space-y-3">
                  {resellers.map((r) => (
                    <div
                      key={r.id}
                      className="p-4 rounded-2xl bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-black text-sm">{r.full_name || "Revendeur"}</p>
                          {r.is_blocked && (
                            <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-500 text-[9px] font-black uppercase">
                              Bloqué
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500">{r.email}</p>
                        {r.wallet_number && (
                          <p className="text-[11px] font-mono font-bold text-blue-600 dark:text-blue-400 mt-1">
                            ID Unique : {r.wallet_number}
                          </p>
                        )}
                        <p className="text-xs font-black text-emerald-600 dark:text-emerald-400 mt-1">
                          Solde : {formatGds(Number(r.wallet_balance_gds || 0))}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          placeholder="GDS"
                          value={creditAmounts[r.id] || ""}
                          onChange={(e) =>
                            setCreditAmounts((prev) => ({ ...prev, [r.id]: e.target.value }))
                          }
                          className="w-28 bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2 text-xs font-bold"
                        />
                        <button
                          type="button"
                          onClick={() => handleCreditReseller(r.id)}
                          disabled={creditingId === r.id}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase flex items-center gap-1.5 disabled:opacity-60"
                        >
                          {creditingId === r.id ? (
                            <Loader2 className="animate-spin" size={14} />
                          ) : (
                            <PlusCircle size={14} />
                          )}
                          Créditer
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : activeFolder === "economy" ? (
        /* DOSSIER MARGE & ÉCONOMIE DU PWA (VENTES NETTES -9%, % DÉJÀ ENTRÉ, MARCHANDISE RESTANTE 1$ = 155 GDS, DÉPÔTS MANUELS TOPIX EN GDS) */
        (() => {
          const STOCK_RATE = 155; // 1 $ = 155 GDS
          const netGds = economy?.netRevenueGds || 0;
          const depositsGds = economy?.totalTopixDepositsGds || 0;
          const recoveryPct =
            depositsGds > 0 ? Math.round((netGds / depositsGds) * 1000) / 10 : 0;
          const remainingUsd = topixBalance?.ok ? Math.max(0, Number(topixBalance.balance || 0)) : 0;
          const remainingStockGds = Math.round(remainingUsd * STOCK_RATE);
          const totalAssetGds = Math.round(netGds + remainingStockGds);
          const realGlobalMarginGds = Math.round(totalAssetGds - depositsGds);

          return (
            <div className="space-y-8">
              {/* RÉSUMÉ FINANCIER COMPLET */}
              <div className="bg-[#050811] text-white border border-emerald-500/35 rounded-3xl p-6 shadow-2xl space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                      <Calculator size={13} /> Économie réelle du PWA AYZENO
                    </p>
                    <h2 className="text-xl sm:text-2xl font-black uppercase font-[var(--font-gamer)]">
                      Marge, % Entré &amp; Marchandise Restante Topix
                    </h2>
                  </div>
                  <span className="px-3 py-1.5 rounded-full bg-blue-600/20 border border-blue-500/35 text-[11px] font-bold text-blue-200">
                    1 $ Topix = 155 GDS • Frais 9 % • Dépôts wallet exclus
                  </span>
                </div>

                {/* 4 CARTES PRINCIPALES */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* 1. ENTRÉE BRUTE & MONTANT NET (-9%) */}
                  <div className="p-5 rounded-2xl bg-white/5 border border-blue-500/25 space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-blue-300">
                      Montant Net (Brut − 9 %)
                    </span>
                    <p className="text-2xl sm:text-3xl font-black font-[var(--font-gamer)] text-cyan-300">
                      {formatGds(Math.round(netGds))}
                    </p>
                    <p className="text-[11px] text-gray-400">
                      Brut : {formatGds(Math.round(economy?.grossSalesGds || 0))} (−{" "}
                      {formatGds(Math.round(economy?.fees9PctGds || 0))})
                    </p>
                  </div>

                  {/* 2. DÉPÔTS MANUELS TOPIX (EN GDS) */}
                  <div className="p-5 rounded-2xl bg-white/5 border border-amber-500/30 space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
                      Dépôts Topix (Manuels)
                    </span>
                    <p className="text-2xl sm:text-3xl font-black font-[var(--font-gamer)] text-amber-300">
                      {formatGds(Math.round(depositsGds))}
                    </p>
                    <p className="text-[11px] text-gray-400">
                      {topixDeposits.length} dépôt{topixDeposits.length > 1 ? "s" : ""} enregistré
                      {topixDeposits.length > 1 ? "s" : ""} en GDS
                    </p>
                  </div>

                  {/* 3. MARCHANDISE RESTANTE SUR TOPIX (USD × 155 GDS) */}
                  <div className="p-5 rounded-2xl bg-white/5 border border-emerald-500/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
                        Marchandise Restante
                      </span>
                      <Package size={15} className="text-emerald-400" />
                    </div>
                    <p className="text-2xl sm:text-3xl font-black font-[var(--font-gamer)] text-white">
                      {formatGds(remainingStockGds)}
                    </p>
                    <p className="text-[11px] text-emerald-300 font-bold">
                      ${remainingUsd.toFixed(2)} USD restant × 155 GDS
                    </p>
                  </div>

                  {/* 4. MARGE RÉELLE GLOBALE (NET + MARCHANDISE - DÉPÔTS) */}
                  <div
                    className={`p-5 rounded-2xl border space-y-2 ${
                      realGlobalMarginGds >= 0
                        ? "bg-gradient-to-br from-blue-600/25 to-emerald-500/25 border-emerald-400/50"
                        : "bg-red-500/15 border-red-500/45"
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-200">
                      Marge Économie PWA
                    </span>
                    <p
                      className={`text-2xl sm:text-3xl font-black font-[var(--font-gamer)] ${
                        realGlobalMarginGds >= 0 ? "text-emerald-300" : "text-red-400"
                      }`}
                    >
                      {realGlobalMarginGds >= 0 ? "+" : ""}
                      {formatGds(realGlobalMarginGds)}
                    </p>
                    <p className="text-[11px] text-gray-200 font-bold">
                      (Net + Stock) − Dépôts Topix
                    </p>
                  </div>
                </div>

                {/* BARRE DE PROGRESSION : POURCENTAGE D'ARGENT DÉJÀ ENTRÉ */}
                <div className="p-5 rounded-2xl bg-white/5 border border-blue-500/25 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-blue-300">
                        Pourcentage d&apos;argent déjà entré (Net ÷ Dépôts Topix)
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {formatGds(Math.round(netGds))} net entré sur{" "}
                        {formatGds(Math.round(depositsGds))} déposé dans Topix • Bilan total (Net +
                        Marchandise) :{" "}
                        <strong className="text-white">{formatGds(totalAssetGds)}</strong>
                      </p>
                    </div>
                    <span
                      className={`text-2xl sm:text-3xl font-black font-[var(--font-gamer)] ${
                        recoveryPct >= 100 ? "text-emerald-400" : "text-blue-300"
                      }`}
                    >
                      {recoveryPct.toFixed(1)} %
                    </span>
                  </div>

                  <div className="w-full h-3 rounded-full bg-black/60 overflow-hidden border border-white/10">
                    <div
                      className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-500"
                      style={{ width: `${Math.min(100, Math.max(0, recoveryPct))}%` }}
                    />
                  </div>
                </div>

                {/* VENTILATION DES ENTRÉES INCLUSES VS DÉPÔTS PORTEFEUILLES EXCLUS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-white/10 text-xs">
                  <div className="p-3.5 rounded-xl bg-white/5 flex items-center justify-between">
                    <span className="text-gray-400">Ventes Clients (Kobara)</span>
                    <span className="font-black text-white">
                      {formatGds(Math.round(economy?.breakdown.clientGamingSalesGds || 0))}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/5 flex items-center justify-between">
                    <span className="text-gray-400">Achats Revendeurs</span>
                    <span className="font-black text-emerald-400">
                      {formatGds(Math.round(economy?.breakdown.resellerPurchasesGds || 0))}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/5 flex items-center justify-between">
                    <span className="text-gray-400">Cartes Meru</span>
                    <span className="font-black text-blue-300">
                      {formatGds(Math.round(economy?.breakdown.meruSalesGds || 0))}
                    </span>
                  </div>
                  <div className="p-3.5 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between">
                    <span className="text-gray-500">Dépôts Portefeuilles (exclus)</span>
                    <span className="font-bold text-gray-400">
                      {formatGds(Math.round(economy?.breakdown.excludedWalletDepositsGds || 0))}
                    </span>
                  </div>
                </div>
              </div>

              {/* AJOUTER MANUELLEMENT UN DÉPÔT TOPIX EN GOURDES + HISTORIQUE */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <form
                  onSubmit={handleAddTopixDeposit}
                  className="lg:col-span-5 bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-blue-500/20 rounded-3xl p-6 space-y-4 shadow-xl"
                >
                  <h3 className="text-lg font-black uppercase font-[var(--font-gamer)] flex items-center gap-2">
                    <ArrowDownCircle size={20} className="text-emerald-500" />
                    Ajouter un Dépôt Topix (GDS)
                  </h3>
                  <p className="text-xs text-gray-500">
                    Entre manuellement chaque dépôt que tu effectues sur Topix en Gourdes (GDS). Le
                    système recalcule aussitôt le % d&apos;argent déjà entré et ta marge.
                  </p>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                      Montant déposé sur Topix en Gourdes (GDS) *
                    </label>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      required
                      value={depositGds}
                      onChange={(e) => setDepositGds(e.target.value)}
                      placeholder="Ex: 15500"
                      className="w-full bg-gray-50 dark:bg-black/40 border border-emerald-500/40 rounded-xl px-4 py-3.5 text-base font-black"
                    />
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {[2500, 5000, 10000, 15500, 25000].map((v) => (
                      <button
                        key={v}
                        type="button"
                        onClick={() => setDepositGds(String(v))}
                        className="px-3 py-1.5 rounded-lg bg-gray-100 dark:bg-white/5 hover:bg-emerald-500/20 border border-gray-200 dark:border-white/10 text-[11px] font-black"
                      >
                        {formatGds(v)}
                      </button>
                    ))}
                  </div>

                  <input
                    type="text"
                    maxLength={180}
                    value={depositNote}
                    onChange={(e) => setDepositNote(e.target.value)}
                    placeholder="Note (optionnel, ex. Dépôt Topix #1)"
                    className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-xs"
                  />

                  <button
                    type="submit"
                    disabled={savingDeposit}
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg disabled:opacity-60"
                  >
                    {savingDeposit ? (
                      <Loader2 className="animate-spin" size={16} />
                    ) : (
                      <PlusCircle size={16} />
                    )}
                    Ajouter ce dépôt (GDS)
                  </button>
                </form>

                {/* HISTORIQUE DES DÉPÔTS MANUELS TOPIX */}
                <div className="lg:col-span-7 bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-blue-500/20 rounded-3xl p-6 shadow-xl space-y-4">
                  <h3 className="text-lg font-black uppercase font-[var(--font-gamer)]">
                    Dépôts Topix enregistrés ({topixDeposits.length})
                  </h3>

                  {topixDeposits.length === 0 ? (
                    <p className="text-sm text-gray-500 py-10 text-center">
                      Aucun dépôt Topix enregistré pour le moment. Saisis ton premier dépôt en
                      Gourdes à gauche pour afficher le % déjà entré.
                    </p>
                  ) : (
                    <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                      {topixDeposits.map((d) => (
                        <div
                          key={d.id}
                          className="p-4 rounded-2xl bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <span className="font-black text-sm text-amber-600 dark:text-amber-300">
                              {formatGds(Math.round(d.amount_gds))}
                            </span>
                            <p className="text-xs text-gray-600 dark:text-gray-300 truncate">
                              {d.note || "Dépôt manuel Topix"}
                            </p>
                            <p className="text-[10px] text-gray-400">
                              {new Date(d.deposited_at).toLocaleString("fr-FR")}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={deletingDepositId === d.id}
                            onClick={() => handleDeleteTopixDeposit(d.id)}
                            aria-label="Supprimer ce dépôt Topix"
                            className="p-2.5 rounded-xl bg-red-500/10 hover:bg-red-600 text-red-500 hover:text-white transition-colors shrink-0 disabled:opacity-50"
                          >
                            {deletingDepositId === d.id ? (
                              <Loader2 size={14} className="animate-spin" />
                            ) : (
                              <Trash2 size={14} />
                            )}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()
      ) : activeFolder === "modifications" ? (
        /* DOSSIER MODIFICATIONS : PUBLICITÉS PHOTO/VIDÉO 15s + BLOQUER / SUPPRIMER REVENDEURS */
        <div className="space-y-8">
          {/* SECTION 1 : AJOUTER & GÉRER LES PUBLICITÉS (PHOTOS / VIDÉOS 15s) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleCreatePromo}
              className="lg:col-span-5 bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-blue-500/20 rounded-3xl p-6 space-y-4 shadow-xl"
            >
              <div className="flex items-center gap-2">
                <Megaphone size={20} className="text-emerald-500" />
                <h2 className="text-lg font-black uppercase font-[var(--font-gamer)]">
                  Ajouter une Publicité (15 s)
                </h2>
              </div>
              <p className="text-xs text-gray-500">
                Apparaît sur la page d&apos;accueil puis dans le petit quadrant flottant pendant 15
                secondes.
              </p>

              <input
                type="text"
                required
                value={promoTitle}
                onChange={(e) => setPromoTitle(e.target.value)}
                placeholder="Titre de la promotion *"
                className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-bold"
              />

              <textarea
                rows={2}
                value={promoDesc}
                onChange={(e) => setPromoDesc(e.target.value)}
                placeholder="Description courte (optionnel)"
                className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm"
              />

              {/* Type Photo ou Vidéo 15s */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPromoType("image")}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 border ${
                    promoType === "image"
                      ? "bg-blue-600 text-white border-blue-500"
                      : "bg-gray-50 dark:bg-black/40 border-gray-200 dark:border-white/10 text-gray-500"
                  }`}
                >
                  <ImageIcon size={15} /> Photo
                </button>
                <button
                  type="button"
                  onClick={() => setPromoType("video")}
                  className={`py-2.5 px-3 rounded-xl text-xs font-black uppercase flex items-center justify-center gap-1.5 border ${
                    promoType === "video"
                      ? "bg-emerald-600 text-white border-emerald-500"
                      : "bg-gray-50 dark:bg-black/40 border-gray-200 dark:border-white/10 text-gray-500"
                  }`}
                >
                  <Film size={15} /> Vidéo 15 s
                </button>
              </div>

              {/* Upload fichier depuis téléphone / PC */}
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Téléverser depuis ton appareil (max 25 Mo)
                </label>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={
                    promoType === "video"
                      ? "video/mp4,video/webm,video/quicktime"
                      : "image/jpeg,image/png,image/webp,image/gif"
                  }
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setPromoFile(f);
                    if (f?.type.startsWith("video/")) setPromoType("video");
                    if (f?.type.startsWith("image/")) setPromoType("image");
                  }}
                  className="w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:bg-blue-600 file:text-white file:font-black file:text-[11px] bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl p-2"
                />
              </div>

              {/* Ou URL directe */}
              <input
                type="url"
                value={promoUrl}
                onChange={(e) => setPromoUrl(e.target.value)}
                placeholder="Ou colle une URL photo/vidéo (https://...)"
                className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-xs"
              />

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                    {promoType === "image" ? "Durée photo (fixe)" : "Durée vidéo (sec.)"}
                  </label>
                  {promoType === "image" ? (
                    <div className="w-full bg-emerald-500/10 border border-emerald-500/35 text-emerald-600 dark:text-emerald-400 rounded-xl px-3 py-2.5 text-sm font-black">
                      2,5 s (auto)
                    </div>
                  ) : (
                    <input
                      type="number"
                      min={3}
                      max={60}
                      value={promoDuration}
                      onChange={(e) => setPromoDuration(e.target.value)}
                      className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-sm font-black"
                    />
                  )}
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Lien au clic
                  </label>
                  <input
                    type="text"
                    value={promoLink}
                    onChange={(e) => setPromoLink(e.target.value)}
                    placeholder="/dashboard/topup"
                    className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={uploadingPromo}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg disabled:opacity-60"
              >
                {uploadingPromo ? (
                  <Loader2 className="animate-spin" size={16} />
                ) : (
                  <Upload size={16} />
                )}
                Publier la publicité
              </button>
            </form>

            {/* LISTE DES PUBLICITÉS PUBLIÉES */}
            <div className="lg:col-span-7 bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-blue-500/20 rounded-3xl p-6 shadow-xl space-y-4">
              <h2 className="text-lg font-black uppercase font-[var(--font-gamer)]">
                Publicités actives &amp; archivées ({promotions.length})
              </h2>

              {promotions.length === 0 ? (
                <p className="text-sm text-gray-500 py-10 text-center">
                  Aucune publicité publiée pour le moment. Ajoute ta première photo ou vidéo 15 s à
                  gauche.
                </p>
              ) : (
                <div className="space-y-3">
                  {promotions.map((p) => (
                    <div
                      key={p.id}
                      className="p-3.5 rounded-2xl bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center gap-4"
                    >
                      <div className="w-full sm:w-28 aspect-video rounded-xl overflow-hidden bg-black shrink-0 relative">
                        {p.media_type === "video" ? (
                          <video
                            src={p.media_url}
                            muted
                            playsInline
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={p.media_url}
                            alt={p.title}
                            className="w-full h-full object-cover"
                          />
                        )}
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-black text-emerald-400 uppercase">
                          {p.media_type === "video" ? `Vidéo • ${p.duration_seconds}s` : "Photo • 2.5s"}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-black text-sm truncate">{p.title}</p>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase ${
                              p.is_active
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : "bg-gray-500/15 text-gray-500"
                            }`}
                          >
                            {p.is_active ? "Visible" : "Masquée"}
                          </span>
                        </div>
                        {p.description && (
                          <p className="text-xs text-gray-500 truncate mt-0.5">{p.description}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={actingPromoId === p.id}
                          onClick={() => handleTogglePromo(p)}
                          className="px-3 py-2 rounded-xl bg-blue-600/15 text-blue-600 dark:text-blue-400 hover:bg-blue-600 hover:text-white text-[11px] font-black uppercase flex items-center gap-1 transition-colors"
                        >
                          {p.is_active ? <EyeOff size={13} /> : <Eye size={13} />}
                          {p.is_active ? "Masquer" : "Activer"}
                        </button>
                        <button
                          type="button"
                          disabled={actingPromoId === p.id}
                          onClick={() => handleDeletePromo(p)}
                          className="px-3 py-2 rounded-xl bg-red-500/15 text-red-500 hover:bg-red-600 hover:text-white text-[11px] font-black uppercase flex items-center gap-1 transition-colors"
                        >
                          <Trash2 size={13} />
                          Supprimer
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* SECTION 2 : BLOQUER / DÉBLOQUER / SUPPRIMER LES COMPTES REVENDEURS */}
          <div className="bg-[#050811] text-white border border-blue-500/30 rounded-3xl p-6 shadow-xl space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                  Contrôle d&apos;accès revendeurs
                </p>
                <h2 className="text-lg font-black uppercase font-[var(--font-gamer)]">
                  Bloquer ou Supprimer un compte Revendeur ({resellers.length})
                </h2>
              </div>
              <p className="text-xs text-gray-400">
                Un revendeur bloqué ne peut plus se connecter ni dépenser son portefeuille.
              </p>
            </div>

            {resellers.length === 0 ? (
              <p className="text-sm text-gray-400 py-6 text-center">
                Aucun compte revendeur enregistré.
              </p>
            ) : (
              <div className="space-y-3">
                {resellers.map((r) => {
                  const busy = actingResellerId === r.id;
                  const confirming = confirmDeleteId === r.id;
                  return (
                    <div
                      key={r.id}
                      className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-4"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-black text-sm">{r.full_name || "Revendeur"}</p>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              r.is_blocked
                                ? "bg-red-500/20 text-red-400 border border-red-500/40"
                                : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                            }`}
                          >
                            {r.is_blocked ? "Bloqué" : "Actif"}
                          </span>
                          {r.wallet_number && (
                            <span className="text-[11px] font-mono text-blue-400 font-bold">
                              ID {r.wallet_number}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-400 truncate">{r.email}</p>
                        <p className="text-xs font-black text-emerald-400">
                          Solde : {formatGds(Number(r.wallet_balance_gds || 0))}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleBlockReseller(r)}
                          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase flex items-center gap-1.5 transition-colors disabled:opacity-60 ${
                            r.is_blocked
                              ? "bg-emerald-600 hover:bg-emerald-500 text-white"
                              : "bg-amber-500/20 hover:bg-amber-500 text-amber-300 hover:text-black border border-amber-500/40"
                          }`}
                        >
                          {busy ? (
                            <Loader2 className="animate-spin" size={14} />
                          ) : r.is_blocked ? (
                            <ShieldCheck size={14} />
                          ) : (
                            <Ban size={14} />
                          )}
                          {r.is_blocked ? "Débloquer" : "Bloquer"}
                        </button>

                        {confirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeleteReseller(r)}
                              className="px-3.5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black uppercase"
                            >
                              Confirmer suppression
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-3 py-2.5 rounded-xl bg-white/10 text-gray-300 text-xs font-bold uppercase"
                            >
                              Annuler
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmDeleteId(r.id)}
                            className="px-4 py-2.5 rounded-xl bg-red-600/20 hover:bg-red-600 text-red-400 hover:text-white border border-red-500/40 text-xs font-black uppercase flex items-center gap-1.5 transition-colors disabled:opacity-60"
                          >
                            <Trash2 size={14} />
                            Supprimer
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* DOSSIER MESSAGES / CHAT CLIENTS & REVENDEURS */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LISTE DES CONVERSATIONS */}
          <div className="lg:col-span-4 bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-blue-500/20 rounded-3xl p-4 shadow-xl space-y-3 max-h-[680px] overflow-y-auto">
            <div className="flex items-center justify-between px-1">
              <h2 className="text-sm font-black uppercase font-[var(--font-gamer)] flex items-center gap-2">
                <MessageCircle size={16} className="text-emerald-500" />
                Conversations ({chatThreads.length})
              </h2>
              <button
                type="button"
                onClick={loadChatThreads}
                className="text-[10px] font-black uppercase text-blue-500 hover:underline"
              >
                Rafraîchir
              </button>
            </div>

            {chatThreads.length === 0 ? (
              <p className="text-xs text-gray-500 text-center py-10">
                Aucun message reçu pour le moment. Dès qu&apos;un client ou revendeur clique sur
                « Chat Admin », sa conversation apparaîtra ici.
              </p>
            ) : (
              <div className="space-y-2">
                {chatThreads.map((t) => {
                  const selected = selectedChatUserId === t.userId;
                  return (
                    <button
                      key={t.userId}
                      type="button"
                      onClick={() => {
                        setSelectedChatUserId(t.userId);
                        loadChatMessages(t.userId, false);
                      }}
                      className={`w-full text-left p-3.5 rounded-2xl border transition-all space-y-1 ${
                        selected
                          ? "bg-gradient-to-r from-blue-600/20 to-emerald-500/20 border-emerald-500/50"
                          : "bg-gray-50 dark:bg-black/40 border-gray-200 dark:border-white/10 hover:border-blue-500/40"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-xs truncate">{t.fullName}</span>
                        {t.unreadCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-black text-[10px] font-black shrink-0">
                            {t.unreadCount}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9px] font-black uppercase ${
                            t.role === "reseller"
                              ? "bg-blue-600/20 text-blue-400"
                              : "bg-emerald-500/15 text-emerald-500"
                          }`}
                        >
                          {t.role === "reseller" ? "Revendeur" : "Client"}
                        </span>
                        {t.email && (
                          <span className="text-[10px] text-gray-500 truncate">{t.email}</span>
                        )}
                      </div>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                        {t.lastSenderRole === "admin" ? "Vous : " : ""}
                        {t.lastMessage}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* FIL DE DISCUSSION ACTIF */}
          <div className="lg:col-span-8 bg-[#050811] text-white border border-emerald-500/30 rounded-3xl shadow-xl flex flex-col min-h-[480px] max-h-[680px] overflow-hidden">
            {!selectedChatUserId ? (
              <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-2 text-gray-400">
                <MessageCircle size={32} className="text-emerald-400" />
                <p className="text-sm font-bold text-white">Sélectionne une conversation</p>
                <p className="text-xs max-w-sm">
                  Clique sur un client ou un revendeur dans la liste à gauche pour lire ses messages
                  et lui répondre en direct.
                </p>
              </div>
            ) : (
              <>
                {/* En-tête conversation */}
                {(() => {
                  const activeThread = chatThreads.find((t) => t.userId === selectedChatUserId);
                  return (
                    <div className="px-5 py-4 bg-gradient-to-r from-[#06256e] to-emerald-600/90 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-black truncate">
                          {activeThread?.fullName || "Client AYZENO"}
                        </p>
                        <p className="text-[11px] text-emerald-100 truncate">
                          {activeThread?.role === "reseller" ? "Revendeur" : "Client"}
                          {activeThread?.email ? ` • ${activeThread.email}` : ""}
                          {activeThread?.walletNumber ? ` • ID ${activeThread.walletNumber}` : ""}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => loadChatMessages(selectedChatUserId, false)}
                        className="p-2 rounded-xl bg-black/30 hover:bg-black/50 text-white"
                        aria-label="Actualiser la discussion"
                      >
                        <RefreshCw size={15} className={loadingChatMsgs ? "animate-spin" : ""} />
                      </button>
                    </div>
                  );
                })()}

                {/* Messages */}
                <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-[#070b14]">
                  {loadingChatMsgs && chatMessages.length === 0 ? (
                    <div className="py-12 flex justify-center">
                      <Loader2 className="animate-spin text-emerald-400" size={26} />
                    </div>
                  ) : chatMessages.length === 0 ? (
                    <p className="text-xs text-gray-500 text-center py-10">
                      Aucun message dans ce fil.
                    </p>
                  ) : (
                    chatMessages.map((m) => {
                      const fromAdmin = m.sender_role === "admin";
                      return (
                        <div
                          key={m.id}
                          className={`flex flex-col ${fromAdmin ? "items-end" : "items-start"}`}
                        >
                          <div
                            className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed break-words ${
                              fromAdmin
                                ? "bg-gradient-to-r from-blue-600 to-emerald-600 text-white rounded-br-sm"
                                : "bg-white/10 text-gray-100 border border-blue-500/25 rounded-bl-sm"
                            }`}
                          >
                            <p className="whitespace-pre-wrap">{m.message}</p>
                          </div>
                          <span className="text-[10px] text-gray-500 mt-1 px-1">
                            {fromAdmin ? "Admin" : m.sender_name || "Client"} •{" "}
                            {new Date(m.created_at).toLocaleString("fr-FR", {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                      );
                    })
                  )}
                  <div ref={chatBottomRef} />
                </div>

                {/* Réponse Admin + Sélecteur d'émojis */}
                <div className="relative bg-[#050811] border-t border-white/10">
                  {showEmojiPicker && (
                    <div className="px-4 pt-3 pb-2 border-b border-white/10 bg-[#070b14]">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                          Émojis rapides
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowEmojiPicker(false)}
                          className="text-[10px] font-bold text-gray-400 hover:text-white"
                        >
                          Fermer
                        </button>
                      </div>
                      <div className="grid grid-cols-8 sm:grid-cols-12 gap-1.5">
                        {ADMIN_CHAT_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              setChatReply((prev) => `${prev}${emoji}`);
                              chatInputRef.current?.focus();
                            }}
                            className="h-9 rounded-xl bg-white/5 hover:bg-emerald-500/20 border border-white/10 hover:border-emerald-400/50 text-lg flex items-center justify-center transition-transform active:scale-90"
                            aria-label={`Insérer ${emoji}`}
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <form
                    onSubmit={handleSendAdminReply}
                    className="p-4 flex items-center gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker((v) => !v)}
                      aria-label="Ouvrir les émojis"
                      title="Ajouter un émoji"
                      className={`p-3 rounded-xl border transition-colors shrink-0 ${
                        showEmojiPicker
                          ? "bg-emerald-500/20 border-emerald-400 text-emerald-300"
                          : "bg-white/5 border-white/15 text-gray-300 hover:text-emerald-300 hover:border-emerald-400/50"
                      }`}
                    >
                      <Smile size={17} />
                    </button>
                    <input
                      ref={chatInputRef}
                      type="text"
                      maxLength={1000}
                      value={chatReply}
                      onChange={(e) => setChatReply(e.target.value)}
                      placeholder="Répondre au client en temps réel..."
                      className="flex-1 bg-white/5 border border-white/15 focus:border-emerald-400 outline-none rounded-xl px-4 py-3 text-xs text-white placeholder:text-gray-500"
                    />
                    <button
                      type="submit"
                      disabled={sendingReply || !chatReply.trim()}
                      className="px-4 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white text-xs font-black uppercase flex items-center gap-1.5 disabled:opacity-40 shrink-0"
                    >
                      {sendingReply ? (
                        <Loader2 className="animate-spin" size={15} />
                      ) : (
                        <Send size={15} />
                      )}
                      Envoyer
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
