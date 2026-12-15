"use client";

import { useState } from "react";
import Link from "next/link";
import Sidebar from "../components/sidebar";
import { usePesantrenData } from "../components/pesantren-data-provider";
import { apiRequest } from "../../lib/api-client";
import {
  AlertTriangle,
  Bell,
  CalendarDays,
  ChevronDown,
  Eye,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";

const violationCategoryNames = ["Kedisiplinan", "Kebersihan", "Bahasa", "Lainnya"];

function getLocalDateString(date) {
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
}

export default function DashboardClient({ today: todayValue }) {
  const {
    students,
    violations,
    permissions,
    canEdit,
    currentUser,
    isLoading,
    dataError,
    refreshData,
    createViolation,
    deleteViolation: removeViolation,
  } = usePesantrenData();
  const [violationMode, setViolationMode] = useState("Bulanan");
  const [violationRange, setViolationRange] = useState(6);
  const [selectedViolation, setSelectedViolation] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("");
  const [isViolationFormOpen, setIsViolationFormOpen] = useState(false);
  const [violationError, setViolationError] = useState("");
  const [violationForm, setViolationForm] = useState({
    studentNis: "",
    category: violationCategoryNames[0],
    date: "",
    note: "",
    followUp: "",
  });
  const today = new Date(todayValue);
  const [selectedViolationRecord, setSelectedViolationRecord] = useState(null);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);

  async function logout() {
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      window.location.replace("/login");
    } catch {
      window.location.replace("/login");
    }
  }

  const activeCount = students.filter((student) => student.status === "Aktif").length;
  const inactiveCount = students.filter((student) => student.status === "Tidak Aktif").length;
  const currentMonthKey = today ? getLocalDateString(today).slice(0, 7) : "";
  const currentMonthViolations = violations.filter(
    (item) => currentMonthKey && item.date.startsWith(currentMonthKey),
  ).length;
  const studentLevels = ["MTs", "MA"].map((level) => ({
    label: level,
    value: students.filter((student) => student.level === level).length,
  }));
  const violationCategories = violationCategoryNames.map((label) => ({
    label,
    value: violations.filter((item) => item.category === label).length,
  }));
  const monthlyViolations = Array.from({ length: 12 }, (_, index) => {
    const month = new Date(today.getFullYear(), today.getMonth() - 11 + index, 1);
    const monthKey = `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`;

    return {
      label: month.toLocaleDateString("id-ID", { month: "short" }),
      value: violations.filter((item) => item.date.startsWith(monthKey)).length,
    };
  });
  const violationData =
    violationMode === "Bulanan"
      ? monthlyViolations.slice(12 - violationRange)
      : violationCategories;
  const maxViolation = Math.max(...violationData.map((item) => item.value), 1);
  const latestViolations = [...violations]
    .sort((left, right) => right.date.localeCompare(left.date))
    .slice(0, 5);
  const violationTotal = violations.length;

  function openViolationForm() {
    setViolationError("");
    setViolationForm({
      studentNis: students[0]?.nis ?? "",
      category: violationCategoryNames[0],
      date: today ? getLocalDateString(today) : "",
      note: "",
      followUp: "",
    });
    setIsViolationFormOpen(true);
  }

  async function saveViolation(event) {
    event.preventDefault();
    const student = students.find((item) => item.nis === violationForm.studentNis);

    if (!student) {
      setViolationError("Pilih santri yang terdaftar di menu Santri.");
      return;
    }

    try {
      await createViolation({
        ...violationForm,
        studentNis: student.nis,
        note: violationForm.note.trim(),
        followUp: violationForm.followUp.trim(),
      });
      setIsViolationFormOpen(false);
      setViolationError("");
    } catch (error) {
      setViolationError(error.message);
    }
  }

  async function deleteViolation(id) {
    try {
      await removeViolation(id);
      setSelectedViolationRecord(null);
    } catch (error) {
      setViolationError(error.message);
    }
  }

  return (
    <div className="min-h-screen bg-[#f2faf7]">
      <Sidebar />
      <main className="px-4 pb-8 pt-24 sm:px-6 md:ml-56 md:px-8 md:pt-7">
        <header className="mb-7 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <CalendarDays size={20} />
            </span>
            <div>
              <h1 className="text-lg font-bold text-emerald-800">Dashboard Pesantren</h1>
              <p className="mt-0.5 text-xs text-slate-500">
                {today
                  ? new Intl.DateTimeFormat("id-ID", { dateStyle: "full" }).format(today)
                  : " "}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                type="button"
                aria-label="Notifikasi pelanggaran"
                aria-expanded={isNotificationsOpen}
                onClick={() => {
                  setIsNotificationsOpen((open) => !open);
                  setIsProfileOpen(false);
                }}
                className="relative rounded-xl border border-slate-200 bg-white p-2.5 text-slate-600 hover:bg-slate-50"
              >
                <Bell size={18} />
                {violationTotal > 0 && (
                  <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />
                )}
              </button>
              {isNotificationsOpen && (
                <div className="absolute right-0 top-12 z-30 w-64 rounded-xl border border-slate-200 bg-white p-4 shadow-lg">
                  <p className="text-sm font-semibold text-slate-800">Pemberitahuan</p>
                  <p className="mt-2 text-xs leading-5 text-slate-600">
                    {violationTotal === 0
                      ? "Belum ada catatan pelanggaran."
                      : `Ada ${violationTotal} catatan pelanggaran.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsNotificationsOpen(false);
                      document.getElementById("analisis-pelanggaran")?.scrollIntoView({
                        behavior: "smooth",
                      });
                    }}
                    className="mt-3 text-xs font-semibold text-emerald-700 hover:text-emerald-900"
                  >
                    Lihat analisis
                  </button>
                </div>
              )}
            </div>
            <div className="relative">
              <button
                type="button"
                aria-expanded={isProfileOpen}
                onClick={() => {
                  setIsProfileOpen((open) => !open);
                  setIsNotificationsOpen(false);
                }}
                className="flex items-center gap-2 rounded-xl p-1.5 text-left hover:bg-white"
              >
                {currentUser?.avatarUrl ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt="Foto profil"
                    className="h-10 w-10 rounded-full object-cover ring-2 ring-emerald-100"
                  />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-700 text-sm font-bold text-white">
                    {(currentUser?.username?.[0] ?? "U").toUpperCase()}
                  </span>
                )}
                <span className="hidden sm:block">
                  <span className="block max-w-40 truncate text-sm font-semibold text-slate-800">
                    {currentUser?.username ?? "Pengguna"}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {currentUser?.role === "superadmin"
                      ? "Superadmin"
                      : currentUser?.role === "admin"
                        ? "Admin"
                        : "Pengguna"}
                  </span>
                </span>
                <ChevronDown size={16} className="hidden text-slate-400 sm:block" />
              </button>
              {isProfileOpen && (
                <div className="absolute right-0 top-12 z-30 w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
                  <div className="border-b border-slate-100 px-3 py-2 sm:hidden">
                    <p className="truncate text-xs font-semibold text-slate-700">
                      {currentUser?.username ?? "Pengguna"}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      {currentUser?.role === "superadmin" ? "Superadmin" : currentUser?.role}
                    </p>
                  </div>
                  <Link
                    href="/profile"
                    onClick={() => setIsProfileOpen(false)}
                    className="mt-1 block rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-emerald-50"
                  >
                    Pengaturan profil
                  </Link>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="block w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50"
                  >
                    Keluar
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {(dataError || violationError) && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <p>{violationError || dataError}</p>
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

        <section
          aria-label="Ringkasan data pesantren"
          className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4"
        >
          {[
            {
              title: "Total Santri",
              value: students.length,
              note: `${activeCount} santri aktif`,
              icon: Users,
              iconStyle: "bg-emerald-50 text-emerald-600",
            },
            {
              title: "Santri Izin",
              value: permissions.length,
              note: "Total catatan dari menu perizinan",
              icon: CalendarDays,
              iconStyle: "bg-blue-50 text-blue-600",
            },
            {
              title: "Santri Tidak Aktif",
              value: inactiveCount,
              note: "Status santri tidak aktif",
              icon: AlertTriangle,
              iconStyle: "bg-orange-50 text-orange-600",
            },
            {
              title: "Pelanggaran Bulan Ini",
              value: currentMonthViolations,
              note: `${violationTotal} catatan seluruhnya`,
              icon: AlertTriangle,
              iconStyle: "bg-red-50 text-red-600",
            },
          ].map((item) => {
            const Icon = item.icon;

            return (
              <div
                key={item.title}
                className="flex items-center justify-between rounded-xl border border-emerald-100 bg-white p-3 shadow-sm sm:p-5"
              >
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500 sm:text-xs">{item.title}</p>
                  <p className="mt-1 text-xl font-bold text-slate-800 sm:text-2xl">{item.value}</p>
                  <p className="mt-1 text-[10px] text-emerald-600 sm:text-[11px]">{item.note}</p>
                </div>
                <span className={`ml-2 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-11 sm:w-11 ${item.iconStyle}`}>
                  <Icon size={18} />
                </span>
              </div>
            );
          })}
        </section>

        <section aria-label="Analisis data pesantren" className="mb-6 grid gap-5 xl:grid-cols-2">
          <article className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm">
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-emerald-800">Analisis Santri</h2>
                <p className="mt-1 text-xs text-slate-500">Jumlah santri berdasarkan jenjang</p>
              </div>
              <Link
                href="/santri"
                className="text-xs font-semibold text-emerald-700 hover:text-emerald-900"
              >
                Kelola santri
              </Link>
            </div>
            {students.length === 0 ? (
              <div className="rounded-lg bg-slate-50 px-4 py-8 text-center">
                <p className="text-sm font-medium text-slate-700">Belum ada data santri</p>
                <p className="mt-1 text-xs text-slate-500">
                  Tambahkan data dari halaman Santri untuk melihat analisisnya.
                </p>
                <Link
                  href="/santri"
                  className="mt-4 inline-flex rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Buka halaman Santri
                </Link>
              </div>
            ) : (
              <>
                <div className="space-y-4">
                  {studentLevels.map((item) => {
                    const percentage = Math.round((item.value / students.length) * 100);

                    return (
                      <button
                        type="button"
                        key={item.label}
                        onClick={() =>
                          setSelectedLevel(selectedLevel === item.label ? "" : item.label)
                        }
                        aria-pressed={selectedLevel === item.label}
                        className="block w-full text-left"
                      >
                        <span className="mb-1.5 flex justify-between text-xs">
                          <span className="font-medium text-slate-700">{item.label}</span>
                          <span className="text-slate-500">
                            {item.value} santri · {percentage}%
                          </span>
                        </span>
                        <span className="block h-2.5 overflow-hidden rounded-full bg-slate-100">
                          <span
                            className={`block h-full rounded-full transition-all ${
                              selectedLevel === item.label
                                ? "bg-emerald-800"
                                : "bg-emerald-500"
                            }`}
                            style={{ width: `${percentage}%` }}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>
                {selectedLevel && (
                  <p className="mt-4 text-xs text-slate-500" aria-live="polite">
                    {selectedLevel}:{" "}
                    {studentLevels.find((item) => item.label === selectedLevel)?.value ?? 0} santri
                  </p>
                )}
              </>
            )}
          </article>

          <article
            id="analisis-pelanggaran"
            className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm"
          >
            <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-emerald-800">Analisis Pelanggaran</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {violationMode === "Bulanan"
                    ? `${violationRange} bulan terakhir · ${currentMonthViolations} kasus bulan ini`
                    : `${violationTotal} kasus berdasarkan kategori`}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {canEdit && (
                  <button
                    type="button"
                    onClick={openViolationForm}
                    disabled={students.length === 0 || isLoading}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-[10px] font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  >
                    <Plus size={13} />
                    {students.length === 0 ? "Tambahkan santri dahulu" : "Catat pelanggaran"}
                  </button>
                )}
                <div className="flex rounded-lg bg-slate-100 p-1">
                  {["Bulanan", "Kategori"].map((mode) => (
                    <button
                      type="button"
                      key={mode}
                      onClick={() => {
                        setViolationMode(mode);
                        setSelectedViolation("");
                      }}
                      aria-pressed={violationMode === mode}
                      className={`rounded-md px-2.5 py-1.5 text-[10px] font-semibold ${
                        violationMode === mode
                          ? "bg-white text-emerald-800 shadow-sm"
                          : "text-slate-500"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            {violationMode === "Bulanan" && (
              <div className="mb-4 flex justify-end gap-1">
                {[6, 12].map((range) => (
                  <button
                    type="button"
                    key={range}
                    onClick={() => setViolationRange(range)}
                    aria-pressed={violationRange === range}
                    className={`rounded-md px-2 py-1 text-[10px] ${
                      violationRange === range
                        ? "bg-emerald-100 font-semibold text-emerald-800"
                        : "text-slate-500 hover:bg-slate-100"
                    }`}
                  >
                    {range} bulan
                  </button>
                ))}
              </div>
            )}
            <div className="flex h-36 items-end gap-2 border-b border-slate-100 px-1">
              {violationData.map((item) => (
                <button
                  type="button"
                  key={item.label}
                  title={`${item.label}: ${item.value} pelanggaran`}
                  aria-label={`${item.label}, ${item.value} pelanggaran`}
                  onClick={() => setSelectedViolation(item.label)}
                  className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2"
                >
                  <span className="text-[10px] text-slate-500 opacity-0 group-hover:opacity-100">
                    {item.value}
                  </span>
                  <span className="flex h-24 w-full items-end justify-center">
                    <span
                      className={`w-full max-w-8 rounded-t-md transition-colors ${
                        selectedViolation === item.label
                          ? "bg-emerald-800"
                          : "bg-emerald-400 group-hover:bg-emerald-600"
                      }`}
                      style={{
                        height: `${item.value ? (item.value / maxViolation) * 100 : 0}%`,
                      }}
                    />
                  </span>
                  <span className="text-[10px] text-slate-500">{item.label}</span>
                </button>
              ))}
            </div>
            <p className="mt-3 min-h-4 text-xs text-slate-500" aria-live="polite">
              {selectedViolation
                ? `${selectedViolation}: ${
                    violationData.find((item) => item.label === selectedViolation)?.value ?? 0
                  } pelanggaran tercatat.`
                : violationTotal === 0
                  ? "Belum ada data pelanggaran untuk dianalisis."
                  : "Pilih grafik untuk melihat jumlah pelanggaran."}
            </p>
          </article>
        </section>

        <section className="overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-sm">
          <div className="border-b border-slate-100 p-4 sm:p-5">
            <h2 className="text-base font-bold text-emerald-800">Catatan Pelanggaran</h2>
            <p className="mt-1 text-xs text-slate-500">Riwayat pelanggaran yang tercatat</p>
          </div>
          {latestViolations.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-slate-500">
              Belum ada catatan pelanggaran.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {latestViolations.map((violation) => (
                <div
                  key={violation.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-700">
                      {students.find((student) => student.nis === violation.studentNis)?.name ??
                        violation.studentName}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {violation.category} ·{" "}
                      {new Date(`${violation.date}T00:00:00`).toLocaleDateString("id-ID")}
                    </p>
                    {violation.note && (
                      <p className="mt-1 text-xs text-slate-500">{violation.note}</p>
                    )}
                    {violation.note && (
                      <p className="mt-1 text-xs text-slate-500">{violation.note}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSelectedViolationRecord(violation)}
                      aria-label={`Lihat catatan ${violation.studentName}`}
                      className="rounded-md p-2 text-slate-400 hover:bg-emerald-50 hover:text-emerald-700"
                    >
                      <Eye size={15} />
                    </button>
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => deleteViolation(violation.id)}
                        aria-label={`Hapus catatan ${violation.studentName}`}
                        className="rounded-md p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      {canEdit && isViolationFormOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="violation-form-title"
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="violation-form-title" className="text-lg font-bold text-emerald-800">
                Catat Pelanggaran
              </h2>
              <button
                type="button"
                onClick={() => setIsViolationFormOpen(false)}
                aria-label="Tutup formulir pelanggaran"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveViolation} className="space-y-4">
              <label className="block text-xs font-medium text-slate-700">
                Nama santri
                <select
                  required
                  value={violationForm.studentNis}
                  onChange={(event) =>
                    setViolationForm({ ...violationForm, studentNis: event.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                >
                  {students.map((student) => (
                    <option key={student.nis} value={student.nis}>
                      {student.name} — {student.nis}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Kategori pelanggaran
                <select
                  value={violationForm.category}
                  onChange={(event) =>
                    setViolationForm({ ...violationForm, category: event.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                >
                  {violationCategoryNames.map((category) => (
                    <option key={category}>{category}</option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Tanggal
                <input
                  required
                  type="date"
                  value={violationForm.date}
                  onChange={(event) =>
                    setViolationForm({ ...violationForm, date: event.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Catatan pelanggaran
                <textarea
                  required
                  rows={3}
                  value={violationForm.note}
                  onChange={(event) =>
                    setViolationForm({ ...violationForm, note: event.target.value })
                  }
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                Tindak lanjut
                <textarea
                  rows={2}
                  value={violationForm.followUp}
                  onChange={(event) =>
                    setViolationForm({ ...violationForm, followUp: event.target.value })
                  }
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </label>
              {violationError && (
                <p role="alert" className="text-xs text-red-600">
                  {violationError}
                </p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsViolationFormOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Simpan catatan
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selectedViolationRecord && (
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
                onClick={() => setSelectedViolationRecord(null)}
                aria-label="Tutup detail pelanggaran"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3 text-sm">
              {[
                ["Nama santri", selectedViolationRecord.studentName],
                ["NIS", selectedViolationRecord.studentNis ?? "—"],
                ["Kategori", selectedViolationRecord.category],
                [
                  "Tanggal",
                  new Date(`${selectedViolationRecord.date}T00:00:00`).toLocaleDateString("id-ID"),
                ],
                ["Catatan", selectedViolationRecord.note ?? "—"],
                ["Tindak lanjut", selectedViolationRecord.followUp || "Belum ada"],
              ].map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4 border-b border-slate-100 pb-2">
                  <span className="text-slate-500">{label}</span>
                  <span className="text-right font-medium text-slate-800">{value}</span>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              {canEdit && (
                <button
                  type="button"
                  onClick={() => deleteViolation(selectedViolationRecord.id)}
                  className="rounded-lg border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  Hapus catatan
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedViolationRecord(null)}
                className="rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                Tutup
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
