import bcrypt from "bcryptjs";
import { neon } from "@neondatabase/serverless";

const username = process.env.BOOTSTRAP_SUPERADMIN_USERNAME?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_SUPERADMIN_PASSWORD;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL belum diatur.");
}

if (!username || !/^[a-z0-9._-]{1,64}$/.test(username)) {
  throw new Error("BOOTSTRAP_SUPERADMIN_USERNAME harus berisi 1-64 huruf, angka, titik, garis bawah, atau tanda hubung.");
}

if (!password || password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
  throw new Error("Kata sandi bootstrap harus minimal 12 karakter dan maksimal 72 byte.");
}

const sql = neon(process.env.DATABASE_URL);
const passwordHash = await bcrypt.hash(password, 12);
const [created] = await sql`
  INSERT INTO users (username, password_hash, role)
  VALUES (${username}, ${passwordHash}, 'superadmin')
  ON CONFLICT DO NOTHING
  RETURNING id
`;

if (created) {
  console.log(`Akun superadmin ${username} berhasil dibuat.`);
} else {
  const [existing] = await sql`
    SELECT role FROM users WHERE lower(username) = ${username} LIMIT 1
  `;

  if (existing?.role === "superadmin") {
    console.log(`Akun superadmin ${username} sudah tersedia; tidak ada perubahan.`);
  } else {
    throw new Error("Nama pengguna tersebut sudah digunakan oleh akun non-superadmin.");
  }
}
