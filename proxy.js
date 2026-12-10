import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  verifySessionToken,
} from "./lib/session-token";

const publicApiPaths = ["/api/auth/login", "/api/auth/logout"];

export async function proxy(request) {
  const { pathname } = request.nextUrl;

  if (publicApiPaths.includes(pathname)) {
    return NextResponse.next();
  }

  let session = null;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;

  try {
    session = await verifySessionToken(token);
  } catch {
    session = null;
  }

  if (pathname === "/login") {
    return NextResponse.next();
  }

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return Response.json({ error: "Silakan masuk untuk melanjutkan." }, { status: 401 });
    }

    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (pathname.startsWith("/pengguna") && session.role !== "superadmin") {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
