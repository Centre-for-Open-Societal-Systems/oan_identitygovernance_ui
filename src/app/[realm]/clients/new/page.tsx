"use client";

import Link from "next/link";
import clsx from "clsx";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useAlert } from "@/components/alerts";
import { Breadcrumb, Button, Card, PageHeader } from "@/components/ui";
import { createApplication } from "@/features/applications";
import {
  type ApplicationForm,
  EMPTY_APPLICATION,
  GeneralFields,
  ServiceFields,
  generalErrors,
  serviceErrors,
} from "@/features/applications/components/ApplicationFields";

const STEPS = [
  { label: "General settings", hint: "Client ID, kind and description" },
  { label: "URLs", hint: "Admin API, backend and frontend" },
];

/** POST /applications/create: registers the client with the RBAC service. */
export default function CreateClientPage() {
  const realm = decodeURIComponent(useParams<{ realm: string }>().realm);
  const router = useRouter();
  const alert = useAlert();
  const base = `/${encodeURIComponent(realm)}/clients`;

  const [step, setStep] = useState(0);
  const [form, setForm] = useState<ApplicationForm>(EMPTY_APPLICATION);
  const [errors, setErrors] = useState<Partial<Record<keyof ApplicationForm, string>>>({});
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<ApplicationForm>) => setForm((f) => ({ ...f, ...patch }));

  function next() {
    const e = generalErrors(form);
    setErrors(e);
    if (Object.keys(e).length === 0) setStep((s) => s + 1);
  }

  async function save() {
    const e = { ...generalErrors(form), ...serviceErrors(form) };
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      const clientId = form.clientId.trim();
      await createApplication({
        realm,
        client_id: clientId,
        description: form.description.trim(),
        admin_api_url: form.adminApiUrl.trim(),
        ...(form.backendUrl.trim() ? { backend_url: form.backendUrl.trim() } : {}),
        ...(form.frontendUrl.trim() ? { frontend_url: form.frontendUrl.trim() } : {}),
        kind: form.kind.trim(),
      });
      alert("success", "Client created successfully");
      router.push(`${base}/${encodeURIComponent(clientId)}`);
    } catch (err) {
      alert("error", `Could not create client: ${(err as Error).message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Create client"
        subtitle="Register an application with the RBAC service. You are granted OAN Administrator on it."
        breadcrumb={<Breadcrumb items={[{ label: "Clients", href: base }, { label: "Create client" }]} />}
      />

      <Card className="flex flex-col md:flex-row">
        <ol className="flex gap-4 overflow-x-auto border-b border-line-soft p-4 md:w-[280px] md:shrink-0 md:flex-col md:gap-2 md:border-b-0 md:border-r md:p-5">
          {STEPS.map((s, i) => {
            const done = i < step;
            const active = i === step;
            return (
              <li
                key={s.label}
                className={clsx("flex min-w-max items-center gap-3 rounded-lg px-3 py-2.5", active && "bg-brand-wash")}
              >
                <span
                  className={clsx(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-bold",
                    active ? "bg-brand-green text-white" : done ? "bg-brand-tint text-brand-green" : "bg-slate-100 text-muted",
                  )}
                >
                  {done ? "✓" : i + 1}
                </span>
                <span>
                  <span className={clsx("block text-sm font-semibold", active ? "text-brand-green" : done ? "text-ink" : "text-muted")}>
                    {s.label}
                  </span>
                  <span className="block text-xs text-subtle">{s.hint}</span>
                </span>
              </li>
            );
          })}
        </ol>

        <div className="flex min-h-[420px] min-w-0 flex-1 flex-col justify-between p-4 sm:p-6">
          <div className="max-w-[900px]">
            <h3 className="mb-5 text-lg font-semibold text-ink">{STEPS[step].label}</h3>
            {step === 0 && <GeneralFields f={form} set={set} errors={errors} />}
            {step === 1 && <ServiceFields f={form} set={set} errors={errors} />}
          </div>

          <div className="mt-8 flex items-center justify-end gap-2.5 border-t border-line-soft pt-4">
            <Link href={base} className="mr-auto">
              <Button variant="ghost">Cancel</Button>
            </Link>
            <Button variant="outline" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
            {step < STEPS.length - 1 ? (
              <Button onClick={next}>Next</Button>
            ) : (
              <Button onClick={save} disabled={saving}>
                {saving ? "Saving…" : "Save"}
              </Button>
            )}
          </div>
        </div>
      </Card>
    </>
  );
}
