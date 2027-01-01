import { describe, expect, it } from "vitest";
import { applicationFromFile, parseApplications } from "./applications/api";
import { parseRealms } from "./realms/api";
import { parsePermissions, parseRoles } from "./roles/api";
import { toPermissionList, toPermissionMap } from "./roles/permissions";
import { parseUserRoles, parseUsers } from "./users/api";

describe("parseRealms", () => {
  it("reads [{ name }] as sent by /realms/list", () => {
    expect(parseRealms([{ name: "staff" }, { name: "farmer" }])).toEqual(["farmer", "staff"]);
  });
});

describe("parseApplications", () => {
  it("reads client_id and admin_api_url and defaults enabled to true", () => {
    const [a] = parseApplications([{ client_id: "grievance-service", admin_api_url: "https://g/v1/admin", description: "Grievance" }]);
    expect(a).toMatchObject({ clientId: "grievance-service", adminApiUrl: "https://g/v1/admin", description: "Grievance", enabled: true });
  });

  it("reads kind and defaults it to service", () => {
    const list = parseApplications([{ client_id: "a", kind: "portal" }, { client_id: "b" }]);
    expect(list.map((a) => a.kind)).toEqual(["portal", "service"]);
  });

  it("reads a disabled flag or status", () => {
    const list = parseApplications([
      { client_id: "a", enabled: false },
      { client_id: "b", status: "DISABLED" },
    ]);
    expect(list.map((a) => a.enabled)).toEqual([false, false]);
  });
});

describe("applicationFromFile", () => {
  it("builds a create body from an exported file", () => {
    expect(applicationFromFile("staff", { clientId: "x", adminUrl: "https://x/admin" })).toEqual({
      realm: "staff",
      client_id: "x",
      description: "",
      admin_api_url: "https://x/admin",
      kind: "service",
    });
  });

  it("keeps the kind from the file", () => {
    expect(applicationFromFile("staff", { client_id: "x", admin_api_url: "https://x/admin", kind: "portal" }).kind).toBe("portal");
  });

  it("refuses a file without admin_api_url", () => {
    expect(() => applicationFromFile("staff", { client_id: "x" })).toThrow("admin_api_url");
  });
});

describe("roles and permissions", () => {
  it("reads roles by name", () => {
    expect(parseRoles([{ name: "OAN Administrator" }, "Grievance Officer"]).map((r) => r.name)).toEqual(["Grievance Officer", "OAN Administrator"]);
  });

  it("preserves non-zero permlevel when parsing permissions", () => {
    expect(parsePermissions([{ resource: "Farmer", action: "read", permlevel: 1 }])).toEqual([
      { resource: "Farmer", action: "read", permlevel: 1 },
    ]);
  });

  it("reads [{ resource, action }] and round-trips it", () => {
    const list = parsePermissions([
      { resource: "Grievance", action: "write" },
      { resource: "Grievance", action: "read" },
      { resource: "Grievance", action: "approve" },
    ]);
    const map = toPermissionMap(list);
    expect(map).toEqual({ Grievance: ["read", "write", "approve"] });
    expect(toPermissionList(map)).toEqual([
      { resource: "Grievance", action: "read" },
      { resource: "Grievance", action: "write" },
      { resource: "Grievance", action: "approve" },
    ]);
  });

  it("also reads { permissions: [{ resource, actions }] } and { resource: [actions] }", () => {
    expect(parsePermissions({ permissions: [{ resource: "R", actions: ["read"] }] })).toEqual([{ resource: "R", action: "read" }]);
    expect(parsePermissions({ R: ["read", "write"] })).toEqual([
      { resource: "R", action: "read" },
      { resource: "R", action: "write" },
    ]);
  });
});

describe("users", () => {
  it("reads snake_case users", () => {
    expect(parseUsers([{ id: "1", username: "a", first_name: "A", last_name: "B", enabled: false }])[0]).toEqual({
      id: "1",
      username: "a",
      email: undefined,
      firstName: "A",
      lastName: "B",
      enabled: false,
    });
  });

  it("groups [{ client_id, name }] by client", () => {
    expect(
      parseUserRoles([
        { client_id: "grievance-service", name: "Grievance Officer" },
        { client_id: "grievance-service", name: "Grievance RBAC Test" },
        { client_id: "newman-app", name: "OAN Administrator" },
      ]),
    ).toEqual([
      { clientId: "grievance-service", roles: ["Grievance Officer", "Grievance RBAC Test"] },
      { clientId: "newman-app", roles: ["OAN Administrator"] },
    ]);
  });

  it("reads [{ client_id, roles }] as the deployed service sends it", () => {
    expect(parseUserRoles([{ client_id: "grievance-service", roles: ["OAN Administrator", "Grievance Admin"] }])).toEqual([
      { clientId: "grievance-service", roles: ["Grievance Admin", "OAN Administrator"] },
    ]);
  });

  it("reads a map of client to roles and Keycloak's clientMappings", () => {
    expect(parseUserRoles({ "newman-app": ["OAN Administrator"] })).toEqual([{ clientId: "newman-app", roles: ["OAN Administrator"] }]);
    expect(parseUserRoles({ clientMappings: { x: { client: "x", mappings: [{ name: "r" }] } } })).toEqual([{ clientId: "x", roles: ["r"] }]);
    expect(parseUserRoles({ client_roles: [{ client_id: "x", roles: ["r1", { name: "r2" }] }] })).toEqual([{ clientId: "x", roles: ["r1", "r2"] }]);
  });
});
