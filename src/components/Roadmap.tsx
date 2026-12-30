"use client";

import { motion } from "framer-motion";
import { CheckCircle2, Circle, Rocket, Globe, CreditCard, Gift } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

export default function Roadmap() {
  const { t } = useLanguage();

  const steps = [
    {
      phase: t("Phase 1", "Faz 1"),
      title: t("Lancement Officiel", "Lansman Ofisyèl"),
      status: t("Terminé", "Fini"),
      isCompleted: true,
      description: t(
        "Ouverture de la plateforme avec les top-ups Free Fire et eFootball. Mise en place du support client local 7j/7.",
        "Ouvèti platfòm lan avèk Free Fire ak eFootball. Sèvis kliyan lokal la disponib 7/7 pou tout moun."
      ),
      icon: Rocket,
    },
    {
      phase: t("Phase 2", "Faz 2"),
      title: t("Expansion Services", "Ekstansyon Sèvis yo"),
      status: t("En cours", "N'ap travay sou li"),
      isCompleted: false,
      description: t(
        "Intégration des Cartes Visa Virtuelles, eSIM, Recharges Digicel/Natcom et cartes cadeaux (Netflix, Amazon, Apple).",
        "Nou ajoute Kat Visa Virtuel, eSIM, Rechaj Digicel/Natcom ak tout kat kado yo (Netflix, Amazon, Apple)."
      ),
      icon: CreditCard, // Changé pour refléter les services financiers
    },
    {
      phase: t("Phase 3", "Faz 3"),
      title: t("Programme Fidélité", "Pwogram Fidelite"),
      status: t("Prochainement", "Talè Konsa"),
      isCompleted: false,
      description: t(
        "Lancement de 'AYZENO Rewards'. Gagnez du cashback sur chaque achat de carte de débit ou recharge mobile.",
        "Lansman 'AYZENO Rewards'. Fè pwen ak kòb tounen sou chak kat debi oswa rechaj telefòn ou achte."
      ),
      icon: Gift,
    },
    {
      phase: t("Phase 4", "Faz 4"),
      title: t("Super App Mobile", "Aplikasyon Mobil"),
      status: t("Prévu 2026", "Prevwa pou 2026"),
      isCompleted: false,
      description: t(
        "Une seule application pour gérer votre univers gaming, vos cartes virtuelles et vos forfaits mobiles en un clic.",
        "Yon sèl aplikasyon pou jere tout jwèt ou, kat vityèl ou ak plan telefòn ou yo rapid vit nan men w."
      ),
      icon: Globe,
    },
  ];

  return (
    <div id="roadmap" className="relative py-20 px-6 max-w-6xl mx-auto bg-white dark:bg-[#050505] transition-colors duration-300">
      
      {/* HEADER SECTION (Optionnel pour le contexte) */}
      <div className="text-center mb-16">
        <h2 className="text-3xl font-black uppercase italic tracking-tighter text-gray-900 dark:text-white font-[var(--font-gamer)]">
          {t("NOTRE", "WOUT")} <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-cyan-500">{t("VISION", "NOU")}</span>
        </h2>
      </div>

      {/* Ligne de progression centrale (Desktop) */}
      <div className="hidden lg:block absolute top-[55%] left-0 w-full h-0.5 bg-gray-100 dark:bg-white/10 -translate-y-1/2 -z-0" />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 relative z-10">
        {steps.map((step, index) => (
          <motion.div
            key={index}
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: index * 0.2 }}
            className="relative flex flex-col items-center lg:items-start group"
          >
            {/* Point de connexion / Icône */}
            <div className="relative z-10 flex items-center justify-center w-16 h-16 rounded-full bg-white dark:bg-[#0A0A0A] border-2 border-gray-100 dark:border-white/10 mb-6 transition-all duration-300 group-hover:border-purple-600 dark:group-hover:border-cyan-400 group-hover:shadow-[0_0_20px_rgba(168,85,247,0.2)]">
              <step.icon className={`w-7 h-7 ${step.isCompleted ? "text-purple-600 dark:text-cyan-400" : "text-gray-400"}`} />
              
              {/* Badge Status */}
              <div className="absolute -top-3 flex items-center gap-1 px-3 py-1 rounded-full bg-white dark:bg-black border border-gray-100 dark:border-white/10 shadow-sm">
                {step.isCompleted ? (
                  <CheckCircle2 size={10} className="text-green-500" />
                ) : (
                  <Circle size={10} className="text-gray-400" />
                )}
                <span className="text-[9px] font-black uppercase tracking-tighter text-gray-600 dark:text-gray-300 whitespace-nowrap">
                  {step.status}
                </span>
              </div>
            </div>

            {/* Contenu de la carte */}
            <div className="text-center lg:text-left bg-gray-50 dark:bg-white/5 p-6 rounded-2xl border border-gray-100 dark:border-white/5 w-full h-full hover:border-purple-500/20 transition-colors">
              <span className="text-[10px] font-bold text-purple-600 dark:text-cyan-400 uppercase tracking-[0.3em] mb-2 block">
                {step.phase}
              </span>
              <h3 className="text-lg font-black italic uppercase tracking-tighter text-gray-900 dark:text-white mb-3 font-[var(--font-gamer)]">
                {step.title}
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-400 leading-relaxed font-medium">
                {step.description}
              </p>
            </div>

            {/* Décoration mobile (Ligne verticale) */}
            {index !== steps.length - 1 && (
              <div className="lg:hidden absolute left-1/2 bottom-[-32px] w-0.5 h-8 bg-gray-200 dark:bg-white/10 -translate-x-1/2" />
            )}
          </motion.div>
        ))}
      </div>
      
      {/* Note de clôture rassurance */}
      <motion.div 
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        className="mt-16 p-6 rounded-3xl bg-gradient-to-br from-gray-50 to-white dark:from-white/5 dark:to-transparent border border-gray-100 dark:border-white/5 text-center max-w-2xl mx-auto"
      >
        <p className="text-gray-500 dark:text-gray-400 text-sm italic">
          "{t(
            "Notre objectif est de devenir le hub central du numérique en Haïti d'ici fin 2026.",
            "Objektif nou se tounen pi gwo platfòm dijital an Ayiti anvan fen 2026."
          )}"
        </p>
      </motion.div>
    </div>
  );
}