import json, sys, collections
d = json.load(open(sys.argv[1]))
ev, samp, reqs = d["ev"], d["samp"], d["reqs"]
print("lesson", d["skill"], "tutor", d["tutor"], "reachedAsk", d["reachedAsk"], "consoleErr", len(d["consoleErr"]))
plays = [e for e in ev if e["e"] == "playing"]
ends = [e for e in ev if e["e"] == "ended"]
runs = [e for e in ev if e["e"] == "board.run"]
lines = []
for i, p in enumerate(plays):
    end = next((e["t"] for e in ends if e["t"] > p["t"]), 1e12)
    # loading window: from the caption change (voice=loading) to playing
    load_start = None
    for s in samp:
        if s["t"] <= p["t"] and s["voice"] == "loading":
            if load_start is None or (prev_voice != "loading"):
                load_start = s["t"]
        prev_voice = s["voice"] if s["t"] <= p["t"] else prev_voice if 'prev_voice' in dir() else None
    lines.append(dict(i=i, play=p["t"], end=end))

def samples_between(a, b):
    return [s for s in samp if a <= s["t"] < b]

prev_end = None
worst_open = 0
karaoke_ahead = []
chalk_ahead = []
gaps = []
for L in lines:
    # loading window = samples with voice == loading just before play
    ld = [s for s in samp if s["t"] < L["play"] and (prev_end is None or s["t"] > prev_end) and s["voice"] == "loading"]
    ld_from = ld[0]["t"] if ld else None
    # mouth during load (skip the first 250 ms after the previous line ended: the release tail)
    tail = (prev_end or 0) + 250
    load_mouth = sorted(set(s["mouth"] for s in ld if s["t"] > tail))
    load_said = max([s["said"] for s in ld if s["cap"] == (ld[-1]["cap"] if ld else None)] or [0])
    # first open mouth (frame >= 1) after playing
    op = next((s["t"] for s in samp if s["t"] >= L["play"] - 200 and s["mouth"] is not None and s["mouth"] >= 1), None)
    first_any = next((s["t"] for s in samp if s["t"] >= L["play"] - 200 and s["mouth"] is not None and s["mouth"] >= 0), None)
    # karaoke ahead of audio: words lit fraction vs audio position fraction during the line
    worst = 0
    for s in samples_between(L["play"], L["end"]):
        if s["words"] and s["adur"]:
            wf = s["said"] / s["words"]
            af = (s["act"] or 0) / s["adur"]
            worst = max(worst, wf - af)
    karaoke_ahead.append(worst)
    # chalk: board.run during this line before playing?
    ch = [r for r in runs if (prev_end or 0) < r["t"] < L["end"]]
    early = [r for r in ch if r["t"] < L["play"]]
    gap = (L["play"] - prev_end) if prev_end else None
    cap = next((s["cap"] for s in samp if s["t"] >= L["play"]), "")
    print(f"line {L['i']}: '{cap[:34]}' load {round(L['play']-ld_from) if ld_from else '-'} ms | mouth during load {load_mouth} | karaoke words lit before sound {load_said} | "
          f"playing→mouth on(frame0) {round(first_any-L['play']) if first_any else None} ms, →open(frame≥1) {round(op-L['play']) if op else None} ms | "
          f"karaoke max lead {worst:+.2f} | chalk cmds {len(ch)} (before sound {len(early)}; first after sound {round(ch[0]['t']-L['play']) if ch else '-'} ms) | gap from prev end {round(gap) if gap is not None else '-'} ms")
    prev_end = L["end"]

print("\nTTS requests:")
cnt = collections.Counter((r["text"], r["emotion"]) for r in reqs if not r["check"])
for r in reqs:
    print(f"  t={r['at']:>6} keep={r['keep']} emo={r['emotion']} nth={r['nth']} voice={r['voice']} '{r['text'][:50]}'")
print("  duplicates (same text+emotion requested >1):", [k for k, v in cnt.items() if v > 1])
print("  all keep=1:", all(r["keep"] == "1" for r in reqs))
