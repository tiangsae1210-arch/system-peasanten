
"use client";

import { useEffect, useState } from "react";
import {
  Clock3,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Save,
  Settings,
  Store,
} from "lucide-react";
import Sidebar from "../components/sidebar";
import { usePesantrenData } from "../components/pesantren-data-provider";
import { apiRequest } from "../../lib/api-client";
import { isValidPhoneNumber, normalizePhoneNumber } from "../../lib/phone";

const emptyContact = {
  name: "",
  description: "",
  address: "",
  phone: "",
  email: "",
  mapsUrl: "",
  officeHours: "",
};

function phoneHref(phone) {
  const digits = normalizePhoneNumber(phone);
  return isValidPhoneNumber(digits) && digits ? `tel:+${digits}` : null;
}

function whatsappHref(phone) {
  const digits = normalizePhoneNumber(phone);
  return isValidPhoneNumber(digits) && digits ? `https://wa.me/${digits}` : null;
}

export default function HubungiKami() {
  const { canEdit } = usePesantrenData();
  const [contact, setContact] = useState(emptyContact);
  const [draft, setDraft] = useState(emptyContact);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;

    apiRequest("/api/contact")
      .then(({ contact: loadedContact }) => {
        if (!active) return;
        setContact(loadedContact);
        setDraft(loadedContact);
        setIsLoading(false);
      })
      .catch((loadError) => {
        if (!active) return;
        setError(loadError.message);
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  function updateDraft(field, value) {
    setDraft((current) => ({ ...current, [field]: value }));
  }

  function beginEditing() {
    setDraft(contact);
    setError("");
    setNotice("");
    setIsEditing(true);
  }

  function cancelEditing() {
    setDraft(contact);
    setError("");
    setNotice("");
    setIsEditing(false);
  }

  async function saveContact(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    setIsSubmitting(true);

    try {
      const { contact: savedContact } = await apiRequest("/api/contact", {
        method: "PUT",
        body: JSON.stringify(draft),
      });
      setContact(savedContact);
      setDraft(savedContact);
      setIsEditing(false);
      setNotice("Informasi kontak berhasil diperbarui.");
    } catch (saveError) {
      setError(saveError.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  const phoneLink = phoneHref(contact.phone);
  const whatsappLink = whatsappHref(contact.phone);

  return (
    <div className="min-h-screen bg-[#f2faf7]">
      <Sidebar />
      <main className="px-4 pb-8 pt-24 sm:px-6 md:ml-56 md:px-8 md:pt-7">
        <header className="mb-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <Phone size={20} />
            </span>
            <div>
              <h1 className="text-xl font-bold text-emerald-800">Hubungi Kami</h1>
              <p className="mt-1 text-xs text-slate-500">
                Informasi dan bantuan pengelola pondok pesantren.
              </p>
            </div>
          </div>
          {canEdit && !isEditing && (
            <button
              type="button"
              onClick={beginEditing}
              className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50"
            >
              <Settings size={15} />
              <span className="hidden sm:inline">Atur kontak</span>
            </button>
          )}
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

        {isLoading ? (
          <p role="status" className="rounded-xl border border-emerald-100 bg-white p-8 text-center text-sm text-slate-500">
            Memuat informasi kontak...
          </p>
        ) : isEditing ? (
          <section className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="mb-5 flex items-center gap-2 text-base font-bold text-emerald-800">
              <Settings size={18} />
              Pengaturan informasi kontak
            </h2>
            <form onSubmit={saveContact} className="grid gap-4 md:grid-cols-2">
              {[
                ["name", "Nama lembaga", "text"],
                ["phone", "Nomor telepon", "tel"],
                ["email", "Email", "email"],
                ["officeHours", "Jam layanan", "text"],
                ["mapsUrl", "URL Google Maps", "url"],
              ].map(([field, label, type]) => (
                <label key={field} className="text-xs font-medium text-slate-700">
                  {label}
                  <input
                    type={type}
                    maxLength={field === "mapsUrl" ? 1000 : 254}
                    placeholder={field === "phone" ? "Contoh: 081234567890 atau 6281234567890" : undefined}
                    value={draft[field]}
                    onChange={(event) => updateDraft(field, event.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  />
                </label>
              ))}
              <label className="text-xs font-medium text-slate-700 md:col-span-2">
                Alamat lengkap
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={draft.address}
                  onChange={(event) => updateDraft("address", event.target.value)}
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </label>
              <label className="text-xs font-medium text-slate-700 md:col-span-2">
                Deskripsi
                <textarea
                  rows={3}
                  maxLength={1000}
                  value={draft.description}
                  onChange={(event) => updateDraft("description", event.target.value)}
                  className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                />
              </label>
              <div className="flex gap-3 md:col-span-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
                >
                  <Save size={16} />
                  {isSubmitting ? "Menyimpan..." : "Simpan"}
                </button>
                <button
                  type="button"
                  onClick={cancelEditing}
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
              </div>
            </form>
          </section>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="overflow-hidden rounded-xl border border-emerald-100 bg-white shadow-sm">
              <div className="border-b border-emerald-100 bg-emerald-700 px-6 py-7 text-white">
                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
                  <Store size={24} />
                </span>
                <h2 className="mt-4 text-2xl font-bold">{contact.name || "Modern Amanah"}</h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-emerald-50">
                  {contact.description || "Silakan hubungi pengelola pondok pesantren."}
                </p>
              </div>
              <div className="grid gap-px bg-slate-100 md:grid-cols-2">
                {[
                  contact.address
                    ? {
                        icon: MapPin,
                        label: "Alamat",
                        value: contact.address,
                        href: contact.mapsUrl || null,
                        external: true,
                      }
                    : null,
                  contact.phone
                    ? { icon: Phone, label: "Telepon", value: contact.phone, href: phoneLink, external: false }
                    : null,
                  contact.email
                    ? { icon: Mail, label: "Email", value: contact.email, href: `mailto:${contact.email}`, external: false }
                    : null,
                  contact.officeHours
                    ? { icon: Clock3, label: "Jam layanan", value: contact.officeHours, href: null, external: false }
                    : null,
                ].filter(Boolean).map((item) => {
                  const Icon = item.icon;
                  const content = (
                    <>
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                        <Icon size={17} />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-[10px] uppercase tracking-wide text-slate-400">{item.label}</span>
                        <span className="mt-1 block break-words text-sm font-semibold text-slate-700">{item.value}</span>
                      </span>
                    </>
                  );

                  return item.href ? (
                    <a
                      key={item.label}
                      href={item.href}
                      target={item.external ? "_blank" : undefined}
                      rel={item.external ? "noopener noreferrer" : undefined}
                      className="flex items-start gap-3 bg-white p-5 transition-colors hover:bg-emerald-50/40"
                    >
                      {content}
                    </a>
                  ) : (
                    <div key={item.label} className="flex items-start gap-3 bg-white p-5">
                      {content}
                    </div>
                  );
                })}
              </div>
            </section>

            <aside className="rounded-xl border border-emerald-100 bg-white p-5 shadow-sm">
              <h2 className="font-bold text-emerald-800">Tindak lanjut cepat</h2>
              <p className="mt-1 text-xs leading-5 text-slate-500">
                Pilih kanal komunikasi yang tersedia.
              </p>
              <div className="mt-4 space-y-3">
                {whatsappLink && (
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <MessageCircle size={17} />
                    WhatsApp
                  </a>
                )}
                {contact.email && (
                  <a
                    href={`mailto:${contact.email}`}
                    className="flex items-center justify-center gap-2 rounded-lg border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-emerald-700 hover:bg-emerald-50"
                  >
                    <Mail size={17} />
                    Kirim email
                  </a>
                )}
                {!whatsappLink && !contact.email && (
                  <p className="rounded-lg bg-slate-50 p-4 text-xs text-slate-500">
                    Nomor WhatsApp atau email belum diatur.
                  </p>
                )}
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
