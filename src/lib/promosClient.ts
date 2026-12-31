import type { PromoItem } from "@/components/PromoShowcase";

const CACHE_KEY = "ayzeno_active_promos_v1";
const CACHE_TTL_MS = 60_000;

let memoryCache: { ts: number; items: PromoItem[] } | null = null;
let inflight: Promise<PromoItem[]> | null = null;

export function readCachedPromos(): PromoItem[] | null {
  if (memoryCache && Date.now() - memoryCache.ts < CACHE_TTL_MS) {
    return memoryCache.items;
  }
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { ts?: number; items?: PromoItem[] };
    if (parsed?.ts && Array.isArray(parsed.items) && Date.now() - parsed.ts < CACHE_TTL_MS * 3) {
      memoryCache = { ts: parsed.ts, items: parsed.items };
      return parsed.items;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export async function fetchActivePromos(force = false): Promise<PromoItem[]> {
  if (!force && memoryCache && Date.now() - memoryCache.ts < CACHE_TTL_MS) {
    return memoryCache.items;
  }
  if (!force && inflight) {
    return inflight;
  }

  inflight = fetch("/api/admin/promotions")
    .then((r) => r.json())
    .then((data) => {
      const items = data?.ok && Array.isArray(data.promotions) ? (data.promotions as PromoItem[]) : [];
      memoryCache = { ts: Date.now(), items };
      if (typeof window !== "undefined") {
        try {
          window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(memoryCache));
        } catch {
          // ignore quota errors
        }
      }
      return items;
    })
    .catch(() => memoryCache?.items || [])
    .finally(() => {
      inflight = null;
    });

  return inflight;
}
