"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const VID_STORAGE_KEY = "ayzeno_vid_v1";
const LAST_SENT_KEY = "ayzeno_visit_sent_v1";

function getOrCreateVisitorId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const existing = window.localStorage.getItem(VID_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const rand =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? `v_${crypto.randomUUID().replace(/-/g, "")}`
        : `v_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(VID_STORAGE_KEY, rand);
    return rand;
  } catch {
    return null;
  }
}

/**
 * Enregistre silencieusement les visites réelles du PWA après chargement initial (0 ms d'impact).
 */
export default function VisitTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/dashboard/admin")) return;
    const visitorId = getOrCreateVisitorId();
    if (!visitorId) return;

    // Éviter les doublons rapprochés dans le même onglet (1 ping par page / session)
    const key = `${pathname}:${new Date().toISOString().slice(0, 10)}`;
    try {
      if (window.sessionStorage.getItem(LAST_SENT_KEY) === key) return;
      window.sessionStorage.setItem(LAST_SENT_KEY, key);
    } catch {
      // ignore
    }

    const timer = setTimeout(() => {
      fetch("/api/analytics/visit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitorId, path: pathname }),
        keepalive: true,
      }).catch(() => {});
    }, 1200);

    return () => clearTimeout(timer);
  }, [pathname]);

  return null;
}
