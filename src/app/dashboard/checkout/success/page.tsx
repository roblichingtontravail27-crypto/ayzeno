"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { CheckCircle2, Clock, RefreshCw, ArrowRight, Wallet, History } from "lucide-react";
import { supabase } from "@/utils/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { formatGds } from "@/lib/catalog";

interface OrderStatusRow {
  reference: string;
  service_type: string;
  package_label: string | null;
  amount_gds: number | null;
  payment_status: string;
  status: string;
  kobara_payment_id: string | null;
}

function CheckoutSuccessContent() {
  const searchParams = useSearchParams();
  const { refreshProfile, hasWallet } = useAuth();
  const ref = (searchParams.get("ref") || "").trim().toUpperCase();

  const [order, setOrder] = useState<OrderStatusRow | null>(null);
  const [checking, setChecking] = useState(Boolean(ref));

  const fetchStatus = useCallback(async () => {
    if (!ref) return false;
    setChecking(true);
    try {
      const { data } = await supabase
        .from("ayzeno_requests")
        .select("reference, service_type, package_label, amount_gds, payment_status, status, kobara_payment_id")
        .eq("reference", ref)
        .maybeSingle();

      if (data) {
        setOrder(data as OrderStatusRow);
        if (data.payment_status === "paye") {
          await refreshProfile();
          return true;
        }
      }
      return false;
    } finally {
      setChecking(false);
    }
  }, [ref, refreshProfile]);

  useEffect(() => {
    if (!ref) return;
    let active = true;
    let attempts = 0;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      if (!active) return;
      const confirmed = await fetchStatus();
      attempts += 1;
      if (!confirmed && attempts < 6 && active) {
        timerId = setTimeout(poll, 3000);
      }
    };

    poll();
    return () => {
      active = false;
      if (timerId) clearTimeout(timerId);
    };
  }, [ref, fetchStatus]);

  const isConfirmed = order?.payment_status === "paye";

  return (
    <div className="max-w-xl mx-auto px-6 py-16">
      <div className="bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl p-8 text-center shadow-2xl space-y-6">
        <div
          className={`w-20 h-20 mx-auto rounded-full flex items-center justify-center ${
            isConfirmed
              ? "bg-green-500/15 text-green-500 border border-green-500/30"
              : "bg-blue-600/15 text-blue-500 border border-blue-500/30"
          }`}
        >
          {isConfirmed ? <CheckCircle2 size={42} /> : <Clock size={38} className="animate-pulse" />}
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl md:text-3xl font-black uppercase font-[var(--font-gamer)]">
            {isConfirmed ? "Paiement confirmé !" : "Paiement en vérification"}
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {isConfirmed
              ? "Kobara a confirmé ton paiement. Ta commande est prise en charge automatiquement par AYZENO."
              : "Nous attendons la confirmation sécurisée (webhook) de Kobara. Cela prend généralement quelques secondes."}
          </p>
        </div>

        {ref && (
          <div className="rounded-2xl bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 p-4 text-left space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-gray-500">Référence</span>
              <span className="font-mono font-black">{ref}</span>
            </div>
            {order?.package_label && (
              <div className="flex justify-between gap-4">
                <span className="text-gray-500">Service</span>
                <span className="font-bold text-right">{order.package_label}</span>
              </div>
            )}
            {order?.amount_gds && (
              <div className="flex justify-between">
                <span className="text-gray-500">Montant</span>
                <span className="font-black text-blue-600 dark:text-cyan-400">
                  {formatGds(Number(order.amount_gds))}
                </span>
              </div>
            )}
            <div className="flex justify-between">
              <span className="text-gray-500">Statut paiement</span>
              <span
                className={`font-black uppercase ${
                  isConfirmed ? "text-green-500" : "text-amber-500"
                }`}
              >
                {isConfirmed ? "Payé ✓" : "En attente webhook"}
              </span>
            </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          {!isConfirmed && ref && (
            <button
              type="button"
              onClick={() => fetchStatus()}
              disabled={checking}
              className="flex-1 py-3.5 px-5 rounded-xl bg-gray-100 dark:bg-white/10 font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2"
            >
              <RefreshCw size={14} className={checking ? "animate-spin" : ""} />
              Actualiser
            </button>
          )}
          <Link
            href={order?.service_type === "wallet_topup" && hasWallet ? "/dashboard/wallet" : "/dashboard/orders"}
            className="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2"
          >
            {order?.service_type === "wallet_topup" && hasWallet ? (
              <>
                <Wallet size={15} /> Voir mon Portefeuille
              </>
            ) : (
              <>
                <History size={15} /> Mes commandes <ArrowRight size={14} />
              </>
            )}
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-gray-400">Vérification du paiement...</div>}>
      <CheckoutSuccessContent />
    </Suspense>
  );
}
