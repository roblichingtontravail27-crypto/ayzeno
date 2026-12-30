"use client";

import { motion } from "framer-motion";
import { ArrowLeft, Mail, MapPin, Send, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useLanguage } from "../../context/LanguageContext"; // Import du contexte

export default function ContactPage() {
  const { t } = useLanguage(); // Activation de la traduction
  const [formState, setFormState] = useState({ name: "", email: "", message: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    // Simulation d'envoi
    setTimeout(() => {
      setIsSubmitting(false);
      alert(t("Message envoyé ! (Simulation)", "Mesaj voye ! (Similasyon)"));
      setFormState({ name: "", email: "", message: "" });
    }, 1500);
  };

  return (
    <main className="relative min-h-screen w-full bg-[#f8f9fa] dark:bg-[#050505] text-black dark:text-white overflow-hidden flex flex-col transition-colors duration-300">
      
      {/* --- ARRIÈRE-PLAN DÉCORATIF --- */}
      <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-purple-600/10 to-transparent -z-10" />
      <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-cyan-500/5 blur-[100px] rounded-full -z-10" />

      {/* --- 1. BOUTON RETOUR --- */}
      <nav className="w-full p-6 md:p-8 flex items-center z-50">
        <Link href="/" className="group flex items-center gap-3 px-5 py-3 rounded-full bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 hover:border-purple-500/50 backdrop-blur-md transition-all shadow-sm hover:shadow-lg">
          <ArrowLeft size={18} className="text-gray-600 dark:text-gray-300 group-hover:-translate-x-1 transition-transform duration-300" />
          <span className="text-sm font-bold uppercase tracking-widest text-gray-800 dark:text-white">
            {t("Retour à l'accueil", "Retounen nan akèy")}
          </span>
        </Link>
      </nav>

      {/* --- 2. CONTENU PRINCIPAL --- */}
      <div className="flex-grow flex items-center justify-center p-4 md:p-8">
        <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-24 items-center">
          
          {/* COLONNE GAUCHE : INFOS & TEXTE */}
          <motion.div 
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="space-y-8 text-center lg:text-left"
          >
            <div>
              <h1 className="text-4xl md:text-6xl font-black italic uppercase tracking-tighter mb-6 font-[var(--font-gamer)] leading-[0.9]">
                {t("Parlons", "Ann Pale")} <br/>
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-cyan-500">Gaming</span>
              </h1>
              <p className="text-gray-600 dark:text-gray-400 text-lg font-medium max-w-md mx-auto lg:mx-0">
                {t(
                  "Une question sur votre recharge ? Un problème technique ? Notre équipe est là pour vous aider 7j/7.",
                  "Ou gen yon kesyon sou rechaj ou? Yon pwoblèm teknik? Ekip nou an la pou ede w 7/7."
                )}
              </p>
            </div>

            {/* Cartes Info Contact */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-6 rounded-3xl bg-white dark:bg-white/5 border border-gray-100 dark:border-white/10 hover:border-purple-500/30 transition-colors">
                <div className="w-12 h-12 rounded-full bg-purple-100 dark:bg-purple-900/20 flex items-center justify-center mb-4 mx-auto lg:mx-0">
                  <MessageCircle className="text-purple-600 dark:text-purple-400" />
                </div>
                <h3 className="font-bold text-lg mb-1">WhatsApp</h3>
                <p className="text-sm text-gray-500 mb-3">{t("Réponse instantanée", "Repons rapid")}</p>
                <a href="#" className="text-sm font-bold text-purple-600 dark:text-purple-400 uppercase tracking-widest hover:underline">
                  +509 0000 0000
                </a>
              </div>

              <div className="p-6 rounded-3xl bg-white dark:bg-white/5 border border-gray-100 dark:border-white/10 hover:border-cyan-500/30 transition-colors">
                <div className="w-12 h-12 rounded-full bg-cyan-100 dark:bg-cyan-900/20 flex items-center justify-center mb-4 mx-auto lg:mx-0">
                  <Mail className="text-cyan-600 dark:text-cyan-400" />
                </div>
                <h3 className="font-bold text-lg mb-1">{t("Email", "Imèl")}</h3>
                <p className="text-sm text-gray-500 mb-3">{t("Sous 24 heures", "Nan mwens ke 24è")}</p>
                <a href="mailto:contact@AYZENO.com" className="text-sm font-bold text-cyan-600 dark:text-cyan-400 uppercase tracking-widest hover:underline">
                  contact@AYZENO.com
                </a>
              </div>
            </div>

            {/* Localisation */}
            <div className="flex items-center justify-center lg:justify-start gap-3 text-gray-500 dark:text-gray-400 font-medium text-sm">
              <MapPin size={16} />
              <span>{t("Jacmel, Haïti • Disponible 24/7", "Jakmèl, Ayiti • Disponib 24/7")}</span>
            </div>
          </motion.div>

          {/* COLONNE DROITE : FORMULAIRE */}
          <motion.div 
            initial={{ opacity: 0, x: 30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="relative"
          >
            <div className="relative bg-white dark:bg-zinc-900 border border-gray-200 dark:border-white/10 p-8 md:p-10 rounded-[2.5rem] shadow-2xl shadow-purple-500/10">
              
              <h2 className="text-2xl font-black uppercase tracking-tight mb-8 font-[var(--font-gamer)]">
                {t("Envoyer un message", "Voye yon mesaj")}
              </h2>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                  <label htmlFor="name" className="text-xs font-bold uppercase tracking-widest text-gray-500">
                    {t("Nom complet", "Non konplè")}
                  </label>
                  <input 
                    type="text" 
                    id="name"
                    required
                    className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-4 font-medium focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all"
                    placeholder={t("Votre nom", "Non ou")}
                    value={formState.name}
                    onChange={(e) => setFormState({...formState, name: e.target.value})}
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="email" className="text-xs font-bold uppercase tracking-widest text-gray-500">
                    {t("Email", "Imèl")}
                  </label>
                  <input 
                    type="email" 
                    id="email"
                    required
                    className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-4 font-medium focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all"
                    placeholder="exemple@email.com"
                    value={formState.email}
                    onChange={(e) => setFormState({...formState, email: e.target.value})}
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="message" className="text-xs font-bold uppercase tracking-widest text-gray-500">
                    {t("Message", "Mesaj")}
                  </label>
                  <textarea 
                    id="message"
                    required
                    rows={4}
                    className="w-full bg-gray-50 dark:bg-black/20 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-4 font-medium focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all resize-none"
                    placeholder={t("Comment pouvons-nous vous aider ?", "Kijan nou ka ede w ?")}
                    value={formState.message}
                    onChange={(e) => setFormState({...formState, message: e.target.value})}
                  />
                </div>

                <button 
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-5 bg-gradient-to-r from-purple-600 to-cyan-500 text-white rounded-xl font-black uppercase tracking-widest text-sm shadow-lg hover:shadow-purple-500/25 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-3 disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    t("Envoi en cours...", "Ap voye...")
                  ) : (
                    <>
                      {t("Envoyer le message", "Voye mesaj la")} <Send size={16} />
                    </>
                  )}
                </button>
              </form>

            </div>
          </motion.div>

        </div>
      </div>
    </main>
  );
}