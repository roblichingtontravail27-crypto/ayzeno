"use client";

import { useEffect } from "react";
import { RefreshCw, AlertTriangle } from "lucide-react";

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[AYZENO dashboard error]:", error?.message || error);
  }, [error]);

  return (
    <div className="max-w-md mx-auto my-16 px-6">
      <div className="bg-[#0b101d] text-white border border-emerald-500/30 rounded-3xl p-7 text-center space-y-5 shadow-2xl">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-600/20 border border-blue-500/30 text-emerald-400 flex items-center justify-center">
          <AlertTriangle size={26} />
        </div>
        <div className="space-y-1.5">
          <h2 className="text-lg font-black uppercase font-[var(--font-gamer)]">
            Actualisation nécessaire
          </h2>
          <p className="text-xs text-gray-400 leading-relaxed">
            La page a rencontré un imprévu réseau. Appuie sur Réessayer pour continuer sans rien
            perdre.
          </p>
        </div>
        <button
          type="button"
          onClick={() => reset()}
          className="w-full py-3 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 shadow-lg"
        >
          <RefreshCw size={15} /> Réessayer
        </button>
      </div>
    </div>
  );
}
