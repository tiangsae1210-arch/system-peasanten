import {
  apiErrorResponse,
  invalidInputResponse,
  invalidJsonResponse,
} from "../../../../lib/api-errors";
import { isApiResponse, requireApiUser } from "../../../../lib/auth";
import { getSql } from "../../../../lib/db";

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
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
  const email = body.email === undefined
    ? undefined
    : typeof body.email === "string"
      ? body.email.trim().toLowerCase()
      : "";

  if (role !== undefined && !["admin", "user"].includes(role)) {
    return invalidInputResponse("Role hanya dapat berupa admin atau user.");
  }

  if (email !== undefined && !isValidEmail(email)) {
    return invalidInputResponse("Masukkan alamat email yang valid.");
  }

  if (isActive !== undefined && typeof isActive !== "boolean") {
    return invalidInputResponse("Status akun tidak valid.");
  }

  if (role === undefined && isActive === undefined && email === undefined) {
    return invalidInputResponse("Tidak ada perubahan yang dikirim.");
  }

  try {
    const sql = getSql();
    const [updatedUser] = await sql`
      UPDATE users
      SET email = COALESCE(${email ?? null}, email),
          role = COALESCE(${role ?? null}, role),
          is_active = COALESCE(${isActive ?? null}, is_active),
          updated_at = NOW()
      WHERE id = ${id}::uuid
        AND role <> 'superadmin'
      RETURNING id, email, role, is_active AS "isActive", created_at AS "createdAt"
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
        AND role <> 'superadmin'
      RETURNING id
    `;

    if (!deletedUser) {
      return Response.json(
        { error: "Pengguna tidak ditemukan atau tidak dapat dihapus." },
        { status: 404 },
      );
    }

    return Response.json({ deleted: true });
  } catch (error) {
    return apiErrorResponse(error, "Failed to delete user");
  }
}
