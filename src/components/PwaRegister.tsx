"use client";

import { useEffect } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __ayzenoInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

export default function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
        // Ignorer silencieusement si le navigateur bloque le SW
      });
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      window.__ayzenoInstallPrompt = e as BeforeInstallPromptEvent;
      window.dispatchEvent(new CustomEvent("ayzeno:pwa-ready"));
    };

    const onAppInstalled = () => {
      window.__ayzenoInstallPrompt = null;
      window.dispatchEvent(new CustomEvent("ayzeno:pwa-installed"));
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  return null;
}
