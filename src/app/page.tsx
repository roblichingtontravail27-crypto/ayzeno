"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { CreditCard, ArrowRight } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { formatGds, MERU_CREATE_FEE_GDS } from "@/lib/catalog";

const Navbar = dynamic(() => import("../components/Navbar"), { ssr: false });
const Hero = dynamic(() => import("../components/Hero"), { ssr: false });
const Games = dynamic(() => import("../components/Games"), { ssr: false });
const Footer = dynamic(() => import("../components/Footer"), { ssr: false });

export default function Home() {
  const { t } = useLanguage();

  return (
    <main className="relative min-h-screen bg-[#f8f9fa] dark:bg-[#050811] text-black dark:text-white transition-colors duration-300 overflow-x-hidden font-sans selection:bg-emerald-500 selection:text-white">
      <h1 className="sr-only">
        AYZENO : {t("Top-up Gaming & Carte Meru en Haïti", "Top-up Gaming ak Kat Meru an Ayiti")}
      </h1>

      <Navbar />
      <Hero />

      {/* CATALOGUE DE JEUX (9 JEUX) */}
      <section id="jeux" className="relative z-10 py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-8">
            <p className="text-blue-600 dark:text-emerald-400 font-bold uppercase tracking-[0.2em] text-xs mb-2">
              {t("Catalogue Officiel", "Katalòg Ofisyèl")}
            </p>
            <h2 className="text-3xl md:text-5xl font-black italic tracking-tighter uppercase font-[var(--font-gamer)]">
              {t("NOS", "JWÈT")}{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-emerald-500">
                {t("JEUX", "NOU")}
              </span>{" "}
              {t("DISPONIBLES", "YO")}
            </h2>
          </div>
          <Games />
        </div>
      </section>

      {/* CARTE DE DÉBIT MERU (COMPACT) */}
      <section id="meru" className="relative z-10 pb-14 px-6">
        <div className="max-w-5xl mx-auto bg-white dark:bg-[#090f1e] border border-gray-200 dark:border-blue-500/20 rounded-3xl p-6 md:p-8 shadow-xl grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 flex justify-center">
            <div className="relative w-40 aspect-[640/989] rounded-2xl overflow-hidden shadow-2xl ring-1 ring-emerald-500/25">
              <Image
                src="/assets/games/meru/meru-card.jpg"
                alt="Carte de débit VISA Meru"
                fill
                className="object-cover"
              />
            </div>
          </div>
          <div className="md:col-span-8 space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase tracking-widest">
              <CreditCard size={12} /> {t("Carte de Débit VISA Meru", "Kat Debi VISA Meru")}
            </span>
            <h2 className="text-2xl md:text-3xl font-black uppercase tracking-tight font-[var(--font-gamer)]">
              {t("Création Carte Meru", "Kreyasyon Kat Meru")} — {formatGds(MERU_CREATE_FEE_GDS)}
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {t(
                "Demande la création de ta carte de débit VISA Meru en Gourdes avec MonCash ou NatCash via Kobara.",
                "Mande kreyasyon kat debi VISA Meru ou an Goud ak MonCash oswa NatCash sou Kobara."
              )}
            </p>
            <p className="text-xs font-bold text-blue-700 dark:text-emerald-300 bg-blue-600/10 dark:bg-emerald-500/10 border border-blue-500/25 dark:border-emerald-500/30 rounded-xl px-3.5 py-2.5">
              {t(
                "NB : Le client doit obligatoirement avoir un passeport comme pièce d'identité.",
                "NB : Kliyan an dwe gen yon paspò kòm pyès idantite."
              )}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/dashboard/meru"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-black text-xs uppercase tracking-widest shadow-lg"
              >
                {t("Créer ma carte", "Kreye kat mwen")} <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  );
}
