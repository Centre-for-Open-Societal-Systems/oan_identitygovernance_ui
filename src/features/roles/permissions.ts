// Permissions of a role: which resources (pages) it gets and the actions it may take on each. The RBAC service keeps
// them in the application's admin API as [{ resource, action }]; see features/roles/api.ts.
// MODULES is the catalogue of resources offered in the Permissions tab; which portal role sees which page by default
// mirrors the DA portal's navigation (oan_da_app_ui/src/lib/rbac.ts) and backs the "Use <role> pages" shortcut.
// Resources an application already holds that are not in the catalogue are listed under "Other".

// The rights a service stores for a role, in display order. The service reports its own list (`actions` of the
// permission catalogue); this one is only the fallback for a service that does not.
export const ACTIONS = [
  "select",
  "read",
  "write",
  "create",
  "delete",
  "submit",
  "cancel",
  "amend",
  "print",
  "email",
  "report",
  "import",
  "export",
  "share",
] as const;
export type Action = (typeof ACTIONS)[number];

export const actionLabel = (a: string) => a.charAt(0).toUpperCase() + a.slice(1);

/** The five portal roles, as the DA portal names them. */
export const PORTAL_ROLES = ["DA", "Supervisor", "Executive", "Admin", "CommsOfficer"] as const;
export type PortalRole = (typeof PORTAL_ROLES)[number];

export const PORTAL_ROLE_LABELS: Record<PortalRole, string> = {
  DA: "Development Agent",
  Supervisor: "Supervisor (Woreda)",
  Executive: "Executive (Regional)",
  Admin: "OAN / ATI Administrator",
  CommsOfficer: "Communications Officer",
};

export type Module = { key: string; title: string; group: string; roles: readonly PortalRole[] };

const ALL: readonly PortalRole[] = PORTAL_ROLES;
const OFFICERS: readonly PortalRole[] = ["Supervisor", "Executive", "Admin"];

export const MODULES: Module[] = [
  { key: "dashboard", title: "Dashboard", group: "General", roles: ALL },

  { key: "farmers", title: "My Farmers", group: "Farmer Management", roles: ["DA", "Supervisor", "Executive"] },
  { key: "model-farmers", title: "Model Farmers", group: "Farmer Management", roles: ["DA", "Supervisor", "Admin"] },
  { key: "grievances", title: "Grievances", group: "Farmer Management", roles: ["DA", "Supervisor", "Admin"] },

  { key: "my-teams", title: "My Teams", group: "Agent Registry", roles: ["DA"] },
  { key: "agents", title: "Agents", group: "Agent Registry", roles: OFFICERS },
  { key: "visits", title: "Field Visits", group: "Agent Registry", roles: ["Supervisor"] },
  { key: "assignments", title: "Assignments", group: "Agent Registry", roles: ["Supervisor"] },
  { key: "approvals", title: "Approvals", group: "Agent Registry", roles: ["Admin"] },
  { key: "registry-sync", title: "Registry Sync", group: "Agent Registry", roles: ["Admin"] },

  { key: "leave-overview", title: "Leave Overview", group: "Leave", roles: ["Admin"] },
  { key: "leave-configure", title: "Leave Configure", group: "Leave", roles: ["Admin"] },
  { key: "government-calendar", title: "Government Calendar", group: "Leave", roles: ["Admin"] },

  { key: "knowledge", title: "Knowledge Base", group: "Communication", roles: ALL },
  { key: "broadcast", title: "Broadcast", group: "Communication", roles: ["DA", "Supervisor", "CommsOfficer", "Admin"] },
  { key: "alerts", title: "Alerts", group: "Communication", roles: ["CommsOfficer", "Admin"] },
  { key: "advisors", title: "Advisors", group: "Communication", roles: ["Admin"] },

  { key: "surveys", title: "Surveys", group: "Performance", roles: ["DA", "Supervisor", "Executive", "Admin"] },

  { key: "admin-users", title: "Users & Roles", group: "Administration", roles: ["Admin"] },
  { key: "admin-reports", title: "Reports", group: "Administration", roles: OFFICERS },
  { key: "admin-settings", title: "Settings", group: "Administration", roles: ["Admin"] },
];

// Same matching the DA portal uses on Keycloak role names (e.g. "DA_Development_Agent"); most senior match wins.
const ROLE_PATTERNS: [PortalRole, RegExp][] = [
  ["Admin", /admin/i],
  ["Executive", /executive/i],
  ["Supervisor", /supervisor/i],
  ["CommsOfficer", /comm/i],
  ["DA", /(^|[^a-z])da([^a-z]|$)|development[_\s-]?agent/i],
];

/** The portal role a Keycloak role name stands for, or null when it matches none. */
export const portalRoleFor = (roleName: string): PortalRole | null =>
  ROLE_PATTERNS.find(([, p]) => p.test(roleName))?.[0] ?? null;

/** Modules the portal role of a Keycloak role sees in the DA portal (none when it is not a portal role). */
export const modulesFor = (roleName: string) => {
  const pr = portalRoleFor(roleName);
  return pr ? MODULES.filter((m) => m.roles.includes(pr)) : [];
};

/**
 * resource -> actions. Actions outside ACTIONS that the service already holds are kept, so saving from this console
 * never drops them.
 */
export type PermissionMap = Record<string, string[]>;

/** One permission as the RBAC service sends and takes it. */
export type Permission = { resource: string; action: string; permlevel?: number };

const KNOWN_ACTIONS = ACTIONS as readonly string[];

/** Known actions in ACTIONS order, then any others alphabetically, without duplicates. */
export function sortActions(actions: string[]): string[] {
  const set = new Set(actions);
  return [...KNOWN_ACTIONS.filter((a) => set.has(a)), ...[...set].filter((a) => !KNOWN_ACTIONS.includes(a)).sort()];
}

/** [{ resource, action }] -> resource -> actions. */
export function toPermissionMap(list: Permission[]): PermissionMap {
  const out: PermissionMap = {};
  for (const { resource, action } of list) (out[resource] ??= []).push(action);
  for (const k of Object.keys(out)) out[k] = sortActions(out[k]);
  return out;
}

/** resource -> actions -> [{ resource, action }]; resources without actions are left out. */
export function toPermissionList(map: PermissionMap): Permission[] {
  return Object.keys(map)
    .sort()
    .flatMap((resource) => sortActions(map[resource]).map((action) => ({ resource, action })));
}
