import {
  apiErrorResponse,
  invalidInputResponse,
  invalidJsonResponse,
} from "../../../lib/api-errors";
import { isApiResponse, requireApiUser, WRITE_ROLES } from "../../../lib/auth";
import { getSql } from "../../../lib/db";

const permissionStatuses = ["Menunggu", "Disetujui", "Ditolak"];

function isValidDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) &&
    new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
}

export async function GET() {
  const user = await requireApiUser();
  if (isApiResponse(user)) {
    return user;
  }

  try {
    const sql = getSql();
    const permissions = await sql`
      SELECT
        id,
        student_nis AS "studentNis",
        student_name AS "studentName",
        TO_CHAR(permission_date, 'YYYY-MM-DD') AS date,
        reason,
        status,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM student_permissions
      ORDER BY permission_date DESC, created_at DESC
    `;

    return Response.json({ permissions });
  } catch (error) {
    return apiErrorResponse(error, "Failed to fetch student permissions");
  }
}

export async function POST(request) {
  const user = await requireApiUser(WRITE_ROLES);
  if (isApiResponse(user)) {
    return user;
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
  const status = typeof body.status === "string" ? body.status : "Menunggu";

  if (!studentNis || !isValidDate(date) || !reason) {
    return invalidInputResponse("Santri, tanggal, dan alasan izin wajib diisi.");
  }

  if (!permissionStatuses.includes(status)) {
    return invalidInputResponse("Status perizinan tidak valid.");
  }

  try {
    const sql = getSql();
    const [permission] = await sql`
      INSERT INTO student_permissions (student_nis, student_name, permission_date, reason, status)
      SELECT nis, name, ${date}::date, ${reason}, ${status}
      FROM students
      WHERE nis = ${studentNis}
      RETURNING
        id,
        student_nis AS "studentNis",
        student_name AS "studentName",
        TO_CHAR(permission_date, 'YYYY-MM-DD') AS date,
        reason,
        status,
        created_at AS "createdAt",
        updated_at AS "updatedAt"
    `;

    if (!permission) {
      return Response.json({ error: "Santri tidak ditemukan." }, { status: 404 });
    }

    return Response.json({ permission }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to create student permission");
  }
}
