import {
  apiErrorResponse,
  invalidInputResponse,
  invalidJsonResponse,
} from "../../../../lib/api-errors";
import { isApiResponse, requireApiUser, WRITE_ROLES } from "../../../../lib/auth";
import { getSql } from "../../../../lib/db";

const MAX_IMPORT_ROWS = 500;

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

  if (!body || typeof body !== "object" || !Array.isArray(body.students)) {
    return invalidInputResponse("Daftar santri untuk diimpor tidak valid.");
  }

  const students = body.students;
  if (students.length === 0 || students.length > MAX_IMPORT_ROWS) {
    return invalidInputResponse(`Impor harus berisi 1 sampai ${MAX_IMPORT_ROWS} baris santri.`);
  }

  const seenNis = new Set();
  const cleanStudents = [];
  for (const [index, row] of students.entries()) {
    if (!row || typeof row !== "object" || Array.isArray(row)) {
      return invalidInputResponse(`Data pada baris ${index + 2} tidak valid.`);
    }

    const nis = typeof row.nis === "string" ? row.nis.trim() : "";
    const name = typeof row.name === "string" ? row.name.trim() : "";
    const level = typeof row.level === "string" ? row.level.trim() : "";
    const room = typeof row.room === "string" ? row.room.trim() : "";
    const status = typeof row.status === "string" ? row.status.trim() : "";

    if (!nis || nis.length > 100 || !name || name.length > 200 || !room || room.length > 100) {
      return invalidInputResponse(`NIS, nama, atau kamar pada baris ${index + 2} kosong atau terlalu panjang.`);
    }

    if (!["MTs", "MA"].includes(level)) {
      return invalidInputResponse(`Jenjang pada baris ${index + 2} harus MTs atau MA.`);
    }

    if (!["Aktif", "Tidak Aktif"].includes(status)) {
      return invalidInputResponse(`Status pada baris ${index + 2} harus Aktif atau Tidak Aktif.`);
    }

    if (seenNis.has(nis)) {
      return invalidInputResponse(`NIS ${nis} muncul lebih dari sekali dalam file impor.`);
    }
    seenNis.add(nis);
    cleanStudents.push({ nis, name, level, room, status });
  }

  try {
    const sql = getSql();
    await sql`
      ALTER TABLE students
      ADD COLUMN IF NOT EXISTS photo_url TEXT NOT NULL DEFAULT ''
    `;
    const inserted = await sql`
      INSERT INTO students (nis, name, level, room, status)
      SELECT incoming.nis, incoming.name, incoming.level, incoming.room, incoming.status
      FROM json_to_recordset(${JSON.stringify(cleanStudents)}::json) AS incoming(
        nis TEXT,
        name TEXT,
        level TEXT,
        room TEXT,
        status TEXT
      )
      ON CONFLICT (nis) DO NOTHING
      RETURNING nis
    `;
    const insertedNis = new Set(inserted.map((student) => student.nis));
    const duplicates = cleanStudents
      .filter((student) => !insertedNis.has(student.nis.trim()))
      .map((student) => student.nis.trim());

    return Response.json({ imported: inserted.length, duplicates });
  } catch (error) {
    return apiErrorResponse(error, "Failed to import students");
  }
}
