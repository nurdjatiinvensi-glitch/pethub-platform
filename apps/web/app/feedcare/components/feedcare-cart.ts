"use client";

import { useSyncExternalStore } from "react";

export type FeedCareCartLine = {
  itemId: string;
  quantity: number;
};

const CART_STORAGE_KEY = "pethub.feedcare.cart.v1";
const CART_CHANGE_EVENT = "pethub-feedcare-cart-change";
type CartSnapshot = {
  lines: FeedCareCartLine[];
  ready: boolean;
  error: string;
};
const serverSnapshot: CartSnapshot = { lines: [], ready: false, error: "" };
let cachedRaw: string | null | undefined;
let cachedSnapshot = serverSnapshot;

function readCart(): FeedCareCartLine[] {
  const stored = window.localStorage.getItem(CART_STORAGE_KEY);
  if (!stored) return [];

  const parsed: unknown = JSON.parse(stored);
  if (!Array.isArray(parsed)) {
    throw new Error("Data keranjang FeedCare tidak valid.");
  }

  return parsed.filter(
    (line): line is FeedCareCartLine =>
      typeof line === "object" &&
      line !== null &&
      typeof line.itemId === "string" &&
      Number.isSafeInteger(line.quantity) &&
      line.quantity > 0,
  );
}

function writeCart(lines: FeedCareCartLine[]) {
  window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(lines));
  window.dispatchEvent(new Event(CART_CHANGE_EVENT));
}

function getSnapshot(): CartSnapshot {
  try {
    const stored = window.localStorage.getItem(CART_STORAGE_KEY);
    if (stored === cachedRaw) return cachedSnapshot;
    cachedRaw = stored;
    cachedSnapshot = {
      lines: stored ? readCart() : [],
      ready: true,
      error: "",
    };
  } catch (cause) {
    cachedRaw = undefined;
    cachedSnapshot = {
      lines: [],
      ready: true,
      error:
        cause instanceof Error
          ? cause.message
          : "Keranjang FeedCare gagal dibaca.",
    };
  }
  return cachedSnapshot;
}

function subscribe(onChange: () => void) {
  window.addEventListener(CART_CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CART_CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function addFeedCareCartItem(itemId: string, quantity: number) {
  if (!itemId || !Number.isSafeInteger(quantity) || quantity < 1) {
    throw new Error("Jumlah produk yang ditambahkan tidak valid.");
  }

  const lines = readCart();
  const existing = lines.find((line) => line.itemId === itemId);
  if (existing) {
    existing.quantity += quantity;
    if (!Number.isSafeInteger(existing.quantity)) {
      throw new Error("Jumlah produk melebihi batas yang diperbolehkan.");
    }
  } else {
    lines.push({ itemId, quantity });
  }
  writeCart(lines);
}

export function updateFeedCareCartQuantity(itemId: string, quantity: number) {
  if (!Number.isSafeInteger(quantity) || quantity < 1) {
    throw new Error("Jumlah produk minimal satu.");
  }
  writeCart(
    readCart().map((line) =>
      line.itemId === itemId ? { ...line, quantity } : line,
    ),
  );
}

export function removeFeedCareCartItem(itemId: string) {
  writeCart(readCart().filter((line) => line.itemId !== itemId));
}

export function clearFeedCareCart() {
  writeCart([]);
}

export function useFeedCareCart() {
  const snapshot = useSyncExternalStore(
    subscribe,
    getSnapshot,
    () => serverSnapshot,
  );
  return {
    ...snapshot,
    refresh: () => window.dispatchEvent(new Event(CART_CHANGE_EVENT)),
  };
}
