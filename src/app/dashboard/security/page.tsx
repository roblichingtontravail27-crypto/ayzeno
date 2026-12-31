"use client";

import { useState } from "react";
import { supabase } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import {
  ShieldAlert,
  Key,
  Lock,
  LogOut,
  Loader2,
  CheckCircle,
  AlertTriangle,
} from "lucide-react";

export default function SecurityPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [signingOutAll, setSigningOutAll] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [passwords, setPasswords] = useState({
    newPassword: "",
    confirmPassword: "",
  });

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (passwords.newPassword !== passwords.confirmPassword) {
      setMessage({ type: "error", text: "Les mots de passe ne correspondent pas." });
      setLoading(false);
      return;
    }

    if (passwords.newPassword.length < 8) {
      setMessage({ type: "error", text: "Le mot de passe doit contenir au moins 8 caractères." });
      setLoading(false);
      return;
    }

    try {
      const { error } = await supabase.auth.updateUser({
        password: passwords.newPassword,
      });

      if (error) throw error;

      setMessage({ type: "success", text: "Mot de passe mis à jour avec succès !" });
      setPasswords({ newPassword: "", confirmPassword: "" });
    } catch (error: unknown) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Erreur lors de la mise à jour.",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSignOutAllDevices = async () => {
    setSigningOutAll(true);
    try {
      await supabase.auth.signOut({ scope: "global" });
      router.replace("/auth/login");
    } catch {
      setSigningOutAll(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-5 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter mb-2">
          Sécurité <span className="text-blue-600 dark:text-emerald-400">Compte</span>
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">
          Protège ton compte AYZENO et gère tes sessions actives.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-blue-600/10 border border-blue-500/25 p-6 rounded-3xl">
            <ShieldAlert size={30} className="text-blue-500 mb-3" />
            <h3 className="font-black text-sm text-blue-700 dark:text-blue-300 mb-2">
              Conseils de sécurité
            </h3>
            <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
              Utilise un mot de passe unique de 8 caractères minimum (lettres + chiffres). Ne partage
              jamais tes identifiants, même avec le support.
            </p>
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          {/* 1. CHANGEMENT MOT DE PASSE */}
          <div className="bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-blue-500/20 rounded-3xl p-6 sm:p-8 shadow-xl">
            <h3 className="text-lg font-black mb-5 flex items-center gap-2 dark:text-white">
              <Key size={19} className="text-emerald-500" />
              Changer le mot de passe
            </h3>

            {message && (
              <div
                className={`mb-5 p-3.5 rounded-xl text-xs font-bold flex items-center gap-2 ${
                  message.type === "success"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30"
                    : "bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30"
                }`}
              >
                {message.type === "success" ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
                {message.text}
              </div>
            )}

            <form onSubmit={handleUpdatePassword} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                  Nouveau mot de passe (8 car. min.)
                </label>
                <div className="relative">
                  <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passwords.newPassword}
                    onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                    placeholder="••••••••"
                    className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50 dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                  Confirmer le mot de passe
                </label>
                <div className="relative">
                  <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={passwords.confirmPassword}
                    onChange={(e) => setPasswords({ ...passwords, confirmPassword: e.target.value })}
                    placeholder="••••••••"
                    className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={loading}
                  className="px-6 py-3 bg-gradient-to-r from-blue-600 to-emerald-500 text-white rounded-xl font-black uppercase tracking-wider text-xs shadow-lg flex items-center gap-2 disabled:opacity-70"
                >
                  {loading ? <Loader2 className="animate-spin" size={16} /> : "Mettre à jour"}
                </button>
              </div>
            </form>
          </div>

          {/* 2. DÉCONNEXION DE TOUS LES APPAREILS */}
          <div className="bg-[#050811] text-white border border-blue-500/25 rounded-3xl p-6 sm:p-8 shadow-xl space-y-4">
            <h3 className="text-base font-black flex items-center gap-2 text-emerald-400">
              <LogOut size={18} />
              Déconnexion de tous les appareils
            </h3>
            <p className="text-xs text-gray-300 leading-relaxed">
              Si tu as connecté ton compte sur un autre téléphone ou ordinateur, déconnecte toutes les
              sessions actives en un clic pour sécuriser ton compte.
            </p>
            <button
              type="button"
              onClick={handleSignOutAllDevices}
              disabled={signingOutAll}
              className="px-5 py-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black uppercase tracking-wider text-xs inline-flex items-center gap-2 disabled:opacity-60"
            >
              {signingOutAll ? <Loader2 className="animate-spin" size={15} /> : <LogOut size={15} />}
              Déconnecter toutes mes sessions
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
