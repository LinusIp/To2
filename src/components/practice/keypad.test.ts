import { describe, expect, it } from "vitest";
import { KEYPAD_MAX, KEYPAD_ROWS, applyKey, canSubmit, keyLabel, sanitizeTyped, type KeypadKey } from "./keypad";

const press = (...keys: KeypadKey[]) => keys.reduce((v, k) => applyKey(v, k), "");

describe("keypad layout", () => {
  it("has every key once: 10 digits, /, −, comma and backspace", () => {
    const all = KEYPAD_ROWS.flat();
    expect(all).toHaveLength(14);
    expect(new Set(all).size).toBe(14);
    for (const d of "0123456789") expect(all).toContain(d);
  });
});

describe("applyKey", () => {
  it("types digits, a fraction and a decimal", () => {
    expect(press("1", "2")).toBe("12");
    expect(press("5", "/", "7")).toBe("5/7");
    expect(press("0", ",", "5")).toBe("0,5");
  });

  it("drops leading zeros in each part", () => {
    expect(press("0", "5")).toBe("5");
    expect(press("3", "/", "0", "4")).toBe("3/4");
    expect(press("−", "0", "7")).toBe("−7");
  });

  it("toggles the minus at the front, wherever it is pressed", () => {
    expect(press("5", "−")).toBe("−5");
    expect(press("5", "−", "−")).toBe("5");
    expect(press("−", "3", "/", "4")).toBe("−3/4");
    expect(press("3", "/", "4", "−")).toBe("−3/4");
  });

  it("allows one fraction bar, only after a digit", () => {
    expect(press("/")).toBe("");
    expect(press("−", "/")).toBe("−");
    expect(press("1", "/", "/")).toBe("1/");
    expect(press("1", "/", "2", "/")).toBe("1/2");
    expect(press("1", ",", "/")).toBe("1,");
  });

  it("allows one comma per part and adds the 0 in front of a bare comma", () => {
    expect(press(",")).toBe("0,");
    expect(press("1", ",", ",")).toBe("1,");
    expect(press("1", ",", "5", ",")).toBe("1,5");
    expect(press("1", "/", ",")).toBe("1/0,");
  });

  it("backspace removes the last character, and is safe on empty", () => {
    expect(press("1", "2", "back")).toBe("1");
    expect(press("back")).toBe("");
    expect(press("−", "back")).toBe("");
  });

  it("stops at the maximum length", () => {
    const v = press(...(Array.from({ length: 20 }, () => "9") as KeypadKey[]));
    expect(v).toHaveLength(KEYPAD_MAX);
    expect(applyKey(v, "back")).toHaveLength(KEYPAD_MAX - 1);
  });
});

describe("sanitizeTyped (physical keyboard / paste)", () => {
  it("maps ASCII minus and dot to the keypad's minus and comma", () => {
    expect(sanitizeTyped("-3")).toBe("−3");
    expect(sanitizeTyped("0.5")).toBe("0,5");
    expect(sanitizeTyped("5/6")).toBe("5/6");
  });
  it("drops letters, spaces and repeated signs", () => {
    expect(sanitizeTyped("x = 12 sm")).toBe("12");
    expect(sanitizeTyped("--4")).toBe("−4");
    expect(sanitizeTyped("1//2")).toBe("1/2");
  });
  it("keeps what applyKey would build (round-trip)", () => {
    for (const s of ["99999", "−3/4", "1,25", "7"]) expect(sanitizeTyped(s)).toBe(s);
  });
});

describe("canSubmit", () => {
  it("needs a digit at the end", () => {
    expect(canSubmit("")).toBe(false);
    expect(canSubmit("−")).toBe(false);
    expect(canSubmit("3/")).toBe(false);
    expect(canSubmit("0,")).toBe(false);
    expect(canSubmit("3/4")).toBe(true);
    expect(canSubmit("−2")).toBe(true);
  });
});

describe("keyLabel", () => {
  const names = { slash: "kasr chizig‘i", minus: "minus", comma: "vergul", back: "o‘chirish" };
  it("names the symbol keys and lets digits read themselves", () => {
    expect(keyLabel("/", names)).toBe("kasr chizig‘i");
    expect(keyLabel("−", names)).toBe("minus");
    expect(keyLabel(",", names)).toBe("vergul");
    expect(keyLabel("back", names)).toBe("o‘chirish");
    expect(keyLabel("7", names)).toBe("7");
  });
});
