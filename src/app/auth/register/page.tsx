"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/utils/supabase/client";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Loader2, AlertCircle, CheckCircle, User, Mail, Lock, Phone } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useLanguage } from "@/context/LanguageContext";
import { useAuth } from "@/context/AuthContext";

export default function RegisterPage() {
  const { t } = useLanguage();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && user) {
      router.replace("/dashboard");
    }
  }, [authLoading, user, router]);

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    password: "",
  });

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    if (formData.password.length < 6) {
      setError(
        t(
          "Le mot de passe doit contenir au moins 6 caractères.",
          "Modpas la dwe gen omwen 6 karaktè."
        )
      );
      setLoading(false);
      return;
    }

    try {
      const fullName = `${formData.firstName.trim()} ${formData.lastName.trim()}`.trim();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: formData.email.trim(),
        password: formData.password,
        options: {
          data: {
            full_name: fullName,
            first_name: formData.firstName.trim(),
            last_name: formData.lastName.trim(),
            phone: formData.phone.trim() || null,
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (signUpError) throw signUpError;

      // Si l'auto-confirmation est active sur Supabase, connecter directement
      if (data.session) {
        router.replace("/dashboard");
        return;
      }

      setSuccess(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      setError(msg || t("Une erreur est survenue lors de l'inscription.", "Yon erè pase pandan enskripsyon an."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-[100dvh] w-full flex items-center justify-center bg-[#f8f9fa] dark:bg-[#050811] p-4 relative overflow-hidden transition-colors duration-300">
      <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-950/20 via-[#050505] to-[#050505] -z-10" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-cyan-500/10 blur-[120px] rounded-full -z-10" />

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
          transition={{ duration: 0.5 }}
          className="bg-white/80 dark:bg-zinc-900/60 backdrop-blur-xl border border-gray-200 dark:border-white/10 p-8 rounded-[2rem] shadow-2xl relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-600 to-emerald-500" />

          {success ? (
            <div className="text-center py-8">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="w-20 h-20 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-6 text-green-500 border border-green-500/20"
              >
                <CheckCircle size={40} />
              </motion.div>
              <h2 className="text-2xl font-black uppercase tracking-tight mb-4 dark:text-white font-[var(--font-gamer)]">
                {t("Vérifiez vos emails", "Tcheke imèl ou")}
              </h2>
              <p className="text-gray-600 dark:text-gray-400 mb-8 font-medium">
                {t("Un lien de confirmation a été envoyé à", "Nou voye yon lyen konfimasyon bay")}{" "}
                <br />
                <span className="text-blue-600 dark:text-cyan-400 font-bold">{formData.email}</span>.
              </p>
              <Link
                href="/auth/login"
                className="block w-full py-4 bg-gray-900 dark:bg-white text-white dark:text-black rounded-xl font-bold uppercase tracking-widest text-xs hover:opacity-90 transition-opacity"
              >
                {t("Retour à la connexion", "Retounen nan koneksyon")}
              </Link>
            </div>
          ) : (
            <>
              <div className="text-center mb-8">
                <h1 className="text-3xl font-black uppercase tracking-tighter mb-2 dark:text-white font-[var(--font-gamer)]">
                  {t("Créer un compte", "Kreye yon kont")}
                </h1>
                <p className="text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400">
                  {t("Rejoignez l'élite AYZENO", "Vini nan elit AYZENO a")}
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

              <form onSubmit={handleRegister} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                      {t("Prénom", "Prenon")}
                    </label>
                    <div className="relative group">
                      <User
                        size={16}
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors"
                      />
                      <input
                        type="text"
                        required
                        className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all"
                        placeholder="Jean"
                        value={formData.firstName}
                        onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                      {t("Nom", "Siyati")}
                    </label>
                    <div className="relative group">
                      <User
                        size={16}
                        className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors"
                      />
                      <input
                        type="text"
                        required
                        className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all"
                        placeholder="Baptiste"
                        value={formData.lastName}
                        onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                    {t("Téléphone / WhatsApp", "Telefòn / WhatsApp")}
                  </label>
                  <div className="relative group">
                    <Phone
                      size={16}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-cyan-500 transition-colors"
                    />
                    <input
                      type="tel"
                      className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50 dark:text-white transition-all"
                      placeholder="+509 3XXX-XXXX"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                </div>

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
                      required
                      className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/50 dark:text-white transition-all"
                      placeholder="gamer@exemple.com"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase tracking-widest text-gray-500">
                    {t("Mot de passe", "Modpas")}
                  </label>
                  <div className="relative group">
                    <Lock
                      size={16}
                      className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors"
                    />
                    <input
                      type="password"
                      required
                      minLength={6}
                      className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/50 dark:text-white transition-all"
                      placeholder={t("6 caractères min.", "6 karaktè min.")}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-4 mt-6 bg-gradient-to-r from-blue-600 to-emerald-500 text-white rounded-xl font-black uppercase tracking-widest text-xs shadow-lg hover:shadow-blue-500/25 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <Loader2 className="animate-spin" size={18} />
                  ) : (
                    t("Créer mon compte", "Kreye kont mwen")
                  )}
                </button>
              </form>

              <div className="mt-8 text-center">
                <p className="text-sm text-gray-500 font-medium">
                  {t("Déjà membre ?", "Ou gen kont deja ?")}{" "}
                  <Link
                    href="/auth/login"
                    className="text-blue-600 dark:text-cyan-400 font-bold hover:underline"
                  >
                    {t("Se connecter", "Konekte")}
                  </Link>
                </p>
              </div>
            </>
          )}
        </motion.div>

        <p className="text-center text-[10px] text-gray-400 mt-8 uppercase tracking-widest">
          © AYZENO • {t("Sécurisé par Supabase", "Sekirize pa Supabase")}
        </p>
      </div>
    </main>
  );
}
