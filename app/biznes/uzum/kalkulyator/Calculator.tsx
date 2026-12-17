"use client";

import { useEffect, useMemo, useState } from "react";
import {
  BOOK_CATS,
  FREE_NEW_STOCK_DAYS,
  LOG_BASE,
  LOG_MAX,
  LOG_PER_L,
  NOTEBOOK_COMMISSION,
  PAPER_CATS,
  STORAGE_MAX_DAY,
  calc,
  recommend,
  storageRate,
  type Cat,
  type Inputs,
  type Scheme,
} from "@/lib/uzum-tariff";

type Kind = "kitob" | "bloknot";

type State = {
  cat: string; // toifa id yoki "custom"
  commission: string;
  scheme: Scheme;
  cost: string;
  price: string;
  l: string; w: string; h: string;
  days: string;
  extra: string;
  tax: string;
  discount: string;
  targetMode: "sum" | "pct";
  target: string;
};

const DEFAULTS: Record<Kind, State> = {
  kitob: { cat: "custom", commission: "20", scheme: "FBO", cost: "", price: "", l: "210", w: "140", h: "25", days: "60", extra: "0", tax: "0", discount: "20", targetMode: "pct", target: "25" },
  bloknot: { cat: "custom", commission: String(NOTEBOOK_COMMISSION), scheme: "FBO", cost: "", price: "", l: "210", w: "148", h: "15", days: "60", extra: "0", tax: "0", discount: "20", targetMode: "pct", target: "30" },
};

const som = (n: number) => (Number.isFinite(n) ? Math.round(n).toLocaleString("ru-RU").replace(/\u00a0/g, " ") : "—") + " so'm";
const num = (s: string) => {
  const v = parseFloat(String(s).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(v) ? v : 0;
};
const pct = (n: number) => `${n.toFixed(1).replace(/\.0$/, "")}%`;

export default function Calculator({ kind }: { kind: Kind }) {
  const cats: Cat[] = kind === "kitob" ? BOOK_CATS : PAPER_CATS;
  const storeKey = `uzum-kalk-${kind}-v2`;
  const rateOf = (c: Cat) => c.fbo ?? c.fbs;
  const groups = useMemo(() => {
    const m = new Map<number, Cat[]>();
    for (const c of cats) m.set(rateOf(c), [...(m.get(rateOf(c)) ?? []), c]);
    return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([r, l]) => [r, l.sort((x, y) => x.name.localeCompare(y.name))] as [number, Cat[]]);
  }, [cats]);
  const minRate = groups[0]?.[0];
  const [s, setS] = useState<State>(DEFAULTS[kind]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storeKey);
      if (raw) setS({ ...DEFAULTS[kind], ...JSON.parse(raw) });
    } catch {}
    setLoaded(true);
  }, [storeKey, kind]);
  useEffect(() => {
    if (loaded) localStorage.setItem(storeKey, JSON.stringify(s));
  }, [s, loaded, storeKey]);

  const set = (k: keyof State) => (e: { target: { value: string } }) => setS((p) => ({ ...p, [k]: e.target.value }));

  const pickCat = (id: string) => {
    if (id === "custom") return setS((p) => ({ ...p, cat: id }));
    const c = cats.find((x) => String(x.id) === id);
    if (!c) return;
    const scheme: Scheme = c.fbo === null ? "FBS" : s.scheme;
    const v = scheme === "FBO" ? (c.fbo ?? c.fbs) : c.fbs;
    setS((p) => ({ ...p, cat: id, scheme, commission: String(v) }));
  };
  const pickScheme = (scheme: Scheme) => {
    const c = cats.find((x) => String(x.id) === s.cat);
    if (c && scheme === "FBO" && c.fbo === null) return;
    setS((p) => ({ ...p, scheme, commission: c ? String(scheme === "FBO" ? c.fbo : c.fbs) : p.commission }));
  };

  const inp: Inputs = {
    cost: num(s.cost),
    price: num(s.price),
    commission: num(s.commission),
    scheme: s.scheme,
    l: num(s.l), w: num(s.w), h: num(s.h),
    days: num(s.days),
    extra: num(s.extra),
    tax: num(s.tax),
  };
  const r = useMemo(() => calc(inp), [JSON.stringify(inp)]); // eslint-disable-line react-hooks/exhaustive-deps
  const targetSum = s.targetMode === "pct" ? (inp.cost * num(s.target)) / 100 : num(s.target);
  const rec = useMemo(() => recommend(inp, targetSum, num(s.discount)), [JSON.stringify(inp), targetSum, s.discount]); // eslint-disable-line react-hooks/exhaustive-deps
  const hasPrice = inp.price > 0;
  const hasCost = inp.cost > 0;
  const rate = storageRate(inp.days);
  const tone = r.profit > 0 ? "kin" : r.profit < 0 ? "kout" : "";

  return (
    <div className="stack">
      <div className="card">
        <h2>1. Tovar va narx</h2>
        <div className="fields">
          <div>
            <label>Kelish narxi (1 dona)</label>
            <input inputMode="numeric" value={s.cost} onChange={set("cost")} placeholder="masalan 30000" />
          </div>
          <div>
            <label>Uzumda sotmoqchi bo&apos;lgan narx</label>
            <input inputMode="numeric" value={s.price} onChange={set("price")} placeholder="masalan 59000" />
          </div>
          <div>
            <label>Ish sxemasi</label>
            <div className="seg">
              {(["FBO", "FBS"] as Scheme[]).map((x) => (
                <label key={x}>
                  <input type="radio" name="scheme" checked={s.scheme === x} onChange={() => pickScheme(x)} />
                  <span>{x === "FBO" ? "FBO (Uzum ombori)" : "FBS (o'z omborim)"}</span>
                </label>
              ))}
            </div>
          </div>
        </div>
        <div className="fields" style={{ marginTop: 12 }}>
          <div style={{ gridColumn: "span 2" }}>
            <label>Uzum toifasi</label>
            <select value={s.cat} onChange={(e) => pickCat(e.target.value)}>
              <option value="custom">{kind === "kitob" ? "Umumiy kitob — asosiy stavka 20%" : "Bloknotlar — 20,5% (Uzum kabinetidan)"}</option>
              {groups.map(([rate, list]) => (
                <optgroup key={rate} label={`${rate}%${rate === minRate ? " — eng arzon" : ""}`}>
                  {list.map((c) => (
                    <option key={c.id} value={c.id}>
                      {rate === minRate ? "★ " : ""}{c.name} — {c.fbo === null ? `faqat FBS ${c.fbs}%` : `${c.fbo}%`}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <label>Komissiya, %</label>
            <input inputMode="decimal" value={s.commission} onChange={(e) => setS((p) => ({ ...p, commission: e.target.value }))} />
          </div>
        </div>
        <div className="fields mfields" style={{ marginTop: 12 }}>
          <div>
            <label>Uzunligi, mm</label>
            <input inputMode="numeric" value={s.l} onChange={set("l")} />
          </div>
          <div>
            <label>Eni, mm</label>
            <input inputMode="numeric" value={s.w} onChange={set("w")} />
          </div>
          <div>
            <label>Qalinligi, mm</label>
            <input inputMode="numeric" value={s.h} onChange={set("h")} />
          </div>
          {s.scheme === "FBO" ? (
            <div>
              <label>Omborda turadi, kun</label>
              <input inputMode="numeric" value={s.days} onChange={set("days")} />
            </div>
          ) : null}
        </div>
        <details style={{ marginTop: 12 }}>
          <summary className="small muted" style={{ cursor: "pointer" }}>Qo&apos;shimcha xarajatlar (ixtiyoriy)</summary>
          <div className="fields mfields" style={{ marginTop: 10 }}>
            <div>
              <label>Qadoq, omborga eltish (1 dona)</label>
              <input inputMode="numeric" value={s.extra} onChange={set("extra")} />
            </div>
            <div>
              <label>Soliq, % sotuvdan</label>
              <input inputMode="decimal" value={s.tax} onChange={set("tax")} />
            </div>
          </div>
        </details>
      </div>

      <div className="kpis">
        <div className={`card ${hasPrice && hasCost ? tone : ""}`}>
          <div className="small">Sizga qoladigan sof foyda</div>
          <div className="kv">{hasPrice && hasCost ? som(r.profit) : "—"}</div>
          <div className="small">{hasPrice && hasCost ? `Sotuvdan ${pct(r.margin)} · kelish narxiga ${pct(r.markup)}` : "Kelish va sotuv narxini kiriting"}</div>
        </div>
        <div className="card">
          <div className="small muted">Uzum ushlab qoladi</div>
          <div className="kv">{hasPrice ? som(r.uzumTotal) : "—"}</div>
          <div className="small muted">{hasPrice ? `Narxning ${pct((r.uzumTotal / inp.price) * 100)} qismi` : " "}</div>
        </div>
        <div className="card">
          <div className="small muted">Uzum sizga o&apos;tkazadi</div>
          <div className="kv">{hasPrice ? som(r.payout) : "—"}</div>
          <div className="small muted">1 dona sotilganda</div>
        </div>
      </div>

      <div className="card">
        <h2>2. Hisob-kitob (1 dona)</h2>
        <table className="tbl">
          <tbody>
            <tr><td>Uzumdagi sotuv narxi</td><td style={{ textAlign: "right" }}><b>{som(inp.price)}</b></td></tr>
            <tr><td>− Komissiya ({pct(inp.commission)})</td><td style={{ textAlign: "right" }}>{som(r.commission)}</td></tr>
            <tr><td>− Logistika ({r.lit > 0 ? `${r.lit} litr` : "o'lcham yo'q"})</td><td style={{ textAlign: "right" }}>{som(r.logistics)}</td></tr>
            {s.scheme === "FBO" ? (
              <tr>
                <td>− Saqlash ({r.storage > 0 ? `${som(r.storageDaily)}/kun × ${Math.max(0, Math.round(inp.days) - FREE_NEW_STOCK_DAYS)} kun` : `${FREE_NEW_STOCK_DAYS} kungacha bepul`})</td>
                <td style={{ textAlign: "right" }}>{som(r.storage)}</td>
              </tr>
            ) : null}
            <tr><td><b>= Uzum o&apos;tkazadigan pul</b></td><td style={{ textAlign: "right" }}><b>{som(r.payout)}</b></td></tr>
            {r.tax ? <tr><td>− Soliq ({pct(inp.tax)})</td><td style={{ textAlign: "right" }}>{som(r.tax)}</td></tr> : null}
            {r.extra ? <tr><td>− Qadoq va eltish</td><td style={{ textAlign: "right" }}>{som(r.extra)}</td></tr> : null}
            <tr><td>− Kelish narxi</td><td style={{ textAlign: "right" }}>{som(inp.cost)}</td></tr>
            <tr><td><b>= Sof foyda</b></td><td style={{ textAlign: "right", color: r.profit < 0 ? "var(--err)" : "var(--ok)" }}><b>{som(r.profit)}</b></td></tr>
          </tbody>
        </table>
        {hasCost ? <p className="small muted" style={{ marginBottom: 0 }}>Zarar qilmaslik uchun eng past narx: <b>{som(rec.breakeven)}</b>.</p> : null}
      </div>

      <div className="card">
        <h2>3. Aksiyani hisobga olgan tavsiya narx</h2>
        <div className="fields mfields">
          <div>
            <label>Aksiyada chegirma, %</label>
            <input inputMode="decimal" value={s.discount} onChange={set("discount")} />
          </div>
          <div>
            <label>Kamida qolsin</label>
            <div className="seg">
              <label><input type="radio" name="tm" checked={s.targetMode === "pct"} onChange={() => setS((p) => ({ ...p, targetMode: "pct" }))} /><span>% kelishdan</span></label>
              <label><input type="radio" name="tm" checked={s.targetMode === "sum"} onChange={() => setS((p) => ({ ...p, targetMode: "sum" }))} /><span>so&apos;m</span></label>
            </div>
          </div>
          <div>
            <label>{s.targetMode === "pct" ? "Foyda, % (kelish narxiga)" : "Foyda, so'm"}</label>
            <input inputMode="decimal" value={s.target} onChange={set("target")} />
          </div>
        </div>
        {hasCost ? (
          <div className="kpis" style={{ marginTop: 14 }}>
            <div className="card kin">
              <div className="small">Uzumga qo&apos;yish uchun tavsiya narx</div>
              <div className="kv">{som(rec.card)}</div>
              <div className="small">Aksiyasiz foyda: {som(rec.atFull.profit)}</div>
            </div>
            <div className="card">
              <div className="small muted">Aksiyada mijoz to&apos;laydi (−{pct(num(s.discount))})</div>
              <div className="kv">{som(rec.promo)}</div>
              <div className="small muted">Aksiyada foyda: {som(rec.atPromo.profit)} (maqsad {som(targetSum)})</div>
            </div>
          </div>
        ) : <p className="small muted">Tavsiya uchun kelish narxini kiriting.</p>}
        <p className="small muted" style={{ marginBottom: 0 }}>
          Qanday hisoblanadi: komissiya aksiyadagi (chegirmali) narxdan olinadi, logistika va saqlash esa narxga bog&apos;liq emas. Shuning uchun avval aksiya narxi topiladi: (kelish narxi + logistika + saqlash + qo&apos;shimcha + maqsad foyda) ÷ (1 − komissiya − soliq). Keyin uni chegirmaga bo&apos;lib, kartochka narxi chiqadi va 1000 so&apos;mga yuqoriga yaxlitlanadi. Shu narx qo&apos;yilsa, {pct(num(s.discount))} aksiyada ham kamida maqsad foyda qoladi.
        </p>
      </div>

      {kind === "kitob" ? (
        <details className="card">
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>Kitob toifalari va komissiya foizi (arzonidan boshlab)</summary>
          <p className="small muted">Komissiya kartochka qaysi toifaga qo&apos;yilganiga qarab olinadi. Kitob mazmuniga mos keladigan eng arzon toifani tanlang: umuman mos kelmasa, Uzum kartochkani boshqa toifaga ko&apos;chirishi mumkin. Qatorni bossangiz, kalkulyator shu toifa bilan hisoblaydi.</p>
          <table className="tbl">
            <thead><tr><th>Toifa</th><th style={{ textAlign: "right" }}>Komissiya</th></tr></thead>
            <tbody>
              {groups.flatMap(([rate, list]) =>
                list.map((c) => (
                  <tr key={c.id} onClick={() => pickCat(String(c.id))} style={{ cursor: "pointer", fontWeight: s.cat === String(c.id) ? 700 : 400 }}>
                    <td>{c.name}{c.fbo === null ? " (faqat FBS)" : ""}</td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      {rate === minRate ? <span className="badge ok" style={{ marginRight: 6 }}>eng arzon</span> : null}
                      {rate}%
                    </td>
                  </tr>
                )),
              )}
            </tbody>
          </table>
          <p className="small muted" style={{ marginBottom: 0 }}>Bu ro&apos;yxatda Uzum faylining menga kelgan nusxasidagi {cats.length} ta kitob toifasi bor: faylning qolgan qismi kesilgan. Toifangiz bu yerda bo&apos;lmasa, foizini Uzum kabinetidan ko&apos;rib, komissiya maydoniga yozing.</p>
        </details>
      ) : null}

      <details className="card">
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>Uzum tariflari (fayldan)</summary>
        <ul className="small" style={{ paddingLeft: 18, marginBottom: 0 }}>
          <li><b>Komissiya</b> sotuv narxidan foizda, toifaga qarab. Kitoblarda asosan 17,5–22%, ko&apos;pi 18–20%. Faylda chegirmadan keyingi foiz olindi.</li>
          <li><b>Logistika</b> har bir sotilgan dona uchun, FBO va FBS ikkalasida: 1 litrgacha {som(LOG_BASE)}, har qo&apos;shimcha litr +{som(LOG_PER_L)}, eng ko&apos;pi {som(LOG_MAX)}. Hajm = uzunlik × eni × qalinligi ÷ 1 000 000, butun litrga yuqoriga yaxlitlanadi. O&apos;lcham kiritilmasa Uzum {som(LOG_MAX)} oladi.</li>
          <li><b>Saqlash</b> faqat FBO&apos;da: aylanma 0–60 kun bepul, 61–180 kun 12, 181–360 kun 18, 361+ kun 24 so&apos;m har litr uchun kuniga; 1 dona uchun kuniga eng ko&apos;pi {som(STORAGE_MAX_DAY)}. Kitob va kanselyariyaning yangi stoki {FREE_NEW_STOCK_DAYS} kun bepul. Hozir: {rate.label}.</li>
          <li>Kalkulyator saqlashni taxminan hisoblaydi: kunlik haq × (omborda turgan kun − {FREE_NEW_STOCK_DAYS}).</li>
          {kind === "bloknot" ? (
            <li><b>Bloknot komissiyasi 20,5%:</b> Uzum kabinetidagi Bloknotlar toifasi foizi (17-dekabr). Yuborilgan fayl nusxasida bu qator yo&apos;q edi. Toifa ro&apos;yxatida boshqa qog&apos;oz mahsulotlari ham bor.</li>
          ) : (
            <li>Ro&apos;yxatda kitobingiz toifasi bo&apos;lmasa (fayl nusxasi kesilgan), &quot;Umumiy kitob — 20%&quot; qoldiring yoki aniq foizni yozing.</li>
          )}
        </ul>
      </details>
    </div>
  );
}
