// QA B4: the tutor must NEVER cover chalk — for every lesson, every tutor, at every point of the lesson. The tutors'
// reach comes from tutorEnvelope.ts (measured on Ziyo, Lola and Blokbek through every calm motion with
// scripts/tutor-envelope.mjs); the chalk is the real handwriting strokes the board draws, warped onto the painting.
import { describe, expect, it } from "vitest";
import { LESSON_SCRIPTS } from "@/data/lessons";
import { applyCommand, emptyBoard, type BoardState } from "@/lib/board/model";
import { inkFor } from "@/components/board/ink";
import { PHONE_FRAME, SPOTS_IMG, TUTOR_HEIGHT, flatToImage, frontSpot, restView } from "./geometry";
import { ENVELOPE_AT_TUTOR_HEIGHT, ENVELOPE_HEIGHT, frontEnvelope } from "./tutorEnvelope";
import type { LessonScript } from "@/lib/lesson/script";
import { SPEAKING_UNITS, casesOf } from "@/config/courses/english/speaking";
import { speakingScript } from "@/config/courses/english/speaking/lesson";

type Box = { x0: number; x1: number; y0: number; y1: number };
const realHeight = (TUTOR_HEIGHT * ENVELOPE_HEIGHT) / ENVELOPE_AT_TUTOR_HEIGHT;

function chalkBoxes(board: BoardState): Box[] {
  const out: Box[] = [];
  for (const el of board.els) {
    const strokes = inkFor(el, null).strokes; // exactly what the board draws
    let b: Box | null = null;
    for (const s of strokes)
      for (const [px, py] of s.pts) {
        const [x, y] = flatToImage(px, py);
        b = b ? { x0: Math.min(b.x0, x), x1: Math.max(b.x1, x), y0: Math.min(b.y0, y), y1: Math.max(b.y1, y) } : { x0: x, x1: x, y0: y, y1: y };
      }
    if (b) out.push(b);
  }
  return out;
}

/** the board before each step (when the tutor may be at the front) and at the end */
function boards(script: LessonScript): BoardState[] {
  const out: BoardState[] = [];
  let b = emptyBoard();
  for (const st of script.steps) {
    out.push(b);
    if ("chalk" in st && st.chalk) for (const c of st.chalk) b = applyCommand(b, c);
  }
  out.push(b);
  return out;
}

const hit = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

describe("the tutor never covers chalk while the learner reads (QA B4)", () => {
  // a 390×844 phone: the stage is 390×532 (63 %)
  const cw = 390;
  const ch = 532;
  const view = restView(cw, ch);
  // every bundled maths lesson and every English speaking unit (speaking-buddy, 8 Dec: he was cut at the phone's left edge)
  const scripts: LessonScript[] = [...Object.values(LESSON_SCRIPTS), ...SPEAKING_UNITS.map((u) => speakingScript(u, casesOf))];
  for (const script of scripts) {
    it(`${script.skillId}: at every step the reading spot keeps every tutor's envelope off the chalk`, () => {
      for (const board of boards(script)) {
        const chalk = chalkBoxes(board);
        const spot = frontSpot(chalk, view, cw, ch);
        const env = frontEnvelope(spot.x, realHeight, 0, spot.y);
        for (const r of env) for (const c of chalk) expect(hit(r, c), `${script.skillId}: tutor at ${spot.x.toFixed(0)},${spot.y} vs chalk at ${c.x0.toFixed(0)},${c.y0.toFixed(0)}`).toBe(false);
        // his feet stay on screen (above the panel's rounded top)
        expect(spot.y).toBeLessThanOrEqual(view.y + (ch * 0.94) / view.k);
        // and the tighter phone framing (4 Dec) never cuts him at the left edge: his body (≈ ±100 image px) is in frame
        expect(spot.x - 100, `${script.skillId}: tutor at ${spot.x.toFixed(0)} cut by the frame at ${view.x}`).toBeGreaterThanOrEqual(view.x);
      }
    });
  }

  it("the phone framing starts at PHONE_FRAME.x, left of the front spot and the board", () => {
    expect(view.x).toBe(PHONE_FRAME.x);
    expect(SPOTS_IMG.front.x).toBeGreaterThan(PHONE_FRAME.x);
    expect(flatToImage(0, 0)[0]).toBeGreaterThan(PHONE_FRAME.x);
  });
});
