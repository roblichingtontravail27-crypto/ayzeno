"use client";

import { useState, useEffect } from "react";
import { supabase } from "@/utils/supabase/client";
import { motion } from "framer-motion";
import { User, Mail, Phone, Save, Loader2, Fingerprint, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";

export default function ProfilePage() {
  const { user, profile, loading, isAdmin, isReseller, refreshProfile } = useAuth();
  const [updating, setUpdating] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [formData, setFormData] = useState({
    fullName: "",
    phone: "",
    email: "",
    id: "",
  });

  useEffect(() => {
    if (user) {
      setFormData({
        fullName:
          profile?.full_name ||
          [user.user_metadata?.first_name, user.user_metadata?.last_name]
            .filter(Boolean)
            .join(" ")
            .trim() ||
          "",
        phone: profile?.phone || user.user_metadata?.phone || "",
        email: profile?.email || user.email || "",
        id: user.id,
      });
    }
  }, [user, profile]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setUpdating(true);
    setMessage(null);

    try {
      const fullName = formData.fullName.trim();
      const phone = formData.phone.trim();

      const { error: authErr } = await supabase.auth.updateUser({
        data: { full_name: fullName, phone: phone || null },
      });
      if (authErr) throw authErr;

      await supabase
        .from("profiles")
        .update({ full_name: fullName, phone: phone || null })
        .eq("id", user.id);

      await refreshProfile();
      setMessage({ type: "success", text: "Profil mis à jour avec succès !" });
    } catch (error: unknown) {
      setMessage({
        type: "error",
        text: error instanceof Error ? error.message : "Erreur lors de la mise à jour.",
      });
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="animate-spin text-purple-600" size={40} />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
      <div>
        <h1 className="text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter mb-2">
          Mon <span className="text-purple-600 dark:text-cyan-400">Profil</span>
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">
          Gérez vos informations personnelles AYZENO.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-1 space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-white dark:bg-[#111] border border-gray-200 dark:border-white/5 rounded-3xl p-6 text-center shadow-xl relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-24 bg-gradient-to-r from-purple-600 to-cyan-500 opacity-20" />
            <div className="relative z-10 -mt-2 mb-4">
              <div className="w-24 h-24 mx-auto rounded-full bg-gray-100 dark:bg-black/50 border-4 border-white dark:border-[#111] flex items-center justify-center text-purple-500">
                <User size={44} />
              </div>
            </div>

            <h3 className="text-xl font-bold dark:text-white mb-1">
              {formData.fullName || "Membre AYZENO"}
            </h3>
            <p className="text-xs text-purple-600 dark:text-cyan-400 uppercase tracking-widest font-black mb-6">
              {isAdmin ? "Administrateur" : isReseller ? "Compte Revendeur" : "Client AYZENO"}
            </p>

            <div className="bg-gray-50 dark:bg-black/20 rounded-xl p-3 text-left">
              <p className="text-[10px] text-gray-400 font-black uppercase tracking-widest mb-1 flex items-center gap-1">
                <Fingerprint size={10} /> ID Unique
              </p>
              <code className="block text-xs font-mono text-purple-600 dark:text-purple-400 break-all select-all">
                {formData.id}
              </code>
            </div>
          </motion.div>

          <Link href="/dashboard/security">
            <div className="bg-gradient-to-r from-blue-900/10 to-blue-600/10 border border-blue-500/20 p-4 rounded-2xl flex items-center gap-4 hover:bg-blue-500/10 transition-colors cursor-pointer group">
              <div className="p-2 bg-blue-500/20 rounded-lg text-blue-500">
                <ShieldCheck size={20} />
              </div>
              <div>
                <h4 className="font-bold text-sm dark:text-blue-100">Sécurité du compte</h4>
                <p className="text-xs text-blue-500/70 group-hover:text-blue-500 transition-colors">
                  Mot de passe &amp; Protection
                </p>
              </div>
            </div>
          </Link>
        </div>

        <div className="lg:col-span-2">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-white dark:bg-[#111] border border-gray-200 dark:border-white/5 rounded-3xl p-8 shadow-xl"
          >
            <h3 className="text-lg font-bold mb-6 flex items-center gap-2 dark:text-white">
              <User size={20} className="text-purple-500" />
              Informations Personnelles
            </h3>

            {message && (
              <div
                className={`mb-6 p-4 rounded-xl text-sm font-bold ${
                  message.type === "success"
                    ? "bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400"
                    : "bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400"
                }`}
              >
                {message.text}
              </div>
            )}

            <form onSubmit={handleUpdateProfile} className="space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-gray-500">
                  Nom complet
                </label>
                <input
                  type="text"
                  value={formData.fullName}
                  onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/50 dark:text-white"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-gray-500">
                  Téléphone / WhatsApp
                </label>
                <div className="relative">
                  <Phone size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+509 3XXX-XXXX"
                    className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold uppercase tracking-widest text-gray-500">
                  Email (Non modifiable)
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    type="email"
                    value={formData.email}
                    disabled
                    className="w-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/5 rounded-xl pl-10 pr-4 py-3 font-medium text-sm text-gray-500 cursor-not-allowed"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-gray-100 dark:border-white/5 flex justify-end">
                <button
                  type="submit"
                  disabled={updating}
                  className="px-6 py-3 bg-gradient-to-r from-purple-600 to-cyan-500 text-white rounded-xl font-bold text-sm shadow-lg flex items-center gap-2 disabled:opacity-70"
                >
                  {updating ? <Loader2 className="animate-spin" size={18} /> : <Save size={18} />}
                  Enregistrer
                </button>
              </div>
            </form>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
