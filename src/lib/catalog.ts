export interface GamePack {
  id: string;
  title: string;
  breakdown: string;
  priceGds: number;
  resellerPriceGds: number;
  diamonds?: number;
  badge?: string;
  isPopular?: boolean;
}

export interface GameItem {
  slug: string;
  name: string;
  category: "games";
  currencyLabel: string;
  image: string;
  banner: string;
  popular?: boolean;
  uidLabel: string;
  uidPlaceholder: string;
  supportsAutoLookup?: boolean;
  packs: GamePack[];
}

export const FREE_FIRE_PACKS: GamePack[] = [
  {
    id: "ff-110",
    diamonds: 110,
    title: "110 Diamants",
    breakdown: "100 + 10 bonus",
    badge: "Populaire",
    isPopular: true,
    priceGds: 155,
    resellerPriceGds: 150,
  },
  {
    id: "ff-341",
    diamonds: 341,
    title: "341 Diamants",
    breakdown: "310 + 31 bonus",
    badge: "+31 bonus",
    priceGds: 455,
    resellerPriceGds: 440,
  },
  {
    id: "ff-572",
    diamonds: 572,
    title: "572 Diamants",
    breakdown: "520 + 52 bonus",
    badge: "+52 bonus",
    priceGds: 760,
    resellerPriceGds: 730,
  },
  {
    id: "ff-1166",
    diamonds: 1166,
    title: "1 166 Diamants",
    breakdown: "1 060 + 106 bonus",
    badge: "+106 bonus",
    priceGds: 1575,
    resellerPriceGds: 1500,
  },
  {
    id: "ff-2398",
    diamonds: 2398,
    title: "2 398 Diamants",
    breakdown: "2 180 + 218 bonus",
    badge: "+218 bonus",
    priceGds: 2980,
    resellerPriceGds: 2900,
  },
  {
    id: "ff-6160",
    diamonds: 6160,
    title: "6 160 Diamants",
    breakdown: "5 600 + 560 bonus",
    badge: "+560 bonus",
    priceGds: 7450,
    resellerPriceGds: 7350,
  },
];

export const PUBG_PACKS: GamePack[] = [
  // Quantité UC
  { id: "pubg-60", title: "60 UC", breakdown: "Pack Standard", priceGds: 149, resellerPriceGds: 142, isPopular: true, badge: "Populaire" },
  { id: "pubg-325", title: "325 UC", breakdown: "300 + 25 bonus", priceGds: 740, resellerPriceGds: 703 },
  { id: "pubg-660", title: "660 UC", breakdown: "Royale Pass Ready", priceGds: 1490, resellerPriceGds: 1416, isPopular: true, badge: "Populaire" },
  { id: "pubg-1800", title: "1 800 UC", breakdown: "1 500 + 300 bonus", priceGds: 3590, resellerPriceGds: 3411 },
  { id: "pubg-3850", title: "3 850 UC", breakdown: "Pack Pro UC", priceGds: 7490, resellerPriceGds: 7116 },
  // Offres spéciales
  { id: "pubg-prime-1w", title: "Prime (1 Week)", breakdown: "Offre spéciale", badge: "Offre spéciale", priceGds: 94, resellerPriceGds: 89 },
  { id: "pubg-weekly-1", title: "Weekly Deal Pack 1", breakdown: "Offre spéciale", badge: "Offre spéciale", priceGds: 145, resellerPriceGds: 138 },
  { id: "pubg-prime-1m", title: "Prime (1 Month)", breakdown: "Offre spéciale", badge: "Offre spéciale", priceGds: 145, resellerPriceGds: 138 },
  { id: "pubg-prime-plus-1m", title: "Prime Plus (1 Month)", breakdown: "Offre spéciale", badge: "Offre spéciale", priceGds: 1340, resellerPriceGds: 1273 },
  { id: "pubg-weekly-2", title: "Weekly Deal Pack 2", breakdown: "Offre spéciale", badge: "Offre spéciale", priceGds: 445, resellerPriceGds: 423 },
  { id: "pubg-prime-6m", title: "Prime (6 Months)", breakdown: "Offre spéciale", badge: "Offre spéciale", priceGds: 890, resellerPriceGds: 846 },
  { id: "pubg-ep-50", title: "Elite Pass LV1-50", breakdown: "Pass de combat", badge: "Pass", priceGds: 890, resellerPriceGds: 846 },
  { id: "pubg-ep-100", title: "Elite Pass LV1-100", breakdown: "Pass complet", badge: "Pass", priceGds: 1640, resellerPriceGds: 1558 },
  { id: "pubg-ep-plus-100", title: "Elite Pass Plus LV1-100", breakdown: "Pass Plus complet", badge: "Pass Plus", priceGds: 4490, resellerPriceGds: 4266 },
  { id: "pubg-first-purchase", title: "First Purchase Pack", breakdown: "Premier achat seul. • compte éligible", badge: "Offre spéciale", priceGds: 145, resellerPriceGds: 138 },
  { id: "pubg-weekly-mythic", title: "Weekly Mythic Emblem Value Pack", breakdown: "Offre spéciale", badge: "Offre spéciale", priceGds: 445, resellerPriceGds: 423 },
  { id: "pubg-mythic-emblem", title: "Mythic Emblem Pack", breakdown: "Offre spéciale", badge: "Offre spéciale", priceGds: 740, resellerPriceGds: 703 },
];

export const BLOODSTRIKE_PACKS: GamePack[] = [
  // Quantité Gold
  { id: "bs-51", title: "51 Golds", breakdown: "Pack Démarrage", priceGds: 94, resellerPriceGds: 89 },
  { id: "bs-105", title: "105 Golds", breakdown: "100 + 5 bonus", priceGds: 149, resellerPriceGds: 142, isPopular: true, badge: "Populaire" },
  { id: "bs-320", title: "320 Golds", breakdown: "300 + 20 bonus", priceGds: 455, resellerPriceGds: 432 },
  { id: "bs-540", title: "540 Golds", breakdown: "500 + 40 bonus", priceGds: 740, resellerPriceGds: 703 },
  { id: "bs-1100", title: "1 100 Golds", breakdown: "+105 Gold bonus", badge: "+105 bonus", isPopular: true, priceGds: 1490, resellerPriceGds: 1416 },
  { id: "bs-2260", title: "2 260 Golds", breakdown: "+540 Gold bonus", badge: "+540 bonus", priceGds: 2990, resellerPriceGds: 2841 },
  { id: "bs-5800", title: "5 800 Golds", breakdown: "+1 100 Gold bonus", badge: "+1 100 bonus", priceGds: 7490, resellerPriceGds: 7116 },
  // Pass & Autres
  { id: "bs-pass-elite", title: "Strike Pass Elite", breakdown: "Pass saison", badge: "Pass", priceGds: 590, resellerPriceGds: 561 },
  { id: "bs-pass-premium", title: "Strike Pass Premium", breakdown: "Pass Premium", badge: "Premium", priceGds: 1340, resellerPriceGds: 1273 },
  { id: "bs-level-up", title: "Level Up Pass", breakdown: "Bonus progression", badge: "Pass", priceGds: 310, resellerPriceGds: 295 },
];

export const ROBLOX_PACKS: GamePack[] = Array.from({ length: 50 }, (_, idx) => {
  const robux = (idx + 1) * 100; // 100 à 5 000 Robux par pas de 100
  const refPrice = Math.round(robux * 1.5); // Tarif référence (100 = 150 G ... 5000 = 7 500 G)
  const discountGds = robux <= 500 ? 5 : 10; // Déduction de 5 à 10 GDS
  const priceGds = refPrice - discountGds;
  const resellerPriceGds = Math.round(priceGds * 0.95); // -5 % pour les revendeurs
  const isPopular = robux === 800 || robux === 1000;
  return {
    id: `rb-${robux}`,
    title: `${robux.toLocaleString("fr-FR")} Robux`,
    breakdown: "18+ • Livraison par ID",
    priceGds,
    resellerPriceGds,
    ...(isPopular ? { isPopular: true, badge: "Populaire" } : {}),
  };
});

export const AYZENO_GAMES: GameItem[] = [
  {
    slug: "free-fire",
    name: "Free Fire",
    category: "games",
    currencyLabel: "Diamants",
    image: "/logo/freefire.webp",
    banner: "/images/free-fire.jfif",
    popular: true,
    uidLabel: "ID Joueur Free Fire (UID)",
    uidPlaceholder: "Ex. 9661432363",
    supportsAutoLookup: true,
    packs: FREE_FIRE_PACKS,
  },
  {
    slug: "pubg-mobile",
    name: "PUBG Mobile",
    category: "games",
    currencyLabel: "UC & Pass",
    image: "/logo/mobile.webp",
    banner: "/images/pubgmobile.jpg",
    popular: true,
    uidLabel: "ID Joueur PUBG Mobile",
    uidPlaceholder: "Ex. 5123456789",
    packs: PUBG_PACKS,
  },
  {
    slug: "call-of-duty",
    name: "Call of Duty",
    category: "games",
    currencyLabel: "CP Points",
    image: "/logo/Callofdutty.webp",
    banner: "/images/call-of-dutty.webp",
    uidLabel: "OpenID / UID Call of Duty Mobile",
    uidPlaceholder: "Ex. 684210945123",
    packs: [
      { id: "cod-80", title: "80 CP", breakdown: "Pack Démarrage", priceGds: 175, resellerPriceGds: 165 },
      { id: "cod-420", title: "420 CP", breakdown: "Battle Pass", priceGds: 820, resellerPriceGds: 775, isPopular: true, badge: "Populaire" },
      { id: "cod-880", title: "880 CP", breakdown: "800 + 80 bonus", priceGds: 1620, resellerPriceGds: 1530 },
      { id: "cod-2400", title: "2 400 CP", breakdown: "2 000 + 400 bonus", priceGds: 4100, resellerPriceGds: 3890 },
    ],
  },
  {
    slug: "efootball",
    name: "eFootball",
    category: "games",
    currencyLabel: "eFootball Coins",
    image: "/logo/eFootball.jfif",
    banner: "/images/eFootball.jpg",
    uidLabel: "ID Utilisateur eFootball",
    uidPlaceholder: "Ex. ASAA-123-456-789",
    packs: [
      { id: "ef-130", title: "130 Coins", breakdown: "Pack Rapide", priceGds: 195, resellerPriceGds: 185 },
      { id: "ef-550", title: "550 Coins", breakdown: "Pack Club", priceGds: 820, resellerPriceGds: 780, isPopular: true, badge: "Populaire" },
      { id: "ef-1040", title: "1 040 Coins", breakdown: "Pack Pro", priceGds: 1550, resellerPriceGds: 1470 },
      { id: "ef-2130", title: "2 130 Coins", breakdown: "Pack Légende", priceGds: 3100, resellerPriceGds: 2950 },
    ],
  },
  {
    slug: "bloodstrike",
    name: "BloodStrike",
    category: "games",
    currencyLabel: "Gold & Pass",
    image: "/logo/bloodstrike.webp",
    banner: "/images/bloodstrike.png",
    uidLabel: "UID BloodStrike",
    uidPlaceholder: "Ex. 745829104",
    packs: BLOODSTRIKE_PACKS,
  },
  {
    slug: "roblox",
    name: "Roblox",
    category: "games",
    currencyLabel: "Robux",
    image: "/logo/roblox.png",
    banner: "/images/roblox.jpg",
    uidLabel: "Nom d'utilisateur Roblox",
    uidPlaceholder: "Ex. @AyzenoGamer",
    packs: ROBLOX_PACKS,
  },
];

export const MERU_CREATE_FEE_GDS = 2000;
export const MERU_MIN_USD = 4;
export const MERU_BASE_RATE_GDS = 139.5;
export const MERU_FEE_PERCENT = 0.23;
export const MERU_MIN_GDS = Math.ceil(MERU_MIN_USD * MERU_BASE_RATE_GDS * (1 + MERU_FEE_PERCENT)); // 687 GDS

export function findGameByNameOrSlug(query?: string | null): GameItem {
  if (!query) return AYZENO_GAMES[0];
  const norm = query.trim().toLowerCase();
  return (
    AYZENO_GAMES.find(
      (g) => g.slug === norm || g.name.toLowerCase() === norm || g.name.toLowerCase().includes(norm)
    ) || AYZENO_GAMES[0]
  );
}

export function formatGds(amount: number): string {
  if (!Number.isFinite(amount)) return "0 GDS";
  return Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ") + " GDS";
}
