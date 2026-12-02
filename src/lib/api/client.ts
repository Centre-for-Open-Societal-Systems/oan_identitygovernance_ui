// Browser-side client for the central RBAC service, called through this app's /api/rbac proxy.
// Every response of the service is an OpenG2P envelope:
//   { "response_header": { "status": "SUCCESS" | "FAILURE", "error_code": "...", "error_message": "..." },
//     "response_body": <payload> }
// rbacRequest returns the response_body and turns a failure into an ApiError carrying the status and error_code.

export const API_PREFIX = "/api/rbac";

export type ResponseHeader = {
  status?: string;
  error_code?: string;
  error_message?: string;
  [key: string]: unknown;
};

export type Envelope<T> = { response_header?: ResponseHeader; response_body?: T };

export class ApiError extends Error {
  constructor(
    message: string,
    /** HTTP status; 0 when the request never reached the server. */
    readonly status: number,
    /** The envelope's error_code, e.g. AUTH_REQUIRED or SERVICE_UNREACHABLE. */
    readonly code?: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export type Query = Record<string, string | number | boolean | undefined | null>;

export type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  /** Sent as JSON. */
  body?: unknown;
  /** Appended as a query string; empty values are left out. */
  query?: Query;
};

/** path + query string, dropping undefined, null and empty values. */
export function withQuery(path: string, query?: Query): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(query ?? {})) if (v !== undefined && v !== null && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `${path}${path.includes("?") ? "&" : "?"}${s}` : path;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown) => (typeof v === "string" && v.trim() ? v : undefined);

/** The readable error text in a response body: the envelope's error_message first, then common fallbacks. */
export function errorMessage(data: unknown): string | undefined {
  if (!isObject(data)) return undefined;
  const header = isObject(data.response_header) ? data.response_header : {};
  const detail = data.detail;
  return (
    text(header.error_message) ??
    text(header.message) ??
    text(data.error_description) ??
    text(data.message) ??
    text(data.error) ??
    text(detail) ??
    (Array.isArray(detail) ? text(detail.map((d) => (isObject(d) ? d.msg : d)).filter(Boolean).join("; ")) : undefined) ??
    text(header.error_code)
  );
}

export function errorCode(data: unknown): string | undefined {
  if (!isObject(data) || !isObject(data.response_header)) return undefined;
  return text(data.response_header.error_code);
}

/** Unwraps an envelope; a body that is not an envelope is returned as it is. */
export function unwrap<T>(data: unknown, status: number): T {
  if (!isObject(data) || !("response_header" in data || "response_body" in data)) return data as T;
  const header = isObject(data.response_header) ? data.response_header : {};
  const state = typeof header.status === "string" ? header.status.toUpperCase() : "SUCCESS";
  if (state !== "SUCCESS") throw new ApiError(errorMessage(data) ?? "The request failed.", status, errorCode(data));
  return data.response_body as T;
}

export async function rbacRequest<T>(path: string, { method = "GET", body, query }: RequestOptions = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_PREFIX}${withQuery(path, query)}`, {
      method,
      headers: { Accept: "application/json", ...(body !== undefined ? { "Content-Type": "application/json" } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0);
  }

  const data = res.status === 204 ? null : await res.json().catch(() => null);
  if (res.status === 401) {
    if (typeof window !== "undefined") window.location.href = "/login";
    throw new ApiError(errorMessage(data) ?? "Session expired", 401, errorCode(data) ?? "AUTH_REQUIRED");
  }
  if (!res.ok) throw new ApiError(errorMessage(data) ?? `Request failed (${res.status}).`, res.status, errorCode(data));
  return unwrap<T>(data, res.status);
}

export const rbacGet = <T>(path: string, query?: Query) => rbacRequest<T>(path, { query });
export const rbacPost = <T>(path: string, body?: unknown, query?: Query) => rbacRequest<T>(path, { method: "POST", body, query });
