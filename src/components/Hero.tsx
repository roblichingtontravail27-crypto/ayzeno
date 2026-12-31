"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronRight, Zap } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";

const images = [
  "/images/free-fire.jfif",
  "/images/call-of-dutty.webp",
  "/images/pubgmobile.jpg",
  "/images/eFootball.jpg",
  "/images/bloodstrike.png",
  "/images/fornite.jpg",
  "/images/roblox.jpg",
  "/images/dls2026.jpg",
  "/images/flex_city.jpg",
];

export default function Hero() {
  const [index, setIndex] = useState(0);
  const { t } = useLanguage();
  const { user } = useAuth();

  useEffect(() => {
    const timer = setInterval(() => {
      setIndex((prev) => (prev + 1) % images.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="relative min-h-[62vh] md:min-h-[68vh] w-full flex items-center justify-center overflow-hidden bg-[#050811] pt-24 pb-12">
      {/* BACKGROUND SLIDER */}
      <div className="absolute inset-0 z-0">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={index}
            initial={{ opacity: 0, scale: 1.05 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2, ease: "easeInOut" }}
            className="absolute inset-0"
          >
            <div className="absolute inset-0 bg-gradient-to-b from-[#050811]/85 via-[#050811]/65 to-[#050811] z-10" />
            <div className="absolute inset-0 bg-blue-950/30 z-10 mix-blend-overlay" />
            <Image
              src={images[index]}
              alt="AYZENO Gaming Top-Up"
              fill
              priority={index === 0}
              className="object-cover object-center select-none"
            />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* CONTENU COMPACT */}
      <div className="relative z-20 w-full max-w-5xl mx-auto px-6 flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/5 border border-emerald-400/25 backdrop-blur-md mb-5">
          <Zap className="w-4 h-4 text-emerald-400" />
          <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-emerald-300">
            {t("MonCash • NatCash • Kobara", "MonCash • NatCash • Kobara")}
          </span>
        </div>

        <h2 className="text-4xl sm:text-6xl md:text-7xl font-black italic uppercase leading-[0.92] tracking-tighter text-white mb-5 font-[var(--font-gamer)]">
          AYZENO{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-500 to-emerald-400">
            POWER YOUR PLAY
          </span>
        </h2>

        <p className="max-w-2xl text-sm sm:text-base md:text-lg font-medium text-gray-300 mb-8 leading-relaxed">
          {t(
            "Recharge Free Fire, PUBG, Call of Duty, Roblox et crée ta Carte de Débit Meru en quelques secondes avec MonCash et NatCash via Kobara.",
            "Rechaje Free Fire, PUBG, Call of Duty, Roblox epi kreye Kat Debi Meru ou nan kèk segond ak MonCash ak NatCash sou Kobara."
          )}
        </p>

        <div className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto">
          <Link
            href={user ? "/dashboard/topup?game=Free%20Fire" : "/auth/login?next=/dashboard/topup?game=Free%20Fire"}
            className="w-full sm:w-auto"
          >
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              className="w-full sm:w-auto px-9 py-4 bg-gradient-to-r from-blue-600 to-emerald-500 text-white rounded-2xl font-black uppercase tracking-widest text-xs shadow-2xl flex items-center justify-center gap-2"
            >
              <span>{t("Recharger maintenant", "Rechaje Kounye a")}</span>
              <ChevronRight className="w-4 h-4" />
            </motion.button>
          </Link>

          <Link href="#jeux" className="w-full sm:w-auto">
            <button
              type="button"
              className="w-full sm:w-auto px-8 py-4 bg-white/5 border border-white/15 text-white rounded-2xl font-bold uppercase tracking-widest text-xs hover:bg-white/10 transition-all"
            >
              {t("Voir les 9 jeux", "Gade 9 jwèt yo")}
            </button>
          </Link>
        </div>
      </div>
    </section>
  );
}
