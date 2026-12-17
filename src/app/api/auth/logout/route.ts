import { NextResponse, type NextRequest } from "next/server";
import { REFRESH_COOKIE, clearTokenCookies, endSession } from "@/lib/server/auth";

export async function POST(request: NextRequest) {
  const refresh = request.cookies.get(REFRESH_COOKIE)?.value;
  if (refresh) await endSession(refresh);
  const res = NextResponse.json({ ok: true });
  clearTokenCookies(res);
  return res;
}
