// Feature switches. Read from the server environment (see lib/server/config.ts) and handed to the browser through
// GET /api/auth/me, so a deployment can turn a screen on or off without a rebuild.

export type Features = {
  /** "Create user" button and the /[realm]/users/new screen (POST /users/create). */
  userCreate: boolean;
  /** Removing a role from a user. Needs a revoke route on the RBAC service; off until the service exposes one. */
  roleRevoke: boolean;
};

export const DEFAULT_FEATURES: Features = { userCreate: true, roleRevoke: false };
