/** An application registered with the RBAC service: a Keycloak client plus the admin API that owns its roles. */
export type Application = {
  clientId: string;
  description?: string;
  /** Root URL of the application's admin API, where the service creates roles and keeps their permissions. */
  adminApiUrl?: string;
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
};
