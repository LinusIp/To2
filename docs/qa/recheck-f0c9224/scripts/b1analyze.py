# QA B1 analysis: b1.json (b1probe.mjs) + warm-list.txt (warm-lessons.mjs --list) → table per tutor × lesson.
# usage: python3 -I b1analyze.py b1.json warm-list.txt
import json, sys, re, collections
d = json.load(open(sys.argv[1]))
warm = collections.defaultdict(set)
for line in open(sys.argv[2], encoding="utf-8"):
    p = line.rstrip("\n").split("\t")
    if len(p) == 5:
        warm[(p[0], p[1])].add((p[3], p[4]))
NAMES = ["Ziyo", "Lola", "Blokbek", "Sardor", "Ravshan", "Diyorbek", "Shadow", "Shox"]
norm = lambda s: s.replace("‘", "'").replace("’", "'").replace("ʻ", "'").replace("ʼ", "'")
rows = []
for r in d:
    me = r["tutor"].capitalize()
    tts = [q for q in r["reqs"] if not q["check"]]
    greet_cap = next((c for c in r["caps"] if "Salom" in c), None)
    greet_tts = next((q for q in tts if "Salom" in q["text"]), None)
    others = sorted({n for n in NAMES if n != me for t in r["caps"] + [q["text"] for q in tts] if re.search(r"\b" + n + r"\b", t)})
    token = any("{tutor}" in t for t in r["caps"] + [q["text"] for q in tts])
    ustoz = any(re.search(r"\bustoz\b", t, re.I) for t in r["caps"] + [q["text"] for q in tts])
    ustoz_warn = [l for l in r["logs"] if "ustoz" in l or "no tutorId" in l]
    voices = sorted({q["voice"] for q in tts})
    keep = sorted({q["keep"] for q in tts})
    texts = collections.Counter((q["emotion"], q["text"]) for q in tts)
    dups = [k for k, v in texts.items() if v > 1]
    w = warm[(r["tutor"], r["skill"])]
    wn = {(e, norm(t)) for e, t in w}
    notwarm = [k for k in texts if (k[0], norm(k[1])) not in wn]
    ok = bool(greet_cap and f"men {me}" in greet_cap and greet_tts and f"men {me}" in greet_tts["text"] and not others and not token and voices == [r["tutor"]])
    rows.append(dict(tutor=r["tutor"], skill=r["skill"], ok=ok, cap=greet_cap, tts=greet_tts["text"] if greet_tts else None, emo=greet_tts["emotion"] if greet_tts else None,
                     voices=voices, keep=keep, others=others, token=token, ustoz=ustoz, ustoz_warn=ustoz_warn, nTts=len(tts), dups=dups, notwarm=notwarm,
                     reachedAsk=r["reachedAsk"], stage=r["stageLabel"], row=r["rowName"], nCaps=len(r["caps"]), errors=[l for l in r["logs"] if l.startswith(("error", "pageerror"))]))
for x in rows:
    print(json.dumps(x, ensure_ascii=False))
print("\nALL OK:", all(x["ok"] for x in rows), "| any other name:", any(x["others"] for x in rows), "| any {tutor}:", any(x["token"] for x in rows),
      "| any ustoz:", any(x["ustoz"] for x in rows), "| lines not in warm list:", sum(len(x["notwarm"]) for x in rows))
