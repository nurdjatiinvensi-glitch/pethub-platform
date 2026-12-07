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

export type CatalogProduct = {
  id: string;
  name: string;
  description?: string | null;
  price: string | number;
  imageUrl: string | null;
  stock: number;
  ownerType: string;
  ownerId: string | null;
  itemType: string;
  isActive: boolean;
  categoryId: string;
  subcategoryId: string;
};

export type MarketplaceCategory = {
  id: string;
  name: string;
  subcategories: Array<{ id: string; name: string }>;
};

export type MarketplaceShippingOption = {
  code: string;
  name: string;
  fee: string;
  estimate: string;
  isDummy: boolean;
};

export type MarketplacePaymentOption = {
  code: string;
  name: string;
};

export type MarketplaceOrder = {
  id: string;
  orderNumber: string;
  subtotal: string;
  shippingFee: string;
  totalAmount: string;
};

export type MarketplacePaymentView = {
  order: {
    id: string;
    orderNumber: string;
    totalAmount: string;
    status: string;
  };
  payment: {
    method: string;
    status: string;
    proofUrl: string | null;
  };
  options: MarketplacePaymentOption[];
  instructions: string;
};

export type MarketplaceProductDetail = CatalogProduct & {
  category: { id: string; name: string } | null;
  subcategory: { id: string; name: string } | null;
  specifications: Array<{ id: string; name: string; value: string }>;
  store: { type: string; id: string | null; name: string };
  averageRating: number | null;
  reviewCount: number;
  reviews: Array<{
    id: string;
    rating: number;
    comment: string | null;
    reviewerName: string;
    createdAt: string;
  }>;
};

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3002"
).replace(/\/$/, "");

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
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

export const getMarketplaceProducts = (
  filters: {
    categoryId?: string;
    subcategoryId?: string;
    search?: string;
  } = {},
) => {
  const query = new URLSearchParams();
  if (filters.categoryId) query.set("categoryId", filters.categoryId);
  if (filters.subcategoryId) query.set("subcategoryId", filters.subcategoryId);
  if (filters.search) query.set("q", filters.search);
  const suffix = query.size ? `?${query.toString()}` : "";
  return request<CatalogProduct[]>(`/catalog/items/marketplace${suffix}`);
};

export const getCatalogProducts = () =>
  request<CatalogProduct[]>("/catalog/items/public");

export const getMarketplaceCategories = () =>
  request<MarketplaceCategory[]>("/marketplace/categories");

export const getMarketplaceProduct = (itemId: string) =>
  request<MarketplaceProductDetail>(
    `/marketplace/products/${encodeURIComponent(itemId)}`,
  );

export const getMarketplaceShippingOptions = () =>
  request<MarketplaceShippingOption[]>("/marketplace/shipping-options");

export const getMarketplacePaymentOptions = () =>
  request<MarketplacePaymentOption[]>("/marketplace/payment-options");

export const createMarketplaceOrder = (data: {
  recipientName: string;
  phone: string;
  address: string;
  city: string;
  province: string;
  postalCode: string;
  courierCode: string;
  items: Array<{ itemId: string; quantity: number }>;
}) =>
  request<MarketplaceOrder>("/marketplace/checkout", {
    method: "POST",
    body: JSON.stringify(data),
  });

export const selectMarketplacePayment = (orderId: string, method: string) =>
  request<MarketplacePaymentView>(
    `/marketplace/orders/${encodeURIComponent(orderId)}/payment`,
    {
      method: "PATCH",
      body: JSON.stringify({ method }),
    },
  );

export async function submitMarketplacePaymentProof(
  orderId: string,
  proof: File,
) {
  const formData = new FormData();
  formData.append("proof", proof);
  const response = await fetch(
    `${API_URL}/marketplace/orders/${encodeURIComponent(orderId)}/payment/proof`,
    { method: "POST", credentials: "include", body: formData },
  );
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const message = (result as { message?: string | string[] } | null)?.message;
    throw new Error(
      Array.isArray(message)
        ? message.join(", ")
        : message || `Permintaan gagal (${response.status}).`,
    );
  }
  return result as MarketplacePaymentView;
}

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
