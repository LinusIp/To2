import { describe, expect, it } from "vitest";
import { bentoTone, bentoTones } from "./bentoTone";

describe("bentoTone: the four-colour rotation", () => {
  it("starts cyan → mint → sand → teal-soft", () => {
    expect(bentoTones(4, 1)).toEqual(["cyan", "mint", "sand", "teal-soft"]);
    expect(bentoTones(4, 2)).toEqual(["cyan", "mint", "sand", "teal-soft"]);
  });

  it("never gives two neighbours (left/right or up/down) the same colour", () => {
    for (let cols = 1; cols <= 6; cols++)
      for (let start = 0; start < 4; start++) {
        const t = bentoTones(24, cols, start);
        t.forEach((c, i) => {
          if (i % cols !== cols - 1 && i + 1 < t.length) expect(t[i + 1], `cols ${cols} #${i} right`).not.toBe(c);
          if (i + cols < t.length) expect(t[i + cols], `cols ${cols} #${i} below`).not.toBe(c);
        });
      }
  });

  it("start shifts the rotation; bad input stays safe", () => {
    expect(bentoTone(0, 2, 1)).toBe("mint");
    expect(bentoTone(0, 0)).toBe("cyan");
    expect(bentoTone(1, 2, -1)).toBe("cyan");
    expect(bentoTones(-3)).toEqual([]);
  });
});
