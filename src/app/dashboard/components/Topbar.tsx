"use client";

import { useState, useEffect } from "react";
import { Bell, Search, Moon, Sun, Menu, Wallet, ShieldCheck, Gamepad2, CheckCircle2, Info, Lock, Download } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { formatGds } from "@/lib/catalog";

export default function Topbar({ toggleSidebar }: { toggleSidebar?: () => void }) {
  const router = useRouter();
  const { profile, isAdmin, isReseller, hasWallet, walletBalanceGds, walletNumber } = useAuth();
  const [isDark, setIsDark] = useState(true);
  const [isInstalledPwa, setIsInstalledPwa] = useState(false);
  const [notifications, setNotifications] = useState(3);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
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
    return () => window.removeEventListener("ayzeno:pwa-installed", onInstalled);
  }, []);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  }, [isDark]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/dashboard/products?q=${encodeURIComponent(searchQuery.trim())}`);
    } else {
      router.push("/dashboard/products");
    }
  };

  return (
    <div className="sticky top-0 z-30 w-full h-20 px-4 md:px-6 flex items-center justify-between bg-white/90 dark:bg-[#050811]/90 backdrop-blur-xl border-b border-gray-200 dark:border-blue-500/15 transition-colors duration-300">
      {/* GAUCHE : Menu Mobile & Recherche */}
      <div className="flex items-center gap-3 md:gap-4 flex-1">
        <button
          onClick={toggleSidebar}
          className="md:hidden p-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-white/10 rounded-lg transition-colors"
          aria-label="Ouvrir le menu"
        >
          <Menu size={24} />
        </button>

        <form onSubmit={handleSearch} className="relative hidden md:block w-full max-w-md group">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher Free Fire, PUBG, Meru..."
            className="w-full bg-gray-100 dark:bg-white/5 border border-transparent focus:border-blue-500/50 rounded-xl py-2.5 pl-10 pr-4 text-sm text-gray-800 dark:text-white focus:outline-none transition-all placeholder:text-gray-400"
          />
        </form>
      </div>

      {/* DROITE : Badge rôle / Portefeuille revendeur / Notifications Vert-Bleu-Noir */}
      <div className="flex items-center gap-2.5 md:gap-3">
        {hasWallet && (
          <Link
            href="/dashboard/wallet"
            className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-black hover:bg-emerald-500/25 transition-colors"
          >
            <Wallet size={15} />
            <span>{formatGds(walletBalanceGds)}</span>
          </Link>
        )}

        {isAdmin && (
          <Link
            href="/dashboard/admin"
            className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600/15 border border-blue-500/35 text-blue-700 dark:text-blue-300 text-xs font-black uppercase tracking-wider hover:bg-blue-600/25 transition-colors"
          >
            <ShieldCheck size={15} />
            <span>Admin</span>
          </Link>
        )}

        {!isInstalledPwa && (
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent("ayzeno:pwa-trigger-install"))}
            className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 text-xs font-black uppercase tracking-wider transition-colors"
            title="Télécharger l'application AYZENO (Android, iPhone, Tablette)"
          >
            <Download size={15} />
            <span className="hidden sm:inline">Installer App</span>
          </button>
        )}

        <Link
          href="/dashboard/topup"
          className="p-2.5 rounded-xl bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300 hover:bg-blue-500/15 hover:text-blue-500 transition-colors"
          title="Recharger un jeu"
        >
          <Gamepad2 size={20} />
        </Link>

        {/* Notifications (Vert / Bleu / Noir selon le contexte) */}
        <div className="relative">
          <button
            onClick={() => setShowNotifPanel(!showNotifPanel)}
            className="relative p-2.5 rounded-xl bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300 hover:bg-emerald-500/15 hover:text-emerald-500 transition-colors"
            aria-label="Notifications"
          >
            <Bell size={20} />
            {notifications > 0 && (
              <span className="absolute top-2 right-2.5 w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse ring-2 ring-white dark:ring-[#050811]" />
            )}
          </button>

          <AnimatePresence>
            {showNotifPanel && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="absolute right-0 mt-2 w-[calc(100vw-2rem)] sm:w-80 max-w-sm bg-white dark:bg-[#090d16] border border-gray-200 dark:border-blue-500/20 rounded-2xl shadow-2xl overflow-hidden z-50"
              >
                <div className="p-4 border-b border-gray-100 dark:border-white/5 flex justify-between items-center bg-[#050811] text-white">
                  <h3 className="font-black text-xs uppercase tracking-widest">Notifications AYZENO</h3>
                  <button
                    onClick={() => setNotifications(0)}
                    className="text-[10px] font-bold text-emerald-400 hover:underline"
                  >
                    Tout lire
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto p-2.5 space-y-2">
                  {/* Notif VERT : Statut actif / confirmation */}
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2.5">
                    <CheckCircle2 size={16} className="text-emerald-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-black text-emerald-700 dark:text-emerald-300">
                        Compte actif — {profile?.full_name || "AYZENO"}
                      </p>
                      <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5">
                        Statut {isAdmin ? "Administrateur" : isReseller ? "Revendeur vérifié" : "Client"} prêt.
                      </p>
                    </div>
                  </div>

                  {/* Notif BLEU : Paiements Kobara / Info service */}
                  <div className="p-3 rounded-xl bg-blue-600/10 border border-blue-500/30 flex items-start gap-2.5">
                    <Info size={16} className="text-blue-500 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-black text-blue-700 dark:text-blue-300">
                        Paiement Kobara en ligne
                      </p>
                      <p className="text-[11px] text-gray-600 dark:text-gray-300 mt-0.5">
                        Paiement direct MonCash (MC) &amp; NatCash (NC) vers Kobara avec validation automatique.
                      </p>
                    </div>
                  </div>

                  {/* Notif NOIR : Sécurité & Portefeuille Privé */}
                  <div className="p-3 rounded-xl bg-[#070b14] border border-white/15 text-white flex items-start gap-2.5">
                    <Lock size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-black text-white">
                        {hasWallet && walletNumber ? "Portefeuille Privé sécurisé" : "Sécurité AYZENO"}
                      </p>
                      <p className="text-[11px] text-gray-300 mt-0.5">
                        {hasWallet && walletNumber
                          ? `Carte privée active • Solde : ${formatGds(walletBalanceGds)}`
                          : "Ne partage jamais ton mot de passe ou tes identifiants."}
                      </p>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Switch Thème */}
        <button
          onClick={() => setIsDark(!isDark)}
          className="p-2.5 rounded-xl bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10 transition-colors"
          aria-label="Changer de thème"
        >
          {isDark ? <Sun size={20} /> : <Moon size={20} />}
        </button>
      </div>
    </div>
  );
}
