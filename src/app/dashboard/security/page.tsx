"use client";

import { useState } from "react";
import { supabase } from '@/utils/supabase/client';
import { useRouter } from "next/navigation";
import { 
  ShieldAlert, 
  Key, 
  Lock, 
  Trash2, 
  Loader2, 
  CheckCircle,
  AlertTriangle 
} from "lucide-react";
import { motion } from "framer-motion";

export default function SecurityPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{type: 'success' | 'error', text: string} | null>(null);

  // États pour le mot de passe
  const [passwords, setPasswords] = useState({
    newPassword: "",
    confirmPassword: ""
  });

  // État pour la suppression
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // 1. CHANGER LE MOT DE PASSE
  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    if (passwords.newPassword !== passwords.confirmPassword) {
      setMessage({ type: 'error', text: "Les mots de passe ne correspondent pas." });
      setLoading(false);
      return;
    }

    if (passwords.newPassword.length < 6) {
      setMessage({ type: 'error', text: "Le mot de passe doit faire au moins 6 caractères." });
      setLoading(false);
      return;
    }

    try {
      const { error } = await supabase.auth.updateUser({
        password: passwords.newPassword
      });

      if (error) throw error;
      
      setMessage({ type: 'success', text: "Mot de passe mis à jour avec succès !" });
      setPasswords({ newPassword: "", confirmPassword: "" });
    } catch (error: any) {
      setMessage({ type: 'error', text: error.message || "Erreur lors de la mise à jour." });
    } finally {
      setLoading(false);
    }
  };

  // 2. SUPPRIMER LE COMPTE (Simulation Backend requise pour vraie suppression)
  const handleDeleteAccount = async () => {
    setLoading(true);
    try {
        // Note: Pour une vraie suppression, il faut appeler une API Backend (Cloud Function)
        // Car le client Supabase ne permet pas à un utilisateur de se supprimer lui-même par défaut.
        // Ici, on déconnecte juste l'utilisateur pour l'exemple.
        await supabase.auth.signOut();
        router.push("/");
    } catch (error) {
        console.error(error);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
      
      {/* EN-TÊTE */}
      <div>
        <h1 className="text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter mb-2">
          Sécurité <span className="text-purple-600">Compte</span>
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 font-medium">
          Protégez votre compte et gérez vos accès sensibles.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* COLONNE GAUCHE : INFO */}
        <div className="lg:col-span-1 space-y-6">
            <div className="bg-blue-50 dark:bg-blue-900/10 border border-blue-100 dark:border-blue-500/20 p-6 rounded-3xl">
                <ShieldAlert size={32} className="text-blue-500 mb-4" />
                <h3 className="font-bold text-blue-800 dark:text-blue-300 mb-2">Conseil de sécurité</h3>
                <p className="text-xs text-blue-600 dark:text-blue-400 leading-relaxed">
                    Utilisez un mot de passe unique et long. Ne partagez jamais vos identifiants, même avec le support technique.
                </p>
            </div>
        </div>

        {/* COLONNE DROITE : ACTIONS */}
        <div className="lg:col-span-2 space-y-8">
            
            {/* 1. CHANGEMENT MOT DE PASSE */}
            <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white dark:bg-[#111] border border-gray-200 dark:border-white/5 rounded-3xl p-8 shadow-xl"
            >
                <h3 className="text-lg font-bold mb-6 flex items-center gap-2 dark:text-white">
                    <Key size={20} className="text-purple-500" />
                    Changer le mot de passe
                </h3>

                {message && (
                    <div className={`mb-6 p-4 rounded-xl text-sm font-bold flex items-center gap-2 ${
                        message.type === 'success' 
                        ? 'bg-green-100 text-green-700 dark:bg-green-900/20 dark:text-green-400' 
                        : 'bg-red-100 text-red-700 dark:bg-red-900/20 dark:text-red-400'
                    }`}>
                        {message.type === 'success' ? <CheckCircle size={18} /> : <AlertTriangle size={18} />}
                        {message.text}
                    </div>
                )}

                <form onSubmit={handleUpdatePassword} className="space-y-6">
                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-widest text-gray-500">Nouveau mot de passe</label>
                        <div className="relative">
                            <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input 
                                type="password"
                                value={passwords.newPassword}
                                onChange={(e) => setPasswords({...passwords, newPassword: e.target.value})}
                                placeholder="••••••••"
                                className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/50 dark:text-white transition-all"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-widest text-gray-500">Confirmer le mot de passe</label>
                        <div className="relative">
                            <Lock size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input 
                                type="password"
                                value={passwords.confirmPassword}
                                onChange={(e) => setPasswords({...passwords, confirmPassword: e.target.value})}
                                placeholder="••••••••"
                                className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl pl-10 pr-4 py-3 font-medium text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/50 dark:text-white transition-all"
                            />
                        </div>
                    </div>

                    <div className="pt-4 flex justify-end">
                        <button 
                            type="submit" 
                            disabled={loading}
                            className="px-6 py-3 bg-gray-900 dark:bg-white text-white dark:text-black rounded-xl font-bold text-sm hover:opacity-90 transition-opacity flex items-center gap-2 disabled:opacity-70"
                        >
                            {loading ? <Loader2 className="animate-spin" size={18} /> : "Mettre à jour"}
                        </button>
                    </div>
                </form>
            </motion.div>

            {/* 2. DANGER ZONE */}
            <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 }}
                className="bg-red-50 dark:bg-red-900/10 border border-red-100 dark:border-red-500/20 rounded-3xl p-8"
            >
                <h3 className="text-lg font-bold mb-2 flex items-center gap-2 text-red-600 dark:text-red-400">
                    <Trash2 size={20} />
                    Zone de Danger
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
                    La suppression de votre compte est irréversible. Toutes vos données, historique de commandes et crédits restants seront perdus.
                </p>

                {!showDeleteConfirm ? (
                    <button 
                        onClick={() => setShowDeleteConfirm(true)}
                        className="px-6 py-3 bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-500/30 rounded-xl font-bold text-sm hover:bg-red-600 hover:text-white hover:border-red-600 transition-all"
                    >
                        Supprimer mon compte
                    </button>
                ) : (
                    <div className="bg-white dark:bg-black/40 p-4 rounded-xl border border-red-200 dark:border-red-500/30">
                        <p className="text-sm font-bold text-red-600 mb-4 text-center">
                            Êtes-vous vraiment sûr ? Cette action est définitive.
                        </p>
                        <div className="flex gap-3 justify-center">
                            <button 
                                onClick={() => setShowDeleteConfirm(false)}
                                className="px-4 py-2 bg-gray-200 dark:bg-white/10 text-gray-700 dark:text-white rounded-lg text-xs font-bold hover:bg-gray-300 dark:hover:bg-white/20 transition-colors"
                            >
                                Annuler
                            </button>
                            <button 
                                onClick={handleDeleteAccount}
                                className="px-4 py-2 bg-red-600 text-white rounded-lg text-xs font-bold hover:bg-red-700 transition-colors shadow-lg shadow-red-600/30"
                            >
                                Oui, tout supprimer
                            </button>
                        </div>
                    </div>
                )}
            </motion.div>

        </div>

      </div>
    </div>
  );
}