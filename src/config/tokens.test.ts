// The TS tokens (src/config/tokens.ts) and the CSS @theme block (src/app/globals.css) must be the same set with the same
// values; and the v2 utility classes must use tokens, not raw hex.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { answerBlocks, color, themeVars, tokenVar, typeScale, text, v2Alias } from "./tokens";

const css = fs.readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const noComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "");
const norm = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase();

function themeBlock(): Record<string, string> {
  const start = css.indexOf("@theme static {");
  expect(start, "globals.css has an `@theme static {` block").toBeGreaterThan(-1);
  const end = css.indexOf("\n}", start);
  const body = noComments(css.slice(start + "@theme static {".length, end));
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    expect(out[m[1]], `${m[1]} is defined twice`).toBeUndefined();
    out[m[1]] = m[2];
  }
  return out;
}

describe("design tokens: TS ↔ CSS parity", () => {
  const cssVars = themeBlock();

  it("every TS token is in @theme with the same value", () => {
    for (const [name, value] of Object.entries(themeVars)) {
      expect(cssVars[name], `${name} missing in globals.css @theme`).toBeDefined();
      expect(norm(cssVars[name]), name).toBe(norm(value));
    }
  });

  it("every @theme variable is in tokens.ts", () => {
    const missing = Object.keys(cssVars).filter((k) => !(k in themeVars));
    expect(missing).toEqual([]);
  });

  it("t-* type utilities use the size tokens + the line heights / weights in typeScale", () => {
    for (const [name, t] of Object.entries(typeScale)) {
      const m = new RegExp(`@utility t-${name} \\{([^}]*)\\}`).exec(css);
      expect(m, `@utility t-${name}`).not.toBeNull();
      const body = m![1];
      expect(body).toContain(`font-size: var(--text-${t.size});`);
      expect(body).toContain(`line-height: ${t.lineHeight};`);
      expect(body).toContain(`font-weight: ${t.weight};`);
      expect(body.includes("var(--font-head)")).toBe(t.head);
      expect(text[t.size]).toBeDefined();
    }
  });

  it("helpers: tokenVar + answerBlocks", () => {
    expect(tokenVar.color.cta).toBe("var(--color-cta)");
    expect(tokenVar.radius.pill).toBe("var(--radius-pill)");
    expect(tokenVar.shadow["press-cta"]).toBe("var(--shadow-press-cta)");
    expect(answerBlocks.map((b) => b.fill)).toEqual([color["block-blue"], color["block-orange"], color["block-green"], color["block-purple"]]);
  });

  it("v2 names are aliases: the same value as their v4 twin", () => {
    for (const [v2, v4] of Object.entries(v2Alias)) expect(color[v2 as keyof typeof color], `${v2} = ${v4}`).toBe(color[v4]);
  });

  it("v4 values from generator/v3ds.py (AA deviations listed in tokens.ts)", () => {
    const v3ds = fs.readFileSync(new URL("../../docs/design/buddy-design-v4/generator/v3ds.py", import.meta.url), "utf8");
    const py = (k: string) => new RegExp(`\\b${k} = '(#[0-9a-f]{6})'`, "i").exec(v3ds)?.[1];
    const same: [string, keyof typeof color][] = [
      ["BG", "ground"], ["BG2", "ground-2"], ["LINE", "line"], ["LINE2", "edge"], ["INK", "ink"], ["INK2", "ink-2"], ["MUT", "mut"],
      ["BLUE", "brand"], ["BLUE_D", "brand-pressed"], ["BLUE_L", "brand-soft"], ["GREEN_D", "cta-pressed"], ["GREEN_L", "success-soft"],
      ["GREEN_T", "success-ink"], ["AMBER", "wrong"], ["AMBER_D", "wrong-pressed"], ["AMBER_L", "wrong-soft"], ["AMBER_T", "wrong-ink"],
      ["GOLD", "xp"], ["FLAME", "streak"], ["PURPLE", "purple"], ["NAVY", "navy"], ["NAVY2", "navy-2"],
    ];
    for (const [k, t] of same) expect(color[t], `${k} → ${t}`).toBe(py(k));
  });
});

describe("v2/v4 utility classes use tokens (no raw hex)", () => {
  // every rule whose selector names a v2 / v4 class / the tab bar / the press-in helper
  const V2 = /(^|[\s,>+~(])\.(v2-[\w-]+|v4-[\w-]+|tabbar|tab-pill|press-in|pulse-current|bus-seat|btn-primary|btn-green)\b/;
  const rules = [...noComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => V2.test(m[1]));

  it("finds the v2 rules", () => {
    expect(rules.length).toBeGreaterThan(30);
  });

  it("no #hex in their declarations", () => {
    const bad = rules.filter((m) => /#[0-9a-f]{3,8}\b/i.test(m[2])).map((m) => `${m[1].trim()} { ${m[2].trim()} }`);
    expect(bad).toEqual([]);
  });
});
