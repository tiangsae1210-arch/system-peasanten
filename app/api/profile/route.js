import bcrypt from "bcryptjs";
import {
  apiErrorResponse,
  invalidInputResponse,
  invalidJsonResponse,
} from "../../../lib/api-errors";
import { isApiResponse, requireApiUser } from "../../../lib/auth";
import { getSql } from "../../../lib/db";

function isValidEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function PATCH(request) {
  const currentUser = await requireApiUser();
  if (isApiResponse(currentUser)) {
    return currentUser;
  }

  let body;
  let avatarUrl = undefined;

  if (request.headers.get("content-type")?.includes("multipart/form-data")) {
    let form;
    try {
      form = await request.formData();
    } catch {
      return invalidJsonResponse();
    }

    body = {
      email: typeof form.get("email") === "string" ? form.get("email").trim().toLowerCase() : "",
      currentPassword: typeof form.get("currentPassword") === "string" ? form.get("currentPassword") : "",
      password: typeof form.get("password") === "string" ? form.get("password") : "",
    };

    const avatar = form.get("avatar");
    if (avatar instanceof File && avatar.size > 0) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(avatar.type)) {
        return invalidInputResponse("Foto harus berupa file JPG, PNG, atau WebP.");
      }
      if (avatar.size > 1024 * 1024) {
        return invalidInputResponse("Ukuran foto maksimal 1 MB.");
      }
      avatarUrl = `data:${avatar.type};base64,${Buffer.from(await avatar.arrayBuffer()).toString("base64")}`;
    }
  } else {
    try {
      body = await request.json();
    } catch {
      return invalidJsonResponse();
    }
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return invalidInputResponse("Data profil tidak valid.");
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!isValidEmail(email)) {
    return invalidInputResponse("Masukkan alamat email yang valid.");
  }

  if (!currentPassword) {
    return invalidInputResponse("Kata sandi saat ini wajib diisi.");
  }

  if (password && (password.length < 12 || Buffer.byteLength(password, "utf8") > 72)) {
    return invalidInputResponse("Kata sandi baru harus minimal 12 karakter dan maksimal 72 byte.");
  }

  try {
    const sql = getSql();
    await sql`
      ALTER TABLE users
      ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT ''
    `;
    const [account] = await sql`
      SELECT id, password_hash
      FROM users
      WHERE id = ${currentUser.id}::uuid
        AND is_active = TRUE
      LIMIT 1
    `;

    if (!account?.password_hash || !(await bcrypt.compare(currentPassword, account.password_hash))) {
      return Response.json(
        {
          error: account
            ? "Akun ini belum memiliki kata sandi. Hubungi superadmin untuk mengatur akses."
            : "Kata sandi saat ini salah.",
        },
        { status: 401 },
      );
    }

    const passwordHash = password ? await bcrypt.hash(password, 12) : null;
    let updatedUser;

    if (avatarUrl) {
      [updatedUser] = await sql`
        UPDATE users
        SET email = ${email},
            password_hash = COALESCE(${passwordHash}::text, password_hash),
            avatar_url = ${avatarUrl}::text,
            updated_at = NOW()
        WHERE id = ${account.id}::uuid
        RETURNING id, email, role, avatar_url AS "avatarUrl", is_active AS "isActive",
                  created_at AS "createdAt", updated_at AS "updatedAt"
      `;
    } else {
      [updatedUser] = await sql`
        UPDATE users
        SET email = ${email},
            password_hash = COALESCE(${passwordHash}::text, password_hash),
            updated_at = NOW()
        WHERE id = ${account.id}::uuid
        RETURNING id, email, role, avatar_url AS "avatarUrl", is_active AS "isActive",
                  created_at AS "createdAt", updated_at AS "updatedAt"
      `;
    }

    return Response.json({ user: updatedUser });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update profile");
  }
}
