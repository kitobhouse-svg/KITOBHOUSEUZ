import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import Shell from "@/components/Shell";
import ItemForm from "@/components/ItemForm";
import TgBadge from "@/components/TgBadge";
import { getItems, getSection } from "@/lib/db";
import { createItem } from "@/app/actions";
import { fmtDate, fmtMoney } from "@/lib/kinds";
import { OLD_PLANS_SLUG } from "@/lib/directions";

export const dynamic = "force-dynamic";

export default async function SectionPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const section = await getSection(slug);
  if (!section) notFound();
  // Instagram postlar endi SMM bo'limi ichida
  if (section.kind === "instagram") redirect("/smm/postlar");
  const items = await getItems(section.id);
  // Eski bo'sh «Rejalar» bo'limi o'rniga uch yo'nalishli Rejalar sahifasi
  if (section.slug === OLD_PLANS_SLUG && items.length === 0) redirect("/rejalar");
  const total =
    section.kind === "sales"
      ? items.filter((i) => i.status !== "bekor qilindi").reduce((a, i) => a + Number(i.amount ?? 0), 0)
      : 0;

  return (
    <Shell active={section.slug}>
      <h1>{section.icon} {section.title}</h1>
      <p className="sub">{section.description}</p>

      {section.kind === "sales" ? (
        <div className="card" style={{ marginBottom: 14 }}>
          <div className="muted small">Jami (bekor qilinganlarsiz)</div>
          <div style={{ fontSize: 24, fontWeight: 700 }}>{fmtMoney(total)}</div>
        </div>
      ) : null}

      <details className="card" style={{ marginBottom: 14 }}>
        <summary>＋ Yangi yozuv qo&apos;shish</summary>
        <div style={{ marginTop: 14 }}>
          <ItemForm section={section} action={createItem} submitLabel="Saqlash" />
        </div>
      </details>

      <div className="card item-list" style={{ padding: 0 }}>
        {items.length === 0 ? <div style={{ padding: 16 }} className="muted">Bu bo&apos;limda hozircha yozuv yo&apos;q.</div> : null}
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
              {i.amount ? <span>{fmtMoney(i.amount)}</span> : null}
              {i.due_date ? <span>📅 {i.due_date}</span> : null}
              {i.image_urls.length ? <span>🖼 {i.image_urls.length}</span> : null}
              <span>{fmtDate(i.created_at)}</span>
            </div>
          </Link>
        ))}
      </div>
    </Shell>
  );
}
