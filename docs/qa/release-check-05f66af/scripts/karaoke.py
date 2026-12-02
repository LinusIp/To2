import json, sys, glob
d = json.load(open(sys.argv[1]))
# full caption texts from the lesson json (caption = original text with {tutor} filled; word split on whitespace)
texts = []
for f in glob.glob('/home/user/To2/src/data/lessons/*.json'):
    for s in json.load(open(f))['steps']:
        for k in ('text','right','wrong'):
            if isinstance(s.get(k), str): texts.append(s[k])
        for h in s.get('hints', []) or []: texts.append(h)
def full(cap40):
    for t in texts:
        tt = t.replace('{tutor}', 'Lola').replace('{tutor}', 'Ziyo')
        for name in ('Lola','Ziyo','Blokbek'):
            tt = t.replace('{tutor}', name)
            if tt.startswith(cap40) or tt[:40] == cap40: return tt
    return None
worst = []; stale = []
prev = None
for s in d['samp']:
    if prev and s['cap'] != prev['cap'] and s['said'] > 0: stale.append((round(s['t']), s['said'], s['cap'][:25]))
    prev = s
    if not s['words'] or not s['adur'] or s['ap'] is not False: continue
    t = full(s['cap'])
    if not t: continue
    words = t.split()
    ends, at = [], 0
    for w in words: at += len(w) + 1; ends.append(at)
    total = at
    n = s['said']
    if n == 0: continue
    mid = ends[n-1] - (len(words[n-1]) + 1) / 2   # the last lit word's middle, in chars
    need_ms = mid / total * s['adur']              # audio time at which it may light
    worst.append((s['act'] - need_ms, round(s['t']), n, s['act'], round(need_ms), s['cap'][:20]))
worst.sort()
print('karaoke: lit-word mid vs audio time, most-ahead samples (negative = lit before the audio reached it, ms):')
for w in worst[:5]: print('  ', [round(w[0])] + list(w[1:]))
print('  samples checked:', len(worst))
print('stale highlight on a new caption (frames where the new line showed the old line\'s lit words):', stale)
