"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Image from "next/image";
import {
  Search,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  ArrowRight,
} from "lucide-react";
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

function TopupContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { isReseller, walletBalanceGds } = useAuth();
  const uidInputRef = useRef<HTMLInputElement | null>(null);

  const initialGame = findGameByNameOrSlug(searchParams.get("game"));
  const [selectedGame, setSelectedGame] = useState<GameItem>(initialGame);
  const [playerId, setPlayerId] = useState(searchParams.get("uid") || "");
  const [playerRegion, setPlayerRegion] = useState(searchParams.get("region") || "AUTO");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [detectedPlayer, setDetectedPlayer] = useState<DetectedPlayer | null>(() => {
    const u = searchParams.get("uid");
    const n = searchParams.get("nick");
    return u && n ? { uid: u, nickname: n, region: searchParams.get("region") || null } : null;
  });
  const [isIdValidated, setIsIdValidated] = useState(Boolean(searchParams.get("uid")));
  const [manualNickname, setManualNickname] = useState(searchParams.get("nick") || "");
  const [showManualInput, setShowManualInput] = useState(false);
  const [lookupNote, setLookupNote] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isFreeFire = selectedGame.slug === "free-fire";
  const supportsTopixCheck =
    isFreeFire ||
    selectedGame.slug === "pubg-mobile" ||
    selectedGame.slug === "bloodstrike" ||
    selectedGame.slug === "roblox" ||
    selectedGame.slug === "call-of-duty";

  useEffect(() => {
    const qGame = searchParams.get("game");
    if (qGame) {
      const found = findGameByNameOrSlug(qGame);
      setSelectedGame(found);
    }
  }, [searchParams]);

  const handleSelectGame = (game: GameItem) => {
    setSelectedGame(game);
    setDetectedPlayer(null);
    setIsIdValidated(false);
    setLookupNote(null);
    setShowManualInput(false);
    setErrorMsg(null);
  };

  const handleVerifyId = async () => {
    const uid = playerId.trim();
    setErrorMsg(null);
    setLookupNote(null);

    if (!uid) {
      setErrorMsg(`Entre ton ${selectedGame.uidLabel} d'abord.`);
      uidInputRef.current?.focus();
      return;
    }

    if (isFreeFire && !/^[0-9]{6,14}$/.test(uid)) {
      setErrorMsg("L'UID Free Fire doit contenir entre 6 et 14 chiffres.");
      uidInputRef.current?.focus();
      return;
    }

    if (!isFreeFire && uid.length < 3) {
      setErrorMsg("Saisis un identifiant joueur valide (au moins 3 caractères).");
      uidInputRef.current?.focus();
      return;
    }

    if (supportsTopixCheck) {
      setLookupLoading(true);
      setDetectedPlayer(null);
      setShowManualInput(false);

      try {
        const res = await fetch(
          `/api/player-lookup?game=${encodeURIComponent(selectedGame.slug)}&uid=${encodeURIComponent(uid)}&region=${encodeURIComponent(playerRegion)}`,
          { headers: { Accept: "application/json" } }
        );
        const data = await res.json().catch(() => null);
        setIsIdValidated(true);

        if (data?.found && data?.nickname) {
          setDetectedPlayer({
            uid,
            nickname: data.nickname,
            region: data.region || null,
            level: data.level || null,
            source: data.source || "topix",
          });
          setManualNickname(data.nickname);
        } else {
          setShowManualInput(true);
          setLookupNote(
            `ID ${uid} valide — pseudo non détecté automatiquement. Clique maintenant sur ton pack ci-dessous.`
          );
        }
      } catch {
        setIsIdValidated(true);
        setShowManualInput(true);
        setLookupNote(
          `ID ${uid} valide — vérification en ligne indisponible. Clique sur ton pack ci-dessous pour payer.`
        );
      } finally {
        setLookupLoading(false);
      }
      return;
    }

    // Autres jeux hors catalogue Topix : validation directe
    setIsIdValidated(true);
    setLookupNote(`ID joueur ${uid} vérifié ✓ — clique sur un pack ci-dessous pour passer au paiement.`);
  };

  // Clic sur un pack => redirection immédiate vers la page quadrant de paiement Kobara
  const handleChoosePack = (pack: GamePack) => {
    const uid = playerId.trim();
    if (!uid) {
      setErrorMsg(`Entre et vérifie d'abord ton ${selectedGame.uidLabel} ci-dessus.`);
      uidInputRef.current?.focus();
      return;
    }
    if (isFreeFire && !/^[0-9]{6,14}$/.test(uid)) {
      setErrorMsg("L'UID Free Fire doit contenir entre 6 et 14 chiffres.");
      uidInputRef.current?.focus();
      return;
    }

    setErrorMsg(null);
    const params = new URLSearchParams({
      game: selectedGame.slug,
      pack: pack.id,
      uid,
      region: playerRegion,
    });
    const nick = detectedPlayer?.nickname || manualNickname.trim();
    if (nick) params.set("nick", nick);

    router.push(`/dashboard/topup/checkout?${params.toString()}`);
  };

  return (
    <div className="max-w-5xl mx-auto px-5 py-6 space-y-6">
      {/* EN-TÊTE COMPACT */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-blue-600 dark:text-emerald-400">
            <Sparkles size={12} /> Gaming Top-Up AYZENO
          </span>
          <h1 className="text-2xl sm:text-3xl font-black uppercase font-[var(--font-gamer)] tracking-tighter mt-0.5">
            {selectedGame.name} —{" "}
            <span className="text-blue-600 dark:text-emerald-400">{selectedGame.currencyLabel}</span>
          </h1>
        </div>
        {isReseller && (
          <div className="px-3.5 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-xs font-black text-emerald-700 dark:text-emerald-300">
            Revendeur • Solde : {formatGds(walletBalanceGds)}
          </div>
        )}
      </div>

      {/* SÉLECTEUR DES 6 JEUX */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {AYZENO_GAMES.map((g) => {
          const active = g.slug === selectedGame.slug;
          return (
            <button
              key={g.slug}
              type="button"
              onClick={() => handleSelectGame(g)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                active
                  ? "bg-gradient-to-r from-blue-600 to-emerald-500 text-white border-transparent shadow-md"
                  : "bg-white dark:bg-[#0b101d] border-gray-200 dark:border-white/10 text-gray-700 dark:text-gray-300 hover:border-blue-500/40"
              }`}
            >
              <span className="relative w-5 h-5 rounded-md overflow-hidden shrink-0">
                <Image src={g.image} alt={g.name} fill className="object-cover" />
              </span>
              <span>{g.name}</span>
            </button>
          );
        })}
      </div>

      {/* ÉTAPE 1 : ID JOUEUR + VÉRIFICATION */}
      <div className="bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-blue-500/20 rounded-3xl p-5 sm:p-6 space-y-4 shadow-lg">
        <div className="flex items-center gap-3">
          <span className="w-7 h-7 rounded-lg bg-blue-600 text-white font-black text-xs flex items-center justify-center shrink-0">
            1
          </span>
          <div>
            <h2 className="font-black text-sm uppercase tracking-wider">{selectedGame.uidLabel}</h2>
            <p className="text-xs text-gray-500">Entre ton ID et clique sur Vérifier avant de choisir ton pack.</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            ref={uidInputRef}
            type="text"
            inputMode={isFreeFire ? "numeric" : "text"}
            value={playerId}
            onChange={(e) => {
              setPlayerId(e.target.value);
              setDetectedPlayer(null);
              setIsIdValidated(false);
              setLookupNote(null);
              setErrorMsg(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleVerifyId();
              }
            }}
            placeholder={selectedGame.uidPlaceholder}
            className="flex-1 bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/50"
          />

          {isFreeFire && (
            <select
              value={playerRegion}
              onChange={(e) => setPlayerRegion(e.target.value)}
              className="bg-gray-50 dark:bg-black/50 border border-gray-200 dark:border-white/10 rounded-xl px-3 py-3 text-xs font-bold"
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
          )}

          <button
            type="button"
            onClick={handleVerifyId}
            disabled={lookupLoading}
            className="px-5 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-black text-xs uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-60 shadow"
          >
            {lookupLoading ? <Loader2 className="animate-spin" size={16} /> : <Search size={16} />}
            Vérifier ID
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs font-bold flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {detectedPlayer && (
          <div className="p-3.5 rounded-2xl bg-emerald-500/12 border border-emerald-500/35 flex items-center gap-3">
            <CheckCircle2 className="text-emerald-500 shrink-0" size={22} />
            <div>
              <p className="font-black text-sm text-emerald-700 dark:text-emerald-300">
                {detectedPlayer.nickname}
              </p>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                UID {detectedPlayer.uid}
                {detectedPlayer.region ? ` • Serveur ${detectedPlayer.region}` : ""}
                {detectedPlayer.level ? ` • Niv. ${detectedPlayer.level}` : ""}
                {detectedPlayer.source === "topix" ? " • Vérifié via Topix ✓" : " • Vérifié ✓"}
                {" • Clique sur ton pack ci-dessous"}
              </p>
            </div>
          </div>
        )}

        {lookupNote && !detectedPlayer && (
          <div className="p-3 rounded-xl bg-blue-600/10 border border-blue-500/30 text-xs font-bold text-blue-700 dark:text-blue-300">
            {lookupNote}
          </div>
        )}

        {showManualInput && (
          <input
            type="text"
            value={manualNickname}
            onChange={(e) => setManualNickname(e.target.value)}
            placeholder="Pseudo joueur (optionnel)"
            className="w-full bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10 rounded-xl px-4 py-2.5 text-sm"
          />
        )}

        {selectedGame.slug === "roblox" && (
          <div className="p-3.5 rounded-2xl bg-[#050811] text-white border border-emerald-500/35 text-xs leading-relaxed">
            <strong className="text-emerald-400">NB Roblox (2FA) :</strong> Active la vérification en
            2 étapes (2FA) sur ton compte Roblox (18+) pour que la livraison de tes Robux réussisse
            sans blocage.
          </div>
        )}
      </div>

      {/* ÉTAPE 2 : CLIC DIRECT SUR LE PACK -> PAGE QUADRANT KOBARA */}
      <div className="bg-white dark:bg-[#0b101d] border border-gray-200 dark:border-blue-500/20 rounded-3xl p-5 sm:p-6 space-y-4 shadow-lg">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-7 h-7 rounded-lg bg-emerald-500 text-white font-black text-xs flex items-center justify-center shrink-0">
              2
            </span>
            <div>
              <h2 className="font-black text-sm uppercase tracking-wider">
                Choisis ta quantité ({selectedGame.currencyLabel})
              </h2>
              <p className="text-xs text-gray-500">
                Clique sur un pack pour accéder directement au paiement MonCash / NatCash.
              </p>
            </div>
          </div>
          {isIdValidated && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase">
              <CheckCircle2 size={12} /> ID prêt
            </span>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {selectedGame.packs.map((pack) => {
            const price = isReseller ? pack.resellerPriceGds : pack.priceGds;
            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => handleChoosePack(pack)}
                className="group relative text-left p-4 rounded-2xl border bg-gray-50 dark:bg-[#060a14] border-gray-200 dark:border-white/10 hover:border-emerald-500 hover:bg-emerald-500/10 hover:-translate-y-0.5 transition-all shadow-sm hover:shadow-lg"
              >
                {pack.badge && (
                  <span
                    className={`inline-block mb-2 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                      pack.isPopular
                        ? "bg-blue-600 text-white"
                        : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {pack.badge}
                  </span>
                )}
                <p className="font-black text-sm sm:text-base">{pack.title}</p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">{pack.breakdown}</p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="flex items-baseline gap-2">
                    <span className="text-base font-black text-blue-600 dark:text-emerald-400">
                      {formatGds(price)}
                    </span>
                    {isReseller && (
                      <span className="text-[11px] text-gray-400 line-through">
                        {formatGds(pack.priceGds)}
                      </span>
                    )}
                  </div>
                  <ArrowRight
                    size={15}
                    className="text-gray-400 group-hover:text-emerald-500 group-hover:translate-x-0.5 transition-all"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function TopupPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-gray-400">Chargement...</div>}>
      <TopupContent />
    </Suspense>
  );
}
