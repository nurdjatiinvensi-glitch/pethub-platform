import { getApiBaseUrl } from "../../../lib/api-url";

export const FEEDCARE_BANKS = ["BCA", "BRI", "BNI", "MANDIRI"] as const;
export type FeedCareBank = (typeof FEEDCARE_BANKS)[number];
export type FeedCarePaymentMethod = "QRIS" | "BANK_TRANSFER";

export type FeedCareItem = {
  id: string;
  name: string;
  description?: string | null;
  price: number | string;
  isActive: boolean;
  ownerType: string;
  ownerId: string | null;
  stock: number;
};

export type FeedCareOrder = {
  id: string;
  orderNumber: string;
  donorId?: string;
  itemId?: string | null;
  quantity: number;
  mealsPurchased?: number | null;
  totalAmount: number | string;
  status: string;
  createdAt: string;
};

export type FeedCarePayment = {
  id: string;
  orderId: string;
  amount: number;
  method: string;
  status: string;
  paidAmount?: number | null;
  proofUrl?: string | null;
  rejectionReason?: string | null;
};

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  const result: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const body = result as { message?: string | string[] } | null;

    const message = Array.isArray(body?.message)
      ? body.message.join(", ")
      : body?.message;

    throw new Error(message || `Permintaan gagal (${response.status}).`);
  }

  return result as T;
}

export function formatRupiah(price: number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(price);
}

export async function getFeedCareItems(): Promise<FeedCareItem[]> {
  const data = await apiRequest<FeedCareItem[]>("/catalog/items/feedcare");

  return data.filter((item) => item.isActive);
}

export async function createFeedCareOrder(input: {
  items: { itemId: string; quantity: number }[];
  paymentMethod: FeedCarePaymentMethod;
  bank?: FeedCareBank;
}) {
  return apiRequest<FeedCareOrder>("/feedcare/orders", {
    method: "POST",
    body: JSON.stringify(input),
    credentials: "include",
  });
}

export async function getFeedCarePayment(orderId: string) {
  return apiRequest<FeedCarePayment>(
    `/feedcare/payments/order/${encodeURIComponent(orderId)}`,
  );
}
