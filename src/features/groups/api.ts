import { rbacGet, rbacPost } from "@/lib/api/client";
import { ENDPOINTS } from "@/lib/api/endpoints";
import { asList, isObject, pickString, type Raw } from "@/lib/normalize";
import { type UserClientRoles, parseUserRoles, parseUsers, type RoleRef, type User } from "@/features/users";
import type { Group, GroupRow } from "./types";

export function toGroup(raw: Raw): Group | null {
  const id = pickString(raw, "id", "group_id", "groupId");
  const name = pickString(raw, "name");
  if (!id || !name) return null;
  const subGroups = asList(raw.sub_groups ?? raw.subGroups).filter(isObject).map(toGroup).filter((g): g is Group => !!g);
  return { id, name, path: pickString(raw, "path") ?? `/${name}`, subGroups };
}

export function parseGroups(body: unknown): Group[] {
  return asList(body, "groups").filter(isObject).map(toGroup).filter((g): g is Group => !!g);
}

/** The groups and their sub-groups as one list in tree order, each with its depth. */
export function flattenGroups(groups: Group[], depth = 0): GroupRow[] {
  return [...groups]
    .sort((a, b) => a.name.localeCompare(b.name))
    .flatMap((g) => [{ ...g, depth }, ...flattenGroups(g.subGroups, depth + 1)]);
}

/** GET /groups/list?realm=&search= */
export async function listGroups(realm: string, search?: string): Promise<GroupRow[]> {
  return flattenGroups(parseGroups(await rbacGet<unknown>(ENDPOINTS.groups.list, { realm, search, max: 200 })));
}

/** POST /groups/create. A parent_id creates it under that group. */
export async function createGroup(realm: string, name: string, parentId?: string): Promise<void> {
  await rbacPost(ENDPOINTS.groups.create, { realm, name, ...(parentId ? { parent_id: parentId } : {}) });
}

/** POST /groups/{id}/update?realm= */
export async function renameGroup(realm: string, groupId: string, name: string): Promise<void> {
  await rbacPost(ENDPOINTS.groups.update(groupId), { name }, { realm });
}

/** POST /groups/{id}/delete?realm= */
export async function deleteGroup(realm: string, groupId: string): Promise<void> {
  await rbacPost(ENDPOINTS.groups.delete(groupId), undefined, { realm });
}

/** GET /groups/{id}/roles?realm=: same shape as a user's roles. */
export async function getGroupRoles(realm: string, groupId: string): Promise<UserClientRoles[]> {
  return parseUserRoles(await rbacGet<unknown>(ENDPOINTS.groups.roles(groupId), { realm }));
}

/** POST /groups/{id}/roles/grant?realm= { client_id, name } */
export async function grantGroupRole(realm: string, groupId: string, role: RoleRef): Promise<void> {
  await rbacPost(ENDPOINTS.groups.grant(groupId), role, { realm });
}

/** POST /groups/{id}/roles/revoke?realm= { client_id, name } */
export async function revokeGroupRole(realm: string, groupId: string, role: RoleRef): Promise<void> {
  await rbacPost(ENDPOINTS.groups.revoke(groupId), role, { realm });
}

/** GET /groups/{id}/members?realm= */
export async function listGroupMembers(realm: string, groupId: string): Promise<User[]> {
  return parseUsers(await rbacGet<unknown>(ENDPOINTS.groups.members(groupId), { realm, max: 200 }));
}

/** POST /groups/{id}/members/add?realm= { user_id }: the user holds the group's roles from now on. */
export async function addGroupMember(realm: string, groupId: string, userId: string): Promise<void> {
  await rbacPost(ENDPOINTS.groups.addMember(groupId), { user_id: userId }, { realm });
}

/** POST /groups/{id}/members/remove?realm= { user_id } */
export async function removeGroupMember(realm: string, groupId: string, userId: string): Promise<void> {
  await rbacPost(ENDPOINTS.groups.removeMember(groupId), { user_id: userId }, { realm });
}

/** GET /users/{id}/groups?realm= */
export async function listUserGroups(realm: string, userId: string): Promise<Group[]> {
  return parseGroups(await rbacGet<unknown>(ENDPOINTS.users.groups(userId), { realm }));
}
