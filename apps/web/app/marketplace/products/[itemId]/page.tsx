"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";

import AppShell from "../../../components/layout/AppShell";
import AppIcon from "../../../components/ui/AppIcon";
import { useFeedCareMember } from "../../../feedcare/components/FeedCareMemberGate";
import {
  addCartItem,
  createMarketplaceReview,
  formatCurrency,
  getItemImageUrl,
  getMarketplaceProduct,
  getMarketplaceReviewEligibility,
  type MarketplaceProductDetail,
  type MarketplaceReviewEligibility,
} from "../../../keranjang/lib/cart-client";

export default function MarketplaceProductPage() {
  const { itemId } = useParams<{ itemId: string }>();
  const router = useRouter();
  const [product, setProduct] = useState<MarketplaceProductDetail | null>(null);
  const [selectedVariantId, setSelectedVariantId] = useState("");
  const { member, isLoading: isCheckingMember } = useFeedCareMember();
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reviewEligibility, setReviewEligibility] =
    useState<MarketplaceReviewEligibility | null>(null);
  const [eligibilityLoading, setEligibilityLoading] = useState(false);
  const [eligibilityError, setEligibilityError] = useState("");
  const [eligibilityKey, setEligibilityKey] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [selectedReviewVariantId, setSelectedReviewVariantId] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewNotice, setReviewNotice] = useState("");

  useEffect(() => {
    let active = true;
    getMarketplaceProduct(itemId)
      .then((result) => {
        if (active) {
          setProduct(result);
          setSelectedVariantId(
            result.variants?.find((variant) => variant.stock > 0)?.id ??
              result.variants?.[0]?.id ??
              "",
          );
          setQuantity(1);
        }
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Detail produk gagal dimuat.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [itemId]);

  useEffect(() => {
    let active = true;
    if (member?.id) {
      void (async () => {
        await Promise.resolve();
        if (!active) return;
        const requestKey = `${member.id}:${itemId}`;
        setEligibilityKey(requestKey);
        setEligibilityError("");
        setReviewEligibility(null);
        setEligibilityLoading(true);
        try {
          const eligibility = await getMarketplaceReviewEligibility(itemId);
          setReviewEligibility(eligibility);
          setSelectedReviewVariantId(
            eligibility.purchasedVariants[0]?.variantId ?? "",
          );
        } catch (cause) {
          if (!active) return;
          setEligibilityError(
            cause instanceof Error
              ? cause.message
              : "Status kelayakan review gagal dimuat.",
          );
        } finally {
          if (active) setEligibilityLoading(false);
        }
      })();
    }

    return () => {
      active = false;
    };
  }, [itemId, member?.id]);

  async function addProductToCart() {
    if (!product) return;
    if (!member) {
      if (!isCheckingMember) router.push("/akun");
      return;
    }
    setAdding(true);
    setNotice("");
    try {
      await addCartItem(
        member.id,
        product.id,
        quantity,
        selectedVariantId || undefined,
      );
      setNotice("Produk berhasil ditambahkan ke keranjang.");
      window.dispatchEvent(new Event("pethub-cart-change"));
    } catch (cause) {
      setNotice(
        cause instanceof Error ? cause.message : "Produk gagal ditambahkan.",
      );
    } finally {
      setAdding(false);
    }
  }

  function checkoutProduct() {
    if (!product) return;
    if (!member) {
      if (!isCheckingMember) router.push("/akun");
      return;
    }
    router.push(
      `/marketplace/checkout?itemId=${encodeURIComponent(product.id)}&quantity=${quantity}${selectedVariantId ? `&variantId=${encodeURIComponent(selectedVariantId)}` : ""}`,
    );
  }

  async function submitReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!product || !reviewEligibility?.canReview || submittingReview) return;

    setSubmittingReview(true);
    setReviewError("");
    setReviewNotice("");
    try {
      await createMarketplaceReview(product.id, {
        rating,
        comment,
        ...(selectedReviewVariantId
          ? { variantId: selectedReviewVariantId }
          : {}),
      });
      const [updatedProduct, updatedEligibility] = await Promise.all([
        getMarketplaceProduct(product.id),
        getMarketplaceReviewEligibility(product.id),
      ]);
      setProduct(updatedProduct);
      setReviewEligibility(updatedEligibility);
      setComment("");
      setReviewNotice("Terima kasih, rating dan review kamu berhasil dikirim.");
    } catch (cause) {
      setReviewError(
        cause instanceof Error ? cause.message : "Review gagal dikirim.",
      );
    } finally {
      setSubmittingReview(false);
    }
  }

  if (loading) {
    return (
      <AppShell>
        <div className="mx-auto max-w-6xl px-4 py-12 text-center text-sm text-gray-500">
          Memuat detail produk...
        </div>
      </AppShell>
    );
  }

  if (error || !product) {
    return (
      <AppShell>
        <div className="mx-auto max-w-6xl px-4 py-12">
          <p
            role="alert"
            className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
          >
            {error || "Produk tidak ditemukan."}
          </p>
          <Link
            href="/marketplace"
            className="mt-5 inline-flex font-semibold text-[#2F7D4A]"
          >
            Kembali ke Marketplace
          </Link>
        </div>
      </AppShell>
    );
  }

  const image = getItemImageUrl(product.imageUrl);
  const selectedVariant = product.variants?.find(
    (variant) => variant.id === selectedVariantId,
  );
  const selectedPrice = selectedVariant?.price ?? product.price;
  const selectedStock = selectedVariant?.stock ?? product.stock;
  const ratingDistribution = [5, 4, 3, 2, 1].map((score) => ({
    score,
    count: product.reviews.filter((review) => review.rating === score).length,
  }));
  const maxRatingCount = Math.max(
    ...ratingDistribution.map((entry) => entry.count),
    1,
  );
  const currentEligibilityKey = member?.id ? `${member.id}:${itemId}` : "";
  const checkingEligibility =
    Boolean(member?.id) &&
    (eligibilityLoading || eligibilityKey !== currentEligibilityKey);
  const currentEligibilityError =
    eligibilityKey === currentEligibilityKey ? eligibilityError : "";

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-6 pb-24 sm:px-6">
        <div className="mb-5 flex flex-wrap items-center gap-2 text-sm text-gray-500">
          <Link href="/marketplace" className="text-[#2F7D4A] hover:underline">
            Marketplace
          </Link>
          <AppIcon name="chevron-right" size={14} />
          <span>{product.category?.name ?? "Produk"}</span>
          {product.subcategory?.name && (
            <>
              <AppIcon name="chevron-right" size={14} />
              <span>{product.subcategory.name}</span>
            </>
          )}
        </div>

        <nav className="sticky top-0 z-20 mb-6 flex items-center gap-7 overflow-x-auto border-y border-gray-100 bg-white/95 px-2 backdrop-blur">
          <span className="max-w-56 shrink-0 truncate py-4 text-sm font-semibold text-gray-800">
            {product.name}
          </span>
          <a
            href="#detail-produk"
            className="shrink-0 border-b-2 border-[#2F7D4A] py-4 text-sm font-semibold text-[#2F7D4A]"
          >
            Detail Produk
          </a>
          <a
            href="#reviews"
            className="shrink-0 py-4 text-sm font-semibold text-gray-500 hover:text-[#2F7D4A]"
          >
            Ulasan ({product.reviewCount})
          </a>
        </nav>

        <section
          id="detail-produk"
          className="grid items-start gap-6 lg:grid-cols-[minmax(260px,0.95fr)_minmax(300px,1.15fr)_300px]"
        >
          <div className="relative aspect-square overflow-hidden rounded-2xl border border-gray-100 bg-white">
            {image ? (
              <Image
                src={image}
                alt={product.name}
                fill
                sizes="(max-width: 1024px) 100vw, 35vw"
                unoptimized
                className="object-contain p-3"
                priority
              />
            ) : (
              <div className="flex h-full items-center justify-center text-gray-300">
                <AppIcon name="package" size={72} />
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-5 sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#2F7D4A]">
              {product.category?.name ?? "Produk"}
              {product.subcategory?.name
                ? ` / ${product.subcategory.name}`
                : ""}
            </p>
            <h1 className="mt-2 text-2xl font-bold leading-snug text-gray-900">
              {product.name}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-600">
              <a
                href="#reviews"
                className="inline-flex items-center gap-1 hover:text-[#2F7D4A]"
              >
                <span className="text-amber-400">★</span>
                {product.averageRating === null
                  ? "Belum ada rating"
                  : product.averageRating.toFixed(1)}
                <span>({product.reviewCount} ulasan)</span>
              </a>
            </div>

            <p className="mt-5 text-3xl font-bold text-gray-900">
              {formatCurrency(selectedPrice)}
            </p>

            <div className="mt-5 border-t border-gray-100 pt-4">
              <h2 className="text-sm font-bold text-gray-800">Detail Produk</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-gray-600">
                {product.description || "Belum ada deskripsi untuk produk ini."}
              </p>
            </div>

            {(product.variants?.length ?? 0) > 0 && (
              <fieldset className="mt-5 border-t border-gray-100 pt-4">
                <legend className="text-sm font-bold text-gray-800">
                  Pilih Varian
                </legend>
                <div className="mt-3 flex flex-wrap gap-2">
                  {product.variants?.map((variant) => (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={variant.stock < 1}
                      aria-pressed={selectedVariantId === variant.id}
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={`rounded-lg border px-3 py-2 text-sm ${
                        selectedVariantId === variant.id
                          ? "border-[#2F7D4A] bg-[#EEF7F1] text-[#276A3F]"
                          : "border-gray-200 text-gray-700"
                      } disabled:cursor-not-allowed disabled:opacity-40`}
                    >
                      {variant.name} · {formatCurrency(variant.price)}
                    </button>
                  ))}
                </div>
              </fieldset>
            )}

            {product.specifications.length > 0 && (
              <div className="mt-5 border-t border-gray-100 pt-4">
                <h2 className="text-sm font-bold text-gray-800">
                  Spesifikasi
                </h2>
                <dl className="mt-2 divide-y divide-gray-100">
                  {product.specifications.map((specification) => (
                    <div
                      key={specification.id}
                      className="flex justify-between gap-4 py-2.5 text-sm"
                    >
                      <dt className="text-gray-500">{specification.name}</dt>
                      <dd className="text-right font-medium text-gray-800">
                        {specification.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            <div className="mt-5 flex items-center gap-3 border-t border-gray-100 pt-4">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EEF7F1] text-[#2F7D4A]">
                <AppIcon name="shopping-bag" size={20} />
              </div>
              <div>
                <p className="text-xs text-gray-500">Dijual oleh</p>
                <p className="font-semibold text-gray-900">
                  {product.store.name}
                </p>
              </div>
            </div>
          </div>

          <aside className="h-fit rounded-2xl border border-gray-200 bg-white p-5 lg:sticky lg:top-20">
            <h2 className="text-base font-bold text-gray-900">
              Atur jumlah dan catatan
            </h2>
            <div className="mt-4 flex gap-3 border-b border-gray-100 pb-4">
              <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-gray-50">
                {image && (
                  <Image
                    src={image}
                    alt=""
                    fill
                    sizes="56px"
                    unoptimized
                    className="object-cover"
                  />
                )}
              </div>
              <p className="line-clamp-2 self-center text-sm text-gray-700">
                {product.name}
              </p>
            </div>
            <p className="mt-4 text-sm font-semibold text-gray-700">
              Jumlah
            </p>
            <div className="mt-2 flex items-center justify-between gap-3">
              <div className="flex items-center rounded-lg border border-gray-200">
                <button
                  type="button"
                  aria-label="Kurangi jumlah"
                  disabled={quantity <= 1}
                  onClick={() =>
                    setQuantity((value) => Math.max(1, value - 1))
                  }
                  className="h-10 w-10 text-lg text-gray-700 disabled:text-gray-300"
                >
                  −
                </button>
                <output
                  aria-live="polite"
                  className="min-w-8 text-center text-sm font-semibold text-gray-900"
                >
                  {quantity}
                </output>
                <button
                  type="button"
                  aria-label="Tambah jumlah"
                  disabled={quantity >= selectedStock}
                  onClick={() =>
                    setQuantity((value) =>
                      Math.min(selectedStock, value + 1),
                    )
                  }
                  className="h-10 w-10 text-lg font-semibold text-[#2F7D4A] disabled:text-gray-300"
                >
                  +
                </button>
              </div>
              <span className="text-xs text-gray-600">
                Stok: <strong>{selectedStock}</strong>
              </span>
            </div>
            <div className="mt-5 flex justify-between border-t border-gray-100 pt-4 text-sm">
              <span className="text-gray-600">Subtotal</span>
              <strong className="text-base text-gray-900">
                {formatCurrency(Number(selectedPrice) * quantity)}
              </strong>
            </div>
            {notice && (
              <p
                role="status"
                className="mt-3 rounded-lg bg-[#EEF7F1] p-3 text-xs text-[#276A3F]"
              >
                {notice}
              </p>
            )}
            <button
              type="button"
              disabled={isCheckingMember || selectedStock < 1}
              onClick={checkoutProduct}
              className="mt-4 min-h-11 w-full rounded-xl bg-[#2F7D4A] px-4 text-sm font-bold text-white hover:bg-[#276A3F] disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              Beli sekarang
            </button>
            <button
              type="button"
              disabled={isCheckingMember || selectedStock < 1 || adding}
              onClick={() => void addProductToCart()}
              className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#2F7D4A] px-4 text-sm font-bold text-[#2F7D4A] hover:bg-[#EEF7F1] disabled:cursor-not-allowed disabled:border-gray-200 disabled:text-gray-400"
            >
              <AppIcon name="shopping-cart" size={17} />
              {adding ? "Menambahkan..." : "Tambah ke keranjang"}
            </button>
          </aside>
        </section>

        <section
          id="reviews"
          className="mt-8 scroll-mt-24 rounded-2xl border border-gray-100 bg-white p-5 sm:p-7"
        >
          <h2 className="text-lg font-bold text-gray-900">Ulasan Pembeli</h2>
          <div className="mt-4 grid gap-5 rounded-xl border border-gray-200 p-4 sm:grid-cols-[minmax(180px,0.8fr)_minmax(260px,1.2fr)] sm:p-5">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-3xl text-amber-400">★</span>
                <strong className="text-3xl text-gray-900">
                  {product.averageRating === null
                    ? "—"
                    : product.averageRating.toFixed(1)}
                </strong>
                <span className="mt-2 text-sm text-gray-500">/ 5</span>
              </div>
              <p className="mt-2 text-sm text-gray-600">
                {product.reviewCount} rating · {product.reviewCount} ulasan
              </p>
            </div>
            <div className="space-y-2">
              {ratingDistribution.map(({ score, count }) => (
                <div
                  key={score}
                  className="grid grid-cols-[32px_1fr_32px] items-center gap-2 text-xs text-gray-500"
                >
                  <span className="inline-flex items-center gap-1">
                    {score} <span className="text-amber-400">★</span>
                  </span>
                  <span className="h-2 overflow-hidden rounded-full bg-gray-100">
                    <span
                      className="block h-full rounded-full bg-[#36B37E]"
                      style={{
                        width: `${(count / maxRatingCount) * 100}%`,
                      }}
                    />
                  </span>
                  <span className="text-right">{count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-bold text-gray-900">Ulasan terbaru</h3>
                <span className="text-xs text-gray-500">
                  Menampilkan {product.reviews.length} dari {product.reviewCount}{" "}
                  ulasan
                </span>
              </div>
              {product.reviews.length ? (
                <div className="mt-3 divide-y divide-gray-100">
                  {product.reviews.map((review) => (
                    <article key={review.id} className="py-4 first:pt-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold text-gray-900">
                          {review.reviewerName}
                        </p>
                        <time
                          className="text-xs text-gray-500"
                          dateTime={review.createdAt}
                        >
                          {new Date(review.createdAt).toLocaleDateString(
                            "id-ID",
                            { day: "numeric", month: "long", year: "numeric" },
                          )}
                        </time>
                      </div>
                      <p
                        aria-label={`Rating ${review.rating} dari 5`}
                        className="mt-1 tracking-wide text-amber-400"
                      >
                        {"★".repeat(review.rating)}
                        <span className="text-gray-200">
                          {"★".repeat(5 - review.rating)}
                        </span>
                      </p>
                      {review.variantName && (
                        <p className="mt-1 text-xs text-gray-500">
                          Varian: {review.variantName}
                        </p>
                      )}
                      {review.comment && (
                        <p className="mt-2 text-sm leading-6 text-gray-600">
                          {review.comment}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-3 rounded-xl bg-gray-50 p-4 text-sm text-gray-500">
                  Belum ada ulasan untuk produk ini. Jadilah pembeli pertama
                  yang memberi rating.
                </p>
              )}
            </div>

            <aside className="h-fit rounded-xl border border-gray-200 p-4">
              <h3 className="font-bold text-gray-900">Tulis ulasan</h3>
              {isCheckingMember ? (
                <p className="mt-3 text-sm leading-6 text-gray-600">
                  Memeriksa akun PetHub...
                </p>
              ) : !member ? (
                <p className="mt-3 text-sm leading-6 text-gray-600">
                  Masuk ke akun PetHub dan beli produk ini untuk memberikan
                  rating dan ulasan.
                </p>
              ) : checkingEligibility ? (
                <p className="mt-3 text-sm text-gray-500">
                  Memeriksa status pembelian...
                </p>
              ) : currentEligibilityError ? (
                <p role="alert" className="mt-3 text-sm text-red-700">
                  {currentEligibilityError}
                </p>
              ) : reviewEligibility?.canReview ? (
                <form onSubmit={(event) => void submitReview(event)}>
                  {reviewEligibility.purchasedVariants.length > 1 ? (
                    <label className="mt-3 block text-sm font-medium text-gray-700">
                      Varian yang dibeli
                      <select
                        value={selectedReviewVariantId}
                        onChange={(event) =>
                          setSelectedReviewVariantId(event.target.value)
                        }
                        className="mt-1.5 min-h-10 w-full rounded-lg border border-gray-200 px-3 text-sm"
                      >
                        {reviewEligibility.purchasedVariants.map((variant) => (
                          <option
                            key={variant.variantId ?? "BASE"}
                            value={variant.variantId ?? ""}
                          >
                            {variant.variantName ?? "Tanpa varian"}
                          </option>
                        ))}
                      </select>
                    </label>
                  ) : reviewEligibility.purchasedVariants[0]?.variantName ? (
                    <p className="mt-3 text-sm text-gray-600">
                      Varian yang dibeli:{" "}
                      <strong>
                        {reviewEligibility.purchasedVariants[0].variantName}
                      </strong>
                    </p>
                  ) : null}
                  <p className="mt-3 text-sm text-gray-600">Rating kamu</p>
                  <div className="mt-1 flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((score) => (
                      <button
                        key={score}
                        type="button"
                        aria-label={`Beri rating ${score}`}
                        aria-pressed={rating === score}
                        onClick={() => setRating(score)}
                        className={`text-2xl transition ${
                          score <= rating ? "text-amber-400" : "text-gray-200"
                        }`}
                      >
                        ★
                      </button>
                    ))}
                    <span className="ml-1 text-xs text-gray-500">
                      {rating}/5
                    </span>
                  </div>
                  <label
                    htmlFor="marketplace-review-comment"
                    className="mt-4 block text-sm font-medium text-gray-700"
                  >
                    Ceritakan pengalamanmu
                  </label>
                  <textarea
                    id="marketplace-review-comment"
                    value={comment}
                    onChange={(event) => setComment(event.target.value)}
                    maxLength={1000}
                    rows={4}
                    placeholder="Bagaimana produk ini untuk hewan kesayanganmu?"
                    className="mt-1.5 w-full resize-y rounded-xl border border-gray-200 p-3 text-sm outline-none focus:border-[#2F7D4A]"
                  />
                  <p className="text-right text-xs text-gray-400">
                    {comment.length}/1000
                  </p>
                  {reviewError && (
                    <p role="alert" className="mt-2 text-sm text-red-700">
                      {reviewError}
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="mt-3 min-h-10 w-full rounded-lg bg-[#2F7D4A] px-4 text-sm font-semibold text-white hover:bg-[#276A3F] disabled:bg-gray-300"
                  >
                    {submittingReview ? "Mengirim..." : "Kirim ulasan"}
                  </button>
                </form>
              ) : reviewEligibility?.hasReviewed ? (
                <p className="mt-3 rounded-lg bg-[#EEF7F1] p-3 text-sm leading-6 text-[#276A3F]">
                  Kamu sudah memberikan ulasan untuk produk ini. Terima kasih!
                </p>
              ) : (
                <p className="mt-3 rounded-lg bg-gray-50 p-3 text-sm leading-6 text-gray-600">
                  Kamu bisa memberi rating dan ulasan setelah membeli dan
                  pembayaran produk ini dikonfirmasi.
                </p>
              )}
              {reviewNotice && (
                <p role="status" className="mt-3 text-sm text-[#276A3F]">
                  {reviewNotice}
                </p>
              )}
            </aside>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
