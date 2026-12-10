import {
  apiErrorResponse,
  invalidInputResponse,
  invalidJsonResponse,
} from "../../../lib/api-errors";
import { isApiResponse, requireApiUser, WRITE_ROLES } from "../../../lib/auth";
import { getSql } from "../../../lib/db";

const violationCategories = ["Kedisiplinan", "Kebersihan", "Bahasa", "Lainnya"];

export async function GET() {
  const user = await requireApiUser();
  if (isApiResponse(user)) {
    return user;
  }

  try {
    const sql = getSql();
    const violations = await sql`
      SELECT
        v.id,
        v.student_nis AS "studentNis",
        COALESCE(s.name, v.student_name) AS "studentName",
        v.category,
        TO_CHAR(v.violation_date, 'YYYY-MM-DD') AS date,
        v.note,
        v.follow_up AS "followUp",
        v.created_at AS "createdAt"
      FROM violations v
      LEFT JOIN students s ON s.nis = v.student_nis
      ORDER BY v.violation_date DESC, v.created_at DESC
    `;

    return Response.json({ violations });
  } catch (error) {
    return apiErrorResponse(error, "Failed to fetch violations");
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
    return invalidInputResponse("Data pelanggaran tidak valid.");
  }

  const studentNis = typeof body.studentNis === "string" ? body.studentNis.trim() : "";
  const category = typeof body.category === "string" ? body.category : "";
  const date = typeof body.date === "string" ? body.date : "";
  const note = typeof body.note === "string" ? body.note.trim() : "";
  const followUp = typeof body.followUp === "string" ? body.followUp.trim() : "";
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(`${date}T00:00:00Z`)) &&
    new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;

  if (!studentNis || !note || !validDate) {
    return invalidInputResponse("Santri, tanggal, dan catatan pelanggaran wajib diisi.");
  }

  if (!violationCategories.includes(category)) {
    return invalidInputResponse("Jenis pelanggaran tidak valid.");
  }

  try {
    const sql = getSql();
    const [createdViolation] = await sql`
      INSERT INTO violations (
        student_nis,
        student_name,
        category,
        violation_date,
        note,
        follow_up
      )
      SELECT nis, name, ${category}, ${date}::date, ${note}, ${followUp}
      FROM students
      WHERE nis = ${studentNis}
      RETURNING
        id,
        student_nis AS "studentNis",
        student_name AS "studentName",
        category,
        TO_CHAR(violation_date, 'YYYY-MM-DD') AS date,
        note,
        follow_up AS "followUp",
        created_at AS "createdAt"
    `;

    if (!createdViolation) {
      return Response.json({ error: "Santri tidak ditemukan." }, { status: 404 });
    }

    return Response.json({ violation: createdViolation }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to create violation");
  }
}
