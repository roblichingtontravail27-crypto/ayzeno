"use client";

import { motion } from "framer-motion";
import { ArrowRight, Sparkles, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useLanguage } from "../context/LanguageContext"; // Import du contexte

interface CTAProps {
  title?: string;
  subtitle?: string;
}

export default function CTA({ title, subtitle }: CTAProps) {
  const { t } = useLanguage(); // Activation de la traduction

  return (
    <div className="relative w-full overflow-hidden rounded-[2.5rem] bg-zinc-900 dark:bg-white text-white dark:text-black py-16 px-8 md:px-16 shadow-2xl shadow-purple-500/20">
      
      {/* EFFETS VISUELS DE FOND (GLOWS) */}
      <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/4 w-96 h-96 bg-purple-600/30 dark:bg-purple-600/10 blur-[100px] rounded-full" />
      <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/4 w-96 h-96 bg-cyan-500/20 dark:bg-cyan-500/10 blur-[100px] rounded-full" />

      <div className="relative z-10 flex flex-col items-center text-center">
        
        {/* ICONE ANIMÉE */}
        <motion.div
          animate={{ rotate: [0, 10, -10, 0] }}
          transition={{ duration: 5, repeat: Infinity, ease: "linear" }}
          className="mb-6 p-4 bg-white/10 dark:bg-black/5 rounded-2xl backdrop-blur-md border border-white/10 dark:border-black/5"
        >
          <Sparkles className="w-8 h-8 text-cyan-400 dark:text-purple-600" />
        </motion.div>

        {/* TEXTE PRINCIPAL */}
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-3xl md:text-6xl font-black italic uppercase tracking-tighter mb-6 leading-[0.9]"
        >
          {title || t("PRÊT À JOUER ?", "PARE POU JWE ?")}
        </motion.h2>

        <motion.p
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.2 }}
          className="max-w-2xl text-lg font-medium opacity-80 mb-10 leading-relaxed"
        >
          {subtitle || t(
            "Rejoignez des milliers de joueurs haïtiens. Créez votre compte en 2 minutes et commencez à recharger.",
            "Rejwenn milye jwè ayisyen. Kreye kont ou nan 2 minit epi kòmanse rechaje."
          )}
        </motion.p>

        {/* BOUTON D'ACTION PRINCIPAL (Inscription) */}
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          whileInView={{ scale: 1, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: 0.4 }}
          className="w-full sm:w-auto flex flex-col items-center gap-4"
        >
          <Link href="/auth/register" className="w-full sm:w-auto">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              className="group relative w-full sm:w-auto px-12 py-5 bg-white dark:bg-black text-black dark:text-white rounded-2xl font-black uppercase tracking-widest text-sm flex items-center justify-center gap-3 shadow-[0_20px_40px_rgba(0,0,0,0.3)] transition-all overflow-hidden"
            >
              <span className="relative z-10">{t("Créer mon compte", "Kreye kont mwen")}</span>
              <ArrowRight className="relative z-10 w-5 h-5 group-hover:translate-x-2 transition-transform" />
              
              {/* Effet de brillance au survol */}
              <div className="absolute inset-0 bg-gradient-to-r from-purple-600 to-cyan-500 opacity-0 group-hover:opacity-100 transition-opacity" />
            </motion.button>
          </Link>

          {/* Lien secondaire (Connexion) */}
          <Link href="/auth/login" className="text-sm font-bold text-white/60 dark:text-black/60 hover:text-white dark:hover:text-black transition-colors flex items-center gap-2">
            {t("Déjà membre ?", "Ou gen kont deja ?")} <span className="underline">{t("Se connecter", "Konekte")}</span>
          </Link>
        </motion.div>

        {/* RASSURANCE BAS DE BOUTON */}
        <div className="mt-8 flex items-center gap-2 text-xs font-bold uppercase tracking-widest opacity-60">
          <ShieldCheck className="w-4 h-4" />
          <span>{t("Inscription gratuite • Sécurisé en Haïti", "Enskripsyon gratis • Sekirize an Ayiti")}</span>
        </div>
      </div>
    </div>
  );
}