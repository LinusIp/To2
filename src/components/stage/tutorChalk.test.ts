// QA B4: the tutor must NEVER cover chalk — for every lesson, every tutor, at every point of the lesson. The tutors'
// reach comes from tutorEnvelope.ts (measured on Ziyo, Lola and Blokbek through every calm motion with
// scripts/tutor-envelope.mjs); the chalk is the real handwriting strokes the board draws, warped onto the painting.
import { describe, expect, it } from "vitest";
import { LESSON_SCRIPTS } from "@/data/lessons";
import { applyCommand, emptyBoard, type BoardState } from "@/lib/board/model";
import { inkFor } from "@/components/board/ink";
import { PHONE_FRAME, SPOTS_IMG, TUTOR_HEIGHT, clearFrontX, flatToImage, restView } from "./geometry";
import { ENVELOPE_AT_TUTOR_HEIGHT, ENVELOPE_HEIGHT, frontEnvelope } from "./tutorEnvelope";
import type { LessonScript } from "@/lib/lesson/script";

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

describe("the tutor never covers chalk (QA B4)", () => {
  for (const script of Object.values(LESSON_SCRIPTS)) {
    it(`${script.skillId}: at every step the front spot keeps every tutor's envelope off the chalk`, () => {
      let stepsAside = 0;
      for (const board of boards(script)) {
        const chalk = chalkBoxes(board);
        const fx = clearFrontX(chalk);
        const env = frontEnvelope(fx, realHeight, 0);
        for (const r of env) for (const c of chalk) expect(hit(r, c), `${script.skillId}: tutor at x ${fx.toFixed(0)} vs chalk at ${c.x0.toFixed(0)},${c.y0.toFixed(0)}`).toBe(false);
        if (fx < SPOTS_IMG.front.x) stepsAside++;
        // stepping aside stays modest: at most ~70 image px (≈ 30 px on a phone) of the tutor past the frame's edge
        expect(fx).toBeGreaterThan(SPOTS_IMG.front.x - 70);
      }
      // most of the lesson he stands at his normal spot
      expect(stepsAside).toBeLessThanOrEqual(Math.ceil(script.steps.length / 2));
    });
  }

  it("the normal front spot shows the whole tutor in the phone framing and clears the board's first chalk column", () => {
    const v = restView(390, 532);
    expect(v.x).toBe(PHONE_FRAME.x);
    const env = frontEnvelope(SPOTS_IMG.front.x, realHeight);
    expect(Math.min(...env.map((r) => r.x0))).toBeGreaterThanOrEqual(v.x); // nothing cut off on the left
    // the head and shoulders (above the hands) clear the first column of writing (flat x 30)
    const firstColumn = flatToImage(30, 100)[0];
    for (const r of env.filter((r) => r.y1 <= 820 && r.y0 < 700)) expect(r.x1).toBeLessThanOrEqual(firstColumn);
  });
});
