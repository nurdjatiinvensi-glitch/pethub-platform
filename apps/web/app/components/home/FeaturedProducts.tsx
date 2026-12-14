"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  formatCurrency,
  getCatalogProducts,
  getItemImageUrl,
  type CatalogProduct,
} from "../../keranjang/lib/cart-client";
import AppIcon from "../ui/AppIcon";

export default function FeaturedProducts() {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getCatalogProducts()
      .then((items) => {
        if (!cancelled) setProducts(items);
      })
      .catch((cause) => {
        if (!cancelled)
          setError(
            cause instanceof Error
              ? cause.message
              : "Katalog belum dapat dimuat.",
          );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section
      id="produk"
      aria-labelledby="products-heading"
      className="py-4 sm:py-5"
    >
      <div className="mb-3 flex items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#2F7D4A]">
            Pilihan untuk sahabatmu
          </p>
          <h2
            id="products-heading"
            className="mt-1 text-lg font-semibold tracking-tight text-gray-900 sm:text-xl"
          >
            Produk unggulan
          </h2>
          <p className="mt-1 text-xs text-gray-500 sm:text-sm">
            Temukan kebutuhan favorit hewan kesayanganmu.
          </p>
        </div>
        <Link
          href="/produk"
          className="hidden shrink-0 items-center gap-1 text-sm font-semibold text-[#2F7D4A] hover:text-[#276A3F] sm:inline-flex"
        >
          Semua produk <AppIcon name="arrow-right" size={16} />
        </Link>
      </div>

      {error && (
        <p
          role="alert"
          className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {loading ? (
        <div className="rounded-xl border border-gray-100 bg-white p-8 text-center text-sm text-gray-500">
          Memuat katalog...
        </div>
      ) : products.length ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-2 sm:gap-3 xl:grid-cols-4">
          {products.slice(0, 8).map((product) => {
            const image = getItemImageUrl(product.imageUrl);
            return (
              <article
                key={product.id}
                className="group min-w-0 overflow-hidden rounded-xl border border-gray-100 bg-white transition-all hover:shadow-md"
              >
                <div className="relative block aspect-square overflow-hidden bg-gray-50">
                  {image ? (
                    <Image
                      src={image}
                      alt={product.name}
                      fill
                      sizes="(max-width: 640px) 46vw, (max-width: 1280px) 45vw, 25vw"
                      unoptimized
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-gray-300">
                      <AppIcon name="package" size={40} />
                    </div>
                  )}
                  {product.stock === 0 && (
                    <span className="absolute inset-x-0 bottom-0 bg-gray-900/75 px-2 py-2 text-center text-xs font-semibold text-white">
                      Stok habis
                    </span>
                  )}
                </div>
                <div className="p-2.5 sm:p-3">
                  <p className="text-[10px] text-gray-400 sm:text-xs">
                    {product.ownerType === "MERCHANT" && product.ownerId
                      ? `Toko ${product.ownerId}`
                      : "PetHub"}
                  </p>
                  <h3 className="mt-1 line-clamp-2 min-h-10 text-xs font-semibold leading-5 text-gray-900 sm:text-sm">
                    {product.name}
                  </h3>
                  <p className="mt-2 text-sm font-semibold text-[#2F7D4A] sm:text-base">
                    {formatCurrency(product.price)}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-gray-100 bg-white p-8 text-center text-sm text-gray-500">
          Belum ada produk yang tersedia di katalog.
        </div>
      )}

      <Link
        href="/produk"
        className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 sm:hidden"
      >
        Lihat semua produk <AppIcon name="arrow-right" size={16} />
      </Link>
    </section>
  );
}
