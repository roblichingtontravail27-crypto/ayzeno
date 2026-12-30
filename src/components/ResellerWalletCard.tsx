"use client";

import { useState } from "react";
import Image from "next/image";
import { Eye, EyeOff, Copy, Check, Wifi } from "lucide-react";
import { formatGds } from "@/lib/catalog";

interface ResellerWalletCardProps {
  holderName: string;
  email: string;
  walletNumber: string | null;
  balanceGds: number;
  compact?: boolean;
}

function maskWalletNumber(raw: string | null): string {
  const clean = (raw || "AZ0000").trim().toUpperCase();
  if (/^[A-Z]{2}[0-9]{4}$/.test(clean)) {
    return `${clean.slice(0, 2)}  ••••`;
  }
  return "••  ••••";
}

function formatVisibleWalletId(raw: string | null): string {
  const clean = (raw || "AZ0000").trim().toUpperCase();
  if (/^[A-Z]{2}[0-9]{4}$/.test(clean)) {
    return `${clean.slice(0, 2)}  ${clean.slice(2)}`;
  }
  return clean;
}

export default function ResellerWalletCard({
  holderName,
  email,
  walletNumber,
  balanceGds,
  compact = false,
}: ResellerWalletCardProps) {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  const displayNumber = revealed
    ? formatVisibleWalletId(walletNumber)
    : maskWalletNumber(walletNumber);

  const handleCopy = () => {
    if (!walletNumber) return;
    navigator.clipboard?.writeText(walletNumber).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div
      className={`relative w-full overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-[#021238] via-[#072b7a] to-[#031645] text-white shadow-[0_24px_60px_rgba(2,18,56,0.55)] border border-emerald-400/25 select-none ${
        compact ? "p-5" : "p-6 sm:p-7"
      }`}
      style={{ aspectRatio: "1.586 / 1" }}
    >
      {/* COURBES DÉCORATIVES FIDÈLES AU DESIGN CARTE AYZENO (VERT ÉMERAUDE + BLEU ROYAL + BLANC) */}
      <svg
        viewBox="0 0 640 404"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="absolute inset-0 w-full h-full pointer-events-none"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {/* Vague verte & blanche en haut à gauche */}
        <path d="M0 0 H155 C75 42 35 125 68 208 C22 178 0 120 0 60 Z" fill="#16c60c" opacity="0.92" />
        <path d="M0 95 C14 148 44 188 86 218 C36 202 8 170 0 132 Z" fill="#ffffff" opacity="0.95" />

        {/* Filigrane grand "A" bleu royal au centre-droit */}
        <path
          d="M425 96 L510 310 H456 L437 258 H362 L343 310 H292 L378 96 H425 Z M377 215 H422 L400 152 L377 215 Z"
          fill="#1d4ed8"
          opacity="0.28"
        />

        {/* Cartouche verte en haut à droite */}
        <path d="M398 0 H640 V86 H430 C404 86 392 66 398 0 Z" fill="#16c60c" opacity="0.95" />

        {/* Vague diagonale verte + bleue + blanche en bas à droite */}
        <path d="M270 404 C410 340 530 250 640 122 V404 H270 Z" fill="#16c60c" opacity="0.94" />
        <path d="M335 404 C448 346 555 274 640 192 V404 H335 Z" fill="#06256e" opacity="0.96" />
        <path d="M390 404 C480 356 565 304 640 244 V404 H390 Z" fill="#ffffff" />
      </svg>

      {/* CONTENU DE LA CARTE */}
      <div className="relative z-10 h-full flex flex-col justify-between">
        {/* LIGNE HAUTE : LOGO AYZENO + BADGE VERT PORTEFEUILLE */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="relative h-9 w-9 sm:h-11 sm:w-11 rounded-xl overflow-hidden bg-white p-0.5 shadow-md ring-1 ring-white/30 shrink-0">
              <Image
                src="/assets/ayzeno-logo.jpg"
                alt="AYZENO"
                fill
                className="object-cover rounded-lg"
              />
            </div>
            <div className="leading-none">
              <p className="text-lg sm:text-2xl font-black tracking-tight italic font-[var(--font-gamer)] drop-shadow">
                Ayzeno
              </p>
              <p className="text-[9px] sm:text-[11px] font-bold italic text-emerald-300 tracking-wide mt-0.5">
                Power Your Play.
              </p>
              <div className="h-[2px] w-20 bg-gradient-to-r from-emerald-400 to-transparent rounded-full mt-1" />
            </div>
          </div>

          <div className="text-right pr-1">
            <p className="text-[9px] sm:text-[11px] font-black uppercase tracking-wider text-white drop-shadow">
              CARTE PORTEFEUILLE
            </p>
            <p className="text-[10px] sm:text-xs font-black text-[#03184a] bg-white/90 inline-block px-2 py-0.5 rounded-full mt-1 shadow">
              {formatGds(balanceGds)}
            </p>
          </div>
        </div>

        {/* LIGNE MILIEU : PUCE DORÉE EMV + SANS-CONTACT + NUMÉRO PRIVÉ */}
        <div className="space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between">
            {/* Puce dorée EMV réaliste */}
            <div className="w-11 h-8 sm:w-14 sm:h-10 rounded-lg bg-gradient-to-br from-[#f9e18b] via-[#e2b444] to-[#b5831d] border border-yellow-200/70 shadow-inner relative overflow-hidden">
              <div className="absolute inset-x-0 top-1/3 h-[1px] bg-yellow-900/35" />
              <div className="absolute inset-x-0 top-2/3 h-[1px] bg-yellow-900/35" />
              <div className="absolute inset-y-0 left-1/3 w-[1px] bg-yellow-900/35" />
              <div className="absolute inset-y-0 left-2/3 w-[1px] bg-yellow-900/35" />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRevealed((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/45 hover:bg-black/70 border border-white/20 text-[10px] font-bold text-white backdrop-blur-sm transition-colors"
                title={revealed ? "Masquer l'ID privé" : "Afficher l'ID privé"}
              >
                {revealed ? <EyeOff size={12} /> : <Eye size={12} />}
                <span className="hidden sm:inline">{revealed ? "Masquer" : "Voir ID"}</span>
              </button>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/85 hover:bg-emerald-500 text-[10px] font-black text-white shadow transition-colors"
                title="Copier mon ID privé"
              >
                {copied ? <Check size={12} /> : <Copy size={12} />}
                <span className="hidden sm:inline">{copied ? "Copié" : "Copier"}</span>
              </button>
              <Wifi size={18} className="rotate-90 text-white/90 ml-1 hidden sm:block" />
            </div>
          </div>

          {/* ID UNIQUE PRIVÉ REVENDEUR (2 LETTRES MAJUSCULES + 4 CHIFFRES) */}
          <div>
            <p className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.2em] text-emerald-300/90 mb-0.5">
              ID PRIVÉ REVENDEUR
            </p>
            <div className="font-mono text-xl sm:text-2xl md:text-3xl font-black tracking-[0.22em] text-white drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]">
              {displayNumber}
            </div>
          </div>
        </div>

        {/* LIGNE BASSE : TITULAIRE (NOM + EMAIL) | STATUT | BADGE AYZENO */}
        <div className="flex items-end justify-between gap-2 pt-1">
          <div className="min-w-0 max-w-[65%]">
            <p className="text-[8px] sm:text-[9px] font-bold uppercase tracking-[0.18em] text-blue-200">
              TITULAIRE • NUMÉRO PRIVÉ
            </p>
            <p className="text-xs sm:text-sm md:text-base font-black uppercase tracking-wide text-white truncate">
              {holderName || "REVENDEUR AYZENO"}
            </p>
            <p className="text-[10px] sm:text-[11px] font-medium text-emerald-300 truncate">
              {email || "revendeur@ayzeno.ht"}
            </p>
          </div>

          <div className="flex items-end gap-3 shrink-0">
            <div className="hidden sm:block pl-3 border-l-2 border-emerald-400">
              <p className="text-[8px] font-bold uppercase tracking-widest text-blue-200">STATUT</p>
              <p className="text-xs font-black text-emerald-300">ACTIF</p>
            </div>
            <div className="text-right pl-2">
              <span className="text-sm sm:text-lg font-black italic tracking-tighter text-[#06256e] font-[var(--font-gamer)]">
                AYZENO
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
