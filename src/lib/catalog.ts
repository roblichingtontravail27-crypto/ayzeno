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
    priceGds: 145,
    resellerPriceGds: 135,
  },
  {
    id: "ff-341",
    diamonds: 341,
    title: "341 Diamants",
    breakdown: "310 + 31 bonus",
    badge: "+31 bonus",
    priceGds: 450,
    resellerPriceGds: 420,
  },
  {
    id: "ff-572",
    diamonds: 572,
    title: "572 Diamants",
    breakdown: "520 + 52 bonus",
    badge: "+52 bonus",
    priceGds: 750,
    resellerPriceGds: 700,
  },
  {
    id: "ff-1166",
    diamonds: 1166,
    title: "1 166 Diamants",
    breakdown: "1 060 + 106 bonus",
    badge: "+106 bonus",
    priceGds: 1530,
    resellerPriceGds: 1430,
  },
  {
    id: "ff-2398",
    diamonds: 2398,
    title: "2 398 Diamants",
    breakdown: "2 180 + 218 bonus",
    badge: "+218 bonus",
    priceGds: 3150,
    resellerPriceGds: 2940,
  },
  {
    id: "ff-6160",
    diamonds: 6160,
    title: "6 160 Diamants",
    breakdown: "5 600 + 560 bonus",
    badge: "+560 bonus",
    priceGds: 8090,
    resellerPriceGds: 7560,
  },
];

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
    currencyLabel: "UC",
    image: "/logo/mobile.webp",
    banner: "/images/pubgmobile.jpg",
    popular: true,
    uidLabel: "ID Joueur PUBG Mobile",
    uidPlaceholder: "Ex. 5123456789",
    packs: [
      { id: "pubg-60", title: "60 UC", breakdown: "Pack Standard", priceGds: 165, resellerPriceGds: 155, isPopular: true, badge: "Populaire" },
      { id: "pubg-325", title: "325 UC", breakdown: "300 + 25 bonus", priceGds: 790, resellerPriceGds: 740 },
      { id: "pubg-660", title: "660 UC", breakdown: "Royale Pass Ready", priceGds: 1550, resellerPriceGds: 1460 },
      { id: "pubg-1800", title: "1 800 UC", breakdown: "1 500 + 300 bonus", priceGds: 3850, resellerPriceGds: 3650 },
    ],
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
    currencyLabel: "Gold",
    image: "/logo/bloodstrike.webp",
    banner: "/images/bloodstrike.png",
    uidLabel: "UID BloodStrike",
    uidPlaceholder: "Ex. 745829104",
    packs: [
      { id: "bs-105", title: "105 Gold", breakdown: "100 + 5 bonus", priceGds: 165, resellerPriceGds: 155, isPopular: true, badge: "Populaire" },
      { id: "bs-320", title: "320 Gold", breakdown: "300 + 20 bonus", priceGds: 495, resellerPriceGds: 465 },
      { id: "bs-540", title: "540 Gold", breakdown: "500 + 40 bonus", priceGds: 820, resellerPriceGds: 775 },
      { id: "bs-1100", title: "1 100 Gold", breakdown: "1 000 + 100 bonus", priceGds: 1620, resellerPriceGds: 1530 },
    ],
  },
  {
    slug: "fortnite",
    name: "Fortnite",
    category: "games",
    currencyLabel: "V-Bucks",
    image: "/logo/fortnite.jpg",
    banner: "/images/fornite.jpg",
    uidLabel: "Pseudo Epic Games",
    uidPlaceholder: "Ex. AyzenoPlayerHT",
    packs: [
      { id: "fn-1000", title: "1 000 V-Bucks", breakdown: "Battle Pass inclus", priceGds: 1490, resellerPriceGds: 1410, isPopular: true, badge: "Populaire" },
      { id: "fn-2800", title: "2 800 V-Bucks", breakdown: "Pack Pro", priceGds: 3750, resellerPriceGds: 3560 },
      { id: "fn-5000", title: "5 000 V-Bucks", breakdown: "Pack Élite", priceGds: 6150, resellerPriceGds: 5850 },
    ],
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
    packs: [
      { id: "rb-400", title: "400 Robux", breakdown: "Recharge Directe", priceGds: 820, resellerPriceGds: 775 },
      { id: "rb-800", title: "800 Robux", breakdown: "Populaire", priceGds: 1590, resellerPriceGds: 1500, isPopular: true, badge: "Populaire" },
      { id: "rb-1700", title: "1 700 Robux", breakdown: "Pack Bonus", priceGds: 3250, resellerPriceGds: 3080 },
    ],
  },
  {
    slug: "dls-2026",
    name: "DLS 2026",
    category: "games",
    currencyLabel: "Diamants & Pièces",
    image: "/logo/dls.webp",
    banner: "/images/dls2026.jpg",
    uidLabel: "ID Profil DLS 2026",
    uidPlaceholder: "Ex. DLS-884210",
    packs: [
      { id: "dls-150", title: "150 Diamants", breakdown: "Pack Rapide", priceGds: 250, resellerPriceGds: 235 },
      { id: "dls-450", title: "450 Diamants", breakdown: "Pack Club", priceGds: 690, resellerPriceGds: 650, isPopular: true, badge: "Populaire" },
      { id: "dls-1000", title: "1 000 Diamants", breakdown: "Pack Légende", priceGds: 1450, resellerPriceGds: 1380 },
    ],
  },
  {
    slug: "flex-city",
    name: "Flex City",
    category: "games",
    currencyLabel: "Crédits",
    image: "/logo/flex-city.jfif",
    banner: "/images/flex_city.jpg",
    popular: true,
    uidLabel: "ID Joueur Flex City",
    uidPlaceholder: "Ex. 4589210",
    packs: [
      { id: "fc-100", title: "100 Crédits", breakdown: "Pack Standard", priceGds: 185, resellerPriceGds: 175, isPopular: true, badge: "Populaire" },
      { id: "fc-500", title: "500 Crédits", breakdown: "Pack VIP", priceGds: 860, resellerPriceGds: 810 },
      { id: "fc-1200", title: "1 200 Crédits", breakdown: "Pack Boss", priceGds: 1950, resellerPriceGds: 1850 },
    ],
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
