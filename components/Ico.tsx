// Rangli, yumaloq iconkalar (emoji o'rniga). Server va client komponentlarda ishlaydi.
// Ma'lumotlarda (bo'limlar jadvali, menyu) icon emoji bo'lib saqlanadi; bu yerda emoji → chiziqli SVG + rang.

type Name =
  | "home" | "calendar" | "user" | "wallet" | "book" | "briefcase" | "chart" | "store" | "receipt" | "cart"
  | "trend" | "box" | "video" | "play" | "camera" | "gear" | "compass" | "folder" | "star" | "logout"
  | "cash" | "bank" | "truck" | "card" | "phone" | "target" | "users" | "calc" | "sparkles" | "list"
  | "note" | "menu" | "plus" | "repeat" | "help" | "chat" | "check" | "clapper" | "pin" | "image" | "brain" | "send" | "alert";

const P: Record<Name, string> = {
  home: "M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z",
  calendar: "M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM8 13h2M14 13h2M8 17h2M14 17h2",
  user: "M20 21a8 8 0 0 0-16 0M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
  wallet: "M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3M3 7h16a2 2 0 0 1 2 2v3h-5a2 2 0 0 0 0 4h5",
  book: "M4 19.5V5a2 2 0 0 1 2-2h14v15H6.5a2.5 2.5 0 0 0 0 5H20M8 7h8M8 11h6",
  briefcase: "M10 6V4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v2M4 6h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1zM3 12h18",
  chart: "M3 3v18h18M8 17v-5M13 17V8M18 17v-9",
  store: "M3 9 4.5 4h15L21 9M3 9v1a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9M5 13v8h14v-8M10 21v-5h4v5",
  receipt: "M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2zM9 8h6M9 12h6M9 16h3",
  cart: "M3 3h2l2.4 12.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6M10 21h.01M18 21h.01",
  trend: "M3 17 9 11l4 4 8-8M15 7h6v6",
  box: "M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8",
  video: "M15 10l5-3v10l-5-3zM3 6h12v12H3z",
  play: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM10 8l6 4-6 4z",
  camera: "M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  compass: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM16 8l-2 6-6 2 2-6z",
  folder: "M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z",
  star: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z",
  logout: "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
  cash: "M2 6h20v12H2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM6 9v.01M18 15v.01",
  bank: "M3 21h18M4 10h16M12 3l9 5H3zM6 10v8M10 10v8M14 10v8M18 10v8",
  truck: "M3 6h11v10H3zM14 9h4l3 3v4h-7M7.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  card: "M3 5h18a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM2 10h20M6 15h4",
  phone: "M7 2h10a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM11 18h2",
  target: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8",
  calc: "M5 2h14a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zM8 6h8v4H8zM8 14h.01M12 14h.01M16 14h.01M8 18h.01M12 18h.01M16 18h.01",
  sparkles: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z",
  list: "M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01",
  note: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
  menu: "M4 6h16M4 12h16M4 18h16",
  plus: "M12 5v14M5 12h14",
  repeat: "M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3",
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01",
  chat: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  check: "M9 11l3 3 8-8M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11",
  clapper: "M4 11h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM4 11 3.3 7.2a1 1 0 0 1 .8-1.2l14-2.5a1 1 0 0 1 1.2.8L20 7",
  pin: "M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12zM12 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  image: "M4 4h16a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 20",
  brain: "M9.5 2A2.5 2.5 0 0 0 7 4.5v.5a3 3 0 0 0-3 3v1a3 3 0 0 0 0 6v1a3 3 0 0 0 3 3h.5A2.5 2.5 0 0 0 12 20V4.5A2.5 2.5 0 0 0 9.5 2zM14.5 2A2.5 2.5 0 0 1 17 4.5v.5a3 3 0 0 1 3 3v1a3 3 0 0 1 0 6v1a3 3 0 0 1-3 3h-.5A2.5 2.5 0 0 1 12 20",
  send: "M22 2 11 13M22 2l-7 20-4-9-9-4z",
  alert: "M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01",
};

export type Tone = "blue" | "violet" | "teal" | "orange" | "pink" | "green" | "amber" | "indigo" | "sky" | "red";

const EMOJI: Record<string, [Name, Tone]> = {
  "🏠": ["home", "blue"], "🗓": ["calendar", "violet"], "📅": ["calendar", "violet"], "👤": ["user", "indigo"],
  "💰": ["wallet", "green"], "📖": ["book", "orange"], "📚": ["book", "orange"], "📒": ["book", "orange"],
  "💼": ["briefcase", "blue"], "📊": ["chart", "sky"], "🏪": ["store", "orange"], "🏬": ["store", "orange"],
  "🧾": ["receipt", "teal"], "🛒": ["cart", "violet"], "📈": ["trend", "teal"], "📦": ["box", "amber"],
  "🎥": ["video", "pink"], "🎬": ["clapper", "pink"], "▶️": ["play", "red"], "▶": ["play", "red"], "📸": ["camera", "pink"],
  "⚙️": ["gear", "indigo"], "⚙": ["gear", "indigo"], "🧭": ["compass", "sky"], "📁": ["folder", "amber"], "⭐": ["star", "amber"],
  "↩︎": ["logout", "red"], "↩": ["logout", "red"], "💸": ["cash", "red"], "💵": ["cash", "green"], "🏦": ["bank", "teal"],
  "🚚": ["truck", "sky"], "💳": ["card", "indigo"], "📱": ["phone", "pink"], "📲": ["phone", "sky"], "🎯": ["target", "red"],
  "👥": ["users", "violet"], "🤝": ["users", "orange"], "🧮": ["calc", "teal"], "✨": ["sparkles", "violet"], "📋": ["list", "blue"],
  "📝": ["note", "violet"], "☰": ["menu", "blue"], "＋": ["plus", "blue"], "➕": ["plus", "blue"], "🔁": ["repeat", "teal"],
  "❓": ["help", "sky"], "❔": ["help", "sky"], "💬": ["chat", "sky"], "✅": ["check", "green"], "📍": ["pin", "red"],
  "🖼": ["image", "pink"], "🧠": ["brain", "violet"], "📤": ["send", "blue"], "⚠️": ["alert", "amber"], "👋": ["sparkles", "amber"],
};

/** Emoji yoki nomdan iconka. size: chip o'lchami (px). plain: faqat chiziq, fonsiz. */
export default function Ico({ e, name, tone, size = 32, plain, className }: { e?: string | null; name?: Name; tone?: Tone; size?: number; plain?: boolean; className?: string }) {
  const hit = name ? ([name, tone ?? "blue"] as [Name, Tone]) : e ? EMOJI[e.trim()] : undefined;
  const t = tone ?? hit?.[1] ?? "blue";
  const inner = Math.round(size * 0.56);
  const cls = `ico t-${t}${plain ? " plain" : ""}${className ? ` ${className}` : ""}`;
  if (!hit) {
    return (
      <span className={cls} style={{ width: size, height: size, fontSize: Math.round(size * 0.55) }} aria-hidden>
        {e?.trim() || "•"}
      </span>
    );
  }
  return (
    <span className={cls} style={{ width: size, height: size }} aria-hidden>
      <svg width={inner} height={inner} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d={P[hit[0]]} />
      </svg>
    </span>
  );
}

/** Matn boshidagi emojini ajratib oladi: "💰 Moliya" → ["💰", "Moliya"]. */
export function splitIcon(s: string): [string | null, string] {
  const m = s.match(/^\s*(\p{Extended_Pictographic}\uFE0F?|[＋➕☰↩]\uFE0E?)\s*(.*)$/u);
  return m ? [m[1], m[2]] : [null, s];
}

/** "🏠 Asosiy" kabi yozuvni iconka + matn qilib chiqaradi. */
export function IcoText({ text, size = 22 }: { text: string; size?: number }) {
  const [e, t] = splitIcon(text);
  return e ? (
    <>
      <Ico e={e} size={size} /> {t}
    </>
  ) : (
    <>{text}</>
  );
}
