"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";

import AppShell from "../../components/layout/AppShell";
import AppIcon from "../../components/ui/AppIcon";
import {
  getFeedCareMemberSnapshot,
  parseFeedCareMember,
  subscribeToFeedCareMember,
} from "../../feedcare/components/FeedCareMemberGate";
import {
  createMarketplaceOrder,
  formatCurrency,
  getItemImageUrl,
  getMarketplacePaymentOptions,
  getMarketplaceProduct,
  getMarketplaceShippingOptions,
  selectMarketplacePayment,
  submitMarketplacePaymentProof,
  type MarketplaceOrder,
  type MarketplacePaymentOption,
  type MarketplacePaymentView,
  type MarketplaceProductDetail,
  type MarketplaceShippingOption,
} from "../../keranjang/lib/cart-client";

type DeliveryAddress = {
  recipientName: string;
  phone: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
};

function MarketplaceCheckoutContent() {
  const searchParams = useSearchParams();
  const itemId = searchParams.get("itemId") ?? "";
  const quantity = Number(searchParams.get("quantity"));
  const memberSnapshot = useSyncExternalStore(
    subscribeToFeedCareMember,
    getFeedCareMemberSnapshot,
    () => null,
  );
  const member = parseFeedCareMember(memberSnapshot);
  const [product, setProduct] = useState<MarketplaceProductDetail | null>(null);
  const [shippingOptions, setShippingOptions] = useState<
    MarketplaceShippingOption[]
  >([]);
  const [paymentOptions, setPaymentOptions] = useState<
    MarketplacePaymentOption[]
  >([]);
  const [courierCode, setCourierCode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [address, setAddress] = useState<DeliveryAddress>({
    recipientName: member?.name ?? "",
    phone: member?.phone ?? "",
    address: "",
    city: "",
    province: "",
    postalCode: "",
  });
  const [order, setOrder] = useState<MarketplaceOrder | null>(null);
  const [payment, setPayment] = useState<MarketplacePaymentView | null>(null);
  const [proof, setProof] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const validCheckoutRequest =
    Boolean(itemId) && Number.isSafeInteger(quantity) && quantity > 0;
  useEffect(() => {
    if (!validCheckoutRequest) return;

    let active = true;
    Promise.all([
      getMarketplaceProduct(itemId),
      getMarketplaceShippingOptions(),
      getMarketplacePaymentOptions(),
    ])
      .then(([productResult, shippingResult, paymentResult]) => {
        if (!active) return;
        setProduct(productResult);
        setShippingOptions(shippingResult);
        setPaymentOptions(paymentResult);
        setCourierCode(shippingResult[0]?.code ?? "");
        setPaymentMethod(paymentResult[0]?.code ?? "");
      })
      .catch((cause) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Data checkout gagal dimuat.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [itemId, quantity, validCheckoutRequest]);

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!product || !courierCode || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const created = await createMarketplaceOrder({
        ...address,
        courierCode,
        items: [{ itemId: product.id, quantity }],
      });
      setOrder(created);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Checkout gagal diproses.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function choosePayment() {
    if (!order || !paymentMethod || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      setPayment(await selectMarketplacePayment(order.id, paymentMethod));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Metode pembayaran gagal dipilih.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function submitProof(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!order || !proof || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      setPayment(await submitMarketplacePaymentProof(order.id, proof));
      setProof(null);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Bukti pembayaran gagal dikirim.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  const image = getItemImageUrl(product?.imageUrl);
  const selectedCourier = shippingOptions.find(
    (option) => option.code === courierCode,
  );

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-5xl px-4 py-8 pb-24 sm:px-6">
        <Link
          href="/marketplace"
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-[#2F7D4A]"
        >
          <AppIcon name="chevron-left" size={16} />
          Kembali ke Marketplace
        </Link>

        <h1 className="text-2xl font-bold text-gray-900">Checkout</h1>
        <p className="mt-1 text-sm text-gray-600">
          Masukkan alamat dan pilih kurir sebelum melanjutkan ke pembayaran.
        </p>

        {!validCheckoutRequest ? (
          <p
            role="alert"
            className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700"
          >
            Produk atau jumlah pembelian tidak valid.
          </p>
        ) : loading ? (
          <p className="mt-6 rounded-xl bg-white p-6 text-sm text-gray-500">
            Memuat data checkout...
          </p>
        ) : !member ? (
          <section className="mt-6 rounded-2xl border border-gray-100 bg-white p-6">
            <h2 className="font-semibold text-gray-900">
              Akun member diperlukan
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              Masuk ke akun member untuk melanjutkan checkout.
            </p>
            <Link
              href="/feedcare/login"
              className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#2F7D4A] px-5 font-semibold text-white"
            >
              Masuk
            </Link>
          </section>
        ) : error && !product ? (
          <p
            role="alert"
            className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </p>
        ) : product && order ? (
          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6">
              <h2 className="text-lg font-bold text-gray-900">Pembayaran</h2>
              <p className="mt-2 text-sm text-gray-600">
                Pesanan <strong>{order.orderNumber}</strong> dibuat. Pilih
                metode pembayaran untuk melihat instruksi.
              </p>
              <label
                htmlFor="marketplace-payment-method"
                className="mt-5 block text-sm font-medium text-gray-700"
              >
                Metode pembayaran
              </label>
              <select
                id="marketplace-payment-method"
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value)}
                className="mt-2 min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 text-sm"
              >
                {paymentOptions.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.name}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => void choosePayment()}
                disabled={!paymentMethod || submitting}
                className="mt-3 min-h-11 rounded-xl bg-[#2F7D4A] px-5 text-sm font-semibold text-white disabled:bg-gray-300"
              >
                {submitting ? "Memproses..." : "Pilih metode"}
              </button>
              {payment && (
                <div className="mt-5 rounded-xl bg-[#EEF7F1] p-4 text-sm text-[#276A3F]">
                  <p>{payment.instructions}</p>
                  {payment.payment.status === "VERIFYING" ? (
                    <p className="mt-2 font-semibold">
                      Bukti pembayaran terkirim dan menunggu verifikasi.
                    </p>
                  ) : (
                    <form
                      onSubmit={(event) => void submitProof(event)}
                      className="mt-4"
                    >
                      <label
                        htmlFor="marketplace-payment-proof"
                        className="block font-medium"
                      >
                        Unggah bukti pembayaran
                      </label>
                      <input
                        id="marketplace-payment-proof"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        required
                        onChange={(event) =>
                          setProof(event.target.files?.[0] ?? null)
                        }
                        className="mt-2 block w-full text-sm"
                      />
                      <button
                        type="submit"
                        disabled={!proof || submitting}
                        className="mt-3 min-h-10 rounded-lg border border-[#2F7D4A] px-4 font-semibold text-[#2F7D4A] disabled:opacity-50"
                      >
                        Kirim bukti
                      </button>
                    </form>
                  )}
                </div>
              )}
              {error && (
                <p
                  role="alert"
                  className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
                >
                  {error}
                </p>
              )}
            </section>

            <aside className="h-fit rounded-2xl border border-gray-100 bg-white p-5">
              <h2 className="font-bold text-gray-900">Ringkasan pesanan</h2>
              <p className="mt-3 text-sm text-gray-600">
                {product.name} × {quantity}
              </p>
              <div className="mt-4 space-y-2 border-t border-gray-100 pt-4 text-sm">
                <SummaryRow
                  label="Subtotal"
                  value={formatCurrency(order.subtotal)}
                />
                <SummaryRow
                  label="Ongkir"
                  value={formatCurrency(order.shippingFee)}
                />
                <SummaryRow
                  label="Total"
                  value={formatCurrency(order.totalAmount)}
                  strong
                />
              </div>
            </aside>
          </div>
        ) : product ? (
          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <form
              onSubmit={(event) => void submitOrder(event)}
              className="space-y-5"
            >
              <section className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6">
                <h2 className="text-lg font-bold text-gray-900">
                  Alamat pengiriman
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  {(
                    [
                      ["recipientName", "Nama penerima"],
                      ["phone", "Nomor telepon"],
                      ["city", "Kota / Kabupaten"],
                      ["province", "Provinsi"],
                      ["postalCode", "Kode pos"],
                    ] as const
                  ).map(([name, label]) => (
                    <label
                      key={name}
                      className="text-sm font-medium text-gray-700"
                    >
                      {label}
                      <input
                        required
                        value={address[name]}
                        onChange={(event) =>
                          setAddress((current) => ({
                            ...current,
                            [name]: event.target.value,
                          }))
                        }
                        className="mt-1.5 min-h-11 w-full rounded-xl border border-gray-200 px-3 font-normal outline-none focus:border-[#2F7D4A]"
                      />
                    </label>
                  ))}
                  <label className="text-sm font-medium text-gray-700 sm:col-span-2">
                    Alamat lengkap
                    <textarea
                      required
                      rows={3}
                      value={address.address}
                      onChange={(event) =>
                        setAddress((current) => ({
                          ...current,
                          address: event.target.value,
                        }))
                      }
                      className="mt-1.5 w-full rounded-xl border border-gray-200 p-3 font-normal outline-none focus:border-[#2F7D4A]"
                    />
                  </label>
                </div>
              </section>

              <section className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6">
                <h2 className="text-lg font-bold text-gray-900">Pilih kurir</h2>
                <div className="mt-3 space-y-2">
                  {shippingOptions.map((option) => (
                    <label
                      key={option.code}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-gray-200 p-3"
                    >
                      <span className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="courier"
                          value={option.code}
                          checked={courierCode === option.code}
                          onChange={() => setCourierCode(option.code)}
                          required
                        />
                        <span>
                          <span className="block text-sm font-semibold text-gray-800">
                            {option.name}
                          </span>
                          <span className="text-xs text-gray-500">
                            Estimasi {option.estimate} · Dummy
                          </span>
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-gray-800">
                        {formatCurrency(option.fee)}
                      </span>
                    </label>
                  ))}
                </div>
              </section>
              {error && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
                >
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={submitting || product.stock < quantity}
                className="min-h-12 w-full rounded-xl bg-[#2F7D4A] px-5 font-semibold text-white hover:bg-[#276A3F] disabled:bg-gray-300"
              >
                {submitting ? "Membuat pesanan..." : "Lanjut ke pembayaran"}
              </button>
            </form>

            <aside className="h-fit rounded-2xl border border-gray-100 bg-white p-5">
              <h2 className="font-bold text-gray-900">Ringkasan belanja</h2>
              <div className="mt-4 flex gap-3">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-gray-50">
                  {image && (
                    <Image
                      src={image}
                      alt={product.name}
                      fill
                      sizes="64px"
                      unoptimized
                      className="object-cover"
                    />
                  )}
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-800">
                    {product.name}
                  </p>
                  <p className="mt-1 text-xs text-gray-500">
                    {quantity} × {formatCurrency(product.price)}
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-2 border-t border-gray-100 pt-4 text-sm">
                <SummaryRow
                  label="Subtotal"
                  value={formatCurrency(Number(product.price) * quantity)}
                />
                <SummaryRow
                  label="Ongkir"
                  value={
                    selectedCourier
                      ? formatCurrency(selectedCourier.fee)
                      : "Pilih kurir"
                  }
                />
                <SummaryRow
                  label="Total"
                  value={formatCurrency(
                    Number(product.price) * quantity +
                      Number(selectedCourier?.fee ?? 0),
                  )}
                  strong
                />
              </div>
              <p className="mt-3 text-xs text-gray-500">
                Stok tersedia: {product.stock}
              </p>
            </aside>
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}

function SummaryRow({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-3 ${
        strong ? "border-t border-gray-100 pt-3 font-bold text-gray-900" : ""
      }`}
    >
      <span className={strong ? "" : "text-gray-600"}>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function CheckoutFallback() {
  return (
    <AppShell>
      <p className="mx-auto max-w-5xl px-4 py-12 text-center text-sm text-gray-500">
        Memuat halaman checkout...
      </p>
    </AppShell>
  );
}

export default function MarketplaceCheckoutPage() {
  return (
    <Suspense fallback={<CheckoutFallback />}>
      <MarketplaceCheckoutContent />
    </Suspense>
  );
}
