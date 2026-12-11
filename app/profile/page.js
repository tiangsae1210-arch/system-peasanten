
"use client";

import { useState } from "react";
import { CalendarDays, Camera, KeyRound, ShieldCheck, UserCircle } from "lucide-react";
import Sidebar from "../components/sidebar";
import { usePesantrenData } from "../components/pesantren-data-provider";

const roleLabels = {
  superadmin: "Superadmin",
  admin: "Admin",
  user: "Pengguna",
};

export default function Profile() {
  const { currentUser, refreshSession } = usePesantrenData();
  const canChangeCredentials = currentUser?.role === "superadmin";
  const [username, setUsername] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [avatar, setAvatar] = useState(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function saveProfile(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (canChangeCredentials && newPassword && newPassword !== confirmPassword) {
      setError("Konfirmasi kata sandi baru tidak sama.");
      return;
    }

    if (!currentPassword) {
      setError("Masukkan kata sandi saat ini untuk menyimpan perubahan.");
      return;
    }

    setIsSubmitting(true);

    try {
      const form = new FormData();
      form.append("currentPassword", currentPassword);
      if (canChangeCredentials) {
        form.append("username", (username || currentUser?.username || "").trim().toLowerCase());
        if (newPassword) form.append("password", newPassword);
      }
      if (avatar) form.append("avatar", avatar);

      const result = await fetch("/api/profile", {
        method: "PATCH",
        body: form,
      });
      const responseBody = await result.json();
      if (!result.ok) {
        throw new Error(responseBody.error || "Profil gagal diperbarui.");
      }
      await refreshSession();
      if (canChangeCredentials) {
        setUsername((username || currentUser?.username || "").trim().toLowerCase());
      }
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setAvatar(null);
      setAvatarPreview(responseBody.user.avatarUrl || "");
      setNotice("Profil berhasil diperbarui.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function selectAvatar(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Foto harus berupa file JPG, PNG, atau WebP.");
      event.target.value = "";
      return;
    }
    if (file.size > 1024 * 1024) {
      setError("Ukuran foto maksimal 1 MB.");
      event.target.value = "";
      return;
    }

    setError("");
    setAvatar(file);
    setAvatarPreview(URL.createObjectURL(file));
  }

  const createdAt = currentUser?.createdAt
    ? new Intl.DateTimeFormat("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }).format(new Date(currentUser.createdAt))
    : "-";

  return (
    <div className="min-h-screen bg-[#f2faf7]">
      <Sidebar />
      <main className="px-4 pb-8 pt-24 sm:px-6 md:ml-56 md:px-8 md:pt-7">
        <header className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <UserCircle size={20} />
          </span>
          <div>
            <h1 className="text-xl font-bold text-emerald-800">Profil Admin</h1>
            <p className="mt-1 text-xs text-slate-500">
              Kelola identitas dan keamanan akun Anda.
            </p>
          </div>
        </header>

        {(error || notice) && (
          <p
            role={error ? "alert" : "status"}
            className={`mb-5 rounded-xl border p-4 text-sm ${
              error
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {error || notice}
          </p>
        )}

        <div className="grid gap-6 xl:grid-cols-[320px_minmax(0,1fr)]">
          <section className="rounded-xl border border-emerald-100 bg-white p-6 shadow-sm">
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                {avatarPreview || currentUser?.avatarUrl ? (
                  <img
                    src={avatarPreview || currentUser.avatarUrl}
                    alt="Foto profil"
                    className="h-24 w-24 rounded-full object-cover ring-4 ring-emerald-100"
                  />
                ) : (
                  <span className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100 text-emerald-700 ring-4 ring-emerald-50">
                    <UserCircle size={46} />
                  </span>
                )}
              </div>
              <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">
                <Camera size={15} />
                Ganti foto profil
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={selectAvatar}
                  className="hidden"
                />
              </label>
              <h2 className="mt-4 font-bold text-slate-800">{currentUser?.username || "-"}</h2>
              <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                <ShieldCheck size={14} />
                {roleLabels[currentUser?.role] || currentUser?.role || "-"}
              </span>
            </div>

            <div className="mt-6 space-y-4 border-t border-slate-100 pt-5">
              <div className="flex items-start gap-3">
                <UserCircle size={17} className="mt-0.5 text-slate-400" />
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">Nama pengguna</p>
                  <p className="mt-1 break-all text-sm text-slate-700">{currentUser?.username || "-"}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <CalendarDays size={17} className="mt-0.5 text-slate-400" />
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">Terdaftar sejak</p>
                  <p className="mt-1 text-sm text-slate-700">{createdAt}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck size={17} className="mt-0.5 text-slate-400" />
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-slate-400">Status akun</p>
                  <p className="mt-1 text-sm font-medium text-emerald-700">Aktif</p>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-emerald-800">
              <KeyRound size={18} />
              Pengaturan akun
            </h2>
            <form onSubmit={saveProfile} className="mt-5 max-w-xl space-y-5">
              {canChangeCredentials ? (
                <>
                  <label className="block text-xs font-medium text-slate-700">
                    Nama pengguna
                    <input
                      required
                      type="text"
                      maxLength={64}
                      autoComplete="username"
                      value={username || currentUser?.username || ""}
                      onChange={(event) => setUsername(event.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                    />
                  </label>

                  <div className="border-t border-slate-100 pt-5">
                    <p className="mb-3 text-xs font-semibold text-slate-700">Ganti kata sandi</p>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="block text-xs font-medium text-slate-700">
                        Kata sandi baru
                        <input
                          type="password"
                          minLength={12}
                          maxLength={72}
                          autoComplete="new-password"
                          value={newPassword}
                          onChange={(event) => setNewPassword(event.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                        />
                      </label>
                      <label className="block text-xs font-medium text-slate-700">
                        Konfirmasi kata sandi
                        <input
                          type="password"
                          minLength={12}
                          maxLength={72}
                          autoComplete="new-password"
                          value={confirmPassword}
                          onChange={(event) => setConfirmPassword(event.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                        />
                      </label>
                    </div>
                  </div>
                </>
              ) : (
                <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-xs text-slate-600">
                  Hanya superadmin yang dapat mengubah nama pengguna dan kata sandi.
                </p>
              )}

              <label className="block text-xs font-medium text-slate-700">
                Kata sandi saat ini
                <input
                  required
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
                <span className="mt-1 block text-[10px] text-slate-400">
                  Diperlukan untuk memastikan hanya pemilik akun yang dapat mengubah profil.
                </span>
              </label>

              <button
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
              >
                {isSubmitting ? "Menyimpan..." : "Simpan perubahan"}
              </button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
