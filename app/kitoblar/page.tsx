import Shell from "@/components/Shell";
import SummaryBox from "@/components/SummaryBox";
import SubmitButton from "@/components/SubmitButton";
import { getBooks, getSummaries, humanDate, todayTashkent, type AiSummary, type BookNote } from "@/lib/personal";
import { addBookNote, deleteBookNote, summarizeBooks, updateBookNote } from "@/app/personal-actions";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

type SP = { ok?: string; saqlandi?: string; xato?: string; xulosa?: string; aixato?: string; tg?: string };

const stars = (n: number | null) => (n ? "★".repeat(n) + "☆".repeat(5 - n) : "");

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
  const read = books.filter((b) => b.status === "o'qildi");
  const rated = books.filter((b) => b.rating);
  const avg = rated.length ? (rated.reduce((a, b) => a + (b.rating ?? 0), 0) / rated.length).toFixed(1) : "—";
  const year = todayTashkent().slice(0, 4);
  const thisYear = read.filter((b) => b.finished_on?.startsWith(year)).length;
  const genres = Object.entries(
    books.reduce<Record<string, number>>((a, b) => {
      if (b.genre) a[b.genre] = (a[b.genre] ?? 0) + 1;
      return a;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);

  return (
    <Shell active="kitoblar">
      <h1>📖 Kitoblar haqida</h1>
      <p className="sub">O&apos;qigan kitoblaringiz va ular haqidagi fikrlaringiz. Vaqti kelganda Claude hammasini jamlab beradi.</p>
      {err ? <div className="notice small" style={{ marginBottom: 14 }}>⚠️ {err}</div> : null}

      <div className="kpis">
        <div className="card"><div className="muted small">O&apos;qilgan</div><div className="kv">{read.length}</div><div className="small muted">jami yozuv: {books.length}</div></div>
        <div className="card"><div className="muted small">{year}-yilda</div><div className="kv">{thisYear}</div><div className="small muted">tugatilgan kitob</div></div>
        <div className="card"><div className="muted small">O&apos;rtacha baho</div><div className="kv">{avg}</div><div className="small muted">5 balldan</div></div>
        <div className="card"><div className="muted small">Ko&apos;p o&apos;qilgan janr</div><div className="kv" style={{ fontSize: 17 }}>{genres[0]?.[0] ?? "—"}</div><div className="small muted">{genres.slice(1, 3).map((g) => g[0]).join(", ")}</div></div>
      </div>

      <details className="card" style={{ marginTop: 14 }} open={books.length === 0}>
        <summary>＋ Yangi kitob haqida yozish</summary>
        <div style={{ marginTop: 14 }}>
          <BookForm action={addBookNote} submit="Saqlash" />
        </div>
      </details>
      {sp.ok ? <div className="small muted" style={{ marginTop: 8 }}>Kitob qo&apos;shildi ✅</div> : null}

      <SummaryBox summaries={summaries} openId={Number(sp.xulosa) || undefined} backUrl="/kitoblar" tg={sp.tg} aiError={sp.aixato}>
        <form action={summarizeBooks}>
          <SubmitButton pending="Claude o'qimoqda… (30–60 soniya)">✨ Hammasini jamlab, fikr bildir</SubmitButton>
        </form>
      </SummaryBox>
      {sp.xato === "bosh" ? <div className="notice small" style={{ marginTop: 10 }}>Avval kamida bitta kitob haqida yozing.</div> : null}

      <h2 style={{ marginTop: 26 }}>Kitoblarim</h2>
      <div className="stack">
        {books.length === 0 ? <div className="card muted">Hali kitob yo&apos;q.</div> : null}
        {books.map((b) => (
          <div key={b.id} id={`k${b.id}`} className="card book">
            <div className="spread">
              <div>
                <div className="title" style={{ fontWeight: 700, fontSize: 16 }}>{b.title}</div>
                <div className="small muted">
                  {[b.author, b.genre, b.finished_on ? humanDate(b.finished_on) + " " + b.finished_on.slice(0, 4) : null].filter(Boolean).join(" · ")}
                </div>
              </div>
              <div className="row small">
                {b.rating ? <span className="stars">{stars(b.rating)}</span> : null}
                <span className={`badge ${b.status === "o'qildi" ? "ok" : b.status === "tashlandi" ? "err" : "warn"}`}>{b.status}</span>
              </div>
            </div>
            {b.thoughts ? <div className="thoughts">{b.thoughts}</div> : <div className="small muted" style={{ marginTop: 8 }}>Fikr hali yozilmagan.</div>}
            {b.quotes ? <blockquote className="quotes">{b.quotes}</blockquote> : null}
            {sp.saqlandi === String(b.id) ? <div className="small muted">Saqlandi ✅</div> : null}
            <details style={{ marginTop: 10 }}>
              <summary className="small">✎ Tahrirlash</summary>
              <div style={{ marginTop: 12 }}>
                <BookForm action={updateBookNote} submit="O'zgarishlarni saqlash" book={b} />
                <form action={deleteBookNote} style={{ marginTop: 10 }}>
                  <input type="hidden" name="id" value={b.id} />
                  <button className="danger" type="submit">Kitobni o&apos;chirish</button>
                </form>
              </div>
            </details>
          </div>
        ))}
      </div>
    </Shell>
  );
}

function BookForm({ action, submit, book }: { action: (fd: FormData) => Promise<void>; submit: string; book?: BookNote }) {
  return (
    <form action={action} className="stack">
      {book ? <input type="hidden" name="id" value={book.id} /> : null}
      <div className="fields">
        <div>
          <label>Kitob nomi</label>
          <input name="title" required defaultValue={book?.title ?? ""} />
        </div>
        <div>
          <label>Muallif</label>
          <input name="author" defaultValue={book?.author ?? ""} />
        </div>
        <div>
          <label>Janr</label>
          <input name="genre" list="genres" defaultValue={book?.genre ?? ""} placeholder="Biznes, roman, psixologiya…" />
          <datalist id="genres">
            {["Biznes", "Marketing", "Psixologiya", "Shaxsiy rivojlanish", "Moliya", "Roman", "Tarix", "Falsafa", "Din", "Ilmiy-ommabop", "Bolalar", "She'riyat"].map((g) => (
              <option key={g} value={g} />
            ))}
          </datalist>
        </div>
      </div>
      <div className="fields">
        <div>
          <label>Holati</label>
          <select name="status" defaultValue={book?.status ?? "o'qildi"}>
            <option value="o'qildi">o&apos;qildi</option>
            <option value="o'qilmoqda">o&apos;qilmoqda</option>
            <option value="tashlandi">tashlandi</option>
          </select>
        </div>
        <div>
          <label>Bahoyingiz</label>
          <select name="rating" defaultValue={book?.rating ? String(book.rating) : ""}>
            <option value="">—</option>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>{stars(n)} ({n})</option>
            ))}
          </select>
        </div>
        <div>
          <label>Tugatgan sana</label>
          <input name="finished_on" type="date" defaultValue={book?.finished_on ?? ""} />
        </div>
      </div>
      <div>
        <label>Fikrlarim (nima yoqdi, nima o&apos;rgandim, nimaga qo&apos;shilmayman)</label>
        <textarea name="thoughts" rows={8} defaultValue={book?.thoughts ?? ""} />
      </div>
      <div>
        <label>Yoqqan iqtiboslar (ixtiyoriy)</label>
        <textarea name="quotes" rows={3} style={{ minHeight: 70 }} defaultValue={book?.quotes ?? ""} />
      </div>
      <div><SubmitButton pending="Saqlanmoqda…">{submit}</SubmitButton></div>
    </form>
  );
}
