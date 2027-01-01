"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { DEFAULT_FEATURES, type Features } from "@/lib/features";

type Session = { username: string; roles: string[]; features: Features; loaded: boolean };
const EMPTY: Session = { username: "", roles: [], features: DEFAULT_FEATURES, loaded: false };
const SessionContext = createContext<Session>(EMPTY);

/** Loads the signed-in operator and this deployment's feature switches from GET /api/auth/me. */
export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session>(EMPTY);
  useEffect(() => {
    fetch("/api/auth/me", { cache: "no-store" }).then(async (res) => {
      if (res.status === 401) {
        window.location.href = "/login";
        return;
      }
      const body = res.ok ? await res.json().catch(() => ({})) : {};
      setSession({
        username: body.username ?? "",
        roles: Array.isArray(body.roles) ? body.roles : [],
        features: { ...DEFAULT_FEATURES, ...(body.features ?? {}) },
        loaded: true,
      });
    });
  }, []);
  return <SessionContext.Provider value={session}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);
