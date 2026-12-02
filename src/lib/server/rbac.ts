// Server-only: calls to the central RBAC service.
import { RBAC_BASE_URL } from "./config";

/** Sends one request to the RBAC service with the operator's bearer token. */
export function rbacFetch(path: string, accessToken: string, init: { method?: string; body?: string; contentType?: string | null } = {}) {
  const { method = "GET", body, contentType } = init;
  return fetch(`${RBAC_BASE_URL}${path}`, {
    method,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${accessToken}`,
      ...(body ? { "Content-Type": contentType ?? "application/json" } : {}),
    },
    body: body || undefined,
    cache: "no-store",
  });
}

/** An error in the RBAC service's response envelope, for errors this app raises itself. */
export function envelopeError(errorCode: string, errorMessage: string) {
  return { response_header: { status: "FAILURE", error_code: errorCode, error_message: errorMessage }, response_body: null };
}
