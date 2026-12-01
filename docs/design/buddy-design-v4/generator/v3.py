import sys, json, os
sys.path.insert(0, '/home/claude/gen')
from v3ds import *

OUT = '/home/claude/v3/project/'

# ======================= ONBOARDING =======================
def welcome():
    return page('Buddy — Xush kelibsiz', f'''
<div style="position:absolute;left:0;top:0;width:390px;height:500px;overflow:hidden;background:#8fcbfb"><img src="{A['map']}" alt="Buddy dunyosi: fanlar orollari" style="width:390px;height:585px;object-fit:cover;margin-top:-40px;display:block"></div>
<img src="{A['lola']}" alt="" class="float" style="position:absolute;left:208px;top:214px;height:132px">
<section style="position:absolute;left:0;right:0;top:470px;bottom:0;box-sizing:border-box;padding:30px 24px 28px;background:#fff;border-radius:28px 28px 0 0;display:flex;flex-direction:column">
<div style="font:900 40px/1 {FONT};color:{BLUE};letter-spacing:-.02em">buddy</div>
<h1 style="margin:12px 0 8px;font:900 24px/1.25 {FONT}">Ustozing bilan har kuni bir qadam.</h1>
<p style="margin:0;font:700 16px/1.5 {FONT};color:{MUT}">Matematika, fizika va ingliz tili — o‘yin kabi, o‘zbek tilida.</p>
<div style="flex:1"></div>
<div style="display:flex;flex-direction:column;gap:14px">{btn("Boshlash", "OnbTutor.dc.html")}{btn("Menda hisob bor", "#", "secondary")}</div>
</section>''')

def onb_shell(title, step, pct, question, body, cta_href, cta_enabled=True, back='Welcome.dc.html'):
    return page(f'Buddy — {title}', f'''
<header style="position:absolute;left:12px;right:16px;top:12px;display:flex;align-items:center;gap:10px">{ibtn("back", "Orqaga", back)}{progress(pct)}</header>
<div style="position:absolute;left:20px;right:20px;top:84px">{speech(question, size=72)}</div>
<div style="position:absolute;left:20px;right:20px;top:196px">{body}</div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;border-top:2px solid {LINE};background:#fff">{btn("Davom etish", cta_href, "primary" if cta_enabled else "disabled")}</footer>''')

def onb_tutor():
    def row(img, name, role, sel, note):
        bd = f'2px solid {"#84aef7" if sel else LINE2}'; bg = BLUE_L if sel else '#fff'; sh = '#84aef7' if sel else LINE2
        return f'''<div style="display:flex;align-items:center;gap:12px;padding:10px 12px;border:{bd};border-radius:18px;background:{bg};box-shadow:0 4px 0 {sh}">
<div style="width:68px;height:68px;border-radius:14px;background:{"#fff" if sel else BG2};overflow:hidden;flex:none"><img src="{img}" alt="" style="width:68px;height:110px;object-fit:cover;object-position:top"></div>
<button aria-pressed="{str(sel).lower()}" style="flex:1;text-align:left;border:0;background:transparent;padding:0;cursor:pointer"><span style="display:block;font:900 18px {FONT};color:{BLUE if sel else INK}">{name}</span><span style="display:block;font:700 13px {FONT};color:{MUT}">{role}</span><span style="display:block;margin-top:2px;font:800 12px {FONT};color:{INK2}">{note}</span></button>
<a href="#" aria-label="{name} ovozini eshitish" class="t" style="width:44px;height:44px;border-radius:12px;border:2px solid {LINE2};box-shadow:0 3px 0 {LINE2};background:#fff;color:{BLUE};display:flex;align-items:center;justify-content:center">{ic("speaker", 22)}</a></div>'''
    body = f'''<div style="display:flex;flex-direction:column;gap:12px">{row(A["lola"], "Lola", "Mehribon va sabrli", False, "Kasrlarni pitsa bilan tushuntiradi")}{row(A["blok"], "Blokbek", "Quvnoq va tez", False, "Har bir misolni o‘yinga aylantiradi")}{row(A["ziyo"], "Ziyo", "Sokin va aniq", True, "Fizikani tajriba bilan ko‘rsatadi")}</div>
<p style="margin:16px 2px 0;font:700 13px {FONT};color:{MUT}">Ustozni keyin Profil bo‘limida almashtirish mumkin.</p>'''
    return onb_shell('Ustoz tanlash', 1, 25, 'Salom! Kim bilan o‘rganishni xohlaysan?', body, 'OnbGrade.dc.html')

def onb_grade():
    opts = [('5-sinf', '10–11 yosh', False), ('6-sinf', '11–12 yosh', False), ('7-sinf', '12–13 yosh', True), ('8-sinf', '13–14 yosh', False), ('9-sinf', '14–15 yosh', False)]
    rows = ''
    for t, a, sel in opts:
        bd = '#84aef7' if sel else LINE2; bg = BLUE_L if sel else '#fff'
        rows += f'<button aria-pressed="{str(sel).lower()}" class="t" style="width:100%;height:56px;display:flex;align-items:center;padding:0 16px;border-radius:16px;border:2px solid {bd};background:{bg};box-shadow:0 4px 0 {bd};cursor:pointer"><span style="flex:1;text-align:left;font:900 17px {FONT};color:{BLUE if sel else INK}">{t}</span><span style="font:800 13px {FONT};color:{MUT}">{a}</span></button>'
    body = f'''<div style="display:flex;flex-direction:column;gap:10px">{rows}</div>
<a href="#" style="display:block;margin-top:16px;text-align:center;font:900 14px {FONT};color:{BLUE};letter-spacing:.04em">BILMAYMAN — QISQA TEST QILAMAN</a>'''
    return onb_shell('Sinf tanlash', 2, 50, 'Nechanchi sinfda o‘qiysan?', body, 'OnbGoal.dc.html', back='OnbTutor.dc.html')

def onb_goal():
    opts = [('Yengil', '5 daqiqa', '10 XP', False), ('O‘rtacha', '10 daqiqa', '20 XP', True), ('Jiddiy', '15 daqiqa', '30 XP', False), ('Kuchli', '20 daqiqa', '50 XP', False)]
    rows = ''
    for n, t, xp, s in opts:
        bd = '#84aef7' if s else LINE2; bg = BLUE_L if s else '#fff'
        rows += f'<button aria-pressed="{str(s).lower()}" class="t" style="width:100%;height:60px;display:flex;align-items:center;gap:12px;padding:0 16px;border-radius:16px;border:2px solid {bd};background:{bg};box-shadow:0 4px 0 {bd};cursor:pointer"><span style="flex:1;text-align:left;font:900 17px {FONT};color:{BLUE if s else INK}">{n}</span><span style="font:800 14px {FONT};color:{MUT}">{t} · {xp}</span></button>'
    body = f'<div style="display:flex;flex-direction:column;gap:10px">{rows}</div><div style="margin-top:16px;display:flex;align-items:center;gap:10px;padding:12px 14px;border-radius:14px;background:{BG2};font:700 13px/1.4 {FONT};color:{INK2}">{ic("bell", 20, 2.4, BLUE)}Har kuni shu vaqtda eslatamiz. Ota-onang buni o‘chirib qo‘yishi mumkin.</div>'
    return onb_shell('Kunlik maqsad', 3, 75, 'Kuniga qancha vaqt o‘rganmoqchisan?', body, 'Main.dc.html', back='OnbGrade.dc.html')

# ======================= LEARN =======================
def island(name, sub, col, x, y, href='#', locked=False, pct=None):
    lead = f'<span style="width:28px;height:28px;border-radius:50%;background:{BG2};color:#8a93a3;display:flex;align-items:center;justify-content:center">{ic("lock", 15)}</span>' if locked else f'<span style="width:28px;height:28px;border-radius:9px;background:{col}"></span>'
    return f'<a href="{href}" class="t" style="position:absolute;left:{x}px;top:{y}px;display:flex;align-items:center;gap:8px;padding:7px 12px 7px 8px;border-radius:14px;background:#fff;border:2px solid {LINE};box-shadow:0 4px 0 {LINE}">{lead}<span style="display:flex;flex-direction:column;line-height:1.1"><span style="font:900 14px {FONT};color:{INK}">{name}</span><span style="font:800 11px {FONT};color:{MUT}">{sub}</span></span></a>'

def ring(val, total, size=56, col=FLAME):
    import math
    r = size / 2 - 5; c = 2 * math.pi * r; off = c * (1 - val / total)
    return f'<svg width="{size}" height="{size}" viewBox="0 0 {size} {size}" role="img" aria-label="Kunlik maqsad: {val} / {total} XP"><circle cx="{size/2}" cy="{size/2}" r="{r}" fill="none" stroke="{LINE}" stroke-width="7"/><circle cx="{size/2}" cy="{size/2}" r="{r}" fill="none" stroke="{col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="{c:.1f}" stroke-dashoffset="{off:.1f}" transform="rotate(-90 {size/2} {size/2})"/><text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" font-family="Nunito,sans-serif" font-weight="900" font-size="13" fill="{INK}">{val}</text></svg>'

def home():
    return page('Buddy — Bosh sahifa', f'''
{topbar()}
<img src="{A['map']}" alt="Fanlar orollari: Matematika, Fizika, Ingliz tili, Kimyo" style="position:absolute;left:0;top:40px;width:390px;height:585px">
{island('Kimyo', 'Tez orada', SUBJ['chem'][0], 36, 240, locked=True)}
{island('Fizika', '30% · Tezlik', SUBJ['phys'][0], 236, 276)}
{island('Matematika', '62% · Kasrlar', SUBJ['math'][0], 24, 438, 'Subject.dc.html')}
{island('Ingliz tili', '12% · Beta', SUBJ['eng'][0], 226, 540)}
<section aria-label="Bugungi dars" style="position:absolute;left:0;right:0;top:600px;bottom:76px;padding:16px 18px 0;box-sizing:border-box;background:#fff;border-top:2px solid {LINE};border-radius:24px 24px 0 0">
<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px">{topic_glyph("kasr", SUBJ["math"][0]).replace('width="64" height="64"', 'width="52" height="52"')}
<div style="flex:1;min-width:0"><div style="font:900 12px {FONT};color:{BLUE};letter-spacing:.06em">KASRLAR · 3-DARS</div><div style="font:900 19px/1.2 {FONT}">Kasrlarni qo‘shish</div></div>{ring(12, 20)}</div>
{btn("Darsni boshlash", "Lesson.dc.html", "primary", None, 54)}
</section>
{tabs('home')}''')

def subject():
    units = [('1-bo‘lim', 'Kasrlar', 'kasr', 62, SUBJ['math'], 'open'), ('2-bo‘lim', 'Foizlar', 'foiz', 0, ('#0e9f8f', '#0a7a6e'), 'next'),
             ('3-bo‘lim', 'Tenglamalar', 'tenglama', 0, None, 'lock'), ('4-bo‘lim', 'Geometriya', 'geo', 0, None, 'lock')]
    cards = ''
    for u, name, g, p, cols, st in units:
        if st == 'lock':
            cards += f'<div style="display:flex;align-items:center;gap:14px;padding:14px;border:2px solid {LINE};border-radius:18px;background:{BG2}"><div style="opacity:.55">{topic_glyph(g, "#9aa1ad")}</div><div style="flex:1"><div style="font:900 12px {FONT};color:#8a93a3;letter-spacing:.06em">{u.upper()}</div><div style="font:900 18px {FONT};color:#8a93a3">{name}</div></div><span style="color:#9aa1ad">{ic("lock", 22)}</span></div>'
        else:
            c, cd = cols
            bar = f'<div style="display:flex;align-items:center;gap:8px;margin-top:8px">{progress(p, GOLD, 12, "#ffffff40")}<span style="font:900 12px {FONT};color:#fff">{p}%</span></div>' if p else f'<div style="margin-top:6px;font:800 13px {FONT};color:#ffffffd9">9 dars · keyingi bo‘lim</div>'
            act = 'Davom etish' if p else 'Boshlash'
            cards += f'''<div style="padding:16px;border-radius:18px;background:{c};box-shadow:0 4px 0 {cd};color:#fff">
<div style="display:flex;align-items:center;gap:14px">{topic_glyph(g, cd)}<div style="flex:1;min-width:0"><div style="font:900 12px {FONT};letter-spacing:.06em;opacity:.85">{u.upper()}</div><div style="font:900 20px {FONT}">{name}</div>{bar}</div></div>
<a href="{"Path.dc.html" if p else "#"}" class="t" style="margin-top:14px;height:46px;display:flex;align-items:center;justify-content:center;border-radius:14px;background:#fff;color:{c};box-shadow:0 4px 0 {cd};font:900 15px {FONT};letter-spacing:.06em;text-transform:uppercase">{act}</a></div>'''
    return page('Buddy — Matematika bo‘limlari', f'''
<header style="position:absolute;left:0;right:0;top:0;height:64px;padding:0 12px;box-sizing:border-box;display:flex;align-items:center;gap:6px;border-bottom:2px solid {LINE};background:#fff">{ibtn("back", "Orqaga", "Main.dc.html")}<div style="flex:1"><div style="font:900 18px {FONT}">Matematika</div><div style="font:800 12px {FONT};color:{MUT}">7-sinf · Lola bilan</div></div>{stat("bolt", "320", "#d99a00", "320 XP")}</header>
<div style="position:absolute;left:16px;right:16px;top:80px;display:flex;flex-direction:column;gap:14px">{cards}</div>
{tabs('map')}''')

PATH_NODES = [(229, 507, 'done'), (162, 463, 'done'), (260, 411, 'now'), (141, 366, 'next'), (265, 320, 'next'), (158, 274, 'lock'), (267, 240, 'lock'), (165, 206, 'lock'), (197, 96, 'boss')]
def path_screen():
    nm = ''
    for i, (x, y, st) in enumerate(PATH_NODES, 1):
        y += 64
        if st == 'done': bg, sh, col, icn, s = GOLD, '#c98f00', '#fff', 'check', 54
        elif st == 'now': bg, sh, col, icn, s = GREEN, GREEN_D, '#fff', 'star', 66
        elif st == 'next': bg, sh, col, icn, s = '#e5e7eb', '#b9bfca', '#9aa1ad', 'star', 54
        elif st == 'boss': bg, sh, col, icn, s = '#e5e7eb', '#b9bfca', '#9aa1ad', 'trophy', 60
        else: bg, sh, col, icn, s = '#e5e7eb', '#b9bfca', '#9aa1ad', 'lock', 50
        label = {'done': 'bajarilgan', 'now': 'hozirgi dars', 'next': 'keyingi', 'lock': 'yopiq', 'boss': 'bo‘lim sinovi, yopiq'}[st]
        nm += f'<button aria-label="{i}-dars, {label}" class="t" style="position:absolute;left:{x - s // 2}px;top:{y - s // 2}px;width:{s}px;height:{s}px;border-radius:50%;border:4px solid #fff;background:{bg};box-shadow:0 5px 0 {sh},0 0 0 2px {sh}33;color:{col};display:flex;align-items:center;justify-content:center;padding:0;cursor:pointer">{ic(icn, int(s * .45), 2.8)}</button>'
    cx, cy = PATH_NODES[2][0], PATH_NODES[2][1] + 64
    pop = f'''<div class="pop" style="position:absolute;left:86px;top:{cy + 44}px;width:284px;padding:14px;border-radius:18px;background:{GREEN};box-shadow:0 4px 0 {GREEN_D};color:#fff;z-index:4">
<span style="position:absolute;left:{cx - 86 - 9}px;top:-9px;width:18px;height:18px;background:{GREEN};transform:rotate(45deg)"></span>
<div style="font:900 17px {FONT}">Kasrlarni qo‘shish</div><div style="font:800 13px {FONT};opacity:.9;margin:2px 0 12px">3 / 9 dars · 6 daqiqa · +40 XP</div>
<a href="Lesson.dc.html" class="t" style="height:46px;display:flex;align-items:center;justify-content:center;border-radius:14px;background:#fff;color:{GREEN};box-shadow:0 4px 0 {GREEN_D};font:900 15px {FONT};letter-spacing:.06em">BOSHLASH</a></div>'''
    start = f'<div class="nudge" style="position:absolute;left:{cx}px;top:{cy - 64}px;transform:translateX(-50%);padding:7px 12px;border-radius:12px;background:#fff;border:2px solid {LINE};font:900 13px {FONT};color:{GREEN};letter-spacing:.06em;white-space:nowrap;z-index:3">BOSHLASH</div>'
    return page('Buddy — Kasrlar yo‘li', f'''
<img src="{A['tower']}" alt="Kasrlar minorasi: lagunadan qal’agacha yo‘l" style="position:absolute;left:0;top:64px;width:390px;height:585px">
<header style="position:absolute;left:12px;right:12px;top:12px;height:64px;padding:0 8px 0 16px;box-sizing:border-box;display:flex;align-items:center;gap:10px;border-radius:18px;background:{BLUE};box-shadow:0 4px 0 {BLUE_D};color:#fff;z-index:5">
<div style="flex:1"><div style="font:900 12px {FONT};letter-spacing:.06em;opacity:.85">1-BO‘LIM · 1-QISM</div><div style="font:900 18px {FONT}">Kasrlar</div></div>
<a href="#" aria-label="Qo‘llanma" class="t" style="width:46px;height:46px;border-radius:14px;border:2px solid #ffffff59;display:flex;align-items:center;justify-content:center;color:#fff">{ic("map", 24)}</a></header>
{nm}{start}{pop}
{tabs('map')}''', bg='#7fc0fb')

def lesson():
    return page('Buddy — Dars', f'''
<div style="position:absolute;left:0;top:0;width:390px;height:360px;overflow:hidden;background:#f3e6d2"><img src="{A['room']}" alt="Sinfxona: Lola doska oldida, doskada ‘Oddiy kasrlar’" style="width:390px;display:block;margin-top:66px"></div>
<header style="position:absolute;left:0;right:0;top:0;height:68px;padding:0 10px;box-sizing:border-box;display:flex;align-items:center;gap:8px;background:#fff;border-bottom:2px solid {LINE}">{ibtn("x", "Darsni yopish", "Exit.dc.html")}{progress(42)}{ibtn("more", "Ko‘proq", "Report.dc.html")}</header>
<section style="position:absolute;left:0;right:0;top:340px;bottom:0;padding:20px 20px 28px;box-sizing:border-box;background:#fff;border-radius:24px 24px 0 0;display:flex;flex-direction:column;gap:14px">
<div style="display:flex;align-items:center;justify-content:space-between"><span style="font:900 12px {FONT};color:{BLUE};letter-spacing:.06em">KASRLAR · 3-DARS · 3/7</span>
<a href="Report.dc.html" aria-label="Bu javob haqida xabar berish" style="display:flex;align-items:center;gap:4px;color:{MUT};font:800 12px {FONT}">{ic("flag", 16, 2.4)}Xabar</a></div>
<div style="padding:14px 16px;border:2px solid {LINE};border-radius:18px;font:800 17px/1.5 {FONT}">
<a href="#" aria-label="Qayta tinglash" style="float:left;margin:2px 10px 0 0;color:{BLUE}">{ic("speaker", 26)}</a>Maxrajlar bir xil bo‘lsa, faqat suratlarni qo‘shamiz: <b>1/5 + 2/5 = 3/5</b>. Endi sen ayt: 2/7 + 3/7 nechaga teng?</div>
<div style="flex:1"></div>
<div style="display:flex;gap:12px">
<a href="Q.dc.html" class="t" style="flex:1;height:60px;display:flex;align-items:center;justify-content:center;gap:10px;border-radius:18px;background:{BLUE};color:#fff;box-shadow:0 4px 0 {BLUE_D};font:900 16px {FONT};letter-spacing:.04em">{ic("mic", 24)}BOSIB GAPIR</a>
<a href="Q.dc.html" aria-label="Javobni yozish" class="t" style="width:60px;height:60px;border-radius:18px;border:2px solid {LINE2};box-shadow:0 4px 0 {LINE2};display:flex;align-items:center;justify-content:center;color:{INK}">{ic("kb", 26)}</a></div>
<p style="margin:0;text-align:center;font:700 13px {FONT};color:{MUT}">Tushunmasang, istalgan payt so‘ra: “yana tushuntir”</p>
</section>''')

def report():
    base = lesson()
    inner = base[base.index('<div style="width:390px;height:844px'):]
    inner = inner[inner.index('>') + 1:inner.rindex('</x-dc>')]
    inner = inner[:inner.rindex('</div>')]
    opts = [('Javob noto‘g‘ri', True), ('Tushunarsiz tushuntirdi', False), ('Bolalar uchun mos emas', False), ('Boshqa sabab', False)]
    rad = ''.join(f'<label style="display:flex;align-items:center;gap:12px;height:52px;padding:0 14px;border-radius:14px;border:2px solid {"#84aef7" if s else LINE2};background:{BLUE_L if s else "#fff"};font:800 15px {FONT};color:{BLUE if s else INK};cursor:pointer"><input type="radio" name="r" {"checked" if s else ""} style="width:20px;height:20px;accent-color:{BLUE};margin:0">{t}</label>' for t, s in opts)
    return page('Buddy — Javob haqida xabar', inner + sheet_dim() + f'''
<section class="sheet" role="dialog" aria-label="Javob haqida xabar berish" style="position:absolute;left:0;right:0;bottom:0;padding:12px 20px 28px;background:#fff;border-radius:24px 24px 0 0;z-index:9">
<div style="width:44px;height:5px;border-radius:3px;background:{LINE2};margin:0 auto 14px"></div>
<h2 style="margin:0 0 4px;font:900 20px {FONT}">Nima noto‘g‘ri edi?</h2>
<p style="margin:0 0 14px;font:700 14px {FONT};color:{MUT}">Ustozning oxirgi javobini tekshiramiz. Rahmat!</p>
<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px">{rad}</div>
<label style="display:block;font:800 13px {FONT};color:{INK2};margin-bottom:6px" for="rtxt">Izoh (ixtiyoriy)</label>
<textarea id="rtxt" rows="2" placeholder="Masalan: 2/7 + 3/7 = 5/14 dedi" style="width:100%;box-sizing:border-box;border:2px solid {LINE2};border-radius:14px;padding:10px 12px;font:700 15px {FONT};resize:none;margin-bottom:14px"></textarea>
{btn("Yuborish", "Lesson.dc.html", "blue")}</section>''')

# ======================= PRACTICE =======================
Q_OPTS = ['2/7', '5/7', '5/14', '3/7']
def q_visual():
    return f'<div style="display:flex;align-items:center;justify-content:center;gap:14px;padding:14px;border:2px solid {LINE};border-radius:18px">{pie(102.9, 72)}<span style="font:900 28px {FONT};color:{MUT}">+</span>{pie(154.3, 72)}<span style="font:900 28px {FONT};color:{MUT}">=</span><span style="width:72px;height:72px;border-radius:50%;border:3px dashed {LINE2};display:flex;align-items:center;justify-content:center;font:900 26px {FONT};color:#9aa1ad">?</span></div>'

def practice(state):
    sel = {'idle': None, 'sel': 1, 'right': 1, 'wrong': 0}[state]
    tiles = ''
    for i, t in enumerate(Q_OPTS):
        st = 'idle'
        if state == 'sel' and i == sel: st = 'sel'
        if state == 'right': st = 'right' if i == 1 else 'dim'
        if state == 'wrong': st = 'wrong' if i == 0 else ('right' if i == 1 else 'dim')
        tiles += choice(t, st, 80, size=28)
    if state in ('idle', 'sel'):
        foot = f'<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;border-top:2px solid {LINE};background:#fff">{btn("Tekshirish", "QRight.dc.html" if state == "sel" else "#", "primary" if state == "sel" else "disabled")}</footer>'
    elif state == 'right':
        foot = f'''<footer class="sheet" style="position:absolute;left:0;right:0;bottom:0;padding:18px 20px 28px;background:{GREEN_L}">
<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px"><span class="pop" style="width:44px;height:44px;border-radius:50%;background:#fff;color:{GREEN};display:flex;align-items:center;justify-content:center">{ic("check", 28, 3.4)}</span>
<div style="flex:1"><div style="font:900 22px {FONT};color:{GREEN_T}">Barakalla!</div><div style="font:800 14px {FONT};color:{GREEN_T}">3 ta ketma-ket to‘g‘ri · +10 XP</div></div>
<a href="Report.dc.html" aria-label="Xabar berish" style="color:{GREEN_T}">{ic("flag", 24)}</a></div>
{btn("Davom etish", "Done.dc.html")}</footer>'''
    else:
        foot = f'''<footer class="sheet" style="position:absolute;left:0;right:0;bottom:0;padding:18px 20px 28px;background:{AMBER_L}">
<div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:14px"><img src="{A['face']}" alt="" style="width:44px;height:44px;border-radius:50%;background:#fff;flex:none">
<div style="flex:1"><div style="font:900 20px {FONT};color:{AMBER_T}">To‘g‘ri javob: 5/7</div><div style="font:800 14px/1.4 {FONT};color:{AMBER_T}">Maxraj o‘zgarmaydi — faqat suratlarni qo‘sh: 2 + 3 = 5. Bu savol dars oxirida yana chiqadi.</div></div>
<a href="Report.dc.html" aria-label="Xabar berish" style="color:{AMBER_T}">{ic("flag", 24)}</a></div>
{btn("Tushundim", "Done.dc.html", "amber")}</footer>'''
    combo = f'<span class="pop" style="display:flex;align-items:center;gap:4px;color:{FLAME};font:900 15px {FONT}">{ic("flame", 22)}3</span>' if state == 'right' else ''
    title = {'idle': 'Mashq — savol', 'sel': 'Mashq — javob tanlangan', 'right': 'Mashq — to‘g‘ri javob', 'wrong': 'Mashq — xato javob'}[state]
    return page(f'Buddy — {title}', f'''
<header style="position:absolute;left:10px;right:16px;top:12px;display:flex;align-items:center;gap:10px">{ibtn("x", "Mashqni yopish", "Exit.dc.html")}{progress(40 if state in ("idle", "sel") else 60)}{combo}</header>
<div style="position:absolute;left:20px;right:20px;top:80px">
<div style="font:900 13px {FONT};color:{PURPLE};letter-spacing:.06em">YANGI MASHQ</div>
<h1 style="margin:6px 0 14px;font:900 26px {FONT}">2/7 + 3/7 = ?</h1>
{q_visual()}
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:20px">{tiles}</div></div>
{foot}''')

def done():
    stats = [('JAMI XP', '#d99a00', 'bolt', '+40'), ('ANIQLIK', GREEN, 'target', '80%'), ('VAQT', BLUE, 'clock', '5:42')]
    cards = ''.join(f'<div class="pop" style="flex:1;border-radius:16px;border:2px solid {c};background:{c};overflow:hidden;animation-delay:{.15 * k:.2f}s"><div style="padding:5px 0;text-align:center;font:900 11px {FONT};color:#fff;letter-spacing:.06em">{l}</div><div style="background:#fff;border-radius:13px;height:58px;display:flex;align-items:center;justify-content:center;gap:5px;color:{c};font:900 20px {FONT}">{ic(i, 20)}{v}</div></div>' for k, (l, c, i, v) in enumerate(stats))
    return page('Buddy — Dars tugadi', f'''
<div style="position:absolute;left:0;right:0;top:70px;height:320px;display:flex;justify-content:center">
<img src="{A['base']}" alt="" style="position:absolute;bottom:0;width:250px">
<img src="{A['lola']}" alt="Lola xursand" class="float" style="position:absolute;top:0;height:220px"></div>
<div style="position:absolute;left:24px;right:24px;top:420px;text-align:center">
<h1 style="margin:0;font:900 30px {FONT};color:#d99a00">Dars tugadi!</h1>
<p style="margin:8px 0 0;font:800 16px {FONT};color:{INK2}">Kasrlarni qo‘shishni o‘rganding. Lola sendan faxrlanadi!</p></div>
<div style="position:absolute;left:20px;right:20px;top:540px;display:flex;gap:10px">{cards}</div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px">{btn("Davom etish", "Streak.dc.html")}</footer>''')

def streak():
    days = [('Du', 1), ('Se', 1), ('Ch', 1), ('Pa', 1), ('Ju', 1), ('Sh', 2), ('Ya', 0)]
    row = ''
    for d, s in days:
        if s == 1: cir = f'<span style="width:34px;height:34px;border-radius:50%;background:{FLAME};color:#fff;display:flex;align-items:center;justify-content:center">{ic("check", 18, 3.2)}</span>'
        elif s == 2: cir = f'<span class="pop" style="width:34px;height:34px;border-radius:50%;background:{FLAME};color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 4px #ffe1c9">{ic("flame", 20)}</span>'
        else: cir = f'<span style="width:34px;height:34px;border-radius:50%;background:{LINE}"></span>'
        row += f'<div style="display:flex;flex-direction:column;align-items:center;gap:6px;font:900 12px {FONT};color:{FLAME if s else "#9aa1ad"}">{d}{cir}</div>'
    return page('Buddy — Seriya', f'''
<div style="position:absolute;left:0;right:0;top:110px;display:flex;flex-direction:column;align-items:center">
<div class="pop">{flame_art(6, 130)}</div>
<div style="margin-top:6px;font:900 72px/1 {FONT};color:{FLAME}">6</div>
<div style="font:900 24px {FONT};color:{FLAME}">kunlik seriya!</div></div>
<div style="position:absolute;left:20px;right:20px;top:460px">{card(f'<div style="display:flex;justify-content:space-between">{row}</div><p style="margin:14px 0 0;font:800 14px/1.45 {FONT};color:{INK2};text-align:center">Ertaga ham bitta dars qilsang, seriya 7 kunga yetadi.</p>')}</div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;display:flex;flex-direction:column;gap:12px">{btn("Davom etish", "Main.dc.html")}{btn("Eslatmani sozlash", "Settings.dc.html", "ghost", "bell", 44)}</footer>''')

def exit_sheet():
    base = practice('sel')
    inner = base[base.index('<div style="width:390px;height:844px'):]
    inner = inner[inner.index('>') + 1:inner.rindex('</x-dc>')]
    inner = inner[:inner.rindex('</div>')]
    return page('Buddy — Chiqishni tasdiqlash', inner + sheet_dim() + f'''
<section class="sheet" role="dialog" aria-label="Chiqishni tasdiqlash" style="position:absolute;left:0;right:0;bottom:0;padding:24px 20px 28px;background:#fff;border-radius:24px 24px 0 0;z-index:9;text-align:center">
<img src="{A['face']}" alt="" style="width:80px;height:80px;border-radius:50%;background:{BG2}">
<h2 style="margin:12px 0 6px;font:900 21px {FONT}">Hozir chiqib ketasanmi?</h2>
<p style="margin:0 0 20px;font:700 15px/1.45 {FONT};color:{MUT}">Javoblaring saqlanadi. Keyin shu joydan davom ettirasan.</p>
<div style="display:flex;flex-direction:column;gap:12px">{btn("Davom etish", "Q.dc.html", "blue")}{btn("Chiqish", "Path.dc.html", "ghost").replace(f"color:{BLUE}", f"color:{RED}")}</div></section>''')

# ======================= INTERACTIVE FLOW =======================
def flow():
    body = f'''
<sc-if value="{{{{inQuiz}}}}" hint-placeholder-val="{{{{true}}}}">
<header style="position:absolute;left:10px;right:16px;top:12px;display:flex;align-items:center;gap:10px">{ibtn("x", "Yopish", "Path.dc.html")}
<div role="progressbar" aria-label="Mashq" style="flex:1;height:16px;border-radius:16px;background:{LINE};overflow:hidden"><div style="height:100%;width:{{{{pct}}}};border-radius:16px;background:{GREEN};transition:width .4s cubic-bezier(.2,.9,.3,1.2)"></div></div>
<sc-if value="{{{{showCombo}}}}" hint-placeholder-val="{{{{false}}}}"><span class="pop" style="display:flex;align-items:center;gap:4px;color:{FLAME};font:900 15px {FONT}">{ic("flame", 22)}{{{{combo}}}}</span></sc-if></header>
<div style="position:absolute;left:20px;right:20px;top:80px">
<div style="font:900 13px {FONT};color:{PURPLE};letter-spacing:.06em">{{{{kind}}}}</div>
<h1 style="margin:6px 0 14px;font:900 26px {FONT}">{{{{prompt}}}}</h1>
<sc-if value="{{{{showPie}}}}" hint-placeholder-val="{{{{false}}}}"><div style="display:flex;justify-content:center;padding:14px;border:2px solid {LINE};border-radius:18px;margin-bottom:6px">{pie(270, 96)}</div></sc-if>
<sc-if value="{{{{showSum}}}}" hint-placeholder-val="{{{{true}}}}">{q_visual()}</sc-if>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:20px">
<sc-for list="{{{{opts}}}}" as="o" hint-placeholder-count="4"><button onClick="{{{{o.pick}}}}" aria-pressed="{{{{o.pressed}}}}" class="t" style="min-height:80px;border-radius:16px;border:2px solid {{{{o.bd}}}};background:{{{{o.bg}}}};box-shadow:0 4px 0 {{{{o.bd}}}};color:{{{{o.col}}}};font:900 28px {FONT};cursor:pointer">{{{{o.t}}}}</button></sc-for>
</div></div>
<sc-if value="{{{{showCheck}}}}" hint-placeholder-val="{{{{true}}}}"><footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;border-top:2px solid {LINE};background:#fff">
<button onClick="{{{{check}}}}" class="t" style="width:100%;height:52px;border:0;border-radius:16px;background:{{{{checkBg}}}};color:{{{{checkCol}}}};box-shadow:0 4px 0 {{{{checkSh}}}};font:900 16px {FONT};letter-spacing:.06em;cursor:pointer">TEKSHIRISH</button></footer></sc-if>
<sc-if value="{{{{showRight}}}}" hint-placeholder-val="{{{{false}}}}"><footer class="sheet" style="position:absolute;left:0;right:0;bottom:0;padding:18px 20px 28px;background:{GREEN_L}">
<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px"><span class="pop" style="width:44px;height:44px;border-radius:50%;background:#fff;color:{GREEN};display:flex;align-items:center;justify-content:center">{ic("check", 28, 3.4)}</span>
<div><div style="font:900 22px {FONT};color:{GREEN_T}">{{{{praise}}}}</div><div style="font:800 14px {FONT};color:{GREEN_T}">+10 XP</div></div></div>
<button onClick="{{{{next}}}}" class="t" style="width:100%;height:52px;border:0;border-radius:16px;background:{GREEN};color:#fff;box-shadow:0 4px 0 {GREEN_D};font:900 16px {FONT};letter-spacing:.06em;cursor:pointer">DAVOM ETISH</button></footer></sc-if>
<sc-if value="{{{{showWrong}}}}" hint-placeholder-val="{{{{false}}}}"><footer class="sheet" style="position:absolute;left:0;right:0;bottom:0;padding:18px 20px 28px;background:{AMBER_L}">
<div style="display:flex;align-items:flex-start;gap:12px;margin-bottom:14px"><img src="{A['face']}" alt="" style="width:44px;height:44px;border-radius:50%;background:#fff;flex:none">
<div><div style="font:900 20px {FONT};color:{AMBER_T}">To‘g‘ri javob: {{{{answer}}}}</div><div style="font:800 14px/1.4 {FONT};color:{AMBER_T}">{{{{why}}}}</div></div></div>
<button onClick="{{{{next}}}}" class="t" style="width:100%;height:52px;border:0;border-radius:16px;background:{AMBER};color:#fff;box-shadow:0 4px 0 {AMBER_D};font:900 16px {FONT};letter-spacing:.06em;cursor:pointer">TUSHUNDIM</button></footer></sc-if>
</sc-if>
<sc-if value="{{{{isDone}}}}" hint-placeholder-val="{{{{false}}}}">
<div style="position:absolute;left:0;right:0;top:70px;height:320px;display:flex;justify-content:center"><img src="{A['base']}" alt="" style="position:absolute;bottom:0;width:250px"><img src="{A['lola']}" alt="Lola xursand" class="float" style="position:absolute;top:0;height:220px"></div>
<div style="position:absolute;left:24px;right:24px;top:420px;text-align:center"><h1 style="margin:0;font:900 30px {FONT};color:#d99a00">Dars tugadi!</h1><p style="margin:8px 0 0;font:800 16px {FONT};color:{INK2}">{{{{doneLine}}}}</p></div>
<div style="position:absolute;left:20px;right:20px;top:540px;display:flex;gap:10px">
<div class="pop" style="flex:1;border-radius:16px;border:2px solid #d99a00;background:#d99a00;overflow:hidden"><div style="padding:5px 0;text-align:center;font:900 11px {FONT};color:#fff">JAMI XP</div><div style="background:#fff;border-radius:13px;height:58px;display:flex;align-items:center;justify-content:center;color:#d99a00;font:900 20px {FONT}">+{{{{xp}}}}</div></div>
<div class="pop" style="flex:1;border-radius:16px;border:2px solid {GREEN};background:{GREEN};overflow:hidden"><div style="padding:5px 0;text-align:center;font:900 11px {FONT};color:#fff">ANIQLIK</div><div style="background:#fff;border-radius:13px;height:58px;display:flex;align-items:center;justify-content:center;color:{GREEN};font:900 20px {FONT}">{{{{acc}}}}</div></div>
<div class="pop" style="flex:1;border-radius:16px;border:2px solid {BLUE};background:{BLUE};overflow:hidden"><div style="padding:5px 0;text-align:center;font:900 11px {FONT};color:#fff">SAVOLLAR</div><div style="background:#fff;border-radius:13px;height:58px;display:flex;align-items:center;justify-content:center;color:{BLUE};font:900 20px {FONT}">{{{{score}}}}</div></div></div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;display:flex;flex-direction:column;gap:12px">
<button onClick="{{{{toStreak}}}}" class="t" style="width:100%;height:52px;border:0;border-radius:16px;background:{GREEN};color:#fff;box-shadow:0 4px 0 {GREEN_D};font:900 16px {FONT};letter-spacing:.06em;cursor:pointer">DAVOM ETISH</button></footer>
</sc-if>
<sc-if value="{{{{isStreak}}}}" hint-placeholder-val="{{{{false}}}}">
<div style="position:absolute;left:0;right:0;top:110px;display:flex;flex-direction:column;align-items:center"><div class="pop">{flame_art(6, 130)}</div><div style="margin-top:6px;font:900 72px/1 {FONT};color:{FLAME}">6</div><div style="font:900 24px {FONT};color:{FLAME}">kunlik seriya!</div></div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;display:flex;flex-direction:column;gap:12px">
<button onClick="{{{{restart}}}}" class="t" style="width:100%;height:52px;border:0;border-radius:16px;background:{GREEN};color:#fff;box-shadow:0 4px 0 {GREEN_D};font:900 16px {FONT};letter-spacing:.06em;cursor:pointer">YANA BIR DARS</button></footer>
</sc-if>'''
    js = '''
class Component extends DCLogic {
  constructor(p) { super(p); this.state = { i: 0, sel: -1, phase: 'answer', right: 0, combo: 0, queue: [0, 1, 2, 3, 4], missed: [], screen: 'quiz' }; }
  qs() { return [
    { kind: 'YANGI MASHQ', p: '2/7 + 3/7 = ?', o: ['2/7', '5/7', '5/14', '3/7'], a: 1, v: 'sum', w: 'Maxraj o‘zgarmaydi — suratlarni qo‘sh: 2 + 3 = 5.' },
    { kind: 'RASMGA QARA', p: 'Doiraning qancha qismi bo‘yalgan?', o: ['1/4', '2/4', '3/4', '4/3'], a: 2, v: 'pie', w: 'Doira 4 bo‘lak, 3 tasi bo‘yalgan: 3/4.' },
    { kind: 'HISOBLA', p: '1/5 + 2/5 = ?', o: ['3/10', '3/5', '2/5', '1/5'], a: 1, v: 'none', w: '1 + 2 = 3, maxraj 5 qoladi: 3/5.' },
    { kind: 'SOLISHTIR', p: 'Qaysi kasr katta?', o: ['3/8', '5/8'], a: 1, v: 'none', w: 'Maxrajlar teng — surati katta kasr katta: 5/8.' },
    { kind: 'HISOBLA', p: '4/9 − 1/9 = ?', o: ['3/9', '5/9', '3/0', '4/8'], a: 0, v: 'none', w: 'Ayirishda ham maxraj o‘zgarmaydi: 4 − 1 = 3.' } ]; }
  pick(k) { if (this.state.phase === 'answer') this.setState({ sel: k }); }
  check() { const s = this.state; if (s.sel < 0) return; const q = this.qs()[s.queue[s.i]]; const ok = s.sel === q.a;
    this.setState({ phase: ok ? 'right' : 'wrong', right: s.right + (ok ? 1 : 0), combo: ok ? s.combo + 1 : 0,
      queue: ok || s.missed.indexOf(s.queue[s.i]) >= 0 ? s.queue : s.queue.concat([s.queue[s.i]]), missed: ok ? s.missed : s.missed.concat([s.queue[s.i]]) }); }
  next() { const s = this.state; if (s.i + 1 >= s.queue.length) { this.setState({ screen: 'done' }); return; } this.setState({ i: s.i + 1, sel: -1, phase: 'answer' }); }
  renderVals() {
    const s = this.state, Q = this.qs(), q = Q[s.queue[Math.min(s.i, s.queue.length - 1)]];
    const opts = q.o.map((t, k) => { let bg = '#ffffff', bd = '#d5d9e0', col = '#1b1f2a';
      if (s.phase === 'answer' && s.sel === k) { bg = '#eaf1fe'; bd = '#84aef7'; col = '#2563eb'; }
      if (s.phase !== 'answer') { if (k === q.a) { bg = '#e7f6ea'; bd = '#7cc98d'; col = '#145a26'; } else if (k === s.sel) { bg = '#fff3e0'; bd = '#f2c27c'; col = '#7a3f02'; } else { bd = '#e5e7eb'; col = '#b6bcc6'; } }
      return { t, bg, bd, col, pressed: s.sel === k ? 'true' : 'false', pick: () => this.pick(k) }; });
    const total = s.queue.length, doneN = s.i + (s.phase === 'answer' ? 0 : 1);
    const praise = ['Barakalla!', 'Zo‘r!', 'Ajoyib!', 'Aynan shunday!'][s.i % 4];
    const firstTry = 5 - s.missed.length;
    return { inQuiz: s.screen === 'quiz', isDone: s.screen === 'done', isStreak: s.screen === 'streak',
      kind: q.kind, prompt: q.p, showPie: q.v === 'pie', showSum: q.v === 'sum', opts, pct: Math.round(100 * doneN / total) + '%',
      showCheck: s.phase === 'answer', showRight: s.phase === 'right', showWrong: s.phase === 'wrong', answer: q.o[q.a], why: q.w + (s.phase === 'wrong' ? ' Bu savol yana chiqadi.' : ''), praise,
      showCombo: s.combo >= 2, combo: s.combo,
      checkBg: s.sel < 0 ? '#e5e7eb' : '#1f8a3a', checkCol: s.sel < 0 ? '#9aa1ad' : '#ffffff', checkSh: s.sel < 0 ? '#e5e7eb' : '#156a2b',
      check: () => this.check(), next: () => this.next(),
      xp: 10 * firstTry, acc: Math.round(100 * firstTry / 5) + '%', score: firstTry + '/5',
      doneLine: s.missed.length ? 'Xato qilgan savollaringni ham tuzatding. Zo‘r!' : 'Hammasi birinchi urinishda to‘g‘ri!',
      toStreak: () => this.setState({ screen: 'streak' }), restart: () => this.setState({ i: 0, sel: -1, phase: 'answer', right: 0, combo: 0, queue: [0, 1, 2, 3, 4], missed: [], screen: 'quiz' }) };
  }
}'''
    return page('Buddy — Mashq (o‘ynab ko‘ring)', body, js=js)

# ======================= GAMES =======================
def games():
    def gcard(k, name, sub, href, tag=None, locked=False):
        lk = f'<span style="position:absolute;right:10px;top:10px;width:30px;height:30px;border-radius:10px;background:#ffffff1f;color:#fff;display:flex;align-items:center;justify-content:center">{ic("lock", 16)}</span>' if locked else ''
        tg = f'<span style="position:absolute;left:10px;top:10px;padding:4px 8px;border-radius:8px;background:{GOLD};color:{INK};font:900 10px {FONT};letter-spacing:.04em">{tag}</span>' if tag else ''
        return f'<a href="{href}" class="t" style="position:relative;display:flex;flex-direction:column;border-radius:18px;background:{NAVY2};border:2px solid #2b3290;box-shadow:0 4px 0 #0a0d33;overflow:hidden;color:#fff">{lk}{tg}<div style="height:112px;display:flex;align-items:center;justify-content:center;{"opacity:.45;filter:saturate(.3)" if locked else ""}"><img src="{A[k]}" alt="" style="height:104px"></div><div style="padding:8px 12px 12px"><div style="font:900 15px {FONT}">{name}</div><div style="font:800 12px {FONT};color:#a9b0e3">{sub}</div></div></a>'
    return page('Buddy — O‘yinlar', f'''
<header style="position:absolute;left:0;right:0;top:0;height:64px;padding:0 18px;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #262d86"><h1 style="margin:0;font:900 24px {FONT};color:#fff">O‘yinlar</h1><span style="display:flex;align-items:center;gap:5px;color:{GOLD};font:900 16px {FONT}">{ic("bolt", 22)}320</span></header>
<a href="Tower.dc.html" class="t" style="position:absolute;left:16px;right:16px;top:80px;height:150px;display:flex;align-items:center;gap:4px;padding:0 16px 0 4px;border-radius:20px;background:{BLUE};box-shadow:0 4px 0 {BLUE_D};color:#fff;overflow:hidden">
<img src="{A['site']}" alt="" class="float" style="height:140px;flex:none"><div><div style="font:900 11px {FONT};letter-spacing:.06em;opacity:.85">KUN O‘YINI · ×2 XP</div><div style="font:900 21px/1.15 {FONT};margin:2px 0 10px">Blok minorasi</div><span style="display:inline-flex;height:38px;padding:0 16px;align-items:center;border-radius:12px;background:#fff;color:{BLUE};box-shadow:0 3px 0 {BLUE_D};font:900 13px {FONT};letter-spacing:.06em">O‘YNASH</span></div></a>
<div style="position:absolute;left:16px;right:16px;top:250px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">
{gcard('london', 'Qizil avtobus', 'Ingliz tili · am/is/are', 'Bus.dc.html', 'YANGI')}
{gcard('desk', 'Juftini top', 'Kasr ↔ rasm', 'Cards.dc.html')}
{gcard('race', 'Tezkor hisob', '60 soniya poyga', 'Race.dc.html')}
{gcard('volcano', 'Vulqon sirri', '10 g‘alabadan keyin', '#', locked=True)}
</div>
{tabs('game', True)}''', bg=NAVY)

def game_shell(title, scene_bg, img, alt, prog, body, foot, img_h=230, top_extra=''):
    return page(f'Buddy — {title}', f'''
<div style="position:absolute;left:0;top:0;width:390px;height:330px;background:{scene_bg}"></div>
<header style="position:absolute;left:10px;right:16px;top:12px;display:flex;align-items:center;gap:10px;z-index:2">{ibtn("x", "O‘yindan chiqish", "Games.dc.html", bg="#ffffffcc")}{progress(prog, GREEN, 16, "#ffffffaa")}</header>
<img src="{img}" alt="{alt}" class="float" style="position:absolute;left:50%;top:{330 - img_h - 14}px;height:{img_h}px;transform:translateX(-50%)">{top_extra}
<section style="position:absolute;left:0;right:0;top:310px;bottom:0;padding:22px 20px 0;box-sizing:border-box;background:#fff;border-radius:24px 24px 0 0">{body}</section>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;border-top:2px solid {LINE};background:#fff">{foot}</footer>''')

def tower_game():
    cols = [('3/8', '#2563eb', '#1a49b8'), ('5/8', '#f97316', '#c2550a'), ('1/2', '#1f8a3a', '#156a2b'), ('7/8', '#7c4ddb', '#5b33ad')]
    blocks = ''.join(f'<button class="t" aria-pressed="{"true" if k == 1 else "false"}" style="height:72px;border-radius:16px;border:{"4px solid " + INK if k == 1 else "0"};background:{c};color:#fff;box-shadow:0 5px 0 {d};font:900 26px {FONT};cursor:pointer">{t}</button>' for k, (t, c, d) in enumerate(cols))
    body = f'''<div style="display:flex;align-items:center;justify-content:space-between"><span style="font:900 13px {FONT};color:{BLUE};letter-spacing:.06em">7 / 10 QAVAT</span><span style="display:flex;align-items:center;gap:4px;color:{FLAME};font:900 14px {FONT}">{ic("flame", 20)}×3</span></div>
<h1 style="margin:6px 0 4px;font:900 28px {FONT}">1/8 + 4/8 = ?</h1><p style="margin:0 0 16px;font:700 14px {FONT};color:{MUT}">To‘g‘ri blokni tanla — kran uni minoraga qo‘yadi.</p>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">{blocks}</div>'''
    return game_shell('Blok minorasi', '#dff0ff', A['site'], 'Qurilish maydoni: kran yangi blokni minoraga tushirmoqda', 70, body, btn("Tekshirish", "#"))

def bus_game():
    seats = ''.join(f'<span style="width:20px;height:20px;border-radius:6px;background:{RED if k < 6 else LINE}"></span>' for k in range(10))
    words = ''.join(choice(w, 'sel' if w == 'is' else 'idle', 64, size=24) for w in ['am', 'is', 'are'])
    body = f'''<div style="display:flex;align-items:center;justify-content:space-between"><span style="font:900 13px {FONT};color:{RED};letter-spacing:.06em">YO‘LOVCHI 7 / 10</span><div style="display:flex;gap:3px" aria-label="6 ta o‘rindiq band">{seats}</div></div>
<div style="display:flex;align-items:center;gap:12px;margin:14px 0 4px"><a href="#" aria-label="Gapni tinglash" class="t" style="width:52px;height:52px;border-radius:14px;background:{BLUE};box-shadow:0 4px 0 {BLUE_D};color:#fff;display:flex;align-items:center;justify-content:center;flex:none">{ic("speaker", 28)}</a>
<h1 lang="en" style="margin:0;font:900 30px {FONT}">She <span style="display:inline-block;min-width:64px;border-bottom:4px solid {BLUE};color:{BLUE};text-align:center">is</span> happy.</h1></div>
<p style="margin:0 0 16px;font:700 14px {FONT};color:{MUT}">U xursand. To‘g‘ri so‘zni tanla — yo‘lovchi avtobusga chiqadi.</p>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px">{words}</div>'''
    return game_shell('Qizil avtobus', '#ffe6e2', A['london'], 'London ko‘chasi: avtobus bekatda yo‘lovchilarni kutmoqda', 60, body, btn("Tekshirish", "#"))

def cards_game():
    grid = f'''<sc-for list="{{{{cards}}}}" as="c" hint-placeholder-count="12"><button onClick="{{{{c.flip}}}}" aria-label="{{{{c.aria}}}}" class="t" style="height:78px;border-radius:14px;border:2px solid {{{{c.bd}}}};background:{{{{c.bg}}}};box-shadow:0 4px 0 {{{{c.sh}}}};display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0">
<sc-if value="{{{{c.showBack}}}}" hint-placeholder-val="{{{{true}}}}"><span style="width:26px;height:26px;border-radius:8px;border:3px solid #ffffff80;display:block"></span></sc-if>
<sc-if value="{{{{c.showText}}}}" hint-placeholder-val="{{{{false}}}}"><span style="font:900 24px {FONT};color:{INK}">{{{{c.label}}}}</span></sc-if>
<sc-if value="{{{{c.showPie}}}}" hint-placeholder-val="{{{{false}}}}"><span style="width:46px;height:46px;border-radius:50%;border:3px solid {INK};box-sizing:border-box;background:{{{{c.pie}}}};display:block"></span></sc-if></button></sc-for>'''
    body = f'''
<div style="position:absolute;left:0;top:0;width:390px;height:170px;background:#fbf0de"></div>
<header style="position:absolute;left:10px;right:16px;top:12px;display:flex;align-items:center;gap:10px">{ibtn("x", "O‘yindan chiqish", "Games.dc.html", bg="#ffffffcc")}
<div role="progressbar" style="flex:1;height:16px;border-radius:16px;background:#ffffffaa;overflow:hidden"><div style="height:100%;width:{{{{pct}}}};border-radius:16px;background:{GREEN};transition:width .4s"></div></div></header>
<img src="{A['desk']}" alt="" class="float" style="position:absolute;right:14px;top:58px;height:104px">
<div style="position:absolute;left:20px;top:76px;width:220px"><div style="font:900 13px {FONT};color:{AMBER};letter-spacing:.06em">JUFTINI TOP</div><h1 style="margin:4px 0 0;font:900 22px/1.2 {FONT}">Kasrni uning rasmi bilan jufla</h1></div>
<div style="position:absolute;left:16px;right:16px;top:186px;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px">{grid}</div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px;background:{{{{fBg}}}};border-top:2px solid {{{{fBd}}}}">
<div style="display:flex;align-items:center;gap:12px;margin-bottom:14px"><img src="{A['face']}" alt="" style="width:44px;height:44px;border-radius:50%;background:#fff;flex:none"><div><div style="font:900 18px {FONT};color:{{{{fCol}}}}">{{{{msg}}}}</div><div style="font:800 13px {FONT};color:{MUT}">{{{{found}}}} / 6 juft · {{{{moves}}}} urinish</div></div></div>
<button onClick="{{{{reset}}}}" class="t" style="width:100%;height:52px;border-radius:16px;border:2px solid {LINE2};background:#fff;color:{INK};box-shadow:0 4px 0 {LINE2};font:900 16px {FONT};letter-spacing:.06em;cursor:pointer">QAYTADAN</button></footer>'''
    js = '''
class Component extends DCLogic {
  constructor(p) { super(p); this.state = { open: [], matched: [], moves: 0, last: '' }; }
  deck() { return [['1/2','pie',180,0],['3/4','text',0,2],['1/4','pie',90,1],['1','text',0,5],['2/3','pie',240,4],['1/3','text',0,3],
                   ['1/2','text',0,0],['1','pie',360,5],['3/4','pie',270,2],['1/3','pie',120,3],['1/4','text',0,1],['2/3','text',0,4]]; }
  flip(i) { const s = this.state, D = this.deck();
    if (s.matched.indexOf(i) >= 0 || s.open.indexOf(i) >= 0) return;
    if (s.open.length >= 2) { this.setState({ open: [i], last: '' }); return; }
    const o = s.open.concat([i]);
    if (o.length === 2) { if (D[o[0]][3] === D[o[1]][3]) { this.setState({ open: [], matched: s.matched.concat(o), moves: s.moves + 1, last: 'ok' }); return; }
      this.setState({ open: o, moves: s.moves + 1, last: 'no' }); return; }
    this.setState({ open: o, last: '' }); }
  renderVals() { const s = this.state, D = this.deck();
    const cards = D.map((d, i) => { const m = s.matched.indexOf(i) >= 0, op = s.open.indexOf(i) >= 0, face = m || op;
      return { flip: () => this.flip(i), showBack: !face, showText: face && d[1] === 'text', showPie: face && d[1] === 'pie', label: d[0],
        pie: 'conic-gradient(#2563eb 0 ' + d[2] + 'deg, #ffffff 0)', aria: face ? d[0] + (d[1] === 'pie' ? ' doira' : '') : 'Yopiq karta',
        bg: m ? '#e7f6ea' : (face ? '#ffffff' : '#b45f06'), bd: m ? '#7cc98d' : (face ? '#d5d9e0' : '#8c4903'), sh: m ? '#7cc98d' : (face ? '#d5d9e0' : '#8c4903') }; });
    const found = s.matched.length / 2, win = found === 6;
    return { cards, found, moves: s.moves, pct: Math.round(found / 6 * 100) + '%',
      msg: win ? 'Barakalla! Hammasi topildi' : s.last === 'ok' ? 'Topildi! Zo‘r.' : s.last === 'no' ? 'Juft emas — yana och' : 'Ikki kartani och',
      fBg: win || s.last === 'ok' ? '#e7f6ea' : (s.last === 'no' ? '#fff3e0' : '#ffffff'), fBd: win || s.last === 'ok' ? '#e7f6ea' : (s.last === 'no' ? '#fff3e0' : '#e5e7eb'),
      fCol: win || s.last === 'ok' ? '#145a26' : (s.last === 'no' ? '#7a3f02' : '#1b1f2a'), reset: () => this.setState({ open: [], matched: [], moves: 0, last: '' }) }; }
}'''
    return page('Buddy — Juftini top (o‘ynab ko‘ring)', body, js=js)

CAR = lambda c: f'<svg viewBox="0 0 60 30" width="52" height="26" aria-hidden="true"><rect x="4" y="9" width="52" height="14" rx="7" fill="{c}"/><path d="M16 10 Q22 2 34 2 Q42 2 46 10Z" fill="{c}"/><path d="M20 10 Q24 5 31 5 L31 10Z M34 10 L34 5 Q40 5 42 10Z" fill="#d7ebff"/><circle cx="16" cy="24" r="5" fill="{INK}"/><circle cx="44" cy="24" r="5" fill="{INK}"/></svg>'
def race_game():
    lane = lambda who, left, c: f'<div style="display:flex;justify-content:space-between;font:900 12px {FONT};color:{MUT};margin-bottom:4px"><span>{who}</span></div><div style="position:relative;height:40px;border-radius:12px;background:#4b5262;margin-bottom:10px"><div style="position:absolute;left:8px;right:22px;top:19px;border-top:2px dashed #ffffff73"></div><div style="position:absolute;right:6px;top:4px;width:10px;height:32px;border-radius:2px;background:repeating-linear-gradient(#fff 0 8px,{INK} 8px 16px)"></div><div style="position:absolute;left:{left};top:7px;transition:left .5s cubic-bezier(.2,.9,.3,1.2)">{CAR(c)}</div></div>'
    body = f'''
<div style="position:absolute;left:0;top:0;width:390px;height:290px;background:#e3f3d8"></div>
<header style="position:absolute;left:10px;right:16px;top:12px;display:flex;align-items:center;gap:10px">{ibtn("x", "O‘yindan chiqish", "Games.dc.html", bg="#ffffffcc")}<div style="flex:1"></div><span style="display:flex;align-items:center;gap:5px;height:40px;padding:0 12px;border-radius:12px;background:#fff;color:{AMBER};font:900 15px {FONT}">{ic("clock", 20)}0:42</span></header>
<img src="{A['race']}" alt="Poyga yo‘li" class="float" style="position:absolute;left:50%;top:58px;height:150px;transform:translateX(-50%)">
<section aria-label="Poyga holati" style="position:absolute;left:16px;right:16px;top:206px;padding:12px 14px 2px;border-radius:18px;background:#fff;border:2px solid {LINE};box-shadow:0 3px 0 {LINE}">
{lane("Sen · {{done}}/5", "{{youLeft}}", RED)}{lane("Blokbek · 3/5", "52%", BLUE)}</section>
<sc-if value="{{{{playing}}}}" hint-placeholder-val="{{{{true}}}}"><div style="position:absolute;left:20px;right:20px;top:408px">
<div style="font:900 13px {FONT};color:{GREEN};letter-spacing:.06em">TEZ JAVOB — MASHINANG OLDINGA</div>
<h1 style="margin:6px 0 16px;font:900 32px {FONT}">{{{{q}}}}</h1>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px"><sc-for list="{{{{opts}}}}" as="o" hint-placeholder-count="3"><button onClick="{{{{o.pick}}}}" class="t" style="height:72px;border-radius:16px;border:2px solid {{{{o.bd}}}};background:{{{{o.bg}}}};box-shadow:0 4px 0 {{{{o.bd}}}};color:{{{{o.col}}}};font:900 26px {FONT};cursor:pointer">{{{{o.t}}}}</button></sc-for></div>
<p style="margin:14px 0 0;font:900 15px {FONT};color:{{{{fbCol}}}}">{{{{fb}}}}</p></div></sc-if>
<sc-if value="{{{{finished}}}}" hint-placeholder-val="{{{{false}}}}"><div class="pop" style="position:absolute;left:20px;right:20px;top:420px;text-align:center"><div style="font:900 28px {FONT};color:#d99a00">Birinchi bo‘lding!</div><p style="margin:6px 0 0;font:800 15px {FONT};color:{INK2}">5 ta to‘g‘ri javob · +25 XP</p></div>
<footer style="position:absolute;left:0;right:0;bottom:0;padding:16px 20px 28px"><button onClick="{{{{reset}}}}" class="t" style="width:100%;height:52px;border:0;border-radius:16px;background:{GREEN};color:#fff;box-shadow:0 4px 0 {GREEN_D};font:900 16px {FONT};letter-spacing:.06em;cursor:pointer">YANA POYGA</button></footer></sc-if>'''
    js = '''
class Component extends DCLogic {
  constructor(p) { super(p); this.state = { q: 0, fb: '', bad: -1 }; }
  qs() { return [['3 × 4', ['7', '12', '14'], 1], ['1/2 + 1/4', ['3/4', '2/6', '1/6'], 0], ['15 − 7', ['9', '8', '6'], 1], ['0,5 + 0,25', ['0,7', '0,3', '0,75'], 2], ['6 × 7', ['42', '36', '48'], 0]]; }
  pick(i) { const Q = this.qs(), s = this.state; if (s.q >= Q.length) return;
    if (i === Q[s.q][2]) this.setState({ q: s.q + 1, fb: 'ok', bad: -1 }); else this.setState({ fb: 'no', bad: i }); }
  renderVals() { const Q = this.qs(), s = this.state, cur = Q[Math.min(s.q, Q.length - 1)];
    return { q: cur[0] + ' = ?', done: s.q, playing: s.q < Q.length, finished: s.q >= Q.length, youLeft: (2 + s.q * 15.6) + '%',
      opts: cur[1].map((t, i) => ({ t, bg: s.bad === i ? '#fff3e0' : '#ffffff', bd: s.bad === i ? '#f2c27c' : '#d5d9e0', col: s.bad === i ? '#7a3f02' : '#1b1f2a', pick: () => this.pick(i) })),
      fb: s.fb === 'ok' ? 'To‘g‘ri! Mashinang oldinga yurdi.' : s.fb === 'no' ? 'Yana bir urin — vaqt ketmoqda!' : '', fbCol: s.fb === 'ok' ? '#145a26' : '#7a3f02',
      reset: () => this.setState({ q: 0, fb: '', bad: -1 }) }; }
}'''
    return page('Buddy — Tezkor hisob (o‘ynab ko‘ring)', body, js=js)

# ======================= ME =======================
def profile():
    stats = [('flame', FLAME, '5', 'Kunlik seriya'), ('bolt', '#d99a00', '320', 'Jami XP'), ('trophy', BLUE, '3', 'Daraja'), ('globe', GREEN, '3 / 6', 'Dunyolar')]
    sg = ''.join(card(f'<div style="display:flex;align-items:center;gap:10px"><span style="color:{c}">{ic(i, 26)}</span><div><div style="font:900 18px {FONT}">{v}</div><div style="font:800 12px {FONT};color:{MUT}">{l}</div></div></div>', 12) for i, c, v, l in stats)
    ach = [(FLAME, 'flame', 'Olovli', '7 kunlik seriya', 5, 7), (BLUE, 'star', 'Bilimdon', '10 ta dars tugat', 7, 10), (GREEN, 'trophy', 'Quruvchi', 'Minorani 10 qavat qur', 6, 10)]
    al = ''.join(f'<div style="display:flex;align-items:center;gap:12px;padding:12px 0;{"border-top:2px solid " + LINE if k else ""}">{medal(c, i, 56)}<div style="flex:1"><div style="display:flex;justify-content:space-between"><span style="font:900 16px {FONT}">{n}</span><span style="font:800 13px {FONT};color:{MUT}">{a}/{b}</span></div><div style="font:700 13px {FONT};color:{MUT};margin:2px 0 6px">{d}</div>{progress(round(100 * a / b), GOLD, 12)}</div></div>' for k, (c, i, n, d, a, b) in enumerate(ach))
    return page('Buddy — Profil', f'''
<header style="position:absolute;left:0;right:0;top:0;height:64px;padding:0 10px 0 18px;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid {LINE}"><h1 style="margin:0;font:900 22px {FONT}">Profil</h1>{ibtn("gear", "Sozlamalar", "Settings.dc.html")}</header>
<div style="position:absolute;left:18px;right:18px;top:80px;display:flex;align-items:center;gap:14px">
<div style="width:72px;height:72px;border-radius:50%;background:{BLUE_L};border:3px solid #b9d0fb;display:flex;align-items:center;justify-content:center;font:900 30px {FONT};color:{BLUE}">A</div>
<div style="flex:1"><div style="font:900 22px {FONT}">Aziz</div><div style="font:800 13px {FONT};color:{MUT}">7-sinf · Noyabr 2026 dan beri</div><div style="display:flex;align-items:center;gap:6px;margin-top:4px;font:800 13px {FONT};color:{INK2}"><img src="{A['face']}" alt="" style="width:22px;height:22px;border-radius:50%">Ustozi: Lola</div></div></div>
<h2 style="position:absolute;left:18px;top:176px;margin:0;font:900 18px {FONT}">Statistika</h2>
<div style="position:absolute;left:16px;right:16px;top:208px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px">{sg}</div>
<div style="position:absolute;left:18px;right:18px;top:376px;display:flex;justify-content:space-between;align-items:baseline"><h2 style="margin:0;font:900 18px {FONT}">Yutuqlar</h2><a href="#" style="font:900 13px {FONT};color:{BLUE};letter-spacing:.04em">HAMMASI</a></div>
<div style="position:absolute;left:16px;right:16px;top:408px">{card(al, 14)}</div>
{tabs('user')}''')

def settings():
    def sw(on):
        return f'<span role="switch" aria-checked="{str(on).lower()}" style="width:52px;height:32px;border-radius:16px;background:{BLUE if on else LINE2};position:relative;flex:none"><span style="position:absolute;top:4px;{"right" if on else "left"}:4px;width:24px;height:24px;border-radius:50%;background:#fff"></span></span>'
    def row(icon, title, sub, right, first=False):
        subh = f'<div style="font:700 12px {FONT};color:{MUT}">{sub}</div>' if sub else ''
        top = '' if first else f'border-top:2px solid {LINE};'
        return f'<div style="display:flex;align-items:center;gap:12px;min-height:60px;padding:8px 14px;{top}"><span style="color:{INK2}">{ic(icon, 22)}</span><div style="flex:1"><div style="font:900 15px {FONT}">{title}</div>{subh}</div>{right}</div>'
    def group(title, rows):
        return f'<h2 style="margin:18px 4px 8px;font:900 13px {FONT};color:{MUT};letter-spacing:.06em">{title}</h2><div style="border:2px solid {LINE};border-radius:18px;background:#fff">{rows}</div>'
    chev = f'<span style="color:#9aa1ad">{ic("chev", 20)}</span>'
    stepper = f'<div style="display:flex;align-items:center;gap:6px"><a href="#" aria-label="Kichikroq" class="t" style="width:36px;height:36px;border-radius:10px;border:2px solid {LINE2};display:flex;align-items:center;justify-content:center;color:{INK}">{ic("minus", 18)}</a><span style="font:900 15px {FONT};width:44px;text-align:center">120%</span><a href="#" aria-label="Kattaroq" class="t" style="width:36px;height:36px;border-radius:10px;border:2px solid {LINE2};display:flex;align-items:center;justify-content:center;color:{INK}">{ic("plus", 18)}</a></div>'
    body = group('QULAYLIK', row('eye', 'Yozuv o‘lchami', None, stepper, True) + row('eye', 'Yuqori kontrast', None, sw(False)) + row('brain', 'Sokin rejim', 'Animatsiya va tebranishsiz', sw(False)) + row('hand', 'Vaqtsiz o‘yinlar', 'Taymer o‘chadi', sw(True)))
    body += group('OVOZ VA ESLATMA', row('speaker', 'Ovoz effektlari', None, sw(True), True) + row('ear', 'Ustoz ovozi', 'Tezlik: odatiy', chev) + row('bell', 'Kunlik eslatma', 'Har kuni 19:00 da', chev))
    body += group('OTA-ONALAR UCHUN', row('shield', 'Ota-ona paneli', 'PIN bilan himoyalangan', chev, True) + row('flag', 'Xabar berilgan javoblar', '1 ta tekshirilmoqda', chev))
    return page('Buddy — Sozlamalar', f'''
<header style="position:absolute;left:0;right:0;top:0;height:64px;padding:0 12px;box-sizing:border-box;display:flex;align-items:center;gap:6px;border-bottom:2px solid {LINE}">{ibtn("back", "Orqaga", "Profile.dc.html")}<h1 style="margin:0;font:900 20px {FONT}">Sozlamalar</h1></header>
<div style="position:absolute;left:16px;right:16px;top:64px">{body}</div>''', bg=BG2)

BOARDS = [
    ('onboard', 'Welcome.dc.html', welcome, 'Xush kelibsiz', False), ('onboard', 'OnbTutor.dc.html', onb_tutor, 'Ustoz tanlash', False),
    ('onboard', 'OnbGrade.dc.html', onb_grade, 'Sinf', False), ('onboard', 'OnbGoal.dc.html', onb_goal, 'Kunlik maqsad', False),
    ('learn', 'Main.dc.html', home, 'Bosh sahifa', False), ('learn', 'Subject.dc.html', subject, 'Fan bo‘limlari', False),
    ('learn', 'Path.dc.html', path_screen, 'Bo‘lim yo‘li', False), ('learn', 'Lesson.dc.html', lesson, 'Dars (ustoz)', False), ('learn', 'Report.dc.html', report, 'AI javobini xabar qilish', False),
    ('practice', 'Flow.dc.html', flow, '▶ O‘ynab ko‘ring: mashq oqimi', True), ('practice', 'Q.dc.html', lambda: practice('idle'), 'Savol', False),
    ('practice', 'QSel.dc.html', lambda: practice('sel'), 'Javob tanlandi', False), ('practice', 'QRight.dc.html', lambda: practice('right'), 'To‘g‘ri', False),
    ('practice', 'QWrong.dc.html', lambda: practice('wrong'), 'Xato', False), ('practice', 'Done.dc.html', done, 'Dars tugadi', False),
    ('practice', 'Streak.dc.html', streak, 'Seriya', False), ('practice', 'Exit.dc.html', exit_sheet, 'Chiqish', False),
    ('games', 'Games.dc.html', games, 'O‘yinlar', False), ('games', 'Tower.dc.html', tower_game, 'Blok minorasi', False), ('games', 'Bus.dc.html', bus_game, 'Qizil avtobus', False),
    ('games', 'Cards.dc.html', cards_game, '▶ Juftini top', True), ('games', 'Race.dc.html', race_game, '▶ Tezkor hisob', True),
    ('me', 'Profile.dc.html', profile, 'Profil', False), ('me', 'Settings.dc.html', settings, 'Sozlamalar', False)]
PAGES = [dict(id='onboard', name='1 · Kirish'), dict(id='learn', name='2 · O‘rganish'), dict(id='practice', name='3 · Mashq oqimi'), dict(id='games', name='4 · O‘yinlar'), dict(id='me', name='5 · Profil')]

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    only = sys.argv[1:]
    boards = {}; order = []; col = {}
    for pg, f, fn, title, inter in BOARDS:
        k = col.get(pg, 0); col[pg] = k + 1
        x = (k % 6) * 470; y = (k // 6) * 1084
        boards[f] = dict(x=x, y=y, w=390, h=844, title=title, page=pg, is_interactive=True)
        order.append(f)
        if not only or f in only:
            s = fn(); open(OUT + f, 'w').write(s); print(f, len(s))
    notes = {}
    for p in PAGES:
        n = col[p['id']]
        notes['t_' + p['id']] = dict(x=0, y=-300, text='Buddy — ' + p['name'].split(' · ')[1], kind='title1', maxW=min(6, n) * 470 - 80, page=p['id'])
    notes['sys'] = dict(x=0, y=1084 if col['learn'] <= 6 else 2168, w=520, size='s', fill='blue', page='learn', text='Design system\n\n• White ground, 2px #E5E7EB lines, tactile 4px bottom edge on every pressable thing. No gradients, no glow.\n• Nunito 700–900 only. Buttons are UPPERCASE 16/900, 52px tall.\n• Green = check/continue/correct. Blue = brand, selection, navigation. Amber = wrong (never red). Orange = streak. Gold = XP.\n• Painted art only where it carries meaning: world map, unit path, game worlds, tutor stage. Everything else is UI.\n• One primary button per screen; lessons and games are full screen with ✕ + progress.')
    canvas = dict(v=3, createdOnFiles=dict(v=1, at='2026-11-30T11:40:00Z'), title='Buddy — ship-ready mockup', launch=dict(view='canvas', page='practice'), pages=PAGES,
                  boards=boards, order=order, notes=notes, designSystems=[])
    json.dump(canvas, open(OUT + 'canvas.json', 'w'), ensure_ascii=False)
