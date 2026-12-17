// Every route of the central RBAC service this console calls, in one place.
// Mirrors postman/central-rbac-service.postman_collection.json.

const e = encodeURIComponent;
const app = (realm: string, clientId: string) => `/applications/${e(realm)}/${e(clientId)}`;
const role = (realm: string, clientId: string, name: string) => `${app(realm, clientId)}/roles/${e(name)}`;

export const ENDPOINTS = {
  ping: "/ping",
  auth: {
    /** GET: the signed-in operator. */
    me: "/auth/me",
  },
  realms: {
    /** GET: realms the service manages. */
    list: "/realms/list",
  },
  applications: {
    /** GET ?realm=&kind= (kind optional, e.g. "service") */
    list: "/applications/list",
    /** POST { realm, client_id, description, admin_api_url, backend_url?, frontend_url?, kind } */
    create: "/applications/create",
    /** POST */
    disable: (realm: string, clientId: string) => `${app(realm, clientId)}/disable`,
    /** POST */
    enable: (realm: string, clientId: string) => `${app(realm, clientId)}/enable`,
    /** GET: all permissions defined by the application. */
    permissions: (realm: string, clientId: string) => `${app(realm, clientId)}/permissions`,
    roles: {
      /** GET: live from Keycloak. */
      list: (realm: string, clientId: string) => `${app(realm, clientId)}/roles/list`,
      /** POST { name }: created in the application's admin API and as a Keycloak client role. */
      create: (realm: string, clientId: string) => `${app(realm, clientId)}/roles/create`,
      /** POST */
      delete: (realm: string, clientId: string, name: string) => `${role(realm, clientId, name)}/delete`,
      /** GET, or POST { permissions: [{ resource, action }] }: kept by the application's admin API. */
      permissions: (realm: string, clientId: string, name: string) => `${role(realm, clientId, name)}/permissions`,
    },
  },
  users: {
    /** GET ?realm=&search= */
    list: "/users/list",
    /** POST { realm, username, email, first_name, last_name, send_invite, roles: [{ client_id, name }] } */
    create: "/users/create",
    /** GET ?realm= */
    roles: (id: string) => `/users/${e(id)}/roles`,
    /** POST ?realm= { client_id, name } */
    grant: (id: string) => `/users/${e(id)}/roles/grant`,
    /** POST ?realm= { clients: [{ client_id, roles }] }: the user's roles in each listed client become exactly these. */
    setRoles: (id: string) => `/users/${e(id)}/roles/set`,
    /**
     * POST ?realm= { client_id, name }. NOT in the Postman collection: assumed to mirror /grant.
     * Only called when FEATURE_ROLE_REVOKE is on; confirm the route with the RBAC service team first.
     */
    revoke: (id: string) => `/users/${e(id)}/roles/revoke`,
    /**
     * GET ?realm=: the groups the user is in. Needs GET /users/{id}/groups on the RBAC service (not in the Postman
     * collection). Add or remove one with groups.addMember / removeMember.
     */
    groups: (id: string) => `/users/${e(id)}/groups`,
    /** POST ?realm= */
    enable: (id: string) => `/users/${e(id)}/enable`,
    /** POST ?realm= */
    disable: (id: string) => `/users/${e(id)}/disable`,
  },
  groups: {
    /** GET ?realm=&search= */
    list: "/groups/list",
    /** POST { realm, name, parent_id? } */
    create: "/groups/create",
    /** POST ?realm= { name } */
    update: (id: string) => `/groups/${e(id)}/update`,
    /** POST ?realm= */
    delete: (id: string) => `/groups/${e(id)}/delete`,
    /** GET ?realm=: the client roles the group holds in each onboarded application. */
    roles: (id: string) => `/groups/${e(id)}/roles`,
    /** POST ?realm= { client_id, name }: its members inherit the role. */
    grant: (id: string) => `/groups/${e(id)}/roles/grant`,
    /** POST ?realm= { client_id, name } */
    revoke: (id: string) => `/groups/${e(id)}/roles/revoke`,
    /** GET ?realm= */
    members: (id: string) => `/groups/${e(id)}/members`,
    /** POST ?realm= { user_id }: the user holds the group's roles. */
    addMember: (id: string) => `/groups/${e(id)}/members/add`,
    /** POST ?realm= { user_id } */
    removeMember: (id: string) => `/groups/${e(id)}/members/remove`,
  },
} as const;
