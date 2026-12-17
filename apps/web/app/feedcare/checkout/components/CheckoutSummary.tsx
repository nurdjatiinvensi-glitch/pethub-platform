import type { FeedCareItem } from "../lib/feedcare-checkout";
import { formatRupiah } from "../lib/feedcare-checkout";

type Props = {
  selectedItems: { itemId: string; quantity: number; item: FeedCareItem | null }[];
  canSubmit: boolean;
  isSubmitting: boolean;
};

export default function CheckoutSummary({
  selectedItems,
  canSubmit,
  isSubmitting,
}: Props) {
  const total = selectedItems.reduce(
    (sum, line) => sum + Number(line.item?.price ?? 0) * line.quantity,
    0,
  );

  return (
    <aside className="h-fit rounded-2xl border border-gray-200 bg-white p-5 sm:p-6 lg:sticky lg:top-6">
      <h2 className="text-lg font-bold text-gray-900">Ringkasan Pesanan</h2>

      <div className="mt-5 space-y-3">
        {selectedItems.map(({ itemId, item, quantity }) => (
          <div key={itemId} className="rounded-xl bg-[#F4F8F5] p-4">
            <h3 className="font-bold text-[#245F3B]">
              {item?.name ?? "Produk tidak tersedia"}
            </h3>
            <div className="mt-2 flex justify-between gap-3 text-sm">
              <span className="text-gray-500">
                {formatRupiah(Number(item?.price ?? 0))} × {quantity}
              </span>
              <span className="font-medium text-gray-800">
                {formatRupiah(Number(item?.price ?? 0) * quantity)}
              </span>
            </div>
          </div>
        ))}
        <div className="border-t border-dashed border-gray-200 pt-4">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold text-gray-900">Total</span>
            <span className="text-xl font-bold text-[#2F7D4A]">
              {formatRupiah(total)}
            </span>
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={!canSubmit || isSubmitting}
        className="mt-6 min-h-12 w-full rounded-xl bg-[#2F7D4A] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#276A3F] disabled:cursor-not-allowed disabled:opacity-60"
      >
        Buat Pesanan &amp; Lanjutkan Pembayaran
      </button>
      <p className="mt-3 text-center text-xs leading-5 text-gray-400">
        Pesanan akan dibuat melalui sistem FeedCare.
      </p>

      <p className="mt-3 text-center text-xs leading-5 text-gray-400">
        Mode demo. Belum ada pesanan atau pembayaran nyata yang dibuat.
      </p>

      <div className="mt-5 border-t border-gray-100 pt-4">
        <p className="text-xs leading-5 text-gray-500">
          Dengan melanjutkan, kamu menyatakan bahwa informasi yang dimasukkan
          sesuai dengan data yang ingin digunakan untuk simulasi checkout.
        </p>
      </div>
    </aside>
  );
}
