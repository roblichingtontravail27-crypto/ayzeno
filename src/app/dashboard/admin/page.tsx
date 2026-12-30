"use client";

import { useEffect, useState, useCallback } from "react";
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
  created_at: string;
}

interface AdminKpis {
  totalClients: number;
  pendingRequests: number;
  diamondsSold: number;
  meruDollarsSold: number;
  totalRevenueGds: number;
}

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
  const [loading, setLoading] = useState(true);
  const [kpis, setKpis] = useState<AdminKpis>({
    totalClients: 0,
    pendingRequests: 0,
    diamondsSold: 0,
    meruDollarsSold: 0,
    totalRevenueGds: 0,
  });
  const [resellers, setResellers] = useState<ResellerRow[]>([]);

  // Formulaire création revendeur
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newInitialGds, setNewInitialGds] = useState("0");
  const [creating, setCreating] = useState(false);

  // Crédit rapide revendeur
  const [creditAmounts, setCreditAmounts] = useState<Record<string, string>>({});
  const [creditingId, setCreditingId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const loadAdminData = useCallback(async () => {
    if (!isAdmin || !session?.access_token) return;
    setLoading(true);
    try {
      const [profilesRes, requestsRes, resellersApiRes] = await Promise.all([
        supabase.from("profiles").select("id, role"),
        supabase
          .from("ayzeno_requests")
          .select("service_type, game, package_label, note, amount_gds, status, payment_status"),
        fetch("/api/admin-resellers", {
          headers: { Authorization: `Bearer ${session.access_token}` },
        }).then((r) => r.json().catch(() => null)),
      ]);

      const profiles = Array.isArray(profilesRes.data) ? profilesRes.data : [];
      const requests = Array.isArray(requestsRes.data) ? requestsRes.data : [];

      let pendingRequests = 0;
      let diamondsSold = 0;
      let meruDollarsSold = 0;
      let totalRevenueGds = 0;

      for (const req of requests) {
        const st = String(req.status || "").toLowerCase();
        const pay = String(req.payment_status || "").toLowerCase();
        const isCancelled = st === "annulee" || st === "failed" || st === "refusee";
        if (st === "recue" || st === "en_attente" || st === "en_cours" || st === "pending") {
          pendingRequests += 1;
        }
        if (!isCancelled) {
          const amt = Number(req.amount_gds || 0);
          if (pay === "paye" || st === "terminee" || st === "en_cours") {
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
    } finally {
      setLoading(false);
    }
  }, [isAdmin, session?.access_token]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  if (!isAdmin) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16 text-center space-y-4">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/15 text-red-500 flex items-center justify-center">
          <Lock size={30} />
        </div>
        <h1 className="text-2xl font-black uppercase font-[var(--font-gamer)]">Accès Administrateur requis</h1>
        <p className="text-sm text-gray-500">Cette page est strictement réservée au compte Administrateur AYZENO.</p>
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

  const kpiCards = [
    { label: "Clients inscrits", value: String(kpis.totalClients), icon: Users, color: "text-cyan-400" },
    { label: "Demandes en cours", value: String(kpis.pendingRequests), icon: Clock, color: "text-amber-400" },
    { label: "Diamants vendus", value: `${kpis.diamondsSold.toLocaleString("fr-FR")} 💎`, icon: Gem, color: "text-sky-400" },
    { label: "Dollars vendus sur Meru", value: `$${kpis.meruDollarsSold.toFixed(2)}`, icon: DollarSign, color: "text-emerald-400" },
    { label: "Argent entré en tout", value: formatGds(kpis.totalRevenueGds), icon: Banknote, color: "text-green-400" },
  ];

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter">
            Tableau <span className="text-blue-600 dark:text-cyan-400">Administrateur</span>
          </h1>
          <p className="text-sm text-gray-500">Indicateurs clés AYZENO &amp; gestion des comptes Revendeurs.</p>
        </div>
        <button
          onClick={loadAdminData}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 text-xs font-black uppercase tracking-wider hover:border-blue-500/40"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Actualiser
        </button>
      </div>

      {/* LES 5 KPI OFFICIELS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {kpiCards.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-2xl p-5 shadow-lg space-y-3"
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

      {feedback && (
        <div
          className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-2 border ${
            feedback.type === "ok"
              ? "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/30"
              : "bg-red-500/10 text-red-500 border-red-500/30"
          }`}
        >
          {feedback.type === "ok" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* CRÉATION + GESTION COMPTES REVENDEURS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleCreateReseller}
          className="lg:col-span-5 bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl p-6 space-y-4 shadow-xl"
        >
          <h2 className="text-lg font-black uppercase font-[var(--font-gamer)] flex items-center gap-2">
            <UserPlus size={20} className="text-blue-500" />
            Créer un compte Revendeur
          </h2>
          <p className="text-xs text-gray-500">
            Seul l&apos;administrateur peut créer un compte Revendeur avec son propre Portefeuille AYZENO.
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
        <div className="lg:col-span-7 bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl p-6 shadow-xl space-y-4">
          <h2 className="text-lg font-black uppercase font-[var(--font-gamer)]">
            Comptes Revendeurs &amp; Portefeuilles ({resellers.length})
          </h2>

          {resellers.length === 0 ? (
            <p className="text-sm text-gray-500 py-8 text-center">Aucun compte revendeur pour le moment.</p>
          ) : (
            <div className="space-y-3">
              {resellers.map((r) => (
                <div
                  key={r.id}
                  className="p-4 rounded-2xl bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="font-black text-sm">{r.full_name || "Revendeur"}</p>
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
                      className="px-3.5 py-2 rounded-xl bg-green-600 hover:bg-green-500 text-white text-xs font-black uppercase flex items-center gap-1.5 disabled:opacity-60"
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
  );
}
