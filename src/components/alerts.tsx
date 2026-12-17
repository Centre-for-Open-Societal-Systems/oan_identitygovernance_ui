"use client";

import { createContext, useCallback, useContext, useState } from "react";
import clsx from "clsx";

type Alert = { id: number; kind: "success" | "error"; text: string };
const AlertContext = createContext<(kind: Alert["kind"], text: string) => void>(() => {});

export function AlertProvider({ children }: { children: React.ReactNode }) {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const push = useCallback((kind: Alert["kind"], text: string) => {
    const id = Date.now() + Math.random();
    setAlerts((a) => [...a, { id, kind, text }]);
    setTimeout(() => setAlerts((a) => a.filter((x) => x.id !== id)), 5000);
  }, []);
  return (
    <AlertContext.Provider value={push}>
      {children}
      <div className="fixed right-4 top-20 z-[120] space-y-2">
        {alerts.map((a) => (
          <div
            key={a.id}
            role="status"
            className={clsx(
              "flex w-80 animate-slide-down items-start gap-3 rounded-xl border bg-white px-4 py-3 text-sm shadow-lg",
              a.kind === "success" ? "border-brand-border" : "border-danger-border",
            )}
          >
            <span
              className={clsx(
                "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white",
                a.kind === "success" ? "bg-brand-green" : "bg-danger",
              )}
            >
              {a.kind === "success" ? "✓" : "!"}
            </span>
            <span className={clsx("font-medium", a.kind === "success" ? "text-success-ink" : "text-red-800")}>{a.text}</span>
          </div>
        ))}
      </div>
    </AlertContext.Provider>
  );
}

export const useAlert = () => useContext(AlertContext);
