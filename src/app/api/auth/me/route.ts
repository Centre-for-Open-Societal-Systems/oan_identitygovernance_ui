import { NextResponse, type NextRequest } from "next/server";
import { Session, clearTokenCookies, decodeJwt, setTokenCookies } from "@/lib/server/auth";
import { FEATURES } from "@/lib/server/config";
import { rbacFetch } from "@/lib/server/rbac";

const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

/** The signed-in operator (from the RBAC service's GET /auth/me) and the feature switches of this deployment. */
export async function GET(request: NextRequest) {
  const session = new Session(request);
  let token = await session.token();
  if (!token) return unauthorized();

  let upstream = await rbacFetch("/auth/me", token).catch(() => null);
  if (upstream?.status === 401 && !session.refreshed && (await session.refresh())) {
    token = session.access!;
    upstream = await rbacFetch("/auth/me", token).catch(() => null);
  }
  if (upstream?.status === 401) return unauthorized();

  // When the service is down the console still opens; every screen then shows the service's error.
  const body = upstream?.ok ? ((await upstream.json().catch(() => null))?.response_body ?? {}) : {};
  const claims = decodeJwt(token);
  const username = str(body.preferred_username) ?? str(body.username) ?? str(claims.preferred_username) ?? "operator";
  const roles = Array.isArray(body.roles) ? body.roles.filter((r: unknown): r is string => typeof r === "string") : [];

  const res = NextResponse.json({ username, roles, features: FEATURES });
  if (session.refreshed) setTokenCookies(res, session.refreshed);
  return res;
}

function unauthorized() {
  const res = NextResponse.json({ error: "Not logged in" }, { status: 401 });
  clearTokenCookies(res);
  return res;
}
