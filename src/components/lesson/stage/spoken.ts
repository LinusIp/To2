// Spoken Uzbek answers → what the checker understands. STT gives words ("yigirma", "oltidan besh",
// "bir butun ikkidan bir"), the checker (mathjs) wants "20", "5/6", "1 1/2". Pure, no deps.

const UNITS: Record<string, number> = {
  nol: 0,
  bir: 1,
  ikki: 2,
  uch: 3,
  tort: 4,
  besh: 5,
  olti: 6,
  yetti: 7,
  sakkiz: 8,
  toqqiz: 9,
};
const TENS: Record<string, number> = {
  on: 10,
  yigirma: 20,
  ottiz: 30,
  qirq: 40,
  ellik: 50,
  oltmish: 60,
  yetmish: 70,
  sakson: 80,
  toqson: 90,
};

/** lower-case, drop o‘/g‘ apostrophes of every kind, keep letters, digits, spaces, "/", "-", "." */
export function foldUz(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ʻʼ‘’`'´]/g, "")
    .replace(/[^a-z0-9/.,\- ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Strip the case/plural endings STT often keeps: "beshta" → "besh", "yigirmaga" → "yigirma". */
function stem(w: string): string {
  for (const suf of ["tadan", "taga", "ta", "ga", "ni", "dir"]) {
    if (w.length > suf.length + 1 && w.endsWith(suf)) {
      const base = w.slice(0, -suf.length);
      if (base in UNITS || base in TENS || base === "yuz" || base === "ming") return base;
    }
  }
  return w;
}

/** Number words → a number ("ikki yuz o‘n besh" → 215). null when a word isn't a number word. */
export function wordsToNumber(words: string[]): number | null {
  if (!words.length) return null;
  let total = 0;
  let cur = 0;
  let neg = false;
  let any = false;
  for (const raw of words) {
    const w = stem(raw);
    if (w === "minus" || w === "manfiy") {
      neg = true;
      continue;
    }
    if (/^\d+$/.test(w)) {
      cur += Number(w);
      any = true;
    } else if (w in UNITS) {
      cur += UNITS[w];
      any = true;
    } else if (w in TENS) {
      cur += TENS[w];
      any = true;
    } else if (w === "yuz") {
      cur = (cur || 1) * 100;
      any = true;
    } else if (w === "ming") {
      total += (cur || 1) * 1000;
      cur = 0;
      any = true;
    } else return null;
  }
  if (!any) return null;
  const n = total + cur;
  return neg ? -n : n;
}

const FILLER = new Set(["javob", "javobi", "menimcha", "bu", "teng", "boladi", "bo", "ladi", "ha", "xullas", "u", "ozi", "yani", "esa", "e", "mm", "hmm"]);

/**
 * A learner's spoken (or typed) answer → a checker-ready string, or the input itself when it isn't number words.
 * "yigirma" → "20" · "oltidan besh" → "5/6" · "bir butun ikkidan bir" → "1 1/2" · "nol butun besh" → "0.5" · "5/6" → "5/6"
 */
export function spokenToAnswer(input: string): string {
  const s = foldUz(input);
  if (!s) return input.trim();
  // already digits / a fraction / an expression: keep it (just the first such token run)
  const digits = s.match(/-?\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?/);
  const words = s.split(" ").filter((w) => w && !FILLER.has(w));
  // "X butun Y" → mixed number or decimal ("nol butun besh" = 0.5, "bir butun ikkidan bir" = 1 1/2)
  const bi = words.indexOf("butun");
  if (bi > 0) {
    const whole = wordsToNumber(words.slice(0, bi));
    const rest = spokenToAnswer(words.slice(bi + 1).join(" "));
    if (whole != null && /^\d+\/\d+$/.test(rest)) return `${whole} ${rest}`;
    if (whole != null && /^\d+$/.test(rest)) return `${whole}.${rest}`;
  }
  // "oltidan besh" = 5/6 (denominator first, with -dan)
  const di = words.findIndex((w) => w.endsWith("dan") && wordsToNumber([w.slice(0, -3)]) != null);
  if (di >= 0) {
    const den = wordsToNumber([...words.slice(0, di), words[di].slice(0, -3)]);
    const num = wordsToNumber(words.slice(di + 1));
    if (den != null && num != null) return `${num}/${den}`;
  }
  const n = wordsToNumber(words);
  if (n != null) return String(n);
  if (digits) return digits[0].replace(/\s+/g, "");
  return input.trim();
}

/**
 * A voice transcript for an open question → the answer to check. A spoken choice ("ikkala tomondan uchni
 * ayiramiz") matches its tile first; otherwise number words become digits. Taps and typing skip this.
 */
export function voiceAnswer(transcript: string, choices?: readonly string[]): string {
  const said = foldUz(transcript);
  if (choices?.length) {
    const exact = choices.find((c) => foldUz(c) === said);
    if (exact) return exact;
    const asNum = spokenToAnswer(transcript);
    const byValue = choices.find((c) => foldUz(c) === foldUz(asNum));
    if (byValue) return byValue;
    const contained = choices.filter((c) => foldUz(c).length > 3 && said.includes(foldUz(c)));
    if (contained.length === 1) return contained[0];
  }
  return spokenToAnswer(transcript);
}
