import {
  apiErrorResponse,
  invalidInputResponse,
  invalidJsonResponse,
} from "../../../../lib/api-errors";
import { isApiResponse, requireApiUser, WRITE_ROLES } from "../../../../lib/auth";
import { getSql } from "../../../../lib/db";
import { isValidStudentPhoto } from "../../../../lib/student-photo";

export async function PUT(request, { params }) {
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

  const { nis } = await params;
  const hasPhotoUrl = Object.prototype.hasOwnProperty.call(body, "photoUrl");
  const photoUrl = hasPhotoUrl ? body.photoUrl : null;
  const student = {
    name: typeof body.name === "string" ? body.name.trim() : "",
    level: typeof body.level === "string" ? body.level : "",
    room: typeof body.room === "string" ? body.room.trim() : "",
    status: typeof body.status === "string" ? body.status : "",
  };

  if (hasPhotoUrl && !isValidStudentPhoto(photoUrl)) {
    return invalidInputResponse("Foto harus JPG, PNG, atau WebP dengan ukuran maksimal 1 MB.");
  }

  if (!student.name || !student.room) {
    return invalidInputResponse("Nama dan kamar wajib diisi.");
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
    const [updatedStudent] = await sql`
      UPDATE students
      SET name = ${student.name},
          level = ${student.level},
          room = ${student.room},
          status = ${student.status},
          photo_url = COALESCE(${photoUrl}::text, photo_url),
          updated_at = NOW()
      WHERE nis = ${nis}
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

    if (!updatedStudent) {
      return Response.json({ error: "Data santri tidak ditemukan." }, { status: 404 });
    }

    return Response.json({ student: updatedStudent });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update student");
  }
}

export async function DELETE(_request, { params }) {
  const user = await requireApiUser(WRITE_ROLES);
  if (isApiResponse(user)) {
    return user;
  }

  const { nis } = await params;

  try {
    const sql = getSql();
    const [deletedStudent] = await sql`
      DELETE FROM students
      WHERE nis = ${nis}
      RETURNING nis
    `;

    if (!deletedStudent) {
      return Response.json({ error: "Data santri tidak ditemukan." }, { status: 404 });
    }

    return Response.json({ deleted: true });
  } catch (error) {
    return apiErrorResponse(error, "Failed to delete student");
  }
}
