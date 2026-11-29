import { NextRequest, NextResponse } from "next/server";

type AdminSession = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "FEEDCARE_DISTRIBUTOR";
};

function isAdminSession(value: unknown): value is AdminSession {
  if (!value || typeof value !== "object") return false;
  const session = value as Record<string, unknown>;
  return (
    typeof session.id === "string" &&
    typeof session.name === "string" &&
    typeof session.email === "string" &&
    (session.role === "ADMIN" || session.role === "FEEDCARE_DISTRIBUTOR")
  );
}

export async function proxy(request: NextRequest) {
  const apiUrl = (
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3002"
  ).replace(/\/+$/, "");
  const cookie = request.headers.get("cookie") ?? "";

  let session: AdminSession;
  try {
    const response = await fetch(`${apiUrl}/admin/auth/me`, {
      headers: { cookie },
      cache: "no-store",
    });
    const result: unknown = await response.json().catch(() => null);
    if (!response.ok || !isAdminSession(result)) {
      return NextResponse.redirect(new URL("/admin-login", request.url));
    }
    session = result;
  } catch {
    return NextResponse.redirect(
      new URL("/admin-login?error=api-unavailable", request.url),
    );
  }

  if (
    session.role === "FEEDCARE_DISTRIBUTOR" &&
    request.nextUrl.pathname !== "/admin/penyaluran"
  ) {
    return NextResponse.redirect(new URL("/admin/penyaluran", request.url));
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-pethub-admin-role", session.role);
  requestHeaders.set("x-pethub-admin-name", session.name);

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/admin/:path*"],
};
