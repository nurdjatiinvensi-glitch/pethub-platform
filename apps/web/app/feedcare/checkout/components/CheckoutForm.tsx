import type { FeedCareMember } from "../../components/FeedCareMemberGate";
import {
  FEEDCARE_BANKS,
  type FeedCareBank,
  type FeedCarePaymentMethod,
} from "../lib/feedcare-checkout";

type Props = {
  member: FeedCareMember;
  paymentMethod: FeedCarePaymentMethod;
  bank: FeedCareBank | "";
  onPaymentMethodChange: (method: FeedCarePaymentMethod) => void;
  onBankChange: (bank: FeedCareBank | "") => void;
};

export default function CheckoutForm({
  member,
  paymentMethod,
  bank,
  onPaymentMethodChange,
  onBankChange,
}: Props) {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
        <h2 className="text-lg font-bold text-gray-900">Akun Member</h2>
        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <p className="text-gray-600">Nama: <strong className="text-gray-900">{member.name}</strong></p>
          <p className="text-gray-600">Email: <strong className="text-gray-900">{member.email}</strong></p>
          <p className="text-gray-600">Telepon: <strong className="text-gray-900">{member.phone}</strong></p>
        </div>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-7">
        <h2 className="text-base font-bold text-gray-900">
          Metode pembayaran
        </h2>
        <p className="mt-2 text-sm leading-6 text-gray-500">
          Pilih QRIS atau transfer bank untuk melanjutkan.
        </p>
        <div className="mt-4">
          <label
            htmlFor="payment-method"
            className="mb-1.5 block text-sm font-medium text-gray-800"
          >
            Metode pembayaran
          </label>
          <select
            id="payment-method"
            value={paymentMethod}
            onChange={(event) =>
              onPaymentMethodChange(
                event.target.value === "BANK_TRANSFER"
                  ? "BANK_TRANSFER"
                  : "QRIS",
              )
            }
            className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
          >
            <option value="QRIS">QRIS</option>
            <option value="BANK_TRANSFER">Transfer Bank</option>
          </select>
        </div>
        {paymentMethod === "BANK_TRANSFER" && (
          <div className="mt-4">
            <label
              htmlFor="payment-bank"
              className="mb-1.5 block text-sm font-medium text-gray-800"
            >
              Pilih bank
            </label>
            <select
              id="payment-bank"
              required
              value={bank}
              onChange={(event) => {
                const selectedBank = FEEDCARE_BANKS.find(
                  (option) => option === event.target.value,
                );
                onBankChange(selectedBank ?? "");
              }}
              className="min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900"
            >
              <option value="">Pilih bank</option>
              {FEEDCARE_BANKS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        )}
      </section>
    </div>
  );
}
