import Link from "next/link";
import { brand } from "@/config/brand";
import { t } from "@/i18n/uz";

// Privacy policy in Uzbek (CLAUDE.md §14 S4), updated for accounts (docs/plan/registration/plan.md, policy version
// 2026-12-08 = POLICY_VERSION in src/lib/auth/consent.ts — change both together). TODO(team): lawyer review before production.
const H2 = "font-black text-[22px]";
export default function Privacy() {
  return (
    <main className="mx-auto max-w-[760px] px-4 py-8 text-[16px] leading-[1.6] font-semibold">
      <Link href="/" className="font-extrabold">
        ← {brand.name}
      </Link>
      <h1 className="font-black text-[30px] font-bold">{t.privacy.title}</h1>
      <p className="text-[14px] text-mut">Versiya: 2026-12-08</p>
      <p>
        {brand.name} — maktab o&apos;quvchilari uchun SI ustoz. Biz bolalar ma&apos;lumotlarini juda ehtiyotkorlik bilan saqlaymiz va
        faqat o&apos;qitish uchun zarur bo&apos;lgan eng kam ma&apos;lumotni yig&apos;amiz.
      </p>
      <h2 className={H2}>Nimani saqlaymiz</h2>
      <ul>
        <li>Taxallus (haqiqiy ism shart emas) va sinf.</li>
        <li>Tasodifiy anonim identifikator (cookie) va qurilma identifikatori (ilova o&apos;rnatilganda yaratiladigan tasodifiy raqam).</li>
        <li>Javoblaringiz va har bir mavzu bo&apos;yicha o&apos;zlashtirish darajasi — yo&apos;l xaritasini tuzish uchun.</li>
      </ul>
      <h2 className={H2}>Hisob (ixtiyoriy)</h2>
      <p>
        Hisobsiz ham o&apos;qish mumkin — yutuqlar shu qurilmada saqlanadi. Profil yaratsangiz, yutuqlar istalgan qurilmada saqlanadi.
        Buning uchun qo&apos;shimcha saqlaymiz:
      </p>
      <ul>
        <li>ism yoki taxallus va tug&apos;ilgan yil (yoshingizdan hisoblanadi, taxminan);</li>
        <li>email yoki Google hisobi identifikatori; parol faqat shifrlangan (xeshlangan) ko&apos;rinishda saqlanadi;</li>
        <li>kirish vaqti va qaysi qurilmalardan kirilgani (chiqish uchun).</li>
      </ul>
      <p>Telefon raqami, manzil, surat va familiya so&apos;ralmaydi.</p>
      <h2 className={H2}>Ota-ona roziligi</h2>
      <p>
        16 yoshgacha bo&apos;lgan bola profil yaratganda ota-onasining emailini yozadi. Ota-onaga bitta xat boradi: unda nima saqlanishi
        aytiladi va «Roziman» yoki «Rad etaman» tugmasi bo&apos;ladi.
      </p>
      <ul>
        <li>Rozilik kelguncha bolaga hech qanday xat yubormaymiz (faqat parolni tiklash xati, agar bola o&apos;zi so&apos;rasa).</li>
        <li>Ota-ona rad etsa, profil va unga tegishli barcha ma&apos;lumotlar darhol o&apos;chiriladi.</li>
        <li>30 kun ichida javob bo&apos;lmasa, kirish ma&apos;lumotlari (email, tug&apos;ilgan yil, ota-ona emaili) o&apos;chiriladi; o&apos;quv natijalari shu qurilmada hisobsiz qoladi.</li>
        <li>Ota-ona emailini faqat shu rozilik uchun saqlaymiz.</li>
      </ul>
      <h2 className={H2}>Ovoz</h2>
      <p>
        Mikrofon faqat tugmani bosib turganingizda yoziladi. Ovoz matnga aylantiriladi va <b>darhol o&apos;chiriladi</b> — biz ovozli yozuvlarni
        saqlamaymiz.
      </p>
      <h2 className={H2}>Nimani qilmaymiz</h2>
      <ul>
        <li>Reklama ko&apos;rsatmaymiz va bolalarni kuzatuvchi (tracking) vositalardan foydalanmaymiz.</li>
        <li>Ma&apos;lumotlarni sotmaymiz.</li>
      </ul>
      <h2 className={H2}>Uchinchi tomonlar</h2>
      <ul>
        <li>Google — faqat «Google bilan davom etish»ni tanlasangiz: Google bizga hisob identifikatori va emailingizni beradi.</li>
        <li>Email yuborish xizmati — tasdiqlash, ota-ona roziligi va parolni tiklash xatlarini yetkazadi (faqat email manzili va xat matni).</li>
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
        <li>O&apos;chirilgandan keyin faqat ism va emailsiz shifrlangan yozuv qoladi: «hisob o&apos;chirildi» va rozilik tarixi.</li>
      </ul>
    </main>
  );
}
