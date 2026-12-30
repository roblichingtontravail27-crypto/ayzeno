"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { XCircle, ArrowLeft, Gamepad2 } from "lucide-react";

function CheckoutCancelContent() {
  const searchParams = useSearchParams();
  const ref = (searchParams.get("ref") || "").trim().toUpperCase();

  return (
    <div className="max-w-xl mx-auto px-6 py-16">
      <div className="bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl p-8 text-center shadow-2xl space-y-6">
        <div className="w-20 h-20 mx-auto rounded-full bg-red-500/15 text-red-500 border border-red-500/30 flex items-center justify-center">
          <XCircle size={40} />
        </div>

        <div className="space-y-2">
          <h1 className="text-2xl md:text-3xl font-black uppercase font-[var(--font-gamer)]">
            Paiement annulé
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Aucun montant n&apos;a été débité. Tu peux relancer ton paiement Kobara ou choisir un autre moyen quand tu veux.
          </p>
          {ref && (
            <p className="text-xs font-mono text-gray-400 pt-1">Référence : {ref}</p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            href="/dashboard/topup"
            className="flex-1 py-3.5 px-5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2"
          >
            <Gamepad2 size={15} /> Retour au Top-Up
          </Link>
          <Link
            href="/dashboard"
            className="flex-1 py-3.5 px-5 rounded-xl bg-gray-100 dark:bg-white/10 font-bold text-xs uppercase tracking-widest flex items-center justify-center gap-2"
          >
            <ArrowLeft size={15} /> Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutCancelPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-gray-400">Chargement...</div>}>
      <CheckoutCancelContent />
    </Suspense>
  );
}
