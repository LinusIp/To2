import { Board, ask, say, write } from "../dsl";
import { CONVERSE_PLURALS } from "@/config/courses/english/converse/specs";

const SK = ["en-plurals", "en-articles"];

export function plurals() {
  const b = new Board(630);
  return {
    id: "path-en-plurals",
    skillId: "en-plurals",
    title: "Otlarning ko‘pligi: -s / -es",
    skills: SK,
    steps: [
      say("el-hello", "Salom, men {tutor}! Bugun bitta narsani ko‘p qilishni o‘rganasan.", {
        emotion: "happy",
        gesture: "wave",
        look: "learner",
        chalk: [b.divider()],
      }),
      say("el-hook", "O‘zbekchada buni bilasan, ko‘plik uchun lar qo‘shasan: kitoblar. Inglizchada ham shunday sehrli qo‘shimcha bor!", {
        emotion: "thinking",
        gesture: "think",
        look: "learner",
      }),
      write("el-s", "Masalan, bitta kitob: buk, ko‘p kitob-chi? Uning oxiriga s qo‘shasan: buks.", [b.row("book — books"), b.note("-s: -lar")], [
        ["book", "buk"],
        ["books", "buks"],
      ]),
      write("el-s2", "Ruchka va mushuk ham xuddi shunday: penz, kets.", [b.row("pen — pens"), b.row("cat — cats")], [
        ["pens", "penz"],
        ["cats", "kets"],
      ]),
      write("el-q0", "Endi sen sinab ko‘r. Sumka, ya’ni beg.", [b.row("bag — ?", { id: "q0" })], [["bag", "beg"]]),
      ask("el-ask-bags", {
        text: "Ko‘p sumka inglizchada qanday bo‘ladi?",
        answer: "bags",
        choices: ["bag", "bags", "bages"],
        prompt: "bag — ?",
        skills: ["en-plurals"],
        hints: ["Buks kabi: oxiriga bitta harf qo‘shasan.", "Beg oxiri s, sh, ch yoki eks emas, faqat s."],
        right: "To‘g‘ri, begz! Ko‘p sumka.",
        wrong: "Hechqisi yo‘q, birga topamiz. Doskadagi buks ni esla.",
        d: [
          ["bag", "plural-unchanged", "Bu bitta sumka. Ko‘p sumka uchun oxiriga s qo‘shamiz."],
          ["bages", "es-for-every-word", "E va s faqat s, sh, ch yoki eks bilan tugagan so‘zlarga. Beg esa boshqa harf bilan tugaydi."],
        ],
        en: [
          ["bags", "begz"],
          ["bag", "beg"],
          ["books", "buks"],
        ],
      }),
      write("el-a0", null, [b.answer("q0", "bag —", "bags")]),
      write("el-es", "Doskani tozalab, endi ayyor so‘zlarni ko‘ramiz. Ularning oxiri s, sh, ch yoki eks bo‘ladi, shunda e va s qo‘shasan: boks, boksiz.", [
        b.wipe({ keepNotes: true }),
        b.row("box — boxes"),
        b.note("s x sh ch: -es"),
      ], [
        ["box", "boks"],
        ["boxes", "boksiz"],
      ]),
      write("el-es2", "Qo‘l soati ham shunday: uoch, uochiz.", [b.row("watch — watches")], [
        ["watch", "uoch"],
        ["watches", "uochiz"],
      ]),
      write("el-q1", "Endi avtobus: bas.", [b.row("bus — ?", { id: "q1" })], [["bus", "bas"]]),
      ask("el-ask-buses", {
        text: "Uning ko‘pligi qanday yoziladi?",
        answer: "buses",
        choices: ["buss", "buses", "bus"],
        prompt: "bus — ?",
        skills: ["en-plurals"],
        hints: ["Bas so‘zi s bilan tugaydi.", "S bilan tugasa, e va s qo‘shamiz: basiz."],
        right: "Barakalla, basiz!",
        wrong: "Hechqisi yo‘q! So‘z qaysi harf bilan tugashiga qara.",
        d: [
          ["buss", "s-after-sibilant", "Faqat s qo‘shsak, ikki s yonma-yon qoladi. S bilan tugasa, e va s qo‘shamiz."],
          ["bus", "plural-unchanged", "Bu birlik, ya’ni bitta avtobus. Ko‘plik uchun oxiriga qo‘shimcha kerak."],
        ],
        en: [
          ["bus", "bas"],
          ["buses", "basiz"],
        ],
      }),
      write("el-a1", null, [b.redo("q1", "bus — buses", { color: "green", tick: true })]),
      say("el-num", "Yana bir sir bor. Esingdami, o‘zbekchada ikkita kitob deysan, ikkita kitoblar emas.", { emotion: "thinking", gesture: "think", look: "learner" }),
      write("el-num2", "Doskani artamiz, chunki inglizchada boshqacha. Son bo‘lsa ham s qo‘shasan: tu buks.", [b.wipe({ keepNotes: true }), b.row("two books"), b.note("son + -s")], [
        ["two books", "tu buks"],
      ]),
      write("el-q1b", "Endi sen: uchta xarita.", [b.row("three ___ (map)", { id: "q2" })]),
      ask("el-ask-maps", {
        text: "Uchta xarita inglizchada qanday bo‘ladi?",
        answer: "maps",
        choices: ["map", "maps", "mapes"],
        prompt: "three ___",
        skills: ["en-plurals"],
        hints: ["Tu buks kabi: son bilan ham ko‘plik qo‘shiladi.", "Mep s, sh, ch yoki eks bilan tugamaydi, shuning uchun faqat s qo‘shamiz."],
        right: "To‘g‘ri, sri meps! Uchta xarita.",
        wrong: "Hechqisi yo‘q, birga o‘ylaymiz. Son bo‘lsa ham ko‘plik kerak.",
        d: [
          ["map", "no-plural-after-number", "O‘zbekchada uchta xarita deymiz, lekin inglizchada son bilan ham s qo‘shamiz."],
          ["mapes", "es-for-every-word", "Mep so‘zi s, sh, ch yoki eks bilan tugamaydi. Shuning uchun faqat s qo‘shamiz."],
        ],
        en: [
          ["two books", "tu buks"],
          ["map", "mep"],
          ["three", "sri"],
          ["maps", "meps"],
        ],
      }),
      write("el-a2", null, [b.redo("q2", "three maps", { color: "green", tick: true })]),
      write("el-dlg", "Doskani yana tozalab, kichik sahna ko‘ramiz: Aziz bozorda tuxum sotib olyapti. U sotuvchi bilan gaplashadi.", [
        b.wipe({ keepNotes: true }),
        b.row("S: Hi! Can I help you?", { size: "s" }),
        b.row("A: Three ___, please.", { size: "s", id: "q3" }),
        b.row("S: Here you are!", { size: "s" }),
        b.note("S: sotuvchi"),
        b.note("egg: tuxum"),
      ]),
      ask("el-ask-dlg", {
        text: "Mana, Aziz uchta tuxum so‘rayapti: sri, bo‘sh joy. Nima deydi?",
        answer: "eggs",
        choices: ["egg", "egges", "eggs"],
        prompt: "Three ___, please.",
        skills: ["en-plurals"],
        hints: ["Uchta tuxum: son bor, demak ko‘plik.", "Eg so‘zi s, sh, ch yoki eks bilan tugamaydi, faqat s."],
        right: "Zo‘r, sri egz! Sotuvchi seni darrov tushunadi.",
        wrong: "Hechqisi yo‘q, birga topamiz. Tuxum bitta emas, uchta.",
        d: [
          ["egg", "no-plural-after-number", "O‘zbekchada uchta tuxum deymiz, lekin inglizchada son bilan ham s qo‘shamiz."],
          ["egges", "es-for-every-word", "Eg s, sh, ch yoki eks bilan tugamaydi. Shuning uchun faqat s: egz."],
        ],
        en: [
          ["three", "sri"],
          ["eggs", "egz"],
          ["egg", "eg"],
        ],
      }),
      write("el-a3", null, [b.redo("q3", "A: Three eggs, please.", { color: "green", tick: true })]),
      write("el-recap", "Shunday qilib, toza doskaga eng muhimini yozaman: ko‘pincha s qo‘shasan. Lekin oxiri s, sh, ch yoki eks bo‘lsa, e va s.", [
        b.wipe({ keepNotes: true }),
        b.row("book — books", { size: "s" }),
        b.row("box — boxes", { size: "s" }),
        b.row("two books", { size: "s" }),
      ]),
      write("el-p", "Qoidani bilasan, endi o‘zing sanab ko‘r. Doskaga uchta savol yozaman, ularni birma-bir yechasan.", [
        b.space(16),
        b.row("two ___ (apple)", { id: "p1", size: "s" }),
        b.row("class — ?", { id: "p2", size: "s" }),
        b.row("four ___ (ball)", { id: "p3", size: "s" }),
      ]),
      ask("el-ask-apples", {
        text: "Birinchi savol: ikkita olma inglizchada qanday?",
        answer: "apples",
        choices: ["apples", "apple", "applees"],
        prompt: "two ___",
        skills: ["en-plurals"],
        hints: ["Son bilan ham ko‘plik qo‘shamiz.", "Epl s, sh, ch yoki eks bilan tugamaydi, faqat s qo‘shamiz."],
        right: "Zo‘r, tu epls!",
        wrong: "Hechqisi yo‘q, birga o‘ylaymiz. Olma nechta?",
        d: [
          ["apple", "no-plural-after-number", "Inglizchada son bilan ham s qo‘shamiz. Ikkita olma, tu epls."],
          ["applees", "es-for-every-word", "E va s faqat s, sh, ch yoki eks bilan tugagan so‘zlarga qo‘shiladi. Epl esa boshqa harf bilan tugaydi."],
        ],
        en: [
          ["two", "tu"],
          ["apples", "epls"],
          ["apple", "epl"],
        ],
      }),
      write("el-p1-done", null, [b.redo("p1", "two apples", { color: "green", tick: true })]),
      ask("el-ask-classes", {
        text: "Maktabingda ko‘p sinf bor. Klas so‘zining ko‘pligi qanday?",
        answer: "classes",
        choices: ["classs", "class", "classes"],
        prompt: "class — ?",
        skills: ["en-plurals"],
        hints: ["Klas qaysi harf bilan tugaydi?", "Oxiri s bo‘lsa, e va s qo‘shasan."],
        right: "Ofarin, klasiz! Oxiri s, shuning uchun e va s.",
        wrong: "Hechqisi yo‘q, birga topamiz. So‘zning oxirgi harfiga qara.",
        d: [
          ["classs", "s-after-sibilant", "Faqat s qo‘shsak, uchta s yonma-yon qoladi. Oxiri s bo‘lsa, e va s qo‘shamiz."],
          ["class", "plural-unchanged", "Bu bitta sinf. Ko‘p sinf uchun oxiriga qo‘shimcha kerak."],
        ],
        en: [
          ["class", "klas"],
          ["classes", "klasiz"],
        ],
      }),
      write("el-p2-done", null, [b.redo("p2", "class — classes", { color: "green", tick: true })]),
      ask("el-ask-balls", {
        text: "To‘rtta to‘p: for, bo‘sh joy. Nima yozasan?",
        answer: "balls",
        choices: ["balles", "balls", "ball"],
        prompt: "four ___",
        skills: ["en-plurals"],
        hints: ["Son bor: to‘rtta, demak ko‘plik.", "Bol oxiri s, sh, ch yoki eks emas, faqat s."],
        right: "To‘g‘ri, for bolz! To‘rtta to‘p.",
        wrong: "Hechqisi yo‘q, birga o‘ylaymiz. To‘p bitta emas, to‘rtta.",
        d: [
          ["ball", "no-plural-after-number", "Inglizchada son bilan ham s qo‘shamiz: for bolz."],
          ["balles", "es-for-every-word", "Bol s, sh, ch yoki eks bilan tugamaydi. Faqat s qo‘shamiz."],
        ],
        en: [
          ["four", "for"],
          ["balls", "bolz"],
          ["ball", "bol"],
        ],
      }),
      write("el-p3-done", null, [b.redo("p3", "four balls", { color: "green", tick: true })]),
      // the talk: the child uses today's English with the tutor (src/lib/lesson/converse.ts)
      CONVERSE_PLURALS,
      say("el-bye", "Ofarin! O‘zbekchadagi lar kabi sehrli s endi seniki: sumkangdagi hamma narsani inglizcha sanay olasan.", { emotion: "excited", gesture: "celebrate", look: "learner" }),
    ],
  };
}
