"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence, Variants } from "framer-motion"; // Ajout de Variants pour le typage
import { 
  ChevronRight, 
  Zap, 
  Gamepad2, 
  Gift, 
  CreditCard, 
  Smartphone, 
  ShieldCheck 
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "../context/LanguageContext";

// Liste des images de fond
const images = [
  "/images/call-of-dutty.webp",
  "/images/eFootball.jpg",
  "/images/free-fire.jfif",
  "/images/bloodstrike.png",
  "/images/fornite.jpg",
  "/images/pubgmobile.jpg",
  "/images/flex_city.jpg",
  "/images/dls2026.jpg",
  "/images/roblox.jpg",
];

// ✅ CORRECTION : Définition propre des variantes pour l'animation flottante
const floatingVariants: Variants = {
  initial: { y: 0 },
  animate: {
    y: ["-10%", "10%"],
    transition: {
      duration: 3,
      repeat: Infinity,
      repeatType: "reverse",
      ease: "easeInOut",
    },
  },
};

export default function Hero() {
  const [index, setIndex] = useState(0);
  const { t } = useLanguage();

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="relative h-screen w-full flex items-center justify-center overflow-hidden bg-[#050505]">
      
      {/* BACKGROUND SLIDER */}
      <div className="absolute inset-0 z-0">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={index}
            initial={{ opacity: 0, scale: 1.1 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.5, ease: "easeInOut" }}
            className="absolute inset-0"
          >
            <div className="absolute inset-0 bg-gradient-to-b from-black/80 via-black/50 to-[#050505] z-10" />
            <div className="absolute inset-0 bg-blue-950/20 z-10 mix-blend-overlay" />
            
            <Image
              src={images[index]}
              alt="AYZENO Gaming & Carte Meru Services"
              fill
              priority={index === 0}
              className="object-cover object-center select-none"
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* CONTENU PRINCIPAL */}
      <div className="relative z-20 w-full max-w-7xl mx-auto px-6 pt-16 md:pt-20 flex flex-col items-center text-center h-full justify-center">
        
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-md mb-6 md:mb-8"
        >
          <Zap className="w-4 h-4 text-blue-500 animate-pulse" />
          <span className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-300">
            {t("Rapide • Sécurisé • Haïti", "Rapid • Sekirize • Ayiti")}
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="text-5xl md:text-8xl font-black italic uppercase leading-[0.9] tracking-tighter text-white mb-6 md:mb-8 font-[var(--font-gamer)]"
        >
          {t("TOUT VOTRE", "TOUT")} <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 via-blue-500 to-emerald-500">{t("UNIVERS", "UNIVÈ")}</span><br />
          {t("NUMÉRIQUE.", "DIJITAL OU.")}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
          className="max-w-3xl text-lg md:text-xl font-medium text-gray-300 mb-12 md:mb-16 leading-relaxed"
        >
          {t(
            "Bien plus que du gaming. Cartes Cadeaux, eSIM, Visa Virtuelle, Forfaits Mobiles et Recharges Jeux en un clic. La solution tout-en-un n°1 en Haïti, compatible MonCash & NatCash.",
            "Plis pase jwèt sèlman. Kat Kado, eSIM, Visa Virtuel, Plan Telefòn ak Rechaj Jwèt nan yon klik. Solisyon konplè nimewo 1 an Ayiti ki mache ak MonCash & NatCash."
          )}
        </motion.p>

        {/* --- BOUTONS D'ACTION --- */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9 }}
          className="flex flex-col sm:flex-row items-center gap-5 w-full sm:w-auto relative z-30"
        >
          <Link href="/auth/login" className="w-full sm:w-auto group">
            <motion.button
              whileHover={{ scale: 1.02, boxShadow: "0 0 35px rgba(16, 185, 129, 0.5)" }}
              whileTap={{ scale: 0.98 }}
              className="relative w-full sm:w-auto px-12 py-5 bg-gradient-to-r from-blue-700 to-emerald-500 text-white rounded-2xl font-black uppercase tracking-widest text-sm shadow-2xl flex items-center justify-center gap-3 overflow-hidden"
            >
              <span className="relative z-10">{t("Commencer maintenant", "Kòmanse Kounye a")}</span>
              <ChevronRight className="relative z-10 w-5 h-5 group-hover:translate-x-1 transition-transform" />
              <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 z-0" />
            </motion.button>
          </Link>

          <Link href="#jeux" className="w-full sm:w-auto">
            <motion.button
              whileHover={{ backgroundColor: "rgba(255, 255, 255, 0.1)" }}
              whileTap={{ scale: 0.98 }}
              className="w-full sm:w-auto px-10 py-5 bg-white/5 backdrop-blur-sm border-2 border-white/10 text-white rounded-2xl font-bold uppercase tracking-widest text-sm transition-all hover:border-blue-500/50"
            >
              {t("Explorer le catalogue", "Gade katalòg la")}
            </motion.button>
          </Link>
        </motion.div>

        {/* ICONS FLOTTANTS (CORRIGÉ) */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.2, duration: 1 }}
          className="mt-16 md:mt-24 flex items-center justify-center gap-6 md:gap-12 relative z-20"
        >
          {[
            { icon: Gamepad2, color: "text-emerald-400", delay: 0 },
            { icon: Gift, color: "text-emerald-400", delay: 0.2 },
            { icon: CreditCard, color: "text-cyan-400", delay: 0.4 },
            { icon: Smartphone, color: "text-blue-400", delay: 0.6 },
            { icon: ShieldCheck, color: "text-green-400", delay: 0.8 },
          ].map((item, idx) => (
            <motion.div
              key={idx}
              variants={floatingVariants}
              initial="initial"
              animate="animate"
              // On écrase la transition par défaut pour ajouter le délai spécifique à chaque icône
              transition={{
                duration: 3,
                repeat: Infinity,
                repeatType: "reverse",
                ease: "easeInOut",
                delay: item.delay, // Délai décalé pour effet de vague
              }}
              className="group relative"
            >
              <div className={`absolute inset-0 blur-xl opacity-20 group-hover:opacity-40 transition-opacity ${item.color.replace("text", "bg")}`} />
              <div className={`relative p-3 md:p-4 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm ${item.color} group-hover:scale-110 transition-transform`}>
                <item.icon size={28} className="md:w-8 md:h-8" />
              </div>
            </motion.div>
          ))}
        </motion.div>

        {/* INDICATEURS */}
        <div className="absolute bottom-6 flex gap-3 z-30">
          {images.map((_, i) => (
            <button
              key={i}
              onClick={() => setIndex(i)}
              aria-label={`Aller à l'image ${i + 1}`}
              className={`h-1.5 rounded-full transition-all duration-500 ${
                index === i 
                  ? "w-12 bg-gradient-to-r from-blue-600 to-emerald-500 shadow-[0_0_10px_rgba(16, 185, 129,0.5)]" 
                  : "w-2 bg-white/20 hover:bg-white/40"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}