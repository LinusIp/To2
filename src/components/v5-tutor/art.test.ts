import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TUTOR_RENDERS, TUTOR_RENDERS_DIR, V5_TUTORS, v5Face, v5Stand } from "./art";

const pub = (url: string) => join(process.cwd(), "public", url);

describe("v5 tutor art", () => {
  it("TUTOR_RENDERS matches what is in public/v5/tutors (flip it when the owner's renders land)", () => {
    const there = V5_TUTORS.every((id) => existsSync(pub(`${TUTOR_RENDERS_DIR}/${id}.webp`)));
    expect(TUTOR_RENDERS).toBe(there);
  });
  it("every tutor's stand render and face exist", () => {
    for (const id of V5_TUTORS) {
      expect(existsSync(pub(v5Stand(id))), v5Stand(id)).toBe(true);
      expect(existsSync(pub(v5Face(id))), v5Face(id)).toBe(true);
    }
  });
});
