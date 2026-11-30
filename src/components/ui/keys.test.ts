import { describe, expect, it } from "vitest";
import { choiceKey, isTypingTarget, openEdge, segmentKey, trapTab } from "./keys";

describe("segmentKey: radiogroup arrows", () => {
  it("moves and wraps", () => {
    expect(segmentKey("ArrowRight", 0, 2)).toBe(1);
    expect(segmentKey("ArrowRight", 1, 2)).toBe(0);
    expect(segmentKey("ArrowLeft", 0, 3)).toBe(2);
    expect(segmentKey("ArrowDown", 1, 3)).toBe(2);
    expect(segmentKey("Home", 2, 3)).toBe(0);
    expect(segmentKey("End", 0, 3)).toBe(2);
    expect(segmentKey("Enter", 0, 3)).toBeNull();
  });
});

const btn = { tagName: "BUTTON" };

describe("choiceKey: number keys pick answers only when it is safe", () => {
  it("1–4 pick, others don't", () => {
    expect(choiceKey({ key: "1", target: btn }, { count: 4 })).toBe(0);
    expect(choiceKey({ key: "4", target: btn }, { count: 4 })).toBe(3);
    expect(choiceKey({ key: "5", target: btn }, { count: 4 })).toBeNull();
    expect(choiceKey({ key: "3", target: btn }, { count: 2 })).toBeNull();
    expect(choiceKey({ key: "a", target: btn }, { count: 4 })).toBeNull();
    expect(choiceKey({ key: "0", target: btn }, { count: 4 })).toBeNull();
  });
  it("ignored while a modal sheet is open over the tiles", () => {
    expect(choiceKey({ key: "1", target: btn }, { count: 4, modalOpen: true })).toBeNull();
    // tiles that live inside the open dialog still work
    expect(choiceKey({ key: "1", target: btn }, { count: 4, modalOpen: true, insideModal: true })).toBe(0);
  });
  it("ignored while typing in a field, with a modifier, or disabled", () => {
    for (const tagName of ["INPUT", "TEXTAREA", "SELECT", "input"]) expect(choiceKey({ key: "2", target: { tagName } }, { count: 4 }), tagName).toBeNull();
    expect(choiceKey({ key: "2", target: { tagName: "DIV", isContentEditable: true } }, { count: 4 })).toBeNull();
    expect(choiceKey({ key: "2", ctrlKey: true, target: btn }, { count: 4 })).toBeNull();
    expect(choiceKey({ key: "2", metaKey: true, target: btn }, { count: 4 })).toBeNull();
    expect(choiceKey({ key: "2", altKey: true, target: btn }, { count: 4 })).toBeNull();
    expect(choiceKey({ key: "2", target: btn }, { count: 4, disabled: true })).toBeNull();
    expect(isTypingTarget(null)).toBe(false);
  });
});

describe("BottomSheet focus: only on the open edge", () => {
  it("re-renders while open (e.g. a new inline onClose) never move focus again", () => {
    const step = openEdge();
    expect([false, true, true, true, false, false, true].map(step)).toEqual([null, "focus", null, null, "restore", null, "focus"]);
  });
  it("Tab wraps inside the sheet", () => {
    expect(trapTab(3, 2, false)).toBe(0);
    expect(trapTab(3, 0, true)).toBe(2);
    expect(trapTab(3, 1, false)).toBeNull();
    expect(trapTab(3, -1, false)).toBe(0);
    expect(trapTab(0, 0, false)).toBeNull();
  });
});
