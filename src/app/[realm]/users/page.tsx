"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useAlert } from "@/components/alerts";
import { PlusIcon } from "@/components/icons";
import { useSession } from "@/components/session";
import { BoolPill, Button, Card, ConfirmDialog, KebabMenu, PageHeader, Pagination, RefreshButton, SearchBox, SelectChevron, TABLE } from "@/components/ui";
import { type Application, listApplications } from "@/features/applications";
import { type Role, listRoles } from "@/features/roles";
import { type User, type UserClientRoles, getUserRoles, listUsers, setUserEnabled } from "@/features/users";
import { AssignRolesDialog } from "@/features/users/components/AssignRolesDialog";
import { UserGroupsDialog } from "@/features/groups/components/UserGroupsDialog";
import { UserRolesDialog } from "@/features/users/components/UserRolesDialog";
import { mapLimit } from "@/lib/async";

const tag =
  "inline-flex items-center rounded-full border border-brand-border-soft bg-brand-tint px-2 py-0.5 text-[11px] font-semibold text-brand-green-bright";

/** Roles per user id: undefined while loading, null when they could not be loaded. */
type RoleCache = Record<string, UserClientRoles[] | null>;

export default function UsersPage() {
  const realm = decodeURIComponent(useParams<{ realm: string }>().realm);
  const alert = useAlert();
  const { features } = useSession();
  const usersHref = `/${encodeURIComponent(realm)}/users`;

  const [search, setSearch] = useState("");
  const [first, setFirst] = useState(0);
  const [max, setMax] = useState(10);
  const [reload, setReload] = useState(0);
  // GET /users/list?search= returns every match; filters and paging happen here.
  const [list, setList] = useState<{ key: string; users: User[] }>({ key: "", users: [] });
  const [roleCache, setRoleCache] = useState<{ key: string; byId: RoleCache }>({ key: "", byId: {} });
  // Selected users by id; kept across pages and searches until roles are assigned or the selection is cleared.
  const [selected, setSelected] = useState<Map<string, User>>(new Map());
  const [assigning, setAssigning] = useState(false);
  const [viewing, setViewing] = useState<User | null>(null);
  const [groupsOf, setGroupsOf] = useState<User | null>(null);
  const [toDisable, setToDisable] = useState<User | null>(null);

  // Filters
  const [clients, setClients] = useState<Application[]>([]);
  const [filterClient, setFilterClient] = useState("");
  const [clientRoles, setClientRoles] = useState<{ client: string; list: Role[] } | null>(null);
  const [filterRole, setFilterRole] = useState("");

  const listKey = `${realm}|${search}|${reload}`;
  const byId = roleCache.key === listKey ? roleCache.byId : {};
  const users = list.key === listKey ? list.users : [];
  const roleOptions = clientRoles?.client === filterClient ? clientRoles.list : [];
  const load = () => setReload((r) => r + 1);

  // A client filter needs every listed user's roles; otherwise only the visible page's.
  const filtering = !!filterClient;
  const holds = (u: User) => {
    const g = byId[u.id]?.find((c) => c.clientId === filterClient);
    return !!g && (!filterRole || g.roles.includes(filterRole));
  };
  const filtered = filtering ? users.filter(holds) : users;
  const rows = filtered.slice(first, first + max);
  const hasNext = filtered.length > first + max;
  const needRoles = (filtering ? users : rows).filter((u) => !(u.id in byId));
  const loading = list.key !== listKey || (filtering && needRoles.length > 0);
  const needKey = needRoles.map((u) => u.id).join(",");

  useEffect(() => {
    let cancelled = false;
    listApplications(realm)
      .then((all) => !cancelled && setClients(all))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [realm]);

  useEffect(() => {
    if (!filterClient) return;
    let cancelled = false;
    listRoles(realm, filterClient)
      .then((l) => !cancelled && setClientRoles({ client: filterClient, list: l }))
      .catch((e) => !cancelled && alert("error", (e as Error).message));
    return () => {
      cancelled = true;
    };
  }, [realm, filterClient, alert]);

  useEffect(() => {
    let cancelled = false;
    listUsers(realm, search)
      .then((all) => !cancelled && setList({ key: listKey, users: all }))
      .catch((e) => {
        if (cancelled) return;
        alert("error", (e as Error).message);
        setList({ key: listKey, users: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [listKey, realm, search, alert]);

  useEffect(() => {
    if (!needKey) return;
    let cancelled = false;
    const ids = needKey.split(",");
    mapLimit(ids, 6, async (id) => {
      try {
        return [id, await getUserRoles(realm, id)] as const;
      } catch {
        return [id, null] as const;
      }
    }).then((pairs) => {
      if (cancelled) return;
      setRoleCache((c) => ({ key: listKey, byId: { ...(c.key === listKey ? c.byId : {}), ...Object.fromEntries(pairs) } }));
    });
    return () => {
      cancelled = true;
    };
  }, [needKey, listKey, realm]);

  const pageSelected = rows.filter((u) => selected.has(u.id)).length;
  const allOnPage = rows.length > 0 && pageSelected === rows.length;
  const someOnPage = pageSelected > 0 && !allOnPage;

  function toggle(u: User, on: boolean) {
    setSelected((s) => {
      const n = new Map(s);
      if (on) n.set(u.id, u);
      else n.delete(u.id);
      return n;
    });
  }
  function toggleAll(on: boolean) {
    setSelected((s) => {
      const n = new Map(s);
      for (const u of rows) {
        if (on) n.set(u.id, u);
        else n.delete(u.id);
      }
      return n;
    });
  }

  async function changeEnabled(u: User, enabled: boolean) {
    setToDisable(null);
    try {
      await setUserEnabled(realm, u.id, enabled);
      alert("success", `${u.username} has been ${enabled ? "enabled" : "disabled"}`);
      load();
    } catch (e) {
      alert("error", `Could not ${enabled ? "enable" : "disable"} ${u.username}: ${(e as Error).message}`);
    }
  }

  const fullName = (u: User) => [u.firstName, u.lastName].filter(Boolean).join(" ");
  const selectCls = "kc-input h-10 cursor-pointer appearance-none pr-9 text-sm";

  return (
    <>
      <PageHeader
        title="Users"
        subtitle="Click a user to assign their clients and roles, or select users to give them roles in one client."
        actions={
          <>
            {features.userCreate && (
              <Link href={`${usersHref}/new`}>
                <Button variant="brandOutline">
                  <PlusIcon /> Create user
                </Button>
              </Link>
            )}
            <Button onClick={() => setAssigning(true)} disabled={selected.size === 0}>
              <PlusIcon /> Assign role{selected.size > 0 && ` (${selected.size})`}
            </Button>
          </>
        }
      />

      <Card>
        <div className="flex flex-col gap-2 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <SearchBox
              placeholder="Search user by username, email or name"
              onSearch={(q) => {
                setFirst(0);
                setSearch(q);
              }}
            />
            <div className="relative sm:w-48">
              <select
                aria-label="Filter by client"
                className={selectCls}
                value={filterClient}
                onChange={(e) => {
                  setFirst(0);
                  setFilterRole("");
                  setFilterClient(e.target.value);
                }}
              >
                <option value="">All clients</option>
                {clients.map((c) => (
                  <option key={c.clientId} value={c.clientId}>
                    {c.clientId}
                  </option>
                ))}
              </select>
              <SelectChevron />
            </div>
            <div className="relative sm:w-48">
              <select
                aria-label="Filter by role"
                className={selectCls}
                value={filterRole}
                disabled={!filterClient}
                onChange={(e) => {
                  setFirst(0);
                  setFilterRole(e.target.value);
                }}
              >
                <option value="">{filterClient ? "All roles" : "Select a client first"}</option>
                {roleOptions.map((r) => (
                  <option key={r.name} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>
              <SelectChevron />
            </div>
            {(filterClient || filterRole) && (
              <button
                type="button"
                className="text-sm font-semibold text-brand-green hover:underline"
                onClick={() => {
                  setFirst(0);
                  setFilterClient("");
                  setFilterRole("");
                }}
              >
                Clear filters
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            {selected.size > 0 && (
              <button type="button" className="text-sm font-semibold text-brand-green hover:underline" onClick={() => setSelected(new Map())}>
                Clear selection ({selected.size})
              </button>
            )}
            <RefreshButton onClick={load} />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[960px] border-collapse">
            <thead>
              <tr className={TABLE.head}>
                <th className="w-12 px-4 py-3">
                  <input
                    type="checkbox"
                    aria-label="Select all users on this page"
                    className="h-4 w-4 cursor-pointer rounded accent-brand-green align-middle"
                    checked={allOnPage}
                    ref={(el) => {
                      if (el) el.indeterminate = someOnPage;
                    }}
                    disabled={loading || rows.length === 0}
                    onChange={(e) => toggleAll(e.target.checked)}
                  />
                </th>
                <th className={TABLE.th}>Username</th>
                <th className={TABLE.th}>Email</th>
                <th className={TABLE.th}>Name</th>
                <th className={TABLE.th}>Clients / Role</th>
                <th className={TABLE.th}>Enabled</th>
                <th className={`${TABLE.th} text-right`}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                [0, 1, 2, 3].map((i) => (
                  <tr key={i} className="border-b border-line-soft">
                    {[0, 1, 2, 3, 4, 5, 6].map((j) => (
                      <td key={j} className="px-4 py-4">
                        <span className="block h-3.5 w-3/4 animate-pulse rounded bg-slate-200" />
                      </td>
                    ))}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-sm text-muted">
                    {search || filterClient ? "No users match your search or filters." : "No users in this realm."}
                  </td>
                </tr>
              ) : (
                rows.map((u) => {
                  const on = selected.has(u.id);
                  const groups = byId[u.id];
                  return (
                    <tr key={u.id} className={`${TABLE.row} ${on ? "bg-brand-wash" : ""}`}>
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${u.username}`}
                          className="h-4 w-4 cursor-pointer rounded accent-brand-green align-middle"
                          checked={on}
                          onChange={(e) => toggle(u, e.target.checked)}
                        />
                      </td>
                      <td className={TABLE.td}>
                        <button type="button" className={TABLE.link} onClick={() => setViewing(u)}>
                          {u.username}
                        </button>
                      </td>
                      <td className={`${TABLE.td} max-w-[220px] truncate`} title={u.email}>
                        {u.email || "—"}
                      </td>
                      <td className={TABLE.td}>{fullName(u) || "—"}</td>
                      <td className={`${TABLE.td} max-w-[320px]`}>
                        {groups === undefined ? (
                          <span className="block h-3.5 w-2/3 animate-pulse rounded bg-slate-200" />
                        ) : groups === null ? (
                          <span className="text-muted">Could not load</span>
                        ) : groups.length === 0 ? (
                          "—"
                        ) : (
                          <div className="space-y-1.5">
                            {groups.map((c) => (
                              <div key={c.clientId}>
                                <div className="text-xs font-semibold text-slate-500">{c.clientId}</div>
                                <div className="mt-0.5 flex flex-wrap gap-1">
                                  {c.roles.map((r) => (
                                    <span key={r} className={tag}>
                                      {r}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className={TABLE.td}>
                        <BoolPill value={u.enabled} />
                      </td>
                      <td className="px-4 py-2 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Button variant="brandOutline" className="h-8 px-3 text-[13px]" onClick={() => setViewing(u)}>
                            View
                          </Button>
                          <KebabMenu
                            items={[
                              { label: "Groups", onClick: () => setGroupsOf(u) },
                              u.enabled
                                ? { label: "Disable", onClick: () => setToDisable(u), danger: true }
                                : { label: "Enable", onClick: () => changeEnabled(u, true) },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          first={first}
          max={max}
          count={rows.length}
          hasNext={hasNext}
          onChange={(f, m) => {
            setFirst(f);
            setMax(m);
          }}
        />
      </Card>

      {viewing && (
        <UserRolesDialog
          realm={realm}
          user={viewing}
          canRevoke={features.roleRevoke}
          onClose={() => setViewing(null)}
          onSaved={load}
        />
      )}

      {groupsOf && <UserGroupsDialog realm={realm} user={groupsOf} onClose={() => setGroupsOf(null)} />}

      {assigning && (
        <AssignRolesDialog
          realm={realm}
          users={[...selected.values()]}
          onClose={() => setAssigning(false)}
          onDone={() => {
            setAssigning(false);
            setSelected(new Map());
            load();
          }}
        />
      )}

      {toDisable && (
        <ConfirmDialog
          title={`Disable ${toDisable.username}?`}
          message="A disabled user cannot sign in until they are enabled again."
          confirmLabel="Disable"
          onConfirm={() => changeEnabled(toDisable, false)}
          onCancel={() => setToDisable(null)}
        />
      )}
    </>
  );
}
