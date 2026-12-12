import { kindOf } from "@/lib/kinds";
import type { Item, Section } from "@/lib/db";

export default function ItemForm({
  section,
  item,
  action,
  submitLabel,
}: {
  section: Section;
  item?: Item;
  action: (fd: FormData) => Promise<void>;
  submitLabel: string;
}) {
  const k = kindOf(section.kind);
  return (
    <form action={action} className="stack">
      <input type="hidden" name="section_id" value={section.id} />
      <input type="hidden" name="slug" value={section.slug} />
      {item ? <input type="hidden" name="id" value={item.id} /> : null}
      <div className="fields">
        <div>
          <label>Sarlavha</label>
          <input name="title" defaultValue={item?.title ?? ""} required />
        </div>
        <div>
          <label>Holati</label>
          <select name="status" defaultValue={item?.status ?? k.statuses[0]}>
            {k.statuses.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
            {item && !(k.statuses as readonly string[]).includes(item.status) ? (
              <option value={item.status}>{item.status}</option>
            ) : null}
          </select>
        </div>
        {section.kind === "sales" ? (
          <div>
            <label>Summa (so&apos;m)</label>
            <input name="amount" inputMode="decimal" defaultValue={item?.amount ?? ""} />
          </div>
        ) : null}
        {section.kind === "plans" || section.kind === "instagram" ? (
          <div>
            <label>{section.kind === "plans" ? "Muddat" : "Joylash sanasi"}</label>
            <input name="due_date" type="date" defaultValue={item?.due_date ?? ""} />
          </div>
        ) : null}
      </div>
      <div>
        <label>{k.bodyLabel}</label>
        <textarea name="body" defaultValue={item?.body ?? ""} rows={section.kind === "instagram" ? 10 : 6} />
      </div>
      <div className="fields">
        <div>
          <label>{section.kind === "instagram" ? "Heshteglar (vergul yoki qator bilan)" : "Teglar"}</label>
          <input name="tags" defaultValue={item?.tags.join(", ") ?? ""} placeholder="kitob, toshkent" />
        </div>
        {section.kind === "instagram" ? (
          <div>
            <label>Rasm havolalari (har qatorda bitta, https://)</label>
            <textarea name="image_urls" rows={3} style={{ minHeight: 70 }} defaultValue={item?.image_urls.join("\n") ?? ""} />
          </div>
        ) : null}
      </div>
      <div>
        <button type="submit">{submitLabel}</button>
      </div>
    </form>
  );
}
