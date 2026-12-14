"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import {
  registerFeedCareMember,
  takeAccountReturn,
  takePendingFeedCareItem,
} from "../components/feedcare-auth";

export default function FeedCareRegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function signUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    setIsSubmitting(true);
    setError("");

    try {
      await registerFeedCareMember({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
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
        cause instanceof Error ? cause.message : "Pendaftaran FeedCare gagal.",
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
        <h1 className="mt-2 text-2xl font-bold text-gray-900">
          Daftar member
        </h1>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          Buat akun untuk memilih produk dan membuat pesanan FeedCare.
        </p>
        <form onSubmit={signUp} className="mt-6 space-y-4">
          <MemberField
            id="feedcare-name"
            label="Nama"
            type="text"
            autoComplete="name"
            maxLength={100}
            value={name}
            onChange={setName}
          />
          <MemberField
            id="feedcare-email"
            label="Email"
            type="email"
            autoComplete="email"
            maxLength={254}
            value={email}
            onChange={setEmail}
          />
          <MemberField
            id="feedcare-phone"
            label="Nomor telepon"
            type="tel"
            autoComplete="tel"
            maxLength={20}
            minLength={8}
            value={phone}
            onChange={setPhone}
          />
          <MemberField
            id="feedcare-password"
            label="Password"
            type="password"
            autoComplete="new-password"
            maxLength={256}
            minLength={8}
            value={password}
            onChange={setPassword}
          />
          <p className="-mt-2 text-xs leading-5 text-gray-500">
            Password minimal 8 karakter, dengan setidaknya 1 angka dan 1
            karakter khusus.
          </p>
          {error && (
            <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-11 w-full rounded-xl bg-[#2F7D4A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#276A3F] disabled:opacity-60"
          >
            {isSubmitting ? "Membuat akun..." : "Daftar dan lanjut"}
          </button>
        </form>
        <p className="mt-5 text-center text-sm text-gray-600">
          Sudah punya akun?{" "}
          <Link
            href="/feedcare/login"
            className="font-semibold text-[#2F7D4A] underline"
          >
            Login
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

function MemberField(props: {
  id: string;
  label: string;
  type: string;
  autoComplete: string;
  maxLength: number;
  minLength?: number;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label
        htmlFor={props.id}
        className="mb-1.5 block text-sm font-medium text-gray-800"
      >
        {props.label}
      </label>
      <input
        id={props.id}
        type={props.type}
        autoComplete={props.autoComplete}
        required
        maxLength={props.maxLength}
        minLength={props.minLength}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        className="min-h-11 w-full rounded-xl border border-gray-300 px-4 py-3 text-sm outline-none focus:border-[#2F7D4A] focus:ring-2 focus:ring-[#2F7D4A]/15"
      />
    </div>
  );
}
