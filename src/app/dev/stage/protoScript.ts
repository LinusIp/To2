// The prototype's lesson (docs/design/buddy-design-v4/prototype/index.html STEPS: three groups of five cubes →
// 5 + 5 + 5 = 15 → 3 × 5 = 15 → "4 × 5?" → 4 × 5 = 20 ✓) as a lesson script, so /dev/stage?proto=1 plays the same
// lesson on <ClassroomStage> + the v4 lesson screens for a side-by-side with the prototype. Dev only — real lessons
// live in src/data/lessons (To2-learning-content). Coordinates: the prototype's flat board (1000 wide), its text
// baselines (80 px font) turned into this board's top-left `y` (size "l" = 60 px).
import type { BoardCommand } from "@/lib/ai/schema";
import { loadLessonScript, type LessonScript } from "@/lib/lesson/script";

const cubes: BoardCommand[] = [];
for (let g = 0; g < 3; g++) {
  const gx = 255 + g * 245;
  const gy = 110;
  const cells = [
    [0, 0],
    [1, 0],
    [2, 0],
    [0.5, 1],
    [1.5, 1],
  ];
  cells.forEach(([cx, cy], i) => cubes.push({ op: "rect", id: `cube-${g}-${i}`, x: gx + cx * 52, y: gy + cy * 52, w: 40, h: 40, color: "ink" }));
  cubes.push({ op: "write", id: `five-${g}`, x: gx + 54, y: gy + 118, text: "5", size: "l", color: "yellow" });
}

export const PROTO_SCRIPT: LessonScript = loadLessonScript(
  {
    id: "dev-proto-multiply",
    skillId: "mult-intro",
    title: "Ko‘paytirish",
    tutorId: "ziyo",
    steps: [
      { kind: "say", id: "hi", text: "Salom! Men Ziyo. Bugun ko‘paytirishni o‘rganamiz.", gesture: "wave", look: "learner" },
      { kind: "write", id: "groups", text: "Doskaga qara: uchta guruh, har birida beshtadan kubik bor.", chalk: cubes },
      { kind: "write", id: "sum", text: "Hammasini sanash uchun qo‘shamiz: besh, qo‘shuv besh, qo‘shuv besh.", chalk: [{ op: "write", id: "sum", x: 255, y: 300, text: "5 + 5 + 5 = 15", size: "l" }] },
      { kind: "write", id: "prod", text: "Buni qisqaroq yozsa bo‘ladi: uch karra besh. Ko‘paytirish — bir xil sonlarni tez qo‘shish.", chalk: [{ op: "write", id: "prod", x: 255, y: 400, text: "3 × 5 = 15", size: "l", color: "yellow" }] },
      {
        kind: "ask",
        id: "ask",
        text: "Endi sen ayt: to‘rt karra besh nechaga teng?",
        expect: { kind: "number", answer: "20", choices: ["15", "20", "25"] },
        hints: ["To‘rtta beshlikni qo‘shib ko‘r: besh, o‘n, o‘n besh..."],
        right: "Barakalla! To‘g‘ri, yigirma! To‘rtta beshlik — yigirma.",
        wrong: "Deyarli!",
        answerMode: "choice",
      },
      { kind: "write", id: "answer", chalk: [{ op: "write", id: "ans", x: 255, y: 500, text: "4 × 5 = 20", size: "l", color: "green" }, { op: "tick", id: "tick", x: 640, y: 530 } as BoardCommand] },
      { kind: "say", id: "bye", text: "Dars tugadi. Zo‘r ishlading!", gesture: "wave" },
    ],
  },
  "dev-proto",
);
