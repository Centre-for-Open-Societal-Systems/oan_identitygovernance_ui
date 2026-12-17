import { rbacGet, rbacPost } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { asList, byText, isObject, pickBool, pickString } from "@/lib/normalize";
import { type Permission, type PermissionMap, toPermissionList, toPermissionMap } from "./permissions";

/** A client role of an application. */
export type Role = { name: string; description?: string; composite?: boolean };

export function parseRoles(body: unknown): Role[] {
  return asList(body, "roles")
    .map((r): Role | null => {
      if (typeof r === "string") return { name: r };
      if (!isObject(r)) return null;
      const name = pickString(r, "name", "role");
      return name ? { name, description: pickString(r, "description"), composite: pickBool(r, "composite") } : null;
    })
    .filter((r): r is Role => !!r)
    .sort(byText((r) => r.name));
}

/** GET /applications/{realm}/{client_id}/roles/list (live from Keycloak). */
export async function listRoles(realm: string, clientId: string): Promise<Role[]> {
  return parseRoles(await rbacGet<unknown>(ENDPOINTS.applications.roles.list(realm, clientId)));
}

/**
 * POST /applications/{realm}/{client_id}/roles/create. The service creates the role in the application's admin API
 * and its Keycloak client role; it answers 502 SERVICE_UNREACHABLE when that admin API is down.
 * The description is sent only when given.
 */
export async function createRole(realm: string, clientId: string, input: { name: string; description?: string }): Promise<void> {
  const body: Record<string, string> = { name: input.name.trim() };
  if (input.description?.trim()) body.description = input.description.trim();
  await rbacPost(ENDPOINTS.applications.roles.create(realm, clientId), body);
}

/** POST /applications/{realm}/{client_id}/roles/{role}/delete (removes it in the application and in Keycloak). */
export async function deleteRole(realm: string, clientId: string, name: string): Promise<void> {
  await rbacPost(ENDPOINTS.applications.roles.delete(realm, clientId, name));
}

/** Reads permissions sent as [{ resource, action }], [{ resource, actions: [] }] or { resource: [actions] }. */
export function parsePermissions(body: unknown): Permission[] {
  const out: Permission[] = [];
  const list = asList(body, "permissions");
  if (list.length === 0 && isObject(body) && !Array.isArray(body.permissions)) {
    for (const [resource, actions] of Object.entries(body)) {
      if (Array.isArray(actions)) for (const a of actions) if (typeof a === "string") out.push({ resource, action: a });
    }
    return out;
  }
  for (const p of list) {
    if (!isObject(p)) continue;
    const resource = pickString(p, "resource", "module", "page");
    if (!resource) continue;
    const permlevel = typeof p.permlevel === "number" && p.permlevel > 0 ? p.permlevel : undefined;
    const action = pickString(p, "action");
    if (action) out.push(permlevel !== undefined ? { resource, action, permlevel } : { resource, action });
    if (Array.isArray(p.actions)) {
      for (const a of p.actions) {
        if (typeof a === "string") out.push(permlevel !== undefined ? { resource, action: a, permlevel } : { resource, action: a });
      }
    }
  }
  return out;
}

/** GET /applications/{realm}/{client_id}/permissions: all permissions defined by the application and supported service actions. */
export async function listApplicationPermissions(
  realm: string,
  clientId: string,
): Promise<{ permissions: Permission[]; actions?: string[] }> {
  const body = await rbacGet<unknown>(ENDPOINTS.applications.permissions(realm, clientId));
  const actions =
    isObject(body) && Array.isArray(body.actions)
      ? body.actions.filter((a): a is string => typeof a === "string")
      : undefined;
  return { permissions: parsePermissions(body), actions };
}

/** GET …/roles/{role}/permissions, raw list including any non-zero permlevel entries. */
export async function getRolePermissionList(realm: string, clientId: string, role: string): Promise<Permission[]> {
  return parsePermissions(await rbacGet<unknown>(ENDPOINTS.applications.roles.permissions(realm, clientId, role)));
}

/** GET …/roles/{role}/permissions, read from the application's admin API (permlevel 0). */
export async function getRolePermissions(realm: string, clientId: string, role: string): Promise<PermissionMap> {
  return toPermissionMap((await getRolePermissionList(realm, clientId, role)).filter((p) => !p.permlevel));
}

/** POST …/roles/{role}/permissions { permissions: [{ resource, action, permlevel? }] }: replaces the role's permissions. */
export async function setRolePermissions(
  realm: string,
  clientId: string,
  role: string,
  perms: PermissionMap,
  preservedPermlevels: Permission[] = [],
): Promise<void> {
  await rbacPost(ENDPOINTS.applications.roles.permissions(realm, clientId, role), {
    permissions: [...toPermissionList(perms), ...preservedPermlevels],
  });
}
