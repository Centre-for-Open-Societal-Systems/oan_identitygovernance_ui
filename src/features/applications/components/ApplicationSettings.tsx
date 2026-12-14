"use client";

import clsx from "clsx";
import { useState } from "react";
import { Card, FormRow } from "@/components/ui";
import type { Application } from "../types";
import { GeneralFields, ServiceFields } from "./ApplicationFields";

const SECTIONS = [
  { id: "general", label: "General settings" },
  { id: "admin-api", label: "URLs" },
  { id: "status", label: "Status" },
];

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <Card className="scroll-mt-4">
      <section id={id}>
        <div className="border-b border-line-soft px-4 py-3.5 sm:px-6">
          <h2 className="text-base font-semibold text-ink">{title}</h2>
        </div>
        <div className="p-4 sm:p-6">{children}</div>
      </section>
    </Card>
  );
}

/**
 * The application as the RBAC service holds it. The service has no update route, so the settings are read-only;
 * the client is disabled from the header.
 */
export function ApplicationSettings({ app }: { app: Application }) {
  const [active, setActive] = useState("general");
  const f = {
    clientId: app.clientId,
    description: app.description ?? "",
    adminApiUrl: app.adminApiUrl ?? "",
    backendUrl: app.backendUrl ?? "",
    frontendUrl: app.frontendUrl ?? "",
    kind: app.kind,
  };
  const noop = () => undefined;

  return (
    <div className="flex gap-6">
      <div className="min-w-0 flex-1 space-y-5">
        <Section id="general" title="General settings">
          <GeneralFields f={f} set={noop} readOnly />
        </Section>
        <Section id="admin-api" title="URLs">
          <ServiceFields f={f} set={noop} readOnly />
        </Section>
        <Section id="status" title="Status">
          <div className="space-y-6">
            <FormRow label="Realm">
              <input className="kc-input cursor-not-allowed bg-surface text-muted" value={app.realm ?? "—"} readOnly />
            </FormRow>
            <FormRow label="Enabled" help="Disabled applications can no longer be used to sign in.">
              <span className={clsx("text-sm font-semibold", app.enabled ? "text-brand-green" : "text-slate-500")}>
                {app.enabled ? "Enabled" : "Disabled"}
              </span>
            </FormRow>
          </div>
        </Section>
        <p className="px-1 text-xs text-muted">
          Settings are read-only: the RBAC service does not offer an update route for applications.
        </p>
      </div>
      <aside className="sticky top-0 hidden h-fit w-56 shrink-0 xl:block">
        <Card className="p-4">
          <p className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-muted">Jump to section</p>
          <ul className="space-y-1">
            {SECTIONS.map((s) => (
              <li key={s.id}>
                <a
                  href={`#${s.id}`}
                  onClick={() => setActive(s.id)}
                  className={clsx(
                    "block rounded-lg px-3 py-2 text-sm transition-colors",
                    active === s.id ? "bg-brand-wash font-semibold text-brand-green" : "text-ink-soft hover:bg-surface hover:text-ink",
                  )}
                >
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </Card>
      </aside>
    </div>
  );
}
