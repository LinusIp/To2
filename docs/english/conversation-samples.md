# Sample conversations (generated)

Produced by the conversation engine (`src/lib/lesson/converse.ts`) with the specs in
`src/config/courses/english/converse/specs.ts`. The LLM is mocked: lines marked `llm` are what the live model
would be asked to produce; everything else is scripted, matched and cached. Refresh:
`WRITE=1 pnpm vitest run --maxWorkers=1 src/config/courses/english/converse/samples.test.ts`.

## Speaking section — one conversation per case

### firstSteps — Salomlashish, tanishish, holini so‘rash.

**Happy path**

> *Tutor (uz):* Keling, birinchi inglizcha suhbatimiz! Men so‘rayman, sen javob ber.  
> **Tutor:** Hi! What's your name? — *Salom! Isming nima?*  
> **Child:** “Hi, I am Aziz”  
> **Tutor:** Nice to meet you, Aziz! — *Tanishganimdan xursandman, Aziz!*  
> **Tutor:** How are you today? — *Bugun qalaysan?*  
> **Child:** “I'm fine, thanks”  
> **Tutor:** Great! I am fine too, thanks. — *Zo‘r! Men ham yaxshiman, rahmat.*  
> **Tutor:** How old are you, Aziz? — *Necha yoshdasan?*  
> **Child:** “I am twelve”  
> **Tutor:** Twelve! Cool. — *Zo‘r!*  
> **Tutor:** Do you like football? — *Futbolni yoqtirasanmi?*  
> **Child:** “yes I do”  
> **Tutor:** Me too! Goodbye, see you! — *Men ham! Xayr, ko‘rishguncha!*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen to‘rtta savolga inglizcha javob berding. Ajoyib suhbat! Xayr!  

**Struggling child**

> *Tutor (uz):* Keling, birinchi inglizcha suhbatimiz! Men so‘rayman, sen javob ber.  
> **Tutor:** Hi! What's your name? — *Salom! Isming nima?*  
> **Child:** *(silence)*  
> *Tutor (uz):* Eshitmadim. Ismingni ayt: may neym iz…  
> **Tutor:** Hi! What's your name? — *Salom! Isming nima?*  
> *On screen:* [My name is …] [I am …]  
> **Child:** “bilmayman”  
> *Tutor (uz):* Hechqisi yo‘q, mana shunday deyish mumkin.  
> **Tutor:** My name is Aziz. — *Mening ismim Aziz.*  
> **Tutor:** How are you today? — *Bugun qalaysan?*  
> **Child:** “normal”  
> **Tutor:** Oh, you are fine! Say: I'm fine, thanks. — *Yaxshi ekan! Aym fayn, senks de.*  
> **Tutor:** How old are you, my friend? — *Necha yoshdasan?*  
> **Child:** “I have twelve”  
> **Tutor:** Oh, you are twelve! Cool. — *Ha, shuncha yoshdasan! Zo‘r.*  
> **Tutor:** Do you like football? — *Futbolni yoqtirasanmi?*  
> **Child:** “yes”  
> **Tutor:** Me too! Goodbye, see you! — *Men ham! Xayr, ko‘rishguncha!*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen uchta savolga inglizcha javob berding. Ajoyib suhbat! Xayr!  
> *Recap — practise:* Bitta narsani mashq qil: «I'm fine, thanks.»  

**Off-topic child**

> *Tutor (uz):* Keling, birinchi inglizcha suhbatimiz! Men so‘rayman, sen javob ber.  
> **Tutor:** Hi! What's your name? — *Salom! Isming nima?*  
> **Child:** “Do you play Minecraft?”  
> **Tutor:** Minecraft is fun! But first, what's your name? — *Maynkraft qiziq! Lekin avval, isming nima?* `llm`  
> **Tutor:** Hi! What's your name? — *Salom! Isming nima?* `llm`  
> **Child:** “My name is Timur”  
> **Tutor:** Nice to meet you, Timur! — *Tanishganimdan xursandman, Timur!*  
> **Tutor:** How are you today? — *Bugun qalaysan?*  
> **Child:** “good”  
> **Tutor:** Great! I am fine too, thanks. — *Zo‘r! Men ham yaxshiman, rahmat.*  
> **Tutor:** How old are you, Timur? — *Necha yoshdasan?*  
> **Child:** “eleven”  
> **Tutor:** Eleven! Cool. — *Zo‘r!*  
> **Tutor:** Do you like football? — *Futbolni yoqtirasanmi?*  
> **Child:** “no”  
> **Tutor:** That's okay! Goodbye, see you! — *Mayli! Xayr, ko‘rishguncha!*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen to‘rtta savolga inglizcha javob berding. Ajoyib suhbat! Xayr!  

### myWorld — Oila, do‘stlar va qiziqishlar haqida gapirish.

**Happy path**

> *Tutor (uz):* Endi oilang va sevimli ishlaring haqida gaplashamiz!  
> **Tutor:** Do you have a brother or a sister? — *Akang yoki opang bormi?*  
> **Child:** “I have a sister”  
> **Tutor:** Nice! I have a sister too. — *Zo‘r! Mening ham opam bor.*  
> **Tutor:** What is the name? — *Uning ismi nima?*  
> **Child:** “Her name is Malika”  
> **Tutor:** Malika! Beautiful name. — *Chiroyli ism!*  
> **Tutor:** What do you like to do? — *Nima qilishni yoqtirasan?*  
> **Child:** “I like drawing”  
> **Tutor:** You like drawing? Cool, me too! — *Zo‘r, men ham!*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen uchta savolga inglizcha javob berding. Zo‘r gaplashding! Keyingi safar yana.  

**Struggling child**

> *Tutor (uz):* Endi oilang va sevimli ishlaring haqida gaplashamiz!  
> **Tutor:** Do you have a brother or a sister? — *Akang yoki opang bormi?*  
> **Child:** “i has a brother”  
> **Tutor:** Oh, you have a brother! Nice. — *Ha, seningda bor ekan! Ay hev.*  
> **Tutor:** What is the name? — *Uning ismi nima?*  
> **Child:** *(silence)*  
> *Tutor (uz):* Eshitmadim. Akang bo‘lsa hiz neym iz, opang bo‘lsa hyor neym iz.  
> **Tutor:** What is the name? — *Uning ismi nima?*  
> *On screen:* [His name is …] [Her name is …]  
> **Child:** “Jasur”  
> **Tutor:** Jasur! Beautiful name. — *Chiroyli ism!*  
> **Tutor:** What do you like to do? — *Nima qilishni yoqtirasan?*  
> **Child:** “bilmayman”  
> *Tutor (uz):* Ay layk, keyin sevimli ishing: ay layk futbol.  
> **Tutor:** What do you like to do? — *Nima qilishni yoqtirasan?*  
> *On screen:* [I like football.] [I like drawing.] [I like reading.]  
> **Child:** *(silence)*  
> *Tutor (uz):* Hechqisi yo‘q, mana shunday deyish mumkin.  
> **Tutor:** I like football. — *Men futbolni yoqtiraman.*  
> *Tutor (uz):* Yaxshi urinding! Bu suhbatni keyinroq yana bir marta qilamiz. Zo‘r gaplashding! Keyingi safar yana.  
> *Recap — practise:* Bitta narsani mashq qil: «I have a brother.»  

**Off-topic child**

> *Tutor (uz):* Endi oilang va sevimli ishlaring haqida gaplashamiz!  
> **Tutor:** Do you have a brother or a sister? — *Akang yoki opang bormi?*  
> **Child:** “What is your favourite car?”  
> **Tutor:** I like fast cars! Now tell me: a brother or a sister? — *Men tez mashinalarni yoqtiraman! Endi ayt: akang yoki opang bormi?* `llm`  
> **Tutor:** Do you have a brother or a sister? — *Akang yoki opang bormi?* `llm`  
> **Child:** “I have two brothers”  
> **Tutor:** Nice! I have a sister too. — *Zo‘r! Mening ham opam bor.*  
> **Tutor:** What is the name? — *Uning ismi nima?*  
> **Child:** “Jasur”  
> **Tutor:** Jasur! Beautiful name. — *Chiroyli ism!*  
> **Tutor:** What do you like to do? — *Nima qilishni yoqtirasan?*  
> **Child:** “I like football”  
> **Tutor:** You like football? Cool, me too! — *Zo‘r, men ham!*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen uchta savolga inglizcha javob berding. Zo‘r gaplashding! Keyingi safar yana.  

### outAndAbout — Kafeda ovqat va ichimlik buyurtma qilish.

**Happy path**

> *Tutor (uz):* Kafedamiz! Men sotuvchiman, sen buyurtma berasan.  
> **Tutor:** Hi! What would you like? — *Salom! Nima olasiz?*  
> **Child:** “Can I have a sandwich, please?”  
> **Tutor:** Sure, a sandwich for you! — *Albatta, marhamat!*  
> **Tutor:** Anything to drink? — *Ichishga nima?*  
> **Child:** “Juice, please”  
> **Tutor:** Great choice! — *Zo‘r tanlov!*  
> **Tutor:** Here you are. Three dollars, please. — *Marhamat. Uch dollar, iltimos.*  
> **Child:** “Here you are. Thank you!”  
> **Tutor:** You're welcome! Have a nice day! — *Arzimaydi! Kuningiz xayrli o‘tsin!*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen uchta savolga inglizcha javob berding. Yoqimli ishtaha! Zo‘r buyurtma berding.  

**Struggling child**

> *Tutor (uz):* Kafedamiz! Men sotuvchiman, sen buyurtma berasan.  
> **Tutor:** Hi! What would you like? — *Salom! Nima olasiz?*  
> **Child:** “give me sandwich”  
> **Tutor:** Sure! Next time say: Can I have it, please? — *Albatta! Odobli so‘rash: ken ay hev…, pliz?*  
> **Tutor:** Anything to drink? — *Ichishga nima?*  
> **Child:** *(silence)*  
> *Tutor (uz):* Eshitmadim. Ichimlik nomini va pliz ayt: jus, pliz.  
> **Tutor:** Anything to drink? — *Ichishga nima?*  
> *On screen:* [Juice, please.] [Water, please.] [No, thank you.]  
> **Child:** “water”  
> **Tutor:** Great choice! — *Zo‘r tanlov!*  
> **Tutor:** Here you are. Three dollars, please. — *Marhamat. Uch dollar, iltimos.*  
> **Child:** “sank you”  
> **Tutor:** You're welcome! Th-thank you. — *Arzimaydi! Th tovushi: senk yu.*  
> *Tutor (uz):* Yaxshi urinding! Bu suhbatni keyinroq yana bir marta qilamiz. Yoqimli ishtaha! Zo‘r buyurtma berding.  
> *Recap — practise:* Bitta narsani mashq qil: «Can I have a sandwich, please?»  

**Off-topic child**

> *Tutor (uz):* Kafedamiz! Men sotuvchiman, sen buyurtma berasan.  
> **Tutor:** Hi! What would you like? — *Salom! Nima olasiz?*  
> **Child:** “How old are you?”  
> **Tutor:** I am twenty! What would you like? — *Men yigirma yoshdaman! Nima olasan?* `llm`  
> **Tutor:** Hi! What would you like? — *Salom! Nima olasiz?* `llm`  
> **Child:** “An apple, please”  
> **Tutor:** Sure, an apple for you! — *Albatta, marhamat!*  
> **Tutor:** Anything to drink? — *Ichishga nima?*  
> **Child:** “tea please”  
> **Tutor:** Great choice! — *Zo‘r tanlov!*  
> **Tutor:** Here you are. Three dollars, please. — *Marhamat. Uch dollar, iltimos.*  
> **Child:** “thank you”  
> **Tutor:** You're welcome! Have a nice day! — *Arzimaydi! Kuningiz xayrli o‘tsin!*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen uchta savolga inglizcha javob berding. Yoqimli ishtaha! Zo‘r buyurtma berding.  

### smallTalk — Ob-havo va dam olish kunlari haqida qisqa suhbat.

**Happy path**

> *Tutor (uz):* Dushanba, maktabda do‘stingni uchratding. Dam olish kunlari haqida gaplashamiz!  
> **Tutor:** Hi! It's cold today, right? — *Salom! Bugun sovuq-a?*  
> **Child:** “Yes, it is cold”  
> **Tutor:** Yes! I like sunny days more. — *Ha! Menga quyoshli kunlar ko‘proq yoqadi.*  
> **Tutor:** How was your weekend? — *Dam olish kunlaring qanday o‘tdi?*  
> **Child:** “It was fun”  
> **Tutor:** Nice, it was fun! — *Zo‘r, yaxshi o‘tibdi!*  
> **Tutor:** What did you do? — *Nima qilding?*  
> **Child:** “I played football”  
> **Tutor:** Cool! I watched a film. — *Zo‘r! Men film ko‘rdim.*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen uchta savolga inglizcha javob berding. Zo‘r gaplashding! Ko‘rishguncha.  

**Struggling child**

> *Tutor (uz):* Dushanba, maktabda do‘stingni uchratding. Dam olish kunlari haqida gaplashamiz!  
> **Tutor:** Hi! It's cold today, right? — *Salom! Bugun sovuq-a?*  
> **Child:** *(silence)*  
> *Tutor (uz):* Eshitmadim. Yes yoki nou de, xohlasang qo‘sh: its kould.  
> **Tutor:** Hi! It's cold today, right? — *Salom! Bugun sovuq-a?*  
> *On screen:* [Yes, it is cold.] [No, it's sunny.]  
> **Child:** “yes”  
> **Tutor:** Yes! I like sunny days more. — *Ha! Menga quyoshli kunlar ko‘proq yoqadi.*  
> **Tutor:** How was your weekend? — *Dam olish kunlaring qanday o‘tdi?*  
> **Child:** “it is good”  
> **Tutor:** Oh, it was good! Was — for the past. — *Ha, yaxshi o‘tdi! O‘tgan zamon — uoz.*  
> **Tutor:** What did you do? — *Nima qilding?*  
> **Child:** “I play football”  
> **Tutor:** Oh, you played play football! Fun. — *Ha, o‘ynading! O‘tgan zamonda pleyd.*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen uchta savolga inglizcha javob berding. Zo‘r gaplashding! Ko‘rishguncha.  
> *Recap — practise:* Bitta narsani mashq qil: «It was good.»  

**Off-topic child**

> *Tutor (uz):* Dushanba, maktabda do‘stingni uchratding. Dam olish kunlari haqida gaplashamiz!  
> **Tutor:** Hi! It's cold today, right? — *Salom! Bugun sovuq-a?*  
> **Child:** “I like my cat very much”  
> **Tutor:** Cats are cute! And the weather: is it cold today? — *Mushuklar yoqimli! Ob-havo-chi: bugun sovuqmi?* `llm`  
> **Tutor:** Hi! It's cold today, right? — *Salom! Bugun sovuq-a?* `llm`  
> **Child:** “yes”  
> **Tutor:** Yes! I like sunny days more. — *Ha! Menga quyoshli kunlar ko‘proq yoqadi.*  
> **Tutor:** How was your weekend? — *Dam olish kunlaring qanday o‘tdi?*  
> **Child:** “It was great”  
> **Tutor:** Nice, it was great! — *Zo‘r, yaxshi o‘tibdi!*  
> **Tutor:** What did you do? — *Nima qilding?*  
> **Child:** “I watched TV”  
> **Tutor:** Cool! I watched a film. — *Zo‘r! Men film ko‘rdim.*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen uchta savolga inglizcha javob berding. Zo‘r gaplashding! Ko‘rishguncha.  

## In-lesson conversations — happy path

### en-alphabet — Bola ismini aytadi va uni ingliz harflari nomi bilan harflaydi.

> *Tutor (uz):* Mashqni tugatding, endi men bilan inglizcha gaplash! Men ismingni so‘rayman, sen esa uni harflab berasan.  
> **Tutor:** What is your name? — *Isming nima?*  
> **Child:** “My name is Aziz”  
> **Tutor:** Nice to meet you, Aziz! — *Tanishganimdan xursandman, Aziz!*  
> **Tutor:** How do you spell it? — *Uni qanday harflaysan?*  
> **Child:** “ey zed ay zed”  
> **Tutor:** A-Z-I-Z! Great spelling! — *Ajoyib harflading!*  
> **Tutor:** And your friend? Spell the name, please. — *Do‘stingning ismi-chi? Harflab ber.*  
> **Child:** “el ou el ey”  
> **Tutor:** Super! You know the letters! — *Zo‘r! Sen harflarni bilasan!*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen uchta savolga inglizcha javob berding. Endi bugungi darsni yakunlaymiz.  

### en-pronouns — Bola oila a’zolari haqida he, she, we bilan gapiradi.

> *Tutor (uz):* Uchala savolni ham yechding, endi oilang haqida inglizcha gaplashamiz. Men ular haqida so‘rayman, sen javob berasan!  
> **Tutor:** Tell me about your mum. Is she kind? — *Onang haqida ayt. U mehribonmi?*  
> **Child:** “yes she is kind”  
> **Tutor:** Yes, she is kind! Nice. — *Ha, u mehribon! Zo‘r.*  
> **Tutor:** And your dad? Is he tall? — *Dadang-chi? U baland bo‘yimi?*  
> **Child:** “he is tall”  
> **Tutor:** Cool, he is tall! — *Zo‘r, u baland!*  
> **Tutor:** You and your friends: are you pupils? — *Sen va do‘stlaring o‘quvchimisizlar?*  
> **Child:** “we are pupils”  
> **Tutor:** Yes, we are pupils! Me too. — *Ha, biz o‘quvchimiz! Men ham.*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen uchta savolga inglizcha javob berding. Endi bugungi darsni yakunlaymiz.  

### en-to-be — Bola o‘zi va oilasi haqida am, is, are bilan javob beradi.

> *Tutor (uz):* Savollarni yechib bo‘lding, endi men bilan inglizcha tanish! Men so‘rayman, sen javob berasan.  
> **Tutor:** I am {tutor}. Who are you? — *Men {tutor}man. Sen kimsan?*  
> **Child:** “I am Aziz”  
> **Tutor:** Hi, Aziz! Nice to meet you. — *Salom, Aziz! Tanishganimdan xursandman.*  
> **Tutor:** Are you a pupil? — *Sen o‘quvchimisan?*  
> **Child:** “yes I am”  
> **Tutor:** Great! I am a teacher. — *Zo‘r! Men esa o‘qituvchiman.*  
> **Tutor:** How old are you? — *Necha yoshdasan?*  
> **Child:** “I am twelve”  
> **Tutor:** Twelve? Cool! — *Shuncha yoshdamisan? Zo‘r!*  
> **Tutor:** Is your mum a teacher? — *Onang o‘qituvchimi?*  
> **Child:** “yes she is”  
> **Tutor:** Thank you! Now I know your family. — *Rahmat! Endi oilangni bilaman.*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen to‘rtta savolga inglizcha javob berding. Endi bugungi darsni yakunlaymiz.  

### en-articles — Bola narsalarni a, an, the bilan aytadi.

> *Tutor (uz):* Mashqni tugatding! Endi sumkangda nima borligini inglizcha aytib ber.  
> **Tutor:** What is in your bag? — *Sumkangda nima bor?*  
> **Child:** “a pen and a book”  
> **Tutor:** A pen and a book! Cool. — *Zo‘r!*  
> **Tutor:** An apple or a banana? — *Olmami yoki bananmi?*  
> **Child:** “a apple”  
> **Tutor:** Oh, an apple! An before a, e, i, o, u. — *Ha, olma! Unli oldidan en.*  
> **Tutor:** Look up. What is in the sky? — *Tepaga qara. Osmonda nima bor?*  
> **Child:** “the sun”  
> **Tutor:** Yes! The sun is hot today. — *Ha! Bugun quyosh issiq.*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen uchta savolga inglizcha javob berding. Endi bugungi darsni yakunlaymiz.  
> *Recap — practise:* Bitta narsani mashq qil: «An apple.»  

### en-plurals — Bola son bilan ko‘plikdagi so‘zni aytadi: tu buks, sri kets.

> *Tutor (uz):* Uchala savolni ham yechding, endi sanab gaplashamiz! Men so‘rayman, sen esa ularni inglizcha sanab ber.  
> **Tutor:** How many books are in your bag? — *Sumkangda nechta kitob bor?*  
> **Child:** “three book”  
> **Tutor:** Oh, three books! Nice. — *Ha, bir nechta kitob! Oxirida s.*  
> **Tutor:** Do you have cats or dogs? — *Mushuk yoki iting bormi?*  
> **Child:** “I have a cat”  
> **Tutor:** Cool! I like animals too. — *Zo‘r! Men ham hayvonlarni yaxshi ko‘raman.*  
> **Tutor:** How many pupils are in your class? — *Sinfingda nechta o‘quvchi bor?*  
> **Child:** “twenty five”  
> **Tutor:** Twenty five pupils! A big class. — *Shuncha o‘quvchi! Katta sinf.*  
> *Tutor (uz):* Zo‘r suhbat bo‘ldi! Sen uchta savolga inglizcha javob berding. Endi bugungi darsni yakunlaymiz.  
> *Recap — practise:* Bitta narsani mashq qil: «Three books.»  
