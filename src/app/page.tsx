"use client";

import dynamic from 'next/dynamic';
import { motion } from "framer-motion";
import { useLanguage } from "../context/LanguageContext"; // Import du système de traduction

// --- IMPORTATIONS DYNAMIQUES (Performance & SSR Safe) ---
const Navbar = dynamic(() => import("../components/Navbar"), { ssr: false });
const Hero = dynamic(() => import("../components/Hero"), { ssr: false });
const Games = dynamic(() => import("../components/Games"), { ssr: false });
const Services = dynamic(() => import("../components/Services"), { ssr: false });
const Roadmap = dynamic(() => import("../components/Roadmap"), { ssr: false });
const Promotions = dynamic(() => import("../components/promotions"), { ssr: false });
const TrustSection = dynamic(() => import("../components/TrustSection"), { ssr: false });
const FAQ = dynamic(() => import("../components/Faq"), { ssr: false });
const CTA = dynamic(() => import("../components/CTA"), { ssr: false });
const Footer = dynamic(() => import("../components/Footer"), { ssr: false });

export default function Home() {
  const { t } = useLanguage(); // Activation de la traduction

  return (
    <main className="relative min-h-screen bg-[#f8f9fa] dark:bg-[#050505] text-black dark:text-white transition-colors duration-300 overflow-x-hidden font-sans selection:bg-purple-500 selection:text-white">
      
      {/* 1. SEO & ACCESSIBILITÉ (Invisible) */}
      <h1 className="sr-only">
        AYZENO : {t("La plateforme de top-up gaming n°1 en Haïti", "Platfòm nimewo 1 pou top-up gaming an Ayiti")} (Free Fire, PUBG, DLS2026)
      </h1>

      {/* 2. NAVIGATION */}
      <Navbar />

      {/* 3. HERO SECTION */}
      <Hero />

      {/* 4. CATALOGUE DE JEUX */}
      <section id="jeux" className="relative z-10 py-24">
        <div className="container mx-auto px-6">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <p className="text-purple-600 dark:text-cyan-400 font-bold uppercase tracking-[0.2em] text-xs mb-4">
              {t("Catalogue Officiel", "Katalòg Ofisyèl")}
            </p>
            <h2 className="text-4xl md:text-6xl font-black italic tracking-tighter uppercase font-[var(--font-gamer)]">
              {t("NOS", "JWÈT")} <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-500">{t("JEUX", "NOU")}</span> {t("DISPONIBLES", "YO")}
            </h2>
          </motion.div>
          <Games />
        </div>
      </section>

      {/* 5. SERVICES */}
      <Services />

      {/* 6. ROADMAP */}
      <section id="roadmap" className="relative z-10 py-24 bg-white/50 dark:bg-zinc-900/30 border-y border-gray-200 dark:border-white/5 backdrop-blur-sm">
        <div className="container mx-auto px-6">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <p className="text-purple-600 dark:text-cyan-400 font-bold uppercase tracking-[0.2em] text-xs mb-4">
              {t("L'avenir du gaming", "Avni Gaming lan")}
            </p>
            <h2 className="text-4xl md:text-6xl font-black italic tracking-tighter uppercase font-[var(--font-gamer)]">
              {t("NOTRE", "MISYON")} <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500">{t("MISSION", "NOU")}</span>
            </h2>
          </motion.div>
          <Roadmap />
        </div>
      </section>

      {/* 7. TRUST SECTION */}
      <section id="avis" className="relative z-10 py-24">
        {/* Glow Background */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[600px] bg-purple-600/5 blur-[120px] rounded-full -z-10" />
        
        <div className="container mx-auto px-6">
           <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <p className="text-purple-600 dark:text-cyan-400 font-bold uppercase tracking-[0.2em] text-xs mb-4">
              {t("La communauté parle", "Sa Kominote a Di")}
            </p>
            <h2 className="text-4xl md:text-6xl font-black italic tracking-tighter uppercase font-[var(--font-gamer)]">
              {t("ILS NOUS FONT", "YO FÈ NOU")} <span className="text-purple-600">{t("CONFIANCE", "KONFYANS")}</span>
            </h2>
          </motion.div>
          <TrustSection />
        </div>
      </section>

      {/* 7. PROMOTIONS */}
      <Promotions />

      {/* 8. FAQ */}
      <section id="faq" className="relative z-10 py-24 bg-gray-50 dark:bg-zinc-950 border-t border-gray-200 dark:border-white/5">
        <div className="container mx-auto px-6 max-w-4xl">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
             {/* Espace réservé pour titre FAQ si besoin, sinon géré dans le composant FAQ lui-même */}
          </motion.div>
          <FAQ />
        </div>
      </section>

      {/* 9. CTA FINAL */}
      <section className="py-24 px-6 relative overflow-hidden">
        <div className="max-w-5xl mx-auto">
          <CTA 
            title={t("PRÊT À DOMINER ?", "PARE POU W DOMINE ?")} 
            subtitle={t(
              "Rejoignez AYZENO dès maintenant pour une expérience de recharge sécurisée et adaptée à Haïti.",
              "Vini jwenn AYZENO kounye a pou yon eksperyans rechaj ki an sekirite epi ki fèt pou Ayiti."
            )}
          />
        </div>
      </section>

      {/* 10. FOOTER */}
      <Footer />
    </main>
  );
}