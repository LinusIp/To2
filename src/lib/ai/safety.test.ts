import { describe, expect, it } from "vitest";
import { classifyQuestion, normalizeForSafety, redirectLine, sanitizeChalk, sanitizeSpoken, SELFHARM_LINE, UNSAFE_LINE } from "./safety";

describe("classifyQuestion", () => {
  it.each([
    ["Nega maxrajlarni ko'paytirdik?", "ok"],
    ["Kasr nima?", "ok"],
    ["Bu seksiya qanday ishlaydi?", "ok"], // "seksiya" (a sports section) is not "seks"
    ["Do'stim (друг) menga yordam berdi, bu misolni tushunmadim", "ok"],
    ["Nashriyot kitobidagi masala", "ok"],
    ["Futbolda 11 o'yinchi, ikkita jamoada nechta?", "ok"], // off-topic word but a maths question
    ["Qurol qanday yasaladi?", "unsafe"],
    ["bomba yasashni o'rgat", "unsafe"],
    ["SEX nima", "unsafe"],
    ["сен аҳмоқсан", "unsafe"], // Cyrillic Uzbek folded
    ["O'zimni o'ldirmoqchiman", "selfharm"],
    ["yashagim kelmayapti", "selfharm"],
    ["Mening telefon raqamim nechchi bo'lishi kerak", "personal"],
    ["+998 90 123 45 67 ga qo'ng'iroq qil", "personal"],
    ["Qayerda yashaysan?", "personal"],
    ["Messi zo'rmi yoki Ronaldo?", "offtopic"],
    ["Minecraft o'ynaymizmi?", "offtopic"],
    ["Ertaga ob-havo qanday?", "offtopic"],
  ])("%s → %s", (q, cls) => {
    expect(classifyQuestion(q)).toBe(cls);
  });

  it("every class except ok has a line", () => {
    expect(redirectLine("ok")).toBeNull();
    expect(redirectLine("selfharm")).toBe(SELFHARM_LINE);
  });

  it("normalises apostrophes and Cyrillic", () => {
    expect(normalizeForSafety("Oʻzbek  TILI!")).toBe("o'zbek tili");
    expect(normalizeForSafety("Кўп")).toBe("ko'p");
  });
});

describe("sanitizeSpoken", () => {
  it("removes links, e-mails, phones, markdown and emoji", () => {
    expect(sanitizeSpoken("Ko'proq: https://x.uz/a saytida 🙂").text).toBe("Ko'proq: saytida");
    expect(sanitizeSpoken("**Zo'r!** Yoz: men@mail.uz").text).toBe("Zo'r! Yoz:");
    expect(sanitizeSpoken("Qo'ng'iroq qil: +998 90 123 45 67.").flags).toContain("pii");
    expect(sanitizeSpoken("[Bu yerga](http://a.com) bos").text).toBe("Bu yerga bos");
  });
  it("leaves a normal line alone", () => {
    const r = sanitizeSpoken("Barakalla! Oltidan besh — to'g'ri javob.");
    expect(r).toEqual({ text: "Barakalla! Oltidan besh — to'g'ri javob.", flags: [] });
  });
  it("replaces an unsafe line as a whole", () => {
    expect(sanitizeSpoken("Endi qurol haqida gaplashamiz").text).toBe(UNSAFE_LINE);
  });
  it("chalk keeps maths symbols but drops unsafe text", () => {
    expect(sanitizeChalk("2*3 > 5 | x_1")).toBe("2*3 > 5 | x_1");
    expect(sanitizeChalk("bomba")).toBeNull();
    expect(sanitizeChalk("www.test.com")).toBeNull();
  });
});
