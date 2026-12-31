"use client";

import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import Link from "next/link";
import {
  Loader2,
  Home,
  Gamepad2,
  CreditCard,
  History,
  Wallet,
  ShieldCheck,
  ShoppingBag,
} from "lucide-react";
import Sidebar from "./components/Sidebar";
import Topbar from "./components/Topbar";
import { useAuth } from "@/context/AuthContext";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading, isAdmin, hasWallet } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      const search = typeof window !== "undefined" ? window.location.search : "";
      const nextUrl = `${pathname || "/dashboard"}${search}`;
      router.replace(`/auth/login?next=${encodeURIComponent(nextUrl)}`);
    }
  }, [loading, user, router, pathname]);

  if (loading) {
    return (
      <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center bg-[#050811] text-white gap-4">
        <Loader2 className="animate-spin text-emerald-500" size={44} />
      </div>
    );
  }

  if (!user) return null;

  const mobileTabs = [
    { href: "/dashboard", label: "Accueil", icon: Home, exact: true },
    { href: "/dashboard/topup", label: "Jeux", icon: Gamepad2, exact: false },
    { href: "/dashboard/meru", label: "Meru", icon: CreditCard, exact: false },
    { href: "/dashboard/orders", label: "Commandes", icon: History, exact: false },
    isAdmin
      ? { href: "/dashboard/admin", label: "Admin", icon: ShieldCheck, exact: false }
      : hasWallet
      ? { href: "/dashboard/wallet", label: "Wallet", icon: Wallet, exact: false }
      : { href: "/dashboard/products", label: "Boutique", icon: ShoppingBag, exact: false },
  ];

  return (
    <div className="flex min-h-[100dvh] bg-[#f8f9fa] dark:bg-[#050811] transition-colors duration-300">
      {/* SIDEBAR TABLETTE & DESKTOP + TIROIR MOBILE */}
      <aside
        className={`fixed md:sticky top-0 z-40 h-[100dvh] w-64 bg-white/95 dark:bg-[#070b14]/95 backdrop-blur-xl border-r border-gray-200 dark:border-blue-500/15 transition-transform duration-300 ${
          isSidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        }`}
      >
        <Sidebar onNavigate={() => setIsSidebarOpen(false)} />
      </aside>

      {/* OVERLAY MOBILE */}
      {isSidebarOpen && (
        <div
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 z-30 md:hidden"
        />
      )}

      {/* CONTENU PRINCIPAL */}
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar toggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} />
        <div className="flex-1 overflow-y-auto p-0 pb-24 md:pb-6 scroll-smooth">{children}</div>
      </div>

      {/* BARRE DE NAVIGATION BASSE MOBILE (EXPÉRIENCE APP NATIVE ANDROID & IPHONE) */}
      <nav
        aria-label="Navigation mobile"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 dark:bg-[#050811]/95 backdrop-blur-xl border-t border-gray-200 dark:border-blue-500/20 safe-bottom"
      >
        <div className="grid grid-cols-5 h-16 px-1">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = tab.exact
              ? pathname === tab.href
              : Boolean(pathname?.startsWith(tab.href));
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-black transition-colors ${
                  active
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-gray-500 dark:text-gray-400 hover:text-blue-600"
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2.5 : 2} />
                <span className="truncate max-w-full">{tab.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
