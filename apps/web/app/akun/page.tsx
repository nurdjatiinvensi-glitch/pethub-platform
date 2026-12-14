"use client";

import Link from "next/link";

import AppShell from "../components/layout/AppShell";
import FeedCareMemberGate, {
  useFeedCareMember,
} from "../feedcare/components/FeedCareMemberGate";
import { rememberAccountReturn } from "../feedcare/components/feedcare-auth";

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  if (!name || !domain) return "***";
  return `${name.slice(0, 3)}***@${domain}`;
}

function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function AccountContent() {
  const { member, isLoading } = useFeedCareMember();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <p role="status" className="rounded-2xl bg-white p-6 text-sm text-gray-600">
          Memuat informasi akun...
        </p>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="mx-auto max-w-5xl px-5 py-10 sm:px-8">
        <section className="rounded-2xl border border-gray-200 bg-white p-7 shadow-sm sm:p-9">
          <p className="text-sm font-semibold text-[#2F7D4A]">PET HUB</p>
          <h1 className="mt-2 text-2xl font-bold text-gray-900">Akun Saya</h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-gray-600">
            Login atau buat akun untuk melihat informasi profil dan menggunakan
            akun FeedCare.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/feedcare/login"
              onClick={rememberAccountReturn}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#2F7D4A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#276A3F]"
            >
              Login
            </Link>
            <Link
              href="/feedcare/register"
              onClick={rememberAccountReturn}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#2F7D4A] px-5 py-3 text-sm font-semibold text-[#2F7D4A] hover:bg-[#EEF7F1]"
            >
              Buat akun
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-5 py-8 sm:px-8 lg:py-10">
      <header>
        <p className="text-sm font-semibold text-[#2F7D4A]">PET HUB</p>
        <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
          Akun Saya
        </h1>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          Informasi profil akun PetHub dan FeedCare.
        </p>
      </header>

      <section
        aria-labelledby="account-profile-heading"
        className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-8"
      >
        <div className="flex flex-col gap-5 border-b border-gray-100 pb-6 sm:flex-row sm:items-center">
          <div
            role="img"
            aria-label={`Foto profil ${member.name}`}
            className="flex h-20 w-20 items-center justify-center rounded-full bg-[#EEF7F1] text-2xl font-bold text-[#2F7D4A] ring-4 ring-[#F8FAF9]"
          >
            {getInitials(member.name)}
          </div>
          <div>
            <h2
              id="account-profile-heading"
              className="text-xl font-bold text-gray-900"
            >
              {member.name}
            </h2>
            <p className="mt-1 text-sm text-gray-500">Member FeedCare</p>
            <p className="mt-2 text-xs text-gray-400">
              Foto profil bisa disesuaikan nanti.
            </p>
          </div>
        </div>

        <dl className="divide-y divide-gray-100">
          <AccountDetail label="Nama" value={member.name} />
          <AccountDetail
            label="Email"
            value={maskEmail(member.email)}
            description="Email disamarkan untuk menjaga privasi."
          />
          <AccountDetail label="Nomor telepon" value={member.phone} />
        </dl>
      </section>

      <section className="rounded-2xl border border-[#DDEDE2] bg-[#EEF7F1] p-5 sm:p-6">
        <h2 className="font-semibold text-gray-900">Personalisasi akun</h2>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          Pengaturan foto profil dan perubahan data akun dapat ditambahkan
          nantinya. Untuk saat ini, nama, email, dan nomor telepon tersimpan
          sebagai informasi akun.
        </p>
        <Link
          href="/feedcare"
          className="mt-4 inline-flex min-h-10 items-center text-sm font-semibold text-[#2F7D4A] hover:text-[#276A3F]"
        >
          Lihat FeedCare →
        </Link>
      </section>
    </div>
  );
}

function AccountDetail({
  label,
  value,
  description,
}: {
  label: string;
  value: string;
  description?: string;
}) {
  return (
    <div className="grid gap-1 py-4 sm:grid-cols-[180px_1fr] sm:gap-4">
      <dt className="text-sm font-medium text-gray-500">{label}</dt>
      <dd className="text-sm font-semibold text-gray-900">{value}</dd>
      {description && (
        <dd className="text-xs leading-5 text-gray-400 sm:col-start-2">
          {description}
        </dd>
      )}
    </div>
  );
}

export default function AccountPage() {
  return (
    <AppShell>
      <FeedCareMemberGate>
        <AccountContent />
      </FeedCareMemberGate>
    </AppShell>
  );
}
