import Link from "next/link";
import Shell from "@/components/Shell";
import SubmitButton from "@/components/SubmitButton";
import { getBooks, getSummaries, humanDate, todayTashkent, type AiSummary, type BookNote } from "@/lib/personal";
import { deleteBookNote, updateBookNote } from "@/app/personal-actions";
import { quickAddBook } from "./actions";
import Ico from "@/components/Ico";

export const dynamic = "force-dynamic";

// Kitoblar: sodda ko'rinish. Tepada tez qo'shish, keyin uchta raqam, keyin kitoblar ro'yxati.
// Janr va iqtiboslar jadvalda qoladi; ular faqat kitobni tahrirlashda ko'rinadi.

type SP = { ok?: string; saqlandi?: string; h?: string };

const stars = (n: number | null) => (n ? "★".repeat(n) + "☆".repeat(5 - n) : "");
const ST: Record<BookNote["status"], { label: string; cls: string }> = {
  "o'qilmoqda": { label: "O'qilmoqda", cls: "warn" },
  "o'qildi": { label: "O'qildi", cls: "ok" },
  tashlandi: { label: "Tashlandi", cls: "err" },
};
const FILTERS: { key: string; label: string; st?: BookNote["status"] }[] = [
  { key: "", label: "Hammasi" },
  { key: "oqilmoqda", label: "O'qilmoqda", st: "o'qilmoqda" },
  { key: "oqildi", label: "O'qildi", st: "o'qildi" },
];

export default async function KitoblarPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  let books: BookNote[] = [];
  let summaries: AiSummary[] = [];
  let err: string | null = null;
  try {
    [books, summaries] = await Promise.all([getBooks(), getSummaries("kitoblar")]);
  } catch (e) {
    err = (e as Error).message;
  }
  const year = todayTashkent().slice(0, 4);
  const read = books.filter((b) => b.status === "o'qildi");
  const thisYear = read.filter((b) => b.finished_on?.startsWith(year)).length;
  const reading = books.filter((b) => b.status === "o'qilmoqda");
  const f = FILTERS.find((x) => x.key === sp.h) ?? FILTERS[0];
  // O'qilayotganlar tepada, keyin qolganlari (eng yangisi birinchi).
  const shown = (f.st ? books.filter((b) => b.status === f.st) : books).sort(
    (a, b) => Number(b.status === "o'qilmoqda") - Number(a.status === "o'qilmoqda"),
  );
  const last = summaries[0];

  return (
    <Shell active="kitoblar">
      <h1 className="ptitle"><Ico e="📖" size={44} /> Kitoblar</h1>
      <p className="sub">O&apos;qigan kitobingiz va u haqidagi fikringizni yozing.</p>
      {sp.ok ? <div className="flash ok">Kitob qo&apos;shildi ✅</div> : null}
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      {/* 1. Tez qo'shish */}
      <form action={quickAddBook} className="card stack">
        <h2 style={{ margin: 0 }}>＋ Yangi kitob</h2>
        <div className="fields">
          <div>
            <label>Kitob nomi</label>
            <input name="title" required maxLength={200} autoComplete="off" />
          </div>
          <div>
            <label>Muallif</label>
            <input name="author" maxLength={200} autoComplete="off" />
          </div>
          <div>
            <label>Holati</label>
            <select name="status" defaultValue="o'qildi">
              <option value="o'qildi">O&apos;qildi</option>
              <option value="o'qilmoqda">O&apos;qilmoqda</option>
              <option value="tashlandi">Tashlandi</option>
            </select>
          </div>
          <div>
            <label>Baho</label>
            <select name="rating" defaultValue="">
              <option value="">—</option>
              {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{stars(n)}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label>Fikrim</label>
          <textarea name="thoughts" rows={3} style={{ minHeight: 80 }} placeholder="Nima yoqdi, nima o'rgandim" />
        </div>
        <div><SubmitButton pending="Saqlanmoqda…">Saqlash</SubmitButton></div>
      </form>

      {/* 2. Qisqa holat */}
      <div className="kpis" style={{ marginTop: 14, gridTemplateColumns: "repeat(3, 1fr)" }}>
        <div className="card"><div className="muted small">{year}-yilda o&apos;qildi</div><div className="kv">{thisYear}</div></div>
        <div className="card"><div className="muted small">Hozir o&apos;qilmoqda</div><div className="kv">{reading.length}</div></div>
        <div className="card"><div className="muted small">Jami o&apos;qilgan</div><div className="kv">{read.length}</div></div>
      </div>

      {/* 3. Ro'yxat */}
      <div className="spread" style={{ marginTop: 22, alignItems: "center" }}>
        <h2 style={{ margin: 0 }}>Kitoblarim</h2>
        <nav className="seg links">
          {FILTERS.map((x) => (
            <Link key={x.key} href={x.key ? `/kitoblar?h=${x.key}` : "/kitoblar"} className={x.key === f.key ? "on" : ""} scroll={false}>{x.label}</Link>
          ))}
        </nav>
      </div>
      <div className="card" style={{ padding: 0, marginTop: 10 }}>
        {shown.length === 0 ? <div className="small muted" style={{ padding: 16 }}>Hali kitob yo&apos;q.</div> : null}
        {shown.map((b) => (
          <details key={b.id} id={`k${b.id}`} className="prow book" open={sp.saqlandi === String(b.id)}>
            <summary>
              <div className="spread" style={{ alignItems: "center" }}>
                <div style={{ minWidth: 0 }}>
                  <b>{b.title}</b>
                  <div className="small muted">
                    {[b.author, b.finished_on ? `${humanDate(b.finished_on)} ${b.finished_on.slice(0, 4)}` : null].filter(Boolean).join(" · ")}
                  </div>
                </div>
                <div className="row small" style={{ gap: 6 }}>
                  {b.rating ? <span className="stars">{stars(b.rating)}</span> : null}
                  <span className={`badge ${ST[b.status].cls}`}>{ST[b.status].label}</span>
                </div>
              </div>
            </summary>
            <div style={{ marginTop: 10 }}>
              {sp.saqlandi === String(b.id) ? <div className="small muted">Saqlandi ✅</div> : null}
              {b.thoughts ? <div className="thoughts">{b.thoughts}</div> : <div className="small muted">Fikr hali yozilmagan.</div>}
              {b.quotes ? <blockquote className="quotes">{b.quotes}</blockquote> : null}
              <details style={{ marginTop: 10 }}>
                <summary className="small">✎ Tahrirlash</summary>
                <div style={{ marginTop: 12 }}>
                  <EditForm book={b} />
                  <form action={deleteBookNote} style={{ marginTop: 10 }}>
                    <input type="hidden" name="id" value={b.id} />
                    <button className="danger" type="submit">Kitobni o&apos;chirish</button>
                  </form>
                </div>
              </details>
            </div>
          </details>
        ))}
      </div>

      {/* 4. Oxirgi xulosa (chatda "kitoblar xulosasi" deb so'ralganda yoziladi) */}
      {last ? (
        <details className="card" style={{ marginTop: 18 }}>
          <summary><b>🧠 Claude xulosasi</b> <span className="small muted">· {last.period}</span></summary>
          <div className="sumbody" style={{ marginTop: 10 }}>{last.body}</div>
        </details>
      ) : null}
      <p className="small muted" style={{ marginTop: 10 }}>Umumiy xulosa kerak bo&apos;lsa, Claude&apos;ga chatda &quot;kitoblar xulosasi&quot; deb yozing.</p>
    </Shell>
  );
}

function EditForm({ book }: { book: BookNote }) {
  return (
    <form action={updateBookNote} className="stack">
      <input type="hidden" name="id" value={book.id} />
      <div className="fields">
        <div><label>Kitob nomi</label><input name="title" required defaultValue={book.title} /></div>
        <div><label>Muallif</label><input name="author" defaultValue={book.author} /></div>
        <div><label>Janr</label><input name="genre" defaultValue={book.genre} /></div>
      </div>
      <div className="fields">
        <div>
          <label>Holati</label>
          <select name="status" defaultValue={book.status}>
            <option value="o'qildi">O&apos;qildi</option>
            <option value="o'qilmoqda">O&apos;qilmoqda</option>
            <option value="tashlandi">Tashlandi</option>
          </select>
        </div>
        <div>
          <label>Baho</label>
          <select name="rating" defaultValue={book.rating ? String(book.rating) : ""}>
            <option value="">—</option>
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{stars(n)}</option>)}
          </select>
        </div>
        <div><label>Tugatgan sana</label><input name="finished_on" type="date" defaultValue={book.finished_on ?? ""} /></div>
      </div>
      <div><label>Fikrim</label><textarea name="thoughts" rows={6} defaultValue={book.thoughts} /></div>
      <div><label>Iqtiboslar</label><textarea name="quotes" rows={3} style={{ minHeight: 70 }} defaultValue={book.quotes} /></div>
      <div><SubmitButton pending="Saqlanmoqda…">Saqlash</SubmitButton></div>
    </form>
  );
}
