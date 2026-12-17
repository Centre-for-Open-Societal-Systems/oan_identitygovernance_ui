import { NextResponse, type NextRequest } from "next/server";

// Send anyone without a Keycloak session to /login, and logged-in users away from it. A staff IAM sign-in gives no
// refresh token (rb_rt), only the access token (rb_at), so either cookie counts as a session.
export function proxy(request: NextRequest) {
  const loggedIn = request.cookies.has("rb_rt") || request.cookies.has("rb_at");
  const isLogin = request.nextUrl.pathname === "/login";
  if (!loggedIn && !isLogin) return NextResponse.redirect(new URL("/login", request.url));
  if (loggedIn && isLogin) return NextResponse.redirect(new URL("/", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico)$).*)"],
};
