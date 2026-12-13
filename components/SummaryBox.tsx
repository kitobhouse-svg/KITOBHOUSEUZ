import { fmtDate } from "@/lib/kinds";
import type { AiSummary } from "@/lib/personal";
import { removeSummary, sendSummaryToTelegram } from "@/app/personal-actions";

export default function SummaryBox({
  summaries,
  openId,
  backUrl,
  tg,
  aiError,
  children,
}: {
  summaries: AiSummary[];
  openId?: number;
  backUrl: string;
  tg?: string;
  aiError?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="card" id="xulosa" style={{ marginTop: 18 }}>
      <div className="spread" style={{ alignItems: "center" }}>
        <h2 style={{ margin: 0 }}>🧠 Claude xulosasi va professional fikri</h2>
        {children}
      </div>
      {aiError ? (
        <div className="notice small" style={{ marginTop: 12 }}>
          ⚠️ Xulosani tayyorlab bo&apos;lmadi: {aiError}
        </div>
      ) : null}
      {tg === "ok" ? <div className="small muted" style={{ marginTop: 10 }}>Telegramga yuborildi ✅</div> : null}
      {tg === "fail" || tg === "noowner" ? (
        <div className="small" style={{ marginTop: 10, color: "var(--err)" }}>Telegramga yuborib bo&apos;lmadi. Bot ulanganini tekshiring.</div>
      ) : null}
      {summaries.length === 0 ? (
        <p className="small muted" style={{ marginBottom: 0 }}>
          Hali xulosa yo&apos;q. Yozuvlar yig&apos;ilgach, tugmani bosing: Claude hammasini jamlab, o&apos;z fikrini yozadi.
        </p>
      ) : (
        <div style={{ marginTop: 12 }}>
          {summaries.map((s, i) => (
            <details key={s.id} open={openId ? s.id === openId : i === 0} className="sumitem">
              <summary>
                {s.period} <span className="small muted">· {fmtDate(s.created_at)}</span>
              </summary>
              <div className="sumbody">{s.body}</div>
              <div className="row" style={{ marginTop: 10 }}>
                <form action={sendSummaryToTelegram}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="back" value={backUrl} />
                  <button className="ghost" type="submit">📲 Telegramga yuborish</button>
                </form>
                <form action={removeSummary}>
                  <input type="hidden" name="id" value={s.id} />
                  <input type="hidden" name="back" value={backUrl} />
                  <button className="danger" type="submit">O&apos;chirish</button>
                </form>
              </div>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
