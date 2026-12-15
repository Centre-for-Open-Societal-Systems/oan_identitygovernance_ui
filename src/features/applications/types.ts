/** Kind assumed when the service sends none, and the default for new applications (the Postman collection's app_kind). */
export const DEFAULT_APPLICATION_KIND = "service";

/** Kinds offered as suggestions in the forms. The service may accept others; the field stays free text. */
export const KNOWN_APPLICATION_KINDS = [DEFAULT_APPLICATION_KIND] as const;

/** An application registered with the RBAC service: a Keycloak client plus the admin API that owns its roles. */
export type Application = {
  clientId: string;
  description?: string;
  /** Root URL of the application's admin API, where the service creates roles and keeps their permissions. */
  adminApiUrl?: string;
  /** Where the application's backend runs; metadata, stored as the Keycloak client's admin URL. */
  backendUrl?: string;
  /** Where its frontend is served; metadata, stored as the Keycloak client's home URL. */
  frontendUrl?: string;
  /** What sort of application it is, e.g. "service". Filterable on GET /applications/list?kind=. */
  kind: string;
  enabled: boolean;
  realm?: string;
  /** The record as the service sent it (used by Export). */
  raw: Record<string, unknown>;
};

/** Body of POST /applications/create. */
export type NewApplication = {
  realm: string;
  client_id: string;
  description: string;
  admin_api_url: string;
  /** Sent only when given. */
  backend_url?: string;
  frontend_url?: string;
  kind: string;
};
