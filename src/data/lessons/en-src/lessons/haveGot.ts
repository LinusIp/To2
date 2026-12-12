import { ln, spec } from "@/config/courses/english/converse/specs";
import { Board, ask, say, write } from "../dsl";

const SK = ["en-have-got", "en-to-be"];

export function haveGot() {
  const b = new Board(630);
  return {
    id: "path-en-have-got",
    skillId: "en-have-got",
    title: "Have got / has got",
    skills: SK,
    steps: [
      say("eh-hello", "Salom, men {tutor}! Bugun nimang borligini inglizcha aytishni o‘rganasan.", {
        emotion: "happy",
        gesture: "wave",
        look: "learner",
        chalk: [b.divider()],
      }),
      say("eh-hook", "Masalan, mushuging, velosipeding yoki akang bormi? Shuni inglizcha aytish uchun ikkita kichkina so‘z kerak.", {
        emotion: "thinking",
        gesture: "think",
        look: "learner",
      }),
      write("eh-i", "Mana bunday: ay hev got e ket, ya’ni mening mushugim bor.", [b.row("I have got a cat."), b.note("have got: bor")], [
        ["I have got", "ay hev got"],
        ["a cat", "e ket"],
      ]),
      write("eh-we", "Biz bilan ham hev got: ui hev got e dog, ya’ni bizning kuchugimiz bor.", [b.row("We have got a dog."), b.note("I, we — have")], [
        ["have got", "hev got"],
        ["We have got a dog", "ui hev got e dog"],
      ]),
      write("eh-q1", "Endi sen. Doskadagi gapni to‘ldir.", [b.row("They ___ got a cat.", { id: "q1" })]),
      ask("eh-ask-they", {
        text: "Bu gapda Aziz va Malikaning mushugi bor: zey, bo‘sh joy, got e ket. Nima qo‘yasan?",
        answer: "have",
        choices: ["has", "have", "are"],
        prompt: "They ___ got a cat.",
        skills: ["en-have-got"],
        hints: ["Doskaga qara: ui bilan qaysi so‘z turibdi?", "Ko‘p odam bo‘lsa, hev got."],
        right: "Barakalla, hev! Zey ko‘p odam, ko‘pchilik bilan doim shunday.",
        wrong: "Hechqisi yo‘q, birga topamiz. Zey bitta odammi yoki ko‘pmi?",
        d: [
          ["has", "has-for-all", "Hez bitta odam uchun. Aziz va Malika esa ikki kishi, ularga hev."],
          ["are", "be-for-possession", "Ar «bor» degani emas. Bor deyish uchun hev got kerak."],
        ],
        en: [
          ["They", "zey"],
          ["a cat", "e ket"],
          ["have", "hev"],
          ["has", "hez"],
          ["are", "ar"],
        ],
      }),
      write("eh-a1", null, [b.answer("q1", "They", "have", "got a cat.")]),
      write("eh-has", "Doskani tozalab, endi opang haqida gapiramiz. U bitta odam, shuning uchun hez got: shi hez got e foun.", [
        b.wipe({ keepNotes: true }),
        b.row("She has got a phone."),
        b.note("he, she — has"),
      ], [
        ["has got", "hez got"],
        ["She has got a phone", "shi hez got e foun"],
      ]),
      write("eh-he", "Akang haqida ham shunday: hi hez got e bol, ya’ni uning to‘pi bor.", [b.row("He has got a ball.")], [["He has got a ball", "hi hez got e bol"]]),
      write("eh-it", "Mushuging ham bitta: it hez got for legz. Uning to‘rtta oyog‘i bor.", [b.row("It has got four legs.")], [
        ["It has got four legs", "it hez got for legz"],
      ]),
      write("eh-q2", "Endi sen to‘ldirasan.", [b.row("Malika ___ got a bag.", { id: "q2" })]),
      ask("eh-ask-sister", {
        text: "Bu safar Malikaning sumkasi bor: Malika, bo‘sh joy, got e beg. Nima qo‘yasan?",
        answer: "has",
        choices: ["have", "has", "is"],
        prompt: "Malika ___ got a bag.",
        skills: ["en-have-got"],
        hints: ["Malika bitta qiz: u shi.", "Hi, shi, it bilan doim hez got."],
        right: "Zo‘r, hez! Malika bitta qiz, shuning uchun hez got.",
        wrong: "Hechqisi yo‘q, birga o‘ylaymiz. Malika bitta odammi yoki ko‘pmi?",
        d: [
          ["have", "have-with-third-person", "Hev men, sen, biz va ular uchun. Malika bitta, unga hez got."],
          ["is", "be-for-possession", "Iz «bor» degani emas. Sumka bor deyish uchun hez got kerak."],
        ],
        en: [
          ["a bag", "e beg"],
          ["has", "hez"],
          ["have", "hev"],
          ["is", "iz"],
        ],
      }),
      write("eh-a2", null, [b.answer("q2", "Malika", "has", "got a bag.")]),
      write("eh-am", "Doskani artib, bir sir aytaman. Sir shu: ay em e ket desang, «men mushukman» degan bo‘lasan!", [
        b.wipe({ keepNotes: true }),
        b.row("I am a cat.", { id: "bad" }),
      ], [["I am a cat", "ay em e ket"]]),
      write("eh-am-fix", "Sen mushuk emassan, mushuk seniki. Shuning uchun ay hev got e ket.", [
        { op: "strike", id: "x-bad", target: "bad", color: "orange" } as never,
        b.row("I have got a cat.", { color: "green" }),
      ], [["I have got a cat", "ay hev got e ket"]]),
      write("eh-age", "Yoshingda esa teskari: hev emas, em. Ay em tuelv, ya’ni men o‘n ikki yoshdaman.", [b.row("I am twelve.")], [
        ["I am twelve", "ay em tuelv"],
      ]),
      write("eh-q3", "Endi sen. Akang bor bo‘lsa, nima deysan?", [b.row("I ___ a brother.", { id: "q3" })]),
      ask("eh-ask-brother", {
        text: "Gap shunday: ay, bo‘sh joy, e brazer. Qaysi so‘zlar keladi?",
        answer: "have got",
        choices: ["am", "have got", "has got"],
        prompt: "I ___ a brother.",
        skills: ["en-have-got", "en-to-be"],
        hints: ["Akang bor: bu egalik, demak hev got yoki hez got.", "Ay bilan doim hev got."],
        right: "Topding, hev got! Akang bor bo‘lsa, ay bilan hev got.",
        wrong: "Hechqisi yo‘q, birga topamiz. Sen akang haqida gapiryapsanmi yoki o‘zing kimligingni aytyapsanmi?",
        d: [
          ["am", "be-for-possession", "Em desang, «men akaman» bo‘ladi. Akang bor bo‘lsa, hev got."],
          ["has got", "has-for-all", "Hez got hi, shi, it uchun. Ay bilan hev got keladi."],
        ],
        en: [
          ["a brother", "e brazer"],
          ["have got", "hev got"],
          ["has got", "hez got"],
          ["am", "em"],
        ],
      }),
      write("eh-a3", null, [b.redo("q3", "I have got a brother.", { color: "green", tick: true })]),
      write("eh-qq", "Endi esa doskada joy ochib, savol berishni o‘rganasan. Hev oldinga chiqadi: hev yu got e ket?", [
        b.wipe(),
        b.row("Have you got a cat?"),
        b.note("Have you ...?"),
      ], [
        ["Have you got", "hev yu got"],
        ["a cat", "e ket"],
      ]),
      write("eh-yesno", "Bor bo‘lsa: yes, ay hev. Yo‘q bo‘lsa: nou, ay hev not.", [b.row("Yes, I have."), b.row("No, I have not.")], [
        ["I have", "ay hev"],
        ["I have not", "ay hev not"],
      ]),
      write("eh-dlg", "Doskani yana tozalab, kichik sahna ko‘ramiz: darsda Aziz Malikadan ruchka va chizg‘ich so‘rayapti.", [
        b.wipe({ keepNotes: true }),
        b.row("A: Have you got a pen?", { size: "s" }),
        b.row("M: Yes, I have.", { size: "s" }),
        b.row("A: And a ruler?", { size: "s" }),
        b.row("M: No, I ___.", { size: "s", id: "qd" }),
      ]),
      ask("eh-ask-dlg", {
        text: "Malikada chizg‘ich yo‘q. U nima deydi?",
        answer: "have not",
        choices: ["have not", "has not", "am not"],
        prompt: "M: No, I ___.",
        skills: ["en-have-got"],
        hints: ["Savolda hev bor edi, javobda ham hev.", "Yo‘q bo‘lsa: nou, ay hev not."],
        right: "Ofarin, hev not! Malika to‘g‘ri javob berdi.",
        wrong: "Hechqisi yo‘q, birga o‘ylaymiz. Malika o‘zi haqida gapiryapti: ay bilan qaysi so‘z?",
        d: [
          ["has not", "has-for-all", "Hez not hi, shi, it uchun. Malika o‘zi haqida ay deydi, demak hev not."],
          ["am not", "be-for-possession", "Ay em not «men emasman» degani. Narsa yo‘q bo‘lsa, ay hev not."],
        ],
        en: [
          ["I have not", "ay hev not"],
          ["have not", "hev not"],
          ["has not", "hez not"],
          ["am not", "em not"],
        ],
      }),
      write("eh-a-dlg", null, [b.redo("qd", "M: No, I have not.", { color: "green", tick: true })]),
      write("eh-recap", "Shunday qilib, toza doskaga butun qoidani yozaman: ko‘pchilik bilan hev got, hi, shi, it bilan hez got.", [
        b.wipe(),
        b.row("I, you — have got", { size: "s" }),
        b.row("we, they — have got", { size: "s" }),
        b.row("he, she, it — has got", { size: "s" }),
        b.note("have got: bor"),
      ], [
        ["have got", "hev got"],
        ["has got", "hez got"],
      ]),
      write("eh-p", "Qoida doskada, endi o‘zing sinab ko‘r. Doskaga uchta savol yozaman, ularni birma-bir yechasan.", [
        b.space(16),
        b.row("My dad ___ got a car.", { id: "p1", size: "s" }),
        b.row("___ you got a pen?", { id: "p2", size: "s" }),
        b.row("I ___ twelve.", { id: "p3", size: "s" }),
      ]),
      ask("eh-ask-p1", {
        text: "Birinchi savolda dadangning mashinasi bor: may ded, bo‘sh joy, got e kar. Nima qo‘yasan?",
        answer: "has",
        choices: ["has", "have", "is"],
        prompt: "My dad ___ got a car.",
        skills: ["en-have-got"],
        hints: ["Dadang bitta odam: u hi.", "Hi bilan doim hez got."],
        right: "Ana shunaqa, hez! Dadang bitta odam.",
        wrong: "Hechqisi yo‘q, birga o‘ylaymiz. Jadvalda hi qaysi qatorda turibdi?",
        d: [
          ["have", "have-with-third-person", "Hev ko‘pchilik uchun. Dadang bitta, unga hez got."],
          ["is", "be-for-possession", "Iz «bor» degani emas. Mashina bor deyish uchun hez got."],
        ],
        en: [
          ["My dad", "may ded"],
          ["a car", "e kar"],
          ["has", "hez"],
          ["have", "hev"],
          ["is", "iz"],
        ],
      }),
      write("eh-p1-done", null, [b.redo("p1", "My dad has got a car.", { color: "green", tick: true })]),
      ask("eh-ask-p2", {
        text: "Do‘stingdan ruchka so‘raysan: bo‘sh joy, yu got e pen? Nima bilan boshlaysan?",
        answer: "Have",
        choices: ["Has", "Have", "Are"],
        prompt: "___ you got a pen?",
        skills: ["en-have-got"],
        hints: ["Savolda hev oldinga chiqadi.", "Savolni shunday boshlaysan: hev yu got e pen?"],
        right: "Juda yaxshi, hev! Hev yu got e pen?",
        wrong: "Hechqisi yo‘q, birga topamiz. Savol yu haqida: yu bilan qaysi so‘z keladi?",
        d: [
          ["Has", "has-for-all", "Hez hi, shi, it uchun. Do‘stingga gapirganda hev."],
          ["Are", "be-for-possession", "Ar «bor» degani emas. Narsa bormi deb so‘rasang, hev."],
        ],
        en: [
          ["you", "yu"],
          ["Have you got a pen", "hev yu got e pen"],
          ["Have", "hev"],
          ["Has", "hez"],
          ["Are", "ar"],
        ],
      }),
      write("eh-p2-done", null, [b.redo("p2", "Have you got a pen?", { color: "green", tick: true })]),
      ask("eh-ask-p3", {
        text: "Ayyor savol! Bu safar yoshingni aytyapsan: ay, bo‘sh joy, tuelv.",
        answer: "am",
        choices: ["have", "am", "have got"],
        prompt: "I ___ twelve.",
        skills: ["en-to-be", "en-have-got"],
        hints: ["Yoshni hev bilan aytmaysan.", "Yosh uchun em: ay em tuelv."],
        right: "To‘g‘ri, em! Ay em tuelv, ya’ni men o‘n ikki yoshdaman.",
        wrong: "Hechqisi yo‘q, birga o‘ylaymiz. Yoshingni aytganda qaysi so‘z kerak edi?",
        d: [
          ["have", "have-for-age", "O‘zbekchada «o‘n ikki yoshim bor» deymiz, lekin inglizchada yosh em bilan."],
          ["have got", "have-for-age", "Hev got narsa bor degani. Yoshingni aytganda: ay em tuelv."],
        ],
        en: [
          ["twelve", "tuelv"],
          ["I am twelve", "ay em tuelv"],
          ["am", "em"],
          ["have", "hev"],
          ["have got", "hev got"],
        ],
      }),
      write("eh-p3-done", null, [b.redo("p3", "I am twelve.", { color: "green", tick: true })]),
      // the talk: the child uses today's English with the tutor (src/lib/lesson/converse.ts)
      haveGotTalk,
      say("eh-bye", "Ofarin! Endi oilang, mushuging va sumkangdagi narsalar haqida inglizcha ayta olasan.", {
        emotion: "excited",
        gesture: "celebrate",
        look: "learner",
      }),
    ],
  };
}

/** the end-of-lesson talk: pets, family and mum's phone with have got / has got */
export const haveGotTalk = spec({
  id: "eh-talk",
  intro: "Mashqni tugatding, endi men bilan inglizcha gaplash! Men so‘rayman, sen nimang borligini aytasan.",
  goal_uz: "Bola o‘zi va oilasi haqida have got / has got bilan javob beradi: Yes, I have yoki No, I have not.",
  level: "pre-A1",
  vocabulary: ["I have got", "she has got", "Have you got", "Yes, I have", "No, I have not", "a cat", "a dog", "a phone", "a brother", "a sister", "mum", "two", "three", "yes", "no"],
  maxTurns: 6,
  success: { minAnswered: 2, mustUse: ["have"] },
  outro: "Endi bugungi darsni yakunlaymiz.",
  turns: [
    {
      id: "pet",
      ask: ln("Have you got a cat or a dog?", "hev yu got e ket or e dog?", "Mushuging yoki kuchuging bormi?"),
      accept: ["no i have not", "i have got {any}", "yes i have", "no", "yes", "{any}"],
      traps: [
        { said: "i has", mistake: "has-for-all", fix: "I have got a cat.", recast: ln("Oh, nice! We say: I have got.", "ou, nays! ui sey: ay hev got.", "Zo‘r! Ay hev got deymiz.") },
        { said: "i am a", mistake: "be-for-possession", fix: "I have got a cat.", recast: ln("Oh, you have got a pet! You are not a cat.", "ou, yu hev got e pet! yu ar not e ket.", "Ha, uy hayvoning bor! Sen mushuk emassan.") },
      ],
      react: ln("Oh, {any|nice}! I like animals.", "ou, {any|nays}! ay layk enimalz.", "Zo‘r! Men hayvonlarni yaxshi ko‘raman."),
      no: ln("Okay! Maybe a cat one day?", "okey! meybi e ket uan dey?", "Mayli! Balki bir kun mushuk olarsan?"),
      hint_uz: "Bor bo‘lsa: yes, ay hev. Yoki to‘liq: ay hev got e ket.",
      starters: ["Yes, I have.", "I have got a cat.", "No, I have not."],
      model: ln("Yes, I have got a cat.", "yes, ay hev got e ket", "Ha, mening mushugim bor."),
    },
    {
      id: "family",
      ask: ln("Have you got a brother or a sister?", "hev yu got e brazer or e sister?", "Aka-uka yoki opa-singling bormi?"),
      accept: ["no i have not", "i have got {any}", "yes i have", "no", "yes", "{any}"],
      traps: [
        { said: "i has", mistake: "has-for-all", fix: "I have got a brother.", recast: ln("Oh, nice! We say: I have got.", "ou, nays! ui sey: ay hev got.", "Zo‘r! Ay hev got deymiz.") },
        { said: "two brother", mistake: "no-plural-after-number", fix: "I have got two brothers.", recast: ln("Oh, two brothers! Cool.", "ou, tu brazerz! kul.", "Ha, ikkita aka-ukang bor! Oxirida s.") },
        { said: "two sister", mistake: "no-plural-after-number", fix: "I have got two sisters.", recast: ln("Oh, two sisters! Cool.", "ou, tu sisterz! kul.", "Ha, ikkita opa-singling bor! Oxirida s.") },
      ],
      react: ln("Oh, {any|nice}! Cool.", "ou, {any|nays}! kul.", "Zo‘r!"),
      no: ln("Okay! Then all the toys are yours!", "okey! zen ol ze toyz ar yorz!", "Mayli! Unda hamma o‘yinchoqlar seniki!"),
      hint_uz: "Akang bor bo‘lsa: ay hev got e brazer. Yo‘q bo‘lsa: nou, ay hev not.",
      starters: ["I have got a brother.", "I have got two sisters.", "No, I have not."],
      model: ln("I have got a sister.", "ay hev got e sister", "Mening opam bor."),
    },
    {
      id: "mum",
      ask: ln("Has your mum got a phone?", "hez yor mam got e foun?", "Onangning telefoni bormi?"),
      accept: ["no she has not", "she has got {any}", "yes she has", "she got {any}", "no", "yes", "{any}"],
      traps: [
        { said: "she have", mistake: "have-with-third-person", fix: "She has got a phone.", recast: ln("Oh, she has got a phone! She has got.", "ou, shi hez got e foun! shi hez got.", "Ha, onangning telefoni bor! Shi hez got.") },
        { said: "he has", mistake: "pronoun-no-gender", fix: "She has got a phone.", recast: ln("Oh, she has got a phone! Mum is she.", "ou, shi hez got e foun! mam iz shi.", "Ha, onangning telefoni bor! Ona — shi.") },
      ],
      react: ln("Cool, she has got {any|a phone}!", "kul, shi hez got {any|e foun}!", "Zo‘r, onangning telefoni bor!"),
      no: ln("Okay! Books are cool too.", "okey! buks ar kul tu.", "Mayli! Kitob ham zo‘r."),
      hint_uz: "Onang haqida shi deysan: yes, shi hez. Yoki: shi hez got e foun.",
      starters: ["Yes, she has.", "She has got a phone.", "No, she has not."],
      model: ln("Yes, she has got a phone.", "yes, shi hez got e foun", "Ha, onamning telefoni bor."),
    },
  ],
});
