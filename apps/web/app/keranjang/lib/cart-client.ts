export type CartItemView = {
  id: string;
  itemId: string;
  quantity: number;
  isSelected: boolean;
  isAvailable: boolean;
  availabilityMessage: string | null;
  lineTotal: string;
  item: {
    id: string;
    name: string;
    itemCode: string;
    price: string;
    imageUrl: string | null;
    stock: number;
    ownerType: string;
    ownerId: string | null;
  };
};

export type CartView = {
  id: string;
  donorId: string;
  items: CartItemView[];
  itemCount: number;
  selectedItemCount: number;
  selectedSubtotal: string;
};

export type MarketplaceProduct = {
  id: string;
  name: string;
  price: string | number;
  imageUrl: string | null;
  stock: number;
  ownerType: string;
  ownerId: string | null;
  itemType: string;
  isActive: boolean;
};

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3002"
).replace(/\/$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const message = (result as { message?: string | string[] } | null)?.message;
    throw new Error(
      Array.isArray(message)
        ? message.join(", ")
        : message || `Permintaan gagal (${response.status}).`,
    );
  }
  return result as T;
}

export const getCart = (donorId: string) =>
  request<CartView>(`/cart/${encodeURIComponent(donorId)}`);

export const getMarketplaceProducts = () =>
  request<MarketplaceProduct[]>("/catalog/items/marketplace");

export const addCartItem = (donorId: string, itemId: string, quantity = 1) =>
  request<CartView>(`/cart/${encodeURIComponent(donorId)}/items`, {
    method: "POST",
    body: JSON.stringify({ itemId, quantity }),
  });

export const updateCartItem = (
  donorId: string,
  cartItemId: string,
  patch: { quantity?: number; isSelected?: boolean },
) =>
  request<CartView>(
    `/cart/${encodeURIComponent(donorId)}/items/${encodeURIComponent(cartItemId)}`,
    {
      method: "PATCH",
      body: JSON.stringify(patch),
    },
  );

export const selectAllCartItems = (donorId: string, selected: boolean) =>
  request<CartView>(`/cart/${encodeURIComponent(donorId)}/selection`, {
    method: "PATCH",
    body: JSON.stringify({ selected }),
  });

export const removeCartItem = (donorId: string, cartItemId: string) =>
  request<CartView>(
    `/cart/${encodeURIComponent(donorId)}/items/${encodeURIComponent(cartItemId)}`,
    {
      method: "DELETE",
    },
  );

export function formatCurrency(value: string | number) {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 2,
  }).format(Number(value));
}

export function getItemImageUrl(value: string | null | undefined) {
  if (!value) return "";
  return value.startsWith("/") ? `${API_URL}${value}` : value;
}
