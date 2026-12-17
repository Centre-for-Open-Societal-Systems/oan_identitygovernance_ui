"use client";

import { useCallback, useEffect, useState } from "react";
import clsx from "clsx";
import { useAlert } from "@/components/alerts";
import { Button, SelectChevron, TABLE, tabClass } from "@/components/ui";
import { type Application, listApplications } from "@/features/applications";
import { type Role, listRoles } from "@/features/roles";
import { type User, type UserClientRoles, listUsers } from "@/features/users";
import { addGroupMember, getGroupRoles, grantGroupRole, listGroupMembers, removeGroupMember, revokeGroupRole } from "../api";
import type { GroupRow } from "../types";
import { Modal } from "./Modal";

const tag =
  "inline-flex items-center gap-1 rounded-full border border-brand-border-soft bg-brand-tint px-2.5 py-0.5 text-xs font-semibold text-brand-green-bright";

/**
 * One group: the client roles it holds (GET /groups/{id}/roles) and its members (GET /groups/{id}/members). Members
 * inherit the group's roles, so adding a user here grants them every role listed.
 */
export function GroupDialog({ realm, group, onClose, onChanged }: { realm: string; group: GroupRow; onClose: () => void; onChanged?: () => void }) {
  const [tab, setTab] = useState<"roles" | "members">("roles");
  return (
    <Modal title={group.path} onClose={onClose} wide>
      <div className="-mx-6 -mt-4 flex border-b border-line-soft px-6">
        {(["roles", "members"] as const).map((t) => (
          <button key={t} type="button" className={clsx(tabClass(tab === t), "capitalize")} onClick={() => setTab(t)}>
            {t}
          </button>
        ))}
      </div>
      {tab === "roles" ? <RolesTab realm={realm} group={group} onChanged={onChanged} /> : <MembersTab realm={realm} group={group} onChanged={onChanged} />}
    </Modal>
  );
}

function RolesTab({ realm, group, onChanged }: { realm: string; group: GroupRow; onChanged?: () => void }) {
  const alert = useAlert();
  const [data, setData] = useState<UserClientRoles[] | null>(null);
  const [error, setError] = useState("");
  const [clients, setClients] = useState<Application[]>([]);
  const [clientId, setClientId] = useState("");
  const [loaded, setLoaded] = useState<{ client: string; list: Role[] } | null>(null);
  const [role, setRole] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    getGroupRoles(realm, group.id)
      .then(setData)
      .catch((e) => setError((e as Error).message));
  }, [realm, group.id]);

  useEffect(load, [load]);

  useEffect(() => {
    let cancelled = false;
    listApplications(realm)
      .then((list) => !cancelled && setClients(list.filter((a) => a.enabled)))
      .catch((e) => !cancelled && alert("error", (e as Error).message));
    return () => {
      cancelled = true;
    };
  }, [realm, alert]);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    listRoles(realm, clientId)
      .then((list) => !cancelled && setLoaded({ client: clientId, list }))
      .catch((e) => !cancelled && alert("error", (e as Error).message));
    return () => {
      cancelled = true;
    };
  }, [realm, clientId, alert]);

  const held = new Set((data ?? []).flatMap((c) => c.roles.map((r) => `${c.clientId}\u0000${r}`)));
  const roles = loaded?.client === clientId ? loaded.list : [];
  const options = roles.filter((r) => !held.has(`${clientId}\u0000${r.name}`));

  async function change(fn: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await fn();
      alert("success", done);
      setRole("");
      load();
      onChanged?.();
    } catch (e) {
      alert("error", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {error ? (
        <p className="py-6 text-center text-sm text-danger">{error}</p>
      ) : !data ? (
        <span className="block h-4 w-2/3 animate-pulse rounded bg-slate-200" />
      ) : data.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">This group holds no roles yet.</p>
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
                    <div className="flex flex-wrap gap-1">
                      {c.roles.map((r) => (
                        <span key={r} className={tag}>
                          {r}
                          <button
                            type="button"
                            aria-label={`Remove ${r}`}
                            title="Remove from the group"
                            disabled={busy}
                            className="text-brand-green-bright hover:text-danger disabled:opacity-50"
                            onClick={() => change(() => revokeGroupRole(realm, group.id, { client_id: c.clientId, name: r }), `${r} removed`)}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="rounded-lg border border-line p-4">
        <p className="mb-3 text-sm font-semibold text-ink">Give the group a role</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <select
              className="kc-input appearance-none pr-9"
              value={clientId}
              onChange={(e) => {
                setClientId(e.target.value);
                setRole("");
              }}
            >
              <option value="">Select a client</option>
              {clients.map((c) => (
                <option key={c.clientId} value={c.clientId}>
                  {c.clientId}
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>
          <div className="relative flex-1">
            <select className="kc-input appearance-none pr-9" value={role} disabled={!clientId} onChange={(e) => setRole(e.target.value)}>
              <option value="">{clientId ? (options.length ? "Select a role" : "No more roles") : "Select a client first"}</option>
              {options.map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>
          <Button disabled={busy || !role} onClick={() => change(() => grantGroupRole(realm, group.id, { client_id: clientId, name: role }), `${role} added`)}>
            Add
          </Button>
        </div>
      </div>
    </>
  );
}

function MembersTab({ realm, group, onChanged }: { realm: string; group: GroupRow; onChanged?: () => void }) {
  const alert = useAlert();
  const [members, setMembers] = useState<User[] | null>(null);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [found, setFound] = useState<User[]>([]);
  const [userId, setUserId] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    listGroupMembers(realm, group.id)
      .then(setMembers)
      .catch((e) => setError((e as Error).message));
  }, [realm, group.id]);

  useEffect(load, [load]);

  useEffect(() => {
    if (search.trim().length < 2) return;
    let cancelled = false;
    const t = setTimeout(() => {
      listUsers(realm, { search: search.trim() })
        .then((list) => !cancelled && setFound(list))
        .catch(() => !cancelled && setFound([]));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [realm, search]);

  const memberIds = new Set((members ?? []).map((m) => m.id));
  const options = search.trim().length < 2 ? [] : found.filter((u) => !memberIds.has(u.id));

  async function change(fn: () => Promise<void>, done: string) {
    setBusy(true);
    try {
      await fn();
      alert("success", done);
      setUserId("");
      load();
      onChanged?.();
    } catch (e) {
      alert("error", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {error ? (
        <p className="py-6 text-center text-sm text-danger">{error}</p>
      ) : !members ? (
        <span className="block h-4 w-2/3 animate-pulse rounded bg-slate-200" />
      ) : members.length === 0 ? (
        <p className="py-4 text-center text-sm text-muted">This group has no members.</p>
      ) : (
        <div className="overflow-hidden rounded-lg border border-line">
          <table className="w-full border-collapse">
            <tbody>
              {members.map((m) => (
                <tr key={m.id} className="border-b border-line-soft last:border-b-0">
                  <td className={`${TABLE.td} font-semibold`}>{m.username}</td>
                  <td className={`${TABLE.td} truncate`}>{m.email ?? "—"}</td>
                  <td className="px-4 py-2 text-right">
                    <Button variant="outline" className="h-8 px-3 text-[13px]" disabled={busy} onClick={() => change(() => removeGroupMember(realm, group.id, m.id), `${m.username} removed`)}>
                      Remove
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="rounded-lg border border-line p-4">
        <p className="mb-3 text-sm font-semibold text-ink">Add a user to the group</p>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input className="kc-input flex-1" placeholder="Search users by name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="relative flex-1">
            <select className="kc-input appearance-none pr-9" value={userId} disabled={options.length === 0} onChange={(e) => setUserId(e.target.value)}>
              <option value="">{search.trim().length < 2 ? "Type to search" : options.length ? "Select a user" : "No users found"}</option>
              {options.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.username}
                  {u.email ? ` (${u.email})` : ""}
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>
          <Button
            disabled={busy || !userId}
            onClick={() => change(() => addGroupMember(realm, group.id, userId), "User added. They now hold the group's roles.")}
          >
            Add
          </Button>
        </div>
      </div>
    </>
  );
}
