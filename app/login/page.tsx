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
              <label htmlFor="login">Login</label>
              <input id="login" name="login" autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="xodimlar uchun" />
              <div className="small muted" style={{ marginTop: 4 }}>Xodim o&apos;z loginini yozadi. Ega bo&apos;sh qoldiradi.</div>
            </div>
            <div>
              <label htmlFor="password">Parol</label>
              <input id="password" name="password" type="password" autoComplete="current-password" required />
            </div>
            {e === "1" ? <div className="badge err">Login yoki parol noto&apos;g&apos;ri</div> : null}
            {e === "lock" ? <div className="badge err">Ko&apos;p marta xato kiritildi. 15 daqiqadan keyin urinib ko&apos;ring.</div> : null}
            {e === "off" ? <div className="badge err">Bu login o&apos;chirib qo&apos;yilgan yoki kirish muddati tugagan. Qayta kiring yoki egaga murojaat qiling.</div> : null}
            {e === "none" ? <div className="badge err">Bu loginga hali birorta bo&apos;lim ochilmagan.</div> : null}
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
