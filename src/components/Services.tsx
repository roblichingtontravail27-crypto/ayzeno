"use client";

import { motion } from "framer-motion";
import { ShieldCheck, Zap, Headset, Wallet, Globe } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.15 },
  },
};

const itemVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: { y: 0, opacity: 1 },
};

export default function Services() {
  const { t } = useLanguage();

  const services = [
    {
      title: t("Paiement Local Sécurisé", "Peyman Lokal San Pwoblèm"),
      description: t(
        "Payez facilement avec MonCash, NatCash ou par virement bancaire local. Votre argent reste en Haïti, sans frais cachés ni risques internationaux.",
        "Peye fasil ak MonCash, NatCash oswa transfè. Lajan w rete an Ayiti, san frè kache, san risk entènasyonal."
      ),
      icon: Wallet,
      color: "text-green-500",
      bg: "bg-green-500/10",
      border: "group-hover:border-green-500/30",
    },
    {
      title: t("Recharges & Cartes Cadeaux", "Rechaj & Kat Kado"),
      description: t(
        "Accès direct aux recharges mobiles (Digicel/Natcom) et à un vaste catalogue de cartes cadeaux internationales (Netflix, Amazon, Visa).",
        "Aksè dirèk pou rechaj telefòn (Digicel/Natcom) ak tout gwo kat kado entènasyonal yo (Netflix, Amazon, Visa)."
      ),
      icon: Globe,
      color: "text-blue-500",
      bg: "bg-blue-500/10",
      border: "group-hover:border-blue-500/30",
    },
    {
      title: t("Livraison Instantanée", "Resevwa l Rapid Vit"),
      description: t(
        "Dès la validation, vos diamants, crédits ou cartes virtuelles sont envoyés automatiquement. Pas d'attente, pas de 'demain'.",
        "Depi peyman an pase, ou resevwa djamant, kredi oswa kat Visa ou otomatikman. Pa gen tann, pa gen 'demen'."
      ),
      icon: Zap,
      color: "text-yellow-400",
      bg: "bg-yellow-500/10",
      border: "group-hover:border-yellow-500/30",
    },
    {
      title: t("Support Réel 7j/7", "Sèvis Kliyan 7/7"),
      description: t(
        "Un problème ? Une vraie personne vous répond sur WhatsApp en moins de 15 minutes. Nous ne vous laissons jamais seul.",
        "Ou gen yon pwoblèm? Yon moun reyèl ap reponn ou sou WhatsApp nan mwens ke 15 minit. Nou pap janm lage w."
      ),
      icon: Headset,
      color: "text-purple-500",
      bg: "bg-purple-500/10",
      border: "group-hover:border-purple-500/30",
    },
  ];

  return (
    <section id="services" className="w-full py-20 px-6 relative overflow-hidden bg-white dark:bg-[#050505] transition-colors duration-300">
      
      {/* Fond subtil */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-purple-900/5 to-transparent pointer-events-none" />

      <div className="max-w-6xl mx-auto relative z-10">
        
        {/* HEADER */}
        <div className="text-center mb-16">
          <motion.h2 
            initial={{ opacity: 0, y: -20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-3xl md:text-5xl font-black uppercase italic tracking-tighter mb-6 text-gray-900 dark:text-white font-[var(--font-gamer)]"
          >
            {t("POURQUOI C'EST", "POUKISA LI")} <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-cyan-500">{t("SÛR ?", "SEKIRIZE ?")}</span>
          </motion.h2>
          <motion.p
             initial={{ opacity: 0 }}
             whileInView={{ opacity: 1 }}
             viewport={{ once: true }}
             className="max-w-2xl mx-auto text-gray-600 dark:text-gray-400 font-medium text-sm md:text-base"
          >
            {t(
              "Nous savons que la confiance est difficile à gagner en ligne. Voici comment nous garantissons chaque transaction avec nos systèmes certifiés.",
              "Nou konnen li difisil pou fè konfyans sou entènèt. Men kijan nou garanti chak tranzaksyon ak sistèm serye nou yo."
            )}
          </motion.p>
        </div>

        {/* GRILLE DE RASSURANCE */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-50px" }}
          className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8"
        >
          {services.map((service, index) => (
            <motion.div
              key={index}
              variants={itemVariants}
              whileHover={{ y: -5 }}
              className={`group flex flex-col sm:flex-row items-start gap-6 p-8 rounded-3xl bg-white dark:bg-white/5 border border-gray-100 dark:border-white/10 shadow-lg dark:shadow-none transition-all duration-300 ${service.border}`}
            >
              {/* Icône Fixe */}
              <div className={`shrink-0 w-16 h-16 ${service.bg} rounded-2xl flex items-center justify-center transition-transform duration-300 group-hover:scale-110`}>
                <service.icon className={`w-8 h-8 ${service.color}`} strokeWidth={1.5} />
              </div>

              {/* Texte */}
              <div className="flex flex-col">
                <h3 className="text-xl font-black mb-3 text-gray-900 dark:text-white uppercase tracking-tight font-[var(--font-gamer)]">
                  {service.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-400 leading-relaxed font-medium text-sm">
                  {service.description}
                </p>
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* GARANTIE FINALE */}
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mt-16 text-center"
        >
          <div className="inline-flex items-center gap-3 px-6 py-3 rounded-full bg-green-500/10 border border-green-500/20 text-green-700 dark:text-green-400">
            <ShieldCheck size={18} />
            <span className="text-xs font-bold uppercase tracking-widest">
              {t("Garantie 100% Satisfait ou Remboursé", "Garanti 100% Satisfè oswa Ranbouse")}
            </span>
          </div>
        </motion.div>
      </div>
    </section>
  );
}