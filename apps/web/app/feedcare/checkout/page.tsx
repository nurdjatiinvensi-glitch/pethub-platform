"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState, type FormEvent } from "react";

import CheckoutForm from "./components/CheckoutForm";
import CheckoutResult from "./components/CheckoutResult";
import CheckoutSummary from "./components/CheckoutSummary";
import {
  createFeedCareOrder,
  type FeedCareBank,
  getFeedCareItems,
  type FeedCarePaymentMethod,
  type FeedCareOrder,
  type FeedCareItem,
} from "./lib/feedcare-checkout";
import FeedCareMemberGate, {
  useFeedCareMember,
} from "../components/FeedCareMemberGate";

function CheckoutContent() {
  const searchParams = useSearchParams();
  const itemId = searchParams.get("itemId");

  const [items, setItems] = useState<FeedCareItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<FeedCareOrder | null>(null);
  const [paymentMethod, setPaymentMethod] =
    useState<FeedCarePaymentMethod>("QRIS");
  const [bank, setBank] = useState<FeedCareBank | "">("");
  const canSubmit = paymentMethod === "QRIS" || bank !== "";

  const { member, isLoading: isAuthLoading, requestAuth } = useFeedCareMember();

  useEffect(() => {
    let cancelled = false;

    getFeedCareItems()
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(
            "Item FeedCare gagal dimuat. Pastikan API berjalan, lalu coba kembali.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedItem = useMemo(
    () => items.find((item) => item.id === itemId),
    [items, itemId],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedItem || !member || !canSubmit || isSubmitting) return;

    setSubmitError("");
    setIsSubmitting(true);

    try {
      const order = await createFeedCareOrder({
        itemId: selectedItem.id,
        paymentMethod,
        ...(paymentMethod === "BANK_TRANSFER" && bank ? { bank } : {}),
      });

      setCreatedOrder(order);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Pesanan gagal dibuat. Silakan coba kembali.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return <PageMessage message="Memuat detail item FeedCare..." />;
  }

  if (isAuthLoading) {
    return <PageMessage message="Memeriksa sesi akun FeedCare..." />;
  }

  if (loadError || !selectedItem) {
    return (
      <div className="min-h-full bg-[#F8FAF9] px-5 py-12">
        <div className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white p-7 sm:p-9">
          <h1 className="text-xl font-bold text-gray-900">
            Item tidak dapat ditampilkan
          </h1>
          <p className="mt-3 text-sm leading-6 text-gray-500">
            {loadError ||
              "Item tidak ditemukan, tidak tersedia untuk FeedCare, atau tautan pilihan tidak valid."}
          </p>
          <Link
            href="/feedcare"
            className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#2F7D4A] px-5 py-3 text-sm font-semibold text-white hover:bg-[#276A3F]"
          >
            Kembali ke FeedCare
          </Link>
        </div>
      </div>
    );
  }

  if (selectedItem.stock < 1) {
    return (
      <div className="min-h-full bg-[#F8FAF9] px-5 py-12">
        <div className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white p-7 sm:p-9">
          <h1 className="text-xl font-bold text-gray-900">Out of Stock</h1>
          <p className="mt-3 text-sm leading-6 text-gray-600">Stok item ini baru saja habis. Item tetap ada di katalog dan toko dapat mengisi ulang stoknya.</p>
          <Link href="/feedcare" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#2F7D4A] px-5 py-3 text-sm font-semibold text-white">Kembali ke katalog</Link>
        </div>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="min-h-full bg-[#F8FAF9] px-5 py-12">
        <div className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white p-7 sm:p-9">
          <h1 className="text-xl font-bold text-gray-900">Akun member diperlukan</h1>
          <p className="mt-3 text-sm leading-6 text-gray-600">Masuk atau daftar untuk melanjutkan checkout FeedCare.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => requestAuth(itemId ?? undefined)}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#2F7D4A] px-5 py-3 text-sm font-semibold text-white"
            >
              Login / Daftar
            </button>
            <Link href="/feedcare" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700">Ke FeedCare</Link>
          </div>
        </div>
      </div>
    );
  }

  if (createdOrder) {
    return (
      <CheckoutResult
        selectedItem={selectedItem}
        fullName={member.name}
        order={createdOrder}
        paymentMethod={paymentMethod}
        bank={bank}
      />
    );
  }

  return (
    <div className="min-h-full bg-[#F8FAF9] px-5 py-7 sm:px-8 lg:px-10 lg:py-10">
      <div className="mx-auto max-w-6xl">
        <Link
          href="/feedcare"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#2F7D4A] hover:text-[#276A3F]"
        >
          <span aria-hidden="true">←</span>
          Kembali ke FeedCare
        </Link>

        <header className="mt-5">
          <p className="text-sm font-semibold text-[#2F7D4A]">FEEDCARE</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
            Checkout
          </h1>
          <p className="mt-2 text-sm leading-6 text-gray-500">
            Periksa item pilihanmu sebelum membuat pesanan.
          </p>
        </header>

        <form
          id="checkout-form"
          onSubmit={handleSubmit}
          className="mt-8 grid gap-6 lg:grid-cols-[1fr_360px]"
        >
          <div className="min-w-0">
            <CheckoutForm
              member={member}
              paymentMethod={paymentMethod}
              bank={bank}
              onPaymentMethodChange={(method) => {
                setPaymentMethod(method);
                if (method === "QRIS") setBank("");
              }}
              onBankChange={setBank}
            />

            {submitError && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700"
              >
                {submitError}
              </div>
            )}
          </div>

          <div className={isSubmitting ? "pointer-events-none opacity-70" : ""}>
            <CheckoutSummary
              selectedItem={selectedItem}
              canSubmit={canSubmit}
              isSubmitting={isSubmitting}
            />
            {isSubmitting && (
              <p className="mt-3 text-center text-sm text-gray-500">
                Membuat pesanan...
              </p>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

function PageMessage({ message }: { message: string }) {
  return (
    <div className="min-h-full bg-[#F8FAF9] px-5 py-12">
      <div className="mx-auto max-w-3xl rounded-2xl border border-gray-200 bg-white p-8 text-center">
        <p className="text-sm text-gray-500">{message}</p>
      </div>
    </div>
  );
}

export default function FeedCareCheckoutPage() {
  return (
    <FeedCareMemberGate>
      <Suspense fallback={<PageMessage message="Memuat halaman checkout..." />}>
        <CheckoutContent />
      </Suspense>
    </FeedCareMemberGate>
  );
}
