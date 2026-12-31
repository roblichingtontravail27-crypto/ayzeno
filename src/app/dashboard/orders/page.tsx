"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Search,
  CheckCircle,
  Clock,
  XCircle,
  Copy,
  ArrowUpRight,
  ArrowDownLeft,
  Loader2,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { supabase } from "@/utils/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { formatGds } from "@/lib/catalog";

interface AyzenoOrder {
  id: string;
  reference: string | null;
  service_type: string | null;
  game: string | null;
  package_label: string | null;
  player_id: string | null;
  player_nickname: string | null;
  amount_gds: number | null;
  payment_method: string | null;
  payment_status: string | null;
  status: string | null;
  created_at: string;
}

function normalizeStatus(status?: string | null) {
  const s = String(status || "en_attente").toLowerCase();
  if (s === "terminee" || s === "completed" || s === "validee") return "completed";
  if (s === "annulee" || s === "failed" || s === "refusee") return "failed";
  return "pending";
}

function getStatusStyle(status: string) {
  switch (status) {
    case "completed":
      return "bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400 border-green-200 dark:border-green-900";
    case "pending":
      return "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/20 dark:text-yellow-400 border-yellow-200 dark:border-yellow-900";
    case "failed":
      return "bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400 border-red-200 dark:border-red-900";
    default:
      return "bg-gray-100 text-gray-700";
  }
}

function getStatusIcon(status: string) {
  switch (status) {
    case "completed":
      return <CheckCircle size={14} />;
    case "pending":
      return <Clock size={14} />;
    case "failed":
      return <XCircle size={14} />;
    default:
      return null;
  }
}

export default function OrdersPage() {
  const { user, session } = useAuth();
  const [orders, setOrders] = useState<AyzenoOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    supabase
      .from("ayzeno_requests")
      .select(
        "id, reference, service_type, game, package_label, player_id, player_nickname, amount_gds, payment_method, payment_status, status, created_at"
      )
      .eq("user_id", user.id)
      .eq("hidden_by_user", false)
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => {
        setOrders(Array.isArray(data) ? (data as AyzenoOrder[]) : []);
        setLoading(false);
      });
  }, [user]);

  const handleClearAll = async () => {
    if (!session?.access_token || clearingAll) return;
    setClearingAll(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/orders/clear", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ mode: "all" }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Impossible d'effacer l'historique.");
      }
      setOrders([]);
      setConfirmClearAll(false);
      setFeedback({ type: "ok", text: "Ton historique de commandes a été effacé." });
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erreur lors de l'effacement.",
      });
    } finally {
      setClearingAll(false);
    }
  };

  const handleDeleteOne = async (orderId: string) => {
    if (!session?.access_token || deletingId) return;
    setDeletingId(orderId);
    setFeedback(null);
    try {
      const res = await fetch("/api/orders/clear", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new Error(data?.error || "Impossible de supprimer cette commande.");
      }
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erreur lors de la suppression.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  const filteredOrders = orders.filter((order) => {
    const norm = normalizeStatus(order.status);
    const matchesStatus = filterStatus === "all" || norm === filterStatus;
    const refStr = (order.reference || order.id || "").toLowerCase();
    const labelStr = `${order.game || ""} ${order.package_label || ""} ${order.player_id || ""}`.toLowerCase();
    const matchesSearch =
      !searchTerm.trim() ||
      refStr.includes(searchTerm.toLowerCase()) ||
      labelStr.includes(searchTerm.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6">
        <div>
          <h1 className="text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter mb-2">
            Historique <span className="text-blue-600 dark:text-cyan-400">Commandes</span>
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">
            Suivez vos achats de jeux et demandes Meru en temps réel.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto">
          <div className="relative w-full sm:w-64 group">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors"
            />
            <input
              type="text"
              placeholder="Rechercher référence, jeu, UID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all shadow-sm"
            />
          </div>

          {orders.length > 0 &&
            (confirmClearAll ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={clearingAll}
                  onClick={handleClearAll}
                  className="px-3.5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {clearingAll ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  Confirmer
                </button>
                <button
                  type="button"
                  disabled={clearingAll}
                  onClick={() => setConfirmClearAll(false)}
                  className="px-3 py-2.5 rounded-xl bg-gray-200 dark:bg-white/10 text-xs font-bold uppercase"
                >
                  Annuler
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="px-4 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-600 text-red-500 hover:text-white border border-red-500/30 text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-1.5 transition-colors shrink-0"
              >
                <Trash2 size={14} /> Effacer l&apos;historique
              </button>
            ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
            feedback.type === "ok"
              ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
              : "bg-red-500/10 text-red-500 border-red-500/30"
          }`}
        >
          {feedback.type === "ok" ? <CheckCircle2 size={15} /> : <AlertCircle size={15} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* FILTRES */}
      <div className="flex gap-2 overflow-x-auto pb-2 border-b border-gray-200 dark:border-white/5">
        {[
          { id: "all", label: "Tout" },
          { id: "completed", label: "Terminé" },
          { id: "pending", label: "En cours / En attente" },
          { id: "failed", label: "Annulé" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterStatus(tab.id)}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-widest border-b-2 transition-all whitespace-nowrap ${
              filterStatus === tab.id
                ? "border-blue-600 text-blue-600 dark:text-white"
                : "border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TABLEAU */}
      <div className="bg-white dark:bg-[#111] border border-gray-200 dark:border-white/5 rounded-3xl shadow-xl overflow-hidden">
        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 className="animate-spin text-blue-600" size={32} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap">
              <thead>
                <tr className="bg-gray-50 dark:bg-white/5 text-left border-b border-gray-100 dark:border-white/5">
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Référence
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Service / Produit
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Date
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Montant
                  </th>
                  <th className="px-6 py-4 text-[10px] font-black uppercase tracking-widest text-gray-400 text-right">
                    Statut
                  </th>
                  <th className="px-4 py-4 text-[10px] font-black uppercase tracking-widest text-gray-400 text-right">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {filteredOrders.map((order, index) => {
                  const norm = normalizeStatus(order.status);
                  const isWalletTopup = order.service_type === "wallet_topup";
                  const ref = order.reference || order.id.slice(0, 8).toUpperCase();
                  const label =
                    order.package_label ||
                    (order.game ? `${order.game} Top-Up` : order.service_type === "meru_card" ? "Carte Meru" : "Service AYZENO");

                  return (
                    <motion.tr
                      key={order.id}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: Math.min(index * 0.03, 0.3) }}
                      className="hover:bg-gray-50 dark:hover:bg-white/5 transition-colors group"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-gray-500 dark:text-gray-400 font-bold">
                            {ref}
                          </span>
                          <button
                            onClick={() => navigator.clipboard.writeText(ref)}
                            className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-blue-500 transition-all"
                            title="Copier référence"
                          >
                            <Copy size={12} />
                          </button>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                              isWalletTopup
                                ? "bg-blue-100 text-blue-600 dark:bg-blue-900/20"
                                : "bg-blue-100 text-blue-600 dark:bg-blue-950/20"
                            }`}
                          >
                            {isWalletTopup ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                          </div>
                          <div>
                            <p className="font-bold text-sm dark:text-white">{label}</p>
                            {order.player_id && (
                              <p className="text-[11px] text-gray-500">
                                ID: {order.player_id}
                                {order.player_nickname ? ` (${order.player_nickname})` : ""}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-xs text-gray-500 font-medium">
                        {new Date(order.created_at).toLocaleString("fr-FR", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>

                      <td
                        className={`px-6 py-4 font-bold text-sm ${
                          isWalletTopup ? "text-green-500" : "text-gray-900 dark:text-white"
                        }`}
                      >
                        {order.amount_gds ? formatGds(Number(order.amount_gds)) : "—"}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border ${getStatusStyle(norm)}`}
                        >
                          {getStatusIcon(norm)}
                          {norm === "completed"
                            ? "Terminé"
                            : norm === "pending"
                            ? "En attente"
                            : "Annulé"}
                        </span>
                      </td>

                      <td className="px-4 py-4 text-right">
                        <button
                          type="button"
                          disabled={deletingId === order.id}
                          onClick={() => handleDeleteOne(order.id)}
                          aria-label="Effacer cette commande de mon historique"
                          title="Retirer de mon historique"
                          className="p-2 rounded-lg text-gray-400 hover:text-red-500 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                        >
                          {deletingId === order.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                        </button>
                      </td>
                    </motion.tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredOrders.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-gray-500 font-medium">Aucune commande trouvée pour le moment.</p>
          </div>
        )}
      </div>
    </div>
  );
}
