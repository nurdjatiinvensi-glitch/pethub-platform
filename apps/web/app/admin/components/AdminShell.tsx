"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import AdminPasswordChecklist, {
  isAdminPasswordValid,
} from "./AdminPasswordChecklist";
import AdminHeader from "./AdminHeader";
import AdminSidebar from "./AdminSidebar";

export default function AdminShell({
  children,
  role,
  adminName,
}: {
  children: ReactNode;
  role: "ADMIN" | "FEEDCARE_DISTRIBUTOR";
  adminName: string;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordSuccess, setPasswordSuccess] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const router = useRouter();

  async function logout() {
    const apiUrl = (
      process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3002"
    ).replace(/\/+$/, "");

    try {
      const response = await fetch(`${apiUrl}/admin/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
      if (!response.ok) throw new Error("Sesi admin gagal diakhiri.");
      router.push("/admin-login");
    } catch (error) {
      window.alert(
        error instanceof Error
          ? error.message
          : "Sesi admin gagal diakhiri. Silakan coba kembali.",
      );
    }
  }

  function closePasswordModal() {
    setPasswordOpen(false);
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setPasswordError("");
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isChangingPassword) return;
    setPasswordError("");
    setPasswordSuccess("");
    if (newPassword !== confirmPassword) {
      setPasswordError("Konfirmasi password baru tidak sama.");
      return;
    }
    if (!isAdminPasswordValid(newPassword)) {
      setPasswordError(
        "Password baru harus minimal 8 karakter, memiliki angka, dan karakter khusus.",
      );
      return;
    }

    setIsChangingPassword(true);
    try {
      const apiUrl = (
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3002"
      ).replace(/\/+$/, "");
      const response = await fetch(`${apiUrl}/admin/auth/password`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const result: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          result &&
          typeof result === "object" &&
          "message" in result &&
          typeof result.message === "string"
            ? result.message
            : "Password gagal diganti.";
        throw new Error(message);
      }
      setPasswordSuccess("Password berhasil diganti.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      setPasswordError(
        error instanceof Error ? error.message : "Password gagal diganti.",
      );
    } finally {
      setIsChangingPassword(false);
    }
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#F8FAF9] text-gray-900">
      <div className="flex min-h-0 flex-1">
        <AdminSidebar
          mobileOpen={mobileOpen}
          onClose={() => setMobileOpen(false)}
          role={role}
        />

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <AdminHeader
            adminName={adminName}
            role={role}
            onLogout={() => void logout()}
            onChangePassword={() => {
              setPasswordOpen(true);
              setPasswordError("");
              setPasswordSuccess("");
            }}
            onOpenMobile={() => setMobileOpen(true)}
          />

          <main className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto">
            <div className="mx-auto min-h-full w-full max-w-[1600px] p-5 sm:p-7">
              {children}
            </div>
            {passwordOpen && (
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="change-password-title"
                className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4"
              >
                <form
                  onSubmit={changePassword}
                  className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
                >
                  <h2 id="change-password-title" className="text-lg font-bold">
                    Ganti password
                  </h2>
                  {passwordError && (
                    <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                      {passwordError}
                    </p>
                  )}
                  {passwordSuccess && (
                    <p className="mt-3 rounded-lg bg-green-50 p-3 text-sm text-green-700">
                      {passwordSuccess}
                    </p>
                  )}
                  <div className="mt-4 space-y-3">
                    <label className="block text-sm font-medium">
                      Password lama
                      <input
                        required
                        type="password"
                        autoComplete="current-password"
                        value={currentPassword}
                        onChange={(event) =>
                          setCurrentPassword(event.target.value)
                        }
                        className="mt-1.5 min-h-11 w-full rounded-lg border border-gray-300 px-3"
                      />
                    </label>
                    <label className="block text-sm font-medium">
                      Password baru
                      <input
                        required
                        minLength={8}
                        maxLength={256}
                        type="password"
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        className="mt-1.5 min-h-11 w-full rounded-lg border border-gray-300 px-3"
                      />
                    </label>
                    <AdminPasswordChecklist
                      password={newPassword}
                      confirmation={confirmPassword}
                    />
                    <label className="block text-sm font-medium">
                      Ulangi password baru
                      <input
                        required
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(event) =>
                          setConfirmPassword(event.target.value)
                        }
                        className="mt-1.5 min-h-11 w-full rounded-lg border border-gray-300 px-3"
                      />
                    </label>
                  </div>
                  <div className="mt-5 flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={closePasswordModal}
                      className="min-h-10 rounded-lg px-4 text-sm font-semibold text-gray-600 hover:bg-gray-100"
                    >
                      Tutup
                    </button>
                    <button
                      type="submit"
                      disabled={isChangingPassword}
                      className="min-h-10 rounded-lg bg-[#2F7D4A] px-4 text-sm font-semibold text-white disabled:opacity-60"
                    >
                      {isChangingPassword ? "Menyimpan..." : "Simpan"}
                    </button>
                  </div>
                </form>
              </div>
            )}

            <footer className="border-t border-gray-100 bg-white px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-400">
                <p>© {new Date().getFullYear()} PetHub.id</p>
                <p>Platform Administration</p>
              </div>
            </footer>
          </main>
        </div>
      </div>
    </div>
  );
}
