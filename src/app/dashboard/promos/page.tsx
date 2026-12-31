"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Download,
  Megaphone,
  Film,
  Image as ImageIcon,
  Loader2,
  Lock,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { downloadPromoMedia } from "@/lib/downloadMedia";

interface PromoItem {
  id: string;
  title: string;
  description: string | null;
  media_type: "image" | "video";
  media_url: string;
  link_url: string | null;
  duration_seconds: number;
  created_at: string;
}

export default function ResellerPromosPage() {
  const { isReseller, isAdmin, session } = useAuth();
  const canAccess = isReseller || isAdmin;
  const [promos, setPromos] = useState<PromoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  const loadPromos = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/promotions");
      const data = await res.json().catch(() => null);
      if (data?.ok && Array.isArray(data.promotions)) {
        setPromos(data.promotions as PromoItem[]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canAccess) {
      loadPromos();
    } else {
      setLoading(false);
    }
  }, [canAccess]);

  if (!canAccess) {
    return (
      <div className="max-w-xl mx-auto px-6 py-16 text-center space-y-5">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-blue-600/15 text-blue-500 flex items-center justify-center">
          <Lock size={30} />
        </div>
        <h1 className="text-2xl font-black uppercase font-[var(--font-gamer)]">
          Réservé aux Revendeurs AYZENO
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          L&apos;espace de téléchargement des affiches et vidéos publicitaires est exclusivement
          ouvert aux comptes Revendeurs et à l&apos;Administrateur.
        </p>
        <Link
          href="/dashboard/topup"
          className="inline-block px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-black text-xs uppercase tracking-widest"
        >
          Retour aux Recharges
        </Link>
      </div>
    );
  }

  const handleDownload = async (promo: PromoItem) => {
    if (downloadingId) return;
    setDownloadingId(promo.id);
    try {
      const res = await downloadPromoMedia({
        id: promo.id,
        title: promo.title,
        mediaType: promo.media_type,
        mediaUrl: promo.media_url,
        accessToken: session?.access_token || null,
      });
      if (res.ok) {
        setDownloadedId(promo.id);
        setTimeout(() => setDownloadedId((prev) => (prev === promo.id ? null : prev)), 3000);
      }
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-5 sm:px-6 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-500">
            <Megaphone size={13} /> Kit Marketing Revendeur
          </div>
          <h1 className="text-2xl sm:text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter">
            Publicités <span className="text-blue-600 dark:text-emerald-400">à Télécharger</span>
          </h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Télécharge les photos et vidéos officielles AYZENO (15 s) pour les partager sur tes
            statuts WhatsApp, TikTok et Facebook.
          </p>
        </div>

        <button
          type="button"
          onClick={loadPromos}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-white/10 text-xs font-black uppercase tracking-wider hover:border-emerald-500/40"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Actualiser
        </button>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <Loader2 className="animate-spin text-emerald-500" size={32} />
        </div>
      ) : promos.length === 0 ? (
        <div className="bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-white/10 rounded-3xl p-10 text-center space-y-3">
          <Megaphone size={32} className="mx-auto text-blue-500" />
          <p className="font-black text-base">Aucune publicité disponible pour le moment</p>
          <p className="text-xs text-gray-500">
            Dès que l&apos;administrateur ajoute une affiche ou une vidéo promotionnelle, elle
            apparaîtra ici prête à être téléchargée.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {promos.map((promo) => {
            const isBusy = downloadingId === promo.id;
            const isDone = downloadedId === promo.id;
            return (
              <div
                key={promo.id}
                className="bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-blue-500/20 rounded-3xl overflow-hidden shadow-xl flex flex-col"
              >
                <div className="relative aspect-video bg-black overflow-hidden">
                  {promo.media_type === "video" ? (
                    <video
                      src={promo.media_url}
                      controls
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={promo.media_url}
                      alt={promo.title}
                      className="w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/80 text-emerald-400 border border-emerald-400/40 text-[10px] font-black uppercase">
                    {promo.media_type === "video" ? (
                      <>
                        <Film size={11} /> Vidéo • {promo.duration_seconds}s
                      </>
                    ) : (
                      <>
                        <ImageIcon size={11} /> Photo • {promo.duration_seconds}s
                      </>
                    )}
                  </span>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <h2 className="font-black text-base leading-tight">{promo.title}</h2>
                    {promo.description && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
                        {promo.description}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleDownload(promo)}
                    className={`w-full py-3 rounded-xl font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all shadow-lg disabled:opacity-60 ${
                      isDone
                        ? "bg-emerald-600 text-white"
                        : "bg-gradient-to-r from-blue-600 to-emerald-500 text-white hover:opacity-95"
                    }`}
                  >
                    {isBusy ? (
                      <>
                        <Loader2 size={15} className="animate-spin" /> Téléchargement…
                      </>
                    ) : isDone ? (
                      <>
                        <CheckCircle2 size={15} /> Téléchargé !
                      </>
                    ) : (
                      <>
                        <Download size={15} /> Télécharger la pub
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
