import bcrypt from "bcryptjs";
import {
  apiErrorResponse,
  invalidInputResponse,
  invalidJsonResponse,
} from "../../../lib/api-errors";
import { isApiResponse, requireApiUser } from "../../../lib/auth";
import { getSql } from "../../../lib/db";

function isValidUsername(username) {
  return username.length <= 64 && /^[a-z0-9._-]+$/.test(username);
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

    const formUsername = form.get("username");
    body = {
      username: typeof formUsername === "string" ? formUsername.trim().toLowerCase() : undefined,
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

  const username = body.username === undefined
    ? undefined
    : typeof body.username === "string"
      ? body.username.trim().toLowerCase()
      : "";
  const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
  const password = typeof body.password === "string" ? body.password : "";

  if ((username !== undefined || password) && currentUser.role !== "superadmin") {
    return Response.json(
      { error: "Hanya superadmin yang dapat mengubah nama pengguna atau kata sandi." },
      { status: 403 },
    );
  }

  if (username !== undefined && !isValidUsername(username)) {
    return invalidInputResponse("Nama pengguna hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung (maksimal 64 karakter).");
  }

  if (!avatarUrl && username === undefined && !password) {
    return invalidInputResponse("Tidak ada perubahan yang dikirim.");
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
        SET username = COALESCE(${username ?? null}, username),
            password_hash = COALESCE(${passwordHash}::text, password_hash),
            avatar_url = ${avatarUrl}::text,
            updated_at = NOW()
        WHERE id = ${account.id}::uuid
        RETURNING id, username, role, avatar_url AS "avatarUrl", is_active AS "isActive",
                  created_at AS "createdAt", updated_at AS "updatedAt"
      `;
    } else {
      [updatedUser] = await sql`
        UPDATE users
        SET username = COALESCE(${username ?? null}, username),
            password_hash = COALESCE(${passwordHash}::text, password_hash),
            updated_at = NOW()
        WHERE id = ${account.id}::uuid
        RETURNING id, username, role, avatar_url AS "avatarUrl", is_active AS "isActive",
                  created_at AS "createdAt", updated_at AS "updatedAt"
      `;
    }

    return Response.json({ user: updatedUser });
  } catch (error) {
    return apiErrorResponse(error, "Failed to update profile");
  }
}
