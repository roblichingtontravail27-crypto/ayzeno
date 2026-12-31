"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import { Loader2, AlertCircle, Mail, Lock, Eye, EyeOff, ShieldCheck } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";

export default function LoginPage() {
  const { t } = useLanguage();
  const { user, isAdmin, loading: authLoading } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  // Si l'utilisateur est déjà connecté, rediriger instantanément
  useEffect(() => {
    if (authLoading || !user) return;
    const params = new URLSearchParams(window.location.search);
    const rawNext = params.get("next") || "";
    const safeNext = rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "";
    router.replace(safeNext || (isAdmin ? "/dashboard/admin" : "/dashboard"));
  }, [authLoading, user, isAdmin, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
      });

      if (signInError) throw signInError;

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

      router.replace(target);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("Email not confirmed")) {
        setError(t("Votre email n'est pas confirmé. Vérifiez votre boîte de réception.", "Imèl ou a poko konfime."));
      } else if (msg.includes("Invalid login credentials")) {
        setError(t("Email ou mot de passe incorrect.", "Imèl oswa modpas la pa bon."));
      } else if (msg.toLowerCase().includes("rate limit") || msg.toLowerCase().includes("too many")) {
        setError(t("Trop de tentatives. Patiente quelques instants avant de réessayer.", "Twòp esè. Tann kèk segond."));
      } else {
        setError(msg || t("Impossible de se connecter.", "Nou pa ka konekte w kounye a."));
      }
      setLoading(false);
    }
  };

  return (
    <main className="min-h-[100dvh] w-full flex items-center justify-center bg-[#f8f9fa] dark:bg-[#050811] p-4 relative overflow-hidden transition-colors duration-300">
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_bottom,_var(--tw-gradient-stops))] from-blue-950/20 via-[#050811] to-[#050811] -z-10" />

      <div className="w-full max-w-md z-10">
        {/* LOGO AYZENO */}
        <div className="flex justify-center mb-7">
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
              <span className="text-[10px] font-bold tracking-[0.26em] text-blue-600 dark:text-emerald-400 uppercase">
                POWER YOUR PLAY
              </span>
            </div>
          </Link>
        </div>

        <div className="bg-white/95 dark:bg-[#0b101d]/95 backdrop-blur-xl border border-gray-200 dark:border-blue-500/20 p-6 sm:p-8 rounded-[2rem] shadow-2xl relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-600 to-emerald-500" />

          <div className="text-center mb-6">
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tighter mb-2 dark:text-white font-[var(--font-gamer)]">
              {t("Connexion", "Koneksyon")}
            </h1>
            <p className="text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400">
              {t("Client • Revendeur • Administrateur", "Kliyan • Revandè • Administratè")}
            </p>
          </div>

          {error && (
            <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-red-600 dark:text-red-400 text-xs font-bold">
              <AlertCircle size={17} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                {t("Email", "Imèl")}
              </label>
              <div className="relative group">
                <Mail
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-emerald-500 transition-colors"
                />
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  inputMode="email"
                  required
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/50 dark:text-white transition-all"
                  placeholder="vous@exemple.com"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                {t("Mot de passe", "Modpas")}
              </label>
              <div className="relative group">
                <Lock
                  size={16}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors"
                />
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  autoComplete="current-password"
                  required
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-11 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all"
                  placeholder="••••••••"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label="Afficher ou masquer le mot de passe"
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 dark:hover:text-white p-1"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-4 mt-4 bg-gradient-to-r from-blue-600 to-emerald-500 text-white rounded-xl font-black uppercase tracking-widest text-xs shadow-lg hover:opacity-95 transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
            >
              {loading ? <Loader2 className="animate-spin" size={18} /> : t("Se connecter", "Konekte")}
            </button>
          </form>

          <div className="mt-6 text-center space-y-2">
            <p className="text-sm text-gray-500 font-medium">
              {t("Pas encore de compte ?", "Ou poko gen kont ?")}{" "}
              <Link
                href="/auth/register"
                className="text-blue-600 dark:text-emerald-400 font-bold hover:underline"
              >
                {t("S'inscrire", "Kreye youn")}
              </Link>
            </p>
            <p className="inline-flex items-center justify-center gap-1 text-[10px] font-bold uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
              <ShieldCheck size={12} /> {t("Connexion chiffrée & sécurisée", "Koneksyon ankripte & sekirize")}
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
