// QA probe for the v4 app fixes. usage: node appfix.mjs <outdir>
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire("/home/user/To2/package.json");
const { chromium } = require("playwright");
const { AxeBuilder } = require("@axe-core/playwright");
const BASE = process.env.BASE ?? "http://localhost:5218";
const out = process.argv[2] ?? ".";
fs.mkdirSync(out, { recursive: true });
const R = {};
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });

async function newCtx(o = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, ...o });
  return ctx;
}
async function guest(page, tutor = "ziyo") {
  const r = await page.request.post(BASE + "/api/user", { data: { nickname: "QA", grade: 6, characterId: tutor } });
  return r.status();
}

// 1. first open: title + any "Ilmobod" text ever in the DOM
{
  const ctx = await newCtx();
  const page = await ctx.newPage();
  await page.addInitScript(() => {
    const W = window;
    W.__titles = [];
    W.__ilm = [];
    const look = () => {
      const t = document.title;
      if (W.__titles[W.__titles.length - 1] !== t) W.__titles.push(t);
      const h = document.documentElement?.outerHTML ?? "";
      if (/Ilmobod/i.test(h)) W.__ilm.push(performance.now());
    };
    new MutationObserver(look).observe(document, { subtree: true, childList: true, characterData: true, attributes: true });
    document.addEventListener("DOMContentLoaded", look);
  });
  const resp = await page.goto(BASE + "/");
  const raw = await resp.text();
  await page.screenshot({ path: `${out}/splash-0ms.png` });
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/splash-3s.png` });
  const manifest = await (await page.request.get(BASE + "/manifest.webmanifest")).json();
  R.firstOpen = {
    rawHtmlTitle: (raw.match(/<title>([^<]*)<\/title>/) ?? [])[1] ?? null,
    rawHasIlmobod: /Ilmobod/i.test(raw),
    titles: await page.evaluate(() => window.__titles),
    ilmobodSeen: (await page.evaluate(() => window.__ilm)).length,
    bodyHasBuddy: /Buddy/.test(await page.evaluate(() => document.body.innerText)),
    manifest: { name: manifest.name, short_name: manifest.short_name },
    url: page.url(),
  };
  await ctx.close();
}

const PAGES = { home: "/home", tutors: "/tutors", games: "/games", path: "/tower/kasrlar", lesson: "/lesson/nat-place-value" };

// 2/3. overscroll + scrollbars (mobile and a desktop context: desktop Chromium has classic scrollbars)
for (const [label, opts] of [["mobile390", {}], ["desktop1280", { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false }]]) {
  const ctx = await newCtx(opts);
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await guest(page);
  R[`scroll_${label}`] = {};
  for (const [name, path] of Object.entries(PAGES)) {
    await page.goto(BASE + path);
    await page.waitForTimeout(name === "lesson" ? 4000 : 2500);
    R[`scroll_${label}`][name] = await page.evaluate(() => {
      const cs = (e) => getComputedStyle(e);
      const scrollers = [...document.querySelectorAll("*")].filter((e) => {
        const s = cs(e);
        return /(auto|scroll)/.test(s.overflowY + s.overflowX) && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1);
      });
      const de = document.documentElement;
      return {
        htmlOverscroll: cs(de).overscrollBehaviorY + "/" + cs(de).overscrollBehaviorX,
        bodyOverscroll: cs(document.body).overscrollBehaviorY + "/" + cs(document.body).overscrollBehaviorX,
        pageScrollbarPx: window.innerWidth - de.clientWidth,
        pageScrolls: de.scrollHeight > window.innerHeight,
        scrollersWithVisibleBar: scrollers
          .map((e) => ({ tag: e.tagName + (e.className && typeof e.className === "string" ? "." + e.className.split(" ")[0] : ""), barY: e.offsetWidth - e.clientWidth - parseFloat(cs(e).borderLeftWidth) - parseFloat(cs(e).borderRightWidth), sw: cs(e).scrollbarWidth }))
          .filter((x) => x.barY > 0),
        nScrollers: scrollers.length,
      };
    });
  }
  await ctx.close();
}

// 4. /tutors: no sample questions; choosing a tutor → wave + greeting (record /api/tts + greeting file requests)
{
  const ctx = await newCtx();
  const page = await ctx.newPage();
  const net = [];
  page.on("request", (q) => {
    const u = q.url();
    if (u.includes("/api/tts") || u.includes("/audio/greetings")) net.push({ url: u.replace(BASE, "").slice(0, 160) });
  });
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await guest(page, "ziyo");
  await page.goto(BASE + "/tutors");
  await page.waitForTimeout(3500);
  await page.screenshot({ path: `${out}/tutors-open.png` });
  const text = await page.evaluate(() => document.body.innerText);
  const chips = ["Istalgan savolni ber", "Kasrni qanday qisqartiraman?", "Tezlik formulasi", "Uy vazifamni tekshir"].filter((c) => text.includes(c));
  const bubble0 = text.match(/Salom[^\n]*/)?.[0] ?? null;
  // choose Lola
  const before = net.length;
  const lola = page.getByRole("button", { name: /Lola/ }).first();
  let chose = false;
  if (await lola.count()) {
    await lola.click();
    chose = true;
  }
  const waves = [];
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(250);
    waves.push(await page.evaluate(() => document.body.innerText.match(/Salom[^\n]*/)?.[0] ?? null));
    if (i === 3) await page.screenshot({ path: `${out}/tutors-after-choose-lola.png` });
  }
  const html = await page.content();
  R.tutors = {
    sampleQuestionsFound: chips,
    firstGreetingBubble: bubble0,
    chose,
    greetingAfterChoose: [...new Set(waves.filter(Boolean))],
    netOnOpen: net.slice(0, before),
    netOnChoose: net.slice(before),
    canvasPresent: (await page.locator("canvas").count()) > 0,
  };
  // calm-mode wave is skipped by design; we read the hero's wave input via its debug if any
  void html;
  await ctx.close();
}

// 5. path background
{
  const ctx = await newCtx();
  const page = await ctx.newPage();
  await guest(page);
  await page.goto(BASE + "/tower/kasrlar");
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/path-390.png` });
  await page.screenshot({ path: `${out}/path-390-full.png`, fullPage: true });
  R.path = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll('[data-testid="unit-path"] img')].map((i) => ({ src: i.getAttribute("src"), nat: i.naturalWidth, complete: i.complete, top: i.style.top }));
    return { meadow: imgs.filter((i) => /meadow/.test(i.src ?? "")), nImgs: imgs.length, svgTreesLeft: document.querySelectorAll('[data-testid="unit-path"] svg').length };
  });
  await ctx.close();
}

// 6. /games fits one screen
R.games = {};
for (const [w, h] of [[390, 844], [360, 740]]) {
  const ctx = await newCtx({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await guest(page);
  await page.goto(BASE + "/games");
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${out}/games-${w}x${h}.png` });
  R.games[`${w}x${h}`] = await page.evaluate(() => ({ docH: document.documentElement.scrollHeight, bodyH: document.body.scrollHeight, innerH: window.innerHeight, scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth }));
  await ctx.close();
}

// 7. axe on changed screens (serious/critical)
R.axe = {};
for (const [mode, ls] of [["off", null], ["on", JSON.stringify({ voiceFirst: true, highContrast: true, textScale: 1.5, bigCaptions: true, vibrate: true, handsFree: true, bigTargets: true, calm: true, dyslexiaFont: true, speechRate: 1, presets: ["vision", "hearing", "motor", "focus"], asked: true })]]) {
  for (const [name, path] of Object.entries({ splash: "/", tutors: "/tutors", games: "/games", path: "/tower/kasrlar", home: "/home" })) {
    const ctx = await newCtx();
    const page = await ctx.newPage();
    await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
    await guest(page);
    if (ls) await page.addInitScript((v) => localStorage.setItem("to2-a11y", v), ls);
    await page.goto(BASE + path);
    await page.waitForTimeout(3000);
    const res = await new AxeBuilder({ page }).analyze();
    R.axe[`${name}/${mode}`] = {
      serious: res.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) })),
      minor: res.violations.filter((v) => !(v.impact === "serious" || v.impact === "critical")).map((v) => `${v.id}(${v.impact})`),
    };
    await ctx.close();
  }
}

// 8. 360 px with 150 % text: no sideways scroll
R.text150 = {};
{
  const ctx = await newCtx({ viewport: { width: 360, height: 740 } });
  const page = await ctx.newPage();
  await page.route("**/api/tts**", (r) => r.fulfill({ status: 204 }));
  await guest(page);
  await page.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ textScale: 1.5, asked: true })));
  for (const [name, path] of Object.entries({ splash: "/", home: "/home", tutors: "/tutors", games: "/games", path: "/tower/kasrlar", lesson: "/lesson/nat-place-value", settings: "/settings" })) {
    await page.goto(BASE + path);
    await page.waitForTimeout(name === "lesson" ? 5000 : 2500);
    R.text150[name] = await page.evaluate(() => {
      const de = document.documentElement;
      const wide = [...document.querySelectorAll("body *")]
        .filter((e) => {
          const r = e.getBoundingClientRect();
          return r.width > 0 && r.right > window.innerWidth + 1 && getComputedStyle(e).position !== "fixed";
        })
        .slice(0, 3)
        .map((e) => e.tagName + "." + (typeof e.className === "string" ? e.className.split(" ").slice(0, 2).join(".") : ""));
      return { dataText: de.dataset.text ?? null, scrollW: de.scrollWidth, clientW: de.clientWidth, sideways: de.scrollWidth > de.clientWidth, overflowingEls: wide };
    });
    await page.screenshot({ path: `${out}/text150-360-${name}.png` });
  }
  await ctx.close();
}

fs.writeFileSync(`${out}/appfix.json`, JSON.stringify(R, null, 1));
console.log(JSON.stringify(R, null, 1));
await browser.close();
