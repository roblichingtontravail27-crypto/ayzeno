"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ShieldCheck,
  Wallet,
  Copy,
} from "lucide-react";
import { supabase } from "@/utils/supabase/client";
import { useAuth } from "@/context/AuthContext";
import { findGameByNameOrSlug, formatGds } from "@/lib/catalog";

function makeRef() {
  return `AYZ-TOP-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function CheckoutQuadrantContent() {
  const searchParams = useSearchParams();
  const { user, session, profile, isReseller, hasWallet, walletBalanceGds, walletNumber, refreshProfile } =
    useAuth();

  const game = findGameByNameOrSlug(searchParams.get("game"));
  const packId = searchParams.get("pack") || game.packs[0].id;
  const pack = game.packs.find((p) => p.id === packId) || game.packs[0];
  const uid = (searchParams.get("uid") || "").trim();
  const region = (searchParams.get("region") || "AUTO").trim().toUpperCase();

  const [nickname, setNickname] = useState((searchParams.get("nick") || "").trim());
  const [payingMethod, setPayingMethod] = useState<"moncash" | "natcash" | "wallet" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [walletReceipt, setWalletReceipt] = useState<{
    reference: string;
    balanceAfter: number;
    topixStatus?: string | null;
    topixNote?: string | null;
  } | null>(null);

  const isFreeFire = game.slug === "free-fire";
  const isResellerFreeFire = isFreeFire && isReseller && hasWallet;
  const amountGds = isReseller ? pack.resellerPriceGds : pack.priceGds;

  // Si le pseudo n'a pas encore été résolu, tenter en arrière-plan via Topix /api/player-lookup
  useEffect(() => {
    if (nickname || !uid || uid.length < 3) return;
    const supported =
      isFreeFire ||
      game.slug === "pubg-mobile" ||
      game.slug === "bloodstrike" ||
      game.slug === "roblox" ||
      game.slug === "call-of-duty";
    if (!supported) return;
    if (isFreeFire && !/^[0-9]{6,14}$/.test(uid)) return;
    let active = true;
    fetch(
      `/api/player-lookup?game=${encodeURIComponent(game.slug)}&uid=${encodeURIComponent(uid)}&region=${encodeURIComponent(region)}`
    )
      .then((r) => r.json())
      .then((data) => {
        if (active && data?.found && data?.nickname) {
          setNickname(String(data.nickname));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isFreeFire, game.slug, nickname, uid, region]);

  if (!uid) {
    return (
      <div className="max-w-md mx-auto px-5 py-16 text-center space-y-4">
        <p className="text-sm font-bold text-gray-500">Aucun ID joueur sélectionné.</p>
        <Link
          href={`/dashboard/topup?game=${encodeURIComponent(game.name)}`}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white text-xs font-black uppercase tracking-widest"
        >
          <ArrowLeft size={14} /> Retour au choix du pack
        </Link>
      </div>
    );
  }

  // Paiement direct Kobara (MonCash ou NatCash)
  const handleDirectKobaraPay = async (provider: "moncash" | "natcash") => {
    setErrorMsg(null);
    const cleanPhone = profile?.phone || user?.email || "Client AYZENO";

    setPayingMethod(provider);
    try {
      const reference = makeRef();
      const { error: insertErr } = await supabase.from("ayzeno_requests").insert({
        reference,
        user_id: user?.id || null,
        service_type: "gaming_topup",
        status: "recue",
        game: game.name,
        package_label: `${pack.title} (${pack.breakdown}) — ${formatGds(amountGds)}`,
        player_id: uid,
        player_nickname: nickname || null,
        phone: cleanPhone,
        amount_gds: amountGds,
        payment_method: provider,
        payment_status: "en_attente",
        consent: false,
      });

      if (insertErr) throw insertErr;

      const kbRes = await fetch("/api/kobara/create-payment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {}),
        },
        body: JSON.stringify({
          reference,
          packId: pack.id,
          amountGds,
          provider,
          customerName: profile?.full_name || user?.email?.split("@")[0] || "Client AYZENO",
          customerEmail: profile?.email || user?.email || undefined,
          customerPhone: profile?.phone || undefined,
        }),
      });

      const kbData = await kbRes.json().catch(() => null);
      if (kbRes.ok && kbData?.checkoutUrl) {
        window.location.href = kbData.checkoutUrl;
        return;
      }

      throw new Error(
        kbData?.error || kbData?.message || "Impossible d'ouvrir le paiement Kobara pour le moment."
      );
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors du paiement Kobara.");
      setPayingMethod(null);
    }
  };

  // Paiement Portefeuille AYZENO (exclusif Revendeur Free Fire)
  const handleResellerWalletPay = async () => {
    setErrorMsg(null);
    if (walletBalanceGds < amountGds) {
      setErrorMsg(
        `Solde insuffisant (${formatGds(walletBalanceGds)}). Il manque ${formatGds(amountGds - walletBalanceGds)}.`
      );
      return;
    }

    setPayingMethod("wallet");
    try {
      const { data: rpcData, error: rpcError } = await supabase.rpc("pay_diamonds_with_wallet", {
        p_pack_id: pack.id,
        p_player_id: uid,
        p_player_nickname: nickname || null,
        p_phone: profile?.phone || "Revendeur AYZENO",
        p_note: null,
      });

      if (rpcError || !rpcData || !rpcData.ok) {
        throw new Error(rpcData?.error || rpcError?.message || "Paiement portefeuille refusé.");
      }

      const ref = String(rpcData.reference || makeRef());
      let topixStatus: string | null = null;
      let topixNote: string | null = null;

      // Déclencher la livraison automatique Topix immédiatement après le débit du portefeuille
      if (session?.access_token) {
        try {
          const topixRes = await fetch("/api/topix/fulfill", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({ reference: ref, packId: pack.id }),
          });
          const topixData = await topixRes.json().catch(() => null);
          if (topixData?.ok) {
            topixStatus = String(topixData.topixStatus || "pending");
            topixNote = topixData.deliveredNow
              ? "Diamants livrés automatiquement via Topix ✓"
              : "Livraison automatique Topix en cours (5–15 s)";
          } else if (topixData?.error) {
            topixStatus = "pending_admin";
            topixNote = "Paiement confirmé — livraison en file d'attente AYZENO.";
          }
        } catch {
          topixStatus = "pending_admin";
          topixNote = "Paiement confirmé — livraison en file d'attente AYZENO.";
        }
      }

      await refreshProfile();
      setWalletReceipt({
        reference: ref,
        balanceAfter: Number(rpcData.balance_after || 0),
        topixStatus,
        topixNote,
      });
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors du paiement portefeuille.");
    } finally {
      setPayingMethod(null);
    }
  };

  const backHref = `/dashboard/topup?game=${encodeURIComponent(game.name)}&uid=${encodeURIComponent(uid)}${nickname ? `&nick=${encodeURIComponent(nickname)}` : ""}`;

  return (
    <div className="min-h-[calc(100vh-5rem)] flex items-center justify-center px-4 py-8">
      {/* PETIT QUADRANT CENTRÉ DE PAIEMENT */}
      <div className="w-full max-w-md bg-white dark:bg-[#090e1a] border border-gray-200 dark:border-blue-500/25 rounded-3xl shadow-2xl overflow-hidden">
        {/* Bandeau Noir + Bleu + Vert */}
        <div className="bg-[#050811] text-white px-5 py-4 border-b border-emerald-500/25 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative w-11 h-11 rounded-xl overflow-hidden shrink-0 ring-1 ring-white/15">
              <Image src={game.image} alt={game.name} fill className="object-cover" />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                Confirmation &amp; Paiement
              </p>
              <h1 className="text-base font-black uppercase font-[var(--font-gamer)] truncate">
                {game.name}
              </h1>
            </div>
          </div>

          <Link
            href={backHref}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/15 text-gray-300 hover:text-white transition-colors shrink-0"
            title="Modifier ID ou pack"
          >
            <ArrowLeft size={16} />
          </Link>
        </div>

        {/* Corps compact du quadrant */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* RÉCAPITULATIF : ID + PACK + MONTANT */}
          <div className="rounded-2xl bg-gray-50 dark:bg-[#050811] border border-gray-200 dark:border-white/10 p-4 space-y-2.5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">ID Joueur</span>
              <span className="font-mono font-black text-gray-900 dark:text-white">{uid}</span>
            </div>

            {nickname && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Pseudo</span>
                <span className="font-black text-emerald-600 dark:text-emerald-400 truncate max-w-[60%]">
                  {nickname}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-gray-500">Pack</span>
              <span className="font-black text-gray-900 dark:text-white">{pack.title}</span>
            </div>

            <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-gray-200 dark:border-white/10">
              <span className="text-xs font-black uppercase tracking-wider text-gray-500">
                Montant à payer
              </span>
              <span className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-[var(--font-gamer)]">
                {formatGds(amountGds)}
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* SUCCÈS PORTEFEUILLE REVENDEUR */}
          {walletReceipt ? (
            <div className="p-4 rounded-2xl bg-emerald-500/12 border border-emerald-500/35 space-y-3 text-center">
              <CheckCircle2 className="mx-auto text-emerald-500" size={34} />
              <div>
                <p className="font-black text-sm text-emerald-700 dark:text-emerald-300">
                  Commande payée avec succès !
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 flex items-center justify-center gap-1.5">
                  Réf. <span className="font-mono font-bold">{walletReceipt.reference}</span>
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(walletReceipt.reference)}
                    title="Copier"
                  >
                    <Copy size={12} />
                  </button>
                </p>
                <p className="text-xs font-black text-blue-600 dark:text-blue-400 mt-1">
                  Nouveau solde : {formatGds(walletReceipt.balanceAfter)}
                </p>
                {walletReceipt.topixNote && (
                  <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 mt-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 inline-block">
                    {walletReceipt.topixNote}
                  </p>
                )}
              </div>
              <div className="flex gap-2 pt-1">
                <Link
                  href="/dashboard/topup"
                  className="flex-1 py-2.5 rounded-xl bg-blue-600 text-white text-xs font-black uppercase"
                >
                  Nouvelle commande
                </Link>
                <Link
                  href="/dashboard/orders"
                  className="flex-1 py-2.5 rounded-xl bg-[#050811] text-white text-xs font-bold uppercase"
                >
                  Historique
                </Link>
              </div>
            </div>
          ) : isResellerFreeFire ? (
            /* FLUX REVENDEUR FREE FIRE (PORTEFEUILLE AYZENO EXCLUSIF) */
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-blue-600/10 border border-blue-500/25 flex items-center justify-between text-xs">
                <span className="font-bold text-blue-700 dark:text-blue-300">
                  Portefeuille {walletNumber ? `(${walletNumber})` : "Revendeur"}
                </span>
                <span className="font-black text-emerald-600 dark:text-emerald-400">
                  {formatGds(walletBalanceGds)}
                </span>
              </div>

              {walletBalanceGds < amountGds ? (
                <Link
                  href="/dashboard/wallet"
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2"
                >
                  <Wallet size={16} /> Recharger mon Portefeuille
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={handleResellerWalletPay}
                  disabled={payingMethod !== null}
                  className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 shadow-lg disabled:opacity-60"
                >
                  {payingMethod === "wallet" ? (
                    <Loader2 className="animate-spin" size={17} />
                  ) : (
                    <Wallet size={17} />
                  )}
                  Payer {formatGds(amountGds)} (Portefeuille)
                </button>
              )}
            </div>
          ) : (
            /* FLUX CLIENT : 2 BOUTONS DIRECTS MONCASH & NATCASH AFFILIÉS KOBARA */
            <div className="space-y-3">
              <div className="flex items-center justify-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">
                <ShieldCheck size={14} /> Paiement direct sécurisé Kobara
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* BOUTON MONCASH DIRECT KOBARA */}
                <button
                  type="button"
                  disabled={payingMethod !== null}
                  onClick={() => handleDirectKobaraPay("moncash")}
                  className="group flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-[#050811] hover:bg-emerald-600 border-2 border-emerald-500/60 hover:border-emerald-400 text-white shadow-lg transition-all disabled:opacity-60"
                >
                  <div className="relative w-12 h-12 rounded-xl bg-white p-1.5 shadow overflow-hidden">
                    <Image src="/logo/moncash.png" alt="MonCash" fill className="object-contain p-1" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-red-600 text-[9px] font-black">MC</span>
                    <span className="font-black text-sm">
                      {payingMethod === "moncash" ? "..." : "MonCash"}
                    </span>
                  </div>
                  {payingMethod === "moncash" && <Loader2 className="animate-spin" size={14} />}
                </button>

                {/* BOUTON NATCASH DIRECT KOBARA */}
                <button
                  type="button"
                  disabled={payingMethod !== null}
                  onClick={() => handleDirectKobaraPay("natcash")}
                  className="group flex flex-col items-center justify-center gap-2 p-4 rounded-2xl bg-[#050811] hover:bg-blue-600 border-2 border-blue-500/60 hover:border-blue-400 text-white shadow-lg transition-all disabled:opacity-60"
                >
                  <div className="relative w-12 h-12 rounded-xl bg-white p-1.5 shadow overflow-hidden">
                    <Image src="/logo/natcash.png" alt="NatCash" fill className="object-contain p-1" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="px-1.5 py-0.5 rounded bg-blue-600 text-[9px] font-black">NC</span>
                    <span className="font-black text-sm">
                      {payingMethod === "natcash" ? "..." : "NatCash"}
                    </span>
                  </div>
                  {payingMethod === "natcash" && <Loader2 className="animate-spin" size={14} />}
                </button>
              </div>
            </div>
          )}

          <div className="text-center pt-1">
            <Link
              href={backHref}
              className="text-xs font-bold text-gray-500 hover:text-blue-600 dark:hover:text-emerald-400 transition-colors"
            >
              ← Modifier mon ID ou changer de pack
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function TopupCheckoutPage() {
  return (
    <Suspense fallback={<div className="p-12 text-center text-sm text-gray-400">Chargement du paiement...</div>}>
      <CheckoutQuadrantContent />
    </Suspense>
  );
}
