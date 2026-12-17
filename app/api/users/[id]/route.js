import {
  apiErrorResponse,
  invalidInputResponse,
  invalidJsonResponse,
} from "../../../../lib/api-errors";
import { isApiResponse, requireApiUser } from "../../../../lib/auth";
import { getSql } from "../../../../lib/db";

function isValidUsername(username) {
  return username.length <= 64 && /^[a-z0-9._-]+$/.test(username);
}

export async function PATCH(request, { params }) {
  const currentUser = await requireApiUser(["superadmin"]);
  if (isApiResponse(currentUser)) {
    return currentUser;
  }

  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return invalidInputResponse("ID pengguna tidak valid.");
  }

  if (id === currentUser.id) {
    return invalidInputResponse("Akun superadmin yang sedang digunakan tidak dapat diubah.");
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return invalidJsonResponse();
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return invalidInputResponse("Perubahan pengguna tidak valid.");
  }

  const role = body.role;
  const isActive = body.isActive;
  const username = body.username === undefined
    ? undefined
    : typeof body.username === "string"
      ? body.username.trim().toLowerCase()
      : "";

  if (role !== undefined && !["admin", "user"].includes(role)) {
    return invalidInputResponse("Role hanya dapat berupa admin atau user.");
  }

  if (username !== undefined && !isValidUsername(username)) {
    return invalidInputResponse("Nama pengguna hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung (maksimal 64 karakter).");
  }

  if (isActive !== undefined && typeof isActive !== "boolean") {
    return invalidInputResponse("Status akun tidak valid.");
  }

  if (role === undefined && isActive === undefined && username === undefined) {
    return invalidInputResponse("Tidak ada perubahan yang dikirim.");
  }

  try {
    const sql = getSql();
    const [updatedUser] = await sql`
      UPDATE users
      SET username = COALESCE(${username ?? null}, username),
          role = COALESCE(${role ?? null}, role),
          is_active = COALESCE(${isActive ?? null}, is_active),
          updated_at = NOW()
      WHERE id = ${id}::uuid
        AND role <> 'superadmin'
      RETURNING id, username, role, is_active AS "isActive", created_at AS "createdAt"
    `;

    if (!updatedUser) {
      return Response.json(
        { error: "Pengguna tidak ditemukan atau tidak dapat diubah." },
        { status: 404 },
      );
    }

    return Response.json({ user: updatedUser });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update user");
  }
}

export async function DELETE(_request, { params }) {
  const currentUser = await requireApiUser(["superadmin"]);
  if (isApiResponse(currentUser)) {
    return currentUser;
  }

  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
    return invalidInputResponse("ID pengguna tidak valid.");
  }

  if (id === currentUser.id) {
    return invalidInputResponse("Akun yang sedang digunakan tidak dapat dihapus.");
  }

  try {
    const sql = getSql();
    const [deletedUser] = await sql`
      DELETE FROM users
      WHERE id = ${id}::uuid
        AND (
          role <> 'superadmin'
          OR EXISTS (
            SELECT 1
            FROM users AS remaining_superadmin
            WHERE remaining_superadmin.role = 'superadmin'
              AND remaining_superadmin.is_active = TRUE
              AND remaining_superadmin.id <> ${id}::uuid
          )
        )
      RETURNING id
    `;

    if (!deletedUser) {
      return Response.json(
        { error: "Pengguna tidak ditemukan atau superadmin aktif terakhir tidak dapat dihapus." },
        { status: 404 },
      );
    }

    return Response.json({ deleted: true });
  } catch (error) {
    return apiErrorResponse(error, "Failed to delete user");
  }
}
