import { getApiBaseUrl } from "../../lib/api-url";

export type FeedCareMember = {
  id: string;
  name: string;
  email: string;
  phone: string;
};

export const MEMBER_STORAGE_KEY = "pethub.feedcare.member";

const PENDING_ITEM_KEY = "pethub.feedcare.pending-item";

export function publishFeedCareMember(member: FeedCareMember | null) {
  try {
    if (member) {
      window.localStorage.setItem(MEMBER_STORAGE_KEY, JSON.stringify(member));
    } else {
      window.localStorage.removeItem(MEMBER_STORAGE_KEY);
    }
  } catch {
    // The HttpOnly session remains authoritative if browser storage is unavailable.
  }
  window.dispatchEvent(new Event("pethub-feedcare-member-change"));
}

async function authRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}/feedcare/auth${path}`, {
    ...init,
    credentials: "include",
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

export async function getCurrentFeedCareMember() {
  const response = await fetch(`${getApiBaseUrl()}/feedcare/auth/me`, {
    credentials: "include",
    cache: "no-store",
  });
  if (response.status === 401) return null;

  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const body = result as { message?: string | string[] } | null;
    const message = Array.isArray(body?.message)
      ? body.message.join(", ")
      : body?.message;
    throw new Error(message || `Permintaan gagal (${response.status}).`);
  }

  return result as FeedCareMember;
}

export async function registerFeedCareMember(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
}) {
  const member = await authRequest<FeedCareMember>("/register", {
    method: "POST",
    body: JSON.stringify(input),
  });
  publishFeedCareMember(member);
  return member;
}

export async function loginFeedCareMember(input: {
  email: string;
  password: string;
}) {
  const member = await authRequest<FeedCareMember>("/login", {
    method: "POST",
    body: JSON.stringify(input),
  });
  publishFeedCareMember(member);
  return member;
}

export function logoutFeedCareMember() {
  return authRequest<{ ok: boolean }>("/logout", { method: "POST" });
}

export function rememberPendingFeedCareItem(itemId: string) {
  try {
    window.sessionStorage.setItem(PENDING_ITEM_KEY, itemId);
  } catch {
    // Continue to auth even when browser storage is unavailable.
  }
}

export function takePendingFeedCareItem() {
  try {
    const itemId = window.sessionStorage.getItem(PENDING_ITEM_KEY);
    window.sessionStorage.removeItem(PENDING_ITEM_KEY);
    return itemId;
  } catch {
    return null;
  }
}
