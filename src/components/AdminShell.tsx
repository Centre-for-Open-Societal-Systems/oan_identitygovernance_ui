"use client";

import Link from "next/link";
import clsx from "clsx";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { listRealms } from "@/features/realms/api";
import { AlertProvider } from "./alerts";
import { ClientsIcon, GroupsIcon, SproutMark, UsersIcon } from "./icons";
import { SessionProvider, useSession } from "./session";
import { Menu, SelectChevron } from "./ui";

const MANAGE = [
  { label: "Clients", segment: "clients", icon: ClientsIcon },
  { label: "Users", segment: "users", icon: UsersIcon },
  { label: "Groups", segment: "groups", icon: GroupsIcon },
];

function pageTitle(pathname: string) {
  if (/\/users$/.test(pathname)) return "Users";
  if (pathname.endsWith("/users/new")) return "Create user";
  if (pathname.endsWith("/roles/new")) return "Create role";
  if (pathname.endsWith("/clients/new")) return "Create client";
  if (/\/clients\/[^/]+$/.test(pathname)) return "Client details";
  return "Clients";
}

function roleLabel(roles: string[]) {
  if (roles.some((r) => r.startsWith("manage-") || r === "realm-admin")) return "RBAC Admin";
  if (roles.length > 0) return "Read-only";
  return "Operator";
}

function Header({ onToggle, navOpen }: { onToggle: () => void; navOpen: boolean }) {
  const { username, roles } = useSession();
  const pathname = usePathname();
  const label = roleLabel(roles);
  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }
  return (
    <header className="relative z-[60] flex h-16 items-center justify-between gap-3 bg-white px-3 shadow-md sm:px-4 md:px-6">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onToggle}
          aria-label={navOpen ? "Collapse sidebar" : "Expand sidebar"}
          className="flex h-10 w-10 shrink-0 flex-col items-center justify-center gap-[4.5px] rounded-lg text-ink transition-colors hover:bg-brand-green-bright hover:text-white"
        >
          <span className="block h-[2px] w-5 rounded-full bg-current" />
          <span className={clsx("block h-[2px] rounded-full bg-current transition-all", navOpen ? "w-5" : "w-3")} />
          <span className="block h-[2px] w-5 rounded-full bg-current" />
        </button>
        <h2 className="truncate text-[18px] font-bold tracking-tight text-ink md:text-[22px]">{pageTitle(pathname)}</h2>
      </div>
      <Menu
        items={[{ label: "Sign out", onClick: signOut, danger: true }]}
        trigger={() => (
          <button type="button" className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-3 transition-colors hover:bg-slate-100">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-gold text-[13px] font-bold uppercase text-brand-green-deep">
              {(username || "a").slice(0, 2)}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block text-sm font-semibold leading-tight text-ink">{username || "…"}</span>
              <span className="block text-xs text-muted">{label}</span>
            </span>
          </button>
        )}
      />
    </header>
  );
}

function Sidebar({ realm, open }: { realm: string; open: boolean }) {
  const pathname = usePathname();
  const router = useRouter();
  const { username, roles } = useSession();
  const label = roleLabel(roles);
  const [realms, setRealms] = useState<string[]>([realm]);

  useEffect(() => {
    // Realms the RBAC service manages; the current one stays listed even if the service leaves it out.
    listRealms()
      .then((list) => setRealms(list.includes(realm) ? list : [realm, ...list]))
      .catch(() => undefined);
  }, [realm]);

  return (
    <aside
      className={clsx(
        "flex h-full shrink-0 flex-col bg-brand-green-deep text-white shadow-xl transition-[width] duration-300 ease-in-out",
        open ? "w-[260px]" : "w-[72px]",
      )}
    >
      <div className={clsx("flex h-16 shrink-0 items-center gap-3.5 border-b border-sidebar-line", open ? "px-5" : "px-[18px]")}>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-green">
          <SproutMark />
        </div>
        {open && (
          <div className="flex min-w-0 flex-col whitespace-nowrap">
            <span className="text-[16px] font-semibold leading-tight tracking-wide">RBAC Admin</span>
            <span className="mt-1 text-[12px] tracking-wide text-sidebar-subtext">Ethiopia OpenAgriNet</span>
          </div>
        )}
      </div>

      <nav className="sidebar-scrollbar flex flex-1 flex-col gap-1 overflow-y-auto overflow-x-hidden px-3 py-3">
        {open && (
          <div className="mb-2 px-1">
            <p className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-sidebar-subtext">Realm</p>
            <div className="relative">
              <select
                value={realm}
                onChange={(e) => router.push(`/${encodeURIComponent(e.target.value)}/clients`)}
                className="h-10 w-full cursor-pointer appearance-none rounded-lg border border-sidebar-line bg-sidebar-hover pl-3 pr-9 text-sm font-semibold text-white outline-none focus:border-brand-gold"
                aria-label="Realm"
              >
                {realms.map((r) => (
                  <option key={r} value={r} className="text-ink">
                    {r}
                  </option>
                ))}
              </select>
              <SelectChevron />
            </div>
          </div>
        )}
        {open && <p className="mt-2 px-4 text-[11px] font-semibold uppercase tracking-wider text-sidebar-subtext">Manage</p>}
        {MANAGE.map((m) => {
          const href = `/${encodeURIComponent(realm)}/${m.segment}`;
          const active = pathname.startsWith(href);
          const Icon = m.icon;
          return (
            <Link
              key={m.segment}
              href={href}
              title={m.label}
              className={clsx(
                "flex h-11 items-center gap-3.5 rounded-lg text-[14.5px] transition-all duration-200",
                active ? "bg-brand-green-bright font-semibold text-white shadow-sm" : "font-medium text-sidebar-text hover:bg-sidebar-hover hover:text-white",
                open ? "px-4" : "justify-center",
              )}
            >
              <Icon />
              {open && m.label}
            </Link>
          );
        })}
      </nav>

      <div className={clsx("shrink-0 border-t border-sidebar-line py-3.5", open ? "px-5" : "px-[18px]")}>
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-gold text-[13px] font-bold uppercase text-brand-green-deep">
            {(username || "a").slice(0, 2)}
          </div>
          {open && (
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-white">{username || "…"}</p>
              <p className="truncate text-[11px] text-sidebar-subtext">{label} · {realm}</p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

export function AdminShell({ realm, children }: { realm: string; children: React.ReactNode }) {
  const [navOpen, setNavOpen] = useState(true);
  return (
    <SessionProvider>
      <AlertProvider>
        <div className="flex h-screen w-full bg-page">
          <Sidebar realm={realm} open={navOpen} />
          <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <Header navOpen={navOpen} onToggle={() => setNavOpen((o) => !o)} />
            <main className="green-scrollbar relative flex-1 overflow-y-auto p-3.5 sm:p-4 md:p-6 lg:px-8 lg:py-6">{children}</main>
          </div>
        </div>
      </AlertProvider>
    </SessionProvider>
  );
}
