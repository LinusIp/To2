// Which picture a practice question gets (pure; used by PracticePicture.tsx, tested in fractionScene.test.ts).
export function pictureKind(skillId: string, section: string): "pizza" | "grid" | "blocks" | "line" | "balance" | "shape" | "graph" {
  if (section === "Kasrlar" || skillId.startsWith("frac")) return "pizza";
  if (section === "Foizlar" || section === "O'nli kasrlar") return "grid";
  if (section === "Manfiy sonlar") return "line";
  if (section === "Ifodalar" || section === "Chiziqli tenglamalar") return "balance";
  if (section === "Geometriya") return "shape";
  if (section.startsWith("Koordinata")) return "graph";
  return "blocks";
}

export type Frac = [number, number];
/** a fraction the picture can draw honestly: a proper fraction with 2–12 equal parts */
const drawable = ([k, n]: Frac) => n >= 2 && n <= 12 && k >= 0 && k <= n;

/** What a fractions question shows (QA #8: never a picture of a different fraction):
 *   "2/7 + 3/7 = ?"  → { sum }: two fraction circles, the sign, "=" and a dashed "?" circle (the v4 Q mockup)
 *   one fraction / "N ta teng bo'lak … M tasi" → { one }: that pizza, exactly k of n slices topped
 *   anything else (improper, 3+ fractions, mixed numbers, no fraction) → null: no picture at all */
export type FractionScene = { kind: "sum"; a: Frac; op: string; b: Frac } | { kind: "one"; f: Frac } | null;
export function fractionScene(q: string): FractionScene {
  const sum = q.match(/^\s*(\d+)\s*\/\s*(\d+)\s*([+\-−×·:÷])\s*(\d+)\s*\/\s*(\d+)\s*=\s*\?\s*$/);
  if (sum) {
    const a: Frac = [Number(sum[1]), Number(sum[2])];
    const b: Frac = [Number(sum[4]), Number(sum[5])];
    return drawable(a) && drawable(b) ? { kind: "sum", a, op: sum[3] === "-" ? "−" : sum[3], b } : null;
  }
  const all = [...q.matchAll(/(\d+)\s*\/\s*(\d+)/g)];
  if (all.length === 1 && !/\d\s+\d+\s*\//.test(q)) {
    const f: Frac = [Number(all[0][1]), Number(all[0][2])];
    return drawable(f) ? { kind: "one", f } : null;
  }
  if (all.length === 0) {
    const n = q.match(/(\d+)\s*ta\s*teng/);
    const k = q.match(/(\d+)\s*tasi/);
    if (n && k) {
      const f: Frac = [Number(k[1]), Number(n[1])];
      return drawable(f) ? { kind: "one", f } : null;
    }
  }
  return null;
}

/** is there an honest picture for this question? (fractions: only when it can be drawn exactly) */
export function hasPicture(skillId: string, section: string, q: string): boolean {
  return pictureKind(skillId, section) !== "pizza" || fractionScene(q) !== null;
}
