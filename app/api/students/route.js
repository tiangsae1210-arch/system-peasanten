import {
  apiErrorResponse,
  invalidInputResponse,
  invalidJsonResponse,
} from "../../../lib/api-errors";
import { isApiResponse, requireApiUser, WRITE_ROLES } from "../../../lib/auth";
import { getSql } from "../../../lib/db";
import { isValidStudentPhoto } from "../../../lib/student-photo";

export async function GET() {
  const user = await requireApiUser();
  if (isApiResponse(user)) {
    return user;
  }

  try {
    const sql = getSql();
    await sql`
      ALTER TABLE students
      ADD COLUMN IF NOT EXISTS photo_url TEXT NOT NULL DEFAULT ''
    `;
    const students = await sql`
      SELECT
        nis,
        name,
        level,
        room,
        status,
        photo_url AS "photoUrl",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
      FROM students
      ORDER BY name ASC
    `;

    return Response.json({ students });
  } catch (error) {
    return apiErrorResponse(error, "Failed to fetch students");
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
    return invalidInputResponse("Data santri tidak valid.");
  }

  const student = {
    nis: typeof body.nis === "string" ? body.nis.trim() : "",
    name: typeof body.name === "string" ? body.name.trim() : "",
    level: typeof body.level === "string" ? body.level : "",
    room: typeof body.room === "string" ? body.room.trim() : "",
    status: typeof body.status === "string" ? body.status : "",
    photoUrl: typeof body.photoUrl === "string" ? body.photoUrl : "",
  };

  if (body.photoUrl !== undefined && !isValidStudentPhoto(body.photoUrl)) {
    return invalidInputResponse("Foto harus JPG, PNG, atau WebP dengan ukuran maksimal 1 MB.");
  }

  if (!student.nis || !student.name || !student.room) {
    return invalidInputResponse("NIS, nama, dan kamar wajib diisi.");
  }

  if (!["MTs", "MA"].includes(student.level)) {
    return invalidInputResponse("Jenjang harus MTs atau MA.");
  }

  if (!["Aktif", "Tidak Aktif"].includes(student.status)) {
    return invalidInputResponse("Status santri tidak valid.");
  }

  try {
    const sql = getSql();
    await sql`
      ALTER TABLE students
      ADD COLUMN IF NOT EXISTS photo_url TEXT NOT NULL DEFAULT ''
    `;
    const [createdStudent] = await sql`
      INSERT INTO students (nis, name, level, room, status, photo_url)
      VALUES (
        ${student.nis},
        ${student.name},
        ${student.level},
        ${student.room},
        ${student.status},
        ${student.photoUrl}
      )
      RETURNING
        nis,
        name,
        level,
        room,
        status,
        photo_url AS "photoUrl",
        created_at AS "createdAt",
        updated_at AS "updatedAt"
    `;

    return Response.json({ student: createdStudent }, { status: 201 });
  } catch (error) {
    return apiErrorResponse(error, "Failed to create student");
  }
}
