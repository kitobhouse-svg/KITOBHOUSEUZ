import { headers } from "next/headers";

// Claude bilan gaplashish. Ikki yo'l:
// 1) ANTHROPIC_API_KEY bo'lsa — to'g'ridan-to'g'ri Anthropic API.
// 2) Aks holda Vercel AI Gateway (Vercel'dagi OIDC token yoki AI_GATEWAY_API_KEY bilan).

const GATEWAY_MODEL = process.env.AI_MODEL || "anthropic/claude-sonnet-5.5";
const ANTHROPIC_MODEL = process.env.ANTHROPIC_MODEL || "claude-sonnet-5-5";

export class AiError extends Error {}

export async function askClaude(system: string, user: string, maxTokens = 2500): Promise<{ text: string; model: string }> {
  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  if (anthropicKey) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": anthropicKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: ANTHROPIC_MODEL, max_tokens: maxTokens, system, messages: [{ role: "user", content: user }] }),
      cache: "no-store",
    });
    const json = (await res.json().catch(() => ({}))) as { content?: { type: string; text?: string }[]; error?: { message?: string } };
    if (!res.ok) throw new AiError(`Anthropic: ${json.error?.message ?? res.status}`);
    const text = (json.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("\n").trim();
    return { text, model: ANTHROPIC_MODEL };
  }

  let token = process.env.AI_GATEWAY_API_KEY || "";
  if (!token) {
    try {
      token = (await headers()).get("x-vercel-oidc-token") || "";
    } catch {}
  }
  if (!token) token = process.env.VERCEL_OIDC_TOKEN || "";
  if (!token) throw new AiError("Claude'ga ulanish kaliti topilmadi (AI_GATEWAY_API_KEY yoki ANTHROPIC_API_KEY).");

  const res = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({
      model: GATEWAY_MODEL,
      max_tokens: maxTokens,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as {
    choices?: { message?: { content?: string } }[];
    error?: { message?: string; type?: string } | string;
  };
  if (!res.ok) {
    const msg = typeof json.error === "string" ? json.error : json.error?.message;
    console.error("[ai] gateway error", res.status, msg);
    if (res.status === 403 && /credit card/i.test(msg ?? "")) {
      throw new AiError(
        "saytdagi tugma hali yoqilmagan: Vercel AI Gateway kartani talab qilyapti. Hozircha chatda menga «moliya xulosasi» yoki «kitoblar xulosasi» deb yozing, men jamlab shu yerga qo'yaman.",
      );
    }
    throw new AiError(`AI Gateway (${res.status}): ${msg ?? "javob yo'q"}`);
  }
  return { text: (json.choices?.[0]?.message?.content ?? "").trim(), model: GATEWAY_MODEL };
}
