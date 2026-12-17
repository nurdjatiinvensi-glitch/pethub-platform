"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { useFeedCareMember } from "../../feedcare/components/FeedCareMemberGate";
import AppIcon from "../../components/ui/AppIcon";
import {
  formatCurrency,
  getCart,
  getItemImageUrl,
  removeCartItem,
  selectAllCartItems,
  updateCartItem,
  type CartItemView,
  type CartView,
} from "../lib/cart-client";

export default function CartPage() {
  const router = useRouter();
  const { member, isLoading: isCheckingMember } = useFeedCareMember();
  const [cart, setCart] = useState<CartView | null>(null);
  const [loadedForMemberId, setLoadedForMemberId] = useState("");
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!member) return;
    let cancelled = false;
    getCart(member.id)
      .then((result) => {
        if (!cancelled) {
          setCart(result);
          setLoadedForMemberId(member.id);
        }
      })
      .catch((cause) => {
        if (!cancelled) {
          setError(
            cause instanceof Error ? cause.message : "Keranjang gagal dimuat.",
          );
          setLoadedForMemberId(member.id);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [member]);

  const loading = Boolean(member && loadedForMemberId !== member.id);
  const checkoutItemIds = (cart?.items ?? [])
    .filter((line) => line.isSelected && line.isAvailable)
    .map((line) => line.id);

  const groups = useMemo(() => {
    const result = new Map<string, CartItemView[]>();
    for (const line of cart?.items ?? []) {
      const seller =
        line.item.ownerType === "MERCHANT"
          ? `Toko ${line.item.ownerId ?? ""}`
          : "PetHub";
      result.set(seller, [...(result.get(seller) ?? []), line]);
    }
    return [...result.entries()];
  }, [cart]);

  async function perform(action: () => Promise<CartView>, id = "cart") {
    if (!member || busyId) return;
    setBusyId(id);
    setError("");
    try {
      const updated = await action();
      setCart(updated);
      window.dispatchEvent(new Event("pethub-cart-change"));
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Keranjang gagal diperbarui.",
      );
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-8 pb-24 sm:px-6">
      <button
        type="button"
        onClick={() => router.back()}
        className="mb-5 inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-semibold text-[#2F7D4A] hover:text-[#276A3F]"
      >
        <AppIcon name="chevron-left" size={18} />
        Kembali
      </button>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#2F7D4A]">MARKETPLACE</p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">Keranjang</h1>
        </div>
        <Link
          href="/marketplace"
          className="text-sm font-semibold text-[#2F7D4A] hover:underline"
        >
          Lanjut belanja
        </Link>
      </div>

      {member && error && (
        <p
          role="alert"
          className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {isCheckingMember ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
          Memeriksa akun PetHub...
        </div>
      ) : !member ? (
        <section className="rounded-2xl border border-gray-200 bg-white px-6 py-12 text-center">
          <AppIcon
            name="shopping-cart"
            size={40}
            className="mx-auto text-gray-400"
          />
          <h2 className="mt-4 text-lg font-semibold">
            Masuk ke akun PetHub untuk melihat keranjang
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-600">
            Gunakan satu akun PetHub untuk menyimpan produk di keranjang dan
            mengakses fitur lainnya.
          </p>
          <Link
            href="/akun"
            className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#2F7D4A] px-5 font-semibold text-white"
          >
            Masuk atau daftar
          </Link>
        </section>
      ) : loading ? (
        <div className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-500">
          Memuat keranjang...
        </div>
      ) : !cart?.items.length ? (
        <section className="rounded-2xl border border-gray-200 bg-white px-6 py-12 text-center">
          <AppIcon
            name="shopping-cart"
            size={40}
            className="mx-auto text-gray-400"
          />
          <h2 className="mt-4 text-lg font-semibold">Keranjang masih kosong</h2>
          <p className="mt-2 text-sm text-gray-600">
            Tambahkan produk dari katalog untuk mulai berbelanja.
          </p>
          <Link
            href="/marketplace"
            className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[#2F7D4A] px-5 font-semibold text-white"
          >
            Cari produk
          </Link>
        </section>
      ) : (
        <>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="space-y-4">
              <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-5 py-4">
                <input
                  type="checkbox"
                  aria-label="Pilih semua produk"
                  checked={cart.items.every((line) => line.isSelected)}
                  onChange={(event) =>
                    void perform(() =>
                      selectAllCartItems(member.id, event.target.checked),
                    )
                  }
                  className="h-4 w-4 accent-[#2F7D4A]"
                />
                <span className="text-sm font-semibold text-gray-800">
                  Pilih semua ({cart.itemCount})
                </span>
              </div>

              {groups.map(([seller, lines]) => (
                <section
                  key={seller}
                  className="overflow-hidden rounded-xl border border-gray-200 bg-white"
                >
                  <div className="border-b border-gray-100 px-5 py-4 text-sm font-semibold text-gray-900">
                    {seller}
                  </div>
                  <div className="divide-y divide-gray-100">
                    {lines.map((line) => (
                      <CartLine
                        key={line.id}
                        line={line}
                        busy={Boolean(busyId)}
                        onUpdate={(patch) =>
                          void perform(
                            () => updateCartItem(member.id, line.id, patch),
                            line.id,
                          )
                        }
                        onRemove={() =>
                          void perform(
                            () => removeCartItem(member.id, line.id),
                            line.id,
                          )
                        }
                      />
                    ))}
                  </div>
                </section>
              ))}
            </section>

            <aside className="rounded-xl border border-gray-200 bg-white p-5 lg:sticky lg:top-5">
              <h2 className="text-lg font-bold text-gray-900">
                Ringkasan belanja
              </h2>
              <div className="mt-5 flex items-center justify-between gap-3 border-b border-gray-100 pb-4 text-sm">
                <span className="text-gray-600">Total produk dipilih</span>
                <span className="font-semibold text-gray-900">
                  {cart.selectedItemCount} barang
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between gap-3">
                <span className="text-sm text-gray-600">Subtotal</span>
                <span className="text-lg font-bold text-[#2F7D4A]">
                  {formatCurrency(cart.selectedSubtotal)}
                </span>
              </div>
              <button
                type="button"
                disabled={!checkoutItemIds.length || Boolean(busyId)}
                onClick={() => {
                  const params = new URLSearchParams();
                  checkoutItemIds.forEach((id) =>
                    params.append("cartItemId", id),
                  );
                  router.push(`/marketplace/checkout?${params.toString()}`);
                }}
                className="mt-5 min-h-12 w-full rounded-xl bg-[#2F7D4A] px-4 font-semibold text-white hover:bg-[#276A3F] disabled:cursor-not-allowed disabled:bg-gray-300"
              >
                Lanjut ke checkout
              </button>
              <p className="mt-3 text-xs leading-5 text-gray-500">
                Item terpilih yang tersedia akan diperiksa kembali stoknya
                saat pesanan dibuat.
              </p>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}

function CartLine({
  line,
  busy,
  onUpdate,
  onRemove,
}: {
  line: CartItemView;
  busy: boolean;
  onUpdate: (patch: { quantity?: number; isSelected?: boolean }) => void;
  onRemove: () => void;
}) {
  const imageUrl = getItemImageUrl(line.item.imageUrl);
  return (
    <article className="grid gap-4 p-4 sm:grid-cols-[auto_88px_minmax(0,1fr)_auto] sm:items-center sm:p-5">
      <input
        type="checkbox"
        aria-label={`Pilih ${line.item.name}`}
        checked={line.isSelected}
        disabled={busy || !line.isAvailable}
        onChange={(event) => onUpdate({ isSelected: event.target.checked })}
        className="h-4 w-4 accent-[#2F7D4A]"
      />
      <div className="relative aspect-square w-[88px] overflow-hidden rounded-lg bg-gray-100">
        {imageUrl ? (
          <Image
            src={imageUrl}
            alt={line.item.name}
            fill
            sizes="88px"
            unoptimized
            className="object-cover"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-gray-400">
            Tanpa gambar
          </div>
        )}
      </div>
      <div className="min-w-0">
        <h3 className="line-clamp-2 text-sm font-semibold leading-5 text-gray-900">
          {line.item.name}
        </h3>
        {line.item.variantName && (
          <p className="mt-1 text-xs text-gray-500">
            Varian: {line.item.variantName}
          </p>
        )}
        <p className="mt-1 text-xs text-gray-500">
          Harga satuan: {formatCurrency(line.item.price)}
        </p>
        {!line.isAvailable && (
          <p className="mt-1 text-xs font-medium text-red-700">
            {line.availabilityMessage}
          </p>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={onRemove}
          className="mt-2 text-xs font-medium text-gray-500 hover:text-red-700 disabled:opacity-50"
        >
          Hapus
        </button>
      </div>
      <div className="flex items-center justify-between gap-4 sm:flex-col sm:items-end">
        <div className="flex items-center rounded-lg border border-gray-200">
          <button
            type="button"
            aria-label="Kurangi jumlah"
            disabled={busy || line.quantity <= 1}
            onClick={() => onUpdate({ quantity: line.quantity - 1 })}
            className="px-3 py-1.5 text-gray-600 disabled:opacity-40"
          >
            −
          </button>
          <span className="min-w-8 text-center text-sm">{line.quantity}</span>
          <button
            type="button"
            aria-label="Tambah jumlah"
            disabled={busy || line.quantity >= line.item.stock}
            onClick={() => onUpdate({ quantity: line.quantity + 1 })}
            className="px-3 py-1.5 text-gray-600 disabled:opacity-40"
          >
            +
          </button>
        </div>
        <span className="text-sm font-bold text-gray-900">
          {formatCurrency(line.lineTotal)}
        </span>
      </div>
    </article>
  );
}
