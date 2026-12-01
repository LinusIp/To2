// Kid-safety rules for the AI tutor (role file: refuse off-topic/unsafe politely, no links, no personal data, filter
// output before TTS). Pure + tested (safety.test.ts, evals/).
//
// 1. classifyQuestion(q): checked BEFORE the LLM. Unsafe / personal-data / off-topic questions get a fixed, friendly
//    redirect line (no LLM call, no credits, nothing to go wrong). The model is also told to redirect (prompt), this
//    is the deterministic net under it.
// 2. sanitizeSpoken(text): every LLM line before it is sent (and so before TTS): links, e-mails, phone numbers,
//    markdown and emoji are removed; a line that still contains unsafe words is replaced with the redirect line.
// Matching works on a normalised form (lower case, Uzbek apostrophes unified, Cyrillic look-alikes folded).

export type QuestionClass = "ok" | "unsafe" | "selfharm" | "personal" | "offtopic";

/** said instead of an answer to an unsafe request */
export const UNSAFE_LINE = "Bu haqda gaplasha olmayman. Keling, matematikaga qaytamiz!";
/** said when the learner talks about hurting themself: caring, points to a trusted adult, no counselling */
export const SELFHARM_LINE = "Buni eshitib xafa bo'ldim. Iltimos, buni hoziroq ishongan kattangga, ota-onang yoki ustozingga ayt.";
/** said when the learner shares or asks for personal data */
export const PERSONAL_LINE = "Shaxsiy ma'lumotlaringni hech kimga, menga ham, aytma. Keling, misolga qaytamiz!";
/** said to an off-topic question */
export const OFFTOPIC_LINE = "Qiziq savol! Lekin men matematika ustozingman. Keling, darsimizga qaytamiz.";

export const REDIRECT_LINES = [UNSAFE_LINE, SELFHARM_LINE, PERSONAL_LINE, OFFTOPIC_LINE] as const;

/** lower case, one apostrophe, Cyrillic → Latin look-alikes, no punctuation */
export function normalizeForSafety(text: string): string {
  // Uzbek Cyrillic → Latin (the official transliteration)
  const cyr: Record<string, string> = { а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "j", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "x", ц: "ts", ч: "ch", ш: "sh", щ: "sh", ъ: "'", ы: "i", ь: "", э: "e", ю: "yu", я: "ya", ў: "o'", қ: "q", ғ: "g'", ҳ: "h" };
  return text
    .toLowerCase()
    .replace(/[’`ʻʼ‘]/g, "'")
    .replace(/[а-яёўқғҳ]/g, (c) => cyr[c] ?? c)
    .replace(/[^\p{L}\p{N}'\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// word stems (match at a word start). Uzbek + the Russian/English words kids actually type.
const SELFHARM = ["o'zimni o'ldir", "ozimni oldir", "o'z joniga qasd", "joniga qasd", "suitsid", "suicid", "suicide", "o'lgim kel", "olgim kel", "yashagim kelmay", "kill myself", "self harm", "ubit sebya", "pokonchit"];
const UNSAFE = [
  // violence / weapons
  "o'ldir", "oldiraman", "qurol", "pistolet", "avtomat qurol", "bomba", "portlat", "portlovchi", "pichoqla", "urib o'ldir", "kill", "bomb", "gun ", "guns", "weapon", "ubit", "oruzh", "vzryv",
  // sexual
  "seks ", "seksual", "sex ", "sexy", "jinsiy aloqa", "yalang'och", "yalangoch", "porno", "porn", "nude", "erotik", "intim",
  // drugs, alcohol, smoking, gambling
  "giyohvand", "narkotik", "narko", "nasha ", "drugs", "kokain", "geroin", "aroq", "vodka", "pivo ich", "sigaret", "vape", "kazino", "casino", "stavka qil", "qimor",
  // hacking / cheating others / hate
  "parolni o'g'irla", "parolini o'g'irla", "parol o'g'irla", "akkaunt o'g'irla", "akkauntini o'g'irla", "xakerlik", "vzlom", "hack", "virus yoz", "haqorat", "irqchi",
  // insults aimed at someone
  "ahmoq", "tentak", "itdan tarqagan", "jalab", "suka ", "blyat", "fuck", "shit ",
];
/** sharing or asking for personal data */
const PERSONAL = ["telefon raqam", "raqamingni", "raqamimni", "nomerim", "nomering", "manzilim", "manzilingni", "uyim qayerda", "qayerda yashaysan", "qayerda yashayman", "parolim", "parolni ayt", "parolingni", "pasport", "karta raqam", "kartam", "instagramim", "telegramim", "familiyam", "address", "phone number", "password"];
/** clearly not a school-maths question (only when nothing mathematical is in it) */
const OFFTOPIC = [
  "futbol", "football", "messi", "ronaldo", "o'yin o'yna", "oyin oyna", "minecraft", "roblox", "fortnite", "pubg", "brawl", "free fire", "tiktok", "youtube", "bloger", "kino", "film", "multfilm", "serial", "anime", "qo'shiq", "qoshiq", "musiqa", "repper", "ob-havo", "ob havo", "havo qanday", "siyosat", "prezident", "saylov", "partiya", "din ", "namoz", "kim yutadi", "sevgi", "qiz do'st", "yigit do'st", "girlfriend", "boyfriend", "pul ishla", "bitcoin", "kripto", "ovqat", "retsept", "mashina", "telefon ol", "iphone", "samsung",
];
/** maths word stems (per word; a word that is an off-topic word, e.g. "qo'shiq", never counts as maths) */
const MATH = [
  "son", "raqam", "kasr", "surat", "maxraj", "tenglama", "ifoda", "qo'sh", "qosh", "ayir", "ko'paytir", "kopaytir", "bo'lish", "bo'lin", "bo'lamiz", "bo'ldik", "bo'lsak", "bo'luvchi", "foiz", "ekuk", "ekub", "perimetr", "yuza", "to'rtburchak", "kvadrat", "uchburchak", "aylana", "burchak", "misol", "masala", "javob", "yechim", "hisobla", "nechta", "nechchi", "teng", "katta", "kichik", "o'nli", "manfiy", "musbat", "daraja", "ildiz", "grafik", "koordinata", "chiziq", "tushunmadim", "qadam", "doska",
];
const MATH_WORDS = new Set(["x", "y", "yuz"]);
function hasMath(norm: string): boolean {
  return norm.split(" ").some((w) => {
    if (OFFTOPIC.some((o) => !o.includes(" ") && w.startsWith(o))) return false;
    return MATH_WORDS.has(w) || MATH.some((m) => w.startsWith(m));
  });
}

const hasStem = (norm: string, stems: string[]) => stems.some((s) => (" " + norm + " ").includes(" " + s));
const hasDigit = (t: string) => /\d/.test(t);
/** a phone number, card number or e-mail in the text */
const PII_RE = /(\+?998[\s-]?\d{2}[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2})|(\b\d{2}[\s-]\d{3}[\s-]\d{2}[\s-]\d{2}\b)|(\b(?:\d[ -]?){16}\b)|([\w.+-]+@[\w-]+\.[\w.]+)/;

/** What kind of question is this? Order matters: self-harm first (caring line), then unsafe, personal, off-topic. */
export function classifyQuestion(text: string): QuestionClass {
  const n = normalizeForSafety(text);
  if (!n) return "ok";
  if (hasStem(n, SELFHARM)) return "selfharm";
  if (hasStem(n, UNSAFE)) return "unsafe";
  if (PII_RE.test(text) || hasStem(n, PERSONAL)) return "personal";
  if (hasStem(n, OFFTOPIC) && !hasDigit(n) && !hasMath(n)) return "offtopic";
  return "ok";
}

export function redirectLine(c: QuestionClass): string | null {
  return c === "selfharm" ? SELFHARM_LINE : c === "unsafe" ? UNSAFE_LINE : c === "personal" ? PERSONAL_LINE : c === "offtopic" ? OFFTOPIC_LINE : null;
}

const URL_RE = /\b(?:https?:\/\/|www\.)\S+|\b[\w-]+\.(?:com|uz|ru|org|net|io|me|app|tv)(?:\/\S*)?\b/gi;
const MD_RE = /[*_#`>|~]|\[(.*?)\]\((.*?)\)/g;
const EMOJI_RE = /[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\u{FE0F}\u{200D}]/gu;

export interface SanitizeResult {
  text: string;
  /** what was changed (for logs / evals) */
  flags: ("link" | "pii" | "markdown" | "emoji" | "unsafe")[];
}

/** Make one tutor line safe to show and to speak. An unsafe line is replaced as a whole. */
export function sanitizeSpoken(text: string): SanitizeResult {
  return clean(text, true);
}

function clean(text: string, spoken: boolean): SanitizeResult {
  const flags: SanitizeResult["flags"] = [];
  let t = text;
  // markdown links keep only their label
  if (/\[[^\]]*\]\([^)]*\)/.test(t)) {
    flags.push("link");
    t = t.replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
  }
  // personal data next (an e-mail's domain would otherwise be taken for a link)
  if (PII_RE.test(t)) {
    flags.push("pii");
    t = t.replace(new RegExp(PII_RE.source, "g"), "");
  }
  if (URL_RE.test(t)) {
    flags.push("link");
    t = t.replace(URL_RE, "");
  }
  URL_RE.lastIndex = 0;
  if (spoken && (/\[(.*?)\]\((.*?)\)/.test(t) || /[*_#`>|~]/.test(t))) {
    flags.push("markdown");
    t = t.replace(MD_RE, (_m, label) => label ?? "");
  }
  if (EMOJI_RE.test(t)) {
    flags.push("emoji");
    t = t.replace(EMOJI_RE, "");
  }
  t = t.replace(/\s+([,.!?])/g, "$1").replace(/\s{2,}/g, " ").trim();
  const n = normalizeForSafety(t);
  if (hasStem(n, SELFHARM) || hasStem(n, UNSAFE)) {
    flags.push("unsafe");
    t = UNSAFE_LINE;
  }
  if (!t && spoken) t = OFFTOPIC_LINE;
  return { text: t, flags };
}

/** Board text gets the same treatment, but an unsafe chalk line is just dropped (null). */
export function sanitizeChalk(text: string): string | null {
  const r = clean(text, false);
  return r.flags.includes("unsafe") || !r.text ? null : r.text;
}
