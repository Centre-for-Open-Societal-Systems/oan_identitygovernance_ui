import { rbacGet, rbacPost } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { asList, byText, isObject, pickBool, pickString, type Raw } from "@/lib/normalize";
import type { NewUser, RoleRef, User, UserClientRoles } from "./types";

export function toUser(raw: Raw): User | null {
  const id = pickString(raw, "id", "user_id", "userId");
  const username = pickString(raw, "username");
  if (!id || !username) return null;
  return {
    id,
    username,
    email: pickString(raw, "email"),
    firstName: pickString(raw, "first_name", "firstName"),
    lastName: pickString(raw, "last_name", "lastName"),
    enabled: pickBool(raw, "enabled") ?? true,
  };
}

export function parseUsers(body: unknown): User[] {
  return asList(body, "users")
    .filter(isObject)
    .map(toUser)
    .filter((u): u is User => !!u)
    .sort(byText((u) => u.username));
}

/** GET /users/list?realm=&search=&client=&role=&first=&max=: one page; the service applies the filters and the paging. */
export async function listUsers(
  realm: string,
  query: { search?: string; client?: string; role?: string; first?: number; max?: number } = {},
): Promise<User[]> {
  const { search, client, role, first, max } = query;
  return parseUsers(
    await rbacGet<unknown>(ENDPOINTS.users.list, {
      realm,
      search: search || undefined,
      client: client || undefined,
      role: role || undefined,
      first,
      max,
    }),
  );
}

const roleNames = (v: unknown): string[] =>
  (Array.isArray(v) ? v : [])
    .map((r) => (typeof r === "string" ? r : isObject(r) ? pickString(r, "name", "role") : undefined))
    .filter((n): n is string => !!n);

/**
 * A user's client roles, grouped by client. Accepts the shapes a role listing is likely to take:
 * [{ client_id, name }], [{ client_id, roles: [...] }], { client_roles | clients: ... }, { <client_id>: [...] },
 * or Keycloak's { clientMappings: { <client>: { client, mappings } } }.
 */
export function parseUserRoles(body: unknown): UserClientRoles[] {
  const groups = new Map<string, Set<string>>();
  const add = (clientId: string | undefined, names: string[]) => {
    if (!clientId) return;
    const set = groups.get(clientId) ?? new Set<string>();
    for (const n of names) set.add(n);
    groups.set(clientId, set);
  };

  const readItems = (items: unknown[]) => {
    for (const item of items) {
      if (!isObject(item)) continue;
      const clientId = pickString(item, "client_id", "clientId", "client");
      const name = pickString(item, "name", "role");
      if (name) add(clientId, [name]);
      for (const key of ["roles", "mappings"]) if (Array.isArray(item[key])) add(clientId, roleNames(item[key]));
      if (!name && !Array.isArray(item.roles) && !Array.isArray(item.mappings)) add(clientId, []);
    }
  };

  if (Array.isArray(body)) readItems(body);
  else if (isObject(body)) {
    const nested = body.client_roles ?? body.clientRoles ?? body.clients ?? body.roles ?? body.clientMappings;
    if (Array.isArray(nested)) readItems(nested);
    else if (isObject(nested)) {
      for (const [key, value] of Object.entries(nested)) {
        if (Array.isArray(value)) add(key, roleNames(value));
        else if (isObject(value)) add(pickString(value, "client", "client_id", "clientId") ?? key, roleNames(value.mappings ?? value.roles));
      }
    } else {
      for (const [key, value] of Object.entries(body)) if (Array.isArray(value)) add(key, roleNames(value));
    }
  }

  return [...groups.entries()]
    .map(([clientId, set]) => ({ clientId, roles: [...set].sort((a, b) => a.localeCompare(b)) }))
    .filter((g) => g.roles.length > 0)
    .sort(byText((g) => g.clientId));
}

/** GET /users/{id}/roles?realm= */
export async function getUserRoles(realm: string, userId: string): Promise<UserClientRoles[]> {
  return parseUserRoles(await rbacGet<unknown>(ENDPOINTS.users.roles(userId), { realm }));
}

/** POST /users/{id}/roles/grant?realm= { client_id, name } */
export async function grantRole(realm: string, userId: string, role: RoleRef): Promise<void> {
  await rbacPost(ENDPOINTS.users.grant(userId), role, { realm });
}

/** POST /users/{id}/roles/revoke?realm= { client_id, name }. Assumed route; used only when FEATURE_ROLE_REVOKE is on. */
export async function revokeRole(realm: string, userId: string, role: RoleRef): Promise<void> {
  await rbacPost(ENDPOINTS.users.revoke(userId), role, { realm });
}

/** POST /users/create. Returns the new user's id. */
export async function createUser(input: NewUser): Promise<string | undefined> {
  const body = await rbacPost<unknown>(ENDPOINTS.users.create, input);
  return isObject(body) ? pickString(body, "id", "user_id", "userId") : undefined;
}

/** POST /users/{id}/enable or /disable ?realm= */
export async function setUserEnabled(realm: string, userId: string, enabled: boolean): Promise<void> {
  await rbacPost(enabled ? ENDPOINTS.users.enable(userId) : ENDPOINTS.users.disable(userId), undefined, { realm });
}

/**
 * POST /users/{id}/roles/set?realm= { clients: [{ client_id, roles }] }: the user's roles in each listed client become
 * exactly `roles` (the service grants and revokes, and checks every name before changing anything).
 */
export async function setUserRoles(realm: string, userId: string, clients: { client_id: string; roles: string[] }[]): Promise<void> {
  await rbacPost(ENDPOINTS.users.setRoles(userId), { clients }, { realm });
}
