"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { getApiBaseUrl } from "../../lib/api-url";
import { useFeedCareMember } from "./FeedCareMemberGate";

type DistributionEvidence = {
  id: string;
  imageUrl: string;
  capturedAt: string;
};

type DistributionSubmission = {
  status: string;
  submittedAt: string;
  verifiedAt: string | null;
  rejectionReason: string | null;
  evidence: DistributionEvidence[];
};

type DistributionActivity = {
  orderId: string;
  status: string | null;
  acceptedAt: string | null;
  submission: DistributionSubmission | null;
};

type FeedCareOrder = {
  id: string;
  orderNumber: string;
  itemName: string;
  quantity: number;
  totalAmount: string;
  status: string;
  createdAt: string;
  paymentStatus: string | null;
  paymentVerifiedAt: string | null;
  paymentRejectionReason: string | null;
  distribution: DistributionActivity | null;
};

type ActivityState = {
  requestId: string;
  orders: FeedCareOrder[];
  error: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isEvidence(value: unknown): value is DistributionEvidence {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.imageUrl === "string" &&
    typeof value.capturedAt === "string"
  );
}

function isSubmission(value: unknown): value is DistributionSubmission {
  return (
    isRecord(value) &&
    typeof value.status === "string" &&
    typeof value.submittedAt === "string" &&
    isNullableString(value.verifiedAt) &&
    isNullableString(value.rejectionReason) &&
    Array.isArray(value.evidence) &&
    value.evidence.every(isEvidence)
  );
}

function isDistributionActivity(
  value: unknown,
): value is DistributionActivity {
  return (
    isRecord(value) &&
    typeof value.orderId === "string" &&
    isNullableString(value.status) &&
    isNullableString(value.acceptedAt) &&
    (value.submission === null || isSubmission(value.submission))
  );
}

function isFeedCareOrder(value: unknown): value is FeedCareOrder {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.orderNumber === "string" &&
    typeof value.itemName === "string" &&
    typeof value.quantity === "number" &&
    typeof value.totalAmount === "string" &&
    typeof value.status === "string" &&
    typeof value.createdAt === "string" &&
    isNullableString(value.paymentStatus) &&
    isNullableString(value.paymentVerifiedAt) &&
    isNullableString(value.paymentRejectionReason) &&
    (value.distribution === null || isDistributionActivity(value.distribution))
  );
}

function getApiMessage(value: unknown) {
  if (!isRecord(value) || !("message" in value)) return undefined;
  const { message } = value;
  if (Array.isArray(message)) return message.join(", ");
  return typeof message === "string" ? message : undefined;
}

async function fetchMemberData(path: string, signal: AbortSignal) {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    cache: "no-store",
    credentials: "include",
    signal,
  });
  const result: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      getApiMessage(result) ?? `Gagal memuat aktivitas (${response.status}).`,
    );
  }

  return result;
}

function formatRupiah(value: string) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "Nominal tidak tersedia";
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value: string) {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "Tanggal tidak tersedia";
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function paymentLabel(status: string | null) {
  switch (status) {
    case "PAID":
      return "Pembayaran disetujui";
    case "VERIFYING":
      return "Menunggu verifikasi pembayaran";
    case "REJECTED":
      return "Pembayaran ditolak";
    case "FAILED":
      return "Pembayaran kedaluwarsa";
    case "PENDING":
      return "Menunggu pembayaran";
    default:
      return "Status pembayaran belum tersedia";
  }
}

function isDistributionComplete(order: FeedCareOrder) {
  return (
    order.status === "PAID" &&
    (order.distribution?.status === "VERIFIED" ||
      order.distribution?.submission?.status === "VERIFIED")
  );
}

export default function FeedCarePersonalActivity({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { member, isLoading: isAuthLoading } = useFeedCareMember();
  const [activityState, setActivityState] = useState<ActivityState | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    if (isAuthLoading || !member) return () => controller.abort();
    const requestId = `${member.id}:${reloadKey}`;
    Promise.all([
      fetchMemberData("/feedcare/orders/mine", controller.signal),
      fetchMemberData("/feedcare/distributions/mine", controller.signal),
    ])
      .then(([ordersResult, distributionResult]) => {
        if (
          !Array.isArray(ordersResult) ||
          !ordersResult.every(isFeedCareOrder) ||
          !Array.isArray(distributionResult) ||
          !distributionResult.every(isDistributionActivity)
        ) {
          throw new Error("Format aktivitas FeedCare dari API tidak valid.");
        }

        const distributions = new Map(
          distributionResult.map((activity) => [activity.orderId, activity]),
        );
        if (active) {
          setActivityState({
            requestId,
            error: "",
            orders: ordersResult.map((order) => ({
              ...order,
              distribution: distributions.get(order.id) ?? null,
            })),
          });
        }
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setActivityState({
          requestId,
          orders: [],
          error:
            cause instanceof Error
              ? cause.message
              : "Aktivitas FeedCare gagal dimuat.",
        });
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [isAuthLoading, member, reloadKey]);

  if (isAuthLoading) {
    return compact ? null : <p role="status">Memeriksa sesi FeedCare...</p>;
  }

  if (!member) {
    if (compact) return null;
    return (
      <section className="rounded-2xl border border-gray-200 bg-white p-6">
        <h2 className="text-lg font-bold text-gray-900">Aktivitas Saya</h2>
        <p className="mt-2 text-sm leading-6 text-gray-600">
          Masuk ke akun FeedCare untuk melihat pesanan dan perkembangan
          penyaluran kontribusimu.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link
            href="/feedcare/login"
            className="inline-flex min-h-10 items-center rounded-xl bg-[#2F7D4A] px-4 py-2 text-sm font-semibold text-white"
          >
            Login
          </Link>
          <Link
            href="/feedcare/register"
            className="inline-flex min-h-10 items-center rounded-xl border border-[#2F7D4A] px-4 py-2 text-sm font-semibold text-[#2F7D4A]"
          >
            Buat akun
          </Link>
        </div>
      </section>
    );
  }

  const requestId = `${member.id}:${reloadKey}`;
  const currentActivity =
    activityState?.requestId === requestId ? activityState : null;
  const isLoading = currentActivity === null;
  const orders = currentActivity?.orders ?? [];
  const error = currentActivity?.error ?? "";

  const paidOrders = orders.filter((order) => order.status === "PAID");
  const totalContribution = paidOrders.reduce(
    (total, order) => total + order.quantity,
    0,
  );
  const completedDistribution = paidOrders.filter(isDistributionComplete).length;
  const activeOrders = orders.filter(
    (order) => order.status !== "FAILED" && !isDistributionComplete(order),
  ).length;
  const displayedOrders = compact ? orders.slice(0, 3) : orders;

  return (
    <section
      aria-labelledby={compact ? "my-feedcare-activity" : "my-activity-heading"}
      className={
        compact
          ? "mx-auto max-w-[1600px] px-5 pt-6 sm:px-8 lg:px-10"
          : "rounded-2xl border border-gray-200 bg-white p-5 sm:p-7"
      }
    >
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2
            id={compact ? "my-feedcare-activity" : "my-activity-heading"}
            className="text-lg font-bold text-gray-900"
          >
            {compact ? "Kontribusi Saya" : "Aktivitas Saya"}
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Pesanan dan perkembangan penyaluran yang terhubung ke akunmu.
          </p>
        </div>
        {compact && (
          <Link
            href="/feedcare/dashboard"
            className="inline-flex min-h-10 items-center text-sm font-semibold text-[#2F7D4A] hover:text-[#276A3F]"
          >
            Lihat semua aktivitas →
          </Link>
        )}
      </div>

      {!compact && (
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {[
            ["Total Kontribusi", `${totalContribution} item`, "Jumlah item dari pesanan yang pembayarannya disetujui."],
            ["Pesanan Aktif", String(activeOrders), "Pesanan yang belum selesai diproses atau disalurkan."],
            ["Pembayaran Disetujui", String(paidOrders.length), "Pesanan yang pembayarannya telah disetujui."],
            ["Laporan Tersedia", String(completedDistribution), "Penyaluran yang sudah diverifikasi."],
          ].map(([title, value, description]) => (
            <article
              key={title}
              className="rounded-xl border border-gray-200 bg-[#FAFBFA] p-4"
            >
              <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
              <p className="mt-2 text-xl font-bold text-[#2F7D4A]">
                {isLoading ? "…" : value}
              </p>
              <p className="mt-1 text-xs leading-5 text-gray-500">
                {description}
              </p>
            </article>
          ))}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadKey((current) => current + 1)}
            className="font-semibold underline"
          >
            Coba lagi
          </button>
        </div>
      )}

      {isLoading ? (
        <p role="status" className="mt-5 rounded-xl bg-gray-50 p-5 text-sm text-gray-600">
          Memuat pesanan dan aktivitas penyaluran...
        </p>
      ) : !error && orders.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-gray-200 bg-[#FAFBFA] px-5 py-8 text-center">
          <h3 className="font-semibold text-gray-800">
            Belum ada pesanan FeedCare
          </h3>
          <p className="mt-2 text-sm text-gray-500">
            Pesananmu akan tampil di sini setelah checkout dibuat.
          </p>
          <Link
            href="/feedcare#katalog"
            className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[#2F7D4A] px-4 py-2 text-sm font-semibold text-white"
          >
            Pilih produk FeedCare
          </Link>
        </div>
      ) : !error ? (
        <div className="mt-5 space-y-4">
          {displayedOrders.map((order) => (
            <article
              key={order.id}
              className="rounded-xl border border-gray-200 p-4 sm:p-5"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row">
                <div>
                  <p className="text-xs font-medium text-gray-500">
                    {order.orderNumber} · {formatDate(order.createdAt)}
                  </p>
                  <h3 className="mt-1 font-semibold text-gray-900">
                    {order.itemName}
                  </h3>
                  <p className="mt-1 text-sm text-gray-600">
                    {order.quantity} item · {formatRupiah(order.totalAmount)}
                  </p>
                </div>
                <div className="flex flex-col gap-1 text-sm sm:items-end">
                  <span className="font-semibold text-[#2F7D4A]">
                    {paymentLabel(order.paymentStatus)}
                  </span>
                  {isDistributionComplete(order) && (
                    <span className="text-gray-600">Penyaluran disetujui</span>
                  )}
                </div>
              </div>

              {order.paymentRejectionReason && (
                <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                  Catatan pembayaran: {order.paymentRejectionReason}
                </p>
              )}
              {isDistributionComplete(order) &&
              order.distribution?.submission?.evidence.length ? (
                <div className="mt-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                    Dokumentasi penyaluran
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {order.distribution.submission.evidence.map((photo) => (
                      <a
                        key={photo.id}
                        href={`${getApiBaseUrl()}${photo.imageUrl}`}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-medium text-[#2F7D4A] hover:bg-[#EEF7F1]"
                      >
                        Foto · {formatDate(photo.capturedAt)}
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}
