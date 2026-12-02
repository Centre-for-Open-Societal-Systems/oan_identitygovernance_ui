"use client";

import { useEffect, useState } from "react";
import { useAlert } from "@/components/alerts";
import { Button, SelectChevron } from "@/components/ui";
import { type Application, listApplications } from "@/features/applications";
import { type Role, listRoles } from "@/features/roles";
import { getUserRoles, grantRole } from "../api";
import type { User } from "../types";

/**
 * Adds one or more roles in the chosen client to every selected user (POST /users/{id}/roles/grant per role).
 * A user can hold several roles in a client; roles they already hold are kept.
 */
export function AssignRolesDialog({
  realm,
  users,
  onClose,
  onDone,
}: {
  realm: string;
  users: User[];
  onClose: () => void;
  onDone: () => void;
}) {
  const alert = useAlert();
  const [clients, setClients] = useState<Application[] | null>(null);
  const [clientId, setClientId] = useState("");
  const [roles, setRoles] = useState<{ client: string; list: Role[] } | null>(null);
  const [picked, setPicked] = useState<{ client: string; names: string[] }>({ client: "", names: [] });
  const [filter, setFilter] = useState("");
  const [busy, setBusy] = useState(false);
  // For a single user, the roles they already hold (shown as assigned, as Keycloak's Assign role dialog does).
  const single = users.length === 1 ? users[0] : null;
  const [held, setHeld] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!single) return;
    let cancelled = false;
    getUserRoles(realm, single.id)
      .then((groups) => !cancelled && setHeld(Object.fromEntries(groups.map((g) => [g.clientId, g.roles]))))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [realm, single]);

  useEffect(() => {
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
  }, [realm, alert]);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    listRoles(realm, clientId)
      .then((list) => !cancelled && setRoles({ client: clientId, list }))
      .catch((e) => {
        if (cancelled) return;
        alert("error", (e as Error).message);
        setRoles({ client: clientId, list: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [realm, clientId, alert]);

  const roleList = roles?.client === clientId ? roles.list : null;
  const chosen = picked.client === clientId ? picked.names : [];
  const shown = (roleList ?? []).filter((r) => r.name.toLowerCase().includes(filter.trim().toLowerCase()));
  const toggleRole = (name: string, on: boolean) =>
    setPicked({ client: clientId, names: on ? [...chosen, name] : chosen.filter((n) => n !== name) });

  async function assign() {
    if (chosen.length === 0) return;
    setBusy(true);
    const failed: string[] = [];
    for (const u of users) {
      try {
        const had = (await getUserRoles(realm, u.id)).find((g) => g.clientId === clientId)?.roles ?? [];
        for (const name of chosen) if (!had.includes(name)) await grantRole(realm, u.id, { client_id: clientId, name });
      } catch (e) {
        failed.push(`${u.username} (${(e as Error).message})`);
      }
    }
    setBusy(false);
    const ok = users.length - failed.length;
    const what = chosen.length === 1 ? chosen[0] : `${chosen.length} roles`;
    if (ok) alert("success", `Assigned ${what} to ${ok} user${ok > 1 ? "s" : ""}`);
    if (failed.length) alert("error", `Could not assign roles to: ${failed.join(", ")}`);
    if (!failed.length) onDone();
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex animate-fade-in items-center justify-center bg-ink/40 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}
    >
      <div role="dialog" aria-modal="true" className="flex max-h-[90vh] w-full max-w-[560px] animate-pop-in flex-col rounded-xl bg-white shadow-2xl">
        <div className="border-b border-line-soft px-6 py-4">
          <h2 className="text-lg font-semibold text-ink">Assign role</h2>
          <p className="mt-1 text-sm text-ink-soft">
            To {users.length === 1 ? <b>{users[0].username}</b> : <b>{users.length} users</b>}
          </p>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4">
          <label className="block">
            <span className="mb-1.5 block text-sm font-bold text-zinc-700">Client</span>
            <div className="relative">
              <select
                className="kc-input cursor-pointer appearance-none pr-9"
                value={clientId}
                disabled={!clients}
                onChange={(e) => {
                  setClientId(e.target.value);
                  setFilter("");
                }}
              >
                <option value="">{clients ? "Select a client..." : "Loading clients..."}</option>
                {(clients ?? []).map((c) => (
                  <option key={c.clientId} value={c.clientId}>
                    {c.clientId}
                  </option>
                ))}
              </select>
              <SelectChevron />
            </div>
          </label>

          {clientId && (
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <span className="text-sm font-bold text-zinc-700">Roles in {clientId}</span>
                <span className="text-xs text-muted">{chosen.length ? `${chosen.length} selected` : "Select one or more"}</span>
              </div>
              {roleList && roleList.length > 6 && (
                <input className="kc-input mb-2" placeholder="Filter roles" value={filter} onChange={(e) => setFilter(e.target.value)} />
              )}
              <div className="max-h-64 overflow-y-auto rounded-lg border border-line">
                {!roleList ? (
                  <div className="space-y-3 p-4">
                    {[0, 1, 2].map((i) => (
                      <span key={i} className="block h-3.5 w-2/3 animate-pulse rounded bg-slate-200" />
                    ))}
                  </div>
                ) : roleList.length === 0 ? (
                  <p className="p-4 text-center text-sm text-muted">This client has no roles.</p>
                ) : shown.length === 0 ? (
                  <p className="p-4 text-center text-sm text-muted">No roles match.</p>
                ) : (
                  shown.map((r) => {
                    const assigned = !!held[clientId]?.includes(r.name);
                    return (
                    <div key={r.name} className="border-b border-line-soft px-4 py-2.5 last:border-b-0">
                      <label className={`flex items-center gap-2.5 text-sm ${assigned ? "cursor-not-allowed text-subtle" : "cursor-pointer text-ink"}`}>
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded accent-brand-green"
                          checked={assigned || chosen.includes(r.name)}
                          disabled={assigned}
                          onChange={(e) => toggleRole(r.name, e.target.checked)}
                        />
                        {r.name}
                        {assigned && <span className="ml-auto text-[11px] font-semibold text-muted">Assigned</span>}
                      </label>
                      {r.description && <p className="ml-[26px] mt-0.5 text-xs text-muted">{r.description}</p>}
                    </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {chosen.length > 0 && (
          <p className="mx-6 mb-3 rounded-lg border border-brand-border-soft bg-brand-wash px-3 py-2 text-xs text-ink-soft">
            {chosen.join(", ")} {chosen.length === 1 ? "is" : "are"} added in {clientId}. Roles these users already hold there are kept.
          </p>
        )}
        <div className="flex justify-end gap-3 border-t border-line-soft px-6 py-4">
          <Button variant="outline" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={assign} disabled={busy || chosen.length === 0}>
            {busy ? "Assigning..." : "Assign"}
          </Button>
        </div>
      </div>
    </div>
  );
}
