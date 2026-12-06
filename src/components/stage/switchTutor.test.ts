// The stage's switchable tutor (feat/lesson-fullscreen): forwards to the 3D tutor or to nobody (board only).
import { describe, expect, it } from "vitest";
import type { TutorController } from "@/lib/tutor/controller";
import { switchTutor } from "./switchTutor";

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
const fakeRoot = (x: number) => ({ position: { x, y: 0, z: 0 } }) as unknown as TutorController["root"];

function fakeTutor(log: string[], hang = false): TutorController {
  const p = (name: string) => {
    log.push(name);
    return hang ? new Promise<void>(() => {}) : Promise.resolve();
  };
  return {
    root: fakeRoot(5),
    update: () => void log.push("update"),
    say: () => p("say"),
    lookAt: () => void log.push("lookAt"),
    gesture: (g) => p(`gesture:${g}`),
    walkTo: () => p("walkTo"),
    write: () => p("write"),
    penUp: () => void log.push("penUp"),
    event: (e) => void log.push(`event:${e}`),
    setCalm: (c) => void log.push(`calm:${c}`),
    dispose: () => void log.push("dispose"),
  };
}

describe("switchTutor", () => {
  it("nobody there: every call is a no-op and every promise resolves at once; root is the stand-in", async () => {
    const off = fakeRoot(214);
    const sw = switchTutor(off);
    expect(sw.current).toBeNull();
    expect(sw.root).toBe(off);
    let n = 0;
    const all = [sw.walkTo({} as never), sw.write([], 500), sw.gesture("wave"), sw.say("Salom")].map((q) => q.then(() => n++));
    sw.lookAt("learner");
    sw.event("writeStart");
    sw.penUp();
    await Promise.all(all);
    expect(n).toBe(4);
  });

  it("forwards to the tutor in use, with the calm setting it was given", async () => {
    const log: string[] = [];
    const sw = switchTutor(fakeRoot(0));
    sw.setCalm(true);
    const t = fakeTutor(log);
    sw.use(t);
    expect(sw.root).toBe(t.root);
    await sw.walkTo({} as never);
    await sw.gesture("nod");
    sw.event("speakStart");
    expect(log).toEqual(["calm:true", "walkTo", "gesture:nod", "event:speakStart"]);
    sw.dispose(); // the 3D stage owns its tutors
    expect(log).not.toContain("dispose");
  });

  it("switching to nobody ends the waits already running on the old tutor (a walk whose frames stopped)", async () => {
    const log: string[] = [];
    const sw = switchTutor(fakeRoot(0));
    sw.use(fakeTutor(log, true));
    let walked = false;
    let waved = false;
    void sw.walkTo({} as never).then(() => (walked = true));
    void sw.gesture("wave").then(() => (waved = true));
    await tick();
    expect(walked || waved).toBe(false); // the real tutor is still walking
    sw.use(null); // "Faqat doska" on
    await tick();
    expect(walked && waved).toBe(true);
    // and later calls go nowhere
    sw.event("writeStart");
    expect(log.filter((l) => l.startsWith("event:"))).toEqual([]);
  });
});
