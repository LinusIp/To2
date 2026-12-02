# Physics (first 5 of the fizika path) + English (first 5 of the ingliz path) lesson scripts, v4.1 format.
# Usage (from the repo root): python -I scripts/lessons/gen_subjects.py src/data/lessons
# It OVERWRITES the 10 fiz-*.json / en-*.json files. The JSON files are the source of truth: see README.md here.
import json, os, sys

OUT = sys.argv[1]
FS = {"s": 36, "m": 57, "l": 78}


def inline(v):
    if isinstance(v, dict):
        return "{ " + ", ".join(json.dumps(k) + ": " + inline(x) for k, x in v.items()) + " }"
    if isinstance(v, list):
        return "[" + ", ".join(inline(x) for x in v) + "]"
    return json.dumps(v, ensure_ascii=False)


def fmt(v, ind=0, key=None):
    pad = "  " * ind
    one = inline(v)
    if not isinstance(v, (dict, list)) or (ind >= 3 and len(pad) + len(one) <= 150) or (key in ("expect", "skills", "choices") and len(pad) + len(one) <= 150):
        return one
    if isinstance(v, dict):
        items = [f'{pad}  {json.dumps(k)}: {fmt(x, ind + 1, k)}' for k, x in v.items()]
        return "{\n" + ",\n".join(items) + "\n" + pad + "}"
    items = [pad + "  " + fmt(x, ind + 1) for x in v]
    return "[\n" + ",\n".join(items) + "\n" + pad + "]"


def w(id, x, y, text, size="m", color=None):
    c = {"op": "write", "id": id, "x": x, "y": y, "text": text, "size": size}
    if color:
        c["color"] = color
    return c


SIDE_X = 660


def side(id, y, text):
    return w(id, SIDE_X, y, text, "s", "yellow")


# real handwriting boxes (max over seeds 1/7/42, relative to x/y), measured by a vitest helper into measure.json
MEASURE_P = os.path.join(os.path.dirname(os.path.abspath(__file__)), "measure.json")
MEASURE = json.load(open(MEASURE_P, encoding="utf8")) if os.path.exists(MEASURE_P) else {}
MISSING = []


def box(text, size):
    m = MEASURE.get(size + "|" + text)
    if m:
        return m
    MISSING.append((size, text))
    per = {"s": 21, "m": 35, "l": 48}[size]
    return [5, -1, 5 + len(text) * per, {"s": 30, "m": 48, "l": 66}[size]]


def answer(x, y, text, size="m"):
    """the answer in yellow, a yellow ring around its real strokes and a tick right of the ring"""
    x1, y1, x2, y2 = box(text, size)
    cx, cy = x + (x1 + x2) / 2, y + (y1 + y2) / 2
    a, b = (x2 - x1) / 2, (y2 - y1) / 2
    B = b + 18
    A = a / (1.08 - (b / B) ** 2) ** 0.5 + 6
    rx, ry = round(cx - A), round(cy - B)
    return [
        w("ans", x, y, text, size, "yellow"),
        {"op": "ellipse", "id": "ring", "x": rx, "y": ry, "w": round(2 * A), "h": round(2 * B), "color": "yellow"},
        {"op": "tick", "id": "ok", "x": round(cx + A + 8), "y": round(cy - 12)},
    ]


DIV = {"op": "divider", "id": "div", "x": 640}
WIPE = {"op": "erase", "target": "all"}


def E(*pairs):
    return [{"word": a, "say": b} for a, b in pairs]


def say(id, text, chalk=None, emotion="neutral", gesture="point", look="board", english=None):
    s = {"kind": "say", "id": id, "text": text, "emotion": emotion, "gesture": gesture, "look": look}
    if chalk:
        s["chalk"] = chalk
    if english:
        s["english"] = english
    return s


def hello(id, text, english=None):
    return say(id, text, None, "happy", "wave", "learner", english)


def bye(id, text):
    return say(id, text, None, "excited", "celebrate", "learner")


def write(id, chalk, text=None, english=None):
    s = {"kind": "write", "id": id}
    if text:
        s["text"] = text
    s["chalk"] = chalk
    if english:
        s["english"] = english
    return s


def ask(id, text, answer, choices, hints, right, wrong, distractors, skills, kind="choice", prompt=None, mode=None, english=None):
    e = {"kind": kind, "answer": answer}
    if choices:
        e["choices"] = choices
    if prompt:
        e["prompt"] = prompt
    s = {"kind": "ask", "id": id, "text": text, "expect": e, "answerMode": mode or ("choice" if choices else "type"), "skills": skills,
         "hints": hints, "right": right, "wrong": wrong,
         "distractors": [{"answer": a, "misconception": m, "feedback": f} for a, m, f in distractors]}
    if english:
        s["english"] = english
    return s


LESSONS = {}

# ── FIZIKA ─────────────────────────────────────────────────────────────────

LESSONS["fiz-masofa-vaqt"] = {
    "id": "path-fiz-masofa-vaqt", "skillId": "fiz-masofa-vaqt", "title": "Masofa va vaqt", "skills": ["fiz-masofa-vaqt"],
    "steps": [
        hello("mv-hello", "Salom, men {tutor}! Bugun fizikadan masofa va vaqtni o‘rganamiz."),
        write("mv-dist", [w("s", 40, 30, "s — masofa"), DIV],
              "Masofa, bu jism bosib o‘tgan yo‘lning uzunligi. Uni es harfi bilan belgilaymiz."),
        say("mv-units", "Masofani metr va kilometrda o‘lchaymiz. Bir kilometrda ming metr bor.",
            [side("u1", 40, "1 km = 1000 m")]),
        ask("mv-ask-m", "Uydan maktabgacha ikki kilometr. Bu necha metr?", "2000 m", ["200 m", "2000 m", "2 m"],
            ["Bir kilometrda ming metr bor, demak ikkini mingga ko‘paytiramiz.", "Ikki karra ming, ikki ming."],
            "To‘g‘ri, ikki ming metr!", "Deyarli! Bir kilometrda necha metr borligini esla.",
            [("200 m", "km-m-factor-100", "Ikki yuz metr chiqdi, chunki yuzga ko‘paytirding. Bir kilometrda yuz emas, ming metr bor."),
             ("2 m", "distance-unit-not-converted", "Ikki metr, bu bir qadam xolos. Kilometrni metrga o‘tkazish uchun mingga ko‘paytiramiz.")],
            ["fiz-masofa-vaqt"], prompt="2 km = ? m"),
        write("mv-time", [side("u2", 92, "2 km = 2000 m"), w("t", 40, 105, "t — vaqt"), side("u3", 144, "1 soat = 60 min")],
              "Vaqtni te harfi bilan belgilaymiz. Bir soatda oltmish daqiqa bor."),
        ask("mv-ask-min", "Kino ikki soat davom etdi. Bu necha daqiqa?", "120 daqiqa", ["120 daqiqa", "200 daqiqa", "62 daqiqa"],
            ["Bir soatda oltmish daqiqa, ikki soatda esa ikki marta oltmish.", "Oltmish qo‘shuv oltmish, bir yuz yigirma."],
            "Barakalla, bir yuz yigirma daqiqa!", "Hechqisi yo‘q! Bir soatda necha daqiqa borligini esla.",
            [("200 daqiqa", "hour-as-100-minutes", "Ikki yuz chiqdi, chunki bir soatni yuz daqiqa deb olding. Bir soatda esa oltmish daqiqa bor."),
             ("62 daqiqa", "add-unit-factor", "Oltmish va ikki qo‘shilib qoldi. Soatni daqiqaga o‘tkazish uchun oltmishga ko‘paytiramiz.")],
            ["fiz-masofa-vaqt"], prompt="2 soat = ? daqiqa"),
        write("mv-bike", [w("r1", 40, 195, "1 soat: 12 km"), w("r2", 40, 270, "3 soat: ?")],
              "Velosipedchi har soatda o‘n ikki kilometr yuradi. U uch soat yurdi."),
        ask("mv-ask-36", "Har soatda yo‘lga o‘n ikki kilometr qo‘shiladi. Uch soatda qancha yo‘l bosadi?", "36 km", ["15 km", "36 km", "4 km"],
            ["Soat va kilometrni qo‘shmaymiz: har soatdagi yo‘lni soatlar soniga ko‘paytiramiz.", "O‘n ikki karra uch: o‘n ikki, yigirma to‘rt, o‘ttiz olti."],
            "Zo‘r, o‘ttiz olti kilometr!", "Deyarli! Har soatda o‘n ikki kilometr, soatlar esa uchta.",
            [("15 km", "add-speed-and-time", "O‘n besh chiqdi, chunki o‘n ikki va uch qo‘shildi. Kilometrga soatni qo‘shib bo‘lmaydi, ko‘paytiramiz."),
             ("4 km", "divide-instead-of-multiply-distance", "To‘rt kilometr chiqdi, chunki bo‘linib qoldi. Uch soatda bir soatdagidan ko‘p yuriladi, demak ko‘paytiramiz.")],
            ["fiz-masofa-vaqt"], prompt="3 soat: ? km"),
        write("mv-answer", [w("r2", 40, 270, "3 soat:"), side("c1", 196, "12 · 3 = 36"), *answer(290, 270, "36 km")],
              "Javob: o‘ttiz olti kilometr."),
        say("mv-rule", "Demak, masofani topish uchun har soatdagi yo‘lni vaqtga ko‘paytiramiz.", [w("rule", 40, 375, "s = 12 km · 3 = 36 km", "s", "green")]),
        write("mv-try", [w("try", 40, 440, "5 km · 4 = ?", "s")],
              "Endi o‘zing: piyoda har soatda besh kilometr yuradi, u to‘rt soat yurdi."),
        ask("mv-ask-20", "Piyoda to‘rt soatda necha kilometr yuradi?", "20", None,
            ["Har soatdagi yo‘lni soatlar soniga ko‘paytir.", "Besh karra to‘rt."],
            "To‘g‘ri, yigirma kilometr!", "Hechqisi yo‘q! Besh kilometrni to‘rt marta qo‘sh.",
            [("9", "add-speed-and-time", "To‘qqiz chiqdi, chunki besh va to‘rt qo‘shildi. Har soatdagi yo‘lni soatlar soniga ko‘paytiramiz.")],
            ["fiz-masofa-vaqt"], kind="number", prompt="s = ? km"),
        write("mv-done", [w("try", 40, 440, "5 km · 4 = 20 km", "s", "green")]),
        bye("mv-bye", "Sen masofa va vaqtni o‘rganding! Keyingi darsda tezlik bilan tanishamiz."),
    ],
}

LESSONS["fiz-tezlik"] = {
    "id": "path-fiz-tezlik", "skillId": "fiz-tezlik", "title": "Tezlik", "skills": ["fiz-tezlik", "fiz-masofa-vaqt"],
    "steps": [
        hello("tz-hello", "Salom, men {tutor}! Bugun tezlikni o‘rganamiz: kim tezroq yuradi?"),
        write("tz-what", [w("v", 40, 30, "v — tezlik"), DIV],
              "Tezlik, bu bir soatda yoki bir sekundda bosib o‘tilgan yo‘l. Uni ve harfi bilan belgilaymiz."),
        write("tz-car", [w("s", 40, 105, "s = 120 km"), w("t", 40, 180, "t = 2 soat")],
              "Mashina ikki soatda bir yuz yigirma kilometr yurdi."),
        say("tz-rule", "Tezlikni topish uchun yo‘lni vaqtga bo‘lamiz.", [w("f", 40, 255, "v = s : t")]),
        ask("tz-ask-60", "Bir yuz yigirma kilometrni ikki soatga bo‘lamiz. Mashinaning tezligi qancha?", "60 km/soat",
            ["240 km/soat", "60 km/soat", "122 km/soat"],
            ["Yo‘lni vaqtga ko‘paytirmaymiz, bo‘lamiz.", "Bir yuz yigirmani ikkiga bo‘l."],
            "To‘g‘ri, soatiga oltmish kilometr!", "Deyarli! Yo‘lni vaqtga bo‘lib ko‘r.",
            [("240 km/soat", "multiply-instead-of-divide-speed", "Ikki yuz qirq chiqdi, chunki ko‘paytirding. Tezlik uchun yo‘lni vaqtga bo‘lamiz."),
             ("122 km/soat", "add-distance-and-time", "Bir yuz yigirma ikki chiqdi, chunki kilometr va soat qo‘shildi. Ularni qo‘shib bo‘lmaydi, bo‘lamiz.")],
            ["fiz-tezlik"], prompt="v = ? km/soat"),
        write("tz-answer", [w("calc", 40, 330, "v = 120 : 2 ="), *answer(50, 410, "60 km/soat")], "Javob: soatiga oltmish kilometr."),
        say("tz-units", "Tezlik soatiga kilometrda o‘lchanadi. Sekundiga metrda ham o‘lchash mumkin.",
            [side("u1", 40, "km/soat"), side("u2", 92, "m/s")]),
        write("tz-run", [WIPE, DIV, w("s2", 40, 30, "s = 50 m"), w("t2", 40, 105, "t = 10 s"), side("u3", 40, "v = s : t")],
              "Endi yugurgan bola: u o‘n sekundda ellik metr yugurdi."),
        ask("tz-ask-5", "Bolaning tezligi qancha?", "5 m/s", ["5 m/s", "500 m/s", "0,2 m/s"],
            ["Formulani esla: yo‘l bo‘lingan vaqt.", "Ellikni o‘nga bo‘l."],
            "Barakalla, sekundiga besh metr!", "Hechqisi yo‘q! Yo‘lni vaqtga bo‘lib ko‘r.",
            [("500 m/s", "multiply-instead-of-divide-speed", "Besh yuz chiqdi, chunki ko‘paytirding. Tezlik uchun yo‘lni vaqtga bo‘lamiz."),
             ("0,2 m/s", "inverted-speed-formula", "Nol butun o‘ndan ikki chiqdi, chunki vaqtni yo‘lga bo‘lding. Aksincha, yo‘lni vaqtga bo‘lamiz.")],
            ["fiz-tezlik"], prompt="v = ? m/s"),
        write("tz-run-done", [w("calc2", 40, 180, "v = 50 : 10 = 5 m/s", "m", "green")]),
        write("tz-try", [w("try", 40, 270, "45 km : 3 soat = ?", "s")],
              "Endi o‘zing: velosipedchi uch soatda qirq besh kilometr yurdi."),
        ask("tz-ask-15", "Velosipedchining tezligi soatiga necha kilometr?", "15", None,
            ["Qirq beshni uchga bo‘l.", "Uch karra o‘n besh, qirq besh."],
            "Zo‘r, soatiga o‘n besh kilometr!", "Hechqisi yo‘q! Yo‘lni vaqtga bo‘l.",
            [("135", "multiply-instead-of-divide-speed", "Bir yuz o‘ttiz besh chiqdi, chunki ko‘paytirding. Yo‘lni vaqtga bo‘lamiz."),
             ("48", "add-distance-and-time", "Qirq sakkiz chiqdi, chunki kilometr va soat qo‘shildi. Yo‘lni vaqtga bo‘lamiz.")],
            ["fiz-tezlik"], kind="number", prompt="v = ? km/soat"),
        write("tz-done", [w("try", 40, 270, "45 km : 3 soat = 15 km/soat", "s", "green")]),
        bye("tz-bye", "Endi sen tezlikni topa olasan: yo‘l bo‘lingan vaqt! Keyingi darsda o‘rtacha tezlikni o‘rganamiz."),
    ],
}

LESSONS["fiz-ortacha-tezlik"] = {
    "id": "path-fiz-ortacha-tezlik", "skillId": "fiz-ortacha-tezlik", "title": "O‘rtacha tezlik", "skills": ["fiz-ortacha-tezlik", "fiz-tezlik"],
    "steps": [
        hello("ot-hello", "Salom, men {tutor}! Bugun o‘rtacha tezlikni o‘rganamiz."),
        write("ot-bus", [w("r1", 40, 30, "1-soat: 50 km"), w("r2", 40, 105, "2-soat: 70 km"), DIV],
              "Avtobus birinchi soatda ellik, ikkinchi soatda yetmish kilometr yurdi."),
        say("ot-idea", "Tezlik yo‘lda o‘zgarib turdi. Shunda o‘rtacha tezlikni topamiz: butun yo‘l bo‘lingan butun vaqt.",
            [w("f", 40, 180, "v = s : t")]),
        ask("ot-ask-s", "Avval butun yo‘lni topamiz. Avtobus jami necha kilometr yurdi?", "120 km", ["120 km", "20 km", "70 km"],
            ["Ikkala soatdagi yo‘lni qo‘shamiz.", "Ellik qo‘shuv yetmish."],
            "To‘g‘ri, bir yuz yigirma kilometr!", "Deyarli! Ikkala soatdagi yo‘lni qo‘sh.",
            [("20 km", "subtract-segments", "Yigirma chiqdi, chunki ayirding. Butun yo‘l uchun ikkala bo‘lakni qo‘shamiz."),
             ("70 km", "last-segment-only", "Yetmish, bu faqat ikkinchi soatdagi yo‘l. Birinchi soatdagi ellik kilometrni ham qo‘shamiz.")],
            ["fiz-ortacha-tezlik"], prompt="s = ? km"),
        write("ot-total", [side("c1", 40, "50 + 70 = 120"), side("c2", 92, "1 + 1 = 2 soat")],
              "Butun yo‘l bir yuz yigirma kilometr, butun vaqt ikki soat."),
        ask("ot-ask-v", "Endi butun yo‘lni butun vaqtga bo‘l. O‘rtacha tezlik qancha?", "60 km/soat",
            ["60 km/soat", "120 km/soat", "240 km/soat"],
            ["Bir yuz yigirmani ikkiga bo‘lamiz.", "Ikki karra oltmish, bir yuz yigirma."],
            "Barakalla, soatiga oltmish kilometr!", "Hechqisi yo‘q! Butun yo‘lni butun vaqtga bo‘l.",
            [("120 km/soat", "total-distance-as-speed", "Bir yuz yigirma, bu butun yo‘l. Tezlik uchun uni vaqtga ham bo‘lamiz."),
             ("240 km/soat", "multiply-instead-of-divide-speed", "Ikki yuz qirq chiqdi, chunki ko‘paytirding. Yo‘lni vaqtga bo‘lamiz.")],
            ["fiz-ortacha-tezlik", "fiz-tezlik"], prompt="v = ? km/soat"),
        write("ot-answer", [w("calc", 40, 255, "v = 120 : 2 ="), *answer(80, 335, "60 km/soat")], "Javob: soatiga oltmish kilometr."),
        write("ot-hard", [WIPE, DIV, w("r1", 40, 30, "2 soat: 120 km"), w("r2", 40, 105, "1 soat: 30 km"),
                          side("c1", 40, "120 : 2 = 60"), side("c2", 92, "30 : 1 = 30")],
              "Endi qiyinroq: mashina ikki soatda bir yuz yigirma kilometr, keyin bir soatda o‘ttiz kilometr yurdi."),
        write("ot-trap", [w("wrong", 40, 190, "v = (60 + 30) : 2 = 45", "s")],
              "Tezliklar oltmish va o‘ttiz. Ularning o‘rtachasini olsam, qirq besh chiqadi."),
        write("ot-fix", [{"op": "strike", "id": "x-wrong", "target": "wrong", "color": "orange"},
                         side("c3", 144, "120 + 30 = 150"), side("c4", 196, "2 + 1 = 3 soat")],
              "To‘xta, tekshiramiz! Vaqtlar har xil, shuning uchun butun yo‘lni butun vaqtga bo‘lamiz."),
        ask("ot-ask-50", "Bir yuz ellik kilometrni uch soatga bo‘lamiz. O‘rtacha tezlik qancha?", "50 km/soat",
            ["45 km/soat", "50 km/soat", "75 km/soat"],
            ["Tezliklarning o‘rtachasini olmaymiz: butun yo‘lni butun vaqtga bo‘lamiz.", "Bir yuz ellikni uchga bo‘l."],
            "Zo‘r, soatiga ellik kilometr!", "Deyarli! Butun yo‘lni butun vaqtga bo‘l.",
            [("45 km/soat", "average-of-speeds", "Qirq besh, bu ikki tezlikning oddiy o‘rtachasi. Mashina tez yurib ikki soat, sekin yurib bir soat yurdi, shuning uchun butun yo‘lni butun vaqtga bo‘lamiz."),
             ("75 km/soat", "count-segments-as-time", "Yetmish besh chiqdi, chunki ikkiga bo‘lding. Yo‘l ikki bo‘lak, lekin vaqt uch soat.")],
            ["fiz-ortacha-tezlik"], prompt="v = ? km/soat"),
        write("ot-done", [w("calc2", 40, 265, "v = 150 : 3 = 50 km/soat", "s", "green")]),
        bye("ot-bye", "O‘rtacha tezlik, bu butun yo‘l bo‘lingan butun vaqt. Tezliklarning oddiy o‘rtachasini olma!"),
    ],
}

LESSONS["fiz-massa"] = {
    "id": "path-fiz-massa", "skillId": "fiz-massa", "title": "Massa", "skills": ["fiz-massa"],
    "steps": [
        hello("ms-hello", "Salom, men {tutor}! Bugun massani o‘rganamiz."),
        write("ms-what", [w("m", 40, 30, "m — massa"), DIV, side("u1", 40, "1 kg = 1000 g")],
              "Massani em harfi bilan belgilaymiz va kilogrammda o‘lchaymiz."),
        say("ms-gram", "Bir kilogrammda ming gramm bor. Og‘ir yuk esa tonnada o‘lchanadi: bir tonnada ming kilogramm.",
            [side("u2", 92, "1 t = 1000 kg")]),
        ask("ms-ask-g", "Bozordan uch kilogramm olma oldik. Bu necha gramm?", "3000 g", ["300 g", "3000 g", "3 g"],
            ["Bir kilogrammda ming gramm, demak uchni mingga ko‘paytiramiz.", "Uch karra ming, uch ming."],
            "To‘g‘ri, uch ming gramm!", "Deyarli! Bir kilogrammda necha gramm borligini esla.",
            [("300 g", "kg-g-factor-100", "Uch yuz chiqdi, chunki yuzga ko‘paytirding. Bir kilogrammda yuz emas, ming gramm bor."),
             ("3 g", "mass-unit-not-converted", "Uch gramm, bu bir chimdim tuz xolos. Kilogrammni grammga o‘tkazish uchun mingga ko‘paytiramiz.")],
            ["fiz-massa"], prompt="3 kg = ? g"),
        write("ms-mix", [w("q", 40, 105, "2 kg + 500 g = ?")], "Endi qo‘shamiz: ikki kilogramm guruch va besh yuz gramm tuz."),
        say("ms-same", "Avval birliklarni bir xil qilamiz. Ikki kilogramm, bu ikki ming gramm.", [side("c1", 144, "2 kg = 2000 g")]),
        ask("ms-ask-2500", "Guruch va tuz birga necha gramm?", "2500 g", ["2500 g", "502 g", "700 g"],
            ["Ikki kilogrammni avval grammga o‘tkaz, keyin qo‘sh.", "Ikki ming qo‘shuv besh yuz."],
            "Barakalla, ikki ming besh yuz gramm!", "Hechqisi yo‘q! Avval kilogrammni grammga o‘tkaz.",
            [("502 g", "add-without-converting", "Besh yuz ikki chiqdi, chunki kilogramm va gramm o‘tkazilmay qo‘shildi. Avval ikki kilogrammni ikki ming grammga aylantiramiz."),
             ("700 g", "kg-g-factor-100", "Yetti yuz chiqdi, chunki ikki kilogrammni ikki yuz gramm deb olding. Bir kilogrammda ming gramm bor.")],
            ["fiz-massa"], prompt="2000 g + 500 g = ? g"),
        write("ms-answer", [w("calc", 40, 180, "2000 g + 500 g ="), *answer(80, 260, "2500 g")], "Javob: ikki ming besh yuz gramm."),
        say("ms-inert", "Massa yana nimani bildiradi? Massasi katta jismni joyidan siljitish qiyinroq.",
            [w("in", 40, 380, "m katta: siljitish qiyin", "s"), w("cart", 40, 440, "bo‘sh yoki yukli?", "s")]),
        ask("ms-ask-cart", "Bo‘sh aravacha va yukli aravacha. Qaysi birini joyidan siljitish qiyinroq?", "yukli", ["bo‘sh", "yukli", "bir xil"],
            ["Massasi kattaroq aravachani o‘yla.", "Yukli aravachaning massasi kattaroq."],
            "To‘g‘ri, yuklisini! Uning massasi katta.", "Deyarli! Qaysi birining massasi kattaroq?",
            [("bo‘sh", "lighter-is-harder-to-move", "Bo‘sh aravacha yengil, uni siljitish oson. Massasi katta jismni siljitish qiyinroq."),
             ("bir xil", "mass-no-inertia", "Ular bir xil emas. Massa qancha katta bo‘lsa, jismni siljitish shuncha qiyin.")],
            ["fiz-massa"]),
        write("ms-cart-done", [w("cart", 40, 440, "yukli: siljitish qiyin", "s", "green")]),
        bye("ms-bye", "Sen massani o‘rganding: gramm, kilogramm va tonna. Keyingi darsda kuch bilan tanishamiz."),
    ],
}

LESSONS["fiz-kuch"] = {
    "id": "path-fiz-kuch", "skillId": "fiz-kuch", "title": "Kuch", "skills": ["fiz-kuch", "fiz-massa"],
    "steps": [
        hello("k-hello", "Salom, men {tutor}! Bugun kuchni o‘rganamiz."),
        write("k-what", [w("F", 40, 30, "F — kuch"), DIV], "Kuch, bu jismni itarish yoki tortish. Uni ef harfi bilan belgilaymiz."),
        say("k-unit", "Kuchni nyutonda o‘lchaymiz, qisqacha katta en harfi. Kuchni o‘lchaydigan asbob dinamometr deyiladi.",
            [side("u1", 40, "N — nyuton")]),
        ask("k-ask-unit", "Kuch qaysi birlikda o‘lchanadi?", "N", ["N", "kg", "m/s"],
            ["Kilogramm massa birligi, kuch birligi esa boshqa.", "Kuch birligi olim Nyuton nomi bilan atalgan."],
            "To‘g‘ri, nyutonda!", "Deyarli! Kuch birligi bir olimning nomi bilan atalgan.",
            [("kg", "force-in-kg", "Kilogramm, bu massa birligi. Kuch esa nyutonda o‘lchanadi."),
             ("m/s", "force-as-speed", "Sekundiga metr, bu tezlik birligi. Kuch esa nyutonda o‘lchanadi.")],
            ["fiz-kuch"]),
        say("k-gravity", "Yer hamma jismni o‘ziga tortadi, bu og‘irlik kuchi. Uni topish uchun massani ge soniga ko‘paytiramiz: har bir kilogrammga taxminan o‘n nyuton.",
            [w("f", 40, 105, "F = m · g"), side("u2", 92, "g ≈ 10 N/kg")]),
        write("k-melon", [w("m", 40, 180, "m = 5 kg")], "Massasi besh kilogramm bo‘lgan tarvuzni olaylik."),
        ask("k-ask-50", "Tarvuzning og‘irlik kuchi qancha?", "50 N", ["5 N", "50 N", "15 N"],
            ["Massani o‘nga ko‘paytiramiz.", "Besh karra o‘n, ellik."],
            "Barakalla, ellik nyuton!", "Deyarli! Massani o‘nga ko‘paytir.",
            [("5 N", "mass-equals-weight", "Besh, bu tarvuzning kilogrammdagi massasi. Og‘irlik kuchi uchun uni o‘nga ko‘paytiramiz."),
             ("15 N", "add-mass-and-g", "O‘n besh chiqdi, chunki besh va o‘n qo‘shildi. Massaga o‘nni qo‘shmaymiz, ko‘paytiramiz.")],
            ["fiz-kuch", "fiz-massa"], prompt="F = ? N"),
        write("k-answer", [w("calc", 40, 255, "F = 5 kg · 10 N/kg =", "s"), *answer(80, 320, "50 N")], "Javob: ellik nyuton."),
        write("k-try", [w("try", 40, 430, "m = 12 kg, F = ?", "s")], "Endi o‘zing: massasi o‘n ikki kilogramm bo‘lgan sumka."),
        ask("k-ask-120", "Sumkaning og‘irlik kuchi necha nyuton?", "120", None,
            ["Massani o‘nga ko‘paytir.", "O‘n ikki karra o‘n."],
            "Zo‘r, bir yuz yigirma nyuton!", "Hechqisi yo‘q! Har bir kilogrammga o‘n nyuton.",
            [("12", "mass-equals-weight", "O‘n ikki, bu sumkaning massasi. Og‘irlik kuchi uchun uni o‘nga ko‘paytiramiz."),
             ("22", "add-mass-and-g", "Yigirma ikki chiqdi, chunki o‘n ikki va o‘n qo‘shildi. Massani o‘nga ko‘paytiramiz.")],
            ["fiz-kuch"], kind="number", prompt="F = ? N"),
        write("k-done", [w("try", 40, 430, "F = 12 · 10 = 120 N", "s", "green")]),
        bye("k-bye", "Kuch nyutonda o‘lchanadi. Og‘irlik kuchini topish uchun massani o‘nga ko‘paytiramiz!"),
    ],
}

# ── INGLIZ TILI ────────────────────────────────────────────────────────────

LESSONS["en-alphabet"] = {
    "id": "path-en-alphabet", "skillId": "en-alphabet", "title": "Alifbo va harflar talaffuzi", "skills": ["en-alphabet"],
    "steps": [
        hello("ea-hello", "Salom, men {tutor}! Bugun ingliz alifbosini o‘rganamiz."),
        ask("ea-ask-26", "Ingliz alifbosida nechta harf bor? Taxmin qil!", "26", ["26", "29", "33"],
            ["O‘zbek alifbosidan kamroq: inglizchada o‘, g‘, sh va ch harflari yo‘q.", "Yigirma oltita."],
            "To‘g‘ri, yigirma olti harf!", "Deyarli! Ingliz alifbosi o‘zbek alifbosidan qisqaroq.",
            [("29", "uzbek-alphabet-count", "Yigirma to‘qqiz, bu o‘zbek lotin alifbosi. Ingliz alifbosida yigirma olti harf bor."),
             ("33", "russian-alphabet-count", "O‘ttiz uch, bu rus alifbosi. Ingliz alifbosida yigirma olti harf bor.")],
            ["en-alphabet"], kind="number"),
        write("ea-board", [w("r1", 40, 30, "A B C D E F G H I", "s"), w("r2", 40, 80, "J K L M N O P Q R", "s"),
                           w("r3", 40, 130, "S T U V W X Y Z", "s"), DIV, w("vow", 40, 200, "A E I O U", "m", "blue")],
              "Mana ular, yigirma olti harf. Unli harflarni ko‘k rangda yozdim."),
        say("ea-names1", "Harflarning nomi o‘zbekchadan farq qiladi. Birinchi harf ey deb o‘qiladi.",
            [side("n1", 40, "A — ey")], english=E(("A", "ey"))),
        say("ea-names2", "Beshinchi harf i deb o‘qiladi. To‘qqizinchisi esa ay.",
            [side("n2", 92, "E — i"), side("n3", 144, "I — ay")], english=E(("E", "i"), ("I", "ay"))),
        ask("ea-ask-a", "Men ey deyman. Bu qaysi harf?", "A", ["E", "A", "I"],
            ["Doskaga qara: ey, bu alifboning birinchi harfi.", "Ey deb o‘qiladigan harf alifboda birinchi turadi."],
            "To‘g‘ri, bu A harfi!", "Deyarli! Doskadagi harflar nomiga qara.",
            [("E", "a-e-name-swap", "E harfi ey emas, i deb o‘qiladi. Bizga birinchi harf kerak."),
             ("I", "a-i-name-swap", "Bu harf ay deb o‘qiladi. Bizga esa birinchi harf kerak.")],
            ["en-alphabet"], english=E(("A", "ey"), ("E", "i"), ("I", "ay"))),
        ask("ea-ask-i", "Endi men ay deyman. Qaysi harf?", "I", ["I", "A", "E"],
            ["Doskada ay deb o‘qiladigan harfni top.", "Bu harf o‘zbekcha i ga o‘xshaydi, lekin nomi ay."],
            "Barakalla, to‘g‘ri topding!", "Hechqisi yo‘q! Doskadagi nomlarga qara.",
            [("A", "a-i-name-swap", "Birinchi harfning nomi ey. Ay deb o‘qiladigani boshqa harf."),
             ("E", "e-i-name-swap", "Bu harfning nomi i, ay emas. Doskaga yana bir qara.")],
            ["en-alphabet"], english=E(("I", "ay"), ("A", "ey"), ("E", "i"))),
        write("ea-spell", [w("sp", 40, 300, "C-A-T")], "Endi harflardan so‘z yasaymiz."),
        ask("ea-ask-cat", "Si-ey-ti: bu qaysi so‘z?", "cat", ["cat", "kat", "set"],
            ["Birinchi harf si, u C harfi.", "Ikkinchi harf ey, u A harfi."],
            "To‘g‘ri, ket! Ya’ni mushuk.", "Deyarli! Doskadagi harflarni birma-bir o‘qi.",
            [("kat", "spell-by-uzbek-sound", "Bu so‘z o‘zbekcha eshitilganidek yozilmaydi. Birinchi harf si, u C harfi."),
             ("set", "a-e-name-swap", "Ikkinchi harf ey, u A harfi. Shuning uchun so‘z E bilan emas, A bilan yoziladi.")],
            ["en-alphabet"], english=E(("C-A-T", "si-ey-ti"), ("cat", "ket"), ("C", "si"), ("A", "ey"))),
        write("ea-answer", [side("tr", 196, "cat — mushuk"), *answer(270, 300, "cat")], "Javob: ket, ya’ni mushuk.", english=E(("cat", "ket"))),
        bye("ea-bye", "Sen ingliz alifbosi bilan tanishding! Harflarning nomini takrorlab yur."),
    ],
}

LESSONS["en-pronouns"] = {
    "id": "path-en-pronouns", "skillId": "en-pronouns", "title": "Kishilik olmoshlari", "skills": ["en-pronouns"],
    "steps": [
        hello("ep-hello", "Salom, men {tutor}! Bugun inglizcha olmoshlarni o‘rganamiz: men, sen, u, biz, ular."),
        write("ep-i", [w("i", 40, 30, "men — I"), DIV], "Men, bu ay. Ingliz tilida u doim katta harf bilan yoziladi.", english=E(("I", "ay"))),
        write("ep-you", [w("you", 40, 105, "sen, siz — you")], "Sen va siz, ikkalasi ham yu.", english=E(("you", "yu"))),
        say("ep-u", "O‘zbekchada u bitta so‘z, inglizchada esa uchta. Erkak yoki o‘g‘il bola haqida hi, ayol yoki qiz bola haqida shi.",
            [w("he", 40, 180, "u — he / she / it"), side("n1", 40, "he: erkak,"), w("n1b", 700, 92, "o‘g‘il bola", "s", "yellow"),
             side("n2", 144, "she: ayol,"), w("n2b", 700, 196, "qiz bola", "s", "yellow")],
            english=E(("he", "hi"), ("she", "shi"))),
        say("ep-it", "Narsa yoki hayvon haqida esa it deymiz, masalan, kitob yoki mushuk.",
            [side("n3", 248, "it: hayvon")], english=E(("it", "it"))),
        say("ep-it-note", "Diqqat: inglizcha it, bu o‘zbekcha it emas, bu olmosh!", emotion="encouraging", gesture="encourage",
            look="learner", english=E(("it", "it"))),
        ask("ep-ask-she", "Opam haqida gapiryapman: u o‘qituvchi. Inglizchada qaysi olmosh?", "she", ["he", "she", "it"],
            ["Opa, bu ayol kishi.", "Ayol yoki qiz bola uchun shi deymiz."],
            "To‘g‘ri, shi! Opa ayol kishi.", "Deyarli! Opa erkakmi yoki ayolmi?",
            [("he", "pronoun-no-gender", "Hi faqat erkak va o‘g‘il bolalar uchun. Ayol haqida shi deymiz."),
             ("it", "it-for-person", "It narsa va hayvonlar uchun. Odam haqida bunday demaymiz.")],
            ["en-pronouns"], english=E(("she", "shi"), ("he", "hi"), ("it", "it"))),
        write("ep-we", [w("we", 40, 255, "biz — we")], "Men va do‘stim birga, ya’ni biz, inglizchada ui.", english=E(("we", "ui"))),
        say("ep-they", "Ular esa zey. Ular, bu boshqa odamlar yoki narsalar.", [w("they", 40, 330, "ular — they")], english=E(("they", "zey"))),
        ask("ep-ask-we", "Men va akam futbol o‘ynaymiz. Inglizchada qaysi olmosh?", "we", ["they", "we", "you"],
            ["Gapiruvchining o‘zi ham bor: men va akam.", "Men ham bor bo‘lsam, ui deymiz."],
            "Barakalla, ui! Men va akam, ya’ni biz.", "Hechqisi yo‘q! Men ham shu guruhdaman, buni esla.",
            [("they", "we-they-swap", "Zey, bu ular, ya’ni boshqalar. Gapirayotgan odamning o‘zi ham guruhda bo‘lsa, ui deymiz."),
             ("you", "you-for-we", "Yu, bu sen yoki siz. Men va akam, bu ui.")],
            ["en-pronouns"], english=E(("we", "ui"), ("they", "zey"), ("you", "yu"))),
        write("ep-cat", [w("q", 40, 405, "cat — ?")], "Endi mushuk haqida o‘ylab ko‘r."),
        ask("ep-ask-it", "Mushuk haqida gapirganda qaysi olmosh kerak?", "it", ["it", "she", "they"],
            ["Mushuk odam emas, hayvon.", "Hayvon va narsalar uchun it deymiz."],
            "To‘g‘ri, it!", "Deyarli! Mushuk odam emas, hayvon.",
            [("she", "person-pronoun-for-animal", "Shi qiz bola uchun. Mushuk haqida odatda it deymiz."),
             ("they", "plural-for-singular", "Zey ko‘plik uchun, ya’ni ular. Mushuk esa bitta.")],
            ["en-pronouns"], english=E(("it", "it"), ("she", "shi"), ("they", "zey"))),
        write("ep-answer", [w("q", 40, 405, "cat —"), *answer(250, 405, "it")], "Javob: it.", english=E(("it", "it"))),
        bye("ep-bye", "Sen olmoshlarni o‘rganding! Doskadagi jadvalni yana bir o‘qib chiq."),
    ],
}

LESSONS["en-to-be"] = {
    "id": "path-en-to-be", "skillId": "en-to-be", "title": "To be: am / is / are", "skills": ["en-to-be", "en-pronouns"],
    "steps": [
        say("eb-hello", "Salom, men {tutor}! Bugun eng muhim fe’lni o‘rganamiz: tu bi.", [w("tobe", 40, 30, "to be"), DIV],
            "happy", "wave", "learner", english=E(("to be", "tu bi"))),
        write("eb-forms", [side("t1", 40, "to be — bo‘lmoq"), w("forms", 40, 105, "am / is / are")],
              "Hozirgi zamonda uning uchta shakli bor. Doskaga qara."),
        write("eb-am", [w("am", 40, 180, "I am"), side("t2", 92, "am — ...man")], "Ay, ya’ni men bilan faqat em keladi.",
              english=E(("I", "ay"), ("am", "em"))),
        write("eb-is", [w("is", 40, 255, "he / she / it is")], "Bitta odam yoki narsa haqida, ya’ni u haqida gapirsak, iz keladi.", english=E(("is", "iz"))),
        write("eb-are", [w("are", 40, 330, "we / you / they are")], "Biz, sen, siz va ular bilan esa ar.", english=E(("are", "ar"))),
        write("eb-q1", [w("q1", 40, 410, "She ___ a teacher.", "s")], "Endi gapni to‘ldiramiz: shi, bo‘sh joy, ticher.",
              english=E(("She", "shi"), ("teacher", "ticher"))),
        ask("eb-ask-is", "Shi bilan qaysi so‘z keladi?", "is", ["am", "is", "are"],
            ["Shi, bu u: bitta ayol.", "Shi, ya’ni u bilan iz keladi."],
            "To‘g‘ri, iz! U o‘qituvchi.", "Deyarli! Shi bitta odammi yoki ko‘pmi?",
            [("am", "am-with-other-pronouns", "Em faqat men, ya’ni ay bilan keladi."),
             ("are", "are-with-singular", "Ar biz, siz va ular bilan keladi. U esa bitta odam, u bilan iz.")],
            ["en-to-be"], prompt="She ___ a teacher.", english=E(("she", "shi"), ("is", "iz"), ("am", "em"), ("I", "ay"), ("are", "ar"))),
        write("eb-q1-done", [w("q1", 40, 410, "She", "m"), *answer(170, 410, "is"), w("q1b", 310, 410, "a teacher.", "s")],
              "Javob: iz. U o‘qituvchi.", english=E(("is", "iz"))),
        write("eb-q2", [WIPE, DIV, side("r1", 40, "I — am"), side("r2", 92, "he, she — is"), side("r3", 144, "we, they — are"),
                        w("q2", 40, 30, "I ___ a pupil."), w("q3", 40, 105, "They ___ friends.")],
              "Yana ikkita gap. Doskaga qara."),
        ask("eb-ask-am", "Men o‘quvchiman: ay, bo‘sh joy, pyupil. Bo‘sh joyga nima keladi?", "am", ["is", "am", "are"],
            ["Ay bilan faqat bitta shakl keladi.", "Ay em, ya’ni men...man."],
            "Barakalla, em!", "Hechqisi yo‘q! Doskada ay bilan qaysi so‘z turibdi?",
            [("is", "is-for-all", "Iz faqat u haqida gapirganda keladi, ay bilan emas."),
             ("are", "are-with-singular", "Ar biz, siz va ular bilan keladi, men bilan emas.")],
            ["en-to-be"], prompt="I ___ a pupil.", english=E(("I", "ay"), ("pupil", "pyupil"), ("am", "em"), ("is", "iz"), ("are", "ar"))),
        write("eb-q2-done", [w("q2", 40, 30, "I am a pupil.", "m", "green")]),
        ask("eb-ask-are", "Ular do‘stlar: zey, bo‘sh joy, frends. Nima keladi?", "are", ["are", "is", "am"],
            ["Zey, bu ular, ya’ni ko‘plik.", "Ko‘plik bilan ar keladi."],
            "Zo‘r, ar!", "Deyarli! Ular bittami yoki ko‘pmi?",
            [("is", "is-for-all", "Iz faqat u haqida gapirganda keladi. Ular esa ko‘p."),
             ("am", "am-with-other-pronouns", "Em faqat men bilan keladi. Ular bilan boshqa so‘z kerak.")],
            ["en-to-be", "en-pronouns"], prompt="They ___ friends.",
            english=E(("they", "zey"), ("friends", "frends"), ("are", "ar"), ("is", "iz"), ("am", "em"))),
        write("eb-q3-done", [w("q3", 40, 105, "They are friends.", "m", "green")]),
        bye("eb-bye", "Sen tu bi fe’lini o‘rganding! Endi o‘zing haqingda gap tuza olasan.", ),
    ],
}
# the bye names "to be": list it (say() helper has no english arg for bye)
LESSONS["en-to-be"]["steps"][-1]["english"] = E(("to be", "tu bi"))

LESSONS["en-articles"] = {
    "id": "path-en-articles", "skillId": "en-articles", "title": "Artikllar: a / an / the", "skills": ["en-articles"],
    "steps": [
        hello("er-hello", "Salom, men {tutor}! Bugun artikllarni o‘rganamiz: o‘zbek tilida ular yo‘q, inglizchada esa bor."),
        write("er-a", [w("t", 40, 30, "a / an / the"), DIV, w("ab", 40, 105, "a book"), side("s1", 40, "a book: kitob")],
              "Bitta narsani birinchi marta aytsak, oldiga artikl qo‘yamiz: e buk.", english=E(("a", "e"), ("book", "buk"))),
        write("er-an", [w("an", 40, 180, "an apple"), side("s2", 92, "a e i o u: an")],
              "So‘z unli tovush bilan boshlansa, artikl en bo‘ladi.", english=E(("an", "en"))),
        say("er-the", "Hammaga tanish yoki yagona narsa oldida ze qo‘yamiz. Masalan, quyosh: san.",
            [w("the", 40, 255, "the sun"), side("s3", 144, "the sun: quyosh")], english=E(("the", "ze"), ("sun", "san"))),
        write("er-q1", [w("q1", 40, 330, "___ egg")], "Endi sen tanla: tuxum, ya’ni eg.", english=E(("egg", "eg"))),
        ask("er-ask-an", "Bo‘sh joyga qaysi artikl keladi?", "an", ["a", "an", "the"],
            ["Eg so‘zi qaysi tovush bilan boshlanadi?", "Unli tovush oldida en qo‘yamiz."],
            "To‘g‘ri, en eg! Bitta tuxum.", "Deyarli! So‘zning birinchi tovushiga qara.",
            [("a", "a-before-vowel", "Bu so‘z unli tovush bilan boshlanadi. Unli oldida e emas, en qo‘yamiz."),
             ("the", "the-for-first-mention", "Ze tanish narsa uchun. Tuxum haqida birinchi marta gapiryapmiz.")],
            ["en-articles"], prompt="___ egg", english=E(("an", "en"), ("a", "e"), ("the", "ze"), ("egg", "eg"))),
        write("er-q1-done", [w("q1", 40, 330, "an egg", "m", "green")]),
        write("er-q2", [w("q2", 40, 420, "___ moon")], "Yana bittasi: osmondagi oy, ya’ni mun.", english=E(("moon", "mun"))),
        ask("er-ask-the", "Oy bitta, hammaga tanish. Qaysi artikl keladi?", "the", ["a", "an", "the"],
            ["Quyoshni esla: u ham bitta.", "Yagona narsa oldida ze qo‘yamiz."],
            "Barakalla, ze mun!", "Hechqisi yo‘q! Osmonda nechta oy bor?",
            [("a", "a-for-unique", "E bir nechta narsadan bittasi uchun. Oy esa yagona, shuning uchun ze."),
             ("an", "an-before-consonant", "En faqat unli tovush oldida keladi. Mun so‘zi esa undosh bilan boshlanadi.")],
            ["en-articles"], prompt="___ moon", english=E(("the", "ze"), ("a", "e"), ("an", "en"), ("moon", "mun"))),
        write("er-answer", [*answer(60, 420, "the"), w("q2", 290, 420, "moon")], "Javob: ze.", english=E(("the", "ze"))),
        write("er-q3", [w("q3", 40, 510, "___ pen")], "Oxirgisi: ruchka, ya’ni pen.", english=E(("pen", "pen"))),
        ask("er-ask-a", "Bitta ruchka haqida birinchi marta aytyapman. Qaysi artikl?", "a", ["an", "a", "the"],
            ["Pen undosh tovush bilan boshlanadi.", "Undosh oldida e qo‘yamiz."],
            "To‘g‘ri, e pen!", "Deyarli! Pen qaysi tovush bilan boshlanadi?",
            [("an", "an-before-consonant", "En unli tovush oldida keladi. Pen esa undosh bilan boshlanadi."),
             ("the", "the-for-first-mention", "Ze tanish narsa uchun. Bu ruchkani birinchi marta aytyapmiz.")],
            ["en-articles"], prompt="___ pen", english=E(("a", "e"), ("an", "en"), ("the", "ze"), ("pen", "pen"))),
        write("er-q3-done", [w("q3", 40, 510, "a pen", "m", "green")]),
        bye("er-bye", "Sen artikllarni o‘rganding! Doskadagi misollarni yana bir o‘qib chiq."),
    ],
}

LESSONS["en-plurals"] = {
    "id": "path-en-plurals", "skillId": "en-plurals", "title": "Otlarning ko‘pligi: -s / -es", "skills": ["en-plurals", "en-articles"],
    "steps": [
        hello("el-hello", "Salom, men {tutor}! Bugun inglizcha ko‘plikni o‘rganamiz."),
        write("el-s", [w("b", 40, 30, "book — books"), DIV, side("s1", 40, "-s: kitoblar")],
              "Inglizchada ko‘plik uchun so‘z oxiriga s qo‘shamiz. Buk, buks.", english=E(("book", "buk"), ("books", "buks"))),
        write("el-es", [w("x", 40, 105, "box — boxes"), side("s2", 92, "s x sh ch: -es")],
              "So‘z s, sh, ch yoki eks bilan tugasa, e va s qo‘shamiz. O‘qilishi boksiz.", english=E(("boxes", "boksiz"))),
        say("el-num", "Diqqat: o‘zbekchada ikkita kitob deymiz, kitoblar emas. Inglizchada esa son bilan ham ko‘plik qo‘shiladi: tu buks.",
            [w("two", 40, 180, "two books")], english=E(("two books", "tu buks"))),
        write("el-q1", [w("q1", 40, 255, "three ___ (map)")], "Endi sen: uchta xarita."),
        ask("el-ask-maps", "Uchta xarita inglizchada qanday bo‘ladi?", "maps", ["map", "maps", "mapes"],
            ["Tu buks kabi: son bilan ham ko‘plik qo‘shiladi.", "Mep s, sh, ch yoki eks bilan tugamaydi, shuning uchun faqat s qo‘shamiz."],
            "To‘g‘ri, sri meps! Uchta xarita.", "Deyarli! Son bilan ham ko‘plik kerak.",
            [("map", "no-plural-after-number", "O‘zbekchada uchta xarita deymiz, lekin inglizchada son bilan ham s qo‘shamiz."),
             ("mapes", "es-for-every-word", "Mep so‘zi s, sh, ch yoki eks bilan tugamaydi. Shuning uchun faqat s qo‘shamiz.")],
            ["en-plurals"], prompt="three ___", english=E(("two books", "tu buks"), ("map", "mep"), ("three", "sri"), ("maps", "meps"))),
        write("el-q1-done", [w("q1", 40, 255, "three maps", "m", "green")]),
        write("el-q2", [w("q2", 40, 330, "bus — ?")], "Endi avtobus: bas.", english=E(("bus", "bas"))),
        ask("el-ask-buses", "Ko‘plikda qanday yoziladi?", "buses", ["buss", "buses", "bus"],
            ["Bas so‘zi s bilan tugaydi.", "S bilan tugasa, e va s qo‘shamiz: basiz."],
            "Barakalla, basiz!", "Hechqisi yo‘q! So‘z qaysi harf bilan tugashiga qara.",
            [("buss", "s-after-sibilant", "Faqat s qo‘shsak, ikki s yonma-yon qoladi. S bilan tugasa, e va s qo‘shamiz."),
             ("bus", "plural-unchanged", "Bu birlik, ya’ni bitta avtobus. Ko‘plik uchun oxiriga qo‘shimcha kerak.")],
            ["en-plurals"], prompt="bus — ?", english=E(("bus", "bas"), ("buses", "basiz"))),
        write("el-answer", [w("q2", 40, 330, "bus —"), *answer(240, 330, "buses")], "Javob: basiz.", english=E(("buses", "basiz"))),
        write("el-q3", [w("q3", 40, 450, "two ___ (apple)", "s")], "Oxirgisi: ikkita olma."),
        ask("el-ask-apples", "Ikkita olma inglizchada qanday?", "apples", ["apples", "apple", "applees"],
            ["Son bilan ham ko‘plik qo‘shamiz.", "Epl s, sh, ch yoki eks bilan tugamaydi, faqat s qo‘shamiz."],
            "Zo‘r, tu epls!", "Deyarli! Son bilan ham ko‘plik kerak.",
            [("apple", "no-plural-after-number", "Inglizchada son bilan ham s qo‘shamiz. Ikkita olma, tu epls."),
             ("applees", "es-for-every-word", "E va s faqat s, sh, ch yoki eks bilan tugagan so‘zlarga qo‘shiladi. Epl esa boshqa harf bilan tugaydi.")],
            ["en-plurals"], prompt="two ___", english=E(("two", "tu"), ("apples", "epls"), ("apple", "epl"))),
        write("el-q3-done", [w("q3", 40, 450, "two apples", "m", "green")]),
        bye("el-bye", "Sen ko‘plikni o‘rganding! Ko‘pincha s, ba’zan e va s qo‘shamiz."),
    ],
}

for skill, data in LESSONS.items():
    p = os.path.join(OUT, skill + ".json")
    open(p, "w", encoding="utf8", newline="\n").write(fmt(data) + "\n")
print("ok", len(LESSONS))
