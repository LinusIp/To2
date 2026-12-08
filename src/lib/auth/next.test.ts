// safeNext: only our own paths survive; every trick that browsers read as another site falls back to /home.
import { describe, expect, it } from "vitest";
import { safeNext } from "./next";

const BS = String.fromCharCode(92); // a backslash, spelled out so no tool can eat it

describe("safeNext", () => {
  it("keeps same-site paths (with query and hash)", () => {
    expect(safeNext("/roadmap")).toBe("/roadmap");
    expect(safeNext("/lesson/frac-add?x=1#t")).toBe("/lesson/frac-add?x=1#t");
    expect(safeNext("/dev/../settings")).toBe("/settings");
  });

  it("refuses other sites, backslashes, control characters and odd input", () => {
    for (const v of [null, undefined, "", "home", "https://evil.com", "//evil.com", "/\\evil.com", "/\\/evil.com", "\\\\evil.com", "/\t/evil.com", "/\n/evil.com", "/x\\", "javascript:alert(1)", " /x", "/".padEnd(600, "a")]) {
      expect(safeNext(v as string | null)).toBe("/home");
    }
    expect(safeNext(`/${BS}evil.com`)).toBe("/home");
    expect(safeNext(`/${BS}${BS}evil.com`)).toBe("/home");
  });

  it("an encoded backslash stays a harmless path on our site", () => {
    expect(safeNext("/%5Cevil.com")).toBe("/%5Cevil.com");
    expect(new URL(safeNext("/%5Cevil.com"), "https://our.site").origin).toBe("https://our.site");
  });
});
