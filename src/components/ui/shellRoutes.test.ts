import { describe, expect, it } from "vitest";
import { groundFor, shellFor, tabActive } from "./shellRoutes";

describe("tabActive: segment-aware tab highlight", () => {
  const lessons = ["/towns", "/town", "/tower", "/fan", "/map", "/roadmap", "/lesson", "/practice"];
  it("lights for the route and anything under it", () => {
    for (const p of ["/towns", "/town/3", "/tower/kasrlar", "/fan/matematika", "/lesson/frac-add-unlike", "/practice/x", "/towns/", "/town/3?x=1"]) expect(tabActive(p, lessons), p).toBe(true);
  });
  it("does not light for a route that only shares a prefix", () => {
    for (const p of ["/townhall", "/fancy", "/mapping", "/lessons-old", "/home", "/", "", null]) expect(tabActive(p, lessons), String(p)).toBe(false);
    expect(tabActive("/tower/kasrlar", ["/tower"])).toBe(true);
    expect(tabActive("/towers-old", ["/tower"])).toBe(false);
  });
});

describe("shellFor: which chrome a route gets (keeps each route's behaviour from before TabShell)", () => {
  it("tab screens", () => {
    for (const p of ["/home", "/fan/matematika", "/towns", "/town/3", "/map", "/roadmap", "/profile", "/tutors", "/home/", "/tower/kasrlar"]) {
      expect(shellFor(p), p).toEqual({ mode: "tabs", wide: false });
    }
  });
  it("v4 full-screen sub-screens: sidebar only, no tab bar", () => {
    for (const p of ["/settings", "/rewards", "/progress", "/tutors/ask", "/review", "/parent"]) expect(shellFor(p), p).toEqual({ mode: "bare", wide: false });
  });
  it("grounds: grey settings, white elsewhere", () => {
    expect(groundFor("/settings")).toBe("soft");
    for (const p of ["/", "/home", "/tower/kasrlar", "/profile", null]) expect(groundFor(p), String(p)).toBe("white");
  });
  it("the removed games routes get no chrome (they only redirect home)", () => {
    for (const g of ["/games", "/games/tower", "/games/speed"]) expect(shellFor(g).mode, g).toBe("none");
  });
  it("lesson: sidebar only (no tab bar), wide", () => {
    expect(shellFor("/lesson/frac-add-unlike")).toEqual({ mode: "bare", wide: true });
  });
  it("no chrome", () => {
    for (const p of ["/", "", null, "/ingliz", "/onboarding", "/diagnostic", "/lesson", "/practice", "/practice/frac-add-unlike", "/maxfiylik", "/qulaylik", "/teacher", "/dev/ui", "/dev/tutor", "/version", "/something-new"]) {
      expect(shellFor(p).mode, String(p)).toBe("none");
    }
  });
  it("prefixes match whole segments only, query/hash ignored", () => {
    expect(shellFor("/homework").mode).toBe("none");
    expect(shellFor("/towns?x=1").mode).toBe("tabs");
    expect(shellFor("/home#top").mode).toBe("tabs");
    expect(shellFor("/townhall").mode).toBe("none");
  });
});
