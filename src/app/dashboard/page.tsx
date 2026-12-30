"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/utils/supabase/client";
import {
  ArrowUpRight,
  Wallet,
  CreditCard,
  Gamepad2,
  Plus,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { AYZENO_GAMES, formatGds, MERU_CREATE_FEE_GDS, MERU_MIN_USD } from "@/lib/catalog";

export default function DashboardPage() {
  const { user, profile, isAdmin, isReseller, hasWallet, walletBalanceGds } = useAuth();
  const [orderCount, setOrderCount] = useState<number>(0);

  useEffect(() => {
    if (!user) return;
    supabase
      .from("ayzeno_requests")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .then(({ count }) => {
        if (typeof count === "number") setOrderCount(count);
      });
  }, [user]);

  const displayName =
    profile?.full_name ||
    user?.user_metadata?.first_name ||
    user?.email?.split("@")[0] ||
    "Gamer";

  return (
    <div className="w-full pb-24 text-gray-900 dark:text-white transition-colors duration-300">
      {/* HERO SECTION DASHBOARD */}
      <div className="relative overflow-hidden bg-gradient-to-br from-purple-900/30 via-[#0b0b12] to-cyan-900/20 border-b border-gray-200 dark:border-white/5 px-6 py-10 md:py-12">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-600/20 border border-purple-500/30 text-purple-300 text-[10px] font-black uppercase tracking-widest">
              <Sparkles size={12} />
              <span>
                {isAdmin
                  ? "Compte Administrateur AYZENO"
                  : isReseller
                  ? "Compte Revendeur • Tarifs préférentiels (110 💎 = 135 GDS)"
                  : "AYZENO — Power Your Play"}
              </span>
            </div>
            <h1 className="text-3xl md:text-5xl font-black uppercase italic tracking-tighter text-white font-[var(--font-gamer)]">
              Salut, <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-cyan-400">{displayName}</span>
            </h1>
            <p className="text-sm md:text-base text-gray-300 max-w-2xl">
              Recharge Free Fire, PUBG, Call of Duty, Roblox, Fortnite et plus en quelques secondes, ou gère ta Carte de Débit Meru.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/dashboard/topup?game=Free%20Fire"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 text-white font-black text-xs uppercase tracking-widest shadow-lg hover:scale-[1.02] transition-transform"
              >
                <Gamepad2 size={16} />
                Recharger Free Fire
              </Link>
              <Link
                href="/dashboard/meru"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs uppercase tracking-widest transition-colors"
              >
                <CreditCard size={16} />
                Carte Meru
              </Link>
              {isAdmin && (
                <Link
                  href="/dashboard/admin"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/30 text-amber-200 font-black text-xs uppercase tracking-widest transition-colors"
                >
                  <ShieldCheck size={16} />
                  Ouvrir l&apos;Admin
                </Link>
              )}
            </div>
          </div>

          {/* CARTE PORTEFEUILLE (STRICTEMENT REVENDEUR) OU RÉSUMÉ COMMANDES */}
          {hasWallet ? (
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="w-full lg:w-96 rounded-3xl bg-gradient-to-br from-purple-700 via-indigo-700 to-cyan-600 p-6 text-white shadow-2xl border border-white/15"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-widest text-white/80">
                  <Wallet size={16} /> Portefeuille AYZENO
                </span>
                <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-black/25">
                  Revendeur
                </span>
              </div>
              <p className="text-3xl font-black tracking-tight mb-5">{formatGds(walletBalanceGds)}</p>
              <div className="flex gap-3">
                <Link
                  href="/dashboard/wallet"
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-white text-black font-black text-xs uppercase tracking-wider hover:bg-gray-100 transition-colors"
                >
                  <Plus size={14} /> Recharger
                </Link>
                <Link
                  href="/dashboard/topup?game=Free%20Fire"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-black/30 border border-white/20 text-white font-bold text-xs uppercase tracking-wider hover:bg-black/40 transition-colors"
                >
                  Acheter 💎 <ArrowUpRight size={14} />
                </Link>
              </div>
            </motion.div>
          ) : (
            <div className="w-full lg:w-80 rounded-3xl bg-white/5 border border-white/10 backdrop-blur-md p-6 text-white space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-widest text-gray-400">
                  Mes Commandes
                </span>
                <span className="text-[10px] font-bold uppercase px-2.5 py-1 rounded-full bg-purple-600/30 text-purple-200">
                  {isAdmin ? "Admin" : "Client"}
                </span>
              </div>
              <p className="text-4xl font-black font-[var(--font-gamer)]">{orderCount}</p>
              <Link
                href="/dashboard/orders"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-400 hover:underline uppercase tracking-wider"
              >
                Voir mon historique <ArrowUpRight size={14} />
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* SECTION JEUX (TOUS LES 9 JEUX) */}
      <div className="max-w-7xl mx-auto px-6 mt-10 space-y-12">
        <section>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-black uppercase tracking-tight font-[var(--font-gamer)]">
                Gaming <span className="text-purple-600 dark:text-cyan-400">Top-Up</span>
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Tous nos jeux disponibles — clique sur un jeu pour recharger immédiatement.
              </p>
            </div>
            <Link
              href="/dashboard/products"
              className="text-xs font-black uppercase tracking-widest text-purple-600 dark:text-cyan-400 hover:underline"
            >
              Tout voir →
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {AYZENO_GAMES.map((game) => {
              const basePrice = isReseller
                ? game.packs[0]?.resellerPriceGds
                : game.packs[0]?.priceGds;
              return (
                <Link
                  key={game.slug}
                  href={`/dashboard/topup?game=${encodeURIComponent(game.name)}`}
                  className="group relative flex flex-col bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-2xl overflow-hidden hover:border-purple-500/60 hover:-translate-y-1 transition-all shadow-sm hover:shadow-xl hover:shadow-purple-500/10"
                >
                  <div className="relative h-32 w-full bg-black/30 overflow-hidden">
                    <Image
                      src={game.image}
                      alt={game.name}
                      fill
                      className="object-cover group-hover:scale-110 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    {game.popular && (
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-purple-600 text-white text-[9px] font-black uppercase tracking-wider">
                        Populaire
                      </span>
                    )}
                  </div>
                  <div className="p-3.5 flex flex-col flex-1">
                    <h3 className="font-black text-sm uppercase tracking-tight group-hover:text-purple-500 dark:group-hover:text-cyan-400 transition-colors">
                      {game.name}
                    </h3>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                      Dès {formatGds(basePrice || 145)}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* SECTION CARTE DE DÉBIT MERU */}
        <section>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-2xl font-black uppercase tracking-tight font-[var(--font-gamer)]">
                Services <span className="text-purple-600 dark:text-cyan-400">Financiers</span>
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Création et recharge officielle de Carte de Débit VISA Meru.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl p-6 md:p-8 shadow-xl">
            <div className="lg:col-span-4 flex justify-center">
              <div className="relative w-52 aspect-[640/989] rounded-2xl overflow-hidden shadow-2xl ring-1 ring-white/15">
                <Image
                  src="/assets/games/meru/meru-card.jpg"
                  alt="Carte de débit VISA Corporate Meru"
                  fill
                  className="object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-8 space-y-5">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-600/15 text-purple-600 dark:text-cyan-400 text-[10px] font-black uppercase tracking-widest">
                <CreditCard size={12} /> Carte de Débit VISA Meru
              </span>
              <h3 className="text-2xl md:text-3xl font-black uppercase tracking-tight font-[var(--font-gamer)]">
                Création ({formatGds(MERU_CREATE_FEE_GDS)}) &amp; Recharge (Min. {MERU_MIN_USD} USD)
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                Demande la création de ta carte de débit Meru pour seulement{" "}
                <strong>{formatGds(MERU_CREATE_FEE_GDS)}</strong> ou recharge ta carte existante
                par email ou <code>$tag</code> avec calcul automatique USD ⇄ GDS.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/dashboard/meru?tab=create"
                  className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 text-white font-black text-xs uppercase tracking-widest shadow-lg hover:scale-[1.02] transition-transform"
                >
                  Créer une carte ({formatGds(MERU_CREATE_FEE_GDS)})
                </Link>
                <Link
                  href="/dashboard/meru?tab=recharge"
                  className="px-6 py-3.5 rounded-xl bg-gray-900 dark:bg-white/10 text-white font-bold text-xs uppercase tracking-widest hover:bg-purple-600 transition-colors"
                >
                  Recharger ma carte Meru →
                </Link>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
