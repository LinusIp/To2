import { describe, expect, it } from "vitest";
import { canonicalQuestion, isSelfContained, stem } from "./questionKey";

/** [set A question, same intent rephrased (bench set B), quick spoken/typed variant] — scripts/bench-answers.mjs PLAN */
const BENCH: [string, string, string][] = [
  ["Nega bloklarni bir xil qilish kerak?", "Bloklar nega teng bo'lishi kerak?", "nega bloklar bir xil bo'lishi kerak"],
  ["Kasr nima o'zi?", "Kasr degani nima?", "kasr nima"],
  ["Tushunmadim, qaytadan tushuntiring", "Yana bir marta tushuntirib bering", "tushunmadim qayta tushuntiring"],
  ["Nega maxrajlarni ko'paytirdik?", "Maxrajlarni nega ko'paytiramiz?", "nega maxrajlarni ko'paytirdik"],
  ["Nega oltiga keltirdik?", "Nega aynan olti?", "nega oltiga"],
  ["Surat nima?", "Surat degani nima?", "surat nima o'zi"],
  ["Uchdan bir qanday qilib oltidan ikki bo'ldi?", "Nega uchdan bir oltidan ikkiga teng?", "uchdan bir qanday oltidan ikki bo'ldi"],
  ["Suratni nechaga ko'paytiramiz?", "Suratni nimaga ko'paytirish kerak?", "suratni nechaga ko'paytiramiz"],
  ["Tenglama nima?", "Tenglama degani nima?", "tenglama nima o'zi"],
  ["Iks nima degani?", "X harfi nimani bildiradi?", "iks nima"],
  ["Nega tarozi deyapsiz?", "Tenglama nega tarozi?", "nega tarozi"],
  ["Nega uchni ayiramiz?", "Uchni nega ayirish kerak?", "nega uchni ayirdik"],
  ["Ikkala tomondan nega?", "Nega ikkala tomondan ayiramiz?", "nega ikkala tomondan"],
  ["Nega ikkiga bo'lamiz?", "Ikkiga bo'lish nega kerak?", "nega ikkiga bo'ldik"],
  ["Ikki iks degani nima?", "Ikki iks bu nima?", "ikki iks nima degani"],
  ["Foiz nima?", "Foiz degani nima?", "foiz nima o'zi"],
  ["Yuzdan bir qism nima degani?", "Yuzdan bir degani nima?", "yuzdan bir qism nima"],
  ["Nega to'rtga bo'lamiz?", "To'rtga nega bo'lish kerak?", "nega to'rtga bo'ldik"],
  ["Yigirma besh foiz nega chorak?", "Nega yigirma besh foiz to'rtdan bir?", "yigirma besh foiz nega chorak"],
  ["Chorak nima?", "Chorak degani nima?", "chorak nima o'zi"],
  ["Bir yuz yigirmani to'rtga qanday bo'lamiz?", "Yuz yigirma to'rtga qanday bo'linadi?", "bir yuz yigirmani to'rtga qanday bo'lamiz"],
];

describe("canonical question (answer cache key text)", () => {
  it("realistic variants of the same question meet in one key", () => {
    const same = (a: string, b: string) => canonicalQuestion(a) === canonicalQuestion(b);
    expect(same("Kasr nima o'zi?", "kasr degani nima")).toBe(true);
    expect(same("Ustoz, iltimos, kasr nima?", "Kasr nima?")).toBe(true);
    expect(same("Nega maxrajlarni ko'paytirdik?", "Maxrajlarni nega ko'paytiramiz?")).toBe(true);
    expect(same("Nimaga maxrajlarni ko‘paytirdik", "nega maxrajlarni ko'paytirdik?!")).toBe(true);
    expect(same("Nega 6 ga?", "Nega olti ga?")).toBe(true);
    expect(canonicalQuestion("Kasr nima o'zi?")).toBe("nima kasr");
  });

  it("different questions never share a key", () => {
    const differ = (a: string, b: string) => expect(canonicalQuestion(a), `${a} | ${b}`).not.toBe(canonicalQuestion(b));
    differ("Nega maxrajlarni ko'paytirdik?", "Nega maxrajlarni ko'paytirmadik?"); // negation
    differ("Nega maxrajlarni qo'shamiz?", "Nega maxrajlarni qo'shmaymiz?");
    differ("Nega oltiga bo'lamiz?", "Nega oltidan ayiramiz?");
    differ("Nega oltiga?", "Nega oltidan?"); // numbers keep their case
    differ("Nega olti?", "Nega yetti?");
    differ("Nega olti emas, yetti?", "Nega olti?");
    differ("Surat nima?", "Maxraj nima?");
    differ("Uchdan bir nima?", "Uchga bir nima?");
    differ("Bo'lak nima?", "Bo'lish nima?");
    differ("Nega maxrajlarni ko'paytirdik?", "Nega suratlarni ko'paytirdik?");
    differ("Foiz nima?", "Foizni qanday topamiz?");
  });

  it("stems: plural / case / person / tense go, negation and number words stay", () => {
    expect(stem("maxrajlarni")).toBe("maxraj");
    expect(stem("ko'paytirdik")).toBe("ko'paytir");
    expect(stem("ko'paytiramiz")).toBe("ko'paytir");
    expect(stem("ko'paytirmadik")).toBe("ko'paytirma");
    expect(stem("oltiga")).toBe("oltiga");
    expect(stem("to'rtdan")).toBe("to'rtdan");
    expect(stem("uch")).toBe("uch");
  });

  it("hit rate on the bench phrasings (reported in docs/plan/answer-speed/report.md)", () => {
    let quick = 0;
    let rephrased = 0;
    for (const [a, b, c] of BENCH) {
      if (canonicalQuestion(a) === canonicalQuestion(c)) quick++;
      if (canonicalQuestion(a) === canonicalQuestion(b)) rephrased++;
    }
    console.log(`canonical hit rate: quick variants ${quick}/${BENCH.length}, rephrased ${rephrased}/${BENCH.length}`);
    expect(quick).toBeGreaterThanOrEqual(15);
  });

  it("self-contained questions (shared by every step of a lesson) vs ones that point at the moment", () => {
    expect(isSelfContained("Kasr nima o'zi?")).toBe(true);
    expect(isSelfContained("Nega uchni ayiramiz?")).toBe(true);
    expect(isSelfContained("Nega?")).toBe(false);
    expect(isSelfContained("Bu qanday chiqdi?")).toBe(false);
    expect(isSelfContained("Nega shunday?")).toBe(false);
    expect(isSelfContained("Tushunmadim")).toBe(false);
    expect(isSelfContained("Ustoz, iltimos, yana bir marta")).toBe(false);
  });
});
