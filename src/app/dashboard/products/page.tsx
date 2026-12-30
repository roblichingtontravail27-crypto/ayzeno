"use client";

import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { Search, Gamepad2, CreditCard, Zap, ArrowRight } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { AYZENO_GAMES, formatGds, MERU_CREATE_FEE_GDS } from "@/lib/catalog";
import { useAuth } from "@/context/AuthContext";

const CATEGORIES = [
  { id: "all", name: "Tout", icon: Zap },
  { id: "games", name: "Jeux (9)", icon: Gamepad2 },
  { id: "finance", name: "Carte Meru", icon: CreditCard },
];

function ProductsContent() {
  const searchParams = useSearchParams();
  const { isReseller } = useAuth();
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchQuery, setSearchQuery] = useState(searchParams.get("q") || "");

  const items = [
    ...AYZENO_GAMES.map((g) => ({
      id: g.slug,
      name: g.name,
      category: "games",
      description: `${g.currencyLabel} • Livraison rapide`,
      image: g.image,
      priceGds: isReseller ? g.packs[0].resellerPriceGds : g.packs[0].priceGds,
      href: `/dashboard/topup?game=${encodeURIComponent(g.name)}`,
      badge: g.popular ? "Populaire" : g.currencyLabel,
    })),
    {
      id: "meru-create",
      name: "Création Carte Meru",
      category: "finance",
      description: "Carte de débit VISA Corporate Meru — Frais fixe",
      image: "/assets/games/meru/meru-card.jpg",
      priceGds: MERU_CREATE_FEE_GDS,
      href: "/dashboard/meru?tab=create",
      badge: "Création",
    },
    {
      id: "meru-recharge",
      name: "Recharge Carte Meru",
      category: "finance",
      description: "Recharge en USD / GDS (Min. 4 USD • Email ou $tag)",
      image: "/assets/games/meru/cover.jpg",
      priceGds: 687,
      href: "/dashboard/meru?tab=recharge",
      badge: "Min. 4 USD",
    },
  ];

  const filtered = items.filter((item) => {
    const matchCat = selectedCategory === "all" || item.category === selectedCategory;
    const matchQ =
      !searchQuery.trim() ||
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchCat && matchQ;
  });

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <h1 className="text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter mb-2">
            Boutique <span className="text-purple-600 dark:text-cyan-400">AYZENO</span>
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Tous les jeux et services Meru disponibles en Gourdes (GDS).
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Rechercher un jeu ou service..."
            className="w-full bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/50"
          />
        </div>
      </div>

      {/* Catégories */}
      <div className="flex gap-2 overflow-x-auto pb-2">
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const active = selectedCategory === cat.id;
          return (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                active
                  ? "bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-lg"
                  : "bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 text-gray-600 dark:text-gray-400 hover:border-purple-500/40"
              }`}
            >
              <Icon size={15} />
              {cat.name}
            </button>
          );
        })}
      </div>

      {/* Grille */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filtered.map((item) => (
          <motion.div
            key={item.id}
            whileHover={{ y: -5 }}
            className="group flex flex-col bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl overflow-hidden shadow-lg"
          >
            <div className="relative h-48 w-full bg-black/40 overflow-hidden">
              <Image
                src={item.image}
                alt={item.name}
                fill
                className="object-cover group-hover:scale-110 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
              <span className="absolute top-3 left-3 px-3 py-1 rounded-full bg-purple-600/90 text-white text-[10px] font-black uppercase tracking-wider">
                {item.badge}
              </span>
            </div>

            <div className="p-5 flex flex-col flex-1">
              <h3 className="text-lg font-black uppercase font-[var(--font-gamer)] tracking-tight">
                {item.name}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 mb-4">
                {item.description}
              </p>
              <div className="mt-auto flex items-center justify-between pt-3 border-t border-gray-100 dark:border-white/5">
                <div>
                  <span className="block text-[10px] text-gray-400 uppercase font-bold">À partir de</span>
                  <span className="text-base font-black text-purple-600 dark:text-cyan-400">
                    {formatGds(item.priceGds)}
                  </span>
                </div>
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gray-900 dark:bg-white text-white dark:text-black font-black text-xs uppercase tracking-wider hover:bg-purple-600 dark:hover:bg-cyan-400 hover:text-white dark:hover:text-black transition-colors"
                >
                  Ouvrir <ArrowRight size={14} />
                </Link>
              </div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-gray-400">Chargement de la boutique...</div>}>
      <ProductsContent />
    </Suspense>
  );
}
