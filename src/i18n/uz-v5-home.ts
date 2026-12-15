// Uzbek copy for the v5 Dunyo (/home), Darslar (/fan/<subject>) and topic (/tower/<slug>) screens
// (docs/design/buddy-v5/Buddy-03-Dunyo.html, Buddy-04-Darslar.html). Own file so the three v5 screen branches merge
// cleanly. "sen", sentence case, o‘ / g‘ with U+2018. Numbers go through `num` (Intl uz-UZ) and stay with their unit.

import { brand } from "@/config/brand";

const NF = new Intl.NumberFormat("uz-UZ");
/** uz-UZ groups thousands with a no-break space ("1 031"). Chrome / Android WebView ship trimmed ICU data: they accept
 *  "uz-UZ" but group with "," ("1,031"), so the separator is checked and, if it isn't a space, grouped by hand. */
const GROUP = NF.formatToParts(1000).find((p) => p.type === "group")?.value ?? "";
const NATIVE = /\s/.test(GROUP);
/** 1031 → "1 031" (Intl uz-UZ: groups of three with a no-break space) */
export const num = (n: number) => (NATIVE ? NF.format(n) : Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0"));

/** content text for display: o' / g' → o‘ / g‘ (U+2018), any other ' → ’ (the curriculum data is typed with ASCII ') */
export const uzText = (s: string) => s.replace(/([oOgG])['‘’ʻ`]/g, "$1‘").replace(/'/g, "’");

export const home = {
  title: "Dunyo",
  hello: (name: string) => `Salom, ${name}!`,
  streak: (n: number) => `${num(n)} kunlik seriya`,
  /** the XP pill's spoken name */
  xp: (n: number) => `${num(n)} XP`,
  xpLink: (n: number) => `${num(n)} XP. Mukofotlar`,
  today: "Bugungi dars",
  todayMeta: (min: number) => `Bugungi dars · ${num(min)} daqiqa`,
  lessonOf: (section: string, n: number) => `${section} · ${num(n)}-dars`,
  continue: "Davom etish",
  start: "Boshlash",
  review: "Xatolarni takrorlash",
  doneTitle: "Bugungi reja bajarildi",
  doneMeta: "Xatolarni takrorlab XP yig‘",
  noPath: "Yo‘lingni topamiz",
  noPathMeta: "Qisqa test · 5 daqiqa",
  diagnostic: "Testni boshlash",
  worlds: "Dunyolar",
  worldsOpen: (open: number, all: number) => `${num(open)} / ${num(all)} ochiq`,
  subjectMeta: (pct: number, topic: string) => `${num(pct)}% · ${topic}`,
  subjectLabel: (name: string, pct: number, topic: string) => `${name}, ${num(pct)}%, ${topic}`,
  beta: "Beta",
  soon: "Tez orada",
  soonLabel: (name: string) => `${name}, tez orada`,
  /** the first-visit tour (components/home/HomeTour.tsx) */
  tour: {
    stops: [
      { title: "Bugungi darsing", text: "Har kuni shu yerdan boshla. Bitta dars olti daqiqacha davom etadi." },
      { title: "Fanlar", text: "Fanni bos, uning barcha mavzulari ochiladi. Istalgan payt almashtirsang bo‘ladi." },
      { title: "Pastdagi tugmalar", text: "Darslar: barcha mavzular. Ustoz: savol berish. Profil: yutuqlaring va sozlamalar." },
    ],
    count: (i: number, n: number) => `${i} / ${n}`,
    next: "Keyingisi",
    done: "Tushunarli",
    skip: "O‘tkazib yuborish",
  },
  /** the "install the web app" card under today's lesson (components/home/InstallCard.tsx) */
  install: {
    title: `${brand.name}’ni ilova qilib o‘rnat`,
    text: "Bir bosishda ochiladi, xuddi oddiy ilovadek.",
    ios: "Safari’da «Ulashish» tugmasini bos, so‘ng «Bosh ekranga qo‘shish» (Add to Home Screen) ni tanla.",
    cta: "O‘rnatish",
    later: "Keyinroq",
  },
};

export const lessons = {
  title: "Darslar",
  subjectPill: (name: string) => `Fan: ${name}. Almashtirish`,
  chooseSubject: "Fanni tanla",
  current: "Joriy bo‘lim",
  currentLabel: (section: string) => `Joriy bo‘lim: ${section}`,
  island: (subject: string) => `${subject} oroli`,
  count: (done: number, total: number) => `${num(done)}/${num(total)} dars`,
  progressLabel: (section: string) => `${section}: bajarilgan darslar`,
  progressValue: (done: number, total: number) => `${num(total)} darsdan ${num(done)} tasi`,
  filters: "Bo‘limlarni saralash",
  all: "Hammasi",
  started: "Boshlangan",
  finished: "Tugagan",
  topics: "Bo‘limlar",
  emptyFilter: "Bu yerda hozircha bo‘lim yo‘q",
  soon: "Bu fan tez orada ochiladi",
  new: "Yangi",
  topicCount: (done: number, total: number) => `${num(done)}/${num(total)}`,
  stars: (n: number) => `${n} / 3 yulduz`,
  topicLabel: (name: string, done: number, total: number, stars: number) => `${name}, ${num(total)} darsdan ${num(done)} tasi, ${stars} / 3 yulduz`,
  topicNew: (name: string, total: number) => `${name}, yangi, ${num(total)} dars`,
  topicLocked: (name: string) => `${name}, yopiq bo‘lim`,
};

export const topic = {
  back: "Orqaga",
  lab: (subject: string, n: number) => `${subject} · ${num(n)} dars`,
  lessonsTitle: "Darslar",
  minutes: (n: number) => `${num(n)} daqiqa`,
  xp: (n: number) => `+${num(n)} XP`,
  lessonNo: (n: number) => `${num(n)}-dars`,
  state: { done: "bajarilgan", now: "hozirgi dars", next: "ochiq", locked: "yopiq" } as const,
  stateWord: { done: "Bajarildi", now: "Hozir", next: "Ochiq", locked: "Yopiq" } as const,
  lessonLabel: (n: number, state: string, title: string) => `${num(n)}-dars, ${state}: ${title}`,
  continue: "Davom etish",
  start: "Boshlash",
  repeat: "Takrorlash",
  test: "Bo‘lim testi",
  testMeta: "Hamma darslar tugagach ochiladi",
  testOpenMeta: "Bilimingni sinab ko‘r",
  testLabel: (open: boolean) => (open ? "Bo‘lim testi, ochiq" : "Bo‘lim testi, yopiq. Hamma darslar tugagach ochiladi"),
  review: "Xatolarni takrorlash",
  reviewMeta: "Adashgan savollaring",
  lockedTitle: (needs: string) => `Avval «${needs}» bo‘limini tugat`,
  lockedMeta: "Yoki bilsang, sinovdan o‘t",
  lockedStart: (needs: string) => `${needs}: boshlash`,
  tryOut: "Sinov",
  notFound: "Bunday bo‘lim topilmadi",
  allDone: "Bo‘lim tugadi!",
};
