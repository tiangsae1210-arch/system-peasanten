import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { apiErrorResponse, invalidInputResponse, invalidJsonResponse } from "../../../../lib/api-errors";
import { getSql } from "../../../../lib/db";
import {
  createSessionToken,
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
} from "../../../../lib/session-token";

const dummyPasswordHash = "$2b$12$05gYY1HU9mCGT307Qk05kOIJa6AyJSJWfhmgpryYdrFx1hh4ipv3C";

export async function POST(request) {
  let body;

  try {
    body = await request.json();
  } catch {
    return invalidJsonResponse();
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return invalidInputResponse("Email dan kata sandi wajib diisi.");
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (
    !email ||
    !password ||
    email.length > 254 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return invalidInputResponse("Email atau kata sandi tidak valid.");
  }

  try {
    const sql = getSql();
    const [user] = await sql`
      SELECT id, email, password_hash, role, is_active AS "isActive"
      FROM users
      WHERE email = ${email}
      LIMIT 1
    `;
    const passwordMatches = await bcrypt.compare(
      password,
      user?.password_hash ?? dummyPasswordHash,
    );

    if (!user || !user.isActive || !passwordMatches) {
      return Response.json(
        { error: "Email atau kata sandi salah." },
        { status: 401 },
      );
    }

    const token = await createSessionToken(user);
    const cookieStore = await cookies();

    cookieStore.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: SESSION_MAX_AGE_SECONDS,
    });

    return Response.json({
      user: { id: user.id, email: user.email, role: user.role },
    });
  } catch (error) {
    return apiErrorResponse(error, "Failed to sign in");
  }
}
