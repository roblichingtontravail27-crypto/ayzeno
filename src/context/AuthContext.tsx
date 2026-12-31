"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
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
  is_blocked?: boolean;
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
const PROFILE_CACHE_KEY = "ayzeno_profile_cache_v1";

function normalizeRole(raw: unknown): AyzenoRole {
  const val = String(raw || "client").toLowerCase().trim();
  if (val === "admin") return "admin";
  if (val === "reseller") return "reseller";
  return "client";
}

function readCachedProfile(userId: string): AyzenoProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AyzenoProfile;
    return parsed?.id === userId ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedProfile(profile: AyzenoProfile | null) {
  if (typeof window === "undefined") return;
  try {
    if (!profile) {
      window.sessionStorage.removeItem(PROFILE_CACHE_KEY);
    } else {
      window.sessionStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(profile));
    }
  } catch {
    // ignore storage quota errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<AyzenoProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const inflightRef = useRef<Promise<AyzenoProfile | null> | null>(null);
  const lastFetchedIdRef = useRef<string | null>(null);

  const loadProfile = useCallback(
    async (activeUser: User | null, force = false): Promise<AyzenoProfile | null> => {
      if (!activeUser) {
        setProfile(null);
        writeCachedProfile(null);
        lastFetchedIdRef.current = null;
        return null;
      }

      // Afficher immédiatement le profil en cache pendant la synchronisation réseau
      const cached = readCachedProfile(activeUser.id);
      if (cached) {
        setProfile((prev) => prev || cached);
      }

      // Éviter les doubles requêtes identiques au démarrage (getSession + INITIAL_SESSION)
      if (!force && inflightRef.current && lastFetchedIdRef.current === activeUser.id) {
        return inflightRef.current;
      }

      lastFetchedIdRef.current = activeUser.id;
      const promise = (async () => {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, full_name, email, phone, role, wallet_balance_gds, wallet_number, is_blocked, created_at")
          .eq("id", activeUser.id)
          .maybeSingle();

        if (!error && data) {
          if (data.is_blocked) {
            await supabase.auth.signOut();
            setSession(null);
            setUser(null);
            setProfile(null);
            writeCachedProfile(null);
            return null;
          }
          const normalized: AyzenoProfile = {
            id: data.id,
            full_name: data.full_name || null,
            email: data.email || activeUser.email || null,
            phone: data.phone || null,
            role: normalizeRole(data.role),
            wallet_balance_gds: Number(data.wallet_balance_gds || 0),
            wallet_number: data.wallet_number || null,
            is_blocked: Boolean(data.is_blocked),
            created_at: data.created_at,
          };
          setProfile(normalized);
          writeCachedProfile(normalized);
          return normalized;
        }

        if (cached) return cached;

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
      })().finally(() => {
        inflightRef.current = null;
      });

      inflightRef.current = promise;
      return promise;
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    setSession(data.session || null);
    setUser(data.session?.user || null);
    return loadProfile(data.session?.user || null, true);
  }, [loadProfile]);

  useEffect(() => {
    let active = true;

    const init = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        const sess = data.session || null;
        setSession(sess);
        setUser(sess?.user || null);
        // Débloquer l'interface immédiatement si on a un profil en cache, sinon attendre loadProfile
        if (sess?.user && readCachedProfile(sess.user.id)) {
          setProfile(readCachedProfile(sess.user.id));
          setLoading(false);
          loadProfile(sess.user, false);
        } else {
          await loadProfile(sess?.user || null, false);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    init();

    const { data: listener } = supabase.auth.onAuthStateChange(async (event, nextSession) => {
      if (!active) return;
      // INITIAL_SESSION est déjà géré par init() — inutile de doubler la requête
      if (event === "INITIAL_SESSION") return;
      setSession(nextSession || null);
      setUser(nextSession?.user || null);
      if (event === "SIGNED_OUT") {
        setProfile(null);
        writeCachedProfile(null);
        lastFetchedIdRef.current = null;
        setLoading(false);
        return;
      }
      await loadProfile(nextSession?.user || null, event === "SIGNED_IN" || event === "USER_UPDATED");
      if (active) setLoading(false);
    });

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
    writeCachedProfile(null);
    lastFetchedIdRef.current = null;
  }, []);

  const role = profile?.role || "client";
  const isAdmin = role === "admin";
  const isReseller = role === "reseller";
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
