import Link from "next/link";
import Shell from "@/components/Shell";
import ItemForm from "@/components/ItemForm";
import TgBadge from "@/components/TgBadge";
import { getItems, getSections } from "@/lib/db";
import { createItem } from "@/app/actions";
import { fmtDate } from "@/lib/kinds";
import { SmmHeader, type SmmSearch } from "../_ui";

export const dynamic = "force-dynamic";

// Avvalgi «Instagram postlar» bo'limi: post g'oyalari, matnlar, rasmlar va Telegramga yuborish.
export default async function SmmPosts({ searchParams }: { searchParams: Promise<SmmSearch> }) {
  const sp = await searchParams;
  const section = (await getSections()).find((s) => s.kind === "instagram") ?? null;
  const items = section ? await getItems(section.id) : [];

  return (
    <Shell active="smm">
      <SmmHeader active="postlar" sp={sp} sub="Post g'oyalari, matnlar va rasmlar. Tayyor postni Telegramga fayl qilib yuborish mumkin." />
      {!section ? (
        <div className="notice small">Instagram postlar bo&apos;limi topilmadi.</div>
      ) : (
        <>
          <details className="card" style={{ marginBottom: 14 }}>
            <summary>＋ Yangi post</summary>
            <div style={{ marginTop: 14 }}>
              <ItemForm section={section} action={createItem} submitLabel="Saqlash" />
            </div>
          </details>
          <div className="card item-list" style={{ padding: 0 }}>
            {items.length === 0 ? <div style={{ padding: 16 }} className="muted">Hozircha post yo&apos;q.</div> : null}
            {items.map((i) => (
              <Link key={i.id} href={`/s/${section.slug}/${i.id}`} className="item">
                <div className="spread">
                  <span className="title">#{i.id} · {i.title}</span>
                  <span className="row small">
                    <span className="badge">{i.status}</span>
                    <TgBadge s={i.telegram_status} />
                  </span>
                </div>
                {i.body ? <div className="preview">{i.body}</div> : null}
                <div className="small muted row" style={{ marginTop: 4 }}>
                  {i.due_date ? <span>📅 {i.due_date}</span> : null}
                  {i.image_urls.length ? <span>🖼 {i.image_urls.length}</span> : null}
                  <span>{fmtDate(i.created_at)}</span>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </Shell>
  );
}
