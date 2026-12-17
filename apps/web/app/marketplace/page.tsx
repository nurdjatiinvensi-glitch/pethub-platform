"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import AppShell from "../components/layout/AppShell";
import AppIcon from "../components/ui/AppIcon";
import { useFeedCareMember } from "../feedcare/components/FeedCareMemberGate";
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
  const router = useRouter();
  const [categories, setCategories] = useState<MarketplaceCategory[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const { member, isLoading: isCheckingMember } = useFeedCareMember();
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
      router.push("/akun");
      return;
    }
    setAddingId(product.id);
    setNotice("");
    try {
      const variant = product.variants?.find((option) => option.stock > 0);
      if (product.variants?.length && !variant) {
        throw new Error("Varian produk sedang habis.");
      }
      await addCartItem(member.id, product.id, 1, variant?.id);
      setNotice(
        `${product.name}${variant ? ` (${variant.name})` : ""} berhasil ditambahkan ke keranjang.`,
      );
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
      <section className="relative mb-8 overflow-hidden rounded-[2rem] bg-gradient-to-r from-[#176638] via-[#2F8C52] to-[#65BF78] px-6 py-10 text-white sm:px-10 sm:py-14 lg:px-14">
        <div className="absolute -right-10 -top-20 h-72 w-72 rounded-full bg-white/10 sm:right-12 sm:top-[-8rem] sm:h-96 sm:w-96" />
        <div className="absolute bottom-[-7rem] right-1/4 h-56 w-56 rounded-full border-[28px] border-white/10" />
        <div className="relative z-10 max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold tracking-wide text-white/90">
            <AppIcon name="paw" size={15} />
            PET HUB MARKETPLACE
          </span>
          <h1 className="mt-5 text-3xl font-bold leading-tight sm:text-5xl">
            Semua kebutuhan sahabat berbulu, dalam satu tempat
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-white/85 sm:text-base">
            Temukan makanan, perlengkapan, dan kebutuhan terbaik dari PetHub
            serta toko pilihan untuk hewan kesayanganmu.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#catalog"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-5 text-sm font-bold text-[#216D3D] shadow-sm transition hover:bg-[#F0F9F2]"
            >
              Jelajahi katalog
              <AppIcon name="arrow-right" size={16} />
            </a>
            <Link
              href="/keranjang"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/40 px-4 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              <AppIcon name="shopping-cart" size={17} />
              Keranjang
            </Link>
          </div>
        </div>
        <div className="pointer-events-none absolute bottom-0 right-8 hidden h-64 w-64 items-center justify-center rounded-t-full bg-white/10 xl:flex xl:right-24 xl:h-80 xl:w-80">
          <div className="flex h-40 w-40 items-center justify-center rounded-[2.5rem] bg-white/90 text-[#2F7D4A] shadow-xl rotate-[-8deg] lg:h-52 lg:w-52">
            <AppIcon name="paw" size={112} strokeWidth={1.1} />
          </div>
          <span className="absolute right-2 top-10 rounded-2xl bg-white px-4 py-3 text-xs font-bold text-gray-700 shadow-lg lg:right-[-1.5rem]">
            Untuk mereka<br />yang tersayang
          </span>
        </div>
      </section>

      <div id="catalog" className="scroll-mt-24">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#2F7D4A]">
            Pilihan untuk peliharaanmu
          </p>
          <h2 className="mt-1 text-2xl font-bold text-gray-900 sm:text-3xl">
            Jelajahi katalog
          </h2>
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
                    <p className="mt-2 flex items-center gap-1 text-xs text-gray-600">
                      <span className="font-semibold text-amber-500">
                        ★
                      </span>
                      <span>
                        {product.averageRating == null
                          ? "Belum ada rating"
                          : product.averageRating.toFixed(1)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Intl.NumberFormat("id-ID", {
                          notation: "compact",
                          maximumFractionDigits: 1,
                        }).format(product.soldCount ?? 0)}{" "}
                        terjual
                      </span>
                    </p>
                  </div>
                </Link>
                <div className="px-3 pb-3">
                  <button
                    type="button"
                    disabled={
                      isCheckingMember || product.stock < 1 || Boolean(addingId)
                    }
                    onClick={() => void addToCart(product)}
                    className="min-h-10 w-full rounded-lg border border-[#2F7D4A]/30 text-xs font-semibold text-[#2F7D4A] hover:bg-[#EEF7F1] disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-50 disabled:text-gray-400"
                  >
                    {addingId === product.id
                      ? "Menambahkan..."
                      : isCheckingMember
                        ? "Memeriksa akun..."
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
      </div>
    </AppShell>
  );
}
