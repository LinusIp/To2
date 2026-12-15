// Strings for the v5 Welcome + tutor picker (docs/design/buddy-v5/Buddy-01-Welcome.html, Buddy-02-Ustoz-tanlash.html).
// Uzbek, Latin script, typographic ‘ (U+2018) in o‘ / g‘. Its own file so the parallel v5 screen sessions don't collide.
export const wx = {
  splash: { tagline: "Ustozing har doim yoningda", loading: "Yuklanmoqda" },
  welcome: {
    label: "Xush kelibsiz",
    /** the h1 is split around the mint highlight: "Ustozing bilan [har kuni] bir qadam." */
    titleA: "Ustozing bilan ",
    titleHl: "har kuni",
    titleB: " bir qadam.",
    text: "Matematika, fizika va ingliz tili — qiziqarli, o‘zbek tilida.",
    tags: { math: "Matematika", physics: "Fizika", english: "Ingliz tili" },
    start: "Boshlash",
    /** the swipe bar's hint for screen readers / the tooltip */
    swipeHint: "Boshlash uchun suring yoki bosing",
    privacy: "Maxfiylik siyosati",
    haveAccount: "Menda hisob bor",
  },
  subject: {
    label: "Fanni tanlash",
    ask: "Nimadan boshlaymiz?",
    group: "Fanlar",
    ingliz: { name: "Ingliz tili", how: "Noldan: harflar, so‘zlar, gaplashish" },
    matematika: { name: "Matematika", how: "Olma va qalam bilan, qadam-baqadam" },
    fizika: { name: "Fizika", how: "Mashina, velosiped, hayotiy misollar" },
    note: "Boshqa fanlarni keyin ham istalgan payt ochasan.",
  },
  pick: {
    label: "Ustozni tanlash",
    back: "Orqaga",
    progress: (i: number, n: number) => `Ro‘yxatdan o‘tish: ${i}-qadam, jami ${n}`,
    ask: "Salom! Kim bilan o‘rganishni xohlaysan?",
    group: "Ustozlar",
    tutors: {
      lola: { mood: "Mehribon va sabrli", how: "Kasrlarni pitsa bilan tushuntiradi" },
      blokbek: { mood: "Quvnoq va tez", how: "Har bir misolni blokma-blok quradi" },
      ziyo: { mood: "Sokin va aniq", how: "Fizikani tajriba bilan ko‘rsatadi" },
    },
    hear: (name: string) => `${name} ovozini eshitish`,
    note: "Ustozni keyin Profil bo‘limida almashtirish mumkin.",
    next: "Davom etish",
  },
} as const;
