# oan_rback_ui

Operator console for the **central RBAC service** (OpenAgriNet): applications (clients), their roles and permissions,
and users with their client roles. Every screen calls the RBAC service; the browser never calls Keycloak's admin API.

## Run

```bash
npm install
cp .env.example .env.local   # Keycloak sign-in, RBAC_BASE_URL, KEYCLOAK_CLIENT_SECRET, feature switches
npm run dev                  # http://localhost:3100
npm test                     # vitest
```

Sign in with an operator of the `staff` realm who holds `rbac-admin` (e.g. the Postman `op_username`).

## How it works

- `/login` → `POST /api/auth/login`: password grant on `KEYCLOAK_AUTH_REALM` with the `central-rbac` client
  (`KEYCLOAK_CLIENT_SECRET` stays on the server), then `GET /auth/me` on the RBAC service to check the account may
  operate it. Tokens are kept in httpOnly cookies (`rb_at`, `rb_rt`) and refreshed automatically.
- `/api/rbac/*` proxies to `RBAC_BASE_URL` with the operator's bearer token (no CORS, no token in the browser).
- `src/lib/api/client.ts` unwraps the OpenG2P envelope `{ response_header, response_body }` and raises `ApiError`
  with the HTTP status and `error_code` (e.g. `AUTH_REQUIRED`, `SERVICE_UNREACHABLE`).
- `src/proxy.ts` redirects to `/login` when there is no session.

## Structure

```
src/
  app/                         routes (pages + route handlers)
    api/auth/{login,logout,me} session
    api/rbac/[...path]         proxy to the RBAC service
    [realm]/clients/...        applications, roles, permissions
    [realm]/users/...          users, create user
  components/                  shared UI (ui, icons, alerts, session, AdminShell)
  features/
    applications/  api.ts types.ts components/
    roles/         api.ts permissions.ts components/
    users/         api.ts types.ts components/
    realms/        api.ts
  lib/
    api/client.ts              fetch wrapper + envelope handling
    api/endpoints.ts           every RBAC route, in one place
    server/                    server-only: config (env), auth (tokens/cookies), rbac (upstream fetch)
    features.ts                feature switch types
```

## API coverage (postman/central-rbac-service.postman_collection.json)

| RBAC route | Screen |
| --- | --- |
| `GET /auth/me` | Sign-in check, header user |
| `GET /realms/list` | Sidebar realm picker |
| `GET /applications/list?realm=` | Clients list, client pickers, client details |
| `POST /applications/create` | Create client, Import client |
| `POST /applications/{realm}/{client_id}/disable` | Clients list menu, client details toggle / Action menu |
| `GET  …/roles/list` | Roles tab, role pickers |
| `POST …/roles/create` | Create role |
| `POST …/roles/{role}/delete` | Roles tab → Delete |
| `GET/POST …/roles/{role}/permissions` | Permissions tab |
| `GET /users/list?realm=&search=` | Users list |
| `POST /users/create` | Create user (`FEATURE_USER_CREATE`) |
| `GET /users/{id}/roles?realm=` | Users list roles column, filters, user dialog |
| `POST /users/{id}/roles/grant?realm=` | User dialog → Edit, Assign role |
| `POST /users/{id}/enable` / `disable` | Users list → Action menu |
| `POST /users/{id}/roles/revoke` * | Removing a role (`FEATURE_ROLE_REVOKE`, off by default) |

\* Not in the collection; assumed to mirror `/grant`. Turn the switch on only once the service exposes it.

Not available through the service, so not offered: editing an application's settings, re-enabling an application,
deleting an application.

## Feature switches

Server env, read at runtime and passed to the browser via `GET /api/auth/me`:

| Variable | Default | Effect |
| --- | --- | --- |
| `FEATURE_USER_CREATE` | `true` | Shows the Create user button and `/[realm]/users/new` |
| `FEATURE_ROLE_REVOKE` | `false` | Lets the role dialogs remove or replace roles |
