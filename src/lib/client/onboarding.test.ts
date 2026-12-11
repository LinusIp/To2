import { describe, expect, it } from "vitest";
import { firstLessonHref } from "./onboarding";

const off = { presets: [] as string[], handsFree: false };

describe("firstLessonHref", () => {
  it("goes straight to the path's current lesson, or Home without one", () => {
    expect(firstLessonHref("frac-add-unlike", off)).toBe("/lesson/frac-add-unlike");
    expect(firstLessonHref(null, off)).toBe("/home");
  });
  it("shows /qulaylik first only when an inclusive or hands-free mode is on", () => {
    expect(firstLessonHref("lin-eq", { presets: ["vision"], handsFree: false })).toBe("/qulaylik?next=%2Flesson%2Flin-eq");
    expect(firstLessonHref("lin-eq", { presets: [], handsFree: true })).toBe("/qulaylik?next=%2Flesson%2Flin-eq");
  });
});
