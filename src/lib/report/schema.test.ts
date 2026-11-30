import { describe, expect, it } from "vitest";
import { reportInput, scrub } from "./schema";

const ok = { kind: "note", skillId: "frac-add-unlike", answer: "Maxrajlarni ko'paytiramiz.", reason: "math" };

describe("reportInput (POST /api/report body)", () => {
  it("accepts a minimal report and the optional fields", () => {
    expect(reportInput.safeParse(ok).success).toBe(true);
    const r = reportInput.parse({ ...ok, segmentId: "n1", source: "interrupt-cache", tutor: "agent-shox", question: "Nega?", comment: "javob 5/6 bo'lishi kerak" });
    expect(r).toMatchObject({ segmentId: "n1", source: "interrupt-cache", tutor: "agent-shox", question: "Nega?", comment: "javob 5/6 bo'lishi kerak" });
  });

  it("only takes the 4 reasons and the 3 kinds", () => {
    for (const reason of ["math", "unclear", "offtopic", "inappropriate"]) expect(reportInput.safeParse({ ...ok, reason }).success).toBe(true);
    expect(reportInput.safeParse({ ...ok, reason: "spam" }).success).toBe(false);
    expect(reportInput.safeParse({ ...ok, kind: "bug" }).success).toBe(false);
  });

  it("needs the answer text and a clean skill id", () => {
    expect(reportInput.safeParse({ ...ok, answer: "  " }).success).toBe(false);
    expect(reportInput.safeParse({ ...ok, answer: "x".repeat(2001) }).success).toBe(false);
    expect(reportInput.safeParse({ ...ok, skillId: "../etc" }).success).toBe(false);
    expect(reportInput.safeParse({ ...ok, skillId: undefined }).success).toBe(false);
  });

  it("limits the comment to 300 characters", () => {
    expect(reportInput.safeParse({ ...ok, comment: "a".repeat(300) }).success).toBe(true);
    expect(reportInput.safeParse({ ...ok, comment: "a".repeat(301) }).success).toBe(false);
  });

  it("refuses personal fields (strict: no user id, nickname, ip, audio)", () => {
    for (const extra of [{ userId: "u1" }, { nickname: "Ali" }, { ip: "1.2.3.4" }, { audio: "…" }]) expect(reportInput.safeParse({ ...ok, ...extra }).success).toBe(false);
  });

  it("cleans odd metadata instead of losing the report", () => {
    const r = reportInput.parse({ ...ok, segmentId: "seg 1 <b>", source: "LLM!", tutor: "" });
    expect(r.segmentId).toBe("seg1b");
    expect(r.source).toBe("LLM");
    expect(r.tutor).toBeUndefined();
  });

  it("scrubs phone numbers and e-mails from the comment and the question", () => {
    const r = reportInput.parse({ ...ok, question: "Mening raqamim +998 90 123 45 67, yordam ber", comment: "yozing ali@mail.uz ga" });
    expect(r.question).toBe("Mening raqamim …, yordam ber");
    expect(r.comment).toBe("yozing … ga");
  });
});

describe("scrub", () => {
  it("keeps maths and short numbers", () => {
    expect(scrub("1/2 + 1/3 = 5/6")).toBe("1/2 + 1/3 = 5/6");
    expect(scrub("12 · 34 = 408")).toBe("12 · 34 = 408");
    expect(scrub("2024 yil")).toBe("2024 yil");
  });
  it("keeps big numbers in maths comments", () => {
    expect(scrub("1234567 ni 7 ga bo'lsak 176366 chiqadi")).toBe("1234567 ni 7 ga bo'lsak 176366 chiqadi");
    expect(scrub("123456789 + 1 = 123456790")).toBe("123456789 + 1 = 123456790");
    expect(scrub("javob 12345678901 bo'lishi kerak")).toBe("javob 12345678901 bo'lishi kerak");
    expect(scrub("1 234 567 va 123 456 789")).toBe("1 234 567 va 123 456 789");
    expect(scrub("2026-11-30 kuni")).toBe("2026-11-30 kuni");
    expect(scrub("3,1415926 ≈ π")).toBe("3,1415926 ≈ π");
    expect(scrub("-1234567 + 1234567 = 0")).toBe("-1234567 + 1234567 = 0");
  });
  it("removes Uzbek phone numbers in their usual shapes", () => {
    expect(scrub("+998 90 123 45 67")).toBe("…");
    expect(scrub("998901234567 ga yoz")).toBe("… ga yoz");
    expect(scrub("+998(90)123-45-67")).toBe("…");
    expect(scrub("+998 90 1234567")).toBe("…");
    expect(scrub("90 123 45 67")).toBe("…");
    expect(scrub("(90) 123-45-67 ga qo'ng'iroq")).toBe("… ga qo'ng'iroq");
    expect(scrub("tel: 90-123-45-67.")).toBe("tel: ….");
  });
  it("removes other international numbers and e-mails", () => {
    expect(scrub("+7 701 123 4567")).toBe("…");
    expect(scrub("+12025550123")).toBe("…");
    expect(scrub("a.b@c.uz")).toBe("…");
  });
});
