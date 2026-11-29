"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import AdminPasswordChecklist, {
  isAdminPasswordValid,
} from "../../components/AdminPasswordChecklist";

type AdminUser = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "FEEDCARE_DISTRIBUTOR";
  isActive: boolean;
  createdAt: string;
};

function isAdminUser(value: unknown): value is AdminUser {
  if (!value || typeof value !== "object") return false;
  const user = value as Record<string, unknown>;
  return (
    typeof user.id === "string" &&
    typeof user.name === "string" &&
    typeof user.email === "string" &&
    (user.role === "ADMIN" || user.role === "FEEDCARE_DISTRIBUTOR") &&
    typeof user.isActive === "boolean" &&
    typeof user.createdAt === "string"
  );
}

function getErrorMessage(value: unknown) {
  if (!value || typeof value !== "object" || !("message" in value)) {
    return undefined;
  }
  const { message } = value;
  if (Array.isArray(message)) return message.join(", ");
  return typeof message === "string" ? message : undefined;
}

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3002"
).replace(/\/+$/, "");

export default function AdminUsers() {
  const router = useRouter();
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [role, setRole] = useState<AdminUser["role"]>("FEEDCARE_DISTRIBUTOR");

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch(`${API_URL}/admin/users`, {
        cache: "no-store",
        credentials: "include",
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          getErrorMessage(result) ?? `Gagal memuat akun (${response.status}).`,
        );
      }
      if (!Array.isArray(result) || !result.every(isAdminUser)) {
        throw new Error("Format daftar akun admin tidak valid.");
      }
      setUsers(result);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Gagal memuat akun admin.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${API_URL}/admin/users`, {
      cache: "no-store",
      credentials: "include",
    })
      .then(async (response) => {
        const result: unknown = await response.json().catch(() => null);
        if (response.status === 401 || response.status === 403) {
          router.replace("/admin-login");
          throw new Error("Akses admin tidak tersedia.");
        }
        if (!response.ok) {
          throw new Error(
            getErrorMessage(result) ??
              `Gagal memuat akun (${response.status}).`,
          );
        }
        if (!Array.isArray(result) || !result.every(isAdminUser)) {
          throw new Error("Format daftar akun admin tidak valid.");
        }
        return result;
      })
      .then((result) => {
        if (active) setUsers(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(
            cause instanceof Error ? cause.message : "Gagal memuat akun admin.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  async function createUser(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;
    if (!isAdminPasswordValid(password)) {
      setError(
        "Password harus minimal 8 karakter, memiliki angka, dan karakter khusus.",
      );
      return;
    }
    if (password !== passwordConfirmation) {
      setError("Konfirmasi password tidak sama.");
      return;
    }
    setIsSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`${API_URL}/admin/users`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role }),
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          getErrorMessage(result) ?? `Gagal membuat akun (${response.status}).`,
        );
      }
      if (!isAdminUser(result)) {
        throw new Error("Format respons pembuatan akun tidak valid.");
      }
      setUsers((current) => [result, ...current]);
      setName("");
      setEmail("");
      setPassword("");
      setPasswordConfirmation("");
      setRole("FEEDCARE_DISTRIBUTOR");
      setSuccess(`Akun ${result.name} berhasil dibuat.`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Gagal membuat akun admin.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function toggleActive(user: AdminUser) {
    setError("");
    setSuccess("");
    try {
      const response = await fetch(
        `${API_URL}/admin/users/${encodeURIComponent(user.id)}/status`,
        {
          method: "PATCH",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ isActive: !user.isActive }),
        },
      );
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(
          getErrorMessage(result) ??
            `Gagal mengubah akun (${response.status}).`,
        );
      }
      if (!isAdminUser(result)) {
        throw new Error("Format respons perubahan akun tidak valid.");
      }
      setUsers((current) =>
        current.map((entry) => (entry.id === result.id ? result : entry)),
      );
      setSuccess(
        result.isActive
          ? `Akun ${result.name} diaktifkan.`
          : `Akun ${result.name} dinonaktifkan.`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Gagal mengubah akun admin.",
      );
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-sm text-gray-500">Administrasi</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-gray-900">
          Akun Admin
        </h1>
        <p className="mt-2 text-sm text-gray-500">
          Buat akun Admin atau Admin Penyalur. Password disimpan sebagai hash.
        </p>
      </header>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </p>
      )}
      {success && (
        <p
          role="status"
          className="rounded-xl bg-green-50 p-4 text-sm text-green-700"
        >
          {success}
        </p>
      )}

      <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
        <h2 className="font-bold text-gray-900">Tambah akun</h2>
        <form onSubmit={createUser} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium text-gray-700">
            Nama
            <input
              required
              maxLength={100}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-gray-300 px-3 text-gray-900"
            />
          </label>
          <label className="text-sm font-medium text-gray-700">
            Email
            <input
              required
              type="email"
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-gray-300 px-3 text-gray-900"
            />
          </label>
          <label className="text-sm font-medium text-gray-700">
            Password
            <input
              required
              type="password"
              minLength={8}
              maxLength={256}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-gray-300 px-3 text-gray-900"
            />
          </label>
          <div className="sm:col-span-2">
            <AdminPasswordChecklist
              password={password}
              confirmation={passwordConfirmation}
            />
          </div>
          <label className="text-sm font-medium text-gray-700">
            Ulangi password
            <input
              required
              type="password"
              autoComplete="new-password"
              value={passwordConfirmation}
              onChange={(event) => setPasswordConfirmation(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-gray-300 px-3 text-gray-900"
            />
          </label>
          <label className="text-sm font-medium text-gray-700">
            Peran
            <select
              value={role}
              onChange={(event) => {
                if (
                  event.target.value === "ADMIN" ||
                  event.target.value === "FEEDCARE_DISTRIBUTOR"
                ) {
                  setRole(event.target.value);
                }
              }}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 text-gray-900"
            >
              <option value="FEEDCARE_DISTRIBUTOR">Admin Penyalur</option>
              <option value="ADMIN">Admin</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={isSaving}
            className="min-h-11 rounded-lg bg-[#2F7D4A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#276A3F] disabled:opacity-60 sm:col-span-2 sm:justify-self-start"
          >
            {isSaving ? "Menyimpan..." : "Buat akun"}
          </button>
        </form>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold text-gray-900">Akun terdaftar</h2>
          <button
            type="button"
            onClick={() => void loadUsers()}
            disabled={isLoading}
            className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
          >
            {isLoading ? "Memuat..." : "Muat ulang"}
          </button>
        </div>
        {isLoading ? (
          <p role="status" className="py-8 text-center text-sm text-gray-500">
            Memuat akun...
          </p>
        ) : users.length === 0 ? (
          <p className="py-8 text-center text-sm text-gray-500">
            Belum ada akun admin.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-gray-100">
            {users.map((user) => (
              <li
                key={user.id}
                className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-semibold text-gray-900">{user.name}</p>
                  <p className="text-sm text-gray-500">{user.email}</p>
                  <p className="mt-1 text-xs text-gray-500">
                    {user.role === "ADMIN" ? "Admin" : "Admin Penyalur"} ·{" "}
                    {user.isActive ? "Aktif" : "Nonaktif"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleActive(user)}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold ${
                    user.isActive
                      ? "border border-red-200 text-red-700 hover:bg-red-50"
                      : "border border-green-200 text-green-700 hover:bg-green-50"
                  }`}
                >
                  {user.isActive ? "Nonaktifkan" : "Aktifkan"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
