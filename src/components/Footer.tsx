"use client";

import { Facebook, Instagram, MessageCircle, Mail, MapPin } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useLanguage } from "../context/LanguageContext";

export default function Footer() {
  const { t } = useLanguage();
  const currentYear = new Date().getFullYear();

  const footerLinks = {
    plateforme: [
      { name: t("Accueil", "Lakay"), href: "/" },
      { name: t("Jeux", "Jwèt"), href: "/#jeux" },
      { name: t("Services", "Sèvis"), href: "/#services" },
      { name: t("Promotions", "Espesyal"), href: "/#promos" },
    ],
    support: [
      { name: t("FAQ & Aide", "Kesyon & Èd"), href: "/#faq" },
      { name: t("Centre de Contact", "Sant Kontak"), href: "/contact" },
      { name: t("Conditions d'utilisation", "Kondisyon Itilizasyon"), href: "/terms" },
      { name: t("Politique de confidentialité", "Politik Konfidansyalite"), href: "/privacy" },
    ],
    social: [
      { name: "WhatsApp", icon: MessageCircle, href: "/contact", color: "hover:text-green-500" },
      { name: "Instagram", icon: Instagram, href: "#", color: "hover:text-pink-500" },
      { name: "Facebook", icon: Facebook, href: "#", color: "hover:text-blue-600" },
    ],
  };

  return (
    <footer className="relative bg-white dark:bg-[#050505] pt-20 pb-10 px-6 border-t border-gray-100 dark:border-white/5 overflow-hidden transition-colors duration-300">
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-full h-[1px] bg-gradient-to-r from-transparent via-purple-500/50 to-transparent" />

      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-16">
          {/* COLONNE 1 : BRANDING AYZENO */}
          <div className="flex flex-col gap-6">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="relative h-11 w-11 rounded-xl overflow-hidden bg-white p-0.5 ring-1 ring-black/10 dark:ring-white/15 shrink-0">
                <Image
                  src="/assets/ayzeno-logo.jpg"
                  alt="AYZENO"
                  fill
                  className="object-cover rounded-lg"
                />
              </div>
              <div className="flex flex-col leading-none">
                <span className="text-xl font-black tracking-tighter uppercase dark:text-white font-[var(--font-gamer)]">
                  AYZENO
                </span>
                <span className="text-[10px] font-bold tracking-[0.25em] text-purple-600 dark:text-cyan-400 uppercase">
                  POWER YOUR PLAY
                </span>
              </div>
            </Link>
            <p className="text-sm font-medium text-gray-500 dark:text-gray-400 leading-relaxed">
              {t(
                "La plateforme de référence pour le top-up gaming et la Carte de Débit Meru en Haïti. Rapide, sécurisé et pensé pour la communauté.",
                "Platfòm referans pou top-up gaming ak Kat Debi Meru an Ayiti. Rapid, sekirize epi panse pou kominote a."
              )}
            </p>
            <div className="flex gap-4">
              {footerLinks.social.map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`p-2 rounded-xl bg-gray-50 dark:bg-white/5 text-gray-400 transition-all ${item.color}`}
                >
                  <item.icon size={20} />
                </Link>
              ))}
            </div>
          </div>

          {/* COLONNE 2 : NAVIGATION */}
          <div>
            <h4 className="text-sm font-black uppercase tracking-widest mb-6 dark:text-white">
              {t("Plateforme", "Platfòm")}
            </h4>
            <ul className="flex flex-col gap-4">
              {footerLinks.plateforme.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-sm font-bold text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-cyan-400 transition-colors"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* COLONNE 3 : SUPPORT */}
          <div>
            <h4 className="text-sm font-black uppercase tracking-widest mb-6 dark:text-white">
              {t("Support & Légal", "Sipò & Legal")}
            </h4>
            <ul className="flex flex-col gap-4">
              {footerLinks.support.map((link) => (
                <li key={link.name}>
                  <Link
                    href={link.href}
                    className="text-sm font-bold text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-cyan-400 transition-colors"
                  >
                    {link.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* COLONNE 4 : CONTACT LOCAL */}
          <div>
            <h4 className="text-sm font-black uppercase tracking-widest mb-6 dark:text-white">
              {t("Contact", "Kontak")}
            </h4>
            <ul className="flex flex-col gap-4">
              <li className="flex items-center gap-3 text-sm font-medium text-gray-500 dark:text-gray-400">
                <Mail size={16} className="text-purple-600" />
                contact@ayzeno.ht
              </li>
              <li className="flex items-start gap-3 text-sm font-medium text-gray-500 dark:text-gray-400">
                <MapPin size={16} className="text-purple-600 shrink-0" />
                Haïti
              </li>
              <li className="mt-4 p-4 rounded-2xl bg-purple-600/5 border border-purple-600/10">
                <p className="text-[10px] font-black uppercase tracking-widest text-purple-600 mb-1">
                  {t("Status Service", "Eta Sèvis")}
                </p>
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                  <span className="text-xs font-bold dark:text-white">
                    {t("Tous les serveurs sont en ligne", "Tout sistèm yo an liy")}
                  </span>
                </div>
              </li>
            </ul>
          </div>
        </div>

        {/* COPYRIGHT BORDER */}
        <div className="pt-10 border-t border-gray-100 dark:border-white/5 flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">
            © {currentYear} AYZENO — POWER YOUR PLAY. {t("TOUS DROITS RÉSERVÉS.", "TOUT DWA REZÈVE.")}
          </p>
          <div className="flex items-center gap-2 opacity-70">
            <span className="text-[10px] font-black border border-gray-300 dark:border-white/20 px-2 py-1 rounded tracking-tighter">
              MONCASH
            </span>
            <span className="text-[10px] font-black border border-gray-300 dark:border-white/20 px-2 py-1 rounded tracking-tighter">
              MERU VISA
            </span>
            <span className="text-[10px] font-black border border-gray-300 dark:border-white/20 px-2 py-1 rounded tracking-tighter">
              NATCASH
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
