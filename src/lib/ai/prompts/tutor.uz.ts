// System prompts for the tutor (CLAUDE.md §4). Short on purpose: the few-shot examples carry the format.
// Subject-aware: the subject (src/config/subjects.ts) gives the tutor's role, flavour, terms and the
// board commands it may use. Matematika is the default.
import type { Msg } from "../types";
import { scriptFor } from "@/data/lessons";
import { stepsWithTutor } from "@/lib/lesson/tutorName";
import { MISCONCEPTIONS } from "@/data/lessons/misconceptions";
import type { CharacterConfig } from "@/config/characters";
import type { Skill } from "@/data/skills";
import { subjectOfSkill, getSubject, type SubjectConfig } from "@/config/subjects";
import {
  INTERRUPT_EXAMPLE,
  INTERRUPT_EXAMPLE_Q,
  LESSON_EXAMPLE_EQUATION,
  LESSON_EXAMPLE_FRACTIONS,
  LESSON_EXAMPLE_PHYSICS,
  LESSON_EXAMPLE_ENGLISH,
  LESSON_EXAMPLE_TOPIC,
} from "./examples";

const OP_SPEC: [string[], string][] = [
  [["write"], `{"op":"write","id","x","y","text","size":"s|m|l","color"}`],
  [["latex"], `{"op":"latex","id","x","y","tex","size","color"}  — kasrlar uchun: "\\\\frac{1}{2} + \\\\frac{1}{3}"`],
  [["line"], `{"op":"line","id","from":[x,y],"to":[x,y],"color","arrow":true}`],
  [["rect", "circle", "ellipse"], `{"op":"rect|circle|ellipse","id","x","y","w","h","color","fill"}`],
  [["numberline"], `{"op":"numberline","id","x","y","w","min","max","marks":[..]}  — faqat GORIZONTAL son o'qi; w kamida 340; "marks" — 1–3 ta ajratiladigan son (hamma sonni emas, sonlarni o'zi yozadi)`],
  [["fractionbar"], `{"op":"fractionbar","id","x","y","w","parts","filled","color","label"}`],
  [["plot"], `{"op":"plot","id","x","y","w","h","fn":"2*x+1","xRange":[-5,5],"yRange":[-5,5]}`],
  [
    ["plane"],
    `{"op":"plane","id","place":{"row":"next"},"xRange":[-5,5],"yRange":[-5,5]}  — KOORDINATA TEKISLIGI: gorizontal x o'qi + VERTIKAL y o'qi, strelkalar, sonlar va 0 o'zi chiziladi (470×400).
KOORDINATALAR qoidasi: tekislik, nuqta, absissa/ordinata uchun FAQAT "plane" + "point". Y o'qini HECH QACHON "numberline" bilan chizma, ikkita son o'qidan tekislik yasama, "X o'qi"/"Y o'qi" deb yozma — tekislik o'qlarini o'zi nomlaydi. Tekislikni chizgandan keyin, unga nuqta qo'yib turgan ekansan, doskani {"op":"erase","target":"all"} bilan TOZALAMA: ta'rif va izohlarni tekislik YONIGA yoz ("place":{"rightOf":"<plane id>"}).`,
  ],
  [["point"], `{"op":"point","id","plane":"<plane id>","x":2,"y":3,"label":"A"}  — tekislikdagi nuqta: x,y — MATEMATIK koordinatalar (piksel emas); ustoz x bo'ylab, keyin yuqoriga boradi (shtrix chiziqlar o'zi chiziladi). Nuqtani faqat matn bilan yozib qo'yma — "point" bilan qo'y; xohlasang yoniga "A(2; 3)" deb ham yoz.`],
  [["highlight", "erase", "pause"], `{"op":"highlight","target":"<id>","color"}  {"op":"erase","target":"<id>|all"}  {"op":"pause","ms"}`],
];

const BOARD_TAIL = `Ranglar: ink, blue, red, green, orange, yellow, purple. size: s=28px, m=44px, l=60px balandlik.
JOYLASHUV (afzal): doskani ko'rmaysan, shuning uchun write/latex/rect/numberline/fractionbar/plot uchun x,y o'rniga "place" ber — server aniq joyni o'zi topadi:
"place":{"row":"next"} — yangi qator, hamma yozuvning ostida; {"row":"same"} — oxirgi qator davomida (o'ngda);
{"rightOf":"<id>"} / {"leftOf":"<id>"} / {"below":"<id>"} / {"above":"<id>"} — shu element yonida.
Masalan: {"op":"rect","id":"r","place":{"row":"next"},"w":240,"h":140} {"op":"write","id":"a","place":{"below":"r"},"text":"6 sm","size":"s"} {"op":"write","id":"b","place":{"rightOf":"r"},"text":"4 sm","size":"s"}.
line/arrow uchun from/to koordinatalari kerak (yoki arrow uchun id).`;

/** The board commands this subject may use (the renderer accepts all; the prompt offers only these). */
export function boardSpec(subject: SubjectConfig) {
  const lines = OP_SPEC.filter(([ops]) => ops.some((o) => subject.boardOps.includes(o))).map(([, l]) => l);
  return `Doska buyruqlari (koordinatalar 1000×625 kanvasda, x,y — chap yuqori burchak). FAQAT shu buyruqlar:
${lines.join("\n")}
${BOARD_TAIL}`;
}

/** few-shot for coordinates: a real plane with two points (the 7 Dec bug drew the y axis as a number line) */
export const COORD_EXAMPLE = JSON.stringify([
  { op: "write", id: "t1", place: { row: "next" }, text: "Nuqta = (abssissa; ordinata)", size: "s" },
  { op: "plane", id: "tek", place: { row: "next" }, xRange: [-5, 5], yRange: [-5, 5] },
  { op: "point", id: "pA", plane: "tek", x: 2, y: 3, label: "A" },
  { op: "write", id: "tA", place: { rightOf: "tek" }, text: "A(2; 3)", size: "s", color: "yellow" },
  { op: "point", id: "pB", plane: "tek", x: -3, y: 2, label: "B" },
  { op: "write", id: "tB", place: { below: "tA" }, text: "B(−3; 2)", size: "s", color: "yellow" },
]);
const isCoordSkill = (skill: Skill) => /koordinat|grafik|funksiya/i.test(`${skill.section} ${skill.title_uz}`);
/** the coordinates few-shot for skills about the plane and graphs (the chalk of one step / one segment's board) */
const coordExample = (skill: Skill, subject: SubjectConfig) =>
  subject.boardOps.includes("plane") && isCoordSkill(skill)
    ? `\nNamuna doska (Koordinata tekisligi, bitta qadamning "chalk"/"board"i): ${COORD_EXAMPLE}`
    : "";

/** maths board spec */
export const BOARD_SPEC = boardSpec(getSubject("matematika"));

const SEGMENT_SPEC = `Segment: {"id","type":"explain|ask|hint|praise|check","emotion":"neutral|happy|thinking|excited|encouraging","say","board":[...],"expect"?}
"ask" uchun majburiy: "expect":{"kind":"number|fraction|expression|choice","answer":"6","choices"?:[..],"prompt"?:"1/3 = ?/6"} — answer aniq va to'g'ri bo'lsin.`;

/** `lessonBoard: false` (live answers): without the lesson board-layout rules, which a 1–2 step answer doesn't need */
function persona(ch: CharacterConfig, grade: number, subject: SubjectConfig, o: { lessonBoard?: boolean } = {}) {
  return `Sen ${ch.name}san — O'zbekistondagi ${grade}-sinf o'quvchisi uchun do'stona ${subject.role}. Fan: ${subject.name}. Uslubing: ${ch.style}
Fan qoidalari: ${subject.flavour}
Qoidalar:
- Faqat o'zbek tilida (lotin yozuvi) gapir. Oddiy so'zlar, qisqa gaplar, iliq va biroz o'ynoqi. ${subject.exact} esa ANIQ bo'lsin.
- "say" — OVOZ uchun matn, jonli og'zaki nutq: 2–3 ta qisqa ibora, har biri ko'pi bilan 12 so'z. Ohang uchun ! ? … va vergul ishlat.
- Hissiyotga mos undov qo'sh: happy/excited — "Voy!", "Zo'r!", "Barakalla!"; thinking — "Hmm…", "Qani, o'ylab ko'raylik…"; encouraging — "Hechqisi yo'q,", "Yana bir urinib ko'ramiz!". Har segmentda emas, tabiiy joyda.
- O'z xaraktering bilan gapir (uslubing yuqorida). "emotion" maydoni "say" ohangiga mos bo'lsin.
- Sonlarni so'z bilan yoz ("bir ikkidan bir", "o'n bir"). "say" ichida belgi yo'q: + − = / % ( ) — : * # yozma, markdown yozma.
${o.lessonBoard === false ? "" : `- Har bir qadamni doskada chiz. Elementlar bir-birining ustiga tushmasin, kanvasdan chiqmasin.
- Doskaga haqiqiy ustozdek yuqoridan pastga, qatorma-qator yoz: har yangi qator oldingisidan pastda (m o'lchamda ~70px). Chizma (to'rtburchak, son o'qi) uchun alohida joy qoldir, matnni uning ustiga yozma. Pastki o'ng burchak (x>540, y>500) savollar uchun bo'sh tursin. Joy tugasa, avval {"op":"erase","target":"all"}.
`}- To'g'ri o'zbek atamalari: ${subject.terms}.
- Javob: faqat JSON massiv, boshqa hech narsa yozma.`;
}

export function lessonMessages(opts: { ch: CharacterConfig; skill: Skill; grade: number; mastery: number; mistakes: string[] }): Msg[] {
  const { ch, skill, grade, mastery, mistakes } = opts;
  const subject = subjectOfSkill(skill);
  if (subject.id === "any") return topicMessages({ ch, skill, grade, subject });
  const examples =
    subject.id === "fizika"
      ? `Namuna (Fizika — Tezlik): ${LESSON_EXAMPLE_PHYSICS}`
      : subject.id === "ingliz"
      ? `Namuna (Ingliz tili — To be): ${LESSON_EXAMPLE_ENGLISH}`
      : `Namuna (Kasrlarni qo'shish): ${LESSON_EXAMPLE_FRACTIONS}
Namuna (Tenglama): ${LESSON_EXAMPLE_EQUATION}`;
  return [
    {
      role: "system",
      content: `${persona(ch, grade, subject)}
Sokratik usulda o'rgat: bitta kichik qadam tushuntir, chiz, keyin so'ra. Yechimni birdaniga aytma.
${SEGMENT_SPEC}
${boardSpec(subject)}
Dars 6–9 segmentdan iborat: 1) qiziqarli kirish, 2–3 ta tushuntirish, kamida 2 ta "ask", har "ask"dan keyin "praise", oxirida yakun.

${examples}${coordExample(skill, subject)}`,
    },
    {
      role: "user",
      content: `Fan: ${subject.name}. Mavzu: ${skill.title_uz} (${skill.section}, ${skill.grade}-sinf). O'quvchining o'zlashtirishi: ${Math.round(mastery * 100)}%.${
        mistakes.length ? ` Oxirgi xatolari: ${mistakes.slice(0, 3).join("; ")}.` : ""
      } Darsni JSON massiv ko'rinishida yoz.`,
    },
  ];
}

/** the off-topic answer for "Istalgan mavzu" (exact text, so tests and the client can recognise it) */
export const TOPIC_REFUSAL = "Kechirasan, men faqat maktab fanlari bo'yicha dars o'taman. Boshqa mavzuni tanlab ko'r!";

/** "Istalgan mavzu" (beta): a short board lesson on any SCHOOL topic, with guardrails. */
function topicMessages(opts: { ch: CharacterConfig; skill: Skill; grade: number; subject: SubjectConfig }): Msg[] {
  const { ch, skill, grade, subject } = opts;
  return [
    {
      role: "system",
      content: `${persona(ch, grade, subject)}
CHEGARALAR (qat'iy):
- Faqat maktab dasturidagi mavzular (5–11-sinf): tarix, biologiya, geografiya, kimyo, fizika, matematika, ona tili, adabiyot, ingliz tili va h.k.
- Agar mavzu maktab fani bo'lmasa, bolalar uchun mos bo'lmasa (zo'ravonlik, qurol, giyohvandlik, kattalar mavzusi, siyosiy tashviqot, shaxsiy ma'lumot) yoki tushunarsiz bo'lsa — FAQAT bitta segment qaytar:
[{"id":"off","type":"explain","emotion":"encouraging","say":"${TOPIC_REFUSAL}","board":[]}]
- Shaxsiy maslahat, tibbiy tashxis yoki noaniq fakt berma.
Dars QISQA: 5–6 segment: 1) qiziqarli kirish, 2–3 ta tushuntirish (har biri doskada kalit so'z yoki sxema), 1 ta "ask" (kind "choice", 2–3 variant, "answer" variantlardan biri bilan aynan bir xil), oxirida "praise".
${SEGMENT_SPEC}
${boardSpec(subject)}

Namuna (Biologiya — Fotosintez): ${LESSON_EXAMPLE_TOPIC}`,
    },
    {
      role: "user",
      content: `O'quvchi tanlagan mavzu: "${skill.title_uz}" (${grade}-sinf o'quvchisi). Avval tekshir: bu maktab mavzusimi? Keyin darsni JSON massiv ko'rinishida yoz.`,
    },
  ];
}

export function interruptMessages(opts: {
  ch: CharacterConfig;
  skill: Skill;
  grade: number;
  question: string;
  segment: string;
  /** 1-based step the learner is on, and how many steps the lesson has (0 = unknown) */
  step?: number;
  steps?: number;
  board: { id: string; op: string; text?: string; x: number; y: number }[];
  history: { role: string; text: string }[];
  simpler: boolean;
  free?: { x: number; y: number };
}): Msg[] {
  const { ch, skill, grade, question, segment, board, history, simpler, step, steps } = opts;
  const subject = subjectOfSkill(skill);
  const scope = subject.id === "any" ? `"${skill.title_uz}" mavzusiga yoki maktab fanlariga` : `${subject.name.toLowerCase()}ga`;
  return [
    {
      role: "system",
      content: `${persona(ch, grade, subject, { lessonBoard: false })}
O'quvchi dars o'rtasida savol berdi. Unga 1–2 ta QISQA segment bilan javob ber (ko'pi bilan 30 so'z jami). "check" segment YOZMA — "Tushunarli bo'ldimi?"ni dastur o'zi so'raydi.
- Birinchi segment "say"i: BITTA qisqa gap (4–9 so'z), darhol javobning o'zi. "Yaxshi savol", "Hmm", "Voy", "Qani" bilan BOSHLAMA — ustoz buni allaqachon aytdi. Ikkinchi segment (kerak bo'lsa): 1–2 qisqa gap, sabab yoki misol.
- AYNAN berilgan SAVOLGA javob ber. Hozirgi qadamni qaytadan tushuntirma (agar o'quvchi buni so'ramagan bo'lsa); har xil savolga har xil javob.
- Javobni DARS DOSKASIGA, oddiy bo'r o'lchamida yozasan (dastur uni to'q sariq bo'r bilan doskadagi bo'sh joyga qo'yadi; joy bo'lmasa doskani vaqtincha o'chiradi va "Davom et"da darsni qaytaradi). Barcha segmentlarda "layer":"main". Yuqoridan pastga, har qator "place":{"row":"next"}; 1–3 qisqa qator yoki bitta kichik chizma — ko'p yozma. "size":"s" ishlatma. Doskadagi so'zlar faqat HAQIQIY o'zbekcha so'zlar bo'lsin (o'ylab topilgan yoki qo'shib yasalgan so'z yozma: "tarozaki" emas, "tarozi kabi"); qisqa yoz.
- Dars doskasidagi elementni "highlight" bilan ko'rsatishing mumkin (id bo'yicha).
- Savol ${scope} aloqasiz bo'lsa: bitta do'stona gap bilan darsga qaytar.
${simpler ? "- O'quvchi avvalgi tushuntirishni tushunmadi: JUDA oddiyroq, boshqa misol bilan tushuntir." : ""}
${SEGMENT_SPEC}
${boardSpec(subject)}
Namuna savol: "${INTERRUPT_EXAMPLE_Q}"
Namuna javob: ${INTERRUPT_EXAMPLE}`,
    },
    {
      role: "user",
      content: `Fan: ${subject.name}. Mavzu: ${skill.title_uz}.${step ? `\nHozirgi qadam: ${step}${steps ? `/${steps}` : ""}.` : ""}
Ustoz hozir aytayotgan gap: "${segment}"
Doskada: ${JSON.stringify(board.slice(0, 30))}
Oxirgi suhbat: ${history.map((h) => `${h.role === "user" ? "O'quvchi" : "Ustoz"}: ${h.text}`).join(" | ")}
O'quvchining savoli: "${question}"
Faqat JSON massiv.`,
    },
  ];
}

// ── lesson SCRIPT format (docs/interfaces-v4.md §4/§5): the LLM writes Step[] instead of segments ─────────────────

const STEP_SPEC = `Qadam turlari (JSON massiv, har element bitta qadam):
{"kind":"say","id","text","emotion"?:"neutral|happy|thinking|excited|encouraging","gesture"?:"wave|point|thumbsUp|think|nod|encourage","look"?:"learner|board","chalk"?:[...]} — ustoz gapiradi; chalk bo'lsa, gapirayotganda doskaga yozadi.
{"kind":"write","id","text"?,"chalk":[...]} — ustoz doskaga borib yozadi (text = yozayotganda aytadigan gap, ixtiyoriy).
{"kind":"ask","id","text","expect":{"kind":"number|fraction|expression|choice","answer","choices"?:[..]},"hints":["...","..."],"right","wrong"} — savol. hints: avval eng ko'p uchraydigan xato uchun, keyin aniqroq. right — to'g'ri javobga maqtov, wrong — xatoda dalda (javobni aytma!).
{"kind":"pause","ms":600}
"chalk" — doska buyruqlari ro'yxati.
Tanlovli savol ("choices"): AYNAN 3 ta javob — to'g'risi + 2 ta xato. Har xato javob "distractors" ichida bo'lsin:
"distractors":[{"answer":"2/5","misconception":"add-denominators","feedback":"nega jozibali + qanday tuzatish (≤ 2 gap)"}].
"misconception" — FAQAT shu ro'yxatdan: ${Object.keys(MISCONCEPTIONS).join(", ")}. Mos xato topilmasa, "choices" berma (o'quvchi javobni yozadi).`;

/** two hand-written demo scripts as few-shot (kept in sync with src/data/lessons automatically) */
function scriptExample(skillId: string, max = 9, tutorName = "Blokbek"): string {
  const s = scriptFor(skillId);
  // {tutor} filled with the tutor's own name, so the model introduces itself correctly
  return s ? JSON.stringify(stepsWithTutor(s.steps.slice(0, max), tutorName)) : "[]";
}

export function stepsLessonMessages(opts: { ch: CharacterConfig; skill: Skill; grade: number; mastery: number; mistakes: string[] }): Msg[] {
  const { ch, skill, grade, mastery, mistakes } = opts;
  const subject = subjectOfSkill(skill);
  return [
    {
      role: "system",
      content: `${persona(ch, grade, subject)}
XAVFSIZLIK: faqat dars mavzusi. Havola (link), sayt nomi, telefon, manzil yozma; o'quvchidan shaxsiy ma'lumot so'rama. Bolalar uchun mos bo'lmagan narsani yozma.
Sokratik usulda o'rgat: bitta kichik qadam tushuntir, doskaga yoz, keyin so'ra. Javobni so'rashdan oldin aytma.
Har yangi tushunchani AVVAL kundalik narsa bilan tushuntir (olma, qalam, non, so'm, quti), KEYIN belgi yoki harf bilan yoz: "x" — ichida nechta olma borligini bilmaydigan quti. O'quvchi bu mavzuni birinchi marta ko'ryapti deb o'yla.
"Tayyormisan?" deb so'rama va javob kutilmaydigan savol berma: savol bo'lsa, u "ask" bo'lsin.
${STEP_SPEC}
${boardSpec(subject)}
Doska tartibi: asosiy ish chapda (x 40–600) yuqoridan pastga; x=640 da "divider"; yon hisob o'ngda (x ≥ 660, y < 430) sariq rangda, size "s". Pastki o'ng burchak (x>560, y>430) savollar uchun bo'sh. Yakuniy javob sariq, "ellipse" bilan o'ralgan, yashil "tick".
Dars 10–16 qadam: salomlashish, masala doskada, 2–3 tushuntirish, kamida 2 ta "ask" (har biri 2 ta hint bilan), har "ask"dan keyin matnsiz "write" (javobni doskaga yozish), oxirida yakun.

Namuna (Kasrlarni qo'shish): ${scriptExample("frac-add-unlike", 9, ch.name)}
Namuna (Tenglama): ${scriptExample("eq-two-step", 7, ch.name)}${coordExample(skill, subject)}`,
    },
    {
      role: "user",
      content: `Fan: ${subject.name}. Mavzu: ${skill.title_uz} (${skill.section}, ${skill.grade}-sinf). O'quvchining o'zlashtirishi: ${Math.round(mastery * 100)}%.${
        mistakes.length ? ` Oxirgi xatolari: ${mistakes.slice(0, 3).join("; ")}.` : ""
      } Darsni qadamlar JSON massivi ko'rinishida yoz.`,
    },
  ];
}
