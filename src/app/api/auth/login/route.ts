import { NextResponse } from "next/server";
import { setAccessCookie, setTokenCookies, tokenRequest } from "@/lib/server/auth";
import { RBAC_BASE_URL, SSO_LOGIN } from "@/lib/server/config";
import { rbacFetch } from "@/lib/server/rbac";

/**
 * Password grant in the auth realm, then GET /auth/me on the RBAC service to check the account may operate it.
 * Tokens go into httpOnly cookies only when both succeed.
 */
export async function POST(request: Request) {
  const { username, password } = await request.json().catch(() => ({}));
  if (!username || !password) {
    return NextResponse.json({ error: "Username and password are required" }, { status: 400 });
  }

  if (SSO_LOGIN) return ssoLogin(username, password);

  let tokens;
  try {
    tokens = await tokenRequest({ grant_type: "password", username, password });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 401 });
  }

  let me: Response;
  try {
    me = await rbacFetch("/auth/me", tokens.access_token);
  } catch {
    return NextResponse.json({ error: "The RBAC service could not be reached. Try again later." }, { status: 502 });
  }
  if (me.status === 401 || me.status === 403) {
    return NextResponse.json({ error: "This account is not allowed to manage RBAC." }, { status: 403 });
  }
  if (!me.ok) {
    return NextResponse.json({ error: `The RBAC service answered ${me.status}. Try again later.` }, { status: 502 });
  }

  const res = NextResponse.json({ ok: true });
  setTokenCookies(res, tokens);
  return res;
}

/** The RBAC service logs in at the staff IAM and returns the access token; it checks the account's RBAC roles itself. */
async function ssoLogin(username: string, password: string) {
  let upstream: Response;
  try {
    upstream = await fetch(`${RBAC_BASE_URL}/auth/sso/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ username, password }),
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: "The RBAC service could not be reached. Try again later." }, { status: 502 });
  }
  const body = await upstream.json().catch(() => null);
  const data = body?.response_body;
  if (!upstream.ok || !data?.access_token) {
    const message = body?.response_header?.error_message || `The RBAC service answered ${upstream.status}.`;
    return NextResponse.json({ error: message }, { status: upstream.status === 401 || upstream.status === 403 ? upstream.status : 502 });
  }
  const res = NextResponse.json({ ok: true });
  setAccessCookie(res, data.access_token, data.expires_in);
  return res;
}
