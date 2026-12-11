"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { apiRequest } from "../../lib/api-client";
import { usePesantrenData } from "./pesantren-data-provider";
import {
  ClipboardList,
  CalendarCheck,
  LayoutDashboard,
  LogOut,
  Menu,
  Phone,
  Shield,
  UserCircle,
  Users,
  X,
} from "lucide-react";

const baseMenuGroups = [
  {
    label: "UTAMA",
    items: [
      { name: "Beranda", path: "/dashboard", icon: LayoutDashboard },
      { name: "Santri", path: "/santri", icon: Users },
    ],
  },
  {
    label: "OPERASIONAL",
    items: [
      { name: "Pelanggaran", path: "/pelanggaran", icon: ClipboardList },
      { name: "Perizinan", path: "/perizinan", icon: CalendarCheck },
    ],
  },
  {
    label: "PENGATURAN",
    items: [
      { name: "Profil Admin", path: "/profile", icon: UserCircle },
      { name: "Hubungi Kami", path: "/hubungi-kami", icon: Phone },
    ],
  },
];

export default function Sidebar() {
  const { currentUser } = usePesantrenData();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const menuGroups = currentUser?.role === "superadmin"
    ? [
        ...baseMenuGroups,
        {
          label: "ADMINISTRASI",
          items: [{ name: "Pengguna", path: "/pengguna", icon: Shield }],
        },
      ]
    : baseMenuGroups;

  async function logout() {
    setLogoutError("");

    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      window.location.replace("/login");
    } catch (error) {
      setLogoutError(error.message);
    }
  }

  return (
    <aside className="fixed inset-x-0 top-0 z-50 border-b border-slate-200 bg-white md:inset-y-0 md:left-0 md:right-auto md:flex md:w-56 md:flex-col md:border-b-0 md:border-r">
      <div className="flex items-center justify-between p-4 md:p-5">
        <Link
          href="/dashboard"
          className="flex items-center gap-3"
          onClick={() => setIsOpen(false)}
        >
          <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white">
            <Image
              src="/logo-pondok.png"
              alt="Logo Pondok"
              width={48}
              height={48}
              className="h-full w-full object-contain"
              priority
            />
          </span>
          <span>
            <span className="block text-sm font-bold leading-tight text-emerald-800">
              Sirojul Hikmah
            </span>
            <span className="block text-xs text-slate-500">Sistem Pesantren</span>
          </span>
        </Link>
        <button
          type="button"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label={isOpen ? "Tutup navigasi" : "Buka navigasi"}
          aria-expanded={isOpen}
          onClick={() => setIsOpen((open) => !open)}
        >
          {isOpen ? <X size={21} /> : <Menu size={21} />}
        </button>
      </div>

      <nav
        aria-label="Navigasi utama"
        className={`${isOpen ? "block" : "hidden"} max-h-[calc(100vh-72px)] overflow-y-auto px-3 pb-4 md:block md:max-h-none md:flex-1`}
      >
        {menuGroups.map((group) => (
          <div key={group.label} className="mb-3">
            <p className="px-3 pb-1.5 pt-2 text-[10px] font-bold tracking-[0.14em] text-slate-400">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.path;

                return (
                  <Link
                    key={item.path}
                    href={item.path}
                    onClick={() => setIsOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                      active
                        ? "bg-emerald-600 font-semibold text-white shadow-sm"
                        : "text-slate-600 hover:bg-emerald-50 hover:text-emerald-800"
                    }`}
                  >
                    <Icon size={18} />
                    <span>{item.name}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className={`${isOpen ? "block" : "hidden"} border-t border-slate-100 p-3 md:block`}>
        {currentUser && (
          <Link
            href="/profile"
            onClick={() => setIsOpen(false)}
            className="mb-2 block rounded-lg bg-slate-50 px-3 py-2 transition-colors hover:bg-emerald-50"
          >
            <div className="flex items-center gap-2">
              {currentUser.avatarUrl ? (
                <img
                  src={currentUser.avatarUrl}
                  alt=""
                  className="h-8 w-8 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700">
                  {currentUser.username?.[0]?.toUpperCase() || "U"}
                </span>
              )}
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-slate-700">{currentUser.username}</p>
                <p className="mt-0.5 text-[10px] text-slate-500">
                  {currentUser.role === "superadmin"
                    ? "Superadmin"
                    : currentUser.role === "admin"
                      ? "Admin"
                      : "Pengguna"}
                </p>
              </div>
            </div>
          </Link>
        )}
        {logoutError && <p role="alert" className="mb-2 text-xs text-red-600">{logoutError}</p>}
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-600 transition-colors hover:bg-red-50 hover:text-red-700"
        >
          <LogOut size={18} />
          Keluar
        </button>
      </div>
    </aside>
  );
}
