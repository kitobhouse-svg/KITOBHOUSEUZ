import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, dbKey, sessionToken, safeEqual, verifyStaffToken } from "@/lib/auth";
import { STAFF_COOKIE, canOpen, firstPath } from "@/lib/access";

// Ikonka va manifest parolsiz ochilishi kerak: iPhone ularni kirishdan oldin yuklaydi.
const PUBLIC_FILES = /^\/(manifest\.webmanifest|apple-touch-icon(-precomposed)?\.png|apple-icon\.png|icon-[a-z0-9-]+\.png|favicon-64\.png|logo\.png)$/;

type StaffRow = { is_active: boolean; session_version: number; sections: string[] };

/** Xodim yozuvini bazadan o'qiydi (har so'rovda: o'chirib qo'yilsa darhol ishlamay qoladi). */
async function fetchStaff(id: number): Promise<StaffRow | null | "err"> {
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_PUBLISHABLE_KEY;
  const key = await dbKey();
  if (!url || !anon || !key) return "err";
  try {
    const r = await fetch(`${url}/rest/v1/staff_users?id=eq.${id}&select=is_active,session_version,sections`, {
      headers: { apikey: anon, Authorization: `Bearer ${anon}`, "x-kh-key": key },
      cache: "no-store",
    });
    if (!r.ok) return "err";
    const rows = (await r.json()) as StaffRow[];
    return rows[0] ?? null;
  } catch {
    return "err";
  }
}

function toLogin(req: NextRequest, e?: string) {
  const url = req.nextUrl.clone();
  url.pathname = "/login";
  url.search = e ? `?e=${e}` : "";
  return NextResponse.redirect(url);
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (
    pathname.startsWith("/login") ||
    pathname.startsWith("/api/telegram/") ||
    pathname === "/api/tmp-chegirma" || // VAQTINCHALIK, faqat Vercel himoyasidagi manzilda ishlaydi, faqat o'qiydi
    pathname.startsWith("/_next") ||
    pathname === "/favicon.ico" ||
    PUBLIC_FILES.test(pathname)
  ) {
    return NextResponse.next();
  }

  // Ega: avvalgidek umumiy parol bilan, hamma joyga.
  const expected = await sessionToken();
  const got = req.cookies.get(SESSION_COOKIE)?.value ?? "";
  if (expected && got && safeEqual(got, expected)) return NextResponse.next();

  // Xodim: faqat ruxsat berilgan bo'limlar. Qolgani serverda yopiladi.
  const st = req.cookies.get(STAFF_COOKIE)?.value;
  if (st) {
    const p = await verifyStaffToken(st);
    const row = p ? await fetchStaff(p.id) : null;
    if (row === "err") {
      return new NextResponse("Vaqtinchalik xato. Bir daqiqadan keyin qayta urinib ko'ring.", {
        status: 503,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      });
    }
    if (p && row && row.is_active && row.session_version === p.ver) {
      if (canOpen(row.sections, pathname)) return NextResponse.next();
      const home = firstPath(row.sections);
      if (req.method === "GET" && !req.headers.get("next-action") && home) {
        const url = req.nextUrl.clone();
        url.pathname = home;
        url.search = "";
        return NextResponse.redirect(url);
      }
      return new NextResponse("Bu bo'limga ruxsat yo'q.", {
        status: 403,
        headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
      });
    }
    const res = toLogin(req, "off");
    res.cookies.delete(STAFF_COOKIE);
    return res;
  }

  return toLogin(req);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image).*)"],
};
