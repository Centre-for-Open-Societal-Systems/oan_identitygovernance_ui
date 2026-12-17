/** A Keycloak group of a realm. Its members hold the client roles the group holds. */
export type Group = {
  id: string;
  name: string;
  /** Full path, e.g. "/Field staff/Supervisors". */
  path: string;
  subGroups: Group[];
};

/** A group as a row of a flat list: how deep it sits under its parents. */
export type GroupRow = Group & { depth: number };
