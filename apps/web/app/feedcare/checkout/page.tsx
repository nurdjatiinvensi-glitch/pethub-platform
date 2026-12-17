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
import {
  clearFeedCareCart,
  useFeedCareCart,
  type FeedCareCartLine,
} from "../components/feedcare-cart";

type CheckoutLine = FeedCareCartLine & {
  item: FeedCareItem | null;
};

function CheckoutContent() {
  const searchParams = useSearchParams();
  const itemId = searchParams.get("itemId");
  const isCartCheckout = searchParams.get("cart") === "1";
  const singleQuantity = Number(searchParams.get("quantity") ?? "1");

  const [items, setItems] = useState<FeedCareItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<FeedCareOrder | null>(null);
  const [orderedItems, setOrderedItems] = useState<CheckoutLine[]>([]);
  const [paymentMethod, setPaymentMethod] =
    useState<FeedCarePaymentMethod>("QRIS");
  const [bank, setBank] = useState<FeedCareBank | "">("");
  const canSubmit = paymentMethod === "QRIS" || bank !== "";

  const { member, isLoading: isAuthLoading, requestAuth } = useFeedCareMember();
  const cart = useFeedCareCart();

  useEffect(() => {
    if (isCartCheckout && !cart.ready) return;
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
  }, [cart.ready, isCartCheckout]);

  const selectedItems = useMemo<CheckoutLine[]>(() => {
    const cartLines = isCartCheckout
      ? cart.lines
      : itemId && Number.isSafeInteger(singleQuantity) && singleQuantity > 0
        ? [{ itemId, quantity: singleQuantity }]
        : [];
    return cartLines.map((line) => ({
      ...line,
      item: items.find((item) => item.id === line.itemId) ?? null,
    }));
  }, [cart.lines, isCartCheckout, itemId, items, singleQuantity]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (
      !selectedItems.length ||
      selectedItems.some(
        (line) => !line.item || line.quantity > line.item.stock,
      ) ||
      !member ||
      !canSubmit ||
      isSubmitting
    ) return;

    setSubmitError("");
    setIsSubmitting(true);

    try {
      const order = await createFeedCareOrder({
        items: selectedItems.map(({ itemId: selectedItemId, quantity }) => ({
          itemId: selectedItemId,
          quantity,
        })),
        paymentMethod,
        ...(paymentMethod === "BANK_TRANSFER" && bank ? { bank } : {}),
      });

      setOrderedItems(selectedItems);
      if (isCartCheckout) clearFeedCareCart();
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

  if (isLoading || (isCartCheckout && !cart.ready)) {
    return <PageMessage message="Memuat detail item FeedCare..." />;
  }

  if (isAuthLoading) {
    return <PageMessage message="Memeriksa sesi akun FeedCare..." />;
  }

  if (createdOrder) {
    return (
      <CheckoutResult
        selectedItems={orderedItems}
        fullName={member?.name ?? ""}
        order={createdOrder}
        paymentMethod={paymentMethod}
        bank={bank}
      />
    );
  }

  if (
    loadError ||
    !selectedItems.length ||
    selectedItems.some((line) => !line.item)
  ) {
    return (
      <div className="min-h-full bg-[#F8FAF9] px-5 py-12">
        <div className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white p-7 sm:p-9">
          <h1 className="text-xl font-bold text-gray-900">
            Item tidak dapat ditampilkan
          </h1>
          <p className="mt-3 text-sm leading-6 text-gray-500">
            {loadError ||
              (isCartCheckout
                ? "Keranjang FeedCare kosong atau berisi produk yang tidak tersedia."
                : "Item tidak ditemukan, tidak tersedia untuk FeedCare, atau tautan pilihan tidak valid.")}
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

  if (selectedItems.some((line) => line.quantity > (line.item?.stock ?? 0))) {
    return (
      <div className="min-h-full bg-[#F8FAF9] px-5 py-12">
        <div className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white p-7 sm:p-9">
          <h1 className="text-xl font-bold text-gray-900">Stok tidak mencukupi</h1>
          <p className="mt-3 text-sm leading-6 text-gray-600">Perbarui jumlah produk di keranjang FeedCare sebelum checkout.</p>
          <Link href="/feedcare/keranjang" className="mt-6 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#2F7D4A] px-5 py-3 text-sm font-semibold text-white">Kembali ke keranjang</Link>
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
              onClick={() => requestAuth()}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#2F7D4A] px-5 py-3 text-sm font-semibold text-white"
            >
              Login / Daftar
            </button>
            <Link href="/feedcare/keranjang" className="inline-flex min-h-11 items-center justify-center rounded-xl border border-gray-300 px-5 py-3 text-sm font-semibold text-gray-700">Kembali ke keranjang</Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-full bg-[#F8FAF9] px-5 py-7 sm:px-8 lg:px-10 lg:py-10">
      <div className="mx-auto max-w-6xl">
        <Link
          href={isCartCheckout ? "/feedcare/keranjang" : "/feedcare"}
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
            Periksa item pilihanmu sebelum membuat satu pesanan FeedCare.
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
              selectedItems={selectedItems}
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
