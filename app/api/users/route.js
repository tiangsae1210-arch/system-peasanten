import bcrypt from "bcryptjs";
import {
  apiErrorResponse,
  invalidInputResponse,
  invalidJsonResponse,
} from "../../../lib/api-errors";
import { isApiResponse, requireApiUser } from "../../../lib/auth";
import { getSql } from "../../../lib/db";

function isValidUsername(username) {
  return username.length <= 64 && /^[a-z0-9._-]+$/.test(username);
}

function isValidPassword(password) {
  return (
    password.length >= 12 &&
    Buffer.byteLength(password, "utf8") <= 72
  );
}

export async function GET() {
  const user = await requireApiUser(["superadmin"]);
  if (isApiResponse(user)) {
    return user;
  }

  try {
    const sql = getSql();
    const users = await sql`
      SELECT id, username, role, is_active AS "isActive", created_at AS "createdAt"
      FROM users
      ORDER BY created_at ASC
    `;

    return Response.json({ users, currentUserId: user.id });
  } catch (error) {
    return apiErrorResponse(error, "Failed to fetch users");
  }
}

export async function POST(request) {
  const currentUser = await requireApiUser(["superadmin"]);
  if (isApiResponse(currentUser)) {
    return currentUser;
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return invalidJsonResponse();
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return invalidInputResponse("Data pengguna tidak valid.");
  }

  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const role = typeof body.role === "string" ? body.role : "";

  if (!isValidUsername(username)) {
    return invalidInputResponse("Nama pengguna hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung (maksimal 64 karakter).");
  }

  if (!isValidPassword(password)) {
    return invalidInputResponse("Kata sandi harus minimal 12 karakter dan maksimal 72 byte.");
  }

  if (!["admin", "user"].includes(role)) {
    return invalidInputResponse("Role baru hanya dapat berupa admin atau user.");
  }

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const sql = getSql();
    const [createdUser] = await sql`
      INSERT INTO users (username, password_hash, role)
      VALUES (${username}, ${passwordHash}, ${role})
      RETURNING id, username, role, is_active AS "isActive", created_at AS "createdAt"
    `;

    return Response.json({ user: createdUser }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to create user");
  }
}
