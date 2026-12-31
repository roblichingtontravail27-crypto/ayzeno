"use client";

import { useEffect, useState, useCallback } from "react";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { Download, X, Share, PlusSquare, Smartphone, Tablet, Monitor, CheckCircle2 } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __ayzenoInstallPrompt?: BeforeInstallPromptEvent | null;
    __ayzenoIsStandalone?: boolean;
  }
}

type DevicePlatform = "ios" | "android" | "desktop";

const DISMISS_KEY = "ayzeno_pwa_banner_dismissed_at";

function detectStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    window.matchMedia?.("(display-mode: fullscreen)").matches ||
    Boolean(nav.standalone)
  );
}

function detectPlatform(): DevicePlatform {
  if (typeof window === "undefined") return "desktop";
  const ua = window.navigator.userAgent || "";
  const isIos =
    /iphone|ipad|ipod/i.test(ua) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  if (isIos) return "ios";
  if (/android/i.test(ua)) return "android";
  return "desktop";
}

export default function PwaRegister() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [isStandalone, setIsStandalone] = useState(true);
  const [platform, setPlatform] = useState<DevicePlatform>("desktop");
  const [hasNativePrompt, setHasNativePrompt] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [installedToast, setInstalledToast] = useState(false);

  const triggerInstall = useCallback(async () => {
    if (typeof window === "undefined") return;
    const promptEvt = window.__ayzenoInstallPrompt;
    if (promptEvt) {
      try {
        await promptEvt.prompt();
        const choice = await promptEvt.userChoice;
        if (choice?.outcome === "accepted") {
          window.__ayzenoInstallPrompt = null;
          setHasNativePrompt(false);
          setShowBanner(false);
          setIsStandalone(true);
          window.__ayzenoIsStandalone = true;
          window.dispatchEvent(new CustomEvent("ayzeno:pwa-installed"));
        }
        return;
      } catch {
        // Fallback sur le guide visuel si le navigateur refuse prompt()
      }
    }
    setShowGuideModal(true);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    setMounted(true);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }

    const standalone = detectStandalone();
    const detected = detectPlatform();
    window.__ayzenoIsStandalone = standalone;
    setIsStandalone(standalone);
    setPlatform(detected);

    if (window.__ayzenoInstallPrompt) {
      setHasNativePrompt(true);
    }

    if (!standalone) {
      try {
        const dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) || "0");
        const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;
        if (!dismissedAt || Date.now() - dismissedAt > sevenDaysMs) {
          setShowBanner(true);
        }
      } catch {
        setShowBanner(true);
      }
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      window.__ayzenoInstallPrompt = e as BeforeInstallPromptEvent;
      setHasNativePrompt(true);
      window.dispatchEvent(new CustomEvent("ayzeno:pwa-ready"));
    };

    const onAppInstalled = () => {
      window.__ayzenoInstallPrompt = null;
      window.__ayzenoIsStandalone = true;
      setHasNativePrompt(false);
      setIsStandalone(true);
      setShowBanner(false);
      setShowGuideModal(false);
      setInstalledToast(true);
      setTimeout(() => setInstalledToast(false), 4500);
      window.dispatchEvent(new CustomEvent("ayzeno:pwa-installed"));
    };

    const onTriggerEvent = () => {
      triggerInstall();
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    window.addEventListener("ayzeno:pwa-trigger-install", onTriggerEvent);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
      window.removeEventListener("ayzeno:pwa-trigger-install", onTriggerEvent);
    };
  }, [triggerInstall]);

  const dismissBanner = () => {
    setShowBanner(false);
    try {
      window.localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      // ignore
    }
  };

  if (!mounted) return null;

  const isDashboard = Boolean(pathname?.startsWith("/dashboard"));

  return (
    <>
      {/* TOAST DE CONFIRMATION APRÈS INSTALLATION */}
      {installedToast && (
        <div className="fixed top-20 right-4 z-[220] px-4 py-3 rounded-2xl bg-[#050811] text-white border border-emerald-500/50 shadow-2xl flex items-center gap-2.5 text-xs font-black">
          <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
          <span>Application AYZENO installée avec succès !</span>
        </div>
      )}

      {/* BANNIÈRE COMPACTE D'INSTALLATION (MOBILE / TABLETTE / IPHONE / ANDROID) */}
      {!isStandalone && showBanner && (
        <div
          className={`fixed left-3 right-3 sm:left-auto sm:right-5 sm:max-w-sm z-[140] ${
            isDashboard ? "bottom-20 md:bottom-5" : "bottom-4"
          } safe-bottom`}
        >
          <div className="bg-[#050811]/95 backdrop-blur-xl text-white border border-emerald-500/40 rounded-2xl p-3.5 shadow-2xl flex items-center gap-3">
            <div className="relative w-11 h-11 rounded-xl overflow-hidden bg-white p-0.5 shrink-0 ring-1 ring-white/20">
              <Image src="/assets/ayzeno-logo.jpg" alt="AYZENO" fill className="object-cover rounded-lg" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-black uppercase tracking-wider text-white truncate">
                Installer AYZENO App
              </p>
              <p className="text-[11px] text-gray-300 truncate">
                {platform === "ios"
                  ? "Compatible iPhone & iPad"
                  : platform === "android"
                  ? "Installation rapide Android"
                  : "Mobile, Tablette & PC"}
              </p>
            </div>
            <button
              type="button"
              onClick={triggerInstall}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white text-[11px] font-black uppercase tracking-wider flex items-center gap-1.5 shrink-0 shadow-lg"
            >
              <Download size={13} />
              {hasNativePrompt ? "Installer" : "Télécharger"}
            </button>
            <button
              type="button"
              onClick={dismissBanner}
              aria-label="Fermer"
              className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 shrink-0"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      )}

      {/* MODALE GUIDE D'INSTALLATION UNIVERSELLE (IPHONE / IPAD / ANDROID / TABLETTE / PC) */}
      {showGuideModal && (
        <div
          className="fixed inset-0 z-[250] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full sm:max-w-md bg-white dark:bg-[#090e1a] border border-gray-200 dark:border-blue-500/30 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden safe-bottom"
            onClick={(e) => e.stopPropagation()}
          >
            {/* En-tête Noir + Vert */}
            <div className="bg-[#050811] text-white px-5 py-4 border-b border-emerald-500/30 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="relative w-10 h-10 rounded-xl overflow-hidden bg-white p-0.5 shrink-0">
                  <Image src="/assets/ayzeno-logo.jpg" alt="AYZENO" fill className="object-cover rounded-lg" />
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                    Application Officielle PWA
                  </p>
                  <h3 className="text-sm font-black uppercase font-[var(--font-gamer)]">
                    Installer AYZENO
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
                aria-label="Fermer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {platform === "ios" ? (
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400 text-[10px] font-black uppercase tracking-wider">
                    <Smartphone size={12} /> iPhone &amp; iPad (Safari / Chrome iOS)
                  </div>
                  <ol className="space-y-3 text-sm text-gray-800 dark:text-gray-200">
                    <li className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10">
                      <span className="w-6 h-6 rounded-lg bg-blue-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>
                        Appuie sur le bouton <strong>Partager</strong>{" "}
                        <Share size={14} className="inline text-blue-500 mx-0.5 -mt-0.5" /> en bas
                        de ton écran (ou en haut sur iPad).
                      </span>
                    </li>
                    <li className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10">
                      <span className="w-6 h-6 rounded-lg bg-blue-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>
                        Fais défiler vers le bas et choisis{" "}
                        <strong>« Sur l&apos;écran d&apos;accueil »</strong>{" "}
                        <PlusSquare size={14} className="inline text-emerald-500 mx-0.5 -mt-0.5" />.
                      </span>
                    </li>
                    <li className="flex items-start gap-3 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
                      <span className="w-6 h-6 rounded-lg bg-emerald-500 text-white font-black text-xs flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span>
                        Appuie sur <strong>Ajouter</strong> en haut à droite — l&apos;icône{" "}
                        <strong>AYZENO</strong> s&apos;ajoute instantanément !
                      </span>
                    </li>
                  </ol>
                </div>
              ) : platform === "android" ? (
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase tracking-wider">
                    <Tablet size={12} /> Smartphone &amp; Tablette Android
                  </div>
                  <ol className="space-y-3 text-sm text-gray-800 dark:text-gray-200">
                    <li className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10">
                      <span className="w-6 h-6 rounded-lg bg-blue-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                        1
                      </span>
                      <span>
                        Ouvre le menu <strong>⋮</strong> en haut à droite de Chrome, Edge ou Samsung
                        Internet.
                      </span>
                    </li>
                    <li className="flex items-start gap-3 p-3 rounded-2xl bg-gray-50 dark:bg-black/40 border border-gray-200 dark:border-white/10">
                      <span className="w-6 h-6 rounded-lg bg-blue-600 text-white font-black text-xs flex items-center justify-center shrink-0">
                        2
                      </span>
                      <span>
                        Sélectionne <strong>« Installer l&apos;application »</strong> ou{" "}
                        <strong>« Ajouter à l&apos;écran d&apos;accueil »</strong>.
                      </span>
                    </li>
                    <li className="flex items-start gap-3 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30">
                      <span className="w-6 h-6 rounded-lg bg-emerald-500 text-white font-black text-xs flex items-center justify-center shrink-0">
                        3
                      </span>
                      <span>
                        Confirme sur <strong>Installer</strong> pour lancer AYZENO en plein écran !
                      </span>
                    </li>
                  </ol>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-600/15 text-blue-600 dark:text-blue-400 text-[10px] font-black uppercase tracking-wider">
                    <Monitor size={12} /> Ordinateur &amp; Tablette (Chrome / Edge / Safari)
                  </div>
                  <p className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                    Clique sur l&apos;icône <strong>Installer</strong>{" "}
                    <Download size={14} className="inline text-emerald-500 mx-0.5 -mt-0.5" /> à
                    droite de la barre d&apos;adresse de ton navigateur (ou sur Safari :{" "}
                    <em>Fichier → Ajouter au Dock</em>).
                  </p>
                </div>
              )}

              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-emerald-500 text-white font-black text-xs uppercase tracking-widest shadow-lg"
              >
                Compris
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
