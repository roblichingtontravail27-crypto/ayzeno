"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../utils/supabase/client";

export type AyzenoRole = "client" | "reseller" | "admin";

export interface AyzenoProfile {
  id: string;
  full_name: string | null;
  email: string | null;
  phone: string | null;
  role: AyzenoRole;
  wallet_balance_gds: number;
  wallet_number: string | null;
  created_at?: string;
}

interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: AyzenoProfile | null;
  loading: boolean;
  isAdmin: boolean;
  isReseller: boolean;
  hasWallet: boolean;
  walletBalanceGds: number;
  walletNumber: string | null;
  refreshProfile: () => Promise<AyzenoProfile | null>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function normalizeRole(raw: unknown): AyzenoRole {
  const val = String(raw || "client").toLowerCase().trim();
  if (val === "admin") return "admin";
  if (val === "reseller") return "reseller";
  return "client";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AyzenoProfile | null>(null);
  const [loading, setLoading] = useState(true);

  const loadProfile = useCallback(async (activeUser: User | null): Promise<AyzenoProfile | null> => {
    if (!activeUser) {
      setProfile(null);
      return null;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id, full_name, email, phone, role, wallet_balance_gds, wallet_number, created_at")
      .eq("id", activeUser.id)
      .maybeSingle();

    if (!error && data) {
      const normalized: AyzenoProfile = {
        id: data.id,
        full_name: data.full_name || null,
        email: data.email || activeUser.email || null,
        phone: data.phone || null,
        role: normalizeRole(data.role),
        wallet_balance_gds: Number(data.wallet_balance_gds || 0),
        wallet_number: data.wallet_number || null,
        created_at: data.created_at,
      };
      setProfile(normalized);
      return normalized;
    }

    // Fallback safe si la ligne profiles n'est pas encore lisible
    const meta = activeUser.user_metadata || {};
    const fallbackName =
      meta.full_name ||
      [meta.first_name, meta.last_name].filter(Boolean).join(" ").trim() ||
      null;
    const fallback: AyzenoProfile = {
      id: activeUser.id,
      full_name: fallbackName,
      email: activeUser.email || null,
      phone: meta.phone || null,
      role: "client",
      wallet_balance_gds: 0,
      wallet_number: null,
    };
    setProfile(fallback);
    return fallback;
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    setSession(data.session || null);
    setUser(data.session?.user || null);
    return loadProfile(data.session?.user || null);
  }, [loadProfile]);

  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        setSession(data.session || null);
        setUser(data.session?.user || null);
        await loadProfile(data.session?.user || null);
      } finally {
        if (active) setLoading(false);
      }
    };

    init();

    const { data: listener } = supabase.auth.onAuthStateChange(
      async (_event, nextSession) => {
        if (!active) return;
        setSession(nextSession || null);
        setUser(nextSession?.user || null);
        await loadProfile(nextSession?.user || null);
        setLoading(false);
      }
    );

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
  }, []);

  const role = profile?.role || "client";
  const isAdmin = role === "admin";
  const isReseller = role === "reseller";
  // Règle AYZENO : le Portefeuille AYZENO appartient strictement aux comptes Revendeurs
  const hasWallet = isReseller;
  const walletBalanceGds = hasWallet ? Number(profile?.wallet_balance_gds || 0) : 0;
  const walletNumber = hasWallet ? profile?.wallet_number || null : null;

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        isAdmin,
        isReseller,
        hasWallet,
        walletBalanceGds,
        walletNumber,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth doit être utilisé dans un AuthProvider");
  }
  return ctx;
}
