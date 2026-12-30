"use client";

import Link from "next/link";
import { AlertCircle } from "lucide-react";

export default function AuthCodeErrorPage() {
  return (
    <main className="min-h-screen w-full flex items-center justify-center bg-[#050505] text-white p-6">
      <div className="max-w-md w-full bg-zinc-900/70 border border-white/10 rounded-3xl p-8 text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-full bg-red-500/15 text-red-400 flex items-center justify-center">
          <AlertCircle size={32} />
        </div>
        <h1 className="text-2xl font-black uppercase font-[var(--font-gamer)]">
          Lien expiré ou invalide
        </h1>
        <p className="text-sm text-gray-400">
          Le lien de confirmation a expiré ou a déjà été utilisé. Reconnecte-toi ou demande un nouveau lien.
        </p>
        <Link
          href="/auth/login"
          className="inline-block w-full py-3.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-bold text-xs uppercase tracking-widest"
        >
          Retour à la connexion
        </Link>
      </div>
    </main>
  );
}
