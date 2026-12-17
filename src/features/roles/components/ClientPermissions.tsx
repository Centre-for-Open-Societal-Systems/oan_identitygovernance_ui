"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAlert } from "@/components/alerts";
import { Button, Checkbox, SelectChevron, TABLE } from "@/components/ui";
import { mapLimit } from "@/lib/async";
import { type PermissionCatalogue, type Role, getPermissionCatalogue, getRolePermissions, listRoles, setRolePermissions } from "../api";
import {
  ACTIONS,
  MODULES,
  type Module,
  PORTAL_ROLE_LABELS,
  type PermissionMap,
  actionLabel,
  modulesFor,
  portalRoleFor,
  sortActions,
} from "../permissions";

/** Access a resource gets when it is first assigned to a role, where it is defined. */
const DEFAULT_ACCESS: string[] = ["read", "view"];

type Loaded = { role: string; perms: PermissionMap };

/**
 * Roles are created on the client (Roles tab); here a role is picked, the resources it gets are assigned,
 * and the actions are set against each one. Read from and saved to the application's admin API through
 * GET/POST /applications/{realm}/{client_id}/roles/{role}/permissions as [{ resource, action }].
 * A registry defines its permissions in IAM: only those are offered and none can be created here. An application
 * with no such list (a service) offers every resource and the fixed set of ACTIONS.
 */
export function ClientPermissions({ realm, clientId }: { realm: string; clientId: string }) {
  const alert = useAlert();
  const [roles, setRoles] = useState<Role[] | null>(null);
  const [selected, setSelected] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [edits, setEdits] = useState<{ role: string; perms: PermissionMap } | null>(null);
  const [saving, setSaving] = useState(false);
  const [newResource, setNewResource] = useState("");
  const [catalogue, setCatalogue] = useState<string[] | null>(null);
  // resource -> actions IAM defines; null when the application has no such list, undefined while loading.
  const [catalogueOf, setCatalogueOf] = useState<PermissionCatalogue | undefined>(undefined);
  const defined = catalogueOf?.defined;

  useEffect(() => {
    let cancelled = false;
    getPermissionCatalogue(realm, clientId)
      .then((c) => !cancelled && setCatalogueOf(c))
      .catch((e) => {
        if (cancelled) return;
        alert("error", `Could not load the permissions: ${(e as Error).message}`);
        setCatalogueOf({ defined: null, actions: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [realm, clientId, alert]);

  useEffect(() => {
    let cancelled = false;
    listRoles(realm, clientId)
      .then((list) => !cancelled && setRoles(list))
      .catch((e) => {
        if (cancelled) return;
        alert("error", (e as Error).message);
        setRoles([]);
      });
    return () => {
      cancelled = true;
    };
  }, [realm, clientId, alert]);

  // The client's resource catalogue: every resource any of its roles holds, read from the API.
  useEffect(() => {
    if (!roles || catalogueOf === undefined) return;
    if (defined) return;
    let cancelled = false;
    mapLimit(roles, 4, (r) => getRolePermissions(realm, clientId, r.name).catch(() => ({}) as PermissionMap)).then((maps) => {
      if (cancelled) return;
      setCatalogue([...new Set(maps.flatMap((m) => Object.keys(m)))].sort((a, b) => a.localeCompare(b)));
    });
    return () => {
      cancelled = true;
    };
  }, [realm, clientId, roles, catalogueOf, defined]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    getRolePermissions(realm, clientId, selected)
      .then((perms) => !cancelled && setLoaded({ role: selected, perms }))
      .catch((e) => {
        if (cancelled) return;
        alert("error", `Could not load permissions: ${(e as Error).message}`);
        setLoaded({ role: selected, perms: {} });
      });
    return () => {
      cancelled = true;
    };
  }, [realm, clientId, selected, alert]);

  const base = selected && loaded?.role === selected ? loaded.perms : null;
  const resources = defined ? Object.keys(defined).sort((a, b) => a.localeCompare(b)) : catalogue;
  const loading = !!selected && (base === null || resources === null || catalogueOf === undefined);
  const perms = edits?.role === selected ? edits.perms : base ?? {};
  const dirty = !!base && JSON.stringify(normalize(perms)) !== JSON.stringify(normalize(base));

  // Resources come from the API: everything the client's roles hold, plus any the operator adds here.
  // Only when no role of the client holds any permission yet is the DA portal's page list offered as a starter.
  const starter = !defined && resources !== null && resources.length === 0;
  // The actions a resource can be given: only what IAM defines for it, else the fixed set.
  const serviceActions = catalogueOf?.actions.length ? catalogueOf.actions : ACTIONS;
  const actionsFor = (page: string): readonly string[] => (defined ? (defined[page] ?? []) : serviceActions);
  const noun = starter ? "pages" : "resources";
  const pages: Module[] = starter
    ? [
        ...MODULES,
        ...Object.keys(perms)
          .filter((k) => !MODULES.some((m) => m.key === k))
          .sort()
          .map((k) => ({ key: k, title: k, group: "Other", roles: [] })),
      ]
    : [...new Set([...(resources ?? []), ...Object.keys(perms)])]
        .sort((a, b) => a.localeCompare(b))
        .map((k) => ({ key: k, title: k, group: clientId, roles: [] }));
  const groups = [...new Set(pages.map((p) => p.group))];
  const assigned = pages.filter((p) => p.key in perms);
  const noAccess = assigned.filter((p) => perms[p.key].length === 0);

  const portalRole = starter && selected ? portalRoleFor(selected) : null;
  const defaults = portalRole ? modulesFor(selected) : [];

  const setPerms = (fn: (p: PermissionMap) => PermissionMap) => setEdits({ role: selected, perms: fn(perms) });
  const assign = (keys: string[], on: boolean) =>
    setPerms((p) => {
      const n = { ...p };
      for (const k of keys) {
        if (on) n[k] ??= DEFAULT_ACCESS.filter((a) => actionsFor(k).includes(a));
        else delete n[k];
      }
      return n;
    });
  const has = (page: string, a: string) => (perms[page] ?? []).includes(a);
  const toggle = (page: string, a: string, on: boolean) =>
    setPerms((p) => {
      const cur = (p[page] ?? []).filter((x) => x !== a);
      return { ...p, [page]: sortActions(on ? [...cur, a] : cur) };
    });
  // Actions this console does not know are kept as they are.
  const others = (page: string) => (perms[page] ?? []).filter((a) => !actionsFor(page).includes(a));
  const knownCount = (page: string) => (perms[page] ?? []).filter((a) => actionsFor(page).includes(a)).length;
  const setAll = (page: string, on: boolean) =>
    setPerms((p) => ({ ...p, [page]: sortActions([...(on ? actionsFor(page) : []), ...others(page)]) }));

  function addResource() {
    const key = newResource.trim();
    if (!key) return;
    assign([key], true);
    setNewResource("");
  }

  async function save() {
    if (!selected) return;
    if (noAccess.length) {
      alert("error", `Set access for: ${noAccess.map((p) => p.title).join(", ")}`);
      return;
    }
    setSaving(true);
    try {
      await setRolePermissions(realm, clientId, selected, perms);
      const fresh = await getRolePermissions(realm, clientId, selected);
      setLoaded({ role: selected, perms: fresh });
      setCatalogue((c) => [...new Set([...(c ?? []), ...Object.keys(fresh)])].sort((a, b) => a.localeCompare(b)));
      setEdits(null);
      alert("success", "Permissions saved");
    } catch (e) {
      alert("error", `Could not save permissions: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  const step = "flex items-center gap-2.5 text-sm font-bold text-ink";
  const stepNo = "flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-green text-xs font-bold text-white";

  return (
    <>
      <div className="grid grid-cols-1 gap-3 px-4 py-4 sm:grid-cols-2 lg:max-w-3xl">
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-zinc-700">Client</span>
          <input className="kc-input cursor-not-allowed bg-surface text-muted" value={clientId} readOnly />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-bold text-zinc-700">Role</span>
          <div className="relative">
            <select
              className="kc-input cursor-pointer appearance-none pr-9"
              value={selected}
              disabled={!roles || roles.length === 0}
              onChange={(e) => {
                if (dirty && !window.confirm("Discard unsaved changes for this role?")) return;
                setEdits(null);
                setSelected(e.target.value);
              }}
            >
              <option value="">{!roles ? "Loading roles..." : roles.length ? "Select a role..." : "No roles yet"}</option>
              {(roles ?? []).map((r) => (
                <option key={r.name} value={r.name}>
                  {r.name}
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>
        </label>
      </div>

      {roles && roles.length === 0 ? (
        <div className="border-t border-line-soft px-4 py-12 text-center text-sm text-muted">
          This client has no roles yet.{" "}
          <Link href="?tab=roles" className={TABLE.link}>
            Create roles
          </Link>{" "}
          first, then assign resources and access to each role here.
        </div>
      ) : !selected ? (
        <div className="border-t border-line-soft px-4 py-12 text-center text-sm text-muted">
          Select a role to assign its resources and set access on each one.
        </div>
      ) : loading ? (
        <div className="space-y-3 border-t border-line-soft px-4 py-6">
          {[0, 1, 2].map((i) => (
            <span key={i} className="block h-4 w-2/3 animate-pulse rounded bg-slate-200" />
          ))}
        </div>
      ) : (
        <>
          {/* Step 1: which resources the role gets */}
          <section className="border-t border-line-soft px-4 py-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className={step}>
                  <span className={stepNo}>1</span> Assign {noun}
                </h3>
                <p className="ml-[34px] mt-0.5 text-xs text-muted">
                  {assigned.length} of {pages.length} {noun} assigned to <b className="text-ink">{selected}</b>.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {!defined && (
                  <>
                    <input
                      className="kc-input h-8 w-48 text-[13px]"
                      placeholder="New resource name"
                      aria-label="Add a resource no role holds yet"
                      value={newResource}
                      onChange={(e) => setNewResource(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addResource()}
                    />
                    <Button variant="outline" className="h-8 px-3 text-[13px]" onClick={addResource} disabled={!newResource.trim()}>
                      Add
                    </Button>
                  </>
                )}
                {portalRole && defaults.length > 0 && (
                  <Button
                    variant="brandOutline"
                    className="h-8 px-3 text-[13px]"
                    onClick={() => assign(defaults.map((m) => m.key), true)}
                    title={`Assign the pages a ${PORTAL_ROLE_LABELS[portalRole]} sees in the DA portal`}
                  >
                    Use {PORTAL_ROLE_LABELS[portalRole]} pages
                  </Button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {groups.map((g) => {
                const list = pages.filter((p) => p.group === g);
                const count = list.filter((p) => p.key in perms).length;
                return (
                  <div key={g} className={`rounded-lg border border-line ${groups.length === 1 ? "sm:col-span-2 xl:col-span-3" : ""}`}>
                    <div className="flex items-center justify-between gap-2 border-b border-line-soft bg-surface-alt px-3 py-2">
                      <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{g}</span>
                      <Checkbox
                        label={`${count}/${list.length}`}
                        checked={count === list.length}
                        onChange={(v) => assign(list.map((p) => p.key), v)}
                      />
                    </div>
                    <div className={list.length > 8 ? "grid grid-cols-1 gap-2 px-3 py-2.5 sm:grid-cols-2 xl:grid-cols-3" : "space-y-2 px-3 py-2.5"}>
                      {list.map((p) => (
                        <Checkbox key={p.key} label={p.title} checked={p.key in perms} onChange={(v) => assign([p.key], v)} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Step 2: access against each assigned resource */}
          <section className="border-t border-line-soft">
            <div className="px-4 py-4">
              <h3 className={step}>
                <span className={stepNo}>2</span> Set access
              </h3>
              <p className="ml-[34px] mt-0.5 text-xs text-muted">What {selected} can do on each assigned {starter ? "page" : "resource"}.</p>
            </div>
            {assigned.length === 0 ? (
              <p className="px-4 pb-8 text-center text-sm text-muted">Assign at least one {starter ? "page" : "resource"} above to set its access.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse">
                  <thead>
                    <tr className={TABLE.head}>
                      <th className={`${TABLE.th} w-56`}>{starter ? "Page" : "Resource"}</th>
                      <th className={TABLE.th}>Access</th>
                    </tr>
                  </thead>
                  <tbody>
                    {assigned.map((p) => {
                      const count = perms[p.key].length;
                      const extra = others(p.key);
                      return (
                        <tr key={p.key} className={`border-b border-line-soft align-top ${count === 0 ? "bg-amber-50" : ""}`}>
                          <td className="px-4 py-4">
                            <div className="text-sm font-semibold text-ink">{p.title}</div>
                            <div className="text-[11px] text-muted">{p.group}</div>
                            <div className="mt-2">
                              <Checkbox label="Select all" checked={knownCount(p.key) === actionsFor(p.key).length} onChange={(v) => setAll(p.key, v)} />
                            </div>
                            {count === 0 && <p className="mt-1.5 text-xs font-semibold text-amber-800">Pick at least one</p>}
                          </td>
                          <td className="px-4 py-4">
                            <div className="grid grid-cols-3 gap-x-6 gap-y-3 lg:grid-cols-4">
                              {actionsFor(p.key).map((a) => (
                                <Checkbox key={a} label={defined ? a : actionLabel(a)} checked={has(p.key, a)} onChange={(v) => toggle(p.key, a, v)} />
                              ))}
                              {extra.map((a) => (
                                <Checkbox key={a} label={a} checked onChange={(v) => toggle(p.key, a, v)} />
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <div className="flex flex-wrap gap-2.5 border-t border-line-soft px-4 py-4">
            <Button onClick={save} disabled={!dirty || saving}>
              {saving ? "Saving..." : "Save"}
            </Button>
            <Button variant="brandOutline" onClick={() => setEdits(null)} disabled={!dirty || saving}>
              Revert
            </Button>
          </div>
        </>
      )}
    </>
  );
}

/** Stable form of a permission map for change detection: resources sorted, actions in canonical order. */
function normalize(p: PermissionMap) {
  return Object.keys(p)
    .sort()
    .map((k) => [k, sortActions(p[k])]);
}
