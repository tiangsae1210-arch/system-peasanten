"use client";

import { useMemo, useState } from "react";
import Sidebar from "../components/sidebar";
import StudentSearchSelect from "../components/student-search-select";
import { usePesantrenData } from "../components/pesantren-data-provider";
import {
  CalendarCheck,
  ChevronDown,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

const permissionStatuses = ["Menunggu", "Disetujui", "Ditolak"];

function getLocalDateString(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

function formatDate(date) {
  return new Date(`${date}T00:00:00`).toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getStatusStyle(status) {
  if (status === "Disetujui") {
    return "bg-emerald-100 text-emerald-700";
  }
  if (status === "Ditolak") {
    return "bg-red-100 text-red-700";
  }
  return "bg-amber-100 text-amber-700";
}

export default function Perizinan() {
  const {
    students,
    permissions,
    canEdit,
    isLoading,
    dataError,
    refreshData,
    createPermission,
    updatePermission,
    deletePermission: removePermission,
  } = usePesantrenData();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    studentNis: "",
    date: "",
    reason: "",
    status: "Menunggu",
  });
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const filteredPermissions = useMemo(() => {
    const query = search.trim().toLowerCase();

    return [...permissions]
      .filter((permission) => {
        const searchableText = [
          permission.studentName,
          permission.studentNis,
          permission.reason,
          permission.status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return searchableText.includes(query) &&
          (statusFilter === "Semua" || permission.status === statusFilter);
      })
      .sort((left, right) => right.date.localeCompare(left.date));
  }, [permissions, search, statusFilter]);

  function openForm(permission = null) {
    if (!canEdit) {
      return;
    }

    setEditingId(permission?.id ?? null);
    setFormData(permission
      ? {
          studentNis: permission.studentNis,
          date: permission.date,
          reason: permission.reason,
          status: permission.status,
        }
      : {
          studentNis: students[0]?.nis ?? "",
          date: getLocalDateString(new Date()),
          reason: "",
          status: "Menunggu",
        });
    setFormError("");
    setIsFormOpen(true);
  }

  function editPermission(permission) {
    if (!window.confirm(`Edit perizinan ${permission.studentName}?`)) {
      return;
    }

    openForm(permission);
  }

  async function savePermission(event) {
    event.preventDefault();
    if (isSaving) {
      return;
    }

    if (!students.some((student) => student.nis === formData.studentNis)) {
      setFormError("Cari lalu pilih santri dari daftar.");
      return;
    }

    setFormError("");
    setIsSaving(true);
    try {
      if (editingId) {
        await updatePermission(editingId, formData);
      } else {
        await createPermission(formData);
      }
      setIsFormOpen(false);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function deletePermission(permission) {
    if (!window.confirm(
      `Hapus perizinan ${permission.studentName}? Tindakan ini tidak dapat dibatalkan.`,
    )) {
      return;
    }

    setActionError("");
    setDeletingId(permission.id);
    try {
      await removePermission(permission.id);
    } catch (error) {
      setActionError(error.message);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#f2faf7]">
      <Sidebar />
      <main className="px-4 pb-8 pt-24 sm:px-6 md:ml-56 md:px-8 md:pt-7">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CalendarCheck size={20} />
            </span>
            <div>
              <h1 className="text-xl font-bold text-emerald-800">Perizinan Santri</h1>
              <p className="mt-1 text-xs text-slate-500">
                Catat dan kelola pengajuan izin santri.
              </p>
            </div>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={() => openForm()}
              disabled={students.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <Plus size={15} />
              Tambah Perizinan
            </button>
          )}
        </header>

        {(dataError || actionError) && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p>{actionError || dataError}</p>
            {dataError && (
              <button
                type="button"
                onClick={() => void refreshData()}
                className="font-semibold underline underline-offset-2"
              >
                Coba lagi
              </button>
            )}
          </div>
        )}

        {isLoading && (
          <p role="status" className="mb-4 text-xs text-slate-500">
            Memuat data dari database...
          </p>
        )}

        {students.length === 0 && (
          <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Tambahkan data santri terlebih dahulu sebelum membuat perizinan.
          </div>
        )}

        <section className="overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <h2 className="text-base font-bold text-emerald-800">Daftar Perizinan</h2>
            <p className="mt-1 text-xs text-slate-500">
              {filteredPermissions.length} pengajuan
            </p>
          </div>

          <div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_180px] sm:p-5">
            <label className="relative min-w-0">
              <span className="sr-only">Cari perizinan</span>
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari nama, NIS, atau alasan izin..."
                className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-xs text-slate-700 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </label>
            <label className="relative">
              <span className="sr-only">Filter status perizinan</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="w-full appearance-none rounded-lg border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-xs text-slate-700 outline-none focus:border-emerald-500"
              >
                <option>Semua</option>
                {permissionStatuses.map((status) => <option key={status}>{status}</option>)}
              </select>
              <ChevronDown
                size={14}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
              />
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead className="bg-emerald-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Tanggal Izin</th>
                  <th className="px-4 py-3">Nama Santri</th>
                  <th className="px-4 py-3">Alasan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                {filteredPermissions.map((permission) => (
                  <tr key={permission.id} className="align-top hover:bg-emerald-50/40">
                    <td className="whitespace-nowrap px-5 py-3">{formatDate(permission.date)}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <p className="font-semibold text-slate-700">{permission.studentName}</p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        NIS {permission.studentNis}
                      </p>
                    </td>
                    <td className="max-w-80 px-4 py-3 leading-5">{permission.reason}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${getStatusStyle(permission.status)}`}>
                        {permission.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      {canEdit && (
                        <>
                          <button
                            type="button"
                            onClick={() => editPermission(permission)}
                            aria-label={`Edit perizinan ${permission.studentName}`}
                            className="inline-flex rounded-md p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-700"
                          >
                            <Pencil size={15} />
                          </button>
                          <button
                            type="button"
                            onClick={() => deletePermission(permission)}
                            disabled={deletingId === permission.id}
                            aria-label={`Hapus perizinan ${permission.studentName}`}
                            className="inline-flex rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          >
                            {deletingId === permission.id
                              ? <LoaderCircle size={15} className="animate-spin" />
                              : <Trash2 size={15} />}
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredPermissions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center">
                      <p className="font-medium text-slate-600">
                        {isLoading
                          ? "Memuat data perizinan..."
                          : permissions.length === 0
                            ? "Belum ada data perizinan."
                            : "Tidak ada perizinan yang cocok dengan pencarian."}
                      </p>
                      {permissions.length === 0 && students.length > 0 && canEdit && (
                        <button
                          type="button"
                          onClick={() => openForm()}
                          className="mt-3 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                        >
                          Buat pengajuan pertama
                        </button>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {canEdit && isFormOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="permission-form-title"
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="permission-form-title" className="text-lg font-bold text-emerald-800">
                {editingId ? "Edit Perizinan" : "Tambah Perizinan"}
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                disabled={isSaving}
                aria-label="Tutup formulir"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={savePermission} className="space-y-4">
              <div className="block text-xs font-medium text-slate-700">
                Nama santri
                <StudentSearchSelect
                  label="Cari nama atau NIS santri"
                  students={students}
                  value={formData.studentNis}
                  onChange={(studentNis) => setFormData({ ...formData, studentNis })}
                />
              </div>
              <label className="block text-xs font-medium text-slate-700">
                Tanggal izin
                <input
                  required
                  type="date"
                  value={formData.date}
                  onChange={(event) => setFormData({ ...formData, date: event.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Alasan izin
                <textarea
                  required
                  rows={3}
                  value={formData.reason}
                  onChange={(event) => setFormData({ ...formData, reason: event.target.value })}
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Status
                <select
                  value={formData.status}
                  onChange={(event) => setFormData({ ...formData, status: event.target.value })}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                >
                  {permissionStatuses.map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>
              {formError && <p role="alert" className="text-xs text-red-600">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isSaving}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  aria-busy={isSaving}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-70"
                >
                  {isSaving && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
                  {isSaving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
