import bcrypt from "bcryptjs";
import { neon } from "@neondatabase/serverless";

const email = process.env.BOOTSTRAP_SUPERADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.BOOTSTRAP_SUPERADMIN_PASSWORD;

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL belum diatur.");
}

if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
  throw new Error("BOOTSTRAP_SUPERADMIN_EMAIL harus berupa email yang valid.");
}

if (!password || password.length < 12 || Buffer.byteLength(password, "utf8") > 72) {
  throw new Error("Kata sandi bootstrap harus minimal 12 karakter dan maksimal 72 byte.");
}

const sql = neon(process.env.DATABASE_URL);
const passwordHash = await bcrypt.hash(password, 12);
const [created] = await sql`
  INSERT INTO users (email, password_hash, role)
  VALUES (${email}, ${passwordHash}, 'superadmin')
  ON CONFLICT (email) DO NOTHING
  RETURNING id
`;

if (created) {
  console.log(`Akun superadmin ${email} berhasil dibuat.`);
} else {
  const [existing] = await sql`
    SELECT role FROM users WHERE email = ${email} LIMIT 1
  `;

  if (existing?.role === "superadmin") {
    console.log(`Akun superadmin ${email} sudah tersedia; tidak ada perubahan.`);
  } else {
    throw new Error("Email tersebut sudah digunakan oleh akun non-superadmin.");
  }
}
