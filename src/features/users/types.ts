export type User = {
  id: string;
  username: string;
  email?: string;
  firstName?: string;
  lastName?: string;
  enabled: boolean;
};

/** The roles a user holds in one application (client). */
export type UserClientRoles = { clientId: string; roles: string[] };

/** A client role reference, as the service takes it. */
export type RoleRef = { client_id: string; name: string };

/** Body of POST /users/create. */
export type NewUser = {
  realm: string;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  send_invite: boolean;
  roles: RoleRef[];
};
