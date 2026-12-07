// Server-only: Keycloak token grants and the httpOnly session cookies.
import type { NextRequest, NextResponse } from "next/server";
import { AUTH_REALM, CLIENT_ID, CLIENT_SECRET, KC_URL } from "./config";

export const ACCESS_COOKIE = "rb_at";
export const REFRESH_COOKIE = "rb_rt";

export type TokenSet = {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  refresh_expires_in: number;
};

const clientParams = () => ({ client_id: CLIENT_ID, ...(CLIENT_SECRET ? { client_secret: CLIENT_SECRET } : {}) });

/** Password / refresh grant against the auth realm. Throws with Keycloak's error text on failure. */
export async function tokenRequest(params: Record<string, string>): Promise<TokenSet> {
  const res = await fetch(`${KC_URL}/realms/${encodeURIComponent(AUTH_REALM)}/protocol/openid-connect/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...clientParams(), ...params }),
    cache: "no-store",
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error_description || body.error || `Token request failed (${res.status})`);
  return body as TokenSet;
}

/** Ends the Keycloak session; best effort. */
export async function endSession(refreshToken: string) {
  await fetch(`${KC_URL}/realms/${encodeURIComponent(AUTH_REALM)}/protocol/openid-connect/logout`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...clientParams(), refresh_token: refreshToken }),
  }).catch(() => undefined);
}

export function setTokenCookies(res: NextResponse, t: TokenSet) {
  const secure = process.env.NODE_ENV === "production";
  const base = { httpOnly: true, sameSite: "lax" as const, secure, path: "/" };
  res.cookies.set(ACCESS_COOKIE, t.access_token, { ...base, maxAge: Math.max(t.expires_in - 10, 5) });
  res.cookies.set(REFRESH_COOKIE, t.refresh_token, {
    ...base,
    maxAge: t.refresh_expires_in > 0 ? t.refresh_expires_in : 60 * 60 * 8,
  });
}

/** Cookies for a token with no refresh token (sign-in through the RBAC service): the session ends with the token. */
export function setAccessCookie(res: NextResponse, accessToken: string, expiresIn: number) {
  const secure = process.env.NODE_ENV === "production";
  res.cookies.set(ACCESS_COOKIE, accessToken, { httpOnly: true, sameSite: "lax", secure, path: "/", maxAge: Math.max(expiresIn - 10, 5) });
  res.cookies.delete(REFRESH_COOKIE);
}

export function clearTokenCookies(res: NextResponse) {
  res.cookies.delete(ACCESS_COOKIE);
  res.cookies.delete(REFRESH_COOKIE);
}

export function decodeJwt(token: string): Record<string, unknown> {
  try {
    return JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
  } catch {
    return {};
  }
}

/**
 * The session's access token, refreshing it from the refresh cookie when it has expired.
 * `refreshed` is set when new tokens were issued; the caller must write them back with setTokenCookies.
 */
export class Session {
  access?: string;
  refreshed: TokenSet | null = null;
  private readonly refreshToken?: string;

  constructor(request: NextRequest) {
    this.access = request.cookies.get(ACCESS_COOKIE)?.value;
    this.refreshToken = request.cookies.get(REFRESH_COOKIE)?.value;
  }

  async refresh(): Promise<boolean> {
    if (!this.refreshToken) return false;
    try {
      this.refreshed = await tokenRequest({ grant_type: "refresh_token", refresh_token: this.refreshToken });
      this.access = this.refreshed.access_token;
      return true;
    } catch {
      return false;
    }
  }

  /** A usable access token, or undefined when the session is gone. */
  async token(): Promise<string | undefined> {
    if (!this.access) await this.refresh();
    return this.access;
  }
}
