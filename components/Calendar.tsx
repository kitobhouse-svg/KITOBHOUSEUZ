// Kalendar: hafta (7 ustun, rangli bloklar) va oy (to'r). Bugungi kun ajratib ko'rsatiladi.

export type EvTone = "blue" | "violet" | "amber" | "pink" | "teal" | "green";
export type CalEvent = { key: string | number; date: string; title: string; sub?: string; tone: EvTone; done?: boolean; node?: React.ReactNode };

const WD = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
const OY = ["yan", "fev", "mar", "apr", "may", "iyun", "iyul", "avg", "sen", "okt", "noy", "dek"];

const parse = (d: string) => new Date(`${d}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
function add(d: string, n: number) {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + n);
  return iso(x);
}
const wdOf = (d: string) => (parse(d).getUTCDay() + 6) % 7;

/** start: dushanba. node berilsa (masalan, bosiladigan forma) blok o'rniga o'sha chiqadi. */
export function WeekCalendar({ start, today, events, empty = "—", days: given }: { start: string; today: string; events: CalEvent[]; empty?: string; days?: string[] }) {
  const days = given ?? Array.from({ length: 7 }, (_, i) => add(start, i));
  return (
    <div className="wcal" style={days.length < 7 ? { gridTemplateColumns: `repeat(${days.length}, minmax(120px, 1fr))` } : undefined}>
      {days.map((d) => {
        const list = events.filter((e) => e.date === d);
        const w = wdOf(d);
        return (
          <div key={d} className={`wday${d === today ? " today" : ""}${w >= 5 ? " wknd" : ""}`}>
            <div className="wd-h">
              <span className="wd-n">{WD[w]}{d === today ? " · bugun" : ""}</span>
              <span className="wd-d">{Number(d.slice(8))}</span>
            </div>
            {list.length === 0 ? <div className="wd-empty">{empty}</div> : null}
            {list.map((e) =>
              e.node ? (
                <div key={e.key}>{e.node}</div>
              ) : (
                <div key={e.key} className={`ev ev-${e.tone}${e.done ? " done" : ""}`}>
                  {e.title}
                  {e.sub ? <small>{e.sub}</small> : null}
                </div>
              ),
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Oy to'ri. month: YYYY-MM-01. */
export function MonthCalendar({ month, today, events }: { month: string; today: string; events: CalEvent[] }) {
  const first = month;
  const gridStart = add(first, -wdOf(first));
  const m = month.slice(0, 7);
  const cells = Array.from({ length: 42 }, (_, i) => add(gridStart, i));
  // Oxirgi qator butunlay keyingi oyga tushsa, ko'rsatmaymiz
  const used = cells.slice(35).some((d) => d.slice(0, 7) === m) ? cells : cells.slice(0, 35);
  const TONE: Record<EvTone, string> = { blue: "#3b82f6", violet: "#8b5cf6", amber: "#f59e0b", pink: "#ec4899", teal: "#14b8a6", green: "#22c55e" };
  return (
    <div className="mcal">
      {WD.map((w) => <div key={w} className="mh">{w}</div>)}
      {used.map((d) => {
        const list = events.filter((e) => e.date === d);
        return (
          <div key={d} className={`mcell${d.slice(0, 7) !== m ? " out" : ""}${d === today ? " today" : ""}`}>
            <div className="mn">{Number(d.slice(8))}{d.slice(8) === "01" ? ` ${OY[Number(d.slice(5, 7)) - 1]}` : ""}</div>
            {list.slice(0, 3).map((e) => (
              <span key={e.key} className="mdot" style={{ background: TONE[e.tone], opacity: e.done ? 0.5 : 1, textDecoration: e.done ? "line-through" : undefined }} title={e.title}>
                {e.title}
              </span>
            ))}
            {list.length > 3 ? <span className="small muted">+{list.length - 3}</span> : null}
          </div>
        );
      })}
    </div>
  );
}
