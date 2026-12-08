// English SPEAKING section (absolute beginner → A1).
// Course map = 12 everyday situations × 2 units; tutor = `speaking-buddy`. Format: schema.ts. Every phrase has 2–3
// real-world cases (cases/*.ts); lesson.ts turns a unit into a board lesson (phrase in chalk → where to use it → turns).
// Report for the owner + animator: docs/plan/speaking/scripts-report.md.
import { SPEAKING_CHARACTER_ID } from "./character";
import { MISTAKES } from "./mistakes";
import type { Situation, SpeakingCourse, SpeakingUnit } from "./schema";
import { FIRST_STEPS_UNITS } from "./units/firstSteps";
import { MY_WORLD_UNITS } from "./units/myWorld";
import { OUT_AND_ABOUT_UNITS } from "./units/outAndAbout";
import { SMALL_TALK_UNITS } from "./units/smallTalk";
import { FIRST_STEPS_CASES } from "./cases/firstSteps";
import { MY_WORLD_CASES } from "./cases/myWorld";
import { OUT_AND_ABOUT_CASES } from "./cases/outAndAbout";
import { SMALL_TALK_CASES } from "./cases/smallTalk";

/** in teaching order: survival first (hello, who I am, "say that again"), then my world, then out and about */
export const SITUATIONS: Situation[] = [
  { id: "greet", order: 1, title_en: "Greetings and goodbyes", title_uz: "Salomlashish va xayrlashish", why_uz: "Har bir suhbat salom bilan boshlanib, xayr bilan tugaydi." },
  { id: "intro", order: 2, title_en: "Introducing yourself", title_uz: "O'zingni tanishtirish", why_uz: "Ism, yosh va qayerdan ekaning — yangi do'st bilan birinchi gaplar." },
  { id: "help", order: 3, title_en: "Asking for help and to repeat", title_uz: "Yordam va qayta aytishni so'rash", why_uz: "Tushunmasang so'ray olish — suhbatni davom ettirishning siri." },
  { id: "school", order: 4, title_en: "At school", title_uz: "Maktabda", why_uz: "Sinfda o'qituvchi va sinfdoshlar bilan har kuni kerak bo'ladigan gaplar." },
  { id: "family", order: 5, title_en: "Family and friends", title_uz: "Oila va do'stlar", why_uz: "Eng yaqin odamlaring haqida gapirish." },
  { id: "feelings", order: 6, title_en: "Feelings", title_uz: "His-tuyg'ular", why_uz: "O'zingni qanday his qilayotganingni aytish va do'stni qo'llab-quvvatlash." },
  { id: "hobbies", order: 7, title_en: "Hobbies and free time", title_uz: "Qiziqishlar va bo'sh vaqt", why_uz: "Nima yoqishini aytish va birga o'ynashga taklif qilish." },
  { id: "food", order: 8, title_en: "Food and ordering", title_uz: "Ovqat va buyurtma", why_uz: "Mehmonda va kafeda odob bilan so'rash." },
  { id: "shopping", order: 9, title_en: "Shopping", title_uz: "Xarid qilish", why_uz: "Narx so'rash, rang va o'lcham tanlash." },
  { id: "way", order: 10, title_en: "Asking the way", title_uz: "Yo'l so'rash", why_uz: "Adashsang yo'l so'rash, so'rashsa yo'l ko'rsatish." },
  { id: "weather", order: 11, title_en: "Weather and small talk", title_uz: "Ob-havo va kichik suhbat", why_uz: "Inglizlar suhbatni ko'pincha ob-havo va dam olish kunlaridan boshlaydi." },
  { id: "chat", order: 12, title_en: "Phone and online chat", title_uz: "Telefon va onlayn chat", why_uz: "Telefonda gaplashish va internetda xavfsiz, do'stona muloqot." },
];

export const SPEAKING_UNITS: SpeakingUnit[] = [...FIRST_STEPS_UNITS, ...MY_WORLD_UNITS, ...OUT_AND_ABOUT_UNITS, ...SMALL_TALK_UNITS];

export const SPEAKING: SpeakingCourse = {
  id: "ingliz-speaking",
  characterId: SPEAKING_CHARACTER_ID,
  situations: SITUATIONS,
  units: SPEAKING_UNITS,
  mistakes: MISTAKES,
  cases: { ...FIRST_STEPS_CASES, ...MY_WORLD_CASES, ...OUT_AND_ABOUT_CASES, ...SMALL_TALK_CASES },
};

/** the real-world cases of a phrase (2–3; [] for an unknown id) */
export function casesOf(phraseId: string) {
  return SPEAKING.cases[phraseId] ?? [];
}

/** units of a situation, in order */
export function unitsOf(situationId: string): SpeakingUnit[] {
  return SPEAKING_UNITS.filter((u) => u.situationId === situationId).sort((a, b) => a.order - b.order);
}

/** the whole course path: situation order, then unit order */
export function speakingPath(): SpeakingUnit[] {
  return [...SITUATIONS].sort((a, b) => a.order - b.order).flatMap((s) => unitsOf(s.id));
}

export function speakingUnit(id: string): SpeakingUnit | undefined {
  return SPEAKING_UNITS.find((u) => u.id === id);
}

export function speakingMistake(id: string) {
  return MISTAKES.find((m) => m.id === id);
}

export { SPEAKING_CUES, CUE_SPECS, cueFallback, type SpeakingCue } from "./cues";
export { SPEAKING_BUDDY, SPEAKING_CHARACTER_ID, NAME_IDEAS, reaction, fillLine } from "./character";
export { matchSpoken, words, type SpokenResult } from "./match";
export { speakingScript, speakingFinalScript, phraseExpect, turnExpect } from "./lesson";
export { phraseCard, caseCard, placeSketch, PLACE_LABEL } from "./board";
export * from "./schema";
