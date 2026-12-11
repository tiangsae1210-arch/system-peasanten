"use client";

import { useState } from "react";
import Image from "next/image";
import { apiRequest } from "../../lib/api-client";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";

export default function LoginForm() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function submitLogin(event) {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await apiRequest("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });
      window.location.replace("/dashboard");
    } catch (loginError) {
      setError(loginError.message);
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f2faf7] px-4 py-10">
      <section className="w-full max-w-md rounded-2xl border border-emerald-100 bg-white p-6 shadow-lg sm:p-8">
        <div className="mb-7 text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl bg-white">
            <Image
              src="/logo-pondok.png"
              alt="Logo Pondok Sirojul Hikmah"
              width={64}
              height={64}
              className="h-full w-full object-contain"
              priority
            />
          </span>
          <h1 className="mt-4 text-2xl font-bold text-emerald-800">Sirojul Hikmah</h1>
          <p className="mt-1 text-sm text-slate-500">Masuk ke Sistem Informasi Pesantren</p>
        </div>

        <form onSubmit={submitLogin} className="space-y-5">
          <label className="block text-sm font-medium text-slate-700">
            Nama pengguna
            <input
              required
              type="text"
              autoComplete="username"
              maxLength={64}
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-3 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
              placeholder="Masukkan nama pengguna"
            />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Kata sandi
            <span className="relative mt-1.5 block">
              <LockKeyhole
                size={16}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                required
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full rounded-lg border border-slate-200 py-3 pl-9 pr-11 text-sm outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                placeholder="Masukkan kata sandi"
              />
              <button
                type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>

          {error && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
          >
            {isSubmitting ? "Memeriksa akun..." : "Masuk"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs leading-5 text-slate-400">
          Masuk menggunakan nama pengguna dan kata sandi akun yang telah dibuat oleh superadmin.
        </p>
      </section>
    </main>
  );
}
