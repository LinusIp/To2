import { describe, expect, it } from "vitest";
import { C, N_CH } from "@/lib/tutor/gestures";
import { SpeakingAnimator, STATE_FADE_MS, type SpeakInput } from "./animator";
import { ARM_CHANNELS, SPEAK_CLIPS } from "./clips";
import { CUE_NAMES, HOLDABLE_CUES, ONE_SHOT_CUES, normaliseCueWord, resolveCue } from "./cues";
import { sampleKeys } from "./sample";

const DT = 1 / 60;
const quiet = (): SpeakInput => ({ talking: false, amp: 0 });
/** a syllable-like voice level: 4 Hz bursts with a stressed one every third */
const voice = (ms: number) => {
  const s = Math.sin((ms / 250) * Math.PI);
  return s > 0 ? s * (Math.floor(ms / 250) % 3 === 0 ? 0.9 : 0.5) : 0.02;
};
function run(a: SpeakingAnimator, ms: number, inp: SpeakInput | ((t: number) => SpeakInput), each?: (a: SpeakingAnimator) => void) {
  const n = Math.round(ms / (DT * 1000));
  for (let i = 0; i < n; i++) {
    a.update(DT, typeof inp === "function" ? inp(a.now) : inp);
    each?.(a);
  }
}
const talkInput = (t: number): SpeakInput => ({ talking: true, amp: voice(t) });

describe("cue names", () => {
  it("has every cue the brief asks for", () => {
    for (const c of ["idle_chill", "talk_casual", "wave", "nod", "head_shake", "shrug", "thumbs_up", "laugh", "think", "listen", "point_to_you", "celebrate", "oops"])
      expect(CUE_NAMES).toContain(c);
  });
  it("covers every cue of the speaking-scripts list (their cues.ts, 2026-12-08)", () => {
    const scripts = ["wave", "nod", "shrug", "thumbs_up", "laugh", "think", "listen", "point_to_you", "celebrate", "talk_casual", "oops", "clap", "cup_ear", "hand_on_heart", "phone_call", "point_away"];
    for (const c of scripts) expect(resolveCue(c)).toBe(c);
  });
  it("normalises spellings and maps aliases", () => {
    expect(normaliseCueWord("thumbsUp")).toBe("thumbs_up");
    expect(normaliseCueWord("Head-Shake")).toBe("head_shake");
    expect(resolveCue("thumbsUp")).toBe("thumbs_up");
    expect(resolveCue("Point To You")).toBe("point_to_you");
    expect(resolveCue("shake")).toBe("head_shake");
    expect(resolveCue("cheer")).toBe("celebrate");
    expect(resolveCue("facepalm")).toBe("oops");
    expect(resolveCue("your-turn")).toBe("point_to_you");
    expect(resolveCue("talk")).toBe("talk_casual");
    expect(resolveCue("teleport")).toBeNull();
  });
  it("every one-shot cue has ≥ 2 variants that start and end at rest", () => {
    for (const c of ONE_SHOT_CUES) {
      const vs = SPEAK_CLIPS[c];
      expect(vs.length).toBeGreaterThanOrEqual(2);
      for (const v of vs)
        for (const [, keys] of v.tracks) {
          expect(keys[0][1]).toBe(0);
          expect(Math.abs(sampleKeys(keys, v.dur))).toBeLessThan(1e-9);
          expect(keys[keys.length - 1][0]).toBeLessThanOrEqual(v.dur);
        }
    }
  });
});

describe("SpeakingAnimator states", () => {
  it("follows the input: idle → speaking → (hold) → idle, listening, thinking", () => {
    const a = new SpeakingAnimator({ seed: 3 });
    run(a, 300, quiet());
    expect(a.state).toBe("idle");
    run(a, 500, talkInput);
    expect(a.state).toBe("speaking");
    run(a, 200, quiet()); // a short pause between phrases keeps him in "speaking"
    expect(a.state).toBe("speaking");
    run(a, 600, quiet());
    expect(a.state).toBe("idle");
    run(a, 100, { ...quiet(), listening: true });
    expect(a.state).toBe("listening");
    run(a, 100, { ...quiet(), thinking: true, listening: true });
    expect(a.state).toBe("thinking");
  });

  it("setState / base cues force a state until released", () => {
    const a = new SpeakingAnimator({ seed: 3 });
    a.setState("listening");
    run(a, 100, talkInput);
    expect(a.state).toBe("listening");
    a.setState(null);
    run(a, 100, talkInput);
    expect(a.state).toBe("speaking");
  });

  it("never snaps: no jump in velocity through state changes, cues and a cue cut off by another", () => {
    const a = new SpeakingAnimator({ seed: 5 });
    const prev = new Float32Array(N_CH);
    const prevStep = new Float32Array(N_CH);
    let maxStep = 0;
    let maxAcc = 0;
    run(a, 500, quiet());
    prev.set(a.pose);
    const track = (x: SpeakingAnimator) => {
      for (let i = 0; i < N_CH; i++) {
        if (i === C.rootY) continue; // rig units, not radians
        const d = x.pose[i] - prev[i];
        maxStep = Math.max(maxStep, Math.abs(d));
        maxAcc = Math.max(maxAcc, Math.abs(d - prevStep[i]));
        prevStep[i] = d;
      }
      prev.set(x.pose);
    };
    run(a, 1000, talkInput, track);
    a.playCue("wave");
    run(a, 300, talkInput, track);
    a.playCue("think"); // cuts the wave off mid-raise: crossfade
    run(a, 500, { ...quiet(), listening: true }, track);
    a.playCue("celebrate");
    run(a, 2500, { ...quiet(), thinking: true }, track);
    run(a, 1000, quiet(), track);
    // 60 fps: the fastest authored move (arms flying up in celebrate) stays under 0.35 rad per frame and,
    // more to the point, speed never changes by more than 0.12 rad per frame between two frames
    expect(maxStep).toBeLessThan(0.35);
    expect(maxAcc).toBeLessThan(0.12);
  });

  it("is never frozen while idle", () => {
    const a = new SpeakingAnimator({ seed: 9 });
    run(a, 1000, quiet());
    const before = Float32Array.from(a.pose);
    run(a, 1500, quiet());
    let diff = 0;
    for (let i = 0; i < N_CH; i++) diff += Math.abs(a.pose[i] - before[i]);
    expect(diff).toBeGreaterThan(0.01);
  });

  it("crossfades a state change over ~200 ms", () => {
    const a = new SpeakingAnimator({ seed: 2 });
    run(a, 1000, quiet());
    a.setState("thinking");
    run(a, STATE_FADE_MS + 900, quiet());
    // the think pose: hand at the chin (one arm's elbow strongly bent)
    expect(Math.max(a.pose[C.pElb], a.pose[C.wElb])).toBeGreaterThan(1.6);
    expect(a.pose[C.headPitch]).toBeLessThan(-0.05); // head / eyes up
  });
});

describe("cues", () => {
  it("plays every one-shot cue, reports it, and ends it", () => {
    for (const c of ONE_SHOT_CUES) {
      const a = new SpeakingAnimator({ seed: 11 });
      run(a, 200, quiet());
      expect(a.playCue(c)).toBe(true);
      run(a, 50, quiet());
      expect(a.cue).toBe(c);
      expect(a.cueVariant).toMatch(new RegExp(`^${c}\\.`));
      run(a, 3000, quiet());
      expect(a.cue).toBeNull();
    }
  });

  it("every cue, every variant, mirrored or not: no velocity jump", () => {
    for (const c of ONE_SHOT_CUES)
      for (let seed = 1; seed <= 6; seed++) {
        const a = new SpeakingAnimator({ seed });
        run(a, 600, talkInput);
        const prev = Float32Array.from(a.pose);
        const prevStep = new Float32Array(N_CH);
        let maxAcc = 0;
        a.playCue(c);
        run(a, 2600, talkInput, (x) => {
          for (let i = 0; i < N_CH; i++) {
            if (i === C.rootY) continue;
            const d = x.pose[i] - prev[i];
            maxAcc = Math.max(maxAcc, Math.abs(d - prevStep[i]));
            prevStep[i] = d;
          }
          prev.set(x.pose);
        });
        expect(maxAcc, `${c} seed ${seed}`).toBeLessThan(0.12);
      }
  });

  it("unknown cue names are ignored", () => {
    const a = new SpeakingAnimator({ seed: 1 });
    expect(a.playCue("backflip")).toBe(false);
    expect(a.cue).toBeNull();
  });

  it("a wave really lifts an arm; arms are replaced, not stacked", () => {
    const a = new SpeakingAnimator({ seed: 4 });
    run(a, 400, quiet());
    a.playCue("wave");
    let maxOut = 0;
    run(a, 1300, quiet(), (x) => (maxOut = Math.max(maxOut, x.pose[C.pOut], x.pose[C.wOut])));
    expect(maxOut).toBeGreaterThan(1.1);
    expect(maxOut).toBeLessThan(2.4);
  });

  it("varies: the same cue twice is not the same motion", () => {
    const a = new SpeakingAnimator({ seed: 21 });
    run(a, 300, quiet());
    const sample = () => {
      const out: number[] = [];
      a.playCue("wave");
      run(a, 1800, quiet(), (x) => out.push(...ARM_CHANNELS.map((ch) => x.pose[ch])));
      return out;
    };
    const one = sample();
    const two = sample();
    let d = 0;
    for (let i = 0; i < Math.min(one.length, two.length); i++) d += Math.abs(one[i] - two[i]);
    expect(d / one.length).toBeGreaterThan(0.02);
  });

  it("varies: two sentences never move the same", () => {
    const a = new SpeakingAnimator({ seed: 8 });
    const sentence = () => {
      const out: number[] = [];
      const t0 = a.now;
      run(a, 2400, (t) => talkInput(t - t0), (x) => out.push(x.pose[C.pElb], x.pose[C.wElb], x.pose[C.headPitch], x.pose[C.headYaw]));
      run(a, 900, quiet());
      return out;
    };
    const s1 = sentence();
    const s2 = sentence();
    let d = 0;
    for (let i = 0; i < s1.length; i++) d += Math.abs(s1[i] - s2[i]);
    expect(d / s1.length).toBeGreaterThan(0.02);
  });

  it("is deterministic for a seed", () => {
    const go = () => {
      const a = new SpeakingAnimator({ seed: 99 });
      run(a, 500, talkInput);
      a.playCue("laugh");
      run(a, 900, talkInput);
      return Array.from(a.pose);
    };
    expect(go()).toEqual(go());
  });
});

describe("held cues and base cues", () => {
  it("think / phone_call / point_board / cup_ear / fold_arms with { hold } stay until releaseCue(), then play out", () => {
    for (const c of HOLDABLE_CUES) {
      const a = new SpeakingAnimator({ seed: 14 });
      run(a, 200, quiet());
      a.playCue(c, { hold: true });
      run(a, 6000, talkInput); // a long line: still held
      expect(a.cue).toBe(c);
      if (c === "point_board") expect(a.aimW).toBeGreaterThan(0.95); // still pointing at the word (IK aim)
      else if (c === "fold_arms") {
        // both forearms folded in across the chest
        expect(a.pose[C.pElbIn]).toBeLessThan(-0.8);
        expect(a.pose[C.wElbIn]).toBeLessThan(-0.8);
      } else {
        // hand up at the chin / ear (shoulder forward + elbow bend, values measured on speaking-buddy)
        const up = Math.max(a.pose[C.pFwd] + a.pose[C.pElb], a.pose[C.wFwd] + a.pose[C.wElb]);
        expect(up).toBeGreaterThan(1.9);
      }
      a.releaseCue();
      run(a, 2500, quiet());
      expect(a.cue).toBeNull();
    }
  });

  it("hold is ignored by cues that can't hold", () => {
    const a = new SpeakingAnimator({ seed: 14 });
    a.playCue("wave", { hold: true });
    run(a, 3500, quiet());
    expect(a.cue).toBeNull();
  });

  it("a base cue sets the state until the next cue or releaseCue()", () => {
    const a = new SpeakingAnimator({ seed: 15 });
    a.playCue("talk_casual");
    run(a, 300, quiet());
    expect(a.state).toBe("speaking"); // gestures even without a voice level (captions only)
    a.releaseCue();
    run(a, 700, quiet());
    expect(a.state).toBe("idle");
    a.playCue("listen");
    run(a, 100, quiet());
    expect(a.state).toBe("listening");
    a.playCue("nod"); // the next cue clears it
    run(a, 100, quiet());
    expect(a.state).toBe("idle");
  });
});

describe("talk_casual", () => {
  it("moves the hands and head with the voice (beats on stressed syllables)", () => {
    const a = new SpeakingAnimator({ seed: 6 });
    let minHead = 9;
    let maxHead = -9;
    let minArm = 9;
    let maxArm = -9;
    run(a, 400, talkInput);
    run(a, 3000, talkInput, (x) => {
      minHead = Math.min(minHead, x.pose[C.headPitch]);
      maxHead = Math.max(maxHead, x.pose[C.headPitch]);
      const arm = x.pose[C.pElb] + x.pose[C.wElb];
      minArm = Math.min(minArm, arm);
      maxArm = Math.max(maxArm, arm);
    });
    expect(maxHead - minHead).toBeGreaterThan(0.05);
    expect(maxArm - minArm).toBeGreaterThan(0.3);
  });
});

describe("face", () => {
  it("lip-syncs while talking and rests when quiet", () => {
    const a = new SpeakingAnimator({ seed: 1 });
    const frames = new Set<number>();
    run(a, 1500, talkInput, (x) => frames.add(x.mouth));
    expect(frames.size).toBeGreaterThanOrEqual(3);
    run(a, 600, quiet());
    expect(a.mouth).toBe(-1);
  });

  it("laugh opens the mouth and squints without any voice", () => {
    const a = new SpeakingAnimator({ seed: 1 });
    run(a, 300, quiet());
    // force the big laugh: seeded rng picks a variant; play until we get one with a mouth track (both have)
    a.playCue("laugh");
    let open = 0;
    let shut = 0;
    run(a, 1500, quiet(), (x) => {
      if (x.mouth >= 2) open++;
      if (x.lids) shut++;
    });
    expect(open).toBeGreaterThan(3);
    expect(shut).toBeGreaterThan(10);
  });

  it("keeps blinking", () => {
    const a = new SpeakingAnimator({ seed: 2 });
    let blinks = 0;
    let was = false;
    run(a, 12000, quiet(), (x) => {
      if (x.lids && !was) blinks++;
      was = x.lids;
    });
    expect(blinks).toBeGreaterThanOrEqual(2);
  });
});

describe("reduced motion", () => {
  it("no jumps, smaller gestures, lip-sync still works", () => {
    const a = new SpeakingAnimator({ seed: 12, reducedMotion: true });
    const b = new SpeakingAnimator({ seed: 12 });
    run(a, 300, quiet());
    run(b, 300, quiet());
    a.playCue("celebrate");
    b.playCue("celebrate");
    let liftA = 0;
    let armA = 0;
    let armB = 0;
    run(a, 2000, quiet(), (x) => {
      liftA = Math.max(liftA, x.pose[C.rootY]);
      armA = Math.max(armA, x.pose[C.pOut], x.pose[C.wOut]);
    });
    run(b, 2000, quiet(), (x) => (armB = Math.max(armB, x.pose[C.pOut], x.pose[C.wOut])));
    expect(liftA).toBeLessThanOrEqual(0);
    expect(armA).toBeLessThan(armB);
    const frames = new Set<number>();
    run(a, 1500, talkInput, (x) => frames.add(x.mouth));
    expect(frames.size).toBeGreaterThanOrEqual(3);
  });
});
