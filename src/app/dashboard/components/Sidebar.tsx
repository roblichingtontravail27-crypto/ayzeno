"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Wallet,
  ShoppingBag,
  Gamepad2,
  CreditCard,
  History,
  User,
  Shield,
  ShieldCheck,
  LogOut,
  HelpCircle,
  Download,
} from "lucide-react";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { formatGds } from "@/lib/catalog";

export default function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isAdmin, isReseller, hasWallet, walletBalanceGds, signOut } = useAuth();

  const navItems = [
    { name: "Vue d'ensemble", href: "/dashboard", icon: LayoutDashboard },
    { name: "Gaming Top-Up", href: "/dashboard/topup", icon: Gamepad2 },
    { name: "Carte Meru", href: "/dashboard/meru", icon: CreditCard },
    { name: "Boutique Jeux", href: "/dashboard/products", icon: ShoppingBag },
    ...(hasWallet
      ? [
          {
            name: "Portefeuille AYZENO",
            href: "/dashboard/wallet",
            icon: Wallet,
            badge: formatGds(walletBalanceGds),
          },
        ]
      : []),
    ...(isReseller || isAdmin
      ? [
          {
            name: "Pubs à télécharger",
            href: "/dashboard/promos",
            icon: Download,
          },
        ]
      : []),
    ...(isAdmin
      ? [{ name: "Administration", href: "/dashboard/admin", icon: ShieldCheck }]
      : []),
    { name: "Historique", href: "/dashboard/orders", icon: History },
    { name: "Mon Profil", href: "/dashboard/profile", icon: User },
    { name: "Sécurité", href: "/dashboard/security", icon: Shield },
  ];

  const handleSignOut = async () => {
    await signOut();
    router.push("/auth/login");
  };

  return (
    <div className="h-full flex flex-col justify-between p-4 overflow-y-auto">
      <div>
        {/* LOGO AYZENO */}
        <div className="h-20 flex items-center justify-center mb-4">
          <Link
            href="/"
            onClick={onNavigate}
            className="flex items-center gap-3 cursor-pointer hover:opacity-90 transition-opacity"
          >
            <div className="relative h-11 w-11 rounded-xl overflow-hidden bg-white p-0.5 ring-1 ring-black/10 dark:ring-white/15 shrink-0">
              <Image
                src="/assets/ayzeno-logo.jpg"
                alt="AYZENO"
                fill
                className="object-cover rounded-lg"
                priority
              />
            </div>
            <div className="flex flex-col leading-none">
              <span className="text-lg font-black uppercase tracking-tight dark:text-white font-[var(--font-gamer)]">
                AYZENO
              </span>
              <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-blue-600 dark:text-cyan-400">
                {isAdmin ? "ADMINISTRATEUR" : isReseller ? "REVENDEUR" : "CLIENT"}
              </span>
            </div>
          </Link>
        </div>

        {/* NAVIGATION */}
        <nav className="space-y-1.5">
          <p className="px-4 text-[10px] font-black uppercase tracking-widest text-gray-400 mb-2">
            Menu Principal
          </p>

          {navItems.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${
                  isActive
                    ? "bg-gradient-to-r from-blue-600 to-emerald-500 text-white shadow-lg shadow-blue-500/25 font-bold"
                    : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-white/5 hover:text-blue-600 dark:hover:text-white"
                }`}
              >
                <Icon
                  size={19}
                  className={`shrink-0 transition-colors ${
                    isActive ? "text-white" : "group-hover:text-blue-500"
                  }`}
                />
                <span className="text-sm font-medium tracking-wide truncate">{item.name}</span>

                {"badge" in item && item.badge ? (
                  <span
                    className={`ml-auto text-[10px] font-black px-2 py-0.5 rounded-full ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-emerald-500/15 text-blue-600 dark:text-cyan-400"
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : (
                  isActive && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-white shadow-sm" />
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* BAS DE PAGE */}
      <div className="space-y-2 pt-5 border-t border-gray-200 dark:border-white/5 mt-6">
        <Link
          href="/contact"
          onClick={onNavigate}
          className="flex items-center gap-3 px-4 py-3 rounded-xl text-gray-500 dark:text-gray-400 hover:bg-cyan-500/10 hover:text-cyan-500 transition-all group"
        >
          <HelpCircle size={20} className="group-hover:text-cyan-500 transition-colors" />
          <span className="text-sm font-medium">Besoin d&apos;aide ?</span>
        </Link>

        <button
          onClick={handleSignOut}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-500/80 hover:bg-red-500 hover:text-white hover:shadow-lg hover:shadow-red-500/20 transition-all group"
        >
          <LogOut size={20} className="group-hover:text-white transition-colors" />
          <span className="text-sm font-bold">Déconnexion</span>
        </button>
      </div>
    </div>
  );
}
