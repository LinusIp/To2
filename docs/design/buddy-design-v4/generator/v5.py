import sys, json, os
sys.path.insert(0, '/home/claude/gen')
from v3ds import *
import v4

OUT = sys.argv[1]
SKY = '#bfe3ff'

def block(size, top, side, icon, icol='#fff', label='', href='#', grass=None):
    """voxel block button: flat top face + thick side edge (like a game block)"""
    g = f'border-top:{max(6, size // 9)}px solid {grass};' if grass else ''
    return f'<a href="{href}" aria-label="{label}" class="t" style="width:{size}px;height:{size}px;box-sizing:border-box;border-radius:{size // 5}px;background:{top};{g}box-shadow:0 {size // 7}px 0 {side},0 {size // 7 + 4}px 0 #00000022;display:flex;align-items:center;justify-content:center;color:{icol}">{ic(icon, int(size * .42), 3)}</a>'

def clouds():
    out = ''
    for x, y, w in ((-20, 120, 120), (250, 70, 150), (40, 420, 90), (290, 380, 110), (180, 560, 80)):
        out += f'<div aria-hidden="true" style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:{w // 4}px;background:#e6f4ff;border-radius:4px"></div><div aria-hidden="true" style="position:absolute;left:{x + w // 4}px;top:{y - w // 6}px;width:{w // 2}px;height:{w // 5}px;background:#e6f4ff;border-radius:4px"></div>'
    return out

# ---------- Subject: units of a subject, picture-first ----------
def subject():
    def tile(name, glyph, col, side, state, pct=0):
        if state == 'lock':
            return f'<a href="Locked.dc.html" aria-label="{name}, yopiq" class="t" style="aspect-ratio:1;border-radius:22px;background:#eef0f3;box-shadow:0 6px 0 #d5d9e0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px"><span style="opacity:.45">{topic_glyph(glyph, "#9aa1ad")}</span><span style="display:flex;align-items:center;gap:6px;font:900 15px {FONT};color:#8a93a3">{ic("lock", 16)}{name}</span></a>'
        return f'<a href="Path.dc.html" aria-label="{name}" class="t" style="aspect-ratio:1;border-radius:22px;background:{col};box-shadow:0 6px 0 {side};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:#fff">{topic_glyph(glyph, side)}<span style="font:900 16px {FONT}">{name}</span></a>'
    return page('Buddy — Matematika', f'''
<div style="position:absolute;left:0;top:0;width:390px;height:330px;overflow:hidden;background:{SKY}">{clouds()}
<img src="{A['tower']}" alt="Matematika oroli" style="position:absolute;left:35px;top:40px;width:320px"></div>
<header style="position:absolute;left:14px;right:14px;top:14px;display:flex;align-items:center;gap:10px">{v4.rbtn("back", "Orqaga", "Main.dc.html")}
<span style="display:flex;align-items:center;gap:8px;height:44px;padding:0 14px 0 6px;border-radius:22px;background:#ffffffeb;font:900 16px {FONT}"><span style="width:32px;height:32px;border-radius:50%;background:{BLUE};color:#fff;display:flex;align-items:center;justify-content:center;font:900 14px {FONT}">½</span>Matematika</span>
<span style="flex:1"></span><span style="display:flex;align-items:center;gap:4px;height:44px;padding:0 12px;border-radius:22px;background:#ffffffeb;color:#d99a00;font:900 16px {FONT}">{ic("bolt", 20)}320</span></header>
<section style="position:absolute;left:0;right:0;top:300px;bottom:76px;padding:20px 16px 0;box-sizing:border-box;background:#fff;border-radius:28px 28px 0 0">
<a href="Path.dc.html" class="t" style="display:flex;align-items:center;gap:14px;padding:14px;border-radius:24px;background:{BLUE};box-shadow:0 6px 0 {BLUE_D};color:#fff">
{topic_glyph("kasr", BLUE_D)}<div style="flex:1;min-width:0"><div style="font:900 21px {FONT}">Kasrlar</div><div style="display:flex;align-items:center;gap:8px;margin-top:8px">{progress(62, GOLD, 12, "#ffffff40")}<span style="font:900 13px {FONT}">62%</span></div></div>
<span style="width:52px;height:52px;border-radius:50%;background:#fff;color:{BLUE};display:flex;align-items:center;justify-content:center;flex:none">{ic("play", 26)}</span></a>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:18px">
{tile("Foizlar", "foiz", "#0e9f8f", "#0a7a6e", "open")}{tile("Tenglama", "tenglama", "", "", "lock")}{tile("Geometriya", "geo", "", "", "lock")}</div>
</section>
{tabs('map')}''', bg=SKY)

# ---------- Locked unit sheet ----------
def locked():
    base = subject()
    inner = base[base.index('<div style="width:390px;height:844px'):]
    inner = inner[inner.index('>') + 1:inner.rindex('</x-dc>')]
    inner = inner[:inner.rindex('</div>')]
    step = lambda g, col, side, name, st: f'<div style="display:flex;flex-direction:column;align-items:center;gap:8px"><div style="position:relative">{topic_glyph(g, col)}<span style="position:absolute;right:-8px;bottom:-8px;width:28px;height:28px;border-radius:50%;border:3px solid #fff;background:{side};color:#fff;display:flex;align-items:center;justify-content:center">{ic(st, 14, 3.2)}</span></div><span style="font:900 14px {FONT};color:{INK2}">{name}</span></div>'
    return page('Buddy — Yopiq bo‘lim', inner + sheet_dim() + f'''
<section class="sheet" role="dialog" aria-label="Tenglamalar yopiq" style="position:absolute;left:0;right:0;bottom:0;padding:14px 20px 28px;background:#fff;border-radius:28px 28px 0 0;z-index:9;text-align:center">
<div style="width:44px;height:5px;border-radius:3px;background:{LINE2};margin:0 auto 18px"></div>
<div style="display:flex;align-items:center;justify-content:center;gap:18px">
{step("foiz", "#0e9f8f", "#0a7a6e", "Foizlar", "play")}
<span style="color:{LINE2}">{ic("chev", 30, 3.4)}</span>
{step("tenglama", "#9aa1ad", "#8a93a3", "Tenglama", "lock")}</div>
<h2 style="margin:20px 0 22px;font:900 22px {FONT}">Avval foizlarni o‘rgan</h2>
<div style="display:flex;gap:12px">{btn("Sinov", "Q.dc.html", "secondary", "target")}{btn("Foizlar", "Path.dc.html", "primary", "play")}</div></section>''', bg=SKY)

# ---------- Path: voxel block nodes over the sky, Ziyo at the current lesson ----------
def path():
    nodes = [(250, 690, 'done'), (150, 610, 'done'), (240, 520, 'now'), (130, 420, 'next'), (240, 340, 'next'), (140, 255, 'lock'), (245, 175, 'boss')]
    trail = ''
    for (x1, y1, _), (x2, y2, _) in zip(nodes, nodes[1:]):
        for t in (0.33, 0.66):
            x = x1 + (x2 - x1) * t; y = y1 + (y2 - y1) * t
            trail += f'<span aria-hidden="true" style="position:absolute;left:{x - 7:.0f}px;top:{y - 5:.0f}px;width:14px;height:10px;border-radius:3px;background:#ffffffb0"></span>'
    nm = ''
    for i, (x, y, st) in enumerate(nodes, 1):
        if st == 'done': b = block(64, GOLD, '#c98f00', 'check', label=f'{i}-dars, bajarilgan', href='LessonIntro.dc.html')
        elif st == 'now': b = block(84, '#5bbf4a', '#3a8a2c', 'star', label=f'{i}-dars, hozirgi', href='Loading.dc.html', grass='#7fd96a')
        elif st == 'boss': b = block(76, '#8a93a3', '#5f6775', 'trophy', '#e5e7eb', f'{i}-dars, bo‘lim sinovi, yopiq')
        elif st == 'next': b = block(64, '#c9a27a', '#9c7752', 'star', '#f3e3d1', f'{i}-dars, keyingi', grass='#8fcf73')
        else: b = block(64, '#b9bfca', '#8a93a3', 'lock', '#eef0f3', f'{i}-dars, yopiq')
        s = 84 if st == 'now' else 76 if st == 'boss' else 64
        nm += f'<div style="position:absolute;left:{x - s // 2}px;top:{y - s // 2}px">{b}</div>'
    cx, cy = nodes[2][0], nodes[2][1]
    return page('Buddy — Kasrlar yo‘li', f'''
<div style="position:absolute;inset:0;background:{SKY}">{clouds()}</div>
<img src="{A['tower']}" alt="" aria-hidden="true" style="position:absolute;left:-60px;top:560px;width:520px;opacity:.95">
{trail}{nm}
<img src="{A['ziyo_point']}" alt="Ziyo hozirgi darsni ko‘rsatmoqda" style="position:absolute;left:{cx + 52}px;top:{cy - 120}px;height:150px">
<div class="pop" style="position:absolute;left:{cx - 150}px;top:{cy - 112}px;padding:8px 12px;border-radius:14px;background:#fff;box-shadow:0 4px 0 {LINE};display:flex;align-items:center;gap:8px;font:900 15px {FONT}">½ + ½ <span style="display:flex;align-items:center;gap:2px;color:#d99a00">{ic("bolt", 16)}40</span></div>
<header style="position:absolute;left:14px;right:14px;top:14px;display:flex;align-items:center;gap:10px;z-index:5">{v4.rbtn("back", "Orqaga", "Subject.dc.html")}
<div style="flex:1;height:52px;border-radius:18px;background:{BLUE};box-shadow:0 4px 0 {BLUE_D};display:flex;align-items:center;gap:10px;padding:0 8px 0 14px;color:#fff"><span style="font:900 18px {FONT};flex:1">Kasrlar</span>
<span style="display:flex;align-items:center;gap:6px;font:900 14px {FONT}">2/7</span>
<span style="width:40px;height:40px;border-radius:12px;background:#ffffff26;display:flex;align-items:center;justify-content:center">{ic("map", 22)}</span></div></header>
{tabs('map')}''', bg=SKY)

# ---------- Report AI answer: icon tiles, voice note, one button ----------
def report():
    base = v4.lesson_write()
    inner = base[base.index('<div style="width:390px;height:844px'):]
    inner = inner[inner.index('>') + 1:inner.rindex('</x-dc>')]
    inner = inner[:inner.rindex('</div>')]
    opts = [('x', 'Noto‘g‘ri', True), ('brain', 'Tushunarsiz', False), ('shield', 'Bolalarga emas', False), ('more', 'Boshqa', False)]
    tiles = ''.join(f'<button aria-pressed="{str(s).lower()}" class="t" style="height:92px;border-radius:20px;border:2px solid {"#84aef7" if s else LINE2};background:{BLUE_L if s else "#fff"};box-shadow:0 4px 0 {"#84aef7" if s else LINE2};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:{BLUE if s else INK};font:900 15px {FONT};cursor:pointer">{ic(i, 30, 2.8)}{t}</button>' for i, t, s in opts)
    return page('Buddy — Javob haqida xabar', inner + sheet_dim() + f'''
<section class="sheet" role="dialog" aria-label="Javob haqida xabar berish" style="position:absolute;left:0;right:0;bottom:0;padding:14px 20px 28px;background:#fff;border-radius:28px 28px 0 0;z-index:9">
<div style="width:44px;height:5px;border-radius:3px;background:{LINE2};margin:0 auto 16px"></div>
<div style="display:flex;align-items:center;gap:10px;margin-bottom:16px"><span style="width:40px;height:40px;border-radius:12px;background:{AMBER_L};color:{AMBER};display:flex;align-items:center;justify-content:center">{ic("flag", 22)}</span><h2 style="margin:0;font:900 21px {FONT}">Nima noto‘g‘ri?</h2></div>
<div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px">{tiles}</div>
<a href="#" class="t" style="margin:14px 0 16px;height:52px;border-radius:16px;border:2px dashed {LINE2};display:flex;align-items:center;justify-content:center;gap:8px;color:{MUT};font:900 15px {FONT}">{ic("mic", 20)}Ovozli izoh</a>
{btn("Yuborish", "LessonWrite.dc.html", "blue")}</section>''', bg='#e9c9a5')

for f, fn in (('Subject.dc.html', subject), ('Locked.dc.html', locked), ('Path.dc.html', path), ('Report.dc.html', report)):
    open(OUT + f, 'w').write(fn()); print(f)
