// The three account emails, in Uzbek (Latin). Plain text + a very small HTML version (no images, no tracking pixels, no
// remote fonts). Pure: the links come in, the message goes out.
import { brand } from "@/config/brand";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** for the mock sender's log and tests: what the message is */
  kind: "verify" | "consent" | "reset";
  /** the one link in the message (the mock sender logs it in dev) */
  link: string;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function html(title: string, paras: string[], button: { label: string; href: string }, foot: string): string {
  const p = paras.map((x) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.5">${esc(x)}</p>`).join("");
  return `<!doctype html><html lang="uz"><body style="margin:0;background:#f4f6fb;font-family:Arial,Helvetica,sans-serif;color:#1d2340"><div style="max-width:520px;margin:0 auto;padding:28px 20px"><h1 style="font-size:22px;margin:0 0 16px">${esc(title)}</h1>${p}<p style="margin:22px 0"><a href="${esc(button.href)}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;font-weight:bold;padding:14px 22px;border-radius:999px">${esc(button.label)}</a></p><p style="font-size:13px;color:#5b6385;line-height:1.5">${esc(foot)}</p><p style="font-size:13px;color:#5b6385;word-break:break-all">${esc(button.href)}</p></div></body></html>`;
}

/** The child confirms their own email (sent only when no parent consent is pending). */
export function verifyEmail(to: string, name: string, link: string): EmailMessage {
  const subject = `${brand.name}: emailingni tasdiqla`;
  const paras = [`Salom, ${name}!`, `${brand.name}da profil yaratding. Bu email seniki ekanini tasdiqlash uchun tugmani bos.`, "Havola 24 soat ishlaydi."];
  const foot = "Agar profilni sen yaratmagan bo‘lsang, bu xatni e’tiborsiz qoldir.";
  return { to, subject, kind: "verify", link, text: `${paras.join("\n\n")}\n\n${link}\n\n${foot}`, html: html(subject, paras, { label: "Emailni tasdiqlash", href: link }, foot) };
}

/** A parent is asked to agree (child under 16). Says exactly what is stored. */
export function parentConsent(to: string, childName: string, age: number, link: string, privacyUrl: string): EmailMessage {
  const subject = `${brand.name}: farzandingiz uchun rozilik`;
  const paras = [
    "Assalomu alaykum!",
    `Farzandingiz «${childName}» (${age} yosh) ${brand.name} ilovasida — 5–9-sinf o‘quvchilari uchun o‘zbek tilidagi SI ustozda — profil yaratdi va emailingizni ota-ona sifatida ko‘rsatdi.`,
    "16 yoshgacha bo‘lgan bolalar uchun ota-ona roziligi kerak. Biz faqat quyidagilarni saqlaymiz: ism yoki taxallus, tug‘ilgan yil (taxminan), farzandingizning emaili yoki Google hisobi, sizning emailingiz va o‘quv natijalari. Ovoz yozuvlari, suratlar, telefon raqami va manzil saqlanmaydi. Reklama yo‘q.",
    "Rozi bo‘lsangiz, tugmani bosing. Havola 7 kun ishlaydi. Rad etsangiz, profil va uning barcha ma’lumotlari o‘chiriladi.",
  ];
  const foot = `Maxfiylik siyosati: ${privacyUrl}. Agar bu xat sizga xato kelgan bo‘lsa, hech narsa qilmang: 30 kundan keyin profil ma’lumotlari o‘chiriladi.`;
  return { to, subject, kind: "consent", link, text: `${paras.join("\n\n")}\n\n${link}\n\n${foot}`, html: html(subject, paras, { label: "Ko‘rib chiqish va javob berish", href: link }, foot) };
}

/** "Parolni unutdim". */
export function passwordReset(to: string, name: string, link: string): EmailMessage {
  const subject = `${brand.name}: yangi parol`;
  const paras = [`Salom, ${name}!`, "Parolni tiklash so‘raldi. Yangi parol qo‘yish uchun tugmani bos. Havola 1 soat ishlaydi va faqat bir marta ishlaydi.", "Yangi parol qo‘yilgach, boshqa qurilmalardan chiqarib yuborilasan."];
  const foot = "Agar buni sen so‘ramagan bo‘lsang, hech narsa qilma: parolingiz o‘zgarmaydi.";
  return { to, subject, kind: "reset", link, text: `${paras.join("\n\n")}\n\n${link}\n\n${foot}`, html: html(subject, paras, { label: "Yangi parol qo‘yish", href: link }, foot) };
}
