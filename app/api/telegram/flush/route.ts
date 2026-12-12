import { NextResponse } from "next/server";
import { flushQueue } from "@/lib/telegram";

export const dynamic = "force-dynamic";

// Navbatdagi postlarni faqat ulangan egaga yuboradi. Boshqa hech kimga hech narsa ketmaydi.
async function handle() {
  try {
    const result = await flushQueue();
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 500 });
  }
}

export const GET = handle;
export const POST = handle;
