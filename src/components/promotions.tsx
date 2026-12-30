"use client";

import { motion } from "framer-motion";
import { Tag, Timer, ArrowRight, Zap } from "lucide-react";
import Image from "next/image";
import { useLanguage } from "../context/LanguageContext"; // Import du contexte

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.2 },
  },
};

const cardVariants = {
  hidden: { y: 30, opacity: 0 },
  visible: { y: 0, opacity: 1 },
};

export default function Promotions() {
  const { t } = useLanguage(); // Activation de la traduction

  // Les données sont maintenant à l'intérieur pour profiter de la traduction
  const promotions = [
    {
      id: 1,
      game: "Free Fire",
      title: t("Double Diamants", "Djamant Doub"),
      description: t(
        "Pour tout premier rechargement via MonCash, obtenez 100% de diamants bonus instantanément.",
        "Pou premye rechaj ou fè ak MonCash, wap jwenn 100% bonis djamant touswit."
      ),
      discount: "x2",
      badge: t("Populaire", "Popilè"),
      badgeColor: "bg-yellow-500",
      image: "/images/free-fire.jfif", // Correction extension .jfif -> .jpg si nécessaire, ou gardez .jfif selon vos fichiers
      gradient: "from-yellow-400/20 to-orange-500/20",
    },
    {
      id: 2,
      game: "PUBG Mobile",
      title: t("Pack Royal Pass", "Pake Royal Pass"),
      description: t(
        "Économisez 20% sur l'achat de votre Royal Pass cette semaine avec NatCash.",
        "Ekonomize 20% sou acha Royal Pass ou semèn sa a ak NatCash."
      ),
      discount: "-20%",
      badge: t("Temps Limité", "Tan Limite"),
      badgeColor: "bg-red-500",
      image: "/images/pubgmobile.jpg",
      gradient: "from-purple-600/20 to-blue-600/20",
    },
    {
      id: 3,
      game: t("Tout le site", "Tout Sit La"),
      title: t("Weekend Flash", "Wikenn Flash"),
      description: t(
        "5% de remise supplémentaire sur toutes les commandes de plus de 1000 HTG ce week-end.",
        "5% rabè anplis sou tout kòmann ki depase 1000 Goud wikenn sa a."
      ),
      discount: "-5%",
      badge: t("Exclusif", "Eksklizif"),
      badgeColor: "bg-purple-600",
      image: "/images/call-of-dutty.webp",
      gradient: "from-cyan-400/20 to-purple-500/20",
    },
  ];

  return (
    <section id="promos" className="relative w-full py-20 px-6 overflow-hidden bg-white dark:bg-[#050505] transition-colors duration-300">
      
      {/* Background Decoratif */}
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-purple-600/10 blur-[120px] rounded-full -z-10" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-cyan-500/10 blur-[120px] rounded-full -z-10" />

      <div className="max-w-7xl mx-auto">
        
        {/* EN-TÊTE DE SECTION */}
        <div className="text-center mb-16">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-100 dark:bg-red-900/20 text-red-600 dark:text-red-400 mb-6 border border-red-200 dark:border-red-500/20"
          >
            <Zap size={16} className="fill-current" />
            <span className="text-[10px] font-black uppercase tracking-widest">
              {t("Offres Spéciales", "Òf Espesyal")}
            </span>
          </motion.div>

          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="text-3xl md:text-5xl font-black uppercase tracking-tight text-gray-900 dark:text-white mb-6 font-[var(--font-gamer)]"
          >
            {t("Promotions", "Pwomosyon")} <span className="text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-orange-500">{t("Du Moment", "Moman An")}</span>
          </motion.h2>

          <motion.p 
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: 0.2 }}
            className="text-sm md:text-base font-medium text-gray-600 dark:text-gray-400 max-w-2xl mx-auto"
          >
            {t(
              "Profitez de nos deals exclusifs pour maximiser vos points et diamants. Dépêchez-vous, ces offres ne durent pas !",
              "Profite dil eksklizif nou yo pou maksimize pwen ak djamant ou yo. Prese, òf sa yo pa la pou toutan!"
            )}
          </motion.p>
        </div>

        {/* GRILLE DES PROMOTIONS */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
        >
          {promotions.map((promo) => (
            <motion.div
              key={promo.id}
              variants={cardVariants}
              whileHover={{ y: -10 }}
              className="group relative h-[450px] rounded-[2.5rem] overflow-hidden bg-white dark:bg-zinc-900 shadow-xl border border-gray-100 dark:border-white/5"
            >
              {/* IMAGE DE FOND (JEU) */}
              <div className="absolute inset-0 z-0 bg-gray-200 dark:bg-black/50">
                <Image
                  src={promo.image}
                  alt={promo.game}
                  fill
                  className="object-cover transition-transform duration-700 group-hover:scale-110"
                />
                {/* Overlay sombre dégradé pour lisibilité texte */}
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent opacity-90" />
                {/* Overlay couleur spécifique au survol */}
                <div className={`absolute inset-0 bg-gradient-to-t ${promo.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500 mix-blend-overlay`} />
              </div>

              {/* CONTENU CARTE */}
              <div className="relative z-10 h-full flex flex-col justify-between p-8">
                
                {/* Header Carte : Badge & Discount */}
                <div className="flex justify-between items-start">
                  <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest text-white ${promo.badgeColor} shadow-lg`}>
                    {promo.badge}
                  </span>
                  <div className="flex items-center justify-center w-14 h-14 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-white font-black text-lg shadow-inner">
                    {promo.discount}
                  </div>
                </div>

                {/* Footer Carte : Textes & Action */}
                <div>
                  <div className="flex items-center gap-2 mb-2 text-gray-300 text-xs font-bold uppercase tracking-wider">
                    <Tag size={14} />
                    {promo.game}
                  </div>
                  
                  <h3 className="text-2xl font-black text-white italic uppercase tracking-tighter mb-3 font-[var(--font-gamer)]">
                    {promo.title}
                  </h3>
                  
                  <p className="text-gray-400 text-sm font-medium mb-6 line-clamp-2 leading-relaxed">
                    {promo.description}
                  </p>

                  <button className="w-full py-4 flex items-center justify-center gap-3 bg-white text-black rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-purple-500 hover:text-white transition-all duration-300 shadow-lg group-hover:shadow-purple-500/30">
                    <Timer size={16} className="animate-pulse" />
                    {t("En profiter maintenant", "Profite Kounye a")}
                    <ArrowRight size={16} className="group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
        </motion.div>

      </div>
    </section>
  );
}