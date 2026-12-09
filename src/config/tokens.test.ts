// The TS tokens (src/config/tokens.ts) and the CSS @theme block (src/app/globals.css) must be the same set with the same
// values; and the v2 utility classes must use tokens, not raw hex.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { answerBlocks, bentoRotation, color, radius, themeVars, tokenVar, typeScale, text, v2Alias } from "./tokens";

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
    expect(answerBlocks.map((b) => b.fill)).toEqual([color.cyan, color.sand, color.mint, color.teal]);
    expect(bentoRotation).toEqual(["cyan", "mint", "sand", "teal-soft"]);
  });

  it("aliases: the same value as the token they mirror", () => {
    for (const [v2, v4] of Object.entries(v2Alias)) expect(color[v2 as keyof typeof color], `${v2} = ${v4}`).toBe(color[v4]);
  });

  it("v5 values = docs/design/buddy-v5/Buddy-DESIGN.md colors", () => {
    const md = fs.readFileSync(new URL("../../docs/design/buddy-v5/Buddy-DESIGN.md", import.meta.url), "utf8");
    const front = md.slice(0, md.indexOf("typography:"));
    const pairs = [...front.matchAll(/^\s+([\w-]+):\s*"(#[0-9a-f]{6})"/gim)].map((m) => [m[1], m[2].toLowerCase()] as const);
    expect(pairs.length).toBe(16);
    for (const [name, hex] of pairs) expect(color[name as keyof typeof color], name).toBe(hex);
    expect(color.ground).toBe(color.paper);
    expect(radius.card).toBe("28px");
  });

  it("no navy / blue left in the interface palette", () => {
    expect(Object.keys(color).filter((k) => k.startsWith("navy"))).toEqual([]);
    const isBlue = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      return b > 140 && b - r > 60 && b - g > 40; // a saturated blue / navy
    };
    // sky = painted scene backdrop (not interface); everything else must not be blue
    const blues = Object.entries(color).filter(([k, v]) => !k.startsWith("sky") && v.startsWith("#") && isBlue(v));
    expect(blues).toEqual([]);
  });

  it("v5 contrast: ink on every brand colour, white only on ink, the text greys on paper (WCAG AA 4.5:1)", () => {
    const lum = (hex: string) => {
      const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = (a: string, b: string) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };
    for (const bg of ["cyan", "teal", "mint", "sand", "cyan-soft", "teal-soft", "mint-soft", "sand-soft", "paper", "card"] as const)
      expect(ratio(color.ink, color[bg]), `ink on ${bg}`).toBeGreaterThanOrEqual(4.5);
    expect(ratio(color.white, color.ink)).toBeGreaterThanOrEqual(4.5);
    for (const fg of ["ink-2", "mut", "teal-ink", "streak-ink", "xp-ink"] as const) {
      expect(ratio(color[fg], color.paper), `${fg} on paper`).toBeGreaterThanOrEqual(4.5);
      expect(ratio(color[fg], color.card), `${fg} on white`).toBeGreaterThanOrEqual(4.5);
    }
    expect(ratio(color["ink-2"], color["sand-soft"])).toBeGreaterThanOrEqual(4.5);
    expect(ratio(color.mut, color["sand-soft"])).toBeGreaterThanOrEqual(4.5);
    // white text on cyan / teal / mint / sand fails — the design forbids it, this documents why
    expect(ratio(color.white, color.teal)).toBeLessThan(4.5);
  });
});

describe("v2/v4 utility classes use tokens (no raw hex)", () => {
  // every rule whose selector names a v2 / v4 class / the tab bar / the press-in helper
  const V2 = /(^|[\s,>+~(])\.(v2-[\w-]+|v4-[\w-]+|v5-[\w-]+|dock|side-link|app-sidebar|tabbar|tab-pill|press-in|pulse-current|bus-seat|btn-primary|btn-green)\b/;
  const rules = [...noComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => V2.test(m[1]));

  it("finds the v2 rules", () => {
    expect(rules.length).toBeGreaterThan(30);
  });

  it("no #hex in their declarations", () => {
    const bad = rules.filter((m) => /#[0-9a-f]{3,8}\b/i.test(m[2])).map((m) => `${m[1].trim()} { ${m[2].trim()} }`);
    expect(bad).toEqual([]);
  });
});
