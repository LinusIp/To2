// A fake conversation for /dev/speaking: lines with cues, listening turns and thinking pauses.
// The voice level comes from the caption text (src/lib/tutor/lipsync.ts textEnvelope), so there is
// no audio, no TTS and no network.
import { estimateSpeechMs, sampleTextEnvelope, textEnvelope } from "@/lib/tutor/lipsync";
import type { SpeakInput } from "@/lib/speaking/animator";

export type Step = { say: string; cue?: string } | { listen: number } | { think: number } | { pause: number };

export const DEMO: Step[] = [
  { cue: "wave", say: "Hey! I'm Buddy. Nice to meet you!" },
  { say: "Today we're gonna practice saying hello, like, the way people really talk." },
  { cue: "point_to_you", say: "Okay, your turn. Say: Hi, how are you?" },
  { listen: 2800 },
  { cue: "thumbs_up", say: "Awesome! That sounded super natural." },
  { cue: "laugh", say: "Haha, I love it. Let's try one more." },
  { think: 1800 },
  { cue: "oops", say: "Oops, wait. How's it going is even more casual." },
  { cue: "nod", say: "Yeah, exactly. Short and friendly." },
  { cue: "shrug", say: "Some people just say hey. That's fine too." },
  { cue: "head_shake", say: "But don't say: how do you do. Nobody says that." },
  { cue: "celebrate", say: "You did it! Great job today!" },
  { pause: 1500 },
];

export class FakeTalk {
  private i = -1;
  private t0 = 0;
  private dur = 0;
  private env: Float32Array = new Float32Array(1);
  caption = "";
  running = false;
  private steps: Step[] = DEMO;
  private loop = true;
  constructor(private onCue: (cue: string) => void) {}

  /** play steps from the start (loop: start again at the end) */
  play(now: number, steps: Step[] = DEMO, loop = true) {
    this.steps = steps;
    this.loop = loop;
    this.running = true;
    this.i = -1;
    this.next(now);
  }
  stop() {
    this.running = false;
    this.caption = "";
  }

  private next(now: number) {
    this.i++;
    if (this.i >= this.steps.length) {
      if (this.loop) this.i = 0;
      else return this.stop();
    }
    const s = this.steps[this.i];
    this.t0 = now;
    if ("say" in s) {
      if (s.cue) this.onCue(s.cue);
      this.dur = estimateSpeechMs(s.say) + 450; // + the pause after the line
      this.env = textEnvelope(s.say);
      this.caption = s.say;
    } else {
      this.dur = "listen" in s ? s.listen : "think" in s ? s.think : s.pause;
      this.caption = "listen" in s ? "(listening…)" : "think" in s ? "(thinking…)" : "";
    }
  }

  /** fill the animator input for this frame */
  fill(now: number, inp: SpeakInput) {
    inp.talking = false;
    inp.amp = 0;
    inp.listening = false;
    inp.thinking = false;
    inp.micLevel = 0;
    if (!this.running) return;
    let e = now - this.t0;
    if (e >= this.dur) {
      this.next(now);
      if (!this.running) return;
      e = 0;
    }
    const s = this.steps[this.i];
    if ("say" in s) {
      const speak = this.dur - 450;
      if (e < speak) {
        inp.talking = true;
        inp.amp = sampleTextEnvelope(this.env, e / speak, now / 1000);
      }
    } else if ("listen" in s) {
      inp.listening = true;
      // the learner's voice: on and off
      inp.micLevel = Math.sin(e / 300) > 0 ? 0.4 : 0;
    } else if ("think" in s) inp.thinking = true;
  }
}
