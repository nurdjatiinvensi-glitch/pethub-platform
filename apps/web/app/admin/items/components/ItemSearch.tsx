"use client";

import { Fragment, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import ItemActions from "./ItemActions";

type Item = {
  id: string;
  itemCode: string;
  name: string;
  itemType: string;
  categoryName: string;
  ownerType: string;
  ownerId: string | null;
  price: number;
  stock: number;
  isActive: boolean;
};

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3002"
).replace(/\/$/, "");

function formatRupiah(price: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(price);
}

export default function ItemSearch({ items }: { items: Item[] }) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [restockItemId, setRestockItemId] = useState("");
  const [quantityToAdd, setQuantityToAdd] = useState("");
  const [savingItemId, setSavingItemId] = useState("");
  const [stockMessage, setStockMessage] = useState("");
  const [stockError, setStockError] = useState("");

  const filteredItems = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    if (!keyword) return items;

    return items.filter((item) =>
      [item.name, item.categoryName, item.ownerType, item.ownerId ?? ""].some(
        (value) => value.toLowerCase().includes(keyword),
      ),
    );
  }, [items, search]);

  async function addStock(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const item = items.find((current) => current.id === restockItemId);
    const quantity = Number(quantityToAdd);

    if (!item || item.itemType !== "PRODUCT") return;
    if (!Number.isSafeInteger(quantity) || quantity <= 0) {
      setStockError(
        "Jumlah tambahan harus berupa bilangan bulat lebih dari nol.",
      );
      return;
    }

    setSavingItemId(item.id);
    setStockError("");
    setStockMessage("");

    try {
      const response = await fetch(
        `${API_URL}/catalog/items/${encodeURIComponent(item.id)}/stock/restock`,
        {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantityToAdd: quantity }),
        },
      );
      const body = (await response.json().catch(() => null)) as {
        message?: string;
        stock?: number;
      } | null;

      if (!response.ok) {
        throw new Error(body?.message ?? "Perubahan stok gagal disimpan.");
      }
      if (typeof body?.stock !== "number") {
        throw new Error("Respons stok dari server tidak valid.");
      }
      const updatedStock = body.stock;

      setQuantityToAdd("");
      setStockMessage(
        `Stok ${item.name} bertambah ${quantity}. Jumlah sekarang: ${updatedStock}.`,
      );
      router.refresh();
    } catch (cause) {
      setStockError(
        cause instanceof Error
          ? cause.message
          : "Perubahan stok gagal disimpan.",
      );
    } finally {
      setSavingItemId("");
    }
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
      <div className="flex flex-col justify-between gap-3 border-b border-gray-100 p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-semibold text-gray-900">Item List</h2>
          <p className="mt-1 text-xs text-gray-500">
            Showing {filteredItems.length} of {items.length} items
          </p>
        </div>

        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search item..."
          className="w-full rounded-xl border border-gray-300 px-4 py-2.5 text-sm outline-none focus:border-green-600 sm:max-w-xs"
        />
      </div>

      {stockMessage && (
        <p
          role="status"
          className="mx-5 mb-4 rounded-lg bg-green-50 p-3 text-sm text-green-800"
        >
          {stockMessage}
        </p>
      )}
      {stockError && (
        <p
          role="alert"
          className="mx-5 mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700"
        >
          {stockError}
        </p>
      )}

      {filteredItems.length === 0 ? (
        <div className="px-6 py-16 text-center">
          <p className="font-semibold text-gray-800">
            {items.length === 0 ? "Belum ada item" : "Item tidak ditemukan"}
          </p>
          <p className="mt-2 text-sm text-gray-500">
            {items.length === 0
              ? "Data item belum tersedia."
              : "Coba gunakan kata kunci pencarian lain."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-5 py-4 font-semibold">Item Name</th>
                <th className="px-5 py-4 font-semibold">Category</th>
                <th className="px-5 py-4 font-semibold">Owner</th>
                <th className="px-5 py-4 text-right font-semibold">Price</th>
                <th className="px-5 py-4 text-center font-semibold">Stock</th>
                <th className="px-5 py-4 text-center font-semibold">Status</th>
                <th className="px-5 py-4 text-center font-semibold">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {filteredItems.map((item) => (
                <Fragment key={item.id}>
                  <tr className="transition hover:bg-gray-50">
                    <td className="min-w-48 px-5 py-4 font-semibold text-gray-900">
                      {item.name}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      {item.categoryName}
                    </td>

                    <td className="px-5 py-4 text-gray-600">
                      <p className="font-medium text-gray-800">
                        {item.ownerType}
                      </p>
                      {item.ownerId && (
                        <p className="mt-1 max-w-32 truncate text-xs text-gray-400">
                          {item.ownerId}
                        </p>
                      )}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-right font-medium text-gray-800">
                      {formatRupiah(item.price)}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-center">
                      {item.itemType === "PRODUCT" ? (
                        <span
                          className={
                            item.stock > 0
                              ? "font-medium text-green-700"
                              : "font-medium text-red-600"
                          }
                        >
                          {item.stock}
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>

                    <td className="px-5 py-4 text-center">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${
                          item.isActive
                            ? "bg-green-50 text-green-700"
                            : "bg-gray-100 text-gray-500"
                        }`}
                      >
                        {item.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="px-5 py-4 text-center">
                      <div className="flex items-center justify-center gap-2">
                        {item.itemType === "PRODUCT" && (
                          <button
                            type="button"
                            aria-expanded={restockItemId === item.id}
                            onClick={() => {
                              setRestockItemId((current) =>
                                current === item.id ? "" : item.id,
                              );
                              setQuantityToAdd("");
                              setStockError("");
                              setStockMessage("");
                            }}
                            className="rounded-lg border border-[#2F7D4A] px-3 py-2 text-xs font-semibold text-[#2F7D4A] hover:bg-[#EEF7F1]"
                          >
                            {restockItemId === item.id
                              ? "Tutup stok"
                              : "Tambah stok"}
                          </button>
                        )}
                        <ItemActions
                          itemId={item.id}
                          isActive={item.isActive}
                        />
                      </div>
                    </td>
                  </tr>
                  {restockItemId === item.id && item.itemType === "PRODUCT" && (
                    <tr>
                      <td colSpan={7} className="bg-[#F8FBF9] px-5 py-4">
                        <form
                          onSubmit={addStock}
                          className="flex flex-col gap-3 sm:flex-row sm:items-end"
                        >
                          <div>
                            <label
                              htmlFor={`quantity-to-add-${item.id}`}
                              className="mb-1.5 block text-sm font-medium text-gray-800"
                            >
                              Tambah stok untuk {item.name} (saat ini:{" "}
                              {item.stock})
                            </label>
                            <input
                              id={`quantity-to-add-${item.id}`}
                              type="number"
                              min="1"
                              step="1"
                              required
                              value={quantityToAdd}
                              onChange={(event) =>
                                setQuantityToAdd(event.target.value)
                              }
                              placeholder="Contoh: 10"
                              className="min-h-11 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 sm:w-48"
                            />
                          </div>
                          <button
                            type="submit"
                            disabled={savingItemId === item.id}
                            className="min-h-11 rounded-lg bg-[#2F7D4A] px-5 py-2 font-semibold text-white hover:bg-[#276A3F] disabled:opacity-60"
                          >
                            {savingItemId === item.id
                              ? "Menambahkan..."
                              : "Simpan stok"}
                          </button>
                        </form>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
