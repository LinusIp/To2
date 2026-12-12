import { ln, spec } from "@/config/courses/english/converse/specs";
import { Board, ask, say, write } from "../dsl";

const SK = ["en-present-simple", "en-pronouns"];

export function presentSimple() {
  const b = new Board(630);
  return {
    id: "path-en-present-simple",
    skillId: "en-present-simple",
    title: "Present Simple: I play / he plays",
    skills: SK,
    steps: [
      say("es-hello", "Salom, men {tutor}! Bugun o‘z kuningni inglizcha aytib berishni o‘rganasan.", {
        emotion: "happy",
        gesture: "wave",
        look: "learner",
        chalk: [b.divider()],
      }),
      say("es-hook", "Masalan, har kuni ertalab nima qilasan? Turasan, nonushta qilasan, maktabga borasan, to‘g‘rimi?", {
        emotion: "thinking",
        gesture: "think",
        look: "learner",
      }),
      write("es-getup", "Ertalab turasan: ay get ap. Buni har kuni qilasan.", [b.row("I get up."), b.note("every day")], [["I get up", "ay get ap"]]),
      write("es-go", "Keyin maktabga borasan: ay gou tu skul.", [b.row("I go to school.")], [["I go to school", "ay gou tu skul"]]),
      write("es-play", "Darsdan keyin-chi? Ay pley futbol, ya’ni men futbol o‘ynayman.", [b.row("I play football.")], [["I play football", "ay pley futbol"]]),
      write("es-we", "Do‘stlaring bilan ham fe’l o‘zgarmaydi: ui pley futbol.", [b.row("We play football.", { size: "s" }), b.note("I, we — play")], [
        ["We play football", "ui pley futbol"],
      ]),
      write("es-q1", "Endi sen. Shu gapda Aziz va Jasur har kuni futbol o‘ynaydi.", [b.row("They ___ football.", { id: "q1", size: "s" })]),
      ask("es-ask-they", {
        text: "Ular ikki kishi: zey, bo‘sh joy, futbol. Nima qo‘yasan?",
        answer: "play",
        choices: ["plays", "play", "are play"],
        prompt: "They ___ football.",
        skills: ["en-present-simple", "en-pronouns"],
        hints: ["Doskaga qara: ui bilan fe’l qanday turibdi?", "Ko‘p odam bilan fe’l o‘zgarmaydi: pley."],
        right: "Barakalla, pley! Zey bilan fe’l o‘zgarmaydi.",
        wrong: "Hechqisi yo‘q, birga topamiz. Zey bitta odammi yoki ko‘pmi?",
        d: [
          ["plays", "s-with-i-you-we-they", "Pleyz faqat bitta odam uchun. Ular ko‘p, demak pley."],
          ["are play", "be-with-verb", "Fe’l bor gapda ar kerak emas. Shunchaki pley."],
        ],
        en: [
          ["They", "zey"],
          ["play", "pley"],
          ["plays", "pleyz"],
          ["are", "ar"],
        ],
      }),
      write("es-a1", null, [b.answer("q1", "They", "play", "football.")]),
      write("es-s", "Doskani tozalab, eng muhim sirni aytaman. Sir shunda: opang haqida gapirsang, fe’l oxiriga s qo‘shasan, shi pleyz tenis.", [
        b.wipe({ keepNotes: true }),
        b.row("She plays tennis."),
        b.note("he, she: +s"),
      ], [["She plays tennis", "shi pleyz tenis"]]),
      write("es-he", "Dadang haqida ham s: hi layks ti, ya’ni u choyni yaxshi ko‘radi.", [b.row("He likes tea.")], [["He likes tea", "hi layks ti"]]),
      write("es-q2", "Endi sen to‘ldirasan.", [b.row("Dilnoza ___ tennis.", { id: "q2", size: "s" })]),
      ask("es-ask-she", {
        text: "Bu safar Dilnoza har kuni tenis o‘ynaydi: Dilnoza, bo‘sh joy, tenis. Nima qo‘yasan?",
        answer: "plays",
        choices: ["play", "plays", "is play"],
        prompt: "Dilnoza ___ tennis.",
        skills: ["en-present-simple", "en-pronouns"],
        hints: ["Dilnoza bitta qiz: u shi.", "Hi, shi, it bilan fe’lga s qo‘shasan: pleyz."],
        right: "Zo‘r, pleyz! Dilnoza bitta, shuning uchun s qo‘shding.",
        wrong: "Hechqisi yo‘q, birga o‘ylaymiz. Dilnoza bitta odammi yoki ko‘pmi?",
        d: [
          ["play", "no-third-person-s", "Pley men, sen, biz va ular uchun. Dilnoza bitta, unga pleyz."],
          ["is play", "be-with-verb", "Fe’l bor gapda iz kerak emas. Shunchaki pleyz."],
        ],
        en: [
          ["play", "pley"],
          ["plays", "pleyz"],
          ["is", "iz"],
        ],
      }),
      write("es-a2", null, [b.answer("q2", "Dilnoza", "plays", "tennis.")]),
      write("es-es", "Doskani artamiz, chunki ba’zi fe’llar ayyor. Ularning oxiri ch, sh yoki o bo‘lsa, e va s qo‘shasan: uoch, uochiz.", [
        b.wipe({ keepNotes: true }),
        b.row("watch — watches"),
        b.note("ch, sh, o: +es"),
      ], [
        ["watch", "uoch"],
        ["watches", "uochiz"],
      ]),
      write("es-es2", "Akang kechqurun televizor ko‘radi: hi uochiz tivi.", [b.row("He watches TV.")], [["He watches TV", "hi uochiz tivi"]]),
      write("es-goes", "Oxiri o bo‘lsa ham e va s: shi gouz tu skul. Du ham shunday: daz.", [b.row("She goes to school.", { size: "s" }), b.note("goes, does")], [
        ["She goes to school", "shi gouz tu skul"],
        ["does", "daz"],
      ]),
      write("es-q3", "Endi sen. Bu gapda Jasur har kuni multfilm ko‘radi.", [b.row("Jasur ___ TV.", { id: "q3", size: "s" })]),
      ask("es-ask-watches", {
        text: "Jasur, bo‘sh joy, tivi. Qaysi shakl to‘g‘ri?",
        answer: "watches",
        choices: ["watchs", "watches", "watch"],
        prompt: "Jasur ___ TV.",
        skills: ["en-present-simple"],
        hints: ["Uoch so‘zi ch bilan tugaydi.", "Ch bilan tugasa, e va s qo‘shasan: uochiz."],
        right: "Topding, uochiz! Oxiri ch, shuning uchun e va s.",
        wrong: "Hechqisi yo‘q, birga topamiz. Jasur bitta bola, endi fe’lning oxiriga qara.",
        d: [
          ["watchs", "s-for-es-verb", "Uoch ch bilan tugaydi. Unga faqat s emas, e va s qo‘shasan: uochiz."],
          ["watch", "no-third-person-s", "Uoch men, sen, biz va ular uchun. Jasur bitta, unga uochiz."],
        ],
        en: [
          ["TV", "tivi"],
          ["watch", "uoch"],
          ["watches", "uochiz"],
        ],
      }),
      write("es-a3", null, [b.answer("q3", "Jasur", "watches", "TV.")]),
      write("es-be", "Doskani artib, yana bitta ayyor joyni ko‘rsataman. Masalan, ay em pley futbol deb bo‘lmaydi.", [
        b.wipe({ keepNotes: true }),
        b.row("I am play football.", { id: "bad", size: "s" }),
      ], [["I am play football", "ay em pley futbol"]]),
      write("es-be-fix", "Chunki fe’l bor gapda em kerak emas. To‘g‘risi shunday: ay pley futbol.", [
        { op: "strike", id: "x-bad", target: "bad", color: "orange" } as never,
        b.row("I play football.", { color: "green", size: "s" }),
      ], [["I play football", "ay pley futbol"]]),
      write("es-dlg", "Doskani yana tozalab, kichik sahna ko‘ramiz: Aziz va Malika ertalab nima qilishini aytyapti.", [
        b.wipe({ keepNotes: true }),
        b.row("A: I get up at seven.", { size: "s" }),
        b.row("M: I get up at six.", { size: "s" }),
        b.row("A: I go to school.", { size: "s" }),
        b.row("M: Dad ___ to work.", { size: "s", id: "qd" }),
      ]),
      ask("es-ask-dlg", {
        text: "Malikaning dadasi har kuni ishga boradi. Bo‘sh joyga nima qo‘yasan?",
        answer: "goes",
        choices: ["gos", "go", "goes"],
        prompt: "M: Dad ___ to work.",
        skills: ["en-present-simple"],
        hints: ["Dada bitta odam: u hi.", "Gou oxiri o, shuning uchun e va s: gouz."],
        right: "Ofarin, gouz! Dada bitta, oxiri o, demak e va s.",
        wrong: "Hechqisi yo‘q, birga o‘ylaymiz. Dada bitta odammi yoki ko‘pmi?",
        d: [
          ["gos", "s-for-es-verb", "Oxiri o bo‘lgan fe’lga e va s qo‘shiladi: gouz."],
          ["go", "no-third-person-s", "Gou men, sen, biz va ular uchun. Dada bitta, unga gouz."],
        ],
        en: [
          ["go", "gou"],
          ["goes", "gouz"],
        ],
      }),
      write("es-a-dlg", null, [b.redo("qd", "M: Dad goes to work.", { color: "green", tick: true })]),
      write("es-recap", "Shunday qilib, toza doskaga butun qoidani yozaman: ko‘pchilik bilan pley, hi, shi, it bilan pleyz.", [
        b.wipe({ keepNotes: true }),
        b.row("I, we, they — play", { size: "s" }),
        b.row("he, she, it — plays", { size: "s" }),
      ], [
        ["play", "pley"],
        ["plays", "pleyz"],
      ]),
      write("es-p", "Qoida doskada, endi o‘zing yech. Doskaga uchta savol yozaman, ularni birma-bir yechasan.", [
        b.space(16),
        b.row("My mum ___ tea.", { id: "p1", size: "s" }),
        b.row("I ___ to school.", { id: "p2", size: "s" }),
        b.row("Bekzod ___ football.", { id: "p3", size: "s" }),
      ]),
      ask("es-ask-p1", {
        text: "Birinchi savolda onang har kuni choy ichadi: may mam, bo‘sh joy, ti. Nima qo‘yasan?",
        answer: "drinks",
        choices: ["drink", "drinks", "is drink"],
        prompt: "My mum ___ tea.",
        skills: ["en-present-simple"],
        hints: ["Onang bitta odam: u shi.", "Shi bilan fe’lga s: drinks."],
        right: "Juda yaxshi, drinks! Onang bitta, shuning uchun s.",
        wrong: "Hechqisi yo‘q, birga o‘ylaymiz. Jadvalda shi qaysi qatorda turibdi?",
        d: [
          ["drink", "no-third-person-s", "Drink men, sen, biz va ular uchun. Onang bitta, unga drinks."],
          ["is drink", "be-with-verb", "Fe’l bor gapda iz kerak emas. Shunchaki drinks."],
        ],
        en: [
          ["My mum", "may mam"],
          ["tea", "ti"],
          ["drink", "drink"],
          ["drinks", "drinks"],
          ["is", "iz"],
        ],
      }),
      write("es-p1-done", null, [b.redo("p1", "My mum drinks tea.", { color: "green", tick: true })]),
      ask("es-ask-p2", {
        text: "Endi o‘zing haqingda: ay, bo‘sh joy, tu skul. Nima qo‘yasan?",
        answer: "go",
        choices: ["goes", "go", "am go"],
        prompt: "I ___ to school.",
        skills: ["en-present-simple"],
        hints: ["Ay bilan fe’l o‘zgarmaydi.", "O‘zing haqingda shunchaki gou."],
        right: "Ana shunaqa, gou! Ay gou tu skul.",
        wrong: "Hechqisi yo‘q, birga topamiz. Bu gap o‘zing haqingda.",
        d: [
          ["goes", "s-with-i-you-we-they", "Gouz faqat hi, shi, it uchun. O‘zing haqingda gou."],
          ["am go", "be-with-verb", "Fe’l bor gapda em kerak emas. Shunchaki: ay gou tu skul."],
        ],
        en: [
          ["go", "gou"],
          ["goes", "gouz"],
          ["am", "em"],
          ["I go to school", "ay gou tu skul"],
        ],
      }),
      write("es-p2-done", null, [b.redo("p2", "I go to school.", { color: "green", tick: true })]),
      ask("es-ask-p3", {
        text: "Bekzod har kuni futbol o‘ynaydi: Bekzod, bo‘sh joy, futbol. Qaysi shakl to‘g‘ri?",
        answer: "plays",
        choices: ["playes", "play", "plays"],
        prompt: "Bekzod ___ football.",
        skills: ["en-present-simple"],
        hints: ["Bekzod bitta bola: u hi.", "Pley oxiri ch, sh yoki o emas, shunchaki s: pleyz."],
        right: "To‘g‘ri, pleyz! Bekzod bitta bola.",
        wrong: "Hechqisi yo‘q, birga o‘ylaymiz. Bekzod bitta bolami yoki ko‘pmi?",
        d: [
          ["playes", "es-for-every-verb", "E va s faqat ch, sh yoki o bilan tugasa. Pley oxiri boshqa, shunchaki pleyz."],
          ["play", "no-third-person-s", "Bekzod bitta bola, unga s kerak: pleyz."],
        ],
        en: [
          ["play", "pley"],
          ["plays", "pleyz"],
        ],
      }),
      write("es-p3-done", null, [b.redo("p3", "Bekzod plays football.", { color: "green", tick: true })]),
      // the talk: the child uses today's English with the tutor (src/lib/lesson/converse.ts)
      presentSimpleTalk,
      say("es-bye", "Barakalla! Endi har kuni ertalab nima qilishingni va oilangning odatlarini inglizcha aytib bera olasan.", {
        emotion: "excited",
        gesture: "celebrate",
        look: "learner",
      }),
    ],
  };
}

/** the end-of-lesson talk: the child's morning, games and a family habit in the Present Simple */
export const presentSimpleTalk = spec({
  id: "es-talk",
  intro: "Uchala savolni ham yechding, endi men bilan inglizcha gaplash! Men kuning haqida so‘rayman, sen esa unga inglizcha javob berasan.",
  goal_uz: "Bola o‘z kuni va oilasining odatlari haqida Present Simple bilan gapiradi: I play, she likes.",
  level: "pre-A1",
  vocabulary: ["I get up", "I go to school", "I play", "he plays", "she likes", "he likes", "she drinks", "at six", "at seven", "football", "tennis", "tea", "milk", "mum", "dad", "yes", "no"],
  maxTurns: 6,
  success: { minAnswered: 2, mustUse: [] },
  outro: "Endi bugungi darsni yakunlaymiz.",
  turns: [
    {
      id: "morning",
      ask: ln("I get up at seven. And you?", "ay get ap et seven. end yu?", "Men yettida turaman. Sen-chi?"),
      accept: ["i get up at {number}", "at {number}", "{number}"],
      traps: [
        { said: "i am get", mistake: "be-with-verb", fix: "I get up at seven.", recast: ln("Oh, you get up at {number|seven}! I get up, you get up.", "ou, yu get ap et {number|seven}! ay get ap, yu get ap.", "Ha, sen shu paytda turasan! Ay get ap deymiz.") },
        { said: "i gets", mistake: "s-with-i-you-we-they", fix: "I get up at seven.", recast: ln("Oh, you get up at {number|seven}! I get up, he gets up.", "ou, yu get ap et {number|seven}! ay get ap, hi gets ap.", "Ha, sen shu paytda turasan! Ay bilan s yo‘q.") },
      ],
      react: ln("Oh, at {number|seven}! Good morning to you.", "ou, et {number|seven}! gud morning tu yu.", "Shu paytdami? Xayrli tong!"),
      hint_uz: "Qachon turasan? Ay get ap et seven, ya’ni men yettida turaman.",
      starters: ["I get up at seven.", "I get up at six."],
      model: ln("I get up at seven.", "ay get ap et seven", "Men yettida turaman."),
    },
    {
      id: "play",
      ask: ln("I play football. Do you play football?", "ay pley futbol. du yu pley futbol?", "Men futbol o‘ynayman. Sen-chi?"),
      accept: ["no i do not", "i play {any}", "yes i do", "no", "yes", "{any}"],
      traps: [
        { said: "i plays", mistake: "s-with-i-you-we-they", fix: "I play football.", recast: ln("Oh, you play football! I play, you play.", "ou, yu pley futbol! ay pley, yu pley.", "Ha, sen futbol o‘ynaysan! Ay bilan s yo‘q.") },
        { said: "i am play", mistake: "be-with-verb", fix: "I play football.", recast: ln("Oh, you play football! Cool.", "ou, yu pley futbol! kul.", "Ha, sen futbol o‘ynaysan! Zo‘r.") },
      ],
      react: ln("Cool! We can play together.", "kul! ui ken pley tugezer.", "Zo‘r! Birga o‘ynashimiz mumkin."),
      no: ln("Okay! Football is not for everyone.", "okey! futbol iz not for evrivan.", "Mayli! Futbol hammaga ham yoqavermaydi."),
      hint_uz: "O‘ynasang: yes, ay pley futbol. Boshqa o‘yin bo‘lsa: ay pley tenis.",
      starters: ["Yes, I play football.", "I play tennis."],
      model: ln("Yes, I play football.", "yes, ay pley futbol", "Ha, men futbol o‘ynayman."),
    },
    {
      id: "family",
      ask: ln("My mum likes tea. And your mum or dad?", "may mam layks ti. end yor mam or ded?", "Onam choyni yaxshi ko‘radi. Sening onang yoki dadang-chi?"),
      accept: ["she likes {any}", "he likes {any}", "my mum likes {any}", "my dad likes {any}", "she drinks {any}", "he drinks {any}", "{any}"],
      traps: [
        { said: "she like", mistake: "no-third-person-s", fix: "She likes tea.", recast: ln("Oh, she likes it! She likes, he likes.", "ou, shi layks it! shi layks, hi layks.", "Ha, u yaxshi ko‘radi! Shi bilan layks.") },
        { said: "he like", mistake: "no-third-person-s", fix: "He likes tea.", recast: ln("Oh, he likes it! She likes, he likes.", "ou, hi layks it! shi layks, hi layks.", "Ha, u yaxshi ko‘radi! Hi bilan layks.") },
        { said: "she is like", mistake: "be-with-verb", fix: "She likes tea.", recast: ln("Oh, she likes it! Nice.", "ou, shi layks it! nays.", "Ha, u yaxshi ko‘radi! Zo‘r.") },
      ],
      react: ln("Oh, {any|tea}! Nice.", "ou, {any|ti}! nays.", "Zo‘r!"),
      hint_uz: "Onang haqida: shi layks ti. Dadang haqida: hi layks futbol.",
      starters: ["She likes tea.", "My dad likes football."],
      model: ln("She likes tea.", "shi layks ti", "Onam choyni yaxshi ko‘radi."),
    },
  ],
});
