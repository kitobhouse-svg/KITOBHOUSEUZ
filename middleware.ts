import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionToken, safeEqual } from "@/lib/auth";

// Ikonka va manifest parolsiz ochilishi kerak: iPhone ularni kirishdan oldin yuklaydi.
const PUBLIC_FILES = /^\/(manifest\.webmanifest|apple-touch-icon(-precomposed)?\.png|apple-icon\.png|icon-[a-z0-9-]+\.png|favicon-64\.png|logo\.png)$/;

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/telegram/") ||
    pathname === "/api/billz-snapshot" ||
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    PUBLIC_FILES.test(pathname)
  ) {
    return NextResponse.next();
  }
  const expected = await sessionToken();
  const got = req.cookies.get(SESSION_COOKIE)?.value ?? "";
  if (expected && got && safeEqual(got, expected)) return NextResponse.next();
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
