import { NextResponse } from "next/server";
import { setTokenCookies, tokenRequest } from "@/lib/server/auth";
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
