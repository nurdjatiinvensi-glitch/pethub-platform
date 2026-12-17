import { getApiBaseUrl } from "../../lib/api-url";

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
    variantId: string | null;
    variantName: string | null;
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
  averageRating?: number | null;
  reviewCount?: number;
  soldCount?: number;
  variants?: Array<{
    id: string;
    name: string;
    price: string | number;
    stock: number;
  }>;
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

export type SavedMarketplaceAddress = {
  id: string;
  recipientName: string;
  phone: string;
  provinceCode: string;
  province: string;
  cityCode: string;
  city: string;
  districtCode: string;
  district: string;
  postalCode: string;
  streetAddress: string;
  buildingName: string | null;
  details: string | null;
  latitude: number;
  longitude: number;
  isDefault: boolean;
};

export type NewMarketplaceAddress = Omit<
  SavedMarketplaceAddress,
  "id" | "isDefault"
>;

export type MarketplaceRegion = { code: string; name: string };

export type MarketplaceLocationFeature = {
  properties: {
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    postcode?: string;
  };
  geometry: { coordinates: [number, number] };
};

export type MarketplaceOrder = {
  id: string;
  orderNumber: string;
  subtotal: string;
  shippingFee: string;
  totalAmount: string;
  status: string;
  createdAt: string;
  items: Array<{
    id: string;
    itemId: string | null;
    itemName: string;
    variantName: string | null;
    unitPrice: string;
    quantity: number;
  }>;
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
    rejectionReason?: string | null;
    createdAt: string;
    updatedAt: string;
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
    variantName: string | null;
    reviewerName: string;
    createdAt: string;
  }>;
};

export type MarketplaceReviewEligibility = {
  hasPurchased: boolean;
  hasReviewed: boolean;
  canReview: boolean;
  purchasedVariants: Array<{
    variantId: string | null;
    variantName: string | null;
  }>;
};

const API_URL = getApiBaseUrl();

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

export const getMarketplaceReviewEligibility = (itemId: string) =>
  request<MarketplaceReviewEligibility>(
    `/marketplace/products/${encodeURIComponent(itemId)}/review-eligibility`,
  );

export const createMarketplaceReview = (
  itemId: string,
  data: { rating: number; comment: string; variantId?: string },
) =>
  request<MarketplaceProductDetail["reviews"][number]>(
    `/marketplace/products/${encodeURIComponent(itemId)}/reviews`,
    {
      method: "POST",
      body: JSON.stringify(data),
    },
  );

export const getMarketplaceShippingOptions = () =>
  request<MarketplaceShippingOption[]>("/marketplace/shipping-options");

export const getMarketplacePaymentOptions = () =>
  request<MarketplacePaymentOption[]>("/marketplace/payment-options");

export const getMarketplaceAddresses = () =>
  request<SavedMarketplaceAddress[]>("/marketplace/addresses");

export const saveMarketplaceAddress = (data: NewMarketplaceAddress) =>
  request<SavedMarketplaceAddress>("/marketplace/addresses", {
    method: "POST",
    body: JSON.stringify(data),
  });

export const getMarketplaceRegions = (
  level: "provinces" | "regencies" | "districts",
  parentCode?: string,
  signal?: AbortSignal,
) => {
  const query = new URLSearchParams({ level });
  if (parentCode) query.set("parentCode", parentCode);
  return request<{ data: MarketplaceRegion[] }>(
    `/marketplace/location-data/regions?${query.toString()}`,
    { signal },
  );
};

export const searchMarketplaceLocations = (
  query: string,
  limit: number,
  signal?: AbortSignal,
) => {
  const params = new URLSearchParams({ q: query, limit: String(limit) });
  return request<{ features: MarketplaceLocationFeature[] }>(
    `/marketplace/location-data/search?${params.toString()}`,
    { signal },
  );
};

export const createMarketplaceOrder = (data: {
  recipientName: string;
  phone: string;
  address: string;
  city: string;
  district?: string;
  province: string;
  postalCode: string;
  addressDetails?: string;
  latitude?: number;
  longitude?: number;
  courierCode: string;
  cartItemIds?: string[];
  items?: Array<{ itemId: string; quantity: number; variantId?: string }>;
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

export const addCartItem = (
  donorId: string,
  itemId: string,
  quantity = 1,
  variantId?: string,
) =>
  request<CartView>(`/cart/${encodeURIComponent(donorId)}/items`, {
    method: "POST",
    body: JSON.stringify({ itemId, quantity, variantId }),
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
