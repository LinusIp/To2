import { describe, expect, it } from "vitest";
import { groundFor, shellFor, tabActive } from "./shellRoutes";

describe("tabActive: segment-aware tab highlight", () => {
  const lessons = ["/towns", "/town", "/tower", "/fan", "/map", "/roadmap", "/lesson", "/practice"];
  it("lights for the route and anything under it", () => {
    for (const p of ["/towns", "/town/3", "/tower/kasrlar", "/fan/matematika", "/lesson/frac-add-unlike", "/practice/x", "/towns/", "/town/3?x=1"]) expect(tabActive(p, lessons), p).toBe(true);
  });
  it("does not light for a route that only shares a prefix", () => {
    for (const p of ["/townhall", "/fancy", "/mapping", "/lessons-old", "/home", "/", "", null]) expect(tabActive(p, lessons), String(p)).toBe(false);
    expect(tabActive("/games/tower", ["/games"])).toBe(true);
    expect(tabActive("/gamesroom", ["/games"])).toBe(false);
  });
});

describe("shellFor: which chrome a route gets (keeps each route's behaviour from before TabShell)", () => {
  it("tab screens", () => {
    for (const p of ["/home", "/fan/matematika", "/towns", "/town/3", "/map", "/roadmap", "/profile", "/tutors", "/home/", "/tower/kasrlar"]) {
      expect(shellFor(p), p).toEqual({ mode: "tabs", wide: false, navy: false });
    }
  });
  it("v4 full-screen sub-screens: sidebar only, no tab bar", () => {
    for (const p of ["/settings", "/rewards", "/progress", "/tutors/ask", "/review", "/parent"]) expect(shellFor(p), p).toEqual({ mode: "bare", wide: false, navy: false });
  });
  it("grounds: the navy race, grey settings, white elsewhere", () => {
    expect(groundFor("/games/speed")).toBe("navy"); // the race
    expect(groundFor("/games")).toBe("white"); // the hub (games-v4)
    expect(groundFor("/settings")).toBe("soft");
    for (const p of ["/", "/home", "/games/tower", "/profile", null]) expect(groundFor(p), String(p)).toBe("white");
  });
  it("the games hub has the white tab bar (games-v4); each game has no chrome", () => {
    expect(shellFor("/games")).toEqual({ mode: "tabs", wide: false, navy: false });
    for (const g of ["/games/tower", "/games/speed", "/games/memory", "/games/bus", "/games/mission"]) expect(shellFor(g).mode, g).toBe("none");
  });
  it("lesson: sidebar only (no tab bar), wide", () => {
    expect(shellFor("/lesson/frac-add-unlike")).toEqual({ mode: "bare", wide: true, navy: false });
  });
  it("no chrome", () => {
    for (const p of ["/", "", null, "/onboarding", "/diagnostic", "/lesson", "/practice", "/practice/frac-add-unlike", "/maxfiylik", "/qulaylik", "/teacher", "/dev/ui", "/dev/tutor", "/version", "/something-new"]) {
      expect(shellFor(p).mode, String(p)).toBe("none");
    }
  });
  it("prefixes match whole segments only, query/hash ignored", () => {
    expect(shellFor("/homework").mode).toBe("none");
    expect(shellFor("/towns?x=1").mode).toBe("tabs");
    expect(shellFor("/games#top").mode).toBe("tabs");
    expect(shellFor("/townhall").mode).toBe("none");
  });
});
