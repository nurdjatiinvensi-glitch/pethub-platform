import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import AdminShell from "./components/AdminShell";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const requestHeaders = await headers();
  const role = requestHeaders.get("x-pethub-admin-role");
  const name = requestHeaders.get("x-pethub-admin-name");
  if (role !== "ADMIN" && role !== "FEEDCARE_DISTRIBUTOR") {
    redirect("/admin-login");
  }

  return (
    <AdminShell role={role} adminName={name ?? "Administrator"}>
      {children}
    </AdminShell>
  );
}
