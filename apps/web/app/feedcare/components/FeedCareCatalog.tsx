"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { getApiBaseUrl } from "../../lib/api-url";
import { useFeedCareMember } from "./FeedCareMemberGate";

type FeedCareItem = {
  id: string;
  name: string;
  description: string;
  price: number | string;
  isActive: boolean;
  stock: number;
};

function formatRupiah(price: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(price);
}

export default function FeedCareCatalog() {
  const router = useRouter();
  const { member, isLoading: isAuthLoading, requestAuth } = useFeedCareMember();
  const [items, setItems] = useState<FeedCareItem[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    void fetch(`${getApiBaseUrl()}/catalog/items/feedcare`, {
      cache: "no-store",
    })
      .then(async (response) => response.ok ? await response.json() as FeedCareItem[] : null)
      .then((data) => {
        if (!cancelled) setItems(data?.filter((item) => item.isActive) ?? null);
      })
      .catch(() => {
        if (!cancelled) setItems(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <section id="katalog" className="scroll-mt-20 bg-white py-16">
      <div className="mx-auto max-w-7xl px-6">
        <div className="mb-10 text-center">
          <span className="text-sm font-bold uppercase tracking-wider text-orange-500">
            Produk FeedCare
          </span>

          <h2 className="mt-2 text-3xl font-extrabold text-[#064E36] md:text-4xl">
            Satu Kebaikan, Banyak Manfaat
          </h2>

          <p className="mx-auto mt-4 max-w-2xl text-gray-600">
            Pilih produk aktif milik PetHub. Produk toko tidak ditampilkan di katalog FeedCare.
          </p>
        </div>

        {isLoading ? (
          <p role="status" className="rounded-xl bg-gray-50 p-6 text-center text-gray-600">
            Memuat katalog FeedCare...
          </p>
        ) : items === null ? (
          <p role="status" className="rounded-xl bg-amber-50 p-6 text-center text-gray-700">
            Katalog belum dapat dimuat. Pastikan API dan database lokal aktif, lalu muat ulang halaman.
          </p>
        ) : items.length === 0 ? (
          <p className="rounded-xl bg-gray-50 p-6 text-center text-gray-600">
            Item FeedCare belum tersedia. Silakan coba kembali nanti.
          </p>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col rounded-2xl border border-gray-200 p-6 shadow-sm transition hover:-translate-y-1 hover:shadow-lg"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-green-50 text-2xl">
                  🍱
                </div>

                <h3 className="text-xl font-bold text-[#064E36]">
                  {item.name}
                </h3>

                <p className="mt-2 text-sm text-gray-600">{item.description}</p>

                <p className="mt-3 text-lg font-bold text-orange-600">
                  {formatRupiah(Number(item.price))}
                </p>

                <p className={`mt-2 text-sm font-semibold ${item.stock > 0 ? "text-green-700" : "text-red-600"}`}>
                  {item.stock > 0 ? `Stok tersedia: ${item.stock}` : "Out of Stock"}
                </p>

                {item.stock > 0 ? (
                  <button
                    type="button"
                    disabled={isAuthLoading}
                    onClick={() => {
                      if (member) {
                        router.push(
                          `/feedcare/checkout?itemId=${encodeURIComponent(item.id)}`,
                        );
                      } else {
                        requestAuth(item.id);
                      }
                    }}
                    className="mt-5 block min-h-11 w-full rounded-full bg-[#064E36] px-5 py-3 text-center text-sm font-bold text-white transition hover:bg-[#0A6446] disabled:cursor-wait disabled:opacity-70"
                  >
                    Pilih Item →
                  </button>
                ) : (
                  <span className="mt-5 block w-full cursor-not-allowed rounded-full bg-gray-200 px-5 py-3 text-center text-sm font-bold text-gray-500">
                    Stok habis
                  </span>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
