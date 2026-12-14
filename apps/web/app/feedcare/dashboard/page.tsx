import Link from "next/link";

import AppShell from "../../components/layout/AppShell";
import FeedCareMemberGate from "../components/FeedCareMemberGate";
import FeedCarePersonalActivity from "../components/FeedCarePersonalActivity";

export default function FeedCareDashboardPage() {
  return (
    <AppShell>
      <FeedCareMemberGate>
        <main className="mx-auto max-w-[1200px] space-y-8 px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
          <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <Link
                href="/feedcare"
                className="mb-3 inline-flex items-center gap-2 text-sm font-medium text-[#2F7D4A] hover:text-[#276A3F]"
              >
                <span aria-hidden="true">←</span>
                Kembali ke FeedCare
              </Link>
              <p className="text-sm font-semibold text-[#2F7D4A]">
                FEEDCARE PERSONAL
              </p>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
                Dashboard Saya
              </h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">
                Pantau kontribusi makanan, pesanan, penyaluran, dan laporan
                kontribusimu untuk hewan-hewan terlantar.
              </p>
            </div>
            <Link
              href="/feedcare#katalog"
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#2F7D4A] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#276A3F]"
            >
              Lihat Produk FeedCare
            </Link>
          </header>

          <FeedCarePersonalActivity />

          <section className="rounded-2xl bg-[#EEF7F1] p-5 sm:p-6">
            <h2 className="font-bold text-gray-900">Transparansi penyaluran</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-gray-600">
              Dokumentasi penyaluran akan ditampilkan bersama pesanan setelah
              proses penyaluran diverifikasi oleh admin FeedCare.
            </p>
          </section>
        </main>
      </FeedCareMemberGate>
    </AppShell>
  );
}
