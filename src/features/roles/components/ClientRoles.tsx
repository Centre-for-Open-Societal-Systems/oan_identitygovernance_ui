"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAlert } from "@/components/alerts";
import { PlusIcon } from "@/components/icons";
import { BoolPill, Button, ConfirmDialog, KebabMenu, Pagination, RefreshButton, SearchBox, TABLE } from "@/components/ui";
import { type Role, deleteRole, listRoles } from "../api";

export function ClientRoles({ realm, clientId }: { realm: string; clientId: string }) {
  const alert = useAlert();
  const [search, setSearch] = useState("");
  const [first, setFirst] = useState(0);
  const [max, setMax] = useState(10);
  const [reload, setReload] = useState(0);
  // The roles list route returns every role; search and paging happen here.
  const [data, setData] = useState<{ key: string; all: Role[] }>({ key: "", all: [] });
  const [toDelete, setToDelete] = useState<Role | null>(null);

  const key = `${realm}|${clientId}|${reload}`;
  const loading = data.key !== key;
  const q = search.toLowerCase();
  const filtered = q ? data.all.filter((r) => r.name.toLowerCase().includes(q) || r.description?.toLowerCase().includes(q)) : data.all;
  const rows = filtered.slice(first, first + max);
  const hasNext = filtered.length > first + max;
  const load = () => setReload((r) => r + 1);

  useEffect(() => {
    let cancelled = false;
    listRoles(realm, clientId)
      .then((all) => !cancelled && setData({ key, all }))
      .catch((e) => {
        if (cancelled) return;
        alert("error", (e as Error).message);
        setData({ key, all: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [key, realm, clientId, alert]);

  async function confirmDelete() {
    if (!toDelete) return;
    try {
      await deleteRole(realm, clientId, toDelete.name);
      alert("success", "The role has been deleted");
      load();
    } catch (e) {
      alert("error", `Could not delete role: ${(e as Error).message}`);
    } finally {
      setToDelete(null);
    }
  }

  return (
    <>
      <div className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <SearchBox
          placeholder="Search role by name"
          onSearch={(v) => {
            setFirst(0);
            setSearch(v);
          }}
        />
        <div className="flex gap-2.5">
          <RefreshButton onClick={load} />
          <Link href={`/${encodeURIComponent(realm)}/clients/${encodeURIComponent(clientId)}/roles/new`}>
            <Button>
              <PlusIcon /> Create role
            </Button>
          </Link>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse">
          <thead>
            <tr className={TABLE.head}>
              <th className={TABLE.th}>Role name</th>
              <th className={TABLE.th}>Composite</th>
              <th className={TABLE.th}>Description</th>
              <th className="w-14" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [0, 1, 2, 3].map((i) => (
                <tr key={i} className="border-b border-line-soft">
                  {[0, 1, 2, 3].map((j) => (
                    <td key={j} className="px-4 py-4">
                      <span className="block h-3.5 w-3/4 animate-pulse rounded bg-slate-200" />
                    </td>
                  ))}
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-12 text-center text-sm text-muted">
                  {search ? "No roles match your search." : "This client has no roles yet."}
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.name} className={TABLE.row}>
                  <td className={TABLE.td}>
                    <span className="font-semibold text-brand-green">{r.name}</span>
                  </td>
                  <td className={TABLE.td}>{r.composite === undefined ? "—" : <BoolPill value={r.composite} />}</td>
                  <td className={TABLE.td}>{r.description || "—"}</td>
                  <td className="px-2 py-2 text-right">
                    <KebabMenu items={[{ label: "Delete", onClick: () => setToDelete(r), danger: true }]} />
                  </td>
                </tr>
              ))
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
      {toDelete && (
        <ConfirmDialog
          title="Delete role?"
          message={
            <>
              Are you sure you want to permanently delete <b>{toDelete.name}</b>? It is removed from the application and from
              Keycloak.
            </>
          }
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </>
  );
}
