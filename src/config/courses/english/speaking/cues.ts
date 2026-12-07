// Animation cues for the speaking tutor (`speaking-buddy`). Every line he says carries ONE cue; the animation agent
// (speaking-anim) maps each name to a clip. Keep this the single list: the schema and the tests read it.
//
// - `loop: true`  = a state held while it lasts (listening, thinking, chatting); `false` = a one-shot gesture.
// - `fallback`    = the closest gesture the current tutor rig already has (src/lib/lesson/script.ts GESTURES), so a
//                   speaking screen can play something before the new clips exist. null = no gesture, idle/look only.
// - `emotion`     = the face to use with it (the shared EMOTIONS of src/lib/ai/schema.ts).
// - `nearest`     = the closest cue in the speaking animator's own set (speaking-anim branch, src/lib/speaking/cues.ts,
//                   snapshot 8 Dec 2026: ANIMATOR_CUES below). Same name = a clip exists; otherwise play `nearest`
//                   until a new clip is made (or add an alias row there).
import type { Emotion } from "@/lib/ai/schema";
import type { GestureName } from "@/lib/lesson/script";

export const SPEAKING_CUES = [
  "wave",
  "nod",
  "shrug",
  "thumbs_up",
  "laugh",
  "think",
  "listen",
  "point_to_you",
  "celebrate",
  "talk_casual",
  "oops",
  "clap",
  "cup_ear",
  "hand_on_heart",
  "phone_call",
  "point_away",
] as const;

export type SpeakingCue = (typeof SPEAKING_CUES)[number];

/** the speaking animator's cue names (one-shots + base modes), as seen on its branch on 8 Dec 2026 */
export const ANIMATOR_CUES = ["wave", "nod", "head_shake", "shrug", "thumbs_up", "laugh", "think", "point_to_you", "celebrate", "oops", "idle_chill", "talk_casual", "listen"] as const;
export type AnimatorCue = (typeof ANIMATOR_CUES)[number];

export interface CueSpec {
  /** what the body does, for the animator */
  motion: string;
  /** when the script uses it */
  use: string;
  loop: boolean;
  fallback: GestureName | null;
  emotion: Emotion;
  nearest: AnimatorCue;
}

export const CUE_SPECS: Record<SpeakingCue, CueSpec> = {
  wave: { motion: "Raises a hand and waves 2–3 times, big smile.", use: "hello, goodbye, see you", loop: false, fallback: "wave", emotion: "happy", nearest: "wave" },
  nod: { motion: "Two small head nods, eyebrows up.", use: "agreeing, 'right', 'yes', mild praise, 'go on'", loop: false, fallback: "nod", emotion: "encouraging", nearest: "nod" },
  shrug: { motion: "Shoulders up, palms out, relaxed face.", use: "'no big deal', 'whatever you like', light 'I don't know'", loop: false, fallback: "shrug", emotion: "neutral", nearest: "shrug" },
  thumbs_up: { motion: "One thumb up toward the learner, a wink is fine.", use: "good answer, 'nice!', 'that works'", loop: false, fallback: "thumbsUp", emotion: "happy", nearest: "thumbs_up" },
  laugh: { motion: "Short friendly laugh, head tilts back a little, hand on belly.", use: "a joke, a funny answer; always laughing WITH the learner", loop: false, fallback: "cheer", emotion: "excited", nearest: "laugh" },
  think: { motion: "Hand to chin, eyes up, slight head tilt.", use: "'hmm, let me think', before a tip, waiting for the AI", loop: true, fallback: "think", emotion: "thinking", nearest: "think" },
  listen: { motion: "Leans in a little toward the learner, eyebrows up, small nods; mouth closed.", use: "while the mic is open / the learner is speaking", loop: true, fallback: null, emotion: "neutral", nearest: "listen" },
  point_to_you: { motion: "Open palm (not a finger) toward the learner, inviting.", use: "'your turn', 'now you say it'", loop: false, fallback: "point", emotion: "encouraging", nearest: "point_to_you" },
  celebrate: { motion: "Both fists up, small jump, big grin.", use: "unit finished, a hard phrase said right, streaks", loop: false, fallback: "celebrate", emotion: "excited", nearest: "celebrate" },
  talk_casual: { motion: "Relaxed talking: hands move loosely, weight shifts, small head moves.", use: "default while he speaks a normal line", loop: true, fallback: null, emotion: "neutral", nearest: "talk_casual" },
  oops: { motion: "Hand to forehead or quick 'whoops' grimace, then a smile; playful, never disappointed.", use: "a gentle correction ('oops, tiny fix'), his own slip", loop: false, fallback: "encourage", emotion: "encouraging", nearest: "oops" },
  clap: { motion: "Three quick claps at chest height.", use: "a great sentence, the learner tried a new phrase", loop: false, fallback: "cheer", emotion: "excited", nearest: "celebrate" },
  cup_ear: { motion: "Hand cupped behind one ear, leans toward the learner, friendly face.", use: "silence or too quiet: 'I can't hear you!'", loop: false, fallback: null, emotion: "thinking", nearest: "listen" },
  hand_on_heart: { motion: "Flat hand on chest, small bow of the head.", use: "'nice to meet you', 'thank you', 'I'm sorry'", loop: false, fallback: "encourage", emotion: "happy", nearest: "nod" },
  phone_call: { motion: "Hand to ear like holding a phone (no real phone needed).", use: "phone situations: 'Hello? Who's calling?'", loop: true, fallback: null, emotion: "neutral", nearest: "talk_casual" },
  point_away: { motion: "Arm points off to the side / ahead, looks there, then back to the learner.", use: "directions: 'go straight', 'turn left', 'over there'", loop: false, fallback: "point", emotion: "neutral", nearest: "point_to_you" },
};

/** the cue's fallback on the current rig (null = keep idle) */
export function cueFallback(cue: SpeakingCue): GestureName | null {
  return CUE_SPECS[cue].fallback;
}
