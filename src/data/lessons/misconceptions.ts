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
  "digit-face-value": { skill: "nat-place-value", uz: "Raqamning qiymatini xonasiga qaramay ‘qiydi", en: "Reads a digit's face value and ignores its place" },
  "place-count-from-left": { skill: "nat-place-value", uz: "Xonalarni chapdan sanaydi", en: "Counts places from the left instead of from the ones" },
  "drop-zero-placeholder": { skill: "nat-place-value", uz: "B‘sh xonaga nol yozmaydi", en: "Drops the zero that holds an empty place" },
  "concat-place-names": { skill: "nat-place-value", uz: "Har bir s‘zni alohida son qilib yonma-yon yozadi", en: "Writes each spoken part as its own number (3000 46)" },
  // add / subtract
  "write-whole-column-sum": { skill: "nat-add-sub", uz: "Xona yi‘indisini butunligicha yozadi", en: "Writes the whole column sum instead of carrying" },
  "write-tens-digit": { skill: "nat-add-sub", uz: "Birlar xonasiga ‘nlik raqamini yozadi", en: "Writes the carried tens digit in the ones place" },
  "forget-carry": { skill: "nat-add-sub", uz: "Eslab qolgan birni q‘shishni unutadi", en: "Forgets to add the carried ten" },
  "smaller-from-larger": { skill: "nat-add-sub", uz: "Har doim kattadan kichikni ayiradi", en: "Always subtracts the smaller digit from the larger" },
  "borrow-not-subtracted": { skill: "nat-add-sub", uz: "‘nlik olgan xonani kamaytirmaydi", en: "Borrows but does not reduce the lending place" },
  "add-instead-of-subtract": { skill: "nat-add-sub", uz: "Ayirish ‘rniga q‘shadi", en: "Adds instead of subtracting" },
  // multiply / divide
  "miscount-groups": { skill: "nat-mul", uz: "Guruhlarni not‘‘ri sanaydi (bitta kam)", en: "Counts one group too few" },
  "extra-group": { skill: "nat-mul", uz: "Guruhlarni not‘‘ri sanaydi (bitta ortiq)", en: "Counts one group too many" },
  "concat-partial-products": { skill: "nat-mul", uz: "Qismiy k‘paytmalarni q‘shmay, yonma-yon yozadi", en: "Writes partial products side by side instead of adding them" },
  "multiply-one-part-only": { skill: "nat-mul", uz: "Sonning faqat bir qismini k‘paytiradi", en: "Multiplies only the tens (or only the ones)" },
  "add-instead-of-multiply": { skill: "nat-mul", uz: "K‘paytirish ‘rniga q‘shadi", en: "Adds instead of multiplying" },
  "subtract-instead-of-divide": { skill: "nat-div", uz: "B‘lish ‘rniga ayiradi", en: "Subtracts instead of dividing" },
  "multiply-instead-of-divide": { skill: "nat-div", uz: "B‘lish ‘rniga k‘paytiradi", en: "Multiplies instead of dividing" },
  "divide-digits-separately": { skill: "nat-div", uz: "Raqamlarni alohida b‘lib, qoldiqni tashlaydi", en: "Divides digit by digit and drops the remainders" },
  // order of operations
  "ignore-brackets": { skill: "nat-order-ops", uz: "Qavsga e'tibor bermaydi", en: "Ignores brackets" },
  "bracket-distribute-one-term": { skill: "nat-order-ops", uz: "Qavsdagi faqat bitta sonni k‘paytiradi", en: "Multiplies only one term of the bracket" },
  "add-before-subtract": { skill: "nat-order-ops", uz: "Q‘shishni ayirishdan oldin bajaradi", en: "Does addition before subtraction (not left to right)" },
  "ignore-minus-sign": { skill: "nat-order-ops", uz: "Ayiruv belgisini k‘rmay, hammasini q‘shadi", en: "Ignores a minus sign and adds everything" },
  "left-to-right-precedence": { skill: "nat-order-ops", uz: "K‘paytirish/b‘lishni kutmay, chapdan bajaradi", en: "Works left to right, ignoring × ÷ before + −" },
  // fractions
  "add-for-common-denominator": { skill: "lcm", uz: "Umumiy maxraj uchun maxrajlarni q‘shadi", en: "Adds the denominators to get a common one" },
  "common-multiple-not-least": { skill: "lcm", uz: "Umumiy karrali oladi, lekin eng kichigini emas", en: "Takes a common multiple that is not the least" },
  "change-denominator-only": { skill: "frac-equivalent", uz: "Faqat maxrajni ‘zgartiradi", en: "Changes the denominator but not the numerator" },
  "add-denominators": { skill: "frac-add-unlike", uz: "Maxrajlarni ham q‘shadi", en: "Adds denominators as well as numerators" },
  "divide-by-different-numbers": { skill: "frac-equivalent", uz: "Surat va maxrajni har xil songa b‘ladi", en: "Divides numerator and denominator by different numbers" },
  // percentages
  "quarter-as-fifth": { skill: "pct-intro", uz: "Yigirma besh foizni beshdan bir deb ‘ylaydi", en: "Thinks 25 % is one fifth" },
  "subtract-percent": { skill: "pct-of-number", uz: "Foizni sondan ayiradi", en: "Subtracts the percent number from the whole" },
  // equations
  "balance-one-side": { skill: "eq-two-step", uz: "Tenglamaning faqat bir tomonini ‘zgartiradi", en: "Changes only one side of the equation" },
  "wrong-inverse-operation": { skill: "eq-two-step", uz: "Teskari amal ‘rniga ‘sha amalni bajaradi", en: "Uses the same operation instead of its inverse" },
  // geometry
  "count-lines-not-cells": { skill: "geo-area-rect", uz: "Kataklar ‘rniga ichki chiziqlarni sanaydi", en: "Counts the inner lines instead of the cells" },
  "fencepost-count": { skill: "geo-area-rect", uz: "Chetlari bilan chiziqlarni sanaydi (bitta ortiq)", en: "Counts all grid lines (fence-post error)" },
  "area-perimeter-confusion": { skill: "geo-area-rect", uz: "Yuz ‘rniga perimetrni hisoblaydi", en: "Computes the perimeter instead of the area" },
} as const satisfies Record<string, Misconception>;

export type MisconceptionId = keyof typeof MISCONCEPTIONS;
export const MISCONCEPTION_IDS = Object.keys(MISCONCEPTIONS) as MisconceptionId[];
