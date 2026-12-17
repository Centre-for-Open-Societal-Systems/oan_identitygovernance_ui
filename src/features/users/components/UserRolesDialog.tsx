"use client";

import { useCallback, useEffect, useState } from "react";
import { useAlert } from "@/components/alerts";
import { Button, TABLE } from "@/components/ui";
import { type Application, listApplications } from "@/features/applications";
import { type Role, listRoles } from "@/features/roles";
import { getUserRoles, grantRole, revokeRole } from "../api";
import type { User, UserClientRoles } from "../types";

const tag =
  "inline-flex items-center rounded-full border border-brand-border-soft bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand-green-bright";

/**
 * A user's clients and roles (GET /users/{id}/roles). A user can be assigned several clients and several roles in
 * each; Edit picks the clients and the roles in each and grants what is new (POST /users/{id}/roles/grant).
 * Taking a role away needs role revoke switched on; without it the roles the user already holds stay ticked and locked.
 */
export function UserRolesDialog({
  realm,
  user,
  canRevoke,
  onClose,
  onSaved,
}: {
  realm: string;
  user: User;
  canRevoke: boolean;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const alert = useAlert();
  const [data, setData] = useState<UserClientRoles[] | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  // Edit form: selected client id -> chosen role names.
  const [clients, setClients] = useState<Application[] | null>(null);
  const [roles, setRoles] = useState<Record<string, Role[] | "error">>({});
  const [picked, setPicked] = useState<Map<string, string[]>>(new Map());
  const [filter, setFilter] = useState("");

  const load = useCallback(() => getUserRoles(realm, user.id), [realm, user.id]);

  useEffect(() => {
    let cancelled = false;
    load()
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError((e as Error).message));
    return () => {
      cancelled = true;
    };
  }, [load]);

  useEffect(() => {
    if (!editing || clients) return;
    let cancelled = false;
    listApplications(realm)
      .then((list) => !cancelled && setClients(list.filter((a) => a.enabled)))
      .catch((e) => {
        if (cancelled) return;
        alert("error", (e as Error).message);
        setClients([]);
      });
    return () => {
      cancelled = true;
    };
  }, [editing, clients, realm, alert]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, busy]);

  /** Loads a client's roles once, the first time that client is selected. */
  function loadRoles(clientId: string) {
    if (roles[clientId] && roles[clientId] !== "error") return;
    listRoles(realm, clientId)
      .then((list) => setRoles((r) => ({ ...r, [clientId]: list })))
      .catch((e) => {
        alert("error", (e as Error).message);
        setRoles((r) => ({ ...r, [clientId]: "error" }));
      });
  }

  const held = (clientId: string) => data?.find((c) => c.clientId === clientId)?.roles ?? [];
  /** A role the user holds cannot be unticked while revoke is off. */
  const roleLocked = (clientId: string, name: string) => !canRevoke && held(clientId).includes(name);
  /** A client cannot be deselected while it holds a locked role. */
  const clientLocked = (clientId: string) => !canRevoke && held(clientId).length > 0;

  function startEdit() {
    const m = new Map<string, string[]>();
    for (const c of data ?? []) {
      m.set(c.clientId, [...c.roles]);
      loadRoles(c.clientId);
    }
    setPicked(m);
    setFilter("");
    setEditing(true);
  }

  function setClient(clientId: string, on: boolean) {
    setPicked((p) => {
      const n = new Map(p);
      if (on) n.set(clientId, []);
      else n.delete(clientId);
      return n;
    });
    if (on) loadRoles(clientId);
  }

  function setRole(clientId: string, name: string, on: boolean) {
    setPicked((p) => {
      const cur = p.get(clientId) ?? [];
      return new Map(p).set(clientId, on ? [...cur, name] : cur.filter((n) => n !== name));
    });
  }

  const missingRole = [...picked.values()].some((names) => names.length === 0);
  const rolesLoading = [...picked.keys()].some((id) => !roles[id]);

  async function save() {
    if (missingRole || rolesLoading) return;
    setBusy(true);
    try {
      const ids = new Set([...(data ?? []).map((c) => c.clientId), ...picked.keys()]);
      for (const clientId of ids) {
        const had = held(clientId);
        const want = picked.get(clientId) ?? [];
        if (canRevoke) {
          for (const name of had.filter((h) => !want.includes(h))) await revokeRole(realm, user.id, { client_id: clientId, name });
        }
        for (const name of want.filter((w) => !had.includes(w))) await grantRole(realm, user.id, { client_id: clientId, name });
      }
      setData(await load());
      setEditing(false);
      onSaved?.();
      alert("success", "User clients and roles updated");
    } catch (e) {
      alert("error", `Could not update roles: ${(e as Error).message}`);
      load().then(setData).catch(() => undefined);
    } finally {
      setBusy(false);
    }
  }

  const name = [user.firstName, user.lastName].filter(Boolean).join(" ");
  const q = filter.trim().toLowerCase();
  // Selected clients first, then the rest; the filter only narrows the unselected ones.
  const selectedClients = (clients ?? []).filter((c) => picked.has(c.clientId));
  // A client the user holds roles in but that is not in the enabled list still shows, so it is not lost.
  const missing = [...picked.keys()].filter((id) => !(clients ?? []).some((c) => c.clientId === id));
  const otherClients = (clients ?? []).filter((c) => !picked.has(c.clientId) && (!q || c.clientId.toLowerCase().includes(q)));

  const clientRow = (clientId: string) => {
    const on = picked.has(clientId);
    const list = roles[clientId];
    const chosen = picked.get(clientId) ?? [];
    // Roles the client lists, plus any the user holds that it no longer lists.
    const options = Array.isArray(list) ? [...list.map((r) => r.name), ...chosen.filter((n) => !list.some((r) => r.name === n))] : [];
    return (
      <div key={clientId} className={`border-b border-line-soft px-4 py-2.5 last:border-b-0 ${on ? "bg-brand-wash" : ""}`}>
        <div className="flex items-center gap-2.5">
          <label className={`flex min-w-0 flex-1 items-center gap-2.5 text-sm text-ink ${clientLocked(clientId) ? "cursor-not-allowed" : "cursor-pointer"}`}>
            <input
              type="checkbox"
              className="h-4 w-4 rounded accent-brand-green"
              checked={on}
              disabled={busy || clientLocked(clientId)}
              onChange={(e) => setClient(clientId, e.target.checked)}
            />
            <span className="truncate font-medium" title={clientId}>
              {clientId}
            </span>
          </label>
          {on && (
            <span className={`text-xs ${chosen.length ? "text-muted" : "font-semibold text-amber-700"}`}>
              {chosen.length ? `${chosen.length} role${chosen.length > 1 ? "s" : ""}` : "Pick at least one role"}
            </span>
          )}
        </div>
        {on && (
          <div className="ml-[26px] mt-2">
            {!list ? (
              <span className="block h-3.5 w-1/2 animate-pulse rounded bg-slate-200" />
            ) : list === "error" ? (
              <p className="text-xs text-danger">Could not load roles</p>
            ) : options.length === 0 ? (
              <p className="text-xs text-muted">This client has no roles.</p>
            ) : (
              <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
                {options.map((r) => {
                  const locked = roleLocked(clientId, r);
                  return (
                    <label
                      key={r}
                      className={`flex items-center gap-2 text-sm ${locked ? "cursor-not-allowed text-subtle" : "cursor-pointer text-ink"}`}
                      title={locked ? "Removing roles is turned off" : undefined}
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded accent-brand-green"
                        checked={chosen.includes(r)}
                        disabled={busy || locked}
                        onChange={(e) => setRole(clientId, r, e.target.checked)}
                      />
                      <span className="truncate">{r}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex animate-fade-in items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div role="dialog" aria-modal="true" className="flex max-h-[90vh] w-full max-w-[640px] animate-pop-in flex-col rounded-xl bg-white shadow-2xl">
        <div className="border-b border-line-soft px-6 py-4">
          <h2 className="text-lg font-semibold text-ink">{editing ? "Assign clients and roles" : "User assignments"}</h2>
          <p className="mt-1 text-sm text-ink-soft">
            <b className="text-ink">{user.username}</b>
            {name && ` · ${name}`}
            {user.email && ` · ${user.email}`}
          </p>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
          {error ? (
            <p className="py-8 text-center text-sm text-danger">{error}</p>
          ) : !data ? (
            <div className="space-y-3 py-2">
              {[0, 1, 2].map((i) => (
                <span key={i} className="block h-4 w-2/3 animate-pulse rounded bg-slate-200" />
              ))}
            </div>
          ) : !editing ? (
            data.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">This user has no direct client roles assigned (group roles are managed under Groups).</p>
            ) : (
              <div className="overflow-hidden rounded-lg border border-line">
                <table className="w-full border-collapse">
                  <thead>
                    <tr className={TABLE.head}>
                      <th className={TABLE.th}>Client</th>
                      <th className={TABLE.th}>Roles</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.map((c) => (
                      <tr key={c.clientId} className="border-b border-line-soft last:border-b-0">
                        <td className={`${TABLE.td} break-all font-semibold text-brand-green`}>{c.clientId}</td>
                        <td className={TABLE.td}>
                          <div className="flex flex-wrap gap-1.5">
                            {c.roles.map((r) => (
                              <span key={r} className={tag}>
                                {r}
                              </span>
                            ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm font-bold text-zinc-700">Clients</span>
                <span className="text-xs text-muted">{picked.size} selected · pick one or more roles in each</span>
              </div>
              {!canRevoke && (data ?? []).length > 0 && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  Removing roles is turned off, so roles this user already holds stay ticked. You can add roles and clients.
                </p>
              )}
              {!clients ? (
                <div className="space-y-3 rounded-lg border border-line p-4">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="block h-3.5 w-2/3 animate-pulse rounded bg-slate-200" />
                  ))}
                </div>
              ) : (
                <>
                  {(selectedClients.length > 0 || missing.length > 0) && (
                    <div className="rounded-lg border border-brand-border-soft">
                      {[...selectedClients.map((c) => c.clientId), ...missing].map(clientRow)}
                    </div>
                  )}
                  <input className="kc-input" placeholder="Search clients to add" value={filter} onChange={(e) => setFilter(e.target.value)} />
                  <div className="max-h-64 overflow-y-auto rounded-lg border border-line">
                    {otherClients.length === 0 ? (
                      <p className="p-4 text-center text-sm text-muted">{q ? "No clients match." : "All clients are selected."}</p>
                    ) : (
                      otherClients.map((c) => clientRow(c.clientId))
                    )}
                  </div>
                </>
              )}
            </>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-line-soft px-6 py-4">
          {editing ? (
            <>
              <Button variant="outline" onClick={() => setEditing(false)} disabled={busy}>
                Cancel
              </Button>
              <Button
                onClick={save}
                disabled={busy || missingRole || rolesLoading}
                title={missingRole ? "Pick at least one role in each selected client" : undefined}
              >
                {busy ? "Saving..." : "Save"}
              </Button>
            </>
          ) : (
            <>
              <Button variant="outline" onClick={onClose}>
                Close
              </Button>
              {data && !error && <Button onClick={startEdit}>Edit</Button>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
