"use client";

import { useState } from "react";
import { SproutMark } from "@/components/icons";

const ROUTE_DOTS = [
  { left: "0%", top: "71.4%" },
  { left: "8.333%", top: "82.1%" },
  { left: "23.611%", top: "60.7%" },
  { left: "40.972%", top: "32.1%" },
  { left: "93.055%", top: "10.7%" },
];

const INPUT =
  "h-11 w-full rounded-lg border border-gray-200 bg-white pl-10 pr-3 text-sm text-zinc-900 outline-none transition-all duration-300 placeholder:text-zinc-400 hover:border-emerald-400 focus:border-brand-green focus:shadow-[0_0_0_3px_rgba(22,163,74,0.12)] short:h-10";

function BrandPanel() {
  return (
    <div className="relative flex min-w-0 flex-col px-5 pt-22 pb-2 sm:px-6 md:px-10 md:pt-23 lg:px-12 lg:pt-8 lg:pb-8 xl:px-16">
      <div className="fixed top-0 left-0 right-0 z-50 flex items-center gap-4 border-b border-white/10 bg-emerald-950/80 px-6 py-4 backdrop-blur-md lg:static lg:border-none lg:bg-transparent lg:px-0 lg:py-0 lg:backdrop-blur-none">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-brand-gold text-brand-gold md:h-12 md:w-12">
          <SproutMark size={22} />
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-brand-gold md:text-[13px]">Ministry of Agriculture</p>
          <p className="text-xs text-white/90 md:text-[15px]">Federal Democratic Republic of Ethiopia</p>
        </div>
      </div>

      <div className="relative z-10 flex flex-1 flex-col lg:justify-center lg:py-8">
        <h1 className="max-w-md text-3xl font-bold leading-[1.05] tracking-tight text-white sm:text-4xl md:text-5xl lg:text-[44px] xl:text-[52px] lg:short:text-[40px]">
          Every client,
          <br />
          every role,
          <br />
          under control.
        </h1>

        <div className="pointer-events-none relative z-0 my-4 -ml-5 h-12 w-screen sm:-ml-6 md:my-5 md:-ml-10 lg:mt-10 lg:mb-5 lg:h-14 lg:-ml-12 xl:-ml-16" aria-hidden={true}>
          <svg className="h-full w-full text-brand-gold/80" viewBox="0 0 1440 56" fill="none" preserveAspectRatio="none">
            <path
              d="M0 40 C60 40 60 46 120 46 C230 46 230 34 340 34 C465 34 465 18 590 18 C965 18 965 6 1340 6 C1390 6 1390 20 1440 20"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeDasharray="6 8"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {ROUTE_DOTS.map((dot) => (
            <span key={dot.left} className="absolute h-[7px] w-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-gold/80" style={dot} />
          ))}
        </div>

        <div className="flex flex-col gap-3 md:gap-4">
          <p className="text-base font-medium text-brand-gold md:text-[17px]">OpenAgriNet — RBAC Admin Console</p>
          <p className="max-w-[440px] text-sm leading-relaxed text-white/70 md:text-base">
            Manage Keycloak clients and roles for every OpenAgriNet application from one place.
          </p>
        </div>
      </div>

      <div className="relative z-10 mt-8 hidden items-center gap-2.5 text-white/60 lg:flex">
        <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
        <span className="text-sm font-medium">Authorized operators only</span>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setError(body.error === "Invalid user credentials" ? "Invalid username or password." : body.error || "Login failed");
        return;
      }
      window.location.href = "/";
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="no-scrollbar relative h-dvh overflow-x-hidden overflow-y-auto bg-emerald-950">
      <div className="absolute inset-0 bg-[url('/bg-auth.png')] bg-cover bg-right bg-no-repeat" />
      <div className="relative z-10 grid min-h-full grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <BrandPanel />
        <div className="relative z-20 flex items-center justify-center px-3 pt-10 pb-6 sm:px-6 md:pt-12 lg:px-8">
          <div className="w-full max-w-[480px] animate-card-in">
            <div className="group relative w-full transition-transform duration-500 ease-out hover:-translate-y-2">
              <div className="absolute -top-[32px] left-4 z-0 cursor-default rounded-t-lg bg-brand-gold px-4 pt-2 pb-5 text-[12px] font-bold uppercase tracking-wider text-emerald-950 sm:px-5 sm:text-[13px] md:left-6 md:px-6">
                Operator Sign-In
              </div>

              <div className="relative z-10 flex flex-col gap-5 rounded-[20px] bg-zinc-50 p-5 shadow-2xl transition-shadow duration-500 ease-out group-hover:shadow-[0_40px_80px_-20px_rgba(0,0,0,0.3)] sm:p-6 md:gap-6 md:p-8">
                <div className="flex flex-col items-center gap-3 text-center md:gap-4">
                  <div className="flex items-center justify-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-green text-white transition-transform duration-500 ease-out group-hover:rotate-6 group-hover:scale-110">
                      <SproutMark size={22} />
                    </div>
                    <div className="text-left">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-brand-green">RBAC Admin Console</p>
                      <p className="text-xl font-bold leading-tight text-zinc-900">OpenAgriNet</p>
                    </div>
                  </div>
                  <div>
                    <h2 className="text-[20px] font-bold tracking-tight text-zinc-900 sm:text-[22px]">Welcome back</h2>
                    <p className="mt-1 text-sm text-zinc-500">Sign in with your RBAC operator account.</p>
                  </div>
                </div>

                {error && (
                  <div className="rounded-lg border border-danger-border bg-danger-wash px-3 py-2.5 text-sm text-red-700">{error}</div>
                )}

                <form onSubmit={onSubmit} className="flex flex-col gap-4">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="username" className="text-sm font-bold text-zinc-700">
                      Username
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" aria-hidden="true">
                          <circle cx="12" cy="8" r="4" />
                          <path d="M4 21a8 8 0 0116 0" />
                        </svg>
                      </span>
                      <input
                        id="username"
                        className={INPUT}
                        placeholder="Enter username"
                        autoComplete="username"
                        autoFocus
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="password" className="text-sm font-bold text-zinc-700">
                      Password
                    </label>
                    <div className="relative">
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-zinc-400">
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" aria-hidden="true">
                          <rect x="4" y="11" width="16" height="10" rx="2" />
                          <path d="M8 11V7a4 4 0 118 0v4" />
                        </svg>
                      </span>
                      <input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        className={`${INPUT} pr-10`}
                        placeholder="••••••••"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute inset-y-0 right-0 flex items-center pr-3 text-zinc-400 transition-colors hover:text-emerald-600"
                      >
                        <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
                          {showPassword ? (
                            <path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.5 5.2A9.8 9.8 0 0112 5c5 0 9 4 10 7a12 12 0 01-3.1 4.2M6.6 6.6C4.3 8 2.8 10 2 12c1 3 5 7 10 7 1.3 0 2.5-.2 3.6-.6" />
                          ) : (
                            <>
                              <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z" />
                              <circle cx="12" cy="12" r="3" />
                            </>
                          )}
                        </svg>
                      </button>
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="mt-1 inline-flex h-12 w-full items-center justify-center rounded-lg bg-brand-green text-base font-bold text-white transition-colors hover:bg-brand-green-dark disabled:opacity-60"
                  >
                    {loading ? "Signing in…" : "Sign In"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
