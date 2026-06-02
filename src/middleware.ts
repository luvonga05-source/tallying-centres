import { NextRequest, NextResponse } from "next/server";
import { verifyToken } from "@/lib/auth";

const AGENT_PATHS = ["/agent/dashboard"];
const ADMIN_PATHS = ["/admin"];
const PROTECTED_API_AGENT = ["/api/results", "/api/upload", "/api/ocr"];
const PROTECTED_API_ADMIN = ["/api/admin"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  const token = req.cookies.get("auth_token")?.value;
  const user = token ? await verifyToken(token) : null;

  // Redirect logged-in users away from login pages
  if (pathname === "/agent/login" && user?.role === "AGENT") {
    return NextResponse.redirect(new URL("/agent/dashboard", req.url));
  }
  if (pathname === "/admin/login" && user?.role === "ADMIN") {
    return NextResponse.redirect(new URL("/admin", req.url));
  }

  // Protect agent pages
  if (AGENT_PATHS.some((p) => pathname.startsWith(p))) {
    if (!user || user.role !== "AGENT") {
      return NextResponse.redirect(new URL("/agent/login", req.url));
    }
  }

  // Protect admin pages
  if (ADMIN_PATHS.some((p) => pathname.startsWith(p)) && pathname !== "/admin/login") {
    if (!user || user.role !== "ADMIN") {
      return NextResponse.redirect(new URL("/admin/login", req.url));
    }
  }

  // Protect agent API routes
  if (PROTECTED_API_AGENT.some((p) => pathname.startsWith(p))) {
    if (!user || user.role !== "AGENT") {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  // Protect admin API routes
  if (PROTECTED_API_ADMIN.some((p) => pathname.startsWith(p))) {
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/agent/:path*",
    "/admin/:path*",
    "/api/results/:path*",
    "/api/upload/:path*",
    "/api/ocr/:path*",
    "/api/admin/:path*",
  ],
};
