import { rbacGet } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { asList, isObject, pickString } from "@/lib/normalize";

/** Names of the realms the RBAC service manages (GET /realms/list → [{ name }]). */
export function parseRealms(body: unknown): string[] {
  const names = asList(body, "realms")
    .map((r) => (typeof r === "string" ? r : isObject(r) ? pickString(r, "name", "realm", "id") : undefined))
    .filter((n): n is string => !!n);
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}

export async function listRealms(): Promise<string[]> {
  return parseRealms(await rbacGet<unknown>(ENDPOINTS.realms.list));
}
