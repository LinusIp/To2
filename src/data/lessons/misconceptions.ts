// Named misconceptions behind every distractor in the lesson scripts (`AskStep.distractors[].misconception`).
// To2-plans can count them per learner to find *why* a skill is weak, not only *that* it is weak.
// `uz` is a short teacher-facing description (Uzbek, Latin, o‘/g‘ with ‘ like the UI); `en` is for the team.
export interface Misconception {
  uz: string;
  en: string;
  /** the skill whose lesson fixes it */
  skill: string;
}

export const MISCONCEPTIONS = {
  // place value
  "digit-face-value": { skill: "nat-place-value", uz: "Raqamning qiymatini xonasiga qaramay o‘qiydi", en: "Reads a digit's face value and ignores its place" },
  "place-count-from-left": { skill: "nat-place-value", uz: "Xonalarni chapdan sanaydi", en: "Counts places from the left instead of from the ones" },
  "drop-zero-placeholder": { skill: "nat-place-value", uz: "Bo‘sh xonaga nol yozmaydi", en: "Drops the zero that holds an empty place" },
  "concat-place-names": { skill: "nat-place-value", uz: "Har bir so‘zni alohida son qilib yonma-yon yozadi", en: "Writes each spoken part as its own number (3000 46)" },
  // add / subtract
  "write-whole-column-sum": { skill: "nat-add-sub", uz: "Xona yig‘indisini butunligicha yozadi", en: "Writes the whole column sum instead of carrying" },
  "write-tens-digit": { skill: "nat-add-sub", uz: "Birlar xonasiga o‘nlik raqamini yozadi", en: "Writes the carried tens digit in the ones place" },
  "forget-carry": { skill: "nat-add-sub", uz: "Eslab qolgan birni qo‘shishni unutadi", en: "Forgets to add the carried ten" },
  "smaller-from-larger": { skill: "nat-add-sub", uz: "Har doim kattadan kichikni ayiradi", en: "Always subtracts the smaller digit from the larger" },
  "borrow-not-subtracted": { skill: "nat-add-sub", uz: "O‘nlik olgan xonani kamaytirmaydi", en: "Borrows but does not reduce the lending place" },
  "add-instead-of-subtract": { skill: "nat-add-sub", uz: "Ayirish o‘rniga qo‘shadi", en: "Adds instead of subtracting" },
  // multiply / divide
  "miscount-groups": { skill: "nat-mul", uz: "Guruhlarni noto‘g‘ri sanaydi (bitta kam)", en: "Counts one group too few" },
  "extra-group": { skill: "nat-mul", uz: "Guruhlarni noto‘g‘ri sanaydi (bitta ortiq)", en: "Counts one group too many" },
  "concat-partial-products": { skill: "nat-mul", uz: "Qismiy ko‘paytmalarni qo‘shmay, yonma-yon yozadi", en: "Writes partial products side by side instead of adding them" },
  "multiply-one-part-only": { skill: "nat-mul", uz: "Sonning faqat bir qismini ko‘paytiradi", en: "Multiplies only the tens (or only the ones)" },
  "add-instead-of-multiply": { skill: "nat-mul", uz: "Ko‘paytirish o‘rniga qo‘shadi", en: "Adds instead of multiplying" },
  "subtract-instead-of-divide": { skill: "nat-div", uz: "Bo‘lish o‘rniga ayiradi", en: "Subtracts instead of dividing" },
  "multiply-instead-of-divide": { skill: "nat-div", uz: "Bo‘lish o‘rniga ko‘paytiradi", en: "Multiplies instead of dividing" },
  "divide-digits-separately": { skill: "nat-div", uz: "Raqamlarni alohida bo‘lib, qoldiqni tashlaydi", en: "Divides digit by digit and drops the remainders" },
  // order of operations
  "ignore-brackets": { skill: "nat-order-ops", uz: "Qavsga e’tibor bermaydi", en: "Ignores brackets" },
  "bracket-distribute-one-term": { skill: "nat-order-ops", uz: "Qavsdagi faqat bitta sonni ko‘paytiradi", en: "Multiplies only one term of the bracket" },
  "add-before-subtract": { skill: "nat-order-ops", uz: "Qo‘shishni ayirishdan oldin bajaradi", en: "Does addition before subtraction (not left to right)" },
  "ignore-minus-sign": { skill: "nat-order-ops", uz: "Ayiruv belgisini ko‘rmay, hammasini qo‘shadi", en: "Ignores a minus sign and adds everything" },
  "left-to-right-precedence": { skill: "nat-order-ops", uz: "Ko‘paytirish/bo‘lishni kutmay, chapdan bajaradi", en: "Works left to right, ignoring × ÷ before + −" },
  // fractions
  "add-for-common-denominator": { skill: "lcm", uz: "Umumiy maxraj uchun maxrajlarni qo‘shadi", en: "Adds the denominators to get a common one" },
  "common-multiple-not-least": { skill: "lcm", uz: "Umumiy karrali oladi, lekin eng kichigini emas", en: "Takes a common multiple that is not the least" },
  "change-denominator-only": { skill: "frac-equivalent", uz: "Faqat maxrajni o‘zgartiradi", en: "Changes the denominator but not the numerator" },
  "add-denominators": { skill: "frac-add-unlike", uz: "Maxrajlarni ham qo‘shadi", en: "Adds denominators as well as numerators" },
  "divide-by-different-numbers": { skill: "frac-equivalent", uz: "Surat va maxrajni har xil songa bo‘ladi", en: "Divides numerator and denominator by different numbers" },
  // percentages
  "quarter-as-fifth": { skill: "pct-intro", uz: "Yigirma besh foizni beshdan bir deb o‘ylaydi", en: "Thinks 25 % is one fifth" },
  "subtract-percent": { skill: "pct-of-number", uz: "Foizni sondan ayiradi", en: "Subtracts the percent number from the whole" },
  // equations
  "balance-one-side": { skill: "eq-two-step", uz: "Tenglamaning faqat bir tomonini o‘zgartiradi", en: "Changes only one side of the equation" },
  "wrong-inverse-operation": { skill: "eq-two-step", uz: "Teskari amal o‘rniga o‘sha amalni bajaradi", en: "Uses the same operation instead of its inverse" },
  // letters in expressions
  "concat-coefficient": { skill: "expr-eval", uz: "2x da x o‘rniga sonni yonma-yon yozadi (x = 5 → 25)", en: "Writes the value next to the coefficient (2x, x = 5 → 25)" },
  "forget-constant-term": { skill: "expr-eval", uz: "Harfsiz qo‘shiluvchini unutadi", en: "Forgets the term without a letter" },
  // geometry
  "count-lines-not-cells": { skill: "geo-area-rect", uz: "Kataklar o‘rniga ichki chiziqlarni sanaydi", en: "Counts the inner lines instead of the cells" },
  "fencepost-count": { skill: "geo-area-rect", uz: "Chetlari bilan chiziqlarni sanaydi (bitta ortiq)", en: "Counts all grid lines (fence-post error)" },
  "area-perimeter-confusion": { skill: "geo-area-rect", uz: "Yuz o‘rniga perimetrni hisoblaydi", en: "Computes the perimeter instead of the area" },

  // ── FIZIKA (7-sinf) ──
  // distance and time
  "km-m-factor-100": { skill: "fiz-masofa-vaqt", uz: "Kilometrni metrga o‘tkazishda yuzga ko‘paytiradi", en: "Multiplies by 100 to turn km into m" },
  "distance-unit-not-converted": { skill: "fiz-masofa-vaqt", uz: "Birlikni almashtiradi, sonni esa o‘zgartirmaydi (2 km = 2 m)", en: "Changes the unit but keeps the number" },
  "hour-as-100-minutes": { skill: "fiz-masofa-vaqt", uz: "Bir soatni yuz daqiqa deb hisoblaydi", en: "Takes an hour as 100 minutes" },
  "add-unit-factor": { skill: "fiz-masofa-vaqt", uz: "Birlik o‘tkazishda ko‘paytirish o‘rniga qo‘shadi", en: "Adds the conversion factor instead of multiplying" },
  "add-speed-and-time": { skill: "fiz-masofa-vaqt", uz: "Yo‘lni topishda har soatdagi yo‘lga vaqtni qo‘shadi", en: "Adds speed and time to get a distance" },
  "divide-instead-of-multiply-distance": { skill: "fiz-masofa-vaqt", uz: "Yo‘lni topishda ko‘paytirish o‘rniga bo‘ladi", en: "Divides instead of multiplying to get a distance" },
  // speed
  "multiply-instead-of-divide-speed": { skill: "fiz-tezlik", uz: "Tezlikni topishda yo‘lni vaqtga ko‘paytiradi", en: "Multiplies distance by time to get a speed" },
  "add-distance-and-time": { skill: "fiz-tezlik", uz: "Kilometr va soatni qo‘shadi", en: "Adds distance and time" },
  "inverted-speed-formula": { skill: "fiz-tezlik", uz: "Vaqtni yo‘lga bo‘ladi (t : s)", en: "Divides time by distance (t / s)" },
  // average speed
  "subtract-segments": { skill: "fiz-ortacha-tezlik", uz: "Butun yo‘l o‘rniga bo‘laklar farqini oladi", en: "Subtracts the parts of the trip instead of adding them" },
  "last-segment-only": { skill: "fiz-ortacha-tezlik", uz: "Faqat oxirgi bo‘lakdagi yo‘lni oladi", en: "Takes only the last part of the trip" },
  "total-distance-as-speed": { skill: "fiz-ortacha-tezlik", uz: "Butun yo‘lni tezlik deb oladi, vaqtga bo‘lmaydi", en: "Takes the whole distance as the speed" },
  "average-of-speeds": { skill: "fiz-ortacha-tezlik", uz: "Vaqtlar har xil bo‘lsa ham tezliklarning oddiy o‘rtachasini oladi", en: "Averages the speeds although the times differ" },
  "count-segments-as-time": { skill: "fiz-ortacha-tezlik", uz: "Vaqt o‘rniga bo‘laklar sonini oladi", en: "Divides by the number of parts instead of the time" },
  // mass
  "kg-g-factor-100": { skill: "fiz-massa", uz: "Kilogrammni grammga o‘tkazishda yuzga ko‘paytiradi", en: "Multiplies by 100 to turn kg into g" },
  "mass-unit-not-converted": { skill: "fiz-massa", uz: "Kilogrammni grammga o‘tkazganda sonni o‘zgartirmaydi", en: "Changes kg to g but keeps the number" },
  "add-without-converting": { skill: "fiz-massa", uz: "Har xil birlikdagi sonlarni o‘tkazmay qo‘shadi (2 kg + 500 g = 502 g)", en: "Adds numbers in different units without converting" },
  "lighter-is-harder-to-move": { skill: "fiz-massa", uz: "Yengil jismni siljitish qiyinroq deb o‘ylaydi", en: "Thinks the lighter body is harder to move" },
  "mass-no-inertia": { skill: "fiz-massa", uz: "Massa jismni siljitish qiyinligiga ta’sir qilmaydi deb o‘ylaydi", en: "Thinks mass does not change how hard a body is to move (no inertia)" },
  // force
  "force-in-kg": { skill: "fiz-kuch", uz: "Kuchni kilogrammda o‘lchaydi (massa bilan adashtiradi)", en: "Measures force in kg (confuses it with mass)" },
  "force-as-speed": { skill: "fiz-kuch", uz: "Kuchni tezlik birligida o‘lchaydi", en: "Measures force in a speed unit" },
  "mass-equals-weight": { skill: "fiz-kuch", uz: "Og‘irlik kuchini massaga teng deb oladi (g ga ko‘paytirmaydi)", en: "Takes the weight as equal to the mass (forgets g)" },
  "add-mass-and-g": { skill: "fiz-kuch", uz: "Massaga g ni qo‘shadi", en: "Adds g to the mass instead of multiplying" },

  // ── INGLIZ TILI (5-sinf) ──
  // alphabet
  "uzbek-alphabet-count": { skill: "en-alphabet", uz: "Ingliz alifbosini o‘zbek alifbosi bilan adashtiradi (29 harf)", en: "Confuses the English alphabet with the Uzbek one (29 letters)" },
  "russian-alphabet-count": { skill: "en-alphabet", uz: "Ingliz alifbosini rus alifbosi bilan adashtiradi (33 harf)", en: "Confuses the English alphabet with the Russian one (33 letters)" },
  "a-e-name-swap": { skill: "en-alphabet", uz: "A (ey) va E (i) harflarining nomini adashtiradi", en: "Mixes up the names of A (ey) and E (i)" },
  "a-i-name-swap": { skill: "en-alphabet", uz: "A (ey) va I (ay) harflarining nomini adashtiradi", en: "Mixes up the names of A (ey) and I (ay)" },
  "e-i-name-swap": { skill: "en-alphabet", uz: "E (i) va I (ay) harflarining nomini adashtiradi", en: "Mixes up the names of E (i) and I (ay)" },
  "uzbek-letter-names": { skill: "en-alphabet", uz: "Ingliz harflarini o‘zbekcha nomi bilan aytadi (A — a, I — i)", en: "Says English letters by their Uzbek names (A as a, I as i)" },
  "uzbek-vowel-count": { skill: "en-alphabet", uz: "Ingliz unlilarini o‘zbek unlilari kabi oltita deb sanaydi", en: "Counts six English vowel letters, as in Uzbek" },
  "russian-vowel-count": { skill: "en-alphabet", uz: "Ingliz unlilarini rus unlilari kabi o‘nta deb sanaydi", en: "Counts ten English vowel letters, as in Russian" },
  "spell-by-uzbek-sound": { skill: "en-alphabet", uz: "So‘zni o‘zbekcha eshitilishi bo‘yicha yozadi (cat → kat)", en: "Spells a word the way it sounds in Uzbek (cat → kat)" },
  // pronunciation (the "Talaffuz" units: a spoken answer close to the right sound)
  "near-miss-sound": { skill: "en-alphabet", uz: "Inglizcha tovushni o‘zbekchaga yaqin qilib aytadi (bi o‘rniga be)", en: "Says an English sound the Uzbek way (be for bi)" },
  // pronouns
  "pronoun-no-gender": { skill: "en-pronouns", uz: "He va she ni adashtiradi (o‘zbekcha u jinsga qaramaydi)", en: "Mixes up he and she (Uzbek u has no gender)" },
  "it-for-person": { skill: "en-pronouns", uz: "Odam uchun it ishlatadi", en: "Uses it for a person" },
  "person-pronoun-for-animal": { skill: "en-pronouns", uz: "Hayvon yoki narsa uchun he/she ishlatadi", en: "Uses he/she for an animal or a thing" },
  "plural-for-singular": { skill: "en-pronouns", uz: "Bitta narsa uchun they ishlatadi", en: "Uses they for one thing" },
  "we-they-swap": { skill: "en-pronouns", uz: "We va they ni adashtiradi (o‘zini guruhga qo‘shmaydi)", en: "Mixes up we and they (leaves the speaker out)" },
  "you-for-we": { skill: "en-pronouns", uz: "We o‘rniga you ishlatadi", en: "Uses you instead of we" },
  "i-you-swap": { skill: "en-pronouns", uz: "I va you ni adashtiradi (men va sen)", en: "Mixes up I and you" },
  "singular-for-plural": { skill: "en-pronouns", uz: "Ko‘p odam yoki narsa uchun he/she/it ishlatadi", en: "Uses he/she/it for several people or things" },
  "respect-plural": { skill: "en-pronouns", uz: "Hurmat uchun bitta kattani ular deydi (they), o‘zbekchadagidek", en: "Uses they for one elder, as Uzbek uses ular out of respect" },
  // to be
  "is-for-all": { skill: "en-to-be", uz: "Hamma olmosh bilan is ishlatadi", en: "Uses is with every pronoun" },
  "are-with-singular": { skill: "en-to-be", uz: "Birlikdagi olmosh bilan are ishlatadi", en: "Uses are with a singular subject" },
  "am-with-other-pronouns": { skill: "en-to-be", uz: "Am ni I dan boshqa olmosh bilan ishlatadi", en: "Uses am with a pronoun other than I" },
  // articles
  "a-before-vowel": { skill: "en-articles", uz: "Unli tovush oldida a qo‘yadi (a egg)", en: "Puts a before a vowel sound (a egg)" },
  "an-before-consonant": { skill: "en-articles", uz: "Undosh tovush oldida an qo‘yadi (an pen)", en: "Puts an before a consonant sound (an pen)" },
  "the-for-first-mention": { skill: "en-articles", uz: "Birinchi marta aytilgan narsaga the qo‘yadi", en: "Uses the for something mentioned for the first time" },
  "a-for-unique": { skill: "en-articles", uz: "Yagona narsaga a qo‘yadi (a moon)", en: "Uses a with a unique thing (a moon)" },
  // plurals
  "no-plural-after-number": { skill: "en-plurals", uz: "Sondan keyin ko‘plik qo‘shmaydi, o‘zbekcha ikkita kitob kabi (two book)", en: "Leaves the noun singular after a number, as in Uzbek (two book)" },
  "es-for-every-word": { skill: "en-plurals", uz: "Har qanday so‘zga -es qo‘shadi (mapes)", en: "Adds -es to every noun (mapes)" },
  "s-after-sibilant": { skill: "en-plurals", uz: "s, x, sh, ch bilan tugagan so‘zga faqat -s qo‘shadi (buss)", en: "Adds only -s after s, x, sh, ch (buss)" },
  "plural-unchanged": { skill: "en-plurals", uz: "Ko‘plikda so‘zni o‘zgartirmaydi", en: "Leaves the noun unchanged in the plural" },
  // have got
  "has-for-all": { skill: "en-have-got", uz: "I, you, we, they bilan ham has got ishlatadi (I has got)", en: "Uses has got with I/you/we/they (I has got)" },
  "have-with-third-person": { skill: "en-have-got", uz: "He, she, it bilan have got ishlatadi (He have got)", en: "Uses have got with he/she/it (He have got)" },
  "be-for-possession": { skill: "en-have-got", uz: "Egalik uchun have got o‘rniga am/is/are ishlatadi (I am a cat)", en: "Uses am/is/are instead of have got for possession (I am a cat)" },
  "have-for-age": { skill: "en-have-got", uz: "Yoshni have bilan aytadi, o‘zbekcha «o‘n ikki yoshim bor» kabi (I have twelve)", en: "Says age with have, as in Uzbek (I have twelve)" },
  // present simple
  "no-third-person-s": { skill: "en-present-simple", uz: "He, she, it bilan fe’lga -s qo‘shmaydi (She play)", en: "Leaves off the -s with he/she/it (She play)" },
  "s-with-i-you-we-they": { skill: "en-present-simple", uz: "I, you, we, they bilan ham fe’lga -s qo‘shadi (I plays)", en: "Adds -s with I/you/we/they (I plays)" },
  "be-with-verb": { skill: "en-present-simple", uz: "Fe’l oldiga am/is/are qo‘yadi (I am play)", en: "Puts am/is/are before the verb (I am play)" },
  "s-for-es-verb": { skill: "en-present-simple", uz: "ch, sh, o bilan tugagan fe’lga faqat -s qo‘shadi (watchs, gos)", en: "Adds only -s to verbs ending in ch, sh, o (watchs, gos)" },
  "es-for-every-verb": { skill: "en-present-simple", uz: "Har qanday fe’lga -es qo‘shadi (playes)", en: "Adds -es to every verb (playes)" },
  // present continuous
  "continuous-no-be": { skill: "en-present-continuous", uz: "Fe’l oldidagi am/is/are ni tashlab ketadi (I playing)", en: "Drops am/is/are before the -ing verb (I playing)" },
  "continuous-no-ing": { skill: "en-present-continuous", uz: "Hozir bo‘layotgan ishda fe’lga -ing qo‘shmaydi (She is play)", en: "Leaves the verb without -ing after am/is/are (She is play)" },
  "ing-keep-silent-e": { skill: "en-present-continuous", uz: "-ing oldidan fe’l oxiridagi e ni qoldiradi (writeing)", en: "Keeps the final e before -ing (writeing)" },
  "ing-no-double": { skill: "en-present-continuous", uz: "Qisqa fe’lning oxirgi harfini -ing oldidan ikkilamaydi (swiming)", en: "Does not double the last letter of a short verb before -ing (swiming)" },
  "simple-for-now": { skill: "en-present-continuous", uz: "Aynan hozir bo‘layotgan ish uchun oddiy hozirgi zamonni ishlatadi (Look! He plays)", en: "Uses the present simple for something happening right now (Look! He plays)" },
  // past simple
  "present-for-past": { skill: "en-past-simple", uz: "O‘tgan ish uchun fe’lning hozirgi shaklini ishlatadi (Yesterday I play)", en: "Uses the present form for a past action (Yesterday I play)" },
  "ing-for-past": { skill: "en-past-simple", uz: "O‘tgan ish uchun -ing shaklini ishlatadi (Yesterday I watching)", en: "Uses the -ing form for a past action (Yesterday I watching)" },
  "ed-on-irregular": { skill: "en-past-simple", uz: "Noto‘g‘ri fe’lga -ed qo‘shadi (goed, eated)", en: "Adds -ed to an irregular verb (goed, eated)" },
  "double-past": { skill: "en-past-simple", uz: "O‘tgan zamon shakliga yana -ed qo‘shadi (wented, sawed)", en: "Adds -ed to a verb that is already past (wented, sawed)" },
} as const satisfies Record<string, Misconception>;

export type MisconceptionId = keyof typeof MISCONCEPTIONS;
export const MISCONCEPTION_IDS = Object.keys(MISCONCEPTIONS) as MisconceptionId[];
