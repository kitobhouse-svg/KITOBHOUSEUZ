// Edge va Node ikkalasida ishlaydigan HMAC yordamchilari (Web Crypto)
const enc = new TextEncoder();

async function hmacHex(secret: string, msg: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(msg));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export const SESSION_COOKIE = "kh_session";

export async function sessionToken() {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return null;
  return hmacHex(pw, "kitobhouse-session-v1");
}

export async function telegramLinkCode() {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return null;
  return (await hmacHex(pw, "kitobhouse-telegram-link-v1")).slice(0, 24);
}

export async function webhookSecret() {
  const t = process.env.TELEGRAM_BOT_TOKEN;
  if (!t) return null;
  return (await hmacHex(t, "kitobhouse-webhook-v1")).slice(0, 48);
}

export async function dbKey() {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return null;
  return hmacHex(pw, "kitobhouse-db-key-v1");
}

export async function sha256Hex(s: string) {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(s));
  return Array.from(new Uint8Array(d))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

// ───────── Xodim sessiyasi ─────────
// Cookie: s1.<id>.<versiya>.<imzo>. Imzo APP_PASSWORD'dan olingan kalit bilan. Versiya bazadagi
// session_version bilan solishtiriladi: xodim o'chirilsa yoki paroli almashsa, eski cookie ishlamaydi.
async function staffSig(id: number, ver: number) {
  const pw = process.env.APP_PASSWORD;
  if (!pw) return null;
  const k = await hmacHex(pw, "kitobhouse-staff-key-v1");
  return (await hmacHex(k, `staff:${id}:${ver}`)).slice(0, 48);
}

export async function staffToken(id: number, ver: number) {
  const sig = await staffSig(id, ver);
  return sig ? `s1.${id}.${ver}.${sig}` : null;
}

export async function verifyStaffToken(tok: string): Promise<{ id: number; ver: number } | null> {
  const m = /^s1\.(\d{1,12})\.(\d{1,9})\.([0-9a-f]{48})$/.exec(tok);
  if (!m) return null;
  const id = Number(m[1]);
  const ver = Number(m[2]);
  const sig = await staffSig(id, ver);
  return sig && safeEqual(sig, m[3]) ? { id, ver } : null;
}
