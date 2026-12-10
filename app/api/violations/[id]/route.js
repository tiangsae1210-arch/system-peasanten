import { apiErrorResponse } from "../../../../lib/api-errors";
import { isApiResponse, requireApiUser, WRITE_ROLES } from "../../../../lib/auth";
import { getSql } from "../../../../lib/db";

export async function DELETE(_request, { params }) {
  const user = await requireApiUser(WRITE_ROLES);
  if (isApiResponse(user)) {
    return user;
  }

  const { id } = await params;

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
    return Response.json({ error: "ID catatan pelanggaran tidak valid." }, { status: 400 });
  }

  try {
    const sql = getSql();
    const [deletedViolation] = await sql`
      DELETE FROM violations
      WHERE id = ${id}::uuid
      RETURNING id
    `;

    if (!deletedViolation) {
      return Response.json({ error: "Catatan pelanggaran tidak ditemukan." }, { status: 404 });
    }

    return Response.json({ deleted: true });
  } catch (error) {
    return apiErrorResponse(error, "Failed to delete violation");
  }
}
