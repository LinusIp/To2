// Canned lessons for any skill (fallback when the LLM fails, or mock mode without a demo lesson).
// Built from the problem generators, so answers are always correct.
import { generateProblem, seeded } from "@/data/problems";
import type { Skill } from "@/data/skills";
import type { LessonSegment } from "./schema";

/** Non-maths skills (fizika, "Istalgan mavzu") have no problem generators: an honest short notice. */
function cannedOther(skill: Skill): LessonSegment[] {
  return [
    {
      id: "c1",
      type: "explain",
      emotion: "encouraging",
      say: `Kechirasan, "${skill.title_uz.slice(0, 40)}" darsini hozir tayyorlay olmadim. Birozdan keyin qayta urinib ko'r!`,
      board: [{ op: "write", id: "title", x: 50, y: 60, text: skill.title_uz.slice(0, 32), size: "m", color: "yellow" }],
    },
  ];
}

/**
 * "Koordinata tekisligi" (board monitor, 7 Dec 2026): a real plane with A(2; 3) and B(−3; 2) plotted — the board the
 * owner's live lesson should have drawn (it drew the y axis as a second horizontal number line). Mock mode and the
 * LLM fallback for this skill. Positions are `place`d: the server layout puts them on the board.
 */
function cannedCoordPlane(): LessonSegment[] {
  return [
    {
      id: "k1",
      type: "explain",
      emotion: "happy",
      say: "Salom! Bugun koordinata tekisligini o'rganamiz. Har bir nuqtaning o'z manzili bor!",
      board: [{ op: "write", id: "rule", x: 0, y: 0, place: { row: "next" }, text: "Nuqta = (abssissa; ordinata)", size: "s" }],
    },
    {
      id: "k2",
      type: "explain",
      emotion: "neutral",
      say: "Tekislikda ikkita o'q bor. Gorizontal x o'qi va vertikal y o'qi. Ular nolda kesishadi.",
      board: [{ op: "plane", id: "tek", x: 0, y: 0, place: { row: "next" }, xRange: [-5, 5], yRange: [-5, 5], grid: true }],
    },
    {
      id: "k3",
      type: "explain",
      emotion: "thinking",
      say: "A nuqta: avval x bo'ylab o'ngga ikki qadam, keyin yuqoriga uch qadam. Demak, A ikki, uch.",
      board: [
        { op: "point", id: "pA", plane: "tek", x: 2, y: 3, label: "A" },
        { op: "write", id: "tA", x: 0, y: 0, place: { rightOf: "tek" }, text: "A(2; 3)", size: "s", color: "yellow" },
      ],
    },
    {
      id: "k4",
      type: "explain",
      emotion: "encouraging",
      say: "B nuqta: chapga uch qadam, yuqoriga ikki qadam. Chapga yursak, son manfiy bo'ladi!",
      board: [
        { op: "point", id: "pB", plane: "tek", x: -3, y: 2, label: "B" },
        { op: "write", id: "tB", x: 0, y: 0, place: { below: "tA" }, text: "B(−3; 2)", size: "s", color: "yellow" },
      ],
    },
    {
      id: "k5",
      type: "ask",
      emotion: "encouraging",
      say: "Qani, ayt-chi: A nuqtaning abssissasi nechaga teng?",
      board: [{ op: "highlight", target: "pA" }],
      expect: { kind: "number", answer: "2", prompt: "A ning abssissasi =" },
    },
    { id: "k6", type: "praise", emotion: "excited", say: "Barakalla! Abssissa — birinchi son, ikki.", board: [{ op: "write", id: "ans1", x: 0, y: 0, place: { below: "tB" }, text: "abssissa = 2", size: "s", color: "green" }] },
    {
      id: "k7",
      type: "ask",
      emotion: "thinking",
      say: "B nuqta qaysi chorakda yotadi? x manfiy, y musbat.",
      board: [{ op: "highlight", target: "pB" }],
      expect: { kind: "choice", answer: "II", choices: ["I", "II", "III", "IV"] },
    },
    { id: "k8", type: "praise", emotion: "excited", say: "Zo'r! Ikkinchi chorak. Endi nuqtalarni o'zing topa olasan!", board: [{ op: "write", id: "ans2", x: 0, y: 0, place: { below: "ans1" }, text: "B — II chorak", size: "s", color: "green" }] },
  ];
}

export function cannedLesson(skill: Skill, seed = 7): LessonSegment[] {
  if (skill.subject && skill.subject !== "matematika") return cannedOther(skill);
  if (skill.id === "coord-plane") return cannedCoordPlane();
  const r = seeded(seed);
  const p1 = generateProblem(skill.id, r);
  const p2 = generateProblem(skill.id, r);
  const short = (s: string) => (s.length > 34 ? s.slice(0, 33) + "…" : s);
  return [
    {
      id: "c1",
      type: "explain",
      emotion: "happy",
      say: `Salom! Bugun "${skill.title_uz}" mavzusini o'rganamiz.`,
      board: [
        { op: "write", id: "title", x: 50, y: 40, text: skill.title_uz.slice(0, 40), size: "m", color: "yellow" },
        { op: "line", id: "ul", from: [50, 100], to: [Math.min(950, 50 + skill.title_uz.length * 22), 100], color: "yellow" },
      ],
    },
    {
      id: "c2",
      type: "explain",
      emotion: "thinking",
      say: `Avval qoidani eslaymiz: ${p1.hint}`,
      board: [{ op: "write", id: "rule", x: 50, y: 150, text: short(p1.hint), size: "s" }],
    },
    {
      id: "c3",
      type: "ask",
      emotion: "encouraging",
      say: p1.q.length < 160 ? p1.q : "Doskadagi misolni yech.",
      board: [{ op: "write", id: "q1", x: 50, y: 250, text: short(p1.q), size: "s", color: "blue" }],
      expect: p1.expect,
    },
    { id: "c4", type: "praise", emotion: "excited", say: "Barakalla! Yana bittasini yechamiz.", board: [{ op: "write", id: "a1", x: 50, y: 300, text: `= ${p1.expect.answer}`, size: "s", color: "green" }] },
    {
      id: "c5",
      type: "ask",
      emotion: "encouraging",
      say: p2.q.length < 160 ? p2.q : "Endi bu misolni yech.",
      board: [{ op: "write", id: "q2", x: 50, y: 380, text: short(p2.q), size: "s", color: "blue" }],
      expect: p2.expect,
    },
    { id: "c6", type: "praise", emotion: "excited", say: "Zo'r! Bu mavzuni mashqda mustahkamlaymiz.", board: [{ op: "write", id: "a2", x: 50, y: 430, text: `= ${p2.expect.answer}`, size: "s", color: "green" }] },
  ];
}
