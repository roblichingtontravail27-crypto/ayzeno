"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  X,
  Volume2,
  VolumeX,
  Megaphone,
  ArrowUpRight,
  Download,
  Loader2,
  Maximize2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { downloadPromoMedia } from "@/lib/downloadMedia";
import { fetchActivePromos, readCachedPromos } from "@/lib/promosClient";
import PromoLightboxModal from "./PromoLightboxModal";

export interface PromoItem {
  id: string;
  title: string;
  description: string | null;
  media_type: "image" | "video";
  media_url: string;
  link_url: string | null;
  duration_seconds: number;
}

const PHOTO_DURATION_MS = 2500; // 2.5 secondes exactes pour toute photo

function getPromoDurationMs(promo: PromoItem): number {
  if (promo.media_type === "image") return PHOTO_DURATION_MS;
  return Math.max(3, Number(promo.duration_seconds || 15)) * 1000;
}

function formatRemaining(ms: number, isImage: boolean): string {
  if (isImage) return `${Math.max(0.1, ms / 1000).toFixed(1)}s`;
  return `${Math.max(1, Math.ceil(ms / 1000))}s`;
}

export default function PromoShowcase() {
  const { isReseller, isAdmin, session } = useAuth();
  const canDownloadPromo = isReseller || isAdmin;
  const [promos, setPromos] = useState<PromoItem[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingMs, setRemainingMs] = useState(PHOTO_DURATION_MS);
  const [muted, setMuted] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [showQuadrant, setShowQuadrant] = useState(false);
  const [quadrantDismissed, setQuadrantDismissed] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const bannerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    const cached = readCachedPromos();
    if (cached && cached.length > 0) {
      setPromos(cached);
      setRemainingMs(getPromoDurationMs(cached[0]));
    }
    fetchActivePromos()
      .then((list) => {
        if (active && list.length > 0) {
          setPromos(list);
          setRemainingMs((prev) => (cached && cached.length > 0 ? prev : getPromoDurationMs(list[0])));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Rotation automatique : 2.5 s exactes pour toute photo, N secondes (14-15 s) pour les vidéos
  const current = promos[currentIdx] || null;
  const totalMs = current ? getPromoDurationMs(current) : PHOTO_DURATION_MS;

  useEffect(() => {
    if (!current || expanded) return;
    setRemainingMs(totalMs);
    const interval = setInterval(() => {
      setRemainingMs((prev) => {
        if (prev <= 100) {
          if (promos.length > 1) {
            setCurrentIdx((idx) => (idx + 1) % promos.length);
          }
          return totalMs;
        }
        return prev - 100;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [current, promos.length, totalMs, expanded]);

  // Faire apparaître le petit quadrant publicitaire après 4 s ou dès qu'on scrolle sous la bannière
  useEffect(() => {
    if (promos.length === 0 || quadrantDismissed) return;

    const timer = setTimeout(() => {
      setShowQuadrant(true);
    }, 4000);

    const onScroll = () => {
      if (window.scrollY > 380) {
        setShowQuadrant(true);
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [promos.length, quadrantDismissed]);

  if (!current) return null;

  const progressPct = Math.min(100, Math.max(0, ((totalMs - remainingMs) / totalMs) * 100));
  const timeBadge = formatRemaining(remainingMs, current.media_type === "image");

  const goPrev = () => {
    setCurrentIdx((idx) => (idx - 1 + promos.length) % promos.length);
  };
  const goNext = () => {
    setCurrentIdx((idx) => (idx + 1) % promos.length);
  };

  const handleDownloadCurrent = async () => {
    if (!current || !canDownloadPromo || downloadingId) return;
    setDownloadingId(current.id);
    try {
      await downloadPromoMedia({
        id: current.id,
        title: current.title,
        mediaType: current.media_type,
        mediaUrl: current.media_url,
        accessToken: session?.access_token || null,
      });
    } finally {
      setDownloadingId(null);
    }
  };

  const renderLinkButton = (compact = false) => {
    if (!current.link_url) return null;
    const isInternal = current.link_url.startsWith("/");
    const cls = compact
      ? "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-gradient-to-r from-blue-600 to-emerald-500 text-white text-[10px] font-black uppercase tracking-wider shrink-0"
      : "inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white text-xs font-black uppercase tracking-wider shadow-lg shrink-0";

    if (isInternal) {
      return (
        <Link href={current.link_url} className={cls}>
          {compact ? "Voir" : "Profiter"} <ArrowUpRight size={compact ? 12 : 14} />
        </Link>
      );
    }
    return (
      <a href={current.link_url} target="_blank" rel="noopener noreferrer" className={cls}>
        {compact ? "Voir" : "Découvrir"} <ArrowUpRight size={compact ? 12 : 14} />
      </a>
    );
  };

  return (
    <>
      {/* 1) SECTION PUBLICITÉ SUR LA PAGE D'ACCUEIL */}
      <section ref={bannerRef} id="publicites" className="relative z-10 pt-8 pb-4 px-4 sm:px-6">
        <div className="max-w-5xl mx-auto bg-[#050811] text-white border border-emerald-500/30 rounded-3xl overflow-hidden shadow-2xl">
          {/* Barre de progression fluide */}
          <div className="w-full h-1 bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-100 linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 items-center">
            {/* Média Photo ou Vidéo — clic pour agrandir */}
            <div className="md:col-span-7 relative bg-black aspect-video w-full overflow-hidden">
              {current.media_type === "video" ? (
                <video
                  key={current.id}
                  src={current.media_url}
                  autoPlay
                  muted={muted}
                  loop
                  playsInline
                  onClick={() => setExpanded(true)}
                  className="w-full h-full object-cover cursor-pointer"
                />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={current.id}
                  src={current.media_url}
                  alt={current.title}
                  onClick={() => setExpanded(true)}
                  className="w-full h-full object-cover cursor-pointer"
                />
              )}

              {/* Badges haut */}
              <div className="absolute top-3 left-3 flex items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/75 border border-emerald-400/40 text-emerald-400 text-[10px] font-black uppercase tracking-widest backdrop-blur-md">
                  <Megaphone size={11} /> Sponsorisé
                </span>
                <span className="px-2 py-1 rounded-full bg-blue-600/90 text-white text-[10px] font-black font-mono">
                  {timeBadge}
                </span>
              </div>

              <div className="absolute bottom-3 right-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setExpanded(true)}
                  aria-label="Agrandir la promotion"
                  title="Agrandir en plein écran"
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-black/80 text-white border border-emerald-400/45 hover:bg-emerald-600 text-[10px] font-black uppercase tracking-wider transition-colors"
                >
                  <Maximize2 size={13} /> Agrandir
                </button>
                {current.media_type === "video" && (
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? "Activer le son" : "Couper le son"}
                    className="p-2 rounded-full bg-black/75 text-white border border-white/20 hover:bg-emerald-600 transition-colors"
                  >
                    {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                  </button>
                )}
              </div>
            </div>

            {/* Détails & contrôles */}
            <div className="md:col-span-5 p-5 sm:p-6 space-y-4">
              <div className="space-y-1.5">
                <p className="text-[10px] font-black uppercase tracking-widest text-blue-400">
                  Offre &amp; Publicité AYZENO
                </p>
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight font-[var(--font-gamer)] leading-tight">
                  {current.title}
                </h2>
                {current.description && (
                  <p className="text-xs sm:text-sm text-gray-300 leading-relaxed">
                    {current.description}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  {renderLinkButton(false)}
                  {canDownloadPromo && (
                    <button
                      type="button"
                      disabled={downloadingId === current.id}
                      onClick={handleDownloadCurrent}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-emerald-600 text-emerald-300 hover:text-white border border-emerald-500/40 text-xs font-black uppercase tracking-wider transition-colors disabled:opacity-60"
                    >
                      {downloadingId === current.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Download size={14} />
                      )}
                      Télécharger
                    </button>
                  )}
                </div>

                {promos.length > 1 && (
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={goPrev}
                      aria-label="Publicité précédente"
                      className="p-2 rounded-xl bg-white/10 hover:bg-blue-600 text-white transition-colors"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <span className="text-[11px] font-mono font-bold text-gray-400 px-1">
                      {currentIdx + 1}/{promos.length}
                    </span>
                    <button
                      type="button"
                      onClick={goNext}
                      aria-label="Publicité suivante"
                      className="p-2 rounded-xl bg-white/10 hover:bg-emerald-500 text-white transition-colors"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2) PETIT QUADRANT PUBLICITAIRE FLOTTANT (APPARAÎT APRÈS L'ACCUEIL) */}
      {showQuadrant && !quadrantDismissed && (
        <aside
          aria-label="Publicité AYZENO"
          className="fixed bottom-20 sm:bottom-5 right-3 sm:right-5 z-[130] w-[260px] sm:w-[300px] bg-[#050811]/95 backdrop-blur-xl text-white border border-emerald-500/45 rounded-2xl shadow-2xl overflow-hidden safe-bottom"
        >
          <div className="w-full h-1 bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-100 linear"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="relative aspect-video w-full bg-black overflow-hidden">
            {current.media_type === "video" ? (
              <video
                key={`mini-${current.id}`}
                src={current.media_url}
                autoPlay
                muted={muted}
                loop
                playsInline
                onClick={() => setExpanded(true)}
                className="w-full h-full object-cover cursor-pointer"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`mini-${current.id}`}
                src={current.media_url}
                alt={current.title}
                onClick={() => setExpanded(true)}
                className="w-full h-full object-cover cursor-pointer"
              />
            )}

            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-black/80 text-emerald-400 border border-emerald-400/40 text-[9px] font-black uppercase tracking-wider">
              PUB • {timeBadge}
            </span>

            <div className="absolute top-2 right-2 flex items-center gap-1">
              <button
                type="button"
                onClick={() => setExpanded(true)}
                aria-label="Agrandir la promotion"
                title="Agrandir"
                className="p-1.5 rounded-full bg-black/80 text-emerald-300 hover:bg-emerald-600 hover:text-white transition-colors"
              >
                <Maximize2 size={12} />
              </button>
              {current.media_type === "video" && (
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  aria-label="Son"
                  className="p-1.5 rounded-full bg-black/80 text-white hover:bg-blue-600 transition-colors"
                >
                  {muted ? <VolumeX size={12} /> : <Volume2 size={12} />}
                </button>
              )}
              <button
                type="button"
                onClick={() => setQuadrantDismissed(true)}
                aria-label="Fermer la publicité"
                className="p-1.5 rounded-full bg-black/80 text-white hover:bg-red-600 transition-colors"
              >
                <X size={12} />
              </button>
            </div>
          </div>

          <div className="p-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-black truncate">{current.title}</p>
              {current.description && (
                <p className="text-[10px] text-gray-400 truncate">{current.description}</p>
              )}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {canDownloadPromo && (
                <button
                  type="button"
                  disabled={downloadingId === current.id}
                  onClick={handleDownloadCurrent}
                  aria-label="Télécharger cette publicité"
                  title="Télécharger la pub (Revendeur)"
                  className="p-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-white border border-emerald-500/40 transition-colors disabled:opacity-60"
                >
                  {downloadingId === current.id ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Download size={12} />
                  )}
                </button>
              )}
              {renderLinkButton(true)}
            </div>
          </div>
        </aside>
      )}
      <PromoLightboxModal
        promo={expanded ? current : null}
        onClose={() => setExpanded(false)}
        canDownload={canDownloadPromo}
        downloading={downloadingId === current.id}
        onDownload={handleDownloadCurrent}
      />
    </>
  );
}
