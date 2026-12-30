"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import {
  Wallet,
  ArrowUpRight,
  ArrowDownLeft,
  History,
  CreditCard,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Lock,
} from "lucide-react";
import Link from "next/link";
import { supabase } from "@/utils/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { formatGds } from "@/lib/catalog";

interface WalletTx {
  id: string;
  type: string;
  amount_gds: number;
  balance_before: number | null;
  balance_after: number | null;
  reference: string | null;
  note: string | null;
  created_at: string;
}

export default function WalletPage() {
  const { user, profile, hasWallet, walletBalanceGds, refreshProfile } = useAuth();
  const [txs, setTxs] = useState<WalletTx[]>([]);
  const [loadingTx, setLoadingTx] = useState(true);
  const [topupAmount, setTopupAmount] = useState("1000");
  const [provider, setProvider] = useState<"kobara" | "moncash" | "natcash">("kobara");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  useEffect(() => {
    if (!user || !hasWallet) {
      setLoadingTx(false);
      return;
    }
    supabase
      .from("wallet_transactions")
      .select("id, type, amount_gds, balance_before, balance_after, reference, note, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(40)
      .then(({ data }) => {
        setTxs(Array.isArray(data) ? (data as WalletTx[]) : []);
        setLoadingTx(false);
      });
  }, [user, hasWallet]);

  // Règle stricte AYZENO : le Portefeuille est réservé uniquement aux comptes Revendeurs
  if (!hasWallet) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-16 text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-purple-600/15 text-purple-500 flex items-center justify-center">
          <Lock size={30} />
        </div>
        <h1 className="text-2xl font-black uppercase font-[var(--font-gamer)]">
          Portefeuille réservé aux Revendeurs
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Le Portefeuille AYZENO est strictement attribué aux comptes <strong>Revendeurs</strong> créés par l&apos;administrateur. Tu peux continuer à commander tes jeux et ta Carte Meru normalement avec MonCash.
        </p>
        <Link
          href="/dashboard/topup"
          className="inline-block px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 text-white font-black text-xs uppercase tracking-widest"
        >
          Aller vers Gaming Top-Up
        </Link>
      </div>
    );
  }

  const handleWalletTopup = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const amount = Math.round(Number(topupAmount));
    if (!Number.isFinite(amount) || amount < 500) {
      setFeedback({ type: "err", text: "Montant minimum de recharge : 500 GDS." });
      return;
    }

    setSubmitting(true);
    try {
      const reference = `AYZ-WLT-${Date.now().toString(36).toUpperCase().slice(-6)}`;
      const { error } = await supabase.from("ayzeno_requests").insert({
        reference,
        user_id: user?.id,
        service_type: "wallet_topup",
        status: "recue",
        phone: profile?.phone || user?.email || "Revendeur AYZENO",
        package_label: `Recharge Portefeuille Revendeur — ${formatGds(amount)}`,
        amount_gds: amount,
        payment_method: provider,
        payment_status: "en_attente",
        consent: false,
      });
      if (error) throw error;

      const kbRes = await fetch("/api/kobara/create-payment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reference,
          packId: "wallet-topup",
          amountGds: amount,
          provider,
          customerName: profile?.full_name || "Revendeur AYZENO",
          customerEmail: profile?.email || user?.email || undefined,
          customerPhone: profile?.phone || undefined,
        }),
      });
      const kbData = await kbRes.json().catch(() => null);
      if (kbRes.ok && kbData?.checkoutUrl) {
        window.location.href = kbData.checkoutUrl;
        return;
      }

      await refreshProfile();
      setFeedback({
        type: "ok",
        text: `Demande de recharge (${reference}) enregistrée. ${kbData?.message || "Contacte l'administrateur AYZENO pour valider le dépôt."}`,
      });
    } catch (err: unknown) {
      setFeedback({
        type: "err",
        text: err instanceof Error ? err.message : "Erreur lors de la demande de recharge.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter">
            Portefeuille <span className="text-purple-600 dark:text-cyan-400">Revendeur</span>
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">
            Solde dédié aux achats de diamants Free Fire au tarif Revendeur (110 💎 = 135 GDS).
          </p>
        </div>
        <Link
          href="/dashboard/topup?game=Free%20Fire"
          className="px-5 py-3 bg-gradient-to-r from-purple-600 to-cyan-500 text-white rounded-xl font-black text-xs uppercase tracking-widest shadow-lg"
        >
          Acheter Free Fire (135 GDS)
        </Link>
      </div>

      {/* SOLDE & RECHARGE MONCASH */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden bg-gradient-to-br from-purple-700 via-indigo-700 to-cyan-600 rounded-3xl p-8 text-white shadow-2xl"
        >
          <div className="absolute top-0 right-0 p-8 opacity-10">
            <Wallet size={120} />
          </div>
          <div className="relative z-10 flex flex-col justify-between h-full min-h-[170px]">
            <div className="flex justify-between items-start">
              <div className="p-3 bg-white/20 backdrop-blur-md rounded-xl">
                <CreditCard size={24} />
              </div>
              <span className="bg-black/25 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border border-white/15">
                Portefeuille AYZENO
              </span>
            </div>
            <div>
              <p className="text-white/80 text-sm font-medium mb-1">Solde disponible</p>
              <h2 className="text-4xl font-black tracking-tight">{formatGds(walletBalanceGds)}</h2>
            </div>
          </div>
        </motion.div>

        {/* FORMULAIRE RECHARGE MONCASH */}
        <form
          onSubmit={handleWalletTopup}
          className="bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl p-6 md:p-8 shadow-xl space-y-4"
        >
          <h3 className="font-black text-base uppercase font-[var(--font-gamer)]">
            Recharger via Kobara (MonCash / NatCash)
          </h3>
          <p className="text-xs text-gray-500">Montant minimum : 500 GDS • Crédit automatique après paiement.</p>

          <div className="flex gap-2">
            {(["kobara", "moncash", "natcash"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setProvider(p)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase border ${
                  provider === p
                    ? "bg-purple-600 text-white border-purple-600"
                    : "bg-gray-50 dark:bg-black/40 border-gray-200 dark:border-white/10"
                }`}
              >
                {p === "kobara" ? "Kobara (Tous)" : p === "moncash" ? "MonCash" : "NatCash"}
              </button>
            ))}
          </div>

          {feedback && (
            <div
              className={`p-3.5 rounded-xl text-xs font-bold flex items-start gap-2 ${
                feedback.type === "ok"
                  ? "bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/30"
                  : "bg-red-500/10 text-red-500 border border-red-500/30"
              }`}
            >
              {feedback.type === "ok" ? (
                <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
              ) : (
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="flex gap-2 flex-wrap">
            {[500, 1000, 2500, 5000].map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => setTopupAmount(String(v))}
                className={`px-3 py-1.5 rounded-lg text-xs font-black border ${
                  topupAmount === String(v)
                    ? "bg-purple-600 text-white border-purple-600"
                    : "bg-gray-50 dark:bg-black/40 border-gray-200 dark:border-white/10"
                }`}
              >
                {formatGds(v)}
              </button>
            ))}
          </div>

          <input
            type="number"
            min={500}
            max={500000}
            value={topupAmount}
            onChange={(e) => setTopupAmount(e.target.value)}
            className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-black"
          />

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-red-600 to-purple-600 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {submitting ? <Loader2 className="animate-spin" size={16} /> : <Plus size={16} />}
            Recharger via Kobara
          </button>
        </form>
      </div>

      {/* HISTORIQUE DES MOUVEMENTS */}
      <div className="bg-white dark:bg-[#111] border border-gray-200 dark:border-white/5 rounded-3xl p-6 shadow-xl">
        <h3 className="text-lg font-bold flex items-center gap-2 mb-6 dark:text-white">
          <History size={20} className="text-purple-500" />
          Mouvements du Portefeuille
        </h3>

        {loadingTx ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="animate-spin text-purple-500" size={28} />
          </div>
        ) : txs.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-8">Aucun mouvement enregistré.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b border-gray-100 dark:border-white/5">
                  <th className="pb-3 text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Opération
                  </th>
                  <th className="pb-3 text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Référence
                  </th>
                  <th className="pb-3 text-[10px] font-black uppercase tracking-widest text-gray-400">
                    Date
                  </th>
                  <th className="pb-3 text-[10px] font-black uppercase tracking-widest text-gray-400 text-right">
                    Montant
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/5">
                {txs.map((tx) => {
                  const isCredit = Number(tx.amount_gds) >= 0;
                  return (
                    <tr key={tx.id}>
                      <td className="py-3.5">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center ${
                              isCredit
                                ? "bg-green-100 text-green-600 dark:bg-green-900/20"
                                : "bg-red-100 text-red-600 dark:bg-red-900/20"
                            }`}
                          >
                            {isCredit ? <ArrowDownLeft size={14} /> : <ArrowUpRight size={14} />}
                          </div>
                          <div>
                            <p className="font-bold">{tx.note || tx.type}</p>
                            {tx.balance_after !== null && (
                              <p className="text-[11px] text-gray-400">
                                Solde après : {formatGds(Number(tx.balance_after))}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 font-mono text-xs text-gray-500">
                        {tx.reference || "—"}
                      </td>
                      <td className="py-3.5 text-xs text-gray-500">
                        {new Date(tx.created_at).toLocaleString("fr-FR")}
                      </td>
                      <td
                        className={`py-3.5 font-black text-right ${
                          isCredit ? "text-green-500" : "text-red-500"
                        }`}
                      >
                        {isCredit ? "+" : "-"} {formatGds(Math.abs(Number(tx.amount_gds)))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
