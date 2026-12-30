"use client";

import Link from "next/link";
import Image from "next/image";
import { useLanguage } from "../context/LanguageContext";

export default function Footer() {
  const { t } = useLanguage();
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-white dark:bg-[#050811] py-8 px-6 border-t border-gray-200 dark:border-white/5 transition-colors">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
        <Link href="/" className="flex items-center gap-3">
          <div className="relative h-9 w-9 rounded-xl overflow-hidden bg-white p-0.5 ring-1 ring-black/10 dark:ring-white/15 shrink-0">
            <Image
              src="/assets/ayzeno-logo.jpg"
              alt="AYZENO"
              fill
              className="object-cover rounded-lg"
            />
          </div>
          <div className="leading-none">
            <span className="text-base font-black uppercase tracking-tight dark:text-white font-[var(--font-gamer)]">
              AYZENO
            </span>
            <p className="text-[10px] font-bold text-gray-400 mt-0.5">
              © {currentYear} AYZENO — POWER YOUR PLAY
            </p>
          </div>
        </Link>

        <div className="flex flex-wrap items-center justify-center gap-5 text-xs font-bold text-gray-500 dark:text-gray-400">
          <Link href="/contact" className="hover:text-blue-600 dark:hover:text-emerald-400">
            {t("Contact", "Kontak")}
          </Link>
          <Link href="/terms" className="hover:text-blue-600 dark:hover:text-emerald-400">
            {t("Conditions", "Kondisyon")}
          </Link>
          <Link href="/privacy" className="hover:text-blue-600 dark:hover:text-emerald-400">
            {t("Confidentialité", "Konfidansyalite")}
          </Link>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-black border border-emerald-500/40 text-emerald-600 dark:text-emerald-400 px-2 py-1 rounded">
            KOBARA
          </span>
          <span className="text-[10px] font-black border border-gray-300 dark:border-white/20 px-2 py-1 rounded">
            MONCASH (MC)
          </span>
          <span className="text-[10px] font-black border border-gray-300 dark:border-white/20 px-2 py-1 rounded">
            NATCASH (NC)
          </span>
        </div>
      </div>
    </footer>
  );
}
