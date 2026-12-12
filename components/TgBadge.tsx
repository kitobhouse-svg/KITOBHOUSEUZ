export default function TgBadge({ s }: { s: string | null }) {
  if (s === "sent") return <span className="badge ok">Telegramga yuborilgan</span>;
  if (s === "queued") return <span className="badge warn">Navbatda</span>;
  if (s === "failed") return <span className="badge err">Yuborilmadi</span>;
  return null;
}
