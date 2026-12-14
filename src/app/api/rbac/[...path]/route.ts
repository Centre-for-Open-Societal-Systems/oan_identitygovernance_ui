import { NextResponse, type NextRequest } from "next/server";
import { Session, clearTokenCookies, setTokenCookies } from "@/lib/server/auth";
import { envelopeError, rbacFetch } from "@/lib/server/rbac";

// Top-level routes of the central RBAC service this console may call.
const ALLOWED = new Set(["auth", "realms", "applications", "users", "groups", "ping"]);

/**
 * Forwards /api/rbac/<path> to the central RBAC service with the operator's bearer token from the httpOnly cookie,
 * refreshing it once when it has expired. The browser never sees the token and never makes a cross-origin call.
 */
async function handle(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  if (!ALLOWED.has(path[0])) return NextResponse.json(envelopeError("NOT_FOUND", "Unknown route"), { status: 404 });

  const target = `/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;
  const body = ["GET", "HEAD"].includes(request.method) ? undefined : await request.text();
  const init = { method: request.method, body, contentType: request.headers.get("content-type") };

  const session = new Session(request);
  const token = await session.token();
  if (!token) return unauthorized();

  let upstream: Response;
  try {
    upstream = await rbacFetch(target, token, init);
    if (upstream.status === 401 && !session.refreshed && (await session.refresh())) upstream = await rbacFetch(target, session.access!, init);
  } catch {
    return NextResponse.json(envelopeError("SERVICE_UNREACHABLE", "The RBAC service could not be reached."), { status: 502 });
  }

  // A 401 means the session is gone; a 401 AUTH_REQUIRED body is passed on so the browser goes back to /login.
  const headers = new Headers();
  const type = upstream.headers.get("content-type");
  if (type) headers.set("content-type", type);
  const res = new NextResponse(upstream.status === 204 ? null : await upstream.arrayBuffer(), { status: upstream.status, headers });
  if (upstream.status === 401) clearTokenCookies(res);
  else if (session.refreshed) setTokenCookies(res, session.refreshed);
  return res;
}

function unauthorized() {
  const res = NextResponse.json(envelopeError("AUTH_REQUIRED", "Session expired"), { status: 401 });
  clearTokenCookies(res);
  return res;
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
