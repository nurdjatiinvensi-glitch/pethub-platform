"use client";

import AppShell from "../../../components/layout/AppShell";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import FeedCareMemberGate from "../../components/FeedCareMemberGate";
import {
  addFeedCareCartItem,
  useFeedCareCart,
} from "../../components/feedcare-cart";
import {
  formatRupiah,
  getFeedCareItems,
  type FeedCareItem,
} from "../../checkout/lib/feedcare-checkout";

export default function FeedCareProductPage() {
  const params = useParams<{ itemId: string }>();
  const cart = useFeedCareCart();
  const [items, setItems] = useState<FeedCareItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);
  const item = useMemo(
    () => items.find((product) => product.id === params.itemId),
    [items, params.itemId],
  );
  const quantityInCart =
    cart.lines.find((line) => line.itemId === item?.id)?.quantity ?? 0;
  const availableToAdd = Math.max(0, (item?.stock ?? 0) - quantityInCart);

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
              : "Detail produk FeedCare gagal dimuat.",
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

  function addToCart() {
    if (!item || quantity > availableToAdd) {
      setError("Jumlah melebihi stok yang masih tersedia.");
      return;
    }
    try {
      addFeedCareCartItem(item.id, quantity);
      setAdded(true);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Produk gagal ditambahkan ke keranjang.",
      );
    }
  }

  return (
    <AppShell>
      <FeedCareMemberGate>
        <main className="min-h-[65vh] bg-[#F8FAF9] px-5 py-10 sm:px-8">
          <div className="mx-auto max-w-5xl">
            <Link
              href="/feedcare"
              className="text-sm font-semibold text-[#2F7D4A] hover:underline"
            >
              ← Kembali ke katalog FeedCare
            </Link>
            {isLoading ? (
              <p role="status" className="mt-8 rounded-xl bg-white p-6 text-gray-600">
                Memuat detail produk...
              </p>
            ) : error && !item ? (
              <p role="alert" className="mt-8 rounded-xl bg-red-50 p-6 text-red-700">
                {error}
              </p>
            ) : !item ? (
              <p className="mt-8 rounded-xl bg-white p-6 text-gray-600">
                Produk FeedCare tidak ditemukan atau sudah tidak tersedia.
              </p>
            ) : (
              <section className="mt-6 grid gap-8 rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-9 md:grid-cols-[1fr_1.2fr]">
                <div className="flex min-h-64 items-center justify-center rounded-2xl bg-green-50 text-8xl">
                  🍱
                </div>
                <div>
                  <p className="text-sm font-bold uppercase tracking-wider text-orange-500">
                    Produk FeedCare
                  </p>
                  <h1 className="mt-2 text-3xl font-extrabold text-[#064E36]">
                    {item.name}
                  </h1>
                  <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-gray-600">
                    {item.description || "Produk kontribusi untuk program FeedCare."}
                  </p>
                  <p className="mt-6 text-2xl font-bold text-orange-600">
                    {formatRupiah(Number(item.price))}
                  </p>
                  <p className={`mt-2 text-sm font-semibold ${item.stock > 0 ? "text-green-700" : "text-red-600"}`}>
                    {item.stock > 0 ? `Stok tersedia: ${item.stock}` : "Stok habis"}
                  </p>
                  {quantityInCart > 0 && (
                    <p className="mt-1 text-sm text-gray-500">
                      Sudah ada {quantityInCart} di keranjang FeedCare.
                    </p>
                  )}

                  {availableToAdd > 0 && (
                    <>
                      <div className="mt-6 flex items-center gap-3">
                        <span className="text-sm font-semibold text-gray-700">Jumlah</span>
                        <div className="flex items-center rounded-lg border border-gray-300">
                          <button
                            type="button"
                            aria-label="Kurangi jumlah"
                            disabled={quantity <= 1}
                            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
                            className="h-10 w-10 text-lg disabled:text-gray-300"
                          >
                            −
                          </button>
                          <span className="min-w-10 text-center font-semibold">{quantity}</span>
                          <button
                            type="button"
                            aria-label="Tambah jumlah"
                            disabled={quantity >= availableToAdd}
                            onClick={() => setQuantity((value) => Math.min(availableToAdd, value + 1))}
                            className="h-10 w-10 text-lg disabled:text-gray-300"
                          >
                            +
                          </button>
                        </div>
                      </div>
                      <p className="mt-3 text-sm text-gray-600">
                        Subtotal: <strong>{formatRupiah(Number(item.price) * quantity)}</strong>
                      </p>
                      <button
                        type="button"
                        onClick={addToCart}
                        className="mt-5 min-h-12 w-full rounded-full bg-[#064E36] px-5 py-3 text-sm font-bold text-white hover:bg-[#0A6446]"
                      >
                        Tambahkan ke Keranjang FeedCare
                      </button>
                    </>
                  )}
                  {added && (
                    <div role="status" className="mt-4 rounded-lg bg-green-50 p-4 text-sm text-green-800">
                      Produk sudah ditambahkan ke keranjang FeedCare.
                      <Link href="/feedcare/keranjang" className="ml-1 font-bold underline">
                        Lihat keranjang
                      </Link>
                    </div>
                  )}
                  {error && item && (
                    <p role="alert" className="mt-4 text-sm text-red-700">{error}</p>
                  )}
                </div>
              </section>
            )}
          </div>
        </main>
      </FeedCareMemberGate>
    </AppShell>
  );
}
