"use client";

import AppShell from "../../components/layout/AppShell";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { useFeedCareCart, removeFeedCareCartItem, updateFeedCareCartQuantity } from "../components/feedcare-cart";
import {
  formatRupiah,
  getFeedCareItems,
  type FeedCareItem,
} from "../checkout/lib/feedcare-checkout";

export default function FeedCareCartPage() {
  const cart = useFeedCareCart();
  const [items, setItems] = useState<FeedCareItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    getFeedCareItems()
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Produk di keranjang gagal dimuat.",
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

  const lines = useMemo(
    () =>
      cart.lines.map((line) => ({
        ...line,
        item: items.find((item) => item.id === line.itemId) ?? null,
      })),
    [cart.lines, items],
  );
  const total = lines.reduce(
    (sum, line) => sum + (line.item ? Number(line.item.price) * line.quantity : 0),
    0,
  );
  const hasInvalidStock = lines.some(
    (line) => !line.item || line.quantity > line.item.stock,
  );

  function updateQuantity(itemId: string, quantity: number) {
    try {
      updateFeedCareCartQuantity(itemId, quantity);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Jumlah gagal diperbarui.");
    }
  }

  function removeItem(itemId: string) {
    try {
      removeFeedCareCartItem(itemId);
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Produk gagal dihapus.");
    }
  }

  return (
    <AppShell>
      <main className="min-h-[65vh] bg-[#F8FAF9] px-5 py-10 sm:px-8">
        <div className="mx-auto max-w-5xl">
          <Link href="/feedcare" className="text-sm font-semibold text-[#2F7D4A] hover:underline">
            ← Kembali ke FeedCare
          </Link>
          <h1 className="mt-5 text-3xl font-extrabold text-[#064E36]">
            Keranjang FeedCare
          </h1>
          <p className="mt-2 text-sm text-gray-600">
            Keranjang ini terpisah dari keranjang Marketplace.
          </p>

          {(error || cart.error) && (
            <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-700">
              {error || cart.error}
            </p>
          )}

          {isLoading || !cart.ready ? (
            <p role="status" className="mt-6 rounded-xl bg-white p-6 text-gray-600">
              Memuat keranjang...
            </p>
          ) : cart.lines.length === 0 ? (
            <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-8 text-center">
              <p className="text-gray-600">Keranjang FeedCare masih kosong.</p>
              <Link href="/feedcare#katalog" className="mt-5 inline-flex rounded-full bg-[#064E36] px-6 py-3 text-sm font-bold text-white">
                Jelajahi produk
              </Link>
            </section>
          ) : (
            <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
              <section className="space-y-4">
                {lines.map(({ itemId, quantity, item }) => (
                  <article key={itemId} className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
                    {!item ? (
                      <div className="flex items-center justify-between gap-4">
                        <p className="text-sm text-red-700">Produk sudah tidak tersedia.</p>
                        <button type="button" onClick={() => removeItem(itemId)} className="text-sm font-semibold text-red-700 underline">
                          Hapus
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center justify-between gap-5">
                        <div className="min-w-0 flex-1">
                          <h2 className="text-lg font-bold text-[#064E36]">{item.name}</h2>
                          <p className="mt-1 text-sm text-gray-500">{formatRupiah(Number(item.price))} / item</p>
                          <p className="mt-2 font-semibold text-gray-800">
                            Subtotal: {formatRupiah(Number(item.price) * quantity)}
                          </p>
                          {quantity > item.stock && (
                            <p role="alert" className="mt-2 text-sm text-red-700">
                              Stok tersisa {item.stock}; kurangi jumlah sebelum checkout.
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-4">
                          <div className="flex items-center rounded-lg border border-gray-300">
                            <button
                              type="button"
                              aria-label={`Kurangi jumlah ${item.name}`}
                              disabled={quantity <= 1}
                              onClick={() => updateQuantity(itemId, quantity - 1)}
                              className="h-10 w-10 text-lg disabled:text-gray-300"
                            >
                              −
                            </button>
                            <span className="min-w-10 text-center font-semibold">{quantity}</span>
                            <button
                              type="button"
                              aria-label={`Tambah jumlah ${item.name}`}
                              disabled={quantity >= item.stock}
                              onClick={() => updateQuantity(itemId, quantity + 1)}
                              className="h-10 w-10 text-lg disabled:text-gray-300"
                            >
                              +
                            </button>
                          </div>
                          <button type="button" onClick={() => removeItem(itemId)} className="text-sm font-semibold text-red-700 underline">
                            Hapus
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </section>

              <aside className="h-fit rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
                <h2 className="text-lg font-bold text-gray-900">Ringkasan</h2>
                <div className="mt-4 flex justify-between gap-4 text-sm text-gray-600">
                  <span>Total item</span>
                  <span>{cart.lines.reduce((sum, line) => sum + line.quantity, 0)}</span>
                </div>
                <div className="mt-4 flex justify-between gap-4 border-t border-gray-100 pt-4">
                  <span className="font-semibold text-gray-900">Total</span>
                  <span className="font-bold text-[#2F7D4A]">{formatRupiah(total)}</span>
                </div>
                <Link
                  aria-disabled={hasInvalidStock || lines.length === 0}
                  href={hasInvalidStock || lines.length === 0 ? "/feedcare/keranjang" : "/feedcare/checkout?cart=1"}
                  onClick={(event) => {
                    if (hasInvalidStock || lines.length === 0) event.preventDefault();
                  }}
                  className={`mt-6 block rounded-xl px-5 py-3 text-center text-sm font-bold text-white ${
                    hasInvalidStock || lines.length === 0
                      ? "cursor-not-allowed bg-gray-300"
                      : "bg-[#2F7D4A] hover:bg-[#276A3F]"
                  }`}
                >
                  Lanjut ke Checkout
                </Link>
              </aside>
            </div>
          )}
        </div>
      </main>
    </AppShell>
  );
}
