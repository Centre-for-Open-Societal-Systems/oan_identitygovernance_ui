"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useAlert } from "@/components/alerts";
import { Breadcrumb, Button, Card, FormRow, PageHeader } from "@/components/ui";
import { createRole } from "@/features/roles";

export default function CreateRolePage() {
  const params = useParams<{ realm: string; id: string }>();
  const realm = decodeURIComponent(params.realm);
  const clientId = decodeURIComponent(params.id);
  const router = useRouter();
  const alert = useAlert();
  const clientsHref = `/${encodeURIComponent(realm)}/clients`;
  const rolesHref = `${clientsHref}/${encodeURIComponent(clientId)}?tab=roles`;

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function save() {
    if (!name.trim()) {
      setError("Role name is required");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await createRole(realm, clientId, { name, description });
      alert("success", "Role created");
      router.push(rolesHref);
    } catch (e) {
      alert("error", `Could not create role: ${(e as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Create role"
        subtitle={`Created in ${clientId}'s admin API and as a Keycloak client role.`}
        breadcrumb={
          <Breadcrumb
            items={[
              { label: "Clients", href: clientsHref },
              { label: "Client details", href: rolesHref },
              { label: "Create role" },
            ]}
          />
        }
      />
      <Card className="p-4 sm:p-6">
        <div className="max-w-[900px] space-y-5">
          <FormRow label="Role name" required>
            <input
              className="kc-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Grievance Officer"
              autoFocus
            />
            {error && <p className="mt-1.5 text-xs font-medium text-danger">{error}</p>}
          </FormRow>
          <FormRow label="Description" alignTop>
            <textarea className="kc-input min-h-[88px] resize-y" value={description} onChange={(e) => setDescription(e.target.value)} />
          </FormRow>
        </div>
        <div className="mt-8 flex justify-end gap-2.5 border-t border-line-soft pt-4">
          <Link href={rolesHref}>
            <Button variant="outline">Cancel</Button>
          </Link>
          <Button onClick={save} disabled={saving}>
            {saving ? "Saving…" : "Save"}
          </Button>
        </div>
      </Card>
    </>
  );
}
