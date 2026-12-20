import Link from "next/link";
import Shell from "@/components/Shell";
import Calculator from "./Calculator";
import CopyCode from "./CopyCode";

/** Ilhom bergan MXIK kodlari (2026-12-17). */
const MXIK = { kitob: "04901001001000000", bloknot: "04820008001000000" };
import { TARIFF_DATE } from "@/lib/uzum-tariff";
import Ico, { IcoText } from "@/components/Ico";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ tur?: string }> }) {
  const sp = await searchParams;
  const kind = sp.tur === "bloknot" ? "bloknot" : "kitob";
  return (
    <Shell active="uzum">
      <h1 className="ptitle"><Ico e="🧮" size={44} /> Uzum narx kalkulyatori</h1>
      <p className="sub">Kelish narxi, Uzum ushlab qoladigan hamma to&apos;lov va sizga qoladigan sof foyda. Tariflar Uzum faylidan ({TARIFF_DATE}).</p>
      <nav className="ftabs" aria-label="Uzum">
        <Link href="/biznes/uzum"><IcoText text="← Uzum" /></Link>
        <Link href="/biznes/uzum/kalkulyator?tur=kitob" className={kind === "kitob" ? "on" : ""}><IcoText text="📚 Kitob" /></Link>
        <Link href="/biznes/uzum/kalkulyator?tur=bloknot" className={kind === "bloknot" ? "on" : ""}><IcoText text="📒 Bloknot" /></Link>
      </nav>
      <CopyCode label={kind === "kitob" ? "Kitob uchun MXIK kodi" : "Bloknot uchun MXIK kodi"} code={MXIK[kind]} />
      <div style={{ height: 14 }} />
      <Calculator key={kind} kind={kind} />
    </Shell>
  );
}
