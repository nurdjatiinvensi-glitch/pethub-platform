"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

import AppIcon from "../components/ui/AppIcon";
import {
  formatCurrency,
  getCatalogProducts,
  getItemImageUrl,
  type CatalogProduct,
} from "../keranjang/lib/cart-client";

export default function ProductsPage() {
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    getCatalogProducts()
      .then((result) => {
        if (active) setProducts(result);
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Katalog produk belum dapat dimuat.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredProducts = useMemo(() => {
    const query = search.trim().toLocaleLowerCase();
    return products.filter(
      (product) =>
        !query ||
        product.name.toLocaleLowerCase().includes(query) ||
        product.description?.toLocaleLowerCase().includes(query),
    );
  }, [products, search]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 pb-24 sm:px-6">
      <div className="mb-7">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#2F7D4A]">
          Katalog PetHub
        </p>
        <h1 className="mt-1 text-3xl font-bold text-gray-900">Produk</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600">
          Jelajahi produk dari berbagai layanan PetHub. Katalog ini terpisah
          dari alur belanja personal di Marketplace.
        </p>
      </div>

      <label className="mb-6 flex min-h-12 items-center gap-3 rounded-xl border border-gray-200 bg-white px-4 focus-within:border-[#2F7D4A]">
        <AppIcon name="search" size={18} />
        <span className="sr-only">Cari produk</span>
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Cari nama atau deskripsi produk..."
          className="w-full bg-transparent text-sm outline-none"
        />
      </label>

      {error && (
        <p
          role="alert"
          className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </p>
      )}
      {loading ? (
        <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center text-sm text-gray-500">
          Memuat katalog produk...
        </div>
      ) : filteredProducts.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {filteredProducts.map((product) => {
            const image = getItemImageUrl(product.imageUrl);
            return (
              <article
                key={product.id}
                className="overflow-hidden rounded-2xl border border-gray-100 bg-white"
              >
                <div className="relative aspect-square bg-gray-50">
                  {image ? (
                    <Image
                      src={image}
                      alt={product.name}
                      fill
                      sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 20vw"
                      unoptimized
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center text-gray-300">
                      <AppIcon name="package" size={40} />
                    </div>
                  )}
                </div>
                <div className="p-3">
                  <p className="truncate text-[11px] text-gray-400">
                    {product.ownerType === "PETHUB"
                      ? "PetHub"
                      : `Toko ${product.ownerId ?? ""}`}
                  </p>
                  <h2 className="mt-1 line-clamp-2 min-h-10 text-sm font-semibold text-gray-900">
                    {product.name}
                  </h2>
                  <p className="mt-2 font-bold text-[#2F7D4A]">
                    {formatCurrency(product.price)}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center text-sm text-gray-500">
          Tidak ada produk yang cocok dengan pencarian.
        </div>
      )}
    </div>
  );
}
