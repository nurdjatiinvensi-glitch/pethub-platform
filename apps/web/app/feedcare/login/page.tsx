"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import {
  loginFeedCareMember,
  takeAccountReturn,
  takePendingFeedCareItem,
} from "../components/feedcare-auth";

export default function FeedCareLoginPage() {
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

    try {
      await loginFeedCareMember({ email: email.trim(), password });
      const itemId = takePendingFeedCareItem();
      const returnToAccount = takeAccountReturn();
      router.replace(
        itemId
          ? `/feedcare/checkout?itemId=${encodeURIComponent(itemId)}`
          : returnToAccount
            ? "/akun"
            : "/feedcare",
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Login FeedCare gagal.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8FAF9] px-5 py-12">
      <section className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-7 shadow-sm sm:p-9">
        <p className="text-sm font-bold tracking-wide text-[#2F7D4A]">
          FEEDCARE
        </p>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">Login member</h1>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          Masuk untuk melanjutkan pilihan dan pesanan FeedCare.
        </p>
        <form onSubmit={signIn} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="feedcare-email"
              className="mb-1.5 block text-sm font-medium text-gray-800"
            >
              Email
            </label>
            <input
              id="feedcare-email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="min-h-11 w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-[#2F7D4A] focus:ring-2 focus:ring-[#2F7D4A]/15"
            />
          </div>
          <div>
            <label
              htmlFor="feedcare-password"
              className="mb-1.5 block text-sm font-medium text-gray-800"
            >
              Password
            </label>
            <input
              id="feedcare-password"
              type="password"
              autoComplete="current-password"
              required
              maxLength={256}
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
            {isSubmitting ? "Memeriksa..." : "Login"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-gray-600">
          Belum punya akun?{" "}
          <Link
            href="/feedcare/register"
            className="font-semibold text-[#2F7D4A] underline"
          >
            Daftar
          </Link>
        </p>
        <Link
          href="/feedcare"
          className="mt-4 block text-center text-sm text-gray-500 hover:text-gray-700"
        >
          Kembali ke FeedCare
        </Link>
      </section>
    </main>
  );
}
