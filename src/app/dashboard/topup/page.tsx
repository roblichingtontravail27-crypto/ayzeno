"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Wallet,
  Smartphone,
  ShieldCheck,
  Sparkles,
  Copy,
  CreditCard,
} from "lucide-react";
import { supabase } from "@/utils/supabase/client";
import { useAuth } from "@/context/AuthContext";
import {
  AYZENO_GAMES,
  findGameByNameOrSlug,
  formatGds,
  type GameItem,
  type GamePack,
} from "@/lib/catalog";

interface DetectedPlayer {
  uid: string;
  nickname: string;
  region?: string | null;
  level?: number | null;
  source?: string;
}

type PaymentOption = "kobara" | "moncash" | "natcash" | "manuel" | "wallet";

function makeRef(prefix: string) {
  return `AYZ-${prefix}-${Date.now().toString(36).toUpperCase().slice(-6)}`;
}

function TopupContent() {
  const searchParams = useSearchParams();
  const { user, profile, isReseller, hasWallet, walletBalanceGds, refreshProfile } = useAuth();

  const initialGame = findGameByNameOrSlug(searchParams.get("game"));
  const [selectedGame, setSelectedGame] = useState<GameItem>(initialGame);
  const [selectedPack, setSelectedPack] = useState<GamePack>(initialGame.packs[0]);

  const [playerId, setPlayerId] = useState("");
  const [playerRegion, setPlayerRegion] = useState("AUTO");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [detectedPlayer, setDetectedPlayer] = useState<DetectedPlayer | null>(null);
  const [manualNickname, setManualNickname] = useState("");
  const [showManualInput, setShowManualInput] = useState(false);
  const [lookupNote, setLookupNote] = useState<string | null>(null);

  const [phone, setPhone] = useState(profile?.phone || "");
  const [notes, setNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentOption>("kobara");

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successOrder, setSuccessOrder] = useState<{
    reference: string;
    message: string;
    notice?: string;
  } | null>(null);

  const isFreeFire = selectedGame.slug === "free-fire";
  const isResellerFreeFire = isFreeFire && isReseller && hasWallet;

  useEffect(() => {
    const qGame = searchParams.get("game");
    if (qGame) {
      const found = findGameByNameOrSlug(qGame);
      setSelectedGame(found);
      setSelectedPack(found.packs[0]);
      setDetectedPlayer(null);
      setLookupNote(null);
      setShowManualInput(false);
    }
  }, [searchParams]);

  useEffect(() => {
    if (profile?.phone && !phone) setPhone(profile.phone);
  }, [profile?.phone, phone]);

  useEffect(() => {
    if (isResellerFreeFire) {
      setPaymentMethod("wallet");
    } else if (paymentMethod === "wallet") {
      setPaymentMethod("kobara");
    }
  }, [isResellerFreeFire, paymentMethod]);

  const handleSelectGame = (game: GameItem) => {
    setSelectedGame(game);
    setSelectedPack(game.packs[0]);
    setDetectedPlayer(null);
    setLookupNote(null);
    setShowManualInput(false);
    setErrorMsg(null);
    setSuccessOrder(null);
  };

  const handleLookupFreeFire = async () => {
    const uid = playerId.trim();
    if (!/^[0-9]{6,14}$/.test(uid)) {
      setErrorMsg("L'UID Free Fire doit contenir entre 6 et 14 chiffres.");
      return;
    }

    setErrorMsg(null);
    setLookupLoading(true);
    setDetectedPlayer(null);
    setLookupNote(null);
    setShowManualInput(false);

    try {
      const res = await fetch(
        `/api/freefire-lookup?uid=${encodeURIComponent(uid)}&region=${encodeURIComponent(playerRegion)}`,
        { headers: { Accept: "application/json" } }
      );
      const data = await res.json().catch(() => null);
      if (data?.found && data?.nickname) {
        setDetectedPlayer({
          uid,
          nickname: data.nickname,
          region: data.region || null,
          level: data.level || null,
          source: data.source || "verified",
        });
        setManualNickname(data.nickname);
      } else {
        setShowManualInput(true);
        setLookupNote(
          data?.reason === "rate_limited"
            ? `Format UID valide (${uid}) — vérification automatique temporairement saturée. Tu peux confirmer ton pseudo ou commander directement.`
            : `Format UID valide (${uid}) — pseudo non détecté automatiquement. Tu peux confirmer ton pseudo ci-dessous ou commander directement.`
        );
      }
    } catch {
      setShowManualInput(true);
      setLookupNote(
        `Format UID valide (${uid}) — vérification en ligne indisponible. Tu peux commander directement.`
      );
    } finally {
      setLookupLoading(false);
    }
  };

  const activePriceGds = isReseller ? selectedPack.resellerPriceGds : selectedPack.priceGds;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessOrder(null);

    const uid = playerId.trim();
    if (!uid) {
      setErrorMsg(`Entre ton ${selectedGame.uidLabel}.`);
      return;
    }
    if (isFreeFire && !/^[0-9]{6,14}$/.test(uid)) {
      setErrorMsg("L'UID Free Fire doit contenir entre 6 et 14 chiffres.");
      return;
    }
    if (!phone.trim() || phone.trim().length < 7) {
      setErrorMsg("Entre un numéro WhatsApp / téléphone valide pour le suivi.");
      return;
    }

    const finalNickname = detectedPlayer?.nickname || manualNickname.trim() || null;

    setSubmitting(true);
    try {
      // 1) Flux Revendeur Free Fire → paiement atomique par Portefeuille AYZENO (RPC)
      if (isResellerFreeFire) {
        if (walletBalanceGds < activePriceGds) {
          setErrorMsg(
            `Solde Portefeuille insuffisant (${formatGds(walletBalanceGds)}). Recharge ton portefeuille d'au moins ${formatGds(activePriceGds - walletBalanceGds)}.`
          );
          setSubmitting(false);
          return;
        }

        const { data: rpcData, error: rpcError } = await supabase.rpc("pay_diamonds_with_wallet", {
          p_pack_id: selectedPack.id,
          p_player_id: uid,
          p_player_nickname: finalNickname,
          p_phone: phone.trim(),
          p_note: notes.trim() || null,
        });

        if (rpcError || !rpcData || !rpcData.ok) {
          throw new Error(rpcData?.error || rpcError?.message || "Paiement portefeuille refusé.");
        }

        await refreshProfile();
        setSuccessOrder({
          reference: rpcData.reference || makeRef("TOP"),
          message: `Commande Revendeur payée par Portefeuille AYZENO (${formatGds(activePriceGds)}). Nouveau solde : ${formatGds(Number(rpcData.balance_after || 0))}.`,
        });
        return;
      }

      // 2) Flux Client (Free Fire ou autre jeu) → insertion conforme au schéma Supabase
      const reference = makeRef("TOP");
      const { error: insertErr } = await supabase.from("ayzeno_requests").insert({
        reference,
        user_id: user?.id || null,
        service_type: "gaming_topup",
        status: "recue",
        game: selectedGame.name,
        package_label: `${selectedPack.title} (${selectedPack.breakdown}) — ${formatGds(activePriceGds)}`,
        player_id: uid,
        player_nickname: finalNickname,
        phone: phone.trim(),
        note: notes.trim() || null,
        amount_gds: activePriceGds,
        payment_method: paymentMethod,
        payment_status: "en_attente",
        consent: false,
      });

      if (insertErr) throw insertErr;

      // 3) Si paiement en ligne via Kobara (kobara / moncash / natcash)
      if (paymentMethod === "kobara" || paymentMethod === "moncash" || paymentMethod === "natcash") {
        const kbRes = await fetch("/api/kobara/create-payment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            reference,
            packId: selectedPack.id,
            amountGds: activePriceGds,
            provider: paymentMethod,
            customerName: profile?.full_name || user?.email?.split("@")[0] || "Client AYZENO",
            customerEmail: profile?.email || user?.email || undefined,
            customerPhone: phone.trim(),
          }),
        });
        const kbData = await kbRes.json().catch(() => null);
        if (kbRes.ok && kbData?.checkoutUrl) {
          window.location.href = kbData.checkoutUrl;
          return;
        }
        setSuccessOrder({
          reference,
          message: `Commande ${selectedGame.name} (${selectedPack.title}) enregistrée avec succès !`,
          notice:
            kbData?.message ||
            "L'équipe AYZENO va te contacter rapidement sur WhatsApp pour finaliser le paiement.",
        });
      } else {
        setSuccessOrder({
          reference,
          message: `Commande ${selectedGame.name} (${selectedPack.title}) enregistrée ! Notre équipe te contacte sur WhatsApp.`,
        });
      }
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Erreur lors de l'envoi de la commande.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-purple-600 dark:text-cyan-400">
            <Sparkles size={12} /> Gaming Top-Up AYZENO
          </span>
          <h1 className="text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter mt-1">
            Recharger <span className="text-purple-600 dark:text-cyan-400">{selectedGame.name}</span>
          </h1>
        </div>
        {isReseller && (
          <div className="px-4 py-2 rounded-xl bg-purple-600/15 border border-purple-500/30 text-xs font-black text-purple-600 dark:text-cyan-300">
            Tarif Revendeur Actif • Solde : {formatGds(walletBalanceGds)}
          </div>
        )}
      </div>

      {/* SÉLECTEUR RAPIDE DES 9 JEUX */}
      <div className="flex gap-2.5 overflow-x-auto pb-2">
        {AYZENO_GAMES.map((g) => {
          const active = g.slug === selectedGame.slug;
          return (
            <button
              key={g.slug}
              type="button"
              onClick={() => handleSelectGame(g)}
              className={`flex items-center gap-2.5 px-3.5 py-2 rounded-2xl border text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                active
                  ? "bg-gradient-to-r from-purple-600 to-cyan-500 text-white border-transparent shadow-lg"
                  : "bg-white dark:bg-[#111] border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:border-purple-500/40"
              }`}
            >
              <span className="relative w-6 h-6 rounded-lg overflow-hidden shrink-0">
                <Image src={g.image} alt={g.name} fill className="object-cover" />
              </span>
              <span>{g.name}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          {/* ÉTAPE 1 : ID JOUEUR */}
          <div className="bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-purple-600 text-white font-black text-sm flex items-center justify-center">
                1
              </span>
              <div>
                <h2 className="font-black text-sm uppercase tracking-wider">{selectedGame.uidLabel}</h2>
                <p className="text-xs text-gray-500">Uniquement ton ID joueur — jamais ton mot de passe.</p>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                inputMode={isFreeFire ? "numeric" : "text"}
                value={playerId}
                onChange={(e) => {
                  setPlayerId(e.target.value);
                  setDetectedPlayer(null);
                  setLookupNote(null);
                }}
                placeholder={selectedGame.uidPlaceholder}
                required
                className="flex-1 bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-purple-500/50"
              />

              {isFreeFire && (
                <>
                  <select
                    value={playerRegion}
                    onChange={(e) => setPlayerRegion(e.target.value)}
                    className="bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-3 text-xs font-bold"
                  >
                    <option value="AUTO">Auto (Tous)</option>
                    <option value="NA">NA / Haïti</option>
                    <option value="US">US</option>
                    <option value="SAC">SAC</option>
                    <option value="BR">BR</option>
                    <option value="EU">EU</option>
                    <option value="ME">ME</option>
                    <option value="IND">IND</option>
                    <option value="SG">SG</option>
                  </select>
                  <button
                    type="button"
                    onClick={handleLookupFreeFire}
                    disabled={lookupLoading}
                    className="px-5 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    {lookupLoading ? <Loader2 className="animate-spin" size={16} /> : <Search size={16} />}
                    Vérifier ID
                  </button>
                </>
              )}
            </div>

            {detectedPlayer && (
              <div className="p-4 rounded-2xl bg-green-500/10 border border-green-500/30 flex items-center gap-3">
                <CheckCircle2 className="text-green-500 shrink-0" size={22} />
                <div>
                  <p className="font-black text-sm text-green-600 dark:text-green-400">
                    {detectedPlayer.nickname}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    UID {detectedPlayer.uid}
                    {detectedPlayer.region ? ` • Serveur ${detectedPlayer.region}` : ""}
                    {detectedPlayer.level ? ` • Niv. ${detectedPlayer.level}` : ""}
                  </p>
                </div>
              </div>
            )}

            {lookupNote && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs font-medium text-amber-700 dark:text-amber-300">
                {lookupNote}
              </div>
            )}

            {showManualInput && (
              <input
                type="text"
                value={manualNickname}
                onChange={(e) => setManualNickname(e.target.value)}
                placeholder="Pseudo Free Fire (optionnel — pour double vérification)"
                className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm"
              />
            )}
          </div>

          {/* ÉTAPE 2 : CHOIX DU PACK */}
          <div className="bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-purple-600 text-white font-black text-sm flex items-center justify-center">
                2
              </span>
              <div>
                <h2 className="font-black text-sm uppercase tracking-wider">
                  Quantité ({selectedGame.currencyLabel})
                </h2>
                <p className="text-xs text-gray-500">Sélectionne ton pack en Gourdes (GDS).</p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {selectedGame.packs.map((pack) => {
                const selected = pack.id === selectedPack.id;
                const price = isReseller ? pack.resellerPriceGds : pack.priceGds;
                return (
                  <button
                    key={pack.id}
                    type="button"
                    onClick={() => setSelectedPack(pack)}
                    className={`relative text-left p-4 rounded-2xl border transition-all ${
                      selected
                        ? "bg-purple-600/15 border-purple-500 ring-2 ring-purple-500/30"
                        : "bg-gray-50 dark:bg-black/30 border-gray-200 dark:border-white/10 hover:border-purple-500/40"
                    }`}
                  >
                    {pack.badge && (
                      <span
                        className={`inline-block mb-2 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                          pack.isPopular
                            ? "bg-purple-600 text-white"
                            : "bg-cyan-500/15 text-cyan-600 dark:text-cyan-300"
                        }`}
                      >
                        {pack.badge}
                      </span>
                    )}
                    <p className="font-black text-sm">{pack.title}</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">{pack.breakdown}</p>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-base font-black text-purple-600 dark:text-cyan-400">
                        {formatGds(price)}
                      </span>
                      {isReseller && (
                        <span className="text-[11px] text-gray-400 line-through">
                          {formatGds(pack.priceGds)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* ÉTAPE 3 : CONTACT & PAIEMENT KOBARA */}
          <div className="bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl p-6 space-y-5 shadow-xl">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-xl bg-purple-600 text-white font-black text-sm flex items-center justify-center">
                3
              </span>
              <div>
                <h2 className="font-black text-sm uppercase tracking-wider">Contact &amp; Paiement</h2>
                <p className="text-xs text-gray-500">Paiement sécurisé via Kobara (MonCash, NatCash, Carte, PayPal).</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Téléphone / WhatsApp *
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+509 3XXX-XXXX"
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-medium"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                  Note (optionnel)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Précision sur ta commande..."
                  className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-medium"
                />
              </div>
            </div>

            {isResellerFreeFire ? (
              <div className="p-4 rounded-2xl bg-purple-600/15 border border-purple-500/40 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <Wallet className="text-purple-400 shrink-0" size={22} />
                  <div>
                    <p className="font-black text-sm">Portefeuille AYZENO (Exclusif Revendeur)</p>
                    <p className="text-xs text-gray-400">
                      Débit instantané de {formatGds(activePriceGds)} • Solde actuel :{" "}
                      <strong>{formatGds(walletBalanceGds)}</strong>
                    </p>
                  </div>
                </div>
                {walletBalanceGds < activePriceGds && (
                  <Link
                    href="/dashboard/wallet"
                    className="px-3 py-2 rounded-lg bg-purple-600 text-white text-xs font-black uppercase"
                  >
                    Recharger
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("kobara")}
                  className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                    paymentMethod === "kobara"
                      ? "bg-purple-600/15 border-purple-500 ring-2 ring-purple-500/25"
                      : "bg-gray-50 dark:bg-black/30 border-gray-200 dark:border-white/10"
                  }`}
                >
                  <CreditCard className="text-purple-500 shrink-0" size={22} />
                  <div>
                    <p className="font-black text-sm">Kobara (Recommandé)</p>
                    <p className="text-[11px] text-gray-500">MonCash, NatCash, Carte &amp; PayPal</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("moncash")}
                  className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                    paymentMethod === "moncash"
                      ? "bg-red-500/10 border-red-500 ring-2 ring-red-500/20"
                      : "bg-gray-50 dark:bg-black/30 border-gray-200 dark:border-white/10"
                  }`}
                >
                  <Smartphone className="text-red-500 shrink-0" size={22} />
                  <div>
                    <p className="font-black text-sm">MonCash (Kobara)</p>
                    <p className="text-[11px] text-gray-500">Parcours direct Digicel MonCash</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("natcash")}
                  className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                    paymentMethod === "natcash"
                      ? "bg-blue-500/10 border-blue-500 ring-2 ring-blue-500/20"
                      : "bg-gray-50 dark:bg-black/30 border-gray-200 dark:border-white/10"
                  }`}
                >
                  <Smartphone className="text-blue-500 shrink-0" size={22} />
                  <div>
                    <p className="font-black text-sm">NatCash (Kobara)</p>
                    <p className="text-[11px] text-gray-500">Parcours direct Natcom NatCash</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("manuel")}
                  className={`p-4 rounded-2xl border text-left flex items-center gap-3 transition-all ${
                    paymentMethod === "manuel"
                      ? "bg-cyan-500/10 border-cyan-500 ring-2 ring-cyan-500/20"
                      : "bg-gray-50 dark:bg-black/30 border-gray-200 dark:border-white/10"
                  }`}
                >
                  <ShieldCheck className="text-cyan-500 shrink-0" size={22} />
                  <div>
                    <p className="font-black text-sm">Validation WhatsApp</p>
                    <p className="text-[11px] text-gray-500">Confirmation directe avec AYZENO</p>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RÉCAPITULATIF */}
        <div className="lg:col-span-4">
          <div className="sticky top-24 bg-white dark:bg-[#111] border border-gray-200 dark:border-white/10 rounded-3xl p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3 pb-4 border-b border-gray-100 dark:border-white/10">
              <div className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0">
                <Image src={selectedGame.image} alt={selectedGame.name} fill className="object-cover" />
              </div>
              <div>
                <p className="font-black text-base uppercase font-[var(--font-gamer)]">{selectedGame.name}</p>
                <p className="text-xs text-gray-500">{selectedPack.title}</p>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">ID Joueur</span>
                <span className="font-bold">{playerId || "—"}</span>
              </div>
              {detectedPlayer?.nickname && (
                <div className="flex justify-between">
                  <span className="text-gray-500">Pseudo</span>
                  <span className="font-bold text-green-500">{detectedPlayer.nickname}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-gray-500">Pack</span>
                <span className="font-bold">{selectedPack.title}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Paiement</span>
                <span className="font-bold uppercase">
                  {isResellerFreeFire ? "Portefeuille AYZENO" : paymentMethod}
                </span>
              </div>
              <div className="flex justify-between pt-3 border-t border-gray-100 dark:border-white/10 text-lg font-black">
                <span>Total</span>
                <span className="text-purple-600 dark:text-cyan-400">{formatGds(activePriceGds)}</span>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold flex items-start gap-2">
                <AlertCircle size={16} className="shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successOrder && (
              <div className="p-4 rounded-2xl bg-green-500/10 border border-green-500/30 text-green-600 dark:text-green-400 text-xs space-y-2">
                <p className="font-black flex items-center gap-1.5">
                  <CheckCircle2 size={16} /> Réf. {successOrder.reference}
                  <button
                    type="button"
                    onClick={() => navigator.clipboard.writeText(successOrder.reference)}
                    className="ml-auto opacity-70 hover:opacity-100"
                    title="Copier"
                  >
                    <Copy size={13} />
                  </button>
                </p>
                <p className="font-medium">{successOrder.message}</p>
                {successOrder.notice && (
                  <p className="text-amber-600 dark:text-amber-300">{successOrder.notice}</p>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 text-white font-black uppercase tracking-widest text-xs shadow-lg hover:shadow-purple-500/30 transition-all flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="animate-spin" size={18} />
              ) : isResellerFreeFire ? (
                `Payer ${formatGds(activePriceGds)} (Portefeuille)`
              ) : paymentMethod === "manuel" ? (
                `Commander • ${formatGds(activePriceGds)}`
              ) : (
                `Payer via Kobara • ${formatGds(activePriceGds)}`
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export default function TopupPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-gray-400">Chargement Top-Up...</div>}>
      <TopupContent />
    </Suspense>
  );
}
