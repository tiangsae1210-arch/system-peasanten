import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import { apiErrorResponse } from "./api-errors";
import { getSql } from "./db";
import { SESSION_COOKIE_NAME, verifySessionToken } from "./session-token";

export const WRITE_ROLES = ["superadmin", "admin"];

export async function getCurrentUser() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  if (!session) {
    return null;
  }

  const sql = getSql();
  await sql`
    ALTER TABLE users
    ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT ''
  `;
  const [user] = await sql`
    SELECT id, username, role, avatar_url AS "avatarUrl", is_active AS "isActive",
           created_at AS "createdAt", updated_at AS "updatedAt"
    FROM users
    WHERE id = ${session.id}
      AND is_active = TRUE
    LIMIT 1
  `;

  return user ?? null;
}

export async function requireApiUser(allowedRoles = null) {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return Response.json({ error: "Silakan masuk untuk melanjutkan." }, { status: 401 });
    }

    if (allowedRoles && !allowedRoles.includes(user.role)) {
      return Response.json(
        { error: "Akun ini hanya memiliki akses baca." },
        { status: 403 },
      );
    }

    return user;
  } catch (error) {
    unstable_rethrow(error);
    return apiErrorResponse(error, "Failed to authorize request");
  }
}

export function isApiResponse(value) {
  return value instanceof Response;
}
