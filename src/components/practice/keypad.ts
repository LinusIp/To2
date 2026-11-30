// Number keypad input rules (practice free answers, docs/mockups/v2 decision "big number keypad"). Pure functions, so
// the keypad buttons and a physical keyboard (or Playwright's fill) build the answer the same way. The answer is still
// checked by mathjs on the server (src/lib/learning/checker.ts normalises "−" and the decimal comma), so the keypad only
// stops impossible strings ("//", "3,,4", "−−2"); it never judges the answer.

export type KeypadKey = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "/" | "−" | "," | "back";

/** The grid, row by row (4 columns). "0" and "back" span two columns in the last row. */
export const KEYPAD_ROWS: readonly (readonly KeypadKey[])[] = [
  ["1", "2", "3", "/"],
  ["4", "5", "6", "−"],
  ["7", "8", "9", ","],
  ["0", "back"],
];

/** longest answer the keypad builds ("−1234567/89" fits) */
export const KEYPAD_MAX = 12;

const MINUS = "−";
const isDigit = (k: string) => k.length === 1 && k >= "0" && k <= "9";

/** the part after the last "/" (the denominator), or the whole value */
const lastPart = (v: string) => v.slice(v.lastIndexOf("/") + 1);

/** Apply one key press to the current value and return the new value (unchanged when the key makes no sense there). */
export function applyKey(value: string, key: KeypadKey): string {
  if (key === "back") return value.slice(0, -1);
  if (key === MINUS) {
    // a sign toggle at the front: "5" → "−5" → "5" (a fraction's minus belongs in front of it too)
    return value.startsWith(MINUS) ? value.slice(1) : value.length < KEYPAD_MAX ? MINUS + value : value;
  }
  if (value.length >= KEYPAD_MAX) return value;
  const part = lastPart(value);
  if (isDigit(key)) {
    // no leading zeros: "0" + "5" → "5", "−0" + "5" → "−5", "3/0" + "4" → "3/4"
    if (part === "0" || part === `${MINUS}0`) return value.slice(0, -1) + key;
    return value + key;
  }
  if (key === "/") {
    // one fraction bar, after a whole number (not after "−" or a trailing comma)
    if (value.includes("/") || !/\d$/.test(value)) return value;
    return value + "/";
  }
  if (key === ",") {
    if (part.includes(",")) return value;
    // ",5" → "0,5"; also after "−" or "/"
    return /\d$/.test(value) ? value + "," : value + "0,";
  }
  return value;
}

/** Rebuild what was typed on a physical keyboard (or pasted) with the same rules: "-" → "−", "." → ",", others dropped. */
export function sanitizeTyped(raw: string): string {
  let v = "";
  for (const ch of raw) {
    const k = ch === "-" || ch === "–" || ch === "—" ? MINUS : ch === "." ? "," : ch;
    if (isDigit(k) || k === "/" || k === ",") v = applyKey(v, k as KeypadKey);
    else if (k === MINUS && !v.startsWith(MINUS)) v = applyKey(v, MINUS);
  }
  return v;
}

/** true when the value is a whole answer worth checking (has a digit, doesn't end in "/", "," or "−") */
export function canSubmit(value: string): boolean {
  return /\d/.test(value) && /\d$/.test(value);
}

/** the label a screen reader hears for a key (digits read themselves) */
export function keyLabel(key: KeypadKey, names: { slash: string; minus: string; comma: string; back: string }): string {
  if (key === "/") return names.slash;
  if (key === MINUS) return names.minus;
  if (key === ",") return names.comma;
  if (key === "back") return names.back;
  return key;
}
