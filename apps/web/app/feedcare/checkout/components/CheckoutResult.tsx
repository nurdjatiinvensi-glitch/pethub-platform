"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import { getApiBaseUrl } from "../../../lib/api-url";
import type {
  FeedCareBank,
  FeedCareOrder,
  FeedCareItem,
  FeedCarePaymentMethod,
} from "../lib/feedcare-checkout";
import { formatRupiah } from "../lib/feedcare-checkout";

const PAYMENT_WINDOW_MS = 10 * 60 * 1000;
const MAX_PROOF_SIZE = 2 * 1024 * 1024;
const ACCEPTED_PROOF_TYPES = ["image/jpeg", "image/png", "image/webp"];
type Props = {
  selectedItems: { item: FeedCareItem | null; quantity: number }[];
  fullName: string;
  order: FeedCareOrder;
  paymentMethod: FeedCarePaymentMethod;
  bank: FeedCareBank | "";
};

export default function CheckoutResult({
  selectedItems,
  fullName,
  order,
  paymentMethod,
  bank,
}: Props) {
  const [secondsRemaining, setSecondsRemaining] = useState(
    PAYMENT_WINDOW_MS / 1000,
  );
  const [paymentStatus, setPaymentStatus] = useState(order.status);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [isSubmittingProof, setIsSubmittingProof] = useState(false);
  const [proofError, setProofError] = useState("");
  const [proofMessage, setProofMessage] = useState("");
  const isExpired = secondsRemaining === 0 && paymentStatus === "PENDING";

  useEffect(() => {
    if (paymentStatus !== "PENDING") return;

    const intervalId = window.setInterval(() => {
      const deadline = Date.parse(order.createdAt) + PAYMENT_WINDOW_MS;
      const next = Number.isFinite(deadline)
        ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
        : 0;
      setSecondsRemaining(next);
      if (next === 0) {
        window.clearInterval(intervalId);
      }
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [order.createdAt, paymentStatus]);

  async function submitProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!proofFile || isSubmittingProof || isExpired) return;

    if (!ACCEPTED_PROOF_TYPES.includes(proofFile.type)) {
      setProofError("Pilih gambar bukti dalam format JPG, PNG, atau WebP.");
      return;
    }
    if (proofFile.size > MAX_PROOF_SIZE) {
      setProofError("Ukuran gambar bukti maksimal 2 MB.");
      return;
    }

    setProofError("");
    setProofMessage("");
    setIsSubmittingProof(true);

    try {
      const formData = new FormData();
      formData.append("proof", proofFile);

      const response = await fetch(
        `${getApiBaseUrl()}/feedcare/payments/order/${encodeURIComponent(order.id)}/proof`,
        { method: "POST", body: formData },
      );
      const result = (await response.json().catch(() => null)) as
        | { message?: string | string[]; status?: string }
        | null;

      if (!response.ok) {
        const message = Array.isArray(result?.message)
          ? result.message.join(", ")
          : result?.message;
        throw new Error(message || "Bukti pembayaran gagal dikirim.");
      }
      if (result?.status !== "VERIFYING") {
        throw new Error("Status pengiriman bukti pembayaran tidak valid.");
      }

      setPaymentStatus(result.status);
      setProofFile(null);
      setProofMessage("Bukti terkirim. Pembayaran menunggu verifikasi admin.");
    } catch (cause) {
      setProofError(
        cause instanceof Error
          ? cause.message
          : "Bukti pembayaran gagal dikirim.",
      );
    } finally {
      setIsSubmittingProof(false);
    }
  }

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;

  return (
    <div className="min-h-full bg-[#F8FAF9] px-5 py-10 sm:px-8 lg:py-14">
      <div className="mx-auto max-w-3xl space-y-6">
        <section className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-9">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-50 text-[#2F7D4A]">
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              className="h-7 w-7"
            >
              <path
                d="m5 12 4 4L19 6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <p className="mt-5 text-center text-xs font-bold uppercase tracking-wider text-[#2F7D4A]">
            Pesanan berhasil dibuat
          </p>
          <h1 className="mt-2 text-center text-2xl font-bold text-gray-900">
            Selesaikan Pembayaran
          </h1>
          <p className="mt-3 text-center text-sm leading-6 text-gray-500">
            {paymentMethod === "QRIS"
              ? "Pindai QRIS PetHub.id menggunakan aplikasi pembayaran yang mendukung QRIS, lalu bayar sesuai nominal tagihan di bawah."
              : `Transfer ke rekening simulasi ${bank} sesuai nominal tagihan di bawah.`}
          </p>

          <div className="mt-7 rounded-xl border border-gray-200 p-5">
            <p className="text-sm text-gray-500">Nomor pesanan</p>
            <p className="mt-1 break-words text-lg font-bold text-gray-900">
              {order.orderNumber}
            </p>

            <div className="mt-4 flex items-center justify-between gap-4 border-t border-gray-100 pt-4">
              <span className="text-sm text-gray-500">Total tagihan</span>
              <span className="text-xl font-bold text-[#2F7D4A]">
                {formatRupiah(Number(order.totalAmount))}
              </span>
            </div>

            <p className="mt-3 text-xs leading-5 text-gray-500">
              Nominal pembayaran ditetapkan oleh sistem dan tidak dapat diubah.
            </p>
            <p className="mt-3 text-xs leading-5 text-gray-500">
              Status pesanan: {order.status}
            </p>
            <p className="mt-1 text-xs leading-5 text-gray-500">
              Status pembayaran: {paymentStatus}
            </p>
          </div>

          <div
            role="status"
            className={`mt-4 rounded-xl p-4 text-sm leading-6 ${
              isExpired
                ? "bg-red-50 text-red-800"
                : "bg-amber-50 text-amber-900"
            }`}
          >
            {isExpired ? (
              <p>
                Waktu pembayaran habis. Pesanan akan otomatis gagal dan stok
                dikembalikan.
              </p>
            ) : paymentStatus === "VERIFYING" ? (
              <p>
                Bukti pembayaran sudah dikirim dan sedang menunggu verifikasi
                admin.
              </p>
            ) : (
              <p>
                Selesaikan pembayaran dalam{" "}
                <strong>
                  {minutes}:{String(seconds).padStart(2, "0")}
                </strong>
                . Jika waktunya habis, pesanan otomatis gagal dan stok
                dikembalikan.
              </p>
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-9">
          <h2 className="text-lg font-bold text-gray-900">
            Kirim bukti pembayaran
          </h2>
          <p className="mt-2 text-sm leading-6 text-gray-600">
            Unggah bukti transfer agar admin dapat memverifikasi pembayaran.
            Format JPG, PNG, atau WebP, maksimal 2 MB.
          </p>

          {proofMessage && (
            <p
              role="status"
              className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800"
            >
              {proofMessage}
            </p>
          )}
          {proofError && (
            <p
              role="alert"
              className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {proofError}
            </p>
          )}

          {paymentStatus === "VERIFYING" || paymentStatus === "PAID" ? (
            <p className="mt-4 rounded-lg bg-gray-50 p-3 text-sm text-gray-700">
              Status pembayaran: {paymentStatus}
            </p>
          ) : isExpired ? (
            <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">
              Waktu pembayaran sudah habis. Buat pesanan baru untuk mencoba
              kembali.
            </p>
          ) : (
            <form onSubmit={submitProof} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="payment-proof"
                  className="mb-1.5 block text-sm font-medium text-gray-800"
                >
                  File bukti pembayaran
                </label>
                <input
                  id="payment-proof"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  required
                  onChange={(event) => {
                    setProofError("");
                    setProofFile(event.target.files?.[0] ?? null);
                  }}
                  className="block w-full rounded-lg border border-gray-300 p-2 text-sm text-gray-700 file:mr-3 file:rounded-md file:border-0 file:bg-green-50 file:px-3 file:py-2 file:font-semibold file:text-green-800"
                />
                {proofFile && (
                  <p className="mt-2 text-xs text-gray-500">
                    Dipilih: {proofFile.name}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmittingProof || !proofFile}
                className="min-h-11 rounded-xl bg-[#2F7D4A] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#276A3F] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmittingProof ? "Mengirim bukti..." : "Kirim bukti"}
              </button>
            </form>
          )}
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-9">
          <h2 className="text-lg font-bold text-gray-900">
            {paymentMethod === "QRIS" ? "Pembayaran QRIS" : "Transfer Bank"}
          </h2>

          {paymentMethod === "QRIS" ? (
            <div className="mx-auto mt-5 max-w-sm rounded-2xl border border-gray-200 bg-white p-4">
              <Image
                src="/images/qris/qris-pethub.id.jpeg"
                alt="QRIS resmi PetHub.id untuk pembayaran FeedCare"
                width={480}
                height={480}
                className="h-auto w-full rounded-lg object-contain"
                priority
              />
            </div>
          ) : (
            <dl className="mt-5 space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-gray-500">Bank</dt>
                <dd className="font-semibold text-gray-900">{bank}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-gray-500">Nomor rekening (simulasi)</dt>
                <dd className="font-semibold text-gray-900">0000 0000 0000</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-gray-500">Atas nama</dt>
                <dd className="font-semibold text-gray-900">PetHub (Demo)</dd>
              </div>
            </dl>
          )}

          <ol className="mt-5 list-decimal space-y-2 pl-5 text-sm leading-6 text-gray-600">
            {paymentMethod === "QRIS" ? (
              <>
                <li>
                  Buka aplikasi mobile banking atau dompet digital yang mendukung
                  QRIS.
                </li>
                <li>Pindai kode QRIS PetHub.id di atas.</li>
              </>
            ) : (
              <>
                <li>Buka aplikasi mobile banking {bank}.</li>
                <li>Gunakan detail rekening simulasi di atas.</li>
              </>
            )}
            <li>Bayar sesuai nominal tagihan yang ditampilkan di atas.</li>
            <li>Selesaikan pembayaran dan simpan bukti transaksi.</li>
          </ol>

          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
            <strong>Penting:</strong>{" "}
            {paymentMethod === "QRIS"
              ? "QRIS ini digunakan bersama dan tidak otomatis mengonfirmasi pembayaran ke PetHub."
              : "Detail rekening ini hanya dummy untuk simulasi. Jangan lakukan transfer ke rekening tersebut."}{" "}
            Simpan bukti pembayaran. Pesanan belum dianggap lunas sampai
            pembayaran diverifikasi.
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-6 sm:p-8">
          <h2 className="text-lg font-bold text-gray-900">Ringkasan pesanan</h2>

          <div className="mt-4 space-y-3 text-sm">
            {selectedItems.map(({ item, quantity }) => (
              <div key={item?.id} className="flex justify-between gap-4">
                <span className="text-gray-500">
                  {item?.name ?? "Produk"} × {quantity}
                </span>
                <span className="text-right font-medium text-gray-800">
                  {formatRupiah(Number(item?.price ?? 0) * quantity)}
                </span>
              </div>
            ))}
            <div className="flex justify-between gap-4">
              <span className="text-gray-500">Kontributor</span>
              <span className="text-right font-medium text-gray-800">
                {fullName}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="text-gray-500">Tipe akun</span>
              <span className="font-medium text-gray-800">Member</span>
            </div>
          </div>

          <Link
            href="/feedcare"
            className="mt-6 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700 transition hover:bg-gray-50"
          >
            Kembali ke FeedCare
          </Link>
        </section>
      </div>
    </div>
  );
}
