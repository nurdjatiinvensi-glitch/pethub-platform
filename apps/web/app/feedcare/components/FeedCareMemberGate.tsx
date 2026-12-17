"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  getCurrentFeedCareMember,
  logoutFeedCareMember,
  MEMBER_STORAGE_KEY,
  publishFeedCareMember,
  rememberPendingFeedCareItem,
  type FeedCareMember,
} from "./feedcare-auth";

export type { FeedCareMember } from "./feedcare-auth";
export { MEMBER_STORAGE_KEY } from "./feedcare-auth";

type FeedCareMemberContextValue = {
  member: FeedCareMember | null;
  isLoading: boolean;
  requestAuth: (itemId?: string) => void;
};

export function getFeedCareMemberSnapshot() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(MEMBER_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function parseFeedCareMember(snapshot: string | null): FeedCareMember | null {
  if (!snapshot) return null;
  try {
    const member = JSON.parse(snapshot) as Partial<FeedCareMember>;
    if (
      typeof member.id !== "string" ||
      typeof member.name !== "string" ||
      typeof member.email !== "string" ||
      typeof member.phone !== "string"
    ) {
      return null;
    }
    return member as FeedCareMember;
  } catch {
    return null;
  }
}

export function subscribeToFeedCareMember(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("pethub-feedcare-member-change", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("pethub-feedcare-member-change", onChange);
  };
}

const FeedCareMemberContext = createContext<FeedCareMemberContextValue | null>(
  null,
);

export function useFeedCareMember() {
  const context = useContext(FeedCareMemberContext);
  if (!context) {
    throw new Error("useFeedCareMember must be used within FeedCareMemberGate.");
  }
  return context;
}

export default function FeedCareMemberGate({
  children,
  showAccountBar = true,
}: {
  children: ReactNode;
  showAccountBar?: boolean;
}) {
  const router = useRouter();
  const [member, setMember] = useState<FeedCareMember | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const [showAuthPrompt, setShowAuthPrompt] = useState(false);
  const [pendingItemId, setPendingItemId] = useState<string | undefined>();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getCurrentFeedCareMember()
      .then((currentMember) => {
        if (!cancelled) {
          setMember(currentMember);
          publishFeedCareMember(currentMember);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled) {
          setAuthError(
            cause instanceof Error
              ? cause.message
              : "Sesi akun PetHub tidak dapat diperiksa.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const syncFromCache = () => {
      setMember(parseFeedCareMember(getFeedCareMemberSnapshot()));
    };
    window.addEventListener("storage", syncFromCache);
    window.addEventListener("pethub-feedcare-member-change", syncFromCache);
    return () => {
      window.removeEventListener("storage", syncFromCache);
      window.removeEventListener(
        "pethub-feedcare-member-change",
        syncFromCache,
      );
    };
  }, []);

  const requestAuth = useCallback((itemId?: string) => {
    setPendingItemId(itemId);
    setShowAuthPrompt(true);
  }, []);

  const value = useMemo(
    () => ({ member, isLoading, requestAuth }),
    [member, isLoading, requestAuth],
  );

  function continueToAuth(path: "/feedcare/login" | "/feedcare/register") {
    if (pendingItemId) rememberPendingFeedCareItem(pendingItemId);
    setShowAuthPrompt(false);
    router.push(path);
  }

  async function signOut() {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    setAuthError("");
    try {
      await logoutFeedCareMember();
      setMember(null);
      publishFeedCareMember(null);
    } catch (cause) {
      setAuthError(
        cause instanceof Error ? cause.message : "Tidak dapat keluar dari akun.",
      );
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <FeedCareMemberContext.Provider value={value}>
      {showAccountBar && member && (
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-6 pt-5 text-sm text-gray-700">
          <span>
            Akun PetHub: <strong>{member.name}</strong>
          </span>
          <div className="flex items-center gap-4">
            <Link
              href="/feedcare/dashboard"
              className="font-medium text-[#2F7D4A] underline"
            >
              Dashboard Saya
            </Link>
            <button
              type="button"
              disabled={isLoggingOut}
              onClick={signOut}
              className="font-medium text-[#2F7D4A] underline disabled:opacity-60"
            >
              {isLoggingOut ? "Keluar..." : "Keluar"}
            </button>
          </div>
        </div>
      )}
      {authError && (
        <p
          role="alert"
          className="mx-auto mt-3 max-w-7xl px-6 text-sm text-red-700"
        >
          {authError}
        </p>
      )}
      {children}
      {showAuthPrompt && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/45 p-5 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setShowAuthPrompt(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="feedcare-auth-title"
            className="w-full max-w-md rounded-2xl bg-white p-7 shadow-2xl sm:p-8"
          >
            <p className="text-sm font-bold tracking-wide text-[#2F7D4A]">
              PET HUB
            </p>
            <h2
              id="feedcare-auth-title"
              className="mt-2 text-xl font-bold text-gray-900"
            >
              Masuk untuk melanjutkan
            </h2>
            <p className="mt-2 text-sm leading-6 text-gray-600">
              Masuk atau daftar dengan akun PetHub untuk berbelanja dan
              menggunakan fitur lainnya.
            </p>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => continueToAuth("/feedcare/login")}
                className="min-h-11 rounded-xl border border-[#2F7D4A] px-4 py-3 text-sm font-semibold text-[#2F7D4A] hover:bg-[#EEF7F1]"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => continueToAuth("/feedcare/register")}
                className="min-h-11 rounded-xl bg-[#2F7D4A] px-4 py-3 text-sm font-semibold text-white hover:bg-[#276A3F]"
              >
                Daftar
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowAuthPrompt(false)}
              className="mt-4 min-h-10 w-full rounded-xl px-4 py-2 text-sm font-medium text-gray-500 hover:bg-gray-50"
            >
              Nanti saja
            </button>
          </section>
        </div>
      )}
    </FeedCareMemberContext.Provider>
  );
}
