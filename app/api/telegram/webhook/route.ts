import { NextResponse } from "next/server";
import { getInstagramItems, getItem, getOwnerChat, getSetting, patchItem, setOwnerChat, setSetting } from "@/lib/db";
import { telegramLinkCode, webhookSecret, safeEqual } from "@/lib/auth";
import { sendMessage, sendItemAsFile, sendShopReport } from "@/lib/telegram";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type TgMessage = {
  chat: { id: number; type: string };
  from?: { id: number; username?: string; first_name?: string };
  text?: string;
};

const HELP = [
  "Kitob House boti 📚",
  "",
  "/holat — do'konlar holati (onlayn va offlayn)",
  "/postlar — oxirgi Instagram postlar ro'yxati",
  "/yubor 12 — 12-raqamli postni fayl qilib yuborish",
  "/yordam — shu xabar",
  "",
  "Platformada tayyorlangan postlar shu yerga avtomatik keladi.",
].join("\n");

export async function POST(req: Request) {
  const expected = await webhookSecret();
  const got = req.headers.get("x-telegram-bot-api-secret-token") ?? "";
  if (!expected || !safeEqual(got, expected)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const update = (await req.json()) as { message?: TgMessage };
  const msg = update.message;
  if (!msg?.text || msg.chat.type !== "private") return NextResponse.json({ ok: true });

  const chatId = msg.chat.id;
  const [cmdRaw, ...args] = msg.text.trim().split(/\s+/);
  const cmd = cmdRaw.split("@")[0].toLowerCase();

  const owner = await getOwnerChat();
  const isOwner = owner?.chat_id === String(chatId);

  try {
    if (cmd === "/start") {
      const code = args[0] ?? "";
      const linkCode = await telegramLinkCode();
      if (code && linkCode && safeEqual(code, linkCode)) {
        await setOwnerChat(chatId, msg.from?.username ?? null, msg.from?.first_name ?? null);
        if (!(await getSetting("telegram_linked_at"))) {
          await setSetting("telegram_linked_at", new Date().toISOString());
        }
        await sendMessage(chatId, "✅ Ulandingiz! Endi platformadagi tayyor postlar shu yerga fayl bo'lib keladi.\n\n" + HELP);
        await sendShopReport(chatId).catch((e) => sendMessage(chatId, "Do'konlar holatini olib bo'lmadi: " + (e as Error).message));
      } else if (isOwner) {
        await sendMessage(chatId, HELP);
      } else {
        await sendMessage(
          chatId,
          "Bu Kitob House'ning ichki boti. Ulash uchun platformadagi Sozlamalar sahifasidagi «Telegramni ulash» tugmasini bosing.",
        );
      }
      return NextResponse.json({ ok: true });
    }

    if (!isOwner) return NextResponse.json({ ok: true });

    if (cmd === "/holat") {
      await sendMessage(chatId, "⏳ Do'konlar ma'lumotini yig'yapman…");
      await sendShopReport(chatId);
    } else if (cmd === "/postlar") {
      const rows = await getInstagramItems(10);
      const text = rows.length
        ? "📸 Oxirgi postlar:\n\n" +
          rows.map((r) => `#${r.id} — ${r.title} (${r.status}${r.telegram_status === "sent" ? ", yuborilgan" : ""})`).join("\n") +
          "\n\nYuborish: /yubor <raqam>"
        : "Hozircha post yo'q.";
      await sendMessage(chatId, text);
    } else if (cmd === "/yubor") {
      const id = Number(args[0]);
      const item = Number.isInteger(id) ? await getItem(id) : null;
      if (!item) {
        await sendMessage(chatId, "Bunday raqamli post topilmadi. Masalan: /yubor 12");
      } else {
        await sendItemAsFile(item, chatId);
        await patchItem(item.id, { telegram_status: "sent", telegram_error: null, sent_at: new Date().toISOString() });
      }
    } else {
      await sendMessage(chatId, HELP);
    }
  } catch (e) {
    await sendMessage(chatId, "Xatolik: " + (e as Error).message).catch(() => {});
  }
  return NextResponse.json({ ok: true });
}
