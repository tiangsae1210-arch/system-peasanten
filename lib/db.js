import { neon } from "@neondatabase/serverless";

const globalForNeon = globalThis;

export function getSql() {
  if (!process.env.DATABASE_URL) {
    const error = new Error("DATABASE_URL belum diatur.");
    error.code = "DATABASE_URL_MISSING";
    throw error;
  }

  if (!globalForNeon.neonSql) {
    globalForNeon.neonSql = neon(process.env.DATABASE_URL);
  }

  return globalForNeon.neonSql;
}
