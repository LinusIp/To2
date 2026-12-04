// UI audit runner (Gate 2, agent B). Screenshots + JSON findings; touches no app code, makes no voice calls (/api/tts + /api/stt stubbed).
// Needs `pnpm dev --port 5173` with MOCK_AI=1 in .dev.vars. Run: PW_CHROMIUM=/opt/pw-browsers/chromium node docs/plan/ui-audit/audit.mjs /tmp/ui-audit.json
// Env: ONLY=home,lesson (screens) · VPS=360x800,820x1180 (viewports). Re-compress PNGs afterwards if committing them.
import { createRequire } from "node:module";
import fs from "node:fs";
const require = createRequire(new URL("../../../package.json", import.meta.url));
const { chromium } = require("@playwright/test");
const AxeBuilder = require("@axe-core/playwright").default;

const BASE = "http://localhost:5173";
const OUT = new URL(".", import.meta.url).pathname.replace(/\/$/, "");
const JSON_OUT = process.argv[2] ?? "ui-audit.json";
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const VPS = (process.env.VPS ?? "360x800,393x852,412x915,820x1180").split(",").map((s) => s.split("x").map(Number));
fs.mkdirSync(OUT, { recursive: true });

const SCREENS = [
  ["landing", "/"], ["onboarding", "/onboarding"], ["diagnostic", "/diagnostic"], ["home", "/home"],
  ["fan-matematika", "/fan/matematika"], ["tower-kasrlar", "/tower/kasrlar"], ["roadmap", "/roadmap"],
  ["lesson", "/lesson/frac-add-unlike"], ["practice", "/practice/frac-add-unlike"], ["review", "/review"],
  ["all-done", "/all-done"], ["tutors", "/tutors"], ["tutors-ask", "/tutors/ask"], ["profile", "/profile"],
  ["rewards", "/rewards"], ["settings", "/settings"], ["qulaylik", "/qulaylik"], ["parent", "/parent"],
];
const FIRST = [["landing-new", "/"], ["onboarding-new", "/onboarding"], ["diagnostic-new", "/diagnostic"]];

const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM || undefined, args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const results = [];

async function inspect(page) {
  return page.evaluate(() => {
    const vw = innerWidth, vh = innerHeight;
    const se = document.scrollingElement;
    const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && +cs.opacity > 0.05; };
    const label = (el) => {
      const t = (el.getAttribute("aria-label") || el.innerText || el.getAttribute("title") || el.getAttribute("alt") || el.value || "").trim().replace(/\s+/g, " ").slice(0, 50);
      const tid = el.getAttribute("data-testid");
      return `<${el.tagName.toLowerCase()}${tid ? ` data-testid=${tid}` : ""}${el.className && typeof el.className === "string" ? ` .${el.className.split(/\s+/).filter(Boolean).slice(0, 2).join(".")}` : ""}> "${t}"`;
    };
    const out = {};
    out.docScroll = { sw: se.scrollWidth, cw: se.clientWidth, sh: se.scrollHeight, ch: se.clientHeight, bodySW: document.body.scrollWidth };
    // elements sticking out of the right edge
    out.overflowX = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > vw + 1 && vis(el)) {
        // ignore if an ancestor clips it
        let p = el.parentElement, clipped = false;
        while (p && p !== document.body) { const cs = getComputedStyle(p); if (/(hidden|clip|auto|scroll)/.test(cs.overflowX) && p.getBoundingClientRect().right <= vw + 1) { clipped = true; break; } p = p.parentElement; }
        if (!clipped) out.overflowX.push(label(el) + ` right=${Math.round(r.right)}`);
      }
    }
    out.overflowX = out.overflowX.slice(0, 8);
    // truncated text
    out.truncated = [];
    for (const el of document.querySelectorAll("body *")) {
      if (!vis(el) || !el.childNodes.length || el.classList.contains("sr-only")) continue;
      const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
      if (!hasText) continue;
      const cs = getComputedStyle(el);
      if ((el.scrollWidth > el.clientWidth + 1 && /(hidden|clip)/.test(cs.overflowX)) || (el.scrollHeight > el.clientHeight + 2 && /(hidden|clip)/.test(cs.overflowY) && cs.webkitLineClamp !== "none") || (cs.textOverflow === "ellipsis" && el.scrollWidth > el.clientWidth + 1))
        out.truncated.push(label(el));
    }
    out.truncated = out.truncated.slice(0, 12);
    // broken images
    out.brokenImg = [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && vis(i)).map((i) => i.currentSrc || i.src);
    // tab bar
    const tab = document.querySelector('[data-testid="tabbar"]');
    const tr = tab?.getBoundingClientRect();
    out.tabbar = tr ? { top: Math.round(tr.top), h: Math.round(tr.height), pos: getComputedStyle(tab).position } : null;
    // occlusion: centre (and 4 inner) points of text/interactive elements in the viewport
    out.occluded = [];
    const force = document.createElement("style"); force.textContent = "*{pointer-events:auto!important}"; document.head.appendChild(force);
    const cands = [...document.querySelectorAll("h1,h2,h3,h4,p,button,a,input,[role=button],label,li,[data-testid],div,span")]
      .filter((el) => !/^(DIV|SPAN)$/.test(el.tagName) || [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()));
    for (const el of cands) {
      if (el.closest(".sr-only,[aria-hidden=true]")) continue;
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= vh || r.right <= 0 || r.left >= vw || r.width < 8 || r.height < 8) continue;
      const pts = [[0.5, 0.5], [0.2, 0.5], [0.8, 0.5], [0.95, 0.5], [0.05, 0.5]];
      let hits = 0, by = null;
      for (const [fx, fy] of pts) {
        const x = r.left + r.width * fx, y = r.top + r.height * fy;
        if (x < 0 || y < 0 || x >= vw || y >= vh) continue;
        const top = document.elementFromPoint(x, y);
        if (!top || el.contains(top) || top.contains(el) || (tab && tab.contains(top))) continue;
        // a shared overlay wrapper with pointer-events none won't be returned by elementFromPoint, so this is a real cover
        hits++; by = top;
      }
      if (by && (hits >= 2 || /^(IMG|CANVAS|svg)$/.test(by.tagName))) out.occluded.push(`${label(el)} covered by ${label(by)}${tab && tab.contains(by) ? " [TABBAR]" : ""}`);
    }
    force.remove();
    out.occluded = [...new Set(out.occluded)].slice(0, 15);
    // tap targets
    out.small = [];
    const inter = document.querySelectorAll("a[href],button,input:not([type=hidden]),select,textarea,[role=button],[role=tab],[role=link],[role=switch],[role=radio],[role=checkbox],[tabindex]:not([tabindex='-1'])");
    for (const el of inter) {
      if (!vis(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 44 || r.height < 44) {
        // inline text links inside a sentence are exempt per WCAG 2.5.8; flag them anyway but mark
        out.small.push(`${label(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
      }
    }
    out.small = [...new Set(out.small)];
    // "webpage feel" probes
    const bcs = getComputedStyle(document.body), hcs = getComputedStyle(document.documentElement);
    const btn = document.querySelector("button");
    const firstLink = [...document.querySelectorAll("a[href]")].find(vis);
    out.feel = {
      bodyUserSelect: bcs.userSelect || bcs.webkitUserSelect,
      buttonUserSelect: btn ? getComputedStyle(btn).userSelect : null,
      overscrollHtml: hcs.overscrollBehaviorY, overscrollBody: bcs.overscrollBehaviorY,
      tapHighlight: bcs.webkitTapHighlightColor,
      touchCallout: bcs.webkitTouchCallout,
      linkUnderline: firstLink ? getComputedStyle(firstLink).textDecorationLine : null,
      underlinedLinks: [...document.querySelectorAll("a[href]")].filter((a) => vis(a) && getComputedStyle(a).textDecorationLine.includes("underline")).map(label).slice(0, 5),
      pageScrolls: se.scrollHeight > se.clientHeight + 4,
      fixedOrSticky: [...document.querySelectorAll("body *")].filter((e) => { const p = getComputedStyle(e).position; return (p === "fixed" || p === "sticky") && vis(e); }).map(label).slice(0, 6),
    };
    // leftover games
    const txt = document.body.innerText;
    out.games = {
      text: (txt.match(/[^\n]{0,30}(o['‘’ʻ`]?yin|games?\b|o'yinlar)[^\n]{0,30}/gi) || []).slice(0, 6),
      links: [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).filter((h) => /games|oyin/i.test(h)),
    };
    out.title = document.title; out.url = location.pathname + location.search;
    out.h1 = document.querySelector("h1")?.innerText?.slice(0, 60) ?? null;
    return out;
  });
}

async function run(name, path, [w, h], guest) {
  if (ONLY && !ONLY.includes(name)) return;
  const phone = w < 600;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, isMobile: phone, hasTouch: true, locale: "uz-UZ",
    userAgent: phone ? "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36" : undefined });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text().slice(0, 160)); });
  const voice = [];
  await page.route("**/api/tts**", (r) => { voice.push("tts"); return r.fulfill({ status: 204 }); });
  await page.route("**/api/stt**", (r) => { voice.push("stt"); return r.fulfill({ status: 204 }); });
  if (guest) {
    const r = await ctx.request.post(BASE + "/api/user", { data: { nickname: "Aziz", grade: 6, characterId: "blokbek" } });
    if (!r.ok()) throw new Error("guest failed " + r.status());
    await page.addInitScript(() => localStorage.setItem("to2-a11y", JSON.stringify({ asked: true, presets: [] })));
  }
  const rec = { name, path, vp: `${w}x${h}`, guest };
  try {
    const resp = await page.goto(BASE + path, { waitUntil: "load", timeout: 60000 });
    rec.status = resp?.status();
    await page.waitForLoadState("networkidle", { timeout: 15000 }).catch(() => {});
    if (name === "lesson") {
      const b = page.getByTestId("start");
      await b.waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
      if (await b.isVisible().catch(() => false)) { rec.startShown = true; await b.click().catch(() => {}); }
      rec.lessonReady = await page.locator('[data-testid=stage-lesson][data-ready="1"]').waitFor({ timeout: 45000 }).then(() => true).catch(() => false);
      await page.waitForTimeout(2500);
    } else {
      await page.waitForTimeout(1800);
    }
    await page.screenshot({ path: `${OUT}/${name}-${w}x${h}.png` });
    rec.shot = `docs/plan/ui-audit/${name}-${w}x${h}.png`;
    rec.top = await inspect(page);
    // scroll to the bottom: is the last content hidden under the tab bar / bottom bar?
    if (rec.top.feel.pageScrolls) {
      await page.evaluate(() => window.scrollTo(0, document.scrollingElement.scrollHeight));
      await page.waitForTimeout(500);
      rec.bottom = await page.evaluate(() => {
        const tab = document.querySelector('[data-testid="tabbar"]');
        const vh = innerHeight;
        const tr = tab?.getBoundingClientRect();
        const limit = tr ? tr.top : vh;
        // lowest visible content element (not inside the tab bar / fixed layers)
        let maxB = 0, who = null;
        for (const el of document.querySelectorAll("main *")) {
          if (tab && tab.contains(el)) continue;
          const cs = getComputedStyle(el);
          if (cs.position === "fixed") continue;
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height || cs.visibility === "hidden") continue;
          const leaf = el.children.length === 0 || ["BUTTON", "A", "IMG", "svg", "CANVAS", "INPUT"].includes(el.tagName);
          if (!leaf) continue;
          if (el.closest(".sr-only")) continue;
          if (r.bottom > maxB) { maxB = r.bottom; who = el; }
        }
        return { lastBottom: Math.round(maxB), limit: Math.round(limit), hiddenUnder: maxB > limit + 1, who: who ? (who.tagName + " " + (who.innerText || "").slice(0, 40)) : null };
      });
      await page.screenshot({ path: `${OUT}/${name}-${w}x${h}-bottom.png` });
      rec.shotBottom = `docs/plan/ui-audit/${name}-${w}x${h}-bottom.png`;
      await page.evaluate(() => window.scrollTo(0, 0));
    }
    try {
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"]).analyze();
      rec.axe = axe.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length,
        nodes: v.nodes.slice(0, 4).map((n) => ({ t: n.target.join(" "), s: (n.failureSummary || "").split("\n").slice(1, 2).join(" ").slice(0, 160), html: n.html.slice(0, 120) })) }));
    } catch (e) { rec.axeErr = String(e).slice(0, 200); }
  } catch (e) { rec.err = String(e).slice(0, 300); }
  rec.errors = [...new Set(errors)].slice(0, 6);
  rec.voice = voice.length;
  results.push(rec);
  console.log(name, `${w}x${h}`, guest ? "guest" : "new", rec.err ?? "", rec.lessonReady ?? "");
  await ctx.close();
}

for (const vp of VPS) {
  for (const [n, p] of FIRST) await run(n, p, vp, false);
  for (const [n, p] of SCREENS) await run(n, p, vp, true);
}
// /games/* must only redirect home
if (!ONLY) {
  const ctx = await browser.newContext();
  await ctx.request.post(BASE + "/api/user", { data: { nickname: "Aziz", grade: 6, characterId: "blokbek" } });
  const page = await ctx.newPage();
  const g = [];
  for (const p of ["/games", "/games/tower", "/games/bus/play", "/towns", "/town", "/map"]) {
    const r = await page.goto(BASE + p).catch((e) => null);
    await page.waitForTimeout(600);
    g.push({ p, status: r?.status(), final: new URL(page.url()).pathname });
  }
  results.push({ name: "games-redirects", g });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(JSON_OUT, JSON.stringify(results, null, 1));
console.log("done", results.length);
