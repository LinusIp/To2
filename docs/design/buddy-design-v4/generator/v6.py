import sys, random
sys.path.insert(0, '/home/claude/gen')
from v3ds import *
import v4
from v5 import block, clouds, SKY, report

OUT = sys.argv[1]
TOWN = '/_blob/580b7c1a8e07f339a07b5326732cd5ce'
GRASS, DIRT, DIRT_D = '#7fd35f', '#d9b07c', '#b48653'

def vtree(x, y, s=1.0):
    t = int(10 * s); l = int(40 * s); h = int(18 * s)
    return (f'<span aria-hidden="true" style="position:absolute;left:{x - t // 2}px;top:{y - h}px;width:{t}px;height:{h + 2}px;background:#8a5a32"></span>'
            f'<span aria-hidden="true" style="position:absolute;left:{x - l // 2}px;top:{y - h - l + 6}px;width:{l}px;height:{l}px;border-radius:6px;background:#3f9a3a;box-shadow:inset 0 -{int(8 * s)}px 0 #2f7a2c,inset {int(10 * s)}px 0 0 #4fb046"></span>')

def flower(x, y, c):
    return f'<span aria-hidden="true" style="position:absolute;left:{x}px;top:{y}px;width:8px;height:8px;background:{c};box-shadow:0 8px 0 #3f9a3a"></span>'

def meadow(seed, top):
    random.seed(seed)
    return ''.join(f'<span aria-hidden="true" style="position:absolute;left:{random.randint(0, 380)}px;top:{random.randint(top, 836)}px;width:10px;height:10px;background:{random.choice(("#8fdd70", "#71c653"))}"></span>' for _ in range(70))

def stars(n):
    return ''.join(f'<span style="color:{GOLD if i < n else "#ffffff66"}">{ic("star", 16)}</span>' for i in range(3))

def chip(inner, col=INK):
    return f'<span style="display:flex;align-items:center;gap:6px;height:44px;padding:0 14px 0 8px;border-radius:22px;background:#ffffffeb;color:{col};font:900 16px {FONT}">{inner}</span>'

HEADER = f'''<header style="position:absolute;left:14px;right:14px;top:14px;display:flex;align-items:center;gap:10px">{v4.rbtn("back", "Orqaga", "Main.dc.html")}
{chip(f'<span style="width:30px;height:30px;border-radius:50%;background:{BLUE};color:#fff;display:flex;align-items:center;justify-content:center;font:900 14px {FONT}">½</span>Matematika')}
<span style="flex:1"></span>{chip(ic("flame", 20) + "5", FLAME)}</header>'''

def subject():
    def tile(name, glyph, top, side, state, n=0):
        if state == 'lock':
            return f'''<a href="Locked.dc.html" aria-label="{name}, yopiq" class="t" style="position:relative;height:150px;border-radius:22px;background:#d5d9e0;box-shadow:0 8px 0 #aab1bd;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px">
<span style="opacity:.55">{topic_glyph(glyph, "#9aa1ad")}</span><span style="font:900 15px {FONT};color:#5d6574">{name}</span>
<span style="position:absolute;right:10px;top:10px;width:30px;height:30px;border-radius:10px;background:#fff;color:#8a93a3;display:flex;align-items:center;justify-content:center">{ic("lock", 16)}</span></a>'''
        return f'''<a href="Path.dc.html" aria-label="{name}" class="t" style="height:150px;border-radius:22px;background:{top};box-shadow:0 8px 0 {side};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;color:#fff">
{topic_glyph(glyph, side)}<span style="font:900 16px {FONT}">{name}</span><span style="display:flex;gap:1px">{stars(n)}</span></a>'''
    return page('Buddy — Matematika', f'''
<div style="position:absolute;left:0;top:0;width:390px;height:330px;overflow:hidden;background:{SKY}">{clouds()}
<img src="{TOWN}" alt="Matematika oroli" class="float" style="position:absolute;left:62px;top:60px;width:266px"></div>
{HEADER}
<section style="position:absolute;left:0;right:0;top:296px;bottom:76px;padding:18px 16px 0;box-sizing:border-box;background:#fff;border-radius:28px 28px 0 0">
<a href="Path.dc.html" class="t" style="position:relative;display:block;height:118px;padding:16px;box-sizing:border-box;border-radius:24px;background:{BLUE};box-shadow:0 8px 0 {BLUE_D};color:#fff">
<div style="font:900 24px {FONT}">Kasrlar</div><div style="display:flex;gap:1px;margin:4px 0 12px">{stars(2)}</div>
<div style="width:180px">{progress(62, GOLD, 14, "#ffffff40")}</div>
<img src="{A['ziyo_cheer']}" alt="Ziyo xursand" style="position:absolute;right:0;bottom:0;height:150px"></a>
<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:22px">
{tile("Foizlar", "foiz", "#0e9f8f", "#0a7a6e", "open", 0)}{tile("Tenglama", "tenglama", "", "", "lock")}{tile("Shakllar", "geo", "", "", "lock")}</div>
</section>
{tabs('map')}''', bg=SKY)

def locked():
    base = subject()
    inner = base[base.index('<div style="width:390px;height:844px'):]
    inner = inner[inner.index('>') + 1:inner.rindex('</x-dc>')]
    inner = inner[:inner.rindex('</div>')]
    def step(g, col, side, name, st):
        return (f'<div style="display:flex;flex-direction:column;align-items:center;gap:8px"><div style="position:relative;padding:10px;border-radius:22px;background:{col};box-shadow:0 7px 0 {side}">{topic_glyph(g, side)}'
                f'<span style="position:absolute;right:-10px;bottom:-10px;width:32px;height:32px;border-radius:50%;border:3px solid #fff;background:{side};color:#fff;display:flex;align-items:center;justify-content:center">{ic(st, 16, 3.2)}</span></div>'
                f'<span style="margin-top:6px;font:900 15px {FONT};color:{INK2}">{name}</span></div>')
    dots = ''.join(f'<span style="width:12px;height:12px;border-radius:3px;background:{DIRT};box-shadow:0 3px 0 {DIRT_D}"></span>' for _ in range(3))
    return page('Buddy — Yopiq bo‘lim', inner + sheet_dim() + f'''
<section class="sheet" role="dialog" aria-label="Tenglamalar yopiq" style="position:absolute;left:0;right:0;bottom:0;padding:14px 20px 28px;background:#fff;border-radius:28px 28px 0 0;z-index:9;text-align:center">
<div style="width:44px;height:5px;border-radius:3px;background:{LINE2};margin:0 auto 22px"></div>
<div style="display:flex;align-items:center;justify-content:center;gap:20px">
{step("foiz", "#0e9f8f", "#0a7a6e", "Foizlar", "play")}<span style="display:flex;gap:6px" aria-hidden="true">{dots}</span>{step("tenglama", "#b9bfca", "#8a93a3", "Tenglama", "lock")}</div>
<h2 style="margin:24px 0 22px;font:900 22px {FONT}">Avval foizlarni o‘rgan</h2>
<div style="display:flex;gap:12px">{btn("Sinov", "Q.dc.html", "secondary", "target")}{btn("Foizlar", "Path.dc.html", "primary", "play")}</div></section>''', bg=SKY)

def path():
    nodes = [(205, 735, 'done'), (115, 662, 'done'), (205, 592, 'done'), (292, 518, 'now'), (190, 450, 'chest'), (95, 386, 'next'), (180, 322, 'lock'), (268, 264, 'lock')]
    trail = ''
    for (x1, y1, _), (x2, y2, _) in zip(nodes, nodes[1:]):
        for t in (0.28, 0.5, 0.72):
            x = x1 + (x2 - x1) * t; y = y1 + (y2 - y1) * t
            trail += f'<span aria-hidden="true" style="position:absolute;left:{x - 13:.0f}px;top:{y - 9:.0f}px;width:26px;height:18px;border-radius:4px;background:{DIRT};box-shadow:0 4px 0 {DIRT_D}"></span>'
    nm = ''
    for i, (x, y, st) in enumerate(nodes, 1):
        if st == 'done': s, b = 60, block(60, GOLD, '#c98f00', 'check', label=f'{i}-dars, bajarilgan', href='LessonIntro.dc.html')
        elif st == 'now': s, b = 80, block(80, '#2f8f2a', '#1f6a1c', 'star', label=f'{i}-dars, hozirgi', href='Loading.dc.html', grass='#5bd04a')
        elif st == 'chest':
            s = 64
            b = (f'<a href="GoalDone.dc.html" aria-label="Sovg‘a sandig‘i" class="t" style="position:relative;width:64px;height:56px;box-sizing:border-box;display:block;border-radius:10px;background:#b8742f;box-shadow:0 8px 0 #85501d;border-top:16px solid #d18a3d">'
                 f'<span style="position:absolute;left:24px;top:-6px;width:16px;height:20px;border-radius:4px;background:{GOLD};box-shadow:0 0 0 3px #85501d"></span></a>')
        elif st == 'next': s, b = 60, block(60, '#c9a27a', '#9c7752', 'star', '#f6e7d4', f'{i}-dars, keyingi', grass='#8fdd70')
        else: s, b = 60, block(60, '#b9bfca', '#8a93a3', 'lock', '#eef0f3', f'{i}-dars, yopiq')
        nm += f'<div style="position:absolute;left:{x - s // 2}px;top:{y - s // 2}px">{b}</div>'
    cx, cy = nodes[3][0], nodes[3][1]
    deco = ''.join(vtree(x, y, s) for x, y, s in ((40, 560, 1.1), (352, 655, 0.9), (52, 300, 0.8), (345, 405, 1.0), (330, 780, 1.2), (34, 770, 0.9)))
    deco += ''.join(flower(x, y, c) for x, y, c in ((92, 520, '#ff6b9a'), (300, 712, '#ffd34d'), (150, 790, '#ff6b9a'), (58, 450, '#ffd34d'), (318, 330, '#9cc7ff'), (240, 386, '#ff6b9a')))
    hills = ''.join(f'<span aria-hidden="true" style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:{h}px;background:{c}"></span>' for x, y, w, h, c in ((0, 236, 90, 40, '#9fd88a'), (80, 220, 110, 56, '#8fcf78'), (180, 230, 120, 46, '#9fd88a'), (290, 214, 100, 62, '#8fcf78')))
    return page('Buddy — Kasrlar yo‘li', f'''
<div style="position:absolute;inset:0;background:{GRASS}">{meadow(4, 276)}</div>
<div style="position:absolute;left:0;right:0;top:0;height:276px;background:{SKY}">{clouds()}</div>{hills}
<img src="{TOWN}" alt="Bo‘lim oxiridagi qal’a" style="position:absolute;left:105px;top:70px;width:180px">
{deco}{trail}{nm}
<img src="{A['ziyo_point']}" alt="Ziyo hozirgi darsni ko‘rsatmoqda" style="position:absolute;left:{cx - 135}px;top:{cy - 108}px;height:135px">
<div class="pop" style="position:absolute;left:{cx - 82}px;top:{cy - 96}px;padding:7px 11px;border-radius:14px;background:#fff;box-shadow:0 4px 0 #0000001f;display:flex;align-items:center;gap:6px;font:900 15px {FONT};white-space:nowrap">½ + ½<span style="display:flex;align-items:center;color:#d99a00">{ic("bolt", 15)}40</span></div>
<header style="position:absolute;left:14px;right:14px;top:14px;display:flex;align-items:center;gap:10px;z-index:5">{v4.rbtn("back", "Orqaga", "Subject.dc.html")}
<div style="flex:1;height:52px;border-radius:18px;background:{BLUE};box-shadow:0 5px 0 {BLUE_D};display:flex;align-items:center;gap:10px;padding:0 14px;color:#fff"><span style="font:900 18px {FONT};flex:1">Kasrlar</span>
<span style="width:84px">{progress(38, GOLD, 10, "#ffffff40")}</span><span style="font:900 14px {FONT}">3/8</span></div></header>
{tabs('map')}''', bg=GRASS)

for f, fn in (('Subject.dc.html', subject), ('Locked.dc.html', locked), ('Path.dc.html', path)):
    open(OUT + f, 'w').write(fn()); print(f)
