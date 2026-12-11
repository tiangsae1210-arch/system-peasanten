"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Sidebar from "../components/sidebar";
import StudentSearchSelect from "../components/student-search-select";
import { usePesantrenData } from "../components/pesantren-data-provider";
import {
  CalendarDays,
  ChevronDown,
  ClipboardList,
  Eye,
  LoaderCircle,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";

const violationCategories = ["Kedisiplinan", "Kebersihan", "Bahasa", "Lainnya"];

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

export default function Pelanggaran() {
  const {
    students,
    violations,
    canEdit,
    isLoading,
    dataError,
    refreshData,
    createViolation,
    deleteViolation: removeViolation,
  } = usePesantrenData();
  const [search, setSearch] = useState("");
  const [monthFilter, setMonthFilter] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [selectedViolation, setSelectedViolation] = useState(null);
  const [formError, setFormError] = useState("");
  const [actionError, setActionError] = useState("");
  const [pendingDeletion, setPendingDeletion] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [formData, setFormData] = useState({
    studentNis: "",
    category: violationCategories[0],
    date: "",
    note: "",
    followUp: "",
  });

  const studentsByNis = useMemo(
    () => new Map(students.map((student) => [student.nis, student])),
    [students],
  );
  const filteredViolations = useMemo(() => {
    const query = search.trim().toLowerCase();

    return [...violations]
      .filter((violation) => {
        const student =
          studentsByNis.get(violation.studentNis) ??
          students.find((item) => item.name === violation.studentName);
        const searchableText = [
          student?.name,
          student?.nis,
          violation.studentName,
          violation.studentNis,
          violation.category,
          violation.note,
          violation.followUp,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        const matchesSearch = searchableText.includes(query);
        const matchesMonth =
          !monthFilter || violation.date.startsWith(monthFilter);

        return matchesSearch && matchesMonth;
      })
      .sort((left, right) => right.date.localeCompare(left.date));
  }, [monthFilter, search, students, studentsByNis, violations]);

  function openForm() {
    if (!canEdit) {
      return;
    }

    setFormData({
      studentNis: students[0]?.nis ?? "",
      category: violationCategories[0],
      date: getLocalDateString(new Date()),
      note: "",
      followUp: "",
    });
    setFormError("");
    setIsFormOpen(true);
  }

  async function saveViolation(event) {
    event.preventDefault();
    if (isSaving) {
      return;
    }

    const student = studentsByNis.get(formData.studentNis);

    if (!student) {
      setFormError("Pilih santri yang terdaftar di menu Santri.");
      return;
    }

    setFormError("");
    setIsSaving(true);
    try {
      await createViolation({
        studentNis: student.nis,
        category: formData.category,
        date: formData.date,
        note: formData.note.trim(),
        followUp: formData.followUp.trim(),
      });
      setIsFormOpen(false);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function confirmDeleteViolation() {
    if (!pendingDeletion || isDeleting) {
      return;
    }

    setActionError("");
    setIsDeleting(true);
    try {
      await removeViolation(pendingDeletion.id);
      if (selectedViolation?.id === pendingDeletion.id) {
        setSelectedViolation(null);
      }
      setPendingDeletion(null);
    } catch (error) {
      setActionError(error.message);
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f2faf7]">
      <Sidebar />
      <main className="px-4 pb-8 pt-24 sm:px-6 md:ml-56 md:px-8 md:pt-7">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <ClipboardList size={20} />
            </span>
            <div>
              <h1 className="text-xl font-bold text-emerald-800">Pelanggaran Santri</h1>
              <p className="mt-1 text-xs text-slate-500">
                Cari santri dan kelola catatan pelanggarannya.
              </p>
            </div>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={openForm}
              disabled={students.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <Plus size={15} />
              Catat Pelanggaran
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
            Belum ada santri.{" "}
            <Link href="/santri" className="font-semibold underline underline-offset-2">
              Tambahkan data santri terlebih dahulu
            </Link>
            , lalu catat pelanggarannya di sini.
          </div>
        )}

        <section className="overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <h2 className="text-base font-bold text-emerald-800">Riwayat Pelanggaran</h2>
            <p className="mt-1 text-xs text-slate-500">
              {filteredViolations.length} catatan
              {monthFilter
                ? ` pada ${new Intl.DateTimeFormat("id-ID", {
                    month: "long",
                    year: "numeric",
                  }).format(new Date(`${monthFilter}-01T00:00:00`))}`
                : ""}
            </p>
          </div>

          <div className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_210px] sm:p-5">
            <label className="relative min-w-0">
              <span className="sr-only">Cari nama atau catatan pelanggaran</span>
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari nama, NIS, atau catatan pelanggaran..."
                className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-xs text-slate-700 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </label>
            <label className="relative">
              <span className="sr-only">Cari catatan berdasarkan bulan</span>
              <CalendarDays
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="month"
                value={monthFilter}
                onChange={(event) => setMonthFilter(event.target.value)}
                className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-xs text-slate-700 outline-none focus:border-emerald-500"
              />
            </label>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse text-left text-xs">
              <thead className="bg-emerald-50 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-4 py-3">Nama Santri</th>
                  <th className="px-4 py-3">NIS</th>
                  <th className="px-4 py-3">Jenjang</th>
                  <th className="px-4 py-3">Jenis</th>
                  <th className="px-4 py-3">Catatan Pelanggaran</th>
                  <th className="px-4 py-3">Tindak Lanjut</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                {filteredViolations.map((violation) => {
                  const student =
                    studentsByNis.get(violation.studentNis) ??
                    students.find((item) => item.name === violation.studentName);

                  return (
                    <tr key={violation.id} className="align-top hover:bg-emerald-50/40">
                      <td className="whitespace-nowrap px-5 py-3">{formatDate(violation.date)}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <p className="font-semibold text-slate-700">
                          {student?.name ?? violation.studentName}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {student?.nis ?? violation.studentNis ?? "—"}
                      </td>
                      <td className="px-4 py-3">{student?.level ?? "—"}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
                          {violation.category}
                        </span>
                      </td>
                      <td className="max-w-64 px-4 py-3 leading-5">
                        {violation.note || "—"}
                      </td>
                      <td className="max-w-56 px-4 py-3 leading-5">
                        {violation.followUp || "—"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedViolation(violation)}
                          aria-label={`Lihat catatan ${violation.studentName}`}
                          className="inline-flex rounded-md p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                          <Eye size={15} />
                        </button>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setActionError("");
                              setPendingDeletion(violation);
                            }}
                            aria-label={`Hapus catatan ${violation.studentName}`}
                            className="inline-flex rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 size={15} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredViolations.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-5 py-12 text-center">
                      <p className="font-medium text-slate-600">
                        {isLoading
                          ? "Memuat catatan pelanggaran..."
                          : violations.length === 0
                          ? "Belum ada catatan pelanggaran."
                          : "Tidak ada catatan yang cocok dengan pencarian."}
                      </p>
                      {violations.length === 0 && students.length > 0 && (
                        <button
                          type="button"
                          onClick={openForm}
                          className="mt-3 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                        >
                          Buat catatan pertama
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
            aria-labelledby="violation-form-title"
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="violation-form-title" className="text-lg font-bold text-emerald-800">
                Catat Pelanggaran Santri
              </h2>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                disabled={isSaving}
                aria-label="Tutup formulir"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveViolation} className="space-y-4">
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
                Jenis pelanggaran
                <span className="relative mt-1.5 block">
                  <select
                    value={formData.category}
                    onChange={(event) =>
                      setFormData({ ...formData, category: event.target.value })
                    }
                    className="w-full appearance-none rounded-lg border border-slate-200 bg-white px-3 py-2.5 pr-9 text-sm outline-none focus:border-emerald-500"
                  >
                    {violationCategories.map((category) => (
                      <option key={category}>{category}</option>
                    ))}
                  </select>
                  <ChevronDown
                    size={15}
                    className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                  />
                </span>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Tanggal pelanggaran
                <input
                  required
                  type="date"
                  value={formData.date}
                  onChange={(event) =>
                    setFormData({ ...formData, date: event.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Catatan pelanggaran
                <textarea
                  required
                  rows={3}
                  value={formData.note}
                  onChange={(event) =>
                    setFormData({ ...formData, note: event.target.value })
                  }
                  placeholder="Jelaskan pelanggaran yang terjadi"
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Tindak lanjut
                <textarea
                  rows={2}
                  value={formData.followUp}
                  onChange={(event) =>
                    setFormData({ ...formData, followUp: event.target.value })
                  }
                  placeholder="Contoh: pembinaan atau pemanggilan wali"
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </label>
              {formError && (
                <p role="alert" className="text-xs text-red-600">
                  {formError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isSaving}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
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
                  {isSaving ? "Menyimpan..." : "Simpan catatan"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selectedViolation && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="violation-detail-title"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="violation-detail-title" className="text-lg font-bold text-emerald-800">
                Detail Pelanggaran
              </h2>
              <button
                type="button"
                onClick={() => setSelectedViolation(null)}
                aria-label="Tutup detail"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <dl className="space-y-3 text-sm">
              {[
                ["Nama santri", selectedViolation.studentName],
                ["NIS", selectedViolation.studentNis],
                ["Jenis", selectedViolation.category],
                ["Tanggal", formatDate(selectedViolation.date)],
                ["Catatan", selectedViolation.note],
                ["Tindak lanjut", selectedViolation.followUp || "Belum ada"],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="max-w-[65%] text-right font-medium text-slate-800">{value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 flex justify-end gap-2">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setActionError("");
                    setPendingDeletion(selectedViolation);
                  }}
                  className="rounded-lg border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  Hapus catatan
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedViolation(null)}
                className="rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Tutup
              </button>
            </div>
          </section>
        </div>
      )}

      {pendingDeletion && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-violation-title"
            aria-describedby="delete-violation-description"
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl sm:p-6"
          >
            <h2 id="delete-violation-title" className="text-lg font-bold text-slate-800">
              Hapus catatan pelanggaran?
            </h2>
            <p id="delete-violation-description" className="mt-2 text-sm text-slate-600">
              Catatan pelanggaran {pendingDeletion.studentName} akan dihapus dan tidak dapat
              dikembalikan.
            </p>
            {actionError && (
              <p role="alert" className="mt-3 text-xs text-red-600">
                {actionError}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDeletion(null)}
                disabled={isDeleting}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Tidak, batal
              </button>
              <button
                type="button"
                onClick={confirmDeleteViolation}
                disabled={isDeleting}
                className="rounded-lg bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:cursor-wait disabled:opacity-70"
              >
                {isDeleting ? "Menghapus..." : "Ya, hapus"}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
