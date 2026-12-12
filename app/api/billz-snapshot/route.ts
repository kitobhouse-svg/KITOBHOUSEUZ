// VAQTINCHA: 7 kunlik maslahatni (items #1) faqat ulangan egaga Telegram orqali bir marta yuboradi.
import { NextResponse } from "next/server";
import { getItem, getOwnerChat, patchItem } from "@/lib/db";
import { sendMessage } from "@/lib/telegram";
import { splitMessage } from "@/lib/shop-report";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const item = await getItem(1);
    if (!item || !item.title.startsWith("Offlayn do'kon: 7 kunlik maslahat")) return NextResponse.json({ ok: false });
    if (item.telegram_status === "sent") return NextResponse.json({ ok: true, already: true });
    const owner = await getOwnerChat();
    if (!owner) return NextResponse.json({ ok: false, owner: false });
    for (const part of splitMessage(item.body)) await sendMessage(owner.chat_id, part);
    await patchItem(item.id, { telegram_status: "sent", telegram_error: null, sent_at: new Date().toISOString() });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.log("[advice] error", (e as Error).message);
    return NextResponse.json({ ok: false });
  }
}
