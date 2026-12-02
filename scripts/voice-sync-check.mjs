// Voice ↔ tutor sync on the real lesson: for every spoken line, when do the mouth, the talk pose, the karaoke and the
// chalk start compared with the moment the SOUND starts (the shared <audio> element's `playing` event)?
// Also: how much of the time the mouth moves while no sound plays.
//
// 0 VoiceLab credits, always: every /api/tts request is first dry-run with &check=1 on the audio source; a line that
// would cost anything goes captions-only (204) instead of being generated.
//   node scripts/voice-sync-check.mjs https://to2.locallabs-io.workers.dev            (production as it is)
//   node scripts/voice-sync-check.mjs http://localhost:5212 --audio https://to2…dev    (local build, prod's cached audio)
// Options: lesson=<skillId> (default nat-place-value) · --delay <ms> (hold every clip this long: an "uncached" line
// whose audio takes seconds to generate, without generating anything) · --secs <n> (how long to watch, default 75).
import { chromium } from "@playwright/test";
const args = process.argv.slice(2);
const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const base = args.find((a) => a.startsWith("http") && args[args.indexOf(a) - 1] !== "--audio") ?? "http://localhost:5212";
const audioFrom = opt("--audio", base);
const lesson = args.find((a) => a.startsWith("lesson="))?.slice(7) ?? "nat-place-value";
const delay = Number(opt("--delay", 0));
const secs = Number(opt("--secs", 75));

const browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
let paid = 0;
let clips = 0;
await page.route("**/api/tts**", async (route) => {
  const u = new URL(route.request().url());
  const src = audioFrom + u.pathname + u.search;
  const chk = await ctx.request.get(src + "&check=1").then((r) => r.json()).catch(() => null);
  if (!chk || chk.credits > 0 || !chk.cached) {
    paid++;
    return route.fulfill({ status: 204, headers: { "x-tts-error": "measure-uncached" } });
  }
  const res = await ctx.request.get(src);
  if (delay) await new Promise((r) => setTimeout(r, delay));
  clips++;
  return route.fulfill({ response: res });
});
const r = await ctx.request.post(base + "/api/user", { data: { nickname: "Sync", grade: 5, characterId: "ziyo" } });
if (!r.ok()) throw new Error("guest " + r.status());
await page.addInitScript(() => {
  for (const k of Object.keys(localStorage)) if (k.startsWith("to2:stage-lesson")) localStorage.removeItem(k);
  const w = window;
  const log = (w.__sync = { lines: [], frames: 0, mouthSilent: 0, mouthTalking: 0 });
  const t = () => performance.now();
  // the shared <audio> element: every `playing` / `pause` / `ended`
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...a) {
    if (!this.__syncHooked) {
      this.__syncHooked = true;
      w.__aud = this;
      this.addEventListener("playing", () => {
        const cur = log.lines[log.lines.length - 1];
        if (cur && cur.playing == null && !this.muted && this.src.startsWith("blob:")) cur.playing = t();
      });
    }
    return play.apply(this, a);
  };
  let lastCap = null;
  const hook = () => {
    const run = w.__lesson;
    if (!run || run.__syncHooked) return;
    run.__syncHooked = true;
    run.subscribe(() => {
      const c = run.state().caption;
      if (!c) return;
      if (c !== lastCap && (!lastCap || c.text !== lastCap.text || c.fromMs !== lastCap.fromMs)) {
        if (!lastCap || c.text !== lastCap.text) log.lines.push({ text: c.text.slice(0, 40), start: t(), playing: null, mouth: null, talk: null, karaoke: null, chalk: null, closed: false, open: 0, openSilent: 0 });
      }
      const cur = log.lines[log.lines.length - 1];
      if (cur && c.durationMs > 0 && cur.karaoke == null) cur.karaoke = t();
      lastCap = c;
    });
  };
  let wasActive = false;
  const loop = () => {
    hook();
    const s = w.__stage;
    const cur = log.lines[log.lines.length - 1];
    // the talk pose = the runner's speakStart reaching the tutor (wrapped once per stage)
    if (s?.tutor && !s.tutor.__syncHooked) {
      s.tutor.__syncHooked = true;
      const ev = s.tutor.event;
      s.tutor.event = (e) => {
        const c = log.lines[log.lines.length - 1];
        if (e === "speakStart" && c && c.talk == null) {
          c.talk = t();
          c.talkBy = "event " + (new Error().stack ?? "").split(String.fromCharCode(10)).slice(2, 6).join(" | ");
        }
        return ev(e);
      };
      const say = s.tutor.say; // say() turns the talk pose on too
      s.tutor.say = (text, audio) => {
        const c = log.lines[log.lines.length - 1];
        if (c && c.talk == null) {
          c.talk = t();
          c.talkBy = "say " + (new Error().stack ?? "").split(String.fromCharCode(10)).slice(2, 6).join(" | ");
        }
        return say(text, audio);
      };
    }
    // the mouth = the rig's mouth_0..3 meshes (mouth_rest when closed); works on any build
    if (s?.tutor?.root && (!s.__syncMouths?.length || s.__syncRoot !== s.tutor.root)) {
      s.__syncRoot = s.tutor.root;
      s.__syncMouths = ["mouth_0", "mouth_1", "mouth_2", "mouth_3"].map((n) => s.tutor.root.getObjectByName(n)).filter(Boolean);
    }
    const mouths = s?.__syncMouths ?? [];
    const d = mouths.length ? { mouth: mouths.some((m) => m.visible) ? 1 : -1 } : null;
    const a = w.__aud;
    const sounding = !!a && !a.paused && !a.ended && !a.muted && a.src.startsWith("blob:");
    if (d && cur) {
      log.frames++;
      const open = d.mouth >= 0;
      // the line's own mouth: the previous line's closes 120 ms after its end, so count from the first closed frame
      if (!open) cur.closed = true;
      if (open && cur.closed && cur.mouth == null) cur.mouth = t();
      if (open) cur.open++;
      if (open && !sounding) cur.openSilent++;
      const act = !!s.board?.snapshot?.().active;
      if (act && !wasActive && cur.chalk == null) cur.chalk = t();
      wasActive = act;
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
});
await page.goto(`${base}/lesson/${lesson}`);
const startBtn = page.getByTestId("start");
await startBtn.waitFor({ state: "visible", timeout: 30_000 }).catch(() => {});
if (await startBtn.isVisible()) await startBtn.click();
await page.waitForTimeout(secs * 1000);
const out = await page.evaluate(() => window.__sync);
await browser.close();

const rel = (x, p) => (x == null || p == null ? null : Math.round(x - p));
const rows = out.lines.map((l) => ({ text: l.text, wait: rel(l.playing, l.start), mouth: rel(l.mouth, l.playing ?? l.start), talk: rel(l.talk, l.playing ?? l.start), karaoke: rel(l.karaoke, l.playing ?? l.start), chalk: rel(l.chalk, l.playing ?? l.start), audio: l.playing != null }));
const fmt = (v) => (v == null ? "   —" : String(v).padStart(6));
console.log(`${base}  lesson ${lesson}  delay ${delay} ms  clips ${clips}  captions-only (would cost) ${paid}`);
console.log("line                                       sound  mouth   talk karaoke  chalk   (ms; sound = request→playing, others vs the sound)");
for (const r of rows) console.log(`${r.text.padEnd(42)} ${fmt(r.wait)} ${fmt(r.mouth)} ${fmt(r.talk)} ${fmt(r.karaoke)} ${fmt(r.chalk)}${r.audio ? "" : "   (captions-only)"}`);
const med = (k) => {
  const v = rows.filter((r) => r.audio && r[k] != null).map((r) => r[k]).sort((a, b) => a - b);
  return v.length ? `${v[Math.floor(v.length / 2)]} (min ${v[0]}, max ${v[v.length - 1]}, n ${v.length})` : "—";
};
if (process.env.TRACE) for (const l of out.lines) console.log("  ", l.text.slice(0, 20), "→", l.talkBy);
console.log(`median, lines with audio — sound wait ${med("wait")} · mouth ${med("mouth")} · talk ${med("talk")} · karaoke ${med("karaoke")} · chalk ${med("chalk")}`);
const voiced = out.lines.filter((l) => l.playing != null);
const open = voiced.reduce((a, l) => a + l.open, 0);
const silent = voiced.reduce((a, l) => a + l.openSilent, 0);
console.log(`lines with audio: mouth open with no sound in ${silent} of ${open} open frames (${open ? Math.round((100 * silent) / open) : 0} %)`);
