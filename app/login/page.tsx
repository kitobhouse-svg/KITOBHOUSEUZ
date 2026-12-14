import { login } from "./actions";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  const configured = Boolean(process.env.APP_PASSWORD);
  return (
    <div className="login">
      <div className="card stack">
        <div>
          <h1 className="brandline">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo.png" alt="" width={18} height={34} className="logo" />
            Ilhom Sharif
          </h1>
          <p className="sub" style={{ margin: 0 }}>Boshqaruv platformasi</p>
        </div>
        {!configured ? (
          <div className="notice small">
            Platforma paroli hali o&apos;rnatilmagan. Vercel loyihasi sozlamalarida <code>APP_PASSWORD</code> nomli
            o&apos;zgaruvchini qo&apos;shing va loyihani qayta joylang.
          </div>
        ) : (
          <form action={login} className="stack">
            <div>
              <label htmlFor="password">Parol</label>
              <input id="password" name="password" type="password" autoComplete="current-password" required />
            </div>
            {e === "1" ? <div className="badge err">Parol noto&apos;g&apos;ri</div> : null}
            {e === "db" ? (
              <div className="badge err">Baza bu parolni tanimadi. Parol o&apos;zgargan bo&apos;lsa, Claude&apos;ga ayting.</div>
            ) : null}
            <button type="submit">Kirish</button>
          </form>
        )}
      </div>
    </div>
  );
}
