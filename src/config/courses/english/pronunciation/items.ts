// Pronunciation-first unit (owner, 11 Dec 2026): the English course starts with saying things OUT LOUD.
// Order: letters (A–Z, three lessons) → tricky sounds → words → short phrases. Every item is something the child
// hears, sees on the board and then says; check.ts decides right / close / miss from the speech-to-text transcript.
//
// Fields
// - `en`: what is written on the board (the letter, word or phrase).
// - `say`: how the Uzbek voice reads it (Uzbek letters: "bi", "ket"). Also what Uzbek-mode STT tends to write back.
// - `accept`: transcripts that count as RIGHT. English spellings ("bee"), the Uzbek reading ("bi") and the bare letter.
//   STT runs in Uzbek mode today (VOICELAB_LANG=uz), so the Uzbek reading is the most likely transcript.
// - `close`: transcripts that are a typical near-miss (Uzbek or Russian letter names, a missing th…), each with the
//   exact sound to fix (`focus_uz`, said by the tutor before the retry). Never "wrong": "almost, only this sound".
// - `example`: a word the child knows, written next to the letter ("B — ball, to‘p").
//
// Spoken Uzbek uses the typographic ‘ (o‘, g‘) and ’ (tutuq), like every lesson line.

export type PronKind = "letter" | "sound" | "word" | "phrase";

export interface NearMiss {
  /** what the transcript says when the child makes this typical mistake */
  heard: string[];
  /** the one thing to fix, said before the retry (≤ 2 sentences, Uzbek) */
  focus_uz: string;
}

export interface PronItem {
  id: string;
  kind: PronKind;
  en: string;
  say: string;
  accept: string[];
  close: NearMiss[];
  example?: { en: string; say: string; uz: string };
  /** a short Uzbek tip on how to make the sound (mouth, tongue, lips) — only where it helps */
  tip_uz?: string;
}

const L = (
  en: string,
  say: string,
  accept: string[],
  example: [string, string, string],
  close: NearMiss[] = [],
  tip_uz?: string,
): PronItem => ({
  id: `letter-${en.toLowerCase()}`,
  kind: "letter",
  en,
  say,
  // a transcript that is a typical near-miss never also counts as right (bare "a", "i", "u" are Uzbek vowels)
  accept: [...new Set([say, en.toLowerCase(), ...accept])].filter((a) => !close.some((c) => c.heard.includes(a))),
  close,
  example: { en: example[0], say: example[1], uz: example[2] },
  ...(tip_uz ? { tip_uz } : {}),
});

const near = (heard: string[], focus_uz: string): NearMiss => ({ heard, focus_uz });

/** the 26 letters by their English NAMES (the letter's name, not its sound: B is "bi", not "b") */
export const LETTERS: PronItem[] = [
  L("A", "ey", ["a", "ay", "eh", "hey"], ["apple", "epl", "olma"], [near(["a"], "Bu o‘zbekcha a emas, og‘zingni kengroq och: ey.")]),
  L("B", "bi", ["bee", "be"], ["ball", "bol", "to‘p"], [near(["be"], "Oxiri e emas, i: bi.")]),
  L("C", "si", ["see", "sea", "c"], ["cat", "ket", "mushuk"], [near(["se", "ts", "tse"], "Oxirini i qilib cho‘z: si.")]),
  L("D", "di", ["dee", "d"], ["dog", "dog", "kuchukcha"], [near(["de"], "Oxiri i bo‘ladi: di.")]),
  L("E", "i", ["ee", "e", "ii"], ["egg", "eg", "tuxum"], [near(["ye", "ie"], "Bu harf i deb o‘qiladi, ye emas: i.")]),
  L("F", "ef", ["eff", "f"], ["fish", "fish", "baliq"]),
  L("G", "ji", ["gee", "jee", "g"], ["girl", "gyorl", "qiz"], [near(["ge", "gi", "je"], "Bu harf ji deb o‘qiladi, ge emas: ji.")]),
  L("H", "eych", ["aitch", "eich", "h", "eytch"], ["hat", "het", "shapka"], [near(["ha", "ash", "xa"], "Bu harf eych deb o‘qiladi: ey, keyin ch.")]),
  L("I", "ay", ["eye", "aye", "ai", "i"], ["ice cream", "ays krim", "muzqaymoq"], [near(["i", "ii"], "Bu o‘zbekcha i emas, ay deysan: ay.")]),
  L("J", "jey", ["jay", "j", "jei"], ["juice", "jus", "sharbat"], [near(["je", "yot", "jot"], "Oxirini ey qil: jey.")]),
  L("K", "key", ["kay", "kei", "k", "key"], ["kite", "kayt", "varrak"], [near(["ka", "ke"], "Bu harf key deb o‘qiladi, ka emas: key.")]),
  L("L", "el", ["ell", "l"], ["lemon", "lemon", "limon"], [near(["le"], "Avval e, keyin l: el.")]),
  L("M", "em", ["m"], ["milk", "milk", "sut"], [near(["me"], "Avval e, keyin m: em.")]),
  L("N", "en", ["n"], ["nose", "nouz", "burun"], [near(["ne"], "Avval e, keyin n: en.")]),
  L("O", "ou", ["oh", "o", "ow", "owe"], ["orange", "orinj", "apelsin"], [], "Lablaringni yumaloq qil va oxirida u ga o‘t: ou."),
  L("P", "pi", ["pee", "pea", "p"], ["pen", "pen", "ruchka"], [near(["pe"], "Oxiri i bo‘ladi: pi.")]),
  L("Q", "kyu", ["queue", "cue", "kiu", "kyu", "q"], ["queen", "kuin", "qirolicha"], [near(["ku", "qu", "ka"], "Bu harf kyu deb o‘qiladi: k, keyin yu.")]),
  L("R", "ar", ["are", "r", "aar"], ["red", "red", "qizil"], [near(["er", "re"], "Bu harf ar deb o‘qiladi, er emas: ar.")], "Tilingni tepaga tegizma, yumshoq ayt: ar."),
  L("S", "es", ["ess", "s"], ["sun", "san", "quyosh"], [near(["se"], "Avval e, keyin s: es.")]),
  L("T", "ti", ["tee", "tea", "t"], ["tea", "ti", "choy"], [near(["te"], "Oxiri i bo‘ladi: ti.")]),
  L("U", "yu", ["you", "u", "yoo", "yu"], ["umbrella", "ambrella", "soyabon"], [near(["u"], "Bu harf yu deb o‘qiladi, u emas: yu.")]),
  L("V", "vi", ["vee", "v"], ["van", "ven", "furgon"], [near(["ve"], "Oxiri i bo‘ladi: vi.")], "Tepa tishing pastki labingga tegsin: vi."),
  L("W", "dabl yu", ["double you", "double u", "dabl yu", "dablyu", "w"], ["water", "uoter", "suv"], [near(["ve", "dubl ve", "dubl", "double ve"], "Bu harf dabl yu deb o‘qiladi, ya’ni ikkita yu.")]),
  L("X", "eks", ["ex", "ecks", "x"], ["box", "boks", "quti"], [near(["iks", "ks"], "Bu harf eks deb o‘qiladi, iks emas: eks.")]),
  L("Y", "uay", ["why", "wai", "way", "y", "vay"], ["yes", "yes", "ha"], [near(["igrek", "ye", "ya"], "Bu harf uay deb o‘qiladi: u, keyin ay.")]),
  L("Z", "zed", ["zee", "zed", "zi", "z"], ["zoo", "zu", "hayvonot bog‘i"], [near(["ze", "zet"], "Bu harf zed yoki zi deb o‘qiladi: zed.")]),
];

/**
 * The sounds Uzbek speakers find hardest, practised in one word each (taught after the letters, before words).
 * `native: true` = the Uzbek voice cannot model this sound (Uzbek has no th): it needs the English voice or a
 * recorded clip before this item is voiced (docs/english/pronunciation.md).
 */
export const SOUNDS: (PronItem & { native?: true })[] = [
  {
    id: "sound-th",
    kind: "sound",
    en: "think",
    say: "think",
    native: true,
    accept: ["think", "thing", "thin"],
    close: [near(["sink", "tink", "fink", "sing", "ting"], "Til uchini tishlaring orasiga qo‘y va sekin puflab ayt: th.")],
    example: { en: "think", say: "think", uz: "o‘ylamoq" },
    tip_uz: "Til uchi tishlar orasida, havo sekin chiqadi.",
  },
  {
    id: "sound-w",
    kind: "sound",
    en: "water",
    say: "uoter",
    accept: ["water", "woter", "uoter", "wota"],
    close: [near(["voter", "vater", "vota"], "Lablaringni u deganday yumaloq qil, tishing labga tegmasin: uoter.")],
    example: { en: "water", say: "uoter", uz: "suv" },
    tip_uz: "w — lablar yumaloq, v — tish pastki labda.",
  },
  {
    id: "sound-short-a",
    kind: "sound",
    en: "cat",
    say: "ket",
    accept: ["cat", "ket", "kaet"],
    close: [near(["kat", "kot"], "Og‘zingni kengroq och, a bilan e o‘rtasida: ket.")],
    example: { en: "cat", say: "ket", uz: "mushuk" },
    tip_uz: "Bu tovush a bilan e o‘rtasida.",
  },
  {
    id: "sound-h",
    kind: "sound",
    en: "hello",
    say: "hellou",
    accept: ["hello", "helo", "hallo", "hellou"],
    close: [near(["xello", "ello", "xellou"], "Bu yumshoq h, tomoqdan emas: issiq havo pufla, hellou.")],
    example: { en: "hello", say: "hellou", uz: "salom" },
    tip_uz: "h — yumshoq, xuddi oynaga puflaganday.",
  },
];

/** first words (each a word the child already knows in Uzbek) */
export const WORDS: PronItem[] = (
  [
    ["apple", "epl", "olma", ["apple", "epl", "eppl", "aple"], []],
    ["water", "uoter", "suv", ["water", "uoter", "woter"], [near(["voter", "vater"], "Boshini lablar bilan ayt, u deganday: uoter.")]],
    ["three", "thri", "uch", ["three", "thri"], [near(["tri", "sri", "free", "fri", "tree"], "Avval tilingni tishlaring orasiga qo‘y: three.")]],
    ["teacher", "ticher", "o‘qituvchi", ["teacher", "ticher", "teecher"], []],
    ["school", "skul", "maktab", ["school", "skul", "skool"], [near(["shkola", "shkul"], "Bu inglizcha skul, sh emas, s bilan boshlanadi.")]],
  ] as [string, string, string, string[], NearMiss[]][]
).map(([en, say, uz, accept, close]) => ({ id: `word-${en}`, kind: "word" as const, en, say, accept, close, example: { en, say, uz } }));

/** short phrases (the bridge to the Speaking section) */
export const PHRASES: PronItem[] = (
  [
    ["Hello!", "hellou", "salom", ["hello", "helo", "hallo", "hi"], [near(["xello", "ello"], "Boshidagi h yumshoq: hellou.")]],
    ["Thank you!", "thenk yu", "rahmat", ["thank you", "thanks", "thank"], [near(["sank you", "tank you", "senk you", "sankyu"], "Til uchini tishlar orasiga qo‘y: th, thank you.")]],
    ["My name is Aziz.", "may neym iz Aziz", "mening ismim Aziz", ["my name is", "name is"], []],
    ["How are you?", "hau ar yu", "qalaysan", ["how are you", "how are u"], []],
  ] as [string, string, string, string[], NearMiss[]][]
).map(([en, say, uz, accept, close], i) => ({
  id: `phrase-${i + 1}`,
  kind: "phrase" as const,
  en,
  say,
  // the Uzbek reading too: Uzbek-mode STT writes "may neym iz" for "my name is"
  accept: [...new Set([...accept, say.replace(/ Aziz$/, "")])],
  close,
  example: { en, say, uz },
}));

export const ALL_ITEMS: PronItem[] = [...LETTERS, ...SOUNDS, ...WORDS, ...PHRASES];

/** the three letter lessons (A–I, J–R, S–Z), then sounds, words and phrases */
export const PRON_UNITS = [
  { id: "en-say-letters-1", title: "Harflarni ayt: A dan I gacha", items: LETTERS.slice(0, 9) },
  { id: "en-say-letters-2", title: "Harflarni ayt: J dan R gacha", items: LETTERS.slice(9, 18) },
  { id: "en-say-letters-3", title: "Harflarni ayt: S dan Z gacha", items: LETTERS.slice(18) },
  { id: "en-say-sounds", title: "Qiyin tovushlar: th, w, h", items: SOUNDS },
  { id: "en-say-words", title: "Birinchi so‘zlar", items: WORDS },
  { id: "en-say-phrases", title: "Birinchi gaplar", items: PHRASES },
] as const;

const BY_ID = new Map(ALL_ITEMS.map((it) => [it.id, it]));
/** an item by id (an ask step's `pronounce`), or undefined */
export const pronItem = (id: string): PronItem | undefined => BY_ID.get(id);
