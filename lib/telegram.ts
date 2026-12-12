import { getOwnerChat, getQueuedItems, patchItem, type Item } from "@/lib/db";

const API = "https://api.telegram.org";

function token() {
  const t = process.env.TELEGRAM_BOT_TOKEN;
  if (!t) throw new Error("TELEGRAM_BOT_TOKEN o'rnatilmagan");
  return t;
}

export function hasBot() {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN);
}

async function call<T = unknown>(method: string, body: Record<string, unknown> | FormData): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(`${API}/bot${token()}/${method}`, {
    method: "POST",
    headers: isForm ? undefined : { "content-type": "application/json" },
    body: isForm ? body : JSON.stringify(body),
    cache: "no-store",
  });
  const json = (await res.json()) as { ok: boolean; result: T; description?: string };
  if (!json.ok) throw new Error(`Telegram ${method}: ${json.description ?? res.status}`);
  return json.result;
}

export async function getMe() {
  return call<{ id: number; username: string; first_name: string }>("getMe", {});
}

export async function setWebhook(url: string, secret: string) {
  await call("setWebhook", {
    url,
    secret_token: secret,
    allowed_updates: ["message"],
    drop_pending_updates: true,
  });
  await call("setMyCommands", {
    commands: [
      { command: "start", description: "Botni ishga tushirish" },
      { command: "holat", description: "Do'konlar holati: bugun va 7 kun" },
      { command: "postlar", description: "Oxirgi Instagram postlar" },
      { command: "yubor", description: "Postni fayl qilib yuborish: /yubor 12" },
      { command: "yordam", description: "Yordam" },
    ],
  });
}

export async function getWebhookInfo() {
  return call<{ url: string; pending_update_count: number; last_error_message?: string }>(
    "getWebhookInfo",
    {},
  );
}

export async function sendMessage(chatId: string | number, text: string) {
  return call("sendMessage", { chat_id: chatId, text, disable_web_page_preview: true });
}

function postText(item: Item) {
  const parts = [item.body.trim()];
  if (item.tags.length) {
    parts.push(item.tags.map((t) => (t.startsWith("#") ? t : `#${t}`)).join(" "));
  }
  return parts.filter(Boolean).join("\n\n");
}

function fileName(item: Item, ext: string) {
  const base = item.title
    .toLowerCase()
    .replace(/[^a-z0-9а-яёўқғҳ]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return `kitobhouse-${item.id}${base ? "-" + base : ""}.${ext}`;
}

/** Elementni egasiga bitta fayl qilib yuboradi. */
export async function sendItemAsFile(item: Item, chatId: string | number) {
  const text = postText(item);
  const header = `📌 ${item.title}`;
  const fullCaption = text ? `${header}\n\n${text}` : header;

  if (item.image_urls.length > 0) {
    const caption = fullCaption.length <= 1024 ? fullCaption : header;
    if (item.image_urls.length === 1) {
      await call("sendDocument", { chat_id: chatId, document: item.image_urls[0], caption });
    } else {
      const media = item.image_urls.slice(0, 10).map((url, i, arr) => ({
        type: "document",
        media: url,
        ...(i === arr.length - 1 ? { caption } : {}),
      }));
      await call("sendMediaGroup", { chat_id: chatId, media });
    }
    if (fullCaption.length > 1024) {
      await sendTextFile(item, chatId, fullCaption, "↑ Post matni");
    }
    return;
  }
  await sendTextFile(item, chatId, fullCaption, fullCaption.slice(0, 1000));
}

async function sendTextFile(item: Item, chatId: string | number, content: string, caption: string) {
  const form = new FormData();
  form.append("chat_id", String(chatId));
  form.append("caption", caption);
  form.append(
    "document",
    new Blob([content], { type: "text/plain;charset=utf-8" }),
    fileName(item, "txt"),
  );
  await call("sendDocument", form);
}

/** Navbatdagi (queued) barcha elementlarni egasiga yuboradi. */
export async function flushQueue() {
  const owner = await getOwnerChat();
  if (!owner) return { sent: 0, failed: 0, reason: "Telegram egasi hali ulanmagan" };
  const rows = await getQueuedItems(10);
  let sent = 0;
  let failed = 0;
  for (const item of rows) {
    try {
      await sendItemAsFile(item, owner.chat_id);
      await patchItem(item.id, { telegram_status: "sent", telegram_error: null, sent_at: new Date().toISOString() });
      sent++;
    } catch (e) {
      await patchItem(item.id, { telegram_status: "failed", telegram_error: String((e as Error).message).slice(0, 500) });
      failed++;
    }
  }
  return { sent, failed };
}

/** Do'konlar holatini faqat ulangan egaga yuboradi. */
export async function sendShopReport(chatId?: string | number) {
  const { buildShopReport, splitMessage } = await import("@/lib/shop-report");
  const target = chatId ?? (await getOwnerChat())?.chat_id;
  if (!target) return { sent: false, reason: "Telegram egasi hali ulanmagan" };
  const text = await buildShopReport();
  for (const part of splitMessage(text)) await sendMessage(target, part);
  return { sent: true };
}
