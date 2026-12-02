"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAlert } from "@/components/alerts";
import { PlusIcon } from "@/components/icons";
import { useSession } from "@/components/session";
import { Breadcrumb, Button, Card, Checkbox, FormRow, PageHeader, SelectChevron, Toggle } from "@/components/ui";
import { type Application, listApplications } from "@/features/applications";
import { type Role, listRoles } from "@/features/roles";
import { createUser } from "@/features/users";

type Form = { username: string; email: string; firstName: string; lastName: string; sendInvite: boolean };
/** One client and the roles the user starts with in it. */
type RoleRow = { clientId: string; names: string[] };
type Errors = Partial<Record<keyof Form | "roles", string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(f: Form, rows: RoleRow[]): Errors {
  const e: Errors = {};
  if (!f.username.trim()) e.username = "Username is required";
  else if (/\s/.test(f.username.trim())) e.username = "Username cannot contain spaces";
  if (f.email.trim() && !EMAIL.test(f.email.trim())) e.email = "Enter a valid email address";
  if (f.sendInvite && !f.email.trim()) e.email = "An email address is needed to send the invite";
  if (rows.some((r) => !r.clientId || r.names.length === 0)) e.roles = "Pick a client and at least one role on every row, or remove the row";
  return e;
}

const err = (text?: string) => (text ? <p className="mt-1.5 text-xs font-medium text-danger">{text}</p> : null);

/** POST /users/create: onboards a user in the realm with their initial client roles. Shown when FEATURE_USER_CREATE is on. */
export default function CreateUserPage() {
  const realm = decodeURIComponent(useParams<{ realm: string }>().realm);
  const router = useRouter();
  const alert = useAlert();
  const { features, loaded } = useSession();
  const usersHref = `/${encodeURIComponent(realm)}/users`;

  const [form, setForm] = useState<Form>({ username: "", email: "", firstName: "", lastName: "", sendInvite: true });
  const [rows, setRows] = useState<RoleRow[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [clients, setClients] = useState<Application[] | null>(null);
  const [roles, setRoles] = useState<Record<string, Role[] | "error">>({});
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));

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

  function loadRoles(clientId: string) {
    if (!clientId || (roles[clientId] && roles[clientId] !== "error")) return;
    listRoles(realm, clientId)
      .then((list) => setRoles((r) => ({ ...r, [clientId]: list })))
      .catch((e) => {
        alert("error", (e as Error).message);
        setRoles((r) => ({ ...r, [clientId]: "error" }));
      });
  }

  const setRow = (i: number, patch: Partial<RoleRow>) => setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  async function save() {
    const e = validate(form, rows);
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      await createUser({
        realm,
        username: form.username.trim(),
        email: form.email.trim(),
        first_name: form.firstName.trim(),
        last_name: form.lastName.trim(),
        send_invite: form.sendInvite,
        roles: rows.flatMap((r) => r.names.map((name) => ({ client_id: r.clientId, name }))),
      });
      alert("success", `User ${form.username.trim()} created${form.sendInvite ? " and invited" : ""}`);
      router.push(usersHref);
    } catch (err) {
      alert("error", `Could not create user: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  const header = (
    <PageHeader
      title="Create user"
      subtitle="Onboard a user in this realm and give them their client roles."
      breadcrumb={<Breadcrumb items={[{ label: "Users", href: usersHref }, { label: "Create user" }]} />}
    />
  );

  if (loaded && !features.userCreate) {
    return (
      <>
        {header}
        <Card className="p-10 text-center text-sm text-muted">
          Creating users is turned off for this deployment.{" "}
          <Link href={usersHref} className="font-semibold text-brand-green hover:underline">
            Back to users
          </Link>
        </Card>
      </>
    );
  }

  const usedClients = new Set(rows.map((r) => r.clientId));

  return (
    <>
      {header}
      <Card className="p-4 sm:p-6">
        <div className="max-w-[900px] space-y-5">
          <FormRow label="Username" required>
            <input className="kc-input" value={form.username} onChange={(e) => set({ username: e.target.value })} placeholder="e.g. abebe.kebede" autoFocus />
            {err(errors.username)}
          </FormRow>
          <FormRow label="Email">
            <input className="kc-input" type="email" value={form.email} onChange={(e) => set({ email: e.target.value })} placeholder="name@example.com" />
            {err(errors.email)}
          </FormRow>
          <FormRow label="First name">
            <input className="kc-input" value={form.firstName} onChange={(e) => set({ firstName: e.target.value })} />
          </FormRow>
          <FormRow label="Last name">
            <input className="kc-input" value={form.lastName} onChange={(e) => set({ lastName: e.target.value })} />
          </FormRow>
          <FormRow label="Send invite" help="Email the user a link to set their password and sign in.">
            <Toggle checked={form.sendInvite} onChange={(v) => set({ sendInvite: v })} onLabel="Yes" offLabel="No" />
          </FormRow>
          <FormRow label="Roles" help="Client roles the user starts with. Pick a client, then one or more of its roles." alignTop>
            <div className="space-y-2">
              {rows.length === 0 && <p className="pt-2 text-sm text-muted">No roles yet. The user can be given roles later from the Users list.</p>}
              {rows.map((r, i) => {
                const list = roles[r.clientId];
                return (
                  <div key={i} className="rounded-lg border border-line p-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="relative flex-1">
                      <select
                        aria-label={`Client ${i + 1}`}
                        className="kc-input cursor-pointer appearance-none pr-9"
                        value={r.clientId}
                        disabled={!clients}
                        onChange={(e) => {
                          setRow(i, { clientId: e.target.value, names: [] });
                          loadRoles(e.target.value);
                        }}
                      >
                        <option value="">{clients ? "Select a client..." : "Loading clients..."}</option>
                        {(clients ?? [])
                          .filter((c) => c.clientId === r.clientId || !usedClients.has(c.clientId))
                          .map((c) => (
                            <option key={c.clientId} value={c.clientId}>
                              {c.clientId}
                            </option>
                          ))}
                      </select>
                      <SelectChevron />
                    </div>
                    <span className="text-xs text-muted sm:w-28 sm:text-right">
                      {r.clientId ? `${r.names.length} role${r.names.length === 1 ? "" : "s"} selected` : ""}
                    </span>
                    <Button variant="ghost" className="h-10 px-3" onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))} aria-label={`Remove client ${i + 1}`}>
                      Remove
                    </Button>
                  </div>
                  {r.clientId && (
                    <div className="mt-3">
                      {!list ? (
                        <span className="block h-3.5 w-1/2 animate-pulse rounded bg-slate-200" />
                      ) : list === "error" ? (
                        <p className="text-xs text-danger">Could not load roles</p>
                      ) : list.length === 0 ? (
                        <p className="text-xs text-muted">This client has no roles.</p>
                      ) : (
                        <div className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
                          {list.map((role) => (
                            <Checkbox
                              key={role.name}
                              label={role.name}
                              help={role.description || undefined}
                              checked={r.names.includes(role.name)}
                              onChange={(on) => setRow(i, { names: on ? [...r.names, role.name] : r.names.filter((n) => n !== role.name) })}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  </div>
                );
              })}
              <Button
                variant="brandOutline"
                className="h-9 px-3 text-[13px]"
                disabled={!!clients && usedClients.size >= clients.length}
                onClick={() => setRows((rs) => [...rs, { clientId: "", names: [] }])}
              >
                <PlusIcon /> Add client
              </Button>
              {err(errors.roles)}
            </div>
          </FormRow>
        </div>
        <div className="mt-8 flex justify-end gap-2.5 border-t border-line-soft pt-4">
          <Link href={usersHref}>
            <Button variant="outline">Cancel</Button>
          </Link>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Create user"}
          </Button>
        </div>
      </Card>
    </>
  );
}
