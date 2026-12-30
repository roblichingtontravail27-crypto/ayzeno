"use client";

import { motion } from "framer-motion";
import { Zap, Star, ChevronRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link"; // ✅ Import ajouté
import { useLanguage } from "../context/LanguageContext";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.1 },
  },
};

const cardVariants = {
  hidden: { y: 20, opacity: 0 },
  visible: { y: 0, opacity: 1 },
};

export default function Games() {
  const { t } = useLanguage();

  const games = [
    {
      name: "Free Fire",
      image: "/logo/freefire.webp",
      copy: t("Diamants livrés en quelques secondes", "Djamant rive nan kèk segond"),
      badge: t("Populaire en Haïti", "Popilè an Ayiti"),
      popular: true,
    },
    {
      name: "eFootball",
      image: "/logo/eFootball.jfif",
      copy: t("Crédits disponibles immédiatement", "Kredi disponib touswit"),
      badge: t("Disponible maintenant", "Disponib kounye a"),
      popular: false,
    },
    {
      name: "PUBG Mobile",
      image: "/logo/mobile.webp",
      copy: t("Recharge rapide et sécurisée", "Rechaj rapid ak sekirize"),
      badge: t("Disponible maintenant", "Disponib kounye a"),
      popular: false,
    },
    {
      name: "Call of Duty",
      image: "/logo/Callofdutty.webp",
      copy: t("Top-up instantané", "Top-up imedyat"),
      badge: t("Disponible maintenant", "Disponib kounye a"),
      popular: false,
    },
    {
      name: "Fortnite",
      image: "/logo/fortnite.jpg",
      copy: t("Recharge rapide et sécurisée", "Rechaj rapid ak sekirize"),
      badge: t("Disponible maintenant", "Disponib kounye a"),
      popular: false,
    },
    {
      name: "BloodStrike",
      image: "/logo/bloodstrike.webp",
      copy: t("Top-up instantané", "Top-up imedyat"),
      badge: t("Disponible maintenant", "Disponib kounye a"),
      popular: false,
    },
    {
      name: "DLS 2026",
      image: "/logo/dls.webp",
      copy: t("Diamants livrés en quelques secondes", "Djamant rive nan kèk segond"),
      badge: t("Disponible maintenant", "Disponib kounye a"),
      popular: false,
    },
    {
      name: "Roblox",
      image: "/logo/roblox.png",
      copy: t("Crédits disponibles immédiatement", "Kredi disponib touswit"),
      badge: t("Disponible maintenant", "Disponib kounye a"),
      popular: false,
    },
    {
      name: "Flex City",
      image: "/logo/flex-city.jfif",
      copy: t("Recharge rapide et sécurisée", "Rechaj rapid ak sekirize"),
      badge: t("Populaire en Haïti", "Popilè an Ayiti"),
      popular: true,
    },
  ];

  return (
    <section id="jeux" className="w-full py-20 bg-white dark:bg-[#050505] transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-6">
        
        <motion.div
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
        >
          {games.map((game, idx) => (
            <motion.div
              key={idx}
              variants={cardVariants}
              whileHover={{ y: -8 }}
              className={`group relative flex flex-col bg-white dark:bg-zinc-900/50 border rounded-3xl overflow-hidden shadow-sm hover:shadow-2xl hover:shadow-purple-500/10 transition-all duration-300 ${
                game.popular 
                ? "border-purple-500/30 ring-1 ring-purple-500/10 dark:ring-purple-500/5" 
                : "border-gray-100 dark:border-white/5"
              }`}
            >
              {/* Image Container */}
              <div className="relative h-56 w-full overflow-hidden bg-gray-100 dark:bg-black/20">
                <Image
                  src={game.image}
                  alt={`Recharge ${game.name} – AYZENO`}
                  fill
                  sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 25vw"
                  className="object-cover transition-transform duration-500 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 dark:opacity-80" />
                
                {/* Badges */}
                <div className="absolute top-4 left-4 flex flex-col gap-2 z-10">
                  <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest backdrop-blur-md border ${
                    game.popular 
                    ? "bg-purple-600/90 text-white border-purple-400/30 shadow-[0_0_10px_rgba(168,85,247,0.4)]" 
                    : "bg-black/50 text-white border-white/10"
                  }`}>
                    {game.popular ? (
                      <span className="flex items-center gap-1">
                        <Star size={10} className="fill-current" /> {game.badge}
                      </span>
                    ) : game.badge}
                  </span>
                </div>
              </div>

              {/* Content */}
              <div className="p-6 flex flex-col flex-grow">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xl font-black italic uppercase tracking-tighter text-gray-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-cyan-400 transition-colors font-[var(--font-gamer)]">
                    {game.name}
                  </h3>
                  <Zap size={16} className="text-purple-600 dark:text-cyan-400" />
                </div>
                
                <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-6 leading-tight">
                  {game.copy}
                </p>

                <div className="mt-auto">
                  <Link 
                    href={`/dashboard/topup?game=${encodeURIComponent(game.name)}`} 
                    className="w-full flex items-center justify-center gap-2 py-4 px-6 bg-gray-900 dark:bg-white text-white dark:text-black rounded-2xl font-black uppercase tracking-widest text-xs transition-all hover:bg-purple-600 dark:hover:bg-cyan-400 hover:text-white dark:hover:text-black shadow-lg"
                  >
                    {t("Recharger", "Rechaje")}
                    <ChevronRight size={14} />
                  </Link>
                  
                  {/* Micro-copy de confiance locale */}
                  <p className="mt-3 text-[10px] text-center font-bold text-gray-400 dark:text-gray-500 uppercase tracking-tighter">
                    {t("Livraison instantanée après paiement", "Livrezon imedyat apre peyman")}
                  </p>
                </div>
              </div>

              <div className="absolute -inset-[1px] bg-gradient-to-r from-purple-600 to-cyan-500 rounded-3xl opacity-0 group-hover:opacity-20 transition-opacity -z-10" />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}