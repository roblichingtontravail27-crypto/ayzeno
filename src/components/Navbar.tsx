"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X, Globe, Download, LayoutDashboard } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useLanguage } from "../context/LanguageContext";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [isInstalledPwa, setIsInstalledPwa] = useState(false);
  const { language, toggleLanguage, t } = useLanguage();
  const { user, isAdmin, isReseller } = useAuth();

  useEffect(() => {
    setMounted(true);
    if (typeof window !== "undefined") {
      const nav = window.navigator as Navigator & { standalone?: boolean };
      const standalone =
        window.__ayzenoIsStandalone ||
        window.matchMedia?.("(display-mode: standalone)").matches ||
        Boolean(nav.standalone);
      setIsInstalledPwa(Boolean(standalone));
    }
    const onInstalled = () => setIsInstalledPwa(true);
    window.addEventListener("ayzeno:pwa-installed", onInstalled);
    return () => {
      window.removeEventListener("ayzeno:pwa-installed", onInstalled);
    };
  }, []);

  const handleInstallPwa = () => {
    setIsOpen(false);
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("ayzeno:pwa-trigger-install"));
    }
  };

  if (!mounted) return null;

  const navLinks = [
    { name: t("Accueil", "Lakay"), href: "/" },
    { name: t("Jeux", "Jwèt"), href: "/#jeux" },
    { name: t("Carte Meru", "Kat Meru"), href: user ? "/dashboard/meru" : "/auth/login?next=/dashboard/meru" },
  ];

  return (
    <nav className="fixed top-0 w-full z-[100] border-b border-black/5 dark:border-white/10 bg-white/80 dark:bg-black/80 backdrop-blur-xl transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-20">
          {/* LOGO AYZENO */}
          <Link href="/" className="relative flex items-center gap-3 group cursor-pointer py-2">
            <div className="absolute -inset-2 bg-gradient-to-r from-blue-600 to-emerald-500 rounded-xl blur opacity-0 group-hover:opacity-20 transition duration-500" />
            <div className="relative h-11 w-11 rounded-xl overflow-hidden bg-white p-0.5 shadow-md ring-1 ring-black/10 dark:ring-white/15 shrink-0 transition-transform duration-300 group-hover:scale-105">
              <Image
                src="/assets/ayzeno-logo.jpg"
                alt="AYZENO"
                fill
                className="object-cover rounded-lg"
                priority
              />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-lg md:text-xl font-black tracking-tight uppercase text-gray-900 dark:text-white font-[var(--font-gamer)]">
                AYZENO
              </span>
              <span className="text-[9px] font-bold tracking-[0.24em] text-blue-600 dark:text-cyan-400 uppercase">
                POWER YOUR PLAY
              </span>
            </div>
          </Link>

          {/* DESKTOP MENU */}
          <div className="hidden lg:flex items-center gap-7 xl:gap-9">
            {navLinks.map((link) => (
              <Link
                key={link.href + link.name}
                href={link.href}
                className="relative text-xs font-bold uppercase tracking-widest text-gray-600 dark:text-gray-400 hover:text-blue-600 dark:hover:text-white transition-colors duration-300 group py-2"
              >
                {link.name}
                <span className="absolute bottom-0 left-0 w-0 h-[2px] bg-blue-600 transition-all duration-300 group-hover:w-full" />
              </Link>
            ))}
          </div>

          {/* ACTIONS & TRADUCTION */}
          <div className="hidden lg:flex items-center gap-4">
            {!isInstalledPwa && (
              <button
                onClick={handleInstallPwa}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-black uppercase tracking-wider transition-all"
              >
                <Download size={14} />
                <span>{t("Installer l'App", "Enstale App")}</span>
              </button>
            )}

            <button
              onClick={toggleLanguage}
              className="flex items-center gap-2 px-3 py-2 rounded-lg bg-gray-100 dark:bg-white/10 hover:bg-blue-100 dark:hover:bg-blue-950/30 transition-all"
              aria-label="Changer de langue"
            >
              <Globe size={16} className="text-blue-600 dark:text-cyan-400" />
              <span className="text-xs font-black uppercase tracking-widest text-gray-700 dark:text-white">
                {language === "fr" ? "FR" : "HT"}
              </span>
            </button>

            {user ? (
              <Link href={isAdmin ? "/dashboard/admin" : "/dashboard"}>
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  className="flex items-center gap-2 px-5 py-3 bg-gradient-to-r from-blue-600 via-blue-500 to-emerald-500 text-white rounded-full font-bold text-xs uppercase tracking-wider shadow-lg hover:shadow-blue-500/40 transition-all"
                >
                  <LayoutDashboard size={15} />
                  <span>
                    {isAdmin
                      ? t("Admin AYZENO", "Admin AYZENO")
                      : isReseller
                      ? t("Espace Revendeur", "Espas Revandè")
                      : t("Mon Dashboard", "Tablo Mwen")}
                  </span>
                </motion.button>
              </Link>
            ) : (
              <>
                <Link
                  href="/auth/login"
                  className="text-sm font-bold text-gray-700 dark:text-gray-300 hover:text-blue-600 dark:hover:text-white transition-colors"
                >
                  {t("Se connecter", "Konekte")}
                </Link>

                <Link href="/auth/register">
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-6 py-3 bg-gradient-to-r from-blue-600 via-blue-500 to-emerald-500 text-white rounded-full font-bold text-xs tracking-tighter shadow-lg hover:shadow-blue-500/40 transition-all"
                  >
                    {t("CRÉER MON COMPTE", "KREYE KONT MWEN")}
                  </motion.button>
                </Link>
              </>
            )}
          </div>

          {/* MOBILE & TABLETTE TOGGLE + INSTALLER + LANGUE */}
          <div className="lg:hidden flex items-center gap-2">
            {!isInstalledPwa && (
              <button
                onClick={handleInstallPwa}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-[11px] font-black uppercase"
                aria-label="Installer l'application AYZENO"
              >
                <Download size={14} />
                <span className="hidden xs:inline sm:inline">{t("App", "App")}</span>
              </button>
            )}
            <button onClick={toggleLanguage} className="flex items-center gap-1 px-2 py-1 rounded bg-gray-100 dark:bg-white/10">
              <span className="text-xs font-black uppercase text-blue-600 dark:text-cyan-400">
                {language === "fr" ? "FR" : "HT"}
              </span>
            </button>
            <button
              onClick={() => setIsOpen(!isOpen)}
              className="text-black dark:text-white hover:text-blue-600"
              aria-label="Menu"
            >
              {isOpen ? <X size={28} /> : <Menu size={28} />}
            </button>
          </div>
        </div>
      </div>

      {/* MOBILE MENU */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "100vh" }}
            exit={{ opacity: 0, height: 0 }}
            className="fixed inset-0 top-20 bg-white dark:bg-black z-[90] lg:hidden overflow-y-auto border-t border-gray-100 dark:border-white/10"
          >
            <div className="flex flex-col items-center justify-start pt-10 pb-20 gap-6 p-6 text-center">
              {navLinks.map((link, i) => (
                <motion.div
                  key={link.href + link.name}
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 1 }}
                  transition={{ delay: i * 0.06 }}
                >
                  <Link
                    href={link.href}
                    onClick={() => setIsOpen(false)}
                    className="text-xl font-black uppercase tracking-tighter text-gray-800 dark:text-white font-[var(--font-gamer)]"
                  >
                    {link.name}
                  </Link>
                </motion.div>
              ))}

              <div className="w-full max-w-xs pt-6 border-t border-gray-200 dark:border-white/10 flex flex-col gap-3">
                {!isInstalledPwa && (
                  <button
                    type="button"
                    onClick={handleInstallPwa}
                    className="w-full py-3.5 bg-[#050811] border border-emerald-500/40 text-emerald-400 rounded-xl font-black uppercase text-xs tracking-widest flex items-center justify-center gap-2"
                  >
                    <Download size={15} />
                    {t("Télécharger l'App (Android / iPhone)", "Telechaje App (Android / iPhone)")}
                  </button>
                )}
                {user ? (
                  <Link
                    href={isAdmin ? "/dashboard/admin" : "/dashboard"}
                    onClick={() => setIsOpen(false)}
                    className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-emerald-500 text-white rounded-xl font-black uppercase text-xs tracking-widest"
                  >
                    {isAdmin
                      ? t("Espace Admin", "Espas Admin")
                      : t("Accéder au Dashboard", "Ale nan Tablo a")}
                  </Link>
                ) : (
                  <>
                    <Link
                      href="/auth/login"
                      onClick={() => setIsOpen(false)}
                      className="w-full py-3.5 bg-gray-100 dark:bg-white/10 text-gray-900 dark:text-white rounded-xl font-bold text-xs uppercase tracking-widest"
                    >
                      {t("Se connecter", "Konekte")}
                    </Link>
                    <Link
                      href="/auth/register"
                      onClick={() => setIsOpen(false)}
                      className="w-full py-3.5 bg-gradient-to-r from-blue-600 to-emerald-500 text-white rounded-xl font-black text-xs uppercase tracking-widest"
                    >
                      {t("Créer mon compte", "Kreye kont mwen")}
                    </Link>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </nav>
  );
}
