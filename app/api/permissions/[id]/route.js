import {
  apiErrorResponse,
  invalidInputResponse,
  invalidJsonResponse,
} from "../../../../lib/api-errors";
import { isApiResponse, requireApiUser, WRITE_ROLES } from "../../../../lib/auth";
import { getSql } from "../../../../lib/db";

const permissionStatuses = ["Menunggu", "Disetujui", "Ditolak"];

function isValidDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) &&
    new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
}

export async function PUT(request, { params }) {
  const user = await requireApiUser(WRITE_ROLES);
  if (isApiResponse(user)) {
    return user;
  }

  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return invalidInputResponse("ID perizinan tidak valid.");
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return invalidJsonResponse();
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return invalidInputResponse("Data perizinan tidak valid.");
  }

  const studentNis = typeof body.studentNis === "string" ? body.studentNis.trim() : "";
  const date = typeof body.date === "string" ? body.date : "";
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  const status = typeof body.status === "string" ? body.status : "";

  if (!studentNis || !isValidDate(date) || !reason) {
    return invalidInputResponse("Santri, tanggal, dan alasan izin wajib diisi.");
  }

  if (!permissionStatuses.includes(status)) {
    return invalidInputResponse("Status perizinan tidak valid.");
  }

  try {
    const sql = getSql();
    const [permission] = await sql`
      UPDATE student_permissions AS p
      SET student_nis = s.nis,
          student_name = s.name,
          permission_date = ${date}::date,
          reason = ${reason},
          status = ${status},
          updated_at = NOW()
      FROM students AS s
      WHERE p.id = ${id}::uuid
        AND s.nis = ${studentNis}
      RETURNING
        p.id,
        p.student_nis AS "studentNis",
        p.student_name AS "studentName",
        TO_CHAR(p.permission_date, 'YYYY-MM-DD') AS date,
        p.reason,
        p.status,
        p.created_at AS "createdAt",
        p.updated_at AS "updatedAt"
    `;

    if (!permission) {
      return Response.json(
        { error: "Data perizinan atau santri tidak ditemukan." },
        { status: 404 },
      );
    }

    return Response.json({ permission });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update student permission");
  }
}

export async function DELETE(_request, { params }) {
  const user = await requireApiUser(WRITE_ROLES);
  if (isApiResponse(user)) {
    return user;
  }

  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return invalidInputResponse("ID perizinan tidak valid.");
  }

  try {
    const sql = getSql();
    const [deletedPermission] = await sql`
      DELETE FROM student_permissions
      WHERE id = ${id}::uuid
      RETURNING id
    `;

    if (!deletedPermission) {
      return Response.json({ error: "Data perizinan tidak ditemukan." }, { status: 404 });
    }

    return Response.json({ deleted: true });
  } catch (error) {
    return apiErrorResponse(error, "Failed to delete student permission");
  }
}
