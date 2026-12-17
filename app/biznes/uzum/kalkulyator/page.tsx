import Link from "next/link";
import Shell from "@/components/Shell";
import Calculator from "./Calculator";
import { TARIFF_DATE } from "@/lib/uzum-tariff";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ tur?: string }> }) {
  const sp = await searchParams;
  const kind = sp.tur === "bloknot" ? "bloknot" : "kitob";
  return (
    <Shell active="uzum">
      <h1>🧮 Uzum narx kalkulyatori</h1>
      <p className="sub">Kelish narxi, Uzum ushlab qoladigan hamma to&apos;lov va sizga qoladigan sof foyda. Tariflar Uzum faylidan ({TARIFF_DATE}).</p>
      <nav className="ftabs" aria-label="Uzum">
        <Link href="/biznes/uzum">← Uzum</Link>
        <Link href="/biznes/uzum/kalkulyator?tur=kitob" className={kind === "kitob" ? "on" : ""}>📚 Kitob</Link>
        <Link href="/biznes/uzum/kalkulyator?tur=bloknot" className={kind === "bloknot" ? "on" : ""}>📒 Bloknot</Link>
      </nav>
      <Calculator key={kind} kind={kind} />
    </Shell>
  );
}
