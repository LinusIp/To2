import { describe, expect, it } from "vitest";
import skills from "@/data/skills.uz.json";
import { topicKind } from "./topicKind";

describe("topicKind", () => {
  it("gives each Matematika section a picture different from its neighbours", () => {
    const sections = [...new Set((skills as { section: string }[]).map((s) => s.section))];
    const kinds = sections.map(topicKind);
    for (let i = 1; i < kinds.length; i++) expect(kinds[i], `${sections[i - 1]} → ${sections[i]}`).not.toBe(kinds[i - 1]);
    expect(kinds).not.toContain("book");
  });

  it("maps the sections that used to share a picture", () => {
    expect(topicKind("Natural sonlar")).toBe("number");
    expect(topicKind("Bo'linish va EKUK/EKUB")).toBe("division");
    expect(topicKind("Manfiy sonlar")).toBe("negative");
    expect(topicKind("Kasrlar")).toBe("fraction");
    expect(topicKind("O'nli kasrlar")).toBe("decimal");
    expect(topicKind("Ifodalar")).toBe("expression");
    expect(topicKind("Chiziqli tenglamalar")).toBe("equation");
    expect(topicKind("Koordinatalar va grafiklar")).toBe("coordinates");
  });
});
