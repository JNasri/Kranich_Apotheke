import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";
import { NextResponse } from "next/server";

// Use the Edge-compatible config
const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;
  const role = (req.auth?.user as { role?: string } | undefined)?.role;

  const isLoginPage = nextUrl.pathname === "/login";
  const isDashboard = nextUrl.pathname === "/dashboard";
  const isAdminRoute = nextUrl.pathname.startsWith("/admin") || nextUrl.pathname.startsWith("/dashboard-admin");
  const isEmployeeRoute = nextUrl.pathname.startsWith("/employee") || nextUrl.pathname.startsWith("/dashboard-employee");


  // 1. Redirect logged-in users away from login page only when their role is usable.
  if (isLoginPage && isLoggedIn) {
    if (role === "ADMIN" || role === "EMPLOYEE") {
      return NextResponse.redirect(new URL("/dashboard", nextUrl));
    }

    return NextResponse.next();
  }

  // 2. Handle /dashboard rewrite
  if (isDashboard) {
    if (!isLoggedIn) return NextResponse.redirect(new URL("/login", nextUrl));
    if (role !== "ADMIN" && role !== "EMPLOYEE") {
      return NextResponse.redirect(new URL("/login", nextUrl));
    }
    const target = role === "ADMIN" ? "/dashboard-admin" : "/dashboard-employee";
    return NextResponse.rewrite(new URL(target, nextUrl));
  }

  // 3. Protect Admin routes
  if (isAdminRoute) {
    if (!isLoggedIn) return NextResponse.redirect(new URL("/login", nextUrl));
    if (role !== "ADMIN") return NextResponse.redirect(new URL("/dashboard", nextUrl));
  }

  // 4. Protect Employee routes
  if (isEmployeeRoute) {
    if (!isLoggedIn) return NextResponse.redirect(new URL("/login", nextUrl));
    if (role !== "EMPLOYEE") return NextResponse.redirect(new URL("/dashboard", nextUrl));
  }

  if (nextUrl.pathname === "/") {
    return NextResponse.redirect(new URL("/clock", nextUrl));
  }

  // Allow all other requests (like /login when logged out) to proceed
  return NextResponse.next();
});

// IMPORTANT: Matcher must stay broad, but our logic above
// handles the specific redirects.
export const config = {
  matcher: ["/((?!api|socket\\.io(?:/.*)?|_next/static|_next/image|favicon.ico).*)"],
};
