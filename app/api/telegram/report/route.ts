import { NextResponse } from "next/server";
import { sendShopReport } from "@/lib/telegram";
import { getSetting, setSetting } from "@/lib/db";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// Do'konlar holatini faqat ulangan egaga yuboradi. Ko'p bosilib ketmasligi uchun 2 daqiqalik tanaffus bor.
async function handle() {
  try {
    const last = Number((await getSetting("shop_report_at")) ?? 0);
    if (Date.now() - last < 2 * 60 * 1000) {
      return NextResponse.json({ ok: true, sent: false, reason: "Hozirgina yuborilgan, 2 daqiqadan keyin qayta urinib ko'ring" });
    }
    await setSetting("shop_report_at", String(Date.now()));
    const result = await sendShopReport();
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
