"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";

export type UserRole = "admin" | "organizer";

export type AuthUser = {
  username: string;
  role: UserRole;
  orgName?: string;
  token?: string;     // signed token sent with admin-area requests
};

type AuthContextType = {
  user: AuthUser | null;
  /** Resolves to null on success, otherwise the message to show. */
  login: (username: string, password: string) => Promise<string | null>;
  logout: () => void;
};

const WRONG = "That username or password doesn't look right. Please try again.";

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("admin_user");
      if (!stored) return;
      const saved: AuthUser = JSON.parse(stored);
      // A session with no token, or an expired one, can't change anything: ask them to sign in again.
      const payload = (saved.token ?? "").split(".")[0].replace(/-/g, "+").replace(/_/g, "/");
      if (payload && JSON.parse(atob(payload)).exp > Date.now()) setUser(saved);
      else localStorage.removeItem("admin_user");
    } catch {
      // ignore
    }
  }, []);

  // Authenticate server-side: the admin account or an organizer account from the DB.
  const login = async (username: string, password: string): Promise<string | null> => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (res.status === 429) return (await res.json()).error;
      if (!res.ok) return WRONG;
      const authUser: AuthUser = await res.json();
      setUser(authUser);
      localStorage.setItem("admin_user", JSON.stringify(authUser));
      return null;
    } catch {
      return "Couldn't reach the server. Please try again.";
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("admin_user");
  };

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
