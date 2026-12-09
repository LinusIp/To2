// Strings for the v5 Ustoz (/tutors) and Profil (/profile) screens (docs/design/buddy-v5/Buddy-05-Ustoz.html,
// Buddy-06-Profil.html). Uzbek, Latin script, typographic ‘ in o‘ / g‘ (U+2018). Kept apart from uz-screens.ts so the
// three v5 screen sessions don't collide.
/** "2026-yil dekabridan" — the month in its possessive + ablative form ("dekabr" → "dekabridan") */
const MONTHS_FROM = ["yanvaridan", "fevralidan", "martidan", "aprelidan", "mayidan", "iyunidan", "iyulidan", "avgustidan", "sentabridan", "oktabridan", "noyabridan", "dekabridan"];
const DAY_SHORT = ["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"];
const DAY_LONG = ["Dushanba", "Seshanba", "Chorshanba", "Payshanba", "Juma", "Shanba", "Yakshanba"];

const nf = new Intl.NumberFormat("uz-UZ", { maximumFractionDigits: 0 });
/**
 * Whole numbers in the uz-UZ format, grouped with the mockup's narrow no-break space ("1 031"). Browsers whose ICU
 * lacks Uzbek data (desktop Chromium) fall back to "1,031", so the group separator is normalised.
 */
export const num = (n: number) => nf.format(n).replace(/[,.   ]/g, " ");

export const tv = {
  tutor: {
    title: "Ustoz",
    history: "Suhbatlar tarixi",
    /** the stage's name (keeps "tanlangan ustoz", e2e learn-screens) */
    stage: (name: string) => `${name} — tanlangan ustoz`,
    live: "Gapiryapti",
    mute: "Ovozni o‘chirish",
    hear: (name: string) => `${name}ning ovozini eshit`,
    askAny: "Istalgan savolni ber",
    /** the mockup's order: the camera chip first, then two short questions, then the long one */
    chips: [
      { q: "Uy vazifamni tekshir", tone: "sand", camera: true },
      { q: "EKUK nima?", tone: "mint" },
      { q: "Kasrni qanday qisqartiraman?", tone: "cyan-soft" },
      { q: "Foiz nima?", tone: "teal-soft" },
    ] as const,
    yours: "Ustozing",
    trait: { ziyo: "Sokin va aniq", lola: "Mehribon", blokbek: "Quvnoq" } as Record<string, string>,
    ask: (name: string) => `${name}dan so‘rash`,
    type: "Yozib so‘rash",
  },
  profile: {
    title: "Profil",
    settings: "Sozlamalar",
    since: (grade: number, d: Date) => `${grade}-sinf · ${d.getFullYear()}-yil ${MONTHS_FROM[d.getMonth()]} beri`,
    tutor: (name: string) => `Ustozing: ${name}`,
    tutorLink: (name: string) => `Ustozing: ${name}. Ustozni almashtirish`,
    saveTitle: "Natijalaringni saqla",
    saveText: "Seriya va XP yo‘qolmaydi",
    saveCta: "Kirish",
    saveLabel: "Hisob",
    streak: "kunlik seriya",
    xp: "jami XP",
    level: "daraja",
    worlds: "dunyolar",
    statOpen: (value: string, label: string) => `${value} ${label}. Ochish`,
    week: "Bu hafta",
    goal: (xp: number) => `Maqsad: ${num(xp)} XP / kun`,
    xpN: (n: number) => `${num(n)} XP`,
    dayShort: (i: number) => DAY_SHORT[i] ?? "",
    /** the bar's name for screen readers */
    dayBar: (i: number, xp: number | null, today: boolean) => `${DAY_LONG[i] ?? ""}${today ? ", bugun" : ""}: ${xp == null ? "hali oldinda" : `${num(xp)} XP`}`,
    achievements: "Yutuqlar",
    all: "Hammasi",
    offline: "Yutuqlarni ko‘rish uchun internet kerak.",
  },
};
