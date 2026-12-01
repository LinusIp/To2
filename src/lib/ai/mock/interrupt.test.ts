import { describe, expect, it } from "vitest";
import { mockInterrupt, quoteQ } from "./lessons";

describe("mock interrupt answer text", () => {
  it("keeps the question's own end mark (never '?.')", () => {
    expect(quoteQ("Nega olti?")).toBe("Nega olti?");
    expect(quoteQ("kasr nima")).toBe("kasr nima.");
    expect(quoteQ("x".repeat(100))).toMatch(/^x{79}…$/);
    const say = mockInterrupt("Bu qanday ishlaydi?", "nat-add-sub")[0].say;
    expect(say).toBe("Savoling: Bu qanday ishlaydi? Hozir oflayn rejimdaman, to'liq javobni internet bilan beraman.");
    expect(say).not.toMatch(/[?!.]\./);
  });
});
