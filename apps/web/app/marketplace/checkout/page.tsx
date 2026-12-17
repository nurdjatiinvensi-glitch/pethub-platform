"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
} from "react";

import AppShell from "../../components/layout/AppShell";
import AppIcon from "../../components/ui/AppIcon";
import { useFeedCareMember } from "../../feedcare/components/FeedCareMemberGate";
import AddressEditor from "./components/AddressEditor";
import {
  createMarketplaceOrder,
  formatCurrency,
  getCart,
  getItemImageUrl,
  getMarketplaceAddresses,
  getMarketplacePaymentOptions,
  getMarketplaceProduct,
  getMarketplaceShippingOptions,
  saveMarketplaceAddress,
  selectMarketplacePayment,
  submitMarketplacePaymentProof,
  type CartItemView,
  type NewMarketplaceAddress,
  type MarketplaceOrder,
  type MarketplacePaymentOption,
  type MarketplacePaymentView,
  type MarketplaceProductDetail,
  type MarketplaceShippingOption,
  type SavedMarketplaceAddress,
} from "../../keranjang/lib/cart-client";

function MarketplaceCheckoutContent() {
  const searchParams = useSearchParams();
  const itemId = searchParams.get("itemId") ?? "";
  const variantId = searchParams.get("variantId") ?? "";
  const quantity = Number(searchParams.get("quantity"));
  const cartItemIds = useMemo(
    () => searchParams.getAll("cartItemId"),
    [searchParams],
  );
  const isCartCheckout = cartItemIds.length > 0;
  const { member, isLoading: isCheckingMember } = useFeedCareMember();
  const memberId = member?.id;
  const [product, setProduct] = useState<MarketplaceProductDetail | null>(null);
  const [cartItems, setCartItems] = useState<CartItemView[]>([]);
  const [shippingOptions, setShippingOptions] = useState<
    MarketplaceShippingOption[]
  >([]);
  const [paymentOptions, setPaymentOptions] = useState<
    MarketplacePaymentOption[]
  >([]);
  const [courierCode, setCourierCode] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [savedAddresses, setSavedAddresses] = useState<
    SavedMarketplaceAddress[]
  >([]);
  const [selectedAddressId, setSelectedAddressId] = useState("");
  const [addressLoading, setAddressLoading] = useState(true);
  const [addressSaving, setAddressSaving] = useState(false);
  const [addressEditorOpen, setAddressEditorOpen] = useState(false);
  const [addressLoadError, setAddressLoadError] = useState("");

  const [order, setOrder] = useState<MarketplaceOrder | null>(null);
  const [payment, setPayment] = useState<MarketplacePaymentView | null>(null);
  const [proof, setProof] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [secondsRemaining, setSecondsRemaining] = useState(10 * 60);
  const selectedAddress = savedAddresses.find(
    (savedAddress) => savedAddress.id === selectedAddressId,
  );
  const paymentDeadlineBase =
    payment?.payment.status === "REJECTED"
      ? payment.payment.updatedAt
      : order?.createdAt;

  const validCheckoutRequest =
    isCartCheckout
      ? !itemId && new Set(cartItemIds).size === cartItemIds.length
      : Boolean(itemId) && Number.isSafeInteger(quantity) && quantity > 0;
  useEffect(() => {
    if (!validCheckoutRequest) return;
    if (isCheckingMember) return;
    if (!memberId) return;

    let active = true;
    const checkoutItemsRequest = isCartCheckout
      ? getCart(memberId).then((result) => {
          const requestedIds = new Set(cartItemIds);
          const selectedItems = result.items.filter((line) =>
            requestedIds.has(line.id),
          );
          if (
            selectedItems.length !== cartItemIds.length ||
            selectedItems.some((line) => !line.isSelected || !line.isAvailable)
          ) {
            throw new Error(
              "Pilihan keranjang berubah atau stok tidak tersedia. Kembali ke keranjang dan coba lagi.",
            );
          }
          return { selectedItems, selectedProduct: null };
        })
      : getMarketplaceProduct(itemId).then((selectedProduct) => ({
          selectedItems: [],
          selectedProduct,
        }));
    Promise.all([
      checkoutItemsRequest,
      getMarketplaceShippingOptions(),
      getMarketplacePaymentOptions(),
    ])
      .then(([checkoutResult, shippingResult, paymentResult]) => {
        if (!active) return;
        setProduct(checkoutResult.selectedProduct);
        setCartItems(checkoutResult.selectedItems);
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
  }, [
    cartItemIds,
    isCartCheckout,
    isCheckingMember,
    itemId,
    memberId,
    quantity,
    validCheckoutRequest,
  ]);

  useEffect(() => {
    if (isCheckingMember || !memberId) return;
    let active = true;
    getMarketplaceAddresses()
      .then((result) => {
        if (!active) return;
        setSavedAddresses(result);
        const preferred =
          result.find((savedAddress) => savedAddress.isDefault) ?? result[0];
        setSelectedAddressId(preferred?.id ?? "");
        setAddressEditorOpen(result.length === 0);
        setAddressLoadError("");
      })
      .catch((cause) => {
        if (active) {
          setAddressLoadError(
            cause instanceof Error
              ? cause.message
              : "Alamat tersimpan gagal dimuat.",
          );
        }
      })
      .finally(() => {
        if (active) setAddressLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isCheckingMember, memberId]);

  async function saveAddress(address: NewMarketplaceAddress) {
    setAddressSaving(true);
    try {
      const saved = await saveMarketplaceAddress(address);
      setSavedAddresses((current) => [saved, ...current]);
      setSelectedAddressId(saved.id);
      setAddressLoadError("");
      setAddressEditorOpen(false);
      return saved;
    } finally {
      setAddressSaving(false);
    }
  }

  async function reloadAddresses() {
    setAddressLoading(true);
    setAddressLoadError("");
    try {
      const result = await getMarketplaceAddresses();
      setSavedAddresses(result);
      const preferred =
        result.find((savedAddress) => savedAddress.isDefault) ?? result[0];
      setSelectedAddressId(preferred?.id ?? "");
      setAddressEditorOpen(result.length === 0);
    } catch (cause) {
      setAddressLoadError(
        cause instanceof Error
          ? cause.message
          : "Alamat tersimpan gagal dimuat.",
      );
    } finally {
      setAddressLoading(false);
    }
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (
      (!isCartCheckout && !product) ||
      (isCartCheckout && !cartItems.length) ||
      !courierCode ||
      submitting
    )
      return;
    if (!selectedAddress) {
      setError("Pilih atau tambahkan alamat pengiriman terlebih dahulu.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const checkoutItems = product
        ? [
            {
              itemId: product.id,
              quantity,
              ...(variantId ? { variantId } : {}),
            },
          ]
        : null;
      if (!isCartCheckout && !checkoutItems) return;
      const created = await createMarketplaceOrder({
        recipientName: selectedAddress.recipientName,
        phone: selectedAddress.phone,
        address: [
          selectedAddress.streetAddress,
          selectedAddress.buildingName,
        ]
          .filter(Boolean)
          .join(", "),
        addressDetails: selectedAddress.details ?? undefined,
        courierCode,
        city: selectedAddress.city,
        district: selectedAddress.district,
        province: selectedAddress.province,
        postalCode: selectedAddress.postalCode,
        latitude: selectedAddress.latitude,
        longitude: selectedAddress.longitude,
        ...(isCartCheckout
          ? { cartItemIds }
          : { items: checkoutItems ?? undefined }),
      });
      setOrder(created);
      if (isCartCheckout) {
        window.dispatchEvent(new Event("pethub-cart-change"));
      }
      setPayment(await selectMarketplacePayment(created.id, paymentMethod));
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
    if (!["image/jpeg", "image/png", "image/webp"].includes(proof.type)) {
      setError("Pilih bukti pembayaran dalam format JPG, PNG, atau WebP.");
      return;
    }
    if (proof.size > 2 * 1024 * 1024) {
      setError("Ukuran gambar bukti pembayaran maksimal 2 MB.");
      return;
    }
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

  useEffect(() => {
    if (
      !paymentDeadlineBase ||
      !payment ||
      !["PENDING", "REJECTED"].includes(payment.payment.status)
    )
      return;

    const updateRemaining = () => {
      const deadline = Date.parse(paymentDeadlineBase) + 10 * 60 * 1000;
      const remaining = Number.isFinite(deadline)
        ? Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
        : 0;
      setSecondsRemaining(remaining);
      return remaining;
    };

    if (updateRemaining() === 0) return;
    const intervalId = window.setInterval(() => {
      if (updateRemaining() === 0) window.clearInterval(intervalId);
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [payment, paymentDeadlineBase]);

  const image = getItemImageUrl(product?.imageUrl);
  const selectedVariant = product?.variants?.find(
    (variant) => variant.id === variantId,
  );
  const selectedPrice = selectedVariant?.price ?? product?.price ?? 0;
  const selectedStock = selectedVariant?.stock ?? product?.stock ?? 0;
  const variantSelectionValid =
    !product?.variants?.length || Boolean(selectedVariant);
  const selectedCourier = shippingOptions.find(
    (option) => option.code === courierCode,
  );
  const isPaymentExpired =
    secondsRemaining === 0 &&
    ["PENDING", "REJECTED"].includes(payment?.payment.status ?? "");
  const cartSubtotal =
    Math.round(
      cartItems.reduce((sum, line) => sum + Number(line.lineTotal), 0) * 100,
    ) / 100;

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
          Periksa pesanan, isi alamat, lalu pilih kurir dan metode pembayaran.
        </p>

        {!validCheckoutRequest ? (
          <p
            role="alert"
            className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700"
          >
            Produk atau jumlah pembelian tidak valid.
          </p>
        ) : isCheckingMember ? (
          <p className="mt-6 rounded-xl bg-white p-6 text-sm text-gray-500">
            Memeriksa akun PetHub...
          </p>
        ) : !member ? (
          <section className="mt-6 rounded-2xl border border-gray-100 bg-white p-6">
            <h2 className="font-semibold text-gray-900">
              Akun PetHub diperlukan
            </h2>
            <p className="mt-2 text-sm text-gray-600">
              Masuk ke akun PetHub untuk melanjutkan checkout.
            </p>
            <Link
              href="/akun"
              className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-[#2F7D4A] px-5 font-semibold text-white"
            >
              Masuk
            </Link>
          </section>
        ) : loading ? (
          <p className="mt-6 rounded-xl bg-white p-6 text-sm text-gray-500">
            Memuat data checkout...
          </p>
        ) : error && !product && !cartItems.length ? (
          <p
            role="alert"
            className="mt-6 rounded-xl bg-red-50 p-4 text-sm text-red-700"
          >
            {error}
          </p>
        ) : order ? (
          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6">
              {payment ? (
                <>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#2F7D4A]">
                    Pesanan berhasil dibuat
                  </p>
                  <h2 className="mt-2 text-xl font-bold text-gray-900">
                    Selesaikan Pembayaran
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-gray-600">
                    {payment.payment.method === "QRIS"
                      ? "Pindai QRIS PetHub.id menggunakan aplikasi pembayaran yang mendukung QRIS."
                      : `Transfer ke rekening simulasi ${payment.payment.method.split(":")[1] ?? ""}.`}
                    {" "}Bayar sesuai total tagihan dan unggah bukti pembayaran.
                  </p>

                  <div className="mt-5 rounded-xl border border-gray-200 p-4">
                    <p className="text-sm text-gray-500">Nomor pesanan</p>
                    <p className="mt-1 break-all font-bold text-gray-900">
                      {order.orderNumber}
                    </p>
                    <div className="mt-4 flex items-center justify-between gap-4 border-t border-gray-100 pt-4">
                      <span className="text-sm text-gray-600">
                        Total tagihan
                      </span>
                      <span className="text-lg font-bold text-[#2F7D4A]">
                        {formatCurrency(order.totalAmount)}
                      </span>
                    </div>
                    <p className="mt-3 text-xs text-gray-500">
                      Status pesanan: {payment.order.status}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      Status pembayaran: {payment.payment.status}
                    </p>
                  </div>

                  <div
                    role="status"
                    className={`mt-4 rounded-xl p-4 text-sm leading-6 ${
                      isPaymentExpired
                        ? "bg-red-50 text-red-800"
                        : payment.payment.status === "VERIFYING"
                          ? "bg-green-50 text-green-800"
                          : "bg-amber-50 text-amber-900"
                    }`}
                  >
                    {payment.payment.status === "VERIFYING" ? (
                      <p>
                        Bukti pembayaran terkirim dan menunggu verifikasi
                        admin.
                      </p>
                    ) : payment.payment.status === "PAID" ? (
                      <p>Pembayaran berhasil diverifikasi.</p>
                    ) : isPaymentExpired ? (
                      <p>
                        Waktu pembayaran habis. Pesanan akan otomatis gagal dan
                        stok dikembalikan.
                      </p>
                    ) : payment.payment.status === "FAILED" ? (
                      <p>
                        Batas waktu pembayaran telah berakhir. Silakan buat
                        pesanan baru.
                      </p>
                    ) : (
                      <p>
                        Selesaikan pembayaran dalam{" "}
                        <strong>
                          {Math.floor(secondsRemaining / 60)}:
                          {String(secondsRemaining % 60).padStart(2, "0")}
                        </strong>
                        . Jika waktunya habis, pesanan otomatis gagal dan stok
                        dikembalikan.
                      </p>
                    )}
                  </div>

                  {payment.payment.method === "QRIS" ? (
                    <section className="mt-5">
                      <h3 className="font-semibold text-gray-900">
                        Pembayaran QRIS
                      </h3>
                      <div className="mx-auto mt-3 max-w-xs rounded-xl border border-gray-200 p-3">
                        <Image
                          src="/images/qris/qris-pethub.id.jpeg"
                          alt="QRIS PetHub.id"
                          width={480}
                          height={480}
                          className="h-auto w-full rounded-lg object-contain"
                        />
                      </div>
                    </section>
                  ) : (
                    <section className="mt-5">
                      <h3 className="font-semibold text-gray-900">
                        Transfer Bank
                      </h3>
                      <dl className="mt-3 space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4 text-sm">
                        <div className="flex justify-between gap-4">
                          <dt className="text-gray-500">Bank</dt>
                          <dd className="font-semibold text-gray-900">
                            {payment.payment.method.split(":")[1]}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-gray-500">
                            Nomor rekening (simulasi)
                          </dt>
                          <dd className="font-semibold text-gray-900">
                            0000 0000 0000
                          </dd>
                        </div>
                        <div className="flex justify-between gap-4">
                          <dt className="text-gray-500">Atas nama</dt>
                          <dd className="font-semibold text-gray-900">
                            PetHub (Demo)
                          </dd>
                        </div>
                      </dl>
                    </section>
                  )}

                  {payment.payment.status === "VERIFYING" ||
                  payment.payment.status === "PAID" ? null : isPaymentExpired ||
                    payment.payment.status === "FAILED" ? (
                    <p className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">
                      Pembayaran tidak dapat dikirim lagi. Buat pesanan baru
                      untuk mencoba kembali.
                    </p>
                  ) : (
                    <form
                      onSubmit={(event) => void submitProof(event)}
                      className="mt-5 rounded-xl border border-gray-200 p-4"
                    >
                      <h3 className="font-semibold text-gray-900">
                        Kirim bukti pembayaran
                      </h3>
                      <p className="mt-1 text-sm leading-6 text-gray-600">
                        Format JPG, PNG, atau WebP, maksimal 2 MB. Bukti akan
                        diverifikasi oleh admin.
                      </p>
                      {payment.payment.status === "REJECTED" &&
                        payment.payment.rejectionReason && (
                          <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                            Bukti sebelumnya ditolak:{" "}
                            {payment.payment.rejectionReason}
                          </p>
                        )}
                      <input
                        id="marketplace-payment-proof"
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        capture="environment"
                        required
                        onChange={(event) =>
                          setProof(event.target.files?.[0] ?? null)
                        }
                        className="mt-3 block w-full text-sm"
                      />
                      <button
                        type="submit"
                        disabled={!proof || submitting}
                        className="mt-4 min-h-11 rounded-xl bg-[#2F7D4A] px-5 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {submitting ? "Mengirim bukti..." : "Kirim bukti"}
                      </button>
                    </form>
                  )}
                  <p className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
                    <strong>Penting:</strong>{" "}
                    {payment.payment.method === "QRIS"
                      ? "QRIS ini digunakan bersama dan tidak otomatis mengonfirmasi pembayaran."
                      : "Detail rekening hanya dummy untuk simulasi. Jangan lakukan transfer ke rekening tersebut."}{" "}
                    Pesanan belum dianggap lunas sampai pembayaran diverifikasi.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-lg font-bold text-gray-900">
                    Pesanan {order.orderNumber} berhasil dibuat
                  </h2>
                  <p className="mt-2 text-sm text-gray-600">
                    Pilih metode pembayaran untuk melihat instruksi.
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
                    {submitting ? "Memproses..." : "Lanjut ke pembayaran"}
                  </button>
                </>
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
              <div className="mt-3 space-y-3">
                {order.items.map((line) => (
                  <div key={line.id} className="text-sm">
                    <p className="font-medium text-gray-800">
                      {line.itemName}
                    </p>
                    {line.variantName && (
                      <p className="mt-0.5 text-xs text-gray-500">
                        Varian: {line.variantName}
                      </p>
                    )}
                    <p className="mt-0.5 text-xs text-gray-500">
                      {line.quantity} × {formatCurrency(line.unitPrice)}
                    </p>
                  </div>
                ))}
              </div>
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
        ) : product || cartItems.length ? (
          <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <form
              onSubmit={(event) => void submitOrder(event)}
              className="space-y-5"
            >
              <section className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6">
                <h2 className="text-lg font-bold text-gray-900">
                  Alamat pengiriman
                </h2>
                <p className="mt-1 text-sm leading-6 text-gray-600">
                  Pilih alamat tersimpan atau tambahkan alamat baru dengan pin
                  lokasi.
                </p>
                {addressLoading ? (
                  <p className="mt-4 rounded-xl bg-gray-50 p-4 text-sm text-gray-500">
                    Memuat alamat tersimpan...
                  </p>
                ) : savedAddresses.length ? (
                  <div className="mt-4 space-y-3">
                    {savedAddresses.map((savedAddress) => (
                      <label
                        key={savedAddress.id}
                        className={`flex cursor-pointer gap-3 rounded-xl border p-4 ${
                          selectedAddressId === savedAddress.id
                            ? "border-[#2F7D4A] bg-[#F4F8F5]"
                            : "border-gray-200"
                        }`}
                      >
                        <input
                          type="radio"
                          name="saved-address"
                          value={savedAddress.id}
                          checked={selectedAddressId === savedAddress.id}
                          onChange={() =>
                            setSelectedAddressId(savedAddress.id)
                          }
                          className="mt-1 accent-[#2F7D4A]"
                        />
                        <span className="min-w-0 text-sm">
                          <span className="block font-semibold text-gray-900">
                            {savedAddress.recipientName}
                            {savedAddress.isDefault ? " · Utama" : ""}
                          </span>
                          <span className="mt-1 block text-gray-600">
                            {savedAddress.phone}
                          </span>
                          <span className="mt-2 block leading-5 text-gray-700">
                            {[
                              savedAddress.streetAddress,
                              savedAddress.buildingName,
                              savedAddress.district,
                              savedAddress.city,
                              savedAddress.province,
                              savedAddress.postalCode,
                            ]
                              .filter(Boolean)
                              .join(", ")}
                          </span>
                          {savedAddress.details && (
                            <span className="mt-1 block text-gray-500">
                              Detail: {savedAddress.details}
                            </span>
                          )}
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${savedAddress.latitude}&mlon=${savedAddress.longitude}#map=17/${savedAddress.latitude}/${savedAddress.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-2 inline-block font-semibold text-[#2F7D4A] underline"
                          >
                            Lihat titik peta
                          </a>
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl bg-gray-50 p-4 text-sm text-gray-600">
                    Belum ada alamat tersimpan. Tambahkan alamat baru untuk
                    melanjutkan checkout.
                  </p>
                )}
                {addressLoadError && (
                  <div
                    role="alert"
                    className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700"
                  >
                    {addressLoadError}
                    <button
                      type="button"
                      onClick={() => void reloadAddresses()}
                      className="ml-2 font-semibold underline"
                    >
                      Coba lagi
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setAddressEditorOpen(true)}
                  disabled={addressLoading}
                  className="mt-4 min-h-10 rounded-lg border border-[#2F7D4A]/40 px-4 text-sm font-semibold text-[#2F7D4A] hover:bg-[#F4F8F5] disabled:opacity-50"
                >
                  + Tambah alamat baru
                </button>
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
              <section className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6">
                <h2 className="text-lg font-bold text-gray-900">
                  Metode pembayaran
                </h2>
                <p className="mt-2 text-sm leading-6 text-gray-600">
                  Pilih QRIS atau transfer bank untuk melanjutkan.
                </p>
                <label
                  htmlFor="checkout-payment-method"
                  className="mt-4 block text-sm font-medium text-gray-700"
                >
                  Metode pembayaran
                </label>
                <select
                  id="checkout-payment-method"
                  required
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
                <p className="mt-2 text-xs leading-5 text-gray-500">
                  Instruksi pembayaran dan unggah bukti tersedia setelah
                  pesanan dibuat.
                </p>
              </section>
              {error && (
                <p
                  role="alert"
                  className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
                >
                  {error}
                </p>
              )}
              {!variantSelectionValid && (
                <p
                  role="alert"
                  className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800"
                >
                  Pilih varian dari halaman detail produk sebelum checkout.{" "}
                  <Link
                    href={`/marketplace/products/${encodeURIComponent(product.id)}`}
                    className="font-semibold underline"
                  >
                    Kembali ke detail
                  </Link>
                </p>
              )}
              <button
                type="submit"
                disabled={
                  submitting ||
                  !paymentMethod ||
                  !selectedAddress ||
                  (isCartCheckout
                    ? !cartItems.length ||
                      cartItems.some((line) => !line.isAvailable)
                    : !variantSelectionValid || selectedStock < quantity)
                }
                className="min-h-12 w-full rounded-xl bg-[#2F7D4A] px-5 font-semibold text-white hover:bg-[#276A3F] disabled:bg-gray-300"
              >
                {submitting
                  ? "Membuat pesanan..."
                  : "Buat Pesanan & Lanjutkan Pembayaran"}
              </button>
            </form>

            <aside className="h-fit rounded-2xl border border-gray-100 bg-white p-5">
              <h2 className="font-bold text-gray-900">Ringkasan belanja</h2>
              {product ? (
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
                    {selectedVariant && (
                      <p className="mt-1 text-xs text-gray-500">
                        Varian: {selectedVariant.name}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-gray-500">
                      {quantity} × {formatCurrency(selectedPrice)}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {cartItems.map((line) => (
                    <div key={line.id} className="text-sm">
                      <p className="font-semibold text-gray-800">
                        {line.item.name}
                      </p>
                      {line.item.variantName && (
                        <p className="mt-0.5 text-xs text-gray-500">
                          Varian: {line.item.variantName}
                        </p>
                      )}
                      <p className="mt-0.5 text-xs text-gray-500">
                        {line.quantity} × {formatCurrency(line.item.price)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <div className="mt-4 space-y-2 border-t border-gray-100 pt-4 text-sm">
                <SummaryRow
                  label="Subtotal"
                  value={formatCurrency(
                    isCartCheckout
                      ? cartSubtotal
                      : Number(selectedPrice) * quantity,
                  )}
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
                    (isCartCheckout
                      ? cartSubtotal
                      : Number(selectedPrice) * quantity) +
                      Number(selectedCourier?.fee ?? 0),
                  )}
                  strong
                />
              </div>
              {product && (
                <p className="mt-3 text-xs text-gray-500">
                  Stok tersedia: {selectedStock}
                </p>
              )}
            </aside>
          </div>
        ) : null}
      </div>
      {addressEditorOpen && member && (
        <AddressEditor
          member={member}
          saving={addressSaving}
          onCancel={() => setAddressEditorOpen(false)}
          onSave={saveAddress}
        />
      )}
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
