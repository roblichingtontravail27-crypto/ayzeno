"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { X, Maximize, ArrowUpRight, Download, Loader2, Megaphone } from "lucide-react";
import type { PromoItem } from "./PromoShowcase";

interface PromoLightboxModalProps {
  promo: PromoItem | null;
  onClose: () => void;
  canDownload?: boolean;
  downloading?: boolean;
  onDownload?: () => void;
}

export default function PromoLightboxModal({
  promo,
  onClose,
  canDownload = false,
  downloading = false,
  onDownload,
}: PromoLightboxModalProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (!promo) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [promo, onClose]);

  if (!promo) return null;

  const handleNativeFullscreen = () => {
    const v = videoRef.current as
      | (HTMLVideoElement & { webkitEnterFullscreen?: () => void })
      | null;
    if (!v) return;
    if (typeof v.requestFullscreen === "function") {
      v.requestFullscreen().catch(() => {});
    } else if (typeof v.webkitEnterFullscreen === "function") {
      v.webkitEnterFullscreen();
    }
  };

  const renderCta = () => {
    if (!promo.link_url) return null;
    const isInternal = promo.link_url.startsWith("/");
    const cls =
      "inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shrink-0";
    if (isInternal) {
      return (
        <Link href={promo.link_url} onClick={onClose} className={cls}>
          Profiter <ArrowUpRight size={14} />
        </Link>
      );
    }
    return (
      <a href={promo.link_url} target="_blank" rel="noopener noreferrer" className={cls}>
        Découvrir <ArrowUpRight size={14} />
      </a>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Promotion : ${promo.title}`}
      onClick={onClose}
      className="fixed inset-0 z-[220] bg-black/92 backdrop-blur-xl flex items-center justify-center p-3 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl bg-[#050811] text-white border border-emerald-500/45 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92dvh]"
      >
        {/* Barre supérieure */}
        <div className="px-4 sm:px-6 py-3.5 bg-gradient-to-r from-[#06256e] to-emerald-600/80 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Megaphone size={16} className="text-emerald-300 shrink-0" />
            <p className="text-xs sm:text-sm font-black uppercase tracking-wider truncate font-[var(--font-gamer)]">
              {promo.title}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {promo.media_type === "video" && (
              <button
                type="button"
                onClick={handleNativeFullscreen}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-black/40 hover:bg-black/70 border border-white/20 text-[11px] font-black uppercase tracking-wider transition-colors"
              >
                <Maximize size={13} />
                <span className="hidden sm:inline">Plein écran</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer l'aperçu agrandi"
              className="p-2 rounded-full bg-black/40 hover:bg-red-600 text-white transition-colors"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Média agrandi */}
        <div className="relative bg-black flex items-center justify-center flex-1 min-h-0 overflow-hidden">
          {promo.media_type === "video" ? (
            <video
              ref={videoRef}
              key={`zoom-${promo.id}`}
              src={promo.media_url}
              controls
              autoPlay
              playsInline
              className="w-full max-h-[72dvh] object-contain bg-black"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={`zoom-${promo.id}`}
              src={promo.media_url}
              alt={promo.title}
              className="w-full max-h-[72dvh] object-contain bg-black"
            />
          )}
        </div>

        {/* Pied de modale */}
        <div className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-t border-white/10">
          <div className="min-w-0">
            {promo.description && (
              <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">{promo.description}</p>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {canDownload && onDownload && (
              <button
                type="button"
                disabled={downloading}
                onClick={onDownload}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 text-xs font-black uppercase tracking-wider transition-colors disabled:opacity-60"
              >
                {downloading ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Download size={14} />
                )}
                Télécharger
              </button>
            )}
            {renderCta()}
          </div>
        </div>
      </div>
    </div>
  );
}
