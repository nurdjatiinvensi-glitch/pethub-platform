"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

type AdminSession = {
  role: "ADMIN" | "FEEDCARE_DISTRIBUTOR";
};

function isAdminSession(value: unknown): value is AdminSession {
  if (!value || typeof value !== "object") return false;
  const session = value as Record<string, unknown>;
  return session.role === "ADMIN" || session.role === "FEEDCARE_DISTRIBUTOR";
}

function getErrorMessage(value: unknown) {
  if (!value || typeof value !== "object" || !("message" in value)) {
    return undefined;
  }
  return typeof value.message === "string" ? value.message : undefined;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError("");

    const apiUrl = (
      process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3002"
    ).replace(/\/+$/, "");

    try {
      const response = await fetch(`${apiUrl}/admin/auth/login`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result: unknown = await response.json().catch(() => null);

      if (!response.ok || !isAdminSession(result)) {
        throw new Error(
          getErrorMessage(result) ?? "Email atau password tidak valid.",
        );
      }

      router.push(
        result.role === "FEEDCARE_DISTRIBUTOR" ? "/admin/penyaluran" : "/admin",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Tidak dapat menghubungi server admin.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAF9] px-5 py-12">
      <section className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-7 shadow-sm sm:p-9">
        <p className="text-sm font-bold tracking-wide text-[#2F7D4A]">
          PET HUB ADMIN
        </p>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">Masuk</h1>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          Gunakan akun Admin atau Admin Penyalur untuk melanjutkan.
        </p>
        <form onSubmit={signIn} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-sm font-medium text-gray-800"
            >
              Email
            </label>
            <input
              id="admin-email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-[#2F7D4A] focus:ring-2 focus:ring-[#2F7D4A]/15"
            />
          </div>
          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-sm font-medium text-gray-800"
            >
              Password
            </label>
            <input
              id="admin-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-[#2F7D4A] focus:ring-2 focus:ring-[#2F7D4A]/15"
            />
          </div>
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-11 w-full rounded-xl bg-[#2F7D4A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#276A3F] disabled:opacity-60"
          >
            {isSubmitting ? "Memeriksa..." : "Masuk"}
          </button>
        </form>
      </section>
    </main>
  );
}
