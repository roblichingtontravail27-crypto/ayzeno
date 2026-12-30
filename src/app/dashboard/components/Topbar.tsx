"use client";

import { useState, useEffect } from "react";
import { Bell, Search, Moon, Sun, Menu, Wallet, ShieldCheck, Gamepad2 } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { formatGds } from "@/lib/catalog";

export default function Topbar({ toggleSidebar }: { toggleSidebar?: () => void }) {
  const router = useRouter();
  const { profile, isAdmin, isReseller, hasWallet, walletBalanceGds } = useAuth();
  const [isDark, setIsDark] = useState(true);
  const [notifications, setNotifications] = useState(1);
  const [showNotifPanel, setShowNotifPanel] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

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
    <div className="sticky top-0 z-30 w-full h-20 px-4 md:px-6 flex items-center justify-between bg-white/80 dark:bg-[#050505]/80 backdrop-blur-xl border-b border-gray-200 dark:border-white/5 transition-colors duration-300">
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
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-purple-500 transition-colors"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher Free Fire, PUBG, Meru..."
            className="w-full bg-gray-100 dark:bg-white/5 border border-transparent focus:border-purple-500/50 rounded-xl py-2.5 pl-10 pr-4 text-sm text-gray-800 dark:text-white focus:outline-none transition-all placeholder:text-gray-400"
          />
        </form>
      </div>

      {/* DROITE : Badge rôle / Portefeuille revendeur / Actions */}
      <div className="flex items-center gap-2.5 md:gap-3">
        {hasWallet && (
          <Link
            href="/dashboard/wallet"
            className="hidden sm:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-purple-600/15 border border-purple-500/30 text-purple-700 dark:text-cyan-300 text-xs font-black hover:bg-purple-600/25 transition-colors"
          >
            <Wallet size={15} />
            <span>{formatGds(walletBalanceGds)}</span>
          </Link>
        )}

        {isAdmin && (
          <Link
            href="/dashboard/admin"
            className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-xs font-black uppercase tracking-wider hover:bg-amber-500/25 transition-colors"
          >
            <ShieldCheck size={15} />
            <span>Admin</span>
          </Link>
        )}

        <Link
          href="/dashboard/topup"
          className="p-2.5 rounded-xl bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300 hover:bg-purple-500/15 hover:text-purple-500 transition-colors"
          title="Recharger un jeu"
        >
          <Gamepad2 size={20} />
        </Link>

        {/* Notifications */}
        <div className="relative">
          <button
            onClick={() => setShowNotifPanel(!showNotifPanel)}
            className="relative p-2.5 rounded-xl bg-gray-100 dark:bg-white/5 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-white/10 transition-colors"
            aria-label="Notifications"
          >
            <Bell size={20} />
            {notifications > 0 && (
              <span className="absolute top-2 right-2.5 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
            )}
          </button>

          <AnimatePresence>
            {showNotifPanel && (
              <motion.div
                initial={{ opacity: 0, y: 10, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 10, scale: 0.95 }}
                className="absolute right-0 mt-2 w-80 bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-2xl shadow-2xl overflow-hidden z-50"
              >
                <div className="p-4 border-b border-gray-100 dark:border-white/5 flex justify-between items-center">
                  <h3 className="font-bold text-sm text-gray-800 dark:text-white">Notifications</h3>
                  <button
                    onClick={() => setNotifications(0)}
                    className="text-[10px] text-purple-600 hover:underline"
                  >
                    Tout lire
                  </button>
                </div>
                <div className="max-h-64 overflow-y-auto p-2">
                  <div className="p-3 hover:bg-gray-50 dark:hover:bg-white/5 rounded-xl transition-colors">
                    <p className="text-xs font-bold text-gray-800 dark:text-white">
                      Bienvenue {profile?.full_name || "sur AYZENO"} !
                    </p>
                    <p className="text-[11px] text-gray-500 mt-1">
                      Compte {isAdmin ? "Administrateur" : isReseller ? "Revendeur (tarifs préférentiels actifs)" : "Client"} actif.
                    </p>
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
