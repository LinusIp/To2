// The speaking units as stops on the English island (`ingliz`): 3 sections ("Gapirish 1–3"), 8 units each, in course
// order, each unit unlocked by the one before it. A small static list on purpose: the island / tower / skill lookup
// import it, so the full unit data (phrases, dialogues, cases) stays out of those bundles. A test keeps it equal to
// speakingPath() (ids, order, titles).

export interface SpeakingSkill {
  id: string;
  title_uz: string;
  grade: number;
  prereqs: string[];
  section: string;
}

/** section names = the unit tiles on /fan/ingliz (UnitGlyph "gapirish" = a speech bubble) */
export const SPEAKING_SECTIONS = ["Gapirish 1: Tanishuv", "Gapirish 2: Mening dunyom", "Gapirish 3: Shahar va suhbat"] as const;

const UNITS: [id: string, title: string][] = [
  ["sp-greet-hello", "Salomlashish va hol-ahvol so'rash"],
  ["sp-greet-bye", "Xayrlashish"],
  ["sp-intro-name", "Ismni aytish va tanishish"],
  ["sp-intro-about-me", "O'zing haqingda: yosh va qayerdan ekaning"],
  ["sp-help-repeat", "Qayta aytishni so'rash"],
  ["sp-help-how-say", "Inglizchasini so'rash va yordam so'rash"],
  ["sp-school-class", "Sinfda: o'qituvchi bilan"],
  ["sp-school-subjects", "Sinfdosh bilan: sevimli fanlar"],
  ["sp-family", "Oilam haqida"],
  ["sp-friends", "Eng yaqin do'stim"],
  ["sp-feelings-me", "His-tuyg'ularimni aytish"],
  ["sp-feelings-friend", "Do'stni qo'llab-quvvatlash"],
  ["sp-hobbies-like", "Sevimli mashg'ulotlar"],
  ["sp-hobbies-invite", "Birga o'ynashga taklif qilish"],
  ["sp-food-like", "Ovqat: och qoldim, nima yoqadi"],
  ["sp-food-order", "Kafeda buyurtma berish"],
  ["sp-shop-how-much", "Do'konda: narx so'rash"],
  ["sp-shop-clothes", "Kiyim do'konida: rang va o'lcham"],
  ["sp-way-where", "Joy qayerdaligini so'rash"],
  ["sp-way-directions", "Yo'l ko'rsatish: o'ngga, chapga, to'g'riga"],
  ["sp-weather", "Ob-havo haqida"],
  ["sp-smalltalk-weekend", "Kichik suhbat: dam olish kunlari"],
  ["sp-chat-phone", "Telefonda gaplashish"],
  ["sp-chat-online", "Onlayn chat va o'yinda muloqot"],
];

/** grade 5 like the first English skills; a linear chain: a stop opens when the one before it is mastered */
export const SPEAKING_SKILLS: SpeakingSkill[] = UNITS.map(([id, title_uz], i) => ({
  id,
  title_uz,
  grade: 5,
  prereqs: i === 0 ? [] : [UNITS[i - 1][0]],
  section: SPEAKING_SECTIONS[Math.floor(i / 8)],
}));

export const isSpeakingId = (id: string) => id.startsWith("sp-");

/** the units of a section, in order (the castle's final uses them) */
export function speakingSectionOf(id: string): SpeakingSkill[] {
  const sec = SPEAKING_SKILLS.find((s) => s.id === id)?.section;
  return SPEAKING_SKILLS.filter((s) => s.section === sec);
}

/** where a speaking stop / castle opens */
export const speakingHref = (id: string, final = false) => `/speaking/${encodeURIComponent(id)}${final ? "?final=1" : ""}`;
