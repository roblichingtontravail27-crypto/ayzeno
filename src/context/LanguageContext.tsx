"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";

type Language = "fr" | "ht";

interface LanguageContextType {
  language: Language;
  toggleLanguage: () => void;
  t: (fr: string, ht: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("fr");

  useEffect(() => {
    try {
      const savedLang = localStorage.getItem("ayzeno-lang") as Language | null;
      if (savedLang === "fr" || savedLang === "ht") {
        setLanguage(savedLang);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLanguage = () => {
    const newLang: Language = language === "fr" ? "ht" : "fr";
    setLanguage(newLang);
    try {
      localStorage.setItem("ayzeno-lang", newLang);
    } catch {
      // ignore storage errors
    }
  };

  const t = (fr: string, ht: string) => {
    return language === "fr" ? fr : ht;
  };

  return (
    <LanguageContext.Provider value={{ language, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage doit être utilisé dans un LanguageProvider");
  }
  return context;
}
