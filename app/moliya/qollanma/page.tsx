import Shell from "@/components/Shell";
import MoliyaTabs from "@/components/fin/MoliyaTabs";
import Ico from "@/components/Ico";

export const dynamic = "force-static";

const CHAT: [string, string][] = [
  ["45 ming tushlik, karta", "Chiqim 45 000 so'm, «Kafe va restoran», Karta hisobidan, bugungi sana."],
  ["Taksi 28 ming", "Hisob aytilmasa, Naqd puldan yoziladi (yoki bir marta so'raladi)."],
  ["Kecha bozorga 320 ming, naqd", "«Kecha», «15-dekabr» kabi sanalar tushuniladi."],
  ["Oylik tushdi 12 mln, karta", "Kirim, «Ish haqi», Karta hisobiga."],
  ["Kartadan naqdga 500 ming oldim", "O'tkazma: Karta → Naqd pul. Kirim ham, chiqim ham emas."],
  ["100$ ni 1 285 000 so'mga sotdim", "O'tkazma: Dollar hisob → so'm hisob, ikki summa bilan."],
  ["Azizga 2 mln qarz berdim, 1-martgacha, naqd", "Qarz: Aziz menga qarzdor, muddat 1-mart, Naqd puldan chiqadi."],
  ["Aziz 500 ming qaytardi", "Shu qarzga to'lov yoziladi, qoldig'i kamayadi."],
  ["Bankdan 20 mln kredit oldim, har oy 15-sanada 1,2 mln", "Qarz (men qarzdorman) va oylik doimiy to'lov."],
  ["Ijara har oy 5-sanada 4 mln, karta", "Doimiy to'lov qo'shiladi, sana kelganda eslatiladi."],
  ["Mashina uchun 300 ming ajratdim", "Maqsadga ajratma: pul hisobda qoladi, lekin «band» deb belgilanadi."],
  ["Karta 3 450 000, naqd 820 000", "Haftalik tekshiruv: farq bo'lsa sizga aytiladi, faqat roziligingiz bilan tuzatiladi."],
  ["moliya xulosasi", "Shu oy bo'yicha professional tahlil va tavsiyalar."],
];

export default function QollanmaPage() {
  return (
    <Shell active="moliya">
      <h1 className="ptitle"><Ico e="❓" size={44} /> Qo&apos;llanma</h1>
      <p className="sub">Moliya bo&apos;limi qanday ishlaydi va chatda qanday yozish kerak.</p>
      <MoliyaTabs active="qollanma" />

      <div className="card">
        <h2>Boshlash uchun bir marta</h2>
        <ol className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li><b>Hisoblar</b> bo&apos;limida har bir hamyon, karta va dollar uchun hisob oching va bugungi qoldiqni «boshlang&apos;ich qoldiq» qilib yozing. Boshlang&apos;ich qoldiq keyin o&apos;zgartirilmaydi, hammasi yozuvlardan hisoblanadi.</li>
          <li><b>Doimiy to&apos;lovlar</b>ga oylik, ijara, kommunal, internet, kredit kabi har oy takrorlanadigan kirim-chiqimlarni kiriting.</li>
          <li><b>Qarzlar</b>ga bergan va olgan qarzlaringizni muddati bilan yozing.</li>
          <li><b>Maqsadlar</b>da birinchi navbatda favqulodda zaxira (3–6 oylik xarajat) maqsadini oching.</li>
          <li>Birinchi oy oxirida <b>Byudjet</b> sahifasida «O&apos;rtacha xarajatdan taklif» tugmasini bosing va limitlarni o&apos;zingizga moslang.</li>
        </ol>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h2>Har kuni</h2>
        <p className="small" style={{ marginTop: 0 }}>
          Har bir xarajat va kirimni chatga bir qatorda yozing: <b>summa, nima uchun, qaysi hisobdan</b>. Claude uni to&apos;g&apos;ri toifa va hisobga yozib, bir qatorda tasdiqlaydi. Summa, kirim yoki chiqimligi, sana noaniq bo&apos;lsa, bitta qisqa savol beradi.
        </p>
        <div className="stack">
          {CHAT.map(([say, what]) => (
            <div key={say} className="lrow small">
              <div><b>«{say}»</b></div>
              <div className="muted">{what}</div>
            </div>
          ))}
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>Summani «45 ming», «45 000», «1,5 mln», «$100» ko&apos;rinishida yozish mumkin.</p>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h2>Har hafta (5 daqiqa)</h2>
        <p className="small" style={{ margin: 0 }}>
          Haftada bir marta hamyon va kartadagi haqiqiy pulni chatga yozing yoki <b>Hisoblar → Qoldiqni tekshirish</b>dan kiriting. Hisobdagi va haqiqiy pul farq qilsa, demak biror yozuv tushib qolgan: avval eslab ko&apos;ring, topilmasa «Qoldiq tuzatish» bilan tenglashtiring.
        </p>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h2>Har oy oxirida</h2>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li><b>Oylik hisobot</b>ni oching: kirim, chiqim, jamg&apos;arma ulushi, 50/30/20 tahlili va o&apos;tgan oy bilan farq.</li>
          <li>«✨ Xulosa» tugmasini bosing yoki chatda «moliya xulosasi» deb yozing.</li>
          <li>Keyingi oy byudjetini «Oldingi oydan nusxa» yoki «O&apos;rtacha xarajatdan taklif» bilan tayyorlang.</li>
        </ul>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <h2>Asosiy qoidalar</h2>
        <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>
          <li><b>O&apos;tkazma</b> (kartadan naqdga, dollar sotish) kirim ham, chiqim ham emas, shuning uchun alohida yoziladi.</li>
          <li><b>Qarzning asosiy summasi</b> kirim-chiqim emas. Faqat foiz yoki jarima «Kredit foizi» chiqimi bo&apos;ladi.</li>
          <li><b>Maqsadga ajratma</b> pulni hisobdan olmaydi, faqat «band» qiladi. Shunda erkin pulingiz qancha ekanini ko&apos;rasiz.</li>
          <li><b>Biznes</b> (Kitob House) xarajatlari alohida guruhda, shaxsiy tahlil va 50/30/20 hisobiga kirmaydi.</li>
          <li><b>50/30/20</b>: kirimning ko&apos;pi bilan 50% zarur xarajat, 30% ixtiyoriy, kamida 20% jamg&apos;arma.</li>
          <li><b>Favqulodda zaxira</b>: kamida 3, yaxshisi 6 oylik zarur xarajat. Bosh sahifada necha oyga yetishi ko&apos;rinadi.</li>
          <li>Dollar hisoblar umumiy boylikka Markaziy bank kursida qo&apos;shiladi. Kursni <b>Sozlash</b>da qo&apos;lda ham berish mumkin.</li>
        </ul>
      </div>
    </Shell>
  );
}
