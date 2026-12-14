"use client";

import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

import AppShell from "../../../components/layout/AppShell";
import AppIcon from "../../../components/ui/AppIcon";
import {
  getFeedCareMemberSnapshot,
  parseFeedCareMember,
  subscribeToFeedCareMember,
} from "../../../feedcare/components/FeedCareMemberGate";
import {
  addCartItem,
  formatCurrency,
  getItemImageUrl,
  getMarketplaceProduct,
  type MarketplaceProductDetail,
} from "../../../keranjang/lib/cart-client";

export default function MarketplaceProductPage() {
  const { itemId } = useParams<{ itemId: string }>();
  const router = useRouter();
  const [product, setProduct] = useState<MarketplaceProductDetail | null>(null);
  const memberSnapshot = useSyncExternalStore(
    subscribeToFeedCareMember,
    getFeedCareMemberSnapshot,
    () => null,
  );
  const member = parseFeedCareMember(memberSnapshot);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    getMarketplaceProduct(itemId)
      .then((result) => {
        if (active) {
          setProduct(result);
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

  async function addProductToCart() {
    if (!product) return;
    if (!member) {
      setNotice("Masuk ke akun member terlebih dahulu untuk berbelanja.");
      return;
    }
    setAdding(true);
    setNotice("");
    try {
      await addCartItem(member.id, product.id, quantity);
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
      setNotice("Masuk ke akun member terlebih dahulu untuk checkout.");
      return;
    }
    router.push(
      `/marketplace/checkout?itemId=${encodeURIComponent(product.id)}&quantity=${quantity}`,
    );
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

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-8 pb-24 sm:px-6">
        <Link
          href="/marketplace"
          className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-[#2F7D4A]"
        >
          <AppIcon name="chevron-left" size={16} />
          Kembali ke Marketplace
        </Link>

        <div className="grid gap-7 rounded-2xl border border-gray-100 bg-white p-4 sm:p-6 lg:grid-cols-2">
          <div className="relative aspect-square overflow-hidden rounded-xl bg-gray-50">
            {image ? (
              <Image
                src={image}
                alt={product.name}
                fill
                sizes="(max-width: 1024px) 100vw, 50vw"
                unoptimized
                className="object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-gray-300">
                <AppIcon name="package" size={56} />
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#2F7D4A]">
              {product.category?.name ?? "Produk"}
              {product.subcategory?.name
                ? ` / ${product.subcategory.name}`
                : ""}
            </p>
            <h1 className="mt-2 text-2xl font-bold text-gray-900 sm:text-3xl">
              {product.name}
            </h1>
            <p className="mt-3 text-2xl font-bold text-[#2F7D4A]">
              {formatCurrency(product.price)}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-gray-600">
              <span>
                {product.averageRating === null
                  ? "Belum ada rating"
                  : `${product.averageRating.toFixed(1)} / 5`}
              </span>
              <a href="#reviews" className="hover:text-[#2F7D4A]">
                {product.reviewCount} review
              </a>
              <span>
                {product.stock > 0
                  ? `Stok ${product.stock}`
                  : "Stok sedang habis"}
              </span>
            </div>

            <div className="mt-5 rounded-xl bg-gray-50 p-4">
              <p className="text-xs text-gray-500">Dijual oleh</p>
              <p className="mt-1 font-semibold text-gray-900">
                {product.store.name}
              </p>
            </div>

            <p className="mt-5 whitespace-pre-line text-sm leading-6 text-gray-600">
              {product.description || "Belum ada deskripsi untuk produk ini."}
            </p>

            {product.specifications.length > 0 && (
              <dl className="mt-5 divide-y divide-gray-100 rounded-xl border border-gray-100">
                {product.specifications.map((specification) => (
                  <div
                    key={specification.id}
                    className="flex justify-between gap-4 px-4 py-3 text-sm"
                  >
                    <dt className="text-gray-500">{specification.name}</dt>
                    <dd className="text-right font-medium text-gray-800">
                      {specification.value}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            {notice && (
              <p
                role="status"
                className="mt-4 rounded-lg bg-[#EEF7F1] p-3 text-sm text-[#276A3F]"
              >
                {notice}
              </p>
            )}
            <div className="mt-auto pt-6">
              <div className="mb-4 flex items-center justify-between gap-4">
                <span className="text-sm font-semibold text-gray-700">
                  Amount
                </span>
                <div className="flex items-center rounded-xl border border-gray-200">
                  <button
                    type="button"
                    aria-label="Kurangi jumlah"
                    disabled={quantity <= 1}
                    onClick={() =>
                      setQuantity((value) => Math.max(1, value - 1))
                    }
                    className="flex h-10 w-10 items-center justify-center text-lg font-semibold text-gray-700 disabled:text-gray-300"
                  >
                    −
                  </button>
                  <output
                    aria-live="polite"
                    className="min-w-10 text-center text-sm font-semibold text-gray-900"
                  >
                    {quantity}
                  </output>
                  <button
                    type="button"
                    aria-label="Tambah jumlah"
                    disabled={quantity >= product.stock}
                    onClick={() =>
                      setQuantity((value) => Math.min(product.stock, value + 1))
                    }
                    className="flex h-10 w-10 items-center justify-center text-lg font-semibold text-gray-700 disabled:text-gray-300"
                  >
                    +
                  </button>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <button
                  type="button"
                  disabled={product.stock < 1}
                  onClick={checkoutProduct}
                  className="min-h-12 rounded-xl bg-[#2F7D4A] px-5 font-semibold text-white hover:bg-[#276A3F] disabled:cursor-not-allowed disabled:bg-gray-300"
                >
                  Checkout
                </button>
                <button
                  type="button"
                  disabled={product.stock < 1 || adding}
                  onClick={() => void addProductToCart()}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-gray-200 px-5 font-semibold text-gray-700 hover:border-[#2F7D4A] hover:text-[#2F7D4A] disabled:cursor-not-allowed disabled:text-gray-400"
                >
                  <AppIcon name="shopping-cart" size={18} />
                  <AppIcon name="plus" size={14} />
                  <span>{adding ? "Adding..." : "Add to cart"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <section
          id="reviews"
          className="mt-7 rounded-2xl border border-gray-100 bg-white p-5 sm:p-6"
        >
          <h2 className="text-lg font-bold text-gray-900">
            Rating dan review ({product.reviewCount})
          </h2>
          {product.reviews.length ? (
            <div className="mt-4 divide-y divide-gray-100">
              {product.reviews.map((review) => (
                <article key={review.id} className="py-4 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-gray-900">
                      {review.reviewerName}
                    </p>
                    <p className="text-sm text-gray-500">{review.rating} / 5</p>
                  </div>
                  {review.comment && (
                    <p className="mt-2 text-sm leading-6 text-gray-600">
                      {review.comment}
                    </p>
                  )}
                </article>
              ))}
            </div>
          ) : (
            <p className="mt-3 text-sm text-gray-500">
              Belum ada review untuk produk ini.
            </p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
