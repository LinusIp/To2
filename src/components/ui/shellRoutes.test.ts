import { describe, expect, it } from "vitest";
import { shellFor } from "./shellRoutes";

describe("shellFor: which chrome a route gets (keeps each route's behaviour from before TabShell)", () => {
  it("tab screens", () => {
    for (const p of ["/home", "/fan/matematika", "/towns", "/town/3", "/map", "/roadmap", "/profile", "/progress", "/rewards", "/settings", "/tutors", "/home/"]) {
      expect(shellFor(p), p).toEqual({ mode: "tabs", wide: false, navy: false });
    }
  });
  it("the games hub is navy; each game has no chrome", () => {
    expect(shellFor("/games")).toEqual({ mode: "tabs", wide: false, navy: true });
    for (const g of ["/games/tower", "/games/speed", "/games/memory", "/games/bus", "/games/mission"]) expect(shellFor(g).mode, g).toBe("none");
  });
  it("lesson + tower: sidebar only (no tab bar); the lesson is wide", () => {
    expect(shellFor("/lesson/frac-add-unlike")).toEqual({ mode: "bare", wide: true, navy: false });
    expect(shellFor("/tower/kasrlar")).toEqual({ mode: "bare", wide: false, navy: false });
  });
  it("no chrome", () => {
    for (const p of ["/", "", null, "/onboarding", "/diagnostic", "/lesson", "/practice", "/practice/frac-add-unlike", "/maxfiylik", "/qulaylik", "/teacher", "/dev/ui", "/dev/tutor", "/version", "/something-new"]) {
      expect(shellFor(p).mode, String(p)).toBe("none");
    }
  });
  it("prefixes match whole segments only, query/hash ignored", () => {
    expect(shellFor("/homework").mode).toBe("none");
    expect(shellFor("/towns?x=1").mode).toBe("tabs");
    expect(shellFor("/games#top").navy).toBe(true);
    expect(shellFor("/townhall").mode).toBe("none");
  });
});
