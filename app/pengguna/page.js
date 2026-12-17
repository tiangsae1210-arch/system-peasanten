"use client";

import { useEffect, useState } from "react";
import Sidebar from "../components/sidebar";
import { apiRequest } from "../../lib/api-client";
import { Pencil, Plus, Shield, Trash2, UserRound, Users, X } from "lucide-react";

export default function PenggunaPage() {
  const [users, setUsers] = useState([]);
  const [currentUserId, setCurrentUserId] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("user");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editUsername, setEditUsername] = useState("");
  const [editRole, setEditRole] = useState("user");
  const [editIsActive, setEditIsActive] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    apiRequest("/api/users")
      .then(({ users: loadedUsers, currentUserId: loadedCurrentUserId }) => {
        if (active) {
          setUsers(loadedUsers);
          setCurrentUserId(loadedCurrentUserId);
        }
      })
      .catch((loadError) => {
        if (active) {
          setError(loadError.message);
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  async function createUser(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSubmitting(true);

    try {
      const { user } = await apiRequest("/api/users", {
        method: "POST",
        body: JSON.stringify({ username, password, role }),
      });
      setUsers((current) => [...current, user]);
      setUsername("");
      setPassword("");
      setNotice("Akun berhasil dibuat.");
    } catch (createError) {
      setError(createError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function beginEdit(user) {
    setError("");
    setNotice("");
    setEditingUser(user);
    setEditUsername(user.username);
    setEditRole(user.role);
    setEditIsActive(user.isActive);
  }

  async function saveUserEdit(event) {
    event.preventDefault();
    if (!editingUser) return;

    setError("");
    setNotice("");
    setIsUpdating(true);

    try {
      const { user } = await apiRequest(`/api/users/${encodeURIComponent(editingUser.id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          username: editUsername,
          role: editRole,
          isActive: editIsActive,
        }),
      });
      setUsers((current) =>
        current.map((item) => (item.id === editingUser.id ? user : item)),
      );
      setEditingUser(null);
      setNotice("Akun berhasil diperbarui.");
    } catch (updateError) {
      setError(updateError.message);
    } finally {
      setIsUpdating(false);
    }
  }

  async function deleteUser(user) {
    if (!window.confirm(`Hapus akun ${user.username}? Tindakan ini tidak dapat dibatalkan.`)) {
      return;
    }

    setError("");
    setNotice("");

    try {
      await apiRequest(`/api/users/${encodeURIComponent(user.id)}`, { method: "DELETE" });
      setUsers((current) => current.filter((item) => item.id !== user.id));
      setNotice("Akun berhasil dihapus.");
    } catch (deleteError) {
      setError(deleteError.message);
    }
  }

  return (
    <div className="min-h-screen bg-[#f2faf7]">
      <Sidebar />
      <main className="px-4 pb-8 pt-24 sm:px-6 md:ml-56 md:px-8 md:pt-7">
        <header className="mb-6 flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
            <Shield size={20} />
          </span>
          <div>
            <h1 className="text-xl font-bold text-emerald-800">Manajemen Pengguna</h1>
            <p className="mt-1 text-xs text-slate-500">
              Khusus superadmin: buat dan atur akses akun aplikasi.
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

        <section className="mb-6 rounded-xl border border-emerald-100 bg-white p-5 shadow-sm">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-emerald-800">
            <Plus size={18} />
            Buat akun baru
          </h2>
          <form onSubmit={createUser} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <label className="text-xs font-medium text-slate-700">
              Nama pengguna
              <input
                required
                type="text"
                maxLength={64}
                autoComplete="username"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </label>
            <label className="text-xs font-medium text-slate-700">
              Kata sandi
              <input
                required
                type="password"
                minLength={12}
                maxLength={72}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
              <span className="mt-1 block text-[10px] text-slate-400">
                Minimal 12 karakter, maksimal 72 byte.
              </span>
            </label>
            <label className="text-xs font-medium text-slate-700">
              Hak akses
              <select
                value={role}
                onChange={(event) => setRole(event.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              >
                <option value="user">User — hanya melihat</option>
                <option value="admin">Admin — dapat mengubah data</option>
                <option value="superadmin">Super Admin — dapat mengelola semua akun</option>
              </select>
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
              >
                {isSubmitting ? "Membuat akun..." : "Buat akun"}
              </button>
            </div>
          </form>
        </section>

        <section className="overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <h2 className="flex items-center gap-2 text-base font-bold text-emerald-800">
              <Users size={18} />
              Akun terdaftar
            </h2>
            <p className="mt-1 text-xs text-slate-500">{users.length} pengguna</p>
          </div>
          {isLoading ? (
            <p role="status" className="p-5 text-sm text-slate-500">Memuat daftar pengguna...</p>
          ) : users.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">Belum ada akun.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="bg-slate-50 text-[10px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Nama pengguna</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-600">
                  {users.map((user) => {
                    const isSuperadmin = user.role === "superadmin";

                    return (
                      <tr key={user.id}>
                        <td className="px-5 py-3 font-medium text-slate-800">{user.username}</td>
                        <td className="px-4 py-3">
                          {isSuperadmin ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2.5 py-1 font-semibold text-purple-700">
                              <Shield size={12} /> Superadmin
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 font-semibold capitalize text-slate-600">
                              {user.role}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1.5 ${user.isActive ? "text-emerald-700" : "text-slate-400"}`}>
                            <UserRound size={14} />
                            {user.isActive ? "Aktif" : "Nonaktif"}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          {(!isSuperadmin || user.id !== currentUserId) && (
                            <div className="inline-flex items-center justify-end gap-1">
                              {!isSuperadmin && (
                                <button
                                  type="button"
                                  onClick={() => beginEdit(user)}
                                  aria-label={`Edit akun ${user.username}`}
                                  title="Edit akun"
                                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700"
                                >
                                  <Pencil size={15} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => void deleteUser(user)}
                                aria-label={`Hapus akun ${user.username}`}
                                title="Hapus akun"
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-100 text-red-500 transition-colors hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {editingUser && (
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget && !isUpdating) {
                setEditingUser(null);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-user-title"
              className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl sm:p-6"
            >
              <div className="mb-5 flex items-start justify-between gap-4">
                <div>
                  <h2 id="edit-user-title" className="text-lg font-bold text-emerald-800">
                    Edit akun
                  </h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Perbarui nama pengguna, hak akses, atau status akun.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  disabled={isUpdating}
                  aria-label="Tutup form edit"
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
                >
                  <X size={18} />
                </button>
              </div>
              <form onSubmit={saveUserEdit} className="space-y-4">
                <label className="block text-xs font-medium text-slate-700">
                  Nama pengguna
                  <input
                    required
                    type="text"
                    maxLength={64}
                    autoComplete="username"
                    value={editUsername}
                    onChange={(event) => setEditUsername(event.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Hak akses
                  <select
                    value={editRole}
                    onChange={(event) => setEditRole(event.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  >
                    <option value="user">User — hanya melihat</option>
                    <option value="admin">Admin — dapat mengubah data</option>
                    <option value="superadmin">Super Admin — dapat mengelola semua akun</option>
                  </select>
                </label>
                <label className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-3 text-xs font-medium text-slate-700">
                  Status akun
                  <select
                    value={editIsActive ? "active" : "inactive"}
                    onChange={(event) => setEditIsActive(event.target.value === "active")}
                    className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                  >
                    <option value="active">Aktif</option>
                    <option value="inactive">Nonaktif</option>
                  </select>
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    disabled={isUpdating}
                    className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isUpdating}
                    className="rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
                  >
                    {isUpdating ? "Menyimpan..." : "Simpan perubahan"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
