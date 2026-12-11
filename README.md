# Sistem Informasi Pesantren

Aplikasi pengelolaan data santri, perizinan, dan catatan pelanggaran berbasis Next.js dan Neon PostgreSQL.

## Menyiapkan database dan akun

1. Buat project PostgreSQL di [Neon](https://neon.tech/) dan salin connection string pooled dari dashboard Neon.
2. Salin `.env.example` menjadi `.env.local`, lalu isi `DATABASE_URL`, `AUTH_SECRET`, nama pengguna bootstrap superadmin, dan kata sandinya. Gunakan rahasia acak minimal 32 byte untuk `AUTH_SECRET`; jangan commit atau bagikan `.env.local`.
3. Jalankan isi [`database/schema.sql`](./database/schema.sql) melalui SQL Editor Neon untuk membuat tabel dan index. Jalankan ulang schema setelah pembaruan aplikasi agar tabel baru seperti `student_permissions` ikut dibuat. Schema aman dijalankan ulang dan memigrasikan tabel lama `santri` serta kolom pelanggaran ke nama yang digunakan aplikasi. Status santri lama `Izin` dinormalisasi menjadi `Aktif`. Kolom akun yang belum ada akan ditambahkan, dan `password_hash` dapat bernilai `NULL` untuk akun lama yang belum memiliki kata sandi. Nama pengguna akun lama dibuat dari bagian email sebelum `@`; jika ada duplikat, ID akun ditambahkan sebagai suffix. Nama pengguna dapat diperbarui di halaman Profil.
4. Pasang dependency dan buat akun superadmin pertama:

   ```bash
   npm install
   npm run bootstrap:superadmin
   ```

   Script hanya membuat akun jika nama pengguna belum digunakan dan tidak pernah menampilkan kata sandi. Pastikan `BOOTSTRAP_SUPERADMIN_USERNAME` cocok dengan nama pengguna superadmin yang sudah ada agar script tidak membuat akun baru. Setelah selesai, hapus `BOOTSTRAP_SUPERADMIN_PASSWORD` dari `.env.local`.
5. Jalankan aplikasi:

   ```bash
   npm run dev
   ```

Buka [http://localhost:3000](http://localhost:3000) dan masuk memakai akun superadmin tadi. Semua akun masuk menggunakan nama pengguna dan kata sandi. Superadmin dapat membuat akun `admin` (dapat mengubah data santri dan pelanggaran) atau `user` (hanya dapat melihat informasi), mengubah nama pengguna dan role, menonaktifkan, atau menghapus akun dari menu **Pengguna**.

## Import data santri

Di halaman **Data Santri**, admin dan superadmin dapat mengunduh template CSV yang bisa dibuka di Excel, lalu mengimpor file `.csv` atau `.xlsx`. Kolom wajib: `NIS`, `Nama Santri`, `Jenjang`, dan `Kamar`; `Status` bersifat opsional dan otomatis diisi `Aktif` jika kosong. Jenjang harus `MTs` atau `MA`, sedangkan status harus `Aktif` atau `Tidak Aktif`. Maksimal 500 baris per impor. Baris tidak valid dan NIS duplikat dilewati serta ditampilkan sebelum konfirmasi; data santri yang sudah ada tidak ditimpa. Simpan NIS sebagai teks di Excel jika perlu mempertahankan angka nol di depan.

## Akses dan keamanan

- Semua halaman aplikasi dan API data memerlukan login.
- Operasi tambah, ubah, dan hapus data hanya dapat dilakukan oleh `admin` dan `superadmin`; pembatasan diperiksa di API, bukan hanya pada antarmuka.
- Endpoint manajemen pengguna hanya tersedia untuk `superadmin`. Akun superadmin tidak dapat diubah atau dihapus dari antarmuka/API.
- Sesi menggunakan cookie `httpOnly`, bertanda tangan, dan berlaku selama 8 jam. Perubahan akses akun diperiksa kembali dari database pada request API.
- Simpan `DATABASE_URL` dan `AUTH_SECRET` di environment variable deployment. Jangan deploy dengan nilai contoh.

## Endpoint API

- `POST /api/auth/login` (nama pengguna/kata sandi), `GET /api/auth/session`, `POST /api/auth/logout`
- `GET /api/students`; `POST /api/students` (admin/superadmin)
- `POST /api/students/import` (admin/superadmin, maksimal 500 santri)
- `PUT /api/students/:nis`, `DELETE /api/students/:nis` (admin/superadmin)
- `GET /api/violations`; `POST /api/violations` (admin/superadmin)
- `DELETE /api/violations/:id` (admin/superadmin)
- `GET /api/permissions`; `POST /api/permissions` (admin/superadmin)
- `PUT /api/permissions/:id`, `DELETE /api/permissions/:id` (admin/superadmin)
- `/api/users` untuk mengelola akun (superadmin)

## Development checks

```bash
npm run lint
npm run build
```
