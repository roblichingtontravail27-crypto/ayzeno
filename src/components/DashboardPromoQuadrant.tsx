"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Megaphone,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Volume2,
  VolumeX,
  Download,
  Loader2,
  Sparkles,
  Maximize2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { downloadPromoMedia } from "@/lib/downloadMedia";
import { fetchActivePromos, readCachedPromos } from "@/lib/promosClient";
import type { PromoItem } from "./PromoShowcase";
import PromoLightboxModal from "./PromoLightboxModal";

const PHOTO_DURATION_MS = 2500; // 2.5 secondes exactes pour toute photo

function getPromoDurationMs(promo: PromoItem): number {
  if (promo.media_type === "image") return PHOTO_DURATION_MS;
  return Math.max(3, Number(promo.duration_seconds || 15)) * 1000;
}

function formatRemaining(ms: number, isImage: boolean): string {
  if (isImage) {
    return `${Math.max(0.1, ms / 1000).toFixed(1)}s`;
  }
  return `${Math.max(1, Math.ceil(ms / 1000))}s`;
}

export default function DashboardPromoQuadrant() {
  const { isReseller, isAdmin, session } = useAuth();
  const canDownload = isReseller || isAdmin;
  const [promos, setPromos] = useState<PromoItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [remainingMs, setRemainingMs] = useState(PHOTO_DURATION_MS);
  const [muted, setMuted] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const cached = readCachedPromos();
    if (cached) {
      setPromos(cached);
      if (cached.length > 0) setRemainingMs(getPromoDurationMs(cached[0]));
      setLoaded(true);
    }
    fetchActivePromos()
      .then((list) => {
        if (active) {
          setPromos(list);
          if (list.length > 0 && (!cached || cached.length === 0)) {
            setRemainingMs(getPromoDurationMs(list[0]));
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const current = promos[currentIdx] || null;
  const totalMs = current ? getPromoDurationMs(current) : PHOTO_DURATION_MS;

  // Minuteur fluide (100 ms) : 2.5 s exactes pour les photos, durée vidéo (ex. 14 s / 15 s) pour les vidéos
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

  const handleDownload = async () => {
    if (!current || !canDownload || downloadingId) return;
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

  if (!loaded) {
    return (
      <div className="w-full lg:w-[400px] rounded-3xl bg-[#050811]/90 border border-emerald-500/30 p-5 text-white flex items-center justify-center min-h-[220px]">
        <Loader2 className="animate-spin text-emerald-400" size={24} />
      </div>
    );
  }

  if (!current) {
    return (
      <div className="w-full lg:w-[400px] rounded-3xl bg-[#050811]/90 border border-emerald-500/30 backdrop-blur-md p-6 text-white space-y-4 shadow-xl">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-400">
            <Megaphone size={13} /> Promotions AYZENO
          </span>
          <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-blue-600/30 text-blue-200">
            Direct
          </span>
        </div>
        <div className="space-y-1">
          <p className="text-lg font-black uppercase font-[var(--font-gamer)] flex items-center gap-2">
            <Sparkles size={16} className="text-emerald-400" /> Offres Gaming Haïti
          </p>
          <p className="text-xs text-gray-300 leading-relaxed">
            Recharge Free Fire (110 Diamants dès 155 GDS), PUBG Mobile, BloodStrike et Roblox via
            MonCash &amp; NatCash.
          </p>
        </div>
        <Link
          href="/dashboard/topup?game=Free%20Fire"
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white text-xs font-black uppercase tracking-wider shadow-lg"
        >
          Profiter maintenant <ArrowUpRight size={14} />
        </Link>
      </div>
    );
  }

  const progressPct = Math.min(100, Math.max(0, ((totalMs - remainingMs) / totalMs) * 100));
  const isImage = current.media_type === "image";

  const renderCta = () => {
    if (!current.link_url) return null;
    const isInternal = current.link_url.startsWith("/");
    const cls =
      "inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white text-[10px] font-black uppercase tracking-wider shrink-0 shadow";
    if (isInternal) {
      return (
        <Link href={current.link_url} className={cls}>
          Profiter <ArrowUpRight size={12} />
        </Link>
      );
    }
    return (
      <a href={current.link_url} target="_blank" rel="noopener noreferrer" className={cls}>
        Découvrir <ArrowUpRight size={12} />
      </a>
    );
  };

  return (
    <div className="w-full lg:w-[410px] rounded-3xl bg-[#050811]/95 border border-emerald-500/40 backdrop-blur-md overflow-hidden text-white shadow-2xl">
      {/* Barre de progression fluide */}
      <div className="w-full h-1 bg-white/10">
        <div
          className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all duration-100 linear"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      {/* Média Photo (2,5 s) ou Vidéo — clic pour agrandir */}
      <div className="relative aspect-video w-full bg-black overflow-hidden group">
        {current.media_type === "video" ? (
          <video
            key={`dash-${current.id}`}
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
            key={`dash-${current.id}`}
            src={current.media_url}
            alt={current.title}
            onClick={() => setExpanded(true)}
            className="w-full h-full object-cover cursor-pointer"
          />
        )}

        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/80 border border-emerald-400/45 text-emerald-400 text-[9px] font-black uppercase tracking-wider backdrop-blur-md">
            <Megaphone size={10} /> Promotion
          </span>
          <span className="px-2 py-0.5 rounded-full bg-blue-600/90 text-white text-[9px] font-black font-mono">
            {formatRemaining(remainingMs, isImage)}
          </span>
        </div>

        <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
          <button
            type="button"
            onClick={() => setExpanded(true)}
            aria-label="Agrandir la promotion"
            title="Agrandir en plein écran"
            className="p-1.5 rounded-full bg-black/80 text-white border border-emerald-400/45 hover:bg-emerald-600 transition-colors"
          >
            <Maximize2 size={13} />
          </button>
          {current.media_type === "video" && (
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? "Activer le son" : "Couper le son"}
              className="p-1.5 rounded-full bg-black/80 text-white border border-white/15 hover:bg-emerald-600 transition-colors"
            >
              {muted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            </button>
          )}
          {promos.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => (i - 1 + promos.length) % promos.length)}
                aria-label="Promotion précédente"
                className="p-1.5 rounded-full bg-black/80 text-white border border-white/15 hover:bg-blue-600 transition-colors"
              >
                <ChevronLeft size={13} />
              </button>
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => (i + 1) % promos.length)}
                aria-label="Promotion suivante"
                className="p-1.5 rounded-full bg-black/80 text-white border border-white/15 hover:bg-emerald-600 transition-colors"
              >
                <ChevronRight size={13} />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Infos + boutons */}
      <div className="p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-black truncate">{current.title}</p>
          {current.description && (
            <p className="text-[11px] text-gray-400 truncate mt-0.5">{current.description}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {canDownload && (
            <button
              type="button"
              disabled={downloadingId === current.id}
              onClick={handleDownload}
              aria-label="Télécharger cette promotion"
              title="Télécharger la pub"
              className="p-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-white border border-emerald-500/40 transition-colors disabled:opacity-60"
            >
              {downloadingId === current.id ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Download size={13} />
              )}
            </button>
          )}
          {renderCta()}
        </div>
      </div>
      <PromoLightboxModal
        promo={expanded ? current : null}
        onClose={() => setExpanded(false)}
        canDownload={canDownload}
        downloading={downloadingId === current.id}
        onDownload={handleDownload}
      />
    </div>
  );
}
