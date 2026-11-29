import type { FeedCareMember } from "../../components/FeedCareMemberGate";

type Props = {
  member: FeedCareMember;
};

export default function CheckoutForm({ member }: Props) {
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
          Informasi pembayaran
        </h2>
        <p className="mt-2 text-sm leading-6 text-gray-500">
          Pembayaran belum diproses pada tahap simulasi ini. Pilihan metode akan
          ditampilkan sesuai integrasi pembayaran yang tersedia.
        </p>
      </section>
    </div>
  );
}
