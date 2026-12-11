-- PANDUAN
-- Jalankan seluruh file ini di SQL Editor Neon. File ini aman dijalankan ulang.
-- Nama tabel dan kolom tetap mengikuti aplikasi agar fitur tetap berfungsi.

-- DATA SANTRI
-- Jika database masih memakai tabel "santri", ubah namanya agar cocok dengan aplikasi.
DO $$
BEGIN
  IF to_regclass('public.students') IS NULL
     AND to_regclass('public.santri') IS NOT NULL THEN
    ALTER TABLE public.santri RENAME TO students;
  END IF;
END;
$$;

-- Tabel utama untuk menyimpan data santri.
-- nis: nomor induk santri, level: jenjang, room: kamar, status: Aktif atau Tidak Aktif.
CREATE TABLE IF NOT EXISTS students (
  nis TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  level TEXT NOT NULL CHECK (level IN ('MTs', 'MA')),
  room TEXT NOT NULL,
  status TEXT NOT NULL,
  photo_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE students
  ADD COLUMN IF NOT EXISTS photo_url TEXT NOT NULL DEFAULT '';

-- Hapus aturan status lama agar aturan status yang baru dapat dipasang.
DO $$
DECLARE
  status_constraint RECORD;
BEGIN
  FOR status_constraint IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.students'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%status%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.students DROP CONSTRAINT %I',
      status_constraint.conname
    );
  END LOOP;
END;
$$;

-- Status "Izin" lama diubah menjadi "Aktif" karena perizinan dicatat di tabel terpisah.
UPDATE students
SET status = 'Aktif'
WHERE status = 'Izin';

-- Status santri hanya boleh "Aktif" atau "Tidak Aktif".
ALTER TABLE students
  ADD CONSTRAINT students_status_check
  CHECK (status IN ('Aktif', 'Tidak Aktif'));

-- SESUAIKAN CATATAN PELANGGARAN LAMA
-- Ganti nama kolom lama agar cocok dengan kolom yang digunakan aplikasi.
DO $$
BEGIN
  IF to_regclass('public.violations') IS NOT NULL THEN
    IF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'violations'
        AND column_name = 'santri_nis'
    ) AND NOT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'violations'
        AND column_name = 'student_nis'
    ) THEN
      ALTER TABLE public.violations RENAME COLUMN santri_nis TO student_nis;
    END IF;

    IF EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'violations'
        AND column_name = 'santri_name'
    ) AND NOT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'violations'
        AND column_name = 'student_name'
    ) THEN
      ALTER TABLE public.violations RENAME COLUMN santri_name TO student_name;
    END IF;
  END IF;
END;
$$;

-- Catatan pelanggaran santri. Jika data santri dihapus, catatan tetap tersimpan.
CREATE TABLE IF NOT EXISTS violations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_nis TEXT REFERENCES students(nis) ON DELETE SET NULL,
  student_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (
    category IN ('Kedisiplinan', 'Kebersihan', 'Bahasa', 'Lainnya')
  ),
  violation_date DATE NOT NULL,
  note TEXT NOT NULL,
  follow_up TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indeks membantu pencarian catatan berdasarkan tanggal dan NIS.
CREATE INDEX IF NOT EXISTS violations_date_idx
  ON violations (violation_date DESC);

DROP INDEX IF EXISTS violations_santri_nis_idx;

CREATE INDEX IF NOT EXISTS violations_student_nis_idx
  ON violations (student_nis);

-- PERIZINAN SANTRI
-- Nama santri disimpan juga sebagai salinan agar riwayat izin tetap terbaca.
CREATE TABLE IF NOT EXISTS student_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  student_nis TEXT NOT NULL,
  student_name TEXT NOT NULL,
  permission_date DATE NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Menunggu'
    CHECK (status IN ('Menunggu', 'Disetujui', 'Ditolak')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS student_permissions_date_idx
  ON student_permissions (permission_date DESC);

-- AKUN PENGGUNA
-- password_hash berisi kata sandi yang sudah diacak, bukan kata sandi asli.
-- role menentukan hak akses: superadmin, admin, atau user.
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT,
  email TEXT,
  password_hash TEXT,
  role TEXT NOT NULL CHECK (role IN ('superadmin', 'admin', 'user')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  avatar_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS username TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS password_hash TEXT,
  ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS avatar_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Beri akun lama nama pengguna dari bagian email sebelum @.
-- Jika nama yang sama dipakai lebih dari sekali, tambahkan suffix ID agar unik.
WITH legacy_users AS (
  SELECT
    id,
    COALESCE(
      NULLIF(
        LEFT(
          REGEXP_REPLACE(LOWER(SPLIT_PART(COALESCE(email, ''), '@', 1)), '[^a-z0-9._-]', '_', 'g'),
          40
        ),
        ''
      ),
      'user'
    ) AS base_username
  FROM users
  WHERE username IS NULL OR BTRIM(username) = ''
),
ranked_users AS (
  SELECT
    id,
    base_username,
    COUNT(*) OVER (PARTITION BY base_username) AS name_count
  FROM legacy_users
)
UPDATE users AS account
SET username = CASE
  WHEN ranked_users.name_count = 1 THEN ranked_users.base_username
  ELSE LEFT(ranked_users.base_username, 30) || '_' ||
       REPLACE(ranked_users.id::TEXT, '-', '')
END
FROM ranked_users
WHERE account.id = ranked_users.id;

ALTER TABLE users
  ALTER COLUMN username SET NOT NULL,
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN password_hash DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS users_username_lower_idx
  ON users (LOWER(username));

-- PENGATURAN KONTAK PESANTREN
-- Hanya ada satu baris pengaturan; nilai awal diisi dengan data kosong/default.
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
);

INSERT INTO contact_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;
