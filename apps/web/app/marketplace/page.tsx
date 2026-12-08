"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";

import AppShell from "../components/layout/AppShell";
import AppIcon from "../components/ui/AppIcon";
import {
  getFeedCareMemberSnapshot,
  parseFeedCareMember,
  subscribeToFeedCareMember,
} from "../feedcare/components/FeedCareMemberGate";
import {
  addCartItem,
  formatCurrency,
  getItemImageUrl,
  getMarketplaceCategories,
  getMarketplaceProducts,
  type CatalogProduct,
  type MarketplaceCategory,
} from "../keranjang/lib/cart-client";

export default function MarketplacePage() {
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const memberSnapshot = useSyncExternalStore(
    subscribeToFeedCareMember,
    getFeedCareMemberSnapshot,
    () => null,
  );
  const member = parseFeedCareMember(memberSnapshot);
  const [categoryId, setCategoryId] = useState("");
  const [subcategoryId, setSubcategoryId] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [loadedProductsKey, setLoadedProductsKey] = useState("");
  const [addingId, setAddingId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const subcategories = useMemo(
    () =>
      categories.find((category) => category.id === categoryId)
        ?.subcategories ?? [],
    [categories, categoryId],
  );
  const productsKey = `${categoryId}|${subcategoryId}|${search}`;
  const loading = loadedProductsKey !== productsKey;

  useEffect(() => {
    let active = true;
    getMarketplaceCategories()
      .then((result) => {
        if (active) setCategories(result);
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : "Kategori marketplace gagal dimuat.",
          );
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getMarketplaceProducts({ categoryId, subcategoryId, search })
      .then((result) => {
        if (active) {
          setProducts(result);
          setError("");
          setLoadedProductsKey(productsKey);
        }
      })
      .catch((cause) => {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Produk marketplace gagal dimuat.",
          );
          setLoadedProductsKey(productsKey);
        }
      });
    return () => {
      active = false;
    };
  }, [categoryId, subcategoryId, search, productsKey]);

  async function addToCart(product: CatalogProduct) {
    if (!member) {
      setNotice("Masuk ke akun member untuk menambahkan produk ke keranjang.");
      return;
    }
    setAddingId(product.id);
    setNotice("");
    try {
      await addCartItem(member.id, product.id);
      setNotice(`${product.name} berhasil ditambahkan ke keranjang.`);
      window.dispatchEvent(new Event("pethub-cart-change"));
    } catch (cause) {
      setNotice(
        cause instanceof Error ? cause.message : "Produk gagal ditambahkan.",
      );
    } finally {
      setAddingId("");
    }
  }

  return (
    <AppShell>
      <div className="mx-auto w-full max-w-7xl px-4 py-8 pb-24 sm:px-6">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#2F7D4A]">
            Belanja kebutuhan hewan
          </p>
          <h1 className="mt-1 text-3xl font-bold text-gray-900">Marketplace</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600">
            Temukan produk dari PetHub dan berbagai toko dalam satu katalog.
          </p>
        </div>
        <Link
          href="/keranjang"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold text-gray-700 hover:border-[#2F7D4A] hover:text-[#2F7D4A]"
        >
          <AppIcon name="shopping-cart" size={17} />
          Buka keranjang
        </Link>
      </div>

      <form
        className="mb-6 grid gap-3 rounded-2xl border border-gray-100 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_200px_200px_auto]"
        onSubmit={(event) => {
          event.preventDefault();
          setError("");
          setSearch(searchInput.trim());
        }}
      >
        <label className="sr-only" htmlFor="marketplace-search">
          Cari produk
        </label>
        <input
          id="marketplace-search"
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Cari nama produk..."
          className="min-h-11 rounded-xl border border-gray-200 px-3 text-sm outline-none focus:border-[#2F7D4A]"
        />
        <label className="sr-only" htmlFor="marketplace-category">
          Kategori
        </label>
        <select
          id="marketplace-category"
          value={categoryId}
          onChange={(event) => {
            setError("");
            setCategoryId(event.target.value);
            setSubcategoryId("");
          }}
          className="min-h-11 rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-[#2F7D4A]"
        >
          <option value="">Semua kategori</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="marketplace-subcategory">
          Subkategori
        </label>
        <select
          id="marketplace-subcategory"
          value={subcategoryId}
          disabled={!categoryId}
          onChange={(event) => setSubcategoryId(event.target.value)}
          className="min-h-11 rounded-xl border border-gray-200 bg-white px-3 text-sm outline-none focus:border-[#2F7D4A] disabled:bg-gray-50 disabled:text-gray-400"
        >
          <option value="">Semua subkategori</option>
          {subcategories.map((subcategory) => (
            <option key={subcategory.id} value={subcategory.id}>
              {subcategory.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="min-h-11 rounded-xl bg-[#2F7D4A] px-5 text-sm font-semibold text-white hover:bg-[#276A3F]"
        >
          Cari
        </button>
      </form>

      {notice && (
        <p
          role="status"
          className="mb-4 rounded-xl bg-[#EEF7F1] px-4 py-3 text-sm text-[#276A3F]"
        >
          {notice}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {loading ? (
        <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center text-sm text-gray-500">
          Memuat katalog marketplace...
        </div>
      ) : products.length ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
          {products.map((product) => {
            const image = getItemImageUrl(product.imageUrl);
            return (
              <article
                key={product.id}
                className="overflow-hidden rounded-2xl border border-gray-100 bg-white"
              >
                <Link
                  href={`/marketplace/products/${encodeURIComponent(product.id)}`}
                  className="group block"
                >
                  <div className="relative aspect-square bg-gray-50">
                    {image ? (
                      <Image
                        src={image}
                        alt={product.name}
                        fill
                        sizes="(max-width: 640px) 46vw, (max-width: 1024px) 30vw, 20vw"
                        unoptimized
                        className="object-cover transition-transform group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-gray-300">
                        <AppIcon name="package" size={40} />
                      </div>
                    )}
                    {product.stock < 1 && (
                      <span className="absolute inset-x-0 bottom-0 bg-gray-900/75 px-2 py-2 text-center text-xs font-semibold text-white">
                        Stok habis
                      </span>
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
                </Link>
                <div className="px-3 pb-3">
                  <button
                    type="button"
                    disabled={product.stock < 1 || Boolean(addingId)}
                    onClick={() => void addToCart(product)}
                    className="min-h-10 w-full rounded-lg border border-[#2F7D4A]/30 text-xs font-semibold text-[#2F7D4A] hover:bg-[#EEF7F1] disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-50 disabled:text-gray-400"
                  >
                    {addingId === product.id
                      ? "Menambahkan..."
                      : product.stock < 1
                        ? "Stok habis"
                        : "Tambah ke keranjang"}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center">
          <p className="font-semibold text-gray-800">Produk belum ditemukan</p>
          <p className="mt-2 text-sm text-gray-500">
            Coba ubah kata pencarian atau pilih kategori lain.
          </p>
        </div>
      )}
      </div>
    </AppShell>
  );
}
