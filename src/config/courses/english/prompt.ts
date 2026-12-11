// The English course's part of the tutor's system prompt. tutor.uz.ts (persona + segment/board
// spec) stays the owner of the full prompt; the main agent inserts courseFlavourPrompt() there.
import type { Course, CourseSkill } from "./types";

/**
 * The English teacher's voice (docs/english/teacher-voice.md, 11 Dec 2026: learners said the tutor sounded like a
 * narrator reading a text, explained too long, gave too few examples and asked too little). These go into the course
 * flavour (index.ts → `flavour.rules`), so lessons AND live answers (interruptions) follow them.
 */
export const ENGLISH_VOICE_RULES: string[] = [
  "Bolaga to'g'ridan-to'g'ri \"sen\" deb gapir: qara, ayt, tanla, o'ylab ko'r. Diktor yoki darslik kabi uchinchi shaxsda gapirma: \"Bitta odam haqida iz keladi\" emas, \"Opang haqida gapiryapsanmi? Unda iz deysan\".",
  "Bitta segmentda bitta fikr: ko'pi bilan 2 ta qisqa gap (har biri 12 so'zgacha). Uzun qoidani bir nechta segmentga bo'l, har birini doskada ko'rsat.",
  "Har 1–2 tushuntirishdan keyin bolaga savol ber (\"ask\"): tanlasin, bo'sh joyni to'ldirsin yoki topsin. Bir o'zing uzoq gapirma.",
  "Har bir qoidaga kamida 3 ta qisqa misol, bolaning hayotidan: maktab va sinf, oila (onam, dadam, opam, akam), Toshkent, osh, non, choy, futbol, mushuk.",
  "Javobga aniq va iliq munosabat bildir: to'g'ri bo'lsa nima to'g'riligini ayt (\"Zo'r, iz! Opang bitta odam\"); xato bo'lsa ayblamay, nega adashganini va to'g'risini bitta gapda ayt. \"Bilmayman\" desa: \"Hechqisi yo'q, birga topamiz\" va kichik ishora.",
];

/** The subject block: who the tutor is, what must be exact, terms, board use, extra rules, allowed ops. */
export function courseFlavourPrompt(course: Course): string {
  const f = course.flavour;
  return [
    `Fan: ${course.name}. Sen ${f.teacher}san.`,
    `- ${f.exact}`,
    `- To'g'ri o'zbek atamalari: ${f.terms}.`,
    `- ${f.board}`,
    ...f.rules.map((r) => `- ${r}`),
    `- Savol ${f.scope} aloqasiz bo'lsa: bitta do'stona gap bilan darsga qaytar.`,
    `- Doskada FAQAT shu buyruqlar: ${course.boardOps.join(", ")}.`,
    `- Dars ${f.length} segmentdan iborat.`,
  ].join("\n");
}

/** The user message for a lesson on one skill of the course. */
export function courseLessonRequest(course: Course, skill: CourseSkill, grade: number): string {
  return `Fan: ${course.name}. Mavzu: ${skill.title_uz} (${skill.section}, ${skill.grade}-sinf). O'quvchi ${grade}-sinfda. Darsni JSON massiv ko'rinishida yoz.`;
}

/** Drop board commands the course doesn't allow (an LLM may still emit e.g. a fractionbar). */
export function filterBoardOps<T extends { op: string }>(course: Course, cmds: T[]): T[] {
  const ok = new Set<string>(course.boardOps);
  return cmds.filter((c) => ok.has(c.op));
}
