"use client";

import { useCallback, useEffect, useState } from "react";

import { formatRupiah } from "../../../feedcare/checkout/lib/feedcare-checkout";
import { getApiBaseUrl } from "../../../lib/api-url";

type VerificationRequest = {
  id: string;
  orderId: string;
  orderNumber: string;
  method: string;
  totalAmount: number | string;
  quantity: number;
  itemId: string | null;
  buyer: {
    name: string;
    email: string;
    phone: string;
  };
  paymentAmount: number | string;
  paidAmount: number | string | null;
  proofUrl: string | null;
  submittedAt: string;
};

function getErrorMessage(result: unknown) {
  if (!result || typeof result !== "object" || !("message" in result)) {
    return undefined;
  }

  const { message } = result;
  if (Array.isArray(message)) return message.join(", ");
  return typeof message === "string" ? message : undefined;
}

function getPaymentMethodLabel(method: string) {
  if (method.startsWith("BANK_TRANSFER:")) {
    return `Transfer Bank (${method.slice("BANK_TRANSFER:".length)})`;
  }
  return method;
}

function isVerificationRequest(value: unknown): value is VerificationRequest {
  if (!value || typeof value !== "object") return false;
  const request = value as Record<string, unknown>;
  const buyer = request.buyer;
  if (!buyer || typeof buyer !== "object") return false;
  const buyerDetails = buyer as Record<string, unknown>;

  return (
    typeof request.id === "string" &&
    typeof request.orderId === "string" &&
    typeof request.orderNumber === "string" &&
    typeof request.method === "string" &&
    (typeof request.totalAmount === "string" ||
      typeof request.totalAmount === "number") &&
    typeof request.quantity === "number" &&
    (request.itemId === null || typeof request.itemId === "string") &&
    typeof buyerDetails.name === "string" &&
    typeof buyerDetails.email === "string" &&
    typeof buyerDetails.phone === "string" &&
    (typeof request.paymentAmount === "string" ||
      typeof request.paymentAmount === "number") &&
    (request.paidAmount === null ||
      typeof request.paidAmount === "string" ||
      typeof request.paidAmount === "number") &&
    (request.proofUrl === null || typeof request.proofUrl === "string") &&
    typeof request.submittedAt === "string"
  );
}

async function fetchVerificationRequests() {
  const response = await fetch(
    `${getApiBaseUrl()}/feedcare/payments/verification-queue`,
    { cache: "no-store", credentials: "include" },
  );
  const result: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      getErrorMessage(result) ||
        `Gagal memuat pembayaran (${response.status}).`,
    );
  }
  if (!Array.isArray(result) || !result.every(isVerificationRequest)) {
    throw new Error("Format antrean pembayaran dari API tidak valid.");
  }

  return result;
}

export default function PaymentVerification() {
  const [requests, setRequests] = useState<VerificationRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [busyOrderId, setBusyOrderId] = useState("");
  const [rejectionReasons, setRejectionReasons] = useState<
    Record<string, string>
  >({});

  const loadRequests = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");

    try {
      setRequests(await fetchVerificationRequests());
    } catch (cause) {
      setLoadError(
        cause instanceof Error
          ? cause.message
          : "Terjadi kesalahan saat memuat pembayaran.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    void fetchVerificationRequests()
      .then((result) => {
        if (active) setRequests(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setLoadError(
            cause instanceof Error
              ? cause.message
              : "Terjadi kesalahan saat memuat pembayaran.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleDecision(
    request: VerificationRequest,
    decision: "verify" | "reject",
  ) {
    const rejectionReason = rejectionReasons[request.orderId]?.trim();
    if (decision === "reject" && !rejectionReason) {
      setActionError("Alasan penolakan wajib diisi.");
      return;
    }

    setBusyOrderId(request.orderId);
    setActionError("");
    setSuccessMessage("");

    try {
      const response = await fetch(
        `${getApiBaseUrl()}/feedcare/payments/order/${encodeURIComponent(request.orderId)}/${decision}`,
        {
          method: "PATCH",
          credentials: "include",
          ...(decision === "reject"
            ? {
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ rejectionReason }),
              }
            : {}),
        },
      );

      if (!response.ok) {
        const result: unknown = await response.json().catch(() => null);
        throw new Error(
          getErrorMessage(result) ||
            `Gagal ${decision === "verify" ? "menyetujui" : "menolak"} pembayaran (${response.status}).`,
        );
      }

      setRequests((current) =>
        current.filter((entry) => entry.id !== request.id),
      );
      setSuccessMessage(
        decision === "verify"
          ? `Pembayaran ${request.orderNumber} berhasil diverifikasi.`
          : `Pembayaran ${request.orderNumber} ditolak.`,
      );
      setRejectionReasons((current) => ({
        ...current,
        [request.orderId]: "",
      }));
    } catch (cause) {
      setActionError(
        cause instanceof Error
          ? cause.message
          : "Terjadi kesalahan saat memproses pembayaran.",
      );
    } finally {
      setBusyOrderId("");
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm text-gray-500">FeedCare</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900">
            Verifikasi Pembayaran
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Periksa bukti transfer lalu setujui atau tolak pembayaran.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRequests()}
          disabled={isLoading}
          className="min-h-10 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
        >
          {isLoading ? "Memuat..." : "Muat ulang"}
        </button>
      </header>

      {loadError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {loadError}
        </div>
      )}
      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}
      {successMessage && (
        <div
          role="status"
          className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800"
        >
          {successMessage}
        </div>
      )}

      {isLoading ? (
        <p className="rounded-xl border border-gray-200 bg-white p-6 text-sm text-gray-500">
          Memuat antrean pembayaran...
        </p>
      ) : loadError ? null : requests.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
          <h2 className="font-semibold text-gray-900">
            Tidak ada pembayaran untuk diverifikasi
          </h2>
          <p className="mt-2 text-sm text-gray-500">
            Pembayaran yang sudah dikirim pembeli akan muncul di halaman ini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((request) => {
            const isBusy = busyOrderId === request.orderId;
            const proofHref = request.proofUrl
              ? request.proofUrl.startsWith("http")
                ? request.proofUrl
                : `${getApiBaseUrl()}${request.proofUrl}`
              : null;

            return (
              <article
                key={request.id}
                className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6"
              >
                <div className="flex flex-col justify-between gap-4 sm:flex-row">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                      Menunggu verifikasi
                    </p>
                    <h2 className="mt-1 text-lg font-bold text-gray-900">
                      {request.buyer.name} -{" "}
                      {formatRupiah(
                        Number(
                          request.paidAmount ??
                            request.paymentAmount ??
                            request.totalAmount,
                        ),
                      )}
                    </h2>
                    <p className="mt-1 text-sm text-gray-500">
                      Order: {request.orderNumber}
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      Dikirim{" "}
                      {new Date(request.submittedAt).toLocaleString("id-ID")}
                    </p>
                  </div>
                  {proofHref ? (
                    <a
                      href={proofHref}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#2F7D4A] px-4 py-2 text-sm font-semibold text-[#2F7D4A] hover:bg-[#EEF7F1]"
                    >
                      Buka bukti pembayaran
                    </a>
                  ) : (
                    <p className="text-sm text-red-600">
                      File bukti tidak tersedia.
                    </p>
                  )}
                </div>

                <dl className="mt-5 grid gap-4 rounded-xl bg-[#F8FAF9] p-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-gray-500">Pembeli</dt>
                    <dd className="mt-1 font-medium text-gray-900">
                      {request.buyer.name}
                    </dd>
                    <dd className="text-gray-600">{request.buyer.phone}</dd>
                    <dd className="text-gray-600">{request.buyer.email}</dd>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between gap-3">
                      <dt className="text-gray-500">Tagihan</dt>
                      <dd className="font-medium text-gray-900">
                        {formatRupiah(Number(request.totalAmount))}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-gray-500">Dibayar</dt>
                      <dd className="font-semibold text-gray-900">
                        {request.paidAmount === null
                          ? "-"
                          : formatRupiah(Number(request.paidAmount))}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-gray-500">Metode</dt>
                      <dd className="text-gray-900">
                        {getPaymentMethodLabel(request.method)}
                      </dd>
                    </div>
                  </div>
                </dl>

                <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                  <div className="w-full sm:max-w-md">
                    <label
                      htmlFor={`reject-reason-${request.orderId}`}
                      className="mb-1.5 block text-sm font-medium text-gray-700"
                    >
                      Alasan jika ditolak
                    </label>
                    <textarea
                      id={`reject-reason-${request.orderId}`}
                      rows={2}
                      value={rejectionReasons[request.orderId] ?? ""}
                      onChange={(event) =>
                        setRejectionReasons((current) => ({
                          ...current,
                          [request.orderId]: event.target.value,
                        }))
                      }
                      placeholder="Contoh: nominal atau bukti tidak sesuai"
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDecision(request, "reject")}
                      className="min-h-10 rounded-lg border border-red-200 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-60"
                    >
                      {isBusy ? "Memproses..." : "Tolak"}
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDecision(request, "verify")}
                      className="min-h-10 rounded-lg bg-[#2F7D4A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#276A3F] disabled:opacity-60"
                    >
                      {isBusy ? "Memproses..." : "Setujui pembayaran"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
