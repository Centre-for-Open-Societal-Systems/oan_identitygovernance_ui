"use client";

import { FormRow, SelectChevron } from "@/components/ui";
import { DEFAULT_APPLICATION_KIND, KNOWN_APPLICATION_KINDS } from "../types";

export type ApplicationForm = {
  clientId: string;
  description: string;
  adminApiUrl: string;
  backendUrl: string;
  frontendUrl: string;
  kind: string;
};

export const EMPTY_APPLICATION: ApplicationForm = {
  clientId: "",
  description: "",
  adminApiUrl: "",
  backendUrl: "",
  frontendUrl: "",
  kind: DEFAULT_APPLICATION_KIND,
};

const isHttpUrl = (value: string) => {
  try {
    return /^https?:$/.test(new URL(value).protocol);
  } catch {
    return false;
  }
};

/** Problems with the general step, by field. */
export function generalErrors(f: ApplicationForm): Partial<Record<keyof ApplicationForm, string>> {
  if (!f.clientId.trim()) return { clientId: "Client ID is required" };
  if (/\s/.test(f.clientId.trim())) return { clientId: "Client ID cannot contain spaces" };
  if (!f.kind.trim()) return { kind: "Kind is required" };
  if (!(KNOWN_APPLICATION_KINDS as readonly string[]).includes(f.kind.trim())) {
    return { kind: `Kind must be one of: ${KNOWN_APPLICATION_KINDS.join(", ")}` };
  }
  return {};
}

/** Problems with the URLs step, by field. Backend and frontend URL are optional. */
export function serviceErrors(f: ApplicationForm): Partial<Record<keyof ApplicationForm, string>> {
  const errors: Partial<Record<keyof ApplicationForm, string>> = {};
  const admin = f.adminApiUrl.trim();
  if (!admin) errors.adminApiUrl = "Admin API URL is required";
  else if (!isHttpUrl(admin)) errors.adminApiUrl = "Enter a full http(s) URL, e.g. https://grievance-service.example.com/v1/admin";
  if (f.backendUrl.trim() && !isHttpUrl(f.backendUrl.trim())) errors.backendUrl = "Enter a full http(s) URL, e.g. https://grievance-service.example.com";
  if (f.frontendUrl.trim() && !isHttpUrl(f.frontendUrl.trim())) errors.frontendUrl = "Enter a full http(s) URL, e.g. https://grievance.example.com";
  return errors;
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
      <FormRow label="Kind" required help="What sort of application this is ('service' or 'registry'). The client list can be filtered by it.">
        {readOnly ? (
          <input className="kc-input cursor-not-allowed bg-surface text-muted" value={f.kind} readOnly />
        ) : (
          <div className="relative">
            <select
              className="kc-input cursor-pointer appearance-none pr-9"
              value={f.kind}
              onChange={(e) => set({ kind: e.target.value })}
            >
              {KNOWN_APPLICATION_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
            <SelectChevron />
          </div>
        )}
        {errorText(errors.kind)}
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
      <FormRow label="Backend URL" help="Where the application's backend runs. Kept as information on the Keycloak client; the RBAC service does not call it.">
        <input
          className={readOnly ? "kc-input cursor-not-allowed bg-surface text-muted" : "kc-input"}
          value={f.backendUrl}
          readOnly={readOnly}
          placeholder={readOnly ? "—" : "https://grievance-service.example.com"}
          onChange={(e) => set({ backendUrl: e.target.value })}
        />
        {errorText(errors.backendUrl)}
      </FormRow>
      <FormRow label="Frontend URL" help="Where the application's frontend is served. Kept as information on the Keycloak client.">
        <input
          className={readOnly ? "kc-input cursor-not-allowed bg-surface text-muted" : "kc-input"}
          value={f.frontendUrl}
          readOnly={readOnly}
          placeholder={readOnly ? "—" : "https://grievance.example.com"}
          onChange={(e) => set({ frontendUrl: e.target.value })}
        />
        {errorText(errors.frontendUrl)}
      </FormRow>
    </div>
  );
}
