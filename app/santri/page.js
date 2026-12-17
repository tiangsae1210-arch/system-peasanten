"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import Sidebar from "../components/sidebar";
import { usePesantrenData } from "../components/pesantren-data-provider";
import { apiRequest } from "../../lib/api-client";
import {
  ChevronDown,
  Download,
  Eye,
  FileSpreadsheet,
  ImagePlus,
  LoaderCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  Upload,
  X,
} from "lucide-react";

const MAX_IMPORT_ROWS = 500;
const MAX_IMPORT_FILE_SIZE = 5 * 1024 * 1024;

const emptyStudent = {
  name: "",
  nis: "",
  level: "MTs",
  room: "",
  status: "Aktif",
  photoUrl: "",
};

function normalizeHeader(value) {
  return String(value ?? "")
    .replace(/^\uFEFF/, "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let insideQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index];

    if (character === '"') {
      if (insideQuotes && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (insideQuotes) {
        insideQuotes = false;
      } else if (cell.length === 0) {
        insideQuotes = true;
      } else {
        cell += character;
      }
    } else if (character === "," && !insideQuotes) {
      row.push(cell);
      cell = "";
    } else if ((character === "\n" || character === "\r") && !insideQuotes) {
      if (character === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += character;
    }
  }

  if (insideQuotes) {
    throw new Error("Format CSV tidak valid: tanda kutip belum ditutup.");
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }

  return rows;
}

function getCellText(value) {
  if (value === null || value === undefined) {
    return "";
  }

  return String(value).trim();
}

function normalizeLevel(value) {
  const level = value.trim().toLowerCase();
  if (level === "mts") return "MTs";
  if (level === "ma") return "MA";
  return "";
}

function normalizeStatus(value) {
  const status = value.trim().toLowerCase();
  if (!status || status === "aktif") return "Aktif";
  if (["tidak aktif", "nonaktif"].includes(status)) return "Tidak Aktif";
  return "";
}

function getRoomNumber(value) {
  const match = value.trim().match(/(\d+)\s*$/);
  return match ? String(Number(match[1])) : "";
}

function getStudentInitials(name) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

export default function Santri() {
  const {
    students,
    canEdit,
    isLoading,
    dataError,
    refreshData,
    createStudent,
    updateStudent,
    deleteStudent: removeStudent,
  } = usePesantrenData();
  const importInputRef = useRef(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Semua");
  const [levelFilter, setLevelFilter] = useState("Semua");
  const [roomFilter, setRoomFilter] = useState("Semua");
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingNis, setEditingNis] = useState(null);
  const [formStudent, setFormStudent] = useState(emptyStudent);
  const [formError, setFormError] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [isReadingPhoto, setIsReadingPhoto] = useState(false);
  const [actionError, setActionError] = useState("");
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [isReadingImport, setIsReadingImport] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [importError, setImportError] = useState("");
  const [importNotice, setImportNotice] = useState("");
  const [importPreview, setImportPreview] = useState(null);

  const filteredStudents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return students.filter((student) => {
      const matchesSearch =
        student.name.toLowerCase().includes(query) || student.nis.includes(query);
      const matchesStatus =
        statusFilter === "Semua" || student.status === statusFilter;
      const matchesLevel = levelFilter === "Semua" || student.level === levelFilter;
      const matchesRoom =
        roomFilter === "Semua" || getRoomNumber(student.room) === roomFilter;

      return matchesSearch && matchesStatus && matchesLevel && matchesRoom;
    });
  }, [levelFilter, roomFilter, search, statusFilter, students]);

  function openStudentForm(student) {
    if (!canEdit) {
      return;
    }

    setEditingNis(student?.nis ?? null);
    setFormStudent(student ? { ...student } : { ...emptyStudent });
    setFormError("");
    setIsReadingPhoto(false);
    setIsFormOpen(true);
  }

  function handlePhotoChange(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = "";

    if (!file) {
      return;
    }

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setFormError("Foto harus berupa JPG, PNG, atau WebP.");
      return;
    }

    if (file.size > 1024 * 1024) {
      setFormError("Ukuran foto maksimal 1 MB.");
      return;
    }

    setFormError("");
    setIsReadingPhoto(true);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setFormError("Foto tidak dapat dibaca. Silakan pilih file lain.");
        setIsReadingPhoto(false);
        return;
      }

      setFormStudent((current) => ({ ...current, photoUrl: reader.result }));
      setIsReadingPhoto(false);
    };
    reader.onerror = () => {
      setFormError("Foto tidak dapat dibaca. Silakan pilih file lain.");
      setIsReadingPhoto(false);
    };
    reader.onabort = () => {
      setFormError("Pembacaan foto dibatalkan.");
      setIsReadingPhoto(false);
    };
    reader.readAsDataURL(file);
  }

  async function saveStudent(event) {
    event.preventDefault();
    if (isSaving || isReadingPhoto) {
      return;
    }

    const cleanStudent = {
      ...formStudent,
      name: formStudent.name.trim(),
      nis: formStudent.nis.trim(),
      room: formStudent.room.trim(),
    };

    if (
      students.some(
        (student) => student.nis === cleanStudent.nis && student.nis !== editingNis,
      )
    ) {
      setFormError("NIS sudah digunakan. Masukkan NIS yang berbeda.");
      return;
    }

    setFormError("");
    setIsSaving(true);
    try {
      if (editingNis) {
        await updateStudent(editingNis, cleanStudent);
      } else {
        await createStudent(cleanStudent);
      }
      setIsFormOpen(false);
    } catch (error) {
      setFormError(error.message);
    } finally {
      setIsSaving(false);
    }
  }

  async function deleteStudent(nis) {
    setActionError("");
    try {
      await removeStudent(nis);
      setSelectedStudent(null);
    } catch (error) {
      setActionError(error.message);
    }
  }

  async function handleImportFile(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setImportError("");
    setImportNotice("");
    setImportPreview(null);

    const fileName = file.name.toLowerCase();
    if (!fileName.endsWith(".xlsx") && !fileName.endsWith(".csv")) {
      setImportError("Pilih file Excel .xlsx atau .csv.");
      return;
    }
    if (file.size > MAX_IMPORT_FILE_SIZE) {
      setImportError("Ukuran file maksimal 5 MB.");
      return;
    }

    setIsReadingImport(true);
    try {
      let rows;
      if (fileName.endsWith(".csv")) {
        rows = parseCsv(await file.text());
      } else {
        const { readSheet } = await import("read-excel-file/browser");
        rows = await readSheet(file, { parseNumber: (value) => value });
      }
      const headerRowIndex = rows.findIndex((row) => row.some((cell) => getCellText(cell)));

      if (headerRowIndex < 0) {
        throw new Error("File Excel kosong.");
      }

      const headers = rows[headerRowIndex].map(normalizeHeader);
      const columnIndexes = {
        nis: headers.findIndex((header) => ["nis", "nomorinduksantri"].includes(header)),
        name: headers.findIndex((header) => ["namasantri", "nama", "namalengkap"].includes(header)),
        level: headers.findIndex((header) => ["jenjang", "tingkat", "level"].includes(header)),
        room: headers.findIndex((header) => ["kamar", "ruang"].includes(header)),
        status: headers.findIndex((header) => header === "status"),
      };
      const missingColumns = ["nis", "name", "level", "room"].filter(
        (column) => columnIndexes[column] < 0,
      );
      if (missingColumns.length > 0) {
        throw new Error(
          "Kolom wajib tidak ditemukan. Gunakan template: NIS, Nama Santri, Jenjang, Kamar, Status.",
        );
      }

      const validStudents = [];
      const skippedRows = [];
      const knownNis = new Set(students.map((student) => student.nis));
      const fileNis = new Set();
      let nonEmptyRows = 0;

      for (let rowIndex = headerRowIndex + 1; rowIndex < rows.length; rowIndex += 1) {
        const row = rows[rowIndex];
        if (!row.some((cell) => getCellText(cell))) continue;

        nonEmptyRows += 1;
        const excelRow = rowIndex + 1;
        if (nonEmptyRows > MAX_IMPORT_ROWS) {
          throw new Error(`Maksimal ${MAX_IMPORT_ROWS} baris santri per file.`);
        }

        const nis = getCellText(row[columnIndexes.nis]);
        const name = getCellText(row[columnIndexes.name]);
        const level = normalizeLevel(getCellText(row[columnIndexes.level]));
        const room = getCellText(row[columnIndexes.room]);
        const rawStatus = columnIndexes.status < 0
          ? ""
          : getCellText(row[columnIndexes.status]);
        const status = normalizeStatus(rawStatus);

        let problem = "";
        if (!nis || !name || !room) {
          problem = "NIS, nama, dan kamar wajib diisi.";
        } else if (nis.length > 100 || name.length > 200 || room.length > 100) {
          problem = "NIS, nama, atau kamar terlalu panjang.";
        } else if (!level) {
          problem = "Jenjang harus MTs atau MA.";
        } else if (!status) {
          problem = "Status harus Aktif atau Tidak Aktif.";
        } else if (knownNis.has(nis)) {
          problem = `NIS ${nis} sudah terdaftar; baris dilewati.`;
        } else if (fileNis.has(nis)) {
          problem = `NIS ${nis} duplikat di file; baris dilewati.`;
        }

        if (problem) {
          skippedRows.push({ row: excelRow, message: problem });
          continue;
        }

        fileNis.add(nis);
        validStudents.push({ nis, name, level, room, status });
      }

      if (nonEmptyRows === 0) {
        throw new Error("Tidak ada baris data santri setelah judul kolom.");
      }

      setImportPreview({
        fileName: file.name,
        students: validStudents,
        skippedRows,
      });
    } catch (error) {
      setImportError(error.message || "File Excel tidak dapat dibaca.");
    } finally {
      setIsReadingImport(false);
    }
  }

  async function importStudents() {
    if (!importPreview?.students.length || isImporting) return;

    setIsImporting(true);
    setImportError("");
    setImportNotice("");
    try {
      const result = await apiRequest("/api/students/import", {
        method: "POST",
        body: JSON.stringify({ students: importPreview.students }),
      });
      const refreshed = await refreshData();
      setImportPreview(null);

      const duplicateMessage = result.duplicates.length
        ? ` ${result.duplicates.length} NIS duplikat dilewati.`
        : "";
      setImportNotice(
        refreshed
          ? `${result.imported} santri berhasil diimpor.${duplicateMessage}`
          : `Impor selesai (${result.imported} santri), tetapi daftar belum berhasil diperbarui. Muat ulang data untuk melihat hasilnya.`,
      );
    } catch (error) {
      setImportError(error.message);
    } finally {
      setIsImporting(false);
    }
  }

  function downloadImportTemplate() {
    const content = "\uFEFFNIS,Nama Santri,Jenjang,Kamar,Status\r\n";
    const file = new Blob([content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "template-import-santri.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const pageError = actionError || dataError || importError;

  return (
    <div className="min-h-screen bg-[#f2faf7]">
      <Sidebar />
      <main className="px-4 pb-8 pt-24 sm:px-6 md:ml-56 md:px-8 md:pt-7">
        <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Users size={20} />
            </span>
            <div>
              <h1 className="text-xl font-bold text-emerald-800">Data Santri</h1>
              <p className="mt-1 text-xs text-slate-500">
                Kelola data santri dan jenjang pendidikan.
              </p>
            </div>
          </div>
          {canEdit && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={downloadImportTemplate}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50"
              >
                <Download size={15} />
                Template CSV (Excel)
              </button>
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                disabled={isReadingImport || isImporting}
                className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-50 disabled:cursor-wait disabled:opacity-60"
              >
                {isReadingImport ? <LoaderCircle size={15} className="animate-spin" /> : <FileSpreadsheet size={15} />}
                {isReadingImport ? "Membaca Excel..." : "Import Excel"}
              </button>
              <input
                ref={importInputRef}
                type="file"
                accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => openStudentForm()}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
              >
                <Plus size={15} />
                Tambah Santri
              </button>
            </div>
          )}
        </header>

        {(pageError || importNotice) && (
          <div className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm ${
            pageError
              ? "border-red-200 bg-red-50 text-red-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}>
            <p role={pageError ? "alert" : "status"}>{pageError || importNotice}</p>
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

        <section className="overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:p-5">
            <div>
              <h2 className="text-base font-bold text-emerald-800">Daftar Santri</h2>
              <p className="mt-1 text-xs text-slate-500">
                Total {students.length} santri terdaftar
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <label className="relative">
                <span className="sr-only">Filter jenjang</span>
                <select
                  value={levelFilter}
                  onChange={(event) => setLevelFilter(event.target.value)}
                  className="appearance-none rounded-lg border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-xs text-slate-700 outline-none focus:border-emerald-500"
                >
                  <option>Semua</option>
                  <option>MTs</option>
                  <option>MA</option>
                </select>
                <ChevronDown
                  size={14}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                />
              </label>
              <label className="relative">
                <span className="sr-only">Filter kamar</span>
                <select
                  value={roomFilter}
                  onChange={(event) => setRoomFilter(event.target.value)}
                  className="w-full appearance-none rounded-lg border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-xs text-slate-700 outline-none focus:border-emerald-500 sm:w-36"
                >
                  <option value="Semua">Semua kamar</option>
                  {Array.from({ length: 8 }, (_, index) => String(index + 1)).map((room) => (
                    <option key={room} value={room}>
                      Kamar {room}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={14}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-500"
                />
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Cari nama atau NIS santri</span>
              <Search
                size={16}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Cari NIS atau nama santri..."
                className="w-full rounded-lg border border-slate-200 py-2.5 pl-9 pr-3 text-xs text-slate-700 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              />
            </label>
            <label className="relative">
              <span className="sr-only">Filter status</span>
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="w-full appearance-none rounded-lg border border-slate-200 bg-white py-2.5 pl-3 pr-9 text-xs text-slate-700 outline-none focus:border-emerald-500 sm:w-36"
              >
                <option>Semua</option>
                <option>Aktif</option>
                <option>Tidak Aktif</option>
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
                  <th className="px-5 py-3">Foto</th>
                  <th className="px-4 py-3">Nama Santri</th>
                  <th className="px-4 py-3">NIS</th>
                  <th className="px-4 py-3">Jenjang</th>
                  <th className="px-4 py-3">Kamar</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                {filteredStudents.map((student) => (
                  <tr key={student.nis} className="hover:bg-emerald-50/40">
                    <td className="px-5 py-3">
                      {student.photoUrl ? (
                        <Image
                          src={student.photoUrl}
                          alt={`Foto ${student.name}`}
                          loading="lazy"
                          width={32}
                          height={32}
                          unoptimized
                          className="h-8 w-8 rounded-full object-cover"
                        />
                      ) : (
                        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-700">
                          {getStudentInitials(student.name)}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-slate-700">
                      {student.name}
                    </td>
                    <td className="px-4 py-3">{student.nis}</td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-blue-50 px-2 py-1 text-[10px] font-semibold text-blue-700">
                        {student.level}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{student.room}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                          student.status === "Aktif"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {student.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedStudent(student)}
                        aria-label={`Lihat data ${student.name}`}
                        className="inline-flex rounded-md p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-700"
                      >
                        <Eye size={15} />
                      </button>
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openStudentForm(student)}
                          aria-label={`Edit data ${student.name}`}
                          className="inline-flex rounded-md p-1.5 text-slate-400 hover:bg-emerald-50 hover:text-emerald-700"
                        >
                          <Pencil size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                      {isLoading
                        ? "Memuat data santri..."
                        : students.length === 0
                        ? "Belum ada data santri. Gunakan tombol Tambah Santri untuk mulai mengisi."
                        : "Tidak ada santri yang sesuai dengan filter."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
            Menampilkan {filteredStudents.length} dari {students.length} santri
          </div>
        </section>
      </main>

      {canEdit && importPreview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-import-title"
            className="w-full max-w-xl rounded-2xl bg-white p-5 shadow-xl sm:p-6"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 id="student-import-title" className="text-lg font-bold text-emerald-800">
                  Pratinjau import santri
                </h2>
                <p className="mt-1 break-all text-xs text-slate-500">{importPreview.fileName}</p>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                disabled={isImporting}
                aria-label="Tutup pratinjau import"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 disabled:opacity-50"
              >
                <X size={18} />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-2 gap-3 text-center text-xs sm:grid-cols-3">
              <div className="rounded-lg bg-emerald-50 p-3">
                <strong className="block text-lg text-emerald-700">{importPreview.students.length}</strong>
                Siap diimpor
              </div>
              <div className="rounded-lg bg-amber-50 p-3">
                <strong className="block text-lg text-amber-700">{importPreview.skippedRows.length}</strong>
                Akan dilewati
              </div>
            </div>

            <p className="mb-3 text-xs leading-5 text-slate-600">
              Baris yang dilewati mencakup data tidak valid dan NIS duplikat. Data lama tidak akan ditimpa.
              Jika NIS memiliki angka nol di depan, pastikan kolom NIS disimpan sebagai teks di Excel.
            </p>
            {importPreview.skippedRows.length > 0 && (
              <div className="mb-4 max-h-40 overflow-y-auto rounded-lg border border-amber-100 bg-amber-50/50 p-3">
                <ul className="space-y-1.5 text-xs text-amber-900">
                  {importPreview.skippedRows.slice(0, 10).map((item) => (
                    <li key={`${item.row}-${item.message}`}>Baris {item.row}: {item.message}</li>
                  ))}
                  {importPreview.skippedRows.length > 10 && (
                    <li className="font-semibold">
                      Dan {importPreview.skippedRows.length - 10} baris lainnya.
                    </li>
                  )}
                </ul>
              </div>
            )}

            {importError && <p role="alert" className="mb-3 text-xs text-red-600">{importError}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                disabled={isImporting}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => void importStudents()}
                disabled={isImporting || importPreview.students.length === 0}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isImporting ? <LoaderCircle size={14} className="animate-spin" /> : <Upload size={14} />}
                {isImporting ? "Mengimpor..." : "Impor santri"}
              </button>
            </div>
          </section>
        </div>
      )}

      {canEdit && isFormOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-form-title"
            className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="student-form-title" className="text-lg font-bold text-emerald-800">
                {editingNis ? "Edit Data Santri" : "Tambah Santri"}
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
            <form onSubmit={saveStudent} className="space-y-4">
              <div className="flex items-center gap-4">
                {formStudent.photoUrl ? (
                  <Image
                    src={formStudent.photoUrl}
                    alt={`Foto ${formStudent.name || "santri"}`}
                    width={64}
                    height={64}
                    unoptimized
                    className="h-16 w-16 rounded-full object-cover"
                  />
                ) : (
                  <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-700">
                    {formStudent.name ? getStudentInitials(formStudent.name) : <ImagePlus size={22} />}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <label className="block text-xs font-medium text-slate-700">
                    Foto profil
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handlePhotoChange}
                      disabled={isSaving || isReadingPhoto}
                      className="mt-1.5 block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-emerald-700 hover:file:bg-emerald-100 disabled:opacity-50"
                    />
                  </label>
                  <p className="mt-1 text-[10px] text-slate-400">JPG, PNG, atau WebP; maksimal 1 MB.</p>
                  {formStudent.photoUrl && (
                    <button
                      type="button"
                      onClick={() => setFormStudent((current) => ({ ...current, photoUrl: "" }))}
                      disabled={isSaving || isReadingPhoto}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-50"
                    >
                      <Trash2 size={13} />
                      Hapus foto
                    </button>
                  )}
                </div>
              </div>
              <label className="block text-xs font-medium text-slate-700">
                Nama lengkap
                <input
                  required
                  value={formStudent.name}
                  onChange={(event) =>
                    setFormStudent({ ...formStudent, name: event.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                />
              </label>
              <label className="block text-xs font-medium text-slate-700">
                NIS
                <input
                  required
                  disabled={Boolean(editingNis)}
                  value={formStudent.nis}
                  onChange={(event) =>
                    setFormStudent({ ...formStudent, nis: event.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 disabled:bg-slate-100 disabled:text-slate-500"
                />
                {editingNis && (
                  <span className="mt-1 block text-[10px] font-normal text-slate-400">
                    NIS tidak dapat diubah setelah data disimpan.
                  </span>
                )}
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-xs font-medium text-slate-700">
                  Jenjang
                  <select
                    value={formStudent.level}
                    onChange={(event) =>
                      setFormStudent({ ...formStudent, level: event.target.value })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                  >
                    <option>MTs</option>
                    <option>MA</option>
                  </select>
                </label>
                <label className="block text-xs font-medium text-slate-700">
                  Kamar
                  <input
                    required
                    value={formStudent.room}
                    onChange={(event) =>
                      setFormStudent({ ...formStudent, room: event.target.value })
                    }
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                  />
                </label>
              </div>
              <label className="block text-xs font-medium text-slate-700">
                Status
                <select
                  value={formStudent.status}
                  onChange={(event) =>
                    setFormStudent({ ...formStudent, status: event.target.value })
                  }
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                >
                  <option>Aktif</option>
                  <option>Tidak Aktif</option>
                </select>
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
                  disabled={isSaving || isReadingPhoto}
                  aria-busy={isSaving || isReadingPhoto}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-70"
                >
                  {(isSaving || isReadingPhoto) && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
                  {isReadingPhoto ? "Memproses foto..." : isSaving ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {selectedStudent && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="student-detail-title"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl sm:p-6"
          >
            <div className="mb-5 flex items-center justify-between">
              <h2 id="student-detail-title" className="text-lg font-bold text-emerald-800">
                Detail Santri
              </h2>
              <button
                type="button"
                onClick={() => setSelectedStudent(null)}
                aria-label="Tutup detail"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mb-5 flex justify-center">
              {selectedStudent.photoUrl ? (
                <Image
                  src={selectedStudent.photoUrl}
                  alt={`Foto ${selectedStudent.name}`}
                  width={96}
                  height={96}
                  unoptimized
                  className="h-24 w-24 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100 text-lg font-bold text-emerald-700">
                  {getStudentInitials(selectedStudent.name)}
                </span>
              )}
            </div>
            <div className="space-y-3 text-sm">
              {[
                ["Nama", selectedStudent.name],
                ["NIS", selectedStudent.nis],
                ["Jenjang", selectedStudent.level],
                ["Kamar", selectedStudent.room],
                ["Status", selectedStudent.status],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-4 border-b border-slate-100 pb-2"
                >
                  <span className="text-slate-500">{label}</span>
                  <span className="text-right font-medium text-slate-800">{value}</span>
                </div>
              ))}
            </div>
            {canEdit && (
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => deleteStudent(selectedStudent.nis)}
                  className="rounded-lg border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50"
                >
                  Hapus data santri
                </button>
                <button
                  type="button"
                  onClick={() => {
                    openStudentForm(selectedStudent);
                    setSelectedStudent(null);
                  }}
                  className="rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  Edit
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
