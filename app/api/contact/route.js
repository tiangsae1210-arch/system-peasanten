import {
  apiErrorResponse,
  invalidInputResponse,
  invalidJsonResponse,
} from "../../../lib/api-errors";
import { isApiResponse, requireApiUser, WRITE_ROLES } from "../../../lib/auth";
import { getSql } from "../../../lib/db";
import { isValidPhoneNumber, normalizePhoneNumber } from "../../../lib/phone";

function mapContact(contact) {
  if (!contact) {
    return {
      name: "Modern Amanah",
      description: "Silakan hubungi pengelola pondok pesantren untuk bantuan atau informasi.",
      address: "",
      phone: "",
      email: "",
      mapsUrl: "",
      officeHours: "",
    };
  }

  return {
    name: contact.name,
    description: contact.description,
    address: contact.address,
    phone: normalizePhoneNumber(contact.phone),
    email: contact.email,
    mapsUrl: contact.mapsUrl,
    officeHours: contact.officeHours,
  };
}

export async function GET() {
  const currentUser = await requireApiUser();
  if (isApiResponse(currentUser)) {
    return currentUser;
  }

  try {
    const sql = getSql();
    await sql`
      CREATE TABLE IF NOT EXISTS contact_settings (
        id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        name TEXT NOT NULL DEFAULT 'Modern Amanah',
        description TEXT NOT NULL DEFAULT 'Silakan hubungi pengelola pondok pesantren untuk bantuan atau informasi.',
        address TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        maps_url TEXT NOT NULL DEFAULT '',
        office_hours TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`INSERT INTO contact_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING`;

    const [contact] = await sql`
      SELECT name, description, address, phone, email,
             maps_url AS "mapsUrl", office_hours AS "officeHours"
      FROM contact_settings
      WHERE id = 1
    `;

    return Response.json({
      contact: mapContact(contact),
    });
  } catch (error) {
    return apiErrorResponse(error, "Failed to fetch contact settings");
  }
}

export async function PUT(request) {
  const currentUser = await requireApiUser(WRITE_ROLES);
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
    return invalidInputResponse("Data kontak tidak valid.");
  }

  const contact = {
    name: typeof body.name === "string" ? body.name.trim() : "",
    description: typeof body.description === "string" ? body.description.trim() : "",
    address: typeof body.address === "string" ? body.address.trim() : "",
    phone: normalizePhoneNumber(typeof body.phone === "string" ? body.phone.trim() : ""),
    email: typeof body.email === "string" ? body.email.trim().toLowerCase() : "",
    mapsUrl: typeof body.mapsUrl === "string" ? body.mapsUrl.trim() : "",
    officeHours: typeof body.officeHours === "string" ? body.officeHours.trim() : "",
  };

  if (!contact.name) {
    return invalidInputResponse("Nama lembaga wajib diisi.");
  }

  if (typeof body.phone === "string" && body.phone.trim() && !isValidPhoneNumber(contact.phone)) {
    return invalidInputResponse("Nomor telepon tidak valid. Gunakan 8-15 digit dengan kode negara.");
  }

  if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) {
    return invalidInputResponse("Format email tidak valid.");
  }

  if (
    contact.mapsUrl &&
    !/^https:\/\/(www\.)?(google\.com\/maps|maps\.google\.com|goo\.gl\/maps)/i.test(contact.mapsUrl)
  ) {
    return invalidInputResponse("URL Google Maps tidak valid.");
  }

  try {
    const sql = getSql();
    await sql`
      CREATE TABLE IF NOT EXISTS contact_settings (
        id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        name TEXT NOT NULL DEFAULT 'Modern Amanah',
        description TEXT NOT NULL DEFAULT 'Silakan hubungi pengelola pondok pesantren untuk bantuan atau informasi.',
        address TEXT NOT NULL DEFAULT '',
        phone TEXT NOT NULL DEFAULT '',
        email TEXT NOT NULL DEFAULT '',
        maps_url TEXT NOT NULL DEFAULT '',
        office_hours TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `;
    await sql`INSERT INTO contact_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING`;
    const [updatedContact] = await sql`
      UPDATE contact_settings
      SET name = ${contact.name},
          description = ${contact.description},
          address = ${contact.address},
          phone = ${contact.phone},
          email = ${contact.email},
          maps_url = ${contact.mapsUrl},
          office_hours = ${contact.officeHours},
          updated_at = NOW()
      WHERE id = 1
      RETURNING name, description, address, phone, email,
                maps_url AS "mapsUrl", office_hours AS "officeHours"
    `;

    return Response.json({ contact: mapContact(updatedContact) });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update contact settings");
  }
}
