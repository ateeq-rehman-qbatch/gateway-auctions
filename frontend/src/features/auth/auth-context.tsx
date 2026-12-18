"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { api, refreshAccessToken, tokenStore } from "@/lib/api";
import type { AuthResponse, Role, User } from "./types";

export type RegisterInput = {
  email: string;
  password: string;
  full_name: string;
  role: Role;
  company_name?: string;
  phone?: string;
};

type AuthContextValue = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (input: RegisterInput) => Promise<User>;
  logout: () => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore the session from the refresh token on first load.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (tokenStore.refresh && (await refreshAccessToken())) {
          const me = await api<User>("/api/auth/me/");
          if (!cancelled) setUser(me);
        }
      } catch {
        tokenStore.clear();
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api<AuthResponse>("/api/auth/login/", {
      method: "POST",
      auth: false,
      body: { email, password },
    });
    tokenStore.set(res.access, res.refresh);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const res = await api<AuthResponse>("/api/auth/register/", {
      method: "POST",
      auth: false,
      body: input,
    });
    tokenStore.set(res.access, res.refresh);
    setUser(res.user);
    return res.user;
  }, []);

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    toast.success("You have been logged out.");
    router.push("/");
  }, [router]);

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
