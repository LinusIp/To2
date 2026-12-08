// Real-world cases for the phrases of situations 4–7 (school, family and friends, feelings, hobbies).
// 2–3 per phrase; "fits" = the phrase is right there, "other" = a better line for that place / person.
import type { PhraseCases } from "../schema";

export const MY_WORLD_CASES: PhraseCases = {
  // ── At school: with the teacher ───────────────────────────────────────────────────────────────────────────────
  "class-may-i-come-in": [
    { place: "school", who: "teacher", scene_uz: "Maktab: yangi ingliz tili o'qituvchisi darsni boshlab bo'ldi, sen eshikdasan.", say: "May I come in, please?", reply: "Yes, come in. Take a seat.", fit: "fits", note_uz: "O'qituvchiga eng odobli shakl — May I...?" },
    { place: "library", who: "adult", scene_uz: "Toshkentdagi kutubxona: xonada ingliz klubi bo'lyapti, rahbar kattalardan.", say: "Excuse me, may I come in?", reply: "Of course! Join us.", fit: "fits", note_uz: "Kattalar bor xonaga kirishda ham shunday so'raysan." },
    { place: "home", who: "friends", scene_uz: "Video qo'ng'iroq: chet eldagi do'sting onlayn o'yinga qo'shilishni taklif qildi.", say: "Can I join?", reply: "Sure, jump in!", fit: "other", note_uz: "Do'stlar bilan \"May I come in?\" juda rasmiy; \"Can I join?\" yetarli." },
  ],
  "class-sorry-late": [
    { place: "school", who: "teacher", scene_uz: "Maktab: almashinuv dasturidagi o'qituvchi darsini boshlagan, sen kechikding.", say: "Sorry I'm late.", reply: "That's okay. Sit down, please.", fit: "fits", note_uz: "Kechikkanda birinchi gap — uzr." },
    { place: "online", who: "friends", scene_uz: "Onlayn: AQShdagi amakivachchang bilan video qo'ng'iroqqa 5 daqiqa kechikding.", say: "Sorry I'm late! I'm here now.", reply: "No worries! Hi!", fit: "fits", note_uz: "Do'st va qarindoshlarga ham bo'ladi." },
    { place: "school", who: "teacher", scene_uz: "Ingliz tili taqdimoti: sen ozgina kechikib, juda uzr so'ramoqchisan.", say: "I'm so sorry I'm late.", reply: "It's fine. You can start.", fit: "fits", note_uz: "so qo'shsang, uzr yanada samimiy eshitiladi." },
  ],
  "class-can-i-borrow": [
    { place: "school", who: "friends", scene_uz: "Sinf: yoningda Angliyadan kelgan almashinuv o'quvchisi o'tiribdi, ruchkang yo'q.", say: "Can I borrow your pen?", reply: "Sure, here you go.", fit: "fits", note_uz: "Tengdoshga oddiy va odobli so'rov." },
    { place: "library", who: "adult", scene_uz: "Kutubxona: kutubxonachidan kitobni uyga olib ketishni so'rayapsan.", say: "Can I borrow this book, please?", reply: "Yes, for two weeks.", fit: "fits", note_uz: "Kutubxonada kitob olish ham borrow." },
    { place: "school", who: "teacher", scene_uz: "Dars: o'qituvchining stolidagi lug'atni olib turmoqchisan.", say: "May I borrow your dictionary?", reply: "Of course. Bring it back.", fit: "other", note_uz: "O'qituvchiga Can I emas, May I — odobliroq." },
  ],
  "class-finished": [
    { place: "school", who: "teacher", scene_uz: "Ingliz tili darsi: test topshirig'ini birinchi bo'lib tugatding.", say: "I've finished!", reply: "Great! Check your answers.", fit: "fits", note_uz: "O'qituvchiga tugatganingni aytish." },
    { place: "online", who: "friends", scene_uz: "Onlayn o'yin: do'sting bilan topshiriq bajaryapsiz, sen o'z qismingni qilib bo'lding.", say: "I'm done! Your turn.", reply: "Nice! Wait for me.", fit: "other", note_uz: "Do'stlar orasida qisqaroq: I'm done!" },
  ],
  "class-homework": [
    { place: "school", who: "teacher", scene_uz: "Maktab: yangi ingliz tili o'qituvchisi uy vazifasini so'rayapti.", say: "Yes, I did my homework.", reply: "Good job! Let's check it.", fit: "fits", note_uz: "homework bilan doim do / did." },
    { place: "phone", who: "family", scene_uz: "Video qo'ng'iroq: AQShdagi xolang darslaring haqida so'rayapti.", say: "I did my homework. Now I'm free!", reply: "Well done! Let's talk.", fit: "fits", note_uz: "Oilaga ham shunday aytasan." },
    { place: "school", who: "teacher", scene_uz: "Dars: uy vazifangni uyda unutib qoldirding.", say: "Sorry, I forgot my homework.", reply: "Okay. Bring it tomorrow.", fit: "other", note_uz: "Qilmagan bo'lsang, rostini ayt — I forgot." },
  ],

  // ── At school: favourite subjects ─────────────────────────────────────────────────────────────────────────────
  "subj-favorite": [
    { place: "online", who: "friends", scene_uz: "Video qo'ng'iroq: Kanadadagi yozishma do'sting bilan maktab haqida gaplashyapsan.", say: "What's your favorite subject?", reply: "Art! I love drawing.", fit: "fits", note_uz: "Tengdoshga maktab haqida eng oson savol." },
    { place: "school", who: "friends", scene_uz: "Maktab: yangi kelgan almashinuv o'quvchisi bilan tanaffusdasan.", say: "What subject do you like?", reply: "I like science.", fit: "fits", note_uz: "Shu savolning boshqa varianti." },
    { place: "school", who: "teacher", scene_uz: "Maktab: yangi ingliz tili o'qituvchisi bilan suhbat.", say: "What subject do you teach?", reply: "I teach English.", fit: "other", note_uz: "O'qituvchidan sevimli fan emas, nima o'qitishini so'rash tabiiyroq." },
  ],
  "subj-my-favorite": [
    { place: "school", who: "teacher", scene_uz: "Ingliz tili darsi: taqdimotda o'zing haqingda gapiryapsan.", say: "My favorite subject is math.", reply: "Great! Why do you like it?", fit: "fits", note_uz: "Taqdimot uchun to'liq gap." },
    { place: "online", who: "friends", scene_uz: "Onlayn o'yin chati: jamoadoshing maktab haqida so'radi.", say: "I love math!", reply: "Cool, me too!", fit: "other", note_uz: "Chatda qisqa va jonli shakl yaxshiroq." },
  ],
  "subj-hard": [
    { place: "school", who: "friends", scene_uz: "Yozgi lager: boshqa davlatdan kelgan bola bilan maktab haqida gaplashyapsan.", say: "Science is hard for me.", reply: "For me too! Let's study.", fit: "fits", note_uz: "Qiyin fanni aytish — normal va samimiy." },
    { place: "school", who: "teacher", scene_uz: "Dars: o'qituvchi yangi mavzu qanday ekanini so'rayapti.", say: "This topic is hard for me.", reply: "Don't worry. I can help.", fit: "fits", note_uz: "O'qituvchiga aytsang, yordam beradi." },
    { place: "online", who: "anyone", scene_uz: "Onlayn dars videosi ostiga izoh yozyapsan.", say: "Thank you! Now it's easy for me.", reply: "Glad it helped!", fit: "other", note_uz: "Video tushunarli bo'lsa — easy for me." },
  ],
  "subj-why": [
    { place: "school", who: "friends", scene_uz: "Maktab: almashinuv o'quvchisi nega ingliz tilini yoqtirishingni so'radi.", say: "Because it's fun!", reply: "Yes, it is!", fit: "fits", note_uz: "because — chunki: sababni aytish." },
    { place: "school", who: "teacher", scene_uz: "Taqdimot: o'qituvchi nega bu fanni tanlaganingni so'radi.", say: "Because I want to be a doctor.", reply: "That's a great dream!", fit: "fits", note_uz: "Sabab sifatida orzuingni ham aytsa bo'ladi." },
  ],

  // ── Family ────────────────────────────────────────────────────────────────────────────────────────────────────
  "family-this-is": [
    { place: "phone", who: "family", scene_uz: "Video qo'ng'iroq: AQShdagi amakingga oyingni tanishtiryapsan.", say: "This is my mom.", reply: "Hello! Nice to see you!", fit: "fits", note_uz: "Odamni tanishtirishning eng oson yo'li." },
    { place: "landmark", who: "stranger", scene_uz: "Buxoro: chet ellik sayyoh oilang bilan suratga tushmoqchi.", say: "This is my dad. And my sister.", reply: "Nice to meet you all!", fit: "fits", note_uz: "Bir nechta odamni ketma-ket tanishtirish." },
    { place: "school", who: "teacher", scene_uz: "Maktab tadbiri: yangi ingliz tili o'qituvchisini ota-onangga tanishtiryapsan.", say: "These are my parents.", reply: "Hello! Nice to meet you.", fit: "other", note_uz: "Ikkalasi bo'lsa — These are my parents." },
  ],
  "family-have-brother": [
    { place: "online", who: "friends", scene_uz: "Video qo'ng'iroq: Angliyadagi yozishma do'sting oilang haqida so'radi.", say: "I have one brother and two sisters.", reply: "Wow, a big family!", fit: "fits", note_uz: "Ko'plik: two sisters (-s)." },
    { place: "school", who: "teacher", scene_uz: "Ingliz tili taqdimoti: \"Mening oilam\" mavzusida gapiryapsan.", say: "I have a big family.", reply: "How many people?", fit: "fits", note_uz: "Taqdimotni shunday boshlash mumkin." },
    { place: "hotel", who: "adult", scene_uz: "Dam olishda mehmonxona qabulxonasi: xodim nechta bola ekanini so'radi.", say: "We are two kids.", reply: "Okay, two kids. Thank you.", fit: "other", note_uz: "Bu yerda aka-ukalar emas, nechtaligingiz muhim." },
  ],
  "family-older-younger": [
    { place: "online", who: "friends", scene_uz: "Onlayn o'yin: jamoadoshing akangning ovozini eshitib, kimligini so'radi.", say: "That's my older brother.", reply: "Oh, cool! Hi!", fit: "fits", note_uz: "older brother = aka." },
    { place: "phone", who: "family", scene_uz: "Video qo'ng'iroq: AQShdagi xolang singling haqida so'rayapti.", say: "My sister is younger. She's six.", reply: "Aww, so little!", fit: "fits", note_uz: "younger — mendan kichik." },
  ],
  "family-he-she-age": [
    { place: "landmark", who: "stranger", scene_uz: "Samarqand, Registon: sayyoh ayol singling necha yoshda ekanini so'radi.", say: "She's eight.", reply: "She's so cute!", fit: "fits", note_uz: "Qiz bola — she." },
    { place: "phone", who: "family", scene_uz: "Video qo'ng'iroq: AQShdagi amakivachchang ukang haqida so'radi.", say: "He's ten. He loves football.", reply: "Cool! Say hi to him!", fit: "fits", note_uz: "O'g'il bola — he." },
    { place: "school", who: "teacher", scene_uz: "Taqdimot: buvingni rasmda ko'rsatyapsan.", say: "This is my grandma. She's kind.", reply: "She looks very kind.", fit: "other", note_uz: "Kattalarning yoshini aytish shart emas — qanday odam ekanini ayt." },
  ],
  "family-do-you-have": [
    { place: "school", who: "friends", scene_uz: "Yozgi lager: boshqa davlatdan kelgan yangi do'sting bilan tanishyapsan.", say: "Do you have any brothers?", reply: "Yes, one. He's twelve.", fit: "fits", note_uz: "Savol do bilan: Do you have...?" },
    { place: "online", who: "friends", scene_uz: "Video qo'ng'iroq: chet eldagi yozishma do'sting bilan birinchi suhbat.", say: "Do you have any sisters?", reply: "No, I'm an only child.", fit: "fits", note_uz: "Do'stdan oilasi haqida so'rash odatiy." },
    { place: "landmark", who: "stranger", scene_uz: "Buxoro: chet ellik notanish katta odam bilan gaplashyapsan.", say: "Where are you from?", reply: "I'm from Spain.", fit: "other", note_uz: "Notanish kattadan oilasi haqida so'ramaymiz; qayerdan ekanini so'ra." },
  ],

  // ── Friends ───────────────────────────────────────────────────────────────────────────────────────────────────
  "friend-best-friend": [
    { place: "school", who: "teacher", scene_uz: "Ingliz tili taqdimoti: \"Mening do'stim\" mavzusida gapiryapsan.", say: "My best friend is Dilshod.", reply: "Tell us about him!", fit: "fits", note_uz: "Taqdimotni shunday boshlaysan." },
    { place: "online", who: "friends", scene_uz: "Onlayn o'yin: chet eldagi do'stingni sinfdoshing bilan tanishtiryapsan.", say: "This is Dilshod. He's my best friend.", reply: "Hi Dilshod! Nice to meet you!", fit: "fits", note_uz: "Do'stingni boshqaga tanishtirish." },
    { place: "school", who: "friends", scene_uz: "Maktab: almashinuv o'quvchisi sinfdagi boshqa bola haqida so'radi.", say: "He's my classmate.", reply: "Oh, okay. He's nice.", fit: "other", note_uz: "Eng yaqin do'sting bo'lmasa — classmate (sinfdosh)." },
  ],
  "friend-is-funny": [
    { place: "school", who: "teacher", scene_uz: "Taqdimot: do'sting qanday odam ekanini aytyapsan.", say: "He's funny and kind.", reply: "He sounds like a good friend.", fit: "fits", note_uz: "Sifatlar bilan ta'rif: funny, kind." },
    { place: "phone", who: "family", scene_uz: "Video qo'ng'iroq: AQShdagi xolang yangi dugonang haqida so'radi.", say: "She's really smart.", reply: "That's great!", fit: "fits", note_uz: "Qiz bola haqida — she's." },
    { place: "online", who: "anyone", scene_uz: "Kulgili multfilm ostiga izoh yozyapsan.", say: "This is so funny!", reply: "Haha, I know!", fit: "other", note_uz: "Video kuldirsa — so funny! Bu yerda odam haqida emas." },
  ],
  "friend-likes": [
    { place: "school", who: "teacher", scene_uz: "Taqdimot: do'stingning qiziqishlari haqida gapiryapsan.", say: "He likes football.", reply: "Does he play every day?", fit: "fits", note_uz: "he bilan likes — oxirida s." },
    { place: "online", who: "friends", scene_uz: "Video qo'ng'iroq: chet eldagi do'sting singlingga sovg'a tanlayapti.", say: "She likes drawing.", reply: "Great, I can send a sketchbook!", fit: "fits", note_uz: "she bilan ham likes." },
  ],
  "friend-together": [
    { place: "school", who: "teacher", scene_uz: "Taqdimot: do'sting bilan nima qilishingizni aytyapsan.", say: "We play together every day.", reply: "That's nice!", fit: "fits", note_uz: "together — birga." },
    { place: "online", who: "friends", scene_uz: "Onlayn o'yin: chet eldagi do'sting ertaga ham o'ynaysizmi, deb so'radi.", say: "Let's play together tomorrow!", reply: "Deal! Same time?", fit: "fits", note_uz: "together taklifda ham ishlaydi." },
    { place: "park", who: "friends", scene_uz: "Bog': yozgi lagerdagi do'stlaringga keyinroq uchrashishni taklif qilyapsan.", say: "Let's hang out after lunch!", reply: "Okay! See you at the park.", fit: "other", note_uz: "Birga vaqt o'tkazish taklifiga — hang out (do'stona)." },
  ],

  // ── Feelings: me ──────────────────────────────────────────────────────────────────────────────────────────────
  "feel-happy": [
    { place: "phone", who: "family", scene_uz: "Video qo'ng'iroq: AQShdagi amaking tug'ilgan kuning bilan tabrikladi.", say: "Thank you! I'm so happy!", reply: "Happy birthday again!", fit: "fits", note_uz: "Xursandlikni aytish: I'm so happy!" },
    { place: "online", who: "friends", scene_uz: "Onlayn o'yin: jamoangiz yutdi.", say: "We won! I'm so happy!", reply: "Me too! Great game!", fit: "fits", note_uz: "Hayajonli paytda ham shunday." },
    { place: "airport", who: "family", scene_uz: "Toshkent aeroporti: chet eldan qaytgan xolangni kutib olyapsan.", say: "I'm so excited to see you!", reply: "Me too! Come here!", fit: "other", note_uz: "Intiqlik bilan kutgan bo'lsang — excited yaxshiroq." },
  ],
  "feel-tired": [
    { place: "landmark", who: "family", scene_uz: "Samarqand: oilang bilan sayohatda, sayyoh guruhidagi ingliz bola so'radi.", say: "I'm tired. We walked a lot!", reply: "Me too! Let's sit down.", fit: "fits", note_uz: "Charchaganingni sababi bilan ayt." },
    { place: "online", who: "friends", scene_uz: "Kechqurun onlayn o'yin: do'sting yana bir raund o'ynashni so'radi.", say: "Sorry, I'm sleepy. Bye!", reply: "Okay, good night!", fit: "other", note_uz: "Uyqu kelganda sleepy aniqroq." },
  ],
  "feel-bored": [
    { place: "airport", who: "friends", scene_uz: "Aeroport: reys kechikdi, chet eldagi do'stingga xabar yozyapsan.", say: "I'm bored. My flight is late.", reply: "Oh no! Let's chat.", fit: "fits", note_uz: "bored — men zerikdim." },
    { place: "home", who: "family", scene_uz: "Uy: yomg'irli kun, AQShdagi amakivachchang bilan video qo'ng'iroq.", say: "I'm bored. Let's play a game!", reply: "Okay! What game?", fit: "fits", note_uz: "Zerikkanda taklif bilan birga ayt." },
    { place: "school", who: "teacher", scene_uz: "Dars: o'qituvchi mavzu qanday ekanini so'radi, senga qiyin bo'lyapti.", say: "Can we try a game?", reply: "Good idea! Let's try.", fit: "other", note_uz: "O'qituvchiga \"I'm bored\" qo'pol; o'yin taklif qil." },
  ],
  "feel-nervous": [
    { place: "school", who: "teacher", scene_uz: "Ingliz tili taqdimoti oldidan o'qituvchi tayyormisan, deb so'radi.", say: "I'm a little nervous.", reply: "You'll be great!", fit: "fits", note_uz: "Hayajonni aytish — normal." },
    { place: "sports", who: "friends", scene_uz: "Xalqaro yoshlar musobaqasi: boshqa davlatlik jamoadoshing bilan start oldida.", say: "I'm nervous. Are you?", reply: "A little. We can do it!", fit: "fits", note_uz: "Tengdoshga ham savol bilan aytsa bo'ladi." },
  ],
  "feel-because": [
    { place: "school", who: "friends", scene_uz: "Maktab: almashinuv o'quvchisi nega xursand ekaningni so'radi.", say: "I'm happy because it's Friday!", reply: "Ha, me too!", fit: "fits", note_uz: "His + because + sabab." },
    { place: "phone", who: "family", scene_uz: "Video qo'ng'iroq: AQShdagi buving nega charchaganingni so'radi.", say: "I'm tired because I played football.", reply: "Rest well, dear!", fit: "fits", note_uz: "Sababini qo'shsang, suhbat davom etadi." },
  ],

  // ── Feelings: a friend ────────────────────────────────────────────────────────────────────────────────────────
  "support-are-you-ok": [
    { place: "sports", who: "friends", scene_uz: "Yozgi lager: futbol paytida boshqa davlatlik bola yiqilib tushdi.", say: "Are you okay?", reply: "Yes, I'm fine. Thanks!", fit: "fits", note_uz: "Kimdir yiqilsa yoki xafa bo'lsa — birinchi savol." },
    { place: "landmark", who: "stranger", scene_uz: "Registon: chet ellik sayyoh qizcha onasini yo'qotib yig'layapti.", say: "Are you okay? Where is your mom?", reply: "I can't find her!", fit: "fits", note_uz: "Yordam kerak bo'lsa, so'ra va kattalarni chaqir." },
    { place: "online", who: "friends", scene_uz: "Video qo'ng'iroq: do'sting jim va xafa ko'rinyapti.", say: "What's wrong?", reply: "My cat is sick.", fit: "other", note_uz: "Nima bo'lganini bilish uchun What's wrong? aniqroq." },
  ],
  "support-sorry-hear": [
    { place: "online", who: "friends", scene_uz: "Video qo'ng'iroq: chet eldagi do'stingning iti kasal bo'lib qoldi.", say: "Oh no, I'm sorry.", reply: "Thanks. He's at the vet.", fit: "fits", note_uz: "Hamdardlik: sorry bu yerda uzr emas." },
    { place: "school", who: "friends", scene_uz: "Maktab: almashinuv o'quvchisi uyini sog'inganini aytdi.", say: "Oh, I'm sorry. That's hard.", reply: "Yeah. But you are kind.", fit: "fits", note_uz: "Qisqa hamdardlik + qo'llab-quvvatlash." },
    { place: "online", who: "anyone", scene_uz: "Video ostidagi izoh: muallif kamerasi buzilganini yozibdi.", say: "That's too bad! Good luck!", reply: "Thank you so much!", fit: "other", note_uz: "Notanishga yengil hamdardlik — That's too bad." },
  ],
  "support-dont-worry": [
    { place: "school", who: "friends", scene_uz: "Maktab: almashinuv o'quvchisi ruchkangni sindirib qo'ydi.", say: "Don't worry! It's okay.", reply: "Sorry! I'll buy a new one.", fit: "fits", note_uz: "Do'st xavotir olsa, tinchlantir." },
    { place: "online", who: "friends", scene_uz: "Onlayn o'yin: jamoadoshing xato qilib yutqazdi.", say: "No worries! Next time!", reply: "Thanks, you're the best!", fit: "fits", note_uz: "No worries — juda do'stona." },
    { place: "hotel", who: "adult", scene_uz: "Mehmonxona: xodim ayol xonangizga kechikkani uchun uzr so'radi.", say: "That's okay. Thank you.", reply: "Enjoy your stay!", fit: "other", note_uz: "Kattalarga Don't worry! biroz yengil; That's okay odobliroq." },
  ],
  "support-you-can-do-it": [
    { place: "school", who: "friends", scene_uz: "Ingliz tili darsi: sinfdoshing taqdimotdan qo'rqyapti.", say: "You can do it!", reply: "Thanks! I'll try.", fit: "fits", note_uz: "Do'stni ruhlantirish." },
    { place: "sports", who: "friends", scene_uz: "Yozgi lager: boshqa davlatlik do'sting penalti tepadi.", say: "Come on! You can do it!", reply: "Here I go!", fit: "fits", note_uz: "Sportda ham shunday qo'llab-quvvatlaysan." },
    { place: "online", who: "friends", scene_uz: "Onlayn o'yin: do'sting qiyin bosqichda uch marta yutqazdi.", say: "Next time! I believe in you!", reply: "Okay, one more try!", fit: "fits", note_uz: "I believe in you — kuchli dalda." },
  ],
  "support-help": [
    { place: "landmark", who: "stranger", scene_uz: "Registon: chet ellik sayyoh xarita bilan qiynalyapti.", say: "Excuse me, can I help?", reply: "Yes! Where is the museum?", fit: "fits", note_uz: "Notanishga avval Excuse me." },
    { place: "school", who: "friends", scene_uz: "Maktab: almashinuv o'quvchisi og'ir sumka ko'tarib ketyapti.", say: "Can I help?", reply: "Yes, please! Thanks!", fit: "fits", note_uz: "Qisqa va samimiy taklif." },
    { place: "airport", who: "adult", scene_uz: "Toshkent aeroporti: chet ellik keksa ayol chamadonini ko'tarolmayapti.", say: "Do you need help?", reply: "Oh, thank you, dear.", fit: "fits", note_uz: "Do you need help? ham odobli taklif." },
  ],

  // ── Hobbies ───────────────────────────────────────────────────────────────────────────────────────────────────
  "hobby-what-do-you-do": [
    { place: "online", who: "friends", scene_uz: "Video qo'ng'iroq: Avstraliyadagi yozishma do'sting bilan birinchi suhbat.", say: "What do you do in your free time?", reply: "I play tennis and read.", fit: "fits", note_uz: "Yangi do'stdan qiziqishlarini so'rash." },
    { place: "school", who: "teacher", scene_uz: "Maktab: yangi ingliz tili o'qituvchisi bilan tanaffusda gaplashyapsan.", say: "What are your hobbies?", reply: "I like music and travel.", fit: "fits", note_uz: "O'qituvchiga ham odobli savol." },
  ],
  "hobby-i-like": [
    { place: "school", who: "teacher", scene_uz: "Ingliz tili taqdimoti: \"Mening qiziqishlarim\".", say: "I like drawing and reading.", reply: "Show us your drawings!", fit: "fits", note_uz: "like + -ing: drawing, reading." },
    { place: "online", who: "friends", scene_uz: "Onlayn o'yin chati: yangi jamoadoshing nima yoqishini so'radi.", say: "I like playing football.", reply: "Me too! Which team?", fit: "fits", note_uz: "Chatda ham to'liq gap yaxshi." },
    { place: "online", who: "anyone", scene_uz: "Rasm chizish videosi ostiga izoh yozyapsan.", say: "I love your drawings!", reply: "Thank you so much!", fit: "other", note_uz: "Birovning ishini maqtashda — I love your ...!" },
  ],
  "hobby-really-like": [
    { place: "phone", who: "family", scene_uz: "Video qo'ng'iroq: AQShdagi amakivachchang qanday musiqa yoqishini so'radi.", say: "I really like music.", reply: "Me too! What kind?", fit: "fits", note_uz: "really fe'l oldida — kuchli yoqtirish." },
    { place: "landmark", who: "stranger", scene_uz: "Buxoro: sayyoh Buxoro sizga yoqadimi, deb so'radi.", say: "Yes, I really like Bukhara!", reply: "Me too. It's beautiful.", fit: "fits", note_uz: "Shaharni ham shunday maqtaysan." },
  ],
  "hobby-dont-like": [
    { place: "school", who: "friends", scene_uz: "Yozgi lager: boshqa davlatlik bola ertalab yugurishga taklif qildi.", say: "Sorry, I don't like running.", reply: "Okay, let's swim then!", fit: "fits", note_uz: "Yoqtirmasang, odob bilan ayt." },
    { place: "cafe", who: "adult", scene_uz: "Chet eldagi kafe: ofitsiant salatga piyoz qo'shaymi, deb so'radi.", say: "No onions, please.", reply: "Sure, no onions.", fit: "other", note_uz: "Buyurtmada qisqa: No ..., please." },
  ],
  "hobby-me-too": [
    { place: "online", who: "friends", scene_uz: "Video qo'ng'iroq: Angliyadagi do'sting \"I love pizza\" dedi.", say: "Me too!", reply: "Let's eat pizza one day!", fit: "fits", note_uz: "Bir xil fikr — Me too!" },
    { place: "school", who: "friends", scene_uz: "Maktab: almashinuv o'quvchisi \"I don't like rain\" dedi.", say: "Me neither!", reply: "I want sun!", fit: "other", note_uz: "Inkor gapga Me too emas, Me neither." },
    { place: "school", who: "teacher", scene_uz: "Dars: o'qituvchi \"I love this song\" dedi.", say: "I love it too!", reply: "Great, let's sing it!", fit: "other", note_uz: "O'qituvchiga to'liq gap odobliroq." },
  ],

  // ── Hobbies: inviting ─────────────────────────────────────────────────────────────────────────────────────────
  "invite-want-to": [
    { place: "online", who: "friends", scene_uz: "Onlayn: chet eldagi do'sting kirdi, birga o'ynamoqchisan.", say: "Do you want to play?", reply: "Yes! Give me a minute.", fit: "fits", note_uz: "Do'stni o'yinga taklif." },
    { place: "park", who: "friends", scene_uz: "Bog': boshqa davlatdan kelgan bola yolg'iz to'p tepyapti.", say: "Do you want to play with us?", reply: "Sure! Thanks!", fit: "fits", note_uz: "Yangi bolani ham shunday taklif qilasan." },
    { place: "school", who: "teacher", scene_uz: "Maktab: yangi ingliz tili o'qituvchisini sinf tadbiriga taklif qilyapsan.", say: "Would you like to come?", reply: "I'd love to. Thank you!", fit: "other", note_uz: "Kattalarga Would you like...? odobliroq." },
  ],
  "invite-lets": [
    { place: "online", who: "friends", scene_uz: "Video qo'ng'iroq: AQShdagi amakivachchang bilan reja tuzyapsiz.", say: "Let's talk again on Sunday!", reply: "Okay! Same time?", fit: "fits", note_uz: "Let's + fe'l = keling, ...aylik." },
    { place: "landmark", who: "family", scene_uz: "Samarqand: oilang bilan sayohatda, ingliz tilidagi gidni kutyapsiz.", say: "Let's take a photo here!", reply: "Good idea! Smile!", fit: "fits", note_uz: "Sayohatda ham let's juda qulay." },
  ],
  "invite-sure": [
    { place: "online", who: "friends", scene_uz: "Onlayn o'yin: chet eldagi do'sting yana bir raund taklif qildi.", say: "Sure, sounds great!", reply: "Let's go!", fit: "fits", note_uz: "Do'stona rozilik." },
    { place: "school", who: "teacher", scene_uz: "Maktab: o'qituvchi ingliz klubiga qo'shilishni taklif qildi.", say: "Yes, I'd love to!", reply: "Great! See you on Monday.", fit: "other", note_uz: "O'qituvchiga Sure dan ko'ra I'd love to odobliroq." },
  ],
  "invite-sorry-cant": [
    { place: "online", who: "friends", scene_uz: "Onlayn: do'sting kechqurun o'ynashni taklif qildi, lekin uy vazifang bor.", say: "Sorry, I can't. Maybe tomorrow?", reply: "Okay, tomorrow then!", fit: "fits", note_uz: "Rad + yangi vaqt taklifi — iliq." },
    { place: "school", who: "teacher", scene_uz: "Maktab: o'qituvchi shanba kungi tadbirga chaqirdi, sen safarga ketyapsan.", say: "I'd love to, but I can't.", reply: "That's okay. Next time.", fit: "other", note_uz: "Kattalarga I'd love to, but... odobliroq." },
  ],
  "invite-what-time": [
    { place: "online", who: "friends", scene_uz: "Video qo'ng'iroq: AQShdagi do'sting ertaga gaplashishni taklif qildi (vaqt farqi bor!).", say: "What time? It's night here.", reply: "Ten in the morning for you?", fit: "fits", note_uz: "Vaqtni aniqlashtirish — ayniqsa boshqa davlat bilan." },
    { place: "landmark", who: "adult", scene_uz: "Registon: ekskursiya gidi keyingi turni e'lon qildi.", say: "Excuse me, what time does it start?", reply: "At three o'clock.", fit: "fits", note_uz: "Kattalarga Excuse me bilan boshla." },
  ],
};
