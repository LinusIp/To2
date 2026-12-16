import Link from "next/link";
import { brand } from "@/config/brand";
import { t } from "@/i18n/uz";

// Privacy policy in Uzbek (CLAUDE.md §14 S4), updated for Google-only accounts (docs/plan/registration/google-only-report.md,
// policy version 2026-12-16 = POLICY_VERSION in src/lib/auth/consent.ts — change both together). Email + password and the
// parent-consent email are off for now (src/config/auth.ts); bring their paragraphs back with them.
// TODO(team): lawyer review before production (the report lists the open questions).
const H2 = "font-black text-[22px]";
export default function Privacy() {
  return (
    <main className="mx-auto max-w-[760px] px-4 py-8 text-[16px] leading-[1.6] font-semibold">
      <Link href="/" className="font-extrabold">
        ← {brand.name}
      </Link>
      <h1 className="font-black text-[30px] font-bold">{t.privacy.title}</h1>
      <p className="text-[14px] text-mut">Versiya: 2026-12-16</p>
      <p>
        {brand.name} — maktab o&apos;quvchilari uchun SI ustoz. Biz bolalar ma&apos;lumotlarini juda ehtiyotkorlik bilan saqlaymiz va
        faqat o&apos;qitish uchun zarur bo&apos;lgan eng kam ma&apos;lumotni yig&apos;amiz.
      </p>
      <h2 className={H2}>Nimani saqlaymiz</h2>
      <ul>
        <li>Taxallus (haqiqiy ism shart emas) va sinf.</li>
        <li>Tasodifiy anonim identifikator (cookie) va qurilma identifikatori (ilova o&apos;rnatilganda yaratiladigan tasodifiy raqam).</li>
        <li>Javoblaringiz va har bir mavzu bo&apos;yicha o&apos;zlashtirish darajasi — yo&apos;l xaritasini tuzish uchun.</li>
        <li>Ilovaga qaysi kunlari kirganingiz — o&apos;quvchilar qaytib kelishini bilish va ilovani yaxshilash uchun.</li>
      </ul>
      <h2 className={H2}>Hisob (ixtiyoriy) — Google bilan</h2>
      <p>
        Hisobsiz ham o&apos;qish mumkin — yutuqlar shu qurilmada saqlanadi. «Google bilan davom etish»ni tanlasangiz, yutuqlar hisobingizda
        saqlanadi va istalgan qurilmada ochiladi. Buning uchun Google&apos;dan olib, qo&apos;shimcha saqlaymiz:
      </p>
      <ul>
        <li>Google hisobingizdagi ism (ilovada ism sifatida ko&apos;rinadi);</li>
        <li>Google hisobingizning emaili;</li>
        <li>Google hisobi identifikatori (Google bergan raqam — qaysi hisob ekanini tanish uchun);</li>
        <li>kirish vaqti va qaysi qurilmalardan kirilgani (chiqish uchun).</li>
      </ul>
      <p>
        Google&apos;dan faqat shularni so&apos;raymiz. Surat, kontaktlar, fayllar va Google hisobingizdagi boshqa ma&apos;lumotlarni olmaymiz.
        Parol, telefon raqami, manzil va yosh so&apos;ralmaydi. Hisobdagi o&apos;quv natijalari (javoblar, XP, seriya, mavzular bo&apos;yicha
        daraja) mehmon sifatida yig&apos;ilganlar bilan birlashtiriladi.
      </p>
      <h2 className={H2}>Bolalar va ota-onalar</h2>
      <p>
        {brand.name} maktab o&apos;quvchilari uchun. 16 yoshgacha bo&apos;lgan bola hisob ochishidan oldin ota-onasi bilan maslahatlashishi
        kerak. Hozircha ota-onaga rozilik xati yuborilmaydi; bu imkoniyat keyinroq qo&apos;shiladi va shunda mavjud hisoblar uchun ham
        rozilik so&apos;raladi. Ota-ona istalgan vaqtda farzandining hisobini va barcha ma&apos;lumotlarini o&apos;chirishi mumkin (pastda).
      </p>
      <h2 className={H2}>Ovoz</h2>
      <p>
        Mikrofon faqat siz gapirish tugmasini bosganingizda yozadi va tugmani qo&apos;yib yuborganingizda yoki yana bir bor bosganingizda
        to&apos;xtaydi. Ovoz matnga aylantiriladi va <b>darhol o&apos;chiriladi</b> — biz ovozli yozuvlarni
        saqlamaymiz.
      </p>
      <h2 className={H2}>Nimani qilmaymiz</h2>
      <ul>
        <li>Reklama ko&apos;rsatmaymiz va bolalarni kuzatuvchi (tracking) vositalardan foydalanmaymiz.</li>
        <li>Ma&apos;lumotlarni sotmaymiz.</li>
      </ul>
      <h2 className={H2}>Uchinchi tomonlar</h2>
      <ul>
        <li>Google — faqat «Google bilan davom etish»ni tanlasangiz: Google bizga hisob identifikatori, emailingiz va ismingizni beradi.</li>
        <li>Ovozni matnga va matnni ovozga aylantirish xizmati — ovoz saqlanmaydi.</li>
      </ul>
      <h2 className={H2}>Qurilmalar va chiqish</h2>
      <p>
        Sozlamalar → Hisob sahifasida hisobdan chiqish yoki barcha qurilmalardan birdaniga chiqish mumkin. Kirish 180 kun ishlatilmasa,
        o&apos;zi tugaydi.
      </p>
      <h2 className={H2}>Ma&apos;lumotlar qayerda saqlanadi</h2>
      <p>
        Sinov versiyasida ma&apos;lumotlar bulutli serverda saqlanadi. Ishlab chiqarish versiyasida O&apos;zbekiston fuqarolarining shaxsiy
        ma&apos;lumotlari qonunchilikka muvofiq O&apos;zbekiston hududidagi serverlarda saqlanadi.
      </p>
      <h2 className={H2}>Ma&apos;lumotlarni o&apos;chirish</h2>
      <ul>
        <li>
          Hisob bo&apos;lsa: Sozlamalar → Hisob → «Hisobni o&apos;chirish», yoki brauzerda <Link href="/hisobni-ochirish" className="font-extrabold underline">/hisobni-ochirish</Link> sahifasi.
          Profil, javoblar, XP va barcha kirishlar darhol o&apos;chiriladi.
        </li>
        <li>Hisob bo&apos;lmasa: Sozlamalar → «{t.profile.reset}» shu qurilmadagi barcha ma&apos;lumotni o&apos;chiradi.</li>
        <li>O&apos;chirilgandan keyin faqat ism va emailsiz shifrlangan yozuv qoladi: «hisob o&apos;chirildi».</li>
      </ul>
    </main>
  );
}
