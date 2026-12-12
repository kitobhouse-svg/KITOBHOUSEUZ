import { NextResponse } from "next/server";
import { db, getItem, getSetting, setSetting } from "@/lib/db";
import { telegramLinkCode, webhookSecret, safeEqual } from "@/lib/auth";
import { sendMessage, sendItemAsFile } from "@/lib/telegram";

export const dynamic = "force-dynamic";

type TgMessage = {
  chat: { id: number; type: string };
  from?: { id: number; username?: string; first_name?: string };
  text?: string;
};

const HELP = [
  "Kitob House boti 📚",
  "",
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

  const sql = db();
  const chatId = msg.chat.id;
  const [cmdRaw, ...args] = msg.text.trim().split(/\s+/);
  const cmd = cmdRaw.split("@")[0].toLowerCase();

  const ownerRows = await sql<{ chat_id: string }[]>`
    select chat_id::text from telegram_chats where is_owner limit 1`;
  const isOwner = ownerRows[0]?.chat_id === String(chatId);

  try {
    if (cmd === "/start") {
      const code = args[0] ?? "";
      const linkCode = await telegramLinkCode();
      if (code && linkCode && safeEqual(code, linkCode)) {
        await sql.begin(async (tx) => {
          await tx`update telegram_chats set is_owner = false where is_owner`;
          await tx`insert into telegram_chats (chat_id, username, first_name, is_owner)
                   values (${chatId}, ${msg.from?.username ?? null}, ${msg.from?.first_name ?? null}, true)
                   on conflict (chat_id) do update set is_owner = true,
                     username = excluded.username, first_name = excluded.first_name`;
        });
        if (!(await getSetting("telegram_linked_at"))) {
          await setSetting("telegram_linked_at", new Date().toISOString());
        }
        await sendMessage(chatId, "✅ Ulandingiz! Endi platformadagi tayyor postlar shu yerga fayl bo'lib keladi.\n\n" + HELP);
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

    if (cmd === "/postlar") {
      const rows = await sql<{ id: number; title: string; status: string; telegram_status: string | null }[]>`
        select i.id::int, i.title, i.status, i.telegram_status
        from items i join sections s on s.id = i.section_id
        where s.kind = 'instagram' order by i.created_at desc limit 10`;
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
        await sql`update items set telegram_status = 'sent', sent_at = now(), updated_at = now() where id = ${item.id}`;
      }
    } else {
      await sendMessage(chatId, HELP);
    }
  } catch (e) {
    await sendMessage(chatId, "Xatolik: " + (e as Error).message).catch(() => {});
  }
  return NextResponse.json({ ok: true });
}
