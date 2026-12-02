"use client";

import { FormRow } from "@/components/ui";

export type ApplicationForm = { clientId: string; description: string; adminApiUrl: string };

export const EMPTY_APPLICATION: ApplicationForm = { clientId: "", description: "", adminApiUrl: "" };

/** Problems with the general step, by field. */
export function generalErrors(f: ApplicationForm): Partial<Record<keyof ApplicationForm, string>> {
  if (!f.clientId.trim()) return { clientId: "Client ID is required" };
  if (/\s/.test(f.clientId.trim())) return { clientId: "Client ID cannot contain spaces" };
  return {};
}

/** Problems with the admin API step, by field. */
export function serviceErrors(f: ApplicationForm): Partial<Record<keyof ApplicationForm, string>> {
  const url = f.adminApiUrl.trim();
  if (!url) return { adminApiUrl: "Admin API URL is required" };
  try {
    const u = new URL(url);
    if (!/^https?:$/.test(u.protocol)) throw new Error();
  } catch {
    return { adminApiUrl: "Enter a full http(s) URL, e.g. https://grievance-service.example.com/v1/admin" };
  }
  return {};
}

const errorText = (text?: string) => (text ? <p className="mt-1.5 text-xs font-medium text-danger">{text}</p> : null);

type Props = {
  f: ApplicationForm;
  set: (patch: Partial<ApplicationForm>) => void;
  errors?: Partial<Record<keyof ApplicationForm, string>>;
  readOnly?: boolean;
};

export function GeneralFields({ f, set, errors = {}, readOnly }: Props) {
  return (
    <div className="space-y-6">
      <FormRow label="Client ID" required help="The Keycloak client ID of the application, e.g. 'grievance-service'.">
        <input
          className={readOnly ? "kc-input cursor-not-allowed bg-surface text-muted" : "kc-input"}
          value={f.clientId}
          readOnly={readOnly}
          onChange={(e) => set({ clientId: e.target.value })}
          autoFocus={!readOnly}
        />
        {errorText(errors.clientId)}
      </FormRow>
      <FormRow label="Description" help="What the application is." alignTop>
        <textarea
          className={readOnly ? "kc-input min-h-[72px] cursor-not-allowed resize-y bg-surface text-muted" : "kc-input min-h-[72px] resize-y"}
          value={f.description}
          readOnly={readOnly}
          onChange={(e) => set({ description: e.target.value })}
        />
      </FormRow>
    </div>
  );
}

export function ServiceFields({ f, set, errors = {}, readOnly }: Props) {
  return (
    <div className="space-y-6">
      <FormRow
        label="Admin API URL"
        required
        help="Root URL of the application's admin API. The RBAC service creates roles and keeps their permissions there."
      >
        <input
          className={readOnly ? "kc-input cursor-not-allowed bg-surface text-muted" : "kc-input"}
          value={f.adminApiUrl}
          readOnly={readOnly}
          placeholder="https://grievance-service.example.com/v1/admin"
          onChange={(e) => set({ adminApiUrl: e.target.value })}
        />
        {errorText(errors.adminApiUrl)}
      </FormRow>
    </div>
  );
}
