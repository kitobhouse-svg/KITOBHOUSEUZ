import Link from "next/link";
import { notFound } from "next/navigation";
import Shell from "@/components/Shell";
import ItemForm from "@/components/ItemForm";
import TgBadge from "@/components/TgBadge";
import { getItem, getSection } from "@/lib/db";
import { deleteItem, sendItemToTelegram, updateItem } from "@/app/actions";
import { fmtDate } from "@/lib/kinds";

export const dynamic = "force-dynamic";

export default async function ItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; id: string }>;
  searchParams: Promise<{ saved?: string; tg?: string }>;
}) {
  const { slug, id } = await params;
  const sp = await searchParams;
  const section = await getSection(slug);
  const item = await getItem(Number(id));
  if (!section || !item || item.section_id !== section.id) notFound();

  return (
    <Shell active={section.kind === "instagram" ? "smm" : section.slug}>
      <div className="small muted"><Link href={section.kind === "instagram" ? "/smm/postlar" : `/s/${section.slug}`}>← {section.kind === "instagram" ? "SMM · Instagram postlar" : section.title}</Link></div>
      <div className="spread" style={{ marginTop: 8 }}>
        <div>
          <h1>#{item.id} · {item.title}</h1>
          <p className="sub">
            Yaratilgan: {fmtDate(item.created_at)} · Yangilangan: {fmtDate(item.updated_at)}
            {item.sent_at ? <> · Telegramga: {fmtDate(item.sent_at)}</> : null}
          </p>
        </div>
        <div className="row">
          <TgBadge s={item.telegram_status} />
          <form action={sendItemToTelegram}>
            <input type="hidden" name="id" value={item.id} />
            <input type="hidden" name="slug" value={section.slug} />
            <button type="submit">📲 Telegramga yuborish</button>
          </form>
        </div>
      </div>

      {sp.saved ? <div className="notice small" style={{ marginBottom: 14 }}>✅ Saqlandi</div> : null}
      {sp.tg === "ok" ? <div className="notice small" style={{ marginBottom: 14 }}>✅ Telegramga fayl qilib yuborildi</div> : null}
      {sp.tg === "noowner" ? (
        <div className="notice small" style={{ marginBottom: 14 }}>
          Telegram hali ulanmagan. <Link href="/sozlamalar"><b>Sozlamalar</b></Link> sahifasida ulang.
        </div>
      ) : null}
      {sp.tg === "fail" || item.telegram_status === "failed" ? (
        <div className="notice small" style={{ marginBottom: 14 }}>⚠️ Yuborilmadi: {item.telegram_error}</div>
      ) : null}

      {item.image_urls.length ? (
        <div className="thumbs" style={{ marginBottom: 14 }}>
          {item.image_urls.map((u) => (
            // eslint-disable-next-line @next/next/no-img-element
            <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} alt="" /></a>
          ))}
        </div>
      ) : null}

      <div className="card">
        <ItemForm section={section} item={item} action={updateItem} submitLabel="O'zgarishlarni saqlash" />
      </div>

      <form action={deleteItem} style={{ marginTop: 18 }}>
        <input type="hidden" name="id" value={item.id} />
        <input type="hidden" name="slug" value={section.slug} />
        <button type="submit" className="danger">O&apos;chirish</button>
      </form>
    </Shell>
  );
}
