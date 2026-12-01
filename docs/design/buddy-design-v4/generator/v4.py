import sys, json, os
sys.path.insert(0, '/home/claude/gen')
from v3ds import *
import v3

OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/v4/project/'

def fix(s):
    """the learner picked Ziyo in onboarding: keep copy consistent"""
    for a, b in [('Lola bilan', 'Ziyo bilan'), ('Ustozi: Lola', 'Ustozi: Ziyo'), ('Lola sendan', 'Ziyo sendan'), ('alt="Lola xursand"', 'alt="Ziyo xursand"'),
                 ('alt="Lola"', 'alt="Ziyo"'), ('Sinfxona: Lola doska', 'Sinfxona: Ziyo doska')]:
        s = s.replace(a, b)
    return s

def rbtn(icon, label, href='#'):
    return f'<a href="{href}" aria-label="{label}" class="t" style="width:44px;height:44px;flex:none;border-radius:50%;background:#ffffffeb;color:{INK};display:flex;align-items:center;justify-content:center;box-shadow:0 3px 0 #0000001f">{ic(icon, 22, 2.8)}</a>'

def karaoke(text, lit):
    w = text.split(' ')
    return ' '.join(f'<span style="color:{INK if i < lit else "#c3c8d1"}">{x}</span>' for i, x in enumerate(w))

def who(status='gapirmoqda', speaking=True):
    bars = ''.join(f'<span style="width:3px;height:{h}px;border-radius:2px;background:{GREEN}"></span>' for h in ((6, 12, 8) if speaking else (4, 4, 4)))
    return f'''<div style="display:flex;align-items:center;gap:8px"><img src="{A['face']}" alt="" style="width:30px;height:30px;border-radius:50%;background:{BG2}">
<span style="font:900 15px {FONT};color:{GREEN}">Ziyo</span><span style="display:inline-flex;gap:2px;align-items:flex-end;height:12px">{bars}</span><span style="font:800 13px {FONT};color:{MUT}">{status}</span>
<span style="flex:1"></span><a href="Report.dc.html" aria-label="Bu javob haqida xabar berish" style="display:flex;align-items:center;gap:4px;color:{MUT};font:800 12px {FONT};padding:6px 4px">{ic("flag", 16, 2.4)}Xabar</a>
<a href="#" aria-label="Qadamni qaytarish" style="display:flex;align-items:center;gap:4px;padding:6px 10px;border-radius:10px;background:{BG2};color:{MUT};font:800 13px {FONT}">{ic("back", 14, 2.8)}Qayta</a></div>'''

MIC = lambda href='LessonListen.dc.html': f'''<div style="display:flex;gap:12px">
<a href="{href}" class="t" style="flex:1;height:56px;display:flex;align-items:center;justify-content:center;gap:10px;border-radius:18px;background:{GREEN};color:#fff;box-shadow:0 4px 0 {GREEN_D};font:900 16px {FONT};letter-spacing:.06em">{ic("mic", 22)}BOSIB GAPIR</a>
<a href="LessonType.dc.html" aria-label="Yozib javob berish" class="t" style="width:56px;height:56px;border-radius:18px;border:2px solid {LINE2};box-shadow:0 4px 0 {LINE2};background:#fff;display:flex;align-items:center;justify-content:center;color:{INK}">{ic("kb", 24)}</a></div>
<p style="margin:10px 0 0;text-align:center;font:800 12px {FONT};color:{MUT}">Tushunmasang, istalgan payt bosib so‘ra</p>'''

def classroom(title, scene, alt, sheet, prog=40, extra=''):
    return page(f'Buddy — {title}', f'''
<img src="{scene}" alt="{alt}" style="position:absolute;left:0;top:0;width:390px;height:504px;object-fit:cover;object-position:top">
<header style="position:absolute;left:14px;right:14px;top:14px;display:flex;align-items:center;gap:12px;z-index:5">{rbtn("x", "Darsni yopish", "LessonExit.dc.html")}
<div role="progressbar" aria-valuenow="{prog}" aria-valuemin="0" aria-valuemax="100" style="flex:1;height:14px;border-radius:8px;background:#ffffffc0;overflow:hidden"><div style="width:{prog}%;height:100%;border-radius:8px;background:{GREEN}"></div></div>
{rbtn("more", "Dars sozlamalari")}</header>
<section style="position:absolute;left:0;right:0;top:478px;bottom:0;padding:18px 16px 24px;box-sizing:border-box;background:#fff;border-radius:26px 26px 0 0;display:flex;flex-direction:column;box-shadow:0 -6px 20px #3c1e0a1f">
{sheet}</section>{extra}''', bg='#e9c9a5')

# ======================= LESSON (voxel classroom) =======================
def lesson_intro():
    return classroom('Dars — salomlashish', A['sc_wave'], 'Sinfxona: Ziyo qo‘l silkitib salomlashmoqda, doska bo‘sh', f'''{who()}
<p style="margin:10px 0 0;font:800 21px/1.38 {FONT}">{karaoke("Salom! Men Ziyo. Bugun ko‘paytirishni o‘rganamiz.", 5)}</p>
<div style="flex:1"></div>{MIC()}''', 10)

def lesson_write():
    return classroom('Dars — ustoz doskaga yozmoqda', A['sc_write'], 'Ziyo doskaga qarab bo‘r bilan yozmoqda: uchta guruh kubik', f'''{who("doskaga yozmoqda")}
<p style="margin:10px 0 0;font:800 21px/1.38 {FONT}">{karaoke("Doskaga qara: uchta guruh, har birida beshtadan kubik bor.", 6)}</p>
<div style="flex:1"></div>{MIC()}''', 30)

def lesson_ask():
    chips = ''.join(f'<a href="{"LessonRight.dc.html" if n == 20 else "LessonHint.dc.html"}" class="t" style="flex:1;height:58px;border-radius:16px;border:2px solid {LINE2};background:#fff;box-shadow:0 4px 0 {LINE2};display:flex;align-items:center;justify-content:center;font:900 24px {FONT};color:{INK}">{n}</a>' for n in (15, 20, 25))
    return classroom('Dars — savol', A['sc_ask'], 'Ziyo o‘quvchiga qarab turibdi; doskada 5+5+5=15 va 3×5=15', f'''{who("tinglayapti", False)}
<p style="margin:10px 0 0;font:800 21px/1.38 {FONT}">Endi sen ayt: to‘rt karra besh nechaga teng?</p>
<div style="flex:1"></div><div style="display:flex;gap:10px;margin-bottom:12px">{chips}</div>{MIC()}''', 70)

def lesson_listen():
    wave = ''.join(f'<span style="width:5px;height:{h}px;border-radius:3px;background:{GREEN}"></span>' for h in (10, 22, 34, 18, 40, 26, 14, 30, 20, 8, 24, 36, 16))
    return classroom('Dars — ovozli javob', A['sc_ask'], 'Ziyo o‘quvchini tinglayapti', f'''{who("seni tinglayapti", False)}
<div style="margin-top:14px;padding:14px 16px;border-radius:18px;background:{GREEN_L};display:flex;flex-direction:column;align-items:center;gap:10px">
<div style="display:flex;align-items:center;gap:4px;height:44px">{wave}</div>
<div style="font:800 18px {FONT};color:{GREEN_T}">“yigirma…”</div></div>
<div style="flex:1"></div>
<div style="display:flex;flex-direction:column;align-items:center;gap:10px">
<a href="LessonRight.dc.html" aria-label="Gapirishni tugatish" class="t" style="width:88px;height:88px;border-radius:50%;background:{GREEN};box-shadow:0 0 0 10px {GREEN_L},0 5px 0 {GREEN_D};display:flex;align-items:center;justify-content:center;color:#fff">{ic("mic", 38)}</a>
<span style="font:800 13px {FONT};color:{MUT}">Qo‘yib yuborsang — yuboriladi</span></div>''', 70)

def lesson_type():
    keys = ''.join(f'<a href="#" class="t" style="height:52px;border-radius:14px;border:2px solid {LINE2};box-shadow:0 3px 0 {LINE2};background:#fff;display:flex;align-items:center;justify-content:center;font:900 22px {FONT};color:{INK}">{k}</a>' for k in '1 2 3 4 5 6 7 8 9 / 0 ⌫'.split())
    return classroom('Dars — yozib javob berish', A['sc_ask'], 'Ziyo javobni kutmoqda', f'''{who("javobingni kutyapti", False)}
<p style="margin:8px 0 10px;font:800 17px/1.35 {FONT}">To‘rt karra besh nechaga teng?</p>
<label for="ans" style="position:absolute;left:-9999px">Javob</label>
<div style="display:flex;gap:10px;align-items:center"><input id="ans" value="20" inputmode="numeric" style="flex:1;min-width:0;height:52px;border-radius:14px;border:2px solid #84aef7;background:{BLUE_L};padding:0 14px;font:900 24px {FONT};color:{BLUE};box-sizing:border-box">
<a href="LessonRight.dc.html" class="t" style="height:52px;padding:0 18px;border-radius:14px;background:{GREEN};box-shadow:0 4px 0 {GREEN_D};display:flex;align-items:center;color:#fff;font:900 15px {FONT};letter-spacing:.06em">YUBORISH</a></div>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin-top:12px">{keys}</div>''', 70)

def lesson_right():
    return classroom('Dars — to‘g‘ri javob', A['sc_cheer'], 'Ziyo xursand sakramoqda; doskada 4×5=20 ✓', f'''{who()}
<p style="margin:10px 0 0;font:800 21px/1.38 {FONT}">{karaoke("Barakalla! To‘g‘ri, yigirma! To‘rtta beshlik — yigirma.", 4)}</p>
<div style="flex:1"></div>
<div class="sheet" style="margin:0 -16px -24px;padding:16px 16px 24px;background:{GREEN_L};border-radius:22px 22px 0 0">
<div style="display:flex;align-items:center;gap:12px;margin-bottom:12px"><span class="pop" style="width:44px;height:44px;border-radius:50%;background:#fff;color:{GREEN};display:flex;align-items:center;justify-content:center">{ic("check", 28, 3.4)}</span>
<div><div style="font:900 21px {FONT};color:{GREEN_T}">To‘g‘ri!</div><div style="font:800 14px {FONT};color:{GREEN_T}">+10 XP · 3 ta ketma-ket</div></div></div>
{btn("Davom etish", "Done.dc.html")}</div>''', 90)

def lesson_hint():
    return classroom('Dars — maslahat', A['sc_ask'], 'Ziyo maslahat bermoqda', f'''{who()}
<p style="margin:10px 0 0;font:800 21px/1.38 {FONT}">{karaoke("Deyarli! To‘rtta beshlikni qo‘shib ko‘r: besh, o‘n, o‘n besh…", 6)}</p>
<div style="flex:1"></div>
<div class="sheet" style="margin:0 -16px -24px;padding:16px 16px 24px;background:{AMBER_L};border-radius:22px 22px 0 0">
<div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:12px"><span style="width:44px;height:44px;border-radius:50%;background:#fff;color:{AMBER};display:flex;align-items:center;justify-content:center;flex:none">{ic("brain", 24)}</span>
<div><div style="font:900 19px {FONT};color:{AMBER_T}">Yana bir urinib ko‘r</div><div style="font:800 14px/1.4 {FONT};color:{AMBER_T}">15 — bu uchta beshlik. Bizda to‘rtta beshlik bor.</div></div></div>
{btn("Qayta urinish", "LessonAsk.dc.html", "amber")}</div>''', 70)

def lesson_exit():
    base = lesson_write()
    inner = base[base.index('<div style="width:390px;height:844px'):]
    inner = inner[inner.index('>') + 1:inner.rindex('</x-dc>')]
    inner = inner[:inner.rindex('</div>')]
    return page('Buddy — Darsdan chiqish', inner + sheet_dim() + f'''
<section class="sheet" role="dialog" aria-label="Chiqishni tasdiqlash" style="position:absolute;left:0;right:0;bottom:0;padding:24px 20px 28px;background:#fff;border-radius:24px 24px 0 0;z-index:9;text-align:center">
<img src="{A['face']}" alt="" style="width:80px;height:80px;border-radius:50%;background:{BG2}">
<h2 style="margin:12px 0 6px;font:900 21px {FONT}">Darsni to‘xtatasanmi?</h2>
<p style="margin:0 0 20px;font:700 15px/1.45 {FONT};color:{MUT}">Ziyo shu joyni eslab qoladi. Keyin aynan shu qadamdan davom etasan.</p>
<div style="display:flex;flex-direction:column;gap:12px">{btn("Davom etish", "LessonWrite.dc.html", "blue")}{btn("Chiqish", "Path.dc.html", "ghost").replace(f"color:{BLUE}", f"color:{RED}")}</div></section>''', bg='#e9c9a5')

# ======================= ONBOARDING extras =======================
def splash():
    return page('Buddy — Ochilish ekrani', f'''
<div style="position:absolute;inset:0;background:{BLUE};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px">
<img src="{A['ziyo']}" alt="" class="float" style="width:190px">
<div style="font:900 56px/1 {FONT};color:#fff;letter-spacing:-.02em">buddy</div>
<div style="font:800 16px {FONT};color:#ffffffd9">Ustozing har doim yoningda</div></div>
<div style="position:absolute;left:150px;right:150px;bottom:70px;height:8px;border-radius:4px;background:#ffffff40;overflow:hidden"><div style="width:60%;height:100%;background:#fff;border-radius:4px"></div></div>''', bg=BLUE)

def onb_placement_intro():
    body = f'''{card(f'<div style="display:flex;flex-direction:column;gap:12px">' + ''.join(f'<div style="display:flex;align-items:center;gap:12px;font:800 15px {FONT};color:{INK2}"><span style="width:36px;height:36px;border-radius:12px;background:{BLUE_L};color:{BLUE};display:flex;align-items:center;justify-content:center;flex:none">{ic(i, 20)}</span>{t}</div>' for i, t in (("clock", "5 daqiqa, 8 ta savol"), ("target", "Bilmasang — “bilmayman” bos, xato emas"), ("map", "Natijaga qarab yo‘ling tuziladi"))) + '</div>')}'''
    return v3.onb_shell('Qisqa test', 2, 55, 'Keling, bilimingni tekshirib olaylik. Bu imtihon emas!', body, 'OnbPlacementQ.dc.html', back='OnbGrade.dc.html')

def onb_placement_q():
    tiles = ''.join(choice(t, 'sel' if t == '3/4' else 'idle', 72, size=26) for t in ('1/2', '3/4', '2/3', '4/3'))
    return page('Buddy — Qisqa test savoli', f'''
<header style="position:absolute;left:12px;right:16px;top:12px;display:flex;align-items:center;gap:10px">{ibtn("x", "Testni yopish", "OnbGrade.dc.html")}{progress(38, BLUE)}<span style="font:900 14px {FONT};color:{MUT}">3/8</span></header>
<div style="position:absolute;left:20px;right:20px;top:84px">
<div style="font:900 13px {FONT};color:{BLUE};letter-spacing:.06em">QISQA TEST</div>
<h1 style="margin:6px 0 16px;font:900 24px/1.3 {FONT}">Pitsaning qancha qismi bo‘yalgan?</h1>
<div style="display:flex;justify-content:center;padding:16px;border:2px solid {LINE};border-radius:18px">{pie(270, 120)}</div>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:18px">{tiles}</div>
<a href="#" style="display:block;margin-top:16px;text-align:center;font:900 14px {FONT};color:{MUT};letter-spacing:.04em">BILMAYMAN</a></div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;border-top:2px solid {LINE};background:#fff">{btn("Davom etish", "OnbGoal.dc.html", "blue")}</footer>''')

def onb_reminder():
    return page('Buddy — Eslatma ruxsati', f'''
<header style="position:absolute;left:12px;right:16px;top:12px;display:flex;align-items:center;gap:10px">{ibtn("back", "Orqaga", "OnbGoal.dc.html")}{progress(85)}</header>
<div style="position:absolute;left:24px;right:24px;top:110px;display:flex;flex-direction:column;align-items:center;text-align:center">
<div style="position:relative;width:170px;height:170px;border-radius:50%;background:{AMBER_L};display:flex;align-items:center;justify-content:center;color:{FLAME}">{ic("bell", 84, 2.2)}
<img src="{A['face']}" alt="" style="position:absolute;right:-6px;bottom:-6px;width:72px;height:72px;border-radius:50%;border:4px solid #fff;background:{BG2}"></div>
<h1 style="margin:26px 0 8px;font:900 24px/1.25 {FONT}">Har kuni 19:00 da eslatib turaymi?</h1>
<p style="margin:0;font:700 16px/1.5 {FONT};color:{MUT}">Faqat bitta qisqa xabar. Seriyang uzilmasligi uchun. Vaqtni Sozlamalarda o‘zgartirasan.</p>
{card(f'<div style="display:flex;align-items:center;gap:12px;text-align:left"><img src="{A["face"]}" alt="" style="width:40px;height:40px;border-radius:10px"><div><div style="font:900 14px {FONT}">Buddy · 19:00</div><div style="font:700 14px {FONT};color:{INK2}">Ziyo: 5 daqiqalik dars seni kutyapti 🔥</div></div></div>'.replace(' 🔥', ''), 14, 'margin-top:24px;width:100%;box-sizing:border-box')}</div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;display:flex;flex-direction:column;gap:12px">{btn("Ha, eslat", "OnbProfile.dc.html")}{btn("Hozir emas", "OnbProfile.dc.html", "ghost", None, 44)}</footer>''')

def onb_profile():
    av = ''.join(f'<button aria-pressed="{str(i == 0).lower()}" style="width:58px;height:58px;border-radius:50%;border:3px solid {BLUE if i == 0 else LINE};background:{c};color:#fff;font:900 22px {FONT};cursor:pointer">A</button>' for i, c in enumerate((BLUE, GREEN, PURPLE, FLAME, '#0e9f8f')))
    return page('Buddy — Profil yaratish', f'''
<header style="position:absolute;left:12px;right:16px;top:12px;display:flex;align-items:center;gap:10px">{ibtn("back", "Orqaga", "OnbReminder.dc.html")}{progress(95)}</header>
<div style="position:absolute;left:20px;right:20px;top:84px">{speech("Seni nima deb chaqiray?", size=72)}</div>
<div style="position:absolute;left:20px;right:20px;top:200px;display:flex;flex-direction:column;gap:16px">
<div><label for="nm" style="display:block;font:800 14px {FONT};color:{INK2};margin-bottom:6px">Isming</label>
<input id="nm" value="Aziz" style="width:100%;box-sizing:border-box;height:56px;border-radius:16px;border:2px solid #84aef7;background:{BLUE_L};padding:0 16px;font:900 20px {FONT};color:{INK}"></div>
<div><div style="font:800 14px {FONT};color:{INK2};margin-bottom:8px">Rasm rangi</div><div style="display:flex;gap:10px">{av}</div></div>
<div style="padding:14px;border-radius:16px;background:{BG2};display:flex;gap:12px;align-items:flex-start">
<input id="pc" type="checkbox" checked style="width:22px;height:22px;margin:2px 0 0;accent-color:{GREEN};flex:none">
<label for="pc" style="font:700 14px/1.45 {FONT};color:{INK2}">Ota-onam bilan birga ro‘yxatdan o‘tyapman. Ota-ona telefon raqami keyinroq so‘raladi — hisob va natijalar ularga ko‘rinadi.</label></div></div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;border-top:2px solid {LINE};background:#fff">{btn("Tayyor", "OnbReady.dc.html")}</footer>''')

def onb_ready():
    steps = [('Kasrlar', 'Kuchli tomoning', GREEN, 'check'), ('Foizlar', 'Shu yerdan boshlaymiz', BLUE, 'star'), ('Tenglamalar', '2-haftada', '#9aa1ad', 'lock')]
    rows = ''.join(f'<div style="display:flex;align-items:center;gap:12px"><span style="width:40px;height:40px;border-radius:50%;background:{c};color:#fff;display:flex;align-items:center;justify-content:center;flex:none">{ic(i, 20, 3)}</span><div><div style="font:900 16px {FONT}">{n}</div><div style="font:800 13px {FONT};color:{MUT}">{d}</div></div></div>' for n, d, c, i in steps)
    return page('Buddy — Yo‘l tayyor', f'''
<div style="position:absolute;left:0;right:0;top:60px;display:flex;justify-content:center"><img src="{A['ziyo_cheer']}" alt="Ziyo xursand" class="float" style="height:230px"></div>
<div style="position:absolute;left:24px;right:24px;top:310px;text-align:center"><h1 style="margin:0;font:900 27px {FONT}">Aziz, yo‘ling tayyor!</h1>
<p style="margin:8px 0 0;font:700 15px/1.45 {FONT};color:{MUT}">Testdagi javoblaringga qarab Ziyo shaxsiy yo‘l tuzdi.</p></div>
<div style="position:absolute;left:20px;right:20px;top:420px">{card(f'<div style="display:flex;flex-direction:column;gap:14px">{rows}</div>')}</div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px">{btn("Birinchi darsni boshlash", "Main.dc.html")}</footer>''')

# ======================= LEARN extras =======================
def locked_sheet():
    base = v3.subject()
    inner = base[base.index('<div style="width:390px;height:844px'):]
    inner = inner[inner.index('>') + 1:inner.rindex('</x-dc>')]
    inner = inner[:inner.rindex('</div>')]
    return fix(page('Buddy — Yopiq bo‘lim', inner + sheet_dim() + f'''
<section class="sheet" role="dialog" aria-label="Yopiq bo‘lim" style="position:absolute;left:0;right:0;bottom:0;padding:24px 20px 28px;background:#fff;border-radius:24px 24px 0 0;z-index:9">
<div style="display:flex;align-items:center;gap:14px">{topic_glyph("tenglama", "#9aa1ad")}<div><div style="font:900 12px {FONT};color:{MUT};letter-spacing:.06em">3-BO‘LIM</div><h2 style="margin:0;font:900 22px {FONT}">Tenglamalar</h2></div></div>
<p style="margin:14px 0 16px;font:700 15px/1.5 {FONT};color:{INK2}">Avval “Foizlar” bo‘limini tugat — tenglamalarda foizlar kerak bo‘ladi. Yoki bilsang, sinovdan o‘tib, darhol och.</p>
<div style="display:flex;flex-direction:column;gap:12px">{btn("Sinovdan o‘tish · 10 savol", "Q.dc.html", "blue", "target")}{btn("Yopish", "Subject.dc.html", "ghost", None, 44)}</div></section>'''))

# ======================= PRACTICE extras =======================
def goal_done():
    return page('Buddy — Kunlik maqsad bajarildi', f'''
<div style="position:absolute;left:0;right:0;top:80px;display:flex;flex-direction:column;align-items:center">
<div class="pop" style="position:relative;width:200px;height:200px">{v3.ring(20, 20, 200, GREEN).replace('font-size="13"', 'font-size="0"')}
<img src="{A['ziyo_thumbs']}" alt="Ziyo bosh barmog‘ini ko‘tarmoqda" style="position:absolute;left:30px;top:26px;width:140px"></div>
<h1 style="margin:22px 0 6px;font:900 28px {FONT};color:{GREEN}">Kunlik maqsad bajarildi!</h1>
<p style="margin:0;font:800 16px {FONT};color:{INK2}">20 / 20 XP · 11 daqiqa</p></div>
<div style="position:absolute;left:20px;right:20px;top:480px">{card(f'<div style="display:flex;align-items:center;gap:12px">{medal(GOLD, "trophy", 52)}<div style="flex:1"><div style="font:900 16px {FONT}">Yangi yutuq: Bilimdon</div><div style="font:800 13px {FONT};color:{MUT}">10 ta dars tugatding</div></div></div>')}</div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;display:flex;flex-direction:column;gap:12px">{btn("Davom etish", "Streak.dc.html")}{btn("Yana bitta dars", "LessonIntro.dc.html", "ghost", None, 44)}</footer>''')

def review():
    items = [('2/7 + 3/7', '5/14 deding', '5/7'), ('3 × 5', '8 deding', '15'), ('25% 80 dan', '25 deding', '20')]
    rows = ''.join(f'<div style="display:flex;align-items:center;gap:12px;padding:14px;border:2px solid {LINE};border-radius:16px"><span style="width:40px;height:40px;border-radius:12px;background:{AMBER_L};color:{AMBER};display:flex;align-items:center;justify-content:center;flex:none">{ic("back", 20, 3)}</span><div style="flex:1"><div style="font:900 17px {FONT}">{q}</div><div style="font:800 13px {FONT};color:{AMBER_T}">{w} · to‘g‘ri: {r}</div></div></div>' for q, w, r in items)
    return page('Buddy — Xatolar ustida ishlash', f'''
<header style="position:absolute;left:0;right:0;top:0;height:64px;padding:0 12px;box-sizing:border-box;display:flex;align-items:center;gap:6px;border-bottom:2px solid {LINE}">{ibtn("back", "Orqaga", "Profile.dc.html")}<h1 style="margin:0;font:900 20px {FONT}">Takrorlash</h1></header>
<div style="position:absolute;left:20px;right:20px;top:84px">{speech("Bu 3 ta savolda adashgansan. 2 daqiqada qayta ko‘rib chiqamiz!", size=60)}</div>
<div style="position:absolute;left:16px;right:16px;top:200px;display:flex;flex-direction:column;gap:10px">{rows}</div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px">{btn("Takrorlashni boshlash", "Q.dc.html", "amber", "target")}</footer>''')

# ======================= GAMES extras =======================
def game_win():
    return page('Buddy — O‘yin natijasi', f'''
<div style="position:absolute;inset:0;background:{NAVY}"></div>
<div style="position:absolute;left:0;right:0;top:70px;display:flex;flex-direction:column;align-items:center;color:#fff">
<img src="{A['town_phys']}" alt="Tezkor hisob shahri" style="width:260px">
<h1 style="margin:10px 0 4px;font:900 30px {FONT};color:{GOLD}">Birinchi bo‘lding!</h1>
<p style="margin:0;font:800 16px {FONT};color:#c9cdf5">Blokbekni 2 soniyaga quvib o‘tding</p></div>
<div style="position:absolute;left:20px;right:20px;top:480px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px">
{''.join(f'<div style="border-radius:16px;background:{NAVY2};border:2px solid #2b3296;padding:12px 6px;text-align:center"><div style="font:900 11px {FONT};color:#8e94c8;letter-spacing:.06em">{l}</div><div style="font:900 22px {FONT};color:{c};margin-top:4px">{v}</div></div>' for l, v, c in (("TO‘G‘RI", "5/5", "#7ee08f"), ("VAQT", "0:42", "#fff"), ("XP", "+25", GOLD)))}</div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;display:flex;flex-direction:column;gap:12px">{btn("Yana poyga", "Race.dc.html", "primary")}<a href="Games.dc.html" style="height:44px;display:flex;align-items:center;justify-content:center;color:#c9cdf5;font:900 15px {FONT};letter-spacing:.06em">O‘YINLARGA QAYTISH</a></footer>''', bg=NAVY)

# ======================= TUTOR tab =======================
def tutors():
    def tc(img, name, sub, on):
        return f'<a href="#" class="t" style="flex:1;border-radius:18px;border:2px solid {"#84aef7" if on else LINE2};background:{BLUE_L if on else "#fff"};box-shadow:0 4px 0 {"#84aef7" if on else LINE2};padding:8px 6px 10px;display:flex;flex-direction:column;align-items:center;gap:4px"><img src="{img}" alt="" style="width:70px;height:70px;border-radius:50%;background:{BG2}"><span style="font:900 15px {FONT};color:{BLUE if on else INK}">{name}</span><span style="font:800 11px {FONT};color:{MUT}">{sub}</span></a>'
    sugg = ''.join(f'<a href="AskTutor.dc.html" class="t" style="padding:10px 14px;border-radius:14px;border:2px solid {LINE2};box-shadow:0 3px 0 {LINE2};font:800 14px {FONT};color:{INK}">{t}</a>' for t in ('Kasrni qanday qisqartiraman?', 'Tezlik formulasi', '“Was” va “were” farqi', 'Uy vazifamni tekshir'))
    return page('Buddy — Ustoz', f'''
<header style="position:absolute;left:0;right:0;top:0;height:64px;padding:0 18px;box-sizing:border-box;display:flex;align-items:center;border-bottom:2px solid {LINE}"><h1 style="margin:0;font:900 22px {FONT}">Ustoz</h1></header>
<div style="position:absolute;left:0;right:0;top:64px;height:250px;background:{BLUE_L};display:flex;align-items:flex-end;justify-content:center;overflow:hidden"><img src="{A['ziyo']}" alt="Ziyo qo‘l silkitmoqda" style="height:240px"></div>
<div style="position:absolute;left:16px;right:16px;top:330px">
<h2 style="margin:0 0 10px;font:900 18px {FONT}">Istalgan savolni ber</h2>
<div style="display:flex;flex-wrap:wrap;gap:8px">{sugg}</div>
<h2 style="margin:22px 0 10px;font:900 18px {FONT}">Ustozing</h2>
<div style="display:flex;gap:10px">{tc(A['face'], 'Ziyo', 'Sokin va aniq', True)}{tc(A['lola_face'], 'Lola', 'Mehribon', False)}{tc(A['blok_face'], 'Blokbek', 'Quvnoq', False)}</div></div>
<a href="AskTutor.dc.html" class="t" style="position:absolute;left:16px;right:16px;bottom:92px;height:56px;border-radius:18px;background:{GREEN};box-shadow:0 4px 0 {GREEN_D};display:flex;align-items:center;justify-content:center;gap:10px;color:#fff;font:900 16px {FONT};letter-spacing:.06em">{ic("mic", 22)}ZIYODAN SO‘RASH</a>
{tabs('hero')}''')

def ask_tutor():
    def me(t): return f'<div style="align-self:flex-end;max-width:78%;padding:12px 14px;border-radius:18px 18px 4px 18px;background:{BLUE};color:#fff;font:800 15px/1.45 {FONT}">{t}</div>'
    def ai(t, flag=True):
        f = f'<a href="Report.dc.html" aria-label="Bu javob haqida xabar berish" style="display:inline-flex;align-items:center;gap:4px;margin-top:6px;color:{MUT};font:800 12px {FONT}">{ic("flag", 14, 2.4)}Xabar berish</a>' if flag else ''
        return f'<div style="display:flex;gap:8px;align-items:flex-end;max-width:86%"><img src="{A["face"]}" alt="" style="width:32px;height:32px;border-radius:50%;flex:none"><div><div style="padding:12px 14px;border-radius:18px 18px 18px 4px;border:2px solid {LINE};font:800 15px/1.45 {FONT}">{t}</div>{f}</div></div>'
    return page('Buddy — Ustozdan so‘rash', f'''
<header style="position:absolute;left:0;right:0;top:0;height:64px;padding:0 12px;box-sizing:border-box;display:flex;align-items:center;gap:8px;border-bottom:2px solid {LINE}">{ibtn("back", "Orqaga", "Tutors.dc.html")}<img src="{A['face']}" alt="" style="width:36px;height:36px;border-radius:50%"><div><div style="font:900 16px {FONT}">Ziyo</div><div style="font:800 12px {FONT};color:{GREEN}">onlayn</div></div></header>
<div style="position:absolute;left:16px;right:16px;top:80px;display:flex;flex-direction:column;gap:12px">
{me("6/8 ni qanday qisqartiraman?")}
{ai("Surat va maxrajni bir xil songa bo‘lamiz. 6 ham, 8 ham 2 ga bo‘linadi: 6 ÷ 2 = 3, 8 ÷ 2 = 4. Demak 6/8 = 3/4.")}
{me("9/12 chi?")}
{ai("O‘zing urinib ko‘r! Qaysi son 9 ni ham, 12 ni ham bo‘ladi? Maslahat: 3 ga qara.", False)}</div>
<div style="position:absolute;left:16px;right:16px;bottom:28px;display:flex;gap:10px">
<label for="msg" style="position:absolute;left:-9999px">Xabar</label><input id="msg" placeholder="Savolingni yoz…" style="flex:1;min-width:0;height:56px;border-radius:18px;border:2px solid {LINE2};padding:0 16px;font:700 16px {FONT};box-sizing:border-box">
<a href="#" aria-label="Gapirib so‘rash" class="t" style="width:56px;height:56px;border-radius:18px;background:{GREEN};box-shadow:0 4px 0 {GREEN_D};display:flex;align-items:center;justify-content:center;color:#fff">{ic("mic", 24)}</a></div>''')

# ======================= ME extras =======================
def achievements():
    data = [('Olovli', '7 kunlik seriya', FLAME, 'flame', 5, 7), ('Bilimdon', '10 ta dars tugat', BLUE, 'star', 7, 10), ('Quruvchi', 'Minorani 10 qavat qur', GREEN, 'trophy', 6, 10),
            ('Aniq nishon', '20 ta ketma-ket to‘g‘ri', PURPLE, 'target', 12, 20), ('Tezkor', 'Poygada 5 marta g‘alaba', '#0e9f8f', 'bolt', 2, 5), ('Sayohatchi', '3 ta orolda dars', AMBER, 'map', 2, 3)]
    rows = ''.join(f'<div style="display:flex;align-items:center;gap:14px;padding:12px 0;border-bottom:2px solid {LINE}">{medal(c, i, 56)}<div style="flex:1"><div style="display:flex;justify-content:space-between"><span style="font:900 16px {FONT}">{n}</span><span style="font:900 13px {FONT};color:{MUT}">{v}/{t}</span></div><div style="font:800 13px {FONT};color:{MUT};margin:2px 0 6px">{d}</div>{progress(int(v / t * 100), GOLD, 10)}</div></div>' for n, d, c, i, v, t in data)
    return page('Buddy — Yutuqlar', f'''
<header style="position:absolute;left:0;right:0;top:0;height:64px;padding:0 12px;box-sizing:border-box;display:flex;align-items:center;gap:6px;border-bottom:2px solid {LINE}">{ibtn("back", "Orqaga", "Profile.dc.html")}<h1 style="margin:0;font:900 20px {FONT}">Yutuqlar</h1></header>
<div style="position:absolute;left:18px;right:18px;top:72px">{rows}</div>''')

def parent_pin():
    dots = ''.join(f'<span style="width:18px;height:18px;border-radius:50%;background:{INK if i < 2 else LINE}"></span>' for i in range(4))
    keys = ''.join(f'<a href="{"ParentDash.dc.html" if k == "4" else "#"}" class="t" style="height:64px;border-radius:18px;background:#fff;border:2px solid {LINE2};box-shadow:0 3px 0 {LINE2};display:flex;align-items:center;justify-content:center;font:900 26px {FONT};color:{INK}">{k}</a>' if k else '<span></span>' for k in '1 2 3 4 5 6 7 8 9 _ 0 ⌫'.replace('_', '').split(' '))
    return page('Buddy — Ota-ona PIN kodi', f'''
<header style="position:absolute;left:12px;top:12px">{ibtn("x", "Yopish", "Settings.dc.html")}</header>
<div style="position:absolute;left:24px;right:24px;top:96px;text-align:center;display:flex;flex-direction:column;align-items:center">
<span style="width:72px;height:72px;border-radius:22px;background:{BLUE_L};color:{BLUE};display:flex;align-items:center;justify-content:center">{ic("shield", 38)}</span>
<h1 style="margin:16px 0 6px;font:900 24px {FONT}">Ota-ona paneli</h1><p style="margin:0;font:700 15px {FONT};color:{MUT}">4 xonali PIN kodni kiriting</p>
<div style="display:flex;gap:16px;margin-top:24px">{dots}</div></div>
<div style="position:absolute;left:32px;right:32px;bottom:60px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px">{keys}</div>''', bg=BG2)

def parent_dash():
    days = [('Du', 12), ('Se', 20), ('Ch', 8), ('Pa', 20), ('Ju', 15), ('Sh', 22), ('Ya', 0)]
    bars = ''.join(f'<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:6px"><div style="width:100%;height:90px;display:flex;align-items:flex-end"><div style="width:100%;height:{int(m / 22 * 90)}px;border-radius:8px 8px 4px 4px;background:{GREEN if m >= 20 else "#9fd8ab"}"></div></div><span style="font:900 12px {FONT};color:{MUT}">{d}</span></div>' for d, m in days)
    skills = ''.join(f'<div style="margin-top:10px"><div style="display:flex;justify-content:space-between;font:800 14px {FONT}"><span>{n}</span><span style="color:{c}">{p}%</span></div><div style="margin-top:4px">{progress(p, c, 10)}</div></div>' for n, p, c in (('Kasrlar', 82, GREEN), ('Foizlar', 45, BLUE), ('Tezlik (fizika)', 30, FLAME), ('Ingliz tili: am/is/are', 12, RED)))
    return page('Buddy — Ota-ona paneli', f'''
<header style="position:absolute;left:0;right:0;top:0;height:64px;padding:0 12px;box-sizing:border-box;display:flex;align-items:center;gap:6px;border-bottom:2px solid {LINE};background:#fff">{ibtn("back", "Orqaga", "Settings.dc.html")}<h1 style="margin:0;font:900 20px {FONT}">Azizning haftasi</h1></header>
<div style="position:absolute;left:16px;right:16px;top:80px;display:flex;flex-direction:column;gap:14px">
{card(f'<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font:900 16px {FONT}">Har kuni, daqiqa</span><span style="font:800 13px {FONT};color:{MUT}">jami 97 daq</span></div><div style="display:flex;gap:8px;margin-top:12px">{bars}</div>')}
{card(f'<div style="font:900 16px {FONT}">Mavzular bo‘yicha</div>{skills}')}
{card(f'<div style="display:flex;gap:12px;align-items:flex-start"><span style="color:{AMBER};flex:none">{ic("brain", 24)}</span><div><div style="font:900 15px {FONT}">Ziyoning tavsiyasi</div><div style="font:700 14px/1.45 {FONT};color:{INK2}">Foizlarda qiynalyapti. Kechqurun 10 daqiqa birga “do‘konda chegirma” o‘yinini o‘ynab ko‘ring.</div></div></div>')}</div>''', bg=BG2)

# ======================= SYSTEM states =======================
def state_page(title, icon, col, bgc, h, p, primary, phref, secondary=None, img=None):
    vis = f'<img src="{img}" alt="" style="height:200px">' if img else f'<span style="width:150px;height:150px;border-radius:50%;background:{bgc};color:{col};display:flex;align-items:center;justify-content:center">{ic(icon, 72, 2.2)}</span>'
    sec = btn(secondary[0], secondary[1], 'ghost', None, 44) if secondary else ''
    return page(f'Buddy — {title}', f'''
<div style="position:absolute;left:28px;right:28px;top:150px;display:flex;flex-direction:column;align-items:center;text-align:center">{vis}
<h1 style="margin:24px 0 8px;font:900 24px/1.25 {FONT}">{h}</h1><p style="margin:0;font:700 16px/1.5 {FONT};color:{MUT}">{p}</p></div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;display:flex;flex-direction:column;gap:12px">{btn(primary, phref, "blue")}{sec}</footer>''')

def offline(): return state_page('Internet yo‘q', 'globe', MUT, BG2, 'Internet yo‘q', 'Yuklab olingan 3 ta dars va barcha o‘yinlar baribir ishlaydi. Natijalar internet qaytganda saqlanadi.', 'Oflayn darslar', 'Path.dc.html', ('Qayta urinish', '#'))
def ai_error(): return state_page('Ustoz javob bera olmadi', 'ear', AMBER, AMBER_L, 'Ziyo seni eshitmadi', 'Shovqin bo‘lgan bo‘lishi mumkin. Yana bir bor gapirib ko‘r yoki javobni yozib yubor.', 'Qayta gapirish', 'LessonListen.dc.html', ('Yozib javob berish', 'LessonType.dc.html'), A['ziyo_think'])
def all_done(): return state_page('Bugungi darslar tugadi', 'check', GREEN, GREEN_L, 'Bugungi reja bajarildi!', 'Ertaga yangi dars ochiladi. Hozircha o‘yin o‘ynab XP yig‘ishing mumkin.', 'O‘yinlarga o‘tish', 'Games.dc.html', ('Xatolarni takrorlash', 'Review.dc.html'), A['ziyo_thumbs'])
def loading():
    return page('Buddy — Dars yuklanmoqda', f'''
<img src="{A['room']}" alt="" style="position:absolute;left:0;top:0;width:390px;height:844px;object-fit:cover;filter:blur(6px);opacity:.55">
<div style="position:absolute;left:24px;right:24px;top:300px;padding:24px;border-radius:24px;background:#fff;text-align:center;box-shadow:0 6px 0 {LINE}">
<img src="{A['face']}" alt="" class="float" style="width:84px;height:84px;border-radius:50%">
<h1 style="margin:12px 0 6px;font:900 20px {FONT}">Ziyo sinfxonaga kelyapti…</h1>
<p style="margin:0 0 16px;font:700 14px {FONT};color:{MUT}">Bilasanmi? 1/2 va 2/4 — bir xil son.</p>
<div style="height:12px;border-radius:6px;background:{LINE};overflow:hidden"><div style="width:65%;height:100%;border-radius:6px;background:{GREEN}"></div></div></div>''', bg='#e9c9a5')
def update_needed(): return state_page('Yangilash kerak', 'globe', BLUE, BLUE_L, 'Yangi versiya tayyor', 'Yangi darslar va o‘yinlar uchun Buddy’ni yangilang. Bir daqiqa ham olmaydi.', 'Yangilash', '#', None, A['ziyo'])

# ======================= BOARDS =======================
V = v3
def W(fn): return lambda: fix(fn())
v3.lesson = lesson_write    # Report sheet sits over the new classroom lesson

BOARDS = [
    ('onboard', 'Splash.dc.html', splash, 'Ochilish', False), ('onboard', 'Welcome.dc.html', W(V.welcome), 'Xush kelibsiz', False),
    ('onboard', 'OnbTutor.dc.html', W(V.onb_tutor), 'Ustoz tanlash', False), ('onboard', 'OnbGrade.dc.html', W(V.onb_grade), 'Sinf', False),
    ('onboard', 'OnbPlacement.dc.html', onb_placement_intro, 'Qisqa test: kirish', False), ('onboard', 'OnbPlacementQ.dc.html', onb_placement_q, 'Qisqa test: savol', False),
    ('onboard', 'OnbGoal.dc.html', lambda: fix(V.onb_goal()).replace('href="Main.dc.html"', 'href="OnbReminder.dc.html"'), 'Kunlik maqsad', False),
    ('onboard', 'OnbReminder.dc.html', onb_reminder, 'Eslatma ruxsati', False), ('onboard', 'OnbProfile.dc.html', onb_profile, 'Profil yaratish', False),
    ('onboard', 'OnbReady.dc.html', onb_ready, 'Yo‘l tayyor', False),
    ('learn', 'Main.dc.html', lambda: fix(V.home()).replace('href="Lesson.dc.html"', 'href="Loading.dc.html"'), 'Bosh sahifa (Dunyo)', False),
    ('learn', 'Subject.dc.html', W(V.subject), 'Fan bo‘limlari', False), ('learn', 'Locked.dc.html', locked_sheet, 'Yopiq bo‘lim', False),
    ('learn', 'Path.dc.html', lambda: fix(V.path_screen()).replace('href="Lesson.dc.html"', 'href="Loading.dc.html"'), 'Bo‘lim yo‘li', False),
    ('learn', 'Loading.dc.html', loading, 'Dars yuklanmoqda', False),
    ('learn', 'LessonIntro.dc.html', lesson_intro, 'Dars 1 · salom', False), ('learn', 'LessonWrite.dc.html', lesson_write, 'Dars 2 · ustoz yozadi', False),
    ('learn', 'LessonAsk.dc.html', lesson_ask, 'Dars 3 · savol', False), ('learn', 'LessonListen.dc.html', lesson_listen, 'Dars 4 · ovozli javob', False),
    ('learn', 'LessonType.dc.html', lesson_type, 'Dars 4b · yozib javob', False), ('learn', 'LessonHint.dc.html', lesson_hint, 'Dars 5a · maslahat', False),
    ('learn', 'LessonRight.dc.html', lesson_right, 'Dars 5b · to‘g‘ri', False), ('learn', 'LessonExit.dc.html', lesson_exit, 'Darsdan chiqish', False),
    ('learn', 'Report.dc.html', W(V.report), 'AI javobini xabar qilish', False),
    ('practice', 'Flow.dc.html', W(V.flow), '▶ O‘ynab ko‘ring: mashq oqimi', True), ('practice', 'Q.dc.html', W(lambda: V.practice('idle')), 'Savol', False),
    ('practice', 'QSel.dc.html', W(lambda: V.practice('sel')), 'Javob tanlandi', False), ('practice', 'QRight.dc.html', W(lambda: V.practice('right')), 'To‘g‘ri', False),
    ('practice', 'QWrong.dc.html', W(lambda: V.practice('wrong')), 'Xato', False), ('practice', 'Exit.dc.html', W(V.exit_sheet), 'Chiqish', False),
    ('practice', 'Done.dc.html', lambda: fix(V.done()).replace(A['lola'], A['ziyo_cheer']), 'Dars tugadi', False), ('practice', 'GoalDone.dc.html', goal_done, 'Kunlik maqsad bajarildi', False),
    ('practice', 'Streak.dc.html', W(V.streak), 'Seriya', False), ('practice', 'Review.dc.html', review, 'Xatolarni takrorlash', False),
    ('games', 'Games.dc.html', W(V.games), 'O‘yinlar', False), ('games', 'Tower.dc.html', W(V.tower_game), 'Blok minorasi', False),
    ('games', 'Bus.dc.html', W(V.bus_game), 'Qizil avtobus', False), ('games', 'Cards.dc.html', W(V.cards_game), '▶ Juftini top', True),
    ('games', 'Race.dc.html', W(V.race_game), '▶ Tezkor hisob', True), ('games', 'GameWin.dc.html', game_win, 'O‘yin natijasi', False),
    ('tutor', 'Tutors.dc.html', tutors, 'Ustoz', False), ('tutor', 'AskTutor.dc.html', ask_tutor, 'Ustozdan so‘rash', False),
    ('me', 'Profile.dc.html', W(V.profile), 'Profil', False), ('me', 'Achievements.dc.html', achievements, 'Yutuqlar', False),
    ('me', 'Settings.dc.html', lambda: fix(V.settings()).replace('PIN bilan himoyalangan', 'PIN bilan himoyalangan').replace(f'{ibtn("back", "Orqaga", "Profile.dc.html")}', f'{ibtn("back", "Orqaga", "Profile.dc.html")}'), 'Sozlamalar', False),
    ('me', 'ParentPin.dc.html', parent_pin, 'Ota-ona PIN', False), ('me', 'ParentDash.dc.html', parent_dash, 'Ota-ona paneli', False),
    ('system', 'Offline.dc.html', offline, 'Internet yo‘q', False), ('system', 'AIError.dc.html', ai_error, 'Ustoz eshitmadi', False),
    ('system', 'AllDone.dc.html', all_done, 'Bugungi reja tugadi', False), ('system', 'Update.dc.html', update_needed, 'Yangilash kerak', False)]
PAGES = [dict(id='onboard', name='1 · Kirish'), dict(id='learn', name='2 · O‘rganish va dars'), dict(id='practice', name='3 · Mashq va mukofot'),
         dict(id='games', name='4 · O‘yinlar'), dict(id='tutor', name='5 · Ustoz'), dict(id='me', name='6 · Profil va ota-ona'), dict(id='system', name='7 · Holatlar')]

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    boards = {}; order = []; col = {}
    for pg, f, fn, title, inter in BOARDS:
        k = col.get(pg, 0); col[pg] = k + 1
        x = (k % 7) * 470; y = (k // 7) * 1084
        boards[f] = dict(x=x, y=y, w=390, h=844, title=title, page=pg, is_interactive=True)
        order.append(f)
        s = fn()
        # links to screens that don't exist in this canvas go nowhere
        s = s.replace('href="Tutors.dc.html"', 'href="Tutors.dc.html"').replace('href="Lesson.dc.html"', 'href="LessonIntro.dc.html"')
        open(OUT + f, 'w').write(s)
    notes = {}
    for p in PAGES:
        n = col[p['id']]
        notes['t_' + p['id']] = dict(x=0, y=-300, text='Buddy — ' + p['name'].split(' · ')[1], kind='title1', maxW=max(860, min(7, n) * 470 - 80), page=p['id'])
    notes['sys'] = dict(x=0, y=((col['learn'] - 1) // 7 + 1) * 1084, w=560, size='s', fill='blue', page='learn', text='Dizayn tizimi\n\n• Oq fon, 2px #E5E7EB chiziq, har bosiladigan narsada 4px pastki qirra. Gradient yo‘q.\n• Faqat Nunito 700–900. Tugmalar KATTA HARF 16/900, 52px.\n• Yashil = tekshirish/davom/to‘g‘ri. Ko‘k = brend, tanlov. Amber = xato (hech qachon qizil). Olov rang = seriya. Oltin = XP.\n• Dars — voksel sinfxona: haqiqiy 3D ustoz doskaga o‘zi yozadi, kamera doskaga yaqinlashadi.\n• Bitta asosiy tugma; dars va o‘yinlar to‘liq ekran, ✕ + progress.')
    canvas = dict(v=3, createdOnFiles=dict(v=1, at='2026-11-30T18:40:00Z'), title='Buddy — to‘liq ilova mockupi', launch=dict(view='canvas', page='learn'), pages=PAGES,
                  boards=boards, order=order, notes=notes, designSystems=[])
    json.dump(canvas, open(OUT + 'canvas.json', 'w'), ensure_ascii=False)
    print(len(order), 'boards')
