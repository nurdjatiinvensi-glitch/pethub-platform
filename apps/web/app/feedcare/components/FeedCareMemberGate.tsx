"use client";

import { useMemo, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";

import { createFeedCareDonor } from "../checkout/lib/feedcare-checkout";

export type FeedCareMember = {
  id: string;
  name: string;
  email: string;
  phone: string;
};

export const MEMBER_STORAGE_KEY = "pethub.feedcare.member";

export function getFeedCareMemberSnapshot() {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(MEMBER_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function subscribeToFeedCareMember(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("pethub-feedcare-member-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("pethub-feedcare-member-change", onChange);
  };
}

export function parseFeedCareMember(snapshot: string | null): FeedCareMember | null {
  if (!snapshot) return null;
  try {
    const member = JSON.parse(snapshot) as Partial<FeedCareMember>;
    if (typeof member.id !== "string" || typeof member.name !== "string" ||
        typeof member.email !== "string" || typeof member.phone !== "string") return null;
    return member as FeedCareMember;
  } catch {
    return null;
  }
}

export default function FeedCareMemberGate({ children }: { children: ReactNode }) {
  const memberSnapshot = useSyncExternalStore(
    subscribeToFeedCareMember,
    getFeedCareMemberSnapshot,
    () => null,
  );
  const member = useMemo(() => parseFeedCareMember(memberSnapshot), [memberSnapshot]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");

    try {
      const created = await createFeedCareDonor({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
      });
      const nextMember = {
        id: created.id,
        name: created.name,
        email: created.email,
        phone: created.phone,
      };
      localStorage.setItem(MEMBER_STORAGE_KEY, JSON.stringify(nextMember));
      window.dispatchEvent(new Event("pethub-feedcare-member-change"));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Akun FeedCare gagal dibuat.");
    } finally {
      setSaving(false);
    }
  }

  if (member) {
    return (
      <>
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-6 pt-5 text-sm text-gray-700">
          <span>Member: <strong>{member.name}</strong></span>
          <button
            type="button"
            onClick={() => {
              localStorage.removeItem(MEMBER_STORAGE_KEY);
              window.dispatchEvent(new Event("pethub-feedcare-member-change"));
            }}
            className="font-medium text-[#2F7D4A] underline"
          >
            Ganti akun
          </button>
        </div>
        {children}
      </>
    );
  }

  return (
    <main className="min-h-[70vh] bg-[#F8FAF9] px-5 py-12 sm:px-8">
      <section className="mx-auto max-w-xl rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-9">
        <p className="text-sm font-semibold tracking-wide text-[#2F7D4A]">FEEDCARE</p>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">Buat akun member</h1>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          Daftar dengan nama, email, dan nomor telepon untuk melihat katalog dan membuat pesanan FeedCare.
        </p>
        <form onSubmit={register} className="mt-6 space-y-4">
          <MemberField id="member-name" label="Nama" value={name} onChange={setName} type="text" autoComplete="name" placeholder="Nama lengkap" />
          <MemberField id="member-email" label="Email" value={email} onChange={setEmail} type="email" autoComplete="email" placeholder="nama@email.com" />
          <MemberField id="member-phone" label="Nomor telepon" value={phone} onChange={setPhone} type="tel" autoComplete="tel" placeholder="081234567890" />
          {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button disabled={saving} className="min-h-11 w-full rounded-xl bg-[#2F7D4A] px-5 py-3 font-semibold text-white hover:bg-[#276A3F] disabled:opacity-60">
            {saving ? "Membuat akun..." : "Buat akun dan lanjut"}
          </button>
        </form>
        <p className="mt-4 text-xs leading-5 text-gray-500">
          Sesi member ini disimpan di browser yang sedang digunakan. Fitur login aman lintas perangkat belum tersedia.
        </p>
      </section>
    </main>
  );
}

function MemberField(props: {
  id: string; label: string; value: string; onChange: (value: string) => void;
  type: string; autoComplete: string; placeholder: string;
}) {
  return (
    <div>
      <label htmlFor={props.id} className="mb-1.5 block text-sm font-medium text-gray-800">{props.label}</label>
      <input
        id={props.id}
        name={props.id}
        type={props.type}
        autoComplete={props.autoComplete}
        required
        maxLength={props.type === "email" ? 254 : props.type === "tel" ? 20 : 100}
        minLength={props.type === "tel" ? 8 : undefined}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
        placeholder={props.placeholder}
        className="min-h-11 w-full rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:border-[#2F7D4A] focus:ring-2 focus:ring-[#2F7D4A]/15"
      />
    </div>
  );
}

