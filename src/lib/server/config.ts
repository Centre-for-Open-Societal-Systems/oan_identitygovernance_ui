// Server-only settings, read from the environment. Never import this from a client component.
import { DEFAULT_FEATURES, type Features } from "@/lib/features";

const trimSlash = (v: string) => v.replace(/\/+$/, "");

/** Keycloak base URL (no trailing slash); only the token endpoint is used. */
export const KC_URL = trimSlash(process.env.KEYCLOAK_URL ?? "");
/** Realm the RBAC operator signs in to (the realm the central-rbac client lives in). */
export const AUTH_REALM = process.env.KEYCLOAK_AUTH_REALM ?? "staff";
/** Client used for the password grant; leave unset to sign in through the RBAC service (see SSO_LOGIN). */
export const CLIENT_ID = process.env.KEYCLOAK_CLIENT_ID ?? "";
/** Secret of a confidential client; leave empty for a public client. */
export const CLIENT_SECRET = process.env.KEYCLOAK_CLIENT_SECRET ?? "";

/**
 * Sign in through the RBAC service instead (POST /auth/sso/login, which logs in at the staff IAM) when this deployment
 * has no Keycloak client of its own: KEYCLOAK_CLIENT_ID is not set.
 */
export const SSO_LOGIN = !CLIENT_ID;

/** Central RBAC service base URL (no trailing slash). */
export const RBAC_BASE_URL = trimSlash(process.env.RBAC_BASE_URL ?? "");
/** Realm opened after sign-in when none is in the URL. */
export const DEFAULT_REALM = process.env.RBAC_DEFAULT_REALM || AUTH_REALM;

function flag(value: string | undefined, fallback: boolean) {
  if (value === undefined || value.trim() === "") return fallback;
  return /^(1|true|yes|on)$/i.test(value.trim());
}

export const FEATURES: Features = {
  userCreate: flag(process.env.FEATURE_USER_CREATE, DEFAULT_FEATURES.userCreate),
  roleRevoke: flag(process.env.FEATURE_ROLE_REVOKE, DEFAULT_FEATURES.roleRevoke),
};
