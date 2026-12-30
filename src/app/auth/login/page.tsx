"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Loader2, AlertCircle, Mail, Lock } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useLanguage } from "@/context/LanguageContext";

export default function LoginPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: formData.email.trim(),
        password: formData.password,
      });

      if (signInError) throw signInError;

      // Vérifier si une URL de retour (?next=...) existe, sinon orienter l'Admin ou le Dashboard
      const params = new URLSearchParams(window.location.search);
      const rawNext = params.get("next") || "";
      const safeNext = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "";

      let target = safeNext || "/dashboard";
      if (!safeNext && data.user) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .maybeSingle();
        if (prof?.role === "admin") {
          target = "/dashboard/admin";
        }
      }

      router.push(target);
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("Email not confirmed")) {
        setError(t("Votre email n'est pas confirmé.", "Imèl ou a poko konfime."));
      } else if (msg.includes("Invalid login credentials")) {
        setError(t("Email ou mot de passe incorrect.", "Imèl oswa modpas la pa bon."));
      } else {
        setError(msg || t("Impossible de se connecter.", "Nou pa ka konekte w kounye a."));
      }
    } finally {
      setLoading(false);
    }
  };

  if (!mounted) return null;

  return (
    <main className="min-h-screen w-full flex items-center justify-center bg-[#f8f9fa] dark:bg-[#050505] p-4 relative overflow-hidden transition-colors duration-300">
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_bottom,_var(--tw-gradient-stops))] from-blue-950/20 via-[#050505] to-[#050505] -z-10" />
      <div className="absolute top-0 left-0 w-[500px] h-[500px] bg-blue-600/10 blur-[120px] rounded-full -z-10" />

      <div className="w-full max-w-md z-10">
        {/* LOGO AYZENO */}
        <div className="flex justify-center mb-8">
          <Link href="/" className="flex items-center gap-3 transition-transform hover:scale-105">
            <div className="relative h-14 w-14 rounded-2xl overflow-hidden bg-white p-0.5 shadow-lg ring-1 ring-white/20">
              <Image
                src="/assets/ayzeno-logo.jpg"
                alt="AYZENO"
                fill
                className="object-cover rounded-xl"
                priority
              />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-2xl font-black uppercase tracking-tight dark:text-white font-[var(--font-gamer)]">
                AYZENO
              </span>
              <span className="text-[10px] font-bold tracking-[0.26em] text-blue-600 dark:text-cyan-400 uppercase">
                POWER YOUR PLAY
              </span>
            </div>
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/80 dark:bg-zinc-900/60 backdrop-blur-xl border border-gray-200 dark:border-white/10 p-8 rounded-[2rem] shadow-2xl relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-500 to-emerald-500" />

          <div className="text-center mb-8">
            <h1 className="text-3xl font-black uppercase tracking-tighter mb-2 dark:text-white font-[var(--font-gamer)]">
              {t("Connexion", "Koneksyon")}
            </h1>
            <p className="text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400">
              {t("Client • Revendeur • Administrateur", "Kliyan • Revandè • Administratè")}
            </p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              className="mb-6 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-500/30 flex items-start gap-3 text-red-600 dark:text-red-400 text-sm font-bold"
            >
              <AlertCircle size={18} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </motion.div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                {t("Email", "Imèl")}
              </label>
              <div className="relative group">
                <Mail
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-cyan-500 transition-colors"
                />
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                  suppressHydrationWarning
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50 dark:text-white transition-all"
                  placeholder="vous@exemple.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex justify-between items-center">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                  {t("Mot de passe", "Modpas")}
                </label>
              </div>
              <div className="relative group">
                <Lock
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors"
                />
                <input
                  type="password"
                  name="password"
                  autoComplete="current-password"
                  required
                  suppressHydrationWarning
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 mt-6 bg-gradient-to-r from-emerald-500 to-emerald-500 text-white rounded-xl font-black uppercase tracking-widest text-xs shadow-lg hover:shadow-cyan-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : t("Se connecter", "Konekte")}
            </button>
          </form>

          <div className="mt-8 text-center">
            <p className="text-sm text-gray-500 font-medium">
              {t("Pas encore de compte ?", "Ou poko gen kont ?")}{" "}
              <Link
                href="/auth/register"
                className="text-cyan-600 dark:text-emerald-400 font-bold hover:underline"
              >
                {t("S'inscrire", "Kreye youn")}
              </Link>
            </p>
          </div>
        </motion.div>

        <p className="text-center text-[10px] text-gray-400 mt-8 uppercase tracking-widest">
          © AYZENO • {t("Sécurisé par Supabase", "Sekirize pa Supabase")}
        </p>
      </div>
    </main>
  );
}
