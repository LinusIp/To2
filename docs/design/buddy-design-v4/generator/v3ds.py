# Buddy ship mockup — design system (tokens + components). Flat, tactile, no gradients.
B = lambda k: '/_blob/' + k
A = dict(map=B('37162549a570cee30a7d9c797005af47'), tower=B('1287298a22a591a09e246f0b6780d869'), site=B('1287298a22a591a09e246f0b6780d869'),
         race=B('f8418f72fbdcd1e97e6d33e75288f0cc'), desk=B('8c2c1a248240e2820c3afe3bc9ed9147'), wall=B('8c2c1a248240e2820c3afe3bc9ed9147'),
         volcano=B('7799b4d8621a0703de8acf126270705e'), london=B('9ecacbc66d6383cb37b95b05ee8a9822'), base=B('7799b4d8621a0703de8acf126270705e'),
         room=B('8c2c1a248240e2820c3afe3bc9ed9147'), lola=B('749210c17d1e9a9a07e8704e70154091'), blok=B('d754f11c06ba66fb12824163014478f9'),
         ziyo=B('ac493c778179d99da29f5990d504672c'), face=B('962c1deb93c4457f8ffbb9e090bfaf44'),
         lola_face=B('76d54cf674e2d5eb152ddc85074ea764'), blok_face=B('43413839dca15311466815235a47441f'),
         ziyo_cheer=B('23e8f920308cddbe6699c2c87de9c572'), ziyo_thumbs=B('f0800c1bef47fa72a382ec7a18ec6152'), ziyo_think=B('9dd4a8dd4276307ac7d5ad9fb7732a66'),
         ziyo_point=B('d33731820d91eeba3d79f6982a8898ed'), lola_cheer=B('92f54dfc0d7d98d5ae1abf0669ae3cc8'), blok_thumbs=B('48a0b7a0fb9ced49e2b8f204d30999d4'),
         town_phys=B('f8418f72fbdcd1e97e6d33e75288f0cc'), town_eng=B('9ecacbc66d6383cb37b95b05ee8a9822'), island=B('7799b4d8621a0703de8acf126270705e'),
         sc_wave=B('5d212991444f28f20da474782f10f72e'), sc_write=B('098627c87ae1ee258584bd95d96b7727'), sc_ask=B('bb4cffc5aa216a74cd13530aafa443a8'), sc_cheer=B('d82d7706ae434125ee6a02f8d8919553'))

# tokens
BG = '#ffffff'; BG2 = '#f5f6f8'; LINE = '#e5e7eb'; LINE2 = '#d5d9e0'
INK = '#1b1f2a'; INK2 = '#4b5262'; MUT = '#667085'
BLUE = '#2563eb'; BLUE_D = '#1a49b8'; BLUE_L = '#eaf1fe'
GREEN = '#1f8a3a'; GREEN_D = '#156a2b'; GREEN_L = '#e7f6ea'; GREEN_T = '#145a26'
AMBER = '#b45f06'; AMBER_D = '#8c4903'; AMBER_L = '#fff3e0'; AMBER_T = '#7a3f02'
GOLD = '#ffb800'; FLAME = '#ff7a1a'; PURPLE = '#7c4ddb'; RED = '#e5484d'
NAVY = '#12164a'; NAVY2 = '#1d2266'
SUBJ = dict(math=('#2563eb', '#1a49b8'), phys=('#f97316', '#c2550a'), eng=('#e5484d', '#b4262b'), chem=('#7c4ddb', '#5b33ad'))
FONT = 'Nunito,system-ui,sans-serif'

CSS = '''body{margin:0}
a{color:#1b1f2a;text-decoration:none}a:hover{color:#2563eb}
button{font-family:Nunito,system-ui,sans-serif}
.t{transition:transform .08s ease,box-shadow .08s ease}
.t:active{transform:translateY(4px);box-shadow:0 0 0 transparent!important}
.float{animation:float 5s ease-in-out infinite}
.nudge{animation:nudge 1.6s ease-in-out infinite}
.sheet{animation:sheet .22s cubic-bezier(.2,.9,.3,1.1) both}
.pop{animation:pop .35s cubic-bezier(.2,.9,.3,1.4) both}
@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}
@keyframes nudge{0%,100%{transform:translate(-50%,0)}50%{transform:translate(-50%,-5px)}}
@keyframes sheet{from{transform:translateY(100%)}to{transform:none}}
@keyframes pop{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}
@media (prefers-reduced-motion:reduce){.float,.nudge,.sheet,.pop{animation:none}.t:active{transform:none}}'''

def page(title, body, bg=BG, js=None, w=390, h=844):
    js = js or 'class Component extends DCLogic {\n  renderVals() { return {}; }\n}'
    return f'''<!doctype html>
<html lang="uz">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Nunito:wght@600;700;800;900&amp;display=swap" rel="stylesheet">
<style>
{CSS}
</style>
</helmet>
<div style="width:{w}px;height:{h}px;position:relative;overflow:hidden;box-sizing:border-box;font-family:{FONT};color:{INK};background:{bg}">
{body}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{"$preview":{{"width":{w},"height":{h}}}}}'>
{js.strip()}
</script>
</body>
</html>
'''

# ---------- icons (24px grid, rounded 2.5 stroke) ----------
IC = dict(
    x='<path d="M6 6l12 12M18 6L6 18"/>', back='<path d="M15 5l-7 7 7 7"/>', chev='<path d="M9 5l7 7-7 7"/>',
    check='<path d="M5 12.5l4.5 4.5L19 7.5"/>', play='<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    flame='<path d="M12 2.8c.6 3.6 5.6 5.6 5.6 11a5.6 5.6 0 0 1-11.2 0c0-2.8 1.6-4 2-6.6 1.5 1.1 2.4 2.6 2.4 4.4 1.2-2 1.4-5.6 1.2-8.8z" fill="currentColor" stroke="none"/>',
    bolt='<path d="M13.5 2L4.5 13.5h6.5L10 22l9.5-12H13z" fill="currentColor" stroke="none"/>',
    star='<path d="M12 2.8l2.8 5.8 6.3.9-4.6 4.5 1.1 6.3L12 17.3l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9z" fill="currentColor" stroke="none"/>',
    lock='<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" stroke="none"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
    speaker='<path d="M4 9.5v5h4l5 4v-13l-5 4z" fill="currentColor" stroke="none"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
    mic='<rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    kb='<rect x="2.5" y="6" width="19" height="12" rx="3"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>',
    flag='<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>', more='<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
    gear='<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    home='<path d="M3.5 11L12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/>', map='<path d="M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6z"/><path d="M9 4v14M15 6v14"/>',
    game='<rect x="2.5" y="7" width="19" height="11" rx="5.5"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.5" cy="11.5" r="1.1" fill="currentColor"/><circle cx="18" cy="13.8" r="1.1" fill="currentColor"/>',
    hero='<circle cx="12" cy="8" r="4"/><path d="M4.5 21c1-4 3.9-6 7.5-6s6.5 2 7.5 6"/>', trophy='<path d="M8 21h8M12 16.5V21M7 3.5h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    target='<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>', clock='<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    bell='<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>', eye='<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    ear='<path d="M6.5 9a5.5 5.5 0 1 1 11 0c0 3.2-3 4-3 7a2.8 2.8 0 0 1-5.6.5"/>', hand='<path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 11V4a1.5 1.5 0 0 1 3 0v7M14 11V5.8a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7c-3 0-4.5-1.5-6-4l-2-3a1.5 1.5 0 0 1 2.4-1.8L8 15"/>',
    brain='<path d="M9 4a3 3 0 0 0-3 3 3 3 0 0 0-2 5 3 3 0 0 0 2 5 3 3 0 0 0 6 1V5.5A2 2 0 0 0 9 4zM15 4a3 3 0 0 1 3 3 3 3 0 0 1 2 5 3 3 0 0 1-2 5 3 3 0 0 1-6 1"/>',
    shield='<path d="M12 3l7.5 3v6c0 4.5-3.2 7.8-7.5 9-4.3-1.2-7.5-4.5-7.5-9V6z"/>', globe='<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.6 2.6 14.4 0 17M12 3.5c-2.6 2.6-2.6 14.4 0 17"/>',
    user='<circle cx="12" cy="8" r="4"/><path d="M4.5 21c1-4 3.9-6 7.5-6s6.5 2 7.5 6"/>', plus='<path d="M12 5v14M5 12h14"/>', minus='<path d="M5 12h14"/>',
    heart='<path d="M12 20s-7.5-4.5-7.5-10A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 7.5 3c0 5.5-7.5 10-7.5 10z"/>', bus='<rect x="4" y="3" width="16" height="15" rx="3"/><path d="M4 11h16M8 21v-3M16 21v-3"/>',
    calendar='<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>', snow='<path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/>',
)
def ic(k, s=24, sw=2.5, c='currentColor'):
    return f'<svg width="{s}" height="{s}" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{IC[k]}</svg>'

# ---------- components ----------
def btn(text, href='#', kind='primary', icon=None, h=52, full=True, extra=''):
    styles = dict(primary=(GREEN, '#fff', GREEN_D, 'none'), blue=(BLUE, '#fff', BLUE_D, 'none'), amber=(AMBER, '#fff', AMBER_D, 'none'),
                  secondary=('#fff', INK, LINE2, f'2px solid {LINE2}'), ghost=('transparent', BLUE, 'transparent', 'none'),
                  disabled=(LINE, '#9aa1ad', LINE, 'none'), red=(RED, '#fff', '#b4262b', 'none'))
    bg, col, sh, bd = styles[kind]
    shadow = f'box-shadow:0 4px 0 {sh};' if kind not in ('ghost',) else ''
    w = 'width:100%;' if full else 'padding:0 22px;'
    ic_ = ic(icon, 20, 2.6) if icon else ''
    return f'<a href="{href}" class="t" style="{w}box-sizing:border-box;height:{h}px;display:flex;align-items:center;justify-content:center;gap:8px;border-radius:16px;background:{bg};color:{col};border:{bd};{shadow}font:900 16px {FONT};letter-spacing:.06em;text-transform:uppercase;{extra}">{ic_}{text}</a>'

def ibtn(icon, label, href='#', size=44, col=MUT, bg='transparent', border='none'):
    return f'<a href="{href}" aria-label="{label}" class="t" style="width:{size}px;height:{size}px;flex:none;border-radius:14px;display:flex;align-items:center;justify-content:center;color:{col};background:{bg};border:{border}">{ic(icon, 26, 2.6)}</a>'

def stat(icon, val, col, label):
    return f'<a href="#" aria-label="{label}" style="display:flex;align-items:center;gap:5px;height:40px;padding:0 6px;color:{col};font:900 16px {FONT}">{ic(icon, 24, 2.4)}<span>{val}</span></a>'

def topbar(subj_col='#2563eb', subj_label='Matematika'):
    flag = f'<a href="Subject.dc.html" aria-label="Fan: {subj_label}" class="t" style="display:flex;align-items:center;gap:8px;height:40px;padding:0 10px 0 6px;border-radius:12px;border:2px solid {LINE};box-shadow:0 3px 0 {LINE};color:{INK};font:900 14px {FONT}"><span style="width:26px;height:26px;border-radius:8px;background:{subj_col};display:flex;align-items:center;justify-content:center;color:#fff;font:900 13px {FONT}">½</span>{subj_label}</a>'
    return f'<header style="position:absolute;left:0;right:0;top:0;height:64px;padding:0 14px;box-sizing:border-box;display:flex;align-items:center;justify-content:space-between;background:#fff;border-bottom:2px solid {LINE};z-index:5">{flag}<div style="display:flex;gap:2px">{stat("flame", "5", FLAME, "Seriya: 5 kun")}{stat("bolt", "320", "#d99a00", "320 XP")}</div></header>'

TABS = [('home', 'Dunyo', 'Main.dc.html'), ('map', 'Darslar', 'Subject.dc.html'), ('game', "O'yinlar", 'Games.dc.html'), ('hero', 'Ustoz', 'Tutors.dc.html'), ('user', 'Profil', 'Profile.dc.html')]
def tabs(active, dark=False):
    out = ''
    for k, l, href in TABS:
        on = k == active
        if dark:
            col = '#ffffff' if on else '#8e94c8'; box = f'border:2px solid {"#3a43a8" if on else "transparent"};background:{"#262d86" if on else "transparent"};'
        else:
            col = BLUE if on else '#8a93a3'; box = f'border:2px solid {"#b9d0fb" if on else "transparent"};background:{BLUE_L if on else "transparent"};'
        cur = ' aria-current="page"' if on else ''
        out += f'<a href="{href}" aria-label="{l}"{cur} style="flex:1;height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;border-radius:14px;{box}color:{col};font:900 10px {FONT};letter-spacing:.03em">{ic(k, 24, 2.6)}<span>{l}</span></a>'
    bg = NAVY if dark else '#fff'; bt = '#262d86' if dark else LINE
    return f'<nav aria-label="Asosiy bo‘limlar" style="position:absolute;left:0;right:0;bottom:0;height:76px;padding:8px 10px 16px;box-sizing:border-box;display:flex;gap:4px;background:{bg};border-top:2px solid {bt};z-index:5">{out}</nav>'

def progress(pct, col=GREEN, h=16, bg=LINE):
    hl = f'<span style="position:absolute;left:8px;right:8px;top:4px;height:4px;border-radius:2px;background:#ffffff59"></span>' if pct > 6 else ''
    return f'<div role="progressbar" aria-valuenow="{pct}" aria-valuemin="0" aria-valuemax="100" style="flex:1;height:{h}px;border-radius:{h}px;background:{bg};overflow:hidden"><div style="position:relative;width:{pct}%;height:100%;border-radius:{h}px;background:{col}">{hl}</div></div>'

def speech(text, face=True, size=64, extra=''):
    av = f'<img src="{A["face"]}" alt="Lola" style="width:{size}px;height:{size}px;border-radius:50%;flex:none;background:{BG2}">' if face else ''
    return f'<div style="display:flex;align-items:flex-end;gap:10px;{extra}">{av}<div style="position:relative;padding:12px 14px;border:2px solid {LINE};border-radius:16px;background:#fff;font:800 15px/1.4 {FONT};color:{INK}"><span style="position:absolute;left:-9px;bottom:14px;width:14px;height:14px;background:#fff;border-left:2px solid {LINE};border-bottom:2px solid {LINE};transform:rotate(45deg)"></span>{text}</div></div>'

def card(inner, pad=16, extra=''):
    return f'<div style="border:2px solid {LINE};border-radius:18px;background:#fff;padding:{pad}px;box-shadow:0 3px 0 {LINE};{extra}">{inner}</div>'

def choice(text, state='idle', h=64, sub=None, lead=None, size=22):
    st = dict(idle=('#fff', LINE2, INK, LINE2), sel=(BLUE_L, '#84aef7', BLUE, '#84aef7'), right=(GREEN_L, '#7cc98d', GREEN_T, '#7cc98d'),
              wrong=(AMBER_L, '#f2c27c', AMBER_T, '#f2c27c'), dim=('#fff', LINE, '#b6bcc6', LINE))[state]
    bg, bd, col, sh = st
    ld = f'<span style="width:30px;height:30px;border-radius:9px;border:2px solid {bd};display:flex;align-items:center;justify-content:center;font:900 13px {FONT};color:{col};flex:none">{lead}</span>' if lead else ''
    sb = f'<span style="display:block;font:700 13px {FONT};color:{MUT}">{sub}</span>' if sub else ''
    return f'<button aria-pressed="{"true" if state == "sel" else "false"}" class="t" style="width:100%;min-height:{h}px;border-radius:16px;border:2px solid {bd};background:{bg};box-shadow:0 4px 0 {sh};color:{col};display:flex;align-items:center;justify-content:{"flex-start" if lead else "center"};gap:12px;padding:10px 14px;cursor:pointer;font:900 {size}px {FONT};text-align:left">{ld}<span>{text}{sb}</span></button>'

def flame_art(n, size=120):
    return f'<svg width="{size}" height="{int(size * 1.15)}" viewBox="0 0 100 115" role="img" aria-label="{n} kunlik seriya olovi"><path d="M50 4c4 22 40 32 40 66a40 40 0 0 1-80 0c0-18 11-26 14-44 10 7 16 17 16 29 8-13 10-34 10-51z" fill="{FLAME}"/><path d="M50 52c2 11 20 16 20 33a20 20 0 0 1-40 0c0-9 6-13 7-22 5 4 8 9 8 15 4-7 5-17 5-26z" fill="{GOLD}"/></svg>'

def pie(frac_deg, size=56, col=BLUE):
    # flat pie via two arcs (no gradients)
    import math
    r = size / 2 - 3; cx = cy = size / 2
    a = math.radians(frac_deg - 90)
    x, y = cx + r * math.cos(a), cy + r * math.sin(a)
    large = 1 if frac_deg > 180 else 0
    path = f'M{cx} {cy}L{cx} {cy - r}A{r} {r} 0 {large} 1 {x:.1f} {y:.1f}Z' if frac_deg < 360 else ''
    fill = f'<path d="{path}" fill="{col}"/>' if path else f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{col}"/>'
    return f'<svg width="{size}" height="{size}" viewBox="0 0 {size} {size}" aria-hidden="true"><circle cx="{cx}" cy="{cy}" r="{r}" fill="#fff" stroke="{INK}" stroke-width="3"/>{fill}<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{INK}" stroke-width="3"/></svg>'

def topic_glyph(kind, col):
    g = {'kasr': '<circle cx="32" cy="32" r="18" fill="none" stroke="#fff" stroke-width="5"/><path d="M32 32V14A18 18 0 0 1 50 32z" fill="#fff"/>',
         'foiz': '<circle cx="21" cy="21" r="6" fill="none" stroke="#fff" stroke-width="5"/><circle cx="43" cy="43" r="6" fill="none" stroke="#fff" stroke-width="5"/><path d="M45 17L19 47" stroke="#fff" stroke-width="5" stroke-linecap="round"/>',
         'tenglama': '<path d="M14 24h14M14 34h14M38 20l12 16M50 20L38 36" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M16 46h32" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".6"/>',
         'geo': '<path d="M14 46L28 18l14 28z" fill="#fff"/><rect x="34" y="30" width="18" height="18" rx="3" fill="none" stroke="#fff" stroke-width="5"/>'}[kind]
    return f'<svg width="64" height="64" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="18" fill="{col}"/>{g}</svg>'

def medal(col, icon, size=64):
    return f'<svg width="{size}" height="{size}" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 3l25 14v30L32 61 7 47V17z" fill="{col}"/><path d="M32 9l20 11.5v23L32 55 12 43.5v-23z" fill="#fff" opacity=".22"/><g transform="translate(20 20)" color="#fff">{ic(icon, 24, 2.6)}</g></svg>'

def sheet_dim():
    return f'<div style="position:absolute;inset:0;background:#0f1320;opacity:.45;z-index:8"></div>'
