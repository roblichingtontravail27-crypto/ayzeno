"use client";

import { useEffect } from "react";
import { RefreshCw, AlertTriangle, Home } from "lucide-react";
import Link from "next/link";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[AYZENO error boundary]:", error?.message || error);
  }, [error]);

  return (
    <div className="min-h-[100dvh] bg-[#050811] text-white flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#0b101d] border border-emerald-500/30 rounded-3xl p-7 text-center space-y-5 shadow-2xl">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-600/20 border border-blue-500/30 text-emerald-400 flex items-center justify-center">
          <AlertTriangle size={28} />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-black uppercase font-[var(--font-gamer)]">
            Connexion interrompue
          </h1>
          <p className="text-xs text-gray-400 leading-relaxed">
            Une petite erreur réseau ou mise à jour de l&apos;application est survenue. Clique
            ci-dessous pour recharger AYZENO instantanément.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={() => {
              reset();
              if (typeof window !== "undefined") window.location.reload();
            }}
            className="flex-1 py-3 px-4 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-lg"
          >
            <RefreshCw size={15} /> Recharger AYZENO
          </button>
          <Link
            href="/"
            className="py-3 px-4 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2"
          >
            <Home size={15} /> Accueil
          </Link>
        </div>
      </div>
    </div>
  );
}
